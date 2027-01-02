'use strict';
// A small troop of snow monkeys with minds of their own. Nothing they do is recorded or listed in order: each has needs (cold, hunger, company,
// play, rest), a temper and a short memory, and keeps choosing what to do next from how it feels, where it is, what the others
// are up to and what you do. Every step is then worked out from where hands and feet stand. Metres, y up, z towards the bathhouse.
function makeTroop(D,land,rand=Math.random){
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]),nor=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),up=[0,1,0];
  const R=(a=1,b)=>b===undefined?rand()*a:a+rand()*(b-a),pick=l=>l[rand()*l.length|0],far=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
  // ---------- the lie of the land: a height map, and which parts of it can be walked ----------
  const raw=Uint8Array.from(atob(land.h),c=>c.charCodeAt(0)),H=new Uint16Array(raw.buffer),{x0,y0,step,nx,ny}=land,LEDGE=-.36; // how low a monkey's feet go in the bath: where the floor is deeper than this it swims
  const high=(x,z)=>{const u=cl((x-x0)/step,0,nx-1.001),v=cl((-z-y0)/step,0,ny-1.001),i=u|0,j=v|0,a=u-i,b=v-j,h=(p,q)=>Math.max(H[q*nx+p]/4000-1,LEDGE);return(h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b};
  const bed=(x,z)=>{const i=cl(Math.round((x-x0)/step),0,nx-1),j=cl(Math.round((-z-y0)/step),0,ny-1);return H[j*nx+i]/4000-1}; // the true floor
  const afloat=(x,z,k=1)=>sm(LEDGE*k-.03*k,LEDGE*k-.15*k,(bed(x,z)*2+bed(x+.08,z)+bed(x-.08,z)+bed(x,z+.08)+bed(x,z-.08))/6);
  const lie=(x,z)=>(high(x,z)*2+high(x+.06,z)+high(x-.06,z)+high(x,z+.06)+high(x,z-.06))/6;
  const G=.16,GX=land.plan.x,GZ=land.plan.z,GW=land.plan.w,GH=land.plan.h,shutBits=Uint8Array.from(atob(land.plan.shut),c=>c.charCodeAt(0)),cells=GW*GH,hy=new Float32Array(cells),slope=new Float32Array(cells),kindOf=new Uint8Array(cells),posOf=i=>[GX+(i%GW)*G,hy[i],GZ+(i/GW|0)*G],cell=(x,z)=>{const a=Math.round((x-GX)/G),b=Math.round((z-GZ)/G);return a<0||b<0||a>=GW||b>=GH?-1:b*GW+a}; // 0 closed, 1 dry, 2 water
  const SHUT=[[-2.35,-3.05,.62],[.33,-6.42,.30],[3.97,-4.32,.26],[-2.45,-1.2,.85]]; // lantern, the two trees, the pouring water
  for(let i=0;i<cells;i++){const x=GX+(i%GW)*G,z=GZ+(i/GW|0)*G,h=hy[i]=lie(x,z);slope[i]=Math.hypot(lie(x+.13,z)-lie(x-.13,z),lie(x,z+.13)-lie(x,z-.13))/.26;
    const by=x<-3.4&&z>-3.3||z>-.3,out=by&&shutBits[i>>3]>>(7-(i&7))&1||Math.abs(x)<3.6&&z>6.1||SHUT.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);kindOf[i]=out||slope[i]>1.15?0:h<-.06?2:1}
  // the quickest easy way between two places, going round whatever is in the way
  const desk=()=>({g:new Float32Array(cells),f:new Int32Array(cells),F:new Float32Array(cells*4),I:new Int32Array(cells*4)});let desk0=null;
  const seek=(p,q,wet,avoid)=>{const j=seeking(desk0||=desk(),p,q,wet,avoid);for(;;){const r=j.next();if(r.done)return r.value}};
  function* seeking({g:gS,f:fS,F:hF,I:hI},p,q,wet,avoid){ // a bit at a time, so that nobody's headset stutters while a monkey thinks
     // avoid: places to give a wide berth, each [x,y,z,how wide]
    let a=cell(p[0],p[2]),b=cell(q[0],q[2]);const near=i=>{if(i>=0&&kindOf[i])return i;let o=-1,d=.9;const c=i<0?null:posOf(i);if(!c)return -1;for(let k=0;k<cells;k++)if(kindOf[k]){const l=Math.hypot(GX+(k%GW)*G-c[0],GZ+(k/GW|0)*G-c[2]);if(l<d){d=l;o=k}}return o};a=near(a);b=near(b);if(a<0||b<0)return null;
    const g=gS.fill(1e9),from=fS.fill(-1),E=posOf(b),h=i=>Math.hypot(GX+(i%GW)*G-E[0],GZ+(i/GW|0)*G-E[2]);let n=0;
    const push=(i,f)=>{if(n>=hI.length)return;let k=n++;while(k){const u=k-1>>1;if(hF[u]<=f)break;hF[k]=hF[u];hI[k]=hI[u];k=u}hF[k]=f;hI[k]=i};
    g[a]=0;push(a,h(a));let work=0;while(n){if(++work%350===0)yield;const i=hI[0],f=hF[0],lf=hF[--n],li=hI[n];let k=0;for(;;){let c=2*k+1;if(c>=n)break;if(c+1<n&&hF[c+1]<hF[c])c++;if(lf<=hF[c])break;hF[k]=hF[c];hI[k]=hI[c];k=c}hF[k]=lf;hI[k]=li;
      if(i===b)break;if(f>g[i]+h(i)+1e-3)continue;const x=i%GW,z=i/GW|0;for(let dz=-1;dz<2;dz++)for(let dx=-1;dx<2;dx++){if(!dx&&!dz||x+dx<0||x+dx>=GW||z+dz<0||z+dz>=GH)continue;const j=i+dz*GW+dx;if(!kindOf[j]||dx&&dz&&(!kindOf[i+dx]||!kindOf[i+dz*GW]))continue;
        let c=G*(dx&&dz?1.4142:1)*(1+5*slope[j]*slope[j]+(kindOf[j]===2?(wet?.3:14):0));if(avoid)for(const o of avoid){const d=Math.hypot(GX+(j%GW)*G-o[0],GZ+(j/GW|0)*G-o[2]);if(d<o[3])c+=(o[3]-d)*3}if(g[i]+c<g[j]-1e-4){g[j]=g[i]+c;from[j]=i;push(j,g[j]+h(j))}}}
    if(g[b]>1e8)return null;const l=[];for(let i=b;i>=0;i=from[i])l.push(posOf(i));l.reverse();return{pts:l,cost:g[b]}}
  // places to be: every spot that can be reached on foot, flat tops of boulders, stations along the limbs
  const home=cell(-1.6,-8.5),dry=[],water=[],woods=[],wetAll=[];{const seen=new Uint8Array(cells),q=[home];seen[home]=1;while(q.length){const i=q.pop(),x=i%GW,z=i/GW|0;if(kindOf[i]===2)wetAll.push(i);if(slope[i]<.55)(kindOf[i]===2?water:hy[i]>-.02&&GZ+z*G>-9.3?dry:woods).push(i);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){if(x+a<0||x+a>=GW||z+b<0||z+b>=GH)continue;const j=i+a+b*GW;if(kindOf[j]&&!seen[j]){seen[j]=1;q.push(j)}}}}
  const POS=Array.from({length:cells},(_,i)=>posOf(i)),deep=new Set(water),onDry=new Set(dry),boards=p=>Math.abs(p[0])<3.6&&p[2]>2.3,snowy=dry.filter(i=>!boards(posOf(i))),shore=dry.filter(i=>{const x=i%GW,z=i/GW|0;for(let b=-2;b<3;b++)for(let a=-2;a<3;a++)if(kindOf[i+a+b*GW]===2)return true;return false}),seats=wetAll.filter(i=>{const p=posOf(i);if(p[1]>-.17||Math.hypot(p[0]+2.4,p[2]+1.2)<.75||bed(p[0],p[2])<LEDGE-.07||[[.1,0],[-.1,0],[0,.1],[0,-.1]].filter(([a,b])=>bed(p[0]+a,p[2]+b)>LEDGE-.10).length<4)return false;for(let b=-4;b<5;b++)for(let a=-4;a<5;a++){const j=i+a+b*GW;if(j>0&&j<cells&&hy[j]>0)return true}return false});
  const rocks=[];for(let i=0;i<cells;i++){const x=GX+(i%GW)*G,z=GZ+(i/GW|0)*G;if(z>-2||z<-8||slope[i]>.42||SHUT.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.15))continue;let lo=0,top=1;for(let k=0;k<12;k++){const a=k*.5236,h=lie(x+Math.cos(a)*.62,z+Math.sin(a)*.62);if(hy[i]-h>.26)lo++;if(lie(x+Math.cos(a)*.22,z+Math.sin(a)*.22)-hy[i]>.07)top=0}if(lo>=4&&top&&!rocks.some(r=>Math.hypot(r[0]-x,r[2]-z)<.7))rocks.push([x,hy[i],z])}
  const LIMB={};for(const n in land.limbs)if(n!=='way')LIMB[n]=land.limbs[n].map(p=>[p[0],p[2],-p[1]]);
  const TOPS=land.tops,topOf=n=>n in TOPS;
  // ---------- one monkey. It lives in its own units: a small one sees the same world, only larger ----------
  function creature(T_){
    const z_=T_.size,ground=(x,z)=>Math.max(lie(x*z_,z*z_)/z_,LEDGE),perchs=seats.filter(i=>hy[i]>.07-.47*z_),own=p=>p.map(v=>v/z_),world=p=>p.map(v=>v*z_);
    function way(pts,kind,nrm){ // kind: snow, limb, trunk or top (a fence or a roof, nrm: which way its surface faces). at(s) gives the place, the direction and which way is up
      const P=[],n=kind==='snow'?12:1;for(let i=0;i<pts.length-1;i++){const a=pts[Math.max(i-1,0)],b=pts[i],c=pts[i+1],d=pts[Math.min(i+2,pts.length-1)];for(let k=0;k<n;k++){const t=k/n;P.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}
      P.push(pts[pts.length-1]);const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+len(sub(P[i],P[i-1])));const L=S[S.length-1];
      const spot=s=>{let i=1;while(i<S.length-1&&S[i]<s)i++;return mix(P[i-1],P[i],(s-S[i-1])/(S[i]-S[i-1]||1))}; // past the ends it runs straight on
      return{kind,L,at(s){const p=spot(s),f=nor(sub(spot(s+.09),spot(s-.09)));if(kind==='snow'){p[1]=ground(p[0],p[2]);return{p,f,u:up,r:nor(crs(f,up))}}
        if(nrm){let i=1;while(i<S.length-1&&S[i]<s)i++;const a=nor(mix(nrm[i-1],nrm[i],cl((s-S[i-1])/(S[i]-S[i-1]||1),0,1))),u=nor(add(a,f,-dot(a,f)));return{p,f,u,b:nor(add(u,up,1.6)),r:crs(f,u)}}const o=kind==='trunk'?[0,0,1]:up,u=nor(add(o,f,-dot(o,f)));return{p,f,u,r:crs(f,u)}},near:q=>{let b=0,d=99;for(const m of[1,60])for(let i=m>1?-60:0,c=b;i<=60;i++){const e=m>1?c+L*i/3600:L*i/60,l=len(sub(spot(e),q));if(l<d){d=l;b=e}}return b}}}
    // limbs, both ways along, and the leaps between them, the rocks and the ground
    const limbs={};for(const n in LIMB){const l=LIMB[n].map(own),k=n==='trunk'?'trunk':'limb';limbs[n]={w:[way(l,k),way([...l].reverse(),k)]};limbs[n].L=limbs[n].w[0].L}
    for(const n in TOPS){const l=TOPS[n].map(q=>own(q.slice(0,3))),u=TOPS[n].map(q=>q.slice(3)),w=[way(l,'top',u),way([...l].reverse(),'top',[...u].reverse())];for(const x of w)x.wide=n.startsWith('roof')?.075:.03;limbs[n]={w,L:w[0].L}}
    const nodes=[];for(const n in limbs){const L=limbs[n].L,a=n==='trunk'?.22:.14,b=L-(n==='trunk'?.40:.18),c=Math.max(1,Math.round((b-a)/(topOf(n)?.55/z_:.34)));for(let i=0;i<=c;i++){const s=a+(b-a)*i/c;nodes.push({i:nodes.length,n,s,p:limbs[n].w[0].at(s).p,go:[]})}}
    for(const a of nodes)for(const b of nodes){if(a===b)continue;const d=far(a.p,b.p)*z_,y=(b.p[1]-a.p[1])*z_,t=topOf(a.n)&&topOf(b.n);if(a.n===b.n){if(Math.abs(a.i-b.i)===1)a.go.push({to:b,k:'walk',c:.5})}else if(d>.22&&d<(t?1.5:1.75)&&y<(t?1.45:.95)&&y>-1.9)a.go.push({to:b,k:'jump',c:1+d*.6+Math.abs(y)*.5})}
    {let c=0;for(const n of nodes)if(n.c===undefined){const q=[n];n.c=c;while(q.length)for(const e of q.pop().go)if(e.to.c===undefined){e.to.c=c;q.push(e.to)}c++}} // which stations can be reached from which without touching the ground
    const here0=p=>way([p,add(p,[.3,0,0])],'snow'); // a spot on the ground, facing anywhere
    // ---------- postures. hip, hd and cd give the back; g, gf, gn the place, direction and surface of LH RH LF RF ----------
    const side=[-1,1,-1,1],LATE=[.12,.62,.5,0]; // hind foot, then the opposite hand: the diagonal walk of a macaque
    function stride(w,s,go,sp){ // on all fours at s, go: 0 standing, 1 walking
      const S=.40+.20*sp,duty=.66,g=[],gf=[],gn=[],q=w.kind==='snow',wide=q?.075:w.wide||.034;
      for(let i=0;i<4;i++){const c=((s/S-LATE[i])%1+1)%1,off=i<2?.185:-.20;let d,h=0;if(c<duty)d=S*(duty/2-c);else{const t=(c-duty)/(1-duty);d=S*duty*(sm(0,1,t)-.5);h=Math.sin(t*Math.PI)*(i<2?.06:.05)}
        const a=w.at(s+off+d*go),p=add(a.p,a.r,side[i]*wide);if(q)p[1]=ground(p[0],p[2]);else p[1]-=w.kind==='limb'?.012:0;g.push(add(p,a.u,h*go+(q?-.012:0)));gf.push(q?nor(add(a.f,up,cl((ground(p[0]+a.f[0]*.07,p[2]+a.f[2]*.07)-ground(p[0],p[2]))/.07,-.6,.6))):a.f);gn.push(a.u)}
      const b=w.at(s-.17),c=w.at(s+.17),m=w.at(s),e=q?0:w.wide?.03:.055,bob=Math.sin(s/S*4*Math.PI)*.007*go;let hy=0,cy=0;if(q){hy=(g[2][1]+g[3][1])/2+.012;cy=(g[0][1]+g[1][1])/2+.012;const hb=b.p[1],cb=c.p[1];hy=hy*.35+hb*.65-Math.max(0,(hb-cb))*.2;cy=cy*.35+cb*.65}
      const hip=q?[b.p[0],hy+.284+bob,b.p[2]]:add(b.p,b.b||b.u,.290-e+bob),ch=q?[c.p[0],cy+.302-bob,c.p[2]]:add(c.p,c.b||c.u,.306-e-bob);if(q){let up_=0;for(let k=-2;k<=3;k++){const o=k*.1,g_=w.at(s+o).p[1],y=hip[1]+(ch[1]-hip[1])*(o+.17)/.34;up_=Math.max(up_,g_+.205-y)}hip[1]+=up_;ch[1]+=up_} // the belly clears whatever it steps over
      if(w.kind!=='trunk')for(const i of[2,3])g[i][1]=Math.min(g[i][1],hip[1]-.09); // on a steep bank a hind foot digs in rather than reach above the hip
      const d=nor(sub(ch,hip)),sw=Math.sin(s/S*2*Math.PI)*.05*go;
      const o={hip:add(hip,m.r,sw*.12),hd:nor(add(d,m.r,sw)),cd:nor(add(d,m.r,-sw)),r:m.r,f:m.f,g,gf,gn,nk:.55},fl=q?afloat(m.p[0]*z_,m.p[2]*z_,z_):0;return fl>.001?blend(o,swimming(m,go),fl):o}
    function swimming(m,go){ // the floor is out of reach: back awash, head up, all four paddling under it
      const f=nor([m.f[0],0,m.f[2]]),r=crs(f,up),w=T*(4.2+go*2.6),at=(a,b,y)=>{const p=add(add(m.p,f,a),r,b);p[1]=y;return p},b=Math.sin(T*1.9)*.008,g=[],gf=[];
      for(let i=0;i<4;i++){const c=w+[0,Math.PI,Math.PI*1.1,.1][i],k=i<2?1:-1;g.push(at((i<2?.27:-.25)+Math.cos(c)*(.05+.03*go),side[i]*(i<2?.075:.085),(i<2?-.235:-.335)+Math.sin(c)*.045+b));gf.push(nor(add(f,up,(i<2?-.5:-.8)+.3*Math.sin(c))))}
      const hip=at(-.16,0,-.158+b),ch=at(.17,0,-.055+b),d=nor(sub(ch,hip)),s_=Math.sin(w)*.05;return{hip,hd:nor(add(d,r,s_)),cd:nor(add(d,r,-s_)),r,f,g,gf,gn:[up,up,up,up],nk:.95}}
    function sitting(p,yaw,w,t){ // hands on knees. On a limb both feet grip the wood
      const f=[-Math.sin(yaw),0,-Math.cos(yaw)],r=crs(f,up),at=(a,b,c)=>add(add(add(p,f,a),r,b),up,c),q=w.kind==='snow',roof=w.wide>.05?w.at(w.near(p)).u:null,br=Math.sin(t*1.6)*.004,g=[at(q?.135:.10,-.075,q?.175:.165),at(q?.135:.10,.075,q?.175:.165)];
      for(const k of[-1,1]){const o=at(q?.125:.02,k*.088,0);if(q){for(let a=.10;a>.03&&ground(o[0],o[2])>p[1]+.03;a-=.02){const n=at(a,k*.088,0);o[0]=n[0];o[2]=n[2]}o[1]=cl(ground(o[0],o[2]),p[1]-.06,p[1]+.03)} // uphill the feet come in close, never above the seat
        else if(roof){for(const e of[0,2])o[e]+=f[e]*.11;o[1]=p[1]-(roof[0]*(o[0]-p[0])+roof[2]*(o[2]-p[2]))/roof[1]}else{const s=w.near(o),a=w.at(s);o[0]=a.p[0]+f[0]*.02;o[1]=a.p[1]-.008;o[2]=a.p[2]+f[2]*.02}g.push(o)}
      return{hip:at(q||roof?-.07:-.045,0,.105),hd:nor(add(add([0,.95,0],f,.10),r,0)),cd:nor([f[0]*(.36+br*4),.93,f[2]*(.36+br*4)]),r,f,g,gf:[nor([f[0],-.5,f[2]]),nor([f[0],-.5,f[2]]),f,f],gn:[up,up,up,up],nk:.9}}
    const arc=(a,b,t,ax)=>{const c=dot(a,b);if(c>.9)return nor(mix(a,b,t));let x=crs(a,b);if(len(x)<.2)x=add(x,ax,.3);x=nor(add(x,a,-dot(x,a)));const w=Math.acos(cl(c,-1,1))*t;return nor(add(a.map(v=>v*Math.cos(w)),crs(x,a),Math.sin(w)))}; // turn along an arc, never through nothing
    const blend=(a,b,t)=>{const o={};for(const k of['hip','hd','cd','r','f']){o[k]=k==='hip'?mix(a[k],b[k],t):arc(a[k],b[k],t,k==='r'||k==='f'?up:a.r)}for(const k of['g','gf','gn'])o[k]=a[k].map((x,i)=>k==='g'?mix(x,b[k][i],t):arc(x,b[k][i],t,k==='gf'?up:a.r));o.nk=a.nk+(b.nk-a.nk)*t;return o};
    let ease_=0,cur=null,tA=0,s=0,pose=null,from=null,wasSit=false,yaw=0,T=R(50),wet=0,turn=null,next=0,glance=0,head=null,shut=0,blinkAt=2,mind=null,spot=null,stuck=0,cut=false;
    const out={J:new Float32Array(17*16),p:[0,0,0],on:false,wet:0,blink:0,fade:0,snow:0,size:z_,ball:null};
    const face=(p,q)=>Math.atan2(-(q[0]-p[0]),-(q[2]-p[2])),yawOf=f=>Math.atan2(-f[0],-f[2]);
    function air(a,q,c){ // in flight: hands reach ahead, hind legs push off, trail and swing through to land first
      const A=a.w.at(a.a),B=a.v.at(a.b),p=add(A.p,A.u,.02),e=B.p,d=sub(e,p),l=Math.hypot(d[0],d[2]),f=l>.12?nor([d[0],0,d[2]]):A.f[1]>.8?nor([B.f[0],0,B.f[2]]):A.f,r=nor(crs(f,up)),h=.10+.13*l+Math.max(0,d[1])*.25,m=mix(p,e,q);m[1]+=4*h*q*(1-q);
      const vy=(d[1]+4*h*(1-2*q))/(l+.35),td=nor(add(f,up,cl(vy*.8,-.55,.8))),hip=add(add(m,td,-.17),up,.24),ch=add(hip,td,.33),g=[],tr=sm(.45,1,q),st=1-sm(0,.4,q);
      for(let i=0;i<4;i++)g.push(i<2?add(add(add(ch,f,.13+.10*Math.sin(q*3.1)),r,side[i]*.06),up,-.12-.12*st-.08*tr):add(add(add(hip,f,-.26+.34*tr),r,side[i]*.07),up,-.17-.10*tr));return{hip,hd:td,cd:nor(add(td,up,.10)),r,f,g,gf:[f,f,nor(add(f,up,-.8*(1-tr))),nor(add(f,up,-.8*(1-tr)))],gn:[up,up,up,up],nk:.7}}
    function stand(w,s0,y){const c=w.at(s0),py=yawOf(c.f);if(Math.abs(wrap(y-py))<.03||w.kind!=='snow')return stride(w,s0,0,.5);
      const f=[-Math.sin(y),0,-Math.cos(y)],r=crs(f,up),W2={kind:'snow',at:s=>{const p=add(c.p,f,s);p[1]=ground(p[0],p[2]);return{p,f,u:up,r}}};return stride(W2,0,0,.5)}
    // ---------- bones ----------
    const N=D.names,I=Object.fromEntries(N.map((n,i)=>[n,i])),B=D.bones;
    const frame=(a,d,r)=>{const y=nor(d),x=nor(add(r,y,-dot(r,y))),z=crs(x,y);return[...x,0,...y,0,...z,0,...a,1]};
    const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},inv=m=>{const o=new Array(16).fill(0);for(let i=0;i<3;i++){for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i];o[12+i]=-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])}o[15]=1;return o},pt=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
    const IB=B.map(([a,b])=>inv(frame(a,sub(b,a),[1,0,0]))),LB=B.map(([a,b])=>len(sub(b,a)));
    const toes=[null,null],within=(d,ax,lo,hi)=>{const c=Math.acos(cl(dot(d,ax),-1,1)),w=cl(c,lo,hi);if(w===c)return d;const e=add(d,ax,-dot(d,ax));if(len(e)<1e-4)return d;return nor(add(ax.map(v=>v*Math.cos(w)),nor(e),Math.sin(w)))}; // keeps a direction between two angles from an axis
    function solve(P,dt,eye,mate,a){const look=a.k==='jump'?0:a.look||0;
      const set=(n,o,d,r)=>{const m=mul(frame(o,d,r),IB[I[n]]);out.J.set(m,I[n]*16);return m},tip=(d,k)=>k?nor(add(P.r,crs(P.r,d),k*1.5)):P.r,r=tip(P.cd,P.roll);
      const mp=set('pelvis',P.hip,P.hd,tip(P.hd,P.rollH)),c0=pt(mp,B[I.chest][0]),mc=set('chest',c0,P.cd,r),n0=pt(mc,B[I.neck][0]),t0=pt(mp,B[I.tail][0]);set('tail',t0,add(add(P.hd,up,.0).map(x=>-x),up,-.5),r);
      // the head turns to you when it is curious, as far as a neck allows
      const nk0=nor(add(add(P.f,up,P.nk),P.cd,.5)),h0=add(n0,nk0,LB[I.neck]);let want=nor(add(P.f,up,-.10));glance-=dt;
        if(glance<0){const u=rand();next=u<look*.45?'eye':u<look*.45+(a.mate??.2)&&mate?.on?'mate':[R(-.95,.95),R(-.42,.20)];glance=next==='eye'?R(.5,1.5):R(1.2,5)}
        const busy=a.do==='eat'?!P.up:a.do==='dig'?glance>.4:a.do&&glance>.9&&(a.do==='groom'||a.do==='roll');if(a.do==='eat'&&next==='eye')next=[R(-.8,.8),R(-.2,.1)];
        if(a.k==='jump')want=nor(add(sub(a.v.at(a.b).p,h0),P.f,.3));else if(P.low>.1)want=nor(add(P.f,up,-.10-.75*P.low));else if(busy)want=a.do==='eat'?nor(add(add(P.f,up,-.62),P.r,Math.sin(T*.8)*.10)):nor(sub(mix(P.g[0],P.g[1],.5),h0));else if(next==='eye')want=nor(sub(eye,h0));else if(next==='mate'&&mate?.on)want=nor(sub(own(mate.head),h0));else if(a.k==='walk')want=nor(add(add(P.f,P.r,Math.sin(T*.9)*.25),up,-.16));else if(next)want=nor(add(add(P.f,P.r,Math.sin(next[0])*1.2),up,next[1]));
        const fr=P.f,ang=Math.atan2(dot(want,P.r),dot(want,fr)),lim=cl(ang,-1.45,1.45),ho=Math.hypot(dot(want,P.r),dot(want,fr)),hd=nor([fr[0]*Math.cos(lim)*ho+P.r[0]*Math.sin(lim)*ho,cl(want[1],-.7,.6),fr[2]*Math.cos(lim)*ho+P.r[2]*Math.sin(lim)*ho]);
      head=head&&dt<1?nor(mix(head,hd,1-Math.exp(-dt*(next==='eye'?6:4.5)))):hd;if(P.wag)head=nor(add(head,P.r,P.wag*.5));const nd=nor(add(nk0,head,.30));set('neck',n0,nd,tip(nd,P.rollN));const h1=add(n0,nd,LB[I.neck]),hr=nor(crs(head,up)),tilt=Math.sin(T*.37)*.07;set('head',h1,head,nor(add(hr,up,tilt+(P.rollN||0)*1.6)));
      for(let i=0;i<4;i++){const F=i<2,k='LR'[i&1],n=F?['arm','fore','hand']:['thigh','shin','foot'],A=pt(F?mc:mp,B[I[n[0]+k]][0]),bd=B[I[n[2]+k]],hi=bd[0][1]-.006,W=add(P.g[i],P.gn[i],hi),l1=LB[I[n[0]+k]],l2=LB[I[n[1]+k]];let d=sub(W,A),l=len(d);const m=cl(l,F?.09:.12,(l1+l2)*.978);d=d.map(x=>x/l);if(!F){d=within(d,P.hd,1.0,2.75);const y=-.1+1.1*sm(.1,.6,-P.hd[1]);if(d[1]>y){const q=Math.hypot(d[0],d[2])||1e-6,e=Math.sqrt(1-y*y)/q;d=[d[0]*e,y,d[2]*e]}} // a foot stays under the hip, unless it is coming down head first
        const w=add(A,d,m),c=(l1*l1+m*m-l2*l2)/(2*l1*m),h=Math.sqrt(Math.max(0,1-c*c));
        let b=add(F?P.f.map(x=>-x):add(P.f,up,.25),P.r,side[i]*(F?.45:.35));if(F&&P.cd[1]>.7)b=add(add(up.map(x=>-x),P.r,side[i]*.8),P.f,-.3);b=nor(add(b,d,-dot(b,d)));const kn=add(add(A,d,l1*c),b,l1*h);
        set(n[0]+k,A,sub(kn,A),r);set(n[1]+k,kn,sub(w,kn),r);let fd=nor(add(P.gf[i],P.gn[i],-.24));
        if(!F){const old=toes[i-2];if(old&&dt<1)fd=arc(old,fd,Math.min(1-Math.exp(-dt*16),11*dt/Math.max(.01,Math.acos(cl(dot(old,fd),-1,1)))),P.r);
          const sh=nor(sub(w,kn)),e=nor(add(b,sh,-dot(b,sh)));let q=Math.atan2(dot(fd,e),dot(fd,sh));if(q<-2)q+=2*Math.PI;const lim=cl(q,.25,2.2),x=dot(fd,crs(sh,e)),h=Math.sqrt(Math.max(0,1-x*x));if(lim!==q)fd=nor(add(add(crs(sh,e).map(v=>v*x),sh,Math.cos(lim)*h),e,Math.sin(lim)*h)); // an ankle bends so far and no further
          toes[i-2]=fd}
        set(n[2]+k,w,fd,r)}
      blinkAt-=dt;if(blinkAt<0)blinkAt=a.bathe?.9+Math.random()*3:2+Math.random()*4;const doze=a.do==='doze'?sm(1.5,5,tA)*(1-sm(a.T-1.6,a.T-.4,tA))*(next==='eye'?.2:.95):0;shut+=(Math.max(doze,held>0&&a.k==='sit'&&next!=='eye'?.62:0)-shut)*(1-Math.exp(-dt*1.5));out.blink=Math.max(shut,blinkAt<.14||out.shaking>.2?1:0);
      const hw=world(P.hip),cw=world(c0),in_=hw[1]<.16&&high(hw[0],hw[2])<-.05;if(in_)wet=1;else wet=Math.max(0,wet-dt*(wet>.5?.008:.006));out.wet=wet;out.p=hw.map((v,i)=>(v+cw[i])/2);out.chest=cw;out.hip=hw;out.head=world(h1);out.mouth=world(add(add(h1,head,.115),up,-.03));out.inWater=in_;out.hands=[world(P.g[0]),world(P.g[1])];out.snow=a.w.kind==='snow'&&a.k!=='jump'?1:0;out.fade=1-sm(9.4,11,-out.p[2]);out.on=out.fade>.01;out.moving=a.k!=='sit';for(let i=0;i<out.J.length;i++)if(i%16!==15)out.J[i]*=z_;return out}

    // ---------- doing one thing: a walk, a leap, a rest ----------
    let pal=null,table=null;const others=()=>mates.filter(m=>m!==me&&m.out.on),other=()=>pal,meet=()=>{const l=others();pal=l.length?l.sort((a,b)=>far(a.out.p,out.p)*a.wt-far(b.out.p,out.p)*b.wt)[0]:null;if(pal)for(const m of mates)m.wt=R(.5,1.6)},taken=(q,d)=>others().some(m=>far(q,m.out.p)<d&&Math.abs(q[1]-m.out.p[1])<.8||m.out.goal&&m.out.goal!==q&&far(q,m.out.goal)<d&&Math.abs(q[1]-m.out.goal[1])<.8),away=q=>far(q,spotAt())*z_,spotAt=()=>spot.w.at(spot.s).p;
    function begin(a){cur=a;tA=0;from=pose;turn=null;stuck=0;cut=false;if(a.k==='gone'){pose=from=null;return}s=a.k==='walk'||a.k==='jump'?a.a:a.s;
      if((a.k==='walk'||a.k==='jump')&&from&&a.w.kind!=='trunk'){const y=yawOf(a.w.at(a.a).f);if(Math.abs(wrap(y-yaw))>.5)turn=y}}
    function finish(r){const a=cur;wasSit=a.k==='sit';if(a.k==='walk')spot={w:a.w,s,node:a.node,rock:a.rock};else if(a.k==='jump')spot={w:a.v,s:a.b,node:a.node,rock:a.rock};else if(a.k==='gone')from=null;else spot={w:a.w,s:a.s,node:a.node,rock:a.rock};
      if(pending){mind=pending;pending=null;r=undefined}let q=mind.next(r);for(let i=0;q.done&&i<9;i++){mind=live();q=mind.next()}begin(q.value)}
    let pending=null;const interrupt=g=>{if(!cur)return;if(cur.k==='gone')return;pending=g;if(cur.k==='sit'||cur.k==='stand'||cur.k==='walk'&&cur.w.kind==='snow')cut=true};
    const mouthward=(f,r,i)=>nor(add(add(up.map(v=>v*.62),f,-.55),r,-side[i]*.55)); // fingertips up and in, to the lips
    function hands_(P,a){ // what the hands are busy with while it sits
      const f=P.f,r=P.r,c=a.w.at(a.s).p,at=(x,y,h)=>add(add(add(c,f,x),r,y),up,h),t=tA+(a.ph||0),k=sm(.2,.8,tA)*(1-sm(a.T-.5,a.T-.05,tA)),put=(i,g,gf,gn,w=1)=>{P.g[i]=mix(P.g[i],g,k*w);P.gf[i]=nor(mix(P.gf[i],gf,k*w));P.gn[i]=nor(mix(P.gn[i],gn,k*w))};
      const m=out.mouth&&out.on?own(out.mouth):at(.2,0,.44);
      if(a.do==='dig'){for(const i of[0,1]){const q=t*1.05+i*.5-.07*Math.sin(t*1.7+i),u=(q%1+1)%1,g=at(.27-.15*sm(0,.6,u)+.15*sm(.7,1,u),side[i]*.05,0);g[1]=ground(g[0],g[2])-.01+.06*Math.sin(cl((u-.6)/.4,0,1)*Math.PI);put(i,g,nor(add(f,up,-.5)),up)}P.cd=nor(add(P.cd,f,.5*k))}
      else if(a.do==='eat'){let low=0,on=0;const lie_=a.w.kind==='snow';for(const i of[0,1]){const c=a.bites?.filter(b=>b[2]===i),n=c?.find(b=>tA<b[1])||null,rest=at(.215,side[i]*.075,0);if(lie_)rest[1]=ground(rest[0],rest[2])+.008;let g=rest,q=0;
          if(n&&tA>n[0]-.25){const u=(tA-n[0])/(n[1]-n[0]),lo=at(.235+n[3],side[i]*.055+n[4],0);if(lie_)lo[1]=ground(lo[0],lo[2])-.004;if(u<0)g=mix(rest,add(lo,up,.03*Math.sin((u*(n[1]-n[0])/.25+1)*Math.PI)),1+u*(n[1]-n[0])/.25);else{q=sm(.12,.46,u)*(1-sm(.64,1,u));g=mix(u<.5?lo:rest,add(add(add(m,f,.012),r,side[i]*.004),mouthward(f,r,i),-.072),q);if(q>.02&&q<.98)g=add(g,f,.03*Math.sin(q*Math.PI))}on=Math.max(on,1)}
          low=Math.max(low,1-q);put(i,g,nor(mix(add(f,up,-.4),mouthward(f,r,i),q)),nor(add(mix(up,add(f,up,.5),q),up,.02)))}
        const idle=!a.bites?.some(b=>tA>b[0]-.4&&tA<b[1]+.35);P.up=idle&&k>.5;a.lean=(a.lean??0)+((idle?.45:1)-(a.lean??0))*.06;P.cd=nor(add(P.cd,f,.52*k*a.lean));P.nk=.9-.35*k*a.lean}
      else if(a.do==='scratch'){const i=a.hand||0,o=Math.sin(t*27)*.022*(Math.sin(t*2.1)>-.5?1:0);put(i,at(.02+o*.5,side[i]*.135,.21+o),nor(add(up.map(x=>-x),f,.4)),nor(add(r.map(x=>x*side[i]),up,.2)));P.cd=nor(add(P.cd,r,-side[i]*.18*k))}
      else if(a.do==='groom'){const h=other()?.out;if(h?.on){const b=add(own(h.chest),up,-.02),n=nor(sub(P.hip,b));for(const i of[0,1]){const u=(t*.8+i*.5)%1,p_=sm(0,.25,u)*(1-sm(.5,.9,u));put(i,add(add(add(b,n,.055+.05*p_),r,side[i]*.035),up,.05*Math.sin(t*.31)+.02*i),nor(add(up,n,-.5)),n)}P.cd=nor(add(P.cd,f,.22*k))}}
      else if(a.do==='roll'){const R_=(.018+.040*sm(0,a.T*.7,tA)),u=t*1.7,g=at(.21+.045*Math.sin(u),0,0);g[1]=ground(g[0],g[2])+R_*.9;const lift=sm(a.T*.72,a.T*.8,tA)*(1-sm(a.T-.9,a.T-.3,tA));const b=mix(g,at(.17,0,.27),lift);for(const i of[0,1])put(i,add(b,r,side[i]*(R_+.004)),nor(add(f,up,.2)),r.map(x=>x*side[i]));P.cd=nor(add(P.cd,f,.34*k*(1-lift)));out.ball={p:world(b),r:R_*z_,q:u*1.3}}
      else if(a.do==='paddle'){for(const i of[0,1]){if(a.one===i)continue;const u=t*(1.3+.2*i)+i*2.2,l=sm(.55,.95,Math.sin(t*.55+i))*.16,g=at(.25+.085*Math.cos(u),side[i]*(.10+.07*Math.sin(u)),0);g[1]=(-.015+.02*Math.sin(u*2)+(a.sip?l:0))/z_;put(i,a.sip&&l>.02?mix(g,add(m,f,.02),l/.16):g,nor(add(f,up,-.25)),up)}P.cd=nor(add(P.cd,f,.20*k));out.dip=k>.3}
      else if(a.do==='hug'||a.do==='doze'){for(const i of[0,1])put(i,at(.115,side[i]*.028,.10+.015*i),nor(add(f,up,-.6)),up);P.nk=.75;P.cd=nor(add(P.cd,f,.10*k))}}
    function update(dt,seen,mate){
      const eye=own(seen);T+=dt;tA+=dt;const a=cur;out.shaking=0;out.sway=0;out.dip=false;out.sound=null;if(out.ball&&!(a.do==='roll')){out.ball.r-=dt*.0008;if(out.ball.r<.01)out.ball=null}feel(dt,seen,mate);
      if(a.k==='gone'){out.on=false;if(tA>a.T){spot=a.to;yaw=R(6.28);finish();yaw=cur.w?yawOf(cur.w.at(cur.k==='walk'||cur.k==='jump'?cur.a:cur.s).f):yaw;turn=null}return out}
      let P,done=false,res='ok';
      if(turn!==null){const d=wrap(turn-yaw);yaw+=cl(d,-dt*3,dt*3);P=a.w.kind==='snow'?stand(a.w,a.a,yaw):sitting(a.w.at(a.a).p,yaw,a.w,T);const k=sm(0,.3,tA);if(from&&k<1)P=blend(from,P,k);if(Math.abs(d)<.06&&k>=1){turn=null;from=pose;tA=0}pose=P;return solve(P,dt,eye,mate,a)}
      if(a.k==='walk'){
        let go=1;if(mate?.on&&a.w.kind==='snow'){const p=a.w.at(s),d=sub(own(mate.p),p.p),l=Math.hypot(d[0],d[2]);if(l<.26+.24*mate.size/z_&&Math.abs(d[1])<.6&&dot(d,p.f)>l*.45){go=0;stuck+=dt}}
        out.pace=(out.pace||0)+(go-(out.pace||0))*(1-Math.exp(-dt*7));const v=a.sp*out.pace*Math.min(1,.25+tA*1.6)*Math.min(1,.3+(a.b-s)*2.2),sl=a.w.kind==='snow'?1-.45*cl(Math.abs(a.w.at(s+.2).p[1]-a.w.at(s-.2).p[1])*2,0,1):1;s=Math.min(a.b,s+v*sl*dt);
        P=stride(a.w,s,sm(0,.35,tA)*sm(0,.12,a.b-s)*sm(.05,.4,out.pace),a.sp);yaw=yawOf(P.f);done=s>=a.b-.004;if(stuck>.9){done=true;res='blocked'}if(cut&&a.b-s>.12){done=true;res='cut'}
      }else if(a.k==='jump'){
        const A=a.w.at(a.a).p,B=a.v.at(a.b).p,d=len(sub(B,A)),C=.30+(a.wait||0),F=.26+.17*d;
        if(tA<C){P=stride(a.w,a.a,0,.5);const k=sm(C-.34,C,tA),u=a.w.at(a.a);P.hip=add(add(P.hip,u.u,-.10*k),u.f,-.04*k);P.cd=nor(add(P.cd,u.u,.18*k))}
        else{const q=cl((tA-C)/F,0,1);P=air(a,q);if(tA-dt<C)from=pose;const k=sm(0,.26,tA-C);if(k<1&&from)P=blend(from,P,k);yaw=yawOf(P.f);pose=P;solve(P,dt,eye,mate,a);if(q>=1){out.sound='land';finish('ok')}return out}
      }else{const c=a.w.at(a.s).p,look=a.look||0,to=a.face?a.face():look>=.9&&tA>.25?eye:null;if(to){const d=wrap(face(c,to)-yaw);if(Math.abs(d)>(a.turning?.06:a.face?.2:.75)){a.turning=true;yaw+=cl(d,-dt*2.4,dt*2.4)}else a.turning=false}
        P=a.k==='sit'?sitting(c,yaw,a.w,T):stand(a.w,a.s,yaw);if(a.k==='sit'&&a.do)hands_(P,a);const e=sm(0,.5,tA)*(1-sm(a.T-.5,a.T,tA));
        {const q=T*(a.k==='sit'?1.35:1.6)*(1.12-.12*z_)+z_*9,br=Math.sin(q)+.25*Math.sin(2*q+.6),deep=a.do==='doze'?1.5:1,sh=(Math.sin(T*.23+z_*20)+.6*Math.sin(T*.41+z_*7))*.5; // breath, and weight going slowly from one side to the other
          P.hip=add(P.hip,P.r,sh*(a.k==='sit'?.010:.018)*e);P.cd=nor(add(add(P.cd,up,br*.022*deep),P.r,-sh*.05*e));if(a.k==='sit'){const g=held>0?sm(0,1,tA):0;ease_+=(g-ease_)*(1-Math.exp(-dt*1.2));P.cd=nor(add(add(P.cd,P.f,.20*ease_),P.r,.14*ease_*Math.sin(T*.19+2)));P.nk-=.25*ease_}}
        if(a.do==='shake'){const b=a.brief?.8:1.25,k=sm(.15,.35,tA)*(1-sm(b,b+.25,tA))+(a.brief?0:sm(1.65,1.8,tA)*(1-sm(2.15,2.45,tA))*.8),w=tA*36; // it starts at the head and runs down to the tail
          P.roll=Math.sin(w)*.50*k;P.rollH=Math.sin(w-1.1)*.42*k;P.rollN=Math.sin(w+.9)*.55*k;P.hip=add(add(P.hip,up,-.022*sm(0,.3,tA)*e),P.r,Math.sin(w-1.1)*.024*k);P.cd=nor(add(add(P.cd,P.r,Math.sin(w+.4)*.22*k),up,-.10*e));P.hd=nor(add(P.hd,P.r,-Math.sin(w-.6)*.12*k));P.wag=Math.sin(w+1.3)*.55*k;out.sway=Math.cos(w-.5)*k;P.low=.30*e;out.shaking=k;if(k>.3)wet=Math.max(.40,wet-dt*.55)}
        if(a.do==='bounce'){const u=a.w.at(a.s).u,b=(.5-.5*Math.cos(tA*(a.w.kind==='snow'?11:8.5)))*e;P.hip=add(P.hip,u,-.10*b+.02);P.cd=nor(add(P.cd,u,.22*b))}
        if(a.do==='drink'){P.hip=add(P.hip,P.f,-.03*e);P.cd=nor(add(P.cd,up,-.62*e));P.hd=nor(add(P.hd,up,-.30*e));P.low=e}
        if(a.do==='sniff'){P.cd=nor(add(P.cd,up,-.34*e));P.low=e*.8}
        done=tA>a.T||cut||a.until&&tA>1&&a.until()}
      const slow=a.k==='sit'?.65:wasSit?.6:.26,k=sm(0,slow,tA);if(from&&k<1)P=blend(from,P,k);pose=P;solve(P,dt,eye,mate,a);if(done)finish(res);return out}

    // ---------- ways of getting about ----------
    const flatWay=(p,d)=>way([p,add(p,nor([d[0],0,d[2]]),.4)],'snow'),toward=(p,q)=>{const d=sub(q,p);d[1]=0;return Math.hypot(d[0],d[2])>.02?d:[1,0,0]},onFoot=()=>!spot.node&&!spot.rock;
    const Sit=(T,o={})=>({k:'sit',w:spot.w,s:spot.s,node:spot.node,rock:spot.rock,T,...o}),Stand=(T,o={})=>({k:'stand',w:spot.w,s:spot.s,node:spot.node,rock:spot.rock,T,...o});
    function* leap(q,o={}){ // to a place on the ground or a rock (own units), or to a station on a limb
      const p=spotAt(),n=q.go?q:null,e=n?n.p:q,d=toward(p,e),d3=[d[0],(e[1]-p[1])*.9,d[2]];let w=spot.w,a=spot.s;if(w.kind==='snow'){w=flatWay(p,d);a=0}else if(spot.node&&w.kind!=='trunk'){const l=limbs[spot.node.n],b=dot(l.w[0].at(spot.node.s).f,d3)>=0?0:1;w=l.w[b];a=b?l.L-spot.node.s:spot.node.s}
      let v,b=0;if(n){const l=limbs[n.n],k=n.n==='trunk'||dot(l.w[0].at(n.s).f,d3)>=0?0:1;v=l.w[k];b=k?l.L-n.s:n.s}else v=flatWay(e,d);return yield{k:'jump',w,a,v,b,node:n,rock:o.rock,wait:R(.05,.35)}}
    let doors=null;const gates=()=>doors||=nodes.flatMap(n=>{const p=world(n.p),l=[];for(let k=0;k<14;k++){const a=R(6.28),rf=n.n.startsWith('roof'),d=rf?R(.75,1.5):R(.34,1.05),i=cell(p[0]+Math.cos(a)*d,p[2]+Math.sin(a)*d);if(i<0||!onDry.has(i)||slope[i]>.7)continue;const g=posOf(i),y=p[1]-g[1];const t=topOf(n.n);if(y>.2&&y<(t?2.95:2.3))l.push({n,g,up:y<(n.n.startsWith('fence')?1.9:1.05),y})}return l});
    function* down(q){ // out of the tree or off the rock, ending somewhere on the way to q
      if(spot.rock){const p=world(spotAt()),l=dry.map(i=>POS[i]).filter(c=>{const d=far(c,p);return d>.5&&d<1.05&&p[1]-c[1]>.1});if(!l.length)return;l.sort((a,b)=>far(a,q)-far(b,q));yield*leap(own(l[R(Math.min(5,l.length))|0]))}
      if(spot.node){let b=null,c=1e9;for(const d of gates()){if(d.n.c!==spot.node.c)continue;const k=(far(d.g,q)+far(d.g,world(spotAt()))+d.y*.8)*R(.75,1.25);if(k<c){c=k;b=d}}yield*through(b.n);if(spot.node===b.n)yield*leap(own(b.g))}}
    function* through(goal){ // limb by limb, choosing a slightly different way each time
      const dist=nodes.map(()=>1e9),prev=[],done=new Set(),w=nodes.map(()=>R(.5,1.6));dist[spot.node.i]=0;for(;;){let u=null;for(const n of nodes)if(!done.has(n)&&dist[n.i]<1e9&&(!u||dist[n.i]<dist[u.i]))u=n;if(!u||u===goal)break;done.add(u);for(const e of u.go){if(e.k==='walk'&&u.n==='trunk'&&e.to.s<u.s)continue;const c=dist[u.i]+e.c*w[e.to.i];if(c<dist[e.to.i]){dist[e.to.i]=c;prev[e.to.i]={u,e}}}}
      if(dist[goal.i]>1e8)return false;const l=[];for(let n=goal;n!==spot.node;n=prev[n.i].u)l.unshift(prev[n.i].e);out.goal=world(goal.p);
      for(let i=0;i<l.length;){if(l[i].k==='jump'){yield*leap(l[i].to);i++;if(rand()<.35)yield Stand(R(.3,1.4))}else{const a=spot.node,up_=l[i].to.s>a.s;let j=i;while(j+1<l.length&&l[j+1].k==='walk'&&(l[j+1].to.s>l[j].to.s)===up_)j++;const b=l[j].to,q=limbs[a.n],k=up_?0:1;yield{k:'walk',w:q.w[k],a:k?q.L-a.s:a.s,b:k?q.L-b.s:b.s,sp:a.n==='trunk'?.42:topOf(a.n)?R(.5,.85):R(.38,.6),node:b};i=j+1}}return true}
    function* walkTo(q,o={}){ // q in metres
      yield*down(q);let r='ok';for(let n=0;n<4;n++){const p=world(spotAt());if(far(p,q)<.12)return true;out.goal=q;const no=others().filter(m=>far(m.out.p,q)>.5&&!m.high()).map(m=>[...m.out.p,.75]);if(far(seenAt,q)>.9)no.push([...seenAt,1]);const job=seeking(table||=desk(),p,q,o.wet,no);let rt;for(;;){const r=job.next();if(r.done){rt=r.value;break}yield Stand(.01)}if(!rt)return false;
        const l=[p],b=rt.pts;for(let i=3;i<b.length-2;i+=3){const u=b[i-1],v=b[i],w=b[i+1];l.push([(u[0]+v[0]+w[0])/3,0,(u[2]+v[2]+w[2])/3])}const e=b[b.length-1];if(far(l[l.length-1],e)>.1)l.push(far(q,e)<.12?q:e);if(l.length<2)return true;
        const w=way(l.map(own),'snow');r=yield{k:'walk',w,a:0,b:Math.max(.05,w.L-.02),sp:o.sp||R(.6,.85),look:o.look};if(r==='ok')return true;if(o.near&&far(world(spotAt()),q)<.7)return true;yield Stand(R(.4,1.6),{mate:.8})}return false}
    function* climbTo(goal){if(!spot.node){const p=world(spotAt()),l=gates().filter(d=>d.up&&d.n.c===goal.c);let b=null,c=1e9;for(const d of l){const k=far(d.g,p)*R(.7,1.3)+(d.n.n===goal.n?0:1.5)+(topOf(goal.n)?far(d.g,world(goal.p))*.8:0);if(k<c){c=k;b=d}}if(!b||!(yield*walkTo(b.g)))return false;yield*leap(b.n)}return yield*through(goal)}
    function* rockTo(r){const l=dry.map(i=>POS[i]).filter(c=>{const d=far(c,r);return d>.5&&d<1.0&&r[1]-c[1]>.12&&r[1]-c[1]<1});if(!l.length)return false;const p=world(spotAt());l.sort((a,b)=>far(a,p)-far(b,p));if(!(yield*walkTo(l[R(Math.min(8,l.length))|0])))return false;yield*leap(own(r),{rock:true});return true}

    // ---------- wants, and what each one leads to ----------
    const need={cold:R(.2,.8),food:R(.2,.8),play:R(.2,.8)*T_.play,rest:R(.3),company:R(.2,.7)},mem={};let trust=T_.trust,still=0,lastEye=null,near=9,quiet=0,scare=0,held=0;out.doing='';out.goal=null;
    const nearby=(l,p,a,b,cosy)=>{if(cosy&&far(p,seenAt)>4.5)b=Math.max(b,far(p,seenAt)-1);const q=[];for(const i of l){const c=POS[i],x=c[0]-p[0],z=c[2]-p[2],d=x*x+z*z;if(d>a*a&&d<b*b)q.push(c)}const one=()=>q.length?pick(q):POS[pick(l)];let o=null,s=1e9; // cosy: of a few, the one that suits it best, not far from you and clear of the rest
      for(let i=0;i<(cosy?7:3);i++){const c=one(),k=(taken(c,.55)?9:0)+(cosy?Math.abs(far(c,seenAt)-T_.shy-1.1-2.2*(1-trust))*R(.4,1.2):0);if(k<s){s=k;o=c}}return o},here=()=>world(spotAt()),calmly=m=>m?.out.on&&m.settled();
    const Rest=()=>pick([{do:'hug'},{do:'hug'},{do:'doze',bathe:1},{},{do:'scratch',hand:R(2)|0},{look:.15,mate:.4}]);
    // eating is a brisk business: snatch, stuff, snatch, stuff, one hand and then the other, now and then a pause to chew
    const Eat=()=>{const l=[];let t=.35,h=R(2)|0;for(let b=R(2,4.6)|0;b>0;b--){for(let n=R(4,11)|0;n>0;n--){const d=R(.46,.80);l.push([t,t+d,h,R(-.05,.05),R(-.05,.05)]);t+=d*(rand()<.5?.62:1);if(rand()<.72)h^=1}t+=R(.5,2.4)}return{...Sit(t+.3,{do:'eat',bites:l}),mate:.3}};
    const DO={
      *wander(){for(let i=R(1,3.5)|0;i>=0;i--){yield*walkTo(nearby(dry,here(),1.2,5,1),{look:.25});yield rand()<.4?Stand(R(1.2,3),{do:'sniff'}):Stand(R(.8,3.5),{look:.15,mate:.3})}},
      *forage(){let c=nearby(snowy,here(),.6,4.5,1);for(let i=R(2,6)|0;i>0;i--){yield*walkTo(c,{sp:R(.45,.65)});if(rand()<.4)yield Stand(R(1,2.4),{do:'sniff'});yield Sit(R(1.6,4),{do:'dig',ph:R(9)});if(rand()<.75){yield Eat();need.food-=.22}c=nearby(snowy,here(),.4,1.6)}},
      *visit(){const d=T_.shy+(1-trust)*2.4;yield*walkTo(nearby(dry,seenAt,d,d+1.6),{look:.2});yield Stand(R(1,2.4),{look:.9});for(let i=R(1,3)|0;i>=0;i--){yield rand()<.4&&!boards(here())?Eat():Sit(R(4,11),pick([{do:'scratch',hand:R(2)|0},{mate:.5},{do:'hug'},{look:.2}]));if(rand()<trust*.6)yield*walkTo(nearby(dry,seenAt,Math.max(T_.shy,near-1.2),near+.3),{sp:.42,look:.2})}},
      *climb(){for(let i=R(2,6.5)|0;i>=0;i--){const tree=n=>n.n.startsWith('maple');if(!(yield*climbTo(pick(nodes.filter(n=>n.n!=='trunk'&&!topOf(n.n)&&n!==spot.node&&!taken(world(n.p),.4)&&(!spot.node||tree(n)===tree(spot.node)))))))return;const u=rand();if(u<.3*T_.play)yield Stand(R(1.6,4),{do:'bounce'});else yield Sit(R(2.5,14)*(T_.play>.8?.7:1),pick([{look:.25},{mate:.4},{do:'hug'},{do:'scratch'},{do:'hug'}]))}},
      // up on the bamboo fence or the bath roof, along it for a while, and down again with a leap
      *tops(kind){const free=n=>n.n.startsWith(kind)&&!taken(world(n.p),.7),l=nodes.filter(free);if(!l.length)return;const g=[pick(l),pick(l),pick(l)].sort((a,b)=>far(world(a.p),seenAt)-far(world(b.p),seenAt))[rand()<.7?0:1];if(!(yield*climbTo(g)))return;
        for(let i=R(1,4)|0;i>=0;i--){const y=R(6.28),c=spotAt(),w=spot.w.at(spot.s),k=rand()<.5?1:-1,o=kind==='roof'?nor([w.u[0],0,w.u[2]]):[w.r[0]*k,0,w.r[2]*k];yield rand()<.3*T_.play?Stand(R(1.4,3.2),{do:'bounce'}):Sit(R(3,12),{...pick([{look:.3},{mate:.5},{do:'scratch',hand:R(2)|0},{do:'hug'},{do:'doze'}]),face:()=>add(c,o)});
          if(i&&rand()<.75){const m=nodes.filter(n=>free(n)&&n!==spot.node&&n.c===spot.node.c&&len(sub(n.p,spotAt()))*z_<3.2);if(m.length)yield*through(pick(m))}}
        need.play-=.15;yield*walkTo(nearby(dry,here(),.6,3,1));yield Stand(R(.5,1.5),{mate:.3})},
      *fence(){yield*DO.tops('fence')},*roof(){yield*DO.tops('roof')},
      *drink(){yield*walkTo(nearby(shore,here(),0,5));const p=here(),w=water.map(i=>POS[i]).filter(c=>far(c,p)<.7);const q=w.length?own(pick(w)):null;yield Stand(R(3,7),{do:'drink',face:q&&(()=>q)});yield Stand(R(.8,2),{look:.5})},
      *perch(){const l=rocks.filter(r=>!taken(r,.6));if(!l.length||!(yield*rockTo(pick(l))))return;for(let i=R(1,3)|0;i>=0;i--)yield Sit(R(5,18),Rest())},
      *rest(){const m=other();if(calmly(m)&&!m.high()&&!m.wading()&&rand()<.6){const o=m.out,r=crs(nor(sub(o.chest,o.hip)[1]>9?[0,0,1]:m.facing()),up),k=rand()<.5?1:-1,q=add(o.hip,r,k*.25*(z_+o.size)/2);yield*walkTo(q,{near:1});m.hold(R(12,30));const y=m.yaw();for(let i=0;i<2;i++)yield Sit(R(6,16),{do:pick(['hug','doze']),bathe:1,face:()=>add(spotAt(),[-Math.sin(y),0,-Math.cos(y)])});need.company-=.4}
        else{yield*walkTo(nearby(dry,here(),.3,3.5,1));for(let i=R(1,3)|0;i>=0;i--)yield Sit(R(6,20),Rest())}need.rest=0},
      *groom(){const m=other();if(!calmly(m)||m.high()||m.wading())return;const o=m.out,q=add(o.hip,m.facing(),-.31*(z_+o.size)/2);if(!(yield*walkTo(q,{near:1,sp:.6}))||!calmly(m)||far(here(),o.hip)>.75)return;const t=R(10,34);m.hold(t+2);yield Sit(t,{do:'groom',ph:R(5),face:()=>own(m.out.hip),until:()=>!calmly(m)});need.company=0;m.need.company-=.6;m.need.rest-=.2;if(calmly(m)&&rand()<.55*m.T.kind){yield Stand(R(.4,1));const t=R(9,22);m.repay(me,t);yield Sit(t+9,{do:rand()<.5?'hug':null,face:()=>add(own(m.out.hip),sub(spotAt(),own(m.out.hip)),2)})}},
      // the smallest keeps near its mother: a little behind her, pressed up against her when she sits
      *follow(){const m=mates.find(q=>q.T.mum);if(!m?.out.on||m===me)return;pal=m;for(let i=R(3,8)|0;i>0&&m.out.on&&!m.high()&&!m.wading();i--){if(far(here(),m.out.p)>.75)yield*walkTo(nearby(dry,m.out.p,.35,.75),{sp:rand()<.3?1.1:.75,near:1,look:.1});if(calmly(m)&&far(here(),m.out.p)<1){const y=m.yaw();yield Sit(R(5,13),{do:pick(['hug','hug','scratch',null]),mate:.6,face:()=>add(spotAt(),[-Math.sin(y),0,-Math.cos(y)])})}else yield Stand(R(.5,1.8),{mate:.9})}need.company-=.5},
      *tease(){const m=other();if(!m?.out.on||m.high()||m.wading())return;const a=R(6.28);yield*walkTo(add(m.out.p,[Math.cos(a),0,Math.sin(a)],.8),{sp:1.15,near:1});yield Stand(R(.7,1.7),{do:'bounce',face:()=>own(m.out.p)});m.poke(me);yield*bolt(m.out.p,rand()<.4);need.play-=.45},
      *chase(){const m=other();for(let i=R(2,5)|0;i>0&&m?.out.on&&!m.high();i--)if(!(yield*walkTo(nearby(dry,m.out.p,.3,.9),{sp:1.2,near:1})))break;yield Stand(R(.8,2),{mate:.9,do:rand()<.4?'bounce':null});need.play-=.5},
      *snowball(){yield*walkTo(nearby(snowy,here(),.3,3,1));yield Sit(R(8,19),{do:'roll',ph:R(4)});if(rand()<.6)yield Sit(R(1.5,4),{look:.5});need.play-=.35},
      *bathe(){if(!perchs.length)return;const m=other();const clear=f=>{let q=f();for(let i=0;i<14&&(taken(q,.5)||far(q,seenAt)<.8);i++)q=f();return q};let q=clear(()=>rand()<.35&&m?.wading()?nearby(perchs,m.out.p,.45,1.1):posOf(pick(perchs)));if(!(yield*walkTo(q,{wet:1,sp:.6,look:.3})))return;const mid=own([-.2,0,.4]);
        for(let i=R(2,5)|0;i>=0;i--){yield Sit(R(8,24),{face:rand()<.8?()=>mid:null,...pick([{look:.2},{do:'doze',bathe:1},{do:'doze',bathe:1},{mate:.5},{do:'paddle',ph:R(9)},{do:'paddle',ph:R(9),one:R(2)|0,sip:1},{do:'scratch',hand:R(2)|0}])});need.cold=Math.max(0,need.cold-.3);if(rand()<.3)yield*walkTo(clear(()=>nearby(perchs,here(),.4,2)),{wet:1,sp:.42})}
        need.cold=0;yield*walkTo(nearby(shore,here(),.3,1.8),{wet:1,sp:.5})},
      *leave(){const w=woods.filter(i=>posOf(i)[2]<-11.1);yield*walkTo(posOf(pick(w)),{sp:.8});if(world(spotAt())[2]>-10.6)return;const p=posOf(pick(w));yield{k:'gone',T:R(8,26),to:{w:here0(own(p)),s:0}};need.food*=.4;need.rest*=.5;yield*walkTo(nearby(dry,p,1.5,5))}};
    function* bolt(q,tree){const p=here();if(tree&&!spot.node&&(yield*climbTo(pick(nodes.filter(n=>n.p[1]*z_>1.4)))))return yield Sit(R(2,6),{look:.8});const l=dry.map(i=>POS[i]).filter(c=>far(c,q)>2.6&&far(c,p)<4.5&&dot(sub(c,p),sub(p,q))>0);yield*walkTo(l.length?pick(l):nearby(dry,q,3,8),{sp:1.3});yield Stand(R(1,2.5),{look:.9})}
    function choose(){meet();const m=other(),o=m?.out,dayd=k=>T-(mem[k]??-400),L=[
        ['bathe',need.cold*need.cold*1.55*T_.bath+(m?.wading()?.25:0)],['forage',need.food*.95],['climb',.62*T_.climb+need.play*.35],['visit',(still>3?.62:.34)*(.3+trust)],['wander',.42],['fence',.66*T_.climb+need.play*.2],['roof',.60*T_.climb+need.play*.2],['drink',.24],['perch',.34*(1+need.rest)],['rest',need.rest*1.15+(calmly(m)?need.company*.3:0)],
        ['groom',calmly(m)&&!m.high()?need.company*1.25*T_.kind:0],['tease',o?.on?need.play*.95*T_.play:0],['snowball',need.play*.62*T_.play],['leave',.12*others().length],['follow',T_.child&&mates.some(q=>q.T.mum&&q.out.on&&!q.high()&&!q.wading())?1.0+need.company*.6:0]];
      let best='wander',b=-1;for(const[k,v]of L){const x=v*R(.45,1.55)*(1-.9*Math.exp(-dayd(k)/(k==='wander'?35:75)));if(x>b){b=x;best=k}}mem[best]=T;return best}
    function* live(){if(wet>.6&&spot.w&&!spot.node&&high(...(p=>[p[0],p[2]])(here()))>-.05){yield Stand(R(.15,.6));yield Stand(2.7,{do:'shake'});if(rand()<.35)yield Stand(1.9,{do:'shake',brief:1})}const k=choose();out.doing=k;out.log?.(k);yield Stand(R(.2,1.1),{mate:.2,look:.2});yield*DO[k]()}
    // how it feels, moment to moment, and what it makes of you
    let seenAt=[0,1.8,4],seeV=0;function feel(dt,eye,mate){
      const v=lastEye?far(eye,lastEye)/Math.max(dt,.001):0;lastEye=eye;seenAt=eye;seeV+=(Math.min(v,4)-seeV)*(1-Math.exp(-dt*3));still=seeV<.15?still+dt:0;near=out.on?far(eye,out.p):9;trust=cl(trust+dt*(still>4?.0022:0)-dt*(seeV>1&&near<3?.02:0),.05,1);
      need.cold=cl(need.cold+dt*(out.inWater?-.02:.0042),0,1.1);need.food=cl(need.food+dt*.0044,0,1.1);need.play=cl(need.play+dt*.008*T_.play,0,1.1);need.rest=cl(need.rest+dt*(cur?.k==='walk'?.009:.002),0,1.1);need.company=cl(need.company+dt*.005,0,1.1);scare-=dt;held-=dt;if(held>0&&cur?.k==='sit'&&tA>cur.T-.8&&!cut)cur.T+=dt;
      if(out.on&&scare<0&&near<T_.shy*(1.25-.5*trust)&&seeV>.25&&cur.k!=='jump'&&out.p[1]<1.4){scare=6;trust=Math.max(.05,trust-.08);out.doing='flee';interrupt(bolt(eye,rand()<.4));warn(eye)}}
    const warn=p=>{for(const m of others())if(far(m.out.p,out.p)<5)m.alarm(p)}; // one that runs sets the others looking
    const me={wt:1,out,need,T:T_,update,yaw:()=>yaw,facing:()=>[-Math.sin(yaw),0,-Math.cos(yaw)],settled:()=>cur.k==='sit'&&scare<0,high:()=>!!(spot.node||spot.rock||cur.k==='jump'),wading:()=>out.on&&out.inWater,hold:t=>{held=t},
      poke(by){if(scare>0||rand()>.25+.6*need.play)return;scare=5;pal=by;out.doing='chase';mem.chase=T;interrupt(DO.chase())},
      // a splash or a sudden hand nearby: it looks, and if that was close it goes
      startle(p,v){if(!out.on||!cur||cur.k==='jump')return;const d=far(p,out.p);if(d<4&&v>.1){next='eye';glance=1.5}if(d<1.1&&v>.35&&scare<0){scare=7;out.doing='flee';interrupt(bolt(p,rand()<.5));warn(p)}},
      alarm(p){if(!out.on||scare>0||!cur||cur.k==='jump')return;next='eye';glance=R(1.2,3);shut=0;if(cur.k==='sit'&&cur.do!=='roll'&&rand()<.35&&far(p,out.p)<3){scare=3;const g=(function*(){yield Stand(R(1.2,3),{look:.95})})();interrupt(g)}},
      repay(by,t){if(scare>0)return;pal=by;held=0;out.doing='groom';const o=by.out;interrupt((function*(){const q=add(o.hip,by.facing(),-.31*(z_+o.size)/2);if(far(here(),o.hip)>.62&&!(yield*walkTo(q,{near:1,sp:.5})))return;yield Sit(t,{do:'groom',ph:R(5),face:()=>own(o.hip),until:()=>!by.settled()})})())},
      start(k){meet();const p=k==='bathe'?posOf(pick(seats.filter(i=>!taken(posOf(i),.5)))):k==='climb'||k==='fence'||k==='roof'?null:nearby(dry,seenAt,1.6,7,1);spot=p?{w:here0(own(p)),s:0}:null;if(!p){const n=pick(nodes.filter(n=>n.n!=='trunk'&&!taken(world(n.p),.5)&&(k==='climb'?!topOf(n.n):n.n.startsWith(k))));spot={w:limbs[n.n].w[0],s:n.s,node:n}}yaw=R(6.28);out.on=k!=='later';out.p=out.chest=out.hip=out.head=world(spot?spotAt():[0,0,99]);
        mind=(function*(){if(k==='later'){const q=posOf(pick(woods.filter(i=>posOf(i)[2]<-11)));yield{k:'gone',T:R(T_.late,T_.late+14),to:{w:here0(own(q)),s:0}};yield*walkTo(nearby(dry,q,2,5),{look:.4});yield Stand(R(1.5,3),{look:1})}else if(k==='bathe'){out.doing='bathe';yield Sit(R(6,22),{look:.2});yield*DO.bathe()}else yield Sit(R(1,6),{mate:.4})})();begin(mind.next().value);from=null},
      act(k,g){out.doing=k;pending=g||DO[k]();cut=true;if(cur.k==='gone')cur.T=0},get step(){return cur},get spot(){return spot},DO,nodes};
    return me;
  }
  // an old hand who likes the water and the quiet, a mother, a young one who cannot sit still, and a smaller one who climbs everything
  const mates=[];for(const t of[{size:1,play:.35,climb:.55,bath:1.25,kind:1.2,trust:.45,shy:1.5,late:3},{size:.90,play:.5,climb:.8,bath:1.1,kind:1.4,trust:.4,shy:1.35,late:5,mum:1},{size:.72,play:1.25,climb:1.4,bath:.8,kind:.7,trust:.35,shy:1.15,late:12},{size:.62,play:1.4,climb:1.6,bath:.7,kind:.8,trust:.5,shy:1.0,late:9,child:1}])mates.push(creature(t));
  // how you find them is different every time, but there are always some about
  const first=['bathe','bathe',rand()<.5?'fence':'roof','climb','sit','sit','later'];for(let i=first.length-1;i;i--){const j=rand()*(i+1)|0;[first[i],first[j]]=[first[j],first[i]]}mates.forEach((m,i)=>m.start(first[i]));
  return{list:mates,ground:lie,bed,afloat,update(dt,eye){for(const m of mates){let b=null,d=1e9;for(const o of mates)if(o!==m&&o.out.on&&m.out.on){const l=len(sub(o.out.p,m.out.p));if(l<d){d=l;b=o.out}}m.update(dt,eye,b)}},startle:(p,v)=>mates.forEach(m=>m.startle(p,v)),seats,rocks,dry,water,posOf,seek,boards}
}
