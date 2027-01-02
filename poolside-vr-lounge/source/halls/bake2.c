#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <pthread.h>
typedef struct{float x,y,z;}v3;
static inline v3 V(float a,float b,float c){v3 r={a,b,c};return r;}
static inline v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline v3 mul(v3 a,float s){return V(a.x*s,a.y*s,a.z*s);}
static inline v3 mm(v3 a,v3 b){return V(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline v3 cr(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline v3 nrm(v3 a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));}
int NT,S;v3*P,*N;float*L;int*M,*ID;
typedef struct{float lo[3],hi[3];int l,n;}Node;Node*nd;int nn=0;int*ix;v3*ce;
typedef struct{v3 a,e,f;int id;}Tr;Tr*tr;
static int ax_;static int cmp(const void*a,const void*b){float*p=(float*)&ce[*(int*)a],*q=(float*)&ce[*(int*)b];return p[ax_]<q[ax_]?-1:p[ax_]>q[ax_];}
void build(int k,int s,int e){Node*n=&nd[k];for(int a=0;a<3;a++){n->lo[a]=1e9;n->hi[a]=-1e9;}
 for(int i=s;i<e;i++)for(int j=0;j<3;j++){float*p=(float*)&P[3*ix[i]+j];for(int a=0;a<3;a++){if(p[a]<n->lo[a])n->lo[a]=p[a];if(p[a]>n->hi[a])n->hi[a]=p[a];}}
 if(e-s<=3){n->l=s;n->n=e-s;return;}
 /* SAH over sorted splits */
 float best=1e30;int ba=0,bs=(s+e)/2;float*ra=malloc(sizeof(float)*(e-s+1));
 for(int a=0;a<3;a++){ax_=a;qsort(ix+s,e-s,4,cmp);float lo[3]={1e9,1e9,1e9},hi[3]={-1e9,-1e9,-1e9};
  #define GROW(i) for(int j=0;j<3;j++){float*p=(float*)&P[3*ix[i]+j];for(int q=0;q<3;q++){if(p[q]<lo[q])lo[q]=p[q];if(p[q]>hi[q])hi[q]=p[q];}}
  #define AREA ((hi[0]-lo[0])*(hi[1]-lo[1])+(hi[1]-lo[1])*(hi[2]-lo[2])+(hi[2]-lo[2])*(hi[0]-lo[0]))
  for(int i=e-1;i>s;i--){GROW(i);ra[i-s]=AREA;}
  for(int q=0;q<3;q++){lo[q]=1e9;hi[q]=-1e9;}
  for(int i=s;i<e-1;i++){GROW(i);float c=AREA*(i-s+1)+ra[i+1-s]*(e-i-1);if(c<best){best=c;ba=a;bs=i+1;}}}
 free(ra);ax_=ba;qsort(ix+s,e-s,4,cmp);int l=nn;nn+=2;n->l=l;n->n=0;build(l,s,bs);build(l+1,bs,e);}
static inline float bx(Node*n,const float*o,const float*i,float t){float a=0,b=t;for(int k=0;k<3;k++){float x=(n->lo[k]-o[k])*i[k],y=(n->hi[k]-o[k])*i[k];float mn=x<y?x:y,mx=x<y?y:x;if(mn>a)a=mn;if(mx<b)b=mx;}return a<=b?a:1e30f;}
int hit(v3 o,v3 d,float*tm,int any){float in[3]={1/d.x,1/d.y,1/d.z};int st[64],sp=0,r=-1;float t=*tm;st[sp++]=0;
 while(sp){Node*n=&nd[st[--sp]];if(bx(n,(float*)&o,in,t)>1e29f)continue;
  if(n->n){for(int i=n->l;i<n->l+n->n;i++){Tr*q=&tr[i];v3 p=cr(d,q->f);float det=dot(q->e,p);if(fabsf(det)<1e-12f)continue;float iv=1/det;v3 s=sub(o,q->a);float u=dot(s,p)*iv;if(u<0||u>1)continue;v3 c=cr(s,q->e);float v=dot(d,c)*iv;if(v<0||u+v>1)continue;float x=dot(q->f,c)*iv;if(x>1e-4f&&x<t){t=x;r=q->id;if(any)return r;}}}
  else{float a=bx(&nd[n->l],(float*)&o,in,t),b=bx(&nd[n->l+1],(float*)&o,in,t);if(a<b){if(b<1e29f)st[sp++]=n->l+1;if(a<1e29f)st[sp++]=n->l;}else{if(a<1e29f)st[sp++]=n->l;if(b<1e29f)st[sp++]=n->l+1;}}}
 *tm=t;return r;}
static inline unsigned rn(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return *s;}
static inline float rf(unsigned*s){return (rn(s)>>8)*(1/16777216.f);}
v3 SUN,SE={8.6f,7.2f,4.9f},SKY={1.75f,1.72f,1.55f};
v3 ALB[10],EMI[10];int WETM=-1;
static void onb(v3 n,v3*a,v3*b){*a=fabsf(n.x)>.7f?nrm(cr(n,V(0,1,0))):nrm(cr(n,V(1,0,0)));*b=cr(n,*a);}
static v3 cosd(v3 n,float u,float v){v3 a,b;onb(n,&a,&b);float r=sqrtf(u),p=6.2831853f*v;return nrm(add(add(mul(a,r*cosf(p)),mul(b,r*sinf(p))),mul(n,sqrtf(1-u))));}
static v3 sund(unsigned*s){float r=.011f*sqrtf(rf(s)),p=6.2831853f*rf(s);v3 a,b;onb(SUN,&a,&b);return nrm(add(SUN,add(mul(a,r*cosf(p)),mul(b,r*sinf(p)))));}
static v3 alb(int k,v3 p){v3 a=ALB[M[k]];if(p.y<-.18f)a=mm(a,V(.35f,.85f,.95f));return a;}
v3 indirect(v3 p,v3 n,unsigned*s,float u,float v){v3 T={1,1,1},R={0,0,0};
 for(int b=0;b<5;b++){v3 d=cosd(n,b?rf(s):u,b?rf(s):v);float t=1e9;int h=hit(add(p,mul(n,.002f)),d,&t,0);
  if(h<0){R=add(R,mm(T,SKY));break;}
  p=add(add(p,mul(n,.002f)),mul(d,t));v3 g=nrm(cr(sub(P[3*h+1],P[3*h]),sub(P[3*h+2],P[3*h])));if(dot(g,d)>0)g=mul(g,-1);n=g;
  {v3 E=EMI[M[h]];if(E.x+E.y+E.z>0){R=add(R,mm(T,E));break;}}
  T=mm(T,alb(h,p));
  float c=SE.x>0?dot(n,SUN):0;if(c>0){float q=1e9;if(hit(add(p,mul(n,.002f)),SUN,&q,1)<0)R=add(R,mm(T,mul(SE,c/3.14159f)));}
  if(b>2){float q=.7f;if(rf(s)>q)break;T=mul(T,1/q);}
 }return R;}
/* texel maps */
int R_;float*out;int*own;v3*tp,*tn;int SPP;int mode;
void raster(int res){R_=res;float k=(float)res/S;own=malloc(4*res*res);memset(own,255,4*res*res);tp=malloc(12*res*res);tn=malloc(12*res*res);
 for(int t=0;t<NT;t++){float*a=L+6*t;float x0=a[0]*k,y0=a[1]*k,x1=a[2]*k,y1=a[3]*k,x2=a[4]*k,y2=a[5]*k;float D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(D)<1e-9)continue;
  float m0=fminf(x0,fminf(x1,x2)),m1=fmaxf(x0,fmaxf(x1,x2)),k0=fminf(y0,fminf(y1,y2)),k1=fmaxf(y0,fmaxf(y1,y2));
  for(int y=(int)floorf(k0);y<=(int)k1;y++)for(int x=(int)floorf(m0);x<=(int)m1;x++){if(x<0||y<0||x>=res||y>=res)continue;float px=x+.5f,py=y+.5f;
   float b1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/D,b2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/D,b0=1-b1-b2;
   float lo=fminf(b0,fminf(b1,b2));int i=y*res+x;
   /* accept texel centres slightly outside for thin charts */
   float tol=0.0f;int in=lo>=-1e-4f;
   if(!in){if(own[i]>=0)continue;float hx=.75f;float cx=fminf(fmaxf(px,m0),m1),cy=fminf(fmaxf(py,k0),k1);if(fabsf(cx-px)>hx||fabsf(cy-py)>hx)continue;
     float c1=((cx-x0)*(y2-y0)-(x2-x0)*(cy-y0))/D,c2=((x1-x0)*(cy-y0)-(cx-x0)*(y1-y0))/D,c0=1-c1-c2;if(fminf(c0,fminf(c1,c2))<-1e-3f)continue;b0=c0;b1=c1;b2=c2;}
   (void)tol;
   v3 q=add(add(mul(P[3*t],b0),mul(P[3*t+1],b1)),mul(P[3*t+2],b2));v3 c=mul(add(add(P[3*t],P[3*t+1]),P[3*t+2]),1/3.f);q=add(q,mul(sub(c,q),.002f));
   own[i]=t;tp[i]=q;tn[i]=nrm(add(add(mul(N[3*t],b0),mul(N[3*t+1],b1)),mul(N[3*t+2],b2)));}}}
