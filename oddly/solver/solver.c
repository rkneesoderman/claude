// A small 3D material point solver (MLS-MPM) plus a surface mesher.
// One material model covers paint, honey, clay, jelly and sand:
//   pressure from volume change, and a shear stress that builds up elastically,
//   relaxes over time `tau` (viscosity = G * tau) and is capped by a yield limit.
// Units: 1 = one grid cell. Stresses are divided by density.
#include <wasm_simd128.h>
typedef unsigned u32;
#define NX 64
#define NY 56
#define NZ 64
#ifdef SAND
#define MAXP 62000
#else
#define MAXP 26000
#endif
#define EX __attribute__((visibility("default")))
typedef v128_t V;
#define ADD wasm_f32x4_add
#define SUB wasm_f32x4_sub
#define MUL wasm_f32x4_mul
#define SPL wasm_f32x4_splat
typedef struct { V x, v, c0, c1, c2; float s[6], J, t;
#ifdef SAND
  V r, a, b; // where this grain sat in the block (for its colour), and where it was at two recent moments (for the fine texture)
#endif
} P;   // s: xx yy zz xy xz yz
static P ps[MAXP], tmp[MAXP];
static V grid[NX*NY*NZ];
static u32 cnt[NX*NY*NZ/8+1];
static int n = 0;
static int lo[3], hi[3];

// material
static float K=22000,G=6000,tau=.05f,yield0=1e9f,fric=0,tens=.01f,grav=200,rho0=5;
// pedestal: half size, top height. Goo slides off its edges.
static float drag=0; EX void damping(float d){drag=d;}
static float ped=20, top=14, slip=0;
// press plate: disc
static float plY=1e9f, plV=0, plR=0, plF=0;
#ifdef SAND
// Kinetic sand: grains cling together until they are sheared too far, then let go (t goes from 0, packed, to 1, loose) and
// only friction is left, so it breaks, pours and piles up. Squeezing packs it again.
// Blades are thin upright walls across z: count, first x, spacing, lower edge, half thickness, sideways and downward speed.
static float still=0,relief=0,slack=0,brit=8,resid=.1f,packP=1500,packT=.15f;
EX void grains(float b,float re,float pp,float pt,float rl,float st,float sl){slack=sl;brit=b;resid=re;packP=pp;packT=pt;relief=rl;still=st;}
static float plX=0,plZ=0,kx=0,kgap=1,ky=1e9f,kw=1,kvx=0,kvy=0; static int kn=0;
EX void plateAt(float x,float z){plX=x;plZ=z;}
EX void blades(int c,float x,float gap,float y,float w,float vx,float vy){kn=c;kx=x;kgap=gap;ky=y;kw=w;kvx=vx;kvy=vy;}
static inline float bladeD(float x){ float d=1e9f; for(int i=0;i<kn;i++){float e=x-kx-i*kgap;if(__builtin_fabsf(e)<__builtin_fabsf(d))d=e;} return d; }
#define PCX (cx+plX)
#define PCZ (cz+plZ)
#else
#define PCX cx
#define PCZ cz
#endif
// ball
static float bx=0,by=0,bz=0,br=0,bvx=0,bvy=0,bvz=0;
static u32 seed=12345;
static float rnd(void){ seed^=seed<<13; seed^=seed>>17; seed^=seed<<5; return (seed&0xffffff)/16777216.f; }
static inline float fsqrt(float x){ return __builtin_sqrtf(x); }
static inline float mn(float a,float b){return a<b?a:b;} static inline float mx(float a,float b){return a>b?a:b;}

EX void material(float k,float g,float ta,float y,float f,float te,float gr,float sl){K=k;G=g;tau=ta;yield0=y;fric=f;tens=te;grav=gr;slip=sl;}
EX void pedestal(float h,float t){ped=h;top=t;}
EX void plate(float y,float v,float r){plY=y;plV=v;plR=r;}
EX void ball(float x,float y,float z,float r,float vx,float vy,float vz){bx=x;by=y;bz=z;br=r;bvx=vx;bvy=vy;bvz=vz;}
EX float plateForce(void){float f=plF;plF=0;return f;}
EX int count(void){return n;}
EX void clear(void){n=0;}
EX int full(void){return n>MAXP-3600;}

// shape 0: box, 1: ellipsoid, 2: upright cylinder, 3: ring. Half sizes hx,hy,hz.
EX int add(int shape,float x,float y,float z,float hx,float hy,float hz,float vy,float t){
  float d=.585f; // rho0^(-1/3)
  int a=0;
  for(float k=-hz+d*.5f;k<hz;k+=d)for(float j=-hy+d*.5f;j<hy;j+=d)for(float i=-hx+d*.5f;i<hx;i+=d){
    if(n>=MAXP)return a;
    float u=i/hx,v=j/hy,w=k/hz;
    if(shape==1&&u*u+v*v+w*w>1)continue;
    if(shape==2&&u*u+w*w>1)continue;
    if(shape==3&&(u*u+w*w>1||u*u+w*w<.3f))continue;
    if(shape==0){ // rounded edges
      float r=.5f,qx=mx(__builtin_fabsf(i)-hx+r,0),qy=mx(__builtin_fabsf(j)-hy+r,0),qz=mx(__builtin_fabsf(k)-hz+r,0);
      if(qx*qx+qy*qy+qz*qz>r*r)continue; }
    P*p=ps+n++; float q=d*.35f;
    p->x=wasm_f32x4_make(x+i+(rnd()-.5f)*q,y+j+(rnd()-.5f)*q,z+k+(rnd()-.5f)*q,0);
    p->v=wasm_f32x4_make(0,vy,0,0); p->c0=p->c1=p->c2=SPL(0);
    for(int m=0;m<6;m++)p->s[m]=0; p->J=1;p->t=t; a++;
#ifdef SAND
    p->r=wasm_f32x4_make(i,j,k,0); p->a=p->b=p->x;
    { float w=grav*(hy-j); p->J=1-w/(3*K); p->s[0]=p->s[2]=w/3; p->s[1]=-2*w/3; } // already carrying its own weight, so a new block does not sag like jelly
#endif
  } return a;
}

