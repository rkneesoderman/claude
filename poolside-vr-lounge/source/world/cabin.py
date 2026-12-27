from hp import *
# room space: eye (0,1.13,.02), floor y=0, cabin axis x=1.5, forward -z. Materials: 0 plastic 1 metal 2 dark gloss 3 rubber 4 lamp 5 leather 6 carpet 7 net 8 print (atlas) 9 screen 10 led cove
WH=(.80,.80,.78);OFF=(.70,.71,.70);GY_=(.34,.36,.38);DK=(.035,.038,.045);TEAL=(.016,.105,.125);TE2=(.03,.20,.225);YE=(.86,.52,.04);AL=(.66,.67,.69);CX=1.5;R=1.83;CY=.85
NODES={}
def node(n): NODES[n]=NODES.get(n) or Mesh();return NODES[n]
WP=.5334;WY0=1.13
wallx=lambda y:CX-np.sqrt(R*R-(np.asarray(y)-CY)**2)       # left wall, inner face
# ---- one window bay of side wall (left side): soft moulding running into a deep reveal
W=node('win');n=16
def rect_ring(w,h,r,k): # k points per corner/side, matched between rings
    o=[]
    for (x,y,a) in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),(-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,1.5*pi)):
        o+=[(x+r*math.cos(a+j*pi/2/(k-1)),y+r*math.sin(a+j*pi/2/(k-1))) for j in range(k)]
    return A(o)
y0,y1=.30,1.50;ym=(y0+y1)/2
outer=rect_ring(WP,y1-y0,1e-4,n)
rings=[];
def add(w,h,r,dep,cy=WY0): q=rect_ring(w,h,r,n);rings.append((q[:,0],q[:,1]+cy,dep))
rings.append((outer[:,0],outer[:,1]+ym,0.))
for w,h,r,d in((.500,.640,.15,0.),(.490,.630,.15,.002),(.470,.610,.15,.010),(.440,.580,.15,.014),(.405,.545,.145,.010),(.375,.515,.14,-.004),(.350,.490,.13,-.022),(.325,.462,.125,-.048),(.312,.446,.12,-.066),(.306,.440,.118,-.074),(.300,.434,.116,-.076)): add(w,h,r,d)
G=A([np.stack([wallx(y)+d,y,x],-1) for x,y,d in rings]);G=np.concatenate([G,G[:,:1]],1)
loft(W,G,WH,0,False,flip=True)
q=rect_ring(.300,.434,.116,n);pipe(W,[(float(wallx(b+WY0))-.077,b+WY0,a) for a,b in q],.0045,DK,3,8,closed=True)
q=rect_ring(.286,.420,.110,n);pipe(W,[(float(wallx(b+WY0))-.090,b+WY0,a) for a,b in q],.006,(.62,.63,.64),1,8,closed=True)
q=rect_ring(.300,.434,.116,n);G=A([[(float(wallx(b+WY0))-d,b+WY0,a) for a,b in q] for d in(.076,.135)]);G=np.concatenate([G,G[:,:1]],1);loft(W,G,(.45,.46,.47),0,False,flip=True) # tunnel to the skin
for s in(1,-1): pipe(W,[(float(wallx(y))+.001,y,s*WP/2) for y in np.linspace(y0,y1,14)],.0022,GY_,3,5,caps=False)
# lower panel with return-air slots
ys=np.linspace(.0,y0,12);prof=lambda y:wallx(y)+.012*np.sin(pi*np.clip((y-.0)/.3,0,1))
loft(W,A([np.stack([prof(ys),ys,np.full(12,z)],-1) for z in np.linspace(-WP/2,WP/2,4)]),OFF,0,flip=True)
for k in range(9): z=-.20+k*.05;rbox(W,(float(prof(.13))+.004,.13,z),(.010,.10,.017),.004,DK,3,rz(.0))
rbox(W,(float(prof(.285))+.008,.292,0),(.018,.014,WP),.006,AL,1)
# window shade: thin panel with a pull, lowered by an instance offset
SH=node('shade');G=[]
for b in np.linspace(-.23,.23,14): G.append([(float(wallx(b+WY0))-.070,b+WY0,a) for a in np.linspace(-.155,.155,8)])
loft(SH,A(G),(.74,.74,.71),0,flip=True,two=True);rbox(SH,(float(wallx(WY0-.225))-.060,WY0-.222,0),(.014,.020,.11),.006,(.74,.74,.71),0);
for k in range(5): b=-.18+k*.085;pipe(SH,[(float(wallx(b+WY0))-.069,b+WY0,a) for a in(-.15,.15)],.0012,GY_,0,4)
# ---- overhead bin, 1.0668 m long (two windows): curved door, latch, seams
BN=node('bin');BL=WP*2
def sect(P,z0,z1,m,col,mat=0,flip=False,r=.012,nz=5):
    P=A(P,float);d=np.gradient(P,axis=0);nn=np.c_[-d[:,1],d[:,0]];nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9
    zz=[z0,z0+r*.3,z0+r];sk=[r,r*.3,0];zs=zz+list(np.linspace(z0+r,z1-r,nz))[1:-1]+[z1-r,z1-r*.3,z1];ks=sk+[0]*(nz-2)+[0,r*.3,r]
    loft(m,A([np.c_[P-nn*k*(1 if not flip else -1),np.full(len(P),z)] for z,k in zip(zs,ks)]),col,mat,flip=flip)
