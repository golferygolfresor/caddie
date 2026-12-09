/* Shot Studio — a 3D golfer and four setup cards for the shot Caddie has just planned.
   Based on Atila's "Golf Shot Studio" prototype. Club, carry and conditions come from Caddie (planShot);
   this file only decides how to stand, grip and swing, and draws it. No libraries, no network. */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// ball position (0 = centre, 1 = lead heel) and stance width per club
const GEO={Dr:[.9,1.03],'3W':[.66,.97],'5W':[.55,.94],'7W':[.44,.9],'3H':[.4,.87],'4H':[.33,.85],'5H':[.26,.82],'2i':[.37,.87],'3i':[.33,.85],'4i':[.27,.83],'5i':[.22,.8],'6i':[.15,.77],'7i':[.08,.74],'8i':[.02,.71],'9i':[0,.68],PW:[0,.62],GW:[0,.59],SW:[0,.56],LW:[0,.54],Pt:[.15,.52]};
const WOODS=['Dr','3W','5W','7W','3H','4H','5H'];
const LEN=['','Short stroke','Half swing','¾ swing','Full swing'];
const lenName=s=>s.type==='putt'?['','Short putt','Medium putt','Long putt','Long putt'][s.length]:LEN[s.length];
const TYPES={stock:'Stock shot',chip:'Chip & run',pitch:'Pitch shot',punch:'Low punch',escape:'Safe recovery',splash:'Bunker splash',putt:'Putt'};

/* ---------- setup: how to stand for this shot ---------- */
function setup(i){
  const lh=i.hand!=='R',dir=lh?-1:1,lead=lh?'Right':'Left',trail=lh?'Left':'Right';
  const k=GEO[i.k]?i.k:'7i',type=i.type,sand=i.lie==='gbunker',fw=i.lie==='fbunker',rough=i.lie==='lrough'||i.lie==='hrough';
  let [ball,width]=GEO[k],weight=k==='Dr'?45:50,grip=0,length=i.length||4,face='Square clubface',open=false,flight='Medium flight',
    stance='Balanced, soft knees, hinge from the hips.',
    gripTip='Hold the club in the fingers, both hands working as one unit, light enough that the forearms stay soft.',
    impact='Ball first, then brush the turf.',swing='Smooth, controlled swing. Finish in balance rather than chasing power.';
  if(k==='Dr'&&i.lie==='tee'){impact='Sweep upward through the teed ball.';flight='High launch'}
  else if(WOODS.includes(k))impact='Shallow, sweeping strike. Do not try to lift the ball.';
  if(rough){grip=2;ball=Math.min(ball,.07);impact='Steeper strike so less grass gets between face and ball. Expect less spin and more run.'}
  if(fw){grip=2;ball=.04;weight=55;stance='Feet settled just into the sand, lower body quiet.';impact='Ball first, hardly any sand.'}
  if(i.lie==='hardpan'){ball=Math.min(ball,0);weight=55;impact='Ball first. The club bounces if it meets the ground early.'}
  if(i.wet){ball=Math.min(ball,.04);weight=55}
  if(type==='chip'){ball=-.16;width=.47;weight=65;grip=3;length=1;open=true;flight='Low carry · more roll';stance='Stand close, narrow stance, pressure on the lead foot.';impact='Brush the turf at the ball.';swing='A putting-like stroke with quiet wrists. Land it early and let it roll.'}
  if(type==='pitch'){ball=0;width=.56;weight=60;grip=2;open=true;flight='High carry · little roll';impact='Use the loft and the bounce of the club. No scooping.';swing=LEN[length]+': the length of the backswing sets the distance, the tempo stays the same.'}
  if(type==='punch'){ball=-.3;width=.65;weight=65;grip=4;length=2;flight='Low, running';stance='Pressure forward, hands ahead of the ball.';impact='Ball first, low exit.';swing='Short backswing, low finish under the branches.'}
  if(type==='escape'){ball=0;width=.62;weight=60;grip=3;length=3;flight='Out and safe';stance='Firm stance, pressure slightly forward.';impact='Steep and committed. The grass will grab the club.';swing='Back to short grass is the whole job. Firm grip, no deceleration.'}
  if(type==='splash'){ball=.4;width=.9;weight=65;grip=2.5;open=true;face='Open clubface';flight='High, soft, out of sand';stance='Wide stance, feet worked into the sand, pressure forward.';gripTip='Open the face first, then take your grip. The other way round the face closes again at impact.';impact='Enter the sand 3–5 cm behind the ball and splash sand onto the green.';swing='Swing through the sand to a full finish. Slowing down leaves it in the bunker.'}
  if(type==='putt'){ball=.15;width=.53;weight=50;grip=0;open=false;face='Square putter face';flight='Roll only';stance='Eyes over or just inside the ball line.';gripTip='Your usual putting grip, palms facing each other, wrists quiet.';impact='Roll the ball along your start line.';swing='Rock the shoulders with a steady tempo. Length of stroke sets the distance.'}
  const sl={bal:'above',bbl:'below',up:'up',down:'down'}[i.slope]||'flat';
  if(sl==='up'){ball+=.12;stance+=' Shoulders parallel to the slope.'}
  if(sl==='down'){ball-=.12;stance+=' Shoulders parallel to the slope.'}
  if(sl==='above'){grip=Math.max(4,grip);stance+=' Stand taller and grip down.'}
  if(sl==='below'){width=Math.max(.8,width);stance+=' More knee flex, stay down through the shot.'}
  ball=clamp(ball,-.55,.92);
  const ballText=ball>.72?'Inside '+lead.toLowerCase()+' heel':ball>.24?'Toward '+lead.toLowerCase()+' foot':ball>.07?'Slightly forward':ball<-.08?'Toward '+trail.toLowerCase()+' foot':'Centre of stance';
  return{...i,k,lh,dir,lead,trail,sand,fw,rough,sl,type,ball,width,weight,grip,length,face,open,flight,stance,gripTip,impact,swing,ballText,tee:k==='Dr'&&i.lie==='tee'}
}