static inline void weights(float f,float*w){ w[0]=.5f*(1.5f-f)*(1.5f-f); w[1]=.75f-(f-1)*(f-1); w[2]=.5f*(f-.5f)*(f-.5f); }

// keep neighbours in space close in memory
EX void sortP(void){
  const int cx=NX/2,cy=NY/2,cz=NZ/2,m=cx*cy*cz;
  __builtin_memset(cnt,0,(m+1)*4);
  #define KEY(p) (((int)wasm_f32x4_extract_lane((p).x,2)>>1)*cy*cx+((int)wasm_f32x4_extract_lane((p).x,1)>>1)*cx+((int)wasm_f32x4_extract_lane((p).x,0)>>1))
  for(int i=0;i<n;i++)cnt[KEY(ps[i])+1]++;
  for(int i=0;i<m;i++)cnt[i+1]+=cnt[i];
  for(int i=0;i<n;i++)tmp[cnt[KEY(ps[i])]++]=ps[i];
  __builtin_memcpy(ps,tmp,n*sizeof(P));
}

EX void step(float dt){
  if(!n)return;
  // bounds of touched nodes
  V a=ps[0].x,b=a; for(int i=1;i<n;i++){a=wasm_f32x4_min(a,ps[i].x);b=wasm_f32x4_max(b,ps[i].x);}
  float A[4],B[4]; wasm_v128_store(A,a);wasm_v128_store(B,b);
  for(int k=0;k<3;k++){lo[k]=(int)(A[k]-.5f);hi[k]=(int)(B[k]-.5f)+3;}
  for(int z=lo[2];z<hi[2];z++)for(int y=lo[1];y<hi[1];y++)__builtin_memset(grid+(z*NY+y)*NX+lo[0],0,(hi[0]-lo[0])*16);
  // particles -> grid
  for(int i=0;i<n;i++){ P*p=ps+i;
    float X[4]; wasm_v128_store(X,p->x);
    int ix=(int)(X[0]-.5f),iy=(int)(X[1]-.5f),iz=(int)(X[2]-.5f);
    float fx=X[0]-ix,fy=X[1]-iy,fz=X[2]-iz,wx[3],wy[3],wz[3]; weights(fx,wx);weights(fy,wy);weights(fz,wz);
    float pr=K*(1-p->J), q=-4*dt*p->J, *s=p->s;
    V q0=ADD(p->c0,wasm_f32x4_make(q*(s[0]-pr),q*s[3],q*s[4],0));
    V q1=ADD(p->c1,wasm_f32x4_make(q*s[3],q*(s[1]-pr),q*s[5],0));
    V q2=ADD(p->c2,wasm_f32x4_make(q*s[4],q*s[5],q*(s[2]-pr),0));
    V base=wasm_f32x4_replace_lane(p->v,3,1);
    base=SUB(base,ADD(ADD(MUL(q0,SPL(fx)),MUL(q1,SPL(fy))),MUL(q2,SPL(fz))));
    for(int c=0;c<3;c++){ V bz_=ADD(base,MUL(q2,SPL(c)));
      for(int j=0;j<3;j++){ V by_=ADD(bz_,MUL(q1,SPL(j))); float w=wz[c]*wy[j]; V*g=grid+((iz+c)*NY+iy+j)*NX+ix;
        g[0]=ADD(g[0],MUL(by_,SPL(w*wx[0]))); by_=ADD(by_,q0);
        g[1]=ADD(g[1],MUL(by_,SPL(w*wx[1]))); by_=ADD(by_,q0);
        g[2]=ADD(g[2],MUL(by_,SPL(w*wx[2]))); }}
  }
  // grid: gravity and things to bump into
  float cx=NX*.5f,cz=NZ*.5f;
  for(int z=lo[2];z<hi[2];z++)for(int y=lo[1];y<hi[1];y++){ V*g=grid+(z*NY+y)*NX;
    for(int x=lo[0];x<hi[0];x++){ float m=wasm_f32x4_extract_lane(g[x],3); if(m<=0)continue;
      float v[4]; wasm_v128_store(v,MUL(g[x],SPL(1/m))); v[1]-=grav*dt; {float q=1/(1+drag*dt);v[0]*=q;v[1]*=q;v[2]*=q;}
#ifdef SAND
      if(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]<still*still)v[0]=v[1]=v[2]=0; // static friction: a nudge too small to matter moves nothing
#endif
      float dx=x-cx,dz=z-cz;
      if(y<=top&&__builtin_fabsf(dx)<=ped&&__builtin_fabsf(dz)<=ped){
        if(y>top-2){ v[0]*=slip;v[2]*=slip; if(v[1]<0)v[1]=0; } else v[0]=v[1]=v[2]=0; }
      #ifdef SAND
      if(kn&&y>ky-.4f){ float d=bladeD(x); if(__builtin_fabsf(d)<kw+.5f){ float o=(kw+.5f-__builtin_fabsf(d))*14; if(d>=0){if(v[0]<kvx+o)v[0]=kvx+o;}else if(v[0]>kvx-o)v[0]=kvx-o; v[1]+=(kvy-v[1])*.02f; v[2]*=.9f; } }
#endif
      if(y>=plY&&(x-PCX)*(x-PCX)+(z-PCZ)*(z-PCZ)<plR*plR){ if(v[1]>plV){plF+=m*(v[1]-plV);v[1]=plV;} v[0]*=.6f;v[2]*=.6f; }
      if(br>0){ float ex=x-bx,ey=y-by,ez=z-bz,d2=ex*ex+ey*ey+ez*ez; if(d2<br*br){
        float il=1/fsqrt(d2+1e-6f);ex*=il;ey*=il;ez*=il;
        float rx=v[0]-bvx,ry=v[1]-bvy,rz=v[2]-bvz,vn=rx*ex+ry*ey+rz*ez; if(vn<0){rx-=vn*ex;ry-=vn*ey;rz-=vn*ez;}
        v[0]=bvx+rx*.35f;v[1]=bvy+ry*.35f;v[2]=bvz+rz*.35f; }}
      if(x<3&&v[0]<0)v[0]=0; if(x>NX-4&&v[0]>0)v[0]=0; if(z<3&&v[2]<0)v[2]=0; if(z>NZ-4&&v[2]>0)v[2]=0; if(y>NY-4&&v[1]>0)v[1]=0;
      v[3]=m; g[x]=wasm_v128_load(v);
  }}
  // grid -> particles
  float damp=1/(1+dt/tau), lim=.85f/dt;
  V lo4=wasm_f32x4_make(2.6f,1,2.6f,0),hi4=wasm_f32x4_make(NX-3.6f,NY-3.6f,NZ-3.6f,0);
  for(int i=0;i<n;i++){ P*p=ps+i;
    float X[4]; wasm_v128_store(X,p->x);
    int ix=(int)(X[0]-.5f),iy=(int)(X[1]-.5f),iz=(int)(X[2]-.5f);
    float fx=X[0]-ix,fy=X[1]-iy,fz=X[2]-iz,wx[3],wy[3],wz[3]; weights(fx,wx);weights(fy,wy);weights(fz,wz);
    V v=SPL(0),c0=v,c1=v,c2=v;
    for(int c=0;c<3;c++){ V vz=SPL(0);
      for(int j=0;j<3;j++){ V*g=grid+((iz+c)*NY+iy+j)*NX+ix;
        V a0=MUL(g[0],SPL(wx[0])),a1=MUL(g[1],SPL(wx[1])),a2=MUL(g[2],SPL(wx[2]));
        V r=ADD(ADD(a0,a1),a2), w=SPL(wy[j]*wz[c]);
        c0=ADD(c0,MUL(w,ADD(ADD(MUL(a0,SPL(-fx)),MUL(a1,SPL(1-fx))),MUL(a2,SPL(2-fx)))));
        r=MUL(r,w); vz=ADD(vz,r); c1=ADD(c1,MUL(r,SPL(j-fy))); }
      v=ADD(v,vz); c2=ADD(c2,MUL(vz,SPL(c-fz))); }
    float rho=wasm_f32x4_extract_lane(v,3); V four=wasm_f32x4_make(4,4,4,0);
    v=wasm_f32x4_max(wasm_f32x4_min(v,SPL(lim)),SPL(-lim));
    v=wasm_f32x4_replace_lane(v,3,0); p->v=v; p->c0=c0=MUL(c0,four);p->c1=c1=MUL(c1,four);p->c2=c2=MUL(c2,four);
    float a[4],b[4],c[4]; wasm_v128_store(a,c0);wasm_v128_store(b,c1);wasm_v128_store(c,c2);
    // c0 = d v / d x and so on
    float tr=a[0]+b[1]+c[2];
    float J=p->J*(1+dt*tr);
    if(rho>rho0)J+=(rho0/rho-J)*.03f;
#ifdef SAND
    else if(J<1&&rho<rho0*.85f)J+=(1-J)*relief;

#endif
    J=J<.55f?.55f:J>1+tens?1+tens:J;
#ifdef SAND
    if(J>1+tens*(1-p->t))J=1+tens*(1-p->t); // loose sand cannot be pulled
#endif
    p->J=J;
    float *s=p->s, g2=2*G*dt, t3=tr/3;
    float dxy=.5f*(a[1]+b[0]),dxz=.5f*(a[2]+c[0]),dyz=.5f*(b[2]+c[1]);
    float wxy=.5f*(b[0]-a[1])*dt,wxz=.5f*(c[0]-a[2])*dt,wyz=.5f*(c[1]-b[2])*dt; // spin
    float sx=s[0],sy=s[1],sz=s[2],xy=s[3],xz=s[4],yz=s[5];
    float n0=sx+2*(wxy*xy+wxz*xz)+g2*(a[0]-t3);
    float n1=sy+2*(-wxy*xy+wyz*yz)+g2*(b[1]-t3);
    float n2=sz+2*(-wxz*xz-wyz*yz)+g2*(c[2]-t3);
    float n3=xy+wxy*(sy-sx)+wxz*yz+wyz*xz+g2*dxy;
    float n4=xz+wxz*(sz-sx)+wxy*yz-wyz*xy+g2*dxz;
    float n5=yz+wyz*(sz-sy)-wxy*xz-wxz*xy+g2*dyz;
    float len=fsqrt(n0*n0+n1*n1+n2*n2+2*(n3*n3+n4*n4+n5*n5))+1e-9f;
    float cap=yield0+fric*mx(K*(1-J),0), k=damp*(len>cap?cap/len:1);
#ifdef SAND
    { float P=mx(K*(1-J),0),d=p->t; cap=yield0*(1-(1-resid)*d)+fric*P; k=1; if(len>cap){k=cap/len; float o=(len-cap)/(2*G)-slack*dt; if(o>0)d+=o*brit;} if(P>packP)d-=dt/packT; p->t=d<0?0:d>1?1:d; p->r=wasm_f32x4_replace_lane(p->r,3,rho); }
#endif
    s[0]=n0*k;s[1]=n1*k;s[2]=n2*k;s[3]=n3*k;s[4]=n4*k;s[5]=n5*k;
    V x=ADD(p->x,MUL(v,SPL(dt)));
    p->x=wasm_f32x4_min(wasm_f32x4_max(x,lo4),hi4);
    // a node sits up to a cell away, so also hold the plate line exactly
    float y=wasm_f32x4_extract_lane(p->x,1),px=wasm_f32x4_extract_lane(p->x,0)-PCX,pz=wasm_f32x4_extract_lane(p->x,2)-PCZ;
    if(y>plY-.35f&&y<plY+3&&px*px+pz*pz<plR*plR&&plY-.35f>top)p->x=wasm_f32x4_replace_lane(p->x,1,plY-.35f);
#ifdef SAND
    if(kn&&y>ky){float q=wasm_f32x4_extract_lane(p->x,0),d=bladeD(q),w=kw*.8f;if(__builtin_fabsf(d)<w)p->x=wasm_f32x4_replace_lane(p->x,0,q-d+(d>=0?w:-w));}
#endif
  }
  #ifdef SAND
  // last resort: drop a grain whose numbers went bad (tested on the bits, as fast maths ignores NaN)
  for(int i=0;i<n;){ v128_t q=wasm_v128_and(wasm_v128_or(wasm_i32x4_ge(wasm_v128_and(ps[i].x,wasm_i32x4_splat(0x7fffffff)),wasm_i32x4_splat(0x42a00000)),wasm_i32x4_ge(wasm_v128_and(ps[i].v,wasm_i32x4_splat(0x7fffffff)),wasm_i32x4_splat(0x47000000))),wasm_i32x4_make(-1,-1,-1,0)); if(wasm_v128_any_true(q))ps[i]=ps[--n];else i++; }
