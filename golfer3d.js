// Golfer3D — smooth-shaded 3D golfer for Caddie's Shot Studio (three.js).
// Space: +X = target (for a right-hander), +Y = up, +Z = toward the ball. A left-hander is the mirror image (root.scale.x = -1).
import * as THREE from './three.module.min.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), D=Math.PI/180;
const X=V(1,0,0),Y=V(0,1,0),Zv=V(0,0,1);

/* ---------- swing checkpoints (right-handed, metres). t = slider position ---------- */
// hands: grip midpoint · shaft: direction from hands to clubhead · sh/hip: turn in degrees (− = away from target)
// shift: pelvis toward target · bend: forward spine tilt · side: spine tilt away from target · rise: pelvis height change
// heel: trail heel lift 0..1 · head: head turn toward target
const KEYS=[
 {t:0,   name:'Address',        hands:[0.03,0.80,0.44], shaft:null,            sh:0,   hip:0,  shift:0,    bend:29, side:4,  rise:0,    heel:0,   head:0},
 {t:.12, name:'Takeaway',       hands:[-0.40,0.86,0.34],shaft:[-1,0.02,0.06],  sh:-32, hip:-10,shift:-.02, bend:29, side:3,  rise:0,    heel:0,   head:0},
 {t:.26, name:'Halfway back',   hands:[-0.58,1.22,0.06],shaft:[-0.10,0.97,-0.22],sh:-65,hip:-26,shift:-.03, bend:29, side:1,  rise:0,    heel:0,   head:0},
 {t:.42, name:'Top',            hands:[-0.30,1.74,-0.24],shaft:[0.95,0.12,-0.28],sh:-98,hip:-42,shift:-.02, bend:28, side:-2, rise:.01,  heel:0,   head:0},
 {t:.52, name:'Downswing',      hands:[-0.46,1.24,-0.02],shaft:[-0.30,0.80,-0.52],sh:-60,hip:-12,shift:.04,  bend:30, side:6,  rise:-.02, heel:.05, head:0},
 {t:.60, name:'Delivery',       hands:[-0.24,0.88,0.33],shaft:[-0.97,0.06,-0.22], sh:-25,hip:18, shift:.08,  bend:31, side:10, rise:-.02, heel:.2,  head:0},
 {t:.66, name:'Impact',         hands:[0.11,0.83,0.43], shaft:null,            sh:14,  hip:38, shift:.11,  bend:30, side:13, rise:0,    heel:.38, head:0},
 {t:.74, name:'Release',        hands:[0.46,0.95,0.30], shaft:[0.96,0.22,0.16],  sh:50,  hip:58, shift:.14,  bend:30, side:14, rise:.02,  heel:.6,  head:20},
 {t:.85, name:'Follow-through', hands:[0.52,1.40,-0.02],shaft:[0.10,0.95,-0.30], sh:85,  hip:78, shift:.17,  bend:18, side:10, rise:.04,  heel:.85, head:60},
 {t:1,   name:'Finish',         hands:[0.27,1.66,-0.10],shaft:[-0.90,-0.22,-0.38],sh:112, hip:92, shift:.19,  bend:4,  side:4,  rise:.06,  heel:1,   head:85},
];
const smooth=x=>x*x*(3-2*x);
function sampleKey(t,ball,bx){
  t=Math.min(1,Math.max(0,t));let i=0;while(i<KEYS.length-2&&t>KEYS[i+1].t)i++;
  const a=KEYS[i],b=KEYS[i+1],u=(t-a.t)/(b.t-a.t),p0=KEYS[Math.max(0,i-1)],p3=KEYS[Math.min(KEYS.length-1,i+2)];
  const cr=(k,j)=>{const g=q=>j==null?q[k]:q[k][j],v0=g(p0),v1=g(a),v2=g(b),v3=g(p3);return .5*((2*v1)+(-v0+v2)*u+(2*v0-5*v1+4*v2-v3)*u*u+(-v0+3*v1-3*v2+v3)*u*u*u)};
  const o={};for(const k of ['sh','hip','shift','bend','side','rise','heel','head'])o[k]=cr(k);
  o.hands=V(cr('hands',0)+bx*.6,cr('hands',1),cr('hands',2));
  // shaft direction: turn from one checkpoint to the next the short way round; at address and impact it points at the ball
  const toBall=ball.clone().sub(o.hands).normalize(),kd=q=>q.shaft?V(...q.shaft).normalize():toBall,da=kd(a),db=kd(b),ang=da.angleTo(db);
  o.shaft=ang>.01&&ang<3.1?da.clone().applyAxisAngle(da.clone().cross(db).normalize(),ang*smooth(u)):da.clone().lerp(db,u).normalize();
  o.atBall=(!a.shaft&&u<.03)||(!b.shaft&&u>.97);return o}
