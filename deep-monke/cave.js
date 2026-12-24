// The cave: its shape (a distance field turned into one mesh), what grows and lies in it, the lamps, the ray traced light, and where things can walk.
import * as THREE from 'three';
import {createWorld,addBox,addTris,overlap} from './locomotion.js';
import {surfaceNets,smin,smax} from './models.js';
import {rayTrace} from './bake.js';
import {caveMat,lakeMat,pbr,gemMat,TIME} from './rock.js';
const {min,max,abs,hypot,sin,cos,PI,floor,ceil}=Math,clamp=(v,a,b)=>max(a,min(b,v)),V=(...a)=>new THREE.Vector3(...a);
export const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;
export const GEMS=[ // what a piece is worth, how strong a pickaxe has to be, and how much hitting it takes
  {id:'quartz',name:'Quartz',col:0xe6e2f5,val:6,need:1,hp:2.6},{id:'amethyst',name:'Amethyst',col:0xa650ff,val:11,need:1,hp:3.6},{id:'sapphire',name:'Sapphire',col:0x2f7dff,val:24,need:2,hp:6},
  {id:'emerald',name:'Emerald',col:0x1fdc6a,val:32,need:2,hp:7},{id:'ruby',name:'Ruby',col:0xff2a3c,val:65,need:3,hp:11},{id:'diamond',name:'Diamond',col:0xa8f4ff,val:170,need:4,hp:18}];
export const F0=-3.35,CART=[1.7,F0,-2.2],LAKE=[2.4,-36.2,2.5];   // camp floor, where you sell, the lake
// chambers: from, to (x, z), radius, floor
const PIT=-17,EDGE=-11.8;   // the floor of the pit, and the ledges that look down into it
const ROOM=[[[0,-3.4],[0,-6.6],5.2,F0],[[.4,-33],[1.8,-35.6],6.6,-7.06],[[-31.6,-47],[-33,-49],4.3,-9.1],[[33,-46],[34,-48],4.1,-8.7],[[.2,-77.6],[2.4,-79.4],5.4,PIT],[[12,-103.4],[13,-104.6],3.8,PIT-1.1]];
// tunnels: where each one bends. They cross and join, some loop back round, and some just end
const WAY=[
  [[0,-8],[-.4,-10.6],[-3.6,-14],[-2.8,-18.4],[2.6,-20.4],[4.6,-24.4],[1.6,-29.5]],                                                             // 0 camp down to the lake, with the rails
  [[-3.6,-14],[-9,-14.4],[-14,-17.6],[-12.4,-23.6],[-17.6,-27.6],[-24,-25],[-29.6,-28.8],[-26.8,-34.6],[-31.4,-39.6],[-31.8,-45]],             // 1 the back way west
  [[-4,-35],[-10.5,-34.4],[-15,-38.6],[-12.4,-44],[-17,-48.4],[-22.6,-45],[-27,-47.6],[-30.6,-47.4]],                                          // 2 lake to the blue chamber
  [[5.4,-33],[12.6,-29.8],[18.4,-33.4],[16.8,-39.6],[22.4,-43],[27.4,-38.8],[31.6,-41.6],[33,-45]],                                            // 3 lake to the green chamber
  [[12.6,-29.8],[14.6,-23.6],[21,-21],[24.4,-26.4],[30,-28],[32.6,-22.2],[38.6,-24.6],[39,-32],[37,-38.6],[38.8,-44.4],[35,-47]],              // 4 the back way east
  [[2.6,-39.6],[5.4,-46],[.4,-50.4],[-4.6,-54.4],[-1.6,-60],[4.6,-62],[5.6,-67.4],[1.6,-74]],                                                  // 5 lake down to the red chamber
  [[-32.6,-50.4],[-37.6,-57],[-34,-62.8],[-27,-61.6],[-22.8,-66.8],[-26.4,-73],[-20.6,-77.4],[-14.6,-73.4],[-9,-76],[-3.6,-78]],               // 6 blue to red
  [[34,-50],[38.6,-55.6],[35,-61.6],[28.4,-60],[23.8,-64.6],[27,-70.6],[21.4,-74.6],[15.4,-71],[10.4,-75],[5,-78.6]],                          // 7 green to red
  [[-12.4,-44],[-11.4,-51],[-16.4,-56.6],[-11.4,-61.6],[-6,-59.6],[-2.6,-57.6]],                                                              // 8 cut through, west
  [[5,-63.6],[10.8,-61.2],[12,-55],[17.6,-52.4],[18.4,-46.4],[16.8,-39.6]],                                                                    // 9 cut through, east
  [[.4,-82],[-3,-87.4],[-9,-87.6],[-12.4,-93],[-7.6,-98.4],[-1,-95.4],[4,-99.6],[7,-104.4],[11.4,-104]],                                       // 10 down to the diamonds
  [[5,-81],[11.8,-83],[17,-87.6],[12.6,-92.6],[17.4,-97.4],[13.6,-102]],                                                                       // 11 and the other way down
  [[-34,-62.8],[-40,-66.4],[-38.6,-72.4],[-33.4,-74.8],[-34.6,-81],[-29,-84]],                                                                 // 12 dead end
  [[27,-70.6],[33.4,-72],[36.4,-77.4],[31,-82.4],[24.4,-81.6]],                                                                                // 13 dead end
  [[-14,-17.6],[-20.6,-16.4],[-25.6,-19],[-31.6,-16.6],[-36.6,-20.6],[-37,-27]],                                                               // 14 dead end
  [[14.6,-23.6],[9.6,-19],[12.4,-13.4],[19,-12.6]]];                                                                                           // 15 dead end