#endif
  for(int i=0;i<n;)if(wasm_f32x4_extract_lane(ps[i].x,1)<2.5f)ps[i]=ps[--n];else i++;
}


// ---- liquids: incompressible, with implicit viscosity ----
// Nothing here can store energy like a spring, so paint never bounces or wobbles,
// and it stays stable at one or two steps a frame however thick it is.
// Speeds live on cell faces: U[0] on x faces, U[1] on y faces, U[2] on z faces.
#define NC (NX*NY*NZ)
static float U[3][NC],WT[3][NC],BB[3][NC],DG[3][NC],phi[NC],rhs[NC],den[NC],pd[NC]; static unsigned char ty[NC]; static int act[3][NC/2],nact[3],fl[NC/2],nfl;
static const int SS[3]={1,NX,NX*NY};
static inline int solidCell(int x,int y,int z){ return y<(int)top&&x>=NX/2-(int)ped&&x<NX/2+(int)ped&&z>=NZ/2-(int)ped&&z<NZ/2+(int)ped; }
EX void flow(float dt,float nu,float free_){
  if(!n)return; V a=ps[0].x,b=a; for(int i=1;i<n;i++){a=wasm_f32x4_min(a,ps[i].x);b=wasm_f32x4_max(b,ps[i].x);}
  float A[4],B[4];wasm_v128_store(A,a);wasm_v128_store(B,b);int l[3],h[3],M[3]={NX,NY,NZ};
  for(int k=0;k<3;k++){l[k]=(int)A[k]-2;h[k]=(int)B[k]+4;if(l[k]<1)l[k]=1;if(h[k]>M[k]-1)h[k]=M[k]-1;}
  #define ROWS for(int z=l[2]-1;z<=h[2];z++)for(int y=l[1]-1;y<=h[1];y++)
  int len=h[0]-l[0]+2;
  ROWS{int o=(z*NY+y)*NX+l[0]-1;for(int c=0;c<3;c++){__builtin_memset(U[c]+o,0,len*4);__builtin_memset(WT[c]+o,0,len*4);}__builtin_memset(den+o,0,len*4);__builtin_memset(ty+o,0,len);}
  // particles -> faces
  for(int i=0;i<n;i++){P*p=ps+i;float X[4],v[4],C[3][4];wasm_v128_store(X,p->x);wasm_v128_store(v,p->v);wasm_v128_store(C[0],p->c0);wasm_v128_store(C[1],p->c1);wasm_v128_store(C[2],p->c2);
    ty[((int)X[2]*NY+(int)X[1])*NX+(int)X[0]]=1;
    for(int c=0;c<4;c++){ float q[3]={X[0]-(c==0?0:.5f),X[1]-(c==1?0:.5f),X[2]-(c==2?0:.5f)}; int g[3]={(int)q[0],(int)q[1],(int)q[2]}; float f[3]={q[0]-g[0],q[1]-g[1],q[2]-g[2]};
      int o=(g[2]*NY+g[1])*NX+g[0]; float w00=(1-f[1])*(1-f[2]),w10=f[1]*(1-f[2]),w01=(1-f[1])*f[2],w11=f[1]*f[2],x0=1-f[0],x1=f[0];
      if(c==3){ den[o]+=w00*x0;den[o+1]+=w00*x1;den[o+NX]+=w10*x0;den[o+NX+1]+=w10*x1;o+=NX*NY;den[o]+=w01*x0;den[o+1]+=w01*x1;den[o+NX]+=w11*x0;den[o+NX+1]+=w11*x1; continue; }
      float cx=C[0][c],cy=C[1][c],cz=C[2][c],e=v[c]-cx*f[0]-cy*f[1]-cz*f[2]; float*u=U[c]+o,*w=WT[c]+o;
      #define PUT(d,W,E) {float t0=(W)*x0,t1=(W)*x1;u[d]+=t0*(E);u[d+1]+=t1*((E)+cx);w[d]+=t0;w[d+1]+=t1;}
      PUT(0,w00,e) PUT(NX,w10,e+cy) PUT(NX*NY,w01,e+cz) PUT(NX*NY+NX,w11,e+cy+cz)
  }}
  // cell types: 0 air, 1 paint, 2 stone, 3 steel ball
  float bs[3]={bvx,bvy,bvz};
  ROWS for(int x=l[0]-1;x<=h[0];x++){int o=(z*NY+y)*NX+x;if(solidCell(x,y,z))ty[o]=2;else if(br>0){float dx=x+.5f-bx,dy=y+.5f-by,dz=z+.5f-bz;if(dx*dx+dy*dy+dz*dz<(br-.3f)*(br-.3f))ty[o]=3;}}
  // close pinholes
  nfl=0; for(int z=l[2];z<h[2];z++)for(int y=l[1];y<h[1];y++)for(int x=l[0];x<h[0];x++){int o=(z*NY+y)*NX+x;if(!ty[o]){int c=(ty[o-1]==1)+(ty[o+1]==1)+(ty[o-NX]==1)+(ty[o+NX]==1)+(ty[o-NX*NY]==1)+(ty[o+NX*NY]==1);if(c>=5)ty[o]=4;}if((ty[o]==1||ty[o]==4)&&nfl<NC/2)fl[nfl++]=o;}
  for(int i=0;i<nfl;i++)ty[fl[i]]=1;
  // speeds, gravity, contact with solids
  for(int c=0;c<3;c++){ nact[c]=0; int S=SS[c]; float gv=c==1?-grav*dt:0;
    for(int z=l[2];z<h[2];z++)for(int y=l[1];y<h[1];y++)for(int x=l[0];x<h[0];x++){int o=(z*NY+y)*NX+x;float w=WT[c][o];int t0=ty[o-S],t1=ty[o];
      if(t0>1||t1>1){ int both=t0>1&&t1>1; int m=t0==3||t1==3; if(m)U[c][o]=bs[c],WT[c][o]=-1; else if(!both||!free_||w<=0)U[c][o]=0,WT[c][o]=w>0?-1:both&&!free_?-1:0; else {U[c][o]=U[c][o]/w;if(nact[c]<NC/2)act[c][nact[c]++]=o;} if(!both)WT[c][o]=-1; continue; }
      if(w>1e-6f){U[c][o]=U[c][o]/w+gv;if(nact[c]<NC/2)act[c][nact[c]++]=o;}else {U[c][o]=0;WT[c][o]=0;} }}
  // thickness: each face drags on its neighbours (solved backwards in time, so any strength is stable)
  float k=nu*dt; if(k>1e-3f){ int its=k<.3f?4:k<2?9:k<20?20:34; float om=k<.3f?1:k<2?1.25f:k<20?1.55f:1.78f;
    for(int c=0;c<3;c++){ float*u=U[c],*w=WT[c],*bb=BB[c],*dg=DG[c]; int*q=act[c],m=nact[c];
      for(int i=0;i<m;i++){int o=q[i];bb[o]=u[o];int e=(w[o-1]!=0)+(w[o+1]!=0)+(w[o-NX]!=0)+(w[o+NX]!=0)+(w[o-NX*NY]!=0)+(w[o+NX*NY]!=0);dg[o]=1/(1+k*e);}
      for(int it=0;it<its;it++){ if(it&1)for(int i=m-1;i>=0;i--){int o=q[i];float s=u[o-1]+u[o+1]+u[o-NX]+u[o+NX]+u[o-NX*NY]+u[o+NX*NY];u[o]+=om*((bb[o]+k*s)*dg[o]-u[o]);}
        else for(int i=0;i<m;i++){int o=q[i];float s=u[o-1]+u[o+1]+u[o-NX]+u[o+NX]+u[o-NX*NY]+u[o+NX*NY];u[o]+=om*((bb[o]+k*s)*dg[o]-u[o]);} } } }
  // pressure: make the flow keep its volume; crowded cells may expand a little
  static float old[NC]; for(int i=0;i<nfl;i++)old[fl[i]]=phi[fl[i]]; ROWS __builtin_memset(phi+(z*NY+y)*NX+l[0]-1,0,len*4);
  for(int i=0;i<nfl;i++){int o=fl[i];float d=0;int e=0;for(int c=0;c<3;c++){d+=U[c][o+SS[c]]-U[c][o];e+=(ty[o-SS[c]]<2)+(ty[o+SS[c]]<2);}
    float ex=den[o]/rho0-1; ex=ex<0?0:ex>.6f?.6f:ex; d-=ex*.18f/dt; rhs[o]=-d; pd[o]=e?1.f/e:0; phi[o]=old[o]*.9f; }
  for(int it=0;it<32;it++){ int r=it&1; for(int j=0;j<nfl;j++){int o=fl[r?nfl-1-j:j];float s=phi[o-1]+phi[o+1]+phi[o-NX]+phi[o+NX]+phi[o-NX*NY]+phi[o+NX*NY];phi[o]+=1.72f*((rhs[o]+s)*pd[o]-phi[o]);} }
  for(int c=0;c<3;c++){int S=SS[c];for(int i=0;i<nact[c];i++){int o=act[c][i];int t0=ty[o-S],t1=ty[o];if(t0>1||t1>1)continue;if(t0==1||t1==1)U[c][o]-=phi[o]-phi[o-S];}}
  // faces -> particles
  float px0=NX*.5f-ped,px1=NX*.5f+ped,lim=2.5f/dt;
  for(int i=0;i<n;){P*p=ps+i;float X[4],v[4]={0,0,0,0},C[3][4]={{0}};wasm_v128_store(X,p->x);
    for(int c=0;c<3;c++){ float q[3]={X[0]-(c==0?0:.5f),X[1]-(c==1?0:.5f),X[2]-(c==2?0:.5f)}; int g[3]={(int)q[0],(int)q[1],(int)q[2]}; float f0=q[0]-g[0],f1=q[1]-g[1],f2=q[2]-g[2]; float*u=U[c]+(g[2]*NY+g[1])*NX+g[0];
      float a0=u[0],a1=u[1],b0=u[NX],b1=u[NX+1]; u+=NX*NY; float c0=u[0],c1=u[1],d0=u[NX],d1=u[NX+1];
      float ax=a0+(a1-a0)*f0,bx_=b0+(b1-b0)*f0,cx=c0+(c1-c0)*f0,dx=d0+(d1-d0)*f0, ab=ax+(bx_-ax)*f1,cd=cx+(dx-cx)*f1;
      v[c]=ab+(cd-ab)*f2; C[2][c]=cd-ab; C[1][c]=(bx_-ax)*(1-f2)+(dx-cx)*f2; C[0][c]=((a1-a0)*(1-f1)+(b1-b0)*f1)*(1-f2)+((c1-c0)*(1-f1)+(d1-d0)*f1)*f2;
      v[c]=v[c]>lim?lim:v[c]<-lim?-lim:v[c]; }
    p->v=wasm_v128_load(v);p->c0=wasm_v128_load(C[0]);p->c1=wasm_v128_load(C[1]);p->c2=wasm_v128_load(C[2]);
    float oy=X[1]; for(int c=0;c<3;c++)X[c]+=v[c]*dt;
    if(X[1]<top+.12f&&X[0]>px0-.12f&&X[0]<px1+.12f&&X[2]>px0-.12f&&X[2]<px1+.12f){ if(oy>=top-.3f)X[1]=top+.12f; else {float e[4]={X[0]-px0,px1-X[0],X[2]-px0,px1-X[2]};int m=0;for(int j=1;j<4;j++)if(e[j]<e[m])m=j;if(m==0)X[0]=px0-.12f;if(m==1)X[0]=px1+.12f;if(m==2)X[2]=px0-.12f;if(m==3)X[2]=px1+.12f;} }
    if(br>0){float dx=X[0]-bx,dy=X[1]-by,dz=X[2]-bz,d2=dx*dx+dy*dy+dz*dz;if(d2<br*br&&d2>1e-6f){float s=br/fsqrt(d2);X[0]=bx+dx*s;X[1]=by+dy*s;X[2]=bz+dz*s;}}
    X[0]=mn(mx(X[0],2.6f),NX-3.6f);X[2]=mn(mx(X[2],2.6f),NZ-3.6f);X[1]=mn(X[1],NY-4);
    if(X[1]<5.5f){ps[i]=ps[--n];continue;} X[3]=0;p->x=wasm_v128_load(X);i++; }
}

