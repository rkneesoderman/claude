// Fern Hill School: two floors, 64 by 44 metres. A grand entrance hall with a staircase, a gym, a theatre and a library
// that are two floors high, a canteen, a lab, classrooms, and art, music and computer rooms upstairs.
import * as THREE from 'three';
import {bakeMood,lamp,tex,pic,sign} from './kit.js';import {surf} from './surfaces.js';
const X=32,Z=22,A=4.2,B=4.6,H=9,HZ=2.5,boxes=[],glass=[],WIN=[];   // A: ground floor ceiling, B: upper floor, H: roof, HZ: half the width of the corridors
const box=(x0,x1,y0,y1,z0,z1,kind)=>boxes.push({min:[x0,y0,z0],max:[x1,y1,z1],kind});
// a wall along x or z from a0 to a1. Holes are {a,b,y0,y1}. `up`: it also has painted lower boards on the upper floor
const wall=(axis,c0,c1,a0,a1,y0,y1,holes=[],up=true)=>{const cuts=[...new Set([a0,a1,...holes.flatMap(h=>[h.a,h.b])])].filter(v=>v>=a0&&v<=a1).sort((p,q)=>p-q),bands=[[0,1.2,'paint'],[1.2,up?B:H,'cream'],...(up?[[B,B+1.2,'paint'],[B+1.2,H,'cream']]:[])];
  for(let i=0;i<cuts.length-1;i++){const m=(cuts[i]+cuts[i+1])/2,hs=holes.filter(h=>h.a<m&&h.b>m).sort((p,q)=>p.y0-q.y0);let y=y0;const put=(p,q)=>{for(const [u,v,k] of bands){const s=Math.max(p,u),e=Math.min(q,v);if(e-s>1e-4)axis==='x'?box(cuts[i],cuts[i+1],s,e,c0,c1,k):box(c0,c1,s,e,cuts[i],cuts[i+1],k)}};
    for(const h of hs){put(y,h.y0);y=h.y1}put(y,y1)}};
const door=(a,w=2,up=0)=>({a,b:a+w,y0:up?B:0,y1:(up?B:0)+2.7}),gap=(a,b,y0,y1)=>({a,b,y0,y1});
const win=(side,a,w,y0,y1,k=1)=>{const h={a,b:a+w,y0,y1,side,k};WIN.push(h);const z=side*Z;glass.push(side<0?[[a,y0,z-1],[a+w,y1,z-0.12]]:[[a,y0,z+0.12],[a+w,y1,z+1]]);
  const o=side<0?[z-0.24,z-0.16]:[z+0.16,z+0.24],n=Math.max(1,Math.round(w/1.4)-1);for(let i=1;i<=n;i++){const m=a+w*i/(n+1);box(m-0.04,m+0.04,y0,y1,...o,'wood')}for(let y=y0+2.4;y<y1-0.8;y+=2.4)box(a,a+w,y-0.04,y+0.04,...o,'wood');box(a-0.1,a+w+0.1,y0-0.08,y0,side<0?z-0.1:z-0.14,side<0?z+0.14:z+0.1,'wood')};
const rail=(axis,c,a0,a1,y)=>{const b=(p,q,u,v,t)=>axis==='x'?box(p,q,u,v,c-t,c+t,'metal'):box(c-t,c+t,u,v,p,q,'metal');b(a0,a1,y+0.95,y+1.03,0.04);b(a0,a1,y+0.45,y+0.5,0.02);const n=Math.max(1,Math.round((a1-a0)/2.6));for(let i=0;i<=n;i++){const m=a0+0.04+(a1-a0-0.08)*i/n;b(m-0.03,m+0.03,y,y+0.95,0.03)}};
const deck=(x0,x1,z0,z1,kind)=>{box(x0,x1,A,A+0.2,z0,z1,'ceil');box(x0,x1,A+0.2,B,z0,z1,kind)};

