'use strict';
// Set verified and armed to null until those steps have actually passed on this VM.
const rental = {
 launch:'2026-12-17T11:12:32.718Z',
 verified:'2026-12-17T11:55:36Z',
 armed:'2026-12-17T11:56:12Z',
 cutoff:'2026-12-19T13:12:32Z',
 end:'2026-12-19T17:12:32.718Z',
 pricePerHour:0.53,
 miner:'Miner 02',gpu:'RTX A6000',memory:'48 GB',model:'Qwen3-8B',
 pollText:'Checks every 5 seconds, every 2 near refresh'
};
const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const minute = 60000, hour=60*minute;
const {pricePerHour,miner,gpu,memory,model,pollText}=rental;
const launch=Date.parse(rental.launch),end=Date.parse(rental.end),cutoff=Date.parse(rental.cutoff);
const verified=Date.parse(rental.verified),armed=Date.parse(rental.armed);
const duration=(end-launch)/hour, reserve=Math.floor((end-cutoff)/minute);
const money=value=>'$'+value.toFixed(2);
const pad = n => String(n).padStart(2,'0');
const stamp = (ms,sec=false) => new Date(ms+2*hour).toISOString().slice(11,sec?19:16);
const shortDate = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'});
const dateStamp = ms => shortDate.format(ms)+' · '+stamp(ms);
const localTime = ms => stamp(ms)+' SAST on '+shortDate.format(ms);
const clock = seconds => {
 const hours=Math.floor(seconds/3600), mins=pad(Math.floor(seconds/60)%60);
 if(hours>=24)return Math.floor(hours/24)+'d '+pad(hours%24)+':'+mins;
 return pad(hours)+':'+mins+':'+pad(seconds%60);
};
const activityStamp = ms => (shortDate.format(ms)===shortDate.format(Date.now())?'':shortDate.format(ms)+'<br>')+stamp(ms,true);
const integer = n => Number(n).toLocaleString('en-US');
const safe = s => String(s).replace(/[<>&'"]/g, x=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[x]));
const valid = x => typeof x==='number' && Number.isFinite(x) && x>=0;
document.querySelector('.rig').innerHTML=safe(gpu)+' <span>·</span> '+safe(memory);
document.querySelector('.kicker').innerHTML='<span class="slashes">///</span> '+safe(miner.toUpperCase())+' <span class="sep">/</span> '+safe(model.toUpperCase());
const lines = [
 ['coin','FLOP earned','<ellipse cx="10" cy="6" rx="8" ry="3"/><path d="M2 6v5c0 2 3.5 3 7 3M18 6v3M2 11v5q0 3 8 3"/><circle cx="16.5" cy="15.5" r="5.5"/>'],
 ['sessionsTotal','Sessions','<path d="M3 4h15v11H9l-5 4v-4H3zM21 9v10h-3v3l-4-3h-2M7 9h7"/>'],
 ['cost','GPU spend','<path d="M3 5h18v14H3zM7 5V3h11M21 10h-6a2 2 0 0 0 0 4h6"/><circle cx="16" cy="12" r=".6"/>'],
 ['left','GPU time left','<path d="M5 3h14M5 21h14M7 3v3c0 3 5 5 5 6s-5 3-5 6v3M17 3v3c0 3-5 5-5 6s5 3 5 6v3M8 19h8"/>']
];
function pattern(k) {
 let result='';
 for(let i=0;i<17;i++) {
   const z=i*5;
   const d=[
    'M'+(16+z)+' 150 C '+(6+z)+' '+(80+z/4)+' '+(85+z/4)+' '+(105+z/3)+' '+(72+z/2)+' '+(56+z/5)+' S '+(145+z/3)+' '+(15+z/3)+' 178 '+(47+z),
    'M'+(8+z)+' 148 C'+(22+z/2)+' '+(50+z/2)+' '+(90+z/3)+' '+(149+z/4)+' '+(80+z/2)+' 80 S'+(146+z/2)+' '+(16+z/2)+' 156 '+(14+z),
    'M'+(12+z)+' 142 C '+(41+z/3)+' '+(55+z/2)+' '+(98+z/3)+' '+(133+z/5)+' '+(92+z/4)+' '+(51+z/2)+' Q '+(94+z/4)+' '+(19+z/2)+' 156 '+(21+z/2),
    'M'+(19+z)+' 145 Q '+(17+z)+' '+(79+z/2)+' '+(76+z/2)+' '+(78+z/2)+' C '+(141+z/3)+' '+(77+z/3)+' '+(52+z/3)+' '+(19+z/4)+' 166 '+(8+z/2)
   ][k];
   result+='<path d="'+d+'"/>';
 }
 return '<svg class="contour" viewBox="0 0 140 140" preserveAspectRatio="none" aria-hidden="true">'+result+'</svg>'
}
$('metrics').innerHTML=lines.map(([id,label,svg],k)=>'<button class="metric" data-id="'+id+'"><span class="label"><svg viewBox="0 0 24 24" aria-hidden="true">'+svg+'</svg>'+label+'</span><strong id="'+id+'">—</strong><small id="'+id+'Sub">Checking…</small>'+pattern(k)+'</button>').join('');
const spark=[[1,80,12],[25,10,16],[32,89,14],[42,34,23],[39,13,10],[91,12,21],[53,8,9],[87,64,13],[98,37,14],[56,89,12],[75,24,11]];
$('sparkles').innerHTML=spark.map(([x,y,w],i)=>'<svg style="left:'+x+'%;top:'+y+'%;color:'+['#fffc75','#fff','#ff77d8'][i%3]+';width:'+w+'px;animation-delay:-'+i*.49+'s"><use href="#star"/></svg>').join('');
let stats={},gate=null,gateTime=0,range=24,series=[],lastPoll=0,liveOK=false;
let browserPoints=[],busy=false,lastStats=0,gateOpen=false;
try{browserPoints=JSON.parse(localStorage.getItem('queueV1'))||[];if(!Array.isArray(browserPoints))browserPoints=[]}catch{}
const fresh = ()=>liveOK && Date.now()-gateTime<=180000;
const positionsFull = ()=>gate?.status==='positions_full';
const status = () => {
 const now=Date.now(), active=stats.registered===true, funded=stats.sponsored===true;
 if(now<launch)return ['PENDING','The scheduled GPU rental has yet to start.','Rental details',true];
 if(now>=end)return ['OFFLINE','The scheduled GPU rental has ended.','Rental ended',true];
 if(active)return [stats.paid>0?'EARNING':'REGISTERED',stats.paid>0?'Paid compute sessions recorded on Testnet.':'Miner registration confirmed on Testnet.','Registered',false];
 if(funded)return ['SPONSORED','Sponsorship confirmed. Checking registration.','Sponsored',false];
 if(now>=cutoff)return ['CLOSED','The automatic request window has ended.','Window closed',true];
 if(!(armed<=now))return ['SETUP','Waiting for the worker to finish setup.','Setup pending',true];
 if(!stats.asOf)return ['SYNCING','Checking the latest miner records…','Checking',true];
 if(stats.sponsored===null && stats.registered===null)return ['CHECKING','Miner records are temporarily unavailable.','Check status',true];
 if(fresh() && gateOpen)return ['SLOT OPEN','Sponsorship available at the last check.','Gate open',false];
 if(fresh() && positionsFull()){
  const {used,max}=gate.capacity;
  return ['STANDBY',integer(used)+' of '+integer(max)+' sponsor positions in use.','Auto-registration',false];
 }
 return ['STANDBY','Waiting for an automatic sponsorship slot.','Auto-registration',false]
};
function tick(){
 const now=Date.now(),elapsed=Math.max(0,Math.min(now,end)-launch);
 $('left').textContent=clock(Math.ceil((end-launch-elapsed)/1000));
 $('leftSub').textContent=(now<end?'Ends ':'Ended ')+dateStamp(end)+' SAST';
 $('cost').textContent=money(elapsed/hour*pricePerHour);
 $('costSub').textContent=money(pricePerHour)+' / hour · estimated';
 const [title,desc,action,off]=status();
 $('headline').textContent=title;$('headline').classList.toggle('long',title.length>8);
 $('heroText').textContent=desc;$('stateText').textContent=action;$('statusButton').classList.toggle('off',off);
 $('gateText').innerHTML='<i></i>'+(fresh()?(gateOpen?'Gate open':positionsFull()?'Positions full':'Gate closed'):'Last reading');
 $('gateText').classList.toggle('open',fresh() && gateOpen);
 $('updated').textContent=lastPoll?(fresh()?'Network checked '+stamp(lastPoll,true)+' SAST':'Network reading delayed')+'  ·  '+(stats.asOf?'Miner data '+dateStamp(Date.parse(stats.asOf)):'Miner data unavailable'):'Checking public data…';
}
function drawData(){
 const s=stats;
 $('coin').textContent=valid(s.earned)?s.earned.toLocaleString('en-US',{minimumFractionDigits:4,maximumFractionDigits:4}):'—';
 $('coinSub').textContent=valid(s.earned)?'Settled on Testnet':'Awaiting settlement data';
 $('sessionsTotal').textContent=valid(s.sessions)?integer(s.sessions):'—';
 $('sessionsTotalSub').textContent=valid(s.paid)&&valid(s.timedOut)?integer(s.paid)+' paid · '+integer(s.timedOut)+' timed out':'Awaiting session data';
 $('sessionTime').textContent=s.asOf?dateStamp(Date.parse(s.asOf))+' SAST':'Unavailable';
 $('sessionList').innerHTML=s.latest?.length?'<table><thead><tr><th>Updated (SAST)</th><th>Status</th><th>Test FLOP paid</th></tr></thead><tbody>'+s.latest.map(r=>'<tr><td>'+dateStamp(Date.parse(r.at))+'</td><td>'+safe(r.status)+'</td><td>'+Number(r.paid).toFixed(6)+'</td></tr>').join('')+'</tbody></table>':'<div class="empty"><img src="assets/drive.svg" alt=""><h2>'+(s.sessions===0?'No sessions yet':'Session data unavailable')+'</h2><p>'+(s.sessions===0?'Once a customer opens a compute session, its status and payment will appear here.':'The explorer did not return verified session records. Try refreshing in a minute.')+'</p></div>';
 const m=gate;
 let history=[...(stats.queue||[]),...browserPoints].filter(r=>Array.isArray(r)&&r.length===3&&r.every(valid)&&r[1]<=10000&&r[0]<=Date.now()/1000+30);
 series=Array.from(new Map(history.map(row=>[row[0],row])).values()).sort((a,b)=>a[0]-b[0]);
 const depth=m?.automatic?.uncalibrated??series.at(-1)?.[1];
 $('depth').textContent=valid(depth)?depth:'—';
 $('depthMax').textContent=valid(m?.automatic?.max)?'/ '+integer(m.automatic.max)+' miners':' miners';
 $('netTime').textContent=fresh()?stamp(gateTime,true)+' SAST':'No fresh reading';
 const stake=m?.automatic?.stakeAtRisk;
 const capacity=m?[
  ['Awaiting calibration',m.automatic.uncalibrated,m.automatic.max,'purple'],
  ['Sponsor positions',m.capacity.used,m.capacity.max,positionsFull()?'pink':'green',
   valid(m.capacity.unbonding)?integer(m.capacity.unbonding)+' unbonding · included in positions used':''],
  ['New sponsorships today',m.dailyNewSponsorships.used,m.dailyNewSponsorships.limit,'cyan'],
  ['Automatic stake (FLOP)',stake?.usedFlop,stake?.limitFlop,'pink']
 ]:[];
 $('capacity').innerHTML=capacity.length?capacity.map(([label,v,max,col,note])=>
  '<div class="dataRow"><div><span>'+label+'</span><b>'+integer(v)+' / '+integer(max)+'</b></div>'+
  '<div class="meter '+col+'"><i style="width:'+Math.min(100,100*v/max)+'%"></i></div>'+
  (note?'<small class="meta">'+safe(note)+'</small>':'')+'</div>'
 ).join(''):'<p class="empty">Checking the sponsor’s latest readings…</p>';
 $('steps').innerHTML=[
  ['GPU preflight',verified<=Date.now()?gpu+' · '+model+' verified':'Awaiting verification',verified<=Date.now()?'green':'purple'],
  ['Sponsorship',s.sponsored?'Confirmed':Date.now()>=cutoff?'Request window ended':!fresh()?'Reading unavailable':gateOpen?'Available at the last check':positionsFull()?'All sponsor positions in use':m.automatic.reason==='auto_miner_stake_full'?'Automatic stake limit reached':'Waiting for an opening',s.sponsored?'green':'pink'],
  ['Registration',s.registered===true?'Active on Testnet':s.registered===false?'No active registration':'Unverified',s.registered?'green':'purple'],
  ['Calibration',s.calibration?String(s.calibration):'No confirmed result',s.calibration?'cyan':'purple']
 ].map(([a,b,c])=>'<div class="step"><svg class="'+c+'"><use href="#star"/></svg><div><strong>'+a+'</strong><small>'+safe(b)+'</small></div></div>').join('');
 $('activity').innerHTML=eventRows(4);
 const stale=stats.asOf&&Date.now()-Date.parse(stats.asOf)>45*minute;
 const notices=[];
 if(!fresh()&&lastPoll)notices.push('Live sponsor data is delayed. The chart shows the last available readings.');
 if(stale&&Date.now()<end)notices.push('Miner snapshot is delayed. Last update '+dateStamp(Date.parse(stats.asOf))+' SAST.');
 if(!stats.asOf&&lastPoll)notices.push('No verified miner snapshot available.');
 $('syncNote').hidden=!notices.length;$('syncNote').textContent=notices.join(' ');
 tick();drawChart();
}
function eventRows(limit){
 const events=[
  [launch,'GPU online',gpu+' · '+memory,'bolt','cyan'],
  [verified,'Model verified',model+' passed inference checks','stack','green'],
  [armed,'Registration armed',pollText,'bolt','green'],
  [cutoff,'Request window ended','Scheduled cutoff for this VM','clock','purple'],
  [end,'Rental deadline',duration+'-hour runtime limit','clock','pink']
 ].filter(([time])=>time<=Date.now());
 for(let i=1;i<series.length;i++){
   const [t,,open]=series[i];if(t*1000<launch||series[i-1][2]===open)continue;
   events.push([t*1000,open?'Sponsorship opened':'Sponsorship closed',open?'Automatic slots detected':'Automatic slots unavailable','pulse',open?'green':'pink']);
 }
 if(stats.sponsored)events.push([Date.parse(stats.asOf),'Sponsor confirmed','Verified at this snapshot','star','green']);
 for(const r of stats.latest||[])events.push([Date.parse(r.at),'Session '+safe(r.status),Number(r.paid).toFixed(4)+' Test FLOP paid','stack','cyan']);
 return events.sort((a,b)=>b[0]-a[0]).slice(0,limit).map(([t,title,desc,glyph,col])=>'<li class="event"><span class="bubble '+col+'">'+icon(glyph)+'</span><div><strong>'+title+'</strong><small>'+safe(desc)+'</small></div><span class="stamp" title="'+dateStamp(t)+' SAST">'+activityStamp(t)+'</span></li>').join('')
}
let cursor=0,graph;
function drawChart(){
 const el=$('curve'),w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return;
 const to=fresh()?Date.now()/1000:(series.at(-1)?.[0]||Date.now()/1000);
 const from=to-range*3600, left=34,right=w-10,top=12,bottom=h-29;
 const before=series.findLast?.(r=>r[0]<from);
 const data=series.filter(r=>r[0]>=from&&r[0]<=to);
 if(before)data.unshift([from,...before.slice(1)]);
 if(!data.length){el.innerHTML='<text x="30" y="80">Waiting for queue data…</text>';return}
 const peak=Math.max(...data.map(r=>r[1]));
 const max=Math.max(20,Math.ceil(peak/(peak>80?40:20))*(peak>80?40:20));
 const x=t=>left+(t-from)/(to-from)*(right-left),y=v=>bottom-(bottom-top)*v/max;
 let html='<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a95aff" stop-opacity=".54"/><stop offset="1" stop-color="#9632ff" stop-opacity=".02"/></linearGradient></defs>';
 for(let i=0;i<5;i++){
   const v=i*max/4, yy=y(v);html+='<path class="gridline" d="M'+left+' '+yy+'H'+right+'"/><text x="0" y="'+(yy+4)+'">'+v+'</text>';
 }
 let count=w<460?4:6;
 for(let i=0;i<=count;i++){
   let t=from+i*(to-from)/count;
   html+='<text text-anchor="'+(i===0?'start':i===count?'end':'middle')+'" x="'+x(t)+'" y="'+(h-3)+'">'+stamp(t*1000)+'</text>'
 }
 const pts=data.map(([t,v])=>[x(t),y(v)]);
 let d='M'+pts[0].join(' ');
 for(let i=1;i<pts.length;i++){d+=' L'+pts[i].join(' ')}
 const last=pts.at(-1);
 html+='<path fill="url(#area)" d="'+d+'L'+last[0]+' '+bottom+'H'+pts[0][0]+'Z"/><path class="track" d="'+d+'"/>';
 html+='<circle cx="'+last[0]+'" cy="'+last[1]+'" fill="#c478ff42" r="9"/><circle cx="'+last[0]+'" cy="'+last[1]+'" fill="#e6bdff" stroke="#9c46fe" stroke-width="2" r="4"/><g id="focusLine"></g>';
 el.innerHTML=html;graph={data,pts,w,top,bottom};cursor=data.length-1;
 $('tooltip').hidden=true;
 $('rangeEnd').textContent=fresh()?'SAST':'Through '+dateStamp(to*1000)+' SAST';
}
function inspect(i){
 if(!graph)return;
 cursor=Math.max(0,Math.min(graph.pts.length-1,i));
 const [x,y]=graph.pts[cursor],[time,miners,open]=graph.data[cursor];
 $('focusLine').innerHTML='<path stroke="#d5c6ff" stroke-dasharray="3 3" stroke-width="1" d="M'+x+' '+graph.top+'V'+graph.bottom+'"/><circle fill="#d0ff53" cx="'+x+'" cy="'+y+'" r="4"/>';
 const tip=$('tooltip');tip.hidden=false;
 tip.innerHTML='<span class="tipTime">'+dateStamp(time*1000)+' SAST</span>'+miners+' miners · '+(open?'Open':'Closed');tip.style.left=Math.max(0,Math.min(graph.w-tip.offsetWidth,x>graph.w*.58?x-tip.offsetWidth-12:x+12))+'px'
}
$('plot').addEventListener('pointermove',e=>{
 if(!graph)return;const x=e.clientX-$('plot').getBoundingClientRect().left;
 inspect(graph.pts.reduce((a,r,i)=>Math.abs(r[0]-x)<Math.abs(graph.pts[a][0]-x)?i:a,0))
});
$('plot').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(cursor+(e.key==='ArrowLeft'?-1:1))}};
$('plot').onpointerleave=$('plot').onblur=()=>{$('tooltip').hidden=true;if($('focusLine'))$('focusLine').innerHTML=''};
all('[data-range]').forEach(b=>b.onclick=()=>{range=Number(b.dataset.range);all('[data-range]').forEach(e=>e.setAttribute('aria-pressed',e===b));drawChart()});
new ResizeObserver(drawChart).observe($('plot'));
function navigate(){
 const wasBuyer=document.body.dataset.page==='buyer';
 const tab=['sessions','network','buyer'].includes(location.hash.slice(1))?location.hash.slice(1):'overview';
 all('nav a').forEach(a=>a.hash==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 all('.page').forEach(p=>p.hidden=p.id!==tab);
 document.body.dataset.page=tab;
 document.title='FLOPPY • '+(tab==='buyer'?'Buyer':'Miner')+' dashboard';
 buyerView.activate(tab==='buyer');
 if(wasBuyer && tab!=='buyer')poll();
 requestAnimationFrame(drawChart);
}
all('nav a, .brand').forEach(a=>a.onclick=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();history.pushState(null,'',a.hash);navigate()});
window.addEventListener('popstate',navigate);
window.addEventListener('hashchange',navigate);
function dialog(title,body){$('modalTitle').textContent=title;$('modalBody').innerHTML=body;$('modal').showModal();$('modal').scrollTop=0}
$('closeDialog').onclick=()=>$('modal').close();
$('modal').onclick=e=>{if(e.target===$('modal')){const r=$('modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('modal').close()}};
$('more').onclick=()=>dialog('Activity · SAST','<ol>'+eventRows(40)+'</ol>');
$('about').onclick=()=>dialog('Data sources','<p><a target="_blank" rel="noopener" href="https://faucet.flop.network/limits">FLOP sponsorship limits ↗</a> update here every 20 seconds while this page is visible. The chart combines observed changes with sampled readings. Very short openings can be missed.</p><p><a target="_blank" rel="noopener" href="https://testnet.flopscan.io/">FLOPscan Testnet ↗</a> supplies miner registration, sessions and paid totals. Miner snapshots are scheduled every 15 minutes during the trial. GitHub scheduling and caching can add delay.</p><p>Times are South African Standard Time (UTC+2). Rental figures are estimates based on the scheduled run. Test FLOP have no guaranteed conversion value.</p>');
$('statusButton').onclick=()=>{
 const now=Date.now(), started=armed<=now;
 const history=started?miner+' was armed at '+localTime(armed)+'. '+pollText+'. ':'';
 const windowText=now>=cutoff?'The request window ended at '+localTime(cutoff)+'.':
  !started?'Automatic registration is awaiting setup.':
  stats.sponsored?'Sponsorship has been confirmed.':'One sponsorship request was authorized before '+localTime(cutoff)+'.';
 const projection=started && !stats.sponsored && now<cutoff
  ? '<p>At the block speeds measured on 17 Dec, 76 positions could become eligible for withdrawal on 18 Dec and another 157 on 19 Dec. A sponsor must withdraw before a position becomes available. Timing can change.</p>':'';
 dialog('Automatic registration','<p>'+safe(history+windowText)+'</p><p>The queue counts miners awaiting calibration. Sponsorship also needs a free position. Positions still count toward the limit while their stake is unbonding.</p>'+projection+'<p>The worker checks the GPU, HTTPS endpoint and sponsorship limits before submitting. An opening can close before the request arrives.</p><p>Registration, calibration and paid sessions are separate steps. This dashboard is read-only. It does not submit requests or control the GPU.</p>');
};
all('.metric').forEach((b,i)=>b.onclick=()=>{
 const info=[
  ['Test FLOP earned','Only payments recorded as paid on settled compute channels are included. The total excludes the sponsor’s stake, operating funds and any future airdrop.'],
  ['Compute sessions','View the Sessions tab for recent compute channels, settlement status and the amount paid. Private tests do not count as sessions.'],
  ['Estimated GPU spend','The '+gpu+' costs '+money(pricePerHour)+' per hour. Estimated cost uses elapsed time since '+localTime(launch)+', capped at '+money(duration*pricePerHour)+'. Early termination or billing adjustments can change the final charge.'],
  ['Rental deadline','The '+duration+'-hour rental runs from '+localTime(launch)+' to '+localTime(end)+'. The registration cutoff is '+localTime(cutoff)+', allowing '+Math.floor(reserve/60)+'h'+(reserve%60?' '+reserve%60+'m':'')+' for calibration and serving.']
 ]; if(i===1){history.pushState(null,'','#sessions');navigate();$('sessions').scrollIntoView({block:'nearest'});return}
 dialog(info[i][0],'<p>'+safe(info[i][1])+'</p>');
});
$('trip').onclick=()=>{
 const on=document.body.classList.toggle('trip');
 $('trip').setAttribute('aria-pressed',on);
 $('trip').title=on?'Return to standard colors':'Toggle trip mode';
};
async function read(url){const r=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10500)});if(!r.ok)throw Error();return r.json()}
function acceptStats(s){
 if(!s||!Number.isFinite(Date.parse(s.asOf))||Date.parse(s.asOf)>Date.now()+120000||!Array.isArray(s.queue))return;
 if(stats.asOf&&Date.parse(stats.asOf)>Date.parse(s.asOf))return;
 stats=s;drawData();
}
let apiTime=0;
async function telemetry(){
 // The raw CDN can keep serving a superseded snapshot across a branch update.
 if(Date.now()-apiTime>4*minute){
  apiTime=Date.now();
  try{
   const file=await read('https://api.github.com/repos/noodlespoodles/floppy/contents/stats.json?ref=telemetry');
   if(file.encoding!=='base64'||file.size>900000)throw Error();
   acceptStats(JSON.parse(atob(file.content)));
   return;
  }catch{}
 }
 acceptStats(await read('https://raw.githubusercontent.com/noodlespoodles/floppy/telemetry/stats.json'));
}
async function getGate(){
 try{
  const data=await read('https://faucet.flop.network/limits');
  const m=data.sponsor.miner,t=Date.parse(m.asOf);
  if(data.network!=='testnet'||data.stale||m.stale||!valid(t)||t<gateTime||Date.now()-t>180000||t>Date.now()+30000||!valid(m.automatic.uncalibrated)||!valid(m.capacity.used)||!valid(m.capacity.max))throw Error();
  gateOpen=m.status==='open'&&m.automatic.open===true&&!data.signingHeld&&!m.signingHeld&&!data.claimService.signingHeld&&m.capacity.used<m.capacity.max&&m.automatic.uncalibrated<m.automatic.max&&m.dailyNewSponsorships.used<m.dailyNewSponsorships.limit&&Number(m.dailyStakeBudget.usedFlop)<Number(m.dailyStakeBudget.limitFlop);
  gate=m;gateTime=t;liveOK=true;
  const r=[Math.floor(Date.now()/1000),m.automatic.uncalibrated,Number(gateOpen)];
  const prev=browserPoints.at(-1);
  if(!prev||r[1]!==prev[1]||r[2]!==prev[2]||r[0]-prev[0]>=120)browserPoints.push(r);
  browserPoints=browserPoints.filter(p=>p[0]>Date.now()/1000-172800).slice(-2300);
  try{localStorage.setItem('queueV1',JSON.stringify(browserPoints))}catch{}
 }catch{liveOK=false}
 lastPoll=Date.now();drawData();
}
async function poll(force=false){
 if(busy)return;busy=true;$('sync').classList.add('busy');
 const calls=[getGate()];
 if(!stats.asOf)calls.push(read('stats.json').then(acceptStats));
 if(force||Date.now()-lastStats>4*minute){
   lastStats=Date.now();
   calls.push(telemetry());
 }
 await Promise.allSettled(calls);
 busy=false;drawData();setTimeout(()=>$('sync').classList.remove('busy'),460);
}
const minerAbout=$('about').onclick;
$('about').onclick=()=>document.body.dataset.page==='buyer'?dialog('Buyer data',buyerView.sources):minerAbout();
function refresh(force=false){
 if(document.hidden)return;
 if(document.body.dataset.page==='buyer')return buyerView.refresh(force);
 return poll(force);
}
$('sync').onclick=()=>refresh(true);
document.addEventListener('visibilitychange',()=>refresh());
navigate();tick();if(document.body.dataset.page!=='buyer')refresh();setInterval(tick,1000);
setInterval(()=>refresh(),20000);