bx0=float(wallx(1.50))
door=[(.62,1.60),(.70,1.605),(.755,1.625),(.79,1.665),(.80,1.72),(.795,1.80),(.775,1.88),(.745,1.95),(.70,2.01)]
from scipy.interpolate import splprep,splev
def smooth(P,n=26): t,u=splprep(A(P,float).T,s=0,k=3);return np.stack(splev(np.linspace(0,1,n),t),-1)
sect(smooth(door),-BL/2+.004,BL/2-.004,BN,WH,0,True,.012)
sect([(.60,1.585),(.70,1.60),(.80,1.72),(.75,1.99)],-BL/2,BL/2,BN,GY_,3,True,.0,3) if 0 else None
rbox(BN,(.772,1.655,0),(.030,.026,.20),.010,GY_,0,rz(.75));rbox(BN,(.780,1.650,0),(.018,.014,.15),.006,AL,1,rz(.75))
for z in(-.40,.40): rbox(BN,(.735,1.955,z),(.02,.012,.06),.004,GY_,0,rz(1.2))
# ---- service unit under the bins (one per seat row, .80 m)
PS=node('psu');PL=.81
sect(smooth([(bx0-.02,1.50),(bx0+.10,1.535),(.22,1.555),(.45,1.565),(.62,1.58)],20),-PL/2,PL/2,PS,OFF,0,True,.004)
N_=A([.12,-1,0]);N_=N_/np.linalg.norm(N_)
for k,x in enumerate((.10,.24,.38)): # reading lights and air vents
    y=1.546+.05*(x-.1)
    lathe(PS,[(-.002,.026),(.006,.026),(.010,.022),(.004,.017),(-.004,.014),(-.004,1e-4)],(x,y,.12),(0,-1,0),GY_,0,26);lathe(PS,[(.001,1e-4),(.001,.0125)],(x,y,.12),(0,-1,0),(1,.93,.80),4,20,flip=False)
    lathe(PS,[(-.004,.031),(.008,.031),(.013,.026),(.007,.020)],(x,y,-.10),(0,-1,0),GY_,0,28);lathe(PS,[(-.0,.019),(.016,.017),(.026,.011),(.027,.006),(.012,.003)],(x,y,-.10),(0,-1,0),OFF,0,20)
    for j in range(8): a=j*pi/4;rbox(PS,(x+math.cos(a)*.0265,y-.011,-.10+math.sin(a)*.0265),(.006,.006,.006),.002,GY_,0,seg=1)
    rbox(PS,(x,y-.003,.20),(.030,.008,.020),.004,(.12,.28,.62),0)