// ---------- the shell ----------
for(const x of [-30,-26,-22])win(-1,x,2.6,1,7.6,2.6);win(-1,-11,6.4,0.7,8.3,5);win(-1,-3.2,6.4,0.7,8.3,5);win(-1,4.6,6.4,0.7,8.3,5);for(const x of [13.6,18.4,23.6,28.2]){win(-1,x,2.6,1,3.5);win(-1,x,2.6,B+1,B+3.6)}
for(const x of [9.6,15.2,20.8,26.4])win(1,x,4,5.8,8.2,2);for(const x of [-10.8,-6.2,-1,4])for(const y of [1,B+1])win(1,x,2.6,y,y+2.5);
wall('x',-Z-0.4,-Z,-X-1,X+1,0,H,WIN.filter(w=>w.side<0));wall('x',Z,Z+0.4,-X-1,X+1,0,H,WIN.filter(w=>w.side>0));wall('z',-X-1,-X,-Z,Z,0,H);wall('z',X,X+1,-Z,Z,0,H);
for(const [x0,x1,z0,z1,k] of [[-X-1,-12,-Z-1,-HZ,'rug'],[-12,12,-Z-1,-HZ,'stone'],[12,X+1,-Z-1,-HZ,'vinyl'],[-X-1,X+1,-HZ,HZ,'lino'],[-X-1,-12,HZ,Z+1,'carpet'],[-12,8,HZ,Z+1,'check'],[8,X+1,HZ,Z+1,'court']])box(x0,x1,-1,0,z0,z1,k);
box(-X-1,X+1,H,H+1,-Z-1,Z+1,'ceil');
deck(-X,X,-HZ,HZ,'lino2');deck(12,X,-Z,-HZ,'planks');deck(-12,8,HZ,Z,'planks');                              // corridor, east rooms, south rooms
deck(-12,12,-15,-12.5,'lino2');deck(-12,-9.8,-12.5,-HZ,'lino2');deck(9.8,12,-12.5,-HZ,'lino2');              // gallery round the entrance hall
deck(-17,-12,-Z,-HZ,'planks');deck(-X,-12,HZ,5.4,'planks');                                                  // library and theatre balconies
// inside walls
wall('x',-HZ-0.2,-HZ,-X,-12,0,H,[door(-27,2.4),door(-16,2.2),gap(-30,-18,B+0.9,B+3.4),door(-15.6,2,1)]);wall('x',-HZ-0.2,-HZ,12,X,0,H,[door(14),door(28),door(14.5,2,1),door(27.5,2,1)]);
wall('x',HZ,HZ+0.2,-X,8,0,H,[door(-23.4,2.6),door(-23.4,2.4,1),door(-9,2.6),door(3,2.6),door(-8.4,2,1),door(2,2,1)]);wall('x',HZ,HZ+0.2,8,X,0,H,[door(12,2.6),door(26,2.6),gap(10,30,B+0.9,B+3.4)]);
wall('z',-12.2,-12,-Z,-HZ,0,H,[door(-9.4,2.4),door(-10,2,1)]);wall('z',12,12.2,-Z,-HZ,0,H,[door(-18.6,2.2),door(-10,2,1)]);
wall('z',22,22.2,-12.5,-HZ,0,A);wall('x',-12.7,-12.5,12,X,0,A,[door(18.4),door(24)]);wall('z',22,22.2,-Z,-HZ,B,H,[door(-13,2,1)]);
wall('z',-12.2,-12,HZ,Z,0,H);wall('z',8,8.2,HZ,Z,0,H,[door(11,2.4),gap(6,18,B+0.9,B+3.4)]);wall('z',-2.1,-1.9,HZ,Z,B,H,[door(10,2,1)]);

