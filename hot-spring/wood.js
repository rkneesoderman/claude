'use strict';
// The wood beyond the garden: each tree is a picture that stands at its own place on real ground and turns to face you,
// so near ones slide past far ones as you move. Made by bake/trees.py.
const HAZE=`vec4 haze_(vec3 P,out vec3 add){vec3 a=mist(vec3(0),P);float k=mist(vec3(1),P).r-a.r,f=1.-exp(-max(length(P-uEye)-9.,0.)/95.);add=a+vec3(.335,.350,.368)*f*k;return vec4(k*(1.-f));}`;
const VS_CARD=HEAD+VCOMMON+HAZE+`
layout(location=0)in vec4 aT;layout(location=1)in vec4 aR;layout(location=2)in vec4 aS; // where and how large; its place in the sheet; half width, height, which picture (below zero: mirrored), shade
uniform mat4 uVP;uniform vec2 uEdge[200];out vec4 A;out vec2 U;out float S; // uEdge: how wide each picture is at ten heights
void main(){int l=gl_VertexID>>1;vec2 g=uEdge[(int(abs(aS.z)+.5)-1)*10+l],c=vec2((gl_VertexID&1)==0?g.x:g.y,float(l)/9.);float X=aS.z<0.?1.-c.x:c.x;vec2 e=normalize(uEye.xz-aT.xz+1e-4);vec3 m=aT.xyz+vec3(0,aS.y*aT.w*.45,0),P=aT.xyz+vec3(e.y,0,-e.x)*(X*2.-1.)*aS.x*aT.w+vec3(0,c.y*aS.y*aT.w,0);
  vec3 a;A.w=haze_(m,a).x;A.rgb=a;U=vec2(aR.x+c.x*aR.z,1.-aR.y-c.y*aR.w);S=aS.w*mix(.50,1.,smoothstep(0.,.55,c.y));gl_Position=uVP*vec4(P,1.);}`;
const FS_CARD=HEAD+COMMON+`in vec4 A;in vec2 U;in float S;uniform sampler2D uTex;uniform float uR,uCut;out vec4 o;
void main(){vec4 t=texture(uTex,U,-.6);float a=uCut>0.?1.:clamp((t.a-.42)/max(fwidth(t.a),.0001)+.5,0.,1.);if(uCut>0.?t.a<uCut:a<.06)discard;o=vec4(out_(t.rgb*t.rgb*t.rgb*(uR*S*A.w)+A.rgb),a);}`;
const VS_SLOPE=HEAD+VCOMMON+HAZE+`layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec4 uBox;out vec4 A;out vec2 U;void main(){U=vec2((aP.x-uBox.x)/uBox.z,1.-(-aP.z-uBox.y)/uBox.w);vec3 a;A.w=haze_(aP,a).x;A.rgb=a;gl_Position=uVP*vec4(aP,1.);}`;
const FS_SLOPE=HEAD+COMMON+`in vec4 A;in vec2 U;uniform sampler2D uTex;uniform float uR;out vec4 o;void main(){vec3 c=texture(uTex,U).rgb;o=vec4(out_(c*c*c*(uR*A.w)+A.rgb),1.);}`;
function makeWood(gl,W,thin){
  const F=gl.FLOAT,B=gl.ARRAY_BUFFER;let sd=11;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,by=[[],[],[],[],[],[],[]];W.cells.forEach((c,i)=>by[c[0]].push([...c,i+1]));
  // sixteen slices of the compass, nearest trees first in each, so that what is hidden is never painted
  const S=Array.from({length:16},()=>({t:[],b:[1e9,1e9,1e9,-1e9,-1e9,-1e9]}));
  for(const[x,y,z,s,k]of W.at){const far=Math.hypot(x,y),drop=rnd();if(thin&&drop<(far-17)/24)continue;const c=by[k][rnd()*by[k].length|0],q=S[Math.min(15,(Math.atan2(y,x)/6.2831853+.5)*16|0)],r=c[5]*s,h=c[6]*s;q.t.push({d:Math.hypot(x,y),v:[x,z-.06,-y,s,c[1],c[2],c[3],c[4],c[5],c[6],rnd()<.5?c[7]:-c[7],.82+rnd()*.26]});[x-r,z,-y-r].forEach((v,i)=>q.b[i]=Math.min(q.b[i],v));[x+r,z+h,-y+r].forEach((v,i)=>q.b[i+3]=Math.max(q.b[i+3],v))}
  for(const q of S){q.t.sort((a,b)=>a.d-b.d);q.n=q.t.length;if(!q.n)continue;q.a=gl.createVertexArray();gl.bindVertexArray(q.a);gl.bindBuffer(B,gl.createBuffer());gl.bufferData(B,new Float32Array(q.t.flatMap(t=>t.v)),gl.STATIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,F,false,48,i*16);gl.vertexAttribDivisor(i,1)}delete q.t}
  const g=W.ground,P=new Float32Array(g.nx*g.ny*3),I=[];for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++)P.set([g.x+i*g.st,g.z[j*g.nx+i]/100,-(g.y+j*g.st)],(j*g.nx+i)*3);
  const open=(i,j)=>g.skip[j*(g.nx-1)+i]==='0',put=(i,j,d)=>{const a=j*g.nx+i;I.push(a,a+d,a+d*g.nx+d,a,a+d*g.nx+d,a+d*g.nx)};
  for(let j=0;j<g.ny-1;j+=2)for(let i=0;i<g.nx-1;i+=2){const q=[[i,j],[i+1,j],[i,j+1],[i+1,j+1]].filter(([a,b])=>a<g.nx-1&&b<g.ny-1&&open(a,b));if(thin&&q.length===4)put(i,j,2);else for(const[a,b]of q)put(a,b,1)} // headsets get larger squares
  const a=gl.createVertexArray();gl.bindVertexArray(a);gl.bindBuffer(B,gl.createBuffer());gl.bufferData(B,P,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,F,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);gl.bindVertexArray(null);
  return{edge:new Float32Array(W.edge),slices:S.filter(q=>q.n),ground:{a,n:I.length},box:[g.x,g.y,(g.nx-1)*g.st,(g.ny-1)*g.st]}}
