import numpy as np,cv2,math,json,struct
from scipy.interpolate import splprep,splev
from scipy.spatial import cKDTree
rng=np.random.default_rng(33);pi=math.pi
# world metres: x east, z south, runway along z at x=0. Map A: 8 m a pixel, 32.8 km. Map B: 3 m a pixel, 12.3 km (city, airport)
SA,OA=8.,(-20184.,-11384.);SB,OB=3.,(-9600.,-9000.);N=4096
C0=np.array([-3800.,-3600.])
def noise(shape,step,oct=4,seed=0,pers=.5):
    r=np.random.default_rng(seed);o=np.zeros(shape,np.float32);a=1.;t=0
    for k in range(oct):
        s=max(2,int(step/2**k));g=r.random((shape[0]//s+3,shape[1]//s+3)).astype(np.float32);b=cv2.resize(g,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC);y,x=r.integers(0,s,2);o+=a*b[y:y+shape[0],x:x+shape[1]];t+=a;a*=pers
    return o/t
def spline(P,step=25):
    P=np.array(P,float);t,u=splprep(P.T,s=0,k=min(3,len(P)-1));q=np.stack(splev(np.linspace(0,1,4000),t),-1);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];n=int(d[-1]/step);s=np.linspace(0,d[-1],n);return np.stack([np.interp(s,d,q[:,i]) for i in(0,1)],-1)
RIV=spline([(-10500,-11900),(-8300,-9000),(-5900,-7300),(-5300,-5200),(-4650,-4000),(-5300,-2600),(-4900,-1200),(-3000,-250),(-3300,1700),(-5400,3000),(-4700,5000),(-2500,6300),(-3300,8600),(-5900,9800),(-5000,12000),(-2700,13300),(-3600,15800),(-5600,17000),(-4200,19500),(-3900,22000)],20)
rw=lambda i:95+28*math.sin(i*.013)+18*math.sin(i*.041+1)
TRIB=spline([(-19800,3000),(-16500,4300),(-14000,3300),(-11500,5000),(-9000,4600),(-7000,5600),(-4700,5000)],20)
T2=spline([(12000,9500),(9000,8800),(6500,10300),(3500,9300),(600,10900),(-1500,10400),(-3900,9100)],20)
LAKE=[(-12800,8800,900,520,.4),(5200,-5200,620,420,-.3),(-15500,-3000,700,380,.9),(7800,15000,800,430,.2)]
HW={ # highways
 'ring':spline([(-3800,-8000),(-6900,-7000),(-8000,-3900),(-7000,-700),(-3800,560),(-1250,-700),(-700,-3700),(-1500,-6700),(-3800,-8000)],25),
 'south':spline([(-3900,560),(-4100,2100),(-6500,4000),(-6300,7000),(-7300,9500),(-7000,13000),(-6500,17000),(-7500,21800)],25),
 'air':spline([(-1200,-900),(-1050,-100),(-1040,800),(-1100,1400)],25),
 'east':spline([(-760,-3000),(1500,-3300),(4000,-2100),(7000,-2900),(12600,-1500)],25),
 'west':spline([(-7950,-3500),(-11000,-2500),(-14000,-3800),(-20200,-1800)],25),
 'north':spline([(-3800,-8000),(-3000,-9500),(-3600,-11900)],25)}
# ---------- the railway: one closed loop, run anticlockwise. Window seat looks left, to the inside
RP=[(-3800,-3380),(-3050,-3230),(-2350,-2780),(-1800,-1950),(-1530,-900),(-1460,300),(-1500,1600),(-1700,3200),(-1520,4800),(-1450,6000),(-1900,7100),(-2850,7550),(-4300,7600),(-6300,7800),(-9000,8080),(-11200,8020),(-12900,8060),(-14250,7600),(-15050,6500),(-15250,5000),(-15260,3300),(-15260,1500),(-15250,-300),(-14950,-1600),(-14450,-2900),(-13900,-4300),(-13000,-5150),(-11900,-5330),(-10400,-5120),(-9000,-4780),(-7500,-4300),(-6100,-3850),(-4900,-3560)]
def closed(P,step):
    P=np.array(P+[P[0]],float);t,u=splprep(P.T,s=0,k=3,per=1);q=np.stack(splev(np.linspace(0,1,20001),t),-1);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];n=int(round(d[-1]/step));s=np.linspace(0,d[-1],n+1)[:-1];return np.stack([np.interp(s,d,q[:,i]) for i in(0,1)],-1),d[-1]