// ---------- entrance hall ----------
const N=20,RISE=B/N;for(let i=0;i<N;i++)box(-2,2,Math.max(0,RISE*(i+1)-0.5),RISE*(i+1),-4.9-0.4*i,-4.5-0.4*i,'wood');for(const e of [-1,1])box(e>0?2:-2.12,e>0?2.12:-2,B-0.6,B+0.05,-12.5,-11.3,'metal');
rail('x',-HZ,-9.8,9.8,B);rail('x',-12.5,-9.8,-2.05,B);rail('x',-12.5,2.05,9.8,B);rail('x',-15,-11.95,11.95,B);rail('z',-9.8,-12.5,-HZ,B);rail('z',9.8,-12.5,-HZ,B);
for(const e of [-1,1]){[[0,0],[0.5,0.3],[-0.3,0.6],[0.4,-0.4],[-0.4,-0.1],[0.2,0.5]].forEach(([dx,dz],i)=>box(e*6.6+dx-0.7,e*6.6+dx+0.7,i*1.15,(i+1)*1.15,-18.4+dz-0.7,-18.4+dz+0.7,i%2?'blue':'coral'));box(e*4-0.9,e*4+0.9,0.38,0.46,-20.6,-20.1,'wood');for(const q of [-0.8,0.7])box(e*4+q,e*4+q+0.1,0,0.38,-20.55,-20.15,'metal')}
box(-6.4,6.4,6.9,7.15,-18.55,-18.25,'wood');box(-8.6,-5.4,0,1.05,-7.6,-6.9,'wood');box(-8.7,-5.3,1.05,1.12,-7.7,-6.8,'desk');for(const x of [-9.6,9.6])box(x-0.25,x+0.25,0,A,-12.9,-12.4,'cream');
// ---------- corridors ----------
for(const [a,b,s,y] of [[-24.2,-16.6,-1,0],[16.6,27.4,-1,0],[-20.2,-13,1,0],[-5.8,-1.2,1,0],[15.4,25.2,1,0],[17.2,26.6,-1,B],[-20.4,-12.6,1,B],[-5.6,-1.4,1,B]])box(a,b,y,y+1.9,s<0?-HZ:HZ-0.45,s<0?-HZ+0.45:HZ,'locker');
for(const x of [-30,30.2])for(const y of [0,B]){box(x-0.8,x+0.8,y+0.38,y+0.46,HZ-0.55,HZ-0.05,'wood');for(const q of [-0.7,0.6])box(x+q,x+q+0.1,y,y+0.38,HZ-0.5,HZ-0.1,'metal')}
// ---------- library ----------
for(const x of [-29,-25.5,-22,-18.8]){box(x-0.28,x+0.28,0,3.3,-19.6,-14.4,'books');box(x-0.28,x+0.28,0,2.2,-12.2,-7,'books')}box(-X,-X+0.45,0,6,-20.5,-4,'books');for(const z of [-20,-16.6,-13.2])box(-12.6,-12.2,B,B+2.4,z-1.4,z+1.4,'books');
rail('z',-17,-Z+0.1,-HZ-0.2,B);box(-16,-14.4,0,0.4,-20.8,-19.2,'coral');box(-15.6,-14.6,0,0.7,-17.8,-16.8,'blue');box(-16.2,-13.6,0.66,0.74,-13.4,-11.8,'desk');box(-15.2,-14.6,0,0.66,-12.8,-12.4,'metal');for(const y of [0.9,1.8,2.7,3.6])box(-17.3,-16.8,y,y+0.12,-5.2,-4,'wood');
// ---------- classrooms ----------
const desk=(x,z,y=0,seat='blue')=>{box(x-0.35,x+0.35,y+0.66,y+0.72,z-0.6,z+0.6,'desk');box(x-0.05,x+0.05,y,y+0.66,z-0.4,z+0.4,'metal');box(x+0.55,x+0.92,y,y+0.42,z-0.2,z+0.2,seat)};
for(const x0 of [12.2,22.2])for(const x of [3,5.2,7.4])for(const z of [-10.6,-8,-5.4])desk(x0+x,z);
// lab: long benches with sinks
for(const x of [15.5,20,24.5,29]){box(x-0.55,x+0.55,0,0.92,-20.4,-15.2,'cream');box(x-0.65,x+0.65,0.92,0.99,-20.5,-15.1,'metal');for(const z of [-19.4,-17.8,-16.2])box(x+0.95,x+1.3,0,0.6,z-0.18,z+0.18,'coral')}
// ---------- canteen ----------
for(const x of [-6.4,2.6])for(const z of [6.4,10,13.6]){box(x-3.2,x+3.2,0.68,0.76,z-0.45,z+0.45,'desk');for(const q of [-2.8,2.8])box(x+q-0.05,x+q+0.05,0,0.68,z-0.35,z+0.35,'metal');for(const s of [-1,1])box(x-3.1,x+3.1,0,0.4,z+s*0.82-0.14,z+s*0.82+0.14,'blue')}
box(-10.5,5.5,0,1.05,18.2,18.9,'paint');box(-10.6,5.6,1.05,1.12,18.1,19,'metal');box(-8,3,2.5,2.7,17.9,19.2,'metal');for(const x of [-8,2.8])box(x,x+0.2,1.12,2.5,18.4,18.6,'metal');
// ---------- gym ----------
for(let i=0;i<6;i++)box(10,30,0.42*i,0.42*(i+1),Z-3.9+i*0.65,Z,'bleach');for(let i=0;i<17;i++)box(X-0.3,X-0.22,0.35+i*0.36,0.41+i*0.36,3.6,9.6,'wood');for(const z of [3.6,5.6,7.6,9.52])box(X-0.36,X,0,6.4,z,z+0.08,'wood');
for(let i=0;i<20;i++){const y=0.6+i*0.38,z=11.4+((i*37)%50)/10;box(X-0.24,X,y,y+0.2,z,z+0.34,i%3?'coral':'blue')}
box(8.6,10.4,0,0.6,3.2,5.2,'coral');box(8.8,10.2,0.6,1.2,3.4,5,'blue');box(9,10,1.2,1.8,3.6,4.8,'coral');for(const x of [13,20,27])box(x-0.15,x+0.15,7.4,7.7,HZ+0.2,Z,'wood');box(8.2,X,7.1,7.4,8,8.3,'wood');box(8.2,X,7.1,7.4,14.6,14.9,'wood');
for(const x of [16.5,23.5]){box(x-0.6,x+0.6,4.4,5.6,10.9,12.1,'blue');box(x-0.03,x+0.03,5.6,H,11.47,11.53,'metal')}
// ---------- theatre ----------
box(-X,-26.4,0,1,5.4,Z,'planks');box(-26.4,-26,0,0.5,12,14.6,'wood');box(-26.7,-26.45,6.6,H,HZ+0.2,Z,'curtain');for(const [a,b] of [[5.4,7.4],[19.8,Z]])box(-26.75,-26.45,1,6.6,a,b,'curtain');box(-X,-X+0.2,1,8.6,6,21.4,'curtain');box(-30.6,-28.8,1,2.2,16.6,18.4,'wood');box(-30.2,-29.2,2.2,3.2,17,18,'wood');
for(let i=0;i<8;i++){const x=-22.4+1.25*i,y=0.32*i;if(i)box(x,x+1.25,0,y,6.4,Z,'carpet');for(const [a,b] of [[6.8,13],[14.6,21.6]]){box(x+0.4,x+0.95,y,y+0.42,a,b,'coral');box(x+0.95,x+1.07,y,y+0.88,a,b,'coral')}}
rail('x',5.4,-X,-12.2,B);
// ---------- upstairs ----------
for(const x of [14.6,17.4,20.2])for(const z of [-19,-15.4]){box(x-0.9,x+0.9,B+0.7,B+0.78,z-0.6,z+0.6,'desk');box(x-0.1,x+0.1,B,B+0.7,z-0.4,z+0.4,'metal')}for(const [x,z] of [[14,-7],[16.4,-6],[19,-7]]){box(x-0.05,x+0.05,B,B+1.7,z-0.05,z+0.05,'wood');box(x-0.5,x+0.5,B+0.8,B+1.6,z+0.05,z+0.1,'cream')}   // art
for(const x of [24.4,27,29.6])for(const z of [-19.4,-16.6,-10,-7])desk(x,z,B,'coral');                                                                  // classroom
for(const x of [-10.4,-7.2,-4])for(const z of [7,10.4,13.8,17.2]){desk(x,z,B);box(x-0.22,x-0.17,B+0.78,B+1.2,z-0.36,z+0.36,'metal')}                    // computers
for(let i=0;i<3;i++)box(-1.4+i*0.1,7.4,B+0.3*i,B+0.3*(i+1),17.4+i*1.4,Z,'planks');box(4.4,6.2,B,B+0.95,6,8.4,'locker');box(4.2,4.4,B+0.62,B+0.72,6,8.4,'cream');box(3.2,3.7,B,B+0.45,6.8,7.6,'coral');for(const x of [0,2.2])box(x,x+0.9,B,B+0.7,13,13.9,'blue');   // music

