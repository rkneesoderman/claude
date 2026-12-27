/* ---------- the airliner: detailed model, reduced, with baked contact shading ---------- */
function unpackG(s){const b=b64(s).buffer,d=new DataView(b),nv=d.getUint32(0,true),nt=d.getUint32(4,true),lo=[8,12,16].map(i=>d.getFloat32(i,true)),sc=d.getFloat32(20,true),g=new THREE.BufferGeometry();let o=24;const q=new Uint16Array(b,o,nv*4);o+=nv*8;
 const p=new Float32Array(nv*3),a=new Uint8Array(nv);for(let i=0;i<nv;i++){for(let k=0;k<3;k++)p[3*i+k]=lo[k]+q[4*i+k]/65535*sc;a[i]=q[4*i+3]>>8}
 const n=new THREE.InterleavedBuffer(new Int8Array(b,o,nv*4),4);o+=nv*4;const c=new Uint8Array(b.slice(o,o+nv*4));o+=nv*4;const uv=new Uint16Array(b.slice(o,o+nv*4));o+=nv*4;const ix=nv>65535?new Uint32Array(b.slice(o,o+nt*12)):new Uint16Array(b.slice(o,o+nt*6));
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(n,3,0,true));g.setAttribute('c',new THREE.BufferAttribute(c,4));g.setAttribute('uv',new THREE.BufferAttribute(uv,2,true));g.setAttribute('ao',new THREE.BufferAttribute(a,1,true));g.setIndex(new THREE.BufferAttribute(ix,1));return g}
/* light shared by everything outdoors: sun direction (world), how low it is, exposure */
const SKY={S:{value:new V3(-.55,.42,-.72).normalize()},sunC:{value:new V3(1.9,1.55,1.15)},up:{value:new V3(.17,.32,.62)},hz:{value:new V3(.74,.76,.78)},gr:{value:new V3(.20,.22,.16)},night:{value:0},haze:{value:26000},eyeY:{value:3}};
const SKYF=`uniform vec3 S,sunC,up,hz,gr;uniform float night;
vec3 skyc(vec3 d){float y=max(d.y,0.),s=max(dot(d,S),0.);vec3 c=mix(hz,up,1.-exp(-y*3.6));c+=sunC*(pow(s,6.)*.10*(1.-y)+pow(s,90.)*.22);return c;}
vec3 envc(vec3 d){return mix(gr*(.6+.4*dot(sunC,vec3(.33))*max(S.y,.1)),skyc(vec3(d.x,abs(d.y),d.z)),smoothstep(-.07,.05,d.y));}
vec3 tone(vec3 c){c*=1.0;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}`;
const craftU={fus:{value:null},wt:{value:null},tail:{value:null},flex:{value:.0},Rc:{value:new THREE.Matrix3()},t:time,cabin:{value:0},blur:{value:0},beacon:{value:0},veil:{value:0}};
const CVS=`attribute vec4 c;attribute float ao;uniform mat4 nodeM;uniform mat3 Rc;uniform float flex,blur;varying vec3 vP,vN,vW,vC;varying float vM,vA;varying vec2 vU;varying vec3 vL;
void main(){vL=position;vec4 p=nodeM*vec4(position,1.);vec3 n=normalize(mat3(nodeM)*normal);float k=max(abs(p.x)-2.2,0.)/14.4;p.y+=flex*k*k;n=normalize(n-vec3(sign(p.x)*flex*2.*k/14.4*n.y,0.,0.));vP=p.xyz;vN=Rc*n;vC=c.rgb/255.;vC*=vC;vM=c.a;vA=ao;vU=uv;vec4 w=modelMatrix*p;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const CFS=`uniform sampler2D fus,wt,tail;uniform mat3 Rc;uniform float t,cabin,blur,beacon,veil;varying vec3 vP,vN,vW,vC,vL;varying float vM,vA;varying vec2 vU;${SKYF}
bool is(float m){return abs(vM-m)<.5;}
void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition);if(dot(n,v)>0.)n=normalize(n-1.02*dot(n,v)*v);vec3 a=vC,em=vec3(0.);float g=.42,metal=0.;
 if(is(5.)){vec4 q=texture2D(fus,vU);a=q.rgb*q.rgb;g=q.a;}else if(is(6.)){vec4 q=texture2D(wt,vU);a=q.rgb*q.rgb;if(dot(n,Rc[1])<-.1)a=vec3(.34,.36,.38);g=q.a;metal=.35;}else if(is(8.)){vec4 q=texture2D(tail,vU);a=q.rgb*q.rgb;g=q.a;}
 else if(is(1.)){metal=.75;g=.7;}else if(is(7.)){metal=1.;g=1.;}else if(is(2.)){g=1.;}else if(is(3.)){g=.10;}else if(is(4.)){em=a*(vP.y>1.9||vP.y<-2.2?6.*beacon+.15:5.);}
 else if(is(9.)||is(10.)){vec2 f=is(9.)?vec2(vP.y,vP.z)/.20:vec2(atan(vL.y+2.02,abs(vL.x)-5.75)*6.,vL.z/.2);vec2 e=abs(fract(f)-.5),k=floor(f);float w=max(fwidth(f.x),fwidth(f.y));float ln=smoothstep(.5-.05-w,.5,max(e.x,e.y))/(1.+w*8.);a=vec3(.010,.17,.195)*(.80+.45*fract(sin(dot(k,vec2(127.1,311.7)))*43758.5));a=mix(a,vec3(.30,.36,.35),ln*.8);if(is(10.)&&abs(vL.z-13.52)<.11)a=vec3(.90,.50,.02);g=.8;}
 float ndl=max(dot(n,S),0.);
 /* the body's own shadow across the wing */
 vec3 Sc=S*Rc;float sh=1.;{vec2 q=vP.xy,d=Sc.xy;float dd=dot(d,d),b=-dot(q,d)/max(dd,1e-4);if(b>0.&&abs(vP.x)>2.05){float m=length(q+d*b);float z=vP.z+Sc.z*b;sh=mix(1.,smoothstep(1.85,2.05+b*.01,m),step(1.,z)*step(z,42.));}}
 float ao=vA*vA*.35+vA*.65;vec3 hemi=mix(gr*.85,mix(hz,up,.55),n.y*.5+.5);
 vec3 r=reflect(v,n);float fr=pow(1.-max(dot(n,-v),0.),5.);vec3 F=mix(vec3(.045),a*1.25,metal);F+=(1.-F)*fr*g;
 vec3 e=envc(normalize(mix(r,n,.35*(1.-g))));float so=clamp(ao*1.6-.25+.3*r.y,0.,1.);
 vec3 col=a*(1.-metal*.85)*(sunC*ndl*sh*smoothstep(.12,.5,ao)+hemi*ao*1.05);col+=e*F*so*(is(3.)?.4:1.);
 vec3 h=normalize(S-v);col+=sunC*pow(max(dot(n,h),0.),mix(40.,420.,g*g))*mix(.4,5.,g*g)*F*2.2*sh*smoothstep(.25,.6,ao);
 if(night>0.&&is(5.)&&a.r<.02&&a.b<.03&&vU.y>.2&&vU.y<.8)em+=vec3(1.,.72,.38)*night*.8;
 col+=em;if(veil>.01)col=mix(col,hz*.95+sunC*.12,1.-exp(-length(vW-cameraPosition)*.075*veil));gl_FragColor=vec4(tone(col),1.);}`;
const craftMat=(M,extra)=>new THREE.ShaderMaterial({uniforms:{...SKY,...craftU,nodeM:{value:M}},vertexShader:CVS,fragmentShader:CFS,...extra});
/* one plane, in named parts so that it can move its flaps, slats, spoilers, ailerons, wheels and fans */
function Craft(D,lod,only){const g=new THREE.Group(),N={};const H=D.hinge;for(const k in D){if(!k.endsWith(lod)||k==='all2')continue;const n=k.slice(0,-1);if(only&&!only(n))continue;const geo=unpackG(D[k]);for(const s of n==='fan'?[1,-1]:[0]){const M4=new THREE.Matrix4(),m=new THREE.Mesh(geo,craftMat(M4));m.frustumCulled=false;m.userData.n=n;N[n+(s?(s>0?'R':'L'):'')]={m,M:M4};g.add(m)}}
 const a=new V3(),b=new V3(),q=new Q4(),T=new THREE.Matrix4(),st={flap:0,slat:0,spoil:0,ail:0,gear:1,fan:0};
 const turn=(k,sd,ang,dx,dy)=>{const n=N[k+sd];if(!n)return;const h=H[k],s=sd==='L'?-1:1;a.set(h[0][0]*s,h[0][1],h[0][2]);b.set(h[1][0]*s,h[1][1],h[1][2]).sub(a);if(s<0)b.negate();b.normalize();n.M.makeTranslation(a.x,a.y+dy,a.z+dx).multiply(T.makeRotationAxis(b,ang)).multiply(T.makeTranslation(-a.x,-a.y,-a.z))};
 const pose=()=>{for(const sd of['L','R']){const f=st.flap,s=sd==='L'?-1:1;for(const k of['flapin','flapout'])turn(k,sd,f*.60,.55*Math.min(1,f*1.8),-.10*f);const sp=st.spoil+Math.max(0,-s*st.ail-.25)*.5;turn('spoil',sd,-sp*.85,0,0);turn('spoili',sd,-st.spoil*.85,0,0);turn('ail',sd,s*st.ail*.4+f*.12,0,0);turn('slat',sd,-st.slat*.38,-.30*st.slat,-.20*st.slat);
   const e=N['gear'+sd];if(e){const h=H.gear[0];e.m.visible=st.gear>.02;e.M.makeTranslation(h[0]*s,h[1],0).multiply(T.makeRotationZ(-s*(1-st.gear)*1.5)).multiply(T.makeTranslation(-h[0]*s,-h[1],0))}
   const n=N['fan'+sd];if(n)n.M.makeTranslation(s*H.fan[0],H.fan[1],H.fan[2]).multiply(T.makeRotationZ(st.fan+(s<0?1:0)))}
  if(N.nose){const h=H.nose[0];N.nose.m.visible=st.gear>.02;N.nose.M.makeTranslation(0,h[1],h[2]).multiply(T.makeRotationX((1-st.gear)*1.5)).multiply(T.makeTranslation(0,-h[1],-h[2]))}};pose();return{g,N,st,pose}}