RAIL,RLEN=closed(RP,10.)
_rt=cKDTree(RAIL)
def RR(x,z): s=np.shape(x);return _rt.query(np.c_[np.ravel(x),np.ravel(z)],workers=2)[0].reshape(s)
def rs(x,z): return _rt.query((x,z))[1]*RLEN/len(RAIL)  # distance along the line of the nearest point
TUN=[(rs(-15260,2250),rs(-15255,400)),(rs(-12500,-5270),rs(-10900,-5200))]
FLAT=lambda x,z:np.minimum(1,np.maximum(0,(np.minimum(np.hypot((x+3800)/1.15,z+3600)-4600,np.maximum(np.abs(x)-1900,np.abs(z-600)-9500))/2600)))
def height(x,z):
    x=np.asarray(x,float);z=np.asarray(z,float);h=0
    for f,a,p in((1/5200,90,0),(1/2300,42,2),(1/1100,13,5)): h=h+a*(np.sin(x*f*6.28+p+1.7*np.sin(z*f*3.1+p))*np.cos(z*f*6.28*.83+p*1.7+1.3*np.sin(x*f*2.7)))
    h=np.maximum(h+30,0)*FLAT(x,z)
    edge=np.maximum(0,np.maximum(np.maximum(-11500-x,x-6500)/7000,np.maximum((-8200-z)/3000,(z-19000)/2200)));e=np.clip(edge,0,1.4)
    rid=np.abs(np.sin(x/1450+.8*np.sin(z/1900)))*.55+np.abs(np.sin(z/1250+1.1*np.sin(x/1500)))*.45
    h=h+e**1.5*(180+760*(1-rid)**1.3)
    d=RD(x,z);return h*np.clip((d-160)/900,0,1)*np.clip((RR(x,z)-430)/900,0,1)