// ---- surface: splat to a grid twice as fine, blur, surface nets, smooth ----
#define FX (NX*2)
#define FY (NY*2)
#define FZ (NZ*2)
#define MAXV 90000
static float fld[FX*FY*FZ+8], col[FX*FY*FZ+8];
static int vid[FX*FY*FZ];
static float pos[MAXV*3],nor[MAXV*3],tint[MAXV],acc[MAXV*3],deg[MAXV]; static u32 idx[MAXV*6]; static int nv,ni;
EX float*posP(void){return pos;} EX float*norP(void){return nor;} EX float*tintP(void){return tint;} EX u32*idxP(void){return idx;}
EX int nIdx(void){return ni;}
EX P*parts(void){return ps;}
#define AT(x,y,z) (((z)*FY+(y))*FX+(x))
static void blur(float*f,int*l,int*h){
  static float line[FX>FZ?FX:FZ][FX];
  int st[3]={1,FX,FX*FY};
  // x
  for(int z=l[2];z<h[2];z++)for(int y=l[1];y<h[1];y++){float*r=f+AT(0,y,z),pr=r[l[0]];for(int x=l[0]+1;x<h[0]-1;x++){float c=r[x];r[x]=.25f*(pr+2*c+r[x+1]);pr=c;}}
  // y, z: whole rows at a time
  for(int ax=1;ax<3;ax++){int o=3-ax,S=st[ax];
    for(int q=l[o];q<h[o];q++){ float pv[FX],cu[FX]; float*r=f+q*st[o]+l[ax]*S; for(int x=l[0];x<h[0];x++)pv[x]=r[x];
      for(int k=l[ax]+1;k<h[ax]-1;k++){ r=f+q*st[o]+k*S; for(int x=l[0];x<h[0];x++){float c=r[x];r[x]=.25f*(pv[x]+2*c+r[x+S]);pv[x]=c;} }}}
}
EX int mesh(float iso,float floorY){
  nv=ni=0; if(!n)return 0;
  int l[3]={999,999,999},h[3]={0,0,0};
  for(int i=0;i<n;i++){float X[4];wasm_v128_store(X,ps[i].x);for(int k=0;k<3;k++){int q=(int)(X[k]*2);if(q-5<l[k])l[k]=q-5;if(q+6>h[k])h[k]=q+6;}}
  int M[3]={FX,FY,FZ};for(int k=0;k<3;k++){if(l[k]<0)l[k]=0;if(h[k]>M[k])h[k]=M[k];}
  for(int z=l[2];z<h[2];z++)for(int y=l[1];y<h[1];y++){__builtin_memset(fld+AT(l[0],y,z),0,(h[0]-l[0])*4);__builtin_memset(col+AT(l[0],y,z),0,(h[0]-l[0])*4);}
  for(int i=0;i<n;i++){ float X[4],w[3][8]; int b[3]; wasm_v128_store(X,ps[i].x);
    for(int k=0;k<3;k++){float f=X[k]*2;b[k]=(int)f-2;if(b[k]<0)b[k]=0;for(int j=0;j<8;j++){float d=__builtin_fabsf((b[k]+j-f)*.5f);w[k][j]=j>5?0:d<.5f?.75f-d*d:d<1.5f?.5f*(1.5f-d)*(1.5f-d):0;}}
    V w0=wasm_v128_load(w[0]),w1=wasm_v128_load(w[0]+4),t=SPL(ps[i].t);
#ifdef SAND
    // where it has come loose the skin draws back, unevenly, and the grains drawn one by one show through
    { float H[4]; wasm_v128_store(H,ps[i].r); float s=H[0]*7.31f+H[1]*13.17f+H[2]*5.93f; s-=__builtin_floorf(s); V k=SPL(1-mn(1,ps[i].t*3)*(.2f+.6f*s)); w0=MUL(w0,k); w1=MUL(w1,k); }
#endif
    for(int c=0;c<6;c++)for(int j=0;j<6;j++){float q=w[2][c]*w[1][j];if(q<1e-5f)continue;int o=AT(b[0],b[1]+j,b[2]+c);
      V m0=MUL(w0,SPL(q)),m1=MUL(w1,SPL(q));
      wasm_v128_store(fld+o,ADD(wasm_v128_load(fld+o),m0));wasm_v128_store(fld+o+4,ADD(wasm_v128_load(fld+o+4),m1));
      wasm_v128_store(col+o,ADD(wasm_v128_load(col+o),MUL(m0,t)));wasm_v128_store(col+o+4,ADD(wasm_v128_load(col+o+4),MUL(m1,t)));}}
  blur(fld,l,h);blur(col,l,h);
  static const int ea[12]={0,2,4,6,0,1,4,5,0,1,2,3},eb[12]={1,3,5,7,2,3,6,7,4,5,6,7};
  for(int z=l[2];z<h[2]-1;z++)for(int y=l[1];y<h[1]-1;y++){int o=AT(0,y,z);for(int x=l[0];x<h[0]-1;x++){int i=o+x;
    if(x+4<h[0]-1){V T=SPL(iso),c=wasm_f32x4_gt(wasm_v128_load(fld+i),T),all=c,any=c; static const int Q[7]={1,FX,FX+1,FX*FY,FX*FY+1,FX*FY+FX,FX*FY+FX+1};for(int k=0;k<7;k++){c=wasm_f32x4_gt(wasm_v128_load(fld+i+Q[k]),T);all=wasm_v128_and(all,c);any=wasm_v128_or(any,c);}if(!wasm_v128_any_true(any)||wasm_i32x4_all_true(all)){x+=3;continue;}}
    int m=(fld[i]>iso)|(fld[i+1]>iso)<<1|(fld[i+FX]>iso)<<2|(fld[i+FX+1]>iso)<<3|(fld[i+FX*FY]>iso)<<4|(fld[i+FX*FY+1]>iso)<<5|(fld[i+FX*FY+FX]>iso)<<6|(fld[i+FX*FY+FX+1]>iso)<<7;
    if(m==0||m==255)continue; if(nv>=MAXV)return ni=0;
    float px=0,py=0,pz=0,cs=0,fs=0;int k=0;
    for(int e=0;e<12;e++){int a=ea[e],b=eb[e];if(((m>>a)^(m>>b))&1){
      int ia=i+(a&1)+(a>>1&1)*FX+(a>>2)*FX*FY,ib=i+(b&1)+(b>>1&1)*FX+(b>>2)*FX*FY;
      float t=(iso-fld[ia])/(fld[ib]-fld[ia]);
      px+=(a&1)+t*((b&1)-(a&1));py+=(a>>1&1)+t*((b>>1&1)-(a>>1&1));pz+=(a>>2)+t*((b>>2)-(a>>2));cs+=col[ia]+col[ib];fs+=fld[ia]+fld[ib];k++;}}
    vid[i]=nv;float r=1.f/k;pos[nv*3]=(x+px*r)*.5f;pos[nv*3+1]=(y+py*r)*.5f;pos[nv*3+2]=(z+pz*r)*.5f;tint[nv++]=cs/(fs+1e-6f);
    // quads around the three edges leaving corner 0
    static const int D[3]={1,FX,FX*FY}; int s0=m&1;
    for(int ax=0;ax<3;ax++){int c=1<<ax;if(s0==((m>>c)&1))continue;int u=D[(ax+1)%3],w=D[(ax+2)%3];
      if((ax!=0&&x==l[0])||(ax!=1&&y==l[1])||(ax!=2&&z==l[2]))continue; if(ni+6>MAXV*6)continue;
      u32 A=vid[i],B=vid[i-u],C=vid[i-u-w],E=vid[i-w];
      if(s0){idx[ni++]=A;idx[ni++]=B;idx[ni++]=C;idx[ni++]=A;idx[ni++]=C;idx[ni++]=E;}
      else{idx[ni++]=A;idx[ni++]=C;idx[ni++]=B;idx[ni++]=A;idx[ni++]=E;idx[ni++]=C;}}
  }}
  for(int it=0;it<2;it++){ __builtin_memset(acc,0,nv*12);__builtin_memset(deg,0,nv*4);
    for(int i=0;i<ni;i+=3)for(int e=0;e<3;e++){u32 a=idx[i+e],b=idx[i+(e+1)%3];for(int k=0;k<3;k++)acc[a*3+k]+=pos[b*3+k];deg[a]++;}
    for(int i=0;i<nv;i++)if(deg[i]>0)for(int k=0;k<3;k++)pos[i*3+k]+=.5f*(acc[i*3+k]/deg[i]-pos[i*3+k]); }
  for(int i=0;i<nv;i++){float*p=pos+i*3;if(p[1]<floorY&&__builtin_fabsf(p[0]-NX*.5f)<ped-.2f&&__builtin_fabsf(p[2]-NZ*.5f)<ped-.2f&&p[1]>floorY-2)p[1]=floorY;}
  __builtin_memset(nor,0,nv*12);
  for(int i=0;i<ni;i+=3){float*a=pos+idx[i]*3,*b=pos+idx[i+1]*3,*c=pos+idx[i+2]*3;
    float ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],N[3]={uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx};
    for(int e=0;e<3;e++)for(int k=0;k<3;k++)nor[idx[i+e]*3+k]+=N[k];}
  return nv;
}
#ifdef SAND
static V rg[3][NX*NY*NZ]; static float rest[MAXV*3],texA[MAXV*3],texB[MAXV*3]; EX float*restP(void){return rest;} EX float*texAP(void){return texA;} EX float*texBP(void){return texB;}
EX float speed(void){ V m=SPL(0); for(int i=0;i<n;i++)if(wasm_f32x4_extract_lane(ps[i].x,1)>top)m=wasm_f32x4_max(m,wasm_f32x4_abs(ps[i].v)); float a[4];wasm_v128_store(a,m);return mx(a[0],mx(a[1],a[2])); }
// loose grains near the surface, to be drawn one by one: position, home position, size
static float lg[MAXP*7]; EX float*looseP(void){return lg;}
EX int loose(int most){ static float lim=4.2f; int m=0,all=0; for(int i=0;i<n;i++){ float d=ps[i].t,rho=wasm_f32x4_extract_lane(ps[i].r,3),q=mn(1,(lim-rho)*.8f)*mn(1,(d-.06f)*5); if(q<.12f)continue; all++; if(m>=most)continue; float X[4],H[4];wasm_v128_store(X,ps[i].x);wasm_v128_store(H,ps[i].r);float*o=lg+7*m++;for(int k=0;k<3;k++){o[k]=X[k];o[3+k]=H[k];}o[6]=q; } lim=all>most*.95f?mx(1.5f,lim-.08f):mn(4.2f,lim+.02f); return m; }
// start one of the two textures afresh from where the sand is now
EX void anchor(int k){ for(int i=0;i<n;i++)if(k)ps[i].b=ps[i].x;else ps[i].a=ps[i].x; }
// Give every surface point its colour and texture coordinates. What gets averaged is how far the sand has moved, not
// where it came from: sand that has not moved then keeps a perfectly still, undistorted texture.
EX void restOf(void){
  if(!n)return; V a=ps[0].x,b=a; for(int i=1;i<n;i++){a=wasm_f32x4_min(a,ps[i].x);b=wasm_f32x4_max(b,ps[i].x);}
  float A[4],B[4];wasm_v128_store(A,a);wasm_v128_store(B,b);int M[3]={NX,NY,NZ},l[3],h[3];for(int k=0;k<3;k++){l[k]=(int)A[k]-5;h[k]=(int)B[k]+6;if(l[k]<0)l[k]=0;if(h[k]>M[k])h[k]=M[k];}
  for(int g=0;g<3;g++)for(int z=l[2];z<h[2];z++)for(int y=l[1];y<h[1];y++)__builtin_memset(rg[g]+(z*NY+y)*NX+l[0],0,(h[0]-l[0])*16);
  for(int i=0;i<n;i++){P*p=ps+i;float X[4],w[3][3];wasm_v128_store(X,p->x);int c[3];for(int k=0;k<3;k++){c[k]=(int)(X[k]-.5f);weights(X[k]-c[k],w[k]);}
    V one=wasm_f32x4_make(0,0,0,1),u0=wasm_f32x4_replace_lane(SUB(p->r,p->x),3,1),u1=SUB(p->a,p->x),u2=SUB(p->b,p->x);
    for(int z=0;z<3;z++)for(int y=0;y<3;y++)for(int x=0;x<3;x++){int o=((c[2]+z)*NY+c[1]+y)*NX+c[0]+x;V q=SPL(w[2][z]*w[1][y]*w[0][x]);rg[0][o]=ADD(rg[0][o],MUL(u0,q));rg[1][o]=ADD(rg[1][o],MUL(u1,q));rg[2][o]=ADD(rg[2][o],MUL(u2,q));}}
  for(int i=0;i<nv;i++){float*p=pos+i*3,w[3][3];int c[3];for(int k=0;k<3;k++){c[k]=(int)(p[k]-.5f);if(c[k]<0)c[k]=0;if(c[k]>M[k]-3)c[k]=M[k]-3;weights(p[k]-c[k],w[k]);}
    V s0=SPL(0),s1=s0,s2=s0;for(int z=0;z<3;z++)for(int y=0;y<3;y++)for(int x=0;x<3;x++){int o=((c[2]+z)*NY+c[1]+y)*NX+c[0]+x;V q=SPL(w[2][z]*w[1][y]*w[0][x]);s0=ADD(s0,MUL(rg[0][o],q));s1=ADD(s1,MUL(rg[1][o],q));s2=ADD(s2,MUL(rg[2][o],q));}
    float a0[4],a1[4],a2[4];wasm_v128_store(a0,s0);wasm_v128_store(a1,s1);wasm_v128_store(a2,s2);float g=a0[3]>1e-9f?1/a0[3]:0;
    for(int k=0;k<3;k++){rest[i*3+k]=p[k]+a0[k]*g;texA[i*3+k]=p[k]+a1[k]*g;texB[i*3+k]=p[k]+a2[k]*g;}}
}
#endif
void*memset(void*d,int c,unsigned long n_){unsigned char*p=d;while(n_--)*p++=c;return d;}
void*memcpy(void*d,const void*s,unsigned long n_){unsigned char*p=d;const unsigned char*q=s;while(n_--)*p++=*q++;return d;}
