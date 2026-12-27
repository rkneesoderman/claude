/* FLIP/PIC water plus surface meshing. Runs in its own thread so the headset's frame loop never waits for it. */
const h=.03,inv=1/h,nx=19,ny=14,nz=12,N=nx*ny*nz,NZ=nx*ny;
const L=[(nx-2)*h,(ny-2)*h,(nz-2)*h],C=[nx*h/2,ny*h/2,nz*h/2];
const F32=n=>new Float32Array(n);
const u=F32(N),v=F32(N),w=F32(N),pu=F32(N),pv=F32(N),pw=F32(N),du=F32(N),dv=F32(N),dw=F32(N),s=F32(N),dens=F32(N),type=new Uint8Array(N);
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)s[i+nx*(j+ny*k)]=(i===0||j===0||k===0||i===nx-1||j===ny-1||k===nz-1)?0:1;
const r=.32*h,MAXP=3600,P=F32(MAXP*3),V=F32(MAXP*3);
let np=0,impact=0;const rest=Math.pow(h/(2*r),3)*1.04;
const ps=2.2*r,pinv=1/ps,hx=Math.floor(nx*h*pinv)+1,hy=Math.floor(ny*h*pinv)+1,hz=Math.floor(nz*h*pinv)+1,HN=hx*hy*hz;
const cnt=new Int32Array(HN+1),ids=new Int32Array(MAXP),hc=new Int32Array(MAXP);
let Vl=[0,0,0],Wl=[0,0,0],G=[0,-9.81,0];let FR=.92,energy=0;
const wall=(px,py,pz,c)=>{const rx=px-C[0],ry=py-C[1],rz=pz-C[2];return c===0?Vl[0]+Wl[1]*rz-Wl[2]*ry:c===1?Vl[1]+Wl[2]*rx-Wl[0]*rz:Vl[2]+Wl[0]*ry-Wl[1]*rx};
const cl=(a,lo,hi)=>a<lo?lo:a>hi?hi:a;
function fill(frac){np=0;const d=2*r;
 for(let x=h+r;x<=h+L[0]-r+1e-6;x+=d)for(let y=h+r;y<=h+L[1]*frac;y+=d)for(let z=h+r;z<=h+L[2]-r+1e-6;z+=d){if(np>=MAXP)return;
  P[3*np]=x+(Math.random()-.5)*r*.3;P[3*np+1]=y+(Math.random()-.5)*r*.3;P[3*np+2]=z+(Math.random()-.5)*r*.3;V[3*np]=V[3*np+1]=V[3*np+2]=0;np++}}
function separate(){
 cnt.fill(0);
 for(let i=0;i<np;i++){const c=cl(Math.floor(P[3*i]*pinv),0,hx-1)+hx*(cl(Math.floor(P[3*i+1]*pinv),0,hy-1)+hy*cl(Math.floor(P[3*i+2]*pinv),0,hz-1));hc[i]=c;cnt[c]++}
 let f=0;for(let c=0;c<HN;c++){f+=cnt[c];cnt[c]=f}cnt[HN]=f;
 for(let i=0;i<np;i++)ids[--cnt[hc[i]]]=i;
 const md=2*r,md2=md*md;
 for(let i=0;i<np;i++){
  let px=P[3*i],py=P[3*i+1],pz=P[3*i+2];
  const cx=Math.floor(px*pinv),cy=Math.floor(py*pinv),cz=Math.floor(pz*pinv);
  const x0=Math.max(cx-1,0),x1=Math.min(cx+1,hx-1),y0=Math.max(cy-1,0),y1=Math.min(cy+1,hy-1),z0=Math.max(cz-1,0),z1=Math.min(cz+1,hz-1);
  for(let zz=z0;zz<=z1;zz++)for(let yy=y0;yy<=y1;yy++){const row=hx*(yy+hy*zz);if(x0>x1)continue;
   for(let q=cnt[row+x0],e=cnt[row+x1+1];q<e;q++){const j=ids[q];if(j===i)continue;
    let dx=P[3*j]-px,dy=P[3*j+1]-py,dz=P[3*j+2]-pz;const d2=dx*dx+dy*dy+dz*dz;if(d2>md2||d2===0)continue;
    const d=Math.sqrt(d2),k=.5*(md-d)/d;dx*=k;dy*=k;dz*=k;
    px-=dx;py-=dy;pz-=dz;P[3*j]+=dx;P[3*j+1]+=dy;P[3*j+2]+=dz}}
  P[3*i]=px;P[3*i+1]=py;P[3*i+2]=pz}
}
const HI=[(nx-1)*h-r,(ny-1)*h-r,(nz-1)*h-r];
/* Walls only stop particles after the pressure solve; stopping them before it made resting water hop off the floor. */
function collide(vel){const lo=h+r;
 for(let i=0;i<np;i++)for(let c=0;c<3;c++){const p=P[3*i+c];
  if(p<=lo){P[3*i+c]=lo;if(!vel)continue;const wv=wall(P[3*i],P[3*i+1],P[3*i+2],c);if(V[3*i+c]<wv){impact+=wv-V[3*i+c];V[3*i+c]=wv}}
  else if(p>=HI[c]){P[3*i+c]=HI[c];if(!vel)continue;const wv=wall(P[3*i],P[3*i+1],P[3*i+2],c);if(V[3*i+c]>wv){impact+=V[3*i+c]-wv;V[3*i+c]=wv}}}}
