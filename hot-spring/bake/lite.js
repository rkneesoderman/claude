// node lite.js <baked folder>: small meshes and textures for headsets and phones. Needs: npm i meshoptimizer, and Pillow for lite.py
const fs=require('fs'),z=require('zlib'),D=process.argv[2]+'/',{MeshoptSimplifier:S}=require(process.env.MESHOPT||'meshoptimizer');
const s=JSON.parse(fs.readFileSync(D+'scene.json')),out={};let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
S.ready.then(()=>{S.useExperimentalFeatures=true;
  // SLIM: first thin out the stones of the full mesh, which come out of the bake far denser than anyone can see
  const jobs=process.env.SLIM?[['mesh-a',1]]:['mesh-a','mesh-b','mesh-c','mesh-fir'].map(n=>[n,0]);for(const[n,slim]of jobs){
  const m=s.mesh[n],b=z.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(D+n+'.json')),'base64')),V=Buffer.from(b.subarray(0,m.v*20)),sz=m.hi.map((x,i)=>x-m.lo[i]);
  const ix=new Uint32Array(b.buffer.slice(b.byteOffset+m.v*20,b.byteOffset+m.v*20+m.i*4)),P=new Float32Array(m.v*3),A=new Float32Array(m.v*5);
  for(let i=0;i<m.v;i++){for(let k=0;k<3;k++){P[i*3+k]=m.lo[k]+V.readUInt16LE(i*20+k*2)/65535*sz[k];A[i*5+2+k]=V.readInt8(i*20+12+k)/127}for(let k=0;k<2;k++)A[i*5+k]=V.readUInt16LE(i*20+8+k*2)/65535*m.us}
  const by={};for(let i=0;i<m.i;i+=3){const k=V[ix[i]*20+6];(by[k]||=[]).push(ix[i],ix[i+1],ix[i+2])}
  let res=[];
  for(const k in by){let q=new Uint32Array(by[k]);const t0=q.length/3;
    if(k==10||k==11){ // twigs are loose cards: keep some of them, a little larger
      const at=new Map(),par=new Uint32Array(m.v).map((_,i)=>i),f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
      for(let i=0;i<q.length;i++){const v=q[i],key=P[v*3]+','+P[v*3+1]+','+P[v*3+2];if(at.has(key))par[f(v)]=f(at.get(key));else at.set(key,v)}
      for(let i=0;i<q.length;i+=3){par[f(q[i])]=f(q[i+1]);par[f(q[i+1])]=f(q[i+2])}
      const c=new Map(),r=[];for(let i=0;i<q.length;i++){const g=f(q[i]);let e=c.get(g);if(!e)c.set(g,e={v:new Set(),on:rnd()<(k==10?.36:.22)});e.v.add(q[i])}
      for(const e of c.values())if(e.on){const o=[0,0,0];for(const v of e.v)for(let a=0;a<3;a++)o[a]+=P[v*3+a]/e.v.size;const big=k==10?1.45:1.1;for(const v of e.v)for(let a=0;a<3;a++)V.writeUInt16LE(Math.max(0,Math.min(65535,Math.round((o[a]+(P[v*3+a]-o[a])*big-m.lo[a])/sz[a]*65535))),v*20+a*2)}
      for(let i=0;i<q.length;i+=3)if(c.get(f(q[i])).on)r.push(q[i],q[i+1],q[i+2]);q=new Uint32Array(r)}
    else{const want=slim?(k==2?.24:1):{0:n==='mesh-b'?.13:n==='mesh-c'?.8:.5,1:n==='mesh-b'?.2:n==='mesh-c'?.22:.35,2:n==='mesh-b'?.2:.14,3:n==='mesh-a'?.75:.4,4:.4,5:.35,12:.16}[k]??.3,w=n==='mesh-fir'?[.05,.05,.1,.1,.1]:[6,6,.12,.12,.12];
      const flags=n==='mesh-a'&&k==3?[]:['Prune'];q=S.simplifyWithAttributes(q,P,3,A,5,w,null,Math.floor(t0*want)*3,slim?.01:n==='mesh-c'?(k==0?.0012:.004):.05,flags)[0]}
    console.log(n,'kind',k,t0,'->',q.length/3);for(const i of q)res.push(i)}
  const map=new Map(),I=new Uint32Array(res.length),keep=[];res.forEach((v,i)=>{let e=map.get(v);if(e===undefined){map.set(v,e=keep.length);keep.push(v)}I[i]=e});
  const W=Buffer.alloc(keep.length*20);keep.forEach((v,i)=>V.copy(W,i*20,v*20,v*20+20));const g=z.gzipSync(Buffer.concat([W,Buffer.from(I.buffer)]),{level:9});
  if(slim){fs.writeFileSync(D+n+'.json',JSON.stringify(g.toString('base64')));s.mesh[n]={...m,v:keep.length,i:I.length};fs.writeFileSync(D+'scene.json',JSON.stringify(s));console.log('slim',I.length/3,g.length>>10,'KB');process.exit()}
  fs.writeFileSync(D+n.replace('mesh','lite')+'.json',JSON.stringify(g.toString('base64')));out[n.replace('mesh','lite')]={...m,v:keep.length,i:I.length};console.log(n,'total',I.length/3,'tris',keep.length,'verts',g.length>>10,'KB')}
  fs.writeFileSync(D+'lite.json',JSON.stringify(out))});
