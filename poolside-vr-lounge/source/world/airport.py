from hp import *
import json,base64,struct
from shapely.geometry import Polygon,LineString,box,Point
import mapbox_earcut as ec
# ---------- flat things: x,z,u,v,type. 0 runway 1 taxiway 2 concrete stand 3 white paint 4 yellow paint 5 road 6 car park 7 red paint 8 black
F=[];FT=[];k0=0
def tri(P,uv,T,t):
    global k0
    F.append(np.c_[np.asarray(P,float),np.asarray(uv,float),np.full(len(P),t)]);FT.append(np.asarray(T)+k0);k0+=len(P)
def poly(g,t):
    for q in(g.geoms if hasattr(g,'geoms') else [g]):
        if q.is_empty or q.geom_type!='Polygon': continue
        R=[A(q.exterior.coords)[:-1]]+[A(i.coords)[:-1] for i in q.interiors];v=np.concatenate(R);T=ec.triangulate_float64(v,np.cumsum([len(x) for x in R]).astype(np.uint32)).reshape(-1,3);tri(v,v,T,t)
def ribbon(P,w,t):
    P=np.asarray(P,float);d=np.gradient(P,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];n=np.c_[-d[:,1],d[:,0]];s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];v=np.stack([P-n*w/2,P+n*w/2],1).reshape(-1,2);uv=np.stack([np.stack([np.full(len(P),-w/2),s],-1),np.stack([np.full(len(P),w/2),s],-1)],1).reshape(-1,2);i=np.arange(len(P)-1)[:,None]*2;tri(v,uv,np.concatenate([i+[0,1,2],i+[1,3,2]]),t)
def bez(a,b,c,d,n=18): t=np.linspace(0,1,n)[:,None];a,b,c,d=map(A,(a,b,c,d));return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
RL=1750
ribbon([(0,z) for z in np.linspace(RL,-RL,36)],60,1);ribbon([(0,z) for z in np.linspace(RL,-RL,36)],45,0)
for z,s in((RL+60,1),(-RL-60,-1)): poly(box(-22,min(z-60,z),22,max(z-60,z)+0) if s>0 else box(-22,z,22,z+60),1)
TX_=-190
def strip(P,w,yl=True):
    ribbon(P,w,1)
    if yl: ribbon(P,.45,4)
strip([(TX_,z) for z in np.linspace(1790,-1790,40)],23)
strip([(TX_-85,z) for z in np.linspace(1150,-1100,30)],23)
for z in(1715,1000,420,-300,-1000,-1715):
    strip([(TX_,z),(-150,z),(-60,z),(-30,z)],23);strip(bez((TX_,z+48),(TX_,z+18),(TX_+18,z),(TX_+48,z)),13);strip(bez((TX_,z-48),(TX_,z-18),(TX_+18,z),(TX_+48,z)),13)
    for q in(0,1.2): poly(box(-88-q,z-11.5,-87.5-q,z+11.5),4)
    for i in range(12): poly(box(-86.2,z-11.2+i*1.95,-85.6,z-10.1+i*1.95),4)
for z in(1715,-1715): strip(bez((-60,z),(-20,z),(0,z-math.copysign(5,z)),(0,z-math.copysign(70,z))),20)
for z in(1100,300,-500,-1050): strip([(TX_,z),(TX_-85,z)],23)
# apron
poly(box(-1020,-330,-262,1000),2)
GX=[-640+44*i for i in range(-7,8)] # stands on the pier's north side at z=300, south side at z=334
PZN,PZS=300.,336.
for i,x in enumerate(GX):
    for s,z0 in((-1,PZN-12),(1,PZS+12)):
        ribbon([(x,z0+s*q) for q in np.linspace(0,62,8)],.35,4);[poly(box(x-3+0,z0+s*(4+3*q)-.15,x+3,z0+s*(4+3*q)+.15),4) for q in range(3)]
        ribbon(bez((x,z0+s*62),(x,z0+s*80),(x+16,z0+s*92),(x+40,z0+s*92)),.35,4)
        for q in(-20.5,20.5): ribbon([(x+q,z0+s*2),(x+q,z0+s*60)],.25,7)
        for d in(8,24): # red hatching under the bridge
            pass
        for q in range(7): ribbon([(x+9+q*1.6,z0+s*1.),(x+9+q*1.6+3,z0+s*7)],.22,7)
for z in(PZN-105,PZS+105): ribbon([(x,z) for x in np.linspace(-1000,-275,20)],.45,4);ribbon([(-262,z),(TX_-85,z)],23,1);ribbon([(-262,z),(TX_-85,z)],.45,4)
for s,z in((-1,PZN-5.5),(1,PZS+5.5)): ribbon([(-990,z),(-330,z)],7.5,5)
ribbon([(-1008,-300),(-1008,980)],9,5)
# runway digits and marks
def seg(ch,cx,cz,s,dr,w=3.,h=9.): # blocky numerals, dr=+1 read when landing north
    D={'3':[(0,0,w,1),(0,h/2-.5,w,1),(0,h-1,w,1),(w-1,0,1,h)],'6':[(0,0,w,1),(0,h/2-.5,w,1),(0,h-1,w,1),(0,0,1,h),(w-1,0,1,h/2)],'1':[(w/2-.5,0,1,h)],'8':[(0,0,w,1),(0,h/2-.5,w,1),(0,h-1,w,1),(0,0,1,h),(w-1,0,1,h)]}
    for x,y,a,b in D[ch]:
        X0,X1=sorted([cx+dr*(x-w/2)*s,cx+dr*(x+a-w/2)*s]);Z_=sorted([cz-dr*y*s,cz-dr*(y+b)*s]);poly(box(X0,Z_[0],X1,Z_[1]),3)
