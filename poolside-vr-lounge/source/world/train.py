from hp import *
from cabin import pad
import shapely.geometry as sg
# exterior space: rail top y=0, car centre z=0, forward -z. Materials as the outdoor props: 0 paint 1 steel 2 glass 3 rubber 4 lamp 7 chrome 9 pool tile 11 livery print
SS=(.60,.615,.63);WH=(.80,.81,.80);GR=(.36,.38,.40);DK=(.040,.043,.048);TE=(.012,.19,.21);YE=(.88,.55,.03);RB=(.028,.028,.030);AL=(.66,.67,.69);RU=(.17,.115,.075);BK=(.075,.072,.070);RED=(.55,.03,.02)
NODES={}
def node(n): NODES[n]=NODES.get(n) or Mesh();return NODES[n]
sec=A([(1.20,.34),(1.38,.42),(1.455,.62),(1.475,.95),(1.48,1.6),(1.48,2.6),(1.475,3.0),(1.44,3.35),(1.35,3.68),(1.20,3.97),(.97,4.22),(.62,4.41),(.30,4.485),(0,4.505)])
from scipy.interpolate import PchipInterpolator
_d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(sec,axis=0),axis=1))];_fx,_fy=PchipInterpolator(_d,sec[:,0]),PchipInterpolator(_d,sec[:,1]);LT=_d[-1]
def sp(t): return A([float(_fx(t)),float(_fy(t))])
def ty(y): return float(np.interp(y,sec[:,1],_d))
def sn(t): a,b=sp(t-1e-3),sp(t+1e-3);d=(b-a)/np.linalg.norm(b-a);return A([d[1],-d[0]])
CL=25.4;H=CL/2
def flute(y): return .0075*abs(math.sin((y)*pi/.062)) if(2.02<y<2.98 or .72<y<1.06) else 0
C=node('coach')
ts=np.unique(np.r_[np.linspace(0,ty(.72),6),np.linspace(ty(.72),ty(1.06),49),np.linspace(ty(1.06),ty(2.02),10),np.linspace(ty(2.02),ty(2.98),125),np.linspace(ty(2.98),LT,34)])
P2=A([sp(t)+(sn(t) if 0<t<LT else A([1,0]) if t<=0 else A([0,1]))*flute(sp(t)[1]) for t in ts])
def body(m,z0,z1,lo=None,s=1):
    q=P2 if lo is None else P2[P2[:,1]>=lo];zz=np.r_[z0,z0+.02,np.linspace(z0+.05,z1-.05,3),z1-.02,z1]
    G=A([np.c_[q[:,0]*s,q[:,1],np.full(len(q),z)] for z in zz]);loft(m,G,SS,1,flip=s>0)
for s in(1,-1):
    body(C,-7.15,7.15,None,s);body(C,-H,-7.15,1.02,s);body(C,7.15,H,1.02,s)
    # bands: teal tile with a yellow line, crest panel
    for y0,y1,c,mt,o in((1.90,2.015,TE,9,.004),(2.985,3.03,YE,0,.004),(1.875,1.898,YE,0,.005)):
        t0,t1=ty(y0),ty(y1);G=A([[(*( (sp(t)+sn(t)*o)*A([s,1])),z) for t in np.linspace(t0,t1,3)] for z in(-H+.02,H-.02)]);loft(C,G,c,mt,flip=s>0)
    def glass(zc,w,y0,y1,r=.13,fr=.035):
        t0,t1=ty(y0),ty(y1);h=t1-t0;o=rr2(w,h,r,5);R_=[]
        for k in(1.,.75,.5,.25,.02): R_.append([(*((sp(np.clip(t0+h/2+b*k,0,LT))+sn(np.clip(t0+h/2+b*k,0,LT))*.006)*A([s,1])),zc+a*k) for a,b in o])
        loft(C,A(R_),(.018,.024,.030),2,True,flip=s>0)
        per=[]
        for i in range(len(o)):
            a,b=A(o[i]),A(o[(i+1)%len(o)]);n=max(1,int(np.linalg.norm(b-a)/.16));per+=[a+(b-a)*q/n for q in range(n)]
        pipe(C,[(*((sp(t0+h/2+b)+sn(t0+h/2+b)*.008)*A([s,1])),zc+a) for a,b in per],.016,RB,3,7,closed=True)
        pipe(C,[(*((sp(t0+h/2+b*1.045)+sn(t0+h/2+b*1.045)*.006)*A([s,1])),zc+a*1.022) for a,b in per],.010,AL,7,6,closed=True)
    for i in range(-4,5): glass(i*1.84,1.62,3.10,3.90)
    for i in range(-3,4): glass(i*1.84,1.55,1.14,1.80,.10)
    for z in(-11.6,11.6): glass(z,.70,2.45,3.05,.08) if 0 else None
    # doors: twin leaves with windows, step, handrails, call button
    for z in(-10.0,10.0):
        x=s*1.484
        for q in(-.36,.36):
            rbox(C,(x,2.02,z+q),(.030,2.00,.70),.012,WH,0,None,2);rbox(C,(x+s*.012,2.34,z+q),(.022,.98,.44),.010,(.02,.028,.034),2,None,2);rbox(C,(x+s*.018,1.35,z+q),(.010,.30,.46),.004,YE,0,None,1)
        rbox(C,(x+s*.02,2.02,z),(.02,2.0,.022),.006,RB,3,seg=1);rbox(C,(x,3.08,z),(.06,.10,1.62),.02,GR,0);rbox(C,(x,1.00,z),(.10,.05,1.5),.015,AL,1);rbox(C,(s*1.45,.62,z),(.24,.035,1.2),.01,GR,1);[rbox(C,(s*1.42,.82,z+e),(.05,.40,.03),.008,GR,1) for e in(-.55,.55)]
        for e in(-.86,.86): pipe(C,[(x,1.45,z+e),(x+s*.05,1.50,z+e),(x+s*.05,2.45,z+e),(x,2.50,z+e)],.014,AL,7,8)
        cyl(C,(x,1.95,z+.98),(x+s*.02,1.95,z+.98),.045,DK,3,20,.004);cyl(C,(x+s*.018,1.95,z+.98),(x+s*.026,1.95,z+.98),.030,(.1,.9,.35),4,18,.003)
        rbox(C,(x,2.62,z-1.35),(.02,.34,.92),.01,DK,2);
        q=[(x+s*.0125,2.62+b*.14,z-1.35+a*.43*-s) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];C.add(q,np.tile([s,0,0],(4,1)),[[0,2,1],[0,3,2]] ,(1,1,1),11,[(0,0),(1,0),(1,.25),(0,.25)])
    # lettering on the flutes
    for z in(3.7,): 
        rbox(C,(s*1.487,2.50,z),(.02,.62,4.6),.01,TE,0,None,2);q=[(s*1.4985,2.50+b*.30,z+a*2.27*-s) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];C.add(q,np.tile([s,0,0],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),11,[(0,.25),(1,.25),(1,.5),(0,.5)])
    for z in np.linspace(-6.4,6.4,9): rbox(C,(s*1.43,.55,z),(.05,.20,.62),.012,GR,1);[rbox(C,(s*1.458,.48+k*.035,z),(.02,.012,.54),.004,DK,3,seg=1) for k in range(5)]
    # rain strip and roof ribs
    G=[(*((sp(ty(4.03))+sn(ty(4.03))*.02)*A([s,1])),z) for z in(-H+.05,H-.05)];pipe(C,G,.016,SS,1,6)