_t=cKDTree(np.vstack([RIV,TRIB,T2,HW['south'],HW['east'],HW['west'],HW['north']]))
def RD(x,z): s=np.shape(x);return _t.query(np.c_[np.ravel(x),np.ravel(z)],workers=2)[0].reshape(s)
# ---------- countryside: rotated patches of fields
def lay(S,O,big):
    X=(O[0]+(np.arange(N)+.5)*S).astype(np.float32);Zz=(O[1]+(np.arange(N)+.5)*S).astype(np.float32);x,z=np.meshgrid(X,Zz)
    wx=x+260*np.sin(z/1900)+90*np.sin(z/610+1);wz=z+240*np.sin(x/2100+2)+80*np.sin(x/540)
    cs=1700.;ci,cj=np.floor(wx/cs),np.floor(wz/cs);best=np.full(x.shape,1e9,np.float32);sec=best.copy();rid=np.zeros(x.shape,np.int32)
    H=lambda a,b,k:(lambda v:v-np.floor(v))(np.sin(a*127.1+b*311.7+k*74.7)*43758.5453)
    for di in(-1,0,1):
        for dj in(-1,0,1):
            a,b=ci+di,cj+dj;px=(a+.15+.7*H(a,b,1))*cs;pz=(b+.15+.7*H(a,b,2))*cs;d=np.abs(wx-px)*.9+np.abs(wz-pz)*.9;d=np.where(True,np.hypot(wx-px,wz-pz),d).astype(np.float32);m=d<best;sec=np.where(m,best,np.minimum(sec,d));rid=np.where(m,((a.astype(np.int64)*7919+b.astype(np.int64)*104729)%99991).astype(np.int32),rid);best=np.where(m,d,best)
    edge=(sec-best)*.5
    del sec,best,ci,cj,px,pz,d,m,a,b
    def h1(i,k):
        v=np.sin(i*12.9898+k*78.233)*43758.5453;v-=np.floor(v);return v.astype(np.float32)
    an=h1(rid.astype(np.float64),1)*pi;u=wx*np.cos(an)+wz*np.sin(an);v=-wx*np.sin(an)+wz*np.cos(an);cw=(190+240*h1(rid.astype(float),2));cd=(260+300*h1(rid.astype(float),3))
    iu=np.floor(u/cw);off=h1(iu+rid*.37,4)*cd;iv=np.floor((v+off)/cd);fu=(u/cw-iu)*cw;fv=((v+off)/cd-iv)*cd
    f=h1(iu*3.1+iv*17.7+(rid%977),5);sp=h1(iu*5.3+iv*2.9+(rid%911),6);half=(sp>.62)&(fv>cd*.5);f=np.where(half,h1(iu*8.1+iv*1.7+(rid%877),7),f)
    PAL=np.array([[66,96,38],[84,112,44],[98,122,52],[58,84,36],[122,130,62],[150,140,74],[176,158,92],[190,172,108],[128,104,72],[108,86,62],[92,74,54],[74,104,46],[112,128,56],[140,150,78],[146,140,66],[86,98,48]],np.float32)/255
    del off,half;col=PAL[(f*15.99).astype(np.uint8)];del f
    row=np.where(sp>.4,np.sin(u*2*pi/26),np.sin(v*2*pi/30));col=col*(1+.05*row*(sp>.25))[...,None]
    del row;he=np.minimum(np.minimum(fu,cw-fu),np.minimum(fv,cd-fv));he=np.where(sp>.62,np.minimum(he,np.abs(fv-cd*.5)),he)
    hh=h1(iu+iv*2.3+rid%577,8)>.25;del u,v,fu,fv,cw,cd,iu,iv,sp,wx,wz
    n1=noise(x.shape,int(520/S),5,int(S));n2=noise(x.shape,max(3,int(60/S)),3,int(S)+5)
    # large scale noise must agree between the two maps: sampled from sines
    fo=np.sin(x/1310+1.9*np.sin(z/1730))+np.sin(z/1190+1.6*np.sin(x/1510+1))+.6*np.sin((x+z)/530)+.4*np.sin((x-z)/390+2);fo=fo+(n1-.5)*1.4
    y=height(x[::8,::8],z[::8,::8]).astype(np.float32);y=cv2.resize(y,(N,N),interpolation=cv2.INTER_LINEAR)
    
    # farming stays on the gentle land: small fields up to the foot of the hills, then rough pasture, then woods, then rock
    gy,gx=np.gradient(cv2.GaussianBlur(y,(0,0),max(1,90/S)),S);sl=np.hypot(gx,gy)
    up=np.clip((y-70+55*(n1-.5)+22*np.sin(x/310+1.3*np.sin(z/270)))/85,0,1)+np.clip((sl-.13)/.12,0,1);up=np.clip(up,0,1);past=np.clip((up-.16)/.34,0,1)
    forest=(fo>1.45-2.9*np.clip((up-.42)/.5,0,1))&(y<640+120*(n1-.5))&(sl<.62);
    col*=(.90+.22*n1)[...,None]*(.93+.14*n2)[...,None]
    hed=np.clip(1.4-(he-3)/S,0,1)*hh;col=col*(1-hed[...,None]*.62)+np.array([.10,.15,.06])*hed[...,None]*.62
    road=np.clip(1.2-np.abs(edge-0)/max(5.,S*.55),0,1)*(edge<30);RC=np.array([.42,.41,.39]);col=col*(1-road[...,None]*.8)+RC*road[...,None]*.8
    F=np.array([.150,.215,.095])*(.70+.75*n2[...,None]+.25*(n1[...,None]-.5));col=np.where(forest[...,None],F,col)
    g1=np.array([.335,.400,.185])*(.74+.5*n2[...,None])*(.86+.34*n1[...,None]);br=np.array([.385,.365,.215])*(.75+.5*n2[...,None]);g1=g1+(br-g1)*np.clip((y-260)/260,0,1)[...,None]
    thin=(1-np.clip(hed*1.2,0,1)*.35)[...,None];col=np.where(forest[...,None],col,col+(g1*thin-col)*past[...,None])
    rock=np.clip(np.clip((y-600+90*(n1-.5))/220,0,1)+np.clip((sl-.55)/.25,0,1)*np.clip((y-180)/120,0,1),0,1)[...,None];col=col*(1-rock)+np.array([.42,.40,.37])*(.75+.5*n2[...,None])*rock;snow=np.clip((y-860+90*(n1-.5))/70,0,1)[...,None];col=col*(1-snow)+.88*snow
    # city ground
    cr=np.hypot((x-C0[0]),(z-C0[1]))+900*(n1-.5)+300*np.sin(np.arctan2(z-C0[1],x-C0[0])*3+1);city=np.clip((3900-cr)/160,0,1);sub=.30+.12*n2;gc=np.stack([sub*.92+.02,sub*1.02+.03,sub*.72],-1);col=col*(1-city[...,None])+gc*city[...,None]
    return col.astype(np.float32),x,z,forest,edge,rid
