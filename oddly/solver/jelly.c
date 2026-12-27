// Soft jelly: solid shapes filled with tetrahedra that resist being sheared (how firm it is)
// and resist changing volume. Many small steps, with strong inner drag so it sags and
// squashes slowly instead of bouncing. Units: metres-ish, y up. The page fills the arrays.
#define EX __attribute__((visibility("default")))
#define MP 9000
#define MT 40000
#define ME 60000
#define MV 90000
#define MI 540000
#define NW 10
static inline float sq(float x){return __builtin_sqrtf(x);}
static inline float mn(float a,float b){return a<b?a:b;} static inline float mx(float a,float b){return a>b?a:b;}
void*memset(void*d,int c,unsigned long n){unsigned char*p=d;while(n--)*p++=c;return d;}
void*memcpy(void*d,const void*s,unsigned long n){unsigned char*p=d;const unsigned char*q=s;while(n--)*p++=*q++;return d;}
static float X[MP*3],O[MP*3],V[MP*3],R[MP*3],W[MP],FP[MP*9]; static int B[MP],T[MT*4],E[ME*2],WI[MV*NW],IX[MI]; static float Q[MT*9],VO[MT],WW[MV*NW],RV[MV*3],PO[MV*3],NO[MV*3];
static int np,nt,ne,nv,ni; static float rad=.08f,bulk=.05f,rise=.35f; EX void setBulk(float b){bulk=b;} static int scene; static float jar=1.5f;
EX float*pX(void){return X;} EX float*pV(void){return V;} EX float*pR(void){return R;} EX int*pB(void){return B;} EX int*pT(void){return T;} EX int*pE(void){return E;} EX int*pWI(void){return WI;} EX float*pWW(void){return WW;} EX float*pRV(void){return RV;} EX int*pIX(void){return IX;} EX float*pPO(void){return PO;} EX float*pNO(void){return NO;}
static int hn,hi_[MP]; static float ho[MP*3],hx,hy,hz;
EX void clear(void){np=nt=ne=nv=ni=hn=0;}
EX void setup(float r,int s,float j){rad=r;scene=s;jar=j;}
// take in everything the page has written up to these counts
EX void commit(int p,int t,int e,int v,int i){
  for(int a=np;a<p;a++)W[a]=0;
  for(int k=nt;k<t;k++){ int*q=T+k*4; float*a=R+q[0]*3,m[9]; for(int c=0;c<3;c++)for(int d=0;d<3;d++)m[d*3+c]=R[q[c+1]*3+d]-a[d];
    float det=m[0]*(m[4]*m[8]-m[5]*m[7])-m[1]*(m[3]*m[8]-m[5]*m[6])+m[2]*(m[3]*m[7]-m[4]*m[6]),s=1/det,*o=Q+k*9;
    o[0]=(m[4]*m[8]-m[5]*m[7])*s;o[1]=(m[2]*m[7]-m[1]*m[8])*s;o[2]=(m[1]*m[5]-m[2]*m[4])*s;o[3]=(m[5]*m[6]-m[3]*m[8])*s;o[4]=(m[0]*m[8]-m[2]*m[6])*s;o[5]=(m[2]*m[3]-m[0]*m[5])*s;o[6]=(m[3]*m[7]-m[4]*m[6])*s;o[7]=(m[1]*m[6]-m[0]*m[7])*s;o[8]=(m[0]*m[4]-m[1]*m[3])*s;
    VO[k]=det/6; for(int c=0;c<4;c++)W[q[c]]+=VO[k]*.25f; }
  for(int a=np;a<p;a++)W[a]=W[a]>0?1/W[a]:0;
  np=p;nt=t;ne=e;nv=v;ni=i; }
EX int pick(float x,float y,float z,float r,int body){ hn=0; for(int i=0;i<np;i++)if(B[i]==body){float a=X[i*3]-x,b=X[i*3+1]-y,c=X[i*3+2]-z;if(a*a+b*b+c*c<r*r){ho[hn*3]=a;ho[hn*3+1]=b;ho[hn*3+2]=c;hi_[hn++]=i;}} hx=x;hy=y;hz=z; return hn; }
EX void hold(float x,float y,float z){hx=x;hy=y;hz=z;} EX void drop(void){hn=0;}