/* ---------- tiny 3D polygon renderer ---------- */
const V=(x,y,z)=>[x,y,z],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(a[0],a[1],a[2])||1)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const Z=V(0,0,1),LIGHT=unit(V(-.6,-.8,1.4));let polys=[];
const shadeCache={};
function col(h,k){const key=h+(k*24|0);if(shadeCache[key])return shadeCache[key];const s=h.slice(1);return shadeCache[key]='#'+[0,2,4].map(i=>Math.round(clamp(parseInt(s.slice(i,i+2),16)*k,0,255)).toString(16).padStart(2,'0')).join('')}
function poly(v,color){const n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));polys.push({v,color:col(color,.68+.32*Math.max(0,dot(n,LIGHT))),d:0})}
function ell(c,r,axes,color,steps=12,rings=7){axes=axes||[V(1,0,0),V(0,1,0),Z];const pts=[];for(let j=0;j<=rings;j++){const lat=-Math.PI/2+j*Math.PI/rings,cl=Math.cos(lat),sl=Math.sin(lat);pts[j]=[];for(let i=0;i<steps;i++){const a=i*Math.PI*2/steps;pts[j][i]=add(c,add(add(mul(axes[0],r[0]*cl*Math.cos(a)),mul(axes[1],r[1]*cl*Math.sin(a))),mul(axes[2],r[2]*sl)))}}for(let j=0;j<rings;j++)for(let i=0;i<steps;i++)poly([pts[j][i],pts[j][(i+1)%steps],pts[j+1][(i+1)%steps],pts[j+1][i]],color)}
function limb(a,b,r1,r2,color,n=10,caps=true){const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(dot(axis,Z))>.95?V(0,1,0):Z)),v=cross(axis,u);const ring=(p,r,i)=>add(p,add(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(v,r*Math.sin(i*2*Math.PI/n))));for(let i=0;i<n;i++)poly([ring(a,r1,i),ring(a,r1,i+1),ring(b,r2,i+1),ring(b,r2,i)],color);if(caps){ell(a,[r1,r1,r1],null,color,8,4);ell(b,[r2,r2,r2],null,color,8,4)}}
function box(c,r,axes,color){const pts=[];for(let i=0;i<8;i++)pts.push(add(c,add(add(mul(axes[0],(i&1?1:-1)*r[0]),mul(axes[1],(i&2?1:-1)*r[1])),mul(axes[2],(i&4?1:-1)*r[2]))));for(const f of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])poly(f.map(i=>pts[i]),color)}

/* ---------- pose: where every joint is at swing phase p (0 address · .42 top · .66 impact · 1 finish) ---------- */
function pose(s,p){
  const dir=s.dir,w=s.width*.35,leadX=dir*w,trailX=-dir*w,bx=dir*s.ball*w,by=-.72,tee=s.tee?.068:.023;
  const ground=(x,y)=>s.sl==='up'?dir*x*.17:s.sl==='down'?-dir*x*.17:s.sl==='above'?-y*.15:s.sl==='below'?y*.15:0;
  const b=V(bx,by,ground(bx,by)+tee);
  const len=[0,.16,.49,.78,1][s.length],putt=s.type==='putt';
  // t: -1 at the top of the backswing, 0 at address and impact, +1 at the finish
  const t=p<=.42?-p/.42:p<=.66?-(.66-p)/.24:(p-.66)/.34,back=Math.max(0,-t),thru=Math.max(0,t);
  const ease=x=>x*x*(3-2*x),eb=ease(back),et=ease(thru);
  // body turn: shoulders ~90° back, hips ~40°; through the ball the hips lead and the chest finishes facing the target
  const rot=dir*(-eb*1.5+et*1.75)*len*(putt?.25:1),hipTurn=dir*(-eb*.65+et*1.45)*len*(putt?0:1);
  const shift=dir*(.035*(s.weight-50)/15-eb*.03*len+et*.11*len);
  const feet=[V(leadX,.015,ground(leadX,.015)),V(trailX,.015,ground(trailX,.015))];if(s.open)feet[0][1]+=.075;
  const heel=putt?0:et*len;  // trail heel comes off the ground through the ball
  const hip=V(shift,-.005,.91+ground(0,0)+et*.02*len),sh=V(hip[0]+dir*(et*.05-eb*.02)*len,-.18+eb*.03+et*.12*len,1.40+ground(0,0)+et*.03*len),head=add(sh,V(dir*et*.02,-.075+et*.03,.23));
  const ax=V(Math.cos(rot),Math.sin(rot),0),az=unit(sub(sh,hip)),hax=V(Math.cos(hipTurn),Math.sin(hipTurn),0),hay=V(-Math.sin(hipTurn),Math.cos(hipTurn),0);
  const shoulders=[add(sh,mul(ax,dir*.205)),add(sh,mul(ax,-dir*.205))];
  const address=V(bx+dir*(s.sand||putt?0:.055),-.45,.91+ground(bx,-.45));
  // hands travel on an arc: away from the target, up and behind in the backswing; up over the lead shoulder in the finish
  let hands;
  if(putt)hands=V(address[0]+dir*t*len*.5,address[1],address[2]+Math.abs(t)*len*.05);
  else if(t<=0)hands=V(address[0]-dir*Math.sin(eb*1.75)*.55*len,address[1]+eb*.42*len,address[2]+(eb*.74+Math.sin(eb*Math.PI)*.05)*len);
  else hands=V(address[0]+dir*Math.sin(et*2.0)*.50*len,address[1]+et*.50*len,address[2]+(et*.80+Math.sin(et*Math.PI)*.05)*len);
  const addrShaft=unit(sub(b,address)),shaftLen=Math.hypot(...sub(b,address))-.024;
  // wrist hinge: the shaft turns about 250° from address to the top (pointing at the target), and mirrors that into the finish
  const a=putt?t*len*.35:(t<=0?-eb:et)*len*4.35;
  let shaftDir=unit(V(dir*Math.sin(a),addrShaft[1]*Math.cos(a)+(putt?0:.18*Math.abs(Math.sin(a/2))),addrShaft[2]*Math.cos(a)));
  let clubHead=add(hands,mul(shaftDir,shaftLen));
  if(p===0||Math.abs(p-.66)<.012){clubHead=add(b,V(-dir*(s.sand&&p>0?.05:.034),0,s.sand&&p>0?-.018:-.008));shaftDir=unit(sub(clubHead,hands))}
  return{feet,hip,sh,head,shoulders,hands,clubHead,shaftDir,ax,az,hax,hay,b,ground,t,heel}
}

