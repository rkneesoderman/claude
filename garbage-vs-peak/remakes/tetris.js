/* Tetris rules, computer player and drawing, shared by the three Tetris remakes. */
const TC=['#22d8f0','#ffd92e','#b455f5','#3f7bff','#ff9a2b','#4ade5b','#ff4358','#77808c'];
const TS=[['....','####','....','....'],['##','##'],['.#.','###','...'],['#..','###','...'],['..#','###','...'],['.##','##.','...'],['##.','.##','...']].map(s=>{let m=s.map(r=>[...r].map(c=>+(c==='#')));const out=[];for(let r=0;r<4;r++){const cells=[];m.forEach((q,y)=>q.forEach((v,x)=>{if(v)cells.push([x,y])}));out.push(cells);m=m[0].map((_,i)=>m.map(q=>q[i]).reverse())}return out});
const ROWS=22,FULL=1023,pop=n=>{let c=0;while(n){n&=n-1;c++}return c};
// every distinct landing shape as row bitmasks, for the computer player
const TM=TS.map(rs=>{const seen=new Set();return rs.flatMap((cells,r)=>{const x0=Math.min(...cells.map(c=>c[0])),y0=Math.min(...cells.map(c=>c[1])),h=Math.max(...cells.map(c=>c[1]))-y0+1,w=Math.max(...cells.map(c=>c[0]))-x0+1,rows=Array(h).fill(0);cells.forEach(([x,y])=>rows[y-y0]|=1<<(x-x0));const k=rows.join();if(seen.has(k))return[];seen.add(k);return[{r,x0,y0,h,w,rows}]})});
const SCORE={
  // El-Tetris features (Islam El-Ashi's published weights)
  deep(b,land,full){let rt=0,ct=0,holes=0,wells=0,above=0;for(let y=0;y<ROWS;y++){const e=b[y]<<1|1|2048;rt+=pop((e^e>>1)&2047);ct+=pop(b[y]^(y<ROWS-1?b[y+1]:FULL));above|=b[y];if(y<ROWS-1)holes+=pop(above&~b[y+1]&FULL)}for(let x=0;x<10;x++){let d=0;for(let y=0;y<ROWS;y++){const l=x?b[y]>>x-1&1:1,r=x<9?b[y]>>x+1&1:1;if(!(b[y]>>x&1)&&l&&r)wells+=++d;else d=0}}return -4.500158825*land+3.41812681*full-3.217888287*rt-9.348695305*ct-7.899265427*holes-3.385597225*wells},
  // the weights the original page used
  old(b,land,full){let agg=0,holes=0,bump=0,prev=-1;for(let x=0;x<10;x++){let h=0;for(let y=0;y<ROWS;y++)if(b[y]>>x&1)h||=ROWS-y;else if(h)holes++;agg+=h;if(prev>=0)bump+=Math.abs(h-prev);prev=h}return -.51*agg+.76*full-.357*holes-.184*bump}};