static float RQ[MT*4]; static inline float ab(float x){return x<0?-x:x;}
EX float*pRQ(void){return RQ;}
static inline void rot(float*h,float*m){float x=h[0],y=h[1],z=h[2],w=h[3];m[0]=1-2*(y*y+z*z);m[1]=2*(x*y-z*w);m[2]=2*(x*z+y*w);m[3]=2*(x*y+z*w);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z-x*w);m[6]=2*(x*z-y*w);m[7]=2*(y*z+x*w);m[8]=1-2*(x*x+y*y);}
static inline void tet(int k,float am,float gam){ int*t=T+k*4; float*q=Q+k*9,*a=X+t[0]*3,*b=X+t[1]*3,*c=X+t[2]*3,*d=X+t[3]*3; float w0=W[t[0]],w1=W[t[1]],w2=W[t[2]],w3=W[t[3]];
  for(int pass=0;pass<2;pass++){
    float e[9],f[9],P[9],C,al; for(int r=0;r<3;r++){e[r*3]=b[r]-a[r];e[r*3+1]=c[r]-a[r];e[r*3+2]=d[r]-a[r];}
    for(int r=0;r<3;r++)for(int s=0;s<3;s++)f[r*3+s]=e[r*3]*q[s]+e[r*3+1]*q[3+s]+e[r*3+2]*q[6+s];
    if(!pass){ // distance from the nearest pure turn (kept from step to step), so an unsqueezed jelly pulls on nothing
      float*h=RQ+k*4,m[9];rot(h,m); float o[3]={0,0,0},dd=0; for(int c=0;c<3;c++){float x=m[c],y=m[3+c],z=m[6+c],u=f[c],v=f[3+c],w=f[6+c];o[0]+=y*w-z*v;o[1]+=z*u-x*w;o[2]+=x*v-y*u;dd+=x*u+y*v+z*w;}
      float i=.5f/(ab(dd)+.05f),ox=o[0]*i,oy=o[1]*i,oz=o[2]*i,qx=h[0],qy=h[1],qz=h[2],qw=h[3]; qx+=ox*h[3]+oy*h[2]-oz*h[1];qy+=oy*h[3]+oz*h[0]-ox*h[2];qz+=oz*h[3]+ox*h[1]-oy*h[0];qw-=ox*h[0]+oy*h[1]+oz*h[2]; float il=1/sq(qx*qx+qy*qy+qz*qz+qw*qw);h[0]=qx*il;h[1]=qy*il;h[2]=qz*il;h[3]=qw*il; rot(h,m);
      float l=0;for(int i=0;i<9;i++){P[i]=f[i]-m[i];l+=P[i]*P[i];} l=sq(l); if(l<1e-6f)continue; C=l;for(int i=0;i<9;i++)P[i]/=l; al=am*.5f/VO[k]; }
    else { P[0]=f[4]*f[8]-f[5]*f[7];P[1]=f[5]*f[6]-f[3]*f[8];P[2]=f[3]*f[7]-f[4]*f[6];P[3]=f[2]*f[7]-f[1]*f[8];P[4]=f[0]*f[8]-f[2]*f[6];P[5]=f[1]*f[6]-f[0]*f[7];P[6]=f[1]*f[5]-f[2]*f[4];P[7]=f[2]*f[3]-f[0]*f[5];P[8]=f[0]*f[4]-f[1]*f[3];
      C=f[0]*P[0]+f[1]*P[1]+f[2]*P[2]-gam; al=am*bulk/VO[k]; }
    float g[4][3]; for(int r=0;r<3;r++){ for(int j=0;j<3;j++)g[j+1][r]=P[r*3]*q[j*3]+P[r*3+1]*q[j*3+1]+P[r*3+2]*q[j*3+2]; g[0][r]=-g[1][r]-g[2][r]-g[3][r]; }
    #define L2(v) (v[0]*v[0]+v[1]*v[1]+v[2]*v[2])
    float s=-C/(w0*L2(g[0])+w1*L2(g[1])+w2*L2(g[2])+w3*L2(g[3])+al+1e-12f);
    for(int r=0;r<3;r++){a[r]+=w0*s*g[0][r];b[r]+=w1*s*g[1][r];c[r]+=w2*s*g[2][r];d[r]+=w3*s*g[3][r];}
  } }

