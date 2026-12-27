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

static float AO(v3 p,v3 n,int spp,unsigned*s,float R){v3 a=fabsf(n.x)>.7f?nrm(cr(n,V(0,1,0))):nrm(cr(n,V(1,0,0))),b=cr(n,a);float h_=0;for(int i=0;i<spp;i++){float u=(i+rf(s))/spp,f=6.2831853f*rf(s),r=sqrtf(u);v3 d=nrm(add(add(mul(a,r*cosf(f)),mul(b,r*sinf(f))),mul(n,sqrtf(1-u))));float t=R;if(hit(add(p,mul(n,.004f)),d,&t,0)>=0)h_+=1-t/R*.7f;}return 1-h_/spp;}
int NV,SP;float RR,*vp,*vn,*ao;static void*th(void*k){for(long i=(long)k;i<NV;i+=2){unsigned s=i*7919+13;for(int j=0;j<5;j++)rn(&s);ao[i]=AO(V(vp[3*i],vp[3*i+1],vp[3*i+2]),V(vn[3*i],vn[3*i+1],vn[3*i+2]),SP,&s,RR);}return 0;}
/* occluder triangles (raw soup), then points and normals */
int main(int c,char**v){FILE*f=fopen(v[1],"rb");fread(&NT,4,1,f);P=malloc(36L*NT);fread(P,36,NT,f);fread(&NV,4,1,f);vp=malloc(12L*NV);vn=malloc(12L*NV);ao=malloc(4L*NV);fread(vp,12,NV,f);fread(vn,12,NV,f);fclose(f);SP=atoi(v[3]);RR=atof(v[4]);
 nd=malloc(sizeof(Node)*(2L*NT+2));ix=malloc(4L*NT);ce=malloc(sizeof(v3)*NT);for(int i=0;i<NT;i++){ix[i]=i;ce[i]=mul(add(add(P[3*i],P[3*i+1]),P[3*i+2]),1/3.f);}nn=1;build(0,0,NT);tr=malloc(sizeof(Tr)*NT);for(int i=0;i<NT;i++){int k=ix[i];tr[i]=(Tr){P[3*k],sub(P[3*k+1],P[3*k]),sub(P[3*k+2],P[3*k]),k};}
 pthread_t q[2];for(long i=0;i<2;i++)pthread_create(q+i,0,th,(void*)i);for(int i=0;i<2;i++)pthread_join(q[i],0);f=fopen(v[2],"wb");fwrite(ao,4,NV,f);fclose(f);}