from geokit import *
# 0 mosaic tile 1 chrome/plastic 2 concrete 3 fabric 4 teal 5 lime 6 lavender 7 red 8 blue 9 lamp
FL=-1.0;H=7.6;X=7.2;ZF,ZB=-12.5,5.5
deck(2)
poly((0,-.01,0),UX,UZ,box(-1.1,2.3,1.1,ZB),2,(0,1,0),.8)
for s in(-1,1): poly((s*1.1,0,0),UZ,UY,box(2.3,FL,ZB,-.01),2,(s,0,0),.4)
# wet concrete walkway down the left side
poly((0,-.005,0),UX,UZ,box(-X,-7.6,-4.9,ZB),2,(0,1,0),.8);poly((-4.9,0,0),UZ,UY,box(-7.6,FL,ZB,-.005),0,(1,0,0),.7);poly((0,0,-7.6),UX,UY,box(-X,FL,-4.9,-.005),0,(0,0,-1),.4)
R=.74;holes=[(-2.6,5.0),(-.6,5.35),(1.4,5.7)];hr=[(-5.2,5.5)]
fw=box(-X,FL,X,H)
for a,b in holes: fw=fw.difference(Point(a,b).buffer(R*.97,quad_segs=8))
poly((0,0,ZF),UX,UY,fw,0,(0,0,1),1.)
rw=box(ZF,FL,ZB,H)
for a,b in hr: rw=rw.difference(Point(a,b).buffer(R*.97,quad_segs=8))
poly((X,0,0),UZ,UY,rw,0,(-1,0,0),1.);poly((-X,0,0),UZ,UY,box(ZF,FL,ZB,H),0,(1,0,0),1.);poly((0,0,ZB),UX,UY,box(-X,FL,X,H),0,(0,0,-1),.7)
L_=unary_union([box(x-.55,z-.55,x+.55,z+.55) for x,z in((-3.6,-8.6),(3.2,-3.4),(-3.6,1.6))])
poly((0,H,0),UX,UZ,box(-X,ZF,X,ZB).difference(L_),2,(0,-1,0),.45);poly((0,H-.03,0),UX,UZ,L_.buffer(.05),9,(0,-1,0),.3)
def bend(P,n):
    P=np.array(P,float);t=np.linspace(0,len(P)-1,n);i=np.minimum(t.astype(int),len(P)-2);f=(t-i)[:,None];g=lambda k:P[np.clip(k,0,len(P)-1)]
    a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f**2+(-a+3*b-3*c+d)*f**3)
def slide(P,r,m,n=34,seg=20,rings=()):
    p=bend(P,n);tube(p,r,m,.8,seg);q=patches[-1];t=p[-1]-p[-2];t/=np.linalg.norm(t);W_=seg+1
    # scooped mouth: the underside runs on past the top
    for k,a in((n-1,1.),(n-2,.55),(n-3,.22)):
        i=np.arange(k*W_,(k+1)*W_);q['P'][i]+=t*((-q['N'][i,1]*.95+.1)*r*a)[:,None]
    inn=dict(q);inn['N']=-q['N'];inn['P']=q['P']-q['N']*.045;inn['d']=.45;patches.append(inn)
    k=np.arange(W_)+(n-1)*W_;PP=np.vstack([q['P'][k],inn['P'][k]]);T=[]
    for j in range(seg):T+=[[j,j+1,W_+j],[j+1,W_+1+j,W_+j]]
    patches.append(dict(P=PP,N=np.tile(t,(len(PP),1)),uv=np.vstack([np.c_[np.arange(W_)*.2,np.zeros(W_)],np.c_[np.arange(W_)*.2,np.full(W_,.045)]]),T=np.array(T),mat=m,d=1.))
    for i in rings:
        d=p[i+1]-p[i-1];d/=np.linalg.norm(d);tube([p[i]-d*.045,p[i]-d*.04,p[i]+d*.04,p[i]+d*.045],r+.075,m,.4,seg);w=patches[-1]
        w['P'][:W_]-=w['N'][:W_]*.08;w['P'][-W_:]-=w['N'][-W_:]*.08
