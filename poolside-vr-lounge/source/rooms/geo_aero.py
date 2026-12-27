import geolib as g;from geolib import *
# mats: 0 glossy deck 1 white 2 lagoon bed/sand 3 fabric 4 grass 5 glass tower
C0=(0,-.3)
deck=Point(*C0).buffer(2.3,quad_segs=32)
poly((0,0,0),UX,UZ,deck,TILE,(0,1,0),1.7)
rim=[(C0[0]+2.3*math.cos(a),C0[1]+2.3*math.sin(a)) for a in np.linspace(0,2*pi,97)[:-1]]
sweep([(x,-.5,z) for x,z in rim],(0,.5,0),PLAS,(0,-.2,-.3),False,1.1,closed=True)
sweep([(x*.7,-1.75,z*.7-.1) for x,z in rim],(0,1.3,0),PLAS,(0,-1,-.3),False,.5,closed=True)
# bridge to shore behind
poly((0,-.02,0),UX,UZ,box(-.8,1.6,.8,22),PLAS,(0,1,0),.6)
for s in(-1,1): poly((s*.8,-.02,0),UZ,UY,box(1.6,-.16,22,0),PLAS,(s,0,0),.4)
# crescent garden beds along the front edge of the deck
def sect(r0,r1,a0,a1,n=30):
    A=np.radians(np.linspace(a0,a1,n));return Polygon([(C0[0]+r1*math.sin(a),C0[1]-r1*math.cos(a)) for a in A]+[(C0[0]+r0*math.sin(a),C0[1]-r0*math.cos(a)) for a in A[::-1]])
for a0,a1 in((-104,-27),(27,104)):
    o=sect(1.80,2.16,a0,a1).buffer(.045,quad_segs=6);inn=o.buffer(-.035)
    poly((0,.15,0),UX,UZ,o.difference(inn),PLAS,(0,1,0),1.6);poly((0,.125,0),UX,UZ,inn,4,(0,1,0),1.6)
    e=[(x,0,z) for x,z in list(o.exterior.coords)[:-1]];sweep(e,(0,.15,0),PLAS,None,False,1.3,closed=True)
    q=patches[-1];c_=(q['P'][0]+q['P'][1])/2+.01*q['N'][0]
    if o.contains(Point(c_[0],c_[2])): q['N']*=-1
# two slim hoops over the seat
for zz,rad in((.95,2.15),(1.65,2.25)):
    tube([(rad*math.cos(a),max(-.3,-.1+rad*1.28*math.sin(a)),zz+.55*math.sin(a)) for a in np.linspace(-.08,pi+.08,33)],.045,PLAS,1.,7)
# land
def fb(x,z):
    return .5*np.sin(x*.045+1.3)*np.cos(z*.038+.4)+.3*np.sin(x*.083-z*.061+2.1)+.2*np.sin(x*.031+z*.112)
def height(x,z):
    a=np.arctan2(x,-z);r=np.hypot(x,z)
    shore=21+4.5*np.sin(a*2+.6)+3*np.sin(a*3-1.)+2*np.sin(a*5+.3)
    q=(r-shore)
    land=.9*(1-np.exp(-np.maximum(q,0)/3.))+np.clip(q/70,0,1)**1.25*(15+9*fb(x,z))*(1-.55*np.clip((q-60)/80,0,1))+1.4*np.clip(q/12,0,1)*fb(x*2.3,z*2.3)
    bed=-1.75+1.55*np.exp(np.minimum(q,0)/3.4)
    return np.where(q>0,-.2+land,bed)
rs=np.concatenate([np.linspace(.0,14,3),np.linspace(16,34,12),34+np.linspace(0,1,13)[1:]**1.5*130]);na=84
A_,R_=np.meshgrid(np.linspace(0,2*pi,na+1),rs);X=R_*np.sin(A_);Z=-R_*np.cos(A_);Y=height(X,Z)
e=.3;nx=-(height(X+e,Z)-height(X-e,Z))/(2*e);nz=-(height(X,Z+e)-height(X,Z-e))/(2*e);N=np.stack([nx,np.ones_like(nx),nz],-1);N/=np.linalg.norm(N,axis=-1)[...,None]
T=[]
for i in range(len(rs)-1):
    for j in range(na):
        p=i*(na+1)+j;q=p+na+1
        if i: T.append([p,q,p+1])
        T.append([q,q+1,p+1])
