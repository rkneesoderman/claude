// Quilt and grass. Both use many small steps with positions corrected directly,
// so they settle without bouncing. Units: metres-ish, y up.
typedef unsigned u32;
#define EX __attribute__((visibility("default")))
static inline float sq(float x){return __builtin_sqrtf(x);}
static inline float ab(float x){return x<0?-x:x;}
static inline float mn(float a,float b){return a<b?a:b;} static inline float mx(float a,float b){return a>b?a:b;}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static u32 seed=77; static float rnd(void){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (seed&0xffffff)/16777216.f;}
void*memset(void*d,int c,unsigned long n){unsigned char*p=d;while(n--)*p++=c;return d;}
void*memcpy(void*d,const void*s,unsigned long n){unsigned char*p=d;const unsigned char*q=s;while(n--)*p++=*q++;return d;}

// ================= quilt =================
#define SM 65
#define VM (SM*SM)
static float X[VM*3],O[VM*3],VV[VM*3]; static int N=16,SS=65,shape=0; static float size=1.7f; static const float TH=.045f;
static int grab=-1; static float gu,gv,gx,gy,gz;
// what it lands on. returns distance to the surface, n = way out
#define ND 7
static const float SD=.42f,SH=.42f,SW=1.0f;
static float seg2(float px,float py,float ax,float ay,float bx,float by,float*nx,float*ny){float dx=bx-ax,dy=by-ay,t=cl(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy),0,1);float ex=px-ax-dx*t,ey=py-ay-dy*t,d=sq(ex*ex+ey*ey);if(d>1e-6f){*nx=ex/d;*ny=ey/d;}else{*nx=dy;*ny=-dx;}return d;}
static float sdf(const float*p,float*n){
  float d=p[1];n[0]=0;n[1]=1;n[2]=0;
  if(shape==0){ // stairs going down towards +z
    float z=p[2],y=p[1]; if(z>-.4f&&z<ND*SD+.4f&&y<ND*SH+.4f&&ab(p[0])<SW+.3f){
      int k=(int)cl(z/SD+100,99,107)-100; int inz=z>0&&z<ND*SD&&y<(ND-k)*SH; float best=9,bx=0,by=1,qx,qy,e;
      for(int j=k-1;j<=k+1;j++){ if(j<0||j>=ND)continue; float t=(ND-j)*SH; e=seg2(z,y,j*SD,t,(j+1)*SD,t,&qx,&qy);if(e<best){best=e;bx=qx;by=qy;} e=seg2(z,y,(j+1)*SD,t,(j+1)*SD,t-SH,&qx,&qy);if(e<best){best=e;bx=qx;by=qy;} }
      if(!inz){e=seg2(z,y,0,0,0,ND*SH,&qx,&qy);if(e<best){best=e;bx=qx;by=qy;}}
      float ox=ab(p[0])-SW,sg=p[0]<0?-1:1; float D,m[3];
      if(ox>0){ if(inz){D=ox;m[0]=sg;m[1]=m[2]=0;} else {D=sq(ox*ox+best*best);m[0]=sg*ox/D;m[1]=by*best/D;m[2]=bx*best/D;} }
      else if(inz){ if(-ox<best){D=ox;m[0]=sg;m[1]=m[2]=0;}else{D=-best;m[0]=0;m[1]=-by;m[2]=-bx;} }
      else {D=best;m[0]=0;m[1]=by;m[2]=bx;}
      if(D<d){d=D;n[0]=m[0];n[1]=m[1];n[2]=m[2];} } }
  else if(shape==1){ // cone, tip at 2.1
    float r=sq(p[0]*p[0]+p[2]*p[2]),q0,q1; const float H=2.1f,R=.95f; int in=p[1]<H&&r<R*(1-p[1]/H); float e=seg2(r,p[1],0,H,R,0,&q0,&q1); if(in){e=-e;q0=-q0;q1=-q1;} e-=.03f; if(e<d){d=e;float i=r>1e-5f?1/r:0;n[0]=p[0]*i*q0;n[1]=q1;n[2]=p[2]*i*q0;if(r<=1e-5f){n[0]=0;n[1]=1;n[2]=0;}} }
  else { float dx=p[0],dy=p[1]-1.05f,dz=p[2],l=sq(dx*dx+dy*dy+dz*dz)+1e-6f; if(l-.85f<d){d=l-.85f;n[0]=dx/l;n[1]=dy/l;n[2]=dz/l;} }
  return d;
}
EX void quilt(int n,int sh,float x,float y,float z,float tilt,float turn){ N=n;shape=sh;grab=-1;int per=64/n;if(per>16)per=16;SS=n*per+1;
  for(int j=0;j<=n;j++)for(int i=0;i<=n;i++){float u=(i/(float)n-.5f)*size,v=(j/(float)n-.5f)*size,c=__builtin_sqrtf(1-turn*turn),*p=X+(j*(n+1)+i)*3;float a=u*c-v*turn,b=u*turn+v*c;p[0]=x+a;p[1]=y-b*tilt+(rnd()-.5f)*.002f;p[2]=z+b*sq(1-tilt*tilt);} 
  for(int i=0;i<(n+1)*(n+1)*3;i++){VV[i]=0;O[i]=X[i];} }
