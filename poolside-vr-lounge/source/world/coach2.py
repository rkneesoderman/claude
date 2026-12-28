# ================= outside: bus centre x=0, road y=0, front at z=-6.5
from decor import tyre
X_=nd('bus');CRM=(.80,.76,.64);TEA=(.012,.20,.23);YL=(.88,.52,.03);BL=6.5
wy=pchip([.28,.40,.70,1.2,2.0,2.9,3.2,3.42,3.55,3.60],[1.20,1.245,1.27,1.275,1.275,1.262,1.235,1.15,.98,.80]);fy=pchip([.28,.45,.9,1.35,1.9,2.6,3.1,3.35,3.52,3.60],[6.40,6.48,6.52,6.50,6.42,6.24,6.05,5.88,5.60,5.35]);by=pchip([.28,.5,1.2,2.4,3.1,3.4,3.55,3.60],[6.42,6.48,6.5,6.46,6.38,6.22,5.95,5.75])
def ringy(y,n=11,ins=0.):
    w,f,b=float(wy(y))-ins,float(fy(y))-ins,float(by(y))-ins;rf=min(.62,w*.7);rb=.26;o=[]
    for (cx,cz,rx_,rz_,a0) in((w-rf,-(f-rf*.62),rf,rf*.62,0),(-(w-rf),-(f-rf*.62),rf,rf*.62,pi/2),(-(w-rb),b-rb,rb,rb,pi),(w-rb,b-rb,rb,rb,1.5*pi)):
        for k in range(n): a=a0+k*pi/2/(n-1);o.append((cx+rx_*math.cos(a),y,cz-rz_*math.sin(a)))
    return A(o)
def fill(R):
    o=[]
    for i in range(len(R)):
        a,b=R[i],R[(i+1)%len(R)];m=max(1,int(np.linalg.norm(b-a)/.45));o+=[a+(b-a)*q/m for q in range(m)]
    return A(o)
n0=max(len(fill(ringy(y))) for y in(.7,1.2));
def ring2(y,ins=0.):
    R=ringy(y,11,ins);d=np.r_[0,np.cumsum(np.linalg.norm(np.roll(R,-1,0)-R,axis=1))];Q=np.vstack([R,R[:1]]);t=np.linspace(0,d[-1],141)[:-1];t=np.unique(np.r_[t]);return np.c_[np.interp(t,d,Q[:,0]),np.interp(t,d,Q[:,1]),np.interp(t,d,Q[:,2])]