function transfer(toGrid){
 if(toGrid){u.fill(0);v.fill(0);w.fill(0);du.fill(0);dv.fill(0);dw.fill(0);
  for(let c=0;c<N;c++)type[c]=s[c]===0?2:0;
  for(let i=0;i<np;i++){const c=cl(Math.floor(P[3*i]*inv),0,nx-1)+nx*(cl(Math.floor(P[3*i+1]*inv),0,ny-1)+ny*cl(Math.floor(P[3*i+2]*inv),0,nz-1));if(type[c]===0)type[c]=1}}
 for(let comp=0;comp<3;comp++){
  const ox=comp===0?0:h/2,oy=comp===1?0:h/2,oz=comp===2?0:h/2;
  const f=comp===0?u:comp===1?v:w,pf=comp===0?pu:comp===1?pv:pw,d=comp===0?du:comp===1?dv:dw,off=comp===0?1:comp===1?nx:NZ;
  for(let i=0;i<np;i++){
   const x=cl(P[3*i],h,(nx-1)*h)-ox,y=cl(P[3*i+1],h,(ny-1)*h)-oy,z=cl(P[3*i+2],h,(nz-1)*h)-oz;
   const x0=Math.min(Math.floor(x*inv),nx-2),y0=Math.min(Math.floor(y*inv),ny-2),z0=Math.min(Math.floor(z*inv),nz-2);
   const tx=(x-x0*h)*inv,ty=(y-y0*h)*inv,tz=(z-z0*h)*inv,sx=1-tx,sy=1-ty,sz=1-tz;
   const n0=x0+nx*(y0+ny*z0),n1=n0+1,n2=n0+nx,n3=n2+1,n4=n0+NZ,n5=n4+1,n6=n4+nx,n7=n6+1;
   const w0=sx*sy*sz,w1=tx*sy*sz,w2=sx*ty*sz,w3=tx*ty*sz,w4=sx*sy*tz,w5=tx*sy*tz,w6=sx*ty*tz,w7=tx*ty*tz;
   if(toGrid){const q=V[3*i+comp];
    f[n0]+=q*w0;d[n0]+=w0;f[n1]+=q*w1;d[n1]+=w1;f[n2]+=q*w2;d[n2]+=w2;f[n3]+=q*w3;d[n3]+=w3;
    f[n4]+=q*w4;d[n4]+=w4;f[n5]+=q*w5;d[n5]+=w5;f[n6]+=q*w6;d[n6]+=w6;f[n7]+=q*w7;d[n7]+=w7}
   else{
    const a0=(type[n0]|type[n0-off])?w0:0,a1=(type[n1]|type[n1-off])?w1:0,a2=(type[n2]|type[n2-off])?w2:0,a3=(type[n3]|type[n3-off])?w3:0,
     a4=(type[n4]|type[n4-off])?w4:0,a5=(type[n5]|type[n5-off])?w5:0,a6=(type[n6]|type[n6-off])?w6:0,a7=(type[n7]|type[n7-off])?w7:0;
    const sum=a0+a1+a2+a3+a4+a5+a6+a7;if(sum>0){
     const g=a0*f[n0]+a1*f[n1]+a2*f[n2]+a3*f[n3]+a4*f[n4]+a5*f[n5]+a6*f[n6]+a7*f[n7];
     const o=a0*pf[n0]+a1*pf[n1]+a2*pf[n2]+a3*pf[n3]+a4*pf[n4]+a5*pf[n5]+a6*pf[n6]+a7*pf[n7];
     V[3*i+comp]=((1-FR)*g+FR*(g-o))/sum+FR*V[3*i+comp]}}}
  if(toGrid){for(let c=0;c<N;c++)if(d[c]>0)f[c]/=d[c];
   for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const n=i+nx*(j+ny*k);
    if(s[n]===0||(comp===0?i>0&&s[n-1]===0:comp===1?j>0&&s[n-nx]===0:k>0&&s[n-NZ]===0))
     f[n]=comp===0?wall(i*h,(j+.5)*h,(k+.5)*h,0):comp===1?wall((i+.5)*h,j*h,(k+.5)*h,1):wall((i+.5)*h,(j+.5)*h,k*h,2)}}
 }}
