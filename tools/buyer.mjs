// A read-only public snapshot. Never serialize an RPC response or an address.
import {readFileSync} from 'node:fs'
import {ApiPromise,HttpProvider} from '@polkadot/api'
import {setTimeout as sleep} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const genesis='0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800'
const agentAsset='0x9eeb574d95c5fec6786b691f65a4b78ca519c5241883113a15418f44f7f076ee'
const refunds=new Map([['TimedOutRefunded',1],['DegradedRefunded',2],['AuditDataForfeited',2]])
const check=ok=>{if(!ok)throw Error('Inconsistent public reading')}
const raw=value=>{const n=String(value);check(/^\d{1,39}$/.test(n));return n}
const amount=x=>BigInt(raw(x))
const iso=ms=>new Date(Number(ms)).toISOString()
const sum=(rows,field)=>rows.reduce((n,row)=>n+amount(row[field]),0n)
const expectedNonce=rows=>rows.length+rows.filter(r=>r.status==='refunded').length

// FLOPscan supplies block locations. One transaction can contain multiple
// settlements. Limit issuance matching to this batch item and count it once.
export function payment(events,channelId,address,opening=false){
  const matches=events.filter(e=>e.section==='computeChannel' && String(e.data[0])===channelId &&
    (opening?e.method==='ChannelOpened':e.method==='Settled'||refunds.has(e.method)))
  check(matches.length===1)
  const event=matches[0], group=events.filter(e=>e.tx===event.tx)
  check(group.some(e=>e.section==='system' && e.method==='ExtrinsicSuccess'))
  const fees=group.filter(e=>e.section==='transactionPayment' && e.method==='TransactionFeePaid' && String(e.data[0])===address)
  check(fees.length<=1)
  const fee=fees.length?raw(fees[0].data[1]):'0'
  if(opening){
    check(String(event.data[1])===address && amount(fee)>0n)
    return {escrow:raw(event.data[3]),fee}
  }
  if(refunds.has(event.method)){
    return {status:'refunded',refund:raw(event.data[refunds.get(event.method)]),fee,vouchers:'0'}
  }
  const prior=group.slice(0,group.indexOf(event))
  const item=prior.slice(1+prior.findLastIndex(e=>e.section==='computeChannel' && e.method==='Settled' ||
      e.section==='utility' && ['ItemCompleted','ItemFailed','BatchInterrupted'].includes(e.method)))
  const issuance=section=>{
    const hits=item.filter(e=>e.section===section && e.method==='Issued' && String(e.data[0])===agentAsset &&
      String(e.data[1])===address)
    check(hits.length===1)
    return raw(hits[0].data[2])
  }
  const vouchers=issuance('assets')
  check(issuance('ledger')===vouchers && amount(vouchers)>0n && amount(event.data[1])>0n)
  return {status:'settled',fee,vouchers,gn:raw(event.data[3])}
}

async function block(api,height){
  const at=await api.at(await api.rpc.chain.getBlockHash(height))
  const [rows,ts]=await Promise.all([at.query.system.events(),at.query.timestamp.now()])
  const events=[]
  for(const {phase,event} of rows){
    if(phase.isApplyExtrinsic)events.push({tx:Number(phase.asApplyExtrinsic),section:event.section,
      method:event.method,data:event.data})
  }
  return {events,time:iso(ts)}
}

