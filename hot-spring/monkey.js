'use strict';
// A snow monkey. It comes out of the firs, looks at you, climbs, leaps from limb to limb, wanders off, and comes back for a bath.
// Nothing here is recorded: each step is worked out from where its hands and feet stand. Metres, y up, z towards the bathhouse.
function makeMonkey(D,land){
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]),nor=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),up=[0,1,0];
  // ---------- the ground: a height map of snow and stone, and a ledge under the water ----------
  const raw=Uint8Array.from(atob(land.h),c=>c.charCodeAt(0)),H=new Uint16Array(raw.buffer),{x0,y0,step,nx,ny}=land;
  const high=(x,z)=>{const u=cl((x-x0)/step,0,nx-1.001),v=cl((-z-y0)/step,0,ny-1.001),i=u|0,j=v|0,a=u-i,b=v-j,h=(p,q)=>Math.max(H[q*nx+p]/4000-1,-.31);return(h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b};
  const ground=(x,z)=>(high(x,z)*2+high(x+.06,z)+high(x-.06,z)+high(x,z+.06)+high(x,z-.06))/6;
  // ---------- ways to go ----------
  function way(pts,kind){ // kind: snow, limb or trunk. at(s) gives the place, the direction and which way is up
    const P=[],n=kind==='snow'?12:1;for(let i=0;i<pts.length-1;i++){const a=pts[Math.max(i-1,0)],b=pts[i],c=pts[i+1],d=pts[Math.min(i+2,pts.length-1)];for(let k=0;k<n;k++){const t=k/n;P.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}
    P.push(pts[pts.length-1]);const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+len(sub(P[i],P[i-1])));const L=S[S.length-1];
    const spot=s=>{let i=1;while(i<S.length-1&&S[i]<s)i++;return mix(P[i-1],P[i],(s-S[i-1])/(S[i]-S[i-1]||1))}; // past the ends it runs straight on
    return{kind,L,at(s){const p=spot(s),f=nor(sub(spot(s+.09),spot(s-.09)));if(kind==='snow'){p[1]=ground(p[0],p[2]);return{p,f,u:up,r:nor(crs(f,up))}}const o=kind==='trunk'?[0,0,1]:up,u=nor(add(o,f,-dot(o,f)));return{p,f,u,r:crs(f,u)}},near:q=>{let b=0,d=9;for(let i=0;i<=60;i++){const l=len(sub(spot(L*i/60),q));if(l<d){d=l;b=L*i/60}}return b}}}
  const snow=(...l)=>way(l.map(([x,y])=>[x,0,-y]),'snow'),limb=(n,rev,kind='limb')=>{const l=land.limbs[n].map(p=>[p[0],p[2],-p[1]]);return way(rev?l.reverse():l,kind)};
  const come=snow([-2.6,11.5],[-.6,9.3],[-.3,8],[-.75,7],[-.5,6.3],[.0,5.85],[.3,6.1]),trunk=limb('trunk',0,'trunk'),low=limb('low'),m3=limb('maple3',1),m1=limb('maple1');
  const bank=snow([2.35,3.75],[1.6,4.15],[.2,4.6],[-1.2,4.45],[-2.5,4.6],[-3.4,5.4],[-3.95,6.8],[-3.3,8.2],[-2.9,9.6],[-3.4,11.6]),bath=snow([-3.4,11.6],[-2.9,9.6],[-3,8],[-2.5,6.6],[-2.3,5.2],[-1.5,4.1],[-.92,3.4],[-.74,2.7],[-.60,2.1],[-.42,1.55]),home=snow([-.42,1.55],[-.12,1.60],[-.05,2.0],[-.5,2.65],[-.95,3.5],[-1.6,4.3],[-2.4,5.2],[-2.9,6.6],[-3.1,8],[-2.9,9.6],[-3.4,11.6]);
  // ---------- postures. hip, hd and cd give the back; g, gf, gn the place, direction and surface of LH RH LF RF ----------
  const side=[-1,1,-1,1],LATE=[.12,.62,.5,0]; // hind foot, then the opposite hand: the diagonal walk of a macaque
  function stride(w,s,go,sp){ // on all fours at s, go: 0 standing, 1 walking
    const S=.40+.20*sp,duty=.66,g=[],gf=[],gn=[],q=w.kind==='snow',wide=q?.075:.034;
    for(let i=0;i<4;i++){const c=((s/S-LATE[i])%1+1)%1,off=i<2?.185:-.20;let d,h=0;if(c<duty)d=S*(duty/2-c);else{const t=(c-duty)/(1-duty);d=S*duty*(sm(0,1,t)-.5);h=Math.sin(t*Math.PI)*(i<2?.06:.05)}
      const a=w.at(s+off+d*go),p=add(a.p,a.r,side[i]*wide);if(q)p[1]=ground(p[0],p[2]);else p[1]-=w.kind==='limb'?.012:0;g.push(add(p,a.u,h*go+(q?-.012:0)));gf.push(q?nor(add(a.f,up,(ground(p[0]+a.f[0]*.07,p[2]+a.f[2]*.07)-ground(p[0],p[2]))/.07)):a.f);gn.push(a.u)}
    const b=w.at(s-.17),c=w.at(s+.17),m=w.at(s),e=q?0:.055,bob=Math.sin(s/S*4*Math.PI)*.007*go;let hy=0,cy=0;if(q){hy=(g[2][1]+g[3][1])/2+.012;cy=(g[0][1]+g[1][1])/2+.012;const hb=b.p[1],cb=c.p[1];hy=hy*.35+hb*.65-Math.max(0,(hb-cb))*.2;cy=cy*.35+cb*.65}
    const hip=q?[b.p[0],hy+.284+bob,b.p[2]]:add(b.p,b.u,.290-e+bob),ch=q?[c.p[0],cy+.302-bob,c.p[2]]:add(c.p,c.u,.306-e-bob);if(q){let up_=0;for(let k=-2;k<=3;k++){const o=k*.1,g_=w.at(s+o).p[1],y=hip[1]+(ch[1]-hip[1])*(o+.17)/.34;up_=Math.max(up_,g_+.205-y)}hip[1]+=up_;ch[1]+=up_} // the belly clears whatever it steps over
    const d=nor(sub(ch,hip)),sw=Math.sin(s/S*2*Math.PI)*.05*go;
    return{hip:add(hip,m.r,sw*.12),hd:nor(add(d,m.r,sw)),cd:nor(add(d,m.r,-sw)),r:m.r,f:m.f,g,gf,gn,nk:.55}}
  function sitting(p,yaw,w,t){ // hands on knees. On a limb both feet grip the wood
    const f=[-Math.sin(yaw),0,-Math.cos(yaw)],r=crs(f,up),at=(a,b,c)=>add(add(add(p,f,a),r,b),up,c),q=w.kind==='snow',br=Math.sin(t*1.6)*.004,g=[at(q?.135:.10,-.075,q?.175:.165),at(q?.135:.10,.075,q?.175:.165)];
    for(const k of[-1,1]){const o=at(q?.125:.02,k*.088,0);if(q)o[1]=Math.max(ground(o[0],o[2]),p[1]-.06);else{const s=w.near(o),a=w.at(s);o[0]=a.p[0]+f[0]*.02;o[1]=a.p[1]-.008;o[2]=a.p[2]+f[2]*.02}g.push(o)}
    return{hip:at(q?-.07:-.045,0,.105),hd:nor(add(add([0,.95,0],f,.10),r,0)),cd:nor([f[0]*(.36+br*4),.93,f[2]*(.36+br*4)]),r,f,g,gf:[nor([f[0],-.5,f[2]]),nor([f[0],-.5,f[2]]),f,f],gn:[up,up,up,up],nk:.9}}
  const blend=(a,b,t)=>{const o={};for(const k of['hip','hd','cd','r','f']){o[k]=mix(a[k],b[k],t);if(k!=='hip')o[k]=nor(o[k])}for(const k of['g','gf','gn'])o[k]=a[k].map((x,i)=>k==='g'?mix(x,b[k][i],t):nor(mix(x,b[k][i],t)));o.nk=a.nk+(b.nk-a.nk)*t;return o};
  // ---------- what it does, in order ----------
  const W=(w,a,b,sp=.75,look=0)=>({k:'walk',w,a,b,sp,look}),Sit=(w,s,T,o={})=>({k:'sit',w,s,T,...o}),St=(w,s,T,o={})=>({k:'stand',w,s,T,...o}),J=(w,a,v,b)=>({k:'jump',w,a,v,b}),Gone=T=>({k:'gone',T});
  const PLAY=[Gone(5),W(come,.1,5.0,.8),St(come,5.0,3.2,{look:1}),W(come,5.0,come.L-.18,.7),J(come,come.L-.18,trunk,.22),W(trunk,.22,.62,.42),J(trunk,.62,low,.52),W(low,.52,low.L-.42,.5),Sit(low,low.L-.42,6,{look:1}),J(low,low.L-.42,m3,.16),St(m3,.16,1.1),J(m3,.16,m1,.14),Sit(m1,.14,4.5,{look:1}),J(m1,.14,bank,.12),
    W(bank,.12,3.4,.75,.4),Sit(bank,3.4,5,{look:1}),W(bank,3.4,bank.L-.1,.85),Gone(16),
    W(bath,.1,5.6,.75),St(bath,5.6,2.6,{look:1}),W(bath,5.6,bath.L-.02,.48,.5),Sit(bath,bath.L-.02,48,{look:.7,bathe:1}),W(home,.02,1.7,.45),St(home,1.7,1.6,{shake:1}),W(home,1.7,home.L-.1,.8),Gone(24)];
  let at=0,tA=0,s=0,pose=null,from=null,yaw=0,T=0,wet=0,fade=0,turn=null,next=0,splash=0,glance=0,head=null,shut=0,blinkAt=2;const out={J:new Float32Array(16*17),p:[0,0,0],on:false,wet:0,blink:0,fade:0,snow:0};
  const face=(p,q)=>Math.atan2(-(q[0]-p[0]),-(q[2]-p[2])),yawOf=f=>Math.atan2(-f[0],-f[2]);
  function begin(i){at=i%PLAY.length;tA=0;const a=PLAY[at];from=pose;turn=null;if(a.k==='gone'){pose=from=null;return}s=a.k==='walk'||a.k==='jump'?a.a:a.s;if(a.k==='walk'&&from){const y=yawOf(a.w.at(a.a).f);if(a.w.kind!=='trunk'&&Math.abs(wrap(y-yaw))>.5)turn=y}}
  function air(a,q,c){ // in flight: hands reach ahead, hind legs push off, trail and swing through to land first
    const A=a.w.at(a.a),B=a.v.at(a.b),p=add(A.p,A.u,.02),e=B.p,d=sub(e,p),l=Math.hypot(d[0],d[2]),f=l>.12?nor([d[0],0,d[2]]):A.f[1]>.8?nor([B.f[0],0,B.f[2]]):A.f,r=nor(crs(f,up)),h=.10+.13*l+Math.max(0,d[1])*.25,m=mix(p,e,q);m[1]+=4*h*q*(1-q);
    const vy=(d[1]+4*h*(1-2*q))/(l+.35),td=nor(add(f,up,cl(vy*.8,-.55,.8))),hip=add(add(m,td,-.17),up,.24),ch=add(hip,td,.33),g=[],tr=sm(.45,1,q),st=1-sm(0,.4,q);
    for(let i=0;i<4;i++)g.push(i<2?add(add(add(ch,f,.13+.10*Math.sin(q*3.1)),r,side[i]*.06),up,-.12-.12*st-.08*tr):add(add(add(hip,f,-.26+.34*tr),r,side[i]*.07),up,-.17-.10*tr));return{hip,hd:td,cd:nor(add(td,up,.10)),r,f,g,gf:[f,f,nor(add(f,up,-.8*(1-tr))),nor(add(f,up,-.8*(1-tr)))],gn:[up,up,up,up],nk:.7}}
  function update(dt,eye){
    T+=dt;tA+=dt;let a=PLAY[at];const act=out;act.sound=null;
    if(a.k==='gone'){out.on=false;if(tA>a.T){begin(at+1);const n=PLAY[at];if(n.w)yaw=yawOf(n.w.at(n.a).f)}return out}
    let P,look=a.look||0,done=false;
    if(a.k==='walk'){
      if(turn!==null){const d=wrap(turn-yaw);yaw+=cl(d,-dt*2.6,dt*2.6);const c=a.w.at(a.a),q=sitting(c.p,yaw,a.w,T);P=stand(a.w,a.a,yaw);if(Math.abs(d)<.06){turn=null;from=pose;tA=0}}
      else{const v=a.sp*Math.min(1,.25+tA*1.6)*Math.min(1,.3+(a.b-s)*2.2),sl=a.w.kind==='snow'?1-.45*cl(Math.abs(a.w.at(s+.2).p[1]-a.w.at(s-.2).p[1])*2,0,1):1;s=Math.min(a.b,s+v*sl*dt);P=stride(a.w,s,sm(0,.35,tA)*sm(0,.12,a.b-s),a.sp);yaw=yawOf(P.f);done=s>=a.b-.004}
    }else if(a.k==='jump'){
      const A=a.w.at(a.a).p,B=a.v.at(a.b).p,d=len(sub(B,A)),C=.34,F=.26+.17*d;
      if(tA<C){P=stride(a.w,a.a,0,.5);const k=sm(0,C,tA),u=a.w.at(a.a);P.hip=add(add(P.hip,u.u,-.10*k),u.f,-.04*k);P.cd=nor(add(P.cd,u.u,.18*k));look=0}
      else{const q=cl((tA-C)/F,0,1);P=air(a,q);if(tA-dt<C)from=pose;const k=sm(0,.10,tA-C);if(k<1&&from)P=blend(from,P,k);yaw=yawOf(P.f);if(q>=1)done=true;pose=P;if(done){begin(at+1);act.sound='land'}return solve(P,dt,eye,0,a)}
    }else{const c=a.w.at(a.s).p;if(look>=.5&&tA>.25||a.k==='sit'&&a.w.kind==='limb'){const y=face(c,eye),d=wrap(y-yaw);if(Math.abs(d)>(a.turning?.05:.7)){a.turning=true;yaw+=cl(d,-dt*2.2,dt*2.2)}else a.turning=false}
      P=a.k==='sit'?sitting(c,yaw,a.w,T):stand(a.w,a.s,yaw);if(a.shake){const k=Math.sin(tA*38)*.16*sm(0,.2,tA)*(1-sm(.9,1.4,tA));P.cd=nor(add(P.cd,P.r,k));P.hd=nor(add(P.hd,P.r,-k));P.roll=k}done=tA>a.T}
    const slow=a.k==='sit'?.65:from&&PLAY[(at+PLAY.length-1)%PLAY.length].k==='sit'?.6:.26,k=sm(0,slow,tA);if(from&&k<1)P=blend(from,P,k);pose=P;solve(P,dt,eye,look,a);if(done)begin(at+1);return out}
  function stand(w,s0,y){const c=w.at(s0),py=yawOf(c.f);if(Math.abs(wrap(y-py))<.03||w.kind!=='snow')return stride(w,s0,0,.5);
    const f=[-Math.sin(y),0,-Math.cos(y)],r=crs(f,up),W2={kind:'snow',at:s=>{const p=add(c.p,f,s);p[1]=ground(p[0],p[2]);return{p,f,u:up,r}}};return stride(W2,0,0,.5)}
  // ---------- bones ----------
  const N=D.names,I=Object.fromEntries(N.map((n,i)=>[n,i])),B=D.bones;
  const frame=(a,d,r)=>{const y=nor(d),x=nor(add(r,y,-dot(r,y))),z=crs(x,y);return[...x,0,...y,0,...z,0,...a,1]};
  const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},inv=m=>{const o=new Array(16).fill(0);for(let i=0;i<3;i++){for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i];o[12+i]=-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])}o[15]=1;return o},pt=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
  const IB=B.map(([a,b])=>inv(frame(a,sub(b,a),[1,0,0]))),LB=B.map(([a,b])=>len(sub(b,a)));
  function solve(P,dt,eye,look,a){
    const set=(n,o,d,r)=>{const m=mul(frame(o,d,r),IB[I[n]]);out.J.set(m,I[n]*16);return m},r=P.roll?nor(add(P.r,crs(P.r,P.cd),P.roll*1.5)):P.r;
    const mp=set('pelvis',P.hip,P.hd,r),c0=pt(mp,B[I.chest][0]),mc=set('chest',c0,P.cd,r),n0=pt(mc,B[I.neck][0]),t0=pt(mp,B[I.tail][0]);set('tail',t0,add(add(P.hd,up,.0).map(x=>-x),up,-.5),r);
    // the head turns to you when it is curious, as far as a neck allows
    const nk0=nor(add(add(P.f,up,P.nk),P.cd,.5)),h0=add(n0,nk0,LB[I.neck]);let want=nor(add(P.f,up,-.10)),free=nor(add(P.cd,P.f,.6));glance-=dt;if(glance<0){glance=1.5+Math.random()*3.5;next=look&&Math.random()<look?null:[(Math.random()-.5)*1.7,(Math.random()-.55)*.5]}
    if(look){if(next===null||look>=1&&tA>.5)want=nor(sub(eye,h0));else if(next)want=nor(add(add(P.f,P.r,Math.sin(next[0])*1.2),up,next[1]))}else if(a.k==='walk'||a.k==='stand')want=nor(add(add(P.f,P.r,Math.sin(T*.9)*.25),up,-.16));else if(a.k==='jump')want=nor(add(sub(a.v.at(a.b).p,h0),P.f,.3));
    const fr=P.f,ang=Math.atan2(dot(want,P.r),dot(want,fr)),lim=cl(ang,-1.45,1.45),ho=Math.hypot(dot(want,P.r),dot(want,fr)),hd=nor([fr[0]*Math.cos(lim)*ho+P.r[0]*Math.sin(lim)*ho,cl(want[1],-.6,.6),fr[2]*Math.cos(lim)*ho+P.r[2]*Math.sin(lim)*ho]);
    head=head&&dt<1?nor(mix(head,hd,1-Math.exp(-dt*(look?6:4)))):hd;const nd=nor(add(nk0,head,.30));set('neck',n0,nd,r);const h1=add(n0,nd,LB[I.neck]),hr=nor(crs(head,up)),tilt=Math.sin(T*.37)*.07;set('head',h1,head,nor(add(hr,up,tilt+(P.roll||0)*2)));
    for(let i=0;i<4;i++){const F=i<2,k='LR'[i&1],n=F?['arm','fore','hand']:['thigh','shin','foot'],A=pt(F?mc:mp,B[I[n[0]+k]][0]),bd=B[I[n[2]+k]],hi=bd[0][1]-.006,W=add(P.g[i],P.gn[i],hi),l1=LB[I[n[0]+k]],l2=LB[I[n[1]+k]];let d=sub(W,A),l=len(d);const m=cl(l,.09,(l1+l2)*.978);d=d.map(x=>x/l);const w=add(A,d,m),c=(l1*l1+m*m-l2*l2)/(2*l1*m),h=Math.sqrt(Math.max(0,1-c*c));
      let b=add(F?P.f.map(x=>-x):add(P.f,up,.25),P.r,side[i]*(F?.45:.35));if(F&&P.cd[1]>.7)b=add(add(up.map(x=>-x),P.r,side[i]*.8),P.f,-.3);b=nor(add(b,d,-dot(b,d)));const kn=add(add(A,d,l1*c),b,l1*h);
      set(n[0]+k,A,sub(kn,A),r);set(n[1]+k,kn,sub(w,kn),r);set(n[2]+k,w,add(P.gf[i],P.gn[i],-.24),r)}
    blinkAt-=dt;if(blinkAt<0)blinkAt=a.bathe?.9+Math.random()*3:2+Math.random()*4;const doze=a.bathe?sm(9,14,tA)*(1-sm(40,43,tA))*.62*(next===null?0:1):0;shut+=(doze-shut)*(1-Math.exp(-dt*1.5));out.blink=Math.max(shut,blinkAt<.14?1:0);
    const in_=P.hip[1]<.22&&P.hip[2]>-3.05;if(in_)wet=1;else wet=Math.max(0,wet-dt*.02);out.wet=wet;out.p=[P.hip[0]*.5+c0[0]*.5,P.hip[1]*.5+c0[1]*.5,P.hip[2]*.5+c0[2]*.5];out.chest=c0;out.hip=P.hip;out.head=h1;out.inWater=in_;out.snow=a.w.kind==='snow'&&a.k!=='jump'?1:0;out.fade=1-sm(9.4,11,-out.p[2]);out.on=out.fade>.01;out.moving=a.k!=='sit';out.step=at;return out}
  // tests jump about in the play with this
  return{update,ground,out,PLAY,skip(i,t=0){pose=null;begin(i);if(PLAY[at].w){yaw=yawOf(PLAY[at].w.at(s).f)}from=null;for(let q=0;q<t;q+=1/30)update(1/30,[0,1.8,4])}}}
