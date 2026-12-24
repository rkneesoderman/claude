// The monkeys and monsters. Every body is sculpted from soft blended shapes (a distance field) and turned into one smooth mesh,
// so there are no seams between parts. Arms are tubes re-shaped every frame; every finger has three joints of its own.
import * as THREE from 'three';
const {hypot,min,max,abs,sqrt}=Math;
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);

// ---------- sculpting ----------
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*0.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{const X=(x-cx)/rx,Y=(y-cy)/ry,Z=(z-cz)/rz,k=hypot(X,Y,Z);return (k-1)*min(rx,ry,rz)*(k<1?1:1)};
const sph=(x,y,z,cx,cy,cz,r)=>hypot(x-cx,y-cy,z-cz)-r;
const cap=(x,y,z,a,b,r0,r1=r0)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],t=max(0,min(1,(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz)));return hypot(px-dx*t,py-dy*t,pz-dz*t)-(r0+(r1-r0)*t)};
// naive surface nets: a smooth mesh round everywhere f<0
export function surfaceNets(f,mn,mx,c,grid){
  const n=[0,1,2].map(a=>Math.ceil((mx[a]-mn[a])/c)+1),[nx,ny,nz]=n,D=grid||new Float32Array(nx*ny*nz),st=[1,nx,nx*ny];
  if(!grid)for(let k=0,q=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)D[q++]=f(mn[0]+i*c,mn[1]+j*c,mn[2]+k*c);
  const vi=new Int32Array(D.length).fill(-1),P=[],N=[],I=[],co=[0,1,nx,nx+1,st[2],st[2]+1,st[2]+nx,st[2]+nx+1],E=[];
  for(let a=0;a<8;a++)for(let b=0;b<3;b++)if(!(a>>b&1))E.push([a,a|1<<b]);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=i+j*nx+k*st[2];let m=0;for(let a=0;a<8;a++)if(D[q+co[a]]<0)m|=1<<a;if(!m||m===255)continue;
    let x=0,y=0,z=0,w=0;for(const [a,b] of E){if((m>>a&1)===(m>>b&1))continue;const u=D[q+co[a]],v=D[q+co[b]],t=u/(u-v);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;w++}
    const X=mn[0]+(i+x/w)*c,Y=mn[1]+(j+y/w)*c,Z=mn[2]+(k+z/w)*c,e=c*0.5;vi[q]=P.length/3;P.push(X,Y,Z);
    const gx=f(X+e,Y,Z)-f(X-e,Y,Z),gy=f(X,Y+e,Z)-f(X,Y-e,Z),gz=f(X,Y,Z+e)-f(X,Y,Z-e),l=hypot(gx,gy,gz)||1;N.push(gx/l,gy/l,gz/l)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const q=i+j*nx+k*st[2],s=D[q]<0;for(let a=0;a<3;a++){if((D[q+st[a]]<0)===s)continue;const u=st[(a+1)%3],v=st[(a+2)%3],A=vi[q-u-v],B=vi[q-v],C=vi[q],F=vi[q-u];
      if(s)I.push(A,B,C,A,C,F);else I.push(A,C,B,A,F,C)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g}
// paint: how far each point is inside bare skin (x) and dark mouth (y); the shader turns that into crisp edges
function paint(g,skin,dark){const p=g.attributes.position,a=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);a[i*2]=skin?skin(x,y,z):-1;a[i*2+1]=dark?dark(x,y,z):-1}g.setAttribute('aM',new THREE.BufferAttribute(a,2));return g}

// ---------- fur ----------
const GORE={0:'float gr=0.;',hand:'float gr=(.8+.35*nB)*(1.-sk);',arm:'float gr=smoothstep(.385,.47,vO.y+(nB-.5)*.13+(nA-.5)*.05);if(vO.x<0.)gr+=smoothstep(.026,.014,length(vec2(vO.z,(vO.y-.03)*.8))+(nB-.5)*.03);',
  body:`vec3 g=vO-vec3(0.,.089,0.);float w=(nB-.5);float gr=smoothstep(.0,.05,-.315-g.y+w*.07);
if(g.z<.03){vec2 a=g.xy-vec2(-.078,-.17),b=vec2(.095,-.15);float t=clamp(dot(a,b)/dot(b,b),0.,1.);gr+=smoothstep(.062,.022,length(a-b*t)+w*.07)*.9;
}`,
  head:`float ax=abs(vO.x),X=vO.x*vO.x,w=(nB-.5),fz=smoothstep(.0,-.03,vO.z);float up=vO.y+.088-X*4.6,dn=(-.141+X*10.4-vO.y)/sqrt(1.+433.*X);
float gr=fz*smoothstep(.04,.03,dn+w*.012)*smoothstep(.011,.004,up+w*.012);
gr+=fz*smoothstep(.022,.008,abs(ax-.099-(vO.y+.04)*.12)+w*.02)*smoothstep(-.07,-.05,vO.y)*smoothstep(.035,-.02,vO.y+w*.05)*.8;
gr+=smoothstep(.078,.03,length((vO-vec3(-.083,.045,-.075))*vec3(1.25,.72,1.))+w*.085+(nA-.5)*.03)*(.72+.5*(nA-.5))+fz*smoothstep(.035,.012,length(vO.xy-vec2(.07,.045))+w*.05)*.5;
gr+=fz*smoothstep(1.12,.9,length((vec2(ax,vO.y)-vec2(.041,-.046))/vec2(.0098,.032)))*.8;
float eu=ax-.137-(vO.y-.05)*.2,ew=vO.z-.004;vec3 E=vec3(eu*.86-ew*.51,vO.y-.05,eu*.51+ew*.86);float ear=smoothstep(1.03,.93,length(E.yz/vec2(.051,.035)))*step(-.012,E.x)*step(.118,ax);gr=max(gr*(1.-step(.125,ax)*.7),ear);sc*=.95+.09*step(.5,fract(vO.y*230.+nB));`};
export function furMat(fur,skin=0xb6bbbd,o={}){
  const m=new THREE.MeshLambertMaterial({color:0xffffff,side:o.side||THREE.FrontSide});m.userData={fur:{value:new THREE.Color(fur)},skin:{value:new THREE.Color(skin)},dark:{value:new THREE.Color(o.dark??0x16090a)},rim:{value:o.rim??0.55},glow:{value:o.glow??0}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uFur:m.userData.fur,uSkin:m.userData.skin,uDark:m.userData.dark,uRim:m.userData.rim,uGlow:m.userData.glow});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aM;attribute vec3 aO;varying vec2 vM;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvM=aM;vO='+(o.tube?'aO':'position')+';');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vM;varying vec3 vO;uniform vec3 uFur,uSkin,uDark;uniform float uRim,uGlow;