for z in np.linspace(-H+.5,H-.5,24):
    pipe(C,[(*(sp(t)+sn(min(t,LT-1e-2))*.004),z) for t in np.linspace(ty(4.05),LT,8)]+[(-a,b,z) for a,b in [(sp(t)+sn(min(t,LT-1e-2))*.004) for t in np.linspace(LT,ty(4.05),8)]][1:],.012,SS,1,5,caps=False)
# ends, gangway, buffer beam
outl=[tuple(sp(t)) for t in np.linspace(ty(1.02),LT,30)];full=outl+[(-a,b) for a,b in outl[::-1][1:]]
for e in(1,-1):
    ext(C,full,(0,0,e*(H-.02)),(1,0,0),(0,1,0),(0,0,e),.05,.015,SS,1);rbox(C,(0,2.35,e*(H+.03)),(1.02,2.24,.06),.03,DK,3)
    for k in range(6): pipe(C,[(x,y,e*(H+.05+k*.045)) for x,y in rr2(1.06-(k%2)*.07,2.26-(k%2)*.07,.12,3,0,2.35)],.030,BK,3,7,closed=True)
    rbox(C,(0,.96,e*(H-.10)),(2.5,.22,.30),.03,GR,0);cyl(C,(0,.98,e*(H-.1)),(0,.98,e*(H+.36)),.09,DK,1,16,.01);rbox(C,(0,.98,e*(H+.36)),(.26,.30,.16),.04,DK,1)
    for q,c in((-.42,RED),(-.52,DK),(.45,YE)): pipe(C,[(q,.95,e*(H-.05)),(q*1.05,.62,e*(H+.12)),(q*.9,.56,e*(H+.28)),(q*.8,.75,e*(H+.34))],.020,c,3,8)
    for s in(1,-1): lathe(C,[(0,.07),(.02,.07),(.028,.055),(.03,1e-3)],(s*1.12,3.35,e*H),(0,0,e),(.95,.05,.03),4,20,flip=e>0 if 0 else True);pipe(C,[(s*.75,1.2,e*(H+.02)),(s*.75,1.2,e*(H+.09)),(s*.75,3.7,e*(H+.09)),(s*.75,3.7,e*(H+.02))],.012,AL,7,6)
# roof: two air conditioning pods with fans and grilles; underframe boxes, tanks, pipes
for z in(-10.3,10.3):
    rbox(C,(0,4.50,z),(1.7,.26,3.3),.10,GR,0,None,4);[ (cyl(C,(0,4.62,z+q),(0,4.655,z+q),.40,DK,3,32,.01),[rbox(C,(0,4.665,z+q),(.80,.012,.02),.004,AL,1,ry(a),1) for a in np.linspace(0,pi,7)[:-1]]) for q in(-.95,.0,.95)]
rbox(C,(0,.42,0),(2.3,.20,14.2),.05,GR,1)
for z in(-11.8,11.8): rbox(C,(0,.95,z),(2.3,.16,1.6),.03,DK,3)
for z in(-8.0,8.0): rbox(C,(0,.98,z),(2.5,.14,3.0),.03,DK,3)
# ---- bogie: welded frame, coil springs, air bags, dampers, axle boxes. centre at the pivot, axles at +-1.25
B=node('bogie');WR=.46
for s in(1,-1):
    x=s*1.03;ext(B,[(-1.62,.52),(-1.50,.66),(-.95,.70),(-.55,.52),(.55,.52),(.95,.70),(1.50,.66),(1.62,.52),(1.40,.46),(1.02,.52),(.62,.34),(-.62,.34),(-1.02,.52),(-1.40,.46)],(x,.06,0),(0,0,1),(0,1,0),(s,0,0),.17,.03,RU,0,seg=3)
    for z in(-1.25,1.25):
        rbox(B,(x+s*.04,WR,z),(.24,.26,.34),.05,BK,0,None,4);cyl(B,(x+s*.14,WR,z),(x+s*.20,WR,z),.115,GR,1,28,.02);[cyl(B,(x+s*.195,WR+.075*math.cos(a),z+.075*math.sin(a)),(x+s*.212,WR+.075*math.cos(a),z+.075*math.sin(a)),.012,AL,1,6) for a in np.linspace(0,2*pi,7)[:-1]]
        for e in(-.24,.24):
            t=np.linspace(0,2*pi*4.5,72);pipe(B,np.c_[x+.075*np.cos(t),.50+.21*t/t[-1],z+e+.075*np.sin(t)],.017,(.55,.40,.03),0,7);cyl(B,(x,.46,z+e),(x,.50,z+e),.10,BK,0,18,.008)
    lathe(B,[(0,.20),(.02,.25),(.09,.27),(.16,.25),(.18,.20),(.18,1e-3)],(s*.98,.62,0),(0,1,0),RB,3,36);cyl(B,(s*.98,.78,0),(s*.98,.86,0),.24,GR,1,30,.01)
    a,b=A([s*1.17,.50,.42]),A([s*1.17,.92,.22]);cyl(B,a,a+(b-a)*.55,.040,BK,0,14,.004);cyl(B,a+(b-a)*.5,b,.026,AL,7,12);a,b=A([s*1.20,.72,-.95]),A([s*1.22,.80,-.10]);cyl(B,a,a+(b-a)*.55,.045,(.55,.40,.03),0,14,.004);cyl(B,a+(b-a)*.5,b,.028,AL,7,12)
    for z in(-.72,.72): rbox(B,(s*.75,.46,z),(.10,.34,.12),.02,BK,1);pipe(B,[(s*.9,.60,z),(s*.92,.75,z*.7),(s*.7,.82,z*.3)],.012,DK,3,6)
    pipe(B,[(s*1.13,.30,-.5),(s*1.13,.22,-1.0),(s*1.05,.15,-1.75)],.02,BK,1,8)
