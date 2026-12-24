// Physically based materials. The rock is photo-scanned (colour, normal, roughness, height) and projected on the cave from three sides.
// It never repeats: each spot picks two random offsets into the scan and fades between them, and big slow noise mixes two kinds of
// rock, stains, wet patches and puddles on top, so no two places look the same.
import * as THREE from 'three';
const CH=THREE.ShaderChunk;
// a flashlight you wear must not blind you with your own arm: light stops getting stronger closer than arm's length
CH.lights_pars_begin=CH.lights_pars_begin.replaceAll('pow( lightDistance, decayExponent )','pow( max( lightDistance, 1.7 ), decayExponent )');
export const TIME={value:0};
const img=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('could not load '+u));i.src=new URL('./tex/'+u,import.meta.url)});
const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),px=(i,s)=>{cv.canvas.width=cv.canvas.height=s;cv.drawImage(i,0,0,s,s);return cv.getImageData(0,0,s,s).data};
let tC,tN;const M={};
export async function loadRock(small,tick=()=>{}){let done=0;const get=u=>img(u).then(i=>{tick(++done/15);return i}),S=small?512:1024;
  const [h,...r]=await Promise.all(['rockh.jpg','rock0.webp','rock0n.jpg','rock1.webp','rock1n.jpg','rock2.webp','rock2n.jpg'].map(get)),H=new Uint8Array(px(h,S)),c=new Uint8Array(S*S*12),n=new Uint8Array(S*S*12);
  for(let l=0;l<3;l++){const o=l*S*S*4;c.set(px(r[l*2],S),o);n.set(px(r[l*2+1],S),o);for(let i=0;i<S*S;i++)c[o+i*4+3]=H[i*4+l]}
  const arr=(d,cs)=>{const t=new THREE.DataArrayTexture(d,S,S,3);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=cs;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=small?2:8;t.needsUpdate=true;return t};tC=arr(c,THREE.SRGBColorSpace);tN=arr(n,THREE.NoColorSpace);
  await Promise.all(['wood','rust','leather','cloth'].map(async k=>{const [a,b]=await Promise.all([get(k+'.webp'),get(k+'n.jpg')]),t=(i,cs)=>{const q=new THREE.Texture(i);q.colorSpace=cs;q.wrapS=q.wrapT=THREE.RepeatWrapping;q.anisotropy=4;q.needsUpdate=true;return q};M[k]=[t(a,THREE.SRGBColorSpace),t(b,THREE.NoColorSpace)]}))}