float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`float nA=n3(vO*vec3(185.,85.,185.)),nB=n3(vO*22.);
float tuft=(nA-.5)*.0028;float sk=smoothstep(-.006,.006,vM.x+tuft),dk=smoothstep(-.004,.004,vM.y);float nC=n3(vO*vec3(430.,190.,430.));vec3 fc=uFur*(.56+.36*nA+.36*nC)*(.84+.28*nB);vec3 sc=uSkin*(.62+.3*nA+.32*nC)*(.88+.22*nB);${GORE[o.gore||0]}
diffuseColor.rgb=mix(mix(mix(fc,sc,sk),vec3(.2,.022,.026)*(.6+.8*nA),clamp(gr,0.,1.)),uDark*${o.gore?'1.':'mix(.4,6.,smoothstep(-.0835,-.0885,vO.y)*smoothstep(.056,.02,abs(vO.x)))'},dk);`)
    .replace('#include <opaque_fragment>',`float fr=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.0);outgoingLight+=(uFur*.35+.65)*fr*uRim*(.25+.75*clamp(normal.y*.5+.6,0.,1.))*(1.-dk)*dot(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse,vec3(.5));outgoingLight+=diffuseColor.rgb*uGlow;
#include <opaque_fragment>`)};
  m.customProgramCacheKey=()=>'fur'+(o.tube?1:0)+(o.gore||'');return m}