P0=A([(.44,1.5605,-.13),(.60,1.5745,-.13),(.60,1.5745,.0),(.44,1.5605,.0)]);PS.add(P0,np.tile([.09,-1,0],(4,1)),[[0,1,2],[0,2,3]],(1,1,1),8,[(.5,.0),(1.,.0),(1.,.25),(.5,.25)])
rbox(PS,(.52,1.572,-.065),(.18,.018,.15),.006,GY_,0,rz(.088))
for i in range(5):
    for j in range(5): cyl(PS,(.48+i*.02,1.566+i*.0017,.10+j*.02),(.48+i*.02,1.5625+i*.0017,.10+j*.02),.0045,DK,3,8)
# ---- ceiling: centre panel, two light coves
sh=node('shell');Z0,Z1=-19.6,9.6;zz=np.arange(Z0,Z1+.01,BL)
cz=smooth([(.70,2.02),(.78,2.10),(.92,2.17),(1.10,2.205),(1.5,2.215),(1.90,2.205),(2.08,2.17),(2.22,2.10),(2.30,2.02)],36)
loft(sh,A([np.c_[cz,np.full(36,z)] for z in zz]),WH,0,flip=False);cov=[(.74,2.045),(.775,2.085),(.82,2.115)]
for s in(1,-1):
    loft(sh,A([[(CX+s*(x-CX),y-.006,z) for x,y in cov] for z in np.linspace(Z0,Z1,8)]),(1,1,1),10,flip=s<0)
    loft(sh,A([[(CX+s*(x-CX),y,z) for x,y in((.60,1.58),(.66,2.0),(.76,2.05))] for z in np.linspace(Z0,Z1,8)]),GY_,3,flip=s<0)
for z in zz: pipe(sh,A([np.r_[q+[0,-.001],z] for q in cz[4:-4]]),.0025,GY_,3,5,caps=False)
for z in zz[::3]: rbox(sh,(CX,2.21,z+.5),(.30,.012,.16),.005,OFF,0);[rbox(sh,(CX-.1+k*.033,2.203,z+.5),(.012,.004,.12),.0015,DK,3) for k in range(7)]
# floor with a runner, tracks and glow strips
gx=np.r_[np.linspace(-.30,1.18,9),np.linspace(1.2,1.8,5),np.linspace(1.82,3.3,9)];gz=np.linspace(Z0,Z1,110);G=np.stack(np.meshgrid(gx,gz,indexing='ij'),-1);P=np.stack([G[...,0],np.zeros(G.shape[:2]),G[...,1]],-1);fl_=node('floor');loft(fl_,P,(.05,.058,.068),6,flip=True)
P_=fl_.n[-1];fl_.n[-1]=np.tile([0,1.,0],(len(P_),1))
for x in(.12,.90,2.10,2.88): rbox(sh,(x,.004,(Z0+Z1)/2),(.045,.012,Z1-Z0),.003,AL,1,seg=1)
for x in(1.205,1.795): rbox(sh,(x,.003,(Z0+Z1)/2),(.020,.008,Z1-Z0),.003,(.55,.9,.45),4,seg=1)
# bulkheads: front with doorway, curtain, exit sign, crew door; back wall
import shapely.geometry as sg
th=np.linspace(0,2*pi,97)[:-1];circ=sg.Polygon([(CX+1.86*math.cos(a),CY+1.86*math.sin(a)) for a in th]).intersection(sg.box(-2,0,5,2.25))
f=circ.difference(sg.box(1.17,-.1,1.83,1.98).buffer(-.05).buffer(.05))
for z,g,s in((Z0+.35,f,1),(Z1-.25,circ,-1)): ext(sh,list(g.exterior.coords)[:-1],(0,0,z),(1,0,0),(0,1,0),(0,0,1),.05,.01,OFF,0)
rbox(sh,(CX,1.0,Z0-.55),(3.4,2.4,.04),.01,OFF,0);rbox(sh,(CX,.98,Z0-.50),(.62,1.88,.05),.03,WH,0);rbox(sh,(CX+.22,1.0,Z0-.46),(.03,.14,.03),.01,AL,1);rbox(sh,(CX,1.55,Z0-.47),(.012,.012,.01),.004,DK,2)
for k in range(26): # gathered curtain
    pass
