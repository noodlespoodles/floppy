'use strict';
const buyerView=(()=>{
 const el=id=>document.getElementById(id);
 const unit=10n**18n,limit=50n*unit;
 const validRaw=n=>typeof n==='string' && /^\d{1,39}$/.test(n);
 const exact=n=>{
   const v=BigInt(n);
   return (v/unit)+'.'+(v%unit).toString().padStart(18,'0').replace(/0+$/,'').padEnd(2,'0');
 };
 const fmt=(n,d=4)=>{
   const v=Number(n)/1e18;
   return v>0 && v<10**(-d)?'&lt;'+(10**(-d)).toFixed(d):v.toFixed(d);
 };
 const time=ms=>new Date(ms+7200000).toISOString().slice(11,16);
 const date=ms=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'}).format(ms);
 const when=ms=>date(ms)+' · '+time(ms);
 let data,live,active=false,started=false,fetching=false,lastRead=0,turn=0;
 const sources=`<p>The <a target="_blank" rel="noopener" href="https://testnet.flopscan.io/">FLOP Testnet</a> supplies the public wallet balance, Agent voucher balance and transaction fees. FLOPscan locates channels. The collector checks their events in finalized blocks.</p>
 <p>Wallet snapshots are scheduled every 15 minutes. GitHub scheduling and caching can delay them. The fee dial checks the network every 20 seconds while Buyer is visible. If the connection drops, it uses the last dated reading.</p>
 <p>The fee limit is one buying condition. Actual purchases also need sufficient funds, a verified offer and a fee reserve. This page cannot submit transactions or tell whether the private worker is running.</p>
 <p>Times use South African Standard Time (UTC+2). Testnet vouchers have no guaranteed mainnet value.</p>`;
 const metrics=[
  ['Available FLOP','var(--aqua)','<rect x="3" y="5" width="18" height="15" rx="4"/><path d="M21 10h-5a2.5 2.5 0 0 0 0 5h5M6 5l10-3 1 3"/>','The wallet’s free test FLOP at the last finalized reading. A job also needs room for network fees and the minimum balance.'],
  ['Agent vouchers','var(--berry)','<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2"/><path d="M9 10v4m-2-2h4"/>','This is the on-chain Agent voucher balance. The history counts an issuance once after matching the asset and ledger events. No mainnet value is guaranteed.'],
  ['Compute paid','var(--grape)','<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M10 10h4v4h-4z"/>','Only escrow spent in settled channels counts as paid compute. The total excludes returned escrow, open channels and transaction fees.'],
  ['Fees paid','var(--sun)','<path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h4"/>','Opening and recovery transaction fees paid by the buyer. A timeout can return the escrow, but those transaction fees still count.']
 ];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 function motion(paused){
   el('buyer').classList.toggle('still',paused);
   const button=el('motion');
   button.title=paused?'Play artwork':'Pause artwork';
   button.setAttribute('aria-label',button.title);
   button.querySelector('path').setAttribute('d',paused?'M7 4l12 8-12 8Z':'M8 5v14M16 5v14');
 }
 function init(){
   started=true;
   el('cosmos').innerHTML=buyerPoster();
   el('motion').onclick=()=>motion(!el('buyer').classList.contains('still'));
   reduce.addEventListener('change',()=>motion(reduce.matches));
   motion(reduce.matches);
   el('buyerNumbers').innerHTML=metrics.map(([label,c,icon],i)=>{
     const loops=Array.from({length:14},(_,k)=>`<ellipse cx="99" cy="83" rx="${20+k*5}" ry="${27+k*4}" transform="rotate(${i*35+k*5} 87 73)"/>`).join('');
     return `<button class="buyerMetric" style="--accent:${c}" type="button"><span><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>${label}</span><strong id="bn${i}">—</strong><small id="bs${i}">Checking…</small><svg class="ripple" viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">${loops}</svg></button>`;
   }).join('');
   document.querySelectorAll('.buyerMetric').forEach((btn,i)=>btn.onclick=()=>{
     const [label,,,info]=metrics[i];
     const value=data?exact(totals()[i])+(i===1?' vouchers':' test FLOP'):'No reading';
     dialog(label,`<div class="buyerDetails"><b>${value}</b></div><p>${info}</p>`);
   });
   el('feeScale').innerHTML=Array.from({length:50},(_,i)=>
     `<path d="M118 11v14" stroke="${i<25?'#51efc6':i<37?'#ffba52':'#ff65bd'}" stroke-width="4" transform="rotate(${(i+.5)*3.6-90} 118 118)"/>`).join('')+
     '<path d="M118 3v32" stroke="#fff" stroke-width="2.5"/><g font-family="Mono,monospace" font-size="13" fill="#d4c3e9" text-anchor="middle"><text x="19" y="140">0</text><text x="118" y="54">50×</text><text x="213" y="140">100</text></g><g id="pointer" visibility="hidden"><circle cx="118" cy="18" r="9" fill="#fff7c7" stroke="#160927" stroke-width="3"/><path d="M118 34l-5 11h10Z" fill="#fff7c7"/></g>';
 }
 const paid=()=>data.channels.filter(r=>r.status==='settled');
 const fees=r=>BigInt(r.openingFee)+BigInt(r.closingFee);
 const totals=()=>[data.balance,data.vouchers,paid().reduce((v,r)=>v+BigInt(r.escrow),0n),data.channels.reduce((v,r)=>v+fees(r),0n)];
 const pairs=rows=>rows.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');
 function history(){
   const rows=data.channels, n=rows.length;
   const refunded=rows.filter(r=>r.status==='refunded').length;
   const notes=['Testnet balance',paid().length+' settled · '+refunded+' refunded','Test FLOP · settled','Test FLOP · network'];
   totals().forEach((v,i)=>{
     el('bn'+i).innerHTML=fmt(v,i===1 && BigInt(v)>0n?6:4);
     el('bs'+i).textContent=notes[i];
   });
   el('pilotCount').textContent=n+' / 10 jobs';
   el('trackJobs').innerHTML=Array.from({length:10},(_,i)=>rows[i]?`<b class="${rows[i].status}"></b>`:'<b></b>').join('');
   const first=rows[0],prior=new Set([...el('buyerRows').querySelectorAll('details[open]')].map(e=>e.dataset.when));
   const head='<div class="buyerHead"><span>Opened</span><span>Result</span><span>Fees</span><span>Vouchers</span></div>';
   el('buyerRows').innerHTML=n?head+rows.slice().reverse().map(r=>{
     const start=Date.parse(r.opened);
     const label={refunded:'Refunded',open:'Open',settled:'Settled'}[r.status];
     const details=[['Opened (SAST)',when(start)],['Escrow',exact(r.escrow)],['Opening fee',exact(r.openingFee)]];
     if(r.closed)details.push(['Closed (SAST)',when(Date.parse(r.closed))],['Closing fee',exact(r.closingFee)]);
     if(r.status==='refunded')details.push(['Escrow returned',exact(r.escrow)]);
     if(r.status==='settled')details.push(['Measured work (GN)',BigInt(r.gn).toLocaleString('en-US')],['Vouchers issued',exact(r.vouchers)]);
     return `<details class="buyerRow ${r.status}" data-when="${start}" ${prior.has(String(start))?'open':''}><summary><span>${date(start)}<small>${time(start)} SAST</small></span><span>${label}</span><span>${fmt(fees(r))}</span><span>${fmt(r.vouchers)}</span><svg aria-hidden="true"><use href="#chevron"/></svg></summary><dl>${pairs(details)}</dl></details>`;
   }).join(''):'<p>No channels recorded yet.</p>';
   el('historyNote').textContent=data.historyAt!==data.asOf?'History delayed. Last checked '+when(Date.parse(data.historyAt))+' SAST.':
     n===1 && first.status==='refunded'?'The full '+exact(first.escrow)+' test FLOP escrow was returned. Only the opening and refund fees were spent.':
     'All fees are in test FLOP. Select a row for its payment details.';
   const index=rows.at(-1)?.status==='open'?n-1:n;
   const cap=index===1 && first.status==='refunded'?'2.25':index===0?'4.00':'1.00';
   el('jobBudget').textContent=index>=10?'—':cap;
   el('budgetLabel').textContent=index>=10?'Job cap':'Job '+(index+1)+' cap';
   el('budgetNote').textContent=index>=10?'All ten attempts have been used.':'The '+cap+' test FLOP cap includes escrow, fees and the timeout reserve.';
 }
 function display(){
   const now=Date.now(),asOf=data?Date.parse(data.asOf):0;
   const delayed=!asOf || now-asOf>45*60000;
   const current=live && now-live.at<90000 && live.at>=asOf;
   const rate=current?live.rate:data?BigInt(data.multiplier):null;
   const old=!current && (!asOf || now-asOf>180000);
   el('buyerFresh').textContent=data?(delayed?'Last wallet data ':'Wallet checked ')+(delayed?when(asOf):time(asOf))+' SAST':'Wallet data unavailable';
   el('buyerFresh').classList.toggle('delayed',delayed);
   el('buyerUpdated').textContent=data?'Snapshot '+when(asOf)+' SAST · Scheduled every 15 min':'Waiting for a wallet snapshot';
   el('rateSource').textContent=current?'Live · '+time(live.at):data?'Snapshot':'Unavailable';
   el('rateSource').classList.toggle('delayed',!current);
   const rateText=rate?Number((Number(rate)/1e18).toFixed(2))+'×':'—';
   el('networkRate').textContent=rateText;
   el('pointer').setAttribute('visibility',rate?'visible':'hidden');
   el('pointer').setAttribute('transform','rotate('+(Math.min(Number(rate)/1e18,100)*1.8-90)+' 118 118)');
   let status=old?'Last fee reading · '+rateText:rate>limit?'Waiting for lower fees':'Fees within limit';
   if(!rate)status='Fee reading unavailable';
   if(!delayed && data.historyAt===data.asOf){
     if(data.channels.at(-1)?.status==='open')status='Channel open';
     else if(data.channels.filter(r=>r.status==='refunded').length>1)status='Refund · review needed';
     else if(data.channels.length===10)status='Pilot complete';
   }
   el('buyerStatus').textContent=status;
   el('buyerStatus').parentElement.classList.toggle('ok',!old && rate<=limit);
 }
 function accept(d){
   const dateOK=s=>typeof s==='string' && Date.parse(s)>0 && Date.parse(s)<=Date.now()+120000;
   if(!d || !dateOK(d.asOf) || !dateOK(d.historyAt) || Date.parse(d.historyAt)>Date.parse(d.asOf) ||
      ![d.balance,d.vouchers,d.multiplier].every(validRaw) || BigInt(d.multiplier)<=0n ||
      !Array.isArray(d.channels) || d.channels.length>10 || !d.channels.every(r=>
       ['open','refunded','settled'].includes(r.status) && dateOK(r.opened) &&
       (r.status==='open'?!r.closed:dateOK(r.closed)) &&
       [r.escrow,r.openingFee,r.closingFee,r.vouchers].every(validRaw) &&
       (r.status!=='settled'||validRaw(r.gn))))throw Error('Invalid aggregate');
   if(data && Date.parse(data.asOf)>=Date.parse(d.asOf))return;
   data=d;history();display();
 }
 async function snapshotRead(){
   try{
     const file=await read('https://api.github.com/repos/noodlespoodles/floppy/contents/buyer.json?ref=telemetry');
     if(file.encoding!=='base64'||file.size>24000)throw Error();
     accept(JSON.parse(atob(file.content)));
   }catch{
     accept(await read('https://raw.githubusercontent.com/noodlespoodles/floppy/telemetry/buyer.json'));
   }
 }
 // The browser reads only public network constants. Pin the chain, query
 // timestamp and multiplier at the same finalized head, then close the socket.
 function feeRead(){
   const keys=['0x3f1467a096bcd71a5b6a0c8155e208103f2edf3bdf381debe331ab7446addfdc',
    '0xf0c365c3cf59d671eb72da0e7a4113c49f1f0515f462cdcf84e0f1d6045dfcbb'];
   const little=(v,bytes)=>{
     if(typeof v!=='string'||v.length!==bytes*2+2||!/^0x[0-9a-f]+$/.test(v))throw Error();
     return BigInt('0x'+v.slice(2).match(/../g).reverse().join(''));
   };
   return new Promise(resolve=>{
     const ws=new WebSocket('wss://testnet.flop.network'),results=[];
     const done=()=>{clearTimeout(timer);ws.onclose=ws.onerror=ws.onmessage=null;ws.close();resolve()};
     const timer=setTimeout(done,12000);
     const send=(id,method,params=[])=>ws.send(JSON.stringify({jsonrpc:'2.0',id,method,params}));
     ws.onerror=ws.onclose=done;
     ws.onopen=()=>{send(1,'chain_getBlockHash',[0]);send(2,'chain_getFinalizedHead')};
     ws.onmessage=e=>{
       try{
         const {result,id}=JSON.parse(e.data);
         if(![1,2,3,4].includes(id)||!result||results[id])return done();
         results[id]=result;
         if(results[1]&&results[2]&&id<=2){
           if(results[1]!=='0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800'||!/^0x[0-9a-f]{64}$/.test(results[2]))return done();
           keys.forEach((key,i)=>send(3+i,'state_getStorage',[key,results[2]]));
         }
         if(results[3]&&results[4]){
           const rate=little(results[3],16),at=Number(little(results[4],8));
           if(rate>0n&&Math.abs(Date.now()-at)<90000)live={rate,at};
           done();
         }
       }catch{done()}
     };
   });
 }
 async function refresh(force=false){
   if(!active||document.hidden||fetching)return;
   fetching=true;const token=++turn;
   el('sync').classList.add('busy');
   const work=[feeRead().then(display)];
   if(!data)work.push(read('buyer.json').then(accept));
   if(!data||force||Date.now()-lastRead>240000){lastRead=Date.now();work.push(snapshotRead())}
   await Promise.allSettled(work);
   fetching=false;
   if(active && token===turn){display();el('sync').classList.remove('busy')}
 }
 function activate(on){
   if(on===active)return;
   active=on;
   if(!active){el('sync').classList.remove('busy');return}
   if(!started)init();
   refresh();
 }
 return {activate,refresh,sources};
})();