// ---------- monkey sculpts (metres; head centre at the origin, face towards -z) ----------
const ss=(a,b,x)=>{x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
// measured from the reference picture: head 0.244 wide is the ruler, everything else is in that scale (K puts it in the game)
export const K=1.12,BY=.089,EX=.0562,EY=.0012,EZ=-.075,ER=.0268,ell2=(x,y,a,b)=>(hypot(x/a,y/b)-1)*min(a,b);
const slit=(open,x,y,z)=>{const my=-.0872-open*.008,h=.0041+open*.0275,w=.0625-open*.016,X=abs(x);if(!open){const a=max(X-w+.003,0),b=max(abs(y-my)-h+.003,0);return max(hypot(a,b)-.003+min(max(X-w+.003,abs(y-my)-h+.003),0),z+.075)}return max(ell2(x,y-my,w,h),z+.07)};
const HEAD=(open=0)=>(x,y,z)=>{const X=abs(x);
  const o=Math.pow(Math.pow(X/(.1235*(1+.075*Math.exp(-(((y-.066)/.027)**2)))),2.27)+Math.pow(abs(y)/.1225,2.27),1/2.27);let d=(hypot(o,(z-.006)/.12)-1)*.12;   // the skull is a touch fuller than a ball
  d=smin(d,ell(x,y,z,0,-.066,-.062,.079,.05,.06),.05);                                                     // muzzle
  d=smin(d,ell(x,y,z,0,-.097-open*.024,-.068,.058,.0245+open*.01,.052),.022);                               // chin and lower lip
  d=smin(d,ell(x,y,z,0,-.042,-.106,.03,.03,.02),.035);                                                      // bridge down to the nose
  d=smin(d,cap(X,y,z,[.02,.03,-.106],[.08,.03,-.082],.006),.03);                                          // brow
  const ex=X-EX,ey=y-EY,q=hypot(ex,ey);d=smax(d,-max(hypot(ex-.0022,ey,z+.102)-.0312,-(ex*.52+ey*.854)-.0112),.0035); // sockets: the cheek cuts across the inner lower corner
  const xs=X+(y-.0155)*.09;let e=ell(xs,y,z,.1185,.0135,.014,.034,.0515,.034);e=smax(e,-ell(xs,y,z,.1665,.0135,.012,.0205,.033,.02),.007);d=smin(d,e,.006); // ears
  d=smax(d,-sph(X,y,z,.0123,-.0492,-.131,.0058),.003);                                                        // nostrils
  return smax(d,-slit(open,x,y,z),.004)};
const FACE=(x,y,z)=>{const X=abs(x);if(z>-.03)return max(-.04,min(.03,(X-.1266-.35*max(0,abs(y-.0155)-.03))*2.5));                       // the ears are bare all over
  const lobe=.047-hypot(X-.0535,y+.006),dip=min(.0195+X*.3-y,y+.05,.06-X);                                          // two lobes over the eyes with a shallow dip between
  return smax(smax(lobe,dip,.006),-ell2(x,y+.0167,.0985,.1185)-(y>-.0167?(y+.0167)*1.75:0),.006)};
const MOUTH=open=>(x,y,z)=>z<-.06?max(-.03,-slit(open,x,y,-.1)+.0034,open<9?.0052-hypot(abs(x)-.0123,y+.0492):-1):-.03;
const rbox=(x,y,z,a,b,c,r)=>{const X=abs(x)-a+r,Y=abs(y)-b+r,Z=abs(z)-c+r;return hypot(max(X,0),max(Y,0),max(Z,0))+min(max(X,Y,Z),0)-r};
// half the body's width, read off the picture every few rows from neck to belly: [height, half width]
const OUT=[[-.05,.06],[-.085,.088],[-.0985,.0945],[-.108,.108],[-.1155,.127],[-.1227,.1455],[-.131,.1605],[-.1394,.1705],[-.1478,.178],[-.1645,.1865],[-.181,.1895],[-.198,.185],[-.2147,.172],[-.231,.155],[-.248,.1395],[-.265,.129],[-.283,.1225],[-.3095,.1185],[-.326,.1145],[-.3485,.11],[-.37,.1083],[-.393,.1078],[-.4155,.1066],[-.4266,.1025],[-.4377,.0965],[-.4489,.0872],[-.46,.0735],[-.4655,.063],[-.4711,.0465],[-.4745,.03],[-.476,0]];
const outline=y=>{const n=OUT.length;if(y>=OUT[0][0])return OUT[0][1];if(y<=OUT[n-1][0])return (y-OUT[n-1][0])*3;let k=0;while(y<OUT[k+1][0])k++;const [a,p]=OUT[k],[b,q]=OUT[k+1],f=(y-a)/(b-a),l=k?OUT[k-1]:OUT[k],m=k<n-2?OUT[k+2]:OUT[k+1],s=(q-p),c0=l===OUT[k]?s:(q-l[1])*(b-a)/(b-l[0]),c1=m===OUT[k+1]?s:(m[1]-p)*(b-a)/(m[0]-a),g=f*f,h=g*f;return p*(2*h-3*g+1)+c0*(h-2*g+f)+q*(3*g-2*h)+c1*(h-g)};
export const TORSO=(x,y0,z)=>{const y=y0-BY,X=abs(x),w=outline(y),e=(outline(y+.002)-outline(y-.002))/.004,dp=w>.001?smin(w*.82,.095,.03)/w:.82;   // round at the neck and belly, flatter where it swells into the shoulders
  return (Math.pow(Math.pow(X,2.12)+Math.pow(abs(z-.006)/dp,2.12),1/2.12)-w)/hypot(1,min(9,abs(e)))};
const CHEST=(x,y0,z)=>z<0?(1-Math.pow(Math.pow(abs(x)/.0795,2.5)+Math.pow(abs(y0-BY+.317)/.111,2.5),1/2.5))*.08:-.06;
// ---------- hands with real fingers ----------
// a left hand, fingers along -z, palm facing +x, thumb on top. Three chains (thumb, first, second) of three joints each
const unit=v=>{const l=hypot(...v);return v.map(a=>a/l)};
const CH={monke:{palm:[0,0,.008,.0195,.039,.045],wr:[.0285,.031],k:.011,f:[
    {b:[.004,.027,.014],d:unit([.2,.74,-.64]),l:[.029,.025,.02],r:[.018,.0172,.0158,.0135],to:[.7,-.45,-.55]},
    {b:[0,.0195,-.026],d:unit([0,.07,-1]),l:[.035,.028,.024],r:[.0178,.0168,.0161,.0148],to:[1,0,0]},
    {b:[0,-.0205,-.024],d:unit([0,-.1,-1]),l:[.033,.027,.023],r:[.0178,.0168,.0161,.0148],to:[1,0,0]}]},
  claw:{palm:[0,0,.012,.023,.041,.046],wr:[.033,.037],k:.013,arch:[-.4,.5,.42],f:[
    {b:[.004,.026,.02],d:unit([.12,.8,-.6]),l:[.044,.036,.045],r:[.021,.019,.0165,.0032],to:[.8,-.4,-.45]},
    {b:[0,.021,-.024],d:unit([0,.13,-1]),l:[.05,.042,.052],r:[.021,.0185,.016,.003],to:[1,0,0]},
    {b:[0,-.023,-.022],d:unit([0,-.17,-1]),l:[.048,.04,.05],r:[.021,.0185,.016,.003],to:[1,0,0]}]}};
for(const k in CH)for(const f of CH[k].f){const [a,b,c]=f.d,[u,v,w]=f.to;f.ax=new THREE.Vector3(b*w-c*v,c*u-a*w,a*v-b*u).normalize();f.p=[f.b];let q=f.b;for(const l of f.l){q=q.map((v,i)=>v+f.d[i]*l);f.p.push(q)}}
const along=(f,x,y,z)=>{const X=x-f.b[0],Y=y-f.b[1],Z=z-f.b[2],t=X*f.d[0]+Y*f.d[1]+Z*f.d[2];return [t,hypot(X-f.d[0]*t,Y-f.d[1]*t,Z-f.d[2]*t),X-f.d[0]*t]};
const HAND=C=>(x,y,z)=>{const [a,b,c,rx,ry,rz]=C.palm;let d=smin(ell(x,y,z,a,b,c,rx,ry,rz),cap(x,y,z,[0,0,.02],[0,0,.066],...C.wr),.035);let fs=1;
  C.f.forEach((f,n)=>{const p=f.p,r=f.r;let e=min(cap(x,y,z,p[0],p[1],r[0],r[1]),cap(x,y,z,p[1],p[2],r[1],r[2]),cap(x,y,z,p[2],p[3],r[2],r[3]));
    for(let k=1;k<3;k++)e=smin(e,sph(x,y,z,p[k][0]-.0022,p[k][1],p[k][2],r[k]*.985),.004);                    // knuckles
    if(r[3]>.01)e=smin(e,sph(x,y,z,p[3][0]+.003,p[3][1],p[3][2],r[3]*.95),.006);fs=n?smin(fs,e,.0045):e});       // finger pads
  d=smin(d,fs,C.k);return smax(d,-ell(x,y,z,.03,-.002,-.002,.0135,.024,.026),.012)};                        // hollow of the palm
function skin(g,C){const p=g.attributes.position,n=p.count,I=new Uint16Array(n*4),W=new Float32Array(n*4),h=.0095;for(let i=0;i<n;i++){let bf=0,bd=9,bt=0;C.f.forEach((f,j)=>{const [t,l]=along(f,p.getX(i),p.getY(i),p.getZ(i)),d=l-f.r[0]+max(0,-t)*.8;if(d<bd){bd=d;bf=j;bt=t}});
    const f=C.f[bf],m=ss(.014,.003,bd),a=ss(-h*.6,h,bt)*m,b=ss(f.l[0]-h,f.l[0]+h,bt),c=ss(f.l[0]+f.l[1]-h,f.l[0]+f.l[1]+h,bt),k=1+bf*3;I.set([0,k,k+1,k+2],i*4);W.set([1-a,a*(1-b),a*b*(1-c),a*b*c],i*4)}
  g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));return g}
