/* The ray traced poolroom: real reflection, refraction and moving light patterns. */
const POOL=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float arch(vec2 p,float w,float h){float r=max(abs(p.x)-w,p.y-h);return min(max(r,-p.y-3.),length(p-vec2(0.,h))-w);}
float map(vec3 p){float d=min(min(5.-abs(p.x),4.2-p.y),p.y+1.6);d=min(d,p.z+6.);
 float w=max(abs(p.z-9.)-.35,-arch(p.xy-vec2(0.,0.),1.6,1.7));d=min(d,w);w=max(abs(p.z-16.)-.35,-arch(p.xy-vec2(2.,0.),1.3,1.9));d=min(d,w);d=min(d,22.-p.z);
 vec3 q=p;q.x=abs(q.x)-3.3;q.z=mod(p.z-2.,3.5)-1.75;if(p.z>-4.&&p.z<8.3)d=min(d,length(q.xz)-.38);
 float s=box(p-vec3(-4.3,-1.,3.),vec3(.9,.9,5.));d=min(d,s);d=min(d,box(p-vec3(-3.1,-1.3,3.),vec3(.5,.9,5.)));
 return d*.9;}
float lad(vec3 p){p-=vec3(4.5,0.,4.2);float d=length(vec2(p.x,abs(p.z)-.34))-.045;d=max(d,abs(p.y)-1.5);float y=mod(p.y+.2,.45)-.225;d=min(d,max(length(vec2(p.x,y))-.035,abs(p.z)-.34));return max(d,p.y-1.4);}
float wav(vec2 p){float t=time;return sin(p.x*1.6+t*.9)*.5+sin(p.y*2.1-t*.8+p.x*.5)*.5+sin((p.x+p.y)*3.9+t*1.6)*.2+sin((p.x*.7-p.y)*6.1-t*2.)*.12;}
float cau(vec2 p){float c=0.;mat2 m=mat2(.8,-.6,.6,.8);for(int i=0;i<4;i++){p=m*p*1.2+.4*sin(p.yx*1.5+time*.6+float(i));c+=abs(sin(p.x*1.4+time*.3)+cos(p.y*1.5));}return pow(clamp(1.-c*.235,0.,1.),2.2);}
vec3 nor(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float trace(vec3 o,vec3 d,float m){float t=.02;for(int i=0;i<110;i++){vec3 p=o+d*t;float h=min(map(p),lad(p));if(h<.0015*t||t>m)break;t+=h;}return t;}
float lamp(vec3 p){vec2 q=vec2(abs(p.x),mod(p.z,5.)-2.5);return smoothstep(.72,.68,q.x)*smoothstep(1.12,1.08,abs(q.y));}
vec3 shade(vec3 p,vec3 rd,float t){vec3 n=nor(p);bool L=lad(p)<map(p);vec3 a=abs(n);vec2 uv=a.y>.6?p.xz:a.x>a.z?p.zy:p.xy;vec2 g=uv*2.5,f=fract(g);float aa=clamp(.02+t*.006,.02,.3);float gr=smoothstep(.0,aa,min(min(f.x,1.-f.x),min(f.y,1.-f.y))-.015);vec3 c=mix(vec3(.56,.68,.69),vec3(.9,.95,.95)*(.95+.07*h21(floor(g))),mix(gr,.9,clamp(t*.03,0.,1.)));if(p.y<0.)c*=vec3(.52,.86,.88);
 float ao=clamp(map(p+n*.35)/.315,0.,1.)*.5+clamp(map(p+n*1.)/.9,0.,1.)*.5;vec3 Lc=opt>.5?vec3(.1,.55,.7):vec3(1.,1.,.97);float z=floor(p.z/5.)*5.+2.5;vec3 l=vec3(0.,4.,z)-p;float dl=length(l);l/=dl;float df=max(dot(n,l),0.)*9./(5.+dl*dl);vec3 o=c*((opt>.5?vec3(.03,.1,.14):vec3(.4,.47,.48))*(.25+.75*ao)+Lc*df*(.4+.6*ao));
 if(L)o=mix(vec3(.5,.56,.58),vec3(1.),pow(max(dot(reflect(rd,n),l),0.),8.))*(opt>.5?.3:.9);
 float cz=p.y<0.?1.:smoothstep(3.2,0.,p.y)*.35;o+=cau((a.y>.6?p.xz:uv)*1.3)*cz*(opt>.5?vec3(.1,.75,.8):vec3(.35,.5,.45));if(p.y>4.15)o=mix(o,opt>.5?vec3(.2,.7,.85):vec3(1.9),lamp(p));if(opt>.5&&p.y<0.)o+=vec3(.0,.22,.26)*exp(-pow(abs(mod(p.z,5.)-2.5),2.))*1.3;return o;}
vec3 fog(vec3 c,float t){return mix(c,opt>.5?vec3(.01,.06,.09):vec3(.8,.9,.9),1.-exp(-t*t*.0022));}
void main(){vec2 u=(gl_FragCoord.xy-.5*res)/res.y;vec3 o=vec3(mouse.x*.7,1.55+.04*sin(time*.6),-3.6+.6*sin(time*.1));float y=mouse.x*.55,x=-.1-mouse.y*.3;vec3 d=normalize(vec3(u,1.05));d.yz=mat2(cos(x),-sin(x),sin(x),cos(x))*d.yz;d.xz=mat2(cos(y),-sin(y),sin(y),cos(y))*d.xz;
 float t=trace(o,d,45.),tw=d.y<0.?-o.y/d.y:1e4;vec3 c;if(tw<t){vec3 p=o+d*tw;vec2 e=vec2(.03,0.);float a=wav(p.xz),k=.9/(1.+tw*.08);vec3 n=normalize(vec3((a-wav(p.xz+e))*k,1.,(a-wav(p.xz+e.yx))*k));float f=.03+.97*pow(1.-max(dot(n,-d),0.),5.);vec3 r=reflect(d,n);r.y=abs(r.y)+.001;float tr=trace(p+vec3(0.,.02,0.),r,30.);vec3 rc=fog(shade(p+r*tr,r,tr),tr);vec3 b=refract(d,n,.75);float tb=trace(p-vec3(0.,.02,0.),b,20.);vec3 bc=shade(p+b*tb,b,tb);bc=mix(vec3(.03,.42,.47)*(opt>.5?.45:1.),bc*vec3(.55,.95,.96),exp(-tb*.33));c=fog(mix(bc,rc,f),tw);}else c=fog(shade(o+d*t,d,t),t);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c*=1.-.35*dot(u,u);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.88)),1.);}`;