for (x,y),m,s in zip(holes,(5,4,7),(-.25,0.,.25)):
    slide([(x,y,ZF-.7),(x,y,ZF+.35),(x+s*.3,y-.55,ZF+1.25),(x+s*.7,y-1.9,ZF+1.95),(x+s,y-3.3,ZF+2.65),(x+s*1.3,.82,ZF+3.55),(x+s*1.5,.55,ZF+4.6),(x+s*1.6,.5,ZF+5.3)],R,m,rings=(3,12,22))
z,y=hr[0];slide([(X+.7,y,z),(X-.35,y,z),(X-1.25,y-.6,z+.1),(X-1.9,y-1.9,z+.3),(X-2.3,y-3.2,z+.75),(X-2.75,.85,z+1.5),(X-3.35,.56,z+2.35),(X-3.75,.5,z+2.9)],R,6,rings=(3,12,22))
def dome(x,z,r,h,m):
    revolve(x,z,[(r*.93,FL),(r*.99,-.35),(r,0),(r*.985,h*.45),(r*.93,h*.70),(r*.80,h*.87),(r*.58,h*.96),(r*.3,h*.995),(1e-4,h)],m,.8,24)
dome(-2.75,-4.9,.86,.62,6);dome(.1,-4.6,.66,.46,5);dome(5.6,-.6,.80,.58,7);dome(-3.6,-1.6,.62,.42,8);dome(5.3,2.6,.9,.62,4)
def rope(a,b,cols):
    a=np.array(a);b=np.array(b);L=np.linalg.norm(b-a);n=int(L/.105);d=(b-a)/L
    for c,(m,f0,f1) in enumerate(cols):
        k0,k1=int(n*f0),int(n*f1);path=[];rad=[]
        for k in range(k0,k1):
            for o,q in((.004,.035),(.022,.066),(.083,.066),(.101,.035)): path.append(a+d*(k*.105+o));rad.append(q)
        tube(path,1.,m,.35,8);p=patches[-1];r=np.repeat(rad,9)[:,None];p['P']-=p['N']*(1-r);p['uv']=p['uv']*[.066,1]
y=-.165
rope((-4.85,y,-3.35),(X,y,-3.35),((7,0,.32),(8,.32,.62),(1,.62,.74),(7,.74,1)))
rope((2.55,y,-3.2),(2.55,y,ZB),((8,0,.4),(1,.4,.55),(7,.55,1)))
# chrome: walkway rail and pool ladders
def rail(x,z0,z1,h=.92):
    tube([(x,0,z0),(x,h-.12,z0),(x,h-.03,z0+(.04 if z1>z0 else -.04)),(x,h,z0+(.13 if z1>z0 else -.13)),(x,h,z1-(.13 if z1>z0 else -.13)),(x,h-.03,z1-(.04 if z1>z0 else -.04)),(x,h-.12,z1),(x,0,z1)],.034,1,1.,8)
rail(-5.05,-7.2,-4.4);rail(-5.05,-2.4,1.0)
def ladder(x,z,dx,dz):
    d=np.array([dx,0,dz],float);w=np.array([-dz,0,dx],float)*.26;o=np.array([x,0,z],float)
    for s in(-1,1):
        a=np.linspace(pi,0,9);tube([o+w*s-d*.42]+[o+w*s-d*.12+d*.30*math.cos(q)+np.array([0,.55+.28*math.sin(q),0]) for q in a]+[o+w*s+d*.18+np.array([0,-.95,0])],.024,1,1.,7)
    for y in(-.12,-.42,-.72):
        c=o+d*.18;bx(c[0],y,c[2],.10+abs(w[0])*2,.035,.10+abs(w[2])*2,1,dens=.6)
ladder(-4.9,-3.75,1,0);ladder(1.9,.95,1,0)
NF=len(patches);furniture();NSHIP=len(patches)
