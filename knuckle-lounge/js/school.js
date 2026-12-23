// Fern Hill School: a hallway with lockers, a classroom, a library, a canteen and a gym to climb around in.
import * as THREE from 'three';
import {builder,bakeMood,lamp,tex,grain,fabric,plaster,woodTex,planks,pic,sign} from './kit.js';
const H=4.2,X0=-16,X1=16,Z0=-10,Z1=14,T=0.2,WT=0.4,{boxes,box,run}=builder(H,1.2,'paint','cream');
// floors: hall, classroom and library, canteen, gym
box(X0-1,X1+1,-1,0,-2,2,'lino');box(X0-1,-3,-1,0,Z0-1,-2,'planks');box(-3,X1+1,-1,0,Z0-1,-2,'rug');box(X0-1,-4,-1,0,2,Z1+1,'check');box(-4,X1+1,-1,0,2,Z1+1,'court');box(X0-1,X1+1,H,H+1,Z0-1,Z1+1,'ceil');
const door=(a,w=1.8)=>({a,b:a+w,y1:2.6}),win=(a,w=2.4)=>({a,b:a+w,y0:1,y1:3.5});
const NW=[-15,-11.8,-8.6,-5.4+0.1,-1,3,7,11].map(a=>win(a,a>-6&&a<-5?1.9:2.4));
run('x',Z0-WT,Z0,X0-1,X1+1,NW);run('x',Z1,Z1+1,X0-1,X1+1);run('z',X0-1,X0,Z0,Z1);run('z',X1,X1+1,Z0,Z1);
run('x',-2-T,-2,X0,X1,[door(-14),door(-6.4),door(4.4)]);run('x',2,2+T,X0,X1,[door(-11),door(3,2.6)]);run('z',-3-T/2,-3+T/2,Z0,-2-T);run('z',-4-T/2,-4+T/2,2+T,Z1);
for(const w of NW){const m=(w.a+w.b)/2;box(m-0.04,m+0.04,w.y0,w.y1,Z0-0.24,Z0-0.16,'wood');box(w.a-0.1,w.b+0.1,w.y0-0.08,w.y0,Z0-0.1,Z0+0.14,'wood')}
// hallway: lockers and benches
for(const [a,b] of [[-11.4,-7.4],[-3.8,3.2],[8,12.6]])box(a,b,0,1.9,-2,-1.55,'locker');for(const [a,b] of [[-8.4,-4.6],[-2.4,1.6]])box(a,b,0,1.9,1.55,2,'locker');box(7,9.4,0.38,0.46,1.45,1.95,'wood');box(7.1,7.25,0,0.38,1.5,1.9,'wood');box(9.15,9.3,0,0.38,1.5,1.9,'wood');
// classroom: desks and stools facing the board on the west wall
for(const x of [-12.6,-10,-7.4])for(const z of [-8,-5.8,-3.9]){box(x-0.35,x+0.35,0.66,0.72,z-0.6,z+0.6,'desk');box(x-0.3,x+0.3,0,0.66,z-0.58,z-0.52,'metal');box(x-0.3,x+0.3,0,0.66,z+0.52,z+0.58,'metal');box(x+0.55,x+0.9,0,0.42,z-0.2,z+0.2,'blue')}
box(-15,-14.2,0,0.8,-7,-5.2,'wood');
// library: shelves to climb, a soft reading corner
for(const x of [0.4,3.4])box(x-0.25,x+0.25,0,2.2,-9.2,-4.6,'books');for(const z of [-8.4,-5.6])box(9.2,13.6,0,1.5,z-0.25,z+0.25,'books');box(X1-0.5,X1,0,2.6,-9.4,-2.8,'books');box(5.6,7.2,0,0.4,-9.2,-7.6,'coral');box(6.4,7.6,0,0.7,-5.4,-4.4,'blue');
// canteen: long tables and a counter
for(const z of [5.4,8.2]){box(-14.2,-7,0.68,0.76,z-0.45,z+0.45,'desk');for(const x of [-13.6,-10.6,-7.6])box(x-0.05,x+0.05,0,0.68,z-0.35,z+0.35,'metal');for(const s of [-1,1])box(-14,-7.2,0,0.4,z+s*0.8-0.14,z+s*0.8+0.14,'blue')}
box(-15.4,-6,0,1.05,11.6,12.3,'paint');box(-15.5,-5.9,1.05,1.12,11.5,12.4,'metal');
// gym: bleachers, wall bars, a vault stack, beams overhead
for(let i=0;i<4;i++)box(-1,9,0.45*i,0.45*(i+1),Z1-2.4+i*0.6,Z1,'bleach');for(let i=0;i<9;i++)box(X1-0.3,X1-0.22,0.35+i*0.36,0.41+i*0.36,8.4,13,'wood');for(const z of [8.4,10.7,12.94])box(X1-0.36,X1,0,3.5,z,z+0.08,'wood');
box(-3.2,-1.6,0,0.6,4,6,'coral');box(-3,-1.8,0.6,1.2,4.2,5.8,'blue');box(11.4,13,0,1.1,4,5.2,'coral');box(9.2,10.4,0,0.6,4,5.2,'blue');box(-3.8,X1,3.1,3.35,7.4,7.7,'wood');
const c=[1,0.97,0.9],P=(x,z,w=2.2,d=0.5)=>({x,y:H-0.06,z,w,d});
const LAMPS=[...[-12.5,-6.2,0,6.2,12.5].map(x=>P(x,0)),...[-12.5,-6.5].flatMap(x=>[P(x,-7.4),P(x,-4.4)]),...[0.8,6,11.5].map(x=>P(x,-6)),...[-12.5,-7.5].flatMap(x=>[P(x,5),P(x,10)]),...[-0.5,6,12.5].flatMap(x=>[P(x,5,2.6,1),P(x,10.4,2.6,1)])];
const place={id:'school',name:'School',bounds:{x0:X0,x1:X1,y0:0,y1:H,z0:Z0-WT,z1:Z1},boxes,texels:9,range:150,tile:{lino:2,planks:1.6,rug:2,check:2,court:3,ceil:1.2,paint:3,cream:3,locker:1.5,desk:1.2,metal:1,wood:1.2,books:1.1,blue:1,coral:1,bleach:1},
  albedo:{lino:[0.6,0.56,0.45],planks:[0.55,0.36,0.2],rug:[0.25,0.38,0.3],check:[0.6,0.55,0.5],court:[0.65,0.43,0.22],ceil:[0.8,0.8,0.76],paint:[0.25,0.45,0.58],cream:[0.85,0.78,0.6],locker:[0.8,0.5,0.2],books:[0.45,0.3,0.25]},
  spawn:{p:[-0.4,0.95,0.6],yaw:Math.PI/2},switch:{p:[-4.2,1.2,2-0.05],n:-1},glass:NW.map(w=>[[w.a,w.y0,Z0-1],[w.b,w.y1,Z0-0.12]]),
  doors:[{x:X1,z:0,n:[-1,0],to:'trail'},{x:X0,z:-0.95,n:[1,0],to:'lounge'},{x:X0,z:0.95,n:[1,0],to:'backrooms'}]};