# ---------- city plan
ang=math.radians(11);ca,sa=math.cos(ang),math.sin(ang);BW,BD,ST_=118.,86.,15.
toW=lambda a,b:(C0[0]+a*ca-b*sa,C0[1]+a*sa+b*ca)
RT=cKDTree(RIV);HT=cKDTree(np.vstack([HW[k] for k in HW]))
def cityr(x,z):
    return math.hypot(x-C0[0],z-C0[1])+300*math.sin(math.atan2(z-C0[1],x-C0[0])*3+1)+240*(math.sin(x/410)*math.sin(z/530))
bl=[];streets=[];TREE=[];LOT=[]
AIR=lambda x,z:-1250<x<900 and -2600<z<2900
nb=36
for i in range(-nb,nb+1):
    for j in range(-nb-8,nb+9):
        x,z=toW((i+.5)*BW,(j+.5)*BD);r=cityr(x,z)
        if r>3750 or AIR(x,z): continue
        rd=RT.query((x,z))[0];hd=HT.query((x,z))[0]
        streets.append((i,j))
        if rd<190 or hd<75: 
            if rd>135 and rng.random()<.8:
                for _ in range(10): a=toW((i+rng.random())*BW,(j+rng.random())*BD);TREE.append((*a,rng.uniform(6,11)))
            continue
        k=rng.random();w,d=BW-ST_,BD-ST_;c=lambda u,v:toW((i+.5)*BW+u,(j+.5)*BD+v)
        if (abs(i-4)<=2 and abs(j+9)<=5) or k<.045: # parks
            LOT.append((i,j,'park'))
            for _ in range(46): a=c(rng.uniform(-.5,.5)*w,rng.uniform(-.5,.5)*d);TREE.append((*a,rng.uniform(7,14)))
            continue
        if r<820:
            LOT.append((i,j,'plaza'));n=rng.choice([1,2,2,3])
            for q in range(n):
                ww=w/n-6;hh=(70+210*max(0,1-r/820)**.8)*rng.uniform(.45,1.25);u=(q+.5)*w/n-w/2;t=rng.integers(0,4)
                bl.append((*c(u,0),ww,d*rng.uniform(.7,.95),hh*.35 if t==1 else hh,ang,t,rng.random()))
                if t==1: bl.append((*c(u,0),ww*.68,d*.6,hh,ang,1,bl[-1][7]))
                if t==2 and hh>120: bl.append((*c(u,0),ww*.5,d*.4,hh+rng.uniform(10,28),ang,2,bl[-1][7]))
        elif r<1750 or k>.93:
            LOT.append((i,j,'plaza'));n=rng.integers(2,5)
            for q in range(n): bl.append((*c((q+.5)*w/n-w/2,rng.uniform(-.1,.1)*d),w/n-5,d*rng.uniform(.5,.9),rng.uniform(12,58)*(1.3-r/3200),ang,rng.choice([0,3,4]),rng.random()))
        elif k>.87:
            LOT.append((i,j,'lot'));bl.append((*c(0,rng.uniform(-8,8)),w*.8,d*.6,rng.uniform(7,13),ang,5,rng.random()))
        else:
            LOT.append((i,j,'home'));n=6
            for q in range(n):
                for s in(-1,1):
                    if rng.random()<.90:
                        a=c((q+.5)*w/n-w/2+rng.uniform(-1.5,1.5),s*(d*.5-13+rng.uniform(-1.5,1.5)));bl.append((*a,rng.uniform(9,13),rng.uniform(8,11),rng.uniform(4.2,7),ang+(pi/2 if rng.random()<.3 else 0),6,rng.random()))
                if rng.random()<.8: a=c((q+rng.random())*w/n-w/2,rng.uniform(-10,10));TREE.append((*a,rng.uniform(5,10)))
