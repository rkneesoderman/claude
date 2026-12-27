'use strict';
// Every sound is worked out once, when sound first starts, and then only played back.
// Solid things ring with a few fading tones each (freq, loudness, fade in seconds); water is noise plus many small bubbles.
function makeSounds(sr){
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,noise=()=>rnd()*2-1;
  const buf=s=>new Float32Array(Math.ceil(s*sr)),S={};
  const tones=(o,l)=>{for(const[f,a,d]of l){if(f>sr*.45)continue;const ph=rnd()*6.28;for(let i=0;i<o.length;i++){const t=i/sr;o[i]+=a*Math.sin(6.2832*f*t+ph)*Math.exp(-t/d)}}};
  const burst=(o,a,d,lo,hi)=>{let l=0,h=0;const kl=1-Math.exp(-6.2832*hi/sr),kh=1-Math.exp(-6.2832*lo/sr);for(let i=0;i<o.length;i++){l+=(noise()-l)*kl;h+=(l-h)*kh;o[i]+=(l-h)*a*Math.exp(-i/sr/d)}};
  const done=(o,peak=.9)=>{let m=0;const a=.0006*sr,z=.03*sr;for(let i=0;i<o.length;i++){o[i]*=Math.min(1,i/a,(o.length-1-i)/z);m=Math.max(m,Math.abs(o[i]))}for(let i=0;i<o.length;i++)o[i]*=peak/m;return o};
  let o;
  // the hard floor and walls answering a knock
  o=buf(.22);tones(o,[[172,.8,.03],[318,.45,.022],[905,.2,.01]]);burst(o,1.6,.006,500,5000);S.tile=done(o);
  // hollow polished metal: uneven, slightly beating overtones
  o=buf(1.3);tones(o,[[612,.5,.26],[617,.3,.24],[1433,.42,.2],[1441,.2,.19],[2570,.3,.13],[3895,.18,.08],[5480,.1,.045]]);burst(o,.7,.004,1500,9000);S.metal=done(o);
  // glass: high and short
  o=buf(.6);tones(o,[[1840,.5,.075],[1853,.22,.07],[3390,.4,.05],[5230,.25,.03],[7350,.14,.018]]);burst(o,.9,.0025,2500,12000);S.glass=done(o);
  // the lamp: a small thick plastic globe
  o=buf(.3);tones(o,[[540,.7,.03],[1130,.35,.018],[1980,.15,.01]]);burst(o,.6,.004,400,3500);S.lamp=done(o);
  // beach ball: a soft low thump, a slap of vinyl and a puff of air
  o=buf(.4);{let ph=0;for(let i=0;i<o.length;i++){const t=i/sr;ph+=6.2832*(92+70*Math.exp(-t/.022))/sr;o[i]+=Math.sin(ph)*Math.exp(-t/.065)}}tones(o,[[236,.28,.04],[371,.14,.028]]);burst(o,.9,.016,250,1800);S.beach=done(o);
  // splashes, small and big: a slap, falling spray, then bubbles that chirp upward as they rise
  for(const[name,len,big]of[['plop',.9,0],['splash',1.7,1]]){o=buf(len);
    burst(o,big?1.7:.8,.02,120,big?1600:1100);
    let l=0,h=0;for(let i=0;i<o.length;i++){const t=i/sr,c=(big?3800:2600)*Math.exp(-t/(len*.45))+500,e=Math.min(1,t/.035)*Math.exp(-t/(big?.3:.13));l+=(noise()-l)*(1-Math.exp(-6.2832*c/sr));h+=(l-h)*(1-Math.exp(-6.2832*350/sr));o[i]+=(l-h)*e*(big?1.05:.28)*(.75+.25*Math.sin(t*61)*Math.sin(t*37))}
    for(let k=0,n=big?70:16;k<n;k++){const at=.03+Math.pow(rnd(),1.6)*len*.62,mm=(big?1.3:1.6)+Math.pow(rnd(),2)*(big?7:5),f=3260/mm,d=.006+mm*.004,a=(.05+.03*mm)*(1-at/len),up=1+rnd()*6;let ph=0;
      for(let i=Math.floor(at*sr),j=0;i<o.length&&j<d*6*sr;i++,j++){const t=j/sr;ph+=6.2832*f*(1+up*t)/sr;o[i]+=a*Math.sin(ph)*Math.min(1,t/.002)*Math.exp(-t/d)}}
    S[name]=done(o)}
  // the room: bare tile echoes for over a second, high notes dying first
  S.room=[0,1].map(()=>{const r=buf(1.7);let l=0;for(let i=0;i<r.length;i++){const t=i/sr;l+=(noise()-l)*(1-Math.exp(-6.2832*(800+3600*Math.exp(-t/.3))/sr));r[i]=l*Math.exp(-t/.27)*Math.min(1,t/.012)}
    for(let k=0;k<9;k++)r[Math.floor((.008+rnd()*.045)*sr)]+=noise()*.45;return r});
  return S}

