'use strict';
// Build a layered screen print with a rotating iris and two rings of solar flares.
function buyerPoster(){
 const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
 const ink='#150927',hot='#ff48ac',mango='#ff8a37',gold='#ffe552',aqua='#46f6e7';
 const stripes=['#481aad','#a04bff','#ff49ac','#ff7647','#ffde49','#cfff50','#32decd','#1674d6','#6122cf'];
 const stroke=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
 const rainbow=(d,width,n=0)=>stroke(d,ink,width+7)+repeat(8,k=>stroke(d,stripes[(n+k)%9],width*(8-k)/8-2)+stroke(d,ink,width*(7-k)/8));
 const glow=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="${c}" d="M0 -18 Q2 -2 14 0 Q2 2 0 18 Q-2 2 -14 0 Q-2 -2 0 -18Z"/><circle r="2" fill="#fff"/></g>`;
 let seed=219;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 const stars=repeat(210,i=>{
   const x=Math.round(rnd()*1440),y=Math.round(rnd()*364);
   const c=[gold,'#c59cff',aqua,'#fdb1ee','#fff'][i%5];
   if(x<585 && y>34 && y<316)return '';
   return i%6===0?glow(x,y,0.25+rnd()*.65,c):`<circle fill="${c}" cx="${x}" cy="${y}" r="${.6+1.35*rnd()}"/>`;
 });
 const orb=`<g transform="translate(704 94) rotate(-26)">
  <ellipse rx="90" ry="19" fill="none" stroke="${ink}" stroke-width="17"/>
  <ellipse rx="90" ry="19" fill="none" stroke="#fb71e0" stroke-width="9"/>
  <circle r="52" fill="url(#saturn)" stroke="${ink}" stroke-width="5"/>
  <g clip-path="url(#planetClip)" transform="rotate(8)">
  ${repeat(8,i=>stroke(`M-60 ${i*15-63}q47 31 120 -4`,['#f14dd5','#ffbd69','#fff798','#dd34c8','#7735c8','#47148d','#e348df','#8820e0'][i],i%2?10:5))}
  </g><path d="M-90 0a90 19 0 0 0 180 0" fill="none" stroke="${ink}" stroke-width="16"/>
  <path d="M-90 0a90 19 0 0 0 180 0" fill="none" stroke="#ffc7fb" stroke-width="8"/>
  </g>`;
 const petals=(n,r,color)=>repeat(n,i=>`<g transform="rotate(${i*360/n}) scale(${r})">
  <path d="M-21 -111 Q-42 -166 8 -195 C-6 -164 48 -155 21 -111Z" fill="${color[i%color.length]}" stroke="${ink}" stroke-width="4"/>
  <path d="M-10 -120 Q-27 -151 1 -176 Q-9 -156 14 -132 L9 -120Z" fill="${i%2?hot:mango}"/>
  <circle cy="-144" r="3.5" fill="${ink}"/></g>`);
 const eye=`<g transform="translate(1030 173) rotate(-8)">
  <circle r="174" fill="${ink}" stroke="#ff74d6" stroke-width="3" stroke-dasharray="2 9"/>
  <g class="solarOuter">${petals(24,1.095,['#bd66fc','#ff80d7','#47d2ff'])}</g>
  <g class="solarInner">${petals(20,.844,[gold,'#ffad36'])}</g>
  <circle r="108" fill="#ff4b78" stroke="${ink}" stroke-width="5"/>
  <circle r="95" fill="#ffac35" stroke="${ink}" stroke-width="3" stroke-dasharray="1 9"/>
  ${repeat(13,i=>`<path d="M0 -60q-7 -22 0 -41q8 24 5 41Z" transform="scale(1.38 1) rotate(${i*12-72})" fill="${ink}"/>`)}
  <path d="M-159 0Q-10 -155 159 0Q10 150 -159 0Z" fill="${aqua}" stroke="${ink}" stroke-width="8"/>
  <path d="M-140 0Q0 -126 140 0Q0 121 -140 0Z" fill="#fff9c4" stroke="${ink}" stroke-width="5"/>
  <circle r="67" stroke="${ink}" stroke-width="7" fill="#3ff4d5"/>
  ${repeat(36,i=>`<path transform="rotate(${i*10})" d="M-1 -62l-2 15h6Z" fill="#21346d"/>`)}
  <circle r="50" fill="${ink}"/>
  <g class="irisSpin">${repeat(3,i=>`<path transform="rotate(${i*120})" d="M-4 2 C-8 -2 4 -30 40 -8 C60 24 19 50 0 45 C24 42 42 20 30 3 Q14 -12 -4 2Z" fill="${['#ceff30',hot,'#9771ff'][i]}"/>`)}</g>
  <circle r="11" fill="${ink}"/><circle cx="-28" cy="-31" r="10" fill="white"/>
  ${glow(17,11,.88,'white')}${glow(-93,3,.54,hot)}${glow(93,3,.54,hot)}
  </g>`;
 // Each row of the floor bends further away from the horizon.
 const pt=(u,v)=>[910+u*(36+v*48)+40*Math.sin(v*3+u*.23),
  281+v*112+30*Math.cos(u*.43+v*1.5)+17*Math.sin(u*.24-v)].map(Math.round).join(' ');
 const floor=repeat(7,j=>repeat(35,i=>{
  const u=i-20,v=((j+1)/7)**2,w=(j/7)**2;
  return `<path fill="${(i+j)%2?ink:['#825aff','#b271ff','#f789e3','#ff94b5','#ffbd74','#ffdd5e','#fff6a3'][j]}" d="M${pt(u,w)} L${pt(u+1,w)} ${pt(u+1,v)} ${pt(u,v)} Z" stroke="${ink}" stroke-width="1.1"/>`;
 }));
 const curls=repeat(8,i=>`<g transform="translate(${[648,746,823,1143,1220,636,1332,1286][i]} ${[172,172,44,30,274,268,103,195][i]}) rotate(${12+i*54}) scale(${.66+i%4*.13})">
   ${repeat(9,j=>`<ellipse transform="rotate(${j*40})" cy="-16" rx="7" ry="14" fill="${[hot,gold,aqua][i%3]}" stroke="${ink}" stroke-width="3"/>`)}
   <circle r="11" fill="${i%2?hot:gold}" stroke="${ink}" stroke-width="3"/>
   <path d="M-4 -4v3M4 -4v3M-5 2q5 7 10 0" stroke="${ink}" stroke-width="2.2" fill="none"/></g>`);
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 364" preserveAspectRatio="none" fill="none" stroke="none">
  <defs>
   <radialGradient id="sky" cx=".68" cy=".52" r=".71"><stop stop-color="#9317a1"/><stop offset=".54" stop-color="#311053"/><stop offset="1" stop-color="#170c30"/></radialGradient>
   <linearGradient id="saturn" x2="0" y2="1"><stop stop-color="${gold}"/><stop offset=".5" stop-color="${hot}"/><stop offset="1" stop-color="#711bde"/></linearGradient>
   <clipPath id="planetClip"><circle r="50"/></clipPath>
  </defs>
  <rect width="1440" height="364" fill="url(#sky)"/>
  ${repeat(10,i=>stroke(`M${160-i*30} -10 C 592 ${140-i*13} 667 ${-66-i*12} 939 67`,'#5e257a',1.3))}
  ${stars}
  ${rainbow('M 315 444 C 601 427 598 163 758 236 S 947 349 1041 112',107)}
  ${rainbow('M 1051 130 C 1248 71 1359 163 1416 -54',140,2)}
  ${orb}
  ${floor}
  ${eye}
  ${rainbow('M 1037 469 C 1210 277 1252 403 1382 215 Q1439 135 1506 137',153,1)}
  ${rainbow('M -54 288 Q 69 407 242 372 T 582 399 Q 736 473 864 368',69,2)}
  ${rainbow('M -85 141 C 98 124 -24 -41 229 -48',66,1)}
  ${curls}
  ${glow(52,197,.92,gold)}${glow(535,251,1.16,aqua)}${glow(580,116,1.34,hot)}${glow(1274,45,1.38,gold)}${glow(1391,129,1.52,aqua)}${glow(817,148,1.08,gold)}
 </svg>`;
}