const mood=(id,name,o)=>bakeMood(place,{id,name,...o,areas:[...LAMPS.map((A,i)=>lamp(A,o.lampOn(i)?o.lamp:0,o.lampC||c)),...NW.map(w=>({x:(w.a+w.b)/2,y:2.25,z:Z0-0.02,n:[0,0,1],u:[1,0,0],v:[0,1,0],w:w.b-w.a,d:2.5,I:o.win[0],c:o.win[1]}))]});
place.moods=[
  mood('noon','Noon',{lamp:5,lampOn:()=>true,win:[5,[0.85,0.94,1]],amb:0.12,ambC:[1,0.98,0.92],sun:[[0.35,-0.62,0.7],5,[1,0.94,0.82]],sky:[0x3f8fd8,0xd5ecf5,0x5d9a63]}),
  mood('dusk','After school',{lamp:4,lampOn:i=>i%3===0,lampC:[1,0.8,0.55],win:[3.4,[1,0.68,0.5]],amb:0.09,ambC:[1,0.82,0.78],sun:[[0.4,-0.34,0.85],7,[1,0.56,0.26]],decal:0.7,sky:[0x5a5aa6,0xffa566,0x54415f]}),
  mood('night','Night',{lamp:6,lampOn:i=>[1,4,6,11,13,17].includes(i),lampC:[0.65,0.85,1],win:[2.4,[0.35,0.5,1]],amb:0.05,ambC:[0.5,0.6,1],decal:0.4,night:true,sky:[0x070d26,0x27386e,0x0c1428]})];
