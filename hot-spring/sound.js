'use strict';
// Real recordings, cut up by bake/sounds.py: steady ones loop where their source stands, short ones play once, never the same one twice running.
const TAPE=Promise.all([fetch('baked/sounds.mp3').then(r=>{if(!r.ok)throw Error('sounds '+r.status);return r.arrayBuffer()}),fetch('baked/sounds.json').then(r=>r.json())]);TAPE.catch(()=>{});
const STOVE=[2.62,.75,10.45],PAIL=[5.52,.86,4.55];
function makeSpring(ac,at){
  const AX=['positionX','positionY','positionZ'],now=()=>ac.currentTime,out=ac.createGain(),lim=ac.createDynamicsCompressor(),yard=ac.createBiquadFilter(),house=ac.createGain();
  lim.threshold.value=-10;lim.ratio.value=6;out.connect(lim).connect(ac.destination);out.gain.value=0;
  yard.type='lowpass';yard.frequency.value=18000;yard.Q.value=.3;yard.connect(out);house.connect(out); // the house walls dull everything outside
  const place=(p,ref,roll=1,bus=yard)=>{const n=ac.createPanner();n.panningModel='HRTF';n.distanceModel='inverse';n.refDistance=ref;n.rolloffFactor=roll;AX.forEach((a,i)=>n[a].value=p[i]);n.connect(bus);return n};
  const C={},last={},sets={};let inside=-1,gust=null,ear=[0,1.6,6],lastDip=-9;const hands={};
  function loop(k,g,node,rate=1,off=0){const s=ac.createBufferSource(),v=ac.createGain();s.buffer=C[k];s.loop=true;s.playbackRate.value=rate;v.gain.value=g;s.connect(v).connect(node);s.start(0,off);return v}
  function once(k,p,v,rate=1,ref=1){if(!sets[k])return;const n=sets[k].length;let i=Math.random()*n|0;if(n>1&&i===last[k])i=(i+1)%n;last[k]=i;
    const s=ac.createBufferSource(),g=ac.createGain(),o=place(p,ref);s.buffer=sets[k][i];s.playbackRate.value=rate*(.93+Math.random()*.14);g.gain.value=v*(.85+Math.random()*.3);s.connect(g).connect(o);s.onended=()=>o.disconnect();s.start()}
  const side=x=>{const n=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();if(n.pan)n.pan.value=x;n.connect(yard);return n};
  const ready=TAPE.then(([mp3,idx])=>ac.decodeAudioData(mp3.slice(0)).then(b=>{
    const d=b.getChannelData(0),sr=b.sampleRate;let i=0,z=0,m=0;for(;i<sr*.24;i++)if(Math.abs(d[i])>m){m=Math.abs(d[i]);z=i}const skew=z-.1*sr;
    for(const k in idx){const s=Math.round(idx[k][0]*sr+skew),n=Math.round(idx[k][1]*sr),c=ac.createBuffer(1,n,sr);c.copyToChannel(d.subarray(s,s+n),0);C[k]=c;const w=k.match(/^(dip|big|snow|wood|shake)\d*$/);if(w)(sets[w[1]]??=[]).push(c)}
    loop('pour',.72,place([at[0],.05,at[2]],1.1,1.1));loop('pour',.26,place(PAIL,.6,1.5),1.22,4);
    loop('laps',.16,place([1.9,0,-1.4],1.3));loop('laps',.14,place([-.6,0,.9],1.2),.91,6);
    loop('fire',1.2,place(STOVE,.9,1.5,house));
    const w=ac.createGain();w.gain.value=.2;w.connect(yard);for(const[x,r,o]of[[-.8,1,0],[.8,.94,13]]){const n=side(x);n.disconnect();n.connect(w);loop('wind',.5,n,r,o)}gust={g:w.gain,t:0};
  }));ready.catch(e=>console.error('No sound:',e));
  // water round a hand: silent unless the hand moves, brighter the faster it goes
  function swish(k,p,v){let h=hands[k];if(!h){if(!p||!C.swish)return;const f=ac.createBiquadFilter(),g=ac.createGain(),n=place(p,.6);f.type='lowpass';g.gain.value=0;f.connect(g).connect(n);loop('swish',1,f,.95+Math.random()*.1,Math.random()*4);h=hands[k]={g,f,n}}
    const t=now();h.g.gain.setTargetAtTime(p?Math.pow(v,1.4)*.6:0,t,p?.05:.14);h.f.frequency.setTargetAtTime(450+v*v*6500,t,.07);if(p)AX.forEach((a,i)=>h.n[a].setTargetAtTime(p[i],t,.03))}
  const slump=p=>{once('snow',p,1.3,.5,2.6);setTimeout(()=>once('snow',[p[0],.3,p[2]],1.6,.62,2.6),420)}; // snow slides off a branch and lands
  return{ready,swish,slump,mute(m){out.gain.setTargetAtTime(m?0:.9,now(),.3)},
    shake:(p,z)=>once('shake',p,.6*Math.sqrt(z),1/Math.sqrt(z),1.4),
    thump:(p,v,boards)=>once(boards?'wood':'snow',p,v*2,boards?.85:.72,1.4),
    // the cheap camera: a plastic clack, then a little motor pushes the picture out. And a page being turned
    snap(p){const t=now(),o=place(p,.5),b=ac.createBuffer(1,ac.sampleRate*1.4|0,ac.sampleRate),d=b.getChannelData(0),r=b.sampleRate;for(let i=0;i<d.length;i++){const s=i/r,n=Math.random()*2-1,k=s=>s<0?0:Math.exp(-s*190),m=s>.16&&s<1.25?Math.min(1,(s-.16)*18,(1.25-s)*14):0;d[i]=n*(k(s)*.8+k(s-.055)*.55+k(s-1.24)*.35)+m*(.13*Math.sign(Math.sin(s*6.283*(118+6*Math.sin(s*31))))*(.6+.4*Math.sin(s*6.283*23))+.10*n)}
      const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();f.type='lowpass';f.frequency.value=3200;g.gain.value=.28;s.buffer=b;s.connect(f).connect(g).connect(o);s.onended=()=>o.disconnect();s.start(t)},
    page(p){const o=place(p,.5),n=ac.sampleRate*.34|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++){const x=i/n;d[i]=(Math.random()*2-1)*Math.sin(x*3.14)**2*(.35+.65*Math.abs(Math.sin(x*17+Math.sin(x*41))))}const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=2600;f.Q.value=.5;g.gain.value=.16;s.buffer=b;s.connect(f).connect(g).connect(o);s.onended=()=>o.disconnect();s.start()},
    step:(p,on)=>once(on,p,on==='wood'?.45:.65,1,1.6),
    dip(p,v,y=0){const t=now();if(t-lastDip<.12)return;lastDip=t;const q=[p[0],y,p[1]];if(v>=.65)once('big',q,v*.75,1,1.4);else once('dip',q,.2+v*.75,1.12-v*.25,1.4)},
    listen(m){const l=ac.listener,v=[m[12],m[13],m[14],-m[8],-m[9],-m[10],m[4],m[5],m[6]],t=now();ear=v;if(l.positionX)['positionX','positionY','positionZ','forwardX','forwardY','forwardZ','upX','upY','upZ'].forEach((k,i)=>l[k].value=v[i]);else{l.setPosition(v[0],v[1],v[2]);l.setOrientation(...v.slice(3))}
      const i=Math.abs(v[0])<3.6&&v[2]>6.4&&v[2]<12?1:0;if(i!==inside){const s=inside<0?.001:.25;inside=i;yard.frequency.setTargetAtTime(i?1500:18000,t,s);house.gain.setTargetAtTime(i?1:.35,t,s)}
      if(gust&&t>gust.t){const s=3+Math.random()*7;gust.t=t+s;gust.g.setTargetAtTime(.17+Math.pow(Math.random(),1.5)*.40,t,s*.4)}}}} // gusts come and go with no beat