// ---------- light from the ray tracer, stored per point: how much, and mostly from where ----------
const BV='attribute vec3 aL,aD;varying vec3 vL,vD,vW,vG;\n',BVm='#include <begin_vertex>\nvL=aL;vD=aD;vW=position;vG=normal;';
const noRoom=CH.lights_fragment_begin.replaceAll('NUM_HEMI_LIGHTS','0').replaceAll('NUM_DIR_LIGHTS','0');   // the soft lights are only for things that move
const BAKED=`{float fo=min(length(vD),1.);vec3 bd=vD/max(fo,1e-3);irradiance=vL*(1.-fo*.75)*AOC;IncidentLight bl;bl.visible=true;bl.direction=normalize((viewMatrix*vec4(bd,0.)).xyz);bl.color=vL*fo*.75/max(dot(normalize(vG),bd),.4)*AOC;
RE_Direct(bl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
float fr=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),5.);reflectedLight.indirectSpecular+=vL*.3183*(.04+.6*fr)*(1.-material.roughness)*(1.-material.roughness);}`;
const baked=s=>{s.vertexShader=BV+s.vertexShader.replace('#include <begin_vertex>',BVm);s.fragmentShader='varying vec3 vL,vD,vW,vG;\n#define AOC 1.\n'+s.fragmentShader.replace('#include <lights_fragment_begin>',noRoom).replace('#include <lights_fragment_maps>',BAKED)};
const packed=s=>{s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',CH.roughnessmap_fragment.replace('texelRoughness.g','texelRoughness.b')).replace('#include <normal_fragment_maps>',CH.normal_fragment_maps.replace('mapN.xy *= normalScale;','mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));mapN.xy*=normalScale;'))};
// scanned wood, rust, leather and cloth
export function pbr(k,o={}){const {bake,...p}=o,m=new THREE.MeshStandardMaterial({map:M[k][0],normalMap:M[k][1],roughnessMap:M[k][1],roughness:1,...p});m.onBeforeCompile=s=>{packed(s);if(bake)baked(s)};m.customProgramCacheKey=()=>'pbr'+!!bake;return m}

const NOISE=`float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const LIB=`precision highp sampler2DArray;uniform sampler2DArray tC,tN;varying vec4 vA;varying vec2 vB;
`+NOISE+`vec2 off(float i){return fract(sin(vec2(i*127.1+3.7,i*311.7+9.1))*43758.5453);}
// one look at a scan, with the repeat hidden: the slow noise k chooses which random copies to blend
void tap(vec2 uv,vec2 dx,vec2 dy,float l,float k,out vec4 c,out vec4 n){k*=9.;float i=floor(k),f=fract(k);vec2 a=uv+off(i+l*17.),b=uv+off(i+1.+l*17.);
  if(f<.28){c=textureGrad(tC,vec3(a,l),dx,dy);n=textureGrad(tN,vec3(a,l),dx,dy);return;}if(f>.72){c=textureGrad(tC,vec3(b,l),dx,dy);n=textureGrad(tN,vec3(b,l),dx,dy);return;}
  vec4 ca=textureGrad(tC,vec3(a,l),dx,dy),cb=textureGrad(tC,vec3(b,l),dx,dy);float s=smoothstep(.28,.72,f);s=smoothstep(.25,.75,s+(cb.a-ca.a)*.5*(1.-abs(s*2.-1.)));c=mix(ca,cb,s);n=mix(textureGrad(tN,vec3(a,l),dx,dy),textureGrad(tN,vec3(b,l),dx,dy),s);}
struct Rk{vec3 c;float h;vec3 g;float r;};
Rk rock(vec3 p,vec3 px,vec3 py,vec3 w,float l,float k){Rk o=Rk(vec3(0.),0.,vec3(0.),0.);vec4 c,n;
  if(w.x>0.){tap(p.zy,px.zy,py.zy,l,k,c,n);vec2 t=n.xy*2.-1.;o.c+=c.rgb*w.x;o.h+=c.a*w.x;o.g+=vec3(0.,t.y,t.x)*w.x;o.r+=n.z*w.x;}
  if(w.y>0.){tap(p.xz,px.xz,py.xz,l,k+.37,c,n);vec2 t=n.xy*2.-1.;o.c+=c.rgb*w.y;o.h+=c.a*w.y;o.g+=vec3(t.x,0.,t.y)*w.y;o.r+=n.z*w.y;}
  if(w.z>0.){tap(p.xy,px.xy,py.xy,l,k+.71,c,n);vec2 t=n.xy*2.-1.;o.c+=c.rgb*w.z;o.h+=c.a*w.z;o.g+=vec3(t.x,t.y,0.)*w.z;o.r+=n.z*w.z;}return o;}
`;
const SURF=`vec3 gN;float gR,gA;{vec3 N=normalize(vG),dX=dFdx(vW),dY=dFdy(vW);
float k=vA.x,m=vA.y;
#ifdef LOW
float fine=.5;
#else
float fine=vn(vW*2.3+3.);
#endif
vec3 w=pow(abs(N),vec3(5.));w=max(w/(w.x+w.y+w.z)-SK,0.);w/=(w.x+w.y+w.z);
float fl=smoothstep(.5,.8,N.y+(fine-.5)*.3);Rk a=Rk(vec3(0.),0.,vec3(0.),0.),b=a,f=a;
float mx=smoothstep(.40,.60,m);
if(fl<.99){if(mx<.99)a=rock(vW/1.9,dX/1.9,dY/1.9,w,0.,k);if(mx>.01)b=rock(vW/2.7,dX/2.7,dY/2.7,w,1.,k);b.c*=1.9;b.g*=1.25;
 float q=smoothstep(.3,.7,mx+(b.h-a.h)*.7*(1.-abs(mx*2.-1.)));if(mx>.99)q=1.;if(mx<.01)q=0.;a=Rk(mix(a.c,b.c,q),mix(a.h,b.h,q),mix(a.g,b.g,q),mix(a.r,b.r,q));}
if(fl>.01){f=rock(vW/2.1,dX/2.1,dY/2.1,vec3(0.,1.,0.),2.,k);float q=smoothstep(.3,.7,fl+(f.h-a.h)*.7*(1.-abs(fl*2.-1.)));if(fl>.99)q=1.;a=Rk(mix(a.c,f.c,q),mix(a.h,f.h,q),mix(a.g,f.g,q),mix(a.r,f.r,q));}
// slow stains, rust-coloured seams and mineral run-off down the walls
float big=vA.z;
#ifdef LOW
float run=vB.y*(1.-abs(N.y));
#else
float run=vn(vW*vec3(1.7,.16,1.7)+5.)*(1.-abs(N.y));
#endif
vec3 c=a.c*(.62+.62*big);c=mix(c,c*vec3(1.35,.86,.58),smoothstep(.52,.8,vB.x)*.75);c=mix(c,vec3(.60,.55,.46)*(.55+.6*a.h),smoothstep(.62,.86,run)*.55);
// water: shiny film on some walls, puddles where the ground is low
float wet=smoothstep(.48,.72,vA.w),pud=smoothstep(.02,.16,wet*.62-a.h*.75)*smoothstep(.93,.985,N.y);
c*=mix(1.,.58,wet);gR=clamp(mix(a.r*.55+.42,.24+.3*(1.-a.h),wet*.85),.12,1.);
gN=normalize(N+a.g*NS*(1.-.35*wet)*(1.-.3*fl));c=mix(c,c*.45,pud);gR=mix(gR,.05,pud);gN=normalize(mix(gN,N,pud*.96));gA=mix(mix(.45,1.,smoothstep(.0,.55,a.h)),1.,pud);
diffuseColor.rgb=c;}`;
export function caveMat(small){const m=new THREE.MeshStandardMaterial({color:0xffffff});m.defines={...m.defines,SK:small?'.27':'.06',NS:'1.15',...(small&&{LOW:1})};   // a headset's chip gets the slow noise from the vertices and mostly one projection a pixel
  m.onBeforeCompile=s=>{s.uniforms.tC={value:tC};s.uniforms.tN={value:tN};baked(s);s.vertexShader='varying vec4 vA;varying vec2 vB;\n'+NOISE+s.vertexShader.replace('vG=normal;','vG=normal;vec3 q=position;vA=vec4(vn(q*.33),vn(q*.13+7.)*.65+vn(q*.41)*.35,vn(q*.21+20.),vn(q*.27+60.)*.75+vn(q*vec3(1.4,.3,1.4)+9.)*.25);vB=vec2(vn(q*vec3(.3,.9,.3)+40.),vn(q*vec3(1.2,.16,1.2)+5.));');
  s.fragmentShader=s.fragmentShader.replace('#define AOC 1.','#define AOC gA\n'+LIB).replace('#include <color_fragment>',SURF).replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')};m.customProgramCacheKey=()=>'cave'+small;return m}
// still black water under the hole in the roof
export function lakeMat(env){const m=new THREE.MeshStandardMaterial({color:0x0b2226,roughness:.06,transparent:true,opacity:.86,envMap:env,envMapIntensity:.25});m.onBeforeCompile=s=>{s.uniforms.uT=TIME;baked(s);s.fragmentShader=s.fragmentShader.replace('bl.color=vL*fo','bl.color=vL*.05*fo').replace('vL*.3183*(.04+.6*fr)','vL*.3183*(.01+.16*fr)');s.fragmentShader=s.fragmentShader.replace('#define AOC 1.','#define AOC 1.\nuniform float uT;\n'+NOISE).replace('#include <normal_fragment_maps>',`{vec3 q=vec3(vW.x*2.2,uT*.35,vW.z*2.2);float e=.12,a=vn(q)+.5*vn(q*2.7);vec2 d=vec2(vn(q+vec3(e,0,0))+.5*vn((q+vec3(e,0,0))*2.7)-a,vn(q+vec3(0,0,e))+.5*vn((q+vec3(0,0,e))*2.7)-a);normal=normalize((viewMatrix*vec4(-d.x*.35,1.,-d.y*.35,0.)).xyz);}`)};m.customProgramCacheKey=()=>'lake';return m}
// cut gems: light bends through them, so you see the lamps smeared inside
export function gemMat(env,o={}){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.09,metalness:0,envMap:env,envMapIntensity:1,flatShading:true,...o});m.userData.lit={value:1};m.onBeforeCompile=s=>{s.uniforms.uLit=m.userData.lit;s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');s.fragmentShader='uniform float uLit;varying vec3 vP;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 gn=inverseTransformDirection(geometryNormal,viewMatrix),gv=inverseTransformDirection(geometryViewDir,viewMatrix),r1=refract(-gv,gn,.64),r2=reflect(r1,normalize(gn.yzx-gn*.4));vec3 dc=diffuseColor.rgb;
float nv=saturate(dot(geometryNormal,geometryViewDir));vec3 thru=textureCubeUV(envMap,r1,.12).rgb*.8+textureCubeUV(envMap,r2,.2).rgb*.7;
float gm=dot(dc,vec3(.33));// flaws and inner faces, seen along the bent ray, so the inside shifts as you move
vec3 ip=vP*vec3(1.,.55,1.)+r1*.05,iq=vP+r2*.09;float in1=abs(fract(dot(ip,vec3(9.1,6.3,7.7))+.2*sin(ip.y*60.))-.5)*2.,in2=abs(fract(dot(iq,vec3(-7.3,11.,8.9)))-.5)*2.;float deep=mix(.25,1.,in1*in1)*mix(.45,1.25,in2);
vec3 dl=reflectedLight.directDiffuse;reflectedLight.directDiffuse*=.16;
reflectedLight.indirectSpecular+=(thru*dc*.6*deep+dc*dc*deep*(.03+.16*nv)/(.5+gm))*uLit+(dl*dc*1.1+vec3(dot(dl,vec3(.33)))*dc*.35)*deep*deep;}`)};m.customProgramCacheKey=()=>'gem';return m}
// something for polished metal and gems to reflect: a dark room with a few soft lamps
export function envRoom(R){const s=new THREE.Scene(),add=(g,c,k,p,sc)=>{const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:THREE.DoubleSide}));m.position.set(...p);m.scale.set(...sc);m.lookAt(0,0,0);s.add(m)},b=new THREE.PlaneGeometry(1,1);
  s.background=new THREE.Color(0x0b0a0a);add(b,0xffd9a8,14,[2,4,2],[2.4,.8,1]);add(b,0xbfd8ff,9,[-4,2,-1],[.7,3,1]);add(b,0xffb070,7,[4,.5,-3],[.6,2.4,1]);add(b,0xffffff,5,[0,1,5],[3,.4,1]);add(b,0x5a4636,1.2,[0,-3,0],[9,9,1]);add(b,0x90b0ff,4,[-1,3,-5],[1.2,1.2,1]);
  const g=new THREE.PMREMGenerator(R),t=g.fromScene(s,.02).texture;g.dispose();return t}