def slab(y0,y1,col,mt,n=5,ins=0.): loft(X_,A([ringy(y,11,ins) for y in np.linspace(y0,y1,n)]),col,mt,True,flip=True)
WHL=((-3.95,),(3.05,),(4.40,))
slab(.36,.98,CRM,20,8);slab(.98,1.02,YL,20,2);slab(1.02,1.42,TEA,20,5);slab(1.42,1.46,YL,20,2);slab(1.46,1.98,CRM,20,5);slab(3.02,3.60,CRM,20,14)
R=ringy(3.60);G=[];c=R.mean(0)*A([1,1,0])
for k in(1,.9,.6,.3,.03): G.append(np.c_[R[:,0]*k,np.full(len(R),3.60+.035*(1-k*k)),R[:,2]*(1-(1-k)*.18)])
loft(X_,A(G),CRM,20,True,flip=True)
# window band: dark glass all round with lighter pillars seen through, frames on the opening line
loft(X_,A([ringy(y,11,.004) for y in np.linspace(1.98,3.02,8)]),(.018,.024,.030),2,True,flip=True)
for s in(1,-1):
    for k in range(7):
        z=-1.66-.84+k*1.68-ZO;x=float(wy(2.5));pipe(X_,[(s*(float(wy(y))+.002),y,z) for y in np.linspace(1.98,3.02,5)],.014,RB,3,6)
    pipe(X_,[(s*(float(wy(1.98))+.002),1.98,z) for z in(-5.6,6.1)],.012,RB,3,6);pipe(X_,[(s*(float(wy(3.02))+.004),3.02,z) for z in(-5.4,6.0)],.012,AL,7,6)
    # luggage doors and latches, wheel arches, side markers
    for a,b in((-2.95,-1.35),(-1.32,.28),(.31,1.95)):
        P=[(s*(float(wy(y))+.003),y,z) for z,y in rr2(b-a,.62,.05,3,(a+b)/2,.72)];pipe(X_,P,.006,DK,3,5,closed=True);rbox(X_,(s*1.281,.55,(a+b)/2),(.018,.045,.16),.008,CH,7,None,2)
    for z,r in((-3.95,.585),(3.05,.585),(4.42,.585)):
        G=[[(s*(1.283-.02*u),.50+r*math.sin(a),z+r*math.cos(a)) for a in np.linspace(-.25,pi+.25,26)] for u in(0,1)];pipe(X_,G[0],.022,DK,3,7);cap_=A([(s*1.279,.50+r*math.sin(a),z+r*math.cos(a)) for a in np.linspace(-.24,pi+.24,24)]);cap(X_,cap_,(.012,.012,.013),3,(s,0,0))
    for z in(-3.95,3.05,4.42):
        tyre(X_,(s*1.13,.50,z),.50,.29,(.70,.71,.73),30);lathe(X_,[(0,.31),(.03,.30),(.05,.20),(.10,.12),(.13,.11),(.135,1e-3)],(s*1.18,.50,z),(s,0,0),CH,7,30);[cyl(X_,(s*1.22,.50+.21*math.cos(a),z+.21*math.sin(a)),(s*1.265,.50+.21*math.cos(a),z+.21*math.sin(a)),.016,CH,7,6) for a in np.linspace(0,2*pi,11)[:-1]]
    for z in np.linspace(-5.2,5.9,7): rbox(X_,(s*(float(wy(1.10))+.004),1.10,z),(.02,.035,.09),.006,(1,.45,.03),4,None,1)
    # long side print
    q=[(s*1.2795,y,z) for z,y in((-2.6*s if 0 else (-2.7 if s<0 else 2.7),1.90),((2.7 if s<0 else -2.7),1.90),((2.7 if s<0 else -2.7),1.50),((-2.7 if s<0 else 2.7),1.50))];pr(X_,q,(s,0,0),(0,.25,1,.5),11)
    # mirrors on long arms
    P=[(s*1.02,3.22,-5.86),(s*1.20,3.24,-6.45),(s*1.34,3.10,-6.72),(s*1.36,2.90,-6.74)];pipe(X_,sm(P,12),.030,DK,20,10);rbox(X_,(s*1.38,2.62,-6.72),(.24,.46,.12),.045,DK,20,None,4);rbox(X_,(s*1.38,2.66,-6.655),(.19,.30,.01),.02,CH,7);rbox(X_,(s*1.38,2.45,-6.655),(.19,.09,.01),.02,CH,7)
    # headlamps, fog lamps, tail lamps
    f=-6.40;ex=s*.84
    for x,y,r in((.93,.86,.105),(.70,.86,.088)): z=-float(fy(y))+.62*.62*0+(.045 if x<.8 else .15);cyl(X_,(s*x,y,z+.10),(s*x,y,z-.035),r+.03,DK,20,30,.01);cyl(X_,(s*x,y,z+.02),(s*x,y,z-.042),r,(1,.97,.9),4,28,.012)
    rbox(X_,(s*.80,1.01,-6.42),(.44,.035,.10),.012,(1,.5,.05),4);cyl(X_,(s*.86,.48,-6.2),(s*.86,.48,-6.40),.06,(1,.93,.7),4,20,.01)
    for y,cc in((1.75,(.9,.03,.02)),(1.55,(1,.45,.03)),(1.35,(.9,.03,.02)),(1.15,(.8,.8,.78))): cyl(X_,(s*1.02,y,6.40),(s*1.02,y,6.525),.082,cc,4 if cc[0]>.85 else 20,22,.012)
# windscreen divider, wipers, front emblem, number, bumper, destination box
def fz(x,y):
    R=ringy(y,11,0);m=(R[:,2]<0);o=np.argsort(R[m][:,0]);return float(np.interp(x,R[m][o][:,0],R[m][o][:,2]))
