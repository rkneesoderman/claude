// Fern Hill School: a hallway with lockers, a classroom, a library, a canteen and a gym to climb around in.
import * as THREE from 'three';
import {builder,bakeMood,lamp,tex,pic,sign} from './kit.js';import {surf} from './surfaces.js';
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
  albedo:{lino:[0.32,0.29,0.23],planks:[0.21,0.12,0.06],rug:[0.05,0.06,0.06],check:[0.24,0.24,0.21],court:[0.42,0.27,0.13],ceil:[0.65,0.64,0.58],paint:[0.13,0.19,0.23],cream:[0.6,0.55,0.42],locker:[0.1,0.13,0.14],books:[0.05,0.04,0.03],desk:[0.33,0.2,0.1],metal:[0.15,0.15,0.16],wood:[0.17,0.1,0.05],bleach:[0.22,0.13,0.06],blue:[0.02,0.03,0.05],coral:[0.09,0.02,0.015]},
  spawn:{p:[-0.4,0.95,0.6],yaw:Math.PI/2},switch:{p:[-4.2,1.2,2-0.05],n:-1},glass:NW.map(w=>[[w.a,w.y0,Z0-1],[w.b,w.y1,Z0-0.12]]),
  doors:[{x:X1,z:0,n:[-1,0],to:'trail'},{x:X0,z:-0.95,n:[1,0],to:'lounge'},{x:X0,z:0.95,n:[1,0],to:'backrooms'}]};
const mood=(id,name,o)=>bakeMood(place,{id,name,...o,areas:[...LAMPS.map((A,i)=>lamp(A,o.lampOn(i)?o.lamp:0,o.lampC||c)),...NW.map(w=>({x:(w.a+w.b)/2,y:2.25,z:Z0-0.02,n:[0,0,1],u:[1,0,0],v:[0,1,0],w:w.b-w.a,d:2.5,I:o.win[0],c:o.win[1]}))]});
place.moods=[
  mood('noon','Noon',{lamp:5,lampOn:()=>true,win:[5,[0.85,0.94,1]],amb:0.12,ambC:[1,0.98,0.92],sun:[[0.35,-0.62,0.7],5,[1,0.94,0.82]],sky:[0x4a7fb8,0xc6d6de,0x5b6f58]}),
  mood('dusk','After school',{lamp:4,lampOn:i=>i%3===0,lampC:[1,0.8,0.55],win:[3.4,[1,0.68,0.5]],amb:0.09,ambC:[1,0.82,0.78],sun:[[0.4,-0.34,0.85],7,[1,0.56,0.26]],decal:0.7,sky:[0x5c6a8e,0xe8b183,0x54415f]}),
  mood('night','Night',{lamp:6,lampOn:i=>[1,4,6,11,13,17].includes(i),lampC:[0.65,0.85,1],win:[2.4,[0.35,0.5,1]],amb:0.05,ambC:[0.5,0.6,1],decal:0.4,night:true,sky:[0x070d26,0x27386e,0x0c1428]})];
place.trims={paint:{c:'#35383a',h:0.12}};
const rm=(kind,x0,x1,z0,z1)=>({kind,min:[x0,0,z0],max:[x1,H,z1]});place.probes=[rm('lino',X0,X1,-2,2),rm('planks',X0,-3.1,Z0,-2.2),rm('rug',-2.9,X1,Z0,-2.2),rm('check',X0,-4.1,2.2,Z1),rm('court',-3.9,X1,2.2,Z1)];
place.textures=()=>({lino:surf('vinyl(uv,vec3(.62,.59,.52),vec3(.54,.52,.47))',1024,1),planks:surf('planks(uv,14.,2.,vec3(.38,.25,.15),vec3(.60,.43,.27),.6,.0012)'),court:surf('planks(uv,40.,3.,vec3(.62,.45,.28),vec3(.78,.61,.41),.85,.0005)',1024,1),rug:surf('carpet(uv,vec3(.52,.55,.55))'),
  check:surf('vinyl(uv,vec3(.66,.64,.58),vec3(.36,.38,.37))',1024,1),ceil:surf('acoustic(uv,vec3(.84,.83,.79))'),paint:surf('block(uv,vec3(.40,.485,.52))'),cream:surf('block(uv,vec3(.80,.77,.685))'),locker:surf('locker(uv,vec3(.36,.40,.42))'),
  desk:surf('wood(uv,vec3(.55,.40,.26),vec3(.72,.56,.39))',512,.6),metal:surf('metal(uv,vec3(.42,.43,.44))',256),wood:surf('wood(uv,vec3(.33,.21,.12),vec3(.56,.39,.24))'),bleach:surf('planks(uv,6.,1.,vec3(.42,.29,.17),vec3(.63,.46,.29),.5,.002)'),
  books:{map:tex(1024,(g,s,r)=>{g.fillStyle='#2a1c12';g.fillRect(0,0,s,s);const C=['#5b2a22','#2b3a49','#6a5630','#2f4236','#40304a','#9c927d','#1f2430','#74382a','#4c4a45'];for(let j=0;j<3;j++){const y=j*s/3;let x=4;while(x<s-26){const w=11+r()*22,h=(s/3-34)*(0.68+r()*0.32),q=g.createLinearGradient(x,0,x+w,0);g.fillStyle=C[Math.floor(r()*9)];g.fillRect(x,y+s/3-h,w-1,h);q.addColorStop(0,'rgba(0,0,0,.5)');q.addColorStop(.35,'rgba(255,255,255,.14)');q.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=q;g.fillRect(x,y+s/3-h,w-1,h);g.fillStyle='rgba(205,180,120,.5)';if(r()<.6){g.fillRect(x+2,y+s/3-h*.86,w-5,3);g.fillRect(x+2,y+s/3-h*.8,w-5,h*.12*r()+2);g.fillRect(x+2,y+s/3-h*.16,w-5,2)}x+=w}g.fillStyle='#5d4029';g.fillRect(0,y,s,18);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,y+18,s,14)}})},
  blue:surf('leather(uv,vec3(.25,.33,.46))'),coral:surf('leather(uv,vec3(.33,.11,.09))')});
