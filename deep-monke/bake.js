// The ray tracer. It runs once, on the loading screen, in its own small WebGL context.
// Every point of the cave's surface is one pixel. For each one it shoots rays through the cave's distance field: soft shadow
// rays to every lamp and crystal, then rays that bounce off the rock twice and pick up the light they find there.
// The answer is read back, stored on the mesh, and from then on the game only draws it.
const FS=(NL)=>`#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D S;uniform sampler2D tP,tN;uniform vec3 mn,dim;uniform float cell;uniform int pass,rays;
uniform vec4 A[${NL}],B[${NL}],C[${NL}];   // place+size, colour+reach, direction+cone
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
uint sd;float rnd(){sd=sd*747796405u+2891336453u;uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u;w=(w>>22u)^w;return float(w)/4294967296.;}
vec3 ball(){float z=rnd()*2.-1.,a=rnd()*6.2831853,r=sqrt(max(0.,1.-z*z));return vec3(r*cos(a),r*sin(a),z);}
float open(vec3 p){return -texture(S,((p-mn)/cell+.5)/dim).r;}   // how far the nearest rock is
float march(vec3 o,vec3 d,float m){float t=.04;for(int i=0;i<44;i++){float h=open(o+d*t);if(h<.025)return t;t+=max(h*.85,.05);if(t>m)return m+1.;}return t;}
vec3 normalAt(vec3 p){vec2 e=vec2(cell*.6,0.);return normalize(vec3(open(p+e.xyy)-open(p-e.xyy),open(p+e.yxy)-open(p-e.yxy),open(p+e.yyx)-open(p-e.yyx))+1e-6);}
// light arriving at p straight from light k, with a shadow ray to a random spot on the lamp
vec3 lamp(int k,vec3 p,vec3 n,bool probe,out vec3 l){vec3 v=A[k].xyz+ball()*A[k].w-p;float d2=max(dot(v,v),.09),d=sqrt(d2);l=v/d;float R=B[k].w;if(d>R)return vec3(0.);
  float c=probe?.4:dot(n,l);if(c<=0.)return vec3(0.);float w=1.-pow(d/R,4.);float q=c*w*w/d2;if(C[k].w>-1.5)q*=smoothstep(C[k].w,mix(C[k].w,1.,.35),dot(-l,C[k].xyz));if(q*max(B[k].x,max(B[k].y,B[k].z))<.0008)return vec3(0.);
  return march(p,l,d-.12)>d-.12?B[k].xyz*q:vec3(0.);}
vec4 enc(vec3 c){return vec4(sqrt(clamp(c/24.,0.,1.)),1.);}
const vec3 ROCK=vec3(.52,.46,.39);
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);vec4 pp=texelFetch(tP,ij,0);vec3 n=texelFetch(tN,ij,0).xyz;sd=uint(ij.x)*1973u+uint(ij.y)*9277u+uint(pass)*26699u+1u;rnd();rnd();
  if(pp.w<.5){o0=o1=vec4(0.);o2=vec4(.5);return;}
  bool probe=dot(n,n)<.1;vec3 p=pp.xyz+n*.11,dir=vec3(0.),E=vec3(0.),I=vec3(0.),l;float W=0.;
  for(int k=0;k<${NL};k++){vec3 e=lamp(k,p,n,probe,l);E+=e;float w=dot(e,vec3(.3,.5,.2));dir+=l*w;W+=w;}
  for(int r=0;r<rays;r++){vec3 ro=p,N=n,th=vec3(1.),d0=vec3(0.);bool pr=probe;
    for(int b=0;b<2;b++){vec3 d=pr?ball():normalize(N+ball()*.999);if(b==0)d0=d;float t=march(ro,d,40.);if(t>40.)break;
      ro+=d*t;N=normalAt(ro);ro+=N*.08;th*=ROCK;pr=false;
      // one lamp per bounce, picked at random by how much it could give
      float sum=0.,pick=rnd();int c=-1;float pw=0.;for(int k=0;k<${NL};k++){vec3 v=A[k].xyz-ro;float d2=max(dot(v,v),.2);if(d2>B[k].w*B[k].w)continue;float w=(B[k].x+B[k].y+B[k].z)/d2;if(C[k].w>-1.5&&dot(-normalize(v),C[k].xyz)<C[k].w)continue;sum+=w;if(pick<w/sum){c=k;pw=w;pick/=w/sum;}else pick=(pick-w/sum)/(1.-w/sum);}
      if(c>=0){vec3 e=min(th*lamp(c,ro,N,false,l)*sum/pw,vec3(9.));I+=e;float w=dot(e,vec3(.3,.5,.2))/float(rays);dir+=d0*w;W+=w;}}}
  o0=enc(E);o1=enc(I/float(rays));o2=vec4(W>0.?dir/W*.5+.5:vec3(.5),1.);}`;