loft(X_,A([[(x,y,fz(x,y)-.012) for x in np.linspace(-1.13,1.13,25)] for y in np.linspace(1.42,3.00,9)]),(.018,.024,.030),2,two=True)
P=[(x,1.42+.0*x*x,fz(x,1.42)-.016) for x in np.linspace(-1.13,1.13,17)];pipe(X_,P,.016,RB,3,7);pipe(X_,[(0,y,fz(0,y)-.018) for y in np.linspace(1.42,3.0,7)],.012,RB,3,7)
for s in(1,-1): a=A([s*.95,1.40,fz(.95,1.40)-.04]);b=A([s*.30,1.95,fz(.3,1.95)-.05]);pipe(X_,[a,(a+b)/2+[0,0,-.02],b],.011,DK,3,6);pipe(X_,[b+A([s*.10,-.42,-.0+ (fz(.3,1.55)-fz(.3,1.95))]),b+A([-s*.09,.40,(fz(.3,2.35)-fz(.3,1.95))])],.012,RB,3,6)
rbox(X_,(0,3.21,-5.83),(1.70,.30,.40),.04,DK,20);pr(X_,[(a*.80,3.21+b*.12,-6.036) for a,b in((1,1),(-1,1),(-1,-1),(1,-1))],(0,0,-1),(0,0,1,.25),11)
cyl(X_,(0,1.20,-6.45),(0,1.20,-6.555),.19,CH,7,40,.012);pr(X_,[(a*.165,1.20+b*.165,-6.558) for a,b in((1,1),(-1,1),(-1,-1),(1,-1))],(0,0,-1),(.80,.52,1.,.72),11)
P=[(x,.42,fz(x*.98,.60)-.03) for x in np.linspace(-1.16,1.16,19)];loft(X_,A([[(p[0],.42+.12*math.sin(a),p[2]-.05*math.cos(a)) for a in np.linspace(-pi/2-.4,pi/2+.4,9)] for p in P]),TEA,20,two=True);rbox(X_,(0,.42,-6.58),(.44,.14,.02),.008,(.85,.84,.76),0)
[rbox(X_,(0,.62+k*.055,-6.505),(.92-.02*k,.018,.03),.006,DK,20) for k in range(4)]
# back: window, engine door with louvres, plate, big print
loft(X_,A([[(x,y,float(by(y))+.006) for x in np.linspace(-.90,.90,7)] for y in np.linspace(2.12,2.98,5)]),(.018,.024,.030),2,two=True);rbox(X_,(0,.92,6.50),(1.6,.90,.03),.02,CRM,20);[rbox(X_,(0,.66+k*.055,6.522),(1.30,.026,.02),.006,DK,20,rx(.5),1) for k in range(8)];pr(X_,[(a*.86,1.72+b*.215,6.512) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))],(0,0,1),(0,.25,1,.5),11);rbox(X_,(0,.42,6.50),(2.4,.22,.14),.05,DK,20);rbox(X_,(0,1.22,6.52),(.44,.13,.012),.004,(.85,.84,.76),0);cyl(X_,(-.8,.30,6.2),(-.8,.29,6.56),.05,CH,7,18)
# roof: air conditioning pods, hatches, clearance lamps
for z in(-2.6,2.9): rbox(X_,(0,3.70,z),(1.75,.20,2.2),.09,CRM,20,None,4);[(cyl(X_,(0,3.79,z+q),(0,3.815,z+q),.30,DK,3,28,.008),[rbox(X_,(0,3.82,z+q),(.60,.010,.016),.003,AL,1,ry(a),1) for a in np.linspace(0,pi,6)[:-1]]) for q in(-.55,.55)]
rbox(X_,(0,3.655,.15),(.80,.07,.80),.03,AL,0);[rbox(X_,(x,3.475,-5.66),(.10,.05,.05),.015,(1,.5,.05),4) for x in(-.75,-.25,.25,.75)];[rbox(X_,(x,3.47,6.10),(.10,.05,.05),.015,(.9,.03,.02),4) for x in(-.6,0,.6)]
rbox(X_,(0,.40,0),(2.2,.20,11.6),.04,(.02,.02,.022),3)
# the door, on the right near the front
pipe(X_,[(1.282,y,z) for z,y in rr2(.98,2.30,.08,4,-5.30,1.62)],.018,RB,3,7,closed=True);rbox(X_,(1.277,2.30,-5.30),(.02,.96,.80),.05,(.02,.028,.034),2);rbox(X_,(1.277,1.10,-5.30),(.02,.90,.80),.05,(.02,.028,.034),2);pipe(X_,[(1.29,1.2,-4.95),(1.32,1.25,-4.95),(1.32,1.9,-4.95),(1.29,1.95,-4.95)],.012,CH,7,7)
# ================= traffic: centre at the origin, road y=0, front at -z, wheels in the arches
def car(key,L,W,prof,glass,wb,rw,col=(.62,.62,.62),box=None,lights=.62):
    """prof: roofline points (z,y) front to back; glass: (z0,z1,z2,z3) windscreen foot, top, rear top, rear foot"""
    m=nd(key);z=A([p[0] for p in prof]);yt=pchip(z,[p[1] for p in prof]);Z=np.unique(np.r_[np.linspace(-L/2,L/2,45),z]);g0,g1,g2,g3=glass;belt=pchip([-L/2,-L/2+.25,g0,0,g3,L/2-.12,L/2],[.60,.72,.90,.94,.95,.86,.70])
    top=lambda q:float(yt(q))
    for s in(1,-1):
        G=[]
        for q in Z:
            t=abs(q)/(L/2);w=W/2*(1-.12*t**5-.02*t);lo=.26;arch=0
            for c in(-wb/2,wb/2):
                d=abs(q-c)
                if d<rw+.07: arch=max(arch,rw+math.sqrt((rw+.07)**2-d*d))
            lo=max(lo,arch);b=min(float(belt(q)),max(top(q),.5));G.append([(s*(w-.10),lo-.04,q),(s*(w-.015),lo+.01,q),(s*w,max(lo+.03,.46),q),(s*(w+.006),max(lo+.04,.62),q),(s*(w-.012),max(lo+.05,b-.07),q),(s*(w-.055),max(lo+.055,b),q)])
        loft(m,A(G),col,0,flip=s>0,two=True)
        # greenhouse side
        hw=lambda y:W/2-.075-.30*(y-.92)/.75
        qs=np.linspace(g0,g3,15);G=[[(s*hw(y),y,q) for y in np.linspace(.93,max(.95,min(top(q)-.035,.93+(1e3))),4)] for q in qs];loft(m,A(G),GL_,2,flip=s>0,two=True)
        for a,b in(((g0,.92),(g1,top(g1)-.02)),((g3,.94),(g2,top(g2)-.02)),(((g1+g2)/2+.05,.93),((g1+g2)/2+.05,top((g1+g2)/2)-.02))): pipe(m,[(s*(hw(a[1])+.004),a[1],a[0]),(s*(hw(b[1])+.004),b[1],b[0])],.028,col,0,6)
        pipe(m,[(s*(hw(top(q)-.03)+.008),top(q)-.03,q) for q in np.linspace(g1,g2,7)],.030,col,0,6)
        for c in(-wb/2,wb/2): tyre(m,(s*(W/2-.125),rw,c),rw,.21,(.66,.67,.69),16);loft(m,A([[(s*(W/2-.03),rw+(rw+.06)*math.sin(a),c+(rw+.06)*math.cos(a)),(s*(W/2-.35),rw+(rw+.06)*math.sin(a),c+(rw+.06)*math.cos(a))] for a in np.linspace(-.2,pi+.2,14)]),RB,3,two=True)
        rbox(m,(s*(W/2+.07),.99,g0+.35),(.16,.11,.08),.03,col,0);rbox(m,(s*(W/2-.17),lights,-L/2+.075),(.30,.11,.10),.03,(1,.97,.88),4);rbox(m,(s*(W/2-.15),lights+.12,L/2-.045),(.22,.14,.07),.02,(.85,.02,.015),4)
        for q in(g1+.15,(g1+g2)/2+.35): rbox(m,(s*(W/2-.022),.83,q),(.03,.025,.14),.008,col,0)
    Zt=np.unique(np.r_[np.linspace(-L/2+.02,g0,9)]);dk=lambda Zs:loft(m,A([[(x*(W/2*(1-.12*(abs(q)/(L/2))**5)-.055),min(float(belt(q)),max(top(q),.5))+.035*(1-x*x),q) for x in np.linspace(-1,1,9)] for q in Zs]),col,0,two=True)
    dk(Zt)
    if g3<L/2-.15: dk(np.linspace(g3,L/2-.02,7))
    rf=np.linspace(g1,g2,9);loft(m,A([[(x*(hw(top(q)-.03)),top(q)-.03+.045*(1-x*x),q) for x in np.linspace(-1,1,9)] for q in rf]),col,0,two=True)
    for a,b in((g0,g1),(g2,g3)): loft(m,A([[(x*(W/2-.10-.27*t0),y0,z0) for x in np.linspace(-1,1,7)] for t0,y0,z0 in [((t if a==g0 else 1-t),(.92+(top(b)-.03-.92)*t) if a==g0 else (top(a)-.03+(.95-top(a)+.03)*t),a+(b-a)*t) for t in np.linspace(.02,.98,5)]]),GL_,2,two=True)
    for e in(-1,1):
        w=W/2*.86;yb=min(float(belt(e*L/2)),max(top(e*L/2),.5));loft(m,A([[(x*(w-.012),.27+(yb-.25)*t,e*(L/2+.07*(1-x*x)*math.sin(pi*(.15+.75*t))-.0*t)) for x in np.linspace(-1,1,13)] for t in np.linspace(0,1,7)]),col,0)
    rbox(m,(0,.42,-L/2-.03),(W*.84,.20,.14),.06,DK,20);rbox(m,(0,.62,-L/2-.045),(W*.40,.12,.06),.02,DK,20);rbox(m,(0,.42,L/2+.03),(W*.84,.20,.14),.06,DK,20);rbox(m,(0,.62,L/2+.07),(.34,.11,.02),.005,(.8,.8,.75),0);rbox(m,(0,.24,0),(W*.80,.06,L*.86),.02,RB,3)
    return m
