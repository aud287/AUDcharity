/* gl3d.js: a tiny dependency-free WebGL1 engine (boxes, lathes, tubes, canvas textures, orbit camera).
   Built for the hospital-bed scene: soft hemisphere light + 2 directional lights + fake environment reflection + rim light. */
(function(g){
'use strict';
const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]};
/* ---------- matrices (column-major) ---------- */
const M={
 id(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])},
 mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o},
 persp(f,a,n,fa){const t=1/Math.tan(f/2),o=new Float32Array(16);o[0]=t/a;o[5]=t;o[10]=(fa+n)/(n-fa);o[11]=-1;o[14]=2*fa*n/(n-fa);return o},
 look(e,c,u){const z=V3.norm(V3.sub(e,c)),x=V3.norm(V3.cross(u,z)),y=V3.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1])},
 /* T * Ry * Rx * Rz * S */
 trs(p,r,s){const cx=Math.cos(r[0]),sx=Math.sin(r[0]),cy=Math.cos(r[1]),sy=Math.sin(r[1]),cz=Math.cos(r[2]),sz=Math.sin(r[2]);
  const a=cy*cz+sy*sx*sz,b=cx*sz,c=-sy*cz+cy*sx*sz,d=-cy*sz+sy*sx*cz,e=cx*cz,f=sy*sz+cy*sx*cz,gg=sy*cx,h=-sx,i=cy*cx;
  return new Float32Array([a*s[0],b*s[0],c*s[0],0,d*s[1],e*s[1],f*s[1],0,gg*s[2],h*s[2],i*s[2],0,p[0],p[1],p[2],1])}
};
/* ---------- geometry ---------- */
function mk(){return{p:[],n:[],t:[],i:[]}}
function fin(G){return{p:new Float32Array(G.p),n:new Float32Array(G.n),t:new Float32Array(G.t),i:new Uint16Array(G.i)}}
/* rounded box: a subdivided cube whose vertices are pushed onto a rounded surface */
function rbox(w,h,d,r){r=Math.min(r==null?Math.min(w,h,d)*.18:r,Math.min(w,h,d)/2-1e-4);const G=mk(),H=[w/2,h/2,d/2],K=[r>0?0.0:0,.3,.7,1];
 const ticks=a=>{const m=H[a],q=Math.max(r,1e-6);return r>0?[-m,-m+q*.3,-m+q*.7,-m+q,m-q,m-q*.7,m-q*.3,m]:[-m,m]};
 [[0,1,2,1],[0,1,2,-1],[1,0,2,1],[1,0,2,-1],[2,0,1,1],[2,0,1,-1]].forEach(([ax,u,v,sg])=>{const tu=ticks(u),tv=ticks(v),base=G.p.length/3;
  for(let j=0;j<tv.length;j++)for(let k=0;k<tu.length;k++){const q=[0,0,0];q[ax]=H[ax]*sg;q[u]=tu[k];q[v]=tv[j];
   const inn=[0,1,2].map(a=>Math.max(-(H[a]-r),Math.min(H[a]-r,q[a]))),nn=V3.norm(V3.sub(q,inn));const nz=(q[0]-inn[0]||q[1]-inn[1]||q[2]-inn[2])?nn:(()=>{const o=[0,0,0];o[ax]=sg;return o})();
   G.p.push(inn[0]+nz[0]*r,inn[1]+nz[1]*r,inn[2]+nz[2]*r);G.n.push(nz[0],nz[1],nz[2]);G.t.push(k/(tu.length-1),j/(tv.length-1))}
  for(let j=0;j<tv.length-1;j++)for(let k=0;k<tu.length-1;k++){const a=base+j*tu.length+k,b=a+1,c=a+tu.length,e=c+1;const flip=(sg>0)!==((ax+u+v)%2===0&&false);
   G.i.push(a,b,e,a,e,c)}});
 return fixWinding(fin(G))}
/* make triangle winding agree with the stored normals (so back-face culling can stay on) */
function fixWinding(o){const p=o.p,n=o.n,ix=o.i;for(let t=0;t<ix.length;t+=3){const a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3;
  const e1=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],e2=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]],fn=V3.cross(e1,e2),nn=[n[a]+n[b]+n[c],n[a+1]+n[b+1]+n[c+1],n[a+2]+n[b+2]+n[c+2]];
  if(V3.dot(fn,nn)<0){const x=ix[t+1];ix[t+1]=ix[t+2];ix[t+2]=x}}return o}