int nexty=0;pthread_mutex_t mx=PTHREAD_MUTEX_INITIALIZER;
void*work(void*_){for(;;){pthread_mutex_lock(&mx);int y=nexty++;pthread_mutex_unlock(&mx);if(y>=R_)break;
 for(int x=0;x<R_;x++){int i=y*R_+x;if(own[i]<0)continue;unsigned s=(i*2654435761u)^0x9e3779b9u;if(!s)s=1;for(int k=0;k<4;k++)rn(&s);v3 c={0,0,0};
  if(mode==0){float ju=rf(&s),jv=rf(&s);for(int k=0;k<SPP;k++){float u=(k+.5f)/SPP+ju;u-=floorf(u);float v=k*.61803398875f+jv;v-=floorf(v);c=add(c,indirect(tp[i],tn[i],&s,u*.9999f,v));}c=mul(c,1.f/SPP);}
  else{float co=dot(tn[i],SUN);if(co>0){int n=0;v3 a,b;onb(tn[i],&a,&b);for(int k=0;k<SPP;k++){v3 o=add(add(tp[i],mul(tn[i],.004f)),add(mul(a,(rf(&s)-.5f)*.016f),mul(b,(rf(&s)-.5f)*.016f)));float t=1e9;if(hit(o,sund(&s),&t,1)<0)n++;}c=mul(SE,co/3.14159f*n/SPP);}}
  out[3*i]=c.x;out[3*i+1]=c.y;out[3*i+2]=c.z;}}return 0;}