const SG=[],HALL=[],TUN=[],PATH=[],half62=r=>min(r*.62,3.6+r*.08);   // every piece of the cave as a short fat line with a floor under it
const flat=(q,x,z)=>{const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1];return clamp(((x-q.a[0])*dx+(z-q.a[1])*dz)/(dx*dx+dz*dz||1),0,1)};
// the piece whose middle line is nearest, looking straight down
const col=(x,z,L=SG)=>{let b=null,e0=1e9,t0=0;for(const q of L){if(q.shaft)continue;const t=flat(q,x,z),R=q.r0+(q.r1-q.r0)*t,e=hypot(x-q.a[0]-(q.b[0]-q.a[0])*t,z-q.a[1]-(q.b[1]-q.a[1])*t)-R;if(e<e0){e0=e;b=q;t0=t}}if(!b||e0>1)return null;const R=b.r0+(b.r1-b.r0)*t0,fl=b.f0+(b.f1-b.f0)*t0;return {fl,cy:b.lo?PIT+3:fl+half62(R),R,room:b.room,id:b.id}};
ROOM.forEach(([a,b,r,f],i)=>{const q={id:i,room:true,a,b,r0:r,r1:r,f0:f,f1:f};if(i===4){q.lo=PIT+1.6;q.hi=PIT+5.2}SG.push(q);HALL.push(q)});
WAY.forEach((w,n)=>{const P=[],g=i=>w[clamp(i,0,w.length-1)];for(let i=0;i<w.length-1;i++)for(let k=0;k<6;k++){const t=k/6,[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)];P.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}P.push(g(99).slice());
  const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const len=S.at(-1),c0=col(...P[0]),c1=col(...P.at(-1)),f0=c0?c0.fl:-9,dead=!c1,cliff=n>4&&n<8,f1=cliff?EDGE:dead?f0-1.2:c1.fl,h=n*2.3;
  const at=P.map((p,i)=>{const s=S[i],u=s/len,e=min(1,s/4,(dead?9:len-s)/4),r=n===0?1.95+.2*sin(s*.4):max(1.35,1.72+.38*sin(s*.31+h)+.26*sin(s*.83+h*2)+(dead&&u>.88?.8:0));return {p,s,r,f:f0+(f1-f0)*(u*u*(3-2*u)*.4+u*.6)+e*(n?.4:.12)*sin(s*.42+h)}});
  for(let i=0;i<at.length-1;i++){const a=at[i],b=at[i+1],q={id:10+n,a:a.p,b:b.p,r0:a.r,r1:b.r,f0:a.f,f1:b.f};SG.push(q);TUN.push(q)}
  PATH.push(s=>{let i=0;while(i<at.length-2&&at[i+1].s<s)i++;const a=at[i],b=at[i+1],t=clamp((s-a.s)/(b.s-a.s||1),0,1),l=hypot(b.p[0]-a.p[0],b.p[1]-a.p[1])||1;return {x:a.p[0]+(b.p[0]-a.p[0])*t,z:a.p[1]+(b.p[1]-a.p[1])*t,dx:(b.p[0]-a.p[0])/l,dz:(b.p[1]-a.p[1])/l,r:a.r+(b.r-a.r)*t,len}})});
SG.push({id:99,shaft:true,a:[1,-34],b:[1,-34],r0:2.3,r1:1.7,f0:1,f1:16});
// which pieces are close to each patch of ground, so a point only looks at a few of them
const BK=5,BX=-50,BZ=-116,BN=21,BM=25,BU=Array.from({length:BN*BM},()=>[]);for(const q of SG){const m=max(q.r0,q.r1)+3.6;for(let k=0;k<BM;k++)for(let i=0;i<BN;i++){const cx=BX+(i+.5)*BK,cz=BZ+(k+.5)*BK,t=flat(q,cx,cz);if(hypot(cx-q.a[0]-(q.b[0]-q.a[0])*t,cz-q.a[1]-(q.b[1]-q.a[1])*t)<m+BK*.71)BU[i+k*BN].push(q)}}
// quick noise from a shuffled table
const PT=new Uint8Array(512),PF=new Float32Array(256);{const r=rng(4242),a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<512;i++)PT[i]=a[i&255];for(let i=0;i<256;i++)PF[i]=r()-.5}
const ns=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const I=i&255,J=j&255,K=k&255,h=(a,b,c)=>PF[PT[PT[PT[I+a&255]+J+b&255]+K+c&255]];
  const a=h(0,0,0)+(h(1,0,0)-h(0,0,0))*u,b=h(0,1,0)+(h(1,1,0)-h(0,1,0))*u,c=h(0,0,1)+(h(1,0,1)-h(0,0,1))*u,d=h(0,1,1)+(h(1,1,1)-h(0,1,1))*u;return (a+(b-a)*v)*(1-w)+(c+(d-c)*v)*w};
const near=(x,y,z)=>{const U=BU[clamp(floor((x-BX)/BK),0,BN-1)+clamp(floor((z-BZ)/BK),0,BM-1)*BN];let d=99,c=null;
  for(let i=0;i<U.length;){const id=U[i].id;let e=1e9,R=0,fl=0,cy=0,room=false,shaft=false;   // along one tunnel the nearest piece counts, so bends stay smooth
    for(;i<U.length&&U[i].id===id;i++){const q=U[i];if(q.shaft){shaft=true;const t=clamp((y-q.f0)/(q.f1-q.f0),0,1);R=q.r0+(q.r1-q.r0)*t;e=hypot(x-q.a[0],y-clamp(y,q.f0,q.f1),z-q.a[1])-R;continue}
      const t=flat(q,x,z),r=q.r0+(q.r1-q.r0)*t,f=q.f0+(q.f1-q.f0)*t,k=f+half62(r),g=hypot(x-q.a[0]-(q.b[0]-q.a[0])*t,(q.lo?y-clamp(y,q.lo,q.hi):y-k)*(q.room?1.12:1),z-q.a[1]-(q.b[1]-q.a[1])*t)-r;if(g<e){e=g;R=r;fl=f;cy=k;room=!!q.room}}
    if(id===1){const l=clamp((LAKE[2]+1.6-hypot(x-LAKE[0],z-LAKE[1]))/2.6,0,1);fl-=.62*l*l*(3-2*l)}
    const v=shaft?e:smax(e,fl-y,room&&id?.8:.45);if(!shaft&&e<(c?c.e:1e9))c={e,cy,R,fl};d=d>90?v:smin(d,v,1.1)}return [d,c]};
// pillars [x,z,r] and boulders [x,y,z,rx,ry,rz]
const PIL=[[-3.6,-37.2,.6],[5.4,-31.2,.55],[-34.6,-45.6,.5],[35.6,-49,.5],[-1.7,-75.2,.55]],
ROCK=[[-3.4,-29.4,-7,1.3,.9,1.2],[-29.6,-50.2,-9,1.2,.9,1.1],[31.2,-48.8,-8.6,1.1,1,1.2],[-1.6,-81.2,PIT,1.1,.8,1]].map(([x,z,y,u,v,w])=>[x,y+.1,z,u,v,w]);
const air=(x,y,z)=>{let [d,c]=near(x,y,z);if(d>2.6||!c&&d>2)return d;
  for(const [a,b,q] of PIL){const e=hypot(x-a,z-b);if(e<q+2.8)d=smax(d,q+.5*max(0,abs(y-(c?c.cy:y))/4-.4)+.22*sin(y*1.3+a)+.12*sin(Math.atan2(z-b,x-a)*3+y)-e,1.4)}
  for(const [a,b,k,u,v,w] of ROCK){if(abs(x-a)>u+1.5||abs(y-b)>v+1.5||abs(z-k)>w+1.5)continue;const e=(hypot((x-a)/u,(y-b)/v,(z-k)/w)-1)*min(u,v,w);if(e<1.4)d=smax(d,-e+.5*ns(x*1.3,y*1.3,z*1.3),.35)}
  if(d<-2.8)return d;
  // rough walls, gentle floors: big lumps, broken ledges in layers, small knocks
  const fl=c?c.fl:-99,hi=clamp((y-fl-.35)/1.7,0,1),k=.13+hi,camp=z>-9.2?.45:c?clamp(c.R/3.6,.46,1):1,n1=ns(x*.36,y*.4,z*.36),n2=ns(x*.95+9,y*1.05,z*.95);d+=(n1*2.1+(abs(n2)*2-.42)*.95)*k*camp;
  const s=y*.72+n1*2.4,t=s-floor(s);d+=(t<.72?t/.72:(1-t)/.28)*.34*hi*camp*clamp(n1*4+.6,0,1);return z>-1.4?smax(d,z+.4,.3):d};