/* lathe: profile = [[radius,y],...] (smooth normals along the profile), around the Y axis */
function lathe(prof,seg){seg=seg||24;const G=mk(),L=prof.length;
 const nrm=prof.map((q,i)=>{const a=prof[Math.max(0,i-1)],b=prof[Math.min(L-1,i+1)],dr=b[0]-a[0],dy=b[1]-a[1];return V3.norm([dy,-dr,0])});
 for(let s=0;s<=seg;s++){const an=s/seg*Math.PI*2,ca=Math.cos(an),sa=Math.sin(an);
  for(let i=0;i<L;i++){G.p.push(prof[i][0]*ca,prof[i][1],-prof[i][0]*sa);G.n.push(nrm[i][0]*ca,nrm[i][1],-nrm[i][0]*sa);G.t.push(s/seg,i/(L-1))}}
 for(let s=0;s<seg;s++)for(let i=0;i<L-1;i++){const a=s*L+i,b=a+L;G.i.push(a,b,a+1,b,b+1,a+1)}
 return fixWinding(fin(G))}
function cyl(r,h,seg,r2){r2=r2==null?r:r2;const e=Math.min(r,r2)*.0;return lathe([[0,-h/2],[r,-h/2],[r,-h/2],[r,h/2],[r2,h/2],[0,h/2]].map((q,i)=>q),seg||20)}
/* cylinder with sharp edges (separate cap normals) */
function cylS(r,h,seg,r2){r2=r2==null?r:r2;seg=seg||20;const G=mk();
 const side=V3.norm([h,r-r2,0]);
 for(let s=0;s<=seg;s++){const a=s/seg*Math.PI*2,c=Math.cos(a),sn=Math.sin(a);
  G.p.push(r*c,-h/2,-r*sn,r2*c,h/2,-r2*sn);G.n.push(side[0]*c,side[1],-side[0]*sn,side[0]*c,side[1],-side[0]*sn);G.t.push(s/seg,0,s/seg,1)}
 for(let s=0;s<seg;s++){const a=s*2;G.i.push(a,a+2,a+1,a+1,a+2,a+3)}
 [[-1,r],[1,r2]].forEach(([sg,rr])=>{const b=G.p.length/3;G.p.push(0,sg*h/2,0);G.n.push(0,sg,0);G.t.push(.5,.5);
  for(let s=0;s<=seg;s++){const a=s/seg*Math.PI*2;G.p.push(rr*Math.cos(a),sg*h/2,-rr*Math.sin(a));G.n.push(0,sg,0);G.t.push(.5+Math.cos(a)/2,.5-Math.sin(a)/2)}
  for(let s=0;s<seg;s++)G.i.push(b,b+1+s+(sg>0?1:0),b+1+s+(sg>0?0:1))});
 return fixWinding(fin(G))}
function sphere(r,seg){seg=seg||16;const pr=[];for(let i=0;i<=seg;i++){const a=i/seg*Math.PI;pr.push([Math.sin(a)*r,-Math.cos(a)*r])}return lathe(pr,seg*2)}
function torus(R,r,sa,sb){sa=sa||28;sb=sb||10;const G=mk();
 for(let i=0;i<=sa;i++){const a=i/sa*Math.PI*2;for(let j=0;j<=sb;j++){const b=j/sb*Math.PI*2,cb=Math.cos(b),sbb=Math.sin(b);
  G.p.push((R+r*cb)*Math.cos(a),r*sbb,-(R+r*cb)*Math.sin(a));G.n.push(cb*Math.cos(a),sbb,-cb*Math.sin(a));G.t.push(i/sa,j/sb)}}
 for(let i=0;i<sa;i++)for(let j=0;j<sb;j++){const a=i*(sb+1)+j,b=a+sb+1;G.i.push(a,b,a+1,b,b+1,a+1)}
 return fixWinding(fin(G))}
/* tube along a Catmull-Rom path; ridge>0 makes a corrugated (ribbed) pipe */
function tube(pts,r,seg,ring,ridge){seg=seg||40;ring=ring||8;const G=mk(),P=[];
 const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return a.map((_,k)=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3))};
 const n=pts.length;for(let s=0;s<=seg;s++){const f=s/seg*(n-1),i=Math.min(n-2,Math.floor(f)),t=f-i;P.push(cr(pts[Math.max(0,i-1)],pts[i],pts[i+1],pts[Math.min(n-1,i+2)],t))}
 let up=[0,1,0];
 for(let s=0;s<=seg;s++){const a=P[Math.max(0,s-1)],b=P[Math.min(seg,s+1)],T=V3.norm(V3.sub(b,a));let X=V3.cross(up,T);if(Math.hypot(...X)<1e-4)X=V3.cross([1,0,0],T);X=V3.norm(X);const Y=V3.cross(T,X);up=Y;
  const rr=r*(ridge?1+ridge*(Math.sin(s*1.9)>0?1:-.2):1);
  for(let j=0;j<=ring;j++){const an=j/ring*Math.PI*2,c=Math.cos(an),sn=Math.sin(an);
   G.p.push(P[s][0]+(X[0]*c+Y[0]*sn)*rr,P[s][1]+(X[1]*c+Y[1]*sn)*rr,P[s][2]+(X[2]*c+Y[2]*sn)*rr);G.n.push(X[0]*c+Y[0]*sn,X[1]*c+Y[1]*sn,X[2]*c+Y[2]*sn);G.t.push(s/seg,j/ring)}}
 for(let s=0;s<seg;s++)for(let j=0;j<ring;j++){const a=s*(ring+1)+j,b=a+ring+1;G.i.push(a,b,a+1,b,b+1,a+1)}
 return fixWinding(fin(G))}