function density(){dens.fill(0);const o=h/2;
 for(let i=0;i<np;i++){
  const x=cl(P[3*i],h,(nx-1)*h)-o,y=cl(P[3*i+1],h,(ny-1)*h)-o,z=cl(P[3*i+2],h,(nz-1)*h)-o;
  const x0=Math.floor(x*inv),y0=Math.floor(y*inv),z0=Math.floor(z*inv),tx=x*inv-x0,ty=y*inv-y0,tz=z*inv-z0,sx=1-tx,sy=1-ty,sz=1-tz,n=x0+nx*(y0+ny*z0);
  dens[n]+=sx*sy*sz;dens[n+1]+=tx*sy*sz;dens[n+nx]+=sx*ty*sz;dens[n+nx+1]+=tx*ty*sz;
  dens[n+NZ]+=sx*sy*tz;dens[n+NZ+1]+=tx*sy*tz;dens[n+NZ+nx]+=sx*ty*tz;dens[n+NZ+nx+1]+=tx*ty*tz}
 for(let n=0;n<N;n++)dens[n]*=wfix[n]}
/* cells against the glass lose an eighth of their share per wall: put it back, or water piles up mid-tank */
const wfix=F32(N);for(let n=0;n<N;n++)if(s[n]){let q=1;for(const o of[1,-1,nx,-nx,NZ,-NZ])if(s[n+o]===0)q/=.875;wfix[n]=q}
const cells=new Int32Array(N);
function solve(iters){pu.set(u);pv.set(v);pw.set(w);let m=0;
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const n=i+nx*(j+ny*k);if(type[n]===1)cells[m++]=n}
 for(let it=0;it<iters;it++)for(let q=0;q<m;q++){const n=cells[q];
  const a=s[n-1],b=s[n+1],c=s[n-nx],d=s[n+nx],e=s[n-NZ],f=s[n+NZ];
  let g=u[n+1]-u[n]+v[n+nx]-v[n]+w[n+NZ]-w[n];const cm=dens[n]-rest;if(cm>0)g-=cm*.04;
  const p=-g/(a+b+c+d+e+f)*1.9;
  u[n]-=a*p;u[n+1]+=b*p;v[n]-=c*p;v[n+nx]+=d*p;w[n]-=e*p;w[n+NZ]+=f*p}}
function step(dt){
 for(let i=0;i<np;i++)for(let c=0;c<3;c++){P[3*i+c]+=V[3*i+c]*dt;V[3*i+c]+=G[c]*dt} /* move with the settled velocity, then add gravity */
 collide(0);separate();collide(0);transfer(true);density();solve(18);transfer(false);collide(1)}
function moveFrame(e){for(let i=0;i<np;i++){
 const x=P[3*i]-C[0],y=P[3*i+1]-C[1],z=P[3*i+2]-C[2];
 P[3*i]=e[0]*x+e[4]*y+e[8]*z+e[12]+C[0];P[3*i+1]=e[1]*x+e[5]*y+e[9]*z+e[13]+C[1];P[3*i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]+C[2];
 const a=V[3*i],b=V[3*i+1],c=V[3*i+2];V[3*i]=e[0]*a+e[4]*b+e[8]*c;V[3*i+1]=e[1]*a+e[5]*b+e[9]*c;V[3*i+2]=e[2]*a+e[6]*b+e[10]*c}}

