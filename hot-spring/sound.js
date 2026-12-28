'use strict';
// A steady pour, small laps against stone and a slow wind, each worked out once and then looped.
function makeSpring(ac,at){
  const sr=ac.sampleRate;let sd=11;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,no=()=>rnd()*2-1,buf=s=>new Float32Array(Math.ceil(s*sr));
  function bubbles(o,n,lo,hi,amp,wrap){for(let k=0;k<n;k++){const s=Math.floor(rnd()*o.length*(wrap?1:.6)),mm=lo+Math.pow(rnd(),2.2)*(hi-lo),f=3260/mm,d=.004+mm*.0035,up=1+rnd()*7,a=amp*(.25+.2*mm)*(.3+rnd());let ph=rnd()*6;for(let j=0;j<d*6*sr;j++){const i=s+j;if(i>=o.length&&!wrap)break;const t=j/sr;ph+=6.2832*f*(1+up*t)/sr;o[i%o.length]+=a*Math.sin(ph)*Math.min(1,t/.0015)*Math.exp(-t/d)}}}
  function hiss(o,lo,hi,amp){let l=0,h=0;const a=1-Math.exp(-6.2832*hi/sr),b=1-Math.exp(-6.2832*lo/sr);for(let i=0;i<o.length;i++){l+=(no()-l)*a;h+=(l-h)*b;o[i]+=(l-h)*amp}}
  function loopable(o){const n=Math.floor(.35*sr),r=o.slice(0,o.length-n);for(let i=0;i<n;i++){const t=i/n;r[i]=r[i]*Math.sqrt(t)+o[o.length-n+i]*Math.sqrt(1-t)}return r}
  const norm=(o,p)=>{let m=0;for(const x of o)m=Math.max(m,Math.abs(x));for(let i=0;i<o.length;i++)o[i]*=p/m;return o},B=o=>{const b=ac.createBuffer(1,o.length,sr);b.copyToChannel(o,0);return b};
  let a=buf(6.35);hiss(a,500,5200,.10);hiss(a,120,700,.12);a=loopable(a);bubbles(a,1500,1.1,7,.11,true);norm(a,.8);
  let c=buf(7.35);hiss(c,60,420,.3);c=loopable(c);norm(c,.7);const dips=[0,1,2].map(()=>{const d=buf(.7);bubbles(d,26,2,9,.3,false);let l=0;for(let i=0;i<d.length;i++){const t=i/sr;l+=(no()-l)*.09;d[i]+=l*1.3*Math.min(1,t/.02)*Math.exp(-t/.09)}return B(norm(d,.8))});
  const out=ac.createGain(),lim=ac.createDynamicsCompressor();lim.threshold.value=-12;out.connect(lim).connect(ac.destination);out.gain.value=0;
  const place=(p,ref)=>{const n=ac.createPanner();n.panningModel='HRTF';n.distanceModel='inverse';n.refDistance=ref;n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2];return n};
  const loop=(b,g,node)=>{const s=ac.createBufferSource(),v=ac.createGain();s.buffer=B(b);s.loop=true;v.gain.value=g;s.connect(v).connect(node);if(node!==out)node.connect(out);s.start();return v};
  loop(a,.75,place([at[0],.05,at[2]],.9));const w=loop(c,.10,out),lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.07;lg.gain.value=.05;lfo.connect(lg).connect(w.gain);lfo.start();
  let lastDip=0;
  // water sliding round a hand: silent unless the hand moves, brighter the faster it goes
  let sw=buf(6.35);hiss(sw,220,2600,.3);sw=loopable(sw);bubbles(sw,170,2,9,.12,true);norm(sw,.8);sw=B(sw);const hands={};
  function swish(k,p,v){let h=hands[k];if(!h){if(!p)return;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),n=place(p,.6);s.buffer=sw;s.loop=true;s.loopEnd=sw.duration;f.type='lowpass';g.gain.value=0;s.connect(f).connect(g).connect(n).connect(out);s.start(0,Math.random()*5);h=hands[k]={g,f,n}}
    const t=ac.currentTime;h.g.gain.setTargetAtTime(p?Math.pow(v,1.4)*.55:0,t,p?.05:.12);h.f.frequency.setTargetAtTime(500+v*3200,t,.06);if(p)['positionX','positionY','positionZ'].forEach((a,i)=>h.n[a].setTargetAtTime(p[i],t,.03))}
  // a wet coat shaken: spray in quick beats, in step with the body; and snow giving way under a landing
  let sk=buf(2.7);{hiss(sk,700,6500,.5);let l=0;for(let i=0;i<sk.length;i++){const t=i/sr,r=(a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)},e=r(.15,.35)*(1-r(1.25,1.5))+.8*r(1.65,1.8)*(1-r(2.15,2.45));l+=(no()-l)*.05;const b=Math.pow(Math.abs(Math.sin(t*36)),1.6);sk[i]=sk[i]*e*(.12+.88*b)+l*e*b*.5}bubbles(sk,30,1.2,3,.10,false);sk=B(norm(sk,.7))}
  let th=buf(.4);{let l=0,k=0;for(let i=0;i<th.length;i++){const t=i/sr;l+=(no()-l)*.03;k+=(no()-k)*.25;th[i]=(l*3+k*.35)*Math.min(1,t/.008)*Math.exp(-t/.055)}th=B(norm(th,.7))}
  function once(b,p,v,rate=1){const s=ac.createBufferSource(),g=ac.createGain(),n=place(p,1);s.buffer=b;s.playbackRate.value=rate;g.gain.value=v;s.connect(g).connect(n).connect(out);s.onended=()=>n.disconnect();s.start()}
  return{shake:(p,z)=>once(sk,p,.5,1),thump:(p,v)=>once(th,p,v,.85+Math.random()*.4),swish,mute(m){out.gain.setTargetAtTime(m?0:.9,ac.currentTime,.3)},
    dip(p,v,y=0){if(ac.currentTime-lastDip<.12)return;lastDip=ac.currentTime;const s=ac.createBufferSource(),g=ac.createGain(),n=place([p[0],y,p[1]],1);s.buffer=dips[Math.random()*3|0];s.playbackRate.value=.8+Math.random()*.4;g.gain.value=v*.8;s.connect(g).connect(n).connect(out);s.onended=()=>n.disconnect();s.start()},
    listen(m){const l=ac.listener,v=[m[12],m[13],m[14],-m[8],-m[9],-m[10],m[4],m[5],m[6]];if(l.positionX)['positionX','positionY','positionZ','forwardX','forwardY','forwardZ','upX','upY','upZ'].forEach((k,i)=>l[k].value=v[i]);else{l.setPosition(v[0],v[1],v[2]);l.setOrientation(...v.slice(3))}}}}