for ch,x in(('3',-5),('6',5)): seg(ch,x,RL-48,1.5,1)
for ch,x in(('1',5),('8',-5)): seg(ch,x,-RL+48,1.5,-1)
# car park and access road
poly(box(-1330,150,-1110,480),6);ribbon(bez((-1100,1400),(-1090,900),(-1070,800),(-1070,560),20),12,5);ribbon([(-1070,560),(-1070,60)],14,5);ribbon([(-1070,310),(-1110,310)],10,5)
FV=np.concatenate(F);FI=np.concatenate(FT)
# ---------- things that stand up. Origin on the ground, forward -z. Materials as the plane: 0 paint 1 metal 2 glass 3 rubber 4 light
NODES={}
def node(n): NODES[n]=NODES.get(n) or Mesh();return NODES[n]
WH=(.80,.81,.80);GR=(.42,.44,.46);DK=(.04,.043,.05);YE=(.85,.52,.02);ST=(.45,.46,.48);RB=(.028,.028,.03);TE=(.02,.22,.25);OR=(.80,.22,.03);BL=(.03,.10,.24);CO=(.52,.52,.50)
def whl(m,x,y,z,r,w):
    lathe(m,[(-w/2,1e-3),(-w/2,r*.55),(-w/2+.01,r*.62),(-w/2,r*.86),(-w/2+w*.18,r),(w/2-w*.18,r),(w/2,r*.86),(w/2-.01,r*.62),(w/2,r*.55),(w/2,1e-3)],(x,y,z),(1,0,0),RB,3,36,hard=(1,8));
    for s in(1,-1): lathe(m,[(s*(w/2+.004),1e-3),(s*(w/2+.004),r*.18),(s*(w/2-.03),r*.3),(s*(w/2+.002),r*.54)],(x,y,z),(1,0,0),(.7,.7,.7),1,30,flip=s<0)
def lamps(m,x,y,z,s=1,w=.6):
    for k in(-1,1): rbox(m,(x+k*w,y,z),(.18,.10,.05),.02,(1,.95,.85) if s<0 else (.8,.03,.02),4,seg=2)
def cabin(m,c,sz,col,rake=.12): # glazed cab
    x,y,z=c;w,h,d=sz;rbox(m,(x,y-h*.28,z),(w,h*.44,d),.05,col,0);rbox(m,(x,y+h*.47,z+.02),(w,h*.07,d*.96),.03,col,0);rbox(m,(x,y+h*.18,z),(w*.94,h*.52,d*.93),.05,DK,2)
    for s in(1,-1):
        for q in(-.46,0.02,.46): rbox(m,(x+s*w*.47,y+h*.18,z+q*d),(.05,h*.56,.06),.015,col,0,seg=1)
