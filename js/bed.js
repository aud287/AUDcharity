/* bed.js: the intensive-care bed scene (bed, patient monitor, ventilator, IV pole + pumps, bed-head unit with gas outlets)
   built from primitives with gl3d.js. Everything that moves in a real unit moves here too (ECG, breathing, drips, syringe plunger, LEDs). */
(function(g){
'use strict';
const {Engine,rbox,lathe,cyl,sphere,torus,tube,quad,plane}=g.GL3;
/* ---- palette: the site's cream / wine / gold ---- */
const C={cream:[.96,.91,.84],cream2:[.92,.85,.76],wine:[.5,.1,.2],rose:[.84,.5,.56],gold:[.86,.68,.32],steel:[.8,.82,.86],dark:[.15,.14,.17],white:[.95,.95,.97],mat:[.8,.9,.93],teal:[.2,.62,.62],sky:[.62,.82,.95]};
const P={
 cream:{c:C.cream,sp:.25,sh:30,env:.08,rim:.18},cream2:{c:C.cream2,sp:.2,sh:24,env:.06,rim:.15},wine:{c:C.wine,sp:.45,sh:36,env:.12,rim:.2},
 gold:{c:C.gold,sp:.9,sh:60,env:.65,rim:.3},steel:{c:C.steel,sp:.95,sh:70,env:.75,rim:.25},dark:{c:C.dark,sp:.5,sh:40,env:.12,rim:.25},
 white:{c:C.white,sp:.35,sh:34,env:.1,rim:.2},mat:{c:C.mat,sp:.18,sh:20,env:.03,rim:.22},rose:{c:C.rose,sp:.15,sh:16,env:0,rim:.25},
 glass:{c:[.8,.92,.97],sp:1,sh:80,env:.9,rim:.55,a:.28},rubber:{c:[.1,.1,.11],sp:.2,sh:12,env:.02,rim:.1}};
const mat=(b,o)=>Object.assign({},P[b]||b,o||{});
function canvasTex(E,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return{c,x:c.getContext('2d'),tex:E.texture(c)}}
/* ---- screens (drawn on 2D canvases, uploaded as emissive textures) ---- */
const ecg=ph=>{ph%=1;const g1=(c,w,a)=>a*Math.exp(-(((ph-c)/w)**2));return g1(.18,.035,.14)+g1(.34,.012,-.12)+g1(.37,.012,1)+g1(.4,.014,-.28)+g1(.62,.06,.22)};
function monitor(E){const T=canvasTex(E,512,320),W=512,H=320,N=300,e=new Float32Array(N),pl=new Float32Array(N),rs=new Float32Array(N);let last=0,head=0;
 const draw=t=>{const x=T.x;x.fillStyle='#03080b';x.fillRect(0,0,W,H);
  const dt=t-last;last=t;const steps=Math.max(1,Math.min(8,Math.round(dt*110)));
  for(let s=0;s<steps;s++){const tt=t-(steps-1-s)/110;e[head]=ecg(tt*1.3);pl[head]=Math.pow(Math.max(0,Math.sin((tt*1.3-.12)*Math.PI*2)*.5+.5),2.2);rs[head]=Math.sin(tt*.55*Math.PI*2)*.5+.5;head=(head+1)%N}
  const lane=(arr,y0,hh,col,sc)=>{x.strokeStyle=col;x.lineWidth=2.4;x.lineJoin='round';x.beginPath();let first=true;
   for(let i=0;i<N;i++){const idx=(head+i)%N;if(i>N-14)break;const px=i/N*340+6,py=y0-arr[idx]*hh*sc;if(first){x.moveTo(px,py);first=false}else x.lineTo(px,py)}x.stroke()};
  lane(e,92,60,'#39ff7a',1);lane(pl,196,48,'#34e0ff',1.1);lane(rs,282,30,'#ffd23a',1);
  x.font='700 15px sans-serif';x.fillStyle='#39ff7a';x.fillText('II',10,24);x.fillStyle='#34e0ff';x.fillText('Pleth',10,132);x.fillStyle='#ffd23a';x.fillText('Resp',10,236);
  const hr=Math.round(76+Math.sin(t*.35)*3),sp=Math.round(98+Math.sin(t*.2+1)*.8);
  x.textAlign='right';x.font='900 66px sans-serif';x.fillStyle='#39ff7a';x.fillText(hr,W-26,78);x.font='700 14px sans-serif';x.fillText('HR  bpm',W-26,24);
  x.font='900 56px sans-serif';x.fillStyle='#34e0ff';x.fillText(sp,W-92,160);x.font='700 14px sans-serif';x.fillText('SpO\u2082 %',W-26,132);
  x.font='800 38px sans-serif';x.fillStyle='#fff';x.fillText('120/80',W-26,222);x.font='700 14px sans-serif';x.fillText('NIBP mmHg',W-26,196);
  x.font='800 30px sans-serif';x.fillStyle='#ffd23a';x.fillText('16',W-110,292);x.fillStyle='#ff9bd0';x.fillText('36.8',W-26,292);x.font='700 12px sans-serif';x.fillStyle='#bbb';x.fillText('RR',W-110,262);x.fillText('\u00b0C',W-26,262);
  T.tex.update()};return{T,draw}}
function vent(E){const T=canvasTex(E,384,256),W=384,H=256;
 const draw=t=>{const x=T.x;x.fillStyle='#050a10';x.fillRect(0,0,W,H);const per=4,ph=(t%per)/per,ins=ph<.36;
  const pr=u=>{u=u%1;return u<.36?(.15+.85*Math.sin(u/.36*Math.PI/2)*.9):(.15*Math.exp(-(u-.36)*7)+.1)},fl=u=>{u=u%1;return u<.36?.7*Math.sin(u/.36*Math.PI):-.55*Math.exp(-(u-.36)*5)*Math.sin((u-.36)*3.6)};
  x.lineWidth=2.4;x.strokeStyle='#ffd23a';x.beginPath();for(let i=0;i<=220;i++){const u=ph-(220-i)/220*.99+1,y=88-pr(u)*62;i?x.lineTo(6+i*1.05,y):x.moveTo(6,y)}x.stroke();
  x.strokeStyle='#39ff7a';x.beginPath();for(let i=0;i<=220;i++){const u=ph-(220-i)/220*.99+1,y=172-fl(u)*46;i?x.lineTo(6+i*1.05,y):x.moveTo(6,y)}x.stroke();
  x.fillStyle='#ffd23a';x.font='700 12px sans-serif';x.fillText('Paw',8,16);x.fillStyle='#39ff7a';x.fillText('Flow',8,108);
  x.fillStyle='#34e0ff';x.fillRect(8,222,Math.round(214*(ins?ph/.36:1-(ph-.36)/.64)),8);x.fillStyle='#8fb';x.font='700 12px sans-serif';x.fillText(ins?'INSP':'EXP',8,246);
  x.textAlign='right';const rows=[['Mode','VC-AC'],['Vt','450'],['RR','15'],['PEEP','5'],['FiO\u2082','40%']];rows.forEach((r,i)=>{x.fillStyle='#8aa';x.font='700 12px sans-serif';x.fillText(r[0],W-70,26+i*40);x.fillStyle='#fff';x.font='800 24px sans-serif';x.fillText(r[1],W-12,28+i*40)});
  T.tex.update()};return{T,draw}}
function pump(E,k){const T=canvasTex(E,128,64);
 const draw=t=>{const x=T.x;x.fillStyle='#04120c';x.fillRect(0,0,128,64);x.fillStyle='#7dffb0';x.font='800 13px sans-serif';x.fillText('INFUSION '+('ABC'[k]),6,16);
  x.font='900 24px sans-serif';x.fillText((10+k*7.5).toFixed(1),6,44);x.font='700 11px sans-serif';x.fillText('mL/h',74,44);
  x.fillStyle='#124';x.fillRect(6,52,116,5);x.fillStyle='#34e0ff';x.fillRect(6,52,116*((t*.012+k*.3)%1),5);T.tex.update()};return{T,draw}}
function shadowTex(E){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),gr=x.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,'rgba(60,20,30,.9)');gr.addColorStop(.55,'rgba(60,20,30,.45)');gr.addColorStop(1,'rgba(60,20,30,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);return E.texture(c)}
/* ---- the scene ---- */
function build(E){const T0=[];const geo=o=>E.geo(o);
 const S=E.group(null,[0,.14,0]);const add=(par,g,m,p,r,s)=>E.add(par||S,g,m,p,r,s);
 /* floor: a soft round stage with a gold edge */
 add(S,geo(lathe([[0,-.14],[2.95,-.14],[2.95,0],[2.7,0],[0,0]],64)),mat({c:[.9,.78,.7],sp:.05,sh:12,env:.02,rim:.04}),[0,0,0]);
 add(S,geo(torus(2.82,.03,80,8)),mat('gold'),[0,.0,0]);
 const rings=[0,1].map(i=>add(S,geo(torus(1,.012,64,6)),mat('gold',{a:.0,em:[.5,.35,.1]}),[0,.012,0]));
 rings.forEach((r,i)=>r.update=t=>{const u=((t*.28)+i*.5)%1;const s=.5+u*2.2;r.scl=[s,1,s];r.mat.a=Math.max(0,.55*(1-u)*(1-u))});
 const sh=shadowTex(E),shadow=(x,z,w,d,a)=>add(S,geo(plane(w,d)),{shadow:true,a:a||.5,tex:sh,c:[0,0,0]},[x,.006,z]);
 shadow(0,0,3.2,1.9,.55);shadow(-1.55,0,.9,2.6,.4);shadow(-.55,-1.05,1.1,1.1,.5);shadow(-.95,.78,.8,.8,.45);
 /* ===== bed ===== */
 const B=E.group(S,[.15,0,0]);
 [-1,1].forEach(sz=>add(B,geo(rbox(1.7,.07,.09,.03)),mat('steel'),[0,.15,sz*.36]));
 [-1,1].forEach(sx=>add(B,geo(rbox(.09,.06,.82,.025)),mat('steel'),[sx*.7,.15,0]));
 [-1,1].forEach(sx=>[-1,1].forEach(sz=>{add(B,geo(cyl(.07,.05,18)),mat('rubber'),[sx*.7,.07,sz*.42],[Math.PI/2,0,0]);add(B,geo(rbox(.05,.09,.06,.02)),mat('dark'),[sx*.7,.12,sz*.42-sz*.0])}));
 add(B,geo(rbox(.5,.13,.36,.05)),mat('cream2'),[0,.23,0]);add(B,geo(rbox(.42,.1,.3,.04)),mat('cream'),[0,.37,0]);
 add(B,geo(cyl(.07,.18,18)),mat('steel'),[0,.46,0]);
 add(B,geo(rbox(2.12,.06,.84,.03)),mat('cream'),[0,.53,0]);
 add(B,geo(rbox(2.14,.02,.86,.01)),mat('gold'),[0,.505,0]);
 /* mattress: seat + leg section, tilted back section */
 add(B,geo(rbox(.78,.15,.88,.06)),mat('mat'),[.04,.635,0]);add(B,geo(rbox(.66,.15,.88,.06)),mat('mat'),[.72,.635,0],[0,0,.04]);
 const back=E.group(B,[-.36,.64,0],[0,0,-.5]);add(back,geo(rbox(.78,.15,.88,.06)),mat('mat'),[-.39,0,0]);
 add(back,geo(rbox(.34,.11,.52,.05)),mat('white',{sp:.1}),[-.56,.12,0],[0,0,.08]);
 /* blanket */
 add(B,geo(rbox(.98,.075,.94,.04)),mat('rose'),[.55,.76,0]);add(B,geo(rbox(.07,.08,.95,.03)),mat('wine'),[.1,.765,0]);add(B,geo(rbox(.1,.082,.95,.03)),mat('cream'),[.26,.768,0]);
 /* head / foot boards */
 add(B,geo(rbox(.06,.58,.92,.025)),mat('cream'),[-1.08,.8,0]);add(B,geo(rbox(.02,.44,.74,.01)),mat('wine'),[-1.118,.8,0]);
 add(B,geo(rbox(.06,.4,.92,.025)),mat('cream'),[1.08,.73,0]);add(B,geo(rbox(.02,.28,.74,.01)),mat('wine'),[1.118,.74,0]);add(B,geo(rbox(.04,.02,.5,.01)),mat('gold'),[1.125,.88,0]);
 /* side rails */
 [-1,1].forEach(sz=>{[[-.5,.62],[.38,.62]].forEach(([x0,len])=>{const cx=x0+len/2;[.9,.78].forEach(y=>add(B,geo(rbox(len,.034,.034,.016)),mat('steel'),[cx,y,sz*.47]));
   [x0+.03,x0+len-.03].forEach(x=>add(B,geo(cyl(.014,.34,10)),mat('steel'),[x,.76,sz*.47]));add(B,geo(rbox(len,.05,.02,.01)),mat('cream'),[cx,.84,sz*.48])})});
 /* bedside control panel on the foot board */
 const bp=canvasTex(E,128,48);{const x=bp.x;x.fillStyle='#062';x.fillRect(0,0,128,48);x.fillStyle='#8f8';x.font='800 14px sans-serif';x.fillText('HEAD 30\u00b0',8,20);x.fillText('LOCK  OK',8,40);bp.tex.update()}
 add(B,geo(quad(.2,.075)),{c:[0,0,0],em:[0,0,0],tex:bp.tex,texMode:2,sp:0,rim:0},[1.14,.8,.26],[0,Math.PI/2,0]);
 /* ===== bed-head unit (gas outlets, flowmeter, suction jar) ===== */
 const PN=E.group(S,[-1.62,0,0]);
 add(PN,geo(rbox(.14,2.0,2.3,.05)),mat('cream'),[0,1.0,0]);add(PN,geo(rbox(.15,.1,2.32,.04)),mat('wine'),[0,2.02,0]);add(PN,geo(rbox(.15,.04,2.3,.02)),mat('gold'),[0,.06,0]);
 add(PN,geo(rbox(.07,.05,2.0,.02)),mat('steel'),[.1,.85,0]);add(PN,geo(rbox(.04,.9,1.6,.02)),mat('cream2'),[.085,1.4,0]);
 [[.0,[.95,.95,.97],'O\u2082'],[-.3,[.2,.45,.9]],[-.6,[.95,.8,.15]]].forEach(([z,col])=>{add(PN,geo(cyl(.055,.05,24)),mat('dark'),[.115,1.15,z-.1],[0,0,Math.PI/2]);add(PN,geo(torus(.056,.014,24,8)),mat({c:col,sp:.6,sh:40,env:.3}),[.141,1.15,z-.1],[0,0,Math.PI/2])});
 add(PN,geo(cyl(.03,.34,16)),mat('glass'),[.15,1.5,.35]);const ball=add(PN,geo(sphere(.02,12)),mat({c:[.9,.2,.3],sp:.9,sh:60,env:.4}),[.15,1.5,.35]);ball.update=t=>{ball.pos[1]=1.46+Math.sin(t*1.7)*.025+.03};
 add(PN,geo(cyl(.075,.24,22)),mat('glass'),[.19,1.2,.72]);add(PN,geo(cyl(.07,.1,22)),mat({c:[.85,.3,.35],sp:.3,sh:30,env:.2,a:.55}),[.19,1.15,.72]);add(PN,geo(cyl(.08,.04,22)),mat('wine'),[.19,1.34,.72]);add(PN,geo(rbox(.06,.04,.16,.015)),mat('steel'),[.12,1.26,.72]);
 /* ===== patient monitor on an articulated arm ===== */
 const mon=monitor(E);E.mon=mon;
 add(PN,geo(cyl(.035,.55,14)),mat('steel'),[.1,1.78,-.72],[0,0,Math.PI/2]);add(PN,geo(sphere(.05,14)),mat('steel'),[.1,1.78,-.72]);
 const arm=E.group(S,[-1.05,1.78,-.72],[0,.42,0]);add(arm,geo(sphere(.05,14)),mat('steel'),[0,0,0]);add(arm,geo(cyl(.022,.2,12)),mat('steel'),[0,-.1,0]);
 const MB=E.group(arm,[0,-.32,.02]);add(MB,geo(rbox(.74,.5,.08,.035)),mat('dark',{sp:.6,rim:.3}),[0,0,0]);add(MB,geo(rbox(.76,.03,.1,.012)),mat('gold'),[0,.255,0]);
 add(MB,geo(quad(.66,.4)),{c:[0,0,0],em:[0,0,0],tex:mon.T.tex,texMode:2,sp:.4,sh:60,rim:0},[0,.01,.0415]);
 /* leads: monitor -> patient */
 add(S,geo(tube([[-.98,1.08,-.62],[-.82,.9,-.45],[-.5,.86,-.28],[-.28,.84,-.12]],.0075,32,6)),mat('dark',{sp:.3}));
 add(S,geo(tube([[-1.02,1.08,-.6],[-.9,.86,-.5],[-.6,.8,-.3],[-.34,.8,-.18]],.0075,32,6)),mat('wine',{sp:.3}));
 /* ===== ventilator ===== */
 const vn=vent(E);E.vn=vn;const VT=E.group(S,[-.55,0,-1.05],[0,.45,0]);
 add(VT,geo(rbox(.62,.07,.56,.03)),mat('cream2'),[0,.2,0]);[-1,1].forEach(sx=>[-1,1].forEach(sz=>{add(VT,geo(cyl(.05,.04,16)),mat('rubber'),[sx*.24,.05,sz*.2],[Math.PI/2,0,0]);add(VT,geo(rbox(.04,.09,.05,.015)),mat('dark'),[sx*.24,.11,sz*.2])}));
 add(VT,geo(cyl(.04,.7,14)),mat('steel'),[0,.58,0]);
 add(VT,geo(rbox(.6,.42,.38,.05)),mat('cream'),[0,1.0,0]);add(VT,geo(rbox(.62,.05,.4,.02)),mat('wine'),[0,1.235,0]);
 add(VT,geo(rbox(.5,.3,.03,.015)),mat('dark',{sp:.6}),[0,1.03,.195]);add(VT,geo(quad(.45,.3)),{c:[0,0,0],em:[0,0,0],tex:vn.T.tex,texMode:2,sp:.5,sh:60,rim:0},[0,1.04,.2125]);
 [-.2,-.07,.06,.19].forEach((x,i)=>add(VT,geo(cyl(.022,.03,14)),mat(i%2?'gold':'dark'),[x,.84,.2],[Math.PI/2,0,0]));
 add(VT,geo(rbox(.1,.03,.02,.01)),mat('wine'),[.24,.84,.2]);
 add(VT,geo(cyl(.07,.2,22)),mat('glass'),[.36,1.0,.02]);add(VT,geo(cyl(.062,.11,22)),mat({c:[.55,.8,.95],sp:.8,sh:40,env:.4,a:.5}),[.36,.95,.02]);add(VT,geo(cyl(.075,.03,22)),mat('steel'),[.36,1.12,.02]);
 const bell=add(VT,geo(cyl(.05,.2,20)),mat('glass'),[-.36,1.0,.02]);const pis=add(VT,geo(cyl(.044,.03,20)),mat('wine'),[-.36,.95,.02]);pis.update=t=>{const ph=(t%4)/4,u=ph<.36?Math.sin(ph/.36*Math.PI/2):Math.cos((ph-.36)/.64*Math.PI/2);pis.pos[1]=.93+u*.12};
 add(VT,geo(rbox(.06,.05,.06,.02)),mat('steel'),[.31,1.1,.02]);
 /* breathing circuit: ventilator -> patient wye */
 const vp=[-.31,1.02,-1.17];add(S,geo(tube([vp,[-.4,.82,-.95],[-.62,.9,-.55],[-.8,1.03,-.28],[-.94,1.0,-.12]],.021,56,10,.12)),mat({c:[.88,.92,.96],sp:.55,sh:40,env:.35}));
 add(S,geo(tube([[-.34,1.0,-1.1],[-.46,.78,-.9],[-.7,.86,-.5],[-.88,1.0,-.3],[-.95,1.0,-.14]],.021,56,10,.12)),mat({c:[.5,.74,.9],sp:.55,sh:40,env:.35}));
 add(S,geo(rbox(.07,.06,.07,.02)),mat('steel'),[-.94,1.0,-.1]);add(S,geo(cyl(.016,.14,10)),mat('steel'),[-.9,1.0,-.04],[0,0,Math.PI/2]);
 /* ===== IV pole, bags, drip, infusion pumps ===== */
 const PX=-.98,PZ=.82;const IV=E.group(S,[PX,0,PZ]);
 add(IV,geo(rbox(.62,.03,.07,.015)),mat('steel'),[0,.07,0]);add(IV,geo(rbox(.07,.03,.62,.015)),mat('steel'),[0,.07,0]);add(IV,geo(cyl(.05,.05,16)),mat('steel'),[0,.1,0]);
 [[-1,0],[1,0],[0,-1],[0,1]].forEach(([a,b])=>{add(IV,geo(cyl(.04,.035,14)),mat('rubber'),[a*.3,.04,b*.3],[Math.PI/2,0,0])});
 add(IV,geo(cyl(.0145,2.0,12)),mat('steel'),[0,1.1,0]);add(IV,geo(rbox(.56,.03,.03,.012)),mat('steel'),[0,2.1,0]);add(IV,geo(sphere(.028,12)),mat('gold'),[0,2.13,0]);
 [-.2,.2].forEach((dx,i)=>{add(IV,geo(cyl(.006,.1,8)),mat('steel'),[dx,2.05,0]);const bagC=i?[.95,.85,.5]:[.7,.88,.95];
  add(IV,geo(rbox(.15,.27,.045,.06)),mat({c:bagC,sp:.9,sh:60,env:.6,rim:.4,a:.5}),[dx,1.88,0]);add(IV,geo(rbox(.12,.16,.04,.05)),mat({c:i?[.9,.62,.2]:[.45,.75,.95],sp:.7,sh:40,env:.3,a:.65}),[dx,1.82,0]);
  add(IV,geo(cyl(.018,.1,12)),mat('glass'),[dx,1.68,0]);add(IV,geo(cyl(.012,.04,10)),mat('steel'),[dx,1.745,0]);
  const drop=add(IV,geo(sphere(.009,8)),mat({c:bagC,sp:.9,sh:60,env:.6,a:.9}),[dx,1.68,0]);drop.update=t=>{const u=((t*.9)+i*.37)%1;drop.pos[1]=1.7-u*.06;drop.mat.a=u<.85?.9:0};
  add(S,geo(tube([[PX+dx,1.64,PZ],[PX+dx*.6,1.3,PZ-.12],[PX+.15,1.0,PZ-.3],[PX+.3,.9,PZ-.5],[-.52,.88,.34]],.0062,48,6)),mat('glass',{a:.6,c:[.9,.95,1]}))});
 [0,1,2].forEach(k=>{const pr=pump(E,k),g=E.group(IV,[0,1.06+k*.17,0],[0,.5,0]);E['p'+k]=pr;
  add(g,geo(rbox(.28,.145,.17,.035)),mat(k==1?'cream':'white'),[0,0,.1]);add(g,geo(rbox(.3,.02,.04,.01)),mat('wine'),[0,.083,.19]);
  add(g,geo(rbox(.07,.12,.04,.012)),mat('steel'),[0,0,.0]);
  add(g,geo(quad(.185,.092)),{c:[0,0,0],tex:pr.T.tex,texMode:2,sp:.3,sh:50,rim:0},[-.03,.0,.1865]);
  const led=add(g,geo(sphere(.01,8)),mat({c:[.1,.9,.3],em:[.2,1,.4],sp:0,rim:0}),[.105,.03,.188]);led.update=t=>{const on=((t*1.3+k*.4)%1)<.6;led.mat.em=on?[.2,1,.4]:[.02,.15,.06]};
  const pl=add(g,geo(cyl(.012,.12,10)),mat('steel'),[.0,-.0,.19],[0,0,Math.PI/2]);pl.vis=false});
 /* the whole scene never stops moving a little */
 return{S,B,IV,VT,mon,vn,pumps:[E.p0,E.p1,E.p2]}}
/* ---- controller: orbit camera (drag + gentle auto sway + pointer parallax), pause when hidden ---- */
function create(canvas,opts){opts=opts||{};let E;try{E=new Engine(canvas,{maxDpr:opts.maxDpr||2})}catch(e){return null}
 const sc=build(E),cam=E.cam;const st={yaw:.62,pitch:.3,vy:0,vp:0,drag:false,px:0,py:0,lx:0,ly:0,idle:0,run:false,vis:true,t0:performance.now(),reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,px_:0,py_:0};
 cam.target=[-.4,.95,-.05];cam.dist=7.1;cam.fov=.6;
 const down=e=>{st.drag=true;st.lx=e.clientX;st.ly=e.clientY;st.vy=st.vp=0;canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);canvas.classList.add('grab')};
 const move=e=>{const r=canvas.getBoundingClientRect();st.px_=((e.clientX-r.left)/r.width-.5)*2;st.py_=((e.clientY-r.top)/r.height-.5)*2;
  if(!st.drag)return;const dx=e.clientX-st.lx,dy=e.clientY-st.ly;st.lx=e.clientX;st.ly=e.clientY;st.yaw-=dx*.0072;st.pitch=Math.max(.06,Math.min(.75,st.pitch+dy*.0045));st.vy=-dx*.0072;st.idle=0};
 const up=()=>{st.drag=false;st.idle=performance.now();canvas.classList.remove('grab')};
 canvas.addEventListener('pointerdown',down);addEventListener('pointermove',move,{passive:true});addEventListener('pointerup',up);addEventListener('pointercancel',up);
 canvas.addEventListener('wheel',e=>{if(e.ctrlKey||opts.zoomWheel){e.preventDefault();cam.dist=Math.max(5.2,Math.min(10,cam.dist+e.deltaY*.005))}},{passive:false});
 let tm=0;const ft=1000/(opts.fps||60);
 function frame(now){if(!st.run)return;requestAnimationFrame(frame);if(now-tm<ft-2)return;tm=now;const t=(now-st.t0)/1000;
  if(!st.drag){st.yaw+=st.vy;st.vy*=.94;if(Math.abs(st.vy)<1e-4)st.vy=0}
  const free=!st.drag&&now-st.idle>1800,sway=st.reduce?0:Math.sin(t*.22)*.34;
  const baseYaw=.62;if(free&&!st.vy){st.yaw+=(baseYaw+sway-st.yaw)*.012}
  cam.yaw=st.yaw+st.px_*.06;cam.pitch=st.pitch-st.py_*.03;
  sc.mon.draw(t);sc.vn.draw(t);sc.pumps.forEach(p=>p.draw(t));E.render(t)}
 const ctl={E,sc,start(){if(st.run)return;st.run=true;st.idle=0;requestAnimationFrame(frame)},stop(){st.run=false},state:st};
 if('IntersectionObserver' in window)new IntersectionObserver(es=>{st.vis=es[0].isIntersecting;(st.vis&&!document.hidden)?ctl.start():ctl.stop()},{threshold:.02}).observe(canvas);else ctl.start();
 document.addEventListener('visibilitychange',()=>{(st.vis&&!document.hidden)?ctl.start():ctl.stop()});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ctl.stop();canvas.dispatchEvent(new Event('bed-lost'))});
 ctl.renderOnce=t=>{sc.mon.draw(t||1);sc.vn.draw(t||1);sc.pumps.forEach(p=>p.draw(t||1));E.render(t||1)};
 return ctl}
g.ICUBed={create};
})(window);
