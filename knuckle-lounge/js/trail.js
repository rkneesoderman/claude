// The trail: open hills under a real sun. Terrain is one height function, used for both the picture and the physics.
import * as THREE from 'three';
import {addBox,addTris} from './locomotion.js';
import {rng,sign,norm} from './kit.js';
import {clock,waterU,fallMaterial,foamMaterial,groundMaterial,rockMaterial,waterMaterial,cardMaterial,broadleaf,pine,bush,tuft,bark,timber} from './nature.js';
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export const pathX=z=>16*Math.sin(z*0.045)+6*Math.sin(z*0.1+1)-(16*Math.sin(2.34)+6*Math.sin(6.2))*sm(30,50,z);
const creek=x=>12+3*Math.sin(x*0.08);
// the falls: a cliff upstream of the bridge, a pool under it, a side path to the pool and one up to the top
const FX=-5.5,FZ=creek(FX),TOP=6.5,WY=TOP-0.55,SPUR=[[pathX(21),21,7,18.5],[7,18.5,0,17.5],[0,17.5,-6.3,FZ+5.2],[0,17.5,-3,25],[-3,25,-10,29],[-10,29,-17,24],[-17,24,-17,15.5]];
export const spur=(x,z)=>{let m=99;if(x<17&&z>5&&z<40)for(const [a,b,c,d] of SPUR){const u=c-a,v=d-b,t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));m=Math.min(m,Math.hypot(x-a-u*t,z-b-v*t))}return m};
const cliff=(x,z)=>{if(x>-7.5)return 0;const e=z-creek(x);return (1-sm(-10.5,-8,x))*(1-(e>0?sm(8,20,e):sm(8,15,-e)))};
export function height(x,z){const d=Math.min(Math.abs(x-pathX(z)),spur(x,z)*1.4),side=sm(1.6,15,d);
  let h=9*(1-sm(-56,-8,z))+side*Math.max(0.15,1.7+1.2*Math.sin(x*0.09+z*0.05)+0.9*Math.sin(z*0.13-x*0.06)+0.4*Math.sin(x*0.31+1)*Math.sin(z*0.27))+15*sm(42,63,Math.abs(x))+9*sm(58,70,z)-13*(1-sm(-76,-65.5,z));
  const c=(z-creek(x))/3,g=Math.exp(-c*c);h=h*(1-g)-1.3*g;const p=Math.exp(-((x-FX-1)**2+(z-FZ)**2)/17);return h*(1-p)-1.6*p+TOP*cliff(x,z)}