export const ways=()=>PATH;
export async function buildCave({small,env,tick=()=>{}}){
  const L={id:'cave',world:createWorld(),G:new THREE.Group(),buttons:[],tick:[],spawn:{p:[0,F0+.72,-3.4],yaw:0},area:[-44,-110,46,0],kill:-30,crystals:[],lamps:[],stats:{}},r=rng(77);
  const cell=.4,mn=[-43.5,-21.6,-110],mx=[45,14.4,.8],n=[0,1,2].map(a=>ceil((mx[a]-mn[a])/cell)+1),[nx,ny,nz]=n,D=new Float32Array(nx*ny*nz),t0=performance.now();
  // the field on a grid: far from any surface one sample stands for a whole block
  const B=6,half=B*cell/2;for(let k=0;k<nz;k+=B)for(let i=0;i<nx;i+=B)for(let j=0;j<ny;j+=B){const c=air(mn[0]+i*cell+half,mn[1]+j*cell+half,mn[2]+k*cell+half),far=abs(c)>half*1.74+1.15;for(let w=k;w<min(nz,k+B);w++)for(let v=j;v<min(ny,j+B);v++){let q=i+v*nx+w*nx*ny;for(let u=i;u<min(nx,i+B);u++,q++)D[q]=far?c-Math.sign(c)*.9:air(mn[0]+u*cell,mn[1]+v*cell,mn[2]+w*cell)}}
  const at=(x,y,z)=>{const a=clamp((x-mn[0])/cell,0,nx-1.001),b=clamp((y-mn[1])/cell,0,ny-1.001),c=clamp((z-mn[2])/cell,0,nz-1.001),i=a|0,j=b|0,k=c|0,u=a-i,v=b-j,w=c-k,q=i+j*nx+k*nx*ny,X=nx,Y=nx*ny;
    return ((D[q]*(1-u)+D[q+1]*u)*(1-v)+(D[q+X]*(1-u)+D[q+X+1]*u)*v)*(1-w)+((D[q+Y]*(1-u)+D[q+Y+1]*u)*(1-v)+(D[q+Y+X]*(1-u)+D[q+Y+X+1]*u)*v)*w};
  L.air=at;
  L.place=(c,s=c.s)=>{const k=.03+.05*c.s;_m.compose(_v.set(c.p[0]-c.n[0]*k,c.p[1]-c.n[1]*k,c.p[2]-c.n[2]*k),c.q,_s.set(s,s,s));L.gemMesh.setMatrixAt(c.i,_m);L.gemMesh.instanceMatrix.needsUpdate=true};
  L.nav=()=>L.N;
  L.field=src=>{const N=L.N,D=new Int16Array(N.Y.length).fill(-1),Q=[];for(const s of src)if(s>=0&&D[s]<0){D[s]=0;Q.push(s)}for(let h=0;h<Q.length;h++){const k=Q[h],i=k%N.nx,j=floor(k/N.nx);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=N.nx||v>=N.nz)continue;const q=u+v*N.nx;if(D[q]>=0||Number.isNaN(N.Y[q])||abs(N.Y[q]-N.Y[k])>.8)continue;D[q]=D[k]+1;Q.push(q)}}return D};
  L.step=(k,D,best)=>{const N=L.N,i=k%N.nx,j=floor(k/N.nx);let r=k,rv=best(D[k],k);const ok=(u,v)=>u>=0&&v>=0&&u<N.nx&&v<N.nz&&D[u+v*N.nx]>=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b||!ok(i+a,j+b))continue;if(a&&b&&(!ok(i+a,j)||!ok(i,j+b)))continue;const q=i+a+(j+b)*N.nx,w=best(D[q],q);if(w>rv){rv=w;r=q}}return r};
  const g=surfaceNets((x,y,z)=>at(x,y,z),mn,mx,cell,D);tick(.45);await new Promise(f=>setTimeout(f));
  const P=Array.from(g.attributes.position.array),N=Array.from(g.attributes.normal.array,v=>-v),I=[];{const a=g.index.array;for(let i=0;i<a.length;i+=3)I.push(a[i],a[i+2],a[i+1])}
  const solid=[];const hitTris=(from)=>{const v=new Float32Array((I.length-from)*3);for(let i=from,o=0;i<I.length;i++){const k=I[i]*3;v[o++]=P[k];v[o++]=P[k+1];v[o++]=P[k+2]}addTris(L.world,v)};hitTris(0);const base=P.length/3;L.stats.shape=performance.now()-t0;
  L.floorAt=(x,z)=>{const c=col(x,z);if(!c)return null;let y=c.cy;if(at(x,y,z)>-.3){y=c.fl+1.1;if(at(x,y,z)>-.3)return null}for(let k=0;k<80;k++){const d=at(x,y,z);if(d>-.04)break;y+=min(-.04,d*.6)}return y<mn[1]+.6?null:y};
  const roofAt=(x,z)=>{const c=col(x,z);if(!c)return null;let y=c.cy;if(at(x,y,z)>-.3)return null;for(let k=0;k<80;k++){const d=at(x,y,z);if(d>-.04)return y;y-=min(-.04,d*.6)}return null};
  // adds a closed shape to the rock itself, so it is textured, lit and shadowed like the walls
  const grow=(pts,seg,hard)=>{const b=P.length/3,from=I.length,R=pts.length,q=pts.flat();for(let i=0;i<R;i++)for(let j=0;j<seg;j++)P.push(...pts[i][j]);const nn=new Float32Array(R*seg*3),tri=[];
    for(let i=0;i<R-1;i++)for(let j=0;j<seg;j++){const a=i*seg+j,c=i*seg+(j+1)%seg;tri.push([a,a+seg,c],[c,a+seg,c+seg])}let vol=0;const O=q[0];for(const [a,c,d] of tri){const A=q[a],C=q[c],E=q[d],x=A[0]-O[0],y=A[1]-O[1],z=A[2]-O[2],u=C[0]-O[0],v=C[1]-O[1],w=C[2]-O[2],k=E[0]-O[0],l=E[1]-O[1],m=E[2]-O[2];vol+=x*(v*m-w*l)-y*(u*m-w*k)+z*(u*l-v*k)}if(vol<0)for(const t of tri)t.reverse();
    for(const [a,c,d] of tri){const A=q[a],C=q[c],E=q[d],ux=C[0]-A[0],uy=C[1]-A[1],uz=C[2]-A[2],vx=E[0]-A[0],vy=E[1]-A[1],vz=E[2]-A[2],m=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(const k of [a,c,d])for(let s=0;s<3;s++)nn[k*3+s]+=m[s];I.push(a+b,c+b,d+b)}
    for(let i=0;i<R*seg;i++){const l=hypot(nn[i*3],nn[i*3+1],nn[i*3+2])||1;N.push(nn[i*3]/l,nn[i*3+1]/l,nn[i*3+2]/l)}if(hard)hitTris(from)};
  const spike=(x,y,z,len,rad,dir,hard)=>{const S=9,R=9,s=r()*99,pts=[],lx=(r()-.5)*.12,lz=(r()-.5)*.12;for(let i=0;i<=R;i++){const t=i/R,a=rad*((1-t)**(dir<0?1.25:1.05)*(1+.22*sin(t*17+s)*(1-t))+.012)+(i===0?rad*.7:i===1?rad*.18:0),h=y+dir*(len*t-(i===0?.25:0)),row=[];for(let j=0;j<S;j++){const o=(dir>0?-1:1)*j/S*PI*2,k=a*(1+.16*sin(o*3+s+t*4)+.1*sin(o*5-s));row.push([x+cos(o)*k+lx*t*len,h,z+sin(o)*k+lz*t*len])}pts.push(row)}grow(pts,S,hard)};
  const spot=(q,k=1)=>{const a=r()*PI*2,d=Math.sqrt(r())*max(q.r0,q.r1)*k,t=r();return [q.a[0]+(q.b[0]-q.a[0])*t+cos(a)*d,q.a[1]+(q.b[1]-q.a[1])*t+sin(a)*d]},pick=a=>a[r()*a.length|0];
  for(let c=0;c<26;c++){const h=HALL[1+c%5],[cx,cz]=spot(h,.95);if(hypot(cx-1,cz+34)<3.2)continue;for(let i=0,m=2+r()*6;i<m;i++){const x=cx+(r()-.5)*2.6,z=cz+(r()-.5)*2.6,y=roofAt(x,z);if(y===null)continue;const f=L.floorAt(x,z),room=f===null?2:y-f,b=r()**2.2,len=min(room*.5,.3+b*2.2),rad=.05+len*(.075+r()*.05);if(room<1.6)continue;spike(x,y+.1,z,len,rad,-1,false);
      if(f!==null&&len>.8&&r()<.62&&hypot(x-LAKE[0],z-LAKE[1])>LAKE[2]+1)spike(x+(r()-.5)*.1,f-.12,z,len*(.25+r()*.4),rad*1.35,1,true)}}
  // tunnels: short ones overhead, and taller ones only against the walls so there is always a way through
  for(let c=0;c<150;c++){const q=pick(TUN);if(q.id===10)continue;const [x,z]=spot(q,.95),y=roofAt(x,z),f=L.floorAt(x,z);if(y===null||f===null)continue;const g=y-f,w=col(x,z),side=at(x,f+.7,z)>-.5;if(g<1.5)continue;const len=min(side?g*.5:max(.12,g-1.75),.18+r()**2*1.1);spike(x,y+.08,z,len,.035+len*(.08+r()*.05),-1,false);if(side&&r()<.4)spike(x,f-.1,z,.2+r()*.5,.07+r()*.07,1,true)}
  const railNear=(x,z)=>{let b=z>-9?abs(x):9;for(const q of TUN){if(q.id!==10)break;const t=flat(q,x,z);b=min(b,hypot(x-q.a[0]-(q.b[0]-q.a[0])*t,z-q.a[1]-(q.b[1]-q.a[1])*t))}return b};
  // fallen rock: lots of little stones, some big enough to push off
  for(let i=0;i<(small?330:560);i++){const [x,z]=spot(i<30?HALL[0]:i%4===0?HALL[1+(r()*5|0)]:pick(TUN),1.02),y=L.floorAt(x,z);if(y===null)continue;const wall=at(x,y+.4,z)>-.55,big=r()<(wall?.26:.03),s=big?.14+r()*.3:.035+r()*.09;if(hypot(x,z+4.8)<4.2&&s>.1||s>.07&&railNear(x,z)<.75)continue;
    const S=big?9:6,R=big?6:4,q=r()*99,e=[.8+r()*.5,.55+r()*.4,.8+r()*.5],pts=[];for(let u=0;u<=R;u++){const th=u/R*PI,row=[];for(let v=0;v<S;v++){const o=v/S*PI*2,X=sin(th)*cos(o),Y=cos(th),Z=sin(th)*sin(o),k=s*(1+.5*ns(X*1.7+q,Y*1.7,Z*1.7)+.35*ns(X*4+q,Y*4,Z*4));row.push([x+X*k*e[0],y+s*.25+Y*k*e[1],z+Z*k*e[2]])}pts.push(row)}grow(pts.map(w=>w.slice().reverse()),S,big)}
  const rockN=P.length/3;

  // ---------- things people left behind: scanned timber, rusty rails, lanterns ----------
  const props={wood:{p:[],n:[],u:[],i:[]},rust:{p:[],n:[],u:[],i:[]},iron:{p:[],n:[],u:[],i:[]}};
  const put=(m,geo,s=1)=>{const B=props[m],b=B.p.length/3,p=geo.attributes.position,q=geo.attributes.normal,u=geo.attributes.uv,ou=r()*7,ov=r()*7;for(let i=0;i<p.count;i++){B.p.push(p.getX(i),p.getY(i),p.getZ(i));B.n.push(q.getX(i),q.getY(i),q.getZ(i));B.u.push(u.getX(i)*s+ou,u.getY(i)*s+ov)}if(geo.index)for(const i of geo.index.array)B.i.push(i+b);else for(let i=0;i<p.count;i++)B.i.push(i+b)};
  // a sawn beam from a to b: the grain runs along it, the corners are worn, and no two show the same piece of the scan
  const beam=(a,b,w,h,m='wood',hard=true)=>{const A=V(...a),Bv=V(...b),l=A.distanceTo(Bv),g=new THREE.BoxGeometry(w,l,h,1,max(1,ceil(l/.45)),1),p=g.attributes.position,q=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.05*ns(x*9+a[0]*3,y*2.1,z*9+a[2]*3);u.setXY(i,(abs(q.getX(i))>.5?z:x)/1.1,(abs(q.getY(i))>.5?z:y)/1.1);p.setXYZ(i,x*k,y,z*k)}
    const d=Bv.clone().sub(A).normalize(),Z=abs(d.y)>.9?V(0,0,1):V(0,1,0),X=V().crossVectors(d,Z).normalize();Z.crossVectors(X,d);const M=new THREE.Matrix4().makeBasis(X,d,Z).setPosition(A.add(Bv).multiplyScalar(.5));g.applyMatrix4(M);put(m,g);if(hard){const x=g.toNonIndexed().attributes.position.array;addTris(L.world,new Float32Array(x))}return g};
  const cyl=(m,p,r0,r1,h,o={})=>{const g=new THREE.CylinderGeometry(r0,r1,h,o.s||16,1,!!o.open);if(o.rx)g.rotateX(o.rx);if(o.rz)g.rotateZ(o.rz);if(o.ry)g.rotateY(o.ry);g.translate(...p);put(m,g)};
  const lampG=[];const lantern=(x,y,z,I,hook=.3)=>{cyl('iron',[x,y-.13,z],.075,.085,.035);cyl('iron',[x,y+.13,z],.03,.08,.06);cyl('iron',[x,y+.175,z],.012,.012,.04);for(let k=0;k<4;k++){const a=k*PI/2+.4;cyl('iron',[x+cos(a)*.07,y,z+sin(a)*.07],.005,.005,.24,{s:5})}cyl('iron',[x,y+.18+hook/2,z],.005,.005,hook,{s:5});lampG.push([x,y,z]);L.lamps.push({p:[x,y,z],r:.07,c:[1,.56,.22],I,R:15})};
  const frame=(x,z,yaw,w,h,lamp)=>{const f=L.floorAt(x,z);if(f===null)return;const c=cos(yaw),s=sin(yaw),p=(u,y,v=0)=>[x+c*u+s*v,f+y,z-s*u+c*v],j=()=>(r()-.5)*.09;beam(p(-w+j(),-.3),p(-w+.12+j(),h),.2,.22);beam(p(w+j(),-.3),p(w-.12+j(),h),.2,.22);beam(p(-w-.3,h+.1+j()),p(w+.3,h+.1+j()),.24,.22);beam(p(-w+.1,h-.55),p(-w+.6,h),.1,.1);beam(p(w-.1,h-.55),p(w-.6,h),.1,.1);for(let k=-2;k<=2;k++)beam(p(k*w/2.3,h+.25,-.75),p(k*w/2.3+j(),h+.24,.75),.24,.035,'wood',false);if(lamp){const q=p(.45,h-.42);lantern(...q,lamp,.24)}};
  // timber sets hold up the tunnels, turned square to whichever way each one runs: [tunnel, metres along, lantern]
  for(const [n,m,l] of [[0,1.6,7],[0,7.6,0],[0,12.4,6],[0,18,0],[0,23,6.5],[1,7,5],[1,24,0],[1,40,4.5],[2,7,5],[2,22,0],[2,31,4],[3,8,5],[3,24,0],[3,33,4],[4,16,4.5],[4,37,0],[5,6,5],[5,18,0],[5,29,4.5],[6,12,4.5],[6,33,0],[7,12,4.5],[7,34,0],[8,9,4],[9,14,4],[10,10,0],[10,27,4],[11,12,4],[12,14,0],[13,10,4],[14,12,4]]){const q=PATH[n](m);frame(q.x,q.z,Math.atan2(q.dx,q.dz),min(1.5,q.r*.8),min(2.05,q.r*1.2),l)}
  // rails from camp down to the lake, following every bend
  {const path=[];for(let z=-1.6;z>-8;z-=.5)path.push([0,0,z]);const E=PATH[0](0).len;for(let m=0;m<E-1;m+=.5){const q=PATH[0](m);path.push([q.x,0,q.z])}for(const q of path)q[1]=L.floorAt(q[0],q[2])??F0;for(let e=0;e<3;e++)for(let k=1;k<path.length-1;k++)for(const a of [0,1,2])path[k][a]=(path[k-1][a]+path[k][a]*2+path[k+1][a])/4;
    const S=path.map((q,k)=>{const a=path[max(0,k-1)],b=path[min(path.length-1,k+1)],l=hypot(b[0]-a[0],b[2]-a[2])||1;return [-(b[2]-a[2])/l,(b[0]-a[0])/l]}),pt=(k,w,h)=>[path[k][0]+S[k][0]*w,path[k][1]+h,path[k][2]+S[k][1]*w];
    for(let k=0;k<path.length-1;k++){for(const s of [-.34,.34])beam(pt(k,s,.03),pt(k+1,s,.03),.045,.07,'rust',false);if(k%2===0)beam(pt(k,-.55,-.02),pt(k,.55,-.015),.15,.07,'wood',false)}}
  // where three tunnels break out high in the wall of the pit: a lantern and a warning, and a log ladder to climb back up
  L.signs=[];L.ladders=[];for(const n of [5,6,7]){const len=PATH[n](0).len;let m=len-8,q=PATH[n](m);{const p=PATH[n](len-9.5);frame(p.x,p.z,Math.atan2(p.dx,p.dz),min(1.4,p.r*.8),min(2.05,p.r*1.2),5)}
    for(;m<len;m+=.1){q=PATH[n](m);const f=L.floorAt(q.x,q.z);if(f!==null&&f<EDGE-1.6)break}
    const top=max(...[.5,1,1.5].map(v=>L.floorAt(q.x-q.dx*v,q.z-q.dz*v)??EDGE-1))+.03,s=PATH[n](len-9.5);L.signs.push({p:[s.x,(L.floorAt(s.x,s.z)??top)+min(2.05,s.r*1.2)-.12,s.z],yaw:Math.atan2(-s.dx,-s.dz)});
    let out=-9;for(let y=PIT+.5;y<top;y+=.25)for(const w of [-.5,0,.5]){const ox=q.x-q.dz*w,oz=q.z+q.dx*w;let u=1.9;while(u>-1.2&&at(ox+q.dx*u,y,oz+q.dz*u)<-.02)u-=.05;out=max(out,u)}
    const u=out+.2,X=q.x+q.dx*u,Z=q.z+q.dz*u,f=L.floorAt(X,Z)??PIT,p=(w,y,v=0)=>[X-q.dz*w+q.dx*v,y,Z+q.dx*w+q.dz*v];
    for(const w of [-.72,.72]){beam(p(w,f-.3),p(w,top+.7),.13,.13);beam(p(w,top-.12),p(w,top-.12,-u-.7),.1,.1)}lantern(...p(.72,top+.5,.2),7,.2);beam(p(.72,top+.68,-.05),p(.72,top+.68,.26),.05,.05,'wood',false);
    for(let y=f+.42;y<top+.1;y+=.42)beam(p(-.8,min(y,top)),p(.8,min(y,top)),.2,.1);for(let v=.24;v<u+.75;v+=.25)beam(p(-.72,top-.02,-v),p(.72,top-.02,-v),.05,.23);
    L.ladders.push({p:[X,f,Z],top,d:[q.dx,q.dz],lip:[q.x,q.z],n})}
  // the mine cart that buys your gems
  {const [x,y,z]=CART,w=.42,l=.62,b=y+.24,t=y+.68;const side=(a,c)=>beam(a,c,.035,.46,'rust',false);for(const s of [-1,1]){beam([x+s*(w-.02),(b+t)/2,z-l],[x+s*(w-.02),(b+t)/2,z+l],.035,.44,'rust',false);beam([x-w,(b+t)/2,z+s*(l-.02)],[x+w,(b+t)/2,z+s*(l-.02)],.035,.44,'rust',false);beam([x-w-.03,t,z+s*l],[x+w+.03,t,z+s*l],.05,.05,'iron',false);beam([x+s*(w+.01),t,z-l],[x+s*(w+.01),t,z+l],.05,.05,'iron',false);for(const k of [-1,1])cyl('rust',[x+s*.34,y+.13,z+k*.36],.13,.13,.05,{rz:PI/2,s:18})}
    beam([x,b,z-l],[x,b,z+l],w*2,.04,'rust',false);for(const s of [-1,1]){addBox(L.world,[x+s*w,(b+t)/2-.1,z],[.06,.7,l*2]);addBox(L.world,[x,(b+t)/2-.1,z+s*l],[w*2,.7,.06])}addBox(L.world,[x,b-.02,z],[w*2,.06,l*2]);L.cart={p:[x,t,z],w,l,b}}
  // two racks: pickaxes on the left, backpacks on the right. Hats sit on crates by the back wall
  const rack=(x,z,yaw,len)=>{const c=cos(yaw),s=sin(yaw),p=(u,y,v)=>[x+c*u+s*v,F0+y,z-s*u+c*v];for(const k of [-1,1]){beam(p(k*len/2,-.1,0),p(k*len/2,1.62,-.05),.12,.12);beam(p(k*len/2,0,.34),p(k*len/2,.62,.0),.07,.07)}for(let i=0;i<5;i++)beam(p(-len/2-.12,.28+i*.27,-.06+.008*(i%2)),p(len/2+.12,.28+i*.27+(r()-.5)*.02,-.06),.045,.25,'wood',i===2);beam(p(-len/2-.14,1.66,-.02),p(len/2+.14,1.66,-.02),.3,.05);return p};
  L.rackA=rack(-3.7,-5,PI/2,3.1);L.rackB=rack(3.7,-5.7,-PI/2,3.1);
  const crate=(x,z,s,yaw)=>{const h=s/2,c=cos(yaw),q=sin(yaw),p=(u,y,v)=>[x+c*u+q*v,F0+y,z-q*u+c*v];for(let i=0;i<3;i++){const y=s*(i+.5)/3;for(const [a,b] of [[[-h,-h],[h,-h]],[[h,-h],[h,h]],[[h,h],[-h,h]],[[-h,h],[-h,-h]]])beam(p(a[0],y,a[1]),p(b[0],y,b[1]),.025,s/3-.012,'wood',false);beam(p(-h,s,(i-1)*s/3),p(h,s,(i-1)*s/3),s/3-.012,.025,'wood',false)}for(const a of [-h,h])for(const b of [-h,h])beam(p(a,0,b),p(a,s+.01,b),.05,.05,'wood',false);const w=s*(abs(c)+abs(q));addBox(L.world,[x,F0+h,z],[w*.95,s+.02,w*.95]);return p(0,s+.02,0)};
  L.hatAt=[[-2.7,-1.5],[-2.1,-1.35],[-1.5,-1.25],[-.9,-1.2]].map(([x,z],i)=>crate(x,z,.5,.1*i-.2)).concat([[-3.1,-2.2],[-3.3,-2.85],[-3.45,-7.4]].map(([x,z],i)=>crate(x,z,.5,.3*i)));
  crate(3.0,-3.1,.62,.4);crate(3.2,-7.9,.5,.2);lantern(-2.55,F0+1.75,-3.1,9,.5);lantern(2.75,F0+1.75,-7.3,9,.5);lantern(.3,F0+2.2,-2.6,5,.6);for(const [x,z] of [[-2.55,-3.1],[2.75,-7.3]]){beam([x-.5*Math.sign(x)*-1,F0-.1,z],[x-.5*Math.sign(x)*-1,F0+2.3,z],.1,.1);beam([x+.55*Math.sign(x),F0+2.27,z],[x-.1*Math.sign(x),F0+2.27,z],.08,.08,'wood',false)}beam([-1.2,F0+2.85,-2.5],[1.8,F0+2.85,-2.7],.14,.14,'wood',false);

  // ---------- gems ----------
  // the biggest crystals can't be broken: they are the light deep down. The ones you mine sit round them
  const cand=[];for(let i=0;i<base;i+=3){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];if(z>-12.5)continue;const nn=[N[i*3],N[i*3+1],N[i*3+2]];if(at(x+nn[0]*.8,y+nn[1]*.8,z+nn[2]*.8)>-.5)continue;const f=L.floorAt(x+nn[0]*.4,z+nn[2]*.4);if(f===null)continue;cand.push({p:[x,y,z],n:nn,h:y-f,tight:!(col(x,z)||{}).room})}
  const deep=(x,z)=>{const c=col(x,z);return !!c&&[4,5,20,21].includes(c.id)},zone=(x,z)=>deep(x,z)?(z<-97||z<-84&&r()<.25?5:4):x<-21&&z<-24?2:x>21&&z<-24?3:z<-60?(x<0?2:3):z<-46?1:r()<.6?0:1,far=(c,d)=>L.crystals.every(q=>hypot(q.p[0]-c.p[0],q.p[1]-c.p[1],q.p[2]-c.p[2])>d*(q.big?1.5:1));
  const add=(c,big,s)=>{const k=zone(c.p[0],c.p[2]),G=GEMS[k];L.crystals.push({...c,k,big,s,hp:G.hp,yaw:r()*6});if(big){const C=new THREE.Color(G.col),m=max(C.r,C.g,C.b);L.lamps.push({p:c.p.map((v,i)=>v+c.n[i]*.55*s*.55),r:.3,c:[C.r,C.g,C.b].map(v=>.2+.8*v/m),I:(k===0?5:12)*(.35+s*.36),R:20})}};
  for(let t=0,b=0;t<9000&&b<7;t++){const c=cand[r()*cand.length|0];if(!deep(c.p[0],c.p[2])||c.h<.6||c.h>4.5||c.n[1]<-.7||!far(c,5))continue;add(c,true,1.5+r()*1);b++}
  for(let t=0,b=7;t<9000&&b<30;t++){const c=cand[r()*cand.length|0];if(c.h<.4||c.h>5.5||c.n[1]<-.7||!far(c,6)||hypot(c.p[0]-LAKE[0],c.p[2]-LAKE[1])<6)continue;add(c,true,c.tight?1.15+r()*.7:1.9+r()*1.1);b++}
  const cnt=[0,0,0,0,0,0],want=[18,20,20,20,22,13];for(let t=0;t<16000&&cnt.some((v,i)=>v<want[i]);t++){const c=cand[r()*cand.length|0];if(c.h>1.75||c.n[1]>.93&&r()<.7||hypot(c.p[0]-LAKE[0],c.p[2]-LAKE[1])<LAKE[2])continue;const k=zone(c.p[0],c.p[2]);if(cnt[k]>=want[k]||!far(c,1.5))continue;add(c,false,.8+r()*.45);L.crystals.at(-1).k=k;cnt[k]++}
  // daylight falls through a hole in the roof
  L.lamps.push({p:[1,13.6,-34],r:1.5,c:[.72,.86,1],I:3600,R:60,dir:[0,-1,0],cone:.955});L.lamps.push({p:[1,8.4,-34],r:1.4,c:[.6,.8,1],I:90,R:34});

  // ---------- light it ----------
  const lakeG=new THREE.CircleGeometry(LAKE[2]+1.7,48,0,PI*2);{const p=[],ii=[],S=40;for(let i=0;i<=7;i++)for(let j=0;j<=S;j++){const a=j/S*PI*2,d=(LAKE[2]+1.6)*i/7;p.push(LAKE[0]+cos(a)*d,0,LAKE[1]+sin(a)*d);if(i<7&&j<S){const q=i*(S+1)+j;ii.push(q,q+1,q+S+1,q+1,q+S+2,q+S+1)}}lakeG.dispose()
    const wy=L.floorAt(LAKE[0]+LAKE[2]+1.9,LAKE[1])??-7;L.wy=min(-7.02,wy-.1);for(let i=1;i<p.length;i+=3)p[i]=L.wy;props.lake={p,n:p.map((_,i)=>i%3===1?1:0),i:ii}}
  // and a loose net of points in the open air, for the light on whatever moves
  const pc=2,pn=[ceil((mx[0]-mn[0])/pc)+1,ceil((mx[1]-mn[1])/pc)+1,ceil((mx[2]-mn[2])/pc)+1],pm=new Int32Array(pn[0]*pn[1]*pn[2]).fill(-1),pp=[];for(let k=0,q=0;k<pn[2];k++)for(let j=0;j<pn[1];j++)for(let i=0;i<pn[0];i++,q++){const x=mn[0]+i*pc,y=mn[1]+j*pc,z=mn[2]+k*pc;if(at(x,y,z)<-.15){pm[q]=pp.length/3;pp.push(x,y,z)}}
  const sets=[[P,N],...['wood','rust','iron','lake'].map(k=>[props[k].p,props[k].n]),[pp,pp.map(()=>0)]],tot=sets.reduce((a,s)=>a+s[0].length,0),AP=new Float32Array(tot),AN=new Float32Array(tot),st=[];{let o=0;for(const [a,b] of sets){st.push(o/3);AP.set(a,o);AN.set(b,o);o+=a.length}}
  tick(.6);const RT=await rayTrace({D,n,mn,cell},L.lamps,AP,AN,{passes:small?8:12,rays:small?6:8,onPass:k=>tick(.6+.38*k)});L.stats.trace=RT.ms;L.stats.rays=RT.rays;L.stats.points=tot/3;
  // bounced light changes slowly, so a little smoothing over neighbours takes the grain out
  {const b=RT.bounce,d=RT.dir,sum=new Float32Array(base*3),sd=new Float32Array(base*3),c=new Float32Array(base);for(let it=0;it<4;it++){sum.fill(0);sd.fill(0);c.fill(0);for(let i=0;i<I.length;i+=3)for(let e=0;e<3;e++){const u=I[i+e],v=I[i+(e+1)%3];if(u>=base||v>=base)continue;for(let s=0;s<3;s++){sum[u*3+s]+=b[v*3+s];sum[v*3+s]+=b[u*3+s];sd[u*3+s]+=d[v*3+s];sd[v*3+s]+=d[u*3+s]}c[u]++;c[v]++}for(let i=0;i<base;i++)if(c[i])for(let s=0;s<3;s++){b[i*3+s]=b[i*3+s]*.35+sum[i*3+s]/c[i]*.65;d[i*3+s]=d[i*3+s]*.6+sd[i*3+s]/c[i]*.4}}}
  const Lc=new Float32Array(tot);for(let i=0;i<tot;i++)Lc[i]=RT.direct[i]+RT.bounce[i]*2+.012;
  const S=(a,k,l)=>new THREE.BufferAttribute(a.slice(st[k]*3,st[k]*3+l),3);
  const probe=(i,j,k)=>i<0||j<0||k<0||i>=pn[0]||j>=pn[1]||k>=pn[2]?-1:pm[i+pn[0]*(j+pn[1]*k)],o5=st[5]*3;
  L.glowAt=(x,y,z)=>{const a=(x-mn[0])/pc,b=(y-mn[1])/pc,c=(z-mn[2])/pc,i=floor(a),j=floor(b),k=floor(c),o=[0,0,0];let w=0;for(let q=0;q<8;q++){const e=probe(i+(q&1),j+(q>>1&1),k+(q>>2));if(e<0)continue;const g=(q&1?a-i:1-a+i)*(q>>1&1?b-j:1-b+j)*(q>>2?c-k:1-c+k)+1e-4;w+=g;for(let s=0;s<3;s++)o[s]+=Lc[o5+e*3+s]*g}return w?o.map(v=>v/w):[.02,.02,.02]};

  // ---------- meshes ----------
  {const ap=new THREE.Float32BufferAttribute(P,3),an=new THREE.Float32BufferAttribute(N,3),al=S(Lc,0,P.length),ad=S(RT.dir,0,P.length),mat=caveMat(small),by=new Map();for(let i=0;i<I.length;i+=3){const k=I[i]*3,key=floor(P[k]/15)+','+floor(P[k+2]/15);let a=by.get(key);if(!a)by.set(key,a=[]);a.push(I[i],I[i+1],I[i+2])}
    for(const a of by.values()){const q=new THREE.BufferGeometry();q.setAttribute('position',ap);q.setAttribute('normal',an);q.setAttribute('aL',al);q.setAttribute('aD',ad);q.setIndex(a);const b=new THREE.Box3(),v=V();for(const i of a)b.expandByPoint(v.set(P[i*3],P[i*3+1],P[i*3+2]));q.boundingBox=b;q.boundingSphere=b.getBoundingSphere(new THREE.Sphere());const m=new THREE.Mesh(q,mat);m.castShadow=m.receiveShadow=true;L.G.add(m)}L.stats.tris=I.length/3;L.rockMat=mat}
  const mats={wood:pbr('wood',{bake:true,color:0xb9a48c}),rust:pbr('rust',{bake:true,color:0xa08a80,metalness:.35}),iron:pbr('rust',{bake:true,color:0x3c3a3a,metalness:.6}),lake:lakeMat(env)};['wood','rust','iron','lake'].forEach((k,i)=>{const B=props[k],q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));if(B.u)q.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));q.setAttribute('aL',S(Lc,i+1,B.p.length));q.setAttribute('aD',S(RT.dir,i+1,B.p.length));q.setIndex(B.i);const m=new THREE.Mesh(q,mats[k]);m.castShadow=k!=='lake';m.receiveShadow=true;L.G.add(m)});
  // flames behind glass, the bright hole in the roof, and the shaft of light under it
  {const f=new THREE.InstancedMesh(new THREE.CylinderGeometry(.05,.06,.19,12),new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,.95,.25)}),lampG.length),m=new THREE.Matrix4();lampG.forEach((p,i)=>f.setMatrixAt(i,m.makeTranslation(...p)));f.frustumCulled=false;L.G.add(f)}
  const sky=new THREE.Mesh(new THREE.CircleGeometry(2.6,24),new THREE.MeshBasicMaterial({color:new THREE.Color(5,6,7.4),fog:false}));sky.rotation.x=PI/2;sky.position.set(1,13.4,-34);L.G.add(sky);
  const ray=new THREE.Mesh(new THREE.CylinderGeometry(1.7,3.9,20.4,40,1,true).translate(1,3.1,-34),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:TIME},vertexShader:'varying vec3 w,n;void main(){w=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 w,n;uniform float t;void main(){vec3 v=normalize(cameraPosition-w);float e=abs(dot(normalize(v*vec3(1.,.25,1.)),normalize(n)));float a=atan(w.z+34.,w.x-1.);float s=.6+.25*sin(a*7.+t*.11)+.2*sin(a*17.-t*.07);gl_FragColor=vec4(vec3(.62,.8,1.)*pow(e,2.4)*s*.2*smoothstep(-7.2,-3.,w.y)*(.55+.45*smoothstep(-7.,9.,w.y)),1.);}'}));ray.renderOrder=4;L.G.add(ray);
  // dust hanging in the air
  {const c=small?500:1100,p=new Float32Array(c*3),s=new Float32Array(c);for(let i=0;i<c;i++){const h=r()<.3?HALL[1]:r()<.3?pick(HALL):pick(TUN),[x,z]=spot(h,.9),f=L.floorAt(x,z);const y=(f??-9)+r()*(h.room?4:2);p.set([x,y,z],i*3);s[i]=r()*99}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(p,3));q.setAttribute('s',new THREE.BufferAttribute(s,1));const l=new Float32Array(c*3);for(let i=0;i<c;i++)l.set(L.glowAt(p[i*3],p[i*3+1],p[i*3+2]),i*3);q.setAttribute('l',new THREE.BufferAttribute(l,3));
    L.dust=new THREE.Points(q,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:TIME,fp:{value:V()},fd:{value:V(0,0,-1)},on:{value:1},px:{value:900}},vertexShader:'attribute float s;attribute vec3 l;varying vec3 c;uniform float t,on,px;uniform vec3 fp,fd;void main(){vec3 p=position+vec3(sin(t*.13+s),sin(t*.09+s*1.7),cos(t*.11+s*2.3))*.6;vec4 m=viewMatrix*vec4(p,1.);vec3 v=p-fp;float d=length(v);c=min(l*.25,vec3(.5))+on*vec3(1.,.93,.8)*smoothstep(.86,.97,dot(v/d,fd))*2.2/(1.+d*d*.25);c*=smoothstep(.2,.9,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=clamp(px*.011/-m.z,1.,9.);}',fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.1,d)*.6,1.);}'}));L.dust.frustumCulled=false;L.G.add(L.dust)}
  // crystals: a clump of six-sided prisms, one draw call for all of them
  {const geo=clump(),m=new THREE.InstancedMesh(geo,gemMat(env,{vertexColors:true}),L.crystals.length),c=new THREE.Color();m.castShadow=false;m.frustumCulled=false;L.gemMesh=m;L.crystals.forEach((q,i)=>{q.i=i;q.id=i;q.q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),V(...q.n)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),q.yaw));q.mid=q.p.map((v,j)=>v+q.n[j]*.17*q.s);q.wob=0;m.setColorAt(i,c.set(GEMS[q.k].col).multiplyScalar(q.big?1.35:1));L.place(q)});L.G.add(m)}

  // ---------- where things can walk ----------
  const [x0,z0,x1,z1]=L.area,nc=.8,NX=ceil((x1-x0)/nc),NZ=ceil((z1-z0)/nc),Y=new Float32Array(NX*NZ).fill(NaN);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=x0+(i+.5)*nc,z=z0+(j+.5)*nc;if(z>-10.6)continue;const y=L.floorAt(x,z);if(y===null||overlap(L.world,[x,y+.78,z],.3))continue;Y[i+j*NX]=y}
  const N2=L.N={cell:nc,x0,z0,nx:NX,nz:NZ,Y,at:(x,z)=>{const i=floor((x-x0)/nc),j=floor((z-z0)/nc);return i<0||j<0||i>=NX||j>=NZ?-1:i+j*NX},pos:k=>[x0+(k%NX+.5)*nc,Y[k],z0+(floor(k/NX)+.5)*nc],near(x,z){const k=this.at(x,z);if(k>=0&&!Number.isNaN(Y[k]))return k;let b=-1,bd=1e9;for(let q=0;q<Y.length;q++){if(Number.isNaN(Y[q]))continue;const p=this.pos(q),d=hypot(p[0]-x,p[2]-z);if(d<bd){bd=d;b=q}}return b}};
  {const F=L.field([N2.near(-1.6,-12)]),E=L.deep=L.field([N2.near(12.5,-104)]);for(let k=0;k<Y.length;k++)if(F[k]<0&&E[k]<0)Y[k]=NaN;
    // the monster's round: down one tunnel to the diamonds, back up the other, across the pit, and again
    const a=PATH[10],b=PATH[11],go=L.round=[];for(let m=1;m<a(0).len;m+=2.4)go.push(a(m));for(let m=b(0).len-1;m>0;m-=2.4)go.push(b(m));go.push({x:3,z:-78.6});L.round=go.map(q=>N2.near(q.x,q.z)).filter((k,i,l)=>E[k]>=0&&k!==l[i-1])}   // forget floor nobody can get to
  tick(1);return L}