#define HS 16384
static int head[HS],nxt[MP],pr[200000][2],npr;
static inline unsigned hk(int x,int y,int z){return ((unsigned)x*73856093u^(unsigned)y*19349663u^(unsigned)z*83492791u)&(HS-1);}
static inline void wall(float*p,float*o,float nx,float ny,float nz,float pen,float mu){ // push out, then grip
  p[0]+=nx*pen;p[1]+=ny*pen;p[2]+=nz*pen; float a=p[0]-o[0],b=p[1]-o[1],c=p[2]-o[2],n=a*nx+b*ny+c*nz; a-=n*nx;b-=n*ny;c-=n*nz; float l=sq(a*a+b*b+c*c)+1e-9f,k=mn(1,mu*pen/l); p[0]-=a*k;p[1]-=b*k;p[2]-=c*k; }
EX int pairs(void){return npr;}
EX void run(float dt,int sub,float mu,float drag){
  float h=dt/sub,ih=1/h,am=1/(mu*h*h),gam=1,D=2*rad,cs=D*1.35f; npr=0;
  for(int i=0;i<HS;i++)head[i]=-1;
  for(int i=0;i<np;i++){float*p=X+i*3;int a=(int)(p[0]/cs+500),b=(int)(p[1]/cs+500),c=(int)(p[2]/cs+500);
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)for(int j=head[hk(a+x,b+y,c+z)];j>=0;j=nxt[j])if(B[j]!=B[i]){float*q=X+j*3,u=p[0]-q[0],v=p[1]-q[1],w=p[2]-q[2];if(u*u+v*v+w*w<cs*cs&&npr<200000){pr[npr][0]=i;pr[npr++][1]=j;}}
    unsigned k=hk(a,b,c);nxt[i]=head[k];head[k]=i;}
  float kd=1-1/(1+drag*h),air=1/(1+.25f*h);
  for(int s=0;s<sub;s++){
    for(int i=0;i<np*3;i+=3){V[i+1]-=9.8f*h;for(int k=0;k<3;k++){O[i+k]=X[i+k];X[i+k]+=V[i+k]*h;}}
    if(s&1)for(int k=nt-1;k>=0;k--)tet(k,am,gam);else for(int k=0;k<nt;k++)tet(k,am,gam);
    for(int k=0;k<hn;k++){int i=hi_[k]*3;float d[3]={hx+ho[k*3]-X[i],hy+ho[k*3+1]-X[i+1],hz+ho[k*3+2]-X[i+2]},l=sq(L2(d))+1e-9f,q=mn(.2f,.02f/l);for(int c=0;c<3;c++)X[i+c]+=d[c]*q;}
    for(int k=0;k<npr;k++){int i=pr[k][0],j=pr[k][1];float*p=X+i*3,*q=X+j*3,d[3]={p[0]-q[0],p[1]-q[1],p[2]-q[2]},l2=L2(d);if(l2>=D*D||l2<1e-10f)continue;float l=sq(l2),pen=mn(D-l,.02f),wi=W[i]/(W[i]+W[j]),wj=1-wi;
      float n[3]={d[0]/l,d[1]/l,d[2]/l},t[3],nn=0;for(int c=0;c<3;c++){t[c]=(p[c]-O[i*3+c])-(q[c]-O[j*3+c]);nn+=t[c]*n[c];}for(int c=0;c<3;c++)t[c]-=nn*n[c];float tl=sq(L2(t))+1e-9f,g=mn(1,.35f*pen/tl);
      for(int c=0;c<3;c++){float m=n[c]*pen-t[c]*g;p[c]+=m*wi;q[c]-=m*wj;}}
    for(int i=0;i<np;i++){float*p=X+i*3,*o=O+i*3;
      if(scene==1)for(int r=0;r<4;r++)if(p[2]>-1.75f&&p[2]<1.75f){float dx=p[0]-(r-1.5f)*.98f,dy=p[1]-1.55f,l=sq(dx*dx+dy*dy)+1e-9f,q=.11f+rad-l;if(q>0)wall(p,o,dx/l,dy/l,0,q,.08f);}
      {float l=sq(p[0]*p[0]+p[2]*p[2])+1e-9f,q=l-(jar-rad);if(q>0&&(scene!=2||p[1]<4.2f))wall(p,o,-p[0]/l,0,-p[2]/l,q,.12f);}
      if(p[1]<rad)wall(p,o,0,1,0,rad-p[1],.7f); }
    for(int i=0;i<np*3;i++){float v=(X[i]-O[i])*ih*air;V[i]=mx(-14,mn(14,v));}
    for(int k=0;k<ne;k++){int i=E[k*2],j=E[k*2+1];float*p=X+i*3,*q=X+j*3,*a=V+i*3,*b=V+j*3,d[3]={q[0]-p[0],q[1]-p[1],q[2]-p[2]},l2=L2(d)+1e-9f,r=((b[0]-a[0])*d[0]+(b[1]-a[1])*d[1]+(b[2]-a[2])*d[2])/l2*kd,wi=W[i]/(W[i]+W[j]);for(int c=0;c<3;c++){a[c]+=d[c]*r*wi;b[c]-=d[c]*r*(1-wi);}}
    // no bouncing: a jelly may ooze back up, but never springs off what it landed on
    float my[32],ms[32],cut[32];int hb=hn?B[hi_[0]]:-1;for(int k=0;k<32;k++)my[k]=ms[k]=0;for(int i=0;i<np;i++)if(W[i]>0){float m=1/W[i];my[B[i]]+=V[i*3+1]*m;ms[B[i]]+=m;}
    for(int k=0;k<32;k++){float v=ms[k]>0?my[k]/ms[k]:0;cut[k]=k==hb?0:v>rise?v-rise:v<-5.5f?v+5.5f:0;}for(int i=0;i<np;i++)V[i*3+1]-=cut[B[i]];
  } }