rbox(B,(0,.55,0),(2.0,.22,.52),.06,RU,0);rbox(B,(0,.50,.52),(1.1,.36,.46),.08,BK,0);rbox(B,(0,.50,-.52),(1.1,.36,.46),.08,BK,0)
X=node('axle') # wheel set round the x axis at the origin
for s in(1,-1):
    x=s*.72;lathe(X,[(-.065*s,1e-3),(-.065*s,.10),(-.02*s,.13),(-.012*s,.36),(-.062*s,.40),(-.065*s,WR-.012),(-.055*s,WR),(.035*s,WR+.004),(.045*s,WR+.032),(.066*s,WR+.030),(.068*s,.40),(.02*s,.36),(.012*s,.13),(.068*s,.10),(.068*s,1e-3)][::1] ,(x,0,0),(1,0,0),(.42,.40,.385),1,72,flip=s>0,hard=(5,))
    lathe(X,[(0,.12),(0,.30),(.04,.30),(.04,.12)],(s*.40-.02,0,0),(1,0,0),(.40,.36,.33),1,48,hard=(1,2));[cyl(X,(x+s*-.022,.22*math.cos(a),.22*math.sin(a)),(x+s*.022,.22*math.cos(a),.22*math.sin(a)),.030,DK,3,12) for a in np.linspace(0,2*pi,7)[:-1]]
cyl(X,(-1.0,0,0),(1.0,0,0),.080,(.30,.28,.26),1,24)
# ---- locomotive, 19 m, both ends drivable; -z leads
L=node('loco');LH=9.4
ls=[(1.30,1.02),(1.42,1.10),(1.47,1.35),(1.48,2.2),(1.46,3.05),(1.36,3.50),(1.18,3.72),(.6,3.80),(0,3.82)]
def lsec(k,front=0): return A(ls+[(-a,b) for a,b in ls[::-1][1:]])
Zs=np.linspace(-6.9,6.9,3);rib=lambda y:0
base=lsec(1)
dd=np.r_[0,np.cumsum(np.linalg.norm(np.diff(base,axis=0),axis=1))];n=121;pp=np.c_[PchipInterpolator(dd,base[:,0])(np.linspace(0,dd[-1],n)),PchipInterpolator(dd,base[:,1])(np.linspace(0,dd[-1],n))]
def nose(k): # 0 at the shoulder, 1 at the front face
    y=pp[:,1];push=np.interp(y,[1.0,1.5,2.05,2.3,3.4,3.82],[2.30,2.46,2.50,2.36,1.52,1.10]);w=1-.17*k**2.2;top=1-.02*k*k;return np.c_[pp[:,0]*w,1+(pp[:,1]-1)*top,-(6.9+push*k)]