const TREE={x:pathX(30)+5.5,z:30},deckY=height(pathX(-62),-62)+0.12;
const pal=['#8fa05c','#7d9450','#a3a357','#6f8a4c','#b98f45'];
export default {id:'trail',name:'Trail',outdoor:true,hf:height,spawn:{p:[pathX(52),height(pathX(52),52)+0.95,52],yaw:0},glass:[],boxes:[],
  doors:[[-3,'school'],[0,'lounge'],[3,'backrooms']].map(([dx,to])=>({x:dx,z:58.2,y:height(dx,58.2)-0.12,n:[0,-1],to,slab:true})),
  moods:[{id:'trail-noon',name:'Noon',sky:[0x4a7fb8,0xc6d6de,0x5b6f58],fog:[0xb9c8cf,40,230],hemi:[0xc4d4e6,0x7d765e,2.0],sun:[[-0.55,-0.75,-0.3],0xfff1dc,3.9]},
    {id:'trail-dusk',name:'Golden hour',sky:[0x5c6a8e,0xe8b183,0x6b6258],fog:[0xd7a987,30,200],hemi:[0xc4b3b8,0x857662,2.9],sun:[[-0.85,-0.36,0.3],0xffa25c,4.4]},
    {id:'trail-night',name:'Moonlight',night:true,sky:[0x060a18,0x1d2a48,0x0c1220],fog:[0x16203a,20,150],hemi:[0x8299cc,0x39415a,2.0],sun:[[0.5,-0.7,-0.35],0xa9bfe8,1.9]}],
  build(G,world){const r=rng(77),put=(g,m,p,ry=0,rx=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;G.add(o);return o},o=new THREE.Object3D(),c=new THREE.Color();
    // ground
    const n=190,g=new THREE.PlaneGeometry(150,156,n,n);g.rotateX(-Math.PI/2);const P=g.attributes.position,cs=new Float32Array(P.count*3);
    for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),y=height(x,z);P.setY(i,y);const e=0.5,s=Math.hypot(height(x+e,z)-height(x-e,z),height(x,z+e)-height(x,z-e)),d=Math.min(Math.abs(x-pathX(z)),spur(x,z)+0.35),wet=Math.max(1-sm(-0.5,0.05,y),x<-10?(1-sm(WY,WY+0.5,y))*(1-sm(3,4.5,Math.abs(z-creek(x)))):0);
      cs.set([Math.max(1-sm(0.7,2.1,d),wet),sm(0.75,1.25,s),wet],i*3)}
    g.setAttribute('splat',new THREE.BufferAttribute(cs,3));g.computeVertexNormals();const gm=new THREE.Mesh(g,groundMaterial());gm.receiveShadow=true;G.add(gm);
    // creek
    const water=new THREE.Mesh(new THREE.PlaneGeometry(150,24),waterMaterial());water.rotation.x=-Math.PI/2;water.position.set(0,-0.55,12);G.add(water);
    // wooden things: what you see is what you can stand on
    const wood=timber('vec3(.36,.31,.26)','vec3(.56,.50,.43)'),dark=timber('vec3(.23,.19,.155)','vec3(.39,.33,.275)'),stock=new Map(),mx=new THREE.Vector3();this.slabMat=dark;
    // planks are joined into one mesh per kind of wood, with the grain running along each plank
    const plank=(p,s,ry=0,m=wood)=>{addBox(world,p,s,[0,ry,0],{kind:'wood'});const b=new THREE.BoxGeometry(...s).toNonIndexed(),q=b.attributes.position,N=b.attributes.normal,U=b.attributes.uv,ou=r(),ov=r();for(let i=0;i<q.count;i++){const v=[q.getX(i),q.getY(i),q.getZ(i)],k=[N.getX(i),N.getY(i),N.getZ(i)].findIndex(a=>Math.abs(a)>0.5);let [a,d]=[0,1,2].filter(j=>j!==k);if(s[d]>s[a])[a,d]=[d,a];U.setXY(i,ou+v[a]*0.5,ov+v[d]*0.9)}
      o.position.set(...p);o.rotation.set(0,ry,0);o.scale.setScalar(1);o.updateMatrix();b.applyMatrix4(o.matrix);if(!stock.has(m))stock.set(m,[]);stock.get(m).push(b)};
    {let zc=12;for(let k=0;k<8;k++)zc=creek(pathX(zc));const x=pathX(zc),a=Math.atan2(pathX(zc+5)-pathX(zc-5),10);for(let i=-14;i<=14;i++){const t=i*0.46;plank([x+Math.sin(a)*t,0.02+0.42*Math.cos(i/14*1.5),zc+Math.cos(a)*t],[2.6,0.14,0.44],a,i%2?wood:dark)}
      for(const s of [-1,1])for(let i=-2;i<=2;i++){const t=i*2.4,q=[x+Math.sin(a)*t+Math.cos(a)*s*1.25,0.75,zc+Math.cos(a)*t-Math.sin(a)*s*1.25];plank(q,[0.12,1.1,0.12],a,dark)}}
    const bk=bark();
    // tree house
    {const T=TREE,y=height(T.x,T.z);put(new THREE.CylinderGeometry(0.5,0.8,7,20),bk,[T.x,y+3,T.z]);addBox(world,[T.x,y+3,T.z],[0.95,7,0.95],[0,0,0],{kind:'wood'});
      for(let i=0;i<7;i++){const a=i*0.95;plank([T.x+Math.cos(a)*1.15,y+0.5+i*0.52,T.z+Math.sin(a)*1.15],[1,0.12,0.8],-a)}
      const fy=y+4.2;for(const [dx,dz,w,d] of [[1.7,0,1.8,4.6],[-1.7,0,1.8,4.6],[0,1.4,1.6,1.8],[0,-1.4,1.6,1.8]])if(!(dx<0))plank([T.x+dx,fy,T.z+dz],[w,0.14,d]);
      for(const z of [-2.2,2.2])plank([T.x+1.6,fy+0.6,T.z+z],[2,0.1,0.1],0,dark);plank([T.x+2.55,fy+0.6,T.z],[0.1,0.1,4.5],0,dark);for(const z of [-2.2,2.2])plank([T.x+2.55,fy+0.3,T.z+z],[0.12,0.7,0.12],0,dark)}
    // lookout deck
    {const x=pathX(-62),y=deckY;for(let i=0;i<9;i++)plank([x,y,-58.6-i*0.62],[7,0.16,0.58],0,i%2?wood:dark);for(const [px,pz,w,d] of [[0,-64,7,0.12],[-3.45,-61.3,0.12,5.4],[3.45,-61.3,0.12,5.4]])plank([x+px,y+0.85,pz],[w,0.12,d]);for(const px of [-3.45,0,3.45])for(const pz of [-64,-58.8])if(px||pz<-60)plank([x+px,y+0.4,pz],[0.16,0.95,0.16],0,dark);plank([x-1.8,y+0.45,-62.6],[1.8,0.1,0.5]);plank([x-1.8,y+0.25,-62.6],[1.4,0.4,0.3],0,dark);
      const s=sign('You made it up',2.2,0.4,'#2b2621','#ded5c0');s.material.fog=false;s.position.set(x+1.6,y+1.35,-63.9);G.add(s);plank([x+1.6,y+0.9,-63.97],[0.1,1.3,0.06],0,dark)}
    // signposts at bends
    for(const [z,t] of [[45,'Lookout'],[24.5,'← Waterfall'],[-20,'Keep going']]){const x=pathX(z)-2.1,y=height(x,z);plank([x,y+0.6,z],[0.12,1.5,0.12],0,dark);const s=sign(t,1.1,0.28,'','#e4dccb');plank([x,y+1.25,z+0.075],[1.25,0.3,0.04]);s.position.set(x,y+1.25,z+0.1);G.add(s)}
    // trees and rocks, kept clear of the trail
    const spots=[],free=(x,z,q)=>spur(x,z)>q-1&&Math.hypot(x-FX,z-FZ)>12&&Math.abs(x-pathX(z))>q&&Math.abs(z-creek(x))>4&&Math.hypot(x-TREE.x,z-TREE.z)>5.5&&Math.hypot(x,z-56)>7&&!(z<-54&&Math.abs(x-pathX(-62))<8)&&!spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<3.2);
    for(let k=0;k<1500&&spots.length<210;k++){const x=(r()-0.5)*126,z=-68+r()*134;if(free(x,z,3.6))spots.push([x,z,0.8+r()*0.7,r()*6.3,Math.floor(r()*5)])}
    spots.push([TREE.x,TREE.z,2,0,2]);
    const big=spots.pop(),sets=[broadleaf(11),broadleaf(29),broadleaf(47),pine(5)],leafM=cardMaterial('leaf'),needleM=cardMaterial('needle',.03),by=sets.map(()=>[]);
    spots.forEach(p=>{const k=Math.sin(p[0]*0.06+2)+Math.cos(p[1]*0.07)>0.75||p[4]===3?3:p[4]%3;by[k].push(p);const y=height(p[0],p[1]),s=p[2];addBox(world,[p[0],y+2.3*s,p[1]],[0.36*s,5*s,0.36*s],[0,p[3],0],{kind:'wood'})});
    by.push([big]);sets.push(broadleaf(83,170));
    const inst=(g,m,list,set,shadow=true)=>{const q=new THREE.InstancedMesh(g,m,list.length);list.forEach((p,i)=>{set(p,i);o.updateMatrix();q.setMatrixAt(i,o.matrix);q.setColorAt(i,c)});q.castShadow=shadow;q.receiveShadow=true;q.frustumCulled=false;G.add(q);return q};
    sets.forEach((T,k)=>{const at=([x,z,s,a])=>{const y=height(x,z);o.rotation.set(0,a,0);o.position.set(x,y,z);if(k===4){o.scale.set(1.5,1.5,1.5);o.position.y=y+0.9}else o.scale.set(s,s,s)};if(k<4)inst(T.wood,bk,by[k],p=>{at(p);c.setScalar(0.85+0.3*r())});
      inst(T.leaf,k===3?needleM:leafM,by[k],p=>{at(p);c.set(k===3?'#a9b795':pal[p[4]]).multiplyScalar(0.95+r()*0.35)})});
    // rocks: the rough shape is solid, the picture adds finer cracks
    const rv=[],vp=[];for(let k=0,n=0;k<600&&n<46;k++){const x=(r()-0.5)*110,z=-62+r()*124,near=n<14;if(near?!(Math.abs(x-pathX(z))>3.9&&Math.abs(x-pathX(z))<6.5&&Math.hypot(x,z-56)>6&&Math.abs(z-12)>6&&z>-54):!free(x,z,5))continue;n++;const s=0.5+r()*(near?0.6:1.3),y=height(x,z),a=r()*6.3,ca=Math.cos(a),sa=Math.sin(a),k1=r()*6;
      for(const [D,out] of [[2,rv],[5,vp]]){const q=new THREE.IcosahedronGeometry(1,D).attributes.position;for(let i=0;i<q.count;i++){const X=q.getX(i),Y=q.getY(i),Z=q.getZ(i),f=s*(1+0.2*Math.sin(X*3+k1)+0.15*Math.sin(Z*4-Y*2+k1)-0.16*Math.abs(Math.sin(X*2.3+Y*3.1+Z*1.7+k1*2))+(D>2?0.022*Math.sin(X*13+Y*9+k1)+0.02*Math.sin(Z*17-Y*11):0));out.push(x+(X*ca+Z*sa)*f*1.25,y+Y*f*0.85+s*0.2,z+(Z*ca-X*sa)*f)}}}
    // the falls: stacked rock either side, a lip the water runs over, and a ledge behind it
    const stone=(x,y,z,s,q,k1)=>{for(const [D,out] of [[2,rv],[5,vp]]){const P=new THREE.IcosahedronGeometry(1,D).attributes.position,ca=Math.cos(k1),sa=Math.sin(k1);for(let i=0;i<P.count;i++){const X=P.getX(i),Y=P.getY(i),Z=P.getZ(i),f=s*(1+0.13*Math.sin(X*3+k1)+0.1*Math.sin(Z*4-Y*2+k1)-0.12*Math.abs(Math.sin(X*2.3+Y*3.1+Z*1.7+k1*2))+(D>2?0.018*Math.sin(X*13+Y*9+k1)+0.016*Math.sin(Z*17-Y*11):0));out.push(x+(X*ca+Z*sa)*f*q[0],y+Y*f*q[1],z+(Z*ca-X*sa)*f*q[2])}}};
    for(const e of [-1,1])for(const [dx,y,dz,s] of [[-4.1,0.6,6.7,1.6],[-3.6,2.3,5.1,1.7],[-3.7,3.6,6.9,1.8],[-3.9,4.9,4.6,1.55],[-3.2,1.2,8.8,1.5],[-4.6,5.2,7.9,1.4]])stone(FX+dx+r()*0.3,y,FZ+e*dz,s,[0.95,0.85,1],r()*6);
    for(const [dx,dz,s] of [[4.6,-4.4,0.8],[6,4.6,0.7],[1.5,-6,1],[7.6,-3.6,0.55]])stone(FX+dx,-0.45,FZ+dz,s,[1.1,0.8,1],r()*6);
    const slab=(a,b,n,j)=>{const g=new THREE.BoxGeometry(b[0]-a[0],b[1]-a[1],b[2]-a[2],...n).toNonIndexed(),P=g.attributes.position;for(let i=0;i<P.count;i++){const X=P.getX(i)+(a[0]+b[0])/2,Y=P.getY(i)+(a[1]+b[1])/2,Z=P.getZ(i)+(a[2]+b[2])/2,w=j*(Math.sin(X*2.1+Z*1.7)+Math.sin(Z*3.3-Y*2.4+X)*0.6);const q=[X+w*(P.getX(i)>0?1:-1),Y+w*0.45,Z+w*(P.getZ(i)>0?1:-1)];rv.push(...q);vp.push(...q)}};
    slab([FX-5.6,WY-1.1,FZ-2.9],[FX+0.15,WY-0.12,FZ+2.9],[14,3,14],0.09);slab([FX-3.6,-1.6,FZ-5.6],[FX-0.6,-0.12,FZ+5.6],[7,3,22],0.07);slab([FX-2.4,-1.6,FZ+4.2],[FX+0.5,-0.36,FZ+6.8],[6,3,6],0.05);
    for(const e of [-1,1])slab([FX-4.8,WY-0.9,FZ+e*3.3-0.65],[FX+0.05,WY+0.3,FZ+e*3.3+0.65],[12,4,4],0.12);
    // stepping stones over the pool's outflow
    for(let i=0;i<5;i++)stone(FX+6.4+0.25*Math.sin(i*2),-0.62,FZ-3.3+i*1.65,0.72,[1,0.55,1],i*1.3);
    addTris(world,new Float32Array(rv));const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(vp,3));rg.computeVertexNormals();
    {const N=rg.attributes.normal,M=new Map(),key=i=>vp.slice(i*3,i*3+3).map(v=>v.toFixed(3)).join();for(let i=0;i<N.count;i++){const k=key(i),v=M.get(k)||[0,0,0];v[0]+=N.getX(i);v[1]+=N.getY(i);v[2]+=N.getZ(i);M.set(k,v)}for(let i=0;i<N.count;i++){const v=M.get(key(i)),l=Math.hypot(...v)||1;N.setXYZ(i,v[0]/l,v[1]/l,v[2]/l)}}
    const rm=new THREE.Mesh(rg,rockMaterial());rm.castShadow=rm.receiveShadow=true;G.add(rm);
    // water over the lip and down
    {const top=new THREE.PlaneGeometry(64,7.4,64,1);top.rotateX(-Math.PI/2);const q=top.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i)-41.8;q.setX(i,x);q.setZ(i,q.getZ(i)*(x<-13?1:0.72)+creek(x))}G.add(new THREE.Mesh(top,water.material).translateY(WY));
      const prof=[[-4.4,WY+0.02],[-2,WY+0.02],[-0.5,WY+0.01],[0.1,WY-0.04]];for(let i=1;i<=14;i++){const t=i/14*1.13;prof.push([0.1+0.75*t,WY-0.04-5.1*t*t])}
      for(let k=0;k<2;k++){const p=[],u=[],id=[],N=16;let l=0;prof.forEach(([x,y],j)=>{if(j)l+=Math.hypot(x-prof[j-1][0],y-prof[j-1][1]);for(let i=0;i<=N;i++){const a=i/N,b=(a-0.5)*(5-k*0.5);p.push(FX+x+k*0.16*Math.min(1,j/5)-(j>3?0.18*Math.cos(b*1.7+k):0),y+k*0.015,FZ+b*(j>3?0.94:1));u.push(a,l);if(i<N&&j<prof.length-1){const n=j*(N+1)+i;id.push(n,n+1,n+N+1,n+1,n+N+2,n+N+1)}}});
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(id);g.computeVertexNormals();const m=new THREE.Mesh(g,fallMaterial(k));m.renderOrder=3+k;G.add(m)}
      const fm=new THREE.Mesh(new THREE.PlaneGeometry(6.5,8.5),foamMaterial());fm.rotation.x=-Math.PI/2;fm.position.set(FX+1.5,-0.52,FZ);fm.renderOrder=2;G.add(fm);
      const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(0.5,'rgba(255,255,255,.16)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);const mt=new THREE.CanvasTexture(cv);
      this.mist=Array.from({length:16},(_,i)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:mt,transparent:true,depthWrite:false}));s.renderOrder=6;s.userData={o:i/16,z:FZ+(r()-0.5)*5,d:r()*2};G.add(s);return s})}
    // a log over the stream at the top, and a dry seat with a lantern behind the falls
    {const L=new THREE.CylinderGeometry(0.3,0.36,10,18);L.rotateX(Math.PI/2);const x=-17,z=creek(-17);put(L,bk,[x,TOP-0.2,z]);addBox(world,[x,TOP-0.2,z],[0.5,0.6,10],[0,0,0],{kind:'wood'});plank([FX-2.6,0.32,FZ],[0.42,0.09,1.8]);for(const e of [-0.7,0.7])plank([FX-2.6,0.08,FZ+e],[0.34,0.42,0.1],0,dark)}
    // fireflies, for the evening
    {const n=170,p=new Float32Array(n*3);for(let i=0;i<n;i++){const q=i<70?[FX+(r()-0.4)*22,FZ+(r()-0.5)*24]:(z=>[pathX(z)+(r()-0.5)*16,z])(-50+r()*100);p.set([q[0],Math.max(height(...q),-0.5)+0.4+r()*1.8,q[1]],i*3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
      const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'uniform float time;varying float b;void main(){float k=position.x*7.+position.z*3.;vec3 p=position+vec3(sin(time*.5+k),.5*sin(time*.7+k*2.),cos(time*.4+k))*.6;b=pow(max(0.,sin(time*1.1+k*5.)),3.);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(70./-q.z,2.,16.);}',fragmentShader:'varying float b;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.85,1.,.35)*b*pow(max(0.,1.-d),2.),1.);}'}));m.frustumCulled=false;G.add(m);this.flies=m}
    // undergrowth beside the path
    const spot=()=>{for(;;){let z=-60+r()*124,x=pathX(z)+(r()<0.5?-1:1)*(1.5+r()*r()*14);if(r()<0.2){x=-24+r()*34;z=2+r()*32}const y=height(x,z);if(spur(x,z)>1.1&&!(Math.abs(z-creek(x))<4.2&&x<-5)&&Math.abs(x-pathX(z))>1.4&&y>-0.3&&!(Math.abs(z-14.6)<7&&Math.abs(x-pathX(z))<3)&&Math.hypot(x,z-57)>3&&!(z<-57&&Math.abs(x-pathX(-62))<4))return [x,y,z]}},many=n=>Array.from({length:n},spot),sit=(p,s,dy=0.03)=>{o.position.set(p[0],p[1]-dy,p[2]);o.rotation.set(0,r()*6.3,0);o.scale.set(s,s*(0.8+r()*0.5),s)};
    this.grass=inst(tuft(0.58,0.46),cardMaterial('grass',.03),many(9500),p=>{sit(p,0.55+r()*0.85);c.set(r()<0.3?'#d6c6a0':'#bcc4a4').multiplyScalar(0.75+r()*0.4)},false);
    inst(tuft(0.4,0.42),cardMaterial('flower',.03),many(260),(p,i)=>{sit(p,0.7+r()*0.4);c.set(['#ffffff','#e6d3ff','#ffe9a8'][i%3])},false);
    inst(bush(9),leafM,many(400).filter(p=>Math.abs(p[0]-pathX(p[2]))>3.2).slice(0,120),p=>{sit(p,0.7+r()*0.8);c.set(pal[Math.floor(r()*4)]).multiplyScalar(0.75+r()*0.3)});
    // lanterns that glow at night
    const glowT=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),q=x.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,190,100,.85)');q.addColorStop(0.3,'rgba(255,160,70,.3)');q.addColorStop(1,'rgba(255,150,60,0)');x.fillStyle=q;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(cv)})();
    const bulb=this.bulb=new THREE.MeshBasicMaterial({color:0xffc46b}),iron=new THREE.MeshLambertMaterial({color:0x17181a}),glow=new THREE.SpriteMaterial({map:glowT,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),pool=new THREE.MeshBasicMaterial({map:glowT,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0.55});this.night=[];
    for(let z=48,k=1;z>-58;z-=9.5,k++){if(Math.abs(z-14)<6.5)continue;const x=pathX(z)+(k%2?-1.9:1.9),y=height(x,z);plank([x,y+0.75,z],[0.1,1.7,0.1],0,dark);put(new THREE.CylinderGeometry(0.06,0.06,0.2,12),bulb,[x,y+1.74,z]).castShadow=false;put(new THREE.ConeGeometry(0.15,0.1,4),iron,[x,y+1.9,z],0.785);put(new THREE.BoxGeometry(0.19,0.03,0.19),iron,[x,y+1.62,z]);for(const a of [-1,1])for(const b of [-1,1])put(new THREE.BoxGeometry(0.014,0.24,0.014),iron,[x+a*0.085,y+1.74,z+b*0.085]);const s=new THREE.Sprite(glow);s.scale.setScalar(2.2);s.position.set(x,y+1.7,z);const pg=new THREE.PlaneGeometry(6,6,8,8);pg.rotateX(-Math.PI/2);const q=pg.attributes.position;for(let j=0;j<q.count;j++)q.setY(j,height(x+q.getX(j),z+q.getZ(j))-y+0.07);const m=new THREE.Mesh(pg,pool);m.position.set(x,y,z);G.add(s,m);this.night.push(s,m)}
    for(const [m,l] of stock){const g=new THREE.BufferGeometry();for(const [k,z] of [['position',3],['normal',3],['uv',2]]){const a=new Float32Array(l.length*36*z);l.forEach((b,i)=>a.set(b.attributes[k].array,i*36*z));g.setAttribute(k,new THREE.BufferAttribute(a,z))}const q=new THREE.Mesh(g,m);q.castShadow=q.receiveShadow=true;G.add(q)}
    // edges of the world
    for(const [p,s] of [[[-60,10,0],[1,90,160]],[[60,10,0],[1,90,160]],[[0,10,67],[130,90,1]],[[0,10,-68],[130,90,1]]])addBox(world,p,s,[0,0,0],{kind:'edge'});
  },
  tick(t,vr){clock.value=t%3600;this.grass.count=vr?5000:9500;for(const s of this.mist){const u=s.userData,k=(t*0.16+u.o)%1;s.position.set(FX+1+u.d*0.6+k*2.2,-0.5+k*2.6,u.z);s.scale.setScalar(1.6+k*3);s.material.opacity=0.5*Math.sin(Math.PI*k)}},falls:[FX+1,0.5,FZ],setMood(L){this.flies.visible=L.id!=='trail-noon';for(const s of this.mist)s.material.color.set(L.night?0x56648a:L.id==='trail-dusk'?0xe9c3a4:0xe8eef0);for(const o of this.night)o.visible=!!L.night;this.bulb.color.set(L.night?0xffc46b:0xb9b3a4);waterU.skyA.value.set(L.sky[0]);waterU.skyB.value.set(L.sky[1])},sunDir:L=>norm(L.sun[0])};
