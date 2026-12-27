#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <pthread.h>
#define W 2048
#define H 640
static float hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777216.f;}
static float ns(float x,float y,float z){int a=floorf(x),b=floorf(y),c=floorf(z);float u=x-a,v=y-b,w=z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
#define M(p,q,t) ((p)+((q)-(p))*(t))
 return M(M(M(hs(a,b,c),hs(a+1,b,c),u),M(hs(a,b+1,c),hs(a+1,b+1,c),u),v),M(M(hs(a,b,c+1),hs(a+1,b,c+1),u),M(hs(a,b+1,c+1),hs(a+1,b+1,c+1),u),v),w);}
static float fb(float x,float y,float z,int o){float s=0,a=.5;for(int i=0;i<o;i++){s+=a*ns(x,y,z);x=x*2.03f+7.1f;y=y*2.03f+3.7f;z=z*2.03f+1.9f;a*=.5f;}return s;}
/* metres/1000 */
static const float B=.9f,T=2.5f;
static float den(float x,float y,float z,int o){float h=(y-B)/(T-B);if(h<0||h>1)return 0;float c=fb(x*.50f+31,0,z*.50f+17,3);float cov=(c-.50f)*3.0f;{float rr=sqrtf(x*x+z*z);float k=(rr-1.3f)/2.2f;cov*=k<0?0:k>1?1:k;}if(cov<=0)return 0;if(cov>1)cov=1;float shape=fminf(h*9,1)*powf(fmaxf(1-h/(.22f+.78f*cov),0),.55f);float d=shape*cov-(1-fb(x*3.f,y*3.4f,z*3.f,o))*.62f+.12f;return d>0?fminf(d*3.2f,1):0;}
static float SX,SY,SZ;static float*im;static int ny=0;static pthread_mutex_t m=PTHREAD_MUTEX_INITIALIZER;
void*work(void*_){for(;;){pthread_mutex_lock(&m);int j=ny++;pthread_mutex_unlock(&m);if(j>=H)break;
 for(int i=0;i<W;i++){float el=(1-(j+.5f)/H);el=el*el*1.5708f;/* more rows near the horizon */float az=((i+.5f)/W)*6.2831853f;float dy=sinf(el),c=cosf(el),dx=sinf(az)*c,dz=-cosf(az)*c;
  float mu=dx*SX+dy*SY+dz*SZ;float t=powf(1-dy,3.2f);
  float w=.5f+.5f*(-dz/sqrtf(dx*dx+dz*dz+1e-6f));w=w*w;float a0=powf(1-dy,5.f),a1=powf(1-dy,16.f);
  float r=.10f+.20f*t,g=.10f+.13f*t,b=.34f+.28f*t; r+=a0*(.34f+.26f*w);g+=a0*(.14f+.16f*w);b+=a0*(.10f-.06f*w); r+=a1*(.10f+.26f*w);g+=a1*(.10f+.34f*w);b+=a1*(.10f-.02f*w);
  {int si=(int)(az*330),sj=(int)(el*330);float q=hs(si,sj,9);if(q>.9975f&&dy>.32f){float k=(q-.9975f)*400*fminf((dy-.32f)*2.5f,1);r+=k*.5f;g+=k*.5f;b+=k*.55f;}}
  float gl=powf(fmaxf(mu,0),5)*.10f+powf(fmaxf(mu,0),30)*.16f;r+=gl;g+=gl*.72f;b+=gl*.40f;
  if(dy>.02f){float a=B/dy,e=fminf(T/dy,34);int n=96;float st=(e-a)/n;float tr=1,L=0,A=0,far=0;
   float jt=hs(i,j,3);if(a<30)for(int k=0;k<n&&tr>.02f;k++){float q=a+(k+jt)*st;float x=dx*q,y=dy*q,z=dz*q;float d=den(x,y,z,6);if(d<=0)continue;
    float od=0;for(int s=1;s<=6;s++){float u=s*s*.022f;od+=den(x+SX*u,y+SY*u,z+SZ*u,3)*(.022f*(2*s-1));}
    float h=(y-B)/(T-B);float lit=.72f*expf(-od*7.f)+.28f*expf(-od*1.6f);lit*=.62f+.38f*(1-expf(-d*5));float ph=1+.9f*powf(fmaxf(mu,0),8);
    float al=1-expf(-d*st*26);L+=tr*al*lit*ph;A+=tr*al*(.80f+.20f*h);far+=tr*al*q;tr*=1-al;}
   float al=1-tr;if(al>0){far/=al;float f=1-expf(-far*.055f);float cr=L*1.30f+A*.42f,cg=L*.72f+A*.30f,cb=L*.62f+A*.56f;
    cr=cr*(1-f)+al*f*r;cg=cg*(1-f)+al*f*g;cb=cb*(1-f)+al*f*b;r=r*tr+cr;g=g*tr+cg;b=b*tr+cb;}}
  float*o=im+3*(j*W+i);o[0]=r;o[1]=g;o[2]=b;}}return 0;}
int main(){float l=sqrtf(.62f*.62f+.55f*.55f+.56f*.56f);SX=.12f;SY=.10f;SZ=-.988f;l=l;im=malloc(12*W*H);pthread_t a,b;pthread_create(&a,0,work,0);pthread_create(&b,0,work,0);pthread_join(a,0);pthread_join(b,0);FILE*f=fopen("sky_b.f","wb");fwrite(im,12,W*H,f);fclose(f);}