for e in(1,-1):
    G=A([nose(k) for k in np.linspace(0,1,22)]);G[...,2]*=e;loft(L,G,TE,0,flip=e>0)
    f=G[-1];cen=f.copy();cen[:,0]*=0;rows=A([f*(1-u)+cen*u for u in np.linspace(0,1,8)]);rows[...,2]-=e*(np.linspace(0,1,8)[:,None]*.10);loft(L,rows,TE,0,flip=e>0)
    zf=lambda x,y:-e*(6.9+float(np.interp(y,[1.0,1.5,2.05,2.3,3.4,3.82],[2.30,2.46,2.50,2.36,1.52,1.10]))+.10*(1-min(1,abs(x)/1.2)))
    for s in(1,-1): # windscreens, wipers
        q=[A([s*a,b,zf(a,b)-e*.018]) for a,b in((.05,2.42),(1.10,2.42),(1.02,3.30),(.05,3.34))];g=[[(q[0]*(1-u)+q[1]*u)*(1-v)+(q[3]*(1-u)+q[2]*u)*v for u in np.linspace(0,1,9)] for v in np.linspace(0,1,7)];nn=np.cross(q[1]-q[0],q[3]-q[0]);loft(L,A(g),(.02,.027,.033),2,two=True);per=[a+(b-a)*k/5 for a,b in zip(q,q[1:]+q[:1]) for k in range(5)];pipe(L,per,.026,RB,3,8,closed=True)
        a=A([s*.62,2.36,zf(.62,2.36)-e*.05]);b=A([s*.30,3.0,zf(.3,3.0)-e*.06]);pipe(L,[a,(a+b)/2,b],.012,DK,3,6);rbox(L,b+A([0,-.05,0]),(.03,.62,.03),.008,RB,3,rx(e*.42)@rz(s*.25))
        # lamps: big twin headlights, red markers, lower ditch light
        for x,y,r,c in((1.02,1.98,.125,(1,.97,.88)),(.74,1.98,.095,(1,.97,.88)),(1.05,1.72,.060,(.95,.04,.02))): z=zf(x,y);cyl(L,(s*x,y,z+e*.06),(s*x,y,z-e*.035),r+.028,AL,7,32,.012);cyl(L,(s*x,y,z),(s*x,y,z-e*.040),r,c,4,28,.012)
        pipe(L,[(s*1.18,1.25,-e*9.05),(s*1.24,1.25,-e*9.22),(s*1.24,1.62,-e*9.25),(s*1.18,1.62,-e*9.12)],.014,YE,0,8)
        # cab side: door, window, rails, mirror
        x=s*1.485;z=-e*7.0;rbox(L,(s*1.468,2.35,z),(.05,1.95,.72),.02,TE,0);rbox(L,(s*1.49,2.80,z),(.02,.72,.48),.03,(.02,.028,.034),2);rbox(L,(s*1.485,2.80,z+e*.98),(.02,.62,.72),.04,(.02,.028,.034),2);[pipe(L,[(x,1.25,z+q),(x+s*.06,1.32,z+q),(x+s*.06,2.75,z+q),(x,2.82,z+q)],.016,AL,7,8) for q in(-.46,.46)];[rbox(L,(s*1.40,.50+k*.27,z),(.22,.03,.50),.008,GR,1) for k in range(3)]
        lathe(L,[(0,.05),(.05,.06),(.28,.10),(.34,.16),(.36,.17)],(s*.32,3.93,-e*7.3),(0,0,-e),AL,7,28)
    # wallpaper chevrons across the front, coupler, plough, hoses, number
    q=[(a*1.02,y,zf(1.0 if 0 else .6,y)-e*.075) for a,y in((-e,1.62),(e,1.62),(e,1.18),(-e,1.18))]
    rows=[]
    for y in np.linspace(1.16,1.62,4): rows.append([(x,y,zf(abs(x),y)-e*.012-(0)) for x in np.linspace(-1.16,1.16,19)])
    U_=np.stack(np.meshgrid(np.linspace(1,.5,4),np.linspace(0,1,19),indexing='ij'),-1)[...,::-1];U_[...,1]=.5+.25*(1-np.linspace(0,1,4)[:,None]);loft(L,A(rows),(1,1,1),11,uv=U_,two=True)
    rbox(L,(0,.92,-e*8.9),(2.5,.30,.5),.04,DK,0);cyl(L,(0,.98,-e*8.9),(0,.98,-e*9.62),.10,DK,1,18,.01);rbox(L,(0,.98,-e*9.62),(.28,.34,.18),.05,DK,1);ext(L,[(-1.28,.12),(1.28,.12),(1.18,.70),(-1.18,.70)],(0,0,-e*9.0),(1,0,0),(0,1,0),(0,0,-e),.05,.01,GR,0);[rbox(L,(q,.42,-e*9.035),(.16,.50,.03),.006,YE,0,rz(.5),1) for q in(-.75,-.25,.25,.75)]
    for q,c in((-.40,RED),(-.52,YE),(.44,DK)): pipe(L,[(q,.92,-e*9.15),(q,.66,-e*9.34),(q*.9,.50,-e*9.42),(q*.85,.62,-e*9.55)],.022,c,3,8)
    rbox(L,(0,3.62,-e*8.18),(1.05,.24,.10),.03,DK,2);
    q=[(a*.48*-e*-1,3.62+b*.095,-e*8.236) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];q=[(p[0]*(-1 if e>0 else 1),p[1],p[2]) for p in q];L.add(q,np.tile([0,0,-e],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),11,[(0,0),(1,0),(1,.25),(0,.25)])
G=A([np.c_[pp,np.full(n,z)] for z in Zs]);loft(L,G,SS,1,flip=True)
for s in(1,-1):
    for i in range(6): # louvred bays and access doors
        z=-5.2+i*2.08;rbox(L,(s*1.478,2.72,z),(.03,.72,1.72),.015,GR,1);[rbox(L,(s*1.492,2.42+k*.05,z),(.025,.028,1.62),.006,DK if k%2 else SS,1,rz(s*.5),1) for k in range(13)]
        rbox(L,(s*1.482,1.85,z),(.012,.78,1.7),.005,SS,1);[rbox(L,(s*1.492,1.85+a,z+.70),(.012,.05,.03),.004,DK,3) for a in(-.25,.25)]
    for k in range(9): rbox(L,(s*1.484,1.26+k*.022,0),(.010,.010,13.7),.003,SS,1,seg=1)
    q=[(s*1.497,2.12+b*.17,a*2.6*-s) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];rbox(L,(s*1.486,2.12,0),(.012,.40,5.4),.005,TE,0);L.add(q,np.tile([s,0,0],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),11,[(0,.25),(1,.25),(1,.5),(0,.5)])
    rbox(L,(s*.80,.72,0),(1.0,.62,3.6),.08,BK,0);[rbox(L,(s*1.31,.72,q),(.02,.46,.8),.01,GR,1) for q in(-1.2,0,1.2)]