place.textures=()=>({
  lino:tex(512,(g,s,r)=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#d9ceae':'#c4b892';g.fillRect(i*s/4,j*s/4,s/4,s/4)}grain(g,s,16000,['#a89a72','#efe6cc','#8fa3a0'],0.5)}),
  planks:planks(12,27,42,46),court:planks(18,30,52,54),rug:fabric('#4f8063','#35604a','#74a585'),
  check:tex(512,(g,s,r)=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#efe5cf':'#c4604e';g.fillRect(i*s/4,j*s/4,s/4,s/4)}grain(g,s,9000,['#8d4a3c','#fff6e2'],0.3)}),
  ceil:tex(512,(g,s,r)=>{g.fillStyle='#e8e6da';g.fillRect(0,0,s,s);grain(g,s,9000,['#b9b7a8','#cfcdbf'],0.7);g.strokeStyle='#bdbbad';g.lineWidth=8;g.strokeRect(0,0,s,s)}),
  paint:plaster('#5b95b4','#5189a8','#68a2c0'),cream:plaster('#f4e8c8','#eadcb8','#fbf2da'),
  locker:tex(768,(g,s,r)=>{for(let i=0;i<4;i++){const w=s/4,x=i*w;g.fillStyle=['#e39a3c','#dd9233'][i%2];g.fillRect(x,0,w,s);g.strokeStyle='#8c5416';g.lineWidth=5;g.strokeRect(x+4,0,w-8,s);g.fillStyle='#9a601c';for(let k=0;k<5;k++){g.fillRect(x+w*.28,s*.12+k*16,w*.44,6)}g.fillStyle='#e9e4d6';g.fillRect(x+w*.76,s*.5,10,56)}}),
  desk:woodTex('#d8a45f','#b27f40','#ecc286'),metal:tex(64,(g,s)=>{g.fillStyle='#7d8c96';g.fillRect(0,0,s,s);grain(g,s,300,['#64727c','#98a6af'],0.5)}),wood:woodTex(),bleach:woodTex('#c98d4d','#9d6731','#dcab70'),
  books:tex(1024,(g,s,r)=>{g.fillStyle='#6d4424';g.fillRect(0,0,s,s);const C=['#c4604e','#5b95b4','#e3a63a','#4f8063','#8d63bd','#efe5cf','#3a4a6b'];for(let j=0;j<3;j++){const y=j*s/3;g.fillStyle='#3c2412';g.fillRect(0,y+20,s,s/3-20);let x=6;while(x<s-30){const w=16+r()*26,h=(s/3-34)*(0.7+r()*0.3);g.fillStyle=C[Math.floor(r()*7)];g.fillRect(x,y+s/3-h,w-3,h);g.fillStyle='#ffffff66';g.fillRect(x+3,y+s/3-h*.8,w-9,8);x+=w}g.fillStyle='#a06a38';g.fillRect(0,y,s,20)}}),
  blue:fabric('#4b7fb0','#315f8c','#7ba8d0'),coral:fabric('#e07563','#b6513f','#f39c8b')});
place.extras=add=>{
  const flat=(t,w,h,p,ry,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,...o}));m.position.set(...p);m.rotation.y=ry;add(m,true);return m};
  flat(pic(1200,480,(g,w,h)=>{g.fillStyle='#8a5328';g.fillRect(0,0,w,h);g.fillStyle='#2f5f4c';g.fillRect(20,20,w-40,h-40);g.strokeStyle=g.fillStyle='#eef0dc';g.lineWidth=6;g.font='64px "Bagel Fat One",system-ui';g.fillText('How to climb',70,110);g.font='44px "Bagel Fat One",system-ui';['1. Hands down','2. Push','3. Do not look at the teacher'].forEach((t,i)=>g.fillText(t,70,190+i*70));
    g.beginPath();g.arc(960,170,52,0,7);g.moveTo(960,222);g.lineTo(960,340);g.moveTo(960,250);g.lineTo(860,360);g.moveTo(960,250);g.lineTo(1060,360);g.moveTo(960,340);g.lineTo(920,410);g.moveTo(960,340);g.lineTo(1000,410);g.stroke()}),5,2,[X0+0.03,2.15,-6],Math.PI/2);
  const s=sign('Fern Hill School',4.4,0.6,'#3a2350','#ffd27a');s.position.set(-0.2,3.3,1.97);s.rotation.y=Math.PI;add(s,true);
  for(const [t,p,ry] of [['Library',[5.3,2.95,-1.97],0],['Classroom',[-13.1,2.95,-1.97],0],['Canteen',[-10.1,2.95,1.97],Math.PI],['Gym',[4.3,2.95,1.97],Math.PI]]){const m=sign(t,1.5,0.34,'#fff4e0','#3a2350');m.position.set(...p);m.rotation.y=ry;add(m,true)}
  // court lines and hoops
  const court=flat(pic(1024,512,(g,w,h)=>{g.strokeStyle='#fff8e8';g.lineWidth=8;g.strokeRect(10,10,w-20,h-20);g.beginPath();g.moveTo(w/2,10);g.lineTo(w/2,h-10);g.moveTo(w/2+70,h/2);g.arc(w/2,h/2,70,0,7);g.stroke();for(const x of [10,w-10]){g.beginPath();g.arc(x,h/2,170,0,7);g.stroke()}}),14,7,[5.5,0.012,7.2],0,{transparent:true,opacity:0.75});court.rotation.set(-Math.PI/2,0,0);
  for(const [x,ry] of [[-3.86,Math.PI/2],[X1-0.4,-Math.PI/2]]){flat(pic(300,200,(g,w,h)=>{g.fillStyle='#fff8e8';g.fillRect(0,0,w,h);g.strokeStyle='#e0533d';g.lineWidth=12;g.strokeRect(6,6,w-12,h-12);g.strokeRect(100,80,100,80)}),1.5,1,[x,2.9,6.2],ry,{side:THREE.DoubleSide});const h=new THREE.Mesh(new THREE.TorusGeometry(0.25,0.018,8,28),new THREE.MeshBasicMaterial({color:0xe0533d}));h.rotation.x=Math.PI/2;h.position.set(x+Math.sign(ry)*0.32,2.62,6.2);add(h,true)}
};
export default place;