/* ---- surface: smooth density field, then surface nets ---- */
const g=.015,GX=Math.round(L[0]/g)+3,GY=Math.round(L[1]/g)+3,GZ=Math.round(L[2]/g)+3,GN=GX*GY*GZ,GP=GX*GY; /* one empty ring outside the glass */
const fld=F32(GN),spd=F32(GN),tmp=F32(GN),old=F32(GN),nrmz=F32(GN),R=.034,R2=R*R;
function splat(PP,VV,n,out,sp){for(let i=0;i<n;i++){const x=PP[3*i]-h+g,y=PP[3*i+1]-h+g,z=PP[3*i+2]-h+g;
 const q=VV?Math.hypot(VV[3*i]-Vl[0],VV[3*i+1]-Vl[1],VV[3*i+2]-Vl[2]):0;
 const x0=Math.max(1,Math.ceil((x-R)/g)),x1=Math.min(GX-2,Math.floor((x+R)/g)),y0=Math.max(1,Math.ceil((y-R)/g)),y1=Math.min(GY-2,Math.floor((y+R)/g)),z0=Math.max(1,Math.ceil((z-R)/g)),z1=Math.min(GZ-2,Math.floor((z+R)/g));
 for(let k=z0;k<=z1;k++){const dz=k*g-z,a=R2-dz*dz;for(let j=y0;j<=y1;j++){const dy=j*g-y,b=a-dy*dy;if(b<=0)continue;const o=GX*(j+GY*k);
  for(let m=x0;m<=x1;m++){const dx=m*g-x,c=b-dx*dx;if(c>0){const t=c/R2,k3=t*t*t;out[o+m]+=k3;if(sp)sp[o+m]+=k3*q}}}}}}
{const a=[],d=2*r*.985;for(let x=h+r;x<h+L[0];x+=d)for(let y=h+r;y<h+L[1];y+=d)for(let z=h+r;z<h+L[2];z+=d)a.push(x,y,z);
 splat(a,null,a.length/3,nrmz,null);for(let i=0;i<GN;i++)nrmz[i]=nrmz[i]>0?1/nrmz[i]:0}