rbox(L,(0,1.0,0),(2.7,.16,17.2),.03,DK,1)
for z in(-3.4,0.2,3.6): rbox(L,(0,3.93,z),(1.9,.26,2.4),.07,GR,1);[cyl(L,(0,4.05,z+q),(0,4.085,z+q),.46,DK,3,30,.01) for q in(-.6,.6)]
for z in(-1.6,1.9): [ (cyl(L,(x,3.85,z),(x,4.02,z),.06,(.42,.12,.05),0,14),[cyl(L,(x,3.92+k*.05,z),(x,3.935+k*.05,z),.095,(.42,.12,.05),0,16) for k in range(3)]) for x in(-.5,.5)]
pipe(L,[(.5,4.1,-1.6),(.55,4.2,0),(.5,4.1,1.9),(.4,4.15,5.0)],.022,(.55,.30,.12),1,8)
# pantograph, raised to the wire
PZ=5.4;[cyl(L,(x,3.8,PZ+q),(x,4.02,PZ+q),.055,(.42,.12,.05),0,12) for x in(-.5,.5) for q in(-.55,.55)];[pipe(L,[(-.55,4.05,PZ+q),(.55,4.05,PZ+q)],.03,GR,1,8) for q in(-.55,.55)];pipe(L,[(0,4.08,PZ+.55),(0,4.72,PZ-.72)],.045,RED,0,12);[pipe(L,[(x,4.70,PZ-.70),(x*2.2,5.44,PZ+.42)],.022,RED,0,10) for x in(-.06,.06)];pipe(L,[(0,4.1,PZ+.30),(.0,4.76,PZ-.80)],.014,AL,7,6)
for q in(-.16,.16): pipe(L,[(-.95,5.36,PZ+.42+q),(-.72,5.49,PZ+.42+q),(.72,5.49,PZ+.42+q),(.95,5.36,PZ+.42+q)],.018,DK,1,8)
[pipe(L,[(x,5.45,PZ+.24),(x,5.45,PZ+.60)],.014,GR,1,6) for x in(-.3,.3)]
# ========================= inside, room space: upper deck floor y=0, seat A at x=0, car axis CX. rail top is y=-2.42
CX,WPz,ZC=1.09,1.84,-.62;FH=2.42;I0=(.76,.76,.73);OAK=(.42,.25,.11);BLU=(.014,.045,.17);BL2=(.03,.10,.30);IG=(.42,.43,.44)
hwf=lambda y:float(np.interp(y+FH,sec[:,1],sec[:,0]))-.085   # inner face, half width at height y
W=node('i_win')
ys=np.r_[np.linspace(.0,1.50,2)]
def wl(y): return CX-hwf(y)
def rect(w,h,r,k=14):
    o=[]
    for(x,y,a) in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),(-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,1.5*pi)): o+=[(x+r*math.cos(a+j*pi/2/(k-1)),y+r*math.sin(a+j*pi/2/(k-1))) for j in range(k)]
    # subdivide the long sides
    q=[]
    for i in range(len(o)):
        a,b=A(o[i]),A(o[(i+1)%len(o)]);q.append(tuple(a))
        if i%k==k-1: q+=[tuple(a+(b-a)*t) for t in np.linspace(0,1,9)[1:-1]]
    return A(q)
yb,yt=.40,1.62;ym=(yb+yt)/2;yw=1.075;rings=[(rect(WPz,yt-yb,1e-4)+[0,ym],0.)]
for w,h,r,d in((1.73,.94,.17,0),(1.72,.93,.17,.004),(1.695,.905,.165,.012),(1.66,.87,.16,.012),(1.635,.845,.155,0),(1.62,.83,.15,-.018),(1.61,.82,.145,-.040)): rings.append((rect(w,h,r)+[0,yw],d))
G=A([[(wl(y)+d,y,z) for z,y in q] for q,d in rings]);loft(W,G,I0,0,True,flip=True)
for rr_,dd_,rad,c,mt in((rect(1.612,.822,.145)+[0,yw],-.042,.008,RB,3),(rect(1.60,.81,.14)+[0,yw],-.060,.007,AL,1)): pipe(W,[(wl(y)+dd_,y,z) for z,y in rr_],rad,c,mt,7,closed=True)
G=A([[(wl(y)-d,y,z) for z,y in rect(1.61,.82,.145)+[0,yw]] for d in(.04,.088)]);loft(W,G,DK,3,True,flip=True)
# lower wall: wood panel, heater grille, socket, table rail
yy=np.linspace(0,.40,8);loft(W,A([[(wl(y)+.0,y,z) for y in yy] for z in np.linspace(-WPz/2,WPz/2,4)]),OAK,12,flip=True,uv=None);rbox(W,(wl(.40)+.012,.40,0),(.03,.022,WPz),.008,AL,1)
rbox(W,(wl(.10)+.035,.10,0),(.07,.15,WPz-.02),.015,IG,1);[rbox(W,(wl(.10)+.073,.10,-WPz/2+.06+k*.045),(.006,.10,.014),.002,DK,3,seg=1) for k in range(40)]
for z in(-.46,.46): rbox(W,(wl(.30)+.006,.30,z),(.014,.085,.15),.008,DK,0);[cyl(W,(wl(.30)+.012,.30,z+q),(wl(.30)+.016,.30,z+q),.024,GR,0,16) for q in(-.035,.035)]
pipe(W,[(wl(y)+.001,y,WPz/2) for y in np.linspace(.0,1.62,18)],.0025,IG,3,5,caps=False)
# roller blind cassette, coat hook, seat number plate
rbox(W,(wl(1.535)+.030,1.535,0),(.05,.05,1.66),.02,IG,1,rz(.35));[pipe(W,[(wl(1.60)+.01,1.60,z),(wl(1.60)+.05,1.59,z),(wl(1.60)+.06,1.62,z)],.006,AL,7,8) for z in(-.80,)]
# ceiling bay: slatted cove, light line, vents, speaker, small luggage rail
K=node('i_ceil');cx=[];
P0=[(wl(1.62)-CX+CX,1.62)]
prof=[(wl(1.62),1.62),(wl(1.62)+.10,1.70),(wl(1.62)+.22,1.775),(wl(1.62)+.36,1.83)];
loft(K,A([[(x,y,z) for x,y in prof] for z in np.linspace(-WPz/2,WPz/2,3)]),I0,0,flip=True)
xl=wl(1.62)+.36;x2=CX-.30
for k in range(9): x=xl+.012+k*(x2-xl)/9.;rbox(K,(x+.012,1.84+.006*k*.9,0),(.022,.030,WPz-.012),.006,AL if k%3 else I0,1 if k%3 else 0,None,1)
rbox(K,((xl+x2)/2,1.925,0),(x2-xl+.05,.02,WPz),.004,DK,3,seg=1)
rbox(K,(CX-.255,1.895,0),(.075,.026,WPz-.002),.010,(1,.96,.88),10,None,3);rbox(K,(CX-.20,1.905,0),(.022,.05,WPz),.008,AL,1)
loft(K,A([[(CX-.19+u*.19,1.915+.022*math.sin(u*pi/2),z) for u in np.linspace(0,1,6)] for z in(-WPz/2,WPz/2)]),I0,0,flip=True)
for z in(-.46,.46): # reading light and vent over each pair
    lathe(K,[(-.002,.030),(.008,.030),(.012,.025),(.004,.019),(-.004,1e-4)],(wl(1.62)+.20,1.757,z-.10),(.48,-.87,0),IG,0,26);lathe(K,[(.002,1e-4),(.002,.016)],(wl(1.62)+.20,1.757,z-.10),(.48,-.87,0),(1,.92,.78),4,18,flip=False);lathe(K,[(-.002,.030),(.010,.028),(.016,.018),(.004,.010)],(wl(1.62)+.20,1.757,z+.06),(.48,-.87,0),IG,0,24)