print('city buildings',len(bl))
# landmarks: stadium ring is separate geometry; keep its lot clear
STAD=toW(1500,900);bl=[b for b in bl if math.hypot(b[0]-STAD[0],b[1]-STAD[1])>230];TREE=[t for t in TREE if math.hypot(t[0]-STAD[0],t[1]-STAD[1])>230]
_r=RR(np.array([b[0] for b in bl]),np.array([b[1] for b in bl]));bl=[b for b,d in zip(bl,_r) if d>max(b[2],b[3])*.6+(13 if b[4]>14 else 24)]
_r=RR(np.array([t[0] for t in TREE]),np.array([t[1] for t in TREE]));TREE=[t for t,d in zip(TREE,_r) if d>13]
def disc(im,S,O,x,z,rx,rz,a,col,feather=0): cv2.ellipse(im,(int((x-O[0])/S*16),int((z-O[1])/S*16)),(int(rx/S*16),int(rz/S*16)),math.degrees(a),0,360,col,-1,cv2.LINE_AA,4)
def pl(im,S,O,P,w,col,closed=False): cv2.polylines(im,[np.round((np.asarray(P)-O)/S*16).astype(np.int32)],closed,col,max(1,int(round(w/S))),cv2.LINE_AA,4)
def quad(im,S,O,x,z,w,d,a,col):
    c,s=math.cos(a),math.sin(a);P=np.array([(x+u*w/2*c-v*d/2*s,z+u*w/2*s+v*d/2*c) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]);cv2.fillPoly(im,[np.round((P-O)/S*16).astype(np.int32)],col,cv2.LINE_AA,4)
# villages and farms, on patch junctions
VIL=[]
for _ in range(4000):
    x,z=rng.uniform(-18500,11500),rng.uniform(-9500,20500)
    if cityr(x,z)<5200 or(abs(x)<1500 and -4500<z<14500) or RD(np.array([x]),np.array([z]))[0]<330 or RR(np.array([x]),np.array([z]))[0]<420: continue
    if all(math.hypot(x-a,z-b)>2100 for a,b,_ in VIL) and height(x,z)<150: VIL.append((x,z,rng.uniform(.6,1.5)))
print('villages',len(VIL))
VR=[]
for x,z,s in VIL:
    a=rng.uniform(0,pi)
    for t in range(3):
        aa=a+t*pi/3+rng.uniform(-.2,.2);c,sn=math.cos(aa),math.sin(aa);L=rng.uniform(260,520)*s;P=np.array([(x+c*q+sn*22*math.sin(q/90),z+sn*q-c*22*math.sin(q/90)) for q in np.linspace(-L,L,30)]);VR.append(P)
        for q in range(len(P)-1):
            for sd in(-1,1):
                if rng.random()<.62*(1-abs(q-14.5)/22): m=(P[q]+P[q+1])/2;o=rng.uniform(17,30);p=m+np.array([-sn,c])*sd*o;bl.append((*p,rng.uniform(9,14),rng.uniform(8,11),rng.uniform(4,7),aa,6,rng.random()))
                if rng.random()<.8: m=(P[q]+P[q+1])/2;o=rng.uniform(34,80);TREE.append((*(m+np.array([-sn,c])*sd*o),rng.uniform(6,12)))
    bl.append((x+14,z+20,11,24,9,a,6,.93));bl.append((x+14+13*math.cos(a),z+20+13*math.sin(a),6,6,27,a,7,.9)) # church
def farm(x,z):
    a=rng.uniform(0,pi)
    for _ in range(rng.integers(3,6)): bl.append((x+rng.uniform(-45,45),z+rng.uniform(-45,45),rng.uniform(12,20),rng.uniform(24,46),rng.uniform(6,9),a+rng.integers(0,2)*pi/2,6 if rng.random()<.7 else 5,.8+.2*rng.random()))
    if rng.random()<.6: 
        for k in range(2): bl.append((x+52+k*8,z+10,6,6,rng.uniform(11,17),0,8,.5))