const flipX=g=>{const h=g.clone(),p=h.attributes.position,n=h.attributes.normal,ix=h.index.array;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i))}for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}return h};
const G={};const lazy=(k,f)=>G[k]||(G[k]=f());
const headGeo=o=>lazy('head'+o,()=>paint(surfaceNets(HEAD(o),[-.17,-.16,-.15],[.17,.14,.142],.0062),FACE,MOUTH(o)));
const torsoGeo=()=>lazy('torso',()=>paint(surfaceNets(TORSO,[-.22,-.4,-.12],[.22,.16,.13],.0105),CHEST));
const palmSkin=(x,y,z)=>{let b=9,v=0;for(const f of CH.monke.f){const [t,l,X]=along(f,x,y,z);if(t>.004&&l<b){b=l;v=X}}return min((b<.021?v:x)-.0035,(.034-z)*.8)};
const nail=(x,y,z)=>{const f=CH.claw.f[0],[t,l]=along(f,x,y,z);return l<.03?t-.082:-.05};
const handGeo=(i,kind)=>lazy('hand'+i+kind,()=>i?flipX(handGeo(0,kind)):skin(paint(surfaceNets(HAND(CH[kind]),[-.05,-.085,kind==='claw'?-.18:-.142],[.062,kind==='claw'?.15:.105,.114],.0046),kind==='claw'?nail:palmSkin),CH[kind]));
const _fq=new THREE.Quaternion(),_fa=V3(),BEND=[[.5,.8,.85],[1.15,1.45,.95],[1.15,1.45,.95]];
function makeHand(i,kind,mat){const C=CH[kind],root=new THREE.Bone(),all=[root],J=C.f.map(f=>{let par=root,at=f.b;return f.l.map((l,k)=>{const b=new THREE.Bone();b.position.set(i?-at[0]:at[0],at[1],at[2]);par.add(b);par=b;at=f.d.map(v=>v*l);all.push(b);return b})});root.updateMatrixWorld(true);
  const m=new THREE.SkinnedMesh(handGeo(i,kind),mat);m.add(root);m.bind(new THREE.Skeleton(all),new THREE.Matrix4());m.boundingSphere=new THREE.Sphere(V3(0,0,0),.24);return {m,J,C,i,curl:[.15,.15,.15]}}
const jointAngle=(C,j,k,c)=>BEND[j][k]*c+(C.arch?C.arch[k]*(j?1:.6)*(1-max(0,c)*.6):0);
function bendHand(H){H.J.forEach((b,j)=>{const a=H.C.f[j].ax,s=H.i?-1:1;b.forEach((q,k)=>q.quaternion.setFromAxisAngle(_fa.set(a.x,a.y*s,a.z*s),jointAngle(H.C,j,k,H.curl[j])))})}
// where a fingertip would be for a given bend, in the hand's own space: the game uses it to rest each finger on what it touches
const _tq=new THREE.Quaternion(),_tv=V3();
export function fingerTip(H,j,c,out){const f=H.C.f[j];out.set(...f.b);_tq.identity();for(let k=0;k<3;k++){_tq.multiply(_fq.setFromAxisAngle(f.ax,jointAngle(H.C,j,k,c)));out.add(_tv.set(...f.d).multiplyScalar(f.l[k]).applyQuaternion(_tq))}if(H.i)out.x=-out.x;return out}
const merge=list=>{const P=[],N=[],C=[],I=[];let b=0;for(const [g0,col] of list){const g=g0.index?g0:g0,c=new THREE.Color(col),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.r,c.g,c.b)}
    if(g.index)for(const i of g.index.array)I.push(i+b);else for(let i=0;i<p.count;i++)I.push(i+b);b+=p.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g};