GL_=(.03,.05,.055)
car('sedan',4.75,1.84,[(-2.375,.62),(-2.1,.78),(-1.05,.98),(-.35,1.42),(.45,1.46),(1.0,1.38),(1.75,1.02),(2.2,.98),(2.375,.70)],(-1.08,-.32,.95,1.80),2.80,.325)
car('suv',4.80,1.96,[(-2.40,.74),(-2.2,.96),(-1.15,1.08),(-.55,1.68),(.4,1.76),(1.7,1.70),(2.25,1.05),(2.40,.80)],(-1.15,-.52,1.72,2.22),2.85,.37,lights=.78)
p=car('pickup',5.60,1.98,[(-2.80,.78),(-2.6,1.0),(-1.45,1.12),(-.95,1.74),(.1,1.80),(.45,1.74),(.72,1.02),(2.6,1.0),(2.80,.80)],(-1.45,-.92,.42,.68),3.65,.39,lights=.80)
rbox(p,(0,.99,1.75),(1.70,.03,1.95),.01,DK,3);[rbox(p,(s*.93,1.03,1.76),(.09,.06,2.0),.02,(.62,.62,.62),0) for s in(1,-1)];rbox(p,(0,1.0,2.74),(1.8,.10,.08),.02,(.62,.62,.62),0)
# lorry: tractor and a long trailer with a lemon print, 17 m
m=nd('truck');cb=(.60,.03,.02)
rbox(m,(0,2.05,-6.2),(2.40,2.7,1.75),.22,cb,20,None,5);rbox(m,(0,1.05,-7.6),(1.75,1.10,1.55),.20,cb,20,None,5);rbox(m,(0,2.38,-7.065),(2.10,.85,.06),.10,GL_,2);[rbox(m,(s*1.195,2.35,-6.62),(.04,.75,.75),.08,GL_,2) for s in(1,-1)];rbox(m,(0,3.55,-5.85),(2.2,.75,1.3),.25,cb,20,rx(.18),4)
rbox(m,(0,1.02,-8.39),(1.35,.90,.06),.02,CH,7);[rbox(m,(0,.68+k*.085,-8.43),(1.25,.03,.03),.008,DK,3,None,1) for k in range(9)];rbox(m,(0,.45,-8.45),(2.35,.36,.30),.08,CH,7)
for s in(1,-1):
    rbox(m,(s*.93,1.0,-8.22),(.30,.22,.22),.05,(1,.97,.88),4);cyl(m,(s*1.18,.9,-5.2),(s*1.18,3.9,-5.2),.085,CH,7,18);cyl(m,(s*1.05,.75,-5.9),(s*1.05,.75,-4.9),.30,CH,7,24,.04);rbox(m,(s*1.42,2.35,-7.1),(.22,.50,.12),.04,CH,7)
    for z,w in((-7.45,.30),(-4.2,.55),(-3.0,.55),(5.9,.55),(7.15,.55)): tyre(m,(s*(1.20-w/2),.50,z),.50,w,(.70,.71,.73),14)
    rbox(m,(s*1.10,.78,-7.45),(.34,.10,1.35),.05,cb,20)
    for z in np.linspace(-3.6,8.0,8): rbox(m,(s*1.292,1.12,z),(.02,.05,.10),.008,(1,.45,.03),4,None,1)
    pr(m,[(s*1.301,y,z) for z,y in(((-3.7 if s<0 else 8.2),3.85),((8.2 if s<0 else -3.7),3.85),((8.2 if s<0 else -3.7),1.35),((-3.7 if s<0 else 8.2),1.35))],(s,0,0),(0,.75,1,1),11);rbox(m,(s*.95,1.05,8.47),(.30,.12,.04),.01,(.85,.02,.015),4)
