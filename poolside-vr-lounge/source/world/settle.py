import rail as K
from rail import *
from hp import *
N={}
def nd(k): N[k]=Mesh();return N[k]
ST_=(.50,.45,.36);SL=(.13,.14,.16);TR=(.34,.12,.065);CR=(.72,.66,.52);ME=(.52,.56,.58);BLU=(.10,.22,.32);GRN=(.10,.24,.15);RUS=(.34,.14,.07)
def gable(m,x0,z0,x1,z1,h,rise,col,mat,rc,ax='z',rm=13,ov=.35,y0=0):
    """house body between corners; ridge along z or x"""
    a=Mesh();cx,cz=(x0+x1)/2,(z0+z1)/2;W_,D_=(x1-x0,z1-z0) if ax=='z' else (z1-z0,x1-x0);walls(a,W_,D_,h,rise,col,mat,y0=y0);roof(a,W_,D_,h,rise,ov,rc,rm);m.put(a,np.eye(3) if ax=='z' else ry(pi/2),(cx,0,cz))
def winrow(m,ps,w,h,n,sh=None): [windowf(m,p,w,h,n,sh=sh) for p in ps]
# ---- village church: nave, chancel, square tower with a spire and a clock
m=nd('church');gable(m,-4.4,-9,4.4,7,6.2,5.0,ST_,8,SL);gable(m,-3.1,-14,3.1,-9,4.8,3.6,ST_,8,SL)
for s in(1,-1):
    for z in(-6.5,-3,.5,4):
        rbox(m,(s*4.42,3.3,z),(.10,2.6,1.0),.02,(.04,.05,.07),16);loft(m,A([[(s*(4.42+q),4.6+.55*math.sin(a),z+.5*math.cos(a)) for a in np.linspace(0,pi,9)] for q in(0,.05)]),CO,8,two=True);rbox(m,(s*4.46,1.95,z),(.22,.14,1.3),.02,CO,8)
        rbox(m,(s*4.75,2.3,z+1.75),(.75,5.0,.62),.03,ST_,8);rbox(m,(s*4.62,5.0,z+1.75),(.42,1.4,.5),.03,ST_,8)
rbox(m,(0,7,9.4),(5.4,16,5.4),.05,ST_,8);rbox(m,(0,15.1,9.4),(5.9,.35,5.9),.04,CO,8);rbox(m,(0,9.4,9.4),(5.65,.22,5.65),.03,CO,8)
for sx in(1,-1):
    for sz in(1,-1): rbox(m,(sx*2.65,15.9,9.4+sz*2.65),(.5,1.4,.5),.03,ST_,8);rbox(m,(sx*2.75,6,9.4+sz*2.75),(.7,13,.7),.03,ST_,8)
lathe(m,[(0,2.75),(1.2,2.2),(11.5,.06),(11.9,1e-3)],(0,15.2,9.4),(0,1,0),SL,13,8);cyl(m,(0,26.8,9.4),(0,28.4,9.4),.05,YE,1,8);rbox(m,(0,27.9,9.4),(.8,.08,.08),.01,YE,1)
for n in((0,1),(1,0),(-1,0)):
    a=Mesh();cyl(a,(0,11.0,2.72),(0,11.0,2.80),1.05,WH,0,32,.02);rbox(a,(0,11.35,2.83),(.08,.7,.03),.01,BK,0);rbox(a,(.25,11.0,2.83),(.5,.07,.03),.01,BK,0)
    for q in(-.8,.8): rbox(a,(q,13.3,2.71),(.9,2.1,.08),.02,(.06,.05,.05),3);[rbox(a,(q,12.5+k*.26,2.76),(.86,.05,.12),.01,WD,12,rx(.5)) for k in range(7)]
    m.put(a,ry(math.atan2(n[0],n[1])),(0,0,9.4))