nf=0
while nf<420:
    x,z=rng.uniform(-19000,12000),rng.uniform(-10500,20800)
    if cityr(x,z)<4700 or(abs(x)<1400 and -4200<z<14500) or RD(np.array([x]),np.array([z]))[0]<230 or RR(np.array([x]),np.array([z]))[0]<130: continue
    farm(x,z);nf+=1
_n0=len(bl)
BR=[];
def paint(S,O,big):
    col,x,z,forest,edge,rid=lay(S,O,big);im=(col*255).clip(0,255).astype(np.uint8);W=np.zeros((N,N),np.uint8)
    c=lambda r,g,b:(r,g,b)
    if True: # streets
        for i,j in streets:
            a=[toW(i*BW,j*BD),toW((i+1)*BW,j*BD),toW((i+1)*BW,(j+1)*BD),toW(i*BW,(j+1)*BD)];pl(im,S,O,a,13 if S<5 else 11,(96,96,97),True)
        for i,j,t in LOT:
            xx,zz=toW((i+.5)*BW,(j+.5)*BD);g={'park':(62,96,40),'plaza':(138,136,131),'lot':(118,117,114),'home':(96,116,62)}[t];g=tuple(int(q*rng.uniform(.88,1.1)) for q in g);quad(im,S,O,xx,zz,BW-15,BD-15,ang,g)
            if t=='lot' and S<5:
                for q in range(-5,6): quad(im,S,O,*toW((i+.5)*BW+q*9,(j+.5)*BD+27),3,10,ang,(180,180,178))
        for i in range(-3,4): pl(im,S,O,[toW(i*6*BW,-40*BD),toW(i*6*BW,40*BD)],21,(104,104,106)) if abs(i)<3 else 0
    for P in VR: pl(im,S,O,P,9,(122,120,115))
    # water
    for P,wf in((TRIB,lambda i:26),(T2,lambda i:20),(RIV,rw)):
        for k in range(0,len(P)-1):
            w=wf(k)*2;p=P[k:k+2]
            cv2.line(im,tuple(np.round((p[0]-O)/S*16).astype(int).tolist()),tuple(np.round((p[1]-O)/S*16).astype(int).tolist()),(132,126,96),max(1,int((w+34)/S)),cv2.LINE_AA,4)
        for k in range(0,len(P)-1): 
            p=P[k:k+2]
            for dst,cc in((im,(38,74,82)),(W,255)): cv2.line(dst,tuple(np.round((p[0]-O)/S*16).astype(int).tolist()),tuple(np.round((p[1]-O)/S*16).astype(int).tolist()),cc,max(1,int(wf(k)*2/S)),cv2.LINE_AA,4)
    for a in LAKE: disc(im,S,O,a[0],a[1],a[2]+20,a[3]+20,a[4],(130,126,98));disc(im,S,O,*a,(34,72,84));disc(W,S,O,*a,255)
    if S<5: # sandbanks and wharves
        pass
    # airport grass and pads (precise markings are drawn as geometry)
    ag=(np.abs(x+170)<900)&(z>-2300)&(z<2700)&(x>-1050);k=(noise(im.shape[:2],int(90/S),3,7)*.35+.80)[...,None];im=np.where(ag[...,None],(np.array([92,112,58])*k).clip(0,255).astype(np.uint8),im).copy()
    for P in HW.values(): pl(im,S,O,P,34,(112,118,88));pl(im,S,O,P,25,(88,88,90));pl(im,S,O,P,2.5,(170,168,150)) if S<5 else 0
    n_=len(RAIL)
    for a,b in[(TUN[0][1],TUN[1][0]),(TUN[1][1],TUN[0][0]+RLEN)]:
        P=np.array([RAIL[int(k)%n_] for k in np.arange(a/10,b/10+1)]);pl(im,S,O,P,22,(104,116,74));pl(im,S,O,P,11.5,(118,110,100));
        if S<5: pl(im,S,O,P,3,(88,80,74))
    # roofs with shadows, for when the buildings are too far to draw
    RO=[(150,146,140),(120,120,124),(168,160,150),(134,128,120)];HO=[(142,72,52),(120,62,48),(98,84,76),(132,104,84),(88,80,78),(150,92,66)]
    for b in bl:
        s=min(b[4]*.55,60);quad(im,S,O,b[0]+s*.45,b[1]+s*.6,b[2]+s*.3,b[3]+s*.3,b[5],(44,48,44))
    for b in bl:
        quad(im,S,O,b[0],b[1],max(b[2],S*1.2),max(b[3],S*1.2),b[5],HO[int(b[7]*5.99)] if b[6]==6 else RO[int(b[7]*3.99)])
    for t in TREE: 
        r=t[2]*.5;cv2.circle(im,(int((t[0]-O[0]+2)/S*16),int((t[1]-O[1]+3)/S*16)),int(max(r,S*.5)/S*16),(38,52,26),-1,cv2.LINE_AA,4)
    disc(im,S,O,*STAD,150,125,ang,(150,150,150));disc(im,S,O,*STAD,80,56,ang,(70,120,50))
    blur=cv2.GaussianBlur(im,(0,0),.7);im=cv2.addWeighted(im,1.35,blur,-.35,0);W[ag]=0
    return im,W,forest