const _m=new THREE.Matrix4(),_s=new THREE.Vector3(),_v=new THREE.Vector3();
// six-sided crystals with cut tips, leaning out of one root
export function clump(){const P=[],K=[],prism=(h,r,x,z,ax,az)=>{const e=new THREE.Euler(ax,0,az),R=[[r*.8,-.12],[r,h*.35],[r*.94,h],[.0001,h+r*1.55]],v=(i,j)=>{const a=j*PI/3+x*9,k=i===2?h+r*.3*sin(j*2.1+x*50):R[i][1];return V(cos(a)*R[i][0],k,sin(a)*R[i][0]).applyEuler(e).add(V(x,0,z))};for(let i=0;i<3;i++)for(let j=0;j<6;j++){const a=v(i,j),b=v(i,j+1),c=v(i+1,j),d=v(i+1,j+1);for(const [q,e] of i<2?[[a,0],[c,1],[b,0],[b,0],[c,1],[d,1]]:[[a,0],[c,1],[b,0]]){P.push(q.x,q.y,q.z);const g=[.22,.5,.85,1.25][i+e]*(.8+.35*sin(j*2.7+x*31)**2);K.push(g,g,g)}}};
  prism(.34,.075,0,0,.06,-.05);prism(.25,.056,.1,.03,.12,-.5);prism(.22,.05,-.09,.05,.2,.46);prism(.17,.045,.0,-.1,-.62,.05);prism(.14,.036,.06,.11,.62,-.2);prism(.12,.034,-.11,-.05,-.3,.8);prism(.1,.03,.13,-.06,-.35,-.85);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.computeVertexNormals();return g}