place.extras=add=>{
  const flat=(t,w,h,p,ry,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,...o}));m.position.set(...p);m.rotation.y=ry;add(m,true);return m};
  flat(pic(1200,480,(g,w,h)=>{g.fillStyle='#5c4128';g.fillRect(0,0,w,h);g.fillStyle='#2b3c35';g.fillRect(20,20,w-40,h-40);for(let i=0;i<60;i++){g.fillStyle=`rgba(220,230,225,${.02+.02*(i%3)})`;g.beginPath();g.ellipse(100+i*157%(w-200),70+i*91%(h-140),130,26,i,0,7);g.fill()}g.strokeStyle=g.fillStyle='rgba(232,234,222,.85)';g.lineWidth=6;g.font='64px "Caveat",system-ui';g.fillText('How to climb',70,110);g.font='44px "Caveat",system-ui';['1. Hands down','2. Push','3. Do not look at the teacher'].forEach((t,i)=>g.fillText(t,70,190+i*70));
    g.beginPath();g.arc(960,170,52,0,7);g.moveTo(960,222);g.lineTo(960,340);g.moveTo(960,250);g.lineTo(860,360);g.moveTo(960,250);g.lineTo(1060,360);g.moveTo(960,340);g.lineTo(920,410);g.moveTo(960,340);g.lineTo(1000,410);g.stroke()}),5,2,[X0+0.03,2.15,-6],Math.PI/2);
  const s=sign('Fern Hill School',4.4,0.6,'','#2c3338');s.position.set(-0.2,3.3,1.97);s.rotation.y=Math.PI;add(s,true);
  for(const [t,p,ry] of [['Library',[5.3,2.95,-1.97],0],['Classroom',[-13.1,2.95,-1.97],0],['Canteen',[-10.1,2.95,1.97],Math.PI],['Gym',[4.3,2.95,1.97],Math.PI]]){const m=sign(t,1.5,0.34,'#2f3538','#dcd8cc');m.position.set(...p);m.rotation.y=ry;add(m,true)}
  // court lines and hoops
  const court=flat(pic(1024,512,(g,w,h)=>{g.strokeStyle='#fff8e8';g.lineWidth=5;g.strokeRect(10,10,w-20,h-20);g.beginPath();g.moveTo(w/2,10);g.lineTo(w/2,h-10);g.moveTo(w/2+70,h/2);g.arc(w/2,h/2,70,0,7);g.stroke();for(const x of [10,w-10]){g.beginPath();g.arc(x,h/2,170,0,7);g.stroke()}}),14,7,[5.5,0.012,7.2],0,{transparent:true,opacity:0.75});court.rotation.set(-Math.PI/2,0,0);
  for(const [x,ry] of [[-3.86,Math.PI/2],[X1-0.4,-Math.PI/2]]){flat(pic(300,200,(g,w,h)=>{g.fillStyle='#fff8e8';g.fillRect(0,0,w,h);g.strokeStyle='#8e3a2c';g.lineWidth=12;g.strokeRect(6,6,w-12,h-12);g.strokeRect(100,80,100,80)}),1.5,1,[x,2.9,6.2],ry,{side:THREE.DoubleSide});const h=new THREE.Mesh(new THREE.TorusGeometry(0.25,0.018,8,28),new THREE.MeshBasicMaterial({color:0xa8482f}));h.rotation.x=Math.PI/2;h.position.set(x+Math.sign(ry)*0.32,2.62,6.2);add(h,true)}
};
export default place;
