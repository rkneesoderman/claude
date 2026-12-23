// The back rooms: a hushed maze of empty offices in faded green wallpaper. The layout is generated from a fixed seed.
import {builder,bakeMood,lamp,tex,grain,fabric,woodTex,rng} from './kit.js';
const N=9,C=4,H=2.9,R=N*C/2,T=0.2,{boxes,box}=builder(H,0,'paper','paper'),r=rng(4242),X=i=>-R+i*C;
box(-R-1,R+1,-1,0,-R-1,R+1,'carpet');box(-R-1,R+1,H,H+1,-R-1,R+1,'ceil');
box(-R-1,-R,0,H,-R-1,R+1,'paper');box(R,R+1,0,H,-R-1,R+1,'paper');box(-R,R,0,H,-R-1,-R,'paper');box(-R,R,0,H,R,R+1,'paper');
// h[i][j]: wall on row line i over column j; v[i][j]: wall on column line i over row j. 0 open, 1 wall, 2 doorway, 3 low wall to hop over
const h=[],v=[];for(let i=0;i<=N;i++){h.push(Array(N).fill(1));v.push(Array(N).fill(1))}
{const seen=new Set([0]),st=[[0,0]];while(st.length){const [x,z]=st.at(-1),o=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>x+a>=0&&z+b>=0&&x+a<N&&z+b<N&&!seen.has((x+a)*N+z+b));if(!o.length){st.pop();continue}
  const [a,b]=o[Math.floor(r()*o.length)],k=r()<0.45?0:r()<0.75?2:3;if(a)v[x+(a>0?1:0)][z]=k;else h[z+(b>0?1:0)][x]=k;seen.add((x+a)*N+z+b);st.push([x+a,z+b])}
  for(let i=1;i<N;i++)for(let j=0;j<N;j++){if(h[i][j]===1&&r()<0.42)h[i][j]=0;if(v[i][j]===1&&r()<0.42)v[i][j]=0}}
const M=(N-1)/2;for(const [i,j] of [[M,M],[M+1,M]]){h[i][j]=0}h[M-1][M]=1;v[M][M]=v[M+1][M]=0;   // an open start, with the way out on the wall ahead
const put=(flip,a,b,y0,y1,l)=>flip?box(l-T/2,l+T/2,y0,y1,a,b,'paper'):box(a,b,y0,y1,l-T/2,l+T/2,'paper');
[h,v].forEach((A,f)=>{for(let i=1;i<N;i++){let s=null;for(let j=0;j<=N;j++){const k=j<N?A[i][j]:0;if(k===1){s??=j;continue}if(s!==null){put(f,X(s),X(j),0,H,X(i));s=null}
  const m=X(j)+C/2;if(k===2){put(f,X(j),m-0.75,0,H,X(i));put(f,m+0.75,X(j+1),0,H,X(i));put(f,m-0.75,m+0.75,2.2,H,X(i))}else if(k===3){put(f,X(j),X(j+1),0,0.9,X(i))}}}});
for(let i=1;i<N;i++)for(let j=1;j<N;j++)if(!h[i][j-1]&&!h[i][j]&&!v[j][i-1]&&!v[j][i]&&r()<0.7)box(X(j)-0.35,X(j)+0.35,0,H,X(i)-0.35,X(i)+0.35,'paper');
// things people left behind
for(let k=0;k<11;k++){const x=X(Math.floor(r()*N))+1+r()*1.6,z=X(Math.floor(r()*N))+1+r()*1.6;if(Math.hypot(x,z)<4)continue;if(k%3){box(x-0.35,x+0.35,0,0.7,z-0.35,z+0.35,'crate');if(k%2)box(x-0.3,x+0.25,0.7,1.25,z-0.28,z+0.3,'crate')}else{box(x-0.7,x+0.7,0.7,0.76,z-0.35,z+0.35,'wood');box(x-0.68,x-0.62,0,0.7,z-0.33,z+0.33,'wood');box(x+0.62,x+0.68,0,0.7,z-0.33,z+0.33,'wood')}}
const LAMPS=[];for(let i=0;i<N;i++)for(let j=0;j<N;j++)LAMPS.push({x:X(i)+C/2,y:H-0.05,z:X(j)+C/2,w:1.2,d:0.6,q:r(),home:Math.abs(i-M)+Math.abs(j-M)<2});
const place={id:'backrooms',name:'Back rooms',bounds:{x0:-R,x1:R,y0:0,y1:H,z0:-R,z1:R},boxes,texels:8,tile:{carpet:2,ceil:1.2,paper:1,crate:0.7,wood:1.2},hum:true,
  albedo:{carpet:[0.36,0.27,0.22],ceil:[0.75,0.74,0.62],paper:[0.6,0.64,0.44],crate:[0.6,0.45,0.28],wood:[0.5,0.32,0.18]},
  spawn:{p:[0,0.95,0.6],yaw:0},switch:{p:[1.62,1.2,X(M-1)+T/2+0.05],n:1},glass:[],
  doors:[{x:-1.05,z:X(M-1)+T/2,n:[0,1],to:'lounge'},{x:0.6,z:X(M-1)+T/2,n:[0,1],to:'school'}]};