cu=[];
for x in np.linspace(0,1,120): cu.append((1.83-.24*x,.022*math.sin(x*60)*(1-.1*x)))
loft(sh,A([[(a,y,Z0+.44+b*(1.15-.25*y)) for a,b in cu] for y in np.linspace(.04,1.97,6)]),TE2,5,flip=False,two=True);pipe(sh,[(1.1,1.99,Z0+.44),(1.9,1.99,Z0+.44)],.010,AL,1,10)
def sign(m,c,w,h,uv,n=(0,0,1),up=(0,1,0),th=.03,col=GY_):
    c,n,up=A(c,float),A(n,float),A(up,float);u=np.cross(up,n);rbox(m,c,(w+.02,h+.02,th),.008,col,0,np.stack([u,up,n],1));P=[c+n*(th/2+.001)+u*a*w/2+up*b*h/2 for a,b in((-1,1),(1,1),(1,-1),(-1,-1))]
    m.add(P,np.tile(n,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(uv[0],uv[1]),(uv[2],uv[1]),(uv[2],uv[3]),(uv[0],uv[3])])
sign(sh,(CX,2.10,Z0+.62),.36,.13,(0,0,.5,.25))
for x in(.45,2.55): sign(sh,(x,1.62,Z0+.40),.52,.30,(0,.25,.5,.5))
# ---- a triple seat, facing -z; occupant A at x=0, pitch .47. Back face carries screen, tray, pocket
ST=node('seat');SX=[0,.47,.94]
def pad(m,c,sz,col,mat=5,M=None,bul=.018,r=.035,seg=6): # soft cushion: rounded box puffed in the middle
    k=len(m.p);rbox(m,(0,0,0),sz,r,col,mat,None,seg)
    for i in range(k,len(m.p)):
        P=m.p[i];q=np.clip(P/(A(sz)/2),-1,1);puff=np.stack([(1-q[:,(a+1)%3]**2)*(1-q[:,(a+2)%3]**2)*np.sign(q[:,a])*(np.abs(q[:,a])>.7) for a in range(3)],-1);P=P+puff*bul
        if M is not None: P=P@A(M).T;m.n[i]=m.n[i]@A(M).T
        m.p[i]=P+A(c)