export const mergeColored=merge;
// eyes: a white ball with a big black pupil that looks about, and an eyelid
const eyeGeo=(iris=0x050506)=>lazy('eye'+iris,()=>{const w=new THREE.SphereGeometry(ER,22,16),p=new THREE.SphereGeometry(ER*1.012,28,8,0,Math.PI*2,0,.83);p.rotateX(-Math.PI/2);return merge([[w,0xf2efe9],[p,iris]])});
const lidGeo=()=>lazy('lid',()=>{const g=new THREE.SphereGeometry(ER*1.035,20,10,0,Math.PI*2,0,Math.PI/2);return g});

// ---------- bendy arms ----------
const RN=26,SN=14,CP=5;   // the first CP rings close the shoulder into a ball
function armMesh(mat,prof){const g=new THREE.BufferGeometry(),n=RN*(SN+1);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));
  const o=new Float32Array(n*3),m=new Float32Array(n*2).fill(-1),I=[];for(let i=0;i<RN;i++)for(let j=0;j<=SN;j++){const q=i*(SN+1)+j,a=j/SN*Math.PI*2;const e=i<CP?Math.sin(i/CP*Math.PI/2):1;o.set([Math.cos(a)*.05*e,i<CP?-.055*Math.cos(i/CP*Math.PI/2):(i-CP)/(RN-1-CP)*.62,Math.sin(a)*.05*e],q*3);if(i<RN-1&&j<SN)I.push(q,q+1,q+SN+1,q+1,q+SN+2,q+SN+1)}
  g.setAttribute('aO',new THREE.BufferAttribute(o,3));g.setAttribute('aM',new THREE.BufferAttribute(m,2));g.setIndex(I);const M=new THREE.Mesh(g,mat);M.frustumCulled=false;M.userData.r=Array.from({length:RN},(_,i)=>{const u=max(0,i-CP)/(RN-1-CP)*(prof.length-1),k=min(prof.length-2,Math.floor(u)),f=u-k,p=q=>prof[max(0,min(prof.length-1,q))],a=p(k-1),b=p(k),c=p(k+1),d=p(k+2);return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))});return M}
const _e=V3(),_d=V3(),_p=V3(),_t=V3(),_a=V3(),_b=V3(),_q=V3(),_g=V3(),_h=V3();
function poseArm(M,S,W,pole,len){_d.copy(W).sub(S);const L=_d.length()||1e-4;len=max(min(len,L*1.25),L*1.012);const u=len/2,h=sqrt(max(0,u*u-L*L/4));_d.divideScalar(L);_p.copy(pole).addScaledVector(_d,-pole.dot(_d)).normalize();
  _e.copy(S).add(W).multiplyScalar(.5).addScaledVector(_p,h);_g.copy(_e).sub(S);_h.copy(W).sub(_e);const F=.17;   // straight bones, bent only round the elbow
  const P=M.geometry.attributes.position,N=M.geometry.attributes.normal,rr=M.userData.r;
  for(let i=0;i<RN;i++){const t=max(0,i-CP)/(RN-1-CP);if(t<.5-F){_q.copy(S).addScaledVector(_g,t*2);_t.copy(_g)}else if(t>.5+F){_q.copy(_e).addScaledVector(_h,t*2-1);_t.copy(_h)}else{const k=(t-.5+F)/(2*F),v=1-k;_q.copy(_e).addScaledVector(_g,-2*F*v*v).addScaledVector(_h,2*F*k*k);_t.copy(_g).multiplyScalar(v).addScaledVector(_h,k)}
    _t.normalize();_a.copy(_p).addScaledVector(_t,-_p.dot(_t)).normalize();_b.crossVectors(_t,_a);const ph=i<CP?i/CP*Math.PI/2:Math.PI/2,cs=Math.cos(ph),sn=Math.sin(ph),r=rr[i]*max(sn,.02);if(i<CP)_q.addScaledVector(_t,-rr[i]*cs);
    for(let j=0;j<=SN;j++){const a=j/SN*Math.PI*2,c=Math.cos(a),s=Math.sin(a),q=i*(SN+1)+j;const nx=_a.x*c+_b.x*s,ny=_a.y*c+_b.y*s,nz=_a.z*c+_b.z*s;N.setXYZ(q,nx*sn-_t.x*cs,ny*sn-_t.y*cs,nz*sn-_t.z*cs);P.setXYZ(q,_q.x+nx*r,_q.y+ny*r,_q.z+nz*r)}}
  P.needsUpdate=N.needsUpdate=true}

