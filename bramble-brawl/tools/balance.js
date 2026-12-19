// Bramble Brawl balance tournament.
// Every unit fights every other unit with armies of equal cost (both sides swapped), in a headless browser.
// Prints each unit's average result: +1 means it always wins, -1 always loses, 0 is perfectly even.
// Usage: node tools/balance.js [rounds=1] [budget=120]
// With rounds > 1 it also tunes hp and damage multipliers, saved to tools/mult.json (bake them into the unit table by hand).
const {chromium}=require('playwright');const fs=require('fs');
const UNITS=['rifle','archer','flamer','sniper','knight','bomber','cavalry','ninja','boar','rat','ant','gorilla','croc','snake','cheetah','zombie','slime','mage','giant','yeti','dragon'];
const path=require('path'),iters=+(process.argv[2]||1),budget=+(process.argv[3]||120),multFile=path.join(__dirname,'mult.json');
let cost;let mult=fs.existsSync(multFile)?JSON.parse(fs.readFileSync(multFile,'utf8')):Object.fromEntries(UNITS.map(u=>[u,1]));
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:800}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
cost=await p.evaluate(()=>Object.fromEntries(Object.entries(__bb.T).map(([k,d])=>[k,d.cost])));
await p.evaluate(()=>{window.__base={};for(const k in __bb.T)window.__base[k]={hp:__bb.T[k].hp,dmg:__bb.T[k].dmg};window.__setMult=m=>{for(const k in m){__bb.T[k].hp=__base[k].hp*m[k];__bb.T[k].dmg=__base[k].dmg*m[k]}};window.__fight=(a,b,na,nb,ca,cb)=>{const B=__bb;B.clear();B.pause(true);
  const place=(t,n,x0,dir,team)=>{const r=B.T[t].r*1.4+4,cols=Math.max(1,Math.ceil(Math.sqrt(n/2)));for(let i=0;i<n;i++){const cx=i%cols,cy=(i/cols|0);B.spawn(t,x0+dir*cx*r*2,140+((cy*r*2.1)%520)+(cy*r*2.1>=520?r:0),team)}};
  place(a,na,430,-1,0);place(b,nb,870,1,1);
  const val=()=>{let A=0,Bv=0;for(const u of B.units){if(u.dead)continue;const f=Math.max(0,u.hp/u.max);if(u.team===0&&u.type===a)A+=f;else if(u.team===1&&u.type===b)Bv+=f;}return[A,Bv]};
  let t=0;for(;t<75;t+=.5){B.step(15,1/30);const al=new Set(B.units.filter(u=>!u.dead).map(u=>u.team));if(al.size<2)break}
  const [A,Bv]=val();
  // skeletons/zombies raised count toward their side's leftovers already via type check off; slimes split = same type counted
  return [Math.min(1,A/na),Math.min(1,Bv/nb),t]}});
for(let it=0;it<iters;it++){await p.evaluate(m=>__setMult(m),mult);
  const score={},games={};UNITS.forEach(u=>{score[u]=0;games[u]=0});const mat={};
  for(let i=0;i<UNITS.length;i++)for(let j=i+1;j<UNITS.length;j++){const a=UNITS[i],c=UNITS[j];
    let tot=0;for(const sw of[0,1]){const [x,y]=sw?[c,a]:[a,c];const nx=Math.max(1,Math.round(budget/cost[x])),ny=Math.max(1,Math.round(budget/cost[y]));
      // correct for rounding: scale result by actual budget spent
      const [fa,fb]=await p.evaluate(([x,y,nx,ny])=>__fight(x,y,nx,ny),[x,y,nx,ny]);
      const ra=fa*nx*cost[x]/budget,rb=fb*ny*cost[y]/budget;const r=(ra-rb)/Math.max(.001,Math.max(nx*cost[x],ny*cost[y])/budget);
      tot+=sw?-r:r}
    tot/=2;score[a]+=tot;score[c]-=tot;games[a]++;games[c]++;mat[a+'>'+c]=+tot.toFixed(2)}
  const rating={};UNITS.forEach(u=>rating[u]=score[u]/games[u]);
  const sorted=UNITS.slice().sort((x,y)=>rating[y]-rating[x]);
  console.log('--- iteration',it,'budget',budget);
  for(const u of sorted)console.log(u.padEnd(8),(rating[u]>=0?'+':'')+rating[u].toFixed(2),'mult',mult[u].toFixed(2));
    if(iters>1){for(const u of UNITS)mult[u]=+Math.min(2.5,Math.max(.4,mult[u]*Math.exp(-rating[u]*0.4))).toFixed(3);
    fs.writeFileSync(multFile,JSON.stringify(mult));}
}
console.log('errors',errs.slice(0,5));await b.close()})();
