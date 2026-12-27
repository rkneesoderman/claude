// Offline path tracer for Ray Pool. Run bake.sh; it writes everything in ../baked.
// Room sizes here must match ROOM in world.js.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#define PI 3.14159265f
#define NT 3            // day, sunset, night
#define LM 2048
#define LO 512
#define DENS 88.f       // lightmap texels per metre
typedef struct{float x,y,z;}v3;
static v3 V(float x,float y,float z){return(v3){x,y,z};}
static v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);}
static v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static v3 mul(v3 a,float s){return V(a.x*s,a.y*s,a.z*s);}
static v3 had(v3 a,v3 b){return V(a.x*b.x,a.y*b.y,a.z*b.z);}
static v3 mad(v3 a,v3 b,float s){return V(a.x+b.x*s,a.y+b.y*s,a.z+b.z*s);}
static float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static v3 cross(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static v3 norm(v3 a){return mul(a,1/sqrtf(dot(a,a)));}
static v3 lerp3(v3 a,v3 b,float t){return add(mul(a,1-t),mul(b,t));}
static float clampf(float x,float a,float b){return x<a?a:x>b?b:x;}
static float sstep(float a,float b,float x){float t=clampf((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static float lum(v3 c){return .3f*c.x+.59f*c.y+.11f*c.z;}
static v3 reflect3(v3 d,v3 n){return mad(d,n,-2*dot(d,n));}
static int refract3(v3 d,v3 n,float e,v3*o){float c=dot(n,d),k=1-e*e*(1-c*c);if(k<0)return 0;*o=norm(mad(mul(d,e),n,-(e*c+sqrtf(k))));return 1;}
typedef uint32_t rng;static float rnd(rng*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return(*s>>8)*(1.f/16777216.f);}
static rng seed(uint32_t i){i=(i^61)^(i>>16);i*=9;i^=i>>4;i*=0x27d4eb2d;i^=i>>15;return i?i:1;}

// ---- parallel for ----
typedef void(*job)(int);static job JOB;static int JN,JI;
static void*worker(void*a){(void)a;int i;while((i=__sync_fetch_and_add(&JI,1))<JN)JOB(i);return 0;}
static void pfor(int n,job j){JOB=j;JN=n;JI=0;pthread_t t[4];for(int i=0;i<4;i++)pthread_create(t+i,0,worker,0);for(int i=0;i<4;i++)pthread_join(t[i],0);}

// ---- scene ----
static const float X0=-4.5f,X1=4.5f,Y1=3.8f,Z0=-7,Z1=3.6f,PX0=-2.1f,PX1=2.1f,PZ0=-5,PZ1=-.5f,PD=1,W=-.1f,WT=.4f,CR=.26f;
static const float COL[2][2]={{-2.8f,-5.35f},{2.8f,-5.35f}};
static const v3 B0={-2.9f,0,.25f},B1={-1.15f,.7f,.8f};
static const struct{int ax;float pl,sg,a,b,r;}OP[5]={{1,3.8f,1,0,-2.7f,1.5f},{2,-7,-1,0,1.95f,1.5f},{0,4.5f,1,1.9f,-4.4f,.95f},{0,4.5f,1,1.9f,-1.7f,.95f},{0,4.5f,1,1.9f,1,.95f}};
static void two(int ax,v3 p,float*a,float*b){if(ax==1){*a=p.x;*b=p.z;}else if(ax==2){*a=p.x;*b=p.y;}else{*a=p.y;*b=p.z;}}
static float axv(v3 p,int ax){return ax==0?p.x:ax==1?p.y:p.z;}
static v3 from2(int ax,float a,float b,float c){return ax==1?V(a,c,b):ax==2?V(a,b,c):V(c,a,b);}
static int inPool(v3 p){return p.x>PX0&&p.x<PX1&&p.z>PZ0&&p.z<PZ1;}

// charts: every surface unrolled flat into the lightmap
typedef struct{int type,k;v3 o,u,v,n;float w,h;int x,y,pw,ph;}chart; // type 0 flat, 1 window reveal, 2 column
#define NC 23
static chart C[NC];
static void flat(int i,v3 o,v3 u,v3 v,v3 n,float w,float h){C[i]=(chart){0,0,o,u,v,n,w,h,0,0,0,0};}
static void charts(void){
  v3 x=V(1,0,0),y=V(0,1,0),z=V(0,0,1),mx=V(-1,0,0),my=V(0,-1,0),mz=V(0,0,-1);
  flat(0,V(X0,0,Z0),x,z,y,9,10.6f);flat(1,V(X0,Y1,Z0),x,z,my,9,10.6f);
  flat(2,V(X0,0,Z0),z,y,x,10.6f,Y1);flat(3,V(X1,0,Z0),z,y,mx,10.6f,Y1);flat(4,V(X0,0,Z0),x,y,z,9,Y1);flat(5,V(X0,0,Z1),x,y,mz,9,Y1);
  flat(6,V(PX0,-PD,PZ0),x,z,y,4.2f,4.5f);flat(7,V(PX0,-PD,PZ0),z,y,x,4.5f,PD);flat(8,V(PX1,-PD,PZ0),z,y,mx,4.5f,PD);
  flat(9,V(PX0,-PD,PZ0),x,y,z,4.2f,PD);flat(10,V(PX0,-PD,PZ1),x,y,mz,4.2f,PD);
  for(int k=0;k<5;k++)C[11+k]=(chart){1,k,{0},{0},{0},{0},2*PI*OP[k].r,WT,0,0,0,0};
  for(int k=0;k<2;k++)C[16+k]=(chart){2,k,{0},{0},{0},{0},2*PI*CR,Y1,0,0,0,0};
  float bw=B1.x-B0.x,bd=B1.z-B0.z,bh=B1.y;
  flat(18,V(B0.x,bh,B0.z),x,z,y,bw,bd);flat(19,V(B0.x,0,B1.z),x,y,z,bw,bh);flat(20,V(B0.x,0,B0.z),x,y,mz,bw,bh);
  flat(21,V(B1.x,0,B0.z),z,y,x,bd,bh);flat(22,V(B0.x,0,B0.z),z,y,mx,bd,bh);
  // shelf packing, tallest first
  int o[NC];for(int i=0;i<NC;i++){o[i]=i;C[i].pw=ceilf(C[i].w*DENS)+4;C[i].ph=ceilf(C[i].h*DENS)+4;}
  for(int i=0;i<NC;i++)for(int j=i+1;j<NC;j++)if(C[o[j]].ph>C[o[i]].ph){int t=o[i];o[i]=o[j];o[j]=t;}
  int used[NC]={0},sy=0,left=NC;
  while(left){int sx=0,sh=0;for(int q=0;q<NC;q++){int i=o[q];if(used[i]||sx+C[i].pw>LM)continue;if(!sh)sh=C[i].ph;
      C[i].x=sx;C[i].y=sy;used[i]=1;left--;int cy=sy+C[i].ph,wd=C[i].pw; // stack smaller ones beneath in the same shelf
      for(int r=0;r<NC;r++){int j=o[r];if(!used[j]&&C[j].pw<=wd&&cy+C[j].ph<=sy+sh){C[j].x=sx;C[j].y=cy;cy+=C[j].ph;used[j]=1;left--;}}
      sx+=wd;}
    sy+=(sh+3)&~3;}
  fprintf(stderr,"atlas height used %d of %d\n",sy,LM);if(sy>LM)exit(1);
}
static void at(const chart*c,float u,float v,v3*p,v3*n){
  if(c->type==0){*p=mad(mad(c->o,c->u,u),c->v,v);*n=c->n;}
  else if(c->type==1){float a=u/OP[c->k].r,s=sinf(a),q=cosf(a),r=OP[c->k].r;int ax=OP[c->k].ax;*p=from2(ax,OP[c->k].a+q*r,OP[c->k].b+s*r,OP[c->k].pl+OP[c->k].sg*v);*n=from2(ax,-q,-s,0);}
  else{float a=u/CR,s=sinf(a),q=cosf(a);*p=V(COL[c->k][0]+q*CR,v,COL[c->k][1]+s*CR);*n=V(q,0,s);}
}
typedef struct{float t;v3 n;int c;float u,v;}hit; // c: chart, -1 sky, -2 water
static float bexit(v3 o,v3 d,v3 lo,v3 hi,int*ax){
  float x=((d.x>0?hi.x:lo.x)-o.x)/d.x,y=((d.y>0?hi.y:lo.y)-o.y)/d.y,z=((d.z>0?hi.z:lo.z)-o.z)/d.z;
  if(x<y&&x<z){*ax=0;return x;}if(y<z){*ax=1;return y;}*ax=2;return z;}
static float ang(float a,float b){float t=atan2f(b,a);return t<0?t+2*PI:t;}
static hit cast(v3 o,v3 d,int water){
  if(fabsf(d.x)<1e-6f)d.x=1e-6f;if(fabsf(d.y)<1e-6f)d.y=1e-6f;if(fabsf(d.z)<1e-6f)d.z=1e-6f;
  hit h={0};float t=0;int ax;v3 plo=V(PX0,-PD,PZ0),phi=V(PX1,0,PZ1);
  int k=-1;for(int i=0;i<5;i++)if((axv(o,OP[i].ax)-OP[i].pl)*OP[i].sg>0){float a,b;two(OP[i].ax,o,&a,&b);a-=OP[i].a;b-=OP[i].b;if(a*a+b*b<(OP[i].r+.02f)*(OP[i].r+.02f)){k=i;break;}}
  if(o.y<-1e-5f){t=bexit(o,d,plo,phi,&ax);if(!(ax==1&&d.y>0))goto pool;}
  if(k<0){
    v3 p=mad(o,d,t);t+=bexit(p,d,V(X0,0,Z0),V(X1,Y1,Z1),&ax);v3 q=mad(o,d,t);
    if(ax==1&&d.y<0){if(inPool(q)){t+=bexit(V(q.x,-1e-5f,q.z),d,plo,phi,&ax);goto pool;}h=(hit){t,V(0,1,0),0,q.x-X0,q.z-Z0};goto rest;}
    for(int i=0;i<5;i++)if(OP[i].ax==ax&&axv(d,ax)*OP[i].sg>0){float a,b;two(ax,q,&a,&b);a-=OP[i].a;b-=OP[i].b;if(a*a+b*b<OP[i].r*OP[i].r){k=i;break;}}
    if(k<0){if(ax==1)h=(hit){t,V(0,-1,0),1,q.x-X0,q.z-Z0};else if(ax==0)h=(hit){t,V(d.x>0?-1:1,0,0),d.x>0?3:2,q.z-Z0,q.y};else h=(hit){t,V(0,0,d.z>0?-1:1),d.z>0?5:4,q.x-X0,q.y};goto rest;}
  }
  { // inside a round opening
    v3 p=mad(o,d,t);ax=OP[k].ax;float a,b,da,db,r=OP[k].r;two(ax,p,&a,&b);a-=OP[k].a;b-=OP[k].b;two(ax,d,&da,&db);
    float e=da*da+db*db+1e-12f,m=a*da+b*db,s=(-m+sqrtf(fmaxf(0,m*m-e*(a*a+b*b-r*r))))/e,dv=axv(d,ax)*OP[k].sg,dep=(axv(p,ax)-OP[k].pl)*OP[k].sg;
    if(dv>0){if(s>(WT-dep)/dv){h=(hit){1e3f,V(0,0,0),-1,0,0};goto rest;}}
    else if(s>-dep/dv){v3 q=mad(p,d,-dep/dv+1e-4f);float in=OP[k].pl-OP[k].sg*1e-5f;if(ax==0)q.x=in;else if(ax==1)q.y=in;else q.z=in;hit g=cast(q,d,water);g.t+=t-dep/dv+1e-4f;return g;}
    a=(a+da*s)/r;b=(b+db*s)/r;h=(hit){t+s,from2(ax,-a,-b,0),11+k,ang(a,b)*r,clampf(dep+dv*s,0,WT)};
  }
  goto rest;
pool:{v3 q=mad(o,d,t);
  if(ax==1)h=(hit){t,V(0,1,0),6,q.x-PX0,q.z-PZ0};else if(ax==0)h=(hit){t,V(d.x>0?-1:1,0,0),d.x>0?8:7,q.z-PZ0,q.y+PD};else h=(hit){t,V(0,0,d.z>0?-1:1),d.z>0?10:9,q.x-PX0,q.y+PD};}
rest:
  for(int i=0;i<2;i++){float x=o.x-COL[i][0],z=o.z-COL[i][1],a=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,q=b*b-a*(x*x+z*z-CR*CR);
    if(q>0){float s=(-b-sqrtf(q))/a,y=o.y+d.y*s;if(s>1e-4f&&s<h.t&&y>0&&y<Y1){float nx=(x+d.x*s)/CR,nz=(z+d.z*s)/CR;h=(hit){s,V(nx,0,nz),16+i,ang(nx,nz)*CR,y};}}}
  {float ax0=(B0.x-o.x)/d.x,ax1=(B1.x-o.x)/d.x,ay0=(B0.y-o.y)/d.y,ay1=(B1.y-o.y)/d.y,az0=(B0.z-o.z)/d.z,az1=(B1.z-o.z)/d.z;
    float nx=fminf(ax0,ax1),ny=fminf(ay0,ay1),nz=fminf(az0,az1),s=fmaxf(nx,fmaxf(ny,nz)),e=fminf(fmaxf(ax0,ax1),fminf(fmaxf(ay0,ay1),fmaxf(az0,az1)));
    if(s>1e-4f&&s<e&&s<h.t){v3 q=mad(o,d,s);
      if(s==ny&&d.y<0)h=(hit){s,V(0,1,0),18,q.x-B0.x,q.z-B0.z};else if(s==nz)h=(hit){s,V(0,0,d.z>0?-1:1),d.z>0?20:19,q.x-B0.x,q.y};else if(s==nx)h=(hit){s,V(d.x>0?-1:1,0,0),d.x>0?22:21,q.z-B0.z,q.y};}}
  if(water){float w=(W-o.y)/d.y;if(w>1e-4f&&w<h.t&&inPool(mad(o,d,w)))h=(hit){w,V(0,d.y<0?1:-1,0),-2,0,0};}
  return h;}

// ---- materials: tint*(1-var*random), with grout ----
typedef struct{v3 c;float T,var;int grout;float gloss;}mat; // grout 0 none, 1 grey, 2 mosaic
static mat material(int c,v3 p){
  mat m={V(.90f,.89f,.85f),.15f,.07f,1,1};
  if(c==0){m.T=.3f;float e=fmaxf(fmaxf(PX0-p.x,p.x-PX1),fmaxf(PZ0-p.z,p.z-PZ1));if(e<.3f){m.c=V(.93f,.55f,.46f);m.var=.13f;}}
  else if(c==1||(c>=11&&c<=15)){m=(mat){V(.88f,.87f,.84f),1,0,0,0};}
  else if(c>=2&&c<=5){if(p.y<.15f){m.c=V(.05f,.35f,.42f);}else if(p.y>1.05f&&p.y<1.2f)m.c=V(.05f,.42f,.48f);}
  else if(c>=6&&c<=10){m=(mat){V(.30f,.74f,.75f),.075f,.5f,2,0};
    if(p.y>-.15f)m.c=V(.05f,.24f,.42f);
    if(c==6&&((fabsf(p.x)<.225f&&p.z>-4.4f&&p.z<-1.1f)||(fabsf(p.x)<.6f&&((p.z>-4.55f&&p.z<-4.4f)||(p.z>-1.1f&&p.z<-.95f)))))m.c=V(.03f,.17f,.32f);}
  else if(c>=18){m.T=.0875f;m.c=V(.09f,.52f,.57f);m.var=.25f;}
  else m.T=2*PI*CR/20;
  return m;}
static const v3 GROUT[3]={{0,0,0},{.55f,.55f,.52f},{.72f,.80f,.78f}};
#define TN 1024
static uint8_t TILE[TN*TN*3];
static float hash2(int x,int y){uint32_t h=seed(x*7919u+y*104729u+17u);for(int i=0;i<3;i++)rnd(&h);return rnd(&h);}
static void tileUV(int c,float u,float v,v3 p,float*a,float*b){if(C[c].type==2){*a=u;*b=v;}else if(fabsf(C[c].n.y)>.5f){*a=p.x;*b=p.z;}else if(fabsf(C[c].n.x)>.5f){*a=p.z;*b=p.y;}else{*a=p.x;*b=p.y;}}
static v3 albedo(int c,float u,float v,v3 p,int detail){
  mat m=material(c,p);if(!m.grout)return m.c;
  float g=.1f,r=.5f;
  if(detail){float a,b;tileUV(c,u,v,p,&a,&b);a=a/m.T/8;b=b/m.T/8;a-=floorf(a);b-=floorf(b);int i=((int)(b*TN)&(TN-1))*TN+((int)(a*TN)&(TN-1));g=TILE[i*3+(c==0?2:0)]/255.f;r=TILE[i*3+1]/255.f;}
  return lerp3(mul(m.c,1-m.var*r),GROUT[m.grout],g*.75f);}

// ---- lights ----
typedef struct{v3 sun,sunC,zen,hor;float night,lamp,range,sky;}sky_t;
static sky_t S[NT];
static v3 dirOf(float el,float az){float e=el*PI/180;return V(sinf(az)*cosf(e),sinf(e),-cosf(az)*cosf(e));}
static void lights(void){
  S[0]=(sky_t){dirOf(37,.72f),V(5.4f,4.64f,3.67f),V(.2f,.46f,.92f),V(.72f,.86f,.98f),0,0,8,8};
  S[1]=(sky_t){dirOf(9,.72f),V(3.f,1.83f,1.2f),V(.15f,.24f,.47f),V(.80f,.48f,.38f),0,0,6,8};
  S[2]=(sky_t){dirOf(28,.5f),V(0,0,0),V(.010f,.018f,.055f),V(.025f,.040f,.095f),1,70,3,2.5f};}
static float vn(float x,float y){int i=floorf(x),j=floorf(y);float a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return(hash2(i,j)*(1-a)+hash2(i+1,j)*a)*(1-b)+(hash2(i,j+1)*(1-a)+hash2(i+1,j+1)*a)*b;}
static float fbm(float x,float y){float s=0,a=.5f;for(int i=0;i<6;i++){s+=a*vn(x,y);x=x*2.03f+7.1f;y=y*2.03f+3.7f;a*=.5f;}return s/.984f;}
// ---- the sea: a wind-driven wave spectrum on a 48 m tile that loops every 8 s ----
#define SF 64
#define SN 256
static uint8_t*SEA; // slope x, slope z, slope squared (so distant water knows how rough it is)
static float SWV[72][5];
static void seaInit(void){float tot=0;rng r=seed(2024);
  for(int i=0;i<72;i++){int kx,kz;float k,al;
    do{float m=1.2f*powf(22.f,(i+rnd(&r))/72.f);al=2.2f+(rnd(&r)+rnd(&r)+rnd(&r)-1.5f)*1.5f;kx=roundf(m*cosf(al));kz=roundf(m*sinf(al));k=hypotf(kx,kz);}while(k<1);
    float w=2*PI*k/48,hz=sqrtf(9.81f*w)/(2*PI),s=powf(k,-.22f)*expf(-2.f/(k*k));
    SWV[i][0]=kx;SWV[i][1]=kz;SWV[i][2]=fmaxf(1,roundf(hz*8));SWV[i][3]=s;SWV[i][4]=rnd(&r);tot+=s*s/2;}
  for(int i=0;i<72;i++)SWV[i][3]*=.135f/sqrtf(tot);}
static void seaFrame(int f){int ox=(f&7)*SN,oy=(f>>3)*SN;
  for(int j=0;j<SN;j++)for(int i=0;i<SN;i++){float sx=0,sz=0,x=(i+.5f)/SN,z=(j+.5f)/SN;
    for(int q=0;q<72;q++){float*w=SWV[q],k=hypotf(w[0],w[1]),p=2*PI*(w[0]*x+w[1]*z-w[2]*f/SF+w[4]),s=w[3]*(cosf(p)+.22f*cosf(2*p));sx+=s*w[0]/k;sz+=s*w[1]/k;} // the second term sharpens crests
    uint8_t*o=SEA+((oy+j)*SN*8+ox+i)*3;o[0]=clampf(sx/1.2f+.5f,0,1)*255+.5f;o[1]=clampf(sz/1.2f+.5f,0,1)*255+.5f;o[2]=clampf((sx*sx+sz*sz)/.36f,0,1)*255+.5f;}}

static v3 skyUp(int t,v3 d,int full){
  sky_t*s=S+t;float cs=fmaxf(dot(d,s->sun),0),up=fmaxf(d.y,0);v3 c=lerp3(s->hor,s->zen,powf(fminf(up*1.25f,1),.55f));
  float x=d.x/(up+.14f)*1.2f,z=d.z/(up+.14f)*1.2f,k=fbm(x+3,z+9);
  float dens=sstep(.47f,.75f,k)*sstep(.02f,.16f,up);v3 lit=add(mul(s->hor,1.05f),mul(s->sunC,.10f));
  float shade=fbm(x+3+s->sun.x*.25f,z+9+s->sun.z*.25f);lit=mul(lit,1.15f-.55f*sstep(.4f,.8f,shade));
  c=lerp3(c,lit,dens*(s->night>0?.35f:.85f));
  // haze: thickest at the waterline, uneven, and glowing towards the sun or moon
  v3 hz=mul(s->hor,s->night>0?.95f:.80f);if(s->night>0)hz=mad(hz,V(.5f,.6f,.8f),powf(cs,10)*.10f);else hz=mad(hz,s->sunC,powf(cs,6)*.055f);
  float bank=fbm(d.x*5+11,d.z*5+up*30+4),a=expf(-up*11)*.95f;a=fmaxf(a,sstep(.38f,.66f,bank)*expf(-powf(up/.075f,2))*.95f);
  c=lerp3(c,hz,a);
  if(s->night>0&&full){ // stars and a moon
    float th=atan2f(d.z,d.x)*170,ph=asinf(clampf(d.y,-1,1))*170;int i=floorf(th),j=floorf(ph);float h=hash2(i+999,j);
    if(h>.985f){float dx=th-i-.5f,dy=ph-j-.5f;c=mad(c,V(1,1,1),expf(-(dx*dx+dy*dy)*40)*(h-.985f)*90*(1-dens)*(1-a));}
    c=mad(c,V(.75f,.85f,1),sstep(.9994f,.99955f,cs)*2.2f+powf(cs,700)*.12f);}
  return mad(c,s->sunC,powf(cs,40)*.06f+(full?powf(cs,900)*1.0f+sstep(.99955f,.9998f,cs)*9:0));}
static v3 skyc(int t,v3 d,int full){
  if(d.y>=0)return skyUp(t,d,full);
  // the sea as mirrors and bounced light see it: averaged waves. The windows use the moving version in shaders.js; keep them alike
  sky_t*s=S+t;static const v3 DEEP[NT]={{.010f,.070f,.095f},{.018f,.042f,.056f},{.0012f,.0035f,.007f}};
  float dist=10/-d.y,var=.020f,nv=fmaxf(-d.y,.05f),F=.02f+.98f*powf(1-nv,5*expf(-2.69f*.14f))/(1+22.7f*powf(.14f,1.5f));
  v3 c=add(mul(DEEP[t],1-F),mul(skyUp(t,norm(V(d.x,-d.y+.22f,d.z)),0),F));
  v3 h=norm(sub(s->sun,d));float px=h.x/h.y,pz=h.z/h.y,p=expf(-(px*px+pz*pz)/var)/(PI*var);v3 sc=s->night>0?V(.05f,.06f,.08f):s->sunC;
  float vh=clampf(-dot(d,h),0,1);c=mad(c,sc,fminf(PI*(.02f+.98f*powf(1-vh,5))*p/(4*nv*powf(h.y,4)),3));
  float fl=1-expf(-dist/430);v3 a=norm(V(d.x,.004f,d.z));return lerp3(c,skyUp(t,a,0),fl);}
#define SW 2048
#define SH 1024
#define FW 4096
#define FH 2048
static v3*SKYG[NT],*SKYF[NT];
static void skyRow(int y){for(int t=0;t<NT;t++)for(int x=0;x<SW;x++){float th=(x+.5f)/SW*2*PI,ph=PI/2-(y+.5f)/SH*PI;v3 d=V(cosf(ph)*cosf(th),sinf(ph),cosf(ph)*sinf(th));SKYG[t][y*SW+x]=skyc(t,d,0);}}
static void skyRowF(int y){for(int t=0;t<NT;t++)for(int x=0;x<FW;x++){float th=(x+.5f)/FW*2*PI,ph=PI/2-(y+.5f)/FH*PI;SKYF[t][y*FW+x]=skyc(t,V(cosf(ph)*cosf(th),sinf(ph),cosf(ph)*sinf(th)),1);}}
static v3 skyAt(v3**m,int t,v3 d){int w=m==SKYF?FW:SW,h=w/2,x=ang(d.x,d.z)/(2*PI)*w,y=(PI/2-asinf(clampf(d.y,-1,1)))/PI*h;return m[t][(y<0?0:y>=h?h-1:y)*w+(x&(w-1))];}

// underwater lamps
static const v3 LP[4]={{-2.1f,-.55f,-1.7f},{-2.1f,-.55f,-3.8f},{2.1f,-.55f,-1.7f},{2.1f,-.55f,-3.8f}};
static const v3 LCOL={.42f,.92f,1};static const float LR=.13f;

// Direct light. all: total, sunE: share from the open sun, via: share that crossed the water surface
static void direct(v3 p,v3 n,int ns,rng*r,v3 all[NT],v3 sunE[NT],v3 via[NT]){
  v3 o=mad(p,n,1e-3f);int wet=o.y<W&&inPool(o);
  for(int t=0;t<NT;t++){
    all[t]=sunE[t]=via[t]=V(0,0,0);v3 L=S[t].sun;
    if(S[t].sunC.x>0){
      v3 a=norm(cross(L,V(0,1,0))),b=cross(L,a);float vis=0,ref=0;v3 Lw;refract3(mul(L,-1),V(0,1,0),1/1.33f,&Lw);Lw=mul(Lw,-1);
      float nd=dot(n,wet?Lw:L);v3 Lr=V(L.x,-L.y,L.z);float nr=wet||o.y<0?0:dot(n,Lr);
      for(int i=0;i<ns;i++){
        float q=sqrtf((i+.5f)/ns)*.012f,f=i*2.3999632f;v3 J=mad(a,V(0,0,0),0);J=add(mul(a,q*cosf(f)),mul(b,q*sinf(f)));v3 l=norm(add(L,J));
        if(nd>0){
          if(wet){float s=(W-o.y)/Lw.y;v3 Q=mad(o,Lw,s);if(inPool(Q)&&cast(o,Lw,0).t>s&&cast(V(Q.x,W+1e-3f,Q.z),l,0).c==-1)vis+=1;}
          else if(cast(o,l,0).c==-1)vis+=1;}
        if(nr>0){float s=(o.y-W)/L.y;v3 Q=mad(o,Lr,s);if(inPool(Q)&&cast(o,Lr,0).t>s-1e-3f&&cast(V(Q.x,W+1e-3f,Q.z),l,0).c==-1)ref+=1;}
      }
      vis/=ns;ref/=ns;
      if(vis>0){v3 e=mul(S[t].sunC,vis*nd);if(wet){via[t]=add(via[t],e);}sunE[t]=e;all[t]=add(all[t],e);}
      if(ref>0){float F=.02f+.98f*powf(1-L.y,5);v3 e=mul(S[t].sunC,ref*nr*fmaxf(F,.12f));via[t]=add(via[t],e);all[t]=add(all[t],e);}
    }
    if(S[t].lamp>0)for(int k=0;k<4;k++){v3 N=V(LP[k].x<0?1:-1,0,0);float s=0;int m=ns/4+1;
      for(int i=0;i<m;i++){float q=sqrtf((i+rnd(r))/m)*LR,f=rnd(r)*2*PI;v3 l=sub(V(LP[k].x+N.x*.01f,LP[k].y+q*cosf(f),LP[k].z+q*sinf(f)),o);float d2=dot(l,l),d=sqrtf(d2);l=mul(l,1/d);
        float g=dot(n,l),c=-dot(N,l);if(g>0&&c>0&&cast(o,l,0).t>d-.02f)s+=g*c/(d2+.01f)*(wet?1:.8f);}
      if(s>0){float d=sqrtf(dot(sub(LP[k],o),sub(LP[k],o)));v3 e=mul(had(LCOL,V(expf(-d*.35f),expf(-d*.06f),expf(-d*.05f))),S[t].lamp*s/m*LR*LR);all[t]=add(all[t],e);if(!wet)via[t]=add(via[t],e);}}
  }}

// Day and sunset fill light: even light from each window plus soft corner shading, tuned by eye. Night uses the full bounce simulation.
static float disc(v3 p,v3 n,v3 c,v3 N,float r){v3 q=sub(c,p);float d2=dot(q,q)+1e-6f,l=1/sqrtf(d2);return fmaxf(dot(n,q)*l*.85f+.15f,0)*fmaxf(dot(N,q)*l,0)*r*r/(d2+r*r);}
static v3 fill(v3 p,v3 n,int c,int t){
  int pool=p.y<-1e-3f;v3 lo=pool?V(PX0,-PD,PZ0):V(X0,0,Z0),hi=pool?V(PX1,9,PZ1):V(X1,Y1,Z1);float ao=1;
  if(!(c>=11&&c<=15))for(int i=0;i<3;i++){float a=fmaxf(0,fminf(axv(p,i)-axv(lo,i),axv(hi,i)-axv(p,i)))+fabsf(axv(n,i))*9;ao*=1-.42f*expf(-3.5f*a);}
  if(c<18){v3 q=V(fmaxf(0,fmaxf(B0.x-p.x,p.x-B1.x)),fmaxf(0,p.y-B1.y),fmaxf(0,fmaxf(B0.z-p.z,p.z-B1.z)));ao*=1-.55f*expf(-6*sqrtf(dot(q,q)));}
  if(c!=16&&c!=17)for(int i=0;i<2;i++)ao*=1-.4f*expf(-6*fmaxf(hypotf(p.x-COL[i][0],p.z-COL[i][1])-CR,0));
  float E=0;for(int i=0;i<5;i++)E+=disc(p,n,from2(OP[i].ax,OP[i].a,OP[i].b,OP[i].pl),from2(OP[i].ax,0,0,OP[i].sg),OP[i].r);
  v3 base=add(add(mul(S[t].zen,.1f),mul(S[t].hor,.13f)),mul(S[t].sunC,.022f)),k=add(mul(base,.8f+.2f*n.y),mul(add(mul(S[t].zen,.5f),mul(S[t].hor,.7f)),E*1.5f));
  k=mul(k,ao);return pool?had(k,V(.7f,.95f,1)):k;}

// ---- light gathering ----
static v3*DL[NT],*IL[NT],*IN2[NT];static uint8_t*VL; // low-res direct, indirect
static v3*DH[NT],*FULL[NT];static float*VIA[NT],*SUNF[NT];static uint8_t*VH;
static v3 look(v3*m,int R,int c,float u,float v){
  chart*k=C+c;float s=(float)R/LM,x=(k->x+2+clampf(u,.006f,k->w-.006f)*DENS)*s-.5f,y=(k->y+2+clampf(v,.006f,k->h-.006f)*DENS)*s-.5f;
  x=clampf(x,0,R-1.001f);y=clampf(y,0,R-1.001f);int i=x,j=y;float a=x-i,b=y-j;v3*q=m+j*R+i;
  return add(mul(add(mul(q[0],1-a),mul(q[1],a)),1-b),mul(add(mul(q[R],1-a),mul(q[R+1],a)),b));}
static v3 cosdir(v3 n,float a,float b){float r=sqrtf(a),f=2*PI*b;v3 t=norm(cross(fabsf(n.y)<.9f?V(0,1,0):V(1,0,0),n)),s=cross(n,t);return norm(add(add(mul(t,r*cosf(f)),mul(s,r*sinf(f))),mul(n,sqrtf(fmaxf(0,1-a)))));}
static void gather(v3 p,v3 n,int ns,rng*r,v3 out[NT]){
  for(int t=0;t<NT;t++)out[t]=V(0,0,0);float ra=rnd(r),rb=rnd(r);
  for(int i=0;i<ns;i++){
    float a=ra+i*.7548776662f,b=rb+i*.5698402910f;a-=floorf(a);b-=floorf(b);
    v3 d=cosdir(n,a,b),o=mad(p,n,1e-3f),th=V(1,1,1);
    for(int k=0;k<5;k++){
      int under=o.y<W&&inPool(o);hit h=cast(o,d,1);
      if(under)th=had(th,V(expf(-h.t*.55f),expf(-h.t*.09f),expf(-h.t*.07f)));
      if(h.c==-1){for(int t=0;t<NT;t++)out[t]=add(out[t],had(th,skyAt(SKYG,t,d)));break;}
      if(h.c==-2){v3 q=mad(o,d,h.t),f;float c=-dot(h.n,d),F=1;
        if(refract3(d,h.n,under?1.33f:1/1.33f,&f)){float cc=under?-dot(f,h.n):c;F=.02f+.98f*powf(1-cc,5);}
        if(rnd(r)<F){d=reflect3(d,h.n);o=mad(q,h.n,1e-3f);}else{d=f;o=mad(q,h.n,-1e-3f);}continue;}
      v3 alb=had(th,albedo(h.c,h.u,h.v,mad(o,d,h.t),0));
      for(int t=0;t<NT;t++)out[t]=add(out[t],had(alb,add(look(DL[t],LO,h.c,h.u,h.v),look(IL[t],LO,h.c,h.u,h.v))));
      break;}
  }
  for(int t=0;t<NT;t++)out[t]=mul(out[t],1.f/ns);}

static int texel(int c,int x,int y,int R,v3*p,v3*n){ // 0 when hidden inside something
  chart*k=C+c;float s=(float)LM/R,u=((x+.5f)*s-k->x-2)/DENS,v=((y+.5f)*s-k->y-2)/DENS;
  u=clampf(u,.004f,k->w-.004f);v=clampf(v,.004f,k->h-.004f);at(k,u,v,p,n);
  if(c==0){if(inPool(*p))return 0;if(p->x>B0.x-.003f&&p->x<B1.x+.003f&&p->z>B0.z-.003f&&p->z<B1.z+.003f)return 0;}
  if(c<2)for(int i=0;i<2;i++){float a=p->x-COL[i][0],b=p->z-COL[i][1];if(a*a+b*b<(CR+.003f)*(CR+.003f))return 0;}
  if(c==1||c==3||c==4)for(int i=0;i<5;i++)if((c==1&&i==0)||(c==4&&i==1)||(c==3&&i>1)){float a,b;two(OP[i].ax,*p,&a,&b);a-=OP[i].a;b-=OP[i].b;if(a*a+b*b<OP[i].r*OP[i].r)return 0;}
  return 1;}
static int SPP,JR;
static void rowLoD(int y){for(int c=0;c<NC;c++){int s=LM/LO;int y0=C[c].y/s,y1=(C[c].y+C[c].ph-1)/s;if(y<y0||y>y1)continue;for(int x=C[c].x/s;x<=(C[c].x+C[c].pw-1)/s;x++){int i=y*LO+x;float cx=(x+.5f)*s,cy=(y+.5f)*s;if(cx<C[c].x||cx>=C[c].x+C[c].pw||cy<C[c].y||cy>=C[c].y+C[c].ph)continue;v3 p,n;rng r=seed(i+1);if(!texel(c,x,y,LO,&p,&n))continue;VL[i]=1;v3 a[NT],b[NT],v[NT];direct(p,n,24,&r,a,b,v);for(int t=0;t<NT;t++)DL[t][i]=a[t];}}}
static void rowLoG(int y){int s=LM/LO;for(int c=0;c<NC;c++)for(int x=C[c].x/s;x<=(C[c].x+C[c].pw-1)/s;x++){int i=y*LO+x;float cx=(x+.5f)*s,cy=(y+.5f)*s;if(cx<C[c].x||cx>=C[c].x+C[c].pw||cy<C[c].y||cy>=C[c].y+C[c].ph)continue;if(!VL[i])continue;v3 p,n;texel(c,x,y,LO,&p,&n);rng r=seed(i*31+JR*7919+5);v3 g[NT];gather(p,n,SPP,&r,g);for(int t=0;t<NT;t++)IN2[t][i]=g[t];}}
static void rowHi(int y){for(int c=0;c<NC;c++){if(y<C[c].y||y>=C[c].y+C[c].ph)continue;for(int x=C[c].x;x<C[c].x+C[c].pw;x++){int i=y*LM+x;v3 p,n;if(!texel(c,x,y,LM,&p,&n))continue;VH[i]=1;rng r=seed(i+77);v3 a[NT],b[NT],v[NT];direct(p,n,64,&r,a,b,v);
  for(int t=0;t<NT;t++){DH[t][i]=a[t];FULL[t][i]=b[t];VIA[t][i]=lum(v[t]);}}}}
static void dilate(v3*m[NT],const uint8_t*val,int R,int it){
  uint8_t*a=malloc(R*R),*b=malloc(R*R);memcpy(a,val,R*R);
  while(it--){memcpy(b,a,R*R);for(int y=0;y<R;y++)for(int x=0;x<R;x++){int i=y*R+x;if(a[i])continue;int n=0;v3 s[NT]={{0}};
      for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){int X=x+k,Y=y+j;if(X<0||Y<0||X>=R||Y>=R)continue;int q=Y*R+X;if(a[q]){n++;for(int t=0;t<NT;t++)s[t]=add(s[t],m[t][q]);}}
      if(n){for(int t=0;t<NT;t++)m[t][i]=mul(s[t],1.f/n);b[i]=1;}}
    uint8_t*z=a;a=b;b=z;}
  free(a);free(b);}
static void save(const char*n,const void*d,size_t s){char f[256];snprintf(f,256,"raw/%s",n);FILE*h=fopen(f,"wb");fwrite(d,1,s,h);fclose(h);}
static uint8_t enc(float x,float R){return clampf(sqrtf(fmaxf(x,0)/R)*255+.5f,0,255);}

// ---- water loop: waves that repeat in space (2.25 m) and time, and the light they focus ----
#define FR 64
#define WN 128
#define CN 256
static const int KW[14][2]={{1,1},{2,-1},{-1,2},{2,2},{-3,1},{1,-3},{3,2},{-2,3},{4,-1},{-1,-4},{4,3},{-3,5},{6,-1},{2,6}};
static void waves(float x,float z,float t,float*sx,float*sz){*sx=*sz=0;for(int i=0;i<14;i++){float k=hypotf(KW[i][0],KW[i][1]),cy=roundf(1.9f*sqrtf(k)),a=2*PI*(KW[i][0]*x+KW[i][1]*z-cy*t+i*.37f),s=.034f*powf(k,-.55f)*cosf(a);*sx+=s*KW[i][0]/k;*sz+=s*KW[i][1]/k;}}
static uint8_t*WNRM,*CAUS;
static void frame(int f){
  float t=(float)f/FR,*c=calloc(CN*CN,4);int ox=(f&7)*WN,oy=(f>>3)*WN,qx=(f&7)*CN,qy=(f>>3)*CN;
  for(int j=0;j<WN;j++)for(int i=0;i<WN;i++){float a,b;waves((i+.5f)/WN,(j+.5f)/WN,t,&a,&b);uint8_t*o=WNRM+((oy+j)*WN*8+ox+i)*3;o[0]=clampf(a*2.5f+.5f,0,1)*255+.5f;o[1]=clampf(b*2.5f+.5f,0,1)*255+.5f;o[2]=128;}
  int P=1024;for(int j=0;j<P;j++)for(int i=0;i<P;i++){float x=(i+.5f)/P,z=(j+.5f)/P,a,b;waves(x,z,t,&a,&b);
    x=(x-a*.95f/2.25f)*CN-.5f;z=(z-b*.95f/2.25f)*CN-.5f;int X=floorf(x),Z=floorf(z);float u=x-X,v=z-Z;
    c[(Z&255)*CN+(X&255)]+=(1-u)*(1-v);c[(Z&255)*CN+((X+1)&255)]+=u*(1-v);c[((Z+1)&255)*CN+(X&255)]+=(1-u)*v;c[((Z+1)&255)*CN+((X+1)&255)]+=u*v;}
  for(int i=0;i<CN*CN;i++)CAUS[(qy+i/CN)*CN*8+qx+i%CN]=enc(c[i]*CN*CN/((float)P*P),6);
  free(c);}

// ---- what a mirror sees: a cube of the room from the middle ----
#define CB 1024
static const v3 EYE={0,1.35f,-1.5f};
static v3 view(v3 o,v3 d,int t,int dep){
  int under=o.y<W&&inPool(o);hit h=cast(o,d,1);v3 c;
  if(h.c==-1)return skyAt(SKYF,t,d);
  v3 p=mad(o,d,h.t);
  if(h.c==-2){float a,b;waves(p.x/2.25f,p.z/2.25f,0,&a,&b);v3 n=norm(V(-a,1,-b)),f,r;if(under)n=mul(n,-1);r=reflect3(d,n);if(!under&&r.y<.01f)r.y=.01f;
    float F=.02f+.98f*powf(1-clampf(-dot(n,d),0,1),5);if(!refract3(d,n,under?1.33f:1/1.33f,&f)||dep>2)return mul(S[t].zen,.2f);
    return add(mul(view(mad(p,h.n,-1e-3f),f,t,dep+1),1-F),mul(view(mad(p,h.n,1e-3f),norm(r),t,dep+1),F));}
  for(int k=0;k<4;k++)if((h.c==7||h.c==8)&&hypotf(p.y-LP[k].y,p.z-LP[k].z)<LR&&fabsf(p.x-LP[k].x)<.01f&&S[t].lamp>0){c=mul(LCOL,3);goto done;}
  c=had(albedo(h.c,h.u,h.v,p,1),look(DH[t],LM,h.c,h.u,h.v));
  mat m=material(h.c,p);if(m.gloss>0&&dep<1){float F=.035f+.6f*powf(1-clampf(-dot(h.n,d),0,1),5);c=add(c,mul(view(mad(p,h.n,2e-3f),reflect3(d,h.n),t,dep+2),F));}
done:if(under)c=had(c,V(expf(-h.t*.55f),expf(-h.t*.09f),expf(-h.t*.07f)));
  return c;}
static uint8_t*CUBE[NT];
static void cubeRow(int q){int f=q/CB,y=q%CB;for(int x=0;x<CB;x++){v3 s[NT]={{0}};rng r=seed(q*CB+x+9);
  for(int k=0;k<8;k++){float a=(x+rnd(&r))/CB*2-1,b=(y+rnd(&r))/CB*2-1;v3 d=f==0?V(1,-b,-a):f==1?V(-1,-b,a):f==2?V(a,1,b):f==3?V(a,-1,-b):f==4?V(a,-b,1):V(-a,-b,-1);d=norm(d);
    for(int t=0;t<NT;t++){v3 c=view(EYE,d,t,0);c.x=fminf(c.x,8);c.y=fminf(c.y,8);c.z=fminf(c.z,8);s[t]=add(s[t],c);}}
  for(int t=0;t<NT;t++){uint8_t*o=CUBE[t]+(((f/3)*CB+y)*CB*3+(f%3)*CB+x)*3;o[0]=enc(s[t].x/8,S[t].sky);o[1]=enc(s[t].y/8,S[t].sky);o[2]=enc(s[t].z/8,S[t].sky);}}}

// ---- light at points in the air, for the painted balls ----
#define PNX 10
#define PNY 5
#define PNZ 12
static const float PY[PNY]={-.6f,.2f,1,2,3.2f};static float PR[NT][PNZ*PNY*PNX*6*3];
static void probe(int i){int x=i%PNX,y=i/PNX%PNY,z=i/PNX/PNY;v3 p=V(-4.2f+8.4f*x/(PNX-1),PY[y],-6.7f+10.f*z/(PNZ-1));
  if(p.y<0&&!inPool(p))p.y=.05f;for(int k=0;k<2;k++){float a=p.x-COL[k][0],b=p.z-COL[k][1],l=hypotf(a,b);if(l<CR+.05f){p.x+=a/l*(CR+.05f-l);p.z+=b/l*(CR+.05f-l);}}
  if(p.x>B0.x-.02f&&p.x<B1.x+.02f&&p.y<B1.y+.02f&&p.z>B0.z-.02f&&p.z<B1.z+.02f)p.y=B1.y+.05f;
  rng r=seed(i+4242);static const v3 A[6]={{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1},{0,0,-1}};
  for(int k=0;k<6;k++){v3 g[NT],d[NT],a[NT],b[NT];gather(p,A[k],700,&r,g);direct(p,A[k],24,&r,d,a,b);for(int t=0;t<NT;t++){float*o=PR[t]+(i*6+k)*3;if(t<2)g[t]=fill(p,A[k],0,t);o[0]=g[t].x+d[t].x;o[1]=g[t].y+d[t].y;o[2]=g[t].z+d[t].z;}}}

// ---- mesh: x y z, nx ny nz, lightmap u v, tile u v, tint r g b, variation, grout, gloss ----
static FILE*MF;static int mv=0;
static void vert(int c,float u,float v,mat m){v3 p,n;at(C+c,u,v,&p,&n);float a,b;tileUV(c,u,v,p,&a,&b);
  fprintf(MF,"%s%.4g,%.4g,%.4g,%.4g,%.4g,%.4g,%.6g,%.6g,%.5g,%.5g,%.3g,%.3g,%.3g,%.3g,%d,%g",mv++?",\n":"",p.x,p.y,p.z,n.x,n.y,n.z,(C[c].x+2+u*DENS)/LM,(C[c].y+2+v*DENS)/LM,a/m.T/8,b/m.T/8,m.c.x,m.c.y,m.c.z,m.var,m.grout,m.gloss);}
static void tri(int c,const float*a,const float*b,const float*d,mat m){vert(c,a[0],a[1],m);vert(c,b[0],b[1],m);vert(c,d[0],d[1],m);}
static void rect(int c,float u0,float v0,float u1,float v1,mat m){float a[2]={u0,v0},b[2]={u1,v0},d[2]={u1,v1},e[2]={u0,v1};tri(c,a,b,d,m);tri(c,a,d,e,m);}
static int cmpf(const void*a,const void*b){float d=*(float*)a-*(float*)b;return d<0?-1:d>0;}
static void mesh(void){
  MF=fopen("raw/room.json","w");fprintf(MF,"[");
  for(int c=0;c<NC;c++){
    if(C[c].type){int n=C[c].type==1?96:40;for(int i=0;i<n;i++){v3 p,q;at(C+c,0,0,&p,&q);rect(c,C[c].w*i/n,0,C[c].w*(i+1)/n,C[c].h,material(c,V(p.x,1.5f,p.z)));}continue;}
    float cu[24],cv[24];int nu=0,nv=0;cu[nu++]=0;cu[nu++]=C[c].w;cv[nv++]=0;cv[nv++]=C[c].h;
    if(c==0){float u[]={-2.4f,-2.1f,2.1f,2.4f},v[]={-5.3f,-5,-.5f,-.2f};for(int i=0;i<4;i++){cu[nu++]=u[i]+4.5f;cv[nv++]=v[i]+7;}}
    if(c>=2&&c<=5){cv[nv++]=.15f;cv[nv++]=1.05f;cv[nv++]=1.2f;}
    if(c>=7&&c<=10)cv[nv++]=.85f;
    if(c==6){float u[]={-.6f,-.225f,.225f,.6f},v[]={-4.55f,-4.4f,-1.1f,-.95f};for(int i=0;i<4;i++){cu[nu++]=u[i]+2.1f;cv[nv++]=v[i]+5;}}
    // each opening gets a square cell; the strip between square and circle is a ring
    float ho[5][3];int nh=0;for(int i=0;i<5;i++)if((c==1&&i==0)||(c==4&&i==1)||(c==3&&i>1)){float a,b;v3 o=C[c].o;two(OP[i].ax,o,&a,&b);
      if(c==3){ho[nh][0]=OP[i].b-o.z;ho[nh][1]=OP[i].a;}else{ho[nh][0]=OP[i].a-a;ho[nh][1]=OP[i].b-b;}ho[nh][2]=OP[i].r;
      float e=OP[i].r+.05f;cu[nu++]=ho[nh][0]-e;cu[nu++]=ho[nh][0]+e;cv[nv++]=ho[nh][1]-e;cv[nv++]=ho[nh][1]+e;nh++;}
    qsort(cu,nu,4,cmpf);qsort(cv,nv,4,cmpf);
    for(int j=0;j+1<nv;j++)for(int i=0;i+1<nu;i++){if(cu[i+1]-cu[i]<1e-4f||cv[j+1]-cv[j]<1e-4f)continue;float u=(cu[i]+cu[i+1])/2,v=(cv[j]+cv[j+1])/2;v3 p,n;at(C+c,u,v,&p,&n);if(c==0&&inPool(p))continue;
      int k;for(k=0;k<nh;k++)if(fabsf(u-ho[k][0])<ho[k][2]+.05f&&fabsf(v-ho[k][1])<ho[k][2]+.05f)break;
      if(k==nh){rect(c,cu[i],cv[j],cu[i+1],cv[j+1],material(c,p));continue;}
      // ring, clipped to this cell row so the colour bands line up
      float r=ho[k][2],e=r+.05f,lo=cv[j]-ho[k][1],hi=cv[j+1]-ho[k][1];mat m=material(c,p);int st=24;
      for(int q=0;q<st;q++){float y0=lo+(hi-lo)*q/st,y1=lo+(hi-lo)*(q+1)/st;y0=-0.f+y0;
        // cosine spacing keeps the curve smooth near top and bottom
        float th0=-cosf(PI*q/st),th1=-cosf(PI*(q+1)/st);y0=lo+(hi-lo)*(th0+1)/2;y1=lo+(hi-lo)*(th1+1)/2;
        float x0=fabsf(y0)<r?sqrtf(r*r-y0*y0):0,x1=fabsf(y1)<r?sqrtf(r*r-y1*y1):0;
        for(int s=-1;s<2;s+=2){float a[2]={ho[k][0]+s*e,ho[k][1]+y0},b[2]={ho[k][0]+s*x0,ho[k][1]+y0},d[2]={ho[k][0]+s*x1,ho[k][1]+y1},f[2]={ho[k][0]+s*e,ho[k][1]+y1};tri(c,a,b,d,m);tri(c,a,d,f,m);}}}
  }
  mat e={LCOL,1,-1,0,0};for(int k=0;k<4;k++){int c=LP[k].x<0?7:8;for(int i=0;i<32;i++){float a[2]={LP[k].z+5,LP[k].y+1},b[2]={a[0]+LR*cosf(2*PI*i/32),a[1]+LR*sinf(2*PI*i/32)},d[2]={a[0]+LR*cosf(2*PI*(i+1)/32),a[1]+LR*sinf(2*PI*(i+1)/32)};v3 sv=C[c].o;C[c].o.x+=LP[k].x<0?.006f:-.006f;tri(c,a,b,d,e);C[c].o=sv;}}
  fprintf(MF,"]");fclose(MF);fprintf(stderr,"mesh %d vertices\n",mv);}

int main(int argc,char**argv){
  int q=argc>1?atoi(argv[1]):256;charts();lights();
  for(int y=0;y<TN;y++)for(int x=0;x<TN;x++){float a=fabsf((x+.5f)/128-floorf((x+.5f)/128)-.5f),b=fabsf((y+.5f)/128-floorf((y+.5f)/128)-.5f),g=fmaxf(a,b);uint8_t*o=TILE+(y*TN+x)*3;o[0]=sstep(.474f,.482f,g)*255;o[1]=hash2(x/128+50,y/128)*255;o[2]=sstep(.484f,.492f,g)*255;}
  save("tile",TILE,sizeof TILE);mesh();
  for(int t=0;t<NT;t++){SKYG[t]=malloc(SW*SH*12);SKYF[t]=malloc(FW*FH*12);DL[t]=calloc(LO*LO,12);IL[t]=calloc(LO*LO,12);IN2[t]=calloc(LO*LO,12);DH[t]=calloc(LM*LM,12);FULL[t]=calloc(LM*LM,12);VIA[t]=calloc(LM*LM,4);CUBE[t]=malloc(CB*CB*18);}
  VL=calloc(LO*LO,1);VH=calloc(LM*LM,1);
  pfor(SH,skyRow);pfor(FH,skyRowF);for(int t=0;t<NT;t++){uint8_t*o=malloc(FW*FH*3);for(int i=0;i<FW*FH;i++){o[i*3]=enc(SKYF[t][i].x,S[t].sky);o[i*3+1]=enc(SKYF[t][i].y,S[t].sky);o[i*3+2]=enc(SKYF[t][i].z,S[t].sky);}char n[16];sprintf(n,"sky%d",t);save(n,o,FW*FH*3);
    // small smooth copy of the sky without the sun, for reflections in the sea and the colour of the haze
    for(int y=0;y<256;y++)for(int x=0;x<512;x++){v3 a=V(0,0,0);int yy=y<128?y:127;for(int j=0;j<4;j++)for(int i=0;i<4;i++)a=add(a,SKYG[t][(yy*4+j)*SW+x*4+i]);uint8_t*q=o+(y*512+x)*3;float R=S[t].sky/4*16;q[0]=enc(a.x,R);q[1]=enc(a.y,R);q[2]=enc(a.z,R);}
    sprintf(n,"soft%d",t);save(n,o,512*256*3);free(o);}
  WNRM=malloc(WN*WN*64*3);CAUS=malloc(CN*CN*64);pfor(FR,frame);SEA=malloc(SN*SN*64*3);seaInit();pfor(SF,seaFrame);save("sea",SEA,SN*SN*64*3);save("waves",WNRM,WN*WN*64*3);save("caustics",CAUS,CN*CN*64);
  fprintf(stderr,"sky and water done\n");
  pfor(LO,rowLoD);dilate(DL,VL,LO,3);
  for(int b=0;b<5;b++){JR=b;SPP=b==4?q*4:q/2;pfor(LO,rowLoG);
    if(b==4)for(int k=0;k<2;k++)for(int t=0;t<NT;t++){v3*s=malloc(LO*LO*12);memcpy(s,IN2[t],LO*LO*12); // soften leftover grain
      for(int c=0;c<NC;c++){int z=LM/LO,x0=C[c].x/z,x1=(C[c].x+C[c].pw-1)/z,y0=C[c].y/z,y1=(C[c].y+C[c].ph-1)/z;for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){if(!VL[y*LO+x])continue;v3 a=V(0,0,0);float w=0;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int X=x+i,Y=y+j;if(X<x0||X>x1||Y<y0||Y>y1||!VL[Y*LO+X])continue;float g=(i?1:2)*(j?1:2);a=mad(a,s[Y*LO+X],g);w+=g;}IN2[t][y*LO+x]=mul(a,1/w);}}free(s);}
    dilate(IN2,VL,LO,3);for(int t=0;t<NT;t++)memcpy(IL[t],IN2[t],LO*LO*12);fprintf(stderr,"bounce %d done\n",b+1);}
  pfor(LM,rowHi);
  for(int c=0;c<NC;c++)for(int y=C[c].y;y<C[c].y+C[c].ph;y++)for(int x=C[c].x;x<C[c].x+C[c].pw;x++){int i=y*LM+x;float u=(x+.5f-C[c].x-2)/DENS,v=(y+.5f-C[c].y-2)/DENS;
    for(int t=0;t<NT;t++){if(t<2){v3 p,n;texel(c,x,y,LM,&p,&n);DH[t][i]=add(DH[t][i],fill(p,n,c,t));}else DH[t][i]=add(DH[t][i],look(IL[t],LO,c,u,v));float l=lum(DH[t][i])+1e-5f;FULL[t][i]=V(VIA[t][i]/l,lum(FULL[t][i])/l,0);}}
  dilate(DH,VH,LM,6);dilate(FULL,VH,LM,6);
  uint8_t*o=malloc(LM*LM*3);for(int t=0;t<NT;t++){char n[16];float R=S[t].range;
    for(int i=0;i<LM*LM;i++){o[i*3]=enc(DH[t][i].x,R);o[i*3+1]=enc(DH[t][i].y,R);o[i*3+2]=enc(DH[t][i].z,R);}sprintf(n,"light%d",t);save(n,o,LM*LM*3);
    for(int i=0;i<LM*LM;i++){o[i*3]=clampf(FULL[t][i].x,0,1)*255;o[i*3+1]=clampf(FULL[t][i].y,0,1)*255;o[i*3+2]=0;}sprintf(n,"share%d",t);save(n,o,LM*LM*3);}
  fprintf(stderr,"lightmaps done\n");
  pfor(CB*6,cubeRow);for(int t=0;t<NT;t++){char n[16];sprintf(n,"cube%d",t);save(n,CUBE[t],CB*CB*18);}
  pfor(PNX*PNY*PNZ,probe);FILE*f=fopen("raw/probes.json","w");fprintf(f,"[");for(int t=0;t<NT;t++){fprintf(f,"%s[",t?",\n":"");for(int i=0;i<PNX*PNY*PNZ*18;i++)fprintf(f,"%s%.3g",i?",":"",PR[t][i]);fprintf(f,"]");}fprintf(f,"]");fclose(f);
  return 0;}