export async function rayTrace({D,n,mn,cell},lights,P,N,{passes=10,rays=8,budget=2200,onPass}={}){
  const cv=document.createElement('canvas'),count=P.length/3,W=512,H=Math.ceil(count/W);cv.width=cv.height=1;
  const g=cv.getContext('webgl2',{antialias:false,depth:false,powerPreference:'high-performance'});if(!g)throw Error('This browser has no WebGL 2');
  const sh=(t,s)=>{const q=g.createShader(t);g.shaderSource(q,s);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error('ray tracer: '+g.getShaderInfoLog(q));return q},pr=g.createProgram();
  g.attachShader(pr,sh(g.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,FS(lights.length)));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))throw Error('ray tracer: '+g.getProgramInfoLog(pr));g.useProgram(pr);
  const u=k=>g.getUniformLocation(pr,k);let unit=0;
  const tex2=(src,name)=>{const a=new Float32Array(W*H*4);for(let i=0;i<count;i++){a[i*4]=src[i*3];a[i*4+1]=src[i*3+1];a[i*4+2]=src[i*3+2];a[i*4+3]=1}g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,W,H,0,g.RGBA,g.FLOAT,a);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.uniform1i(u(name),unit++)};
  tex2(P,'tP');tex2(N,'tN');
  g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_3D,g.createTexture());g.pixelStorei(g.UNPACK_ALIGNMENT,4);g.texImage3D(g.TEXTURE_3D,0,g.R16F,n[0],n[1],n[2],0,g.RED,g.FLOAT,D);for(const k of ['WRAP_S','WRAP_T','WRAP_R'])g.texParameteri(g.TEXTURE_3D,g['TEXTURE_'+k],g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.uniform1i(u('S'),unit++);
  g.uniform3f(u('mn'),...mn);g.uniform3f(u('dim'),...n);g.uniform1f(u('cell'),cell);
  g.uniform4fv(u('A'),lights.flatMap(l=>[...l.p,l.r]));g.uniform4fv(u('B'),lights.flatMap(l=>[...l.c.map(v=>v*l.I),l.R]));g.uniform4fv(u('C'),lights.flatMap(l=>l.dir?[...l.dir,l.cone]:[0,0,0,-2]));
  g.activeTexture(g.TEXTURE0+unit);g.bindFramebuffer(g.FRAMEBUFFER,g.createFramebuffer());const at=[0,1,2].map(i=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,W,H);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,t,0);return g.COLOR_ATTACHMENT0+i});g.drawBuffers(at);g.viewport(0,0,W,H);
  const direct=new Float32Array(count*3),bounce=new Float32Array(count*3),dir=new Float32Array(count*3),wt=new Float32Array(count),px=[0,1,2].map(()=>new Uint8Array(W*H*4));let ms=0,k=0;
  const sq=new Float32Array(256);for(let i=0;i<256;i++)sq[i]=(i/255)**2*24;
  g.uniform1i(u('rays'),rays);
  for(;k<passes&&(k<2||ms<budget);k++){const t=performance.now();g.uniform1i(u('pass'),k);g.drawArrays(g.TRIANGLES,0,3);for(let i=0;i<3;i++){g.readBuffer(at[i]);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px[i])}ms+=performance.now()-t;
    const [a,b,c]=px;for(let i=0,q=0,o=0;i<count;i++,q+=4,o+=3){let w=1e-5;for(let j=0;j<3;j++){const x=sq[a[q+j]],y=sq[b[q+j]];direct[o+j]+=x;bounce[o+j]+=y;w+=x+y}for(let j=0;j<3;j++)dir[o+j]+=(c[q+j]/127.5-1)*w;wt[i]+=w}
    if(onPass){onPass((k+1)/passes);await new Promise(r=>setTimeout(r))}}
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){direct[i*3+j]/=k;bounce[i*3+j]/=k;dir[i*3+j]/=wt[i]}
  const x=g.getExtension('WEBGL_lose_context');x&&x.loseContext();
  return {direct,bounce,dir,ms,rays:count*k*(lights.length+rays*4)}}