pipe(K,[(xl-.10,1.74,-WPz/2),(xl-.10,1.74,WPz/2)],.011,AL,7,8,caps=False);[pipe(K,[(xl-.10,1.74,z),(xl-.10,1.80,z)],.007,AL,1,6) for z in(-.8,0,.8)]
# seats: a pair, facing -z. shell, woven cushions, wood arm caps, headrest wings, table, screen, net, footrest
S_=node('i_seat');RC=rx(.17);SX=[0,.49]
def Bk(x,y,z): return A([0,.44,.12])+RC@A([0,y-.44,z])+A([x,0,0])
for x in SX:
    pad(S_,(x,.405,-.15),(.455,.13,.34),BLU,5,rx(-.05),.016,.04);pad(S_,(x,.418,-.40),(.455,.12,.17),BLU,5,rx(.12),.016,.04)
    pad(S_,Bk(x,.62,-.05),(.40,.25,.10),BLU,5,RC,.018);pad(S_,Bk(x,.88,-.05),(.40,.26,.10),BLU,5,RC,.016);pad(S_,Bk(x,1.08,-.045),(.40,.13,.09),BLU,5,RC,.010)
    for s in(1,-1): pad(S_,Bk(x+s*.212,.82,-.060),(.050,.62,.135),BL2,5,RC,.006,.022);pad(S_,Bk(x+s*.185,1.255,-.085),(.055,.24,.11),BL2,5,RC@ry(s*.42),.008,.024)
    pad(S_,Bk(x,1.245,-.055),(.315,.22,.09),BL2,5,RC,.016,.035);pad(S_,Bk(x,1.29,-.104),(.29,.13,.010),(.66,.65,.60),0,RC,.010,.004)
    k=len(S_.p);rbox(S_,(0,0,0),(.455,.94,.055),.028,(.17,.18,.195),0,None,6)
    for j in range(k,len(S_.p)):
        P=S_.p[j];w=np.interp(P[:,1],[-.47,.25,.38,.47],[1,1,.95,.80]);P[:,0]*=w;S_.p[j]=P@RC.T+Bk(x,.93,.034);S_.n[j]=S_.n[j]@RC.T
    rbox(S_,Bk(x,1.355,.050),(.20,.030,.030),.012,OAK,12,RC,3)
    # screen
    rbox(S_,Bk(x,1.125,.066),(.300,.202,.022),.014,DK,2,RC,5);c=Bk(x,1.130,.0782);u=A([1,0,0]);v=RC@A([0,1,0]);nn=RC@A([0,0,1]);q=[c+u*a*.130+v*b*.081 for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];S_.add(q,np.tile(nn,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),9,[(0,0),(1,0),(1,1),(0,1)])
    rbox(S_,Bk(x+.09,1.012,.0745),(.020,.010,.005),.002,AL,1,RC,2);rbox(S_,Bk(x+.05,1.012,.0745),(.020,.010,.005),.002,AL,1,RC,2)
    # fold table with a wood face, latch
    rbox(S_,Bk(x,.830,.068),(.410,.262,.020),.010,OAK,12,RC,3);rbox(S_,Bk(x,.830,.068),(.424,.276,.012),.008,DK,0,RC,3);rbox(S_,Bk(x,.978,.072),(.058,.026,.022),.008,AL,1,RC,3)
    k=[];
    for a in np.linspace(0,1,8): k.append([Bk(x+w*.195,.660-.20*a,.060+.036*math.sin(pi*min(1,a*.9+.12))*(1-w*w*.6)) for w in np.linspace(-1,1,13)])
    loft(S_,A(k),(.05,.055,.06),7,flip=True,uv=np.stack(np.meshgrid(np.linspace(0,1,8),np.linspace(0,1,13),indexing='ij'),-1));pipe(S_,[Bk(x+w*.195,.662,.062+.018*(1-w*w)) for w in np.linspace(-1,1,11)],.006,DK,3,7)
    q=[Bk(x+a,b,.066) for a,b in((-.09,.735),(.07,.735),(.07,.49),(-.09,.49))];S_.add(q,np.tile(nn,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(.5,.25),(.75,.25),(.75,.625),(.5,.625)])
    rbox(S_,(x,.16,.20),(.36,.030,.075),.012,DK,3,rx(-.4));[pipe(S_,[(x+s*.17,.33,.14),(x+s*.17,.16,.20)],.010,AL,1,8) for s in(1,-1)]
for i,x in enumerate((-.245,.245,.735)):
    pad(S_,(x,.640,-.17),(.052,.026,.40),OAK,12,None,.004,.012,4);rbox(S_,(x,.600,-.16),(.036,.05,.34),.014,DK,0,None,3);ext(S_,[(-.20,.34),(.10,.34),(.13,.60),(.05,.62),(-.02,.56),(-.16,.44)],(x,0,0),(0,0,1),(0,1,0),(1,0,0),.026,.008,(.17,.18,.195),0,seg=2)
