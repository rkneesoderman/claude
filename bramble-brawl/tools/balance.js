// Bramble Brawl balance tournament.
// Every unit fights every other unit with armies of equal cost, from both sides of the field, in a hidden browser.
// Prints each unit's average result: +1 means it always wins, -1 always loses, 0 is perfectly even.
// Usage: node tools/balance.js [budgets=40,120,300] [repeats=8,2,1] [first seed=1] [--html other.html] [--vs unit]
//   budgets: army values to test (a rifleman is 10); repeats: fights per side for each budget
//   --vs knight also prints how each opponent did against that unit
// The same seed always gives the same result. Try another seed to see how much is luck.
const {chromium}=require('playwright');const path=require('path'),os=require('os');
const UNITS=['rifle','archer','flamer','sniper','knight','bomber','cavalry','ninja','boar','rat','ant','gorilla','croc','snake','cheetah','zombie','slime','mage','giant','yeti','dragon'];
const args=process.argv.slice(2),opt=n=>{const i=args.indexOf(n);return i<0?null:args.splice(i,2)[1]};
const html=path.resolve(opt('--html')||path.join(__dirname,'..','index.html')),vs=opt('--vs');
const budgets=(args[0]||'40,120,300').split(',').map(Number),reps=(args[1]||'8,2,1').split(',').map(Number),seed0=+(args[2]||1);
// army sizes whose total costs match as closely as possible near the budget (one giant is 55, so it meets about 55 of anything)
function armies(ca,cb,budget){let best=null;const top=Math.max(budget*1.4,ca,cb)*1.1;
  for(let a=1;a*ca<=top;a++)for(const b of [Math.floor(a*ca/cb),Math.ceil(a*ca/cb)]){if(b<1||b*cb>top)continue;const x=a*ca,y=b*cb,s=Math.abs(x-y)/Math.max(x,y)*3+Math.abs(Math.log((x+y)/2/budget));if(!best||s<best.s)best={s,a,b}}
  return best||{a:1,b:1}}
function setup(){
  window.__fight=(ta,tb,na,nb,seed)=>{let s=seed*7919|0;Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
    const B=__bb;B.clear();B.pause(true);
    const place=(t,n,x0,dir,team)=>{const r=B.T[t].r*1.4+4,cols=Math.max(1,Math.ceil(Math.sqrt(n/2))),rows=Math.ceil(n/cols),y0=Math.max(140,400-rows*r);
      for(let i=0;i<n;i++){const cx=i%cols,cy=i/cols|0,y=cy*r*2;B.spawn(t,x0+dir*cx*r*2,y0+y%520+(y>=520?r:0),team)}};
    place(ta,na,430,-1,0);place(tb,nb,870,1,1);
    for(let t=0;t<75;t+=.5){B.step(15,1/30);if(new Set(B.units.map(u=>u.team)).size<2)break}
    let A=0,C=0;for(const u of B.units){const f=Math.max(0,u.hp/u.max)*(u.type==='slime'?u.size:1);if(u.team===0&&u.type===ta)A+=f;else if(u.team===1&&u.type===tb)C+=f}
    return Math.min(1,A/na)-Math.min(1,C/nb)};
}
(async()=>{const b=await chromium.launch(),errs=[],jobs=[],res={};
  const pages=await Promise.all(Array.from({length:Math.max(1,Math.min(4,os.cpus().length))},async()=>{const p=await b.newPage({viewport:{width:1300,height:800}});p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+html);await p.evaluate(setup);return p}));
  const cost=await pages[0].evaluate(()=>Object.fromEntries(Object.entries(__bb.T).map(([k,d])=>[k,d.cost])));
  budgets.forEach((bud,bi)=>{res[bud]={};for(const u of UNITS)res[bud][u]={};
    for(let i=0;i<UNITS.length;i++)for(let j=i+1;j<UNITS.length;j++){const n=armies(cost[UNITS[i]],cost[UNITS[j]],bud);jobs.push({bud,x:UNITS[i],y:UNITS[j],n,r:reps[bi]||1,seed:seed0*1e4+i*100+j,w:bud*(reps[bi]||1)})}});
  jobs.sort((a,b)=>b.w-a.w);
  await Promise.all(pages.map(async p=>{let J;while(J=jobs.shift()){const v=await p.evaluate(({x,y,n,r,seed})=>{let t=0;for(let k=0;k<r;k++)t+=__fight(x,y,n.a,n.b,seed+k*31)-__fight(y,x,n.b,n.a,seed+k*31+7);return t/r/2},J);res[J.bud][J.x][J.y]=v;res[J.bud][J.y][J.x]=-v}}));
  await b.close();
  const avg=o=>{const v=Object.values(o);return v.reduce((a,b)=>a+b,0)/v.length},f=v=>((v>=0?'+':'')+v.toFixed(2)).padStart(7),rate=u=>budgets.map(b=>avg(res[b][u]));
  console.log('unit    '+budgets.map(b=>String(b).padStart(7)).join('')+'   (army value)');
  for(const u of UNITS.slice().sort((a,b)=>rate(b)[0]-rate(a)[0]))console.log(u.padEnd(8)+rate(u).map(f).join('')+(vs&&u!==vs?'   vs '+vs+':'+budgets.map(b=>f(res[b][u][vs])).join(''):''));
  console.log('spread  '+budgets.map((b,i)=>f(Math.sqrt(avg(UNITS.map(u=>rate(u)[i]**2)))).replace('+',' ')).join('')+'   (typical distance from even)');
  if(errs.length){console.log('page errors',errs.slice(0,5));process.exit(1)}})();
