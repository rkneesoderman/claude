from hp import *
from rail import lump,quad
from decor import tyre
_l=loft
def loft(m,G,col,mat=0,closed=False,uv=None,flip=False,two=False): _l(m,G,col,mat,closed,uv,flip,False)
N={}
def nd(k): N[k]=Mesh();return N[k]
R0=np.random.RandomState(8)
WH=(.78,.78,.74);DK=(.036,.038,.044);ST=(.34,.36,.38);AL=(.60,.61,.62);GV=(.44,.46,.47);YE=(.88,.55,.03);RD=(.60,.03,.02);WD=(.34,.21,.11);WD2=(.44,.31,.18);TE=(.012,.20,.22);RB=(.025,.025,.028);CH=(.75,.76,.78);GN=(.02,.20,.08);CC=(.50,.49,.46);BR=(.36,.14,.085);GL=(.03,.05,.055);LM=(.92,.74,.05)
def pr(m,P,n,uv,mat=22): m.add(P,np.tile(A(n,float),(4,1)),[[0,2,1],[0,3,2]],(1,1,1),mat,[(uv[0],uv[1]),(uv[2],uv[1]),(uv[2],uv[3]),(uv[0],uv[3])])
# sign atlas cells: 4 columns x 8 rows
cell=lambda c,r,w=1,h=1:(c/4+.002,r/8+.002,(c+w)/4-.002,(r+h)/8-.002)
def board(m,c,w,h,uv,n=(0,0,1),col=ST,th=.05,fr=0):
    n=A(n,float);u=np.cross([0,1,0],n);c=A(c,float);rbox(m,c-n*th/2,(w,h,th),.012,col,0,np.stack([u,[0,1,0],n],1),1);pr(m,[c+n*.004+u*a*w/2+A([0,b*h/2,0]) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))],n,uv)
# ---- road furniture. local x = across the road (right), z = along
m=nd('grail') # 4 m of barrier; the road is on the -x side
pf=[(.0,.44),(-.035,.47),(-.075,.52),(-.075,.56),(-.02,.61),(-.02,.64),(-.075,.69),(-.075,.73),(-.035,.78),(.0,.81)];loft(m,A([[(x,y,z) for x,y in pf] for z in(-2.02,-.0,2.02)]),GV,1)
for z in(-1.,1.): rbox(m,(.09,.32,z),(.10,1.0,.13),.008,GV,1,None,1);rbox(m,(-.078,.665,z),(.012,.05,.10),.003,(1,.6,.05) if z>0 else GV,4 if z>0 else 1,None,1)
m=nd('delin');rbox(m,(0,.48,0),(.10,1.0,.05),.02,WH,20,None,2);rbox(m,(0,.80,0),(.102,.16,.052),.01,DK,0,None,1);rbox(m,(0,.80,0),(.06,.10,.06),.01,(1,.75,.3),4,None,1)
m=nd('hlamp') # tall lamp, arm over the road to -x
lathe(m,[(0,.20),(.10,.20),(.14,.13),(.9,.115),(.92,.10),(9.3,.055)],(0,0,0),(0,1,0),GV,1,16);pipe(m,[(0,9.1,0),(-.15,9.6,0),(-.7,9.95,0),(-2.2,10.05,0)],[.055,.05,.045,.04],GV,1,10);rbox(m,(-2.5,10.03,0),(.85,.11,.30),.05,GV,0,rz(.03));rbox(m,(-2.55,9.965,0),(.60,.03,.22),.01,(1,.80,.45),4,rz(.03))
m=nd('dlamp');lathe(m,[(0,.20),(.10,.20),(.14,.13),(.9,.115),(.92,.10),(9.3,.055)],(0,0,0),(0,1,0),GV,1,16)
for s in(1,-1): pipe(m,[(0,9.1,0),(s*.15,9.6,0),(s*.7,9.95,0),(s*2.2,10.05,0)],[.055,.05,.045,.04],GV,1,10);rbox(m,(s*2.5,10.03,0),(.85,.11,.30),.05,GV,0);rbox(m,(s*2.55,9.965,0),(.60,.03,.22),.01,(1,.80,.45),4)
m=nd('slamp') # old city lamp with banner
lathe(m,[(0,.20),(.08,.20),(.14,.14),(.5,.12),(.56,.16),(.62,.09),(3.4,.055),(3.5,.09),(3.6,.05)],(0,0,0),(0,1,0),(.03,.06,.06),0,18)
for s in(1,-1): pipe(m,[(0,3.3,0),(s*.25,3.55,0),(s*.52,3.6,0),(s*.62,3.42,0)],.024,(.03,.06,.06),0,8);lathe(m,[(-.02,.05),(.03,.14),(.05,.15),(.06,.13)],(s*.62,3.42,0),(0,-1,0),(.03,.06,.06),0,18);lathe(m,[(.06,.12),(.18,.15),(.28,.10),(.31,1e-3)],(s*.62,3.42,0),(0,-1,0),(1,.84,.55),4,18)
lathe(m,[(3.6,.05),(3.68,.13),(3.80,.17),(3.95,.13),(4.02,.05),(4.06,1e-3)],(0,0,0),(0,1,0),(1,.84,.55),4,18);board(m,(.0,2.35,.045),.55,1.1,cell(3,6,1,2),(0,0,1),DK,.02);board(m,(.0,2.35,-.045),.55,1.1,cell(3,6,1,2),(0,0,-1),DK,.02)
m=nd('gantry') # over the road, faces +z (towards you). spans x -8..11
for x in(-7.9,10.6): lathe(m,[(0,.34),(.12,.34),(.16,.22),(7.6,.17)],(x,0,0),(0,1,0),GV,1,18)
for y in(6.7,7.6):
    for z in(-.45,.45): cyl(m,(-7.9,y,z),(10.6,y,z),.055,GV,1,10)
