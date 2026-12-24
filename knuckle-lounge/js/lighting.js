// Lighting setup, taken from gorillooms-3: every wall gets a patch of one shared light texture, and the
// GPU ray traces soft shadows, one bounce of light and ambient occlusion into it once, at load.
import * as THREE from 'three';
let renderer=null,BAKE_HF=false,BAKE_OUT=0.25,LM_INT=Math.PI*4;const BAKED={};
function initLighting(r){renderer=r;try{BAKE_HF=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float')}catch(e){}BAKE_OUT=BAKE_HF?1:0.25;LM_INT=Math.PI/BAKE_OUT}
const inside=(p,b)=>p[0]>b.min[0]&&p[0]<b.max[0]&&p[1]>b.min[1]&&p[1]<b.max[1]&&p[2]>b.min[2]&&p[2]<b.max[2];
const PAD=2;
function buildFaces(L){
  const F=[],Rb=L.bounds,boxes=L.boxes,D=L.texelsPerM,[AW,AH]=L.atlas,noF=L.noFace||[];
  const lo3=[Rb.x0,Rb.y0,Rb.z0],hi3=[Rb.x1,Rb.y1,Rb.z1];
  boxes.forEach((b,bi)=>{
    if(noF.includes(b.kind))return;
    for(let a=0;a<3;a++)for(const s of [-1,1]){
      const n=[0,0,0];n[a]=s;const ua=a===1?0:a===0?2:0,va=a===1?2:1;
      const lo=b.min.map((v,i)=>Math.max(v,lo3[i])),hi=b.max.map((v,i)=>Math.min(v,hi3[i]));
      const plane=s>0?b.max[a]:b.min[a];
      if(plane<lo3[a]-1e-6||plane>hi3[a]+1e-6)continue;
      const ul=hi[ua]-lo[ua],vl=hi[va]-lo[va];if(ul<=1e-3||vl<=1e-3)continue;
      const c=[0,0,0];c[a]=plane+s*0.01;c[ua]=(lo[ua]+hi[ua])/2;c[va]=(lo[va]+hi[va])/2;
      if(c.some((v,i)=>v<lo3[i]-0.001||v>hi3[i]+0.001))continue;
      // hidden only if the whole face is covered (sample a grid of points across it)
      let covered=true;for(let si=0;si<5&&covered;si++)for(let sj=0;sj<5&&covered;sj++){const q=c.slice();q[ua]=lo[ua]+(si+0.5)/5*ul;q[va]=lo[va]+(sj+0.5)/5*vl;
        if(!boxes.some((o,oi)=>oi!==bi&&!noF.includes(o.kind)&&inside(q,o)))covered=false}
      if(covered)continue;
      const w=Math.max(2,Math.ceil(ul*D)),hh=Math.max(2,Math.ceil(vl*D));
      F.push({box:bi,a,s,n,ua,va,plane,u0:lo[ua],u1:hi[ua],v0:lo[va],v1:hi[va],w,h:hh,mat:L.mats(b),kind:b.kind});
    }
  });
  const order=F.map((f,i)=>i).sort((i,j)=>F[j].h-F[i].h||F[j].w-F[i].w);
  let x=0,y=0,row=0;
  for(const i of order){const f=F[i],W=f.w+2*PAD,H=f.h+2*PAD;if(x+W>AW){x=0;y+=row;row=0}f.rx=x+PAD;f.ry=y+PAD;x+=W;row=Math.max(row,H)}
  if(y+row>AH)throw new Error(L.id+' atlas overflow '+(y+row));
  return {faces:F,used:y+row};
}
function texelPos(f,i,j){const p=[0,0,0];p[f.a]=f.plane;p[f.ua]=f.u0+(i+0.5)/f.w*(f.u1-f.u0);p[f.va]=f.v0+(j+0.5)/f.h*(f.v1-f.v0);return p}

// ---------------- lighting (rays vs boxes) ----------------
function hitT(boxes,o,d,maxT,any){
  let best=maxT;
  for(const b of boxes){
    let t0=1e-4,t1=best,ok=true;
    for(let a=0;a<3;a++){
      if(Math.abs(d[a])<1e-9){if(o[a]<=b.min[a]||o[a]>=b.max[a]){ok=false;break}continue}
      let ta=(b.min[a]-o[a])/d[a],tb=(b.max[a]-o[a])/d[a];if(ta>tb){const q=ta;ta=tb;tb=q}
      if(ta>t0)t0=ta;if(tb<t1)t1=tb;if(t0>t1){ok=false;break}
    }
    if(ok){if(any)return t0;if(t0<best)best=t0}
  }
  return best;
}
function hitInfo(boxes,o,d,maxT){
  let best=maxT,bb=-1,ba=0;
  for(let bi=0;bi<boxes.length;bi++){const b=boxes[bi];
    let t0=1e-4,t1=best,ok=true,ax=-1;
    for(let a=0;a<3;a++){
      if(Math.abs(d[a])<1e-9){if(o[a]<=b.min[a]||o[a]>=b.max[a]){ok=false;break}continue}
      let ta=(b.min[a]-o[a])/d[a],tb=(b.max[a]-o[a])/d[a];if(ta>tb){const q=ta;ta=tb;tb=q}
      if(ta>t0){t0=ta;ax=a}if(tb<t1)t1=tb;if(t0>t1){ok=false;break}
    }
    if(ok&&ax>=0&&t0<best){best=t0;bb=bi;ba=ax}
  }
  return bb<0?null:{t:best,box:bb,a:ba,s:d[ba]>0?-1:1};
}
// returns linear RGB light at point p with normal n (1.0 = full albedo)
function shade(L,p0,n,q={},rnd=Math.random){
  const LS=q.ls??8,AON=q.ao??20,boxes=q.boxes??L.boxes,lt=L.light;const direct=!!q.direct;
  const p=[p0[0]+n[0]*0.012,p0[1]+n[1]*0.012,p0[2]+n[2]*0.012];
  const out=[0,0,0];
  for(const A of (q.areas??lt.areas)){if(!A.I)continue;
    const dx0=A.x-p[0],dz0=A.z-p[2];if(dx0*dx0+dz0*dz0>(q.range??110))continue;
    let acc=0;const N=A.n||[0,-1,0];
    for(let s=0;s<LS;s++){
      let lx,ly,lz;if(A.n){const a=(rnd()-0.5)*A.w,b=(rnd()-0.5)*A.d;lx=A.x+A.u[0]*a+A.v[0]*b;ly=A.y+A.u[1]*a+A.v[1]*b;lz=A.z+A.u[2]*a+A.v[2]*b}
      else{lx=A.x+(rnd()-0.5)*A.w;lz=A.z+(rnd()-0.5)*A.d;ly=A.y}
      const d=[lx-p[0],ly-p[1],lz-p[2]],dist=Math.hypot(d[0],d[1],d[2]);
      const cosP=(d[0]*n[0]+d[1]*n[1]+d[2]*n[2])/dist;if(cosP<=0)continue;
      const cosL=-(d[0]*N[0]+d[1]*N[1]+d[2]*N[2])/dist;if(cosL<=0)continue;
      d[0]/=dist;d[1]/=dist;d[2]/=dist;
      if(hitT(boxes,p,d,dist-0.02,true)<dist-0.02)continue;
      acc+=cosP*cosL/(dist*dist+0.6)*Math.min(1,A.w*A.d/0.72);
    }
    const v=acc/LS*A.I;out[0]+=v*A.c[0];out[1]+=v*A.c[1];out[2]+=v*A.c[2];
  }
  if(lt.sun){const S=lt.sun,ns=q.sun??3;let acc=0;
    for(let s=0;s<ns;s++){const d=[-S.d[0]+(rnd()-0.5)*S.spread*2,-S.d[1],-S.d[2]+(rnd()-0.5)*S.spread*2];const l=Math.hypot(...d);d[0]/=l;d[1]/=l;d[2]/=l;
      const c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<=0)continue;if(hitT(boxes,p,d,60,true)<60)continue;acc+=c}
    const v=acc/ns*S.I;out[0]+=v*S.c[0];out[1]+=v*S.c[1];out[2]+=v*S.c[2];}
  if(direct)return out;
  const t1=[0,0,0],t2=[0,0,0];{const ax=Math.abs(n[0])>0.9?[0,1,0]:[1,0,0];
    t1[0]=n[1]*ax[2]-n[2]*ax[1];t1[1]=n[2]*ax[0]-n[0]*ax[2];t1[2]=n[0]*ax[1]-n[1]*ax[0];const l=Math.hypot(...t1);t1[0]/=l;t1[1]/=l;t1[2]/=l;
    t2[0]=n[1]*t1[2]-n[2]*t1[1];t2[1]=n[2]*t1[0]-n[0]*t1[2];t2[2]=n[0]*t1[1]-n[1]*t1[0];}
  let occ=0;
  for(let s=0;s<AON;s++){const r1=rnd(),r2=rnd(),r=Math.sqrt(r1),ph=6.2832*r2,a=r*Math.cos(ph),b=r*Math.sin(ph),c=Math.sqrt(1-r1);
    const d=[t1[0]*a+t2[0]*b+n[0]*c,t1[1]*a+t2[1]*b+n[1]*c,t1[2]*a+t2[2]*b+n[2]*c];
    const th=hitT(boxes,p,d,lt.aoD,false);if(th<lt.aoD)occ+=1-th/lt.aoD}
  const ao=1-occ/AON,amb=(q.amb??lt.amb)+(n[1]<-0.9?lt.ceilBoost:0);
  const AC=q.ambC??lt.ambC;for(let k=0;k<3;k++)out[k]=(out[k]+amb*AC[k])*(0.55+0.45*ao);
  return out;
}

function bakeTex(rows,items,fill){const W=1024,n=Math.max(1,items.length),H=Math.ceil(n/W)*rows,a=new Float32Array(W*H*4);
  items.forEach((it,i)=>{const x=i%W,y0=Math.floor(i/W)*rows;for(let r=0;r<rows;r++)a.set(fill(it,r,i),((y0+r)*W+x)*4)});
  const t=new THREE.DataTexture(a,W,H,THREE.RGBAFormat,THREE.FloatType);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t}
const BAKE_VS=`attribute vec3 aMin,aMax;attribute vec4 aRect;attribute vec2 aPix;uniform vec2 atlas;varying vec3 vW,vN,vMin,vMax;varying vec4 vRect;
void main(){vW=position;vN=normal;vMin=aMin;vMax=aMax;vRect=aRect;gl_Position=vec4(aPix/atlas*2.0-1.0,0.0,1.0);}`;
const BAKE_HEAD=`precision highp sampler2D;
uniform sampler2D tBox,tFace,tLight,tIdx,tDirect;uniform sampler2D tClu;uniform int cluOff,cluCnt,lightOff,lightCnt,seed,LSN,SUNN,AON;uniform vec2 atlas;
uniform vec3 sunD,sunC,ambC;uniform float sunI,sunSpread,aoD,amb,ceilB,bounceW,outScale,rangeSq;
varying vec3 vW,vN,vMin,vMax;varying vec4 vRect;
layout(location=0) out highp vec4 bakeOut;
vec4 F(sampler2D t,int i,int rows,int r){return texelFetch(t,ivec2(i%1024,(i/1024)*rows+r),0);}
int IX(int i){return int(texelFetch(tIdx,ivec2(i%1024,i/1024),0).r+0.5);}
uint st;uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float rnd(){st=pcg(st);return float(st)*2.3283064e-10;}
void seedRng(){st=pcg(uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(seed)*26699u);}
vec3 sinv(vec3 d){return 1.0/vec3(abs(d.x)<1e-7?1e-7:d.x,abs(d.y)<1e-7?1e-7:d.y,abs(d.z)<1e-7?1e-7:d.z);}
// boxes come in clusters: skip a whole cluster when the ray misses its bounds
#define CLUSTERS(LIM) for(int c=0;c<cluCnt;c++){vec4 c0=F(tClu,cluOff+c,2,0),c1=F(tClu,cluOff+c,2,1);vec3 q0=(c0.xyz-o)*inv,q1=(c1.xyz-o)*inv,ql=min(q0,q1),qh=max(q0,q1);if(max(max(ql.x,ql.y),max(ql.z,0.0))>min(min(qh.x,qh.y),min(qh.z,LIM)))continue;int off=int(c0.w+0.5),cnt=int(c1.w+0.5);
bool occluded(vec3 o,vec3 d,float maxT){vec3 inv=sinv(d);
  CLUSTERS(maxT)for(int k=0;k<cnt;k++){int b=IX(off+k);vec3 t0=(F(tBox,b,4,0).xyz-o)*inv,t1=(F(tBox,b,4,1).xyz-o)*inv,lo=min(t0,t1),hi=max(t0,t1);
    float a=max(max(lo.x,lo.y),max(lo.z,1e-4)),e=min(min(hi.x,hi.y),min(hi.z,maxT));if(a<=e)return true;}}
  return false;}
int hitFace(vec3 o,vec3 d,float maxT,out float th,out vec3 hp){vec3 inv=sinv(d);th=maxT;hp=o;int hb=-1,ax=0;
  CLUSTERS(th)for(int k=0;k<cnt;k++){int b=IX(off+k);vec3 t0=(F(tBox,b,4,0).xyz-o)*inv,t1=(F(tBox,b,4,1).xyz-o)*inv,lo=min(t0,t1),hi=max(t0,t1);
    float a=max(max(lo.x,lo.y),lo.z),e=min(min(hi.x,hi.y),hi.z);if(a>1e-4&&a<=e&&a<th){th=a;hb=b;ax=(lo.x>=lo.y&&lo.x>=lo.z)?0:(lo.y>=lo.z?1:2);}}}
  if(hb<0)return -2;hp=o+d*th;int slot=ax*2+(d[ax]>0.0?0:1);vec4 fr=F(tBox,hb,4,2+slot/4);int q=slot%4;return int(q==0?fr.x:q==1?fr.y:q==2?fr.z:fr.w);}
vec2 faceUV(int fi,vec3 p){vec4 r0=F(tFace,fi,4,0),r1=F(tFace,fi,4,1),r3=F(tFace,fi,4,3);int ua=int(r3.z+0.5),va=int(r3.w+0.5);
  float u=clamp((p[ua]-r1.x)/(r1.y-r1.x),0.0,1.0),v=clamp((p[va]-r1.z)/(r1.w-r1.z),0.0,1.0);return vec2(r0.x+u*r0.z,r0.y+v*r0.w)/atlas;}
`;
const BAKE_DIRECT=BAKE_HEAD+`void main(){vec3 n=normalize(vN),p=clamp(vW,vMin,vMax)+n*0.012;seedRng();vec3 sum=vec3(0.0);
  for(int li=0;li<lightCnt;li++){int L=IX(lightOff+li);vec4 r0=F(tLight,L,5,0),r1=F(tLight,L,5,1),r2=F(tLight,L,5,2),r3=F(tLight,L,5,3),r4=F(tLight,L,5,4);
    vec2 dh=r0.xz-p.xz;if(dot(dh,dh)>rangeSq)continue;float acc=0.0;
    for(int s=0;s<LSN;s++){vec3 lp=r0.xyz+r2.xyz*((rnd()-0.5)*r1.w)+r3.xyz*((rnd()-0.5)*r2.w),d=lp-p;float dist=length(d);d/=dist;
      float cp=dot(d,n),cl=-dot(d,r1.xyz);if(cp<=0.0||cl<=0.0)continue;if(occluded(p,d,dist-0.02))continue;acc+=cp*cl/(dist*dist+0.6);}
    sum+=acc/float(LSN)*r0.w*min(1.0,r1.w*r2.w/0.72)*r4.rgb;}
  if(sunI>0.0){float acc=0.0;for(int s=0;s<SUNN;s++){vec3 d=normalize(vec3(-sunD.x+(rnd()-0.5)*sunSpread*2.0,-sunD.y,-sunD.z+(rnd()-0.5)*sunSpread*2.0));float c=dot(d,n);if(c<=0.0)continue;if(occluded(p,d,60.0))continue;acc+=c;}
    sum+=acc/float(SUNN)*sunI*sunC;}
  bakeOut=vec4(sum*outScale,1.0);}`;
const BAKE_GATHER=BAKE_HEAD+`void main(){vec3 n=normalize(vN),p=clamp(vW,vMin,vMax)+n*0.012;seedRng();
  vec3 dir=texelFetch(tDirect,ivec2(gl_FragCoord.xy),0).rgb/outScale;
  vec3 t1=normalize(cross(n,abs(n.x)>0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(n,t1);float occ=0.0;vec3 ind=vec3(0.0);
  for(int s=0;s<AON;s++){float r1=rnd(),r2=rnd(),r=sqrt(r1),ph=6.2831853*r2;vec3 d=t1*(r*cos(ph))+t2*(r*sin(ph))+n*sqrt(1.0-r1);
    float th;vec3 hp;int fi=hitFace(p,d,9.0,th,hp);
    if(fi>=0)ind+=texture(tDirect,faceUV(fi,hp)).rgb/outScale*F(tFace,fi,4,2).rgb;else if(fi==-1)ind+=ambC*amb*1.2;else ind+=ambC*amb*2.0;
    if(th<aoD)occ+=1.0-th/aoD;}
  ind/=float(AON);float ao=1.0-occ/float(AON);
  vec3 L=(dir+ind*bounceW+(amb+(n.y<-0.9?ceilB:0.0))*ambC)*(0.55+0.45*ao);
  bakeOut=vec4(L*outScale,1.0);}`;
const BAKE_BLUR=BAKE_HEAD+`void main(){vec2 lo=vRect.xy+0.5,hi=vRect.xy+vRect.zw-0.5,c=clamp(gl_FragCoord.xy,lo,hi);vec3 s=vec3(0.0);float ws=0.0;
  for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){float w=exp(-float(x*x+y*y)/5.0);s+=texelFetch(tDirect,ivec2(clamp(c+vec2(float(x),float(y)),lo,hi)),0).rgb*w;ws+=w;}
  bakeOut=vec4(s/ws,1.0);}`;
function getBake(id,L,faces,AW,H){
  if(BAKED[id])return {tex:BAKED[id].texture,job:null};
  const mkRT=()=>new THREE.WebGLRenderTarget(AW,H,{type:BAKE_HF?THREE.HalfFloatType:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,generateMipmaps:false});
  const lmRT=mkRT();lmRT.texture.channel=1;
  const lt=L.light,boxes=L.boxes,lights=lt.areas.filter(A=>A.I>0),nL=lights.length,rangeSq=L.range||(nL>100?64:110),M=Math.sqrt(rangeSq)+0.3,RS=5;
  // which atlas face sits on each side of each box, and each face's colour (for light bouncing off it)
  const bf=boxes.map(()=>[-1,-1,-1,-1,-1,-1]);
  faces.forEach((f,i)=>{bf[f.box][f.a*2+(f.s>0?1:0)]=i;const c=[0,0,0];c[f.a]=f.plane;c[f.ua]=(f.u0+f.u1)/2;c[f.va]=(f.v0+f.v1)/2;f.alb=lt.albedo(f,c)||[0.7,0.7,0.7]});
  const tFace=bakeTex(4,faces,(f,r)=>r===0?[f.rx,f.ry,f.w,f.h]:r===1?[f.u0,f.u1,f.v0,f.v1]:r===2?[f.alb[0],f.alb[1],f.alb[2],0]:[f.a,f.s,f.ua,f.va]);
  const tBox=bakeTex(4,boxes,(b,r,i)=>r===0?[b.min[0],b.min[1],b.min[2],0]:r===1?[b.max[0],b.max[1],b.max[2],0]:r===2?bf[i].slice(0,4):[bf[i][4],bf[i][5],-1,-1]);
  const tLight=bakeTex(5,lights,(A,r)=>{const N=A.n||[0,-1,0],Uv=A.u||[1,0,0],Vv=A.v||[0,0,1];return r===0?[A.x,A.y,A.z,A.I]:r===1?[N[0],N[1],N[2],A.w]:r===2?[Uv[0],Uv[1],Uv[2],A.d]:r===3?[Vv[0],Vv[1],Vv[2],0]:[A.c[0],A.c[1],A.c[2],0]});
  // cut every face into pieces on a 5 m grid; each grid cell is ray traced against only the boxes and lights near it
  const cells=new Map(),all={p:[],n:[],mn:[],mx:[],rc:[],px:[]};
  const segs=(lo,hi)=>{const o=[];let a=lo;while(a<hi-1e-6){const b=Math.min(hi,(Math.floor(a/RS+1e-6)+1)*RS);o.push([a,b]);a=b}return o};
  for(const f of faces){const du=(f.u1-f.u0)/f.w,dv=(f.v1-f.v0)/f.h,mn=[0,0,0],mx=[0,0,0];mn[f.a]=mx[f.a]=f.plane;mn[f.ua]=f.u0;mx[f.ua]=f.u1;mn[f.va]=f.v0;mx[f.va]=f.v1;
    const W=(px,py)=>{const p=[0,0,0];p[f.a]=f.plane;p[f.ua]=f.u0+(px-f.rx)*du;p[f.va]=f.v0+(py-f.ry)*dv;return p};
    for(const [a0,a1] of segs(f.u0,f.u1))for(const [b0,b1] of segs(f.v0,f.v1)){
      let x0=f.rx+(a0-f.u0)/du,x1=f.rx+(a1-f.u0)/du,y0=f.ry+(b0-f.v0)/dv,y1=f.ry+(b1-f.v0)/dv;
      if(a0<=f.u0+1e-6)x0-=PAD;if(a1>=f.u1-1e-6)x1+=PAD;if(b0<=f.v0+1e-6)y0-=PAD;if(b1>=f.v1-1e-6)y1+=PAD;
      const cp=W((x0+x1)/2,(y0+y1)/2),kx=Math.floor(cp[0]/RS),kz=Math.floor(cp[2]/RS),key=kx+','+kz;
      let C=cells.get(key);if(!C){C={kx,kz,p:[],n:[],mn:[],mx:[],rc:[],px:[]};cells.set(key,C)}
      for(const T of [C,all])for(const [px,py] of [[x0,y0],[x1,y0],[x1,y1],[x0,y0],[x1,y1],[x0,y1]]){T.p.push(...W(px,py));T.n.push(...f.n);T.mn.push(...mn);T.mx.push(...mx);T.rc.push(f.rx,f.ry,f.w,f.h);T.px.push(px,py)}}}
  const geo=T=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(T.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(T.n,3));
    g.setAttribute('aMin',new THREE.Float32BufferAttribute(T.mn,3));g.setAttribute('aMax',new THREE.Float32BufferAttribute(T.mx,3));g.setAttribute('aRect',new THREE.Float32BufferAttribute(T.rc,4));g.setAttribute('aPix',new THREE.Float32BufferAttribute(T.px,2));return g};
  const idx=[],list=[],clu=[];
  for(const C of cells.values()){const x0=C.kx*RS-M,x1=(C.kx+1)*RS+M,z0=C.kz*RS-M,z1=(C.kz+1)*RS+M;
    const co=clu.length,G=new Map();boxes.forEach((b,i)=>{if(!(b.max[0]>x0&&b.min[0]<x1&&b.max[2]>z0&&b.min[2]<z1))return;
      const big=Math.max(...b.max.map((v,k)=>v-b.min[k]))>7,k=big?'b'+i:[0,1,2].map(k=>Math.floor((b.min[k]+b.max[k])/2/[4,4.5,4][k])).join();let g=G.get(k);if(!g)G.set(k,g={mn:[1e9,1e9,1e9],mx:[-1e9,-1e9,-1e9],l:[]});g.l.push(i);for(let q=0;q<3;q++){g.mn[q]=Math.min(g.mn[q],b.min[q]);g.mx[q]=Math.max(g.mx[q],b.max[q])}});
    for(const g of G.values()){clu.push([[...g.mn.map(v=>v-1e-3),idx.length],[...g.mx.map(v=>v+1e-3),g.l.length]]);idx.push(...g.l)}const cc=clu.length-co;
    const lo=idx.length;lights.forEach((A,i)=>{if(A.x>x0&&A.x<x1&&A.z>z0&&A.z<z1)idx.push(i)});list.push({g:geo(C),co,cc,lo,lc:idx.length-lo})}
  const fast=nL>40||boxes.length>600,tIdx=bakeTex(1,idx,v=>[v,0,0,0]),tClu=bakeTex(2,clu,(c,r)=>c[r]),S=lt.sun;let aw=0,as=0;for(const f of faces){const w=f.w*f.h;aw+=w;as+=w*(f.alb[0]+f.alb[1]+f.alb[2])/3}const avgAlb=Math.min(0.9,as/Math.max(1,aw)); // white rooms bounce light many times
  const uni={tBox:{value:tBox},tFace:{value:tFace},tLight:{value:tLight},tIdx:{value:tIdx},tDirect:{value:null},tClu:{value:tClu},cluOff:{value:0},cluCnt:{value:0},lightOff:{value:0},lightCnt:{value:0},seed:{value:1},
    LSN:{value:nL>100?2:fast?3:10},SUNN:{value:6},AON:{value:nL>100?18:fast?24:96},atlas:{value:new THREE.Vector2(AW,H)},rangeSq:{value:rangeSq},
    sunD:{value:new THREE.Vector3(...(S?S.d:[0,-1,0]))},sunC:{value:new THREE.Vector3(...(S?S.c:[0,0,0]))},sunI:{value:S?S.I:0},sunSpread:{value:S?S.spread:0},
    aoD:{value:lt.aoD},amb:{value:lt.amb},ceilB:{value:lt.ceilBoost||0},ambC:{value:new THREE.Vector3(...lt.ambC)},bounceW:{value:(lt.bounce||1.4)*0.55/(1-0.6*avgAlb)},outScale:{value:BAKE_OUT}};
  const mat=fs=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:uni,vertexShader:BAKE_VS,fragmentShader:fs,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.NoBlending});
  const mD=mat(BAKE_DIRECT),mG=mat(BAKE_GATHER),mB=mat(BAKE_BLUR),dRT=mkRT(),gRT=mkRT(),bs=new THREE.Scene(),bcam=new THREE.Camera(),allG=geo(all);
  const mesh=new THREE.Mesh(allG,mD);mesh.frustumCulled=false;bs.add(mesh);let seed=1;
  const draw=(m,g,c,src,dst)=>{mesh.material=m;mesh.geometry=g;if(c){uni.cluOff.value=c.co;uni.cluCnt.value=c.cc;uni.lightOff.value=c.lo;uni.lightCnt.value=c.lc}uni.tDirect.value=src;uni.seed.value=seed++;renderer.setRenderTarget(dst);renderer.render(bs,bcam)};
  const tasks=[...list.map(c=>()=>draw(mD,c.g,c,null,dRT)),...list.map(c=>()=>draw(mG,c.g,c,dRT.texture,gRT)),()=>draw(mB,allG,null,gRT.texture,lmRT)];
  const job={id,tasks,i:0,progress:0,done:false,lmRT,free(everything){for(const c of list)c.g.dispose();allG.dispose();[tFace,tBox,tLight,tIdx,tClu].forEach(t=>t.dispose());[mD,mG,mB].forEach(m=>m.dispose());dRT.dispose();gRT.dispose();if(everything)lmRT.dispose()}};
  return {tex:lmRT.texture,job};
}
// Runs the bake a batch at a time. Browsers queue graphics work without waiting for it, so each batch is followed by a
// fence and the next one is only sent once the graphics card has passed it. Batches grow or shrink to take about 25 ms.
function runBake(job,target=25){const gl=renderer.getContext(),now=performance.now();
  if(job.fence){const st=gl.clientWaitSync(job.fence,0,0);if(st===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(job.fence);job.fence=null;const ms=now-job.t0;job.batch=ms<target?Math.min(16,job.batch*2):ms>target*2?Math.max(1,job.batch>>1):job.batch}
  job.batch??=1;const n=job.tasks.length;
  if(job.i<n){const xr=renderer.xr.enabled,prev=renderer.getRenderTarget(),ac0=renderer.autoClear;renderer.xr.enabled=false;renderer.autoClear=false;
    try{for(let k=0;k<job.batch&&job.i<n;k++)job.tasks[job.i++]()}
    catch(e){console.warn('lighting bake',e);job.i=n}
    finally{renderer.setRenderTarget(prev);renderer.xr.enabled=xr;renderer.autoClear=ac0}
    job.t0=now;job.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();job.progress=job.i/n;if(job.fence)return}
  if(!job.done){job.done=true;job.free(false);BAKED[job.id]=job.lmRT}}
function roomGeo(L,faces,H,filter){
  const per={};const [AW]=L.atlas;
  for(const f of faces){if(!filter(f))continue;(per[f.mat]??=[]).push(f)}
  const out={};
  for(const m in per){const pos=[],uv=[],uv1=[],idx=[],T=L.tile[m]||1;
    for(const f of per[m]){const base=pos.length/3;
      [[f.u0,f.v0],[f.u1,f.v0],[f.u1,f.v1],[f.u0,f.v1]].forEach(([u,v],k)=>{const p=[0,0,0];p[f.a]=f.plane;p[f.ua]=u;p[f.va]=v;pos.push(...p);
        uv.push(u/T,v/T);uv1.push((f.rx+(k===1||k===2?f.w:0))/AW,(f.ry+(k>=2?f.h:0))/H)});
      const Uv=[0,0,0],Vv=[0,0,0];Uv[f.ua]=1;Vv[f.va]=1;
      const c=[Uv[1]*Vv[2]-Uv[2]*Vv[1],Uv[2]*Vv[0]-Uv[0]*Vv[2],Uv[0]*Vv[1]-Uv[1]*Vv[0]];
      if(c[0]*f.n[0]+c[1]*f.n[1]+c[2]*f.n[2]>0)idx.push(base,base+1,base+2,base,base+2,base+3);else idx.push(base,base+2,base+1,base,base+3,base+2)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('uv1',new THREE.Float32BufferAttribute(uv1,2));g.setIndex(idx);g.computeVertexNormals();out[m]=g}
  return out;
}
export {initLighting,buildFaces,shade,getBake,runBake,roomGeo,BAKED};export const lightMapIntensity=()=>LM_INT;
