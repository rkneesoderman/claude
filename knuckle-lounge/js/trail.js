// The trail: open hills under a real sun. Terrain is one height function, used for both the picture and the physics.
import * as THREE from 'three';
import {addBox,addTris} from './locomotion.js';
import {rng,sign,norm} from './kit.js';
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export const pathX=z=>16*Math.sin(z*0.045)+6*Math.sin(z*0.1+1)-(16*Math.sin(2.34)+6*Math.sin(6.2))*sm(30,50,z);
const creek=x=>12+3*Math.sin(x*0.08);
export function height(x,z){const d=Math.abs(x-pathX(z)),side=sm(1.6,15,d);
  let h=9*(1-sm(-56,-8,z))+side*Math.max(0.15,1.7+1.2*Math.sin(x*0.09+z*0.05)+0.9*Math.sin(z*0.13-x*0.06)+0.4*Math.sin(x*0.31+1)*Math.sin(z*0.27))+15*sm(42,63,Math.abs(x))+9*sm(58,70,z)-13*(1-sm(-76,-65.5,z));
  const c=(z-creek(x))/3,g=Math.exp(-c*c);return h*(1-g)-1.3*g}
const TREE={x:pathX(30)+5.5,z:30},deckY=height(pathX(-62),-62)+0.12;
const pal=['#e0913a','#cf6f3c','#7fa04a','#5d8b4c','#e8b84a'];
export default {id:'trail',name:'Trail',outdoor:true,hf:height,spawn:{p:[pathX(52),height(pathX(52),52)+0.95,52],yaw:0},glass:[],boxes:[],
  doors:[[-3,'school'],[0,'lounge'],[3,'backrooms']].map(([dx,to])=>({x:dx,z:58.2,y:height(dx,58.2)-0.12,n:[0,-1],to,slab:true})),
  moods:[{id:'trail-noon',name:'Noon',sky:[0x3f8fd8,0xd8eef2,0x5f9a72],fog:[0xd8eef2,45,190],hemi:[0xcfe6ff,0x8a9a5e,2.1],sun:[[-0.55,-0.75,-0.3],0xfff0d2,3.4]},
    {id:'trail-dusk',name:'Golden hour',sky:[0x6a6bb0,0xffb070,0x6a5575],fog:[0xf3a878,35,170],hemi:[0xffc7b0,0x6e6a5e,1.5],sun:[[-0.85,-0.36,0.3],0xff9c4e,4.2]},
    {id:'trail-night',name:'Moonlight',night:true,sky:[0x070d26,0x2b3f78,0x101a30],fog:[0x22335f,25,140],hemi:[0x7f9be8,0x26304a,1.0],sun:[[0.5,-0.7,-0.35],0xa9c2ff,1.3]}],
  build(G,world){const r=rng(77),lam=(o={})=>new THREE.MeshLambertMaterial(o),put=(g,m,p,ry=0,rx=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;G.add(o);return o};
    // ground
    const n=170,g=new THREE.PlaneGeometry(150,156,n,n);g.rotateX(-Math.PI/2);const P=g.attributes.position,cs=new Float32Array(P.count*3),c=new THREE.Color(),A=k=>new THREE.Color(k),grass=A('#7fa24a'),deep=A('#5b8544'),dirt=A('#c99a62'),mud=A('#8a7452'),rock=A('#a08e80');
    for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),y=height(x,z);P.setY(i,y);const e=0.5,s=Math.hypot(height(x+e,z)-height(x-e,z),height(x,z+e)-height(x,z-e)),d=Math.abs(x-pathX(z));
      c.copy(grass).lerp(deep,0.5+0.5*Math.sin(x*0.21+Math.sin(z*0.17)*2)).lerp(dirt,1-sm(1,2.1,d+0.35*Math.sin(z*1.3))).lerp(rock,sm(0.75,1.2,s)).lerp(mud,1-sm(-0.5,0.05,y));c.multiplyScalar(0.93+r()*0.14);cs.set([c.r,c.g,c.b],i*3)}
    g.setAttribute('color',new THREE.BufferAttribute(cs,3));g.computeVertexNormals();const gm=new THREE.Mesh(g,lam({vertexColors:true}));gm.receiveShadow=true;G.add(gm);
    // creek
    const water=new THREE.Mesh(new THREE.PlaneGeometry(150,24),lam({color:0x4aa3b5,transparent:true,opacity:0.78,emissive:0x0d3038}));water.rotation.x=-Math.PI/2;water.position.set(0,-0.55,12);G.add(water);
    // wooden things: what you see is what you can stand on
    const wood=lam({color:0xb07a45}),dark=lam({color:0x7d532e});
    const plank=(p,s,ry=0,m=wood)=>{put(new THREE.BoxGeometry(...s),m,p,ry);addBox(world,p,s,[0,ry,0],{kind:'wood'})};
    {let zc=12;for(let k=0;k<8;k++)zc=creek(pathX(zc));const x=pathX(zc),a=Math.atan2(pathX(zc+5)-pathX(zc-5),10);for(let i=-14;i<=14;i++){const t=i*0.46;plank([x+Math.sin(a)*t,0.02+0.42*Math.cos(i/14*1.5),zc+Math.cos(a)*t],[2.6,0.14,0.44],a,i%2?wood:dark)}
      for(const s of [-1,1])for(let i=-2;i<=2;i++){const t=i*2.4,q=[x+Math.sin(a)*t+Math.cos(a)*s*1.25,0.75,zc+Math.cos(a)*t-Math.sin(a)*s*1.25];plank(q,[0.12,1.1,0.12],a,dark)}}
    // tree house
    {const T=TREE,y=height(T.x,T.z);put(new THREE.CylinderGeometry(0.5,0.8,7,14),dark,[T.x,y+3,T.z]);addBox(world,[T.x,y+3,T.z],[0.95,7,0.95],[0,0,0],{kind:'wood'});
      for(let i=0;i<7;i++){const a=i*0.95;plank([T.x+Math.cos(a)*1.15,y+0.5+i*0.52,T.z+Math.sin(a)*1.15],[1,0.12,0.8],-a)}
      const fy=y+4.2;for(const [dx,dz,w,d] of [[1.7,0,1.8,4.6],[-1.7,0,1.8,4.6],[0,1.4,1.6,1.8],[0,-1.4,1.6,1.8]])if(!(dx<0))plank([T.x+dx,fy,T.z+dz],[w,0.14,d]);
      for(const z of [-2.2,2.2])plank([T.x+1.6,fy+0.6,T.z+z],[2,0.1,0.1],0,dark);plank([T.x+2.55,fy+0.6,T.z],[0.1,0.1,4.5],0,dark);for(const z of [-2.2,2.2])plank([T.x+2.55,fy+0.3,T.z+z],[0.12,0.7,0.12],0,dark)}
    // lookout deck
    {const x=pathX(-62),y=deckY;for(let i=0;i<9;i++)plank([x,y,-58.6-i*0.62],[7,0.16,0.58],0,i%2?wood:dark);for(const [px,pz,w,d] of [[0,-64,7,0.12],[-3.45,-61.3,0.12,5.4],[3.45,-61.3,0.12,5.4]])plank([x+px,y+0.85,pz],[w,0.12,d]);for(const px of [-3.45,0,3.45])for(const pz of [-64,-58.8])if(px||pz<-60)plank([x+px,y+0.4,pz],[0.16,0.95,0.16],0,dark);plank([x-1.8,y+0.45,-62.6],[1.8,0.1,0.5]);plank([x-1.8,y+0.25,-62.6],[1.4,0.4,0.3],0,dark);
      const s=sign('You made it up',2.2,0.4,'#3a2350','#ffd27a');s.material.fog=false;s.position.set(x+1.6,y+1.35,-63.9);G.add(s);plank([x+1.6,y+0.9,-63.97],[0.1,1.3,0.06],0,dark)}
    // signposts at bends
    for(const [z,t] of [[45,'Lookout'],[23.5,'Creek'],[-20,'Keep going']]){const x=pathX(z)-2.1,y=height(x,z);plank([x,y+0.6,z],[0.12,1.5,0.12],0,dark);const s=sign(t,1.2,0.34,'#fff4e0','#3a2350');s.position.set(x,y+1.25,z+0.07);G.add(s)}
    // trees and rocks, kept clear of the trail
    const spots=[],free=(x,z,q)=>Math.abs(x-pathX(z))>q&&Math.abs(z-creek(x))>4&&Math.hypot(x-TREE.x,z-TREE.z)>5.5&&Math.hypot(x,z-56)>7&&!(z<-54&&Math.abs(x-pathX(-62))<8)&&!spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<3.2);
    for(let k=0;k<1500&&spots.length<210;k++){const x=(r()-0.5)*126,z=-68+r()*134;if(free(x,z,3.6))spots.push([x,z,0.8+r()*0.7,r()*6.3,Math.floor(r()*5)])}
    spots.push([TREE.x,TREE.z,2,0,2]);
    const blob=new THREE.IcosahedronGeometry(1,2);{const q=blob.attributes.position;for(let i=0;i<q.count;i++){const a=q.getX(i),b=q.getY(i),d=q.getZ(i),k=1+0.13*Math.sin(a*5+b*3)+0.1*Math.sin(d*6-b*4);q.setXYZ(i,a*k,b*k,d*k)}blob.computeVertexNormals()}
    const N=spots.length,trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17,0.3,1,9),dark,N),leaf=new THREE.InstancedMesh(blob,lam(),N*3),o=new THREE.Object3D();
    spots.forEach(([x,z,s,a,k],i)=>{const y=height(x,z),big=i===N-1,H=big?7.4:3.4*s;o.position.set(x,y+H/2-0.3,z);o.rotation.set(0,a,0);o.scale.set(big?0.01:s,H+0.6,big?0.01:s);o.updateMatrix();trunk.setMatrixAt(i,o.matrix);if(!big)addBox(world,[x,y+H/2,z],[0.4*s,H+0.6,0.4*s],[0,a,0],{kind:'wood'});
      for(let j=0;j<3;j++){const t=a+j*2.1,w=[1.55,1.25,1.05][j]*s;o.position.set(x+Math.cos(t)*0.75*s,y+H+[0.4,0.1,1.1][j]*s,z+Math.sin(t)*0.75*s);o.scale.set(w,w*0.82,w);o.updateMatrix();leaf.setMatrixAt(i*3+j,o.matrix);leaf.setColorAt(i*3+j,c.set(pal[k]).multiplyScalar(0.88+r()*0.24))}});
    for(const m of [trunk,leaf]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G.add(m)}
    const rv=[];for(let k=0,n=0;k<600&&n<46;k++){const x=(r()-0.5)*110,z=-62+r()*124,near=n<14;if(near?!(Math.abs(x-pathX(z))>3.9&&Math.abs(x-pathX(z))<6.5&&Math.hypot(x,z-56)>6&&Math.abs(z-12)>6&&z>-54):!free(x,z,5))continue;n++;const s=0.5+r()*(near?0.6:1.3),b=new THREE.IcosahedronGeometry(1,1),q=b.attributes.position,y=height(x,z),a=r()*6.3,ca=Math.cos(a),sa=Math.sin(a),k1=r()*6;
      for(let i=0;i<q.count;i++){const X=q.getX(i),Y=q.getY(i),Z=q.getZ(i),f=s*(1+0.2*Math.sin(X*3+k1)+0.15*Math.sin(Z*4-Y*2+k1));rv.push(x+(X*ca+Z*sa)*f*1.25,y+Y*f*0.85+s*0.2,z+(Z*ca-X*sa)*f)}}
    const rf=new Float32Array(rv),rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(rf,3));rg.computeVertexNormals();const rm=new THREE.Mesh(rg,lam({color:0xa89a92,flatShading:true}));rm.castShadow=rm.receiveShadow=true;G.add(rm);addTris(world,rf);
    // grass and flowers beside the path
    const bl=new THREE.BufferGeometry();{const v=[];for(let k=0;k<4;k++){const a=k*1.6,w=0.035,l=0.09;v.push(Math.cos(a)*w,0,Math.sin(a)*w,-Math.cos(a)*w,0,-Math.sin(a)*w,Math.sin(a)*l,0.26+0.05*k,Math.cos(a)*l)}bl.setAttribute('position',new THREE.Float32BufferAttribute(v,3));bl.setAttribute('normal',new THREE.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3))}
    const tuft=new THREE.InstancedMesh(bl,lam({side:THREE.DoubleSide}),5200),fl=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055,0),lam(),500);let i=0;
    const spot=()=>{for(;;){const z=-60+r()*124,x=pathX(z)+(r()<0.5?-1:1)*(1.7+r()*r()*13),y=height(x,z);if(y>-0.3&&!(Math.abs(z-14.6)<7&&Math.abs(x-pathX(z))<3)&&Math.hypot(x,z-57)>3&&!(z<-57&&Math.abs(x-pathX(-62))<4))return [x,y,z]}};
    for(;i<5200;i++){const p=spot(),s=0.7+r()*0.9;o.position.set(p[0],p[1]-0.02,p[2]);o.rotation.set(0,r()*6,0);o.scale.set(s,s,s);o.updateMatrix();tuft.setMatrixAt(i,o.matrix);tuft.setColorAt(i,c.set(r()<0.25?'#b5b04f':'#83aa4b').multiplyScalar(0.85+r()*0.3))}
    for(i=0;i<500;i++){const p=spot();o.position.set(p[0],p[1]+0.24,p[2]);o.scale.setScalar(0.8+r()*0.8);o.updateMatrix();fl.setMatrixAt(i,o.matrix);fl.setColorAt(i,c.set(['#ef7f6b','#ffd35c','#fff4e0','#a985d8'][i%4]))}
    for(const m of [tuft,fl]){m.receiveShadow=true;m.frustumCulled=false;G.add(m)}
    // lanterns that glow at night
    const glowT=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),q=x.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,190,100,.85)');q.addColorStop(0.3,'rgba(255,160,70,.3)');q.addColorStop(1,'rgba(255,150,60,0)');x.fillStyle=q;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(cv)})();
    const bulb=new THREE.MeshBasicMaterial({color:0xffc46b}),glow=new THREE.SpriteMaterial({map:glowT,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),pool=new THREE.MeshBasicMaterial({map:glowT,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0.55});this.night=[];
    for(let z=48,k=1;z>-58;z-=9.5,k++){if(Math.abs(z-14)<6.5)continue;const x=pathX(z)+(k%2?-1.9:1.9),y=height(x,z);plank([x,y+0.75,z],[0.1,1.7,0.1],0,dark);put(new THREE.BoxGeometry(0.2,0.26,0.2),bulb,[x,y+1.7,z]).castShadow=false;const s=new THREE.Sprite(glow);s.scale.setScalar(2.2);s.position.set(x,y+1.7,z);const pg=new THREE.PlaneGeometry(6,6,8,8);pg.rotateX(-Math.PI/2);const q=pg.attributes.position;for(let j=0;j<q.count;j++)q.setY(j,height(x+q.getX(j),z+q.getZ(j))-y+0.07);const m=new THREE.Mesh(pg,pool);m.position.set(x,y,z);G.add(s,m);this.night.push(s,m)}
    // edges of the world
    for(const [p,s] of [[[-60,10,0],[1,90,160]],[[60,10,0],[1,90,160]],[[0,10,67],[130,90,1]],[[0,10,-68],[130,90,1]]])addBox(world,p,s,[0,0,0],{kind:'edge'});
  },
  setMood(L){for(const o of this.night)o.visible=!!L.night},sunDir:L=>norm(L.sun[0])};
