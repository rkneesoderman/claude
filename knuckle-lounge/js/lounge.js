// The lounge: one room made of boxes, and the three lighting moods it can be baked in.
import {builder,bakeMood,lamp} from './kit.js';import {surf} from './surfaces.js';
const X0=-8,X1=8,Z0=-6,Z1=6,H=4.6,WT=0.4;
const MIRROR={x0:-2.2,x1:2.2,y0:0.12,y1:2.6,z:Z0};
const WINDOWS=[-3.7,0,3.7].map(z=>({z0:z-1.05,z1:z+1.05,y0:0.7,y1:3.7}));
const SWITCH={p:[3.1,1.05,Z0+0.05],s:[0.34,0.34,0.1]};
const {boxes,box,wall}=builder(H,1.3,'boards','plaster');
box(X0-1,X1+1,-1,0,Z0-1,Z1+1,'floor');box(X0-1,X1+1,H,H+1,Z0-1,Z1+1,'ceiling');
wall(X0-1,X0,Z0-1,Z1+1);wall(X0,X1+1,Z1,Z1+1);
// north wall, with the mirror set into it (the mirror blocks light like a wall, but its face is not drawn)
wall(X0,MIRROR.x0,Z0-1,Z0);wall(MIRROR.x1,X1+1,Z0-1,Z0);wall(MIRROR.x0,MIRROR.x1,Z0-1,Z0,0,MIRROR.y0);wall(MIRROR.x0,MIRROR.x1,Z0-1,Z0,MIRROR.y1,H);
box(MIRROR.x0,MIRROR.x1,MIRROR.y0,MIRROR.y1,Z0-1,Z0,'mirror');
{const f=0.12,d=0.09,m=MIRROR;box(m.x0-f,m.x1+f,m.y1,m.y1+f,Z0,Z0+d,'wood');box(m.x0-f,m.x1+f,m.y0-f,m.y0,Z0,Z0+d,'wood');box(m.x0-f,m.x0,m.y0,m.y1,Z0,Z0+d,'wood');box(m.x1,m.x1+f,m.y0,m.y1,Z0,Z0+d,'wood')}
// east wall with three tall windows
{let z=Z0;for(const w of WINDOWS){wall(X1,X1+WT,z,w.z0);wall(X1,X1+WT,w.z0,w.z1,0,w.y0);wall(X1,X1+WT,w.z0,w.z1,w.y1,H);z=w.z1;
  const m=(w.z0+w.z1)/2;box(X1+0.16,X1+0.24,w.y0,w.y1,m-0.04,m+0.04,'wood');box(X1+0.16,X1+0.24,2.5,2.58,w.z0,w.z1,'wood');box(X1-0.12,X1+0.1,w.y0-0.08,w.y0,w.z0-0.1,w.z1+0.1,'wood')}
  wall(X1,X1+WT,z,Z1)}
// loft along the west wall, held up by two posts, with a rail
box(X0,-5.2,2.1,2.35,Z0,2.4,'wood');for(const z of [-2.6,2.0])box(-5.6,-5.2,0,2.1,z,z+0.4,'tiles');
box(-5.3,-5.2,2.35,2.95,-5.99,-0.6,'wood');
// steps up to it, soft blocks to climb and hop between
box(-7.9,-5.6,0,0.55,4.3,5.9,'mustard');box(-7.9,-6.3,0.55,1.1,4.5,5.9,'coral');box(-7.9,-6.6,0,1.65,2.4,3.7,'mustard');
box(-3.4,-2.2,0,0.8,3.2,4.4,'coral');box(-1.2,0.2,0,1.5,3.6,5.0,'mustard');box(1.6,2.8,0,0.6,3.4,4.6,'teal');box(4.6,6.2,0,0.45,-1.0,1.0,'coral');
// two pillars and a beam to swing over
for(const x of [-2.9,2.9])box(x-0.3,x+0.3,0,3.3,0.5,1.1,'tiles');box(-3.2,3.2,3.3,3.6,0.55,1.05,'wood');