/* ---------- SVG cards ---------- */
const defs=`<defs><linearGradient id="ssTurf" x2="0" y2="1"><stop stop-color="#dfe8d6"/><stop offset="1" stop-color="#b9cfa6"/></linearGradient><linearGradient id="ssShoe" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".65" stop-color="#d8ded8"/><stop offset="1" stop-color="#9eaaa3"/></linearGradient><linearGradient id="ssSkin" x2="1" y2=".8"><stop stop-color="#f4d0a8"/><stop offset=".5" stop-color="#d8a67f"/><stop offset="1" stop-color="#a97455"/></linearGradient><linearGradient id="ssGlove" x2="1" y2=".7"><stop stop-color="#fff"/><stop offset=".6" stop-color="#e3e5dd"/><stop offset="1" stop-color="#b2bcb2"/></linearGradient><linearGradient id="ssHandle" x2="1" y2="0"><stop stop-color="#142f27"/><stop offset=".45" stop-color="#527466"/><stop offset="1" stop-color="#102a23"/></linearGradient><radialGradient id="ssBall"><stop stop-color="#fff"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#c7d1c5"/></radialGradient><filter id="ssShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="1" dy="4" stdDeviation="3" flood-color="#294335" flood-opacity=".18"/></filter></defs>`;
const svg=(b,h=210)=>`<svg viewBox="0 0 360 ${h}" xmlns="http://www.w3.org/2000/svg" role="img">${defs}<rect width="360" height="${h}" fill="#EEF2E8"/>${b}</svg>`;
const text=(x,y,t,size=11,color='#22503C',anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="650" fill="${color}">${t}</text>`;
const arrow=(a,b,y)=>`<path d="M${a} ${y} H${b} l${-Math.sign(b-a)*9} -5 M${b} ${y} l${-Math.sign(b-a)*9} 5" fill="none" stroke="#22503C" stroke-width="2.5" stroke-linecap="round"/>`;
function stanceArt(s){const w=s.width*82,l=180+s.dir*w,t=180-s.dir*w,b=180+s.dir*s.ball*w,ly=s.open?144:137,ty=137;
  const shoe=(x,y,a,lead)=>`<g transform="translate(${x} ${y}) rotate(${a})" filter="url(#ssShadow)"><path d="M-15 28 Q-22 15 -18 -14 Q-17 -35 -2 -40 Q16 -40 19 -22 L19 22 Q16 37 3 39 Q-10 39 -15 28Z" fill="#82978a"/><path d="M-14 24 Q-19 10 -15 -15 Q-13 -32 -2 -34 Q13 -35 16 -20 L15 21 Q12 31 1 32 Q-9 33 -14 24Z" fill="url(#ssShoe)" stroke="#c1cec2"/><path d="M-11 -13 Q0 -21 12 -13 L10 6 Q0 1 -10 6Z" fill="#a5b2a9"/><path d="M-10 -10 H10 M-10 -4 H10 M-10 2 H10 M-8 8 H8" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/><path d="M-10 18 Q0 12 11 18 L10 26 Q0 31 -9 26Z" fill="${lead?'#22503C':'#7d9184'}"/></g>`;
  return svg(`<rect width="360" height="85" fill="url(#ssTurf)"/><path d="M20 61 H340" stroke="#fff" stroke-width="2" stroke-dasharray="7 5"/>${arrow(180,180+s.dir*140,27)}${text(180,16,'TARGET LINE',10)}<line x1="180" x2="180" y1="51" y2="191" stroke="#80988a" stroke-dasharray="4 4"/><line x1="${b}" x2="${b}" y1="67" y2="176" stroke="#B9391F" stroke-width="2" stroke-dasharray="4 4"/><circle cx="${b}" cy="61" r="9" fill="url(#ssBall)" stroke="#789783" filter="url(#ssShadow)"/>${text(b+(Math.abs(b-180)<24?(b>=180?26:-26):0),91,'BALL',10,'#B9391F')}${shoe(l,ly,-s.dir*12,true)}${shoe(t,ty,s.dir*6,false)}${text(l,199,s.lead+' foot · lead',11)}${text(t,199,s.trail+' foot',11)}`,215)}
function gripArt(s){const y=33+s.grip*6,mirrored=s.lh?'':'translate(360 0) scale(-1 1)';
  return svg(`<rect x="165" y="16" width="29" height="178" rx="11" fill="url(#ssHandle)"/><rect x="175" y="190" width="9" height="20" fill="#a8b8b5"/>${Array.from({length:18},(_,i)=>`<path d="M168 ${22+i*9} L191 ${27+i*9}" stroke="#b9d3c1" stroke-opacity=".23"/>`).join('')}${s.grip?`<path d="M150 16 H138 V${y} H150" fill="none" stroke="#B9391F" stroke-width="2"/>${text(131,(16+y)/2+4,s.grip+' cm',10,'#B9391F','end')}`:''}<g transform="${mirrored}" filter="url(#ssShadow)"><path d="M47 ${y+8} L91 ${y+3} Q110 ${y-9} 142 ${y+2} L171 ${y+3} Q190 ${y+3} 197 ${y+17} Q198 ${y+26} 189 ${y+31} L171 ${y+23} L161 ${y+41} Q150 ${y+57} 134 ${y+51} L99 ${y+42} L46 ${y+35}Z" fill="url(#ssGlove)" stroke="#a5b3a6" stroke-width="1.3"/><path d="M96 ${y+4} L103 ${y+42} M107 ${y+5} L114 ${y+43}" stroke="#b9c5b9" stroke-width="1.5"/><path d="M140 ${y+9} Q155 ${y+9} 171 ${y+27} M129 ${y+15} Q145 ${y+15} 160 ${y+36} M119 ${y+21} Q135 ${y+22} 149 ${y+44}" fill="none" stroke="#a2b2a4" stroke-width="2" stroke-linecap="round"/><path d="M310 ${y+91} L270 ${y+75} Q250 ${y+53} 220 ${y+46} L190 ${y+33} Q178 ${y+26} 173 ${y+35} Q171 ${y+42} 185 ${y+51} L200 ${y+61} L177 ${y+60} Q161 ${y+60} 159 ${y+70} Q158 ${y+77} 167 ${y+80} Q160 ${y+87} 170 ${y+94} Q165 ${y+104} 181 ${y+111} Q210 ${y+120} 238 ${y+103} L295 ${y+118}Z" fill="url(#ssSkin)" stroke="#ad815f" stroke-width="1.3"/><path d="M171 ${y+79} Q187 ${y+84} 202 ${y+83} M176 ${y+94} Q193 ${y+99} 206 ${y+94} M184 ${y+107} Q201 ${y+109} 215 ${y+102}" fill="none" stroke="#ad795b" stroke-width="1.5" stroke-linecap="round"/><path d="M180 ${y+34} Q189 ${y+35} 190 ${y+42} L184 ${y+45}" fill="#efc5a0" stroke="#bd9473"/></g>${text(s.lh?14:346,174,s.lead.toUpperCase()+' HAND',10,'#22503C',s.lh?'start':'end')}${text(s.lh?14:346,188,'On top · glove',10,'#5C6B60',s.lh?'start':'end')}${text(s.lh?346:14,174,s.trail.toUpperCase()+' HAND',10,'#22503C',s.lh?'end':'start')}${text(s.lh?346:14,188,'Below',10,'#5C6B60',s.lh?'end':'start')}`,210)}
function impactArt(s){const b=180,e=b+(s.sand?-s.dir*41:0),g=145,putt=s.type==='putt',driver=s.tee,y=driver?112:135;
  const path=putt?`M${b-s.dir*115} 135 H${b+s.dir*115}`:driver?`M${b-s.dir*120} 145 Q${b} 141 ${b+s.dir*110} 60`:`M${e-s.dir*105} 47 Q${e-s.dir*36} 99 ${e} ${g} Q${e+s.dir*46} ${s.sand?166:155} ${e+s.dir*100} 62`;
  return svg(`<rect y="145" width="360" height="65" fill="${s.sand||s.fw?'#D8C89B':'#a8c695'}"/><path d="M0 145 H360" stroke="#7c9d6e" stroke-width="2"/>${arrow(180,180+s.dir*135,20)}<path d="${path}" fill="none" stroke="#B9391F" stroke-width="3" stroke-dasharray="5 5" opacity=".75"/>${driver?'<path d="M180 125 V145" stroke="#a67b46" stroke-width="3"/>':''}<circle cx="180" cy="${y}" r="11" fill="url(#ssBall)" stroke="#91a398" filter="url(#ssShadow)"/><g transform="translate(${e-s.dir*20} ${driver?126:133}) rotate(${s.sand?s.dir*18:0})" filter="url(#ssShadow)"><path d="M0 0 L${-s.dir*43} -83" stroke="#879c98" stroke-width="5" stroke-linecap="round"/><path d="M-17 -5 Q-20 4 -13 9 H17 L21 -2 Q16 -8 -17 -5Z" fill="#81928e" stroke="#536d65"/><path d="M-13 -2 H14 M-13 1 H14 M-13 4 H14" stroke="#d7e2dd" stroke-width="1"/></g><circle cx="${e}" cy="${putt?135:145}" r="4" fill="#B9391F"/><path d="M${e} 151 V176" stroke="#B9391F" stroke-width="1.5"/>${text(e,190,s.sand?'SAND ENTRY':driver?'UPWARD STRIKE':'CONTACT ZONE',10,'#8A2A16')}${s.sand?text(180,204,'Club never touches the ball — the sand carries it',10,'#735e40'):''}`,210)}
function flightArt(s){const putt=s.type==='putt',low=['chip','punch'].includes(s.type),high=s.sand||s.type==='pitch',land=putt?26:low?(s.type==='chip'?110:170):high?275:s.type==='escape'?200:294,peak=low?112:high?8:36,x=v=>s.lh?360-v:v;
  return svg(`<path d="M0 155 Q80 140 150 156 T360 150 V210 H0Z" fill="#aecb9c"/><ellipse cx="${x(316)}" cy="157" rx="36" ry="10" fill="#87b783"/><path d="M${x(316)} 157 V83 l${s.dir*25} 9 l${-s.dir*25} 9" stroke="#22503C" fill="#B9391F" stroke-width="2"/>${!putt?`<path d="M${x(26)} 153 Q${x((land+26)/2)} ${peak} ${x(land)} 155" stroke="#22503C" stroke-width="3" stroke-dasharray="6 4" fill="none"/><circle cx="${x(land)}" cy="155" r="4" fill="#B9391F"/>`:''}${s.type==='escape'?'':`<path d="M${x(land)} 155 H${x(316)}" stroke="#B9391F" stroke-width="3" stroke-dasharray="4 4" opacity=".7"/>`}<circle cx="${x(26)}" cy="151" r="6" fill="url(#ssBall)" stroke="#809a85"/>${text(x(26),180,'BALL',10)}${!putt?text(x(land),195,s.type==='escape'?'FAIRWAY':'LANDS',10,'#8A2A16'):''}${text(x(316),180,'PIN',10)}${text(180,24,'SHAPE OF THE SHOT · NOT TO SCALE',10,'#5C6B60')}`,210)}

/* ---------- component ---------- */
const CSS=`.ss{margin-top:16px}.ss-card{background:#fff;border:1px solid var(--line,#C9D2C3);border-radius:8px;overflow:hidden;margin:12px 0}.ss-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 14px 10px}.ss-head h3{margin:0;font-size:19px}.ss-eye{font:700 10px/1.2 system-ui,sans-serif;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted,#5C6B60)}.ss-tabs{display:flex;gap:4px}.ss-tabs button{padding:8px 9px}.ss button{font:600 12px system-ui,sans-serif;border:1px solid var(--line,#C9D2C3);border-radius:6px;background:#fff;color:var(--ink,#1B241E);padding:8px 10px;min-height:36px;cursor:pointer;width:auto}.ss button.on{background:var(--green,#22503C);border-color:var(--green,#22503C);color:#fff}.ss-wrap{position:relative;background:#dce8d8}.ss-wrap canvas{display:block;width:100%;height:clamp(340px,96vw,500px);touch-action:pan-y;cursor:grab}.ss-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}.ss-labels span{position:absolute;transform:translate(-50%,-50%);font:600 11px system-ui,sans-serif;background:#ffffffeb;border-radius:5px;padding:4px 7px;white-space:nowrap;color:#22503C}.ss-zoom{position:absolute;right:10px;top:46px;display:flex;flex-direction:column;gap:5px}.ss .ss-zoom button{width:36px;min-height:36px;padding:0;font-size:18px;background:#ffffffe0}.ss-wrap canvas[hidden]{display:none}.ss-phase{position:absolute;top:12px;left:12px;font:700 11px system-ui,sans-serif;letter-spacing:1px;background:#ffffffd9;padding:6px 9px;border-radius:5px;pointer-events:none}.ss-hint{position:absolute;top:12px;right:10px;font:10px system-ui,sans-serif;color:#315849;background:#ffffffca;padding:4px 7px;border-radius:5px;pointer-events:none}.ss-play{padding:12px 14px 14px}.ss-ctl{display:flex;align-items:center;gap:10px}.ss-ctl input[type=range]{flex:1;accent-color:var(--green,#22503C);min-width:0;padding:0;border:0;background:none}.ss button.ss-go{background:var(--green,#22503C);color:#fff;border:0;font-weight:700;white-space:nowrap;padding:10px 14px}.ss-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:9px}.ss-steps button{padding:7px 2px;font-size:11px}.ss-3{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line,#C9D2C3)}.ss-3>div{padding:10px 12px;border-right:1px solid var(--line,#C9D2C3)}.ss-3>div:last-child{border:0}.ss-3 strong{display:block;margin-top:4px;font-size:14px}.ss-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ss-grid .ss-card{margin:0;padding:12px}.ss-grid h3{margin:3px 0 8px;font-size:17px}.ss-art{background:#EEF2E8;border-radius:6px;overflow:hidden;margin-bottom:8px}.ss-art svg{display:block;width:100%;height:auto}.ss-desc{font-size:14px;color:var(--muted,#5C6B60);margin:6px 0 0}.ss-bar{height:9px;border-radius:9px;background:#aab9aa;overflow:hidden;margin:8px 0 4px}.ss-bar i{display:block;height:100%;background:var(--green,#22503C)}.ss-leg{display:flex;justify-content:space-between;font-size:12px;color:var(--muted,#5C6B60)}.ss-len{display:flex;gap:5px;margin:8px 0 4px}.ss-len i{flex:1;height:7px;background:#e0e9de;border-radius:7px}.ss-len i.on{background:var(--green,#22503C)}.ss-foot{font-size:12px;color:var(--muted,#5C6B60);margin:10px 0 0}@media(max-width:560px){.ss-grid{grid-template-columns:1fr}}`;
const HTML=`<div class="ss-card"><div class="ss-head"><div><div class="ss-eye" data-r="type"></div><h3>Address &amp; swing</h3></div><div class="ss-tabs"><button data-view="front" class="on">Face-on</button><button data-view="side">Down line</button><button data-view="top">Above</button><button data-view="orbit">3D</button></div></div>
<div class="ss-wrap"><canvas class="ss-2d" aria-label="Three-dimensional golfer showing stance, club and ball position for this shot"></canvas><canvas class="ss-3d" hidden aria-label="Three-dimensional golfer showing stance, club and ball position for this shot"></canvas><div class="ss-labels" data-r="labels"></div><div class="ss-phase" data-r="phase">ADDRESS</div><div class="ss-hint">Drag sideways to rotate</div><div class="ss-zoom" hidden data-r="zoom"><button data-zoom="-1" aria-label="Zoom in">+</button><button data-zoom="1" aria-label="Zoom out">−</button></div></div>
<div class="ss-play"><div class="ss-ctl"><button class="ss-go" data-r="play">▶ Slow motion</button><input type="range" min="0" max="100" value="0" aria-label="Swing position"><button data-r="reset" aria-label="Back to address">↺</button></div><div class="ss-steps"><button data-phase="0" class="on">Address</button><button data-phase="42">Top</button><button data-phase="66">Impact</button><button data-phase="100">Finish</button></div></div>
<div class="ss-3"><div><div class="ss-eye">Ball</div><strong data-r="ballShort"></strong></div><div><div class="ss-eye">Grip</div><strong data-r="gripShort"></strong></div><div><div class="ss-eye">Swing</div><strong data-r="swingShort"></strong></div></div></div>
<div class="ss-grid"><div class="ss-card"><div class="ss-eye">Feet &amp; ball</div><h3>From above</h3><div class="ss-art" data-r="stance"></div><strong data-r="stanceText"></strong><div class="ss-bar"><i data-r="pressure"></i></div><div class="ss-leg" data-r="pressureText"></div><p class="ss-desc" data-r="stanceTip"></p></div>
<div class="ss-card"><div class="ss-eye">Hands</div><h3>Grip</h3><div class="ss-art" data-r="gripArt"></div><strong data-r="gripText"></strong><p class="ss-desc" data-r="gripTip"></p></div>
<div class="ss-card"><div class="ss-eye">Impact</div><h3>Club &amp; contact</h3><div class="ss-art" data-r="impactArt"></div><strong data-r="impactText"></strong><p class="ss-desc" data-r="impactTip"></p></div>
<div class="ss-card"><div class="ss-eye">Swing control</div><h3>Length &amp; flight</h3><div class="ss-art" data-r="flightArt"></div><strong data-r="lengthText"></strong><div class="ss-len" data-r="lengthBar"></div><div class="ss-leg"><span>Short</span><span>Full</span></div><p class="ss-desc" data-r="swingTip"></p></div></div>
<p class="ss-foot">An instructional picture, not a measurement of your swing. Practice aid: advice on club or swing from a device is not allowed during a competition round (Rule 4.3).</p>`;

let root=null,C=null,C3=null,ctx=null,S=null,R={},angle=0,elev=.13,view='front',phase=0,playing=false,start=0,frame=0,drag=null,g3=null,az3=0,el3=.1,loading=false;
const CLUB3=k=>k==='Dr'?'driver':WOODS.includes(k)?'wood':k==='Pt'?'putter':['PW','GW','SW','LW'].includes(k)?'wedge':'iron';

function labels3d(){const L=R.labels;if(!L)return;if(!g3||phase>=.035){L.innerHTML='';return}
  const a=g3.anchors(),w=C3.clientWidth,h=C3.clientHeight,top=view==='top',sx=Math.abs(a.lead[0]-a.trail[0])>30?Math.sign(a.lead[0]-a.trail[0]):0,placed=[];
  const items=[[a.target,'TARGET','#22503C',0,-18],[a.lead,S.lead.toUpperCase()+' FOOT','#22503C',sx*46,top?-34:26],[a.trail,S.trail.toUpperCase()+' FOOT','#5C6B60',-sx*46,top?-34:26],[a.ball,'BALL','#B9391F',0,top?26:(a.ball[1]+56>h?-24:30)]];
  L.innerHTML=items.map(([q,t,c,dx,dy])=>{const tw=t.length*7.8+20;let x=clamp(q[0]+dx,tw/2+4,w-tw/2-4),y=clamp(q[1]+dy,14,h-14);for(let n=0;n<6&&placed.some(r=>Math.abs(r.x-x)<(r.w+tw)/2+4&&Math.abs(r.y-y)<24);n++)y+=dy<0?-25:25;y=clamp(y,14,h-14);placed.push({x,y,w:tw});return `<span style="left:${x}px;top:${y}px;color:${c}">${t}</span>`}).join('')}
function renderScene(){
  if(g3&&S){g3.az=az3;g3.el=el3;g3.setPhase(phase);labels3d();return}
  if(!S||!C)return;const rect=C.getBoundingClientRect(),DPR=Math.min(window.devicePixelRatio||1,2),w=rect.width,h=rect.height;if(w<1)return;
  if(C.width!==Math.round(w*DPR)||C.height!==Math.round(h*DPR)){C.width=Math.round(w*DPR);C.height=Math.round(h*DPR)}ctx.setTransform(DPR,0,0,DPR,0,0);
  const s=S,p=pose(s,phase),co=Math.cos(angle),si=Math.sin(angle),ce=Math.cos(elev),se=Math.sin(elev),cam=V(si*ce,-co*ce,se),right=V(co,si,0),up=V(-si*se,co*se,ce);
  let scale=Math.min(w/2.5,h/2.95),origin=V(0,-.22,.80);if(view==='top'){scale=Math.min(w/2.4,h/2.2);origin=V(0,-.28,0)}
  const project=v=>{const q=sub(v,origin);return[w/2+dot(q,right)*scale,h/2-dot(q,up)*scale]};
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#F4F7EF');bg.addColorStop(1,'#d3e0cb');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const path=(vs,fill,stroke,width=1)=>{ctx.beginPath();for(let i=0;i<vs.length;i++){const q=project(vs[i]);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])}if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}};
  const g=(x,y,z=0)=>V(x,y,p.ground(x,y)+z);
  const terrain=s.sand||s.fw?'#D8C89B':s.lie==='hrough'?'#85a269':s.lie==='lrough'?'#9cb77e':s.lie==='hardpan'?'#b6ad8d':s.lie==='green'?'#a7cf9a':'#b2cb99';
  path([g(-2.5,-2.3),g(2.5,-2.3),g(2.5,1.4),g(-2.5,1.4)],terrain);
  for(let i=-2.5;i<=2.5;i+=.5)path([g(i,-2.3,.001),g(i,1.4,.001)],null,'#526e4918');for(let i=-2;i<1.4;i+=.5)path([g(-2.5,i,.001),g(2.5,i,.001)],null,'#526e4918');
  if(s.rough||s.sand||s.fw){for(let i=0;i<120;i++){const x=Math.sin(i*78.23)*1.65,y=-.45+Math.sin(i*49.21)*1.05;if(s.sand||s.fw){const q=project(g(x,y,.001));ctx.fillStyle='#b2a17b55';ctx.fillRect(q[0],q[1],1.7,1.2)}else path([g(x,y),g(x+.018,y-.015,s.lie==='hrough'?.07:.035)],null,'#496b4280',1)}}
  const shadow=project(g(0,0,.002));ctx.fillStyle='#314e3122';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],scale*.44,scale*(view==='top'?.3:.10),0,0,2*Math.PI);ctx.fill();
  const lineY=p.b[1],targetX=s.dir*1.35;ctx.setLineDash([6,5]);path([g(-s.dir*1.1,lineY,.006),g(targetX,lineY,.006)],null,'#ffffff',2);path([g(p.b[0],lineY,.006),g(p.b[0],.19,.006)],null,'#B9391F',2);ctx.setLineDash([]);
  path([g(targetX,lineY,.01),g(targetX-s.dir*.11,lineY-.055,.01),g(targetX-s.dir*.11,lineY+.055,.01)],'#fff');
  polys=[];
  const skin='#d9a883',shirt='#22503C',pants='#343f44',shoe='#e9ece6',sole='#657168',{feet,hip,sh,head,shoulders,hands,clubHead,shaftDir,ax,az,hax,hay}=p;
  ell(hip,[.16,.108,.13],[hax,hay,Z],pants);const bodyAxes=[ax,unit(cross(az,ax)),az];
  ell(mix(hip,sh,.52),[.19,.117,.31],bodyAxes,shirt);ell(add(sh,V(0,0,-.045)),[.214,.115,.12],bodyAxes,shirt);ell(mix(hip,sh,.12),[.166,.112,.075],bodyAxes,'#1c3f31');
  for(let i=0;i<2;i++){const lift=i===1?p.heel:0,f=feet[i],sign=i===0?s.dir:-s.dir,hp=add(hip,mul(hax,sign*.094));
    // through the ball the trail knee drives toward the target and the heel comes up
    const knee=V((hp[0]+f[0])*.5+s.dir*lift*.16,-.115-lift*.03,.48+p.ground(f[0],f[1])),ank=add(f,V(s.dir*lift*.03,-lift*.02,.10+lift*.09));
    limb(hp,knee,.092,.063,pants);limb(knee,ank,.064,.044,pants);
    const fa=i===0?-s.dir*.18:s.dir*(.08-lift*.5),fx=V(Math.cos(fa),Math.sin(fa),0),fy=V(-Math.sin(fa),Math.cos(fa),0),tilt=lift*.55,fyT=unit(V(fy[0],fy[1],tilt)),fzT=unit(cross(fx,fyT)),fc=add(f,V(s.dir*lift*.02,-.068,.040+lift*.035));
    ell(fc,[.065,.135,.033],[fx,fyT,fzT],sole,10,5);ell(add(fc,mul(fzT,.025)),[.062,.13,.052],[fx,fyT,fzT],shoe,10,6)}
  limb(add(sh,V(0,0,.035)),add(head,V(0,0,-.071)),.065,.052,skin,8,false);ell(head,[.092,.085,.122],bodyAxes,skin,14,9);
  const fwd=mul(bodyAxes[1],-1);ell(add(head,add(mul(fwd,.084),V(0,0,-.003))),[.023,.027,.033],null,skin,6,4);
  ell(add(head,V(0,0,.078)),[.098,.093,.064],bodyAxes,'#173A2B',12,6);ell(add(head,add(mul(fwd,.072),V(0,0,.065))),[.097,.10,.013],bodyAxes,'#173A2B',12,4);
  for(let i=0;i<2;i++){const a=shoulders[i],sign=i===0?s.dir:-s.dir,wr=add(hands,mul(shaftDir,i===0?-.025:.037));let el=mix(a,wr,.5);el=add(el,V(sign*.058,.065,.01));
    limb(a,mix(a,el,.52),.071,.065,shirt);limb(mix(a,el,.52),el,.05,.041,skin,8);limb(el,wr,.043,.029,skin,8);
    let hu=cross(shaftDir,V(0,1,0));hu=Math.hypot(...hu)<.01?V(1,0,0):unit(hu);ell(wr,[.032,.025,.060],[hu,cross(shaftDir,hu),shaftDir],i===0?'#f2f2e9':skin,10,6)}
  const shaftTop=add(hands,mul(shaftDir,-.095-s.grip*.01));limb(shaftTop,clubHead,.006,.005,'#a2b1b1',6,false);limb(shaftTop,add(shaftTop,mul(shaftDir,.25)),.015,.012,'#273d35',8,false);
  let clubAxis=V(1,0,0),depthAxis=V(0,1,0);if(s.face.startsWith('Open')){const a=s.dir*.33;clubAxis=V(Math.cos(a),Math.sin(a),0);depthAxis=V(-Math.sin(a),Math.cos(a),0)}
  if(WOODS.includes(s.k))ell(clubHead,[.058,.047,.027],[clubAxis,depthAxis,Z],'#263e39',10,6);else box(clubHead,[.039,.017,.021],[clubAxis,depthAxis,Z],'#a5b1b2');
  if(s.tee)limb(g(p.b[0],p.b[1]),add(p.b,V(0,0,-.018)),.005,.005,'#bc8441',6,false);ell(p.b,[.0215,.0215,.0215],null,'#ffffff',10,6);
  for(const f of polys){let d=0;for(const q of f.v)d+=dot(q,cam);f.d=d/f.v.length}polys.sort((a,b)=>a.d-b.d);
  for(const f of polys)path(f.v,f.color,f.color,.45);
  if(phase<.035){ // labels only at address, spread so they never sit on top of each other
    ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';const placed=[];
    const tag=(v,txt,color,dx,dy)=>{const q=project(v),tw=ctx.measureText(txt).width+14;let x=clamp(q[0]+dx,tw/2+4,w-tw/2-4),y=clamp(q[1]+dy,16,h-34);
      for(let n=0;n<6&&placed.some(r=>Math.abs(r.x-x)<(r.w+tw)/2+4&&Math.abs(r.y-y)<23);n++)y+=dy<0?-24:24;y=clamp(y,16,h-14);placed.push({x,y,w:tw});
      ctx.fillStyle='#ffffffeb';ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x-tw/2,y-10,tw,21,5);else ctx.rect(x-tw/2,y-10,tw,21);ctx.fill();ctx.fillStyle=color;ctx.fillText(txt,x,y)};
    const qa=project(feet[0]),qb=project(feet[1]),sx=Math.abs(qa[0]-qb[0])>30?Math.sign(qa[0]-qb[0]):0;
    tag(feet[0],s.lead.toUpperCase()+' FOOT','#22503C',sx*46,view==='top'?-34:30);tag(feet[1],s.trail.toUpperCase()+' FOOT','#5C6B60',-sx*46,view==='top'?-34:30);tag(add(p.b,V(0,0,.015)),'BALL','#B9391F',0,view==='top'?26:44);tag(g(targetX,lineY,.02),'TARGET','#22503C',0,-16)}
}
function setPhase(v){phase=clamp(v,0,1);root.querySelector('input[type=range]').value=Math.round(phase*100);
  R.phase.textContent=phase===0?'ADDRESS':phase<.4?'BACKSWING':phase<.46?'TOP OF BACKSWING':phase<.64?'DOWNSWING':phase<.70?'IMPACT':phase<.98?'FOLLOW-THROUGH':'FINISH';
  root.querySelectorAll('[data-phase]').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.phase/100-phase)<.025));renderScene()}