function mixPose(p,q,w){const o={};for(const k of ['sh','hip','shift','bend','side','rise','heel','head'])o[k]=p[k]+(q[k]-p[k])*w;o.hands=p.hands.clone().lerp(q.hands,w);o.shaft=p.shaft.clone().lerp(q.shaft,w).normalize();o.atBall=w<.5?p.atBall:q.atBall;return o}
// swing length 1..4 (short stroke, half, three-quarter, full): how far back and how far through the swing goes
const SPAN={1:[.12,.60,.74],2:[.26,.52,.85],3:[.34,.47,.93],4:[.42,.42,1]};
function sample(t,ball,bx,length){
  const [tb,td,tf]=SPAN[length]||SPAN[4];t=Math.min(1,Math.max(0,t));
  if(t<=.42)return sampleKey(t/.42*tb,ball,bx);
  if(t<=.66){const u=(t-.42)/.24,down=sampleKey(td+u*(.66-td),ball,bx);return u<.35&&length<4?mixPose(sampleKey(tb,ball,bx),down,smooth(u/.35)):down}
  return sampleKey(.66+(t-.66)/.34*(tf-.66),ball,bx)}

/* ---------- geometry helpers ---------- */
const mat=(c,r=.75,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
function capsule(parent,m,r0,r1,seg=20){ // tapered limb between two points, re-posed every frame
  const g=new THREE.Group(),cyl=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,seg,1,true),m),s0=new THREE.Mesh(new THREE.SphereGeometry(1,seg,14),m),s1=new THREE.Mesh(new THREE.SphereGeometry(1,seg,14),m);
  // unit cylinder gets its taper from a morph of the top ring
  const pos=cyl.geometry.attributes.position;for(let i=0;i<pos.count;i++){const top=pos.getY(i)>0,r=top?r1:r0;pos.setX(i,pos.getX(i)*r);pos.setZ(i,pos.getZ(i)*r)}cyl.geometry.computeVertexNormals();
  s0.scale.setScalar(r0);s1.scale.setScalar(r1);for(const o of [cyl,s0,s1]){o.castShadow=true;g.add(o)}parent.add(g);
  g.set=(a,b)=>{const d=b.clone().sub(a),len=d.length();g.position.copy(a).addScaledVector(d,.5);g.quaternion.setFromUnitVectors(Y,d.clone().normalize());cyl.scale.set(1,len,1);s0.position.set(0,-len/2,0);s1.position.set(0,len/2,0)};return g}
function blob(parent,m,rx,ry,rz,seg=24){const o=new THREE.Mesh(new THREE.SphereGeometry(1,seg,18),m);o.scale.set(rx,ry,rz);o.castShadow=true;parent.add(o);return o}
// two-bone IK: joint position for root a, end b, bone lengths l1,l2, bending toward pole
function ik(a,b,l1,l2,pole){const d=b.clone().sub(a);let L=d.length();const n=d.clone().normalize();L=Math.min(L,l1+l2-1e-4);const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));const p=pole.clone().addScaledVector(n,-pole.dot(n));if(p.lengthSq()<1e-8)p.set(0,-1,0);p.normalize();return a.clone().addScaledVector(n,x).addScaledVector(p,h)}