function quad(w,h){const G=mk();G.p.push(-w/2,-h/2,0,w/2,-h/2,0,w/2,h/2,0,-w/2,h/2,0);G.n.push(0,0,1,0,0,1,0,0,1,0,0,1);G.t.push(0,1,1,1,1,0,0,0);G.i.push(0,1,2,0,2,3);return fin(G)}
function plane(w,d){const o=quad(w,d);for(let i=0;i<4;i++){const y=o.p[i*3+1];o.p[i*3+1]=0;o.p[i*3+2]=-y;o.n[i*3]=0;o.n[i*3+1]=1;o.n[i*3+2]=0}o.i=Uint16Array.from([0,2,1,0,3,2]);return o}
/* ---------- shaders ---------- */
const VS=`attribute vec3 aP;attribute vec3 aN;attribute vec2 aT;uniform mat4 uVP;uniform mat4 uM;varying vec3 vN;varying vec3 vW;varying vec2 vT;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vT=aT;gl_Position=uVP*w;}`;
const FS=`precision mediump float;varying vec3 vN;varying vec3 vW;varying vec2 vT;
uniform vec3 uCol;uniform vec3 uEm;uniform vec3 uCam;uniform vec3 uL1;uniform vec3 uC1;uniform vec3 uL2;uniform vec3 uC2;uniform vec3 uSky;uniform vec3 uGnd;
uniform float uSp;uniform float uSh;uniform float uEnv;uniform float uRim;uniform float uAl;uniform float uTx;uniform float uShadow;uniform sampler2D uTex;
void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);if(!gl_FrontFacing)N=-N;
 if(uShadow>.5){float a=texture2D(uTex,vT).a*uAl;gl_FragColor=vec4(vec3(0.),a);return;}
 vec4 tx=vec4(1.);if(uTx>.5)tx=texture2D(uTex,vT);
 vec3 base=uCol;vec3 em=uEm;if(uTx>1.5){em+=tx.rgb;}else if(uTx>.5){base*=tx.rgb;}
 float hh=N.y*.5+.5;vec3 amb=mix(uGnd,uSky,hh);
 float d1=max(dot(N,uL1),0.);float d2=max(dot(N,uL2),0.);
 vec3 lit=base*(amb+uC1*d1+uC2*d2);
 vec3 R=reflect(-V,N);vec3 H=normalize(uL1+V);float sp=pow(max(dot(N,H),0.),uSh)*uSp;
 float fr=pow(1.-max(dot(N,V),0.),3.);
 vec3 env=mix(uGnd,uSky,clamp(R.y*.5+.5,0.,1.))+vec3(1.)*pow(max(dot(R,uL1),0.),30.)*.9+vec3(.9,.95,1.)*pow(max(dot(R,uL2),0.),22.)*.5;
 lit+=uC1*sp+env*uEnv*(.35+fr*.65)+uRim*fr*vec3(1.,.93,.88)+em;
 float a=uAl;gl_FragColor=vec4(lit*a,a);}`;