function options(b,k,kind){const out=[];for(const s of TM[k])for(let x=0;x<=10-s.w;x++){const hit=y=>{for(let i=0;i<s.h;i++)if(y+i>=ROWS||b[y+i]&s.rows[i]<<x)return true;return false};if(hit(0))continue;let y=0;while(!hit(y+1))y++;let n=b.slice(),full=0;s.rows.forEach((m,i)=>n[y+i]|=m<<x);n=n.filter(r=>r!==FULL);full=ROWS-n.length;while(n.length<ROWS)n.unshift(0);out.push({r:s.r,x:x-s.x0,y:y-s.y0,b:n,full,score:SCORE[kind](n,ROWS-y-s.h+(s.h-1)/2,full)})}return out}
function think(b,k,next,kind){const a=options(b,k,kind);if(next!=null){a.sort((p,q)=>q.score-p.score);a.length=Math.min(a.length,10);for(const o of a){let m=-1e9;for(const q of options(o.b,next,kind))m=Math.max(m,q.score);o.total=o.score+m}a.sort((p,q)=>q.total-p.total)}else a.sort((p,q)=>q.score-p.score);return a}
class Tetris{
  constructor(o={}){this.o=o;this.rand=o.rand||Math.random;this.reset()}
  reset(){this.g=Array.from({length:ROWS},()=>Array(10).fill(0));this.q=[];this.lines=this.score=this.pieces=this.tetrises=0;this.combo=-1;this.over=false;this.held=null;this.clearing=null;this.flash=[];this.spawn()}
  refill(){while(this.q.length<7){const b=[0,1,2,3,4,5,6];for(let i=6;i;i--){const j=this.rand()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]]}this.q.push(...b)}}
  spawn(k){if(k==null){this.refill();k=this.q.shift();this.refill();this.swapped=false}this.p={k,r:0,x:k===1?4:3,y:k===0?0:0};this.show={x:this.p.x,y:this.p.y};this.fall=this.lockT=0;this.plan=null;if(!this.fits(this.p)){this.over=true;this.o.onOver?.(this)}}
  cells(p=this.p){return TS[p.k][p.r].map(([x,y])=>[x+p.x,y+p.y])}
  fits(p){return this.cells(p).every(([x,y])=>x>=0&&x<10&&y<ROWS&&(y<0||!this.g[y][x]))}
  try(d){const n={...this.p,...d};if(this.over||this.clearing||!this.fits(n))return false;this.p=n;this.lockT=0;return true}
  move(d){return this.try({x:this.p.x+d})&&(this.o.sfx?.('move'),true)}
  turn(d){const r=(this.p.r+d+4)%4;for(const[x,y]of[[0,0],[-1,0],[1,0],[0,-1],[-1,-1],[1,-1],[-2,0],[2,0],[0,-2]])if(this.try({r,x:this.p.x+x,y:this.p.y+y})){this.o.sfx?.('turn');return true}return false}
  soft(){if(this.try({y:this.p.y+1})){this.score++;this.fall=0;return true}return false}
  ghostY(){const q={...this.p};while(this.fits({...q,y:q.y+1}))q.y++;return q.y}
  hard(){if(this.over||this.clearing)return;const y=this.ghostY();this.score+=(y-this.p.y)*2;this.p.y=y;this.lock(true)}
  hold(){if(this.swapped||this.over||this.clearing)return;const h=this.held;this.held=this.p.k;this.spawn(h);this.swapped=true;this.o.sfx?.('hold')}
  lock(hard){const c=this.cells();c.forEach(([x,y])=>{if(y>=0)this.g[y][x]=this.p.k+1});this.pieces++;this.flash=c.map(([x,y])=>({x,y,l:1}));this.o.onLock?.(c,this.p.k,hard);
    const full=[];this.g.forEach((r,y)=>{if(r.every(Boolean))full.push(y)});if(full.length){this.combo++;this.score+=[0,100,300,500,800][full.length]*this.level+50*this.combo*this.level;if(full.length===4)this.tetrises++;this.clearing={rows:full,t:0};this.o.onClear?.(full,this)}else{this.combo=-1;this.spawn()}}
  junk(h){if(this.g[0].some(Boolean)||this.over)return;this.g.shift();const r=Array(10).fill(8);r[h]=0;this.g.push(r);this.plan=null;if(this.p&&!this.fits(this.p))this.p.y=Math.max(0,this.p.y-1)}
  get level(){return 1+(this.lines/10|0)}
  finish(){for(const y of this.clearing.rows){this.g.splice(y,1);this.g.unshift(Array(10).fill(0))}this.lines+=this.clearing.rows.length;this.clearing=null;this.spawn()}
  gravity(dt,speed){if(this.fits({...this.p,y:this.p.y+1})){this.fall+=dt*speed;while(this.fall>=1&&this.fits({...this.p,y:this.p.y+1})){this.fall--;this.p.y++}}else if((this.lockT+=dt)>.5)this.lock()}
  bits(){return this.g.map(r=>r.reduce((a,v,x)=>a|(v?1<<x:0),0))}
  /* pps = pieces a second */
  auto(dt,pps,kind='deep',look=true){if(this.over)return;this.aT=(this.aT||0)+dt*pps*9;let guard=0;while(this.aT>=1&&guard++<400){if(this.over)break;if(this.clearing){if(pps>5)this.finish();else break;continue}this.aT--;if(!this.plan){const a=think(this.bits(),this.p.k,look?this.q[0]:null,kind);if(!a.length){this.over=true;this.o.onOver?.(this);break}this.ideas=a;this.plan=a[0];continue}const t=this.plan;if(this.p.r!==t.r){this.p.r=(this.p.r+1)%4;if(!this.fits(this.p)){this.p.r=t.r;this.p.x=t.x;}}else if(this.p.x!==t.x)this.p.x+=Math.sign(t.x-this.p.x);else{this.hard()}}}
  tick(dt,speed=1){if(this.clearing&&(this.clearing.t+=dt*speed)>.32)this.finish();this.flash=this.flash.filter(f=>(f.l-=dt*4)>0);const k=1-Math.exp(-dt*32);this.show.x=lerp(this.show.x,this.p.x,k);this.show.y=lerp(this.show.y,this.p.y,k)}
}
const blockCache={};
function block(g,x,y,s,k,a=1){const id=k+'_'+Math.round(s*2);let c=blockCache[id];if(!c){c=document.createElement('canvas');const n=Math.ceil(s*2);c.width=c.height=n;const q=c.getContext('2d'),col=TC[k];rr(q,1,1,n-2,n-2,n*.16,col);rr(q,1,1,n-2,n-2,n*.16,grad(q,0,0,0,n,'#fff9','#fff1','#0000','#0006'));rr(q,n*.16,n*.16,n*.68,n*.68,n*.1,col);rr(q,n*.16,n*.16,n*.68,n*.68,n*.1,grad(q,0,n*.16,0,n*.84,'#fff6','#fff1','#0002'));rr(q,n*.16,n*.1,n*.68,n*.2,n*.1,'#ffffff59');blockCache[id]=c}const o=g.globalAlpha;g.globalAlpha=o*a;g.drawImage(c,x,y,s,s);g.globalAlpha=o}
function well(g,T,x,y,s,{ghost=true}={}){
  const W=s*10,H=s*20;rr(g,x-8,y-8,W+16,H+16,12,'#ffffff1c');rr(g,x-3,y-3,W+6,H+6,6,'#05070f');g.save();g.beginPath();g.rect(x,y,W,H);g.clip();
  g.fillStyle='#ffffff09';for(let i=0;i<10;i+=2)g.fillRect(x+i*s,y,s,H);g.strokeStyle='#ffffff0c';g.lineWidth=1;g.beginPath();for(let j=1;j<20;j++){g.moveTo(x,y+j*s);g.lineTo(x+W,y+j*s)}g.stroke();
  const cl=T.clearing;T.g.forEach((r,j)=>{const f=cl&&cl.rows.includes(j)?cl.t/.32:0;r.forEach((v,i)=>{if(!v)return;const px=x+i*s,py=y+(j-2)*s;if(f){const d=clamp(f*1.7-Math.abs(i-4.5)*.12,0,1);block(g,px+s*d/2,py+s*d/2,s*(1-d)||.1,v-1);g.globalAlpha=(1-f)*.9;g.fillStyle='#fff';g.fillRect(px,py,s,s);g.globalAlpha=1}else block(g,px,py,s,v-1,T.over?.35:1)})});
  if(!T.over&&!cl){const gy=T.ghostY();if(ghost)for(const[a,b]of T.cells({...T.p,y:gy})){rr(g,x+a*s+2,y+(b-2)*s+2,s-4,s-4,s*.16,TC[T.p.k]+'30');g.strokeStyle=TC[T.p.k]+'cc';g.lineWidth=1.5;g.stroke()}
    for(const[a,b]of TS[T.p.k][T.p.r])block(g,x+(a+T.show.x)*s,y+(b+T.show.y-2)*s,s,T.p.k)}
  for(const f of T.flash){g.globalAlpha=f.l*.7;g.fillStyle='#fff';g.fillRect(x+f.x*s,y+(f.y-2)*s,s,s)}g.globalAlpha=1;
  g.fillStyle=grad(g,x,y,x+W,y+H*.5,'#ffffff12','#ffffff00');g.fillRect(x,y,W,H);g.restore()}
function mini(g,k,x,y,s){if(k==null)return;const c=TS[k][0],xs=c.map(a=>a[0]),ys=c.map(a=>a[1]),w=Math.max(...xs)+Math.min(...xs)+1,h=Math.max(...ys)+Math.min(...ys)+1;c.forEach(([a,b])=>block(g,x+(a-w/2)*s,y+(b-h/2)*s,s,k))}
const tetSfx=n=>({move:()=>snd.soft(300,.03,{type:'square',vol:.02}),turn:()=>snd.tone(440,.05,{type:'triangle',vol:.07}),hold:()=>snd.tone(500,.09,{vol:.08,to:750})})[n]?.();
const clearSfx=n=>[523,659,784,1047].slice(0,n).forEach((f,i)=>snd.tone(f,.22,{type:'triangle',vol:.12,at:i*.05}));
