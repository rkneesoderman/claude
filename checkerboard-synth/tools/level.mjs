// Plays every preset silently, measures how loud it is, and writes matching volumes into index.html.
// node tools/level.mjs   (needs Playwright with Chromium)
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const {chromium}=createRequire(import.meta.url)('playwright');
const page=process.env.PAGE||path.dirname(new URL(import.meta.url).pathname)+'/../index.html',src=fs.readFileSync(page,'utf8');
const code=src.match(/<!-- =+ SOUNDS[^]*?<script>([^]*?)<\/script>/)[1];
const b=await chromium.launch(),N=360,W=4;
const parts=await Promise.all([...Array(W).keys()].map(async w=>{const p=await b.newPage();await p.setContent('<script id="levels" type="application/json">[]</script>');await p.addScriptTag({content:code+';window.Synth=Synth;window.PRESETS=PRESETS'});
 return p.evaluate(async([w,W])=>{const out=[];for(let i=w;i<PRESETS.length;i+=W){const sr=32000,c=new OfflineAudioContext(2,sr*1.4,sr),s=new Synth(c);s.out.disconnect();s.out.connect(c.destination);s.load(i);for(const m of[48,60,64,67])s.on(m,.8);const r=await c.startRendering();
  const d=[r.getChannelData(0),r.getChannelData(1)],n=sr*.2;let best=0,pk=0,bad=false;for(let o=0;o+n<=d[0].length;o+=n/2){let e=0;for(const a of d)for(let j=o;j<o+n;j++){const v=a[j];if(!isFinite(v))bad=true;e+=v*v;pk=Math.max(pk,Math.abs(v))}best=Math.max(best,Math.sqrt(e/n/2))}out.push([i,best,pk,bad,PRESETS[i].name])}return out},[w,W])}));
await b.close();const all=parts.flat().sort((a,b)=>a[0]-b[0]);
// drive sits before this volume, so scaling is exact
const lv=all.map(([,r,pk])=>+Math.min(.5*.11/Math.max(r,1e-5),.5*.8/Math.max(pk,1e-5),8).toFixed(3));
console.log('presets',all.length,'bad',all.filter(a=>a[3]).length,'silent',all.filter(a=>a[1]<1e-3).map(a=>a[4]),'names unique',new Set(all.map(a=>a[4])).size);
console.log('volume range',Math.min(...lv),Math.max(...lv),all.filter((a,i)=>lv[i]>3).map(a=>a[4]));
fs.writeFileSync(page,fs.readFileSync(page,'utf8').replace(/(<script id="levels" type="application\/json">)[^<]*/,(_,a)=>a+JSON.stringify(lv)));