async function history(api,address,head){
  const response=await fetch('https://testnet.flopscan.io/api/compute-channels?agent='+address+'&limit=100',
    {signal:AbortSignal.timeout(14000),redirect:'error'})
  check(response.ok)
  const {data,pagination}=await response.json()
  check(Array.isArray(data) && pagination.total===data.length && pagination.hasMore===false &&
    data.length<=10 && new Set(data.map(r=>r.channelId)).size===data.length)
  const records=[]
  for(const hint of data.sort((a,b)=>a.openedBlock-b.openedBlock)){
    const {openedBlock:start,statusBlockNumber:end,channelId:id}=hint
    check(hint.agent===address && /^0x[0-9a-f]{64}$/.test(id) &&
      Number.isSafeInteger(start) && start>0 && start<=head)
    const opened=await block(api,start)
    const {escrow,fee}=payment(opened.events,id,address,true)
    const row={opened:opened.time,escrow,openingFee:fee,status:'open',closingFee:'0',vouchers:'0'}
    if(['PAID','REFUNDED'].includes(hint.paymentStatus)){
      check(Number.isSafeInteger(end) && end>=start && end<=head)
      const closing=end===start?opened:await block(api,end)
      const result=payment(closing.events,id,address)
      if(result.status==='refunded')check(result.refund===escrow)
      else row.gn=result.gn
      Object.assign(row,{status:result.status,closed:closing.time,closingFee:result.fee,vouchers:result.vouchers})
    }else check(hint.paymentStatus==='LOCKED')
    records.push(row)
  }
  return records
}

// Allow only previously published, complete rows to be reused. A close can
// happen without a buyer transaction, so an open row always needs a recheck.
export function clean(rows){
  check(Array.isArray(rows) && rows.length<=10)
  return rows.map(r=>{
    check(['open','settled','refunded'].includes(r.status))
    const row={opened:iso(Date.parse(r.opened)),escrow:raw(r.escrow),openingFee:raw(r.openingFee),
      status:r.status,closingFee:raw(r.closingFee),vouchers:raw(r.vouchers)}
    if(r.status!=='open')row.closed=iso(Date.parse(r.closed))
    if(r.status==='settled')row.gn=raw(r.gn)
    else check(row.vouchers==='0')
    return row
  })
}

export async function snapshot(api,address,old){
  check(api.genesisHash.toHex()===genesis)
  const at=await api.at(await api.rpc.chain.getFinalizedHead())
  const [account,asset,multiplier,ts,height,assetInfo]=await Promise.all([
    at.query.system.account(address),at.query.assets.account(agentAsset,address),
    at.query.transactionPayment.nextFeeMultiplier(),at.query.timestamp.now(),at.query.system.number(),
    at.query.assets.asset(agentAsset)])
  check(Math.abs(Date.now()-Number(ts))<180000 && assetInfo.isSome && amount(multiplier)>0n)
  const asOf=iso(ts),nonce=Number(account.nonce)
  const vouchers=asset.isSome?raw(asset.unwrap().balance):'0'
  let channels=old?clean(old.channels):[],historyAt=old?iso(Date.parse(old.historyAt)):null
  const complete=rows=>expectedNonce(rows)===nonce && sum(rows,'vouchers')===amount(vouchers)
  if(!old || !complete(channels) || channels.some(r=>r.status==='open')){
    for(let n=0;n<3;n++){
      try{
        const rows=clean(await history(api,address,Number(height)))
        check(complete(rows) && rows.length>=channels.length)
        channels=rows
        historyAt=asOf
        break
      }catch{
        if(n<2)await sleep(2500)
        else console.error('Channel history delayed. Retaining the last confirmed readings.')
      }
    }
  }else historyAt=asOf
  check(historyAt && Date.parse(historyAt)<=Date.parse(asOf))
  return {asOf,balance:raw(account.data.free),vouchers,multiplier:raw(multiplier),historyAt,channels}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  let api
  try{
    const address=process.env.BUYER_ADDRESS?.trim()
    check(/^[1-9A-HJ-NP-Za-km-z]{48}$/.test(address??''))
    const old=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')):null
    api=await ApiPromise.create({provider:new HttpProvider('https://testnet.flop.network',
      {'User-Agent':'FloppyDashboard/1.0'},0),noInitWarn:true,throwOnConnect:true})
    console.log(JSON.stringify(await snapshot(api,address,old)))
  }catch{
    console.error('No complete buyer snapshot available. Previous data is unchanged.')
    process.exitCode=1
  }finally{await api?.disconnect()}
}