for z in(-.40,-.02): cyl(S_,(-.24,.32,z),(.73,.32,z),.022,AL,1,16,.003)
ext(S_,[(-.36,.01),(.10,.01),(.10,.05),(.0,.08),(-.02,.32),(-.14,.32),(-.16,.09),(-.36,.05)],(.245,0,0),(0,0,1),(0,1,0),(1,0,0),.09,.012,AL,1,seg=2);cyl(S_,(.735,1.18,.10),(.735,1.18,.10001),.001,AL,1,6) if 0 else None
pipe(S_,[Bk(.735,1.02,.02),Bk(.765,1.02,.02),Bk(.765,1.20,.02),Bk(.735,1.20,.02)],.013,(.86,.55,.03),0,10)
# shell: floor with runner, end walls with glass doors, LED panel, stair rails
F=node('i_floor');Z0,Z1=ZC-4.5*WPz,ZC+4.5*WPz
gx=np.r_[np.linspace(CX-1.39,CX-.36,9),np.linspace(CX-.34,CX+.34,5),np.linspace(CX+.36,CX+1.39,9)];gz=np.linspace(Z0-1.6,Z1+1.6,70);g=np.stack(np.meshgrid(gx,gz,indexing='ij'),-1);loft(F,np.stack([g[...,0],0*g[...,0],g[...,1]],-1),(.05,.055,.065),6,flip=True);F.n[-1]=np.tile([0,1.,0],(len(F.n[-1]),1))
E=node('i_shell')
for x in(CX-.35,CX+.35): rbox(E,(x,.004,(Z0+Z1)/2),(.022,.010,Z1-Z0),.003,(1,.80,.45),4,seg=1)
inn=[(CX+(hwf(y)+.0),y) for y in np.linspace(0,1.62,14)]+[(CX+1.0,1.82),(CX+.6,1.93),(CX,1.94)];prf=inn+[(2*CX-a,b) for a,b in inn[::-1][1:]]
for z,s in((Z0,1),(Z1,-1)):
    g=sg.Polygon(prf).buffer(0).difference(sg.box(CX-.46,-.1,CX+.46,1.80).buffer(-.05).buffer(.05));g=max(g.geoms,key=lambda q:q.area) if hasattr(g,'geoms') else g
    ext(E,list(g.exterior.coords)[:-1],(0,0,z),(1,0,0),(0,1,0),(0,0,s),.06,.012,OAK,12)
    pipe(E,[(CX-.46,.02,z+s*.035),(CX-.46,1.76,z+s*.035),(CX-.42,1.80,z+s*.035),(CX+.42,1.80,z+s*.035),(CX+.46,1.76,z+s*.035),(CX+.46,.02,z+s*.035)],.018,AL,7,10)
    for q in(-.225,.225): rbox(E,(CX+q,.90,z-s*.02),(.43,1.74,.012),.005,(.05,.10,.11),11 if 0 else 2,seg=1);pipe(E,[(CX+q*.25,.80,z+s*.0),(CX+q*.25,.80,z+s*.04),(CX+q*.25,1.15,z+s*.04),(CX+q*.25,1.15,z+s*.0)],.010,AL,7,8)
    # LED destination panel, posters, fire extinguisher, bin
    rbox(E,(CX,1.865,z+s*.05),(.96,.12,.05),.012,DK,2);u=A([s,0,0]);q=[A([CX,1.865,z+s*.0765])+u*a*.46+A([0,b*.050,0]) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];E.add(q,np.tile([0,0,s],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),13,[(0,0),(1,0),(1,1),(0,1)])
    for q,uvr in((-.93,(0,.25,.5,.5)),(.93,(.75,.25,1.,.625))): rbox(E,(CX+q,1.12,z+s*.038),(.50,.42 if uvr[0]==0 else .56,.02),.008,AL,1);h=.19 if uvr[0]==0 else .26;p=[A([CX+q,1.12,z+s*.0495])+u*a*.23+A([0,b*h,0]) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];E.add(p,np.tile([0,0,s],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(uvr[0],uvr[1]),(uvr[2],uvr[1]),(uvr[2],uvr[3]),(uvr[0],uvr[3])])
    lathe(E,[(0,1e-3),(0,.055),(.02,.065),(.34,.065),(.40,.03),(.42,.02)],(CX+.68,.12,z+s*.12),(0,1,0),(.62,.03,.02),0,28);rbox(E,(CX-.78,.30,z+s*.10),(.34,.52,.14),.02,AL,1)
    rbox(E,(CX,.90,z-s*1.55),(2.6,1.9,.04),.01,I0,0);rbox(E,(CX,1.905,z-s*.8),(2.4,.03,1.6),.01,I0,0);rbox(E,(CX,1.88,z-s*.8),(.30,.02,1.2),.006,(1,.96,.88),10);[pipe(E,[(CX+q,.0,z-s*.35),(CX+q,.92,z-s*.35),(CX+q,.92,z-s*1.4)],.018,YE,0,10) for q in(-.55,.55)];[rbox(E,(CX+q*1.28,.95,z-s*.8),(.04,1.9,1.55),.01,I0,0) for q in(-1,1)]
# your own table folded down: coffee, ticket, lemon cake
T=node('i_tray');rbox(T,(0,.700,-.50),(.425,.018,.270),.009,OAK,12,None,4);rbox(T,(0,.690,-.50),(.435,.010,.280),.005,DK,0,None,2);[ext(T,[(-.70,.72),(-.67,.735),(-.37,.700),(-.37,.682),(-.68,.67)],(s*.219,0,0),(0,0,1),(0,1,0),(1,0,0),.010,.003,AL,1) for s in(1,-1)]
lathe(T,[(0,1e-4),(0,.028),(.004,.030),(.040,.036),(.085,.0415),(.088,.0415),(.088,.039),(.084,.038),(.006,.027),(.006,1e-4)],(.125,.709,-.44),(0,1,0),(.80,.79,.75),0,44);lathe(T,[(.020,.0338),(.058,.0386)],(.125,.709,-.44),(0,1,0),TE,0,44)
q=[A([-.105,.7098,-.455])+ry(.3)@A([a*.085,0,b*.036]) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))];T.add(q,np.tile([0,1.,0],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(0,.625),(.5,.625),(.5,.92),(0,.92)])
lathe(T,[(0,1e-4),(0,.052),(.006,.066),(.008,.066),(.004,.050),(.003,1e-4)],(-.07,.709,-.565),(0,1,0),(.80,.80,.78),0,40);pad(T,(-.07,.734,-.565),(.070,.040,.046),(.72,.52,.12),0,ry(.5),.006,.010,4);rbox(T,(-.07,.757,-.565),(.071,.007,.047),.003,(.88,.87,.80),0,ry(.5),3)
# ========================= driver's cab, room space: floor y=0 (rail top y=-1.72), seat centred
D=node('cab');ds=(.050,.054,.060)
ext(D,[(-.98,.0),(-.62,.0),(-.60,.62),(-.42,.74),(-.42,.765),(-.70,.84),(-1.12,.95),(-1.20,.95)],(0,0,0),(0,0,1),(0,1,0),(1,0,0),2.30,.02,ds,0,seg=2)
top_=lambda z:.765+(-.42-z)*.265
M=rx(.26)
def on(x,z,h=0): return A([x,top_(z)+.008,z])+M@A([0,h,0])
for x,r,k in((-.44,.075,0),(-.26,.075,1),(-.08,.095,2),(.12,.075,3),(.30,.075,4)): # round gauges
    c=on(x,-.72);ax=M@A([0,1,0]);lathe(D,[(-.01,r+.012),(.014,r+.012),(.020,r+.004),(.010,r)],c,ax,AL,7,44);u=A([1,0,0]);v=M@A([0,0,-1]);q=[c+ax*.006+u*a*r+v*b*r for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];D.add(q,np.tile(ax,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),14,[(k/5,0),((k+1)/5,0),((k+1)/5,1),(k/5,1)])