const KIND=['lamp','metal','glass','lamp','beach'];
function makePlayer(ac){
  const raw=makeSounds(ac.sampleRate),B={},wrap=l=>{const b=ac.createBuffer(l.length,l[0].length,ac.sampleRate);l.forEach((c,i)=>b.copyToChannel(c,i));return b};
  for(const k in raw)B[k]=wrap(k==='room'?raw[k]:[raw[k]]);
  const out=ac.createGain(),lim=ac.createDynamicsCompressor(),room=ac.createConvolver(),wet=ac.createGain();
  lim.threshold.value=-14;lim.ratio.value=16;lim.attack.value=.002;lim.release.value=.15;room.buffer=B.room;wet.gain.value=.4;out.gain.value=2.1;
  out.connect(lim);room.connect(wet).connect(out);const trim=ac.createGain();trim.gain.value=.85;lim.connect(trim).connect(ac.destination);
  let live=0;
  function play(name,p,vol,rate,cut){if(live>=16||vol<.004)return;live++;
    const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),n=ac.createPanner();
    s.buffer=B[name];s.playbackRate.value=rate*(.97+Math.random()*.06);f.type='lowpass';f.Q.value=.3;f.frequency.value=Math.min(cut,ac.sampleRate*.45);g.gain.value=vol;
    n.panningModel='HRTF';n.distanceModel='inverse';n.refDistance=1.2;n.rolloffFactor=.8;n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2];
    s.connect(f).connect(g);g.connect(n).connect(out);g.connect(room);s.onended=()=>{live--;n.disconnect();g.disconnect()};s.start()}
  return{
    hit(b,v,what,other){ // harder hits are louder and brighter; bigger balls sound deeper
      const vol=Math.min(1,Math.pow(v/7,.95)),cut=1100+v*2400,body=(q,a)=>play(KIND[q.k],q.p,vol*a*(q.k===4?1:.6),Math.pow(.17/q.r,q.k===4?.3:.7)*(q.rho>1?1.25:1),q.k===4?900+v*350:cut);
      if(what==='water'){const big=Math.min(1,v*b.r/.9);play('plop',b.p,vol*.7*(1-big*.6),Math.pow(.17/b.r,.5),900+v*1300);if(big>.25)play('splash',b.p,big*.8,Math.pow(.2/b.r,.35),1500+v*1100)}
      else if(what==='ball'){body(b,.8);body(other,.8)}
      else{body(b,1);if(b.k!==4)play('tile',b.p,vol*Math.min(1,.35+b.m/40),1,cut)}},
    listen(m){const l=ac.listener,v=[m[12],m[13],m[14],-m[8],-m[9],-m[10],m[4],m[5],m[6]];
      if(l.positionX)['positionX','positionY','positionZ','forwardX','forwardY','forwardZ','upX','upY','upZ'].forEach((k,i)=>l[k].value=v[i]);else{l.setPosition(v[0],v[1],v[2]);l.setOrientation(...v.slice(3))}}}}