const c=[1,0.97,0.9],P=(x,z,y=A,k=1,w=2.2,d=0.5)=>({x,y:y-0.06,z,w,d,k}),row=(xs,zs,...r)=>xs.flatMap(x=>zs.map(z=>P(x,z,...r)));
const LAMPS=[...row([-28,-21,-14,-7,0,7,14,21,28],[0]),...row([-27,-19,-11,0,11,19,27],[0],H,1.3),...row([-26,-8,8],[-17,-7],H,3.2,3,1.2),...row([-20],[-17,-7],H,3.2,3,1.2),...row([-14.6],[-17,-7]),...row([-28,-19],[9,17],H,3.2,3,1.2),...row([13,20,27],[7.5,15],H,3.6,3,1.2),
  ...row([-7,3],[7,14]),...row([17,27],[-7.5]),...row([17,27],[-17.5]),...row([17,27],[-17,-7],H,1.4),...row([-7,3],[7,16],H,1.4)];
const place={id:'school',name:'School',bounds:{x0:-X,x1:X,y0:0,y1:H,z0:-Z-0.4,z1:Z+0.4},boxes,texels:8,atlas:[2048,2048],range:130,tile:{lino:2,lino2:2,vinyl:2,stone:2.4,planks:1.6,rug:2,carpet:2,check:2,court:3,ceil:1.2,paint:3,cream:3,locker:1.5,desk:1.2,metal:1,wood:1.2,books:1.1,blue:1,coral:1,bleach:1,curtain:1.6},
  albedo:{lino:[0.32,0.29,0.23],lino2:[0.32,0.29,0.23],vinyl:[0.3,0.3,0.28],stone:[0.4,0.38,0.34],planks:[0.21,0.12,0.06],rug:[0.05,0.06,0.06],carpet:[0.09,0.05,0.05],check:[0.24,0.24,0.21],court:[0.42,0.27,0.13],ceil:[0.65,0.64,0.58],paint:[0.13,0.19,0.23],cream:[0.6,0.55,0.42],locker:[0.1,0.13,0.14],books:[0.05,0.04,0.03],desk:[0.33,0.2,0.1],metal:[0.15,0.15,0.16],wood:[0.17,0.1,0.05],bleach:[0.22,0.13,0.06],blue:[0.02,0.03,0.05],coral:[0.09,0.02,0.015],curtain:[0.12,0.02,0.02]},
  spawn:{p:[0,0.95,1.4],yaw:0},switch:{p:[0.6,1.2,HZ-0.05],n:-1},glass,
  // what you walk on over the steps: one smooth slope through their front edges
  ramps:[{c:[0,2.3-0.1*Math.cos(0.5219),-8.1-0.1*Math.sin(0.5219)],size:[4,0.2,9.23],rot:[0.5219,0,0]}],
  doors:[{x:X,z:0,n:[-1,0],to:'trail'},{x:-X,z:-1.1,n:[1,0],to:'lounge'},{x:-X,z:1.1,n:[1,0],to:'backrooms'}]};