rbox(m,(0,1.5,12.12),(1.7,3.0,.1),.02,(.20,.10,.05),12);rbox(m,(0,3.1,12.15),(2.1,.25,.25),.03,CO,8)
for k in range(9): a=k*2.4;rbox(m,(8+(k%3)*2.2,.45,-10+(k//3)*3.4),(.6,1.0,.14),.05,(.45,.45,.42),8,rz((k%3-1)*.05)@ry(.1*k))
# ---- farmhouse: long stone house with a wing and a lean-to
m=nd('farmh');gable(m,-3.6,-8.5,3.6,6,5.2,3.2,CR,8,TR);gable(m,3.4,-1.5,9.4,3.5,4.4,2.5,ST_,8,TR,'x')
winrow(m,[(-3.6,y,z) for z in(-6.5,-3.5,2,4.6) for y in(1.5,4.0)],1.05,1.2,(-1,0,0),GRN);winrow(m,[(3.6,y,z) for z in(-6.5,-3.6) for y in(1.5,4.0)],1.05,1.2,(1,0,0));winrow(m,[(-1.6,1.5,6),(1.6,1.5,6),(-1.6,4,6),(1.6,4,6)],1.05,1.2,(0,0,1),GRN);winrow(m,[(6.3,1.5,3.5),(8,1.5,3.5),(6.3,3.6,3.5)],.95,1.0,(0,0,1))
door(m,(-3.6,1.05,-.8),(-1,0,0),GRN);chim(m,0,-7.6,7.4,2.3);chim(m,0,5.1,7.4,2.3);a=Mesh();rbox(a,(0,0,0),(3.4,.12,2.0),.02,TR,13,rx(.42));m.put(a,np.eye(3),(0,2.6,-9.4));rbox(m,(0,1.1,-9.3),(3.2,2.4,1.6),.02,ST_,8);rbox(m,(-5.2,.02,-.8),(3.2,.10,2.2),.02,CO,8)
# ---- a terrace of four cottages, each its own colour
m=nd('terr');
for i,c in enumerate(((.66,.60,.50),(.42,.50,.50),(.62,.36,.28),(.70,.66,.58))):
    z=(i-1.5)*5.4;gable(m,-4,z-2.7,4,z+2.7,5.1,2.7,c,8,(TR,SL,TR,SL)[i],ov=.02 if i in(1,2) else .05);winrow(m,[(-4,4.0,z-1.2),(-4,4.0,z+1.2),(-4,1.5,z+1.1)],1.0,1.15,(-1,0,0));winrow(m,[(4,4.0,z-1.2),(4,1.5,z+1.1),(4,4,z+1.2)],1.0,1.15,(1,0,0))
    door(m,(-4,1.05,z-1.3),(-1,0,0),(TE,RD,BLU,YE)[i]);door(m,(4,1.05,z-1.3),(1,0,0),WD);chim(m,0,z+2.5,7.2,1.5);rbox(m,(-4.35,2.45,z-1.3),(.8,.08,1.5),.02,(TE,RD,BLU,YE)[i],0);rbox(m,(-6.6,.3,z),(.14,.9,4.4),.02,WH,0)
# ---- corner shop and tea room with awnings
m=nd('shop');gable(m,-4.2,-5,4.2,5,6.0,2.7,(.70,.64,.56),8,SL);winrow(m,[(-4.2,4.5,z) for z in(-3.2,0,3.2)],1.1,1.3,(-1,0,0),TE);winrow(m,[(4.2,y,z) for z in(-3,0,3) for y in(1.5,4.5)],1.0,1.2,(1,0,0));winrow(m,[(-1.8,4.5,5),(1.8,4.5,5)],1.1,1.3,(0,0,1),TE)
for z in(-2.9,2.9):
    rbox(m,(-4.22,1.5,z),(.10,2.0,3.0),.02,(.05,.06,.07),16);rbox(m,(-4.26,.35,z),(.18,.5,3.3),.02,TE,0)
    for k in range(7): a=A([-4.9,2.75,z-1.5+k*.5]);rbox(m,a,(1.5,.05,.49),.008,WH if k%2 else (RD if z<0 else YE),0,rz(.42),1)
door(m,(-4.2,1.05,0),(-1,0,0),TE);rbox(m,(-4.28,3.3,0),(.14,.55,9.0),.02,TE,0);rbox(m,(-4.37,3.3,0),(.03,.22,4.5),.01,(.9,.85,.7),0);chim(m,0,-4.2,7.6,1.9)
for z in(-6.4,6.6): cyl(m,(-6,0,z),(-6,.72,z),.05,DK,0,8);cyl(m,(-6,.72,z),(-6,.76,z),.45,WH,0,18)
# ---- warehouse with ribbed steel sides, loading doors and a canopy
def shed_(m,W_,D_,H_,rise,c,rc,rib=1.0):
    walls(m,W_,D_,H_,rise,c,1);roof(m,W_,D_,H_,rise,.25,rc,1);n=int(D_/rib)
    for s in(1,-1): [rbox(m,(s*(W_/2+.02),H_/2,-D_/2+(k+.5)*rib),(.05,H_,.10),.01,tuple(A(c)*.86),1,seg=1) for k in range(n)];rbox(m,(s*(W_/2+.02),.5,0),(.08,1.0,D_+.1),.01,(.40,.39,.37),8,seg=1)
m=nd('wareh');shed_(m,24,42,8,2.2,(.44,.52,.56),(.50,.52,.53),1.4)
for k in range(5):
    z=-15+k*7.2;rbox(m,(-12.06,2.5,z),(.12,4.2,4.2),.02,(.66,.67,.66) if k!=3 else (.06,.06,.07),1);[rbox(m,(-12.14,.9+j*.55,z),(.05,.04,4.0),.01,(.5,.5,.5),1,seg=1) for j in range(7) if k!=3];[rbox(m,(-12.3,.6,z+q),(.4,.9,.35),.03,BK,3) for q in(-2.3,2.3)];rbox(m,(-12.1,5.1,z),(.12,.55,1.2),.02,YE,0)
rbox(m,(-13.6,6.2,0),(3.4,.18,38),.03,ME,1);[rbox(m,(-15,3.1,z),(.22,6.2,.22),.02,ME,1) for z in(-18,-6,6,18)];rbox(m,(-12.1,7.3,0),(.14,1.0,14),.02,BLU,0)
for z in(-14,-5,5,14): cyl(m,(-2,9.7,z),(-2,10.9,z),.5,ME,1,14);cyl(m,(-2,10.9,z),(-2,11.1,z),.75,ME,1,14)
# ---- old brick works with a saw-tooth roof
m=nd('works');rbox(m,(0,2.9,0),(20,7.8,35),.03,BR,6,seg=1);rbox(m,(0,6.9,0),(20.5,.3,35.5),.03,CO,8,seg=1)
for k in range(5):
    z=-14+k*7;P=[(z-3.5,6.9),(z+3.5,6.9),(z-3.5,10.4)]
    for s in(1,-1): m.add(A([(s*10,y,zz) for zz,y in P]),np.tile([s,0,0],(3,1)),[[0,1,2]] if s<0 else [[0,2,1]],BR,6)
    quad(m,A([(-10,6.9,z+3.5),(10,6.9,z+3.5),(10,10.4,z-3.5),(-10,10.4,z-3.5)]),(0,.894,.447),SL,13);quad(m,A([(10,6.9,z-3.5),(-10,6.9,z-3.5),(-10,10.4,z-3.5),(10,10.4,z-3.5)]),(0,0,-1),(.10,.14,.16),16);[rbox(m,(x,8.6,z-3.55),(.12,3.5,.1),.01,WH,0,seg=1) for x in range(-10,11,2)]
for s in(1,-1):
    for k in range(7): z=-15+k*5;rbox(m,(s*10.02,3.4,z),(.10,2.9,2.4),.02,(.06,.08,.10),16);[rbox(m,(s*10.08,3.4,z+q),(.06,2.9,.07),.01,WH,0,seg=1) for q in(-.8,0,.8)];rbox(m,(s*10.08,3.4,z),(.06,.07,2.4),.01,WH,0,seg=1);rbox(m,(s*10.1,1.85,z),(.3,.16,2.8),.02,CO,8);rbox(m,(s*10.1,5.0,z),(.24,.3,2.8),.02,CO,8);rbox(m,(s*10.15,3,z+2.5),(.35,7.6,.6),.02,BR,6)
rbox(m,(0,2.2,17.6),(4.4,4.4,.2),.02,TE,12);rbox(m,(0,5.3,17.62),(9,1.0,.14),.02,WH,0)
# ---- tall brick chimney
m=nd('stack');lathe(m,[(-1,2.3),(2,2.3),(2.1,2.0),(34,1.25),(34.2,1.5),(35.4,1.55),(35.5,1.2),(35.5,.9),(33,.85)],(0,0,0),(0,1,0),BR,6,24);[lathe(m,[(y,1.99-.0227*y+.35),(y+.25,1.99-.0227*y+.35)],(0,0,0),(0,1,0),ST,1,24) for y in(9,18,27)]
# ---- storage tanks with stairs, pipes and a bund wall
m=nd('tanks')
for i,(x,z,r,h,c) in enumerate(((-8,-7,5.2,9,(.74,.75,.74)),(6,-8,5.2,9,(.74,.75,.74)),(-7,8,4.2,11,(.66,.70,.72)),(6.5,7,3.3,7.5,(.50,.58,.52)))):
    lathe(m,[(0,r),(h,r),(h+.1,r+.1),(h+.9,1e-3)],(x,0,z),(0,1,0),c,1,36,hard=(1,));[pipe(m,[(x+(r+.03)*math.cos(a),h*q,z+(r+.03)*math.sin(a)) for a in np.linspace(0,2*pi,33)[:-1]],.05,c,1,5,closed=True) for q in(.33,.66,1.02)]
    a=np.linspace(0,2.6,22);[rbox(m,(x+(r+.45)*math.cos(t),.25+h*k/21,z+(r+.45)*math.sin(t)),(.9,.05,.35),.01,YE,1,ry(-t),1) for k,t in enumerate(a)];pipe(m,[(x+(r+.9)*math.cos(t),1.25+h*k/21,z+(r+.9)*math.sin(t)) for k,t in enumerate(a)],.03,YE,0,5);pipe(m,[(x+(r-.1)*math.cos(t),h+1.0,z+(r-.1)*math.sin(t)) for t in np.linspace(0,2*pi,29)[:-1]],.03,YE,0,5,closed=True);pipe(m,[(x+r*.9,.6,z),(x+r+2,.6,z),(x+r+2,.6,0),(14,.6,0)],.16,ME,1,8)
for x0,z0,x1,z1 in((-16,-15,16,-15),(-16,15,16,15),(-16,-15,-16,15),(16,-15,16,15)): rbox(m,((x0+x1)/2,.35,(z0+z1)/2),(abs(x1-x0)+.3,1.3,abs(z1-z0)+.3),.03,CO,8,seg=1)
# ---- shipping containers stacked in a yard
m=nd('cont');cs=((.45,.10,.06),(.06,.22,.36),(.10,.30,.22),(.60,.36,.05),(.42,.43,.44),(.30,.08,.14))
def conta(m,x,y,z,c,r=0):
    a=Mesh();rbox(a,(0,1.3,0),(2.44,2.55,6.06),.03,c,0);d=tuple(A(c)*.78)
    for s in(1,-1): [rbox(a,(s*1.225,1.3,-2.8+k*.4),(.05,2.3,.16),.01,d,0,seg=1) for k in range(15)];[rbox(a,(q,1.3,s*3.04),(.05,2.4,.05),.01,d,0,seg=1) for q in(-.7,-.3,.3,.7)]
    for sx in(1,-1):
        for sz in(1,-1): rbox(a,(sx*1.17,1.3,sz*2.98),(.14,2.6,.14),.01,d,0,seg=1)
    m.put(a,ry(r),(x,y,z))
for i,(x,y,z) in enumerate(((-6,0,-7),(-6,2.6,-7),(-3.4,0,-7),(0,0,-7),(0,2.6,-7),(2.6,0,-7),(-6,0,0),(-3.4,0,0),(-3.4,2.6,0),(2.6,0,.4),(5.2,0,.4),(5.2,2.6,.4),(-6,0,7),(0,0,7.3),(2.6,0,7.3),(2.6,2.6,7.3))): conta(m,x,y,z,cs[(i*5+i//4)%6],0)
# ---- aircraft hangar with a curved roof
m=nd('hangar');a=np.linspace(0,pi,25);G=A([[(-18*math.cos(t),4+9*math.sin(t),z) for t in a] for z in np.linspace(-20,20,2)]);loft(m,G,(.60,.63,.64),1,two=True)
for s in(1,-1): rbox(m,(s*18,2,0),(.4,4.2,40),.03,(.56,.59,.60),1)
[pipe(m,[(-18.1*math.cos(t),4+9.1*math.sin(t),z) for t in a],.10,(.5,.53,.54),1,5) for z in np.linspace(-20,20,11)]
ext(m,[(18,-.5)]+[(18*math.cos(t),4+9*math.sin(t)) for t in a]+[(-18,-.5)],(0,0,-19.8),(1,0,0),(0,1,0),(0,0,-1),.3,.01,(.56,.59,.60),1)
P=[(18,8.2)]+[(18*math.cos(t),4+9*math.sin(t)) for t in np.linspace(.50,pi-.50,15)]+[(-18,8.2)];P=[(15.8,8.2)]+P[1:-1]+[(-15.8,8.2)];ext(m,P,(0,0,19.8),(1,0,0),(0,1,0),(0,0,1),.3,.01,TE,1)
for x in(-14,-9.4,9.4,14): rbox(m,(x,4,19.5 if abs(x)<10 else 19.9),(4.6,8.3,.2),.02,(.66,.68,.68),1);[rbox(m,(x+q,4,19.62 if abs(x)<10 else 20.02),(.06,8.2,.05),.01,(.5,.52,.52),1,seg=1) for q in(-1.5,0,1.5)];rbox(m,(x,5.6,19.64 if abs(x)<10 else 20.03),(3.4,.9,.06),.01,(.08,.12,.14),16)
rbox(m,(0,3.6,-19.5),(36,7.4,.2),.02,(.30,.32,.33),1);rbox(m,(21,1.9,-8),(6,4.4,16),.03,(.62,.62,.60),8);winrow(m,[(24,2,z) for z in(-13,-10,-6,-3)],1.6,1.2,(1,0,0))
# ---- glasshouse and two polytunnels
m=nd('glass');gable(m,-3,-9,3,9,2.3,1.7,(.45,.58,.56),16,(.42,.56,.55),rm=16,ov=.05)
for s in(1,-1): [rbox(m,(s*3.0,1.2,-9+k*1.5),(.10,2.5,.07),.01,WH,0,seg=1) for k in range(13)];rbox(m,(s*3.02,.25,0),(.25,.8,18),.02,BR,6);[rbox(m,A([s*1.5,3.2,-9+k*1.5]),(3.5,.08,.07),.01,WH,0,rz(-s*.515),1) for k in range(13)]
for x in(8,14.5): a=np.linspace(0,pi,13);loft(m,A([[(x-2.6*math.cos(t),2.7*math.sin(t),z) for t in a] for z in np.linspace(-10,10,6)]),(.78,.82,.80),0,two=True);[pipe(m,[(x-2.62*math.cos(t),2.72*math.sin(t),z) for t in a],.035,ME,1,5) for z in np.linspace(-10,10,9)];[ext(m,[(x-2.6*math.cos(t),2.7*math.sin(t)) for t in a],(0,0,s*10),(1,0,0),(0,1,0),(0,0,s),.05,.005,(.70,.75,.73),0) for s in(1,-1)];rbox(m,(x,1.0,10.05),(1.4,2.0,.06),.01,WD,12)
# ---- open barn full of hay, with a lean-to
m=nd('obarn');[rbox(m,(x,2.9,z),(.28,6.4,.28),.02,RUS,1) for x in(-5,5) for z in(-9,-4.5,0,4.5,9)];a=np.linspace(.35,pi-.35,11);loft(m,A([[(-5.9*math.cos(t)/math.cos(.35),4.1+3.2*math.sin(t),z) for t in a] for z in(-10,10)]),RUS,1,two=True);[pipe(m,[(-5.9*math.cos(t)/math.cos(.35),4.16+3.2*math.sin(t),z) for t in a],.05,tuple(A(RUS)*.8),1,5) for z in np.linspace(-10,10,17)]
for k in range(34): i=k%4;j=(k//4)%6;y=k//24;rbox(m,(-3.4+i*2.2,.6+y*1.2+.0,-7.5+j*2.6),(2.1,1.18,2.5),.10,(.62+.06*((k*7)%3),.46,.18),12)
rbox(m,(8,3.3,0),(6,.14,18),.02,RUS,1,rz(-.16));[rbox(m,(10.6,1.4,z),(.22,3.2,.22),.02,WD,12) for z in(-8,0,8)]
# ---- dry stone wall, post and rail fence, farm gate, footbridge, grain bins, pylon hut
import random as _r
r_=_r.Random(3);m=nd('swall')
for y in range(3):
    z=-2.0
    while z<1.95:
        w_=min(r_.uniform(.45,.85),2.0-z)
        if 2.0-z-w_<.2: w_=2.0-z
        c=r_.uniform(.78,1.12);rbox(m,(r_.uniform(-.03,.03),.14+y*.33,z+w_/2),(.52-.06*y,.325,w_-.015),.0,tuple(A((.44,.42,.37))*c),8,None,1);z+=w_
for k in range(8): rbox(m,(0,1.16,-1.75+k*.5),(.42,.24,.40),.0,tuple(A((.40,.39,.35))*(.9+.06*(k%4))),8,rx(.10*(-1)**k),1)
m=nd('swallb');rbox(m,(0,.50,0),(.48,1.06,4.02),.0,(.37,.355,.315),8,None,1);rbox(m,(0,1.14,0),(.42,.22,4.02),.0,(.43,.42,.38),8,None,1)
m=nd('pfence');[rbox(m,(0,.55,z),(.13,1.5,.13),.02,WD,12) for z in(-2,0)];[rbox(m,(.08,y,0),(.05,.13,4.02),.01,(.42,.28,.15),12,seg=1) for y in(.42,.80,1.15)]
m=nd('fgate');[rbox(m,(0,.65,z),(.22,1.8,.22),.03,WD,12) for z in(-1.9,1.9)];[rbox(m,(0,.35+k*.2,0),(.05,.09,3.5),.01,(.55,.55,.53),1,seg=1) for k in range(5)];rbox(m,(0,.75,0),(.06,.09,3.55),.01,(.55,.55,.53),1,rx(.23),1)
m=nd('fbridge');n=17;G=[(0,1.0+1.1*math.cos((k/(n-1)-.5)*pi*.9),-8+16*k/(n-1)) for k in range(n)]
for k,(x,y,z) in enumerate(G): rbox(m,(0,y,z),(2.3,.10,.90),.02,WD,12);[rbox(m,(s*1.1,y+.55,z),(.10,1.15,.10),.02,WD,12) for s in(1,-1)]
for s in(1,-1): pipe(m,[(s*1.1,y+1.12,z) for _,y,z in G],.06,WD,12,7);pipe(m,[(s*1.1,y+.6,z) for _,y,z in G],.035,WD,12,6);pipe(m,[(s*1.0,y-.25,z) for _,y,z in G],.16,WD,12,8)
m=nd('bins')
for i,(x,z,r,h) in enumerate(((0,-6,3.0,6),(0,1,3.0,6),(.4,7.2,2.4,8))):
    lathe(m,[(-.3,r),(h,r),(h+1.6,.5),(h+1.9,.5),(h+1.95,1e-3)],(x,0,z),(0,1,0),(.66,.68,.69),1,30,hard=(1,));[pipe(m,[(x+(r+.02)*math.cos(a),.4+k*.7,z+(r+.02)*math.sin(a)) for a in np.linspace(0,2*pi,31)[:-1]],.035,(.58,.60,.61),1,5,closed=True) for k in range(int(h/.7))]
pipe(m,[(4.6,0,-6),(4.6,10.6,-6),(0,8.4,-6)],.14,ME,1,8);pipe(m,[(4.6,10.6,-6),(4.6,10.6,7.2),(.4,10.2,7.2)],.14,ME,1,8);[rbox(m,(4.6,5.3,-6+q),(.1,10.6,.1),.01,YE,1,seg=1) for q in(-.5,.5)]
# ---- village square: a stone cross on steps; a bus shelter; a small substation
m=nd('cross');[rbox(m,(0,.15+k*.3,0),(3.2-k*.8,.32,3.2-k*.8),.03,ST_,8) for k in range(3)];rbox(m,(0,2.6,0),(.36,3.6,.36),.04,ST_,8);rbox(m,(0,4.1,0),(1.3,.34,.34),.04,ST_,8);rbox(m,(0,4.6,0),(.34,.9,.34),.04,ST_,8)
m=nd('substn');[rbox(m,(x,2.4,z),(.14,5,.14),.01,ME,1,seg=1) for x in(-7,0,7) for z in(-5,5)];[rbox(m,(0,y,z),(14.3,.16,.16),.01,ME,1,seg=1) for y in(4.8,) for z in(-5,5)];
for x in(-4,3.5):
    rbox(m,(x,1.4,0),(3.0,2.4,2.2),.08,(.42,.47,.44),0);[rbox(m,(x-1.3+k*.37,1.3,s*1.35),(.10,1.9,.5),.01,(.38,.43,.40),0,seg=1) for k in range(8) for s in(1,-1)]
    for q in(-.9,0,.9): cyl(m,(x+q,2.6,0),(x+q,3.7,0),.10,(.36,.15,.09),0,10);[cyl(m,(x+q,2.75+k*.22,0),(x+q,2.84+k*.22,0),.19,(.36,.15,.09),0,12) for k in range(4)];pipe(m,[(x+q,3.7,0),(x+q,4.8,-5)],.03,DK,0,5)
for x0,z0,x1,z1 in((-9,-7,9,-7),(-9,7,9,7),(-9,-7,-9,7),(9,-7,9,7)): rbox(m,((x0+x1)/2,2.1,(z0+z1)/2),(abs(x1-x0)+.06,.06,abs(z1-z0)+.06),.01,ME,1,seg=1);rbox(m,((x0+x1)/2,.15,(z0+z1)/2),(abs(x1-x0)+.2,.4,abs(z1-z0)+.2),.02,CO,8,seg=1)
for k in range(10): [rbox(m,(-9+k*2,1.1,z),(.07,2.1,.07),.01,ME,1,seg=1) for z in(-7,7)];[rbox(m,(x,1.1,-7+k*1.55),(.07,2.1,.07),.01,ME,1,seg=1) for x in(-9,9)]
# ---- slender birch and a cypress, so woods and gardens are not all oaks
from rail import lump
m=nd('birch');pipe(m,[(0,-.2,0),(.12,3,.05),(-.08,6,.1),(.05,9.2,0)],.13,(.74,.73,.68),12,8);[rbox(m,(.1*math.sin(k),.6+k*.75,.13*(-1)**k),(.14,.09,.05),.01,(.10,.09,.08),12,seg=1) for k in range(9)]
for i in range(15): a=i*2.4;q=i/14;lump(m,(math.cos(a)*(1.5-.9*q),3.6+6.2*q,math.sin(a)*(1.5-.9*q)),1.15-.5*q,(.20+.03*(i%3),.30,.07),i+20,10,.9)
m=nd('cypr');lathe(m,[(0,.25),(.5,.28),(.6,.75),(2,1.15),(4.5,1.05),(7.5,.62),(9.6,.16),(10,1e-3)],(0,0,0),(0,1,0),(.045,.10,.045),5,14)