rbox(m,(0,2.60,2.25),(2.59,2.80,12.4),.03,(.78,.78,.76),0,None,2);rbox(m,(0,1.08,2.2),(2.3,.20,12.2),.03,GR,0);rbox(m,(0,.80,-4.2),(1.1,.25,4.0),.05,DK,0);rbox(m,(0,2.6,8.46),(2.45,2.65,.03),.01,(.70,.70,.68),0);[cyl(m,(x,1.35,8.49),(x,3.9,8.49),.022,AL,1,8) for x in(-.3,.3)]
for s in(1,-1): [cyl(m,(s*.9,.5,z),(s*.9,1.05,z),.05,GR,0,10) for z in(-1.6,)]
# motorhome with a bicycle on the back
m=nd('rv');rbox(m,(0,1.95,.35),(2.25,2.55,5.9),.22,(.80,.78,.70),20,None,5);rbox(m,(0,2.72,-2.75),(2.15,1.00,1.15),.25,(.80,.78,.70),20,None,5);rbox(m,(0,1.05,-3.15),(1.95,.85,1.25),.20,(.80,.78,.70),20,None,5);loft(m,A([[(x*(.90-.05*t),1.42+.80*t,-3.45+.55*t) for x in np.linspace(-1,1,5)] for t in np.linspace(0,1,4)]),GL_,2,two=True)
for s in(1,-1):
    for a,b,y,h_ in((-1.6,-.4,2.1,.55),(.2,1.5,2.1,.55),(2.1,2.9,2.1,.45)): rbox(m,(s*1.125,y,(a+b)/2),(.03,h_,b-a),.05,GL_,2)
    rbox(m,(s*1.05,1.78,-2.90),(.05,.55,.60),.05,GL_,2)
    for y,c,h_ in((1.42,(.75,.28,.03),.14),(1.24,(.32,.12,.04),.09)): rbox(m,(s*1.128,y,.35),(.02,h_,5.6),.006,c,0,None,1)
    for z in(-2.75,2.0): tyre(m,(s*.95,.37,z),.37,.24,(.70,.71,.73),16)
    rbox(m,(s*.72,.98,-3.80),(.30,.20,.10),.03,(1,.97,.88),4);rbox(m,(s*.95,1.1,3.31),(.16,.30,.04),.01,(.85,.02,.015),4)