const TILE={floor:2,ceiling:2,boards:0.8,plaster:3,wood:1.2,tiles:0.9,mustard:1,coral:1,teal:1};
const ALB={floor:[0.4,0.38,0.34],ceiling:[0.24,0.14,0.08],boards:[0.14,0.17,0.15],plaster:[0.7,0.65,0.56],wood:[0.17,0.09,0.05],tiles:[0.03,0.05,0.055],mustard:[0.22,0.1,0.035],coral:[0.14,0.03,0.02],teal:[0.03,0.045,0.043],mirror:[0.4,0.4,0.4]};
// ---------- lamps ----------
const PANELS=[-4,0,4].map(x=>({x,y:H-0.06,z:-1.6,w:0.5,d:3.4}));
const LOFT={x:-6.6,y:2.08,z:-2,w:0.18,d:5.5};
const SCONCES=[-4.6,0,4.6].map(x=>({x,y:2.5,z:Z1-0.08,n:[0,0,-1],u:[1,0,0],v:[0,1,0],w:0.5,d:0.8}));
const place={id:'lounge',name:'Lounge',bounds:{x0:X0,x1:X1+WT,y0:0,y1:H,z0:Z0,z1:Z1},boxes,texels:24,range:900,tile:TILE,albedo:ALB,mirror:MIRROR,switch:{p:SWITCH.p,n:1},
  spawn:{p:[0,0.95,-1.7],yaw:0},glass:WINDOWS.map(w=>[[8.12,w.y0,w.z0],[9,w.y1,w.z1]]),
  doors:[{x:-3.4,z:Z0,n:[0,1],to:'trail'},{x:4.5,z:Z0,n:[0,1],to:'school'},{x:6.4,z:Z0,n:[0,1],to:'backrooms'}]};
const mood=(id,name,o)=>bakeMood(place,{id,name,...o,night:id==='night',areas:[...PANELS.map(A=>lamp(A,...o.panel)),lamp(LOFT,...o.loft),...SCONCES.map((A,i)=>lamp(A,...o.sconce[i%o.sconce.length])),
  ...WINDOWS.map(w=>({x:X1+0.02,y:(w.y0+w.y1)/2,z:(w.z0+w.z1)/2,n:[-1,0,0],u:[0,0,1],v:[0,1,0],w:2.1,d:3,I:o.win[0],c:o.win[1]}))]});
place.moods=[
  mood('noon','Noon',{panel:[0.8,[1,0.95,0.85]],loft:[2.5,[1,0.85,0.65]],sconce:[[0,[1,1,1]]],win:[5,[0.8,0.92,1]],amb:0.1,ambC:[0.9,0.96,1],
    sun:[[-0.72,-0.6,-0.22],6,[1,0.94,0.82]],sky:[0x4a7fb8,0xc6d6de,0x5b6f58]}),
  mood('dusk','Golden hour',{panel:[0.6,[1,0.8,0.55]],loft:[10,[1,0.7,0.42]],sconce:[[9,[1,0.7,0.42]]],win:[2.6,[1,0.66,0.58]],amb:0.06,ambC:[1,0.8,0.85],
    sun:[[-0.92,-0.27,-0.16],7,[1,0.52,0.22]],sky:[0x5c6a8e,0xe8b183,0x54415f]}),
  mood('night','Night lamps',{panel:[0,[1,1,1]],loft:[13,[1,0.62,0.34]],sconce:[[26,[1,0.66,0.32]],[24,[1,0.72,0.42]],[26,[1,0.66,0.32]]],win:[2.2,[0.35,0.5,1]],amb:0.05,ambC:[0.55,0.6,1],
    sun:null,sky:[0x070d26,0x27386e,0x0c1428]}),
];


place.trims={boards:{c:'#e4dfd4',h:0.14}};place.probes=[{min:[X0,0,Z0],max:[X1,H,Z1]}];
place.textures=()=>({floor:surf('terrazzo(uv)',1024,1.2),ceiling:surf('planks(uv,12.,2.,vec3(.40,.27,.165),vec3(.63,.46,.30),.25,.002)'),boards:surf('beadboard(uv,vec3(.40,.44,.41))'),plaster:surf('plaster(uv,vec3(.86,.835,.78))',1024,.45),
  wood:surf('wood(uv,vec3(.30,.19,.11),vec3(.54,.37,.23))'),tiles:surf('gtile(uv,vec3(.17,.235,.25),4.)'),mustard:surf('leather(uv,vec3(.50,.335,.18))'),coral:surf('leather(uv,vec3(.40,.17,.12))'),teal:surf('leather(uv,vec3(.17,.22,.215))')});
export default place;