rbox(D,on(.62,-.74,.09),(.40,.27,.05),.02,ds,0,rx(-.75),4);c=on(.62,-.74,.09);Mq=rx(-.75);q=[c+Mq@A([a*.18,b*.115,.0265]) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];D.add(q,np.tile(Mq@A([0,0,1]),(4,1)),[[0,2,1],[0,3,2]],(1,1,1),9,[(0,0),(1,0),(1,1),(0,1)])
for i in range(14): x=-.52+i*.062;c=on(x,-.565);rbox(D,c,(.040,.016,.030),.004,[(.5,.5,.5),(.6,.05,.03),(.05,.4,.1),(.6,.42,.03)][i%4],0 if i%3 else 4,M,2)
for i in range(9): x=.42+i*.052;c=on(x,-.565);cyl(D,c,c+M@A([0,.012,0]),.011,GR,1,12);cyl(D,c+M@A([0,.01,0]),c+M@A([0,.034,.010]),.005,AL,7,8)
rbox(D,on(-.60,-.56,.0),(.10,.02,.24),.008,DK,3,M);rbox(D,on(.0,-.475,.0),(.50,.012,.05),.004,(.10,.10,.11),0,M)
for x in(-.92,.92): rbox(D,(x,.42,-.55),(.36,.80,.70),.04,ds,0,None,4)
rbox(D,(.92,.84,-.42),(.30,.05,.34),.02,ds,0);cyl(D,(.92,.86,-.42),(.92,.90,-.42),.05,RED,0,28,.01);cyl(D,(.92,.90,-.42),(.92,.935,-.42),.07,RED,0,32,.015)
pipe(D,[(-.92,.84,-.72),(-.92,1.02,-.74),(-.86,1.10,-.72)],.010,DK,3,8);rbox(D,(-.84,1.10,-.70),(.05,.05,.12),.02,DK,0);rbox(D,(-.92,.86,-.34),(.24,.02,.32),.004,(.70,.69,.64),0,ry(.15))
# windscreen surround, pillars, roof, side walls with windows
fz=lambda y:-1.20+(y-.95)*.72 if y>.95 else -1.2
for x in(-1.22,0,1.22):
    pipe(D,[(x*(1 if x else 1),.93,fz(.93)-.03),(x*.97,1.45,fz(1.45)-.03),(x*.92,1.92,fz(1.92)-.03)],[.045,.045,.05] if x else .030,ds,0,12)
rbox(D,(0,1.93,-.42),(2.6,.10,.30),.04,ds,0);rbox(D,(0,2.02,.55),(2.7,.06,2.2),.02,(.52,.53,.53),0);rbox(D,(0,1.0,1.60),(2.7,2.1,.05),.01,(.50,.51,.51),0);rbox(D,(.35,.98,1.56),(.66,1.86,.05),.03,(.42,.43,.44),0);cyl(D,(.12,.95,1.53),(.12,.95,1.49),.02,AL,7,14)
for s in(1,-1):
    g=sg.box(-1.25,0,1.62,2.02).difference(sg.box(-.75,.98,.55,1.72).buffer(-.08).buffer(.08));ext(D,list(g.exterior.coords)[:-1],(s*1.33,0,0),(0,0,1),(0,1,0),(s,0,0),.06,.012,(.50,.51,.51),0,hol=[list(i.coords)[:-1] for i in g.interiors]);pipe(D,[(s*1.295,a,b) for b,a in rect(1.31,.75,.085)+[-.10,1.35]],.014,RB,3,7,closed=True)
    rbox(D,(s*1.25,.62,.5),(.10,.06,1.0),.02,DK,5)
    rbox(D,(s*.62,1.80,-.50),(.95,.24,.02),.008,(.10,.16,.12),3,rx(.3)) # sun visors
rbox(D,(0,.001,.2),(2.6,.02,2.9),.004,(.07,.075,.08),3);lathe(D,[(0,.06),(.03,.10),(.05,.12),(.055,1e-3)],(0,1.985,.6),(0,-1,0),(1,.92,.80),4,28) if 0 else None
# wipers outside, horn cord, mirror clock
for s in(1,-1): pipe(D,[(s*.55,.93,-1.27),(s*.30,1.45,-.93),(s*.28,1.62,-.80)],.008,DK,3,6)
pipe(D,[(.75,1.95,-.30),(.75,1.62,-.28)],.004,RED,3,6);rbox(D,(.75,1.60,-.28),(.02,.05,.06),.008,RED,0)
for i in range(3): rbox(D,(-.45+i*.22,1.90,-.33),(.16,.07,.05),.012,DK,2)
# driver's seat arms and levers: throttle and brake are separate so that they move
for s in(1,-1): pad(D,(s*.31,.66,-.08),(.07,.05,.34),DK,5,None,.004,.02,4);pipe(D,[(s*.31,.64,.02),(s*.31,.42,.10),(s*.22,.40,.12)],.018,GR,1,10)
TH=node('lever');cyl(TH,(0,0,0),(0,.13,0),.010,AL,7,16);lathe(TH,[(.10,1e-3),(.105,.022),(.13,.030),(.155,.026),(.168,1e-3)],(0,0,0),(0,1,0),DK,0,28);rbox(TH,(0,-.004,0),(.05,.016,.05),.006,GR,1)