rbox(m,(0,.60,-3.78),(1.95,.22,.16),.06,CH,7);rbox(m,(0,.98,-3.79),(.95,.24,.06),.02,DK,20);rbox(m,(0,3.28,.8),(.75,.16,1.0),.05,(.75,.74,.70),0);rbox(m,(0,2.35,3.31),(1.3,.65,.03),.08,GL_,2);pipe(m,[(-.9,3.25,2.4),(-.9,1.2,3.38),(-.9,.8,3.38)],.018,CH,7,7);pipe(m,[(-.5,3.25,2.4),(-.5,1.2,3.38),(-.5,.8,3.38)],.018,CH,7,7)
for x in(-.55,.55): lathe(m,[(math.cos(a)*.014,.32+math.sin(a)*.014) for a in np.linspace(0,2*pi,9)],(x+.1,1.35,3.46),(0,0,1),RB,3,30);[cyl(m,(x+.1,1.35,3.46),(x+.1+.31*math.cos(a),1.35+.31*math.sin(a),3.46),.003,CH,7,4) for a in np.linspace(0,2*pi,13)[:-1]]
pipe(m,[(-.45,1.35,3.46),(-.15,1.80,3.46),(.40,1.80,3.46),(.65,1.35,3.46),(.10,1.35,3.46),(-.15,1.80,3.46)],.018,(.05,.45,.50),20,8)