// ---------- a whole monkey ----------
export const HAND_TILT=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.85,0,0));   // how a hand sits on a controller
const EM=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x0b0b0b}),LM=new THREE.MeshLambertMaterial({color:0x8d8f93,side:THREE.DoubleSide});
export function makeMonkey(o={}){
  const root=new THREE.Group(),S=o.scale||1,mat=furMat(o.fur??0x2f6fe0,o.skin,o.gore?{...o,gore:'body'}:o),tube=furMat(o.fur??0x2f6fe0,o.skin,{...o,tube:true,gore:o.gore&&'arm'}),hm=o.gore?furMat(o.fur,o.skin,{...o,gore:'head'}):mat,hd=o.gore?furMat(o.fur,o.skin,{...o,gore:'hand'}):mat;tube.userData=mat.userData;
  const head=new THREE.Group(),face=new THREE.Mesh(o.headGeo||headGeo(o.open||0),hm);head.add(face);head.scale.setScalar(S*K);root.add(head);
  let eyes=null;if(!o.noEyes){eyes=[-1,1].map(s=>{const q=new THREE.Mesh(eyeGeo(o.iris),EM),l=new THREE.Mesh(lidGeo(),LM);q.position.set(s*EX,EY,EZ);l.position.copy(q.position);l.rotation.x=1.2;head.add(q,l);return {q,l,s}})}
  const body=new THREE.Mesh(o.bodyGeo||torsoGeo(),mat);body.scale.setScalar(S*K);root.add(body);
  const arms=[0,1].map(()=>{const m=armMesh(tube,(o.armR||[.056,.0545,.0525,.05,.0475,.045,.042,.038,.0315]).map(v=>v*S*K));root.add(m);return m}),hands=[0,1].map(i=>{const g=new THREE.Group(),h=makeHand(i,o.claw?'claw':'monke',hd);g.add(h.m);g.scale.setScalar(S*K);root.add(g);return Object.assign(h,{g})});
  const hat=new THREE.Group();hat.position.y=-.012;hat.scale.set(1.06,1,1.05);head.add(hat);
  return {root,head,face,eyes,body,arms,hands,hat,mat,S,blink:Math.random()*4,gz:[0,0,0],claw:!!o.claw,bz:o.bz||.035,bodyQ:new THREE.Quaternion(),armLen:(o.armLen||.545)*S,sh:o.sh||[.163,-.1105,.01],H:o.H||.63,W:o.W||.25,
    setFur(c){mat.userData.fur.value.set(c)},setOpen(k){face.geometry=headGeo(k)},setHat(id){hat.clear();if(id&&HATS[id]){const h=HATS[id].make();hat.add(h)}},
    show(first){head.visible=body.visible=!first}}}
const _y=V3(0,1,0),_sh=V3(),_wr=V3(),_po=V3(),_qq=new THREE.Quaternion(),_ee=new THREE.Euler();
// pose: head position + rotation, two hands with position, rotation (fingers along -z) and grip 0..1, all in world space
export function poseMonkey(M,p,dt=0){const S=M.S;M.head.position.copy(p.head);M.head.quaternion.copy(p.headQ);
  _ee.setFromQuaternion(p.headQ,'YXZ');const yaw=p.yaw??_ee.y;_ee.set((p.lean??-.12),yaw,0,'YXZ');_qq.setFromEuler(_ee);if(dt)M.bodyQ.slerp(_qq,1-Math.exp(-9*dt));else M.bodyQ.copy(_qq);
  M.body.quaternion.copy(M.bodyQ);M.body.position.copy(p.head).add(_sh.set(0,-.1*S,M.bz*S).applyQuaternion(M.bodyQ));
  for(let i=0;i<2;i++){const s=i?1:-1,H=M.hands[i],h=p.hands[i];H.g.position.copy(h.pos);H.g.quaternion.copy(h.q);for(let j=0;j<3;j++){const c=h.f?h.f[j]:h.grip||0;H.curl[j]=dt?H.curl[j]+(c-H.curl[j])*(1-Math.exp(-(26-j*3)*dt)):c}bendHand(H);
    _sh.set(s*M.sh[0]*S,M.sh[1]*S,M.sh[2]*S).applyQuaternion(M.bodyQ).add(M.body.position);_wr.set(0,0,.06*S*K).applyQuaternion(h.q).add(h.pos);_po.set(s*.75,-.25,.6).applyQuaternion(M.bodyQ);poseArm(M.arms[i],_sh,_wr,_po,M.armLen)}
  if(M.eyes){M.blink-=dt;M.gz[2]-=dt;if(M.gz[2]<0){M.gz=[(Math.random()-.5)*.26,(Math.random()-.5)*.12,.5+Math.random()*2.5]}const k=M.blink<.14?1-min(1,abs(M.blink-.07)/.07):0;
    for(const e of M.eyes){e.q.rotation.y+=(M.gz[0]+e.s*.27-e.q.rotation.y)*min(1,dt*18);e.q.rotation.x+=(M.gz[1]-.2-e.q.rotation.x)*min(1,dt*18);e.l.rotation.x=1.2-k*2.45}if(M.blink<0)M.blink=2+Math.random()*4}}