static inline void link(int a,int b,float L,float al){ float*p=X+a*3,*q=X+b*3,dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],d=sq(dx*dx+dy*dy+dz*dz)+1e-9f,s=(d-L)/d/(2+al);p[0]+=dx*s;p[1]+=dy*s;p[2]+=dz*s;q[0]-=dx*s;q[1]-=dy*s;q[2]-=dz*s; }
static inline void bend(int a,int b,float L,float al){ float*p=X+a*3,*q=X+b*3,dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],d=sq(dx*dx+dy*dy+dz*dz)+1e-9f; if(d>=L)return; float s=(d-L)/d/(2+al);p[0]+=dx*s;p[1]+=dy*s;p[2]+=dz*s;q[0]-=dx*s;q[1]-=dy*s;q[2]-=dz*s; }
// a point on the quilt from sheet coordinates 0..1
static int spot(float u,float v,int*id,float*w){ float a=u*N,b=v*N;int i=(int)a,j=(int)b;if(i>=N)i=N-1;if(j>=N)j=N-1;a-=i;b-=j;int o=j*(N+1)+i;id[0]=o;id[1]=o+1;id[2]=o+N+1;id[3]=o+N+2;w[0]=(1-a)*(1-b);w[1]=a*(1-b);w[2]=(1-a)*b;w[3]=a*b;return o; }
EX void hold(float u,float v,float x,float y,float z){grab=u>=0;gu=u;gv=v;gx=x;gy=y;gz=z;}
#define HS 8192
static int head[HS],nxt[VM],pr[60000][2],npr;
static inline u32 hk(int x,int y,int z){return ((u32)x*73856093u^(u32)y*19349663u^(u32)z*83492791u)&(HS-1);}
EX void quiltStep(float dt,int sub){
  int M=N+1,nv=M*M;float L=size/N,h=dt/sub,ih=1/(h*h); float TD=.06f; npr=0;
  if(N>=16){ // which parts of the sheet are close to touching each other
    const float cs=.1f,rr=.1f; for(int i=0;i<HS;i++)head[i]=-1;
    for(int i=0;i<nv;i++){float*p=X+i*3;int a=(int)(p[0]/cs+500),b=(int)(p[1]/cs+500),c=(int)(p[2]/cs+500);
      for(int dz=-1;dz<=1;dz++)for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)for(int j=head[hk(a+dx,b+dy,c+dz)];j>=0;j=nxt[j]){ float ru=((i%M)-(j%M))*L,rv=((i/M)-(j/M))*L;if(ru*ru+rv*rv<.0196f)continue;float*q=X+j*3,ex=p[0]-q[0],ey=p[1]-q[1],ez=p[2]-q[2];if(ex*ex+ey*ey+ez*ez<rr*rr&&npr<60000){pr[npr][0]=i;pr[npr++][1]=j;} }
      u32 k=hk(a,b,c);nxt[i]=head[k];head[k]=i; } }
  float sa=2e-7f*ih*N*N/64/64*4, shA=6e-7f*ih*N*N/4096*4, bA=3e-6f*ih*N*N/4096*4; int B=N/16<2?2:N/16+1; float air=1/(1+.9f*h);
  for(int s=0;s<sub;s++){
    for(int i=0;i<nv*3;i+=3){VV[i+1]-=9.8f*h;for(int k=0;k<3;k++){VV[i+k]*=air;O[i+k]=X[i+k];X[i+k]+=VV[i+k]*h;}}
    for(int j=0;j<M;j++)for(int p=0;p<2;p++)for(int i=p;i<N;i+=2)link(j*M+i,j*M+i+1,L,sa);
    for(int p=0;p<2;p++)for(int j=p;j<N;j+=2)for(int i=0;i<M;i++)link(j*M+i,j*M+i+M,L,sa);
    float D=L*1.41421356f; for(int j=0;j<N;j++)for(int i=0;i<N;i++){int o=j*M+i;link(o,o+M+1,D,shA);link(o+1,o+M,D,shA);}
    if(N>=B)for(int q=B;;q=2){ for(int j=0;j<M;j++)for(int i=0;i+q<M;i++)bend(j*M+i,j*M+i+q,L*q,bA);for(int j=0;j+q<M;j++)for(int i=0;i<M;i++)bend(j*M+i,(j+q)*M+i,L*q,bA); if(q==2)break; }
    if(grab>0){int id[4];float w[4];spot(gu,gv,id,w);float c[3]={0},ww=0;for(int k=0;k<4;k++){ww+=w[k]*w[k];for(int e=0;e<3;e++)c[e]+=w[k]*X[id[k]*3+e];}float d[3]={gx-c[0],gy-c[1],gz-c[2]},l=sq(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]),m=9*h,g=(l>m?m/l:1)/ww;for(int k=0;k<4;k++)for(int e=0;e<3;e++)X[id[k]*3+e]+=w[k]*d[e]*g;}
    for(int i=0;i<npr;i++){float*p=X+pr[i][0]*3,*q=X+pr[i][1]*3,dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2],d2=dx*dx+dy*dy+dz*dz;if(d2>=TD*TD)continue;float d=sq(d2)+1e-7f,k=.35f*(TD-d)/d;
      float*po=O+pr[i][0]*3,*qo=O+pr[i][1]*3;float c[3]={dx*k,dy*k,dz*k};for(int e=0;e<3;e++){float sl=.15f*((p[e]-po[e])-(q[e]-qo[e]));p[e]+=c[e]-sl;q[e]-=c[e]-sl;}}
    // contact is tested all over each face, so even one big face can balance on a point
    for(int b=0;b<SS;b++)for(int a=0;a<SS;a++){ int id[4];float w[4]; spot(a/(float)(SS-1),b/(float)(SS-1),id,w); float p[3],o[3],nn[3];for(int e=0;e<3;e++){p[e]=o[e]=0;for(int k=0;k<4;k++){p[e]+=w[k]*X[id[k]*3+e];o[e]+=w[k]*O[id[k]*3+e];}}
      float d=TH-sdf(p,nn); if(d<=0)continue; float ww=w[0]*w[0]+w[1]*w[1]+w[2]*w[2]+w[3]*w[3],t[3],vn=0; for(int e=0;e<3;e++)vn+=(p[e]-o[e])*nn[e]; float tl=0;for(int e=0;e<3;e++){t[e]=p[e]-o[e]-vn*nn[e];tl+=t[e]*t[e];}tl=sq(tl)+1e-9f; float f=mn(1,.32f*d/tl+(tl<2e-5f?1:0));
      for(int k=0;k<4;k++)for(int e=0;e<3;e++)X[id[k]*3+e]+=w[k]/ww*(nn[e]*d-t[e]*f); }
    for(int i=0;i<nv*3;i+=3){float v2=0;for(int e=0;e<3;e++){VV[i+e]=(X[i+e]-O[i+e])/h;v2+=VV[i+e]*VV[i+e];}if(v2>144){float k=12/sq(v2);for(int e=0;e<3;e++)VV[i+e]*=k;}}
    if(N>2)for(int j=1;j<N;j++)for(int i=1;i<N;i++){int o=(j*M+i)*3;for(int e=0;e<3;e++){float m=.25f*(VV[o-3+e]+VV[o+3+e]+VV[o-M*3+e]+VV[o+M*3+e]);VV[o+e]+=.12f*(m-VV[o+e]);}} // soaks up ripples
  }
}
#define RM 97
static float base[RM*RM*3],bn[RM*RM*3],rp[RM*RM*6],rn[RM*RM*6];
EX float*quiltPos(void){return rp;} EX float*quiltNor(void){return rn;} EX float*quiltBase(void){return base;}
static void normals(const float*p,float*n,int flip){for(int j=0;j<RM;j++)for(int i=0;i<RM;i++){int a=(j*RM+(i?i-1:i))*3,b=(j*RM+(i<RM-1?i+1:i))*3,c=((j?j-1:j)*RM+i)*3,d=((j<RM-1?j+1:j)*RM+i)*3;float ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[d]-p[c],vy=p[d+1]-p[c+1],vz=p[d+2]-p[c+2],x=vy*uz-vz*uy,y=vz*ux-vx*uz,z=vx*uy-vy*ux,l=(flip?-1:1)/(sq(x*x+y*y+z*z)+1e-12f),*q=n+(j*RM+i)*3;q[0]=x*l;q[1]=y*l;q[2]=z*l;}}
static float puff[RM*RM]; static int pinit;
static float tri(float x){x=x-(int)x;return x<.5f?2*x:2-2*x;}
EX void quiltMesh(void){
  if(!pinit){pinit=1;for(int j=0;j<RM;j++)for(int i=0;i<RM;i++){float u=tri(i/96.f*4),v=tri(j/96.f*4);u=1-(1-u)*(1-u)*(1-u);v=1-(1-v)*(1-v)*(1-v);puff[j*RM+i]=.009f+.052f*u*v;}}
  for(int j=0;j<RM;j++)for(int i=0;i<RM;i++){int id[4];float w[4];spot(i/96.f,j/96.f,id,w);for(int e=0;e<3;e++){float s=0;for(int k=0;k<4;k++)s+=w[k]*X[id[k]*3+e];base[(j*RM+i)*3+e]=s;}}
  if(N>=8)for(int it=0;it<(N>32?1:3);it++)for(int j=1;j<RM-1;j++)for(int i=1;i<RM-1;i++){float*p=base+(j*RM+i)*3;for(int e=0;e<3;e++)p[e]+=.5f*(.25f*(p[e-3]+p[e+3]+p[e-RM*3]+p[e+RM*3])-p[e]);}
  normals(base,bn,0); const int T=RM*RM*3; for(int i=0;i<RM*RM;i++)for(int e=0;e<3;e++){float d=bn[i*3+e]*puff[i];rp[i*3+e]=base[i*3+e]+d;rp[T+i*3+e]=base[i*3+e]-d*.8f;}
  normals(rp,rn,0);normals(rp+T,rn+T,1);
}