const vid=new Int32Array(GN),MV=9000,MI=54000;
const pool=[];const mkbuf=()=>({p:F32(MV*3),n:F32(MV*3),f:F32(MV),i:new Uint16Array(MI)});
function surface(b,keep){fld.fill(0);spd.fill(0);splat(P,V,np,fld,spd);
 for(let i=0;i<GN;i++){if(fld[i]>0)spd[i]/=fld[i];tmp[i]=fld[i]*nrmz[i]}
 /* two 7-point smoothing passes inside the glass, then ease over time to calm particle noise */
 for(let ps=0;ps<2;ps++){for(let k=1;k<GZ-1;k++)for(let j=1;j<GY-1;j++)for(let i=1;i<GX-1;i++){const n=i+GX*(j+GY*k),c=tmp[n];
  fld[n]=(c*2+(i>1?tmp[n-1]:c)+(i<GX-2?tmp[n+1]:c)+(j>1?tmp[n-GX]:c)+(j<GY-2?tmp[n+GX]:c)+(k>1?tmp[n-GP]:c)+(k<GZ-2?tmp[n+GP]:c))/8}
  if(!ps)tmp.set(fld)}
 for(let n=0;n<GN;n++)fld[n]=old[n]=old[n]*keep+fld[n]*(1-keep);
 const iso=.30;let nv=0,ni=0;vid.fill(-1);const D=[1,GX,GP],LIM=[GX-2,GY-2,GZ-2],WL=[L[0]/2,L[1]/2,L[2]/2];
 for(let k=0;k<GZ-1;k++)for(let j=0;j<GY-1;j++)for(let i=0;i<GX-1;i++){const n=i+GX*(j+GY*k);
  const c0=fld[n],c1=fld[n+1],c2=fld[n+GX],c3=fld[n+GX+1],c4=fld[n+GP],c5=fld[n+GP+1],c6=fld[n+GP+GX],c7=fld[n+GP+GX+1];
  const m=(c0>iso)+(c1>iso)+(c2>iso)+(c3>iso)+(c4>iso)+(c5>iso)+(c6>iso)+(c7>iso);if(m===0||m===8||nv>=MV)continue;
  let x=0,y=0,z=0,e=0,t;const E=(a,b)=>(a>iso)!==(b>iso);
  if(E(c0,c1)){x+=(iso-c0)/(c1-c0);e++}if(E(c2,c3)){x+=(iso-c2)/(c3-c2);y++;e++}if(E(c4,c5)){x+=(iso-c4)/(c5-c4);z++;e++}if(E(c6,c7)){x+=(iso-c6)/(c7-c6);y++;z++;e++}
  if(E(c0,c2)){y+=(iso-c0)/(c2-c0);e++}if(E(c1,c3)){y+=(iso-c1)/(c3-c1);x++;e++}if(E(c4,c6)){y+=(iso-c4)/(c6-c4);z++;e++}if(E(c5,c7)){y+=(iso-c5)/(c7-c5);x++;z++;e++}
  if(E(c0,c4)){z+=(iso-c0)/(c4-c0);e++}if(E(c1,c5)){z+=(iso-c1)/(c5-c1);x++;e++}if(E(c2,c6)){z+=(iso-c2)/(c6-c2);y++;e++}if(E(c3,c7)){z+=(iso-c3)/(c7-c3);x++;y++;e++}
  let gx=c0+c2+c4+c6-c1-c3-c5-c7,gy=c0+c1+c4+c5-c2-c3-c6-c7,gz=c0+c1+c2+c3-c4-c5-c6-c7;
  let X=(i+x/e-1)*g-WL[0],Y=(j+y/e-1)*g-WL[1],Z=(k+z/e-1)*g-WL[2];
  const eps=.0015;
  if(i===0){X=-WL[0]+eps;gx=-9;gy*=.15;gz*=.15}else if(i===LIM[0]){X=WL[0]-eps;gx=9;gy*=.15;gz*=.15}
  if(j===0){Y=-WL[1]+eps;gy=-9}else if(j===LIM[1]){Y=WL[1]-eps;gy=9}
  if(k===0){Z=-WL[2]+eps;gz=-9;if(i&&i!==LIM[0])gx*=.15;gy*=.15}else if(k===LIM[2]){Z=WL[2]-eps;gz=9;if(i&&i!==LIM[0])gx*=.15;gy*=.15}
  /* a cell fully covered by water against the glass is flat glass: give it the exact pane normal */
  if(m===4){if((i===0||i===LIM[0])&&(j&&j!==LIM[1])&&(k&&k!==LIM[2])&&(i?c0>iso&&c2>iso&&c4>iso&&c6>iso:c1>iso&&c3>iso&&c5>iso&&c7>iso)){gy=gz=0}
   else if((k===0||k===LIM[2])&&(j&&j!==LIM[1])&&(i&&i!==LIM[0])&&(k?c0>iso&&c1>iso&&c2>iso&&c3>iso:c4>iso&&c5>iso&&c6>iso&&c7>iso)){gx=gy=0}
   else if((j===0||j===LIM[1])&&(j?c0>iso&&c1>iso&&c4>iso&&c5>iso:c2>iso&&c3>iso&&c6>iso&&c7>iso)){gx=gz=0}}
  const l=1/(Math.hypot(gx,gy,gz)+1e-9);
  b.p[3*nv]=X;b.p[3*nv+1]=Y;b.p[3*nv+2]=Z;b.n[3*nv]=gx*l;b.n[3*nv+1]=gy*l;b.n[3*nv+2]=gz*l;
  b.f[nv]=Math.max(spd[n],spd[n+1],spd[n+GX],spd[n+GP],spd[n+GP+GX+1]);vid[n]=nv++}
 for(let k=1;k<GZ-1;k++)for(let j=1;j<GY-1;j++)for(let i=1;i<GX-1;i++){const n=i+GX*(j+GY*k),a=fld[n]>iso;
  for(let c=0;c<3;c++){
   for(let q=0;q<2;q++){ /* q=1 closes the low-side wall, whose neighbour is the empty ring */
    if(q&&(c===0?i:c===1?j:k)!==1)continue;
    const o=q?n-D[c]:n,A=q?false:a,B=q?a:fld[n+D[c]]>iso;if(A===B)continue;
    const p=D[(c+1)%3],r_=D[(c+2)%3];const v0=vid[o],v1=vid[o-p],v2=vid[o-p-r_],v3=vid[o-r_];if((v0|v1|v2|v3)<0||ni+6>MI)continue;
    if(A){b.i[ni++]=v0;b.i[ni++]=v1;b.i[ni++]=v2;b.i[ni++]=v0;b.i[ni++]=v2;b.i[ni++]=v3}
    else{b.i[ni++]=v0;b.i[ni++]=v2;b.i[ni++]=v1;b.i[ni++]=v0;b.i[ni++]=v3;b.i[ni++]=v2}}}}
 return[nv,ni]}
fill(.45);pool.push(mkbuf(),mkbuf());
onmessage=e=>{const m=e.data;
 if(m.buf)pool.push(m.buf);
 if(m.fill){fill(.45);old.fill(0)}
 if(!m.step)return;
 const t0=performance.now();moveFrame(m.D);Vl=m.V;Wl=m.W;G=m.G;
 const fast=Math.hypot(...Vl);energy=Math.max(energy*.985,Math.min(1,fast*3+Math.hypot(...Wl)*.6));FR=.72+.23*Math.min(1,energy*1.6);const sub=(fast>1.2||Math.hypot(...Wl)>4||m.dt>.024)?2:1;
 for(let i=0;i<sub;i++)step(m.dt/sub);
 const b=pool.pop()||mkbuf(),[nv,ni]=surface(b,fast>.4?.15:.82),im=impact;impact=0;
 postMessage({b,nv,ni,im,ms:performance.now()-t0},[b.p.buffer,b.n.buffer,b.f.buffer,b.i.buffer])};