// ---------- walking for everyone who isn't the player: hands plant and pull, like a real monke ----------
const _hq=new THREE.Quaternion(),_h2=new THREE.Quaternion(),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),TAU=Math.PI*2,HOLD=.58;
export function gait(M,st,dt){ // st:{x,y,z (ground), yaw, speed, look?, reach?}
  // a planted hand stays put on the floor while the body travels over it, then lifts and swings forward: the step length sets the pace, so hands never slide
  const S=M.S,run=min(1,st.speed/2.2),A=(M.claw?.2:.14)*min(1,st.speed*2)+min(M.claw?.24:.17,st.speed*.055);st.ph=(st.ph??Math.random()*6)+dt*st.speed*HOLD/(2*max(A,.05)*S)*TAU;st.t=(st.t||0)+dt;const g=st.t;
  const hop=(.5+.5*Math.cos(2*(st.ph-HOLD/2*TAU)))*.045*run*S,hy=st.y+(st.up||0)+(M.H-.05*run)*S+hop+(1-run)*Math.sin(g*1.8)*.008;
  const fx=-Math.sin(st.yaw),fz=-Math.cos(st.yaw),rx=Math.cos(st.yaw),rz=-Math.sin(st.yaw),ease=k=>1-Math.exp(-k*dt);
  st.wv=(st.wv||0)+((st.wave?1:0)-(st.wv||0))*(dt>1?1:ease(7));
  const hands=[0,1].map(i=>{const s=i?1:-1,u=(((st.ph/TAU+i*.5)%1)+1)%1,down=u<HOLD,v=down?u/HOLD:(u-HOLD)/(1-HOLD),c=down?1-2*v:-Math.cos(v*Math.PI),lift=down?0:Math.sin(v*Math.PI)*.13*run,f=(.15+c*A)*S,r=(M.W+.1*lift)*s*S,up=(st.up||0)*.5;
    _hq.setFromEuler(_ee.set(0,st.yaw+s*-.12,0,'YXZ'));_h2.setFromEuler(_ee.set(-lift*(down?0:1-2*v)*3-lift*1.2,0,s*Math.PI/2,'YXZ'));const q=_hq.clone().multiply(_h2);const pos=V3(st.x+fx*f+rx*r,st.y+up+(.03+lift)*S,st.z+fz*f+rz*r);
    const fl=down?0:Math.sin(v*Math.PI)*run,F=[0,1,2].map(j=>.06+fl*(.42+.12*Math.sin(st.ph*2+j*1.4))+(1-run)*.3*max(0,Math.sin(g*(.7+j*.17)+j*2.1+i*2.7))**10);
    if(st.reach){const k=st.reach;pos.lerp(V3(st.x+fx*.62*S+rx*s*.13*S,hy+.02*S,st.z+fz*.62*S+rz*s*.13*S),k);for(let j=0;j<3;j++)F[j]+=k*(.2+.15*Math.sin(g*8+j*1.7+i))}
    if(i&&st.wv>.01){const k=st.wv,w=Math.sin(g*6.5);pos.lerp(V3(st.x+rx*(.34*S+w*.05)+fx*.1,hy+.12*S,st.z+rz*(.34*S+w*.05)+fz*.1),k);q.slerp(_h2.setFromEuler(_ee.set(1.35,st.yaw,w*.22,'YXZ')),k);for(let j=0;j<3;j++)F[j]=F[j]*(1-k)+k*(.1+.12*max(0,Math.sin(g*6.5-j*.9)))}
    if(M.claw&&!st.reach){const k=1-fl*.7;q.multiply(_h2.setFromEuler(_ee.set(0,(i?1:-1)*.6*k,0,'YXZ')));pos.y+=.066*k*S}
    return {pos,q,f:F}});
  // a head only turns as far as a neck lets it, and never snaps
  let h=st.look===undefined?0:wrap(st.look-st.yaw);h=abs(h)>2.1?0:max(-.95,min(.95,h));st.hr=(st.hr||0)+(h-(st.hr||0))*ease(5);st.hp=(st.hp||0)+(max(-.5,min(.5,st.pitch||0))-(st.hp||0))*ease(5);
  const hq=new THREE.Quaternion().setFromEuler(new THREE.Euler(st.hp,st.yaw+st.hr,0,'YXZ'));
  poseMonkey(M,{head:V3(st.x-fx*.02,hy,st.z-fz*.02),headQ:hq,yaw:st.yaw,lean:-.12-.22*run,hands},dt);return hy}

// ---------- hats ----------
const lathe=(pts,seg=24)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),seg);
const tor=(r,t,y,rx=1.5708)=>{const g=new THREE.TorusGeometry(r,t,8,28);g.rotateX(rx);g.translate(0,y,0);return g};
const hatM=()=>new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
const hat=(list,y=.1,rx=.12)=>{const m=new THREE.Mesh(merge(list),hatM());m.position.set(0,y,.02);m.rotation.x=rx;return m};
export const HATS={
  party:{name:'Party hat',cost:0,make:()=>{const L=[];for(let k=0;k<12;k++){const g=new THREE.ConeGeometry(.068,.17,4,1,true,k*Math.PI/6,Math.PI/6);g.translate(0,.1,0);L.push([g,[0xe8362c,0xffc928,0x2f9e58,0x2d6cdf][k%4]])}const p=new THREE.SphereGeometry(.02,10,8);p.translate(0,.19,0);L.push([p,0xffe27a]);return hat(L)}},
  straw:{name:'Straw hat',cost:100,make:()=>hat([[lathe([[.0,.12],[.06,.085],[.13,.03],[.2,-.015],[.198,-.022],[.12,.02],[0,.1]],28),0xc9a25c],[tor(.108,.008,.044),0x7a4a22]])},
  bucket:{name:'Bucket',cost:150,make:()=>hat([[lathe([[0,.2],[.082,.2],[.115,0],[.135,-.004],[.135,-.012],[.11,-.008],[.078,.194],[0,.194]]),0x8d959c],[tor(.092,.005,.14),0x5e666d],[tor(.105,.005,.06),0x5e666d]],.075)},
  beanie:{name:'Beanie',cost:250,make:()=>{const p=new THREE.SphereGeometry(.034,12,10);p.translate(0,.125,0);const h=hat([[lathe([[0,.1],[.05,.092],[.095,.056],[.118,0],[.12,-.03]]),0xc4232b],[tor(.119,.02,-.02),0xf0ece4],[p,0xf0ece4]],.074);h.position.z=.002;h.scale.set(1.07,1.03,1.16);return h}},
  shades:{name:'Shades',cost:300,make:()=>{const L=[];for(const s of [-1,1]){const g=new THREE.SphereGeometry(.036,16,12);g.scale(1.12,.8,.4);g.translate(s*.044,.012,-.13);L.push([g,0x0c0d12]);const t=new THREE.BoxGeometry(.006,.01,.13);t.rotateY(s*-.2);t.translate(s*.1,.024,-.065);L.push([t,0x0c0d12])}const b=new THREE.BoxGeometry(.03,.009,.012);b.translate(0,.024,-.137);L.push([b,0x0c0d12]);const m=new THREE.Mesh(merge(L),hatM());return m}},
  wizard:{name:'Wizard hat',cost:500,make:()=>{const L=[[lathe([[0,.31],[.02,.24],[.055,.13],[.1,.02],[.112,0],[.2,-.012],[.215,-.004],[.2,-.02],[.1,-.012]],30),0x4a2aa6],[tor(.107,.013,.014),0xf2a21c]];for(let k=0;k<9;k++){const g=new THREE.OctahedronGeometry(.011,0),a=k*2.4,h=.05+k*.021;g.translate(Math.cos(a)*(.092-h*.27),h,Math.sin(a)*(.092-h*.27));L.push([g,0xffd84a])}return hat(L,.092)}},
  crown:{name:'Gold crown',cost:1500,make:()=>{const L=[[lathe([[.1,0],[.108,.06],[.102,.06],[.094,0]]),0xf5b81c],[tor(.099,.009,.004),0xd9930e]];for(let k=0;k<7;k++){const a=k/7*6.283,g=new THREE.ConeGeometry(.026,.06,4);g.translate(Math.cos(a)*.104,.085,Math.sin(a)*.104);L.push([g,0xf5b81c]);const j=new THREE.OctahedronGeometry(.012,0);j.translate(Math.cos(a)*.112,.034,Math.sin(a)*.112);L.push([j,k%2?0xe2264a:0x22c3e6])}return hat(L,.1)}},
};