const mood=(id,name,on,I,o)=>bakeMood(place,{id,name,...o,areas:LAMPS.map(A=>lamp(A,A.home&&on>0.2||A.q<on?I:0,o.c))});
place.moods=[
  mood('on','Lights on',0.92,4.2,{c:[1,0.97,0.8],amb:0.1,ambC:[1,0.98,0.8],fog:[0x8b9068,8,34]}),
  mood('half','Half out',0.42,4.6,{c:[1,0.9,0.66],amb:0.04,ambC:[0.9,0.95,0.8],decal:0.7,fog:[0x33382a,5,26]}),
  mood('out','Nearly dark',0.16,5.5,{c:[1,0.42,0.3],amb:0.035,ambC:[0.5,0.62,0.7],decal:0.4,fog:[0x0d1210,3,20]})];
place.textures=()=>({
  paper:tex(512,(g,s,r)=>{g.fillStyle='#b9c293';g.fillRect(0,0,s,s);const n=4,w=s/n;for(let i=0;i<n;i++){g.fillStyle=i%2?'#b1bb89':'#c0c99b';g.fillRect(i*w,0,w,s);g.fillStyle='#97a46d';g.fillRect(i*w,0,3,s);for(let k=0;k<4;k++){const x=i*w+w/2,y=(k+(i%2)*.5+.25)*w;g.save();g.translate(x,y);for(const a of [-0.7,0,0.7]){g.save();g.rotate(a);g.beginPath();g.ellipse(0,-20,8,21,0,0,7);g.fillStyle='#93a26c';g.fill();g.restore()}g.restore()}}grain(g,s,6000,['#8d9766','#d3dab2'],0.35)}),
  carpet:tex(1024,(g,s,r)=>{g.fillStyle='#7c6253';g.fillRect(0,0,s,s);for(let i=0;i<40;i++){const x=s*(.15+r()*.7),y=s*(.15+r()*.7),q=20+r()*80,k=g.createRadialGradient(x,y,0,x,y,q);k.addColorStop(0,'rgba(50,36,30,.22)');k.addColorStop(1,'rgba(50,36,30,0)');g.fillStyle=k;g.fillRect(x-q,y-q,2*q,2*q)}grain(g,s,110000,['#594438','#967b6a','#6a5246'],0.55)}),
  ceil:tex(512,(g,s,r)=>{g.fillStyle='#d9d7bd';g.fillRect(0,0,s,s);grain(g,s,12000,['#a5a389','#c1bfa5'],0.7);g.strokeStyle='#a7a58b';g.lineWidth=9;g.strokeRect(0,0,s,s);g.beginPath();g.moveTo(s/2,0);g.lineTo(s/2,s);g.stroke()}),
  crate:tex(256,(g,s,r)=>{g.fillStyle='#bd9257';g.fillRect(0,0,s,s);grain(g,s,3000,['#9c7442','#d3aa70'],0.5);g.fillStyle='#e6d2a4';g.fillRect(s*.44,0,s*.12,s);g.strokeStyle='#8c6536';g.lineWidth=6;g.strokeRect(0,0,s,s)}),wood:woodTex('#8f6b48','#6b4c2f','#a88560')});
export default place;