/* ---------- renderer ---------- */
function Engine(canvas,opts){opts=opts||{};
 const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'high-performance'})||canvas.getContext('experimental-webgl');
 if(!gl)throw new Error('no webgl');
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
 const U={},A={};['uVP','uM','uCol','uEm','uCam','uL1','uC1','uL2','uC2','uSky','uGnd','uSp','uSh','uEnv','uRim','uAl','uTx','uShadow','uTex'].forEach(k=>U[k]=gl.getUniformLocation(pr,k));
 ['aP','aN','aT'].forEach(k=>A[k]=gl.getAttribLocation(pr,k));
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const E={gl,canvas,nodes:[],root:{kids:[],pos:[0,0,0],rot:[0,0,0],scl:[1,1,1]},time:0,cam:{yaw:.5,pitch:.28,dist:7,target:[0,.95,0],fov:.62},light:{
   l1:V3.norm([.5,.8,.6]),c1:[.68,.63,.56],l2:V3.norm([-.7,.35,-.5]),c2:[.2,.22,.3],sky:[.68,.64,.66],gnd:[.48,.4,.39]},dpr:1};
 const buf=(t,d)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b};
 E.geo=o=>({p:buf(gl.ARRAY_BUFFER,o.p),n:buf(gl.ARRAY_BUFFER,o.n),t:buf(gl.ARRAY_BUFFER,o.t),i:buf(gl.ELEMENT_ARRAY_BUFFER,o.i),n_i:o.i.length});
 E.texture=(src,linear)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);return{t,src,update(){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)}}};
 /* material: {c:[r,g,b], sp, sh, env, rim, em:[r,g,b], a, tex, texMode:1(multiply)|2(emissive), shadow, two:boolean} */
 E.add=(parent,geo,mat,pos,rot,scl)=>{const n={geo,mat:Object.assign({c:[.8,.8,.8],sp:.15,sh:28,env:0,rim:.12,em:[0,0,0],a:1},mat||{}),pos:pos||[0,0,0],rot:rot||[0,0,0],scl:scl||[1,1,1],kids:[],world:M.id(),vis:true};(parent||E.root).kids.push(n);return n};
 E.group=(parent,pos,rot,scl)=>E.add(parent,null,null,pos,rot,scl);
 function walk(n,pm,list){const lm=M.trs(n.pos,n.rot,n.scl);n.world=pm?M.mul(pm,lm):lm;if(n.update)n.update(E.time,n);if(n.geo&&n.vis)list.push(n);n.kids.forEach(k=>walk(k,n.world,list))}
 E.size=()=>{const r=canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,opts.maxDpr||2),w=Math.max(2,Math.round(r.width*d)),h=Math.max(2,Math.round(r.height*d));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}E.dpr=d};
 E.render=t=>{E.time=t;E.size();const W=canvas.width,H=canvas.height;gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const c=E.cam,cp=Math.cos(c.pitch),eye=[c.target[0]+Math.sin(c.yaw)*cp*c.dist,c.target[1]+Math.sin(c.pitch)*c.dist,c.target[2]+Math.cos(c.yaw)*cp*c.dist];
  const asp=W/H,fov=asp<.9?c.fov*(1+(.9-asp)*1.5):c.fov;      /* narrow screens get a wider view */
  const VP=M.mul(M.persp(fov,asp,.1,60),M.look(eye,c.target,[0,1,0]));
  const L=E.light;gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniform3fv(U.uCam,eye);gl.uniform3fv(U.uL1,L.l1);gl.uniform3fv(U.uC1,L.c1);gl.uniform3fv(U.uL2,L.l2);gl.uniform3fv(U.uC2,L.c2);gl.uniform3fv(U.uSky,L.sky);gl.uniform3fv(U.uGnd,L.gnd);
  const list=[];walk(E.root,null,list);const opaque=[],clear=[];list.forEach(n=>{(n.mat.a<1||n.mat.shadow?clear:opaque).push(n)});
  clear.forEach(n=>{n.d=(n.world[12]-eye[0])**2+(n.world[13]-eye[1])**2+(n.world[14]-eye[2])**2});clear.sort((a,b)=>(a.mat.shadow?1:0)-(b.mat.shadow?1:0)||b.d-a.d);
  const draw=n=>{const m=n.mat,G=n.geo;gl.bindBuffer(gl.ARRAY_BUFFER,G.p);gl.enableVertexAttribArray(A.aP);gl.vertexAttribPointer(A.aP,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,G.n);gl.enableVertexAttribArray(A.aN);gl.vertexAttribPointer(A.aN,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,G.t);gl.enableVertexAttribArray(A.aT);gl.vertexAttribPointer(A.aT,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,G.i);
   gl.uniformMatrix4fv(U.uM,false,n.world);gl.uniform3fv(U.uCol,m.c);gl.uniform3fv(U.uEm,m.em);gl.uniform1f(U.uSp,m.sp);gl.uniform1f(U.uSh,m.sh);gl.uniform1f(U.uEnv,m.env);gl.uniform1f(U.uRim,m.rim);gl.uniform1f(U.uAl,m.a);
   gl.uniform1f(U.uShadow,m.shadow?1:0);gl.uniform1f(U.uTx,m.tex?(m.texMode||1):0);if(m.tex){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,m.tex.t);gl.uniform1i(U.uTex,0)}
   if(m.two)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);gl.drawElements(gl.TRIANGLES,G.n_i,gl.UNSIGNED_SHORT,0)};
  gl.disable(gl.BLEND);opaque.forEach(draw);gl.enable(gl.BLEND);gl.depthMask(false);clear.forEach(draw);gl.depthMask(true)};
 return E}
g.GL3={Engine,rbox,lathe,cyl:cylS,sphere,torus,tube,quad,plane,M,V3};
})(window);