if __name__=='__main__':
    for S,O,n in((SA,OA,'gA'),(SB,OB,'gB')):
        im,W,forest=paint(S,O,S==SA);print(n,im.shape,'water',(W>0).mean());a=im[...,::-1]
        # water is kept in the picture as alpha would be big: a separate small mask
        cv2.imwrite(n+'.webp',a,[cv2.IMWRITE_WEBP_QUALITY,72]);cv2.imwrite(n+'_w.webp',cv2.resize(W,(2048,2048),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,60]);cv2.imwrite(n+'_v.jpg',cv2.resize(a,(1400,1400),interpolation=cv2.INTER_AREA))
        if S==SA: # forest trees near the route
            ys,xs=np.where(forest[::3,::3]);xs=OA[0]+(xs*3+1.5)*SA;ys=OA[1]+(ys*3+1.5)*SA
            m=(((xs>-13500)&(xs<3500)))&(rng.random(len(xs))<.55)|(RR(xs,ys)<900);xs,ys=xs[m],ys[m];k=rng.permutation(len(xs))[:72000]
            for i in k:
              if not(abs(xs[i]+170)<920 and -2300<ys[i]<2700) and cityr(xs[i],ys[i])>4150: TREE.append((xs[i]+rng.uniform(-12,12),ys[i]+rng.uniform(-12,12),rng.uniform(15,27)))
    # pack
    b=np.array(bl);x0,z0=OA;q=lambda v,o:np.round((v-o)*2).clip(0,65535)
    B=np.zeros((len(b),8),np.uint16);B[:,0]=q(b[:,0],x0);B[:,1]=q(b[:,1],z0);B[:,2]=np.round(b[:,2]*10);B[:,3]=np.round(b[:,3]*10);B[:,4]=np.round(b[:,4]*10);B[:,5]=np.round((b[:,5]%(2*pi))/(2*pi)*65535);B[:,6]=b[:,6];B[:,7]=np.round(b[:,7]*65535)
    t=np.array(TREE);t=t[(RD(t[:,0],t[:,1])>20)&(RR(t[:,0],t[:,1])>16)&~((np.abs(t[:,0]+170)<900)&(t[:,1]>-2300)&(t[:,1]<2700))];Tt=np.zeros((len(t),4),np.uint16);Tt[:,0]=q(t[:,0],x0);Tt[:,1]=q(t[:,1],z0);Tt[:,2]=np.round(t[:,2]*100);Tt[:,3]=rng.integers(0,65536,len(t))
    n=161;gx=np.linspace(OA[0],OA[0]+N*SA,n);gz=np.linspace(OA[1],OA[1]+N*SA,n);XX,ZZ=np.meshgrid(gx,gz);Y=np.round(height(XX,ZZ)*10).astype(np.uint16)
    import base64;e=lambda a:base64.b64encode(a.tobytes()).decode()
    J=dict(b=e(B),t=e(Tt),h=e(Y),hn=n,oa=OA,sa=SA*N,ob=OB,sb=SB*N,hw={k:np.round(v[::2],1).tolist() for k,v in HW.items()},riv=np.round(RIV[::4],1).tolist(),stad=STAD,rail=np.round(RAIL,2).tolist(),rlen=RLEN,tun=TUN,vil=len(VIL))
    json.dump(J,open('world.json','w'));print('buildings',len(b),'trees',len(t),'KB',len(json.dumps(J))//1024)