patches.append(dict(P=np.stack([X,Y,Z],-1).reshape(-1,3),N=N.reshape(-1,3),uv=np.stack([X,Z],-1).reshape(-1,2),T=np.array(T),mat=4,d=.13))
def ground(x,z):return float(height(np.array(x,float),np.array(z,float)))
# glass towers
def tower(x,z,r,h,k):
    y=ground(x,z)-1;pr=[]
    for t in np.linspace(0,1,13):
        if k==0: q=r*(1-.72*t**2.2)*(1+.10*math.sin(t*5))
        elif k==1: q=r*math.sqrt(max(1-(t*1.0)**3.2,0))*(1+.05*math.sin(t*9))
        else: q=r*(.62+.38*math.cos(t*2.6-1.1))*math.sqrt(max(1-t**9,0))
        pr.append((max(q,.02),y+h*t))
    revolve(x,z,pr,5,.09,16)
tower(-21,-88,6.2,52,0);tower(-35,-83,5.0,36,1);tower(-9,-97,4.6,38,2);tower(27,-94,5.6,45,1);tower(39,-82,4.4,30,0)
# shore pods: white shells with a glass band
def pod(x,z,r):
    y=ground(x,z)-.4
    a=np.linspace(0,1,4)
    revolve(x,z,[(r*math.cos(t*.5),y+r*.72*math.sin(t*.5)) for t in a*1.0],PLAS,.22,18)
    revolve(x,z,[(r*.985*math.cos(.5+t*.42),y+r*.72*math.sin(.5+t*.42)) for t in a],5,.22,18)
    revolve(x,z,[(max(r*math.cos(.92+t*(pi/2-.92)),.01),y+r*.72*math.sin(.92+t*(pi/2-.92))) for t in a],PLAS,.22,18)
pod(-15.5,-25,3.6);pod(-21,-19.5,2.4);pod(19,-27.5,3.)
# wind turbine masts (blades turn live)
TURB=[(13,-52,15),(24,-60,17),(-47,-50,17),(3,-70,16)]
for i,(x,z,h) in enumerate(TURB):
    y=ground(x,z);TURB[i]=(x,z,h,y);revolve(x,z,[(.42,y-.5),(.3,y+h*.5),(.2,y+h),(.001,y+h+.2)],PLAS,.1,6)
# monorail loop
def rail(t): r=41+4*math.sin(2*t);return np.array([r*math.sin(t),10.6+1.3*math.sin(3*t),-r*math.cos(t)])
RT=np.linspace(0,2*pi,97);tube([rail(t)-[0,.34,0] for t in RT],.34,PLAS,.12,5)
for t in RT[:-1:6]:
    x,y,z=rail(t);revolve(x,z,[(.42,ground(x,z)-.6),(.27,ground(x,z)+1.5),(.25,y-1.4),(.62,y-.5)],PLAS,.10,6)
# glass biosphere
bx_,bz_=-31,-31;by_=ground(bx_,bz_)-.6
revolve(bx_,bz_,[(6.6,by_),(6.6,by_+1.),(6.3,by_+1.15)],PLAS,.14,20)
revolve(bx_,bz_,[(max(6.2*math.cos(t),.01),by_+1.1+5.6*math.sin(t)) for t in np.linspace(0,pi/2,8)],5,.12,20)
# trees: a trunk and a crown of overlapping leafy domes
rr_=np.random.default_rng(8)
for x,z,s in [(-7,-26,1.5),(-9.8,-28,1.9),(8.5,-27,1.7),(11.4,-29.5,2.1),(14,-27,1.5),(-26,-22,1.9),(28,-21,2.1),(25.5,-13,1.7),(-25,-8,1.8),(-28,-11,2.2),(2.5,-29.5,1.8),(-14,-56,3.4),(6,-58,3.2),(32,-52,3.3),(-40,-52,3.4),(20,-72,3.6),(-52,-28,3.2)]:
    y=ground(x,z);far=np.hypot(x,z)>45;revolve(x,z,[(.17*s,y-.3),(.09*s,y+.6*s),(.08*s,y+1.3*s)],6,.25,5)
    for k in range(3 if far else 5):
        a=k*2.4+rr_.random();q=0 if k==0 else (.52+.14*rr_.random())*s;R1=(.80 if k==0 else .50+.16*rr_.random())*s;cx,cz=x+q*math.cos(a),z+q*math.sin(a);cy=y+(2.05 if k==0 else 1.45+.62*rr_.random())*s;ph=rr_.random(3)*6
        revolve(cx,cz,[(max(R1*math.sin(t),.01),cy-R1*.86*math.cos(t)) for t in np.linspace(0,pi,6)],7,.42 if not far else .2,8 if not far else 7,wob=lambda q_,t,ph=ph,R1=R1,cy=cy:q_+(q_-[0,cy,0])*(.10*math.sin(3*t+ph[0]+q_[1]*3/R1)))
NF=len(patches)
furniture()
NSHIP=len(patches)