function stop(){playing=false;cancelAnimationFrame(frame);if(R.play)R.play.textContent='▶ Slow motion'}
function camera(v){view=v;[angle,elev]=v==='front'?[0,.13]:v==='side'?[-S.dir*Math.PI/2,.20]:v==='top'?[0,Math.PI/2-.001]:[-S.dir*.56,.36];[az3,el3]=v==='front'?[0,.10]:v==='side'?[-S.dir*Math.PI/2,.14]:v==='top'?[0,1.45]:[S.dir*.6,.22];root.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===v));renderScene()}
function build(el){
  if(!document.getElementById('ss-css')){const st=document.createElement('style');st.id='ss-css';st.textContent=CSS;document.head.appendChild(st)}
  root=el;el.className='ss';el.innerHTML=HTML;C=el.querySelector('canvas.ss-2d');C3=el.querySelector('canvas.ss-3d');ctx=C.getContext('2d');g3=null;R={};el.querySelectorAll('[data-r]').forEach(n=>R[n.dataset.r]=n);
  el.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>camera(b.dataset.view));
  el.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>{stop();setPhase(+b.dataset.phase/100)});
  const range=el.querySelector('input[type=range]');range.oninput=()=>{stop();setPhase(range.value/100)};R.reset.onclick=()=>{stop();setPhase(0)};
  R.play.onclick=()=>{if(playing){stop();return}playing=true;const DUR=4200;start=performance.now()-((phase>=.99?0:phase)*DUR);R.play.textContent='❚❚ Pause';
    const tick=now=>{if(!playing)return;setPhase((now-start)/DUR);if(phase<1)frame=requestAnimationFrame(tick);else stop()};frame=requestAnimationFrame(tick)};
  for(const cv of [C,C3]){
    cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,a:angle,el:elev,a3:az3,e3:el3};try{cv.setPointerCapture(e.pointerId)}catch(_){}};
    cv.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;angle=drag.a+dx*.012;az3=drag.a3-dx*.011;if(e.pointerType==='mouse'){elev=clamp(drag.el+dy*.008,.05,1.54);el3=clamp(drag.e3+dy*.008,.03,1.45)}view='orbit';root.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view==='orbit'));renderScene()};
    cv.onpointerup=cv.onpointercancel=()=>drag=null}
  el.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{if(g3){g3.dist=clamp(g3.dist+(+b.dataset.zoom)*.6,3.2,8);renderScene()}});
  if(window.ResizeObserver)new ResizeObserver(()=>{if(g3)g3.resize();renderScene()}).observe(el.querySelector('.ss-wrap'));
  load3d();
}
function opts3d(s){return{hand:s.lh?'L':'R',ball:s.ball,width:s.width,lie:s.lie,club:CLUB3(s.k),length:s.length,type:s.type,open:s.open,weight:s.weight,tee:s.tee}}
// the smooth 3D golfer needs WebGL and a one-time download; until it is there (or if the phone cannot do it) the simple drawing stays
function load3d(){if(g3||loading||window.SS_NO3D)return;loading=true;import('./golfer3d.js').then(m=>{loading=false;if(!C3||!C3.isConnected)return;
    C3.hidden=false;C.hidden=true;try{g3=new m.Golfer3D(C3);g3.resize();if(S)g3.setOptions(opts3d(S));R.zoom.hidden=false;renderScene()}catch(e){g3=null;C3.hidden=true;C.hidden=false;console.warn('3D golfer unavailable',e);renderScene()}}).catch(e=>{loading=false;console.warn('3D golfer not loaded',e)})}