const mood=(id,name,o)=>bakeMood(place,{id,name,...o,areas:[...LAMPS.map((L,i)=>lamp(L,o.lampOn(i)?o.lamp*L.k:0,o.lampC||c)),...WIN.map(w=>({x:(w.a+w.b)/2,y:(w.y0+w.y1)/2,z:w.side*(Z+0.02),n:[0,0,-w.side],u:[1,0,0],v:[0,1,0],w:w.b-w.a,d:w.y1-w.y0,I:o.win[0]*w.k,c:o.win[1]}))]});
place.moods=[
  mood('noon','Noon',{lamp:5,lampOn:()=>true,win:[5,[0.85,0.94,1]],amb:0.13,ambC:[1,0.98,0.92],sun:[[0.35,-0.62,0.7],5,[1,0.94,0.82]],sky:[0x4a7fb8,0xc6d6de,0x5b6f58]}),
  mood('dusk','After school',{lamp:4,lampOn:i=>i%3===0,lampC:[1,0.8,0.55],win:[3.4,[1,0.68,0.5]],amb:0.1,ambC:[1,0.82,0.78],sun:[[0.4,-0.34,0.85],7,[1,0.56,0.26]],decal:0.7,sky:[0x5c6a8e,0xe8b183,0x54415f]}),
  mood('night','Night',{lamp:6,lampOn:i=>i%5===1||i===19||i===20,lampC:[0.65,0.85,1],win:[2.4,[0.35,0.5,1]],amb:0.06,ambC:[0.5,0.6,1],decal:0.4,night:true,sky:[0x070d26,0x27386e,0x0c1428]})];