// ================= grass =================
#define BL 6000
#define K 10
static float G[BL*K*4],GO[BL*K*3],rest[BL*K*3],len_[BL]; static int nb; static float HB=.95f; static float bar[3],barO[3]; static int tool;
#define DX 40
#define DY 22
static float dn[DX*DY*DX];static float d0=0;
EX float*grassPos(void){return G;} EX int grassCount(void){return nb;}
EX int grass(int count,float half,float tall){ nb=0;seed=4242;int side=(int)sq(count);HB=half; for(int j=0;j<side;j++)for(int i=0;i<side&&nb<BL;i++){ float x=((i+.5f)/side*2-1)*half+(rnd()-.5f)*half/side*1.5f,z=((j+.5f)/side*2-1)*half+(rnd()-.5f)*half/side*1.5f; float L=tall*(.86f+.2f*rnd())/(K-1),a=rnd()*6.283f,ln=.05f+.13f*rnd()*rnd(); float ox=x/half*.10f*x*x/half/half,oz=z/half*.10f*z*z/half/half; float dx=(rnd()-.5f)*ln*2+ox,dz=(rnd()-.5f)*ln*2+oz; float*g=G+nb*K*4,*o=GO+nb*K*3,*r=rest+nb*K*3; len_[nb]=L; g[0]=x;g[1]=0;g[2]=z;
      for(int k=0;k<K;k++){ float t=k/(float)(K-1),X_=dx*t*1.6f,Z=dz*t*1.6f,l=1/sq(1+X_*X_+Z*Z);r[k*3]=X_*l;r[k*3+1]=l;r[k*3+2]=Z*l;if(k)for(int e=0;e<3;e++)g[k*4+e]=g[k*4-4+e]+r[k*3+e]*L;g[k*4+3]=rnd();for(int e=0;e<3;e++)o[k*3+e]=g[k*4+e]; } nb++; } d0=0; return nb; }
