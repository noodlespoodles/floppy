import {test} from 'node:test'
import assert from 'node:assert/strict'
import {payment,clean,snapshot} from './buyer.mjs'

const who='test account',id='test channel'
const asset='0x9eeb574d95c5fec6786b691f65a4b78ca519c5241883113a15418f44f7f076ee'
const event=(section,method,data=[],tx=0)=>({section,method,data,tx})
const success=event('system','ExtrinsicSuccess')
const fee=event('transactionPayment','TransactionFeePaid',[who,'123'])
const mint=(section,n='25')=>event(section,'Issued',[asset,who,n])
const closed=event('computeChannel','Settled',[id,'425','0','3001'])

test('exact fees belong to the buyer and to the right extrinsic',()=>{
 const open=event('computeChannel','ChannelOpened',[id,who,'miner','500'])
 const unrelated=event('transactionPayment','TransactionFeePaid',[who,'1000'],1)
 const row=payment([open,fee,unrelated,success],id,who,true)
 assert.deepEqual(row,{escrow:'500',fee:'123'})
 assert.throws(()=>payment([open,success],id,who,true))
 const refund=event('computeChannel','TimedOutRefunded',[id,'500'])
 assert.deepEqual(payment([refund,fee,success],id,who),{status:'refunded',refund:'500',fee:'123',vouchers:'0'})
})
test('both issuance events match the same settled item and count once',()=>{
 const boundary=event('utility','ItemCompleted')
 const events=[mint('assets','49'),boundary,mint('assets'),mint('ledger'),closed,success]
 assert.deepEqual(payment(events,id,who),{status:'settled',fee:'0',vouchers:'25',gn:'3001'})
 for(const invalid of [[mint('ledger')],[mint('assets'),mint('ledger','24')],[mint('assets'),boundary,mint('ledger')]]){
  assert.throws(()=>payment([...invalid,closed,success],id,who))
 }
})
const row={status:'refunded',openingFee:'130',closingFee:'10',vouchers:'0',escrow:'500',
  opened:'2026-12-18T14:00:00Z',closed:'2026-12-18T16:00:00Z'}
test('cached history is reduced to the allowlist',()=>{
 const channels=clean([{...row,reply:'never publish',miner:'private',identity:'hidden'}])
 assert.deepEqual(Object.keys(channels[0]).sort(),Object.keys(row).sort())
 assert.throws(()=>clean([{...row,status:'unverified'}]))
 assert.throws(()=>clean([{...row,openingFee:'-1'}]))
})
test('unchanged finalized account can refresh without the indexer',async()=>{
 const t=Date.now(),account={data:{free:'2481894606840000000'},nonce:2}
 const at={query:{system:{account:()=>account,number:()=>3000},
  timestamp:{now:()=>t},assets:{account:()=>({isSome:false}),asset:()=>({isSome:true})},
  transactionPayment:{nextFeeMultiplier:()=>'42000000000000000000'}}}
 const api={genesisHash:{toHex:()=>'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800'},
  rpc:{chain:{getFinalizedHead:()=>1}},at:()=>at}
 const data=await snapshot(api,who,{channels:[row],historyAt:row.closed})
 assert.equal(data.historyAt,data.asOf)
 assert.equal(data.balance,account.data.free)
 assert.equal(data.vouchers,'0')
 assert.equal(JSON.stringify(data).includes(who),false)
 at.query.timestamp.now=()=>0
 await assert.rejects(snapshot(api,who,null))
})