function show(el,input){
  if(!el)return;if(root!==el||!el.firstChild)build(el);stop();S=setup(input);const s=S;phase=0;
  R.type.textContent=TYPES[s.type]+' · '+s.name+' · '+(s.lh?'left-handed':'right-handed');
  R.ballShort.textContent=s.ballText;R.gripShort.textContent=s.grip?'Down '+s.grip+' cm':'Full length';R.swingShort.textContent=lenName(s);
  R.stance.innerHTML=stanceArt(s);R.gripArt.innerHTML=gripArt(s);R.impactArt.innerHTML=impactArt(s);R.flightArt.innerHTML=flightArt(s);
  R.stanceText.textContent=s.ballText+' · '+(s.width>.84?'wide':s.width>.63?'medium':'narrow')+' stance';R.pressure.style.width=s.weight+'%';
  R.pressureText.innerHTML=`<span>${s.lead} foot (lead) ${s.weight}%</span><span>${s.trail} foot ${100-s.weight}%</span>`;R.stanceTip.textContent=s.stance;
  R.gripText.textContent=s.lead+' hand on top · '+(s.grip?'grip down '+s.grip+' cm':'hold at full length');R.gripTip.textContent=s.gripTip;
  R.impactText.textContent=s.face;R.impactTip.textContent=s.impact;R.lengthText.textContent=lenName(s)+' · '+s.flight;
  R.lengthBar.innerHTML=Array.from({length:4},(_,i)=>`<i class="${i<s.length?'on':''}"></i>`).join('');R.swingTip.textContent=s.swing;
  if(g3)g3.setOptions(opts3d(S));camera(view==='orbit'?'front':view);setPhase(0);
}
window.Studio={show,setup,_debug:()=>({polys:polys.length,setPhase,camera,renderScene,g3})};
})();