// the smooth skin: each point follows the stretch and turn of the few inner points nearest to it
EX void skin(void){
  for(int i=0;i<np*9;i++)FP[i]=0;
  for(int k=0;k<nt;k++){int*t=T+k*4;float*q=Q+k*9,*a=X+t[0]*3,e[9],f[9];for(int r=0;r<3;r++)for(int j=0;j<3;j++)e[r*3+j]=X[t[j+1]*3+r]-a[r];
    for(int r=0;r<3;r++)for(int s=0;s<3;s++)f[r*3+s]=(e[r*3]*q[s]+e[r*3+1]*q[3+s]+e[r*3+2]*q[6+s])*VO[k]*.25f; for(int c=0;c<4;c++){float*o=FP+t[c]*9;for(int i=0;i<9;i++)o[i]+=f[i];}}
  for(int i=0;i<np;i++)for(int k=0;k<9;k++)FP[i*9+k]*=W[i];
  for(int i=0;i<nv;i++){float o[3]={0,0,0};for(int k=0;k<NW;k++){int j=WI[i*NW+k];float w=WW[i*NW+k],*f=FP+j*9,*x=X+j*3,*r=R+j*3,a=RV[i*3]-r[0],b=RV[i*3+1]-r[1],c=RV[i*3+2]-r[2];for(int q=0;q<3;q++)o[q]+=w*(x[q]+f[q*3]*a+f[q*3+1]*b+f[q*3+2]*c);}
    PO[i*3]=o[0];PO[i*3+1]=mx(o[1],.004f);PO[i*3+2]=o[2];NO[i*3]=NO[i*3+1]=NO[i*3+2]=0;}
  for(int i=0;i<ni;i+=3){float*a=PO+IX[i]*3,*b=PO+IX[i+1]*3,*c=PO+IX[i+2]*3,u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2],N[3]={v*z-w*y,w*x-u*z,u*y-v*x};for(int e=0;e<3;e++)for(int k=0;k<3;k++)NO[IX[i+e]*3+k]+=N[k];}
  for(int i=0;i<nv*3;i+=3){float l=1/(sq(L2((NO+i)))+1e-12f);NO[i]*=l;NO[i+1]*=l;NO[i+2]*=l;}
}