for i in range(15): x=-7.9+i*1.32;[cyl(m,(x,6.7,z),(x+.66,7.6,z),.028,GV,1,7) for z in(-.45,.45)];[cyl(m,(x+1.32,6.7,z),(x+.66,7.6,z),.028,GV,1,7) for z in(-.45,.45)];cyl(m,(x,6.7,-.45),(x,6.7,.45),.028,GV,1,7);cyl(m,(x,7.6,-.45),(x,7.6,.45),.028,GV,1,7)
board(m,(2.6,7.05,.62),4.7,2.35,cell(0,0,2,1),(0,0,1),GV,.06);board(m,(7.9,7.05,.62),4.7,2.35,cell(2,0,2,1),(0,0,1),GV,.06);board(m,(-3.6,7.05,-.62),4.7,2.35,cell(0,0,2,1),(0,0,-1),GV,.06)
for x in(2.6,7.9): rbox(m,(x,5.72,1.0),(4.2,.05,.5),.01,GV,1);[cyl(m,(x+q,5.72,1.0),(x+q,5.80,1.0),.05,(1,.9,.7),4,10) for q in(-1.4,0,1.4)]
for k in range(8): board_=None
for i in range(8): # roadside boards, two posts, one per atlas cell (rows 1-2)
    m=nd('sgn%d'%i);c,r=i%4,1+i//4;w,h=3.2,1.6;[rbox(m,(x,1.55,-.07),(.10,3.1,.08),.01,GV,1,None,1) for x in(-1.1,1.1)];board(m,(0,2.45,0),w,h,cell(c,r),(0,0,1),GV,.03)