# baggage tug, cart, belt loader, catering truck, fuel truck, pushback, bus, follow-me, car, gpu
T=node('tug');rbox(T,(0,.55,0),(1.35,.55,2.7),.08,YE,0);rbox(T,(0,.92,-.75),(1.25,.30,1.1),.08,YE,0);rbox(T,(0,.80,.25),(1.0,.12,.6),.05,DK,3);rbox(T,(0,1.12,.52),(.9,.5,.12),.05,DK,3);[pipe(T,[(s*.6,.8,-.15),(s*.58,1.95,-.05)],.025,DK,3,8) for s in(1,-1)];[pipe(T,[(s*.6,.8,.9),(s*.58,1.95,.85)],.025,DK,3,8) for s in(1,-1)];rbox(T,(0,1.98,.40),(1.3,.05,1.15),.02,WH,0);[whl(T,s*.58,.30,z,.30,.24) for s in(1,-1) for z in(-.9,.9)];lamps(T,0,.72,-1.36,-1,.45);lamps(T,0,.6,1.36,1,.5);pipe(T,[(0,.95,-.1),(0,1.18,.10)],.02,DK,3,8);pipe(T,[(.18*math.cos(a),1.2+.10*math.sin(a),.12+.14*math.sin(a)) for a in np.linspace(0,2*pi,20)[:-1]],.014,DK,3,6,closed=True);lathe(T,[(0,.05),(.08,.045),(.10,.01)],(0,2.0,.4),(0,1,0),(1,.45,.02),4,16)
C=node('cart');rbox(C,(0,.50,0),(1.5,.10,3.0),.03,GR,1);[rbox(C,(s*.72,1.15,z),(.05,1.25,.05),.015,GR,1,seg=1) for s in(1,-1) for z in(-1.4,0,1.4)];rbox(C,(0,1.80,0),(1.55,.05,3.05),.02,TE,0);rbox(C,(0,1.15,1.42),(1.4,1.2,.03),.01,TE,0);rbox(C,(0,1.15,-1.42),(1.4,1.2,.03),.01,TE,0);[whl(C,s*.62,.23,z,.23,.16) for s in(1,-1) for z in(-1.1,1.1)];pipe(C,[(0,.45,-1.5),(0,.42,-2.1)],.03,DK,3,8)
rg=np.random.default_rng(2)
for i in range(11):
    c=[(.10,.12,.16),(.45,.06,.05),(.05,.16,.30),(.16,.16,.16),(.62,.40,.08),(.10,.28,.16)][rg.integers(0,6)];w=rg.uniform(.38,.55);rbox(C,(rg.uniform(-.42,.42),.56+.13+.27*(i%3),-1.15+(i//3)*.72+rg.uniform(-.06,.06)),(w,.25,.66),.05,c,0,ry(rg.uniform(-.25,.25)),2)
L=node('belt');rbox(L,(0,.62,0),(1.9,.42,5.2),.08,YE,0);cabin(L,(-.52,1.35,-1.3),(.8,1.15,1.3),YE);[whl(L,s*.85,.36,z,.36,.26) for s in(1,-1) for z in(-1.7,1.6)];M_=rx(.20);rbox(L,(.42,1.75,-.4),(.86,.22,7.6),.06,GR,1,M_);rbox(L,(.42,1.875,-.4),(.66,.02,7.5),.008,DK,3,M_);[pipe(L,[A([.42+s*.42,1.75,-.4])+M_@A([0,.12,z]) for z in(-3.7,-3.5,3.5,3.7)],.02,YE,0,8) for s in(1,-1)];[rbox(L,A([.42,1.75,-.4])+M_@A([0,.13,z]),(.6,.02,.05),.006,GR,1,M_,1) for z in np.linspace(-3.4,3.4,16)];pipe(L,[(.42,.8,-1.5),(.42,2.2,-2.0)],.05,ST,1,10)
K=node('cater');rbox(K,(0,.85,.3),(2.3,.35,7.2),.06,DK,3);cabin(K,(0,1.75,-3.1),(2.3,1.9,1.7),WH);z0=.7;[ (pipe(K,[(s*.95,1.05,-1.4+z0),(s*.95,3.0,1.8+z0)],.06,ST,1,10),pipe(K,[(s*.95,1.05,1.8+z0),(s*.95,3.0,-1.4+z0)],.06,ST,1,10)) for s in(1,-1)];rbox(K,(0,4.25,z0),(2.45,2.35,5.4),.08,WH,0);rbox(K,(0,4.0,z0),(2.47,.7,5.42),.05,TE,0);rbox(K,(0,3.05,-2.6),(2.3,.10,1.5),.03,GR,1);[pipe(K,[(s*1.1,3.1,-3.3),(s*1.1,4.1,-3.3),(s*1.1,4.1,-2.0)],.025,YE,0,8) for s in(1,-1)];[whl(K,s*1.0,.5,z,.5,.3) for s in(1,-1) for z in(-3.0,2.6)];lamps(K,0,1.05,-3.97,-1,.85);[rbox(K,(s*1.24,4.25,z0+q),(.02,2.2,.04),.005,GR,1,seg=1) for s in(1,-1) for q in np.linspace(-2.4,2.4,7)]
Fu=node('fuel');rbox(Fu,(0,.85,.6),(2.4,.3,9.2),.05,DK,3);cabin(Fu,(0,1.85,-3.6),(2.45,2.0,1.9),WH);G=[np.stack([1.2*np.sign(np.cos(a))*np.abs(np.cos(a))**.75*q,2.05+.95*np.sign(np.sin(a))*np.abs(np.sin(a))**.75*q,np.full(40,z)],-1) for a in[np.linspace(0,2*pi,41)[:-1]] for z,q in((-2.35,.02),(-2.35,.85),(-2.3,.96),(-2.2,1),(5.1,1),(5.2,.96),(5.25,.85),(5.25,.02))];loft(Fu,G,WH,0,True,flip=True);rbox(Fu,(0,2.05,1.4),(2.43,.35,7.2),.1,OR,0);[pipe(Fu,[(s*.55,3.05,-2),(s*.55,3.3,-1.9),(s*.55,3.3,4.9),(s*.55,3.05,5)],.025,ST,1,8) for s in(1,-1)];[whl(Fu,s*1.05,.52,z,.52,.32) for s in(1,-1) for z in(-3.4,2.6,3.9)];lamps(Fu,0,1.1,-4.58,-1,.9);rbox(Fu,(1.15,1.2,.2),(.3,.7,1.4),.04,GR,1);[pipe(Fu,[(1.2+.25*math.cos(a)*0,1.2+.28*math.sin(a),.2+.28*math.cos(a)) for a in np.linspace(0,2*pi,24)[:-1]],.05,DK,3,8,closed=True)]
Pu=node('push');rbox(Pu,(0,.72,0),(2.6,.62,6.6),.12,YE,0);rbox(Pu,(0,1.08,1.2),(2.4,.2,3.8),.08,YE,0);cabin(Pu,(0,1.75,-1.9),(2.1,1.35,1.8),YE);[whl(Pu,s*1.12,.55,z,.55,.42) for s in(1,-1) for z in(-2.0,2.0)];lamps(Pu,0,.8,-3.32,-1,.95);lathe(Pu,[(0,.06),(.10,.05),(.12,.01)],(0,2.5,-1.9),(0,1,0),(1,.45,.02),4,18);[rbox(Pu,(-1.3+.2+i*.4,.62,3.31),(.2,.3,.02),.005,DK,3,seg=1) for i in range(7)]
Bu=node('bus');rbox(Bu,(0,1.75,0),(2.9,2.6,12.4),.16,WH,0,seg=4);rbox(Bu,(0,2.12,0),(2.93,1.15,12.0),.08,DK,2);rbox(Bu,(0,.95,0),(2.92,.35,12.42),.1,TE,0);[rbox(Bu,(s*1.47,1.75,z),(.03,2.3,.06),.01,GR,1,seg=1) for s in(1,-1) for z in np.linspace(-5.4,5.4,10)];[whl(Bu,s*1.25,.5,z,.5,.35) for s in(1,-1) for z in(-3.9,4.1)];lamps(Bu,0,.9,-6.2,-1,1.1);lamps(Bu,0,.9,6.2,1,1.1);rbox(Bu,(0,2.85,-6.21),(1.6,.28,.03),.01,(1,.45,.02),4,seg=1);rbox(Bu,(0,3.12,1),(1.8,.22,3.4),.08,WH,0)
def carbody(m,col):
    pr=[(-2.15,.42),(-2.2,.62),(-2.05,.82),(-1.15,.95),(-.55,1.38),(.65,1.42),(1.55,1.02),(2.1,.96),(2.18,.62),(2.1,.38)];G=[]
    for x,k in((-.88,.93),(-.86,.97),(-.78,1.),(-.4,1.012),(.4,1.012),(.78,1.),(.86,.97),(.88,.93)): G.append([(x*(1-.16*max(0,(y-.9)/.5)),.3+(y-.3)*k,z*(k*.3+.7)) for z,y in pr])
    loft(m,A(G),col,0,True,flip=False);[cap(m,A(g),col,0,(s,0,0)) for g,s in((G[0],-1),(G[-1],1))]
    rbox(m,(0,1.14,.05),(1.55,.40,1.9),.12,DK,2);rbox(m,(0,1.40,.08),(1.30,.05,1.15),.02,col,0);[whl(m,s*.80,.32,z,.32,.21) for s in(1,-1) for z in(-1.35,1.35)];lamps(m,0,.68,-2.16,-1,.62);lamps(m,0,.78,2.12,1,.62)
carbody(node('car'),(1,1,1));fm=node('follow');carbody(fm,YE);rbox(fm,(0,1.62,.2),(1.3,.34,.10),.03,DK,3);rbox(fm,(0,1.62,.255),(1.1,.22,.02),.005,(1,.55,.05),4,seg=1);[rbox(fm,(s*.885,.62,-1+i*.36+(.18 if j else 0)),(.01,.12,.18),.002,DK,3,seg=1) for s in(1,-1) for i in range(6) for j in(0,)]
Gp=node('gpu');rbox(Gp,(0,.85,0),(1.5,1.0,2.6),.07,WH,0);rbox(Gp,(0,.40,0),(1.5,.12,2.8),.03,DK,3);[whl(Gp,s*.65,.25,z,.25,.16) for s in(1,-1) for z in(-.9,.9)];[rbox(Gp,(s*.755,.9,-.7+i*.1),(.01,.6,.04),.004,DK,3,seg=1) for s in(1,-1) for i in range(14)];pipe(Gp,[(0,.6,-1.3),(.2,.10,-2.2),(-.4,.07,-3.6),(.1,.07,-5.0),(.0,.06,-6.0)],.045,DK,3,8)
Co=node('cone');rbox(Co,(0,.02,0),(.38,.04,.38),.01,DK,3);lathe(Co,[(.03,.15),(.28,.095)],(0,0,0),(0,1,0),OR,0,18);lathe(Co,[(.28,.095),(.45,.06)],(0,0,0),(0,1,0),(.9,.9,.9),0,18);lathe(Co,[(.45,.06),(.72,.02),(.73,1e-3)],(0,0,0),(0,1,0),OR,0,18)
Lm=node('mast');cyl(Lm,(0,0,0),(0,24,0),.32,ST,1,20,0,.16);cyl(Lm,(0,0,0),(0,.6,0),.6,CO,0,20,.05);rbox(Lm,(0,24.1,0),(4.6,.16,.5),.04,GR,1);[rbox(Lm,(-2.1+i*.6,23.8,s*.45),(.46,.12,.36),.04,DK,3,rx(s*.5)) for i in range(8) for s in(1,-1)];[rbox(Lm,(-2.1+i*.6,23.72,s*.47),(.38,.04,.28),.01,(1,.93,.78),4,rx(s*.5),1) for i in range(8) for s in(1,-1)];[pipe(Lm,[(.2,y,.3),(-.2,y,.3)],.015,GR,1,5) for y in np.arange(1,23,.8)]
# jet bridge: rotunda at the building (origin at pier wall, floor 4.4 m), tunnel out along -z then a cab turned to the door
J=node('bridge');FY=4.0
cyl(J,(0,0,-3),(0,FY-.4,-3),.55,CO,0,28,.05);lathe(J,[(0,1e-3),(0,2.1),(3.0,2.1),(3.15,1.9),(3.2,1e-3)],(0,FY-.35,-3),(0,1,0),WH,0,40,hard=(1,2));rbox(J,(0,FY+1.15,-1.2),(2.8,3.0,2.6),.06,WH,0)
for a,b,w,h in(((0,FY+1.05,-4.6),(0,FY+.55,-13.5),2.75,2.75),((0,FY+.62,-12.3),(0,FY+.10,-22.0),3.15,3.1)):
    a,b=A(a),A(b);d=(b-a);Ln=np.linalg.norm(d);an=math.asin(d[1]/Ln);R_=rx(-an) if 0 else rx(an*1.);R_=rx(-math.asin(-d[1]/Ln)*-1) ;R_=np.stack([A([1,0,0]),np.cross(-d/Ln,A([1,0,0])),-d/Ln],1);c=(a+b)/2
    rbox(J,c,(w,h,Ln),.05,WH,0,R_)
    for s in(1,-1):
        rbox(J,c+R_@A([s*w/2,.35,0]),(.06,.95,Ln*.90),.02,DK,2,R_)
        for q in np.linspace(-.5,.5,int(Ln/.42)): rbox(J,c+R_@A([s*(w/2+.02),0,q*Ln*.97]),(.07,h*.98,.07),.015,WH if int(round((q+.5)*50))%5 else TE,0,R_,1)
    rbox(J,c+R_@A([0,-h/2+.12,0]),(w+.10,.24,Ln),.03,TE,0,R_)
    rbox(J,c+R_@A([0,h/2+.05,0]),(w*.5,.12,Ln*.8),.03,GR,1,R_)
for s in(1,-1): cyl(J,(s*1.75,.6,-19),(s*1.75,FY+.2,-19),.17,YE,0,18,.02);cyl(J,(s*1.75,1.6,-19),(s*1.75,FY+1.4,-19),.11,(.8,.8,.8),7,16);[whl(J,s*(1.45+q),.55,-19,.55,.34) for q in(0,.62)]
rbox(J,(0,.62,-19),(3.8,.34,.5),.05,YE,0);rbox(J,(0,FY-1.5,-19),(3.9,.3,.4),.04,YE,0)
cb=A([1.1,FY+.05,-24.2]);R_=ry(-.75);rbox(J,cb,(3.3,3.0,3.6),.10,WH,0,R_);rbox(J,cb+R_@A([0,.45,-1.6]),(2.9,.9,.5),.05,DK,2,R_)
for i in range(7): # folding canopy against the door
    g=[(-1.5,-1.35),(1.5,-1.35),(1.5,1.15),(.9,1.6),(-.9,1.6),(-1.5,1.15)];pipe(J,[cb+R_@A([1.75+i*.12,y,x]) for x,y in g],.06,DK,3,8,closed=True)
for k in range(12): rbox(J,(2.55,.35+k*.33,-12-k*.42),(1.0,.05,.30),.01,GR,1,seg=1)
for s in(2.05,3.05): pipe(J,[(s,.1,-11.8),(s,4.3,-17.0)],.05,GR,1,8);pipe(J,[(s,1.2,-11.8),(s,5.4,-17.0)],.03,YE,0,8)
rbox(J,(0,FY+2.75,-3),(2.2,.8,.12),.04,YE,0)
_j=NODES['bridge'];NODES['bridge']=Mesh();NODES['bridge'].put(_j,np.diag([-1.,1,1]))
# pier bay, 11 m long: glass wall both sides, roof with overhang
P=node('pier');PW=36.
for s in(1,-1):
    z=s*PW/2;rbox(P,(0,1.9,z),(11,3.8,.4),.03,CO,0,seg=1);[rbox(P,(-5.5+1.375*i+.69,1.6,z+s*.21),(.95,1.6,.06),.02,DK,2,seg=1) for i in range(8)]
    rbox(P,(0,3.95,z+s*.35),(11,.5,1.2),.05,WH,0,seg=1);rbox(P,(0,7.7,z),(11,7.0,.12),.01,(.10,.16,.19),2,seg=1);[rbox(P,(-5.5+1.375*i,7.7,z+s*.1),(.10,7.0,.26),.02,GR,1,seg=1) for i in range(9)];[rbox(P,(0,y,z+s*.1),(11,.10,.22),.02,GR,1,seg=1) for y in(5.4,7.6,9.8)]
    pipe(P,[(-5.4,3.9,z+s*.9),(-5.4,8,z+s*1.6),(-5.4,11.3,z+s*3.6)],.16,WH,0,12)
a=np.linspace(0,pi,40);G=[np.stack([np.full(40,x),11.2+3.2*np.sin(a)**.8,-(PW/2+4.5)*np.cos(a)],-1) for x in(-5.5,5.5)];loft(P,G,WH,0,flip=True);G2=[g-A([0,.45,0]) for g in G];loft(P,G2,(.55,.56,.56),0,flip=False);[loft(P,[[q[0],q[0]-A([0,.45,0])] for q in(G[0][e:e+1],G[1][e:e+1])],WH,0,two=True) for e in(0,39)]
rbox(P,(0,14.5,0),(9,.5,7),.1,DK,2,seg=1)
for q in(-2,0,2): rbox(P,(q*1.8,13.9,9),(2.2,1.3,3.),.1,GR,1,seg=1)
# head house: big wave roof
H=node('head');rbox(H,(0,8,0),(60,16,190),.3,(.10,.16,.19),2,seg=1)
for q in np.linspace(-94,94,48): [rbox(H,(s*30.1,8,q),(.3,16,.35),.03,WH,0,seg=1) for s in(1,-1)]
for y in(4,8,12): rbox(H,(0,y,0),(60.6,.35,190.6),.05,GR,1,seg=1)
xs=np.linspace(-44,44,50);G=[np.stack([xs,17.5+3.2*np.sin(xs/88*pi*3+1.2)+2.*math.sin(z/30),np.full(50,z)],-1) for z in np.linspace(-104,104,60)];loft(H,G,WH,0,flip=False);loft(H,A(G)-A([0,.8,0]),(.6,.6,.6),0,flip=True)
rbox(H,(0,3.6,0),(70,.5,196),.1,CO,0,seg=1)
# control tower
Tw=node('tower');lathe(Tw,[(0,7),(1,6.4),(12,4.4),(40,3.7),(48,4.6),(51,6.6),(52,6.8)],(0,0,0),(0,1,0),(.74,.75,.75),0,40);lathe(Tw,[(52,6.8),(53,7.6),(53.4,7.6)],(0,0,0),(0,1,0),TE,0,40);lathe(Tw,[(53.4,6.2),(57.4,7.5)],(0,0,0),(0,1,0),DK,2,16);lathe(Tw,[(57.4,7.6),(57.9,8.),(58.6,7.7),(59.2,4),(59.3,1e-3)],(0,0,0),(0,1,0),WH,0,40);[pipe(Tw,[(6.2*math.cos(a),53.4,6.2*math.sin(a)),(7.5*math.cos(a),57.4,7.5*math.sin(a))],.10,WH,0,6) for a in np.linspace(0,2*pi,17)[:-1]];pipe(Tw,[(7.5*math.cos(a),54.6,7.5*math.sin(a)) for a in np.linspace(0,2*pi,41)[:-1]],.05,GR,1,6,closed=True);[cyl(Tw,(x,59,z),(x,59+h,z),.07,OR,0,8) for x,z,h in((0,0,8),(2,1,5),(-2,1.5,4),(1,-2,5))];rbox(Tw,(0,63,-.3),(3.4,.7,.3),.1,WH,0);rbox(Tw,(0,3,0),(22,6,18),.2,CO,0);rbox(Tw,(0,3.2,9.05),(18,2.2,.1),.02,DK,2);cyl(Tw,(0,67,0),(0,67.4,0),.16,(1,.05,.02),4,10)
# hangar
Hg=node('hangar');a=np.linspace(0,pi,30);G=[np.stack([-32*np.cos(a),4+17*np.sin(a)**.7,np.full(30,z)],-1) for z in np.linspace(-34,34,14)];loft(Hg,G,(.55,.60,.62),0,flip=False);[pipe(Hg,g+A([0,.12,0]),.14,WH,0,6) for g in G];[ext(Hg,[(-32,0)]+[(-32*math.cos(t),4+17*math.sin(t)**.7) for t in a]+[(32,0)],(0,0,z),(1,0,0),(0,1,0),(0,0,s),.3,.02,WH,0) for z,s in((34,1),(-34,-1))];[rbox(Hg,(-21+i*8.4,6.2,34.3),(8.2,12.4,.25),.04,GR if i%2 else (.50,.52,.54),1,seg=1) for i in range(6)];[rbox(Hg,(s*32,2,0),(.4,4,68),.05,CO,0,seg=1) for s in(1,-1)];rbox(Hg,(0,16.6,34.4),(22,2.4,.2),.03,TE,0,seg=1)
# windsock, airfield signs, papi, approach light bar, fuel tank, floodlit fence post
Ws=node('sock');cyl(Ws,(0,0,0),(0,7,0),.07,WH,0,12);[lathe(Ws,[(i*.7,.42-.05*i),((i+1)*.7,.42-.05*(i+1))],(0,6.8,.1),(.2,-.12,.97),OR if i%2==0 else (.9,.9,.9),0,20) for i in range(5)]
Tk=node('tank');lathe(Tk,[(0,11),(14,11),(14.4,10.8),(16.5,1e-3)],(0,0,0),(0,1,0),WH,0,48,hard=(1,));[pipe(Tk,[(11.05*math.cos(t),14*t/(pi*1.2)+.1,11.05*math.sin(t)) for t in np.linspace(0,pi*1.2,50)],.12,YE,0,6)];pipe(Tk,[(11*math.cos(a),15.2,11*math.sin(a)) for a in np.linspace(0,2*pi,49)[:-1]],.06,YE,0,5,closed=True)
Sg=node('tsign');rbox(Sg,(0,.75,0),(2.6,.9,.22),.04,DK,3);rbox(Sg,(0,.75,.115),(2.4,.72,.02),.005,(1,.62,.02),4,seg=1);[cyl(Sg,(x,0,0),(x,.35,0),.05,ST,1,8) for x in(-.9,.9)]
# stadium, bridge tower, church spire are city landmarks
Sd=node('stadium');a=np.linspace(0,2*pi,97)[:-1]
G=[np.stack([rx_*np.cos(a),y+(6 if y>12 else 0)*np.cos(a)**2,rz_*np.sin(a)],-1) for rx_,rz_,y in((150,125,0),(152,127,8),(158,132,26),(156,130,34),(140,114,36),(118,92,30))];loft(Sd,G,WH,0,True,flip=False);G=[np.stack([rx_*np.cos(a),np.full(96,y),rz_*np.sin(a)],-1) for rx_,rz_,y in((146,121,25),(122,97,14),(86,62,1.5))];loft(Sd,G,(.05,.20,.24),0,True,flip=False);[pipe(Sd,[(152*math.cos(t),0,127*math.sin(t)),(161*math.cos(t),20,135*math.sin(t)),(158*math.cos(t),38,132*math.sin(t)),(128*math.cos(t),44,102*math.sin(t))],.9,WH,0,6) for t in np.linspace(0,2*pi,41)[:-1]]
def susp(m,Ln,col,hw_=11,ht=74,deck=15.): # suspension bridge along x
    rbox(m,(0,deck,0),(Ln+260,2.2,2*hw_+3),.3,(.40,.40,.41),0,seg=1);rbox(m,(0,deck+1.15,0),(Ln+260,.1,2*hw_),.03,(.09,.09,.10),3,seg=1);rbox(m,(0,deck+1.22,0),(Ln+260,.05,.4),.01,(.8,.8,.7),0,seg=1)
    for s in(1,-1):
        for t in(1,-1):
            pipe(m,[(s*Ln/2,-4,t*(hw_+2.5)),(s*Ln/2,deck,t*(hw_+2.)),(s*Ln/2,ht,t*(hw_+.4))],[3.0,2.6,1.7],col,0,12)
        for y in(deck+18,ht-16,ht-2): rbox(m,(s*Ln/2,y,0),(2.2,4 if y>deck+20 else 3,2*hw_+2),.4,col,0,seg=1)
        rbox(m,(s*Ln/2,-3,0),(14,6,2*hw_+16),1.,CO,0,seg=1)
        x=np.linspace(-Ln/2,Ln/2,60);y=deck+5+(ht-deck-5)*(x/(Ln/2))**2;pipe(m,np.c_[x,y,np.full(60,s*(hw_+.6))],.42,col,0,8)
        for e in(1,-1): pipe(m,[(e*Ln/2,ht,s*(hw_+.6)),(e*(Ln/2+125),deck+1,s*(hw_+.6))],.42,col,0,8)
        for x_ in np.linspace(-Ln/2,Ln/2,44)[1:-1]: yy=deck+5+(ht-deck-5)*(x_/(Ln/2))**2;pipe(m,[(x_,deck+1,s*(hw_+.6)),(x_,yy,s*(hw_+.6))],.14,col,0,4,caps=False)
susp(node('susp'),300,(.62,.10,.05))
Br=node('beam');rbox(Br,(0,11,0),(420,2.4,20),.3,CO,0,seg=1);rbox(Br,(0,12.25,0),(420,.1,17),.03,(.10,.10,.11),3,seg=1);[rbox(Br,(0,12.8,s*9.6),(420,.9,.3),.05,WH,0,seg=1) for s in(1,-1)];[ (rbox(Br,(x,4.5,0),(4,13,14),.8,CO,0),) for x in np.linspace(-170,170,7)]
# placements: name -> [x,z,rotation,(y),(scale)]
PL={k:[] for k in NODES};pi2=pi/2
for i in range(-9,10): PL['pier'].append([-640+11*i*1.+0,318,0])
PL['pier']=[[-640+11*i,318,0] for i in range(-32,29)];PL['head'].append([-1035-0,318,0]);PL['tower'].append([-905,560,0]);PL['hangar']+=[[-930,-420-0,pi],[-845,-420,pi],[-760,-420,pi]];PL['tank']+=[[-1180,-300,0],[-1150,-335,0],[-1150,-265,0]];PL['sock']+=[[70,1500,0],[-70,-1480,0]]
PLANES=[]
rg=np.random.default_rng(8)
for i,x in enumerate(GX):
    for s,z in((-1,PZN),(1,PZS)):
        if x<-900 or x>-300: continue
        me=(i==7 and s<0);PL['bridge'].append([x-s*4.95,z,0 if s<0 else pi])
        if me or rg.random()<.80:
            if not me: PLANES.append([x,z+s*17,pi if s<0 else 0,int(rg.integers(0,6))])
            f=lambda a,b,r:(x+ (a if s<0 else -a),z+s*(17+b),(r if s<0 else r+pi))
            for nm,a,b,r in(('belt',5.4,31.5,-pi2),('cart',9.6,28.0,.1),('cart',9.9,31.6,.1),('tug',10.2,24.8,.1),('fuel',10.5,17.5,0.05),('gpu',3.8,4.,pi*.93),('cater',6.2,36.5,-pi2),('push',0,-5.0,pi)):
                if me or rg.random()<.74: PL[nm].append([*f(a,b,r)])
            for a,b in((-18.4,26),(18.4,26),(5.4,-2.2),(-5.4,-2.2),(-7.6,11),(7.6,11)): PL['cone'].append([*f(a,b,0)])
for x in np.arange(-960,-280,88): PL['mast'].append([x+22,PZN-3,0]);PL['mast'].append([x+22,PZS+3,0])
for z in(-1715,-1000,-300,420,1000,1715): PL['tsign'].append([-100,z+17,-pi2]);PL['tsign'].append([-100,z-17,-pi2]);PL['tsign'].append([TX_+17,z+30,0])
for i in range(20):
    for j in range(16):
        if rg.random()<.8: PL['car'].append([-1322+i*11.2+(j%2)*2.6-1.3,162+j*20+(rg.random()-.5)*.4,pi2 if rg.random()<.5 else -pi2])
PL['bus']+=[[-700,PZN-104+0,pi2],[-1070,220,0]];PL['follow'].append([-330,PZN-60,.4])
W=json.load(open('world.json'));PL['stadium'].append([*W['stad'],-math.radians(11)])
riv=A(W['riv']);
def cross(i,nm,sc=1):
    d=riv[i+1]-riv[i-1];a=math.atan2(d[1],d[0]);PL[nm].append([*riv[i],-(a+pi2),0,sc])
near=lambda p:int(np.argmin(np.hypot(*(riv-A(p)).T)))
for p in((-4980,-3300),(-4700,-1050)): cross(near(p),'susp')
for p in((-5300,-5100),(-4650,-4050),(-5250,-2250),(-3050,250),(-4300,4900),(-3000,7600),(-5500,10400)): cross(near(p),'beam')
def main():
    from lod import weld,reduce,ao,pack
    E={'cone':.004,'pier':.03,'head':.08,'hangar':.05,'tower':.03,'stadium':.15,'susp':.06,'beam':.05,'tank':.05,'mast':.02,'bridge':.012,'sock':.01,'tsign':.006};OUT={};tot=0;hi=0
    CO_=dict(tug=.05,cart=.10,belt=.06,cater=.06,fuel=.06,push=.06,bus=.06,car=.13,gpu=.06,bridge=.16,mast=.12,pier=.22,hangar=.35,head=.5,stadium=.9,susp=.5,beam=.6,tower=.25)
    for k,m in NODES.items():
        w=weld(m);hi+=len(w[4]);r=reduce('ap_'+k,w,E.get(k,.007),.01,.06,True);s=np.ptp(r[0],0).max();g=np.array([[-s*3,0,-s*3],[s*3,0,-s*3],[s*3,0,s*3],[-s*3,0,s*3]],float);x=ao([(r[0],r[4]),(g,np.array([[0,2,1],[0,3,2]]))],[(r[0],r[1])],64,max(2.,s*.35))[0];OUT[k]=base64.b64encode(pack(*r,x)).decode()
        if k in CO_: r2=reduce('ap2_'+k,w,CO_[k],.004,.03,True);x2=ao([(r[0],r[4]),(g,np.array([[0,2,1],[0,3,2]]))],[(r2[0],r2[1])],64,max(2.,s*.35))[0];OUT[k+'~']=base64.b64encode(pack(*r2,x2)).decode()
        n=len(PL[k]);tot+=len(r[4])*n
    print('airport parts high',hi,'drawn if all visible',tot)
    J=dict(parts=OUT,at={k:[[round(float(q),3) for q in p] for p in v] for k,v in PL.items()},planes=PLANES,fv=base64.b64encode(FV.astype('<f4').tobytes()).decode(),fi=base64.b64encode(FI.astype('<u4').tobytes()).decode());json.dump(J,open('airport.json','w'));print('KB',len(json.dumps(J))//1024,'flat tris',len(FI))
if __name__=='__main__': main()