export class Golfer3D{
  constructor(canvas){
    this.canvas=canvas;const r=this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.outputColorSpace=THREE.SRGBColorSpace;
    const sc=this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(30,1,.1,400);
    this.opts={hand:'L',ball:.08,width:.74,lie:'fairway',club:'iron',length:4,type:'stock',open:false,weight:50,tee:false};this.phase=0;this.az=0;this.el=.12;this.dist=5.1;
    this._world();this._figure();this.setOptions({});
  }
  _world(){
    const sc=this.scene;
    // sky
    const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#7fb2dd');g.addColorStop(.55,'#c9e0ee');g.addColorStop(1,'#eef3ea');x.fillStyle=g;x.fillRect(0,0,4,256);
    const sky=new THREE.CanvasTexture(c);sky.colorSpace=THREE.SRGBColorSpace;sc.background=sky;sc.fog=new THREE.Fog(0xdfeae6,40,250);
    sc.add(new THREE.HemisphereLight(0xdfeeff,0x6f8a55,1.15));
    const sun=this.sun=new THREE.DirectionalLight(0xfff2dc,2.6);sun.position.set(-3.5,7,4.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const s=sun.shadow.camera;s.left=-2.6;s.right=2.6;s.top=2.8;s.bottom=-2.2;s.near=1;s.far=22;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=5;sc.add(sun,sun.target);
    // ground: mown fairway with stripes, darker rough beyond, grain noise
    const t=document.createElement('canvas');t.width=t.height=1024;const q=t.getContext('2d');q.fillStyle='#5b9648';q.fillRect(0,0,1024,1024);
    for(let i=0;i<8;i++){q.fillStyle=i%2?'#62a04d':'#588f46';q.fillRect(0,i*128,1024,128)}
    const im=q.getImageData(0,0,1024,1024),d=im.data;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<d.length;i+=4){const n=(rnd()-.5)*26;d[i]+=n*.7;d[i+1]+=n;d[i+2]+=n*.5}q.putImageData(im,0,0);
    const gt=this.groundTex=new THREE.CanvasTexture(t);gt.wrapS=gt.wrapT=THREE.RepeatWrapping;gt.repeat.set(14,14);gt.anisotropy=8;gt.colorSpace=THREE.SRGBColorSpace;
    this.groundMat=new THREE.MeshStandardMaterial({map:gt,roughness:1});const ground=this.ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),this.groundMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;sc.add(ground);
    // lie patch under the ball (sand / rough / green), swapped in setOptions
    this.patch=new THREE.Mesh(new THREE.CircleGeometry(3.4,64),new THREE.MeshStandardMaterial({color:0xdcc998,roughness:1}));this.patch.rotation.x=-Math.PI/2;this.patch.position.y=.004;this.patch.receiveShadow=true;sc.add(this.patch);
    // distance: tree line, a green and a flag down the target line
    const far=this.far=new THREE.Group();sc.add(far);const tm=mat(0x2f5d33,1),tm2=mat(0x3d7040,1);let s2=11;const r2=()=>(s2=(s2*16807)%2147483647)/2147483647;
    for(let i=0;i<150;i++){const a=r2()*Math.PI*2,R=150+r2()*70,h=6+r2()*7,pine=r2()>.7;const tr=new THREE.Mesh(pine?new THREE.ConeGeometry(1,2.4,9):new THREE.SphereGeometry(1,10,8),r2()>.5?tm:tm2);tr.scale.set(h*(pine?.32:.6),h*(pine?.62:.8),h*(pine?.32:.6));tr.position.set(Math.cos(a)*R,h*(pine?.75:.7),Math.sin(a)*R);far.add(tr)}
    const fl=this.flag=new THREE.Group();const green=new THREE.Mesh(new THREE.CircleGeometry(9,48),mat(0x76b85a,1));green.rotation.x=-Math.PI/2;green.position.y=.01;green.scale.set(1.3,1,1);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.4,8),mat(0xf4f4f0,.5));pole.position.y=1.2;const cloth=new THREE.Mesh(new THREE.PlaneGeometry(.9,.55),new THREE.MeshStandardMaterial({color:0xb9391f,side:THREE.DoubleSide}));cloth.position.set(.45,2.1,0);fl.add(green,pole,cloth);sc.add(fl);
    // guide lines on the turf
    const lineMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}),ballLine=new THREE.MeshBasicMaterial({color:0xb9391f,transparent:true,opacity:.9});this.guides=new THREE.Group();sc.add(this.guides);this.guideMats=[lineMat,ballLine];
  }
  _figure(){
    const root=this.root=new THREE.Group();this.scene.add(root);
    const skin=mat(0xd9a27c,.62),shirt=mat(0x22503c,.82),trouser=mat(0x30383d,.85),shoe=mat(0xf1f1ec,.5),sole=mat(0x3b4640,.9),capM=mat(0x173a2b,.8),glove=mat(0xf6f6f0,.6),belt=mat(0x1b1f1e,.6);
    const P=this.parts={};
    // torso: lofted rings between pelvis and shoulders, twisted every frame
    const RINGS=9,SEG=28;const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RINGS*SEG*3),3));const idx=[];for(let j=0;j<RINGS-1;j++)for(let i=0;i<SEG;i++){const a=j*SEG+i,b=j*SEG+(i+1)%SEG,c=(j+1)*SEG+i,d=(j+1)*SEG+(i+1)%SEG;idx.push(a,d,b,a,c,d)}tg.setIndex(idx);
    P.torso=new THREE.Mesh(tg,shirt);P.torso.castShadow=true;P.torso.frustumCulled=false;root.add(P.torso);this.torso={RINGS,SEG};
    P.pelvis=blob(root,trouser,.182,.13,.136);P.belt=blob(root,belt,.172,.03,.13);
    P.neck=capsule(root,skin,.052,.048);P.head=new THREE.Group();root.add(P.head);
    const skull=blob(P.head,skin,.092,.115,.104,32);const jaw=blob(P.head,skin,.074,.07,.082);jaw.position.set(0,-.058,.018);const nose=blob(P.head,skin,.016,.024,.022,12);nose.position.set(0,-.012,.102);
    const eyeM=mat(0x1d1a17,.4),hairM=mat(0x3a2a1e,.9);for(const s of [-1,1]){const ear=blob(P.head,skin,.014,.028,.02,10);ear.position.set(s*.092,-.005,-.004);const eye=blob(P.head,eyeM,.0095,.011,.006,10);eye.position.set(s*.034,.004,.094);const brow=blob(P.head,hairM,.02,.005,.006,8);brow.position.set(s*.034,.026,.093)}
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.096,24,14,Math.PI*1.08,Math.PI*.84,Math.PI*.42,Math.PI*.36),hairM);hair.scale.set(1,1.2,1.06);hair.position.set(0,0,-.004);P.head.add(hair);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.101,32,16,0,Math.PI*2,0,Math.PI*.52),capM);cap.position.y=.022;cap.castShadow=true;P.head.add(cap);
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(.092,.092,.012,28,1,false,-Math.PI/2,Math.PI),capM);brim.scale.set(1,1,1.25);brim.position.set(0,.03,.035);brim.rotation.x=.12;brim.castShadow=true;P.head.add(brim);
    for(const side of ['L','T']){ // L = lead, T = trail
      P['thigh'+side]=capsule(root,trouser,.098,.070);P['shin'+side]=capsule(root,trouser,.068,.050);
      const foot=P['foot'+side]=new THREE.Group();root.add(foot);const up=blob(foot,shoe,.052,.045,.135);up.position.set(0,.045,.055);const toe=blob(foot,shoe,.05,.036,.06);toe.position.set(0,.036,.14);const so=blob(foot,sole,.054,.016,.14);so.position.set(0,.014,.055);
      P['sleeve'+side]=capsule(root,shirt,.074,.060);P['upper'+side]=capsule(root,skin,.052,.045);P['fore'+side]=capsule(root,skin,.044,.034);
      const hand=P['hand'+side]=new THREE.Group();root.add(hand);blob(hand,side==='L'?glove:skin,.034,.05,.04);const th=blob(hand,side==='L'?glove:skin,.014,.03,.016,10);th.position.set(0,-.03,.03);
    }
    P.shoulderL=blob(root,shirt,.082,.074,.08);P.shoulderT=blob(root,shirt,.082,.074,.08);
    // club
    const club=P.club=new THREE.Group();root.add(club);const steel=mat(0xc9d2d4,.28,.9),gripM=mat(0x1c2422,.9);
    this.shaft=new THREE.Mesh(new THREE.CylinderGeometry(.0048,.0062,1,12),steel);this.shaft.castShadow=true;club.add(this.shaft);
    this.grip=new THREE.Mesh(new THREE.CylinderGeometry(.0105,.0135,.27,14),gripM);this.grip.castShadow=true;club.add(this.grip);
    this.headIron=new THREE.Group();const bl=new THREE.Mesh(new THREE.BoxGeometry(.078,.046,.014),steel);bl.position.set(.034,.016,0);bl.rotation.z=.12;const hos=new THREE.Mesh(new THREE.CylinderGeometry(.0065,.0065,.05,10),steel);hos.position.y=.03;this.headIron.add(bl,hos);bl.castShadow=true;club.add(this.headIron);
    this.headWood=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),mat(0x1d2b2a,.3,.4));this.headWood.scale.set(.058,.034,.05);this.headWood.castShadow=true;club.add(this.headWood);
    this.headPutter=new THREE.Mesh(new THREE.BoxGeometry(.105,.026,.03),steel);this.headPutter.castShadow=true;club.add(this.headPutter);
    this.ball=new THREE.Mesh(new THREE.SphereGeometry(.0214,24,16),mat(0xffffff,.35));this.ball.castShadow=true;root.add(this.ball);
    this.tee=new THREE.Mesh(new THREE.CylinderGeometry(.009,.003,.05,8),mat(0xc48a45,.7));root.add(this.tee);
  }
  setOptions(o){
    Object.assign(this.opts,o);const s=this.opts,lh=s.hand!=='R';this.root.scale.x=lh?-1:1;const dir=lh?-1:1;
    const w=s.width*.35,c=s.club; // club: driver | wood | iron | wedge | putter
    const bz={driver:.97,wood:.88,iron:.76,wedge:.66,putter:.50}[c]||.76;this.geom={w,bx:s.ball*w,bz};
    this.headIron.visible=c==='iron'||c==='wedge';this.headWood.visible=c==='driver'||c==='wood';this.headPutter.visible=c==='putter';this.headWood.scale.set(...(c==='driver'?[.062,.036,.056]:[.05,.028,.044]));this.tee.visible=!!s.tee;
    const sand=s.lie==='gbunker'||s.lie==='fbunker',rough=s.lie==='hrough'||s.lie==='lrough',green=s.lie==='green'||s.lie==='fringe';
    this.patch.visible=sand||rough||green;this.patch.material.color.set(sand?0xdcc998:rough?0x3f7533:0x7cc060);this.patch.scale.setScalar(green?4:1);this.patch.position.set(0,.004,.4);
    this.flag.position.set(dir*(green?9:95),0,bz);this.flag.children[0].visible=!green;this.flag.children[2].position.x=-dir*.45;
    const g=this.guides;g.clear();for(let x=-1.3;x<1.5;x+=.2){const d=new THREE.Mesh(new THREE.PlaneGeometry(.12,.016),this.guideMats[0]);d.rotation.x=-Math.PI/2;d.position.set(x+.06,.007,bz);g.add(d)}
    const bx=dir*this.geom.bx;for(let z=.02;z<bz-.04;z+=.09){const d=new THREE.Mesh(new THREE.PlaneGeometry(.014,.05),this.guideMats[1]);d.rotation.x=-Math.PI/2;d.position.set(bx,.007,z+.025);g.add(d)}
    const arrow=new THREE.Mesh(new THREE.CircleGeometry(.07,3),this.guideMats[0]);arrow.rotation.x=-Math.PI/2;arrow.rotation.z=dir>0?-Math.PI/2:Math.PI/2;arrow.position.set(dir*1.62,.007,bz);g.add(arrow);
    this.update();
  }
  setCamera(az,el,dist){this.az=az;this.el=el;if(dist)this.dist=dist;this.update()}
  setPhase(p){this.phase=p;this.update()}
  phaseName(){const p=this.phase;return p===0?'Address':p<.4?'Backswing':p<.46?'Top of backswing':p<.64?'Downswing':p<.70?'Impact':p<.98?'Follow-through':'Finish'}
  resize(){const c=this.canvas,w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()}
  // screen position (CSS px) of a point given in right-handed model space
  project(x,y,z){const v=V(this.root.scale.x*x,y,z).project(this.camera),c=this.canvas;return[(v.x+1)/2*c.clientWidth,(1-v.y)/2*c.clientHeight]}
  anchors(){const {w,bx,bz}=this.geom;return{ball:this.project(bx,.02,bz),lead:this.project(w,0,.05),trail:this.project(-w,0,.05),target:this.project(1.62,.02,bz)}}
  update(){
    const P=this.parts,{w,bx,bz}=this.geom,s=this.opts,putt=s.type==='putt',quiet=putt?.25:s.type==='chip'?.6:1;
    const ballY=s.tee?.058:.0214,ball=V(bx,ballY,bz);this.ball.position.copy(ball);this.tee.position.set(bx,.025,bz);
    const k=sample(this.phase,ball,bx,putt?1:s.length);k.sh*=quiet;k.hip*=quiet*(putt?0:1);k.heel*=putt?0:quiet;k.head*=quiet;
    k.shift=k.shift*quiet+(s.weight-50)/15*.035;if(putt){k.bend+=6;k.side=0}
    // pelvis and spine
    const pelvis=V(k.shift,.935+k.rise,-.07);const hipYaw=k.hip*D,shYaw=k.sh*D;
    const rp=X.clone().applyAxisAngle(Y,hipYaw),fp=Zv.clone().applyAxisAngle(Y,hipYaw);
    // spine tilts toward the ball (bend) and away from the target (side); it keeps pointing at the ball while the body turns around it
    const follow=Math.max(0,Math.min(1,(this.phase-.66)/.34))*quiet,leanDir=Zv.clone().applyAxisAngle(Y,smooth(follow)*shYaw*.9);
    const spine=Y.clone().multiplyScalar(Math.cos(k.bend*D)).addScaledVector(leanDir,Math.sin(k.bend*D)).addScaledVector(X,-Math.sin(k.side*D)).normalize();
    const chest=pelvis.clone().addScaledVector(spine,.47);
    const q=new THREE.Quaternion().setFromUnitVectors(Y,spine);
    const qs=new THREE.Quaternion().setFromAxisAngle(spine,shYaw).multiply(q);const rs=X.clone().applyQuaternion(qs),fs=Zv.clone().applyQuaternion(qs);
    const shL=chest.clone().addScaledVector(rs,.19).addScaledVector(spine,-.02),shT=chest.clone().addScaledVector(rs,-.19).addScaledVector(spine,-.02);
    // hands: checkpoint position, moved in or out with the club's length while they are low, then kept within reach of the arms
    const UP=.295,FO=.265,REACH=UP+FO-.004;let hands=k.hands.clone();const low=Math.max(0,Math.min(1,(1.25-hands.y)/.4));hands.z+=(bz-.76)*.45*low;if(putt){hands.x=bx+(hands.x-bx)*.55;hands.y+=.03*low}
    const pull=(c,r)=>{const d=hands.clone().sub(c);if(d.length()>r)hands=c.clone().addScaledVector(d.normalize(),r)};
    for(let n=0;n<3;n++){pull(shL,REACH+.02);pull(shT,REACH+.05)}
    // club: its length is whatever reaches the ball from the address position
    if(this._lenFor!==s.club+bx+bz+s.tee){this._lenFor=s.club+bx+bz+s.tee;this._clubLen=null;const save=this.phase;this.phase=0;const a0=sample(0,ball,bx,4).hands.clone();a0.z+=(bz-.76)*.45;this._clubLen=a0.distanceTo(ball)-.02;this.phase=save}
    const clubLen=this._clubLen||.94;let sd=k.shaft.clone(),headPos=hands.clone().addScaledVector(sd,clubLen);
    if(k.atBall){headPos=ball.clone().add(V(-.045,-ballY+.022,0));sd=headPos.clone().sub(hands).normalize()}
    if(headPos.y<.022){headPos.y=.022;sd=headPos.clone().sub(hands).normalize()}
    // legs
    const hipL=pelvis.clone().addScaledVector(rp,.098),hipT=pelvis.clone().addScaledVector(rp,-.098);
    const h=smooth(k.heel);const openZ=s.open?-.07:0,ankL=V(w,.085,openZ),ankT=V(-w+.05*h,.085+.12*h,.03*h);
    const TH=.445,SH=.44;const kneeL=ik(hipL,ankL,TH,SH,fp.clone().addScaledVector(X,.15).add(V(0,0,.6))),kneeT=ik(hipT,ankT,TH,SH,fp.clone().multiplyScalar(.6).add(V(.9*h,0,.5)));
    P.thighL.set(hipL,kneeL);P.shinL.set(kneeL,ankL);P.thighT.set(hipT,kneeT);P.shinT.set(kneeT,ankT);
    P.footL.position.set(w,0,-.045+openZ);P.footL.rotation.set(0,22*D,0);
    P.footT.position.set(ankT.x,ankT.y-.085+.0,-.045+.03*h);P.footT.rotation.set(0,0,0);P.footT.rotateY((-8+70*h)*D);P.footT.rotateX(62*D*h);P.footT.position.y=Math.max(0,.115*h-.0);P.footT.position.addScaledVector(V(Math.sin((-8+70*h)*D),0,Math.cos((-8+70*h)*D)),-.02*h);
    // arms
    const wrL=hands.clone().addScaledVector(sd,-.035),wrT=hands.clone().addScaledVector(sd,.045);
    const down=V(0,-1,0),elL=ik(shL,wrL,UP,FO,down.clone().addScaledVector(rs,.35).addScaledVector(fs,-.25)),elT=ik(shT,wrT,UP,FO,down.clone().addScaledVector(rs,-.35).addScaledVector(fs,-.25));
    for(const [sd_,sh,el,wr] of [['L',shL,elL,wrL],['T',shT,elT,wrT]]){const mid=sh.clone().lerp(el,.55);P['sleeve'+sd_].set(sh,mid);P['upper'+sd_].set(mid,el);P['fore'+sd_].set(el,wr);
      const hd=P['hand'+sd_];hd.position.copy(wr);hd.quaternion.setFromUnitVectors(Y,sd.clone().negate())}
    P.shoulderL.position.copy(shL);P.shoulderT.position.copy(shT);
    // torso loft
    const {RINGS,SEG}=this.torso,pos=P.torso.geometry.attributes.position;
    const prof=[[0,.160,.118],[.14,.168,.122],[.30,.162,.116],[.46,.172,.120],[.62,.192,.126],[.78,.208,.128],[.90,.206,.118],[.97,.156,.096],[1.02,.07,.06]];
    for(let j=0;j<RINGS;j++){const [u,rx,rz]=prof[j],yaw=hipYaw+(shYaw-hipYaw)*smooth(Math.min(1,u*1.15)),c=pelvis.clone().addScaledVector(spine,.47*u+.02),qq=new THREE.Quaternion().setFromAxisAngle(spine,yaw).multiply(q),ex=X.clone().applyQuaternion(qq),ez=Zv.clone().applyQuaternion(qq);
      for(let i=0;i<SEG;i++){const a=i/SEG*Math.PI*2,p=c.clone().addScaledVector(ex,Math.cos(a)*rx).addScaledVector(ez,Math.sin(a)*rz*(Math.sin(a)>0?1.05:1));pos.setXYZ(j*SEG+i,p.x,p.y,p.z)}}
    pos.needsUpdate=true;P.torso.geometry.computeVertexNormals();
    P.pelvis.position.copy(pelvis).add(V(0,-.02,0));P.pelvis.quaternion.setFromAxisAngle(Y,hipYaw);P.belt.position.copy(pelvis).addScaledVector(spine,.075);P.belt.quaternion.setFromAxisAngle(spine,hipYaw).multiply(q);
    // head: eyes stay on the ball until after impact, then the head turns with the chest
    const neck=chest.clone().addScaledVector(spine,.03),headC=neck.clone().addScaledVector(spine,.165).addScaledVector(Zv,.025*(1-follow));P.neck.set(neck,headC.clone().addScaledVector(spine,-.05));
    P.head.position.copy(headC);const look=follow<.05?ball.clone().sub(headC).setY((ball.y-headC.y)*.45).normalize():V(Math.sin(k.head*D),-.25*(1-follow),Math.cos(k.head*D)).normalize();
    const hm=new THREE.Matrix4().lookAt(V(0,0,0),look.clone().negate(),Y);P.head.quaternion.setFromRotationMatrix(hm);
    // club
    const top=hands.clone().addScaledVector(sd,-.11),qc=new THREE.Quaternion().setFromUnitVectors(Y,sd.clone().negate());
    this.shaft.scale.y=clubLen+.11;this.shaft.position.copy(top.clone().lerp(headPos,.5));this.shaft.quaternion.copy(qc);this.grip.position.copy(top).addScaledVector(sd,.135);this.grip.quaternion.copy(qc);
    // clubhead: sole on the shaft's far end, face toward the target at address
    const toe=V(0,0,1).cross(sd).lengthSq()<1e-4?X.clone():Zv.clone().addScaledVector(sd,-Zv.dot(sd)).normalize(),face=sd.clone().cross(toe).normalize();
    const hmx=new THREE.Matrix4().makeBasis(toe,sd.clone().negate(),face.clone().negate());for(const hd of [this.headIron,this.headWood,this.headPutter]){hd.position.copy(headPos);hd.quaternion.setFromRotationMatrix(hmx)}this.headWood.position.addScaledVector(toe,.03);
    // camera
    const tgt=V(0,.93,.18),cx=Math.sin(this.az)*Math.cos(this.el),cy=Math.sin(this.el),cz=Math.cos(this.az)*Math.cos(this.el);this.camera.position.set(tgt.x+cx*this.dist,tgt.y+cy*this.dist,tgt.z+cz*this.dist);this.camera.lookAt(tgt);
    this.sun.position.set(-3.5*(s.hand!=='R'?-1:1),7,4.5);this.sun.target.position.set(0,.6,.2);
    this.renderer.render(this.scene,this.camera);
  }
}
export {KEYS};