EX void grassTool(int t,float x,float y,float z,int jump){tool=t;if(jump){barO[0]=x;barO[1]=y;barO[2]=z;}bar[0]=x;bar[1]=y;bar[2]=z;}
EX void grassStep(float dt,int sub){
  float h=dt/sub; static float bs[3]; for(int e=0;e<3;e++)bs[e]=barO[e];
  // crowding: blades push each other apart where too many share a spot
  __builtin_memset(dn,0,sizeof dn); const float cs=.125f; int half=DX/2;
  #define CELL(p) (((int)cl((p)[2]/cs+half,1,DX-2)*DY+(int)cl((p)[1]/.25f+1,1,DY-2))*DX+(int)cl((p)[0]/cs+half,1,DX-2))
  for(int i=0;i<nb*K;i++)dn[CELL(G+i*4)]+=1; if(d0==0){float s=0;int c=0;for(int i=0;i<DX*DY*DX;i++)if(dn[i]>0){s+=dn[i];c++;}d0=s/c*1.7f;}
  for(int s=1;s<=sub;s++){ float b[3];for(int e=0;e<3;e++)b[e]=bs[e]+(bar[e]-bs[e])*s/sub;
    float damp=mx(0,1-7*h);
    for(int i=0;i<nb;i++){ float*g=G+i*K*4,*o=GO+i*K*3,*r=rest+i*K*3,L=len_[i];
      for(int k=1;k<K;k++){ float*p=g+k*4,*q=o+k*3; for(int e=0;e<3;e++){float v=(p[e]-q[e])*damp;v=cl(v,-.12f,.12f);q[e]=p[e];p[e]+=v;} p[1]-=2.2f*h*h;
        if(s==1&&k>1){float*D=dn+CELL(p);if(D[0]>d0){float f=.006f*mn(D[0]/d0-1,1)/d0;p[0]-=cl(f*(D[1]-D[-1]),-.003f,.003f);p[2]-=cl(f*(D[DX*DY]-D[-DX*DY]),-.003f,.003f);}} }
      // stiffness: each piece wants to carry on from the one below, and to stand as it grew
      float d[3]={r[0],r[1],r[2]}; for(int k=1;k<K;k++){ float*p=g+k*4,*a=p-4; float st=mn(1,h*60)*(.2f+.25f*(1-k/(float)K)); float w[3];for(int e=0;e<3;e++)w[e]=k==1?r[e]:d[e]*.9f+r[k*3+e]*.1f; for(int e=0;e<3;e++)p[e]+=st*(a[e]+w[e]*L-p[e]); float l=0;for(int e=0;e<3;e++){d[e]=p[e]-a[e];l+=d[e]*d[e];}l=1/(sq(l)+1e-9f);for(int e=0;e<3;e++)d[e]*=l; }
      for(int k=1;k<K-1;k++)for(int e=0;e<3;e++)g[k*4+e]+=.12f*(.5f*(g[k*4-4+e]+g[k*4+4+e])-g[k*4+e]); // no kinks
      const float R=.125f,RB=.42f;
      for(int k=1;k<K;k++){ float*a=g+k*4-4,*p=g+k*4;
        if(tool==0){ if(ab(p[0]-b[0])<1.32f){float ez=p[2]-a[2],ey=p[1]-a[1],t=cl(((b[2]-a[2])*ez+(b[1]-a[1])*ey)/(ez*ez+ey*ey+1e-9f),0,1),cz=a[2]+ez*t-b[2],cy=a[1]+ey*t-b[1],q=cz*cz+cy*cy;if(q<R*R){float l=sq(q)+1e-6f,m=(R-l)/l;float wa=k>1?1-t:0,wb=t,ww=wa*wa+wb*wb+.02f;for(int e=0;e<2;e++){float c=(e?cy:cz)*m/ww;int ax=e?1:2;a[ax]+=c*wa;p[ax]+=c*wb;}}} }
        else { float e0=p[0]-b[0],e1=p[1]-b[1],e2=p[2]-b[2],q=e0*e0+e1*e1+e2*e2;if(q<RB*RB){float l=sq(q)+1e-6f,m=(RB-l)/l;p[0]+=e0*m;p[1]+=e1*m;p[2]+=e2*m;} } }
      for(int k=1;k<K;k++){float*p=g+k*4,*a=p-4,dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2],l=L/(sq(dx*dx+dy*dy+dz*dz)+1e-9f);p[0]=a[0]+dx*l;p[1]=a[1]+dy*l;p[2]=a[2]+dz*l;float f=ab(p[0])<HB+.08f&&ab(p[2])<HB+.08f?.02f:-.2f;if(p[1]<f)p[1]=f;}
    } }
  for(int e=0;e<3;e++)barO[e]=bar[e];
}