place.trims={paint:{c:'#35383a',h:0.12}};
const rm=(kind,x0,x1,z0,z1,y0=0,y1=A)=>({kind,min:[x0,y0,z0],max:[x1,y1,z1]});
place.probes=[rm('stone',-12,12,-Z,-HZ,0,H),rm('lino',-X,X,-HZ,HZ),rm('lino2',-X,X,-HZ,HZ,B,H),rm('court',8.2,X,HZ,Z,0,H),rm('check',-12,8,HZ,Z),rm('vinyl',12.2,X,-Z,-12.7)];
place.textures=()=>{const lino=surf('vinyl(uv,vec3(.62,.59,.52),vec3(.54,.52,.47))',1024,1);return {lino,lino2:lino,vinyl:surf('vinyl(uv,vec3(.60,.62,.60),vec3(.56,.58,.56))',1024,1),stone:surf('terrazzo(uv)',1024,1.2),carpet:surf('carpet(uv,vec3(.42,.27,.27))',512),curtain:surf('curtain(uv,vec3(.42,.10,.09))',512,3),
  planks:surf('planks(uv,14.,2.,vec3(.38,.25,.15),vec3(.60,.43,.27),.6,.0012)'),court:surf('planks(uv,40.,3.,vec3(.62,.45,.28),vec3(.78,.61,.41),.85,.0005)',1024,1),rug:surf('carpet(uv,vec3(.52,.55,.55))'),
  check:surf('vinyl(uv,vec3(.66,.64,.58),vec3(.36,.38,.37))',1024,1),ceil:surf('acoustic(uv,vec3(.84,.83,.79))'),paint:surf('block(uv,vec3(.40,.485,.52))'),cream:surf('block(uv,vec3(.80,.77,.685))'),locker:surf('locker(uv,vec3(.36,.40,.42))'),
  desk:surf('wood(uv,vec3(.55,.40,.26),vec3(.72,.56,.39))',512,.6),metal:surf('metal(uv,vec3(.42,.43,.44))',256),wood:surf('wood(uv,vec3(.33,.21,.12),vec3(.56,.39,.24))'),bleach:surf('planks(uv,6.,1.,vec3(.42,.29,.17),vec3(.63,.46,.29),.5,.002)'),
  books:{map:tex(1024,(g,s,r)=>{g.fillStyle='#2a1c12';g.fillRect(0,0,s,s);const C=['#5b2a22','#2b3a49','#6a5630','#2f4236','#40304a','#9c927d','#1f2430','#74382a','#4c4a45'];for(let j=0;j<3;j++){const y=j*s/3;let x=4;while(x<s-26){const w=11+r()*22,h=(s/3-34)*(0.68+r()*0.32),q=g.createLinearGradient(x,0,x+w,0);g.fillStyle=C[Math.floor(r()*9)];g.fillRect(x,y+s/3-h,w-1,h);q.addColorStop(0,'rgba(0,0,0,.5)');q.addColorStop(.35,'rgba(255,255,255,.14)');q.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=q;g.fillRect(x,y+s/3-h,w-1,h);g.fillStyle='rgba(205,180,120,.5)';if(r()<.6){g.fillRect(x+2,y+s/3-h*.86,w-5,3);g.fillRect(x+2,y+s/3-h*.8,w-5,h*.12*r()+2);g.fillRect(x+2,y+s/3-h*.16,w-5,2)}x+=w}g.fillStyle='#5d4029';g.fillRect(0,y,s,18);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,y+18,s,14)}})},
  blue:surf('leather(uv,vec3(.25,.33,.46))'),coral:surf('leather(uv,vec3(.33,.11,.09))')}};