m=nd('spd');cyl(m,(0,0,-.03),(0,2.7,-.03),.035,GV,1,10);board(m,(0,2.25,0),.62,.78,(cell(0,3)[0],cell(0,3)[1],cell(0,3)[0]+.125,cell(0,3)[3]),(0,0,1),GV,.012)
m=nd('chevs');[rbox(m,(x,.75,-.05),(.07,1.5,.06),.01,GV,1,None,1) for x in(-.25,.25)];board(m,(0,1.25,0),.75,.75,(cell(0,3)[0]+.125,cell(0,3)[1],cell(0,3)[2],cell(0,3)[3]),(0,0,1),GV,.012)
for i in range(4): # billboards, 12 x 4.5 m, rows 4-5 are 2 cells wide
    m=nd('bill%d'%i);[rbox(m,(x,2.6,-.35),(.28,5.4,.28),.03,ST,1,None,2) for x in(-4.2,0,4.2)];board(m,(0,6.2,0),12,4.6,cell((i%2)*2,4+i//2,2,1),(0,0,1),WD,.22);[rbox(m,(0,6.2+s*2.36,.0),(12.2,.12,.30),.03,DK,0) for s in(1,-1)];rbox(m,(0,3.62,.75),(12,.05,.7),.01,ST,1)
    for x in(-4.5,-1.5,1.5,4.5): pipe(m,[(x,3.65,.9),(x,3.3,1.5),(x,3.5,2.0)],.03,DK,0,7);rbox(m,(x,3.58,2.05),(.55,.12,.22),.04,DK,0,rx(-.7));rbox(m,(x,3.63,1.98),(.45,.03,.16),.01,(1,.9,.7),4,rx(-.7))
    for x in(-4.2,0,4.2): cyl(m,(x,.2,-2.6),(x,5.4,-.5),.07,ST,1,8)
m=nd('tlight') # traffic light on an arm, reaches -x
lathe(m,[(0,.17),(.1,.17),(.14,.11),(5.8,.075)],(0,0,0),(0,1,0),(.03,.06,.06),0,14);pipe(m,[(0,5.5,0),(-1,5.85,0),(-5.4,6.0,0)],.055,(.03,.06,.06),0,9)
for x in(-5.2,-2.4,-.0): y=5.45 if x else 3.1;rbox(m,(x,y,.12),(.34,1.0,.22),.05,(.72,.52,.03),0);[ (lathe(m,[(0,.125),(.10,.125),(.10,.115),(0,.115)],(x,y+q,.23),(0,0,1),DK,0,16),cyl(m,(x,y+q,.22),(x,y+q,.245),.10,c,mt,18)) for q,c,mt in((.30,(.25,.01,.01),20),(0,(.25,.13,.01),20),(-.30,(.05,1,.35),4))]
# ---- plants
def leafy(m,p,d,L,w,col,droop,n=7,mt=0,fold=.35):
    d=A(d,float);t=np.linspace(0,1,n);P=[A(p)+d*L*q+[0,-droop*L*q*q,0] for q in t];e=np.cross(d,[0,1,0]);e/=np.linalg.norm(e)+1e-9;W=[w*math.sin(pi*min(1,.12+q*.86))+.002 for q in t];loft(m,A([[q-e*b+[0,b*fold,0],q,q+e*b+[0,b*fold,0]] for q,b in zip(P,W)]),col,mt)
def cactus(m,p,h,r,arms,col=(.075,.17,.065)):
    def col_(P,r_):
        t=np.linspace(0,1,len(P));k=12;G=[]
        for q,u in zip(P,t): rr=r_*(1 if u<.86 else math.sqrt(max(.02,1-((u-.86)/.145)**2)));G.append((q,rr))
        p_=A([g[0] for g in G]);T=np.gradient(p_,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];n=np.cross(T[0],[0,0,1.]);n/=np.linalg.norm(n);o=[]
        for i in range(len(p_)): n=n-T[i]*(n@T[i]);n/=np.linalg.norm(n);b=np.cross(T[i],n);o.append([p_[i]+(n*math.cos(a)+b*math.sin(a))*G[i][1]*(1+.13*math.cos(a*k)) for a in np.linspace(0,2*pi,k*4+1)[:-1]])
        loft(m,A(o),col,29,True,flip=True)
    col_([A(p)+[0,h*t,0] for t in np.linspace(0,1,14)],r)
    for y,a,o,l in arms: d=A([math.cos(a),0,math.sin(a)]);P=[A(p)+[0,y,0]+d*(r*.5+o*math.sin(t*pi/2))+[0,o*(1-math.cos(t*pi/2)),0] for t in np.linspace(0,1,7)]+[A(p)+[0,y+o+l*t,0]+d*(r*.5+o) for t in np.linspace(.12,1,8)];col_(P,r*.68)
m=nd('sag1');cactus(m,(0,-.1,0),6.2,.27,[(2.4,.3,.75,1.9),(3.0,3.3,.62,1.4),(3.7,1.9,.5,.9)])
m=nd('sag2');cactus(m,(0,-.1,0),4.6,.24,[(1.9,2.7,.6,1.5),(2.3,5.7,.55,1.1)])
m=nd('sag3');cactus(m,(0,-.1,0),2.6,.20,[])
m=nd('prick')
for k in range(16): a=k*2.4;r=.12+.55*R0.rand();c=A([r*math.cos(a),.16+.42*R0.rand(),r*math.sin(a)]);n=ry(a+R0.uniform(-1,1))@A([0,0,1]);lathe(m,[(-.022,1e-3),(-.018,.10),(0,.135),(.018,.10),(.022,1e-3)],c,n+[0,.2,0],(.10,.20,.09),29,14);[lathe(m,[(0,1e-3),(.015,.022),(.05,.018),(.06,1e-3)],c+[.02*q,.12,.0],(0,1,0),(.55,.04,.16),20,7) for q in(-2,1) if k%3==0]
m=nd('sage')
for k in range(46): a=k*2.4;d=A([math.cos(a),0,math.sin(a)]);el=R0.uniform(.5,1.35);leafy(m,d*.10,d*math.cos(el)+[0,math.sin(el),0],R0.uniform(.45,.85),.030,A((.21,.24,.155))*R0.uniform(.7,1.3),.25,4)
m=nd('dgrass')
for k in range(34): a=k*2.4;d=A([math.cos(a),0,math.sin(a)]);el=R0.uniform(.9,1.45);leafy(m,d*.09*R0.rand(),d*math.cos(el)+[0,math.sin(el),0],R0.uniform(.35,.7),.014,A((.46,.35,.15))*R0.uniform(.7,1.2),.35,4)
m=nd('joshua')
def br(p,d,L,r,k):
    q=p+A(d)*L;pipe(m,[p,(p+q)/2+[0,-.03,0],q],[r,r*.9,r*.8],(.20,.15,.10),12,8,caps=False)
    if k==0:
        for i in range(44): a=i*2.4;e=1.35-2.0*i/44;leafy(m,q-A(d)*.12*(i/44),A([math.cos(a)*math.cos(e),math.sin(e),math.sin(a)*math.cos(e)]),.40,.022,A((.16,.20,.08))*R0.uniform(.7,1.2),.05,3)
        return
    for i in range(2 if k<3 else 3): a=R0.rand()*6.28;v=A(d)+A([math.cos(a),R0.uniform(-.1,.7),math.sin(a)])*.85;br(q,v/np.linalg.norm(v),L*R0.uniform(.55,.8),r*.75,k-1)
br(A([0,-.1,0]),A([.05,1,.02]),1.7,.19,3)
def palm(m,h,lean,n=19,fr=2.5):
    P=[A([lean*t*t*1.2,h*t,.25*lean*math.sin(t*2)]) for t in np.linspace(0,1,14)];pipe(m,P,[.24-.11*t for t in np.linspace(0,1,14)],(.27,.21,.15),32,12,caps=False);q=P[-1];lathe(m,[(-.9,.13),(-.5,.30),(0,.34),(.25,.16),(.3,1e-3)],q,(0,1,0),(.33,.24,.12),32,12)
    for k in range(n):
        a=k*2.39996;el=1.15-1.75*k/n;d=A([math.cos(a)*math.cos(el),math.sin(el),math.sin(a)*math.cos(el)]);L=fr*R0.uniform(.85,1.1);t=np.linspace(0,1,9);S=[q+[0,.1,0]+d*L*u+[0,-.62*L*u*u,0] for u in t];col=A((.075,.155,.035))*R0.uniform(.75,1.25) if k<n-4 else A((.32,.24,.10));pipe(m,S,[.028*(1-.8*u) for u in t],col*1.2,0,5,caps=False)
        T=np.gradient(A(S),axis=0);T/=np.linalg.norm(T,axis=1)[:,None];sd=np.cross(d,[0,1,0]);sd/=np.linalg.norm(sd)
        for s in(1,-1):
            for i in range(17): u=.12+.86*i/17;p=A([np.interp(u,t,A(S)[:,j]) for j in range(3)]);tv=A([np.interp(u,t,T[:,j]) for j in range(3)]);v=sd*s*.85+tv*.55+[0,-.28,0];v/=np.linalg.norm(v);ln=.62*math.sin(pi*min(1,.22+.76*u));w_=tv*.030;m.add([p-w_,p+w_,p+v*ln+[0,-.12*ln,0]],np.tile(np.cross(v,tv)*(1 if s<0 else -1)+[0,.4,0],(3,1)),[[0,1,2]],col*R0.uniform(.8,1.2),0)
def palmlow(m,h,lean,n,fr):
    P=[A([lean*t*t*1.2,h*t,.25*lean*math.sin(t*2)]) for t in np.linspace(0,1,5)];pipe(m,P,[.24-.11*t for t in np.linspace(0,1,5)],(.27,.21,.15),32,6,caps=False);q=P[-1]
    for k in range(n):
        a=k*2.39996;el=1.15-1.75*k/n;d=A([math.cos(a)*math.cos(el),math.sin(el),math.sin(a)*math.cos(el)]);t=np.linspace(0,1,5);S=[q+[0,.1,0]+d*fr*u+[0,-.62*fr*u*u,0] for u in t];sd=np.cross(d,[0,1,0]);sd/=np.linalg.norm(sd);loft(m,A([[p+sd*b*.42*math.sin(pi*min(1,.2+.76*u))+[0,-.20*abs(b)*math.sin(pi*u),0] for b in(-1,0,1)] for p,u in zip(S,t)]),A((.075,.155,.035))*.8,0)
m=nd('palmA');palmlow(m,9.5,.9,14,2.5);m=nd('palmB');palmlow(m,7.2,-.6,12,2.3)
m=nd('palm1');palm(m,9.5,.9);m=nd('palm2');palm(m,7.2,-.6,17,2.3)
def conifer(m,h,r,tiers,seed,trunk=.22,bare=.18):
    R=np.random.RandomState(seed);pipe(m,[(0,-.3,0),(.03,h*.5,.02),(0,h*.97,0)],[trunk,trunk*.62,.03],(.13,.085,.055),32,9,caps=False)
    for i in range(tiers):
        t=i/(tiers-1);y=h*(bare+(1-bare)*t**.92);rr=r*(1-t)**.80*R.uniform(.88,1.1)+.10;k=9+int(4*(1-t));a0=R.rand()*6.28;dr=.30+.22*(1-t);G=[]
        for u in np.linspace(.04,1,5): G.append([((rr*u*(1-.34*(j%2)*u)*R.uniform(.94,1.06))*math.cos(a0+j/(2*k)*2*pi),y+h*.035-dr*rr*u*u*(1+.25*(j%2)),(rr*u*(1-.34*(j%2)*u))*math.sin(a0+j/(2*k)*2*pi)) for j in range(2*k)])
        loft(m,A(G),A((.028,.070,.034))*R.uniform(.75,1.25),33,True,flip=True)
m=nd('pine1');conifer(m,17,3.1,17,1,.26);m=nd('pine2');conifer(m,12,2.6,14,2,.2,.08);m=nd('pine3');conifer(m,24,3.4,19,3,.36,.34)
m=nd('redw') # giant redwood, first branches high up
n=26;G=[]
for y in(-.4,0,.4,1,2,4,8,14,20): r=1.15*(1+.9*math.exp(-max(y,0)/.55))*(1-.022*max(y,0));G.append([(r*(1+.07*math.sin(j*3.1+y*.2)+.05*(j%2))*math.cos(j/n*2*pi),y,r*(1+.07*math.sin(j*3.1+y*.2)+.05*(j%2))*math.sin(j/n*2*pi)) for j in range(n)])
loft(m,A(G),(.24,.105,.06),32,True,flip=True);q=Mesh();conifer(q,22,4.4,13,5,.5,.0);m.put(q,np.eye(3),(0,18,0))
m=nd('fern')
for k in range(13): a=k*2.4;d=A([math.cos(a),0,math.sin(a)]);el=R0.uniform(.5,1.1);dd=d*math.cos(el)+[0,math.sin(el),0];L=R0.uniform(.6,.9);[leafy(m,dd*L*u+[0,-.55*L*u*u,0],np.cross(dd,[0,1,0])*s/np.linalg.norm(np.cross(dd,[0,1,0]))+dd*.4,.24*math.sin(pi*min(1,.2+.75*u)),.035,A((.055,.14,.03))*R0.uniform(.8,1.3),.3,3) for u in np.linspace(.12,.98,9) for s in(1,-1)]
# ---- rock. material 28 has layers in it
def rock(m,seed,sx,sy,sz,terr=0,n=54,q=96,col=(.48,.21,.105),mt=28,cut=.62,rough=1.):
    R=np.random.RandomState(seed);K=R.normal(size=(16,3));K/=np.linalg.norm(K,axis=1)[:,None];K[:,1]*=.35;ph=R.rand(16)*6;a=np.linspace(0,pi*cut,n);b=np.linspace(0,2*pi,q+1)[:-1];D=A([[(math.sin(p)*math.cos(t),math.cos(p),math.sin(p)*math.sin(t)) for t in b] for p in a]);d=1+rough*(.16*np.sin(D@K[:4].T*2.6+ph[:4]).sum(-1)/2+.07*np.abs(np.sin(D@K[4:9].T*5.5+ph[4:9])).sum(-1)/2-.05+.03*np.sin(D@K[9:].T*13+ph[9:]).sum(-1)/2);G=D*d[...,None]*[sx,sy,sz];loft(m,G,col,mt,True,flip=True)
m=nd('bould1');rock(m,1,1.1,.95,1.3);rock(m,2,.55,.45,.6);N['bould1'].p[-1]+=A([1.3,-.1,.6]);m=nd('bould2');rock(m,5,.8,.55,.7)
m=nd('gbould');rock(m,7,1.3,1.0,1.5,col=(.27,.28,.25),mt=31)
def mesa(m,seed,W,H,D_,talus=.55):
    R=np.random.RandomState(seed);q=150;b=np.linspace(0,2*pi,q+1)[:-1];ph=R.rand(12)*6.28;out=1+.16*np.sin(2*b+ph[0])+.10*np.sin(3*b+ph[1])+.07*np.sin(5*b+ph[2])+.05*np.sin(9*b+ph[3]);fl=.022*np.abs(np.sin(17*b+ph[4]))+.018*np.abs(np.sin(29*b+ph[5]))+.012*np.sin(47*b+ph[6]);G=[]
    for t,k,f in((0,1.62,0),(.10,1.48,.3),(.22,1.32,.5),(.34,1.19,.7),(.42,1.10,.9),(.43,1.035,1.4),(.52,1.02,1.8),(.60,1.015,2),(.61,.975,2),(.70,.965,2.2),(.80,.955,2.2),(.81,.925,2),(.90,.915,2),(.97,.905,1.8),(1.,.87,1.2),(1.01,.70,.4),(1.015,.35,.1),(1.015,.01,0)): r=k*out*(1-fl*f*(1.5 if t<.99 else 1))+ (.02*np.sin(b*7+t*20) if t<.42 else 0);G.append(np.c_[W*r*np.cos(b),np.full(q,H*t)*(1+(.02*np.sin(3*b+ph[7]) if t>.9 else 0)),D_*r*np.sin(b)])
    loft(m,A(G),(.50,.205,.10),28,True,flip=True)
m=nd('mesa1');mesa(m,3,90,105,58);m=nd('mesa2');mesa(m,8,52,120,40);m=nd('butte');mesa(m,12,20,110,17)
m=nd('arch') # natural stone arch, 26 m span
P=[];
for t in np.linspace(0,pi,28): P.append((15*math.cos(t),-2+17*math.sin(t)**.8,1.5*math.sin(t*3)))
R=np.random.RandomState(4);n=26;p_=A(P);T_=np.gradient(p_,axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None];G=[]
for i,(p,t) in enumerate(zip(p_,T_)):
    u=i/27;r=3.0+3.2*abs(2*u-1)**3+.5*math.sin(u*17);n1=np.cross(t,[0,0,1.]);n1/=np.linalg.norm(n1);G.append([p+(n1*math.cos(a)*1.0+A([0,0,1])*math.sin(a)*1.25)*r*(1+.10*math.sin(a*3+u*9)+.05*math.sin(a*7+u*23)) for a in np.linspace(0,2*pi,n+1)[:-1]])
loft(m,A(G),(.52,.22,.11),28,True,flip=True)
exec(open('roadside2.py').read())