int main(int c,char**v){int res=atoi(v[1]);SPP=atoi(v[2]);mode=atoi(v[3]);{FILE*q=fopen("cfg.txt","r");float*z[]={(float*)&SUN,(float*)&SE,(float*)&SKY};for(int i=0;i<3;i++)fscanf(q,"%f %f %f",z[i],z[i]+1,z[i]+2);for(int i=0;i<10;i++)fscanf(q,"%f %f %f %f %f %f",&ALB[i].x,&ALB[i].y,&ALB[i].z,&EMI[i].x,&EMI[i].y,&EMI[i].z);fclose(q);SUN=nrm(SUN);}
 FILE*f=fopen("mesh.raw","rb");int h[2];fread(h,4,2,f);NT=h[0];S=h[1];P=malloc(36*NT);N=malloc(36*NT);L=malloc(24*NT);M=malloc(4*NT);ID=malloc(4*NT);
 fread(P,36,NT,f);fread(N,36,NT,f);fread(L,24,NT,f);fread(M,4,NT,f);fread(ID,4,NT,f);fclose(f);
 ix=malloc(4*NT);ce=malloc(12*NT);nd=malloc(sizeof(Node)*2*NT+99);for(int i=0;i<NT;i++){ix[i]=i;ce[i]=mul(add(add(P[3*i],P[3*i+1]),P[3*i+2]),1/3.f);}nn=1;build(0,0,NT);
 tr=malloc(sizeof(Tr)*NT);for(int i=0;i<NT;i++){int k=ix[i];tr[i].a=P[3*k];tr[i].e=sub(P[3*k+1],P[3*k]);tr[i].f=sub(P[3*k+2],P[3*k]);tr[i].id=k;}
 raster(res);out=calloc(12,res*res);pthread_t a,b;pthread_create(&a,0,work,0);pthread_create(&b,0,work,0);pthread_join(a,0);pthread_join(b,0);
 f=fopen(v[4],"wb");fwrite(out,12,res*res,f);fclose(f);
 int*o2=malloc(4*res*res);for(int i=0;i<res*res;i++)o2[i]=own[i]<0?-1:ID[own[i]];char nm[99];sprintf(nm,"%s.id",v[4]);f=fopen(nm,"wb");fwrite(o2,4,res*res,f);fclose(f);}