place.extras=add=>{
  const flat=(t,w,h,p,ry,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,...o}));m.position.set(...p);m.rotation.y=ry;add(m,true);return m};
  const board=pic(1200,480,(g,w,h)=>{g.fillStyle='#5c4128';g.fillRect(0,0,w,h);g.fillStyle='#2b3c35';g.fillRect(20,20,w-40,h-40);for(let i=0;i<60;i++){g.fillStyle=`rgba(220,230,225,${.02+.02*(i%3)})`;g.beginPath();g.ellipse(100+i*157%(w-200),70+i*91%(h-140),130,26,i,0,7);g.fill()}g.strokeStyle=g.fillStyle='rgba(232,234,222,.85)';g.lineWidth=6;g.font='64px "Caveat",system-ui';g.fillText('How to climb',70,110);g.font='44px "Caveat",system-ui';['1. Hands down','2. Push','3. Do not look at the teacher'].forEach((t,i)=>g.fillText(t,70,190+i*70));
    g.beginPath();g.arc(960,170,52,0,7);g.moveTo(960,222);g.lineTo(960,340);g.moveTo(960,250);g.lineTo(860,360);g.moveTo(960,250);g.lineTo(1060,360);g.moveTo(960,340);g.lineTo(920,410);g.moveTo(960,340);g.lineTo(1000,410);g.stroke()});
  for(const [x,y,z] of [[12.23,2.1,-7.6],[22.23,2.1,-7.6],[22.23,B+2.1,-17.6]])flat(board,4.6,1.84,[x,y,z],Math.PI/2);
  const s=sign('Fern Hill School',9,1.1,'','#2c3338');s.position.set(0,7.6,-HZ+0.02);s.position.z=HZ-0.03;s.rotation.y=Math.PI;add(s,true);const s2=sign('Fern Hill School',4.4,0.6,'','#2c3338');s2.position.set(-3.4,3.3,HZ-0.03);s2.rotation.y=Math.PI;add(s2,true);
  const N0=-HZ+0.03,S0=HZ-0.03;for(const [t,x,y,z] of [['Library',-25.8,0,N0],['Library',-14.9,0,N0],['Classroom 1',15,0,N0],['Classroom 2',29,0,N0],['Theatre',-22.1,0,S0],['Canteen',-7.7,0,S0],['Canteen',4.3,0,S0],['Gym',13.3,0,S0],['Gym',27.3,0,S0],['Library balcony',-14.6,B,N0],['Art',15.5,B,N0],['Classroom 3',28.5,B,N0],['Theatre balcony',-22.2,B,S0],['Computers',-7.4,B,S0],['Music',3,B,S0]]){const m=sign(t,t.length>11?2.2:1.7,0.34,'#2f3538','#dcd8cc');m.position.set(x,y+3,z);m.rotation.y=z>0?Math.PI:0;add(m,true)}
  for(const [t,x,z,ry] of [['Science lab',11.97,-17.5,-Math.PI/2],['Library',-11.97,-8.2,Math.PI/2]]){const m=sign(t,1.7,0.34,'#2f3538','#dcd8cc');m.position.set(x,3,z);m.rotation.y=ry;add(m,true)}
  // court lines and hoops
  const court=flat(pic(1024,512,(g,w,h)=>{g.strokeStyle='#fff8e8';g.lineWidth=5;g.strokeRect(10,10,w-20,h-20);g.beginPath();g.moveTo(w/2,10);g.lineTo(w/2,h-10);g.moveTo(w/2+70,h/2);g.arc(w/2,h/2,70,0,7);g.stroke();for(const x of [10,w-10]){g.beginPath();g.arc(x,h/2,170,0,7);g.stroke()}}),20,11,[20,0.012,10.8],0,{transparent:true,opacity:0.75});court.rotation.set(-Math.PI/2,0,0);
  for(const [x,ry] of [[8.24,Math.PI/2],[X-0.4,-Math.PI/2]]){flat(pic(300,200,(g,w,h)=>{g.fillStyle='#fff8e8';g.fillRect(0,0,w,h);g.strokeStyle='#8e3a2c';g.lineWidth=12;g.strokeRect(6,6,w-12,h-12);g.strokeRect(100,80,100,80)}),1.8,1.2,[x,3.3,10.8],ry,{side:THREE.DoubleSide});const h=new THREE.Mesh(new THREE.TorusGeometry(0.25,0.018,8,28),new THREE.MeshBasicMaterial({color:0xa8482f}));h.rotation.x=Math.PI/2;h.position.set(x+Math.sign(ry)*0.32,2.95,10.8);add(h,true)}
  // screens in the computer room
  const scr=pic(320,190,(g,w,h)=>{g.fillStyle='#16222c';g.fillRect(0,0,w,h);g.fillStyle='#8fb3c4';g.font='600 30px "Barlow Condensed",system-ui';g.fillText('Fern Hill School',24,50);g.fillStyle='#4d6b7a';for(let i=0;i<5;i++)g.fillRect(24,76+i*20,120+(i*67)%140,8)});for(const x of [-10.4,-7.2,-4])for(const z of [7,10.4,13.8,17.2])flat(scr,0.66,0.38,[x-0.165,B+0.99,z],Math.PI/2);
};
export default place;