// ---------- monsters ----------
const tooth=(L,x,y,z,len,r,rx,rz=0)=>{const g=new THREE.ConeGeometry(r,len,6);g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);L.push([g,0xe9dfc0])};
// The Grinner: no eyes, a grin from ear to ear, half a body and arms like tree trunks
const GT=x=>-.088+x*x*4.6,GB=x=>-.141+x*x*10.4;   // top and bottom of the grin
const EAR=(X,y,z)=>{const u=X-.137-(y-.05)*.2,v=y-.05,w=z-.004;return [u*.86-w*.51,v,u*.51+w*.86]};   // an ear's own space: out of the dish, up, across
export function makeGrinner(){
  const grin=(x,y,z)=>max(max(y-GT(x),GB(x)-y)*.62,z+.045);
  const skull=(x,y,z)=>{let d=ell(x,y,z,0,.034,.004,.12,.121,.128);return smin(d,ell(x,y,z,0,-.086,-.036,.094,.096,.1),.06)};
  const f=(x,y,z)=>{const [a,v,b]=EAR(abs(x),y,z);let d=skull(x,y,z),e=ell(a,v,b,0,0,0,.021,.063,.046);e=smin(e,cap(abs(x),y,z,[.1,.04,.01],[.122,.046,.012],.016),.02);e=smax(e,-ell(a,v,b,.021,0,0,.026,.052,.036),.006);d=smin(d,e,.008);
    return smax(d,-grin(x,y,z),.007)};
  const torso=(x,y0,z)=>{const X=abs(x),y=y0-BY;let d=ell(x,y,z,0,-.225,.012,.142,.15,.1);d=smin(d,cap(X,y,z,[.05,-.152,.012],[.165,-.16,.012],.075,.058),.08);d=smin(d,cap(x,y,z,[0,-.05,-.015],[0,-.15,.012],.062,.085),.06);return smax(d,-(y+.352+.017*Math.sin(x*58)+.013*Math.sin(x*117+1.3)+.007*Math.sin(z*90)+.006*Math.sin(x*231)),.009)};
  const jag=(x,y)=>.007*Math.tanh(4*Math.sin(x*70+2.2))+.004*Math.sin(x*171)+.0025*Math.sin(y*170+x*300);
  const head=lazy('grin',()=>paint(surfaceNets(f,[-.205,-.19,-.15],[.205,.17,.15],.0062),(x,y,z)=>z<-.03?min(.083-abs(x)+min(0,y+.03)*.12+.004*Math.sin(y*75+x*20),.05+jag(x,y)-y,y-GT(x)+.004):-1,(x,y,z)=>-grin(x,y,-.1)+.002));
  const M=makeMonkey({fur:0x7b8fa3,skin:0x45525f,headGeo:head,bodyGeo:lazy('ripped',()=>paint(surfaceNets(torso,[-.28,-.33,-.12],[.28,.13,.135],.0092))),claw:true,noEyes:true,scale:1.3,rim:.5,dark:0x4c1d20,gore:1,armR:[.073,.073,.0725,.0705,.067,.0655,.068,.064,.052,.043,.0385],armLen:.99,sh:[.196,-.09,.012],H:1.25,W:.265,bz:.075});
  const T=[],on=(x,y)=>{let z=-.17;for(let i=0;i<40;i++){const d=skull(x,y,z);if(d<.0004||z>-.02)break;z+=d*.8}return z};   // walk in from the front till we touch the face
  for(let k=-13;k<=13;k++){const h=abs(Math.sin(k*2.3+.7)),g=abs(Math.sin(k*4.1+.2)),x=k*.0064,u=GT(x)+.002,b=GB(x)-.001,n=u-b,sl=x*7;if(n<.009)continue;
    tooth(T,x,u-.002,on(x,u)+.0085,min(.009+.007*h,n*.5),.0036+.0012*g,Math.PI,(h-.5)*.4);tooth(T,x+.004*(g-.5),b+.0035,on(x,b)+.0105,min(.008+.012*g*g*g,n*.5),.0032+.0014*h,0,-sl*.5+(g-.5)*.5)}
  M.head.add(new THREE.Mesh(merge(T),new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x1c1a14})));return M}