RC=rx(.15)   # back recline: top leans aft (+z)
def B(x,y,z): return A([0,.44,.10])+RC@A([0,y-.44,z])+A([x,0,0]) # y height, z forward(-)/aft(+) of the back plane
for i,x in enumerate(SX):
    # cushion: two panels with a seam
    pad(ST,(x,.415,-.13),(.445,.12,.30),TEAL,5,rx(-.05),.014);pad(ST,(x,.425,-.36),(.445,.115,.17),TEAL,5,rx(.10),.014)
    # back: lumbar, middle, shoulders, wings
    pad(ST,B(x,.60,-.045),(.41,.22,.10),TEAL,5,RC,.018);pad(ST,B(x,.83,-.045),(.41,.23,.095),TEAL,5,RC,.016);pad(ST,B(x,1.02,-.040),(.40,.14,.085),TEAL,5,RC,.012)
    for s in(1,-1): pad(ST,B(x+s*.205,.78,-.050),(.045,.56,.115),TE2,5,RC,.006,.020)
    pad(ST,B(x,1.205,-.050),(.300,.205,.085),TE2,5,RC,.016,.035);
    for s in(1,-1): pad(ST,B(x+s*.165,1.20,-.075),(.055,.185,.075),TE2,5,RC@ry(s*.45),.008,.022)
    pad(ST,B(x,1.255,-.096),(.27,.10,.010),(.62,.61,.56),0,RC,.010,.004)   # paper headrest cover
    # rear shell
    k=len(ST.p);rbox(ST,(0,0,0),(.440,.80,.05),.024,GY_,0,None,6)
    for j in range(k,len(ST.p)):
        P=ST.p[j];w=np.interp(P[:,1],[-.4,.18,.30,.40],[1,1,.94,.80]);P[:,0]*=w;ST.p[j]=P@RC.T+B(x,.86,.030);ST.n[j]=ST.n[j]@RC.T
    # screen: bezel, glass
    rbox(ST,B(x,1.085,.060),(.292,.196,.020),.014,DK,2,RC,5);c=B(x,1.090,.0712);u=A([1,0,0]);v=RC@A([0,1,0]);nn=RC@A([0,0,1])
    q=[c+u*a*.128+v*b*.080 for a,b in((-1,1),(1,1),(1,-1),(-1,-1))];ST.add(q,np.tile(nn,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),9,[(0,0),(1,0),(1,1),(0,1)])
    rbox(ST,B(x+.10,.975,.0695),(.022,.010,.006),.002,(.5,.5,.5),1,RC,2);rbox(ST,B(x+.10,.975,.0722),(.013,.0045,.003),.001,DK,3,RC,1);cyl(ST,B(x-.105,.975,.066),B(x-.105,.975,.0725),.006,(.5,.5,.5),1,14);cyl(ST,B(x-.105,.975,.070),B(x-.105,.975,.0730),.0028,DK,3,10)
    # tray, latch
    rbox(ST,B(x,.795,.066),(.405,.262,.022),.012,OFF,0,RC,4);rbox(ST,B(x,.795,.0785),(.375,.232,.003),.0015,(.60,.61,.60),0,RC,2)
    rbox(ST,B(x,.945,.070),(.052,.024,.020),.007,(.45,.46,.48),0,RC,4);cyl(ST,B(x,.945,.078),B(x,.945,.086),.009,AL,1,16,.002)
    for s in(1,-1): rbox(ST,B(x+s*.208,.70,.066),(.014,.22,.024),.006,(.45,.46,.48),0,RC,3)
    # pocket with net, card, magazine
    k=len(ST.p);pg=[]
    for a in np.linspace(0,1,9): pg.append([B(x+w*.2,.640-.225*a,.056+.034*math.sin(pi*min(1,a*.9+.12))*(1-(w)**2*.6)) for w in np.linspace(-1,1,15)])
    loft(ST,A(pg),(.05,.055,.06),7,flip=True,uv=np.stack(np.meshgrid(np.linspace(0,1,9),np.linspace(0,1,15),indexing='ij'),-1));pipe(ST,[B(x+w*.2,.642,.058+.018*(1-w*w)) for w in np.linspace(-1,1,13)],.006,(.10,.11,.12),3,8)
    q=[B(x+a,b,.066) for a,b in((-.105,.705),(.045,.705),(.045,.47),(-.105,.47))];ST.add(q,np.tile(nn,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(.5,.25),(.75,.25),(.75,.625),(.5,.625)])
    q=[B(x+a,b,.060) for a,b in((-.02,.69),(.155,.68),(.155,.46),(-.02,.46))];ST.add(q,np.tile(nn,(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(.75,.25),(1.,.25),(1.,.625),(.75,.625)])
    # life vest pouch, belt
    rbox(ST,(x,.30,-.20),(.30,.06,.26),.02,(.62,.36,.03),5)
    for s in(1,-1): pipe(ST,[(x+s*.215,.46,.02),(x+s*.17,.50,-.05),(x+s*.06,.505,-.14)],.004,(.10,.11,.12),5,6);loft(ST,A([[(x+s*(.215-.17*a),.468+.045*math.sin(a*2.2),.03-.18*a+w) for w in(-.022,.022)] for a in np.linspace(0,1,14)]),(.10,.11,.13),5,flip=s<0,two=True)
    rbox(ST,(x+.01,.516,-.150),(.062,.016,.050),.006,AL,1,ry(.1),4);rbox(ST,(x+.018,.526,-.150),(.040,.006,.044),.003,(.80,.81,.82),1,ry(.1)@rz(.12),3)
# arm rests
for i,x in enumerate((-.235,.235,.705,1.175)):
    w=.050;rbox(ST,(x,.645,-.13),(w,.042,.40),.018,(.10,.11,.125),5,None,5);rbox(ST,(x,.612,-.12),(w*.72,.035,.36),.012,GY_,0,None,3);cyl(ST,(x-w*.42,.605,.085),(x+w*.42,.605,.085),.040,GY_,0,26,.006)
    cyl(ST,(x+w*.35,.625,-.27),(x+w*.35+.012,.625,-.27),.013,AL,1,18,.002)
    ext(ST,[(-.13,.36),(.10,.36),(.115,.60),(.055,.64),(.02,.60),(-.03,.50),(-.13,.46)],(x,0,0),(0,0,1),(0,1,0),(1,0,0),.018,.004,GY_,0,seg=2)
# beams, legs, literature of bolts
for z in(-.36,-.02): cyl(ST,(-.24,.335,z),(1.18,.335,z),.024,AL,1,20,.003)
for x in(.12,.90):
    ext(ST,[(-.43,.012),(.16,.012),(.16,.035),(.05,.07),(.03,.34),(-.05,.34),(-.03,.11),(-.27,.075),(-.33,.30),(-.38,.34),(-.41,.32),(-.36,.10),(-.43,.045)],(x,0,0),(0,0,1),(0,1,0),(1,0,0),.032,.006,AL,1,seg=2)
    for z in(-.38,.10): cyl(ST,(x,.03,z),(x,.055,z),.014,AL,7 if 0 else 1,12,.002)
rbox(ST,(.70,.19,-.06),(.26,.10,.22),.02,DK,0) # electronics box
# ---- your own tray, folded down, with a drink and a snack
TR=node('tray');rbox(TR,(0,.690,-.395),(.420,.018,.262),.009,OFF,0,None,4);rbox(TR,(0,.6985,-.395),(.385,.004,.226),.002,(.62,.63,.62),0,None,2);lathe(TR,[(.0,.041),(.002,.042),(.0005,.037),(-.004,.036),(-.004,1e-4)],(.115,.701,-.335),(0,1,0),(.55,.56,.55),0,40)
for s in(1,-1): ext(TR,[(-.55,.70),(-.53,.715),(-.27,.690),(-.27,.672),(-.54,.655)],(s*.214,0,0),(0,0,1),(0,1,0),(1,0,0),.012,.003,(.45,.46,.48),0)
lathe(TR,[(0,1e-4),(0,.0275),(.004,.029),(.088,.0375),(.0905,.039),(.0905,.0365),(.086,.0362),(.006,.0268),(.006,1e-4)],(.115,.698,-.335),(0,1,0),(.80,.86,.88),11,44)
pad(TR,(-.095,.713,-.37),(.125,.020,.085),TE2,1,ry(.35),.008,.006,4)
q=[A([-.095,.7300,-.37])+ry(.35)@A([a*.056,.0,b*.036]) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))];TR.add(q,np.tile([0,1.,0],(4,1)),[[0,2,1],[0,3,2]],(1,1,1),8,[(0,.625),(.5,.625),(.5,.92),(0,.92)])
rbox(TR,(.04,.7015,-.44),(.10,.002,.10),.001,(.78,.77,.73),0,ry(.2),1)
