from hp import *
from rail import lump,ell,windowf
import rail as RL,random,jsign
UV=jsign.UV;N={}
def nd(k): N[k]=Mesh();return N[k]
# mats as rail.py, plus 22 sign atlas (own uv), 23 paddy water, 24 petals (blossom), 25 tatami/paper screen lit
WH=(.80,.81,.80);CO=(.50,.49,.46);DK=(.04,.043,.048);AL=(.66,.67,.69);ST=(.36,.38,.40);YE=(.88,.55,.03);VM=(.62,.045,.012);WD=(.30,.17,.08);WDD=(.085,.050,.030);PL=(.74,.72,.65);KW=(.115,.135,.165);KW2=(.17,.17,.18);TEr=(.30,.10,.055);GRN=(.045,.16,.10);MO=(.30,.30,.24)
R0=random.Random(3)
def quad(m,P,n,col,mat,uv=((0,0),(1,0),(1,1),(0,1))): m.add(P,np.tile(n,(4,1)),[[0,2,1],[0,3,2]],col,mat,list(uv))
def sgn(m,name,c,w,h,n,both=0):
    c=A(c);n=A(n)*1.;u=A([n[2],0,-n[0]]);a,b,e,f=UV[name];quad(m,[c-u*w/2+[0,h/2,0],c+u*w/2+[0,h/2,0],c+u*w/2-[0,h/2,0],c-u*w/2-[0,h/2,0]],n,(1,1,1),22,((a,b),(e,b),(e,f),(a,f)))
def board(m,name,c,w,h,n,t=.10,fr=DK):
    c=A(c);n=A(n)*1.;M=np.stack([A([n[2],0,-n[0]]),A([0,1.,0]),n],1);rbox(m,c,(w+.06,h+.06,t),.015,fr,0,M,1);sgn(m,name,c+n*(t/2+.006),w,h,n)
def vboard(m,name,c,w,h,t=.18,ax='z'): # hanging out over the street, readable from both sides
    rbox(m,c,(w+.05,h+.05,t) if ax=='z' else (t,h+.05,w+.05),.02,WH,0,None,1)
    for s in(1,-1): n=(0,0,s) if ax=='z' else (s,0,0);sgn(m,name,A(c)+A(n)*(t/2+.006),w,h,n)
def surf(m,G,col,mat): loft(m,A(G),col,mat,two=True)
# ---- tiled roof: concave slopes, round ribs, ridge with end ornaments, soffit
def slope(m,o,dn,al,L,D,col,rib=.30,cv=.16,lift=0.,ribs=True):
    """o ridge point middle, dn unit slope (down), al unit along the ridge, L slope length, D ridge length"""
    o,dn,al=A(o),A(dn),A(al);nn=np.cross(al,dn);nn=nn*np.sign(nn[1]);us=np.linspace(0,1,7);vs=np.linspace(-1,1,9)
    def P(u,v,h=0): return o+dn*L*u+al*D/2*v+A([0,1,0])*(-cv*L*.5*math.sin(u*pi)*.55+lift*u*u*abs(v)**3)+nn*h
    G=A([[P(u,v,.06) for v in vs] for u in us]);loft(m,G,col,0,flip=False);m.N if 0 else None
    loft(m,A([[P(u,v,-.05) for v in vs] for u in us]),WDD,0,flip=True)
    for v in(-1,1): pipe(m,[P(u,v,.07) for u in us],.085,tuple(A(col)*.8),0,6)
    pipe(m,[P(1,v,.02) for v in vs],.07,tuple(A(col)*.75),0,6)
    if ribs:
        n=max(3,int(D/rib))
        for i in range(n): v=-1+(i+.5)*2/n;pipe(m,[P(u,v,.075) for u in us[::2]],.048,col,0,5,caps=False)
def gable(m,w,d,y,rise,ov,col,c=(0,0),cv=.16,lift=0.,rib=.30,ridge=True):
    a=math.atan2(rise,w/2);L=math.hypot(rise,w/2)+ov
    for s in(1,-1): slope(m,(c[0],y+rise,c[1]),(s*math.cos(a),-math.sin(a),0),(0,0,1),L,d+2*ov,col,rib,cv,lift)
    if ridge:
        z0=d/2+ov;rbox(m,(c[0],y+rise+.14,c[1]),(.22,.26,2*z0),.05,tuple(A(col)*.8),0);pipe(m,[(c[0],y+rise+.30,c[1]-z0),(c[0],y+rise+.30,c[1]+z0)],.10,tuple(A(col)*.9),0,8)
        for s in(1,-1): cyl(m,(c[0],y+rise+.16,c[1]+s*z0),(c[0],y+rise+.16,c[1]+s*(z0+.08)),.20,tuple(A(col)*.7),0,14)
def sqroof(m,hw,y,rise,top,up,col,rib=.34,c=(0,0),hd=None):
    """four sided roof with swept corners"""
    hd=hd or hw;td=top+(hd-hw)
    for k in range(4):
        M=ry(k*pi/2);a,b=(hw,hd) if k%2==0 else (hd,hw);ta,tb=(top,td) if k%2==0 else (td,top)
        def P(u,v,h=0): r=tb+(b-tb)*u;x=v*(ta+(a-ta)*u);yy=y+rise*(1-u)**1.5+up*u**2*abs(v)**4;return M@A([x,yy+h,r])+A([c[0],0,c[1]])
        us=np.linspace(0,1,8);vs=np.linspace(-1,1,11);loft(m,A([[P(u,v) for v in vs] for u in us]),col,0,two=False,flip=False);loft(m,A([[P(u,v,-.10) for v in vs] for u in us]),WDD,0,flip=True)
        pipe(m,[P(u,1,.05) for u in us],.09,tuple(A(col)*.8),0,6);pipe(m,[P(1,v,-.03) for v in vs],.075,tuple(A(col)*.7),0,6)
        n=max(4,int(2*a/rib))
        for i in range(n):
            v0=(-1+(i+.5)*2/n)*a;q=[]
            for u in us[::2]:
                w=ta+(a-ta)*u
                if abs(v0)<=w: q.append(P(u,v0/w,.03))
            if len(q)>1: pipe(m,q,.045,col,0,4,caps=False)
        for i in range(max(3,int(2*a/.5))): x=(-1+(i+.5)*2/max(3,int(2*a/.5)))*a*.94;p=M@A([x,y-.16+up*.8*abs(x/a)**4,b*.86])+A([c[0],0,c[1]]);rbox(m,p,(.08,.09,b*.26),.01,VM if col==KW2 else WDD,0,M,1)
def body(m,w,d,h,col,mat,c=(0,0),y0=0): rbox(m,(c[0],(h+y0)/2,c[1]),(w,h-y0,d),.02,col,mat,None,1)
def tri(m,w,h,y,z,col,mat,t=.12,c=0):
    for s in(1,-1): ext(m,[(c-w/2,y),(c+w/2,y),(c,y+h)],(0,0,s*z),(1,0,0),(0,1,0),(0,0,s),t,.01,col,mat,1)
def shoji(m,c,w,h,n,k=4,lit=25):
    c=A(c);n=A(n)*1.;u=A([n[2],0,-n[0]]);M=np.stack([u,A([0,1.,0]),n],1);rbox(m,c,(w,h,.05),.005,(.78,.74,.62),lit,M,1);[rbox(m,c+u*(-w/2+w*i/k)+n*.03,(.045,h,.04),.005,WDD,0,M,1) for i in range(k+1)];[rbox(m,c+A([0,-h/2+h*i/5,0])+n*.03,(w,.025 if 0<i<5 else .06,.035),.004,WDD,0,M,1) for i in range(6)]
def ac(m,c,n): c=A(c);n=A(n)*1.;M=np.stack([A([n[2],0,-n[0]]),A([0,1.,0]),n],1);rbox(m,c,(.80,.58,.30),.04,(.72,.72,.69),0,M,2);cyl(m,c+n*.15-M[:,0]*.12,c+n*.165-M[:,0]*.12,.22,DK,3,18);[rbox(m,c+n*.17-M[:,0]*.12,(.44,.012,.01),.002,AL,1,M@rz(a),1) for a in(0,1.05,2.1)]
def balcony(m,c,w,n,col=WH):
    c=A(c);n=A(n)*1.;u=A([n[2],0,-n[0]]);M=np.stack([u,A([0,1.,0]),n],1);rbox(m,c+n*.5,(w,.12,1.0),.02,CO,8,M,1);rbox(m,c+n*.98+A([0,1.02,0]),(w,.05,.06),.012,AL,1,M,1);[rbox(m,c+n*.98+u*(-w/2+.06+i*(w-.12)/max(1,int(w/.14)))+A([0,.55,0]),(.025,.95,.025),.004,AL,1,M,1) for i in range(int(w/.14)+1)]
    [rbox(m,c+u*s*w/2+n*.5+A([0,.55,0]),(.04,.98,.98),.01,col,0,M,1) for s in(1,-1)]
def laundry(m,c,w,n):
    c=A(c);n=A(n)*1.;u=A([n[2],0,-n[0]]);pipe(m,[c-u*w/2,c+u*w/2],.012,AL,1,5);k=int(w/.55)
    for i in range(k):
        p=c+u*(-w/2+.35+i*.55);cl=R0.choice([(.8,.8,.78),(.25,.45,.7),(.75,.30,.25),(.85,.75,.4),(.8,.8,.78)]);ht=R0.uniform(.45,.8);surf(m,[[p-u*.2+[0,-ht*t,0]+n*.03*math.sin(t*4),p+[0,-ht*t,0]+n*.05*math.sin(t*4+1),p+u*.2+[0,-ht*t,0]+n*.02*math.sin(t*4+2)] for t in np.linspace(0,1,4)],cl,0)
# ---- houses (front +z)
m=nd('jhA');body(m,8.4,7,5.7,PL,8);body(m,8.46,7.06,2.2,(.20,.115,.06),12);gable(m,7,8.4,5.7,2.0,.75,KW,rib=.32) if 0 else None
b=Mesh();gable(b,7,8.4,5.7,1.9,.75,KW);m.put(b,ry(pi/2),(0,0,0));[ext(m,[(-3.5,5.6),(3.5,5.6),(0,7.5)],(s*4.1,0,0),(0,0,1),(0,1,0),(s,0,0),.2,.01,PL,8,1) for s in(1,-1)]
b=Mesh();slope(b,(0,0,0),(0,-math.sin(.42),math.cos(.42)),(1,0,0),1.7,8.9,KW,.32,.1);m.put(b,np.eye(3),(0,3.25,3.45))
shoji(m,(-1.9,1.35,3.55),3.4,1.9,(0,0,1),4);rbox(m,(2.3,1.15,3.56),(1.7,2.1,.08),.01,WDD,12,None,1);[rbox(m,(1.55+k*.10,1.2,3.61),(.03,1.9,.03),.004,(.45,.30,.16),12,None,1) for k in range(16)];rbox(m,(2.3,.12,4.0),(2.2,.24,1.0),.04,CO,8);rbox(m,(-1.9,.32,3.95),(3.8,.10,.85),.02,WD,12)
for x in(-2.4,1.6): windowf(m,(x,4.45,3.5),1.7,1.15,(0,0,1),AL)
for s in(1,-1):
    for z in(-1.7,1.5): windowf(m,(s*4.2,4.4,z),1.1,1.0,(s,0,0),AL);windowf(m,(s*4.2,1.5,z),1.1,.9,(s,0,0),AL)
for x in(-2.4,0,2.4): windowf(m,(x,4.4,-3.5),1.2,1.0,(0,0,-1),AL);windowf(m,(x,1.5,-3.5),1.2,1.0,(0,0,-1),AL)
ac(m,(3.7,.35,3.9),(0,0,1));RL.spout(m,-4.25,3.45,5.5)
m=nd('jhB');body(m,7.6,7.6,5.6,(.62,.60,.55),0);body(m,3.4,2.4,2.9,(.62,.60,.55),0,(1.6,4.6));sqroof(m,4.6,5.6,1.7,.5,.0,(.13,.115,.11),.36);b=Mesh();gable(b,3.4,2.4,2.9,.8,.35,(.13,.115,.11),rib=.36);m.put(b,np.eye(3),(1.6,0,4.6));tri(m,3.4,.8,2.85,0,(.62,.60,.55),0) if 0 else None
ext(m,[(-.1,2.85),(3.3,2.85),(1.6,3.65)],(0,0,5.7),(1,0,0),(0,1,0),(0,0,1),.15,.01,(.62,.60,.55),0,1)
[rbox(m,(0,.3+k*.23,s*3.82),(7.5,.03,.03),.005,(.52,.50,.45),0,None,1) for k in range(23) for s in(1,-1)];windowf(m,(-1.9,1.35,3.8),2.6,1.9,(0,0,1),DK);RL.door(m,(1.6,1.05,5.8),(0,0,1),WDD);balcony(m,(-1.6,3.0,3.8),4.0,(0,0,1));laundry(m,(-1.6,4.8,4.6),3.4,(0,0,1));windowf(m,(-1.6,4.1,3.8),2.4,1.8,(0,0,1),DK);windowf(m,(2.4,4.4,3.8),1.2,1.1,(0,0,1),DK)
for s in(1,-1):
    for z in(-2,1.2): windowf(m,(s*3.8,4.3,z),1.2,1.1,(s,0,0),DK);windowf(m,(s*3.8,1.5,z),1.2,1.0,(s,0,0),DK)
for x in(-2.2,0,2.2): windowf(m,(x,4.3,-3.8),1.2,1.0,(0,0,-1),DK)
ac(m,(-3.4,.35,4.1),(0,0,1));rbox(m,(-2.6,.9,5.9),(4.6,1.3,.16),.02,CO,8);rbox(m,(3.6,.9,6.4),(.9,1.3,.16),.02,CO,8)
m=nd('jshop') # shop with living rooms above; name comes from the sign rows
body(m,6.6,9,6.6,(.60,.56,.48),0);b=Mesh();gable(b,9,6.6,6.6,1.7,.4,KW2,rib=.34);m.put(b,ry(pi/2),(0,0,0));[ext(m,[(-4.5,6.5),(4.5,6.5),(0,8.2)],(s*3.2,0,0),(0,0,1),(0,1,0),(s,0,0),.2,.01,(.60,.56,.48),0,1) for s in(1,-1)]
rbox(m,(0,1.4,4.52),(6.1,2.6,.06),.01,(1,.80,.52),4,None,1);[rbox(m,(x,1.4,4.57),(.07,2.6,.08),.01,DK,0,None,1) for x in(-3.05,-1.5,0,1.5,3.05)]
for x in(-2.3,2.3):
    for k in range(3): rbox(m,(x,.55+k*.45,4.62),(1.3,.05,.35),.01,WD,12,None,1);[rbox(m,(x-.5+j*.2,.70+k*.45,4.64),(.13,.22,.13),.02,R0.choice([(.7,.1,.08),(.1,.3,.6),(.8,.6,.1),(.2,.5,.2),(.8,.8,.75)]),0,None,1) for j in range(6)]
surf(m,[[(x,3.15-.75*t,4.55+1.35*t) for x in np.linspace(-3.2,3.2,9)] for t in(0,.5,1)],(.55,.05,.04),20);[pipe(m,[(x,3.15,4.55),(x,2.4,5.9)],.02,AL,1,5) for x in(-3.2,3.2)]
for x in(-1.7,1.7): windowf(m,(x,5.3,4.5),1.9,1.3,(0,0,1),AL)
[windowf(m,(s*3.3,y,z),1.1,1.1,(s,0,0),AL) for s in(1,-1) for y in(1.8,5.2) for z in(-2.4,.8)];ac(m,(-3.6,4.6,2.6),(-1,0,0))
import copy
base=N.pop('jshop')
for i,(h,v,nr) in enumerate((('h1','v6','nr1'),('h3','v0','nr1'),('h4','v12',None),('h8','v5',None))):
    m=nd('jshop%d_'%i);m.put(base);board(m,h,(0,3.75,4.66),5.6,.86,(0,0,1));vboard(m,v,(3.62,4.9,5.0),.62,2.4,.16,'z')
    if nr: sgn(m,nr,(0,2.35,4.72),2.6,.9,(0,0,1))
# ---- convenience store
m=nd('konbini');body(m,14,9,4.0,(.72,.72,.70),0);rbox(m,(0,1.45,4.52),(13.2,2.7,.05),.01,(1,.97,.90),4,None,1);[rbox(m,(-6.6+k*1.65,1.45,4.57),(.07,2.7,.08),.01,AL,1,None,1) for k in range(9)];rbox(m,(0,.35,4.6),(13.2,.10,.1),.01,AL,1)
for k in range(8): 
    if k!=4: rbox(m,(-5.8+k*1.65,.95,4.62),(1.3,1.0,.04),.01,R0.choice([(.7,.2,.15),(.15,.35,.65),(.8,.7,.2),(.25,.5,.3)]),0,None,1)
rbox(m,(0,3.45,4.75),(14.2,1.1,.5),.03,WH,0);rbox(m,(0,3.62,5.01),(14.2,.20,.02),.004,(.03,.48,.46),4);rbox(m,(0,3.10,5.01),(14.2,.14,.02),.004,(.95,.72,.05),4);sgn(m,'h7',(-3.6,3.42,5.04),3.9,.98,(0,0,1));rbox(m,(0,4.1,0),(14.2,.25,9.2),.04,ST,0);[ac(m,(x,4.6,-1),(0,0,1)) for x in(-4,-2.6,3)]
for x in(9.2,): cyl(m,(x,0,7),(x,6.4,7),.09,AL,1,14);vboard(m,'h7',(x,5.7,7),3.4,.85,.22,'z')
for i,x in enumerate((-9.0,-7.95)): rbox(m,(x,.95,4.4),(1.0,1.9,.75),.03,(.7,.7,.7),0,None,2);sgn(m,'vm%d'%i,(x,.95,4.785),.98,1.88,(0,0,1))
rbox(m,(5.6,.45,5.2),(1.6,.9,.6),.04,(.45,.47,.48),1);[cyl(m,(x,.0,5.9),(x,.75,5.9),.06,YE,0,10) for x in(-3,-1,1,3)]
# ---- narrow buildings with stacked signs (front +z)
def zak(k,w,d,fl,col,sg,vs):
    m=nd(k);h=3.6+fl*3.1;body(m,w,d,h,col,0);rbox(m,(0,1.5,d/2+.01),(w-.6,2.8,.05),.01,(1,.78,.50),4,None,1);[rbox(m,(-w/2+.3+q*(w-.6)/3,1.5,d/2+.05),(.08,2.8,.1),.01,DK,0,None,1) for q in range(4)];board(m,sg[0],(0,3.35,d/2+.15),w-.5,.80,(0,0,1),.25)
    for f in range(fl):
        y=5.2+f*3.1
        for i in range(max(2,int(w/2.4))):
            x=(i+.5)/max(2,int(w/2.4))*w-w/2;rbox(m,(x,y,d/2+.02),(w/max(2,int(w/2.4))-.5,1.6,.05),.01,(.05,.07,.085),16,None,1);rbox(m,(x,y,d/2+.05),(.05,1.6,.06),.01,AL,1,None,1)
        rbox(m,(0,y+1.15,d/2+.05),(w,.12,.14),.02,tuple(A(col)*.7),0,None,1)
        for s in(1,-1):
            for z in np.arange(-d/2+1.6,d/2-1,3): rbox(m,(s*(w/2+.02),y,z),(.05,1.2,1.2),.01,(.05,.07,.085),16,None,1);rbox(m,(s*(w/2+.05),y,z),(.05,1.3,.05),.01,AL,1,None,1)
            ac(m,(s*(w/2+.15),y-1.1,-d/2+1.2+f%2*2),(s,0,0))
        if f<len(sg)-1: board(m,sg[f+1],(-w*.12,y+1.05 if 0 else y-1.18,d/2+.12),w*.62,.5,(0,0,1),.12)
    for i,v in enumerate(vs): hh=min(2.9,(h-4.5)/len(vs)-.2);vboard(m,v,(w/2-.55 if 0 else w/2+.05,4.6+hh/2+i*(hh+.18),d/2+.62),.78,hh,.22,'z' if 0 else 'x') if 0 else (vboard(m,v,(w/2-.25,4.6+hh/2+i*(hh+.18),d/2+.62),.92,hh,.24,'x'))
    rbox(m,(0,h+.35,0),(w+.1,.7,d+.1),.04,tuple(A(col)*.85),0,None,1);rbox(m,(0,h+.72,0),(w-.4,.05,d-.4),.01,CO,8,None,1);cyl(m,(-w*.2,h+1.2,-d*.2),(-w*.2,h+3.2,-d*.2),1.0,(.62,.64,.62),0,24,.1);[cyl(m,(-w*.2+a*.7,h+.6,-d*.2+b*.7),(-w*.2+a*.7,h+1.3,-d*.2+b*.7),.05,ST,1,6) for a in(1,-1) for b in(1,-1)];rbox(m,(w*.22,h+1.6,-d*.25),(2.2,2.2,2.6),.04,col,0,None,1);[ac(m,(w*.2-q*.95,h+1.0,d*.2),(0,0,1)) for q in range(2)]
    for q in range(fl+1): pass
    y=3.6
    for f in range(fl): pipe(m,[(-w/2-.55,y,-d/2+1),(-w/2-.55,y+3.1,-d/2+4)],.04,ST,1,5);rbox(m,(-w/2-.55,y+1.55,-d/2+2.5),(.9,.06,4.3),.01,ST,1,rx(-math.atan2(3.1,3)),1) if 0 else rbox(m,(-w/2-.5,y+3.1,-d/2+4.3),(1.0,.07,1.6),.01,ST,1,None,1);[rbox(m,(-w/2-.5,y+j*.31,-d/2+1+j*.3),(.9,.03,.28),.005,ST,1,None,1) for j in range(10)];pipe(m,[(-w/2-.95,y+1,-d/2+1),(-w/2-.95,y+4.1,-d/2+4),(-w/2-.95,y+4.1,-d/2+5)],.025,ST,1,5);y+=3.1
zak('zakA',7,10,5,(.55,.52,.46),['h6','h2','h13'],['v1','v2','v11']);zak('zakB',9,11,7,(.40,.42,.45),['h10','h9'],['v8','v10','v4','v7']);zak('zakC',6,9,3,(.52,.30,.22),['h14','h5'],['v3','v9'])
# ---- slab flats with balconies, 5 floors
m=nd('danchi');body(m,30,8,14.6,(.66,.63,.56),0)
for f in range(5):
    y=.4+f*2.85
    for i in range(6):
        x=-12.5+i*5;balcony(m,(x,y,4),4.7,(0,0,1));rbox(m,(x-.9,y+1.15,4.03),(2.2,2.1,.05),.01,(.05,.07,.085),16,None,1);rbox(m,(x-.9,y+1.15,4.07),(.05,2.1,.05),.01,AL,1,None,1);rbox(m,(x+1.5,y+1.3,4.03),(1.2,1.4,.05),.01,(.05,.07,.085),16,None,1)
        if R0.random()<.55: laundry(m,(x-.4,y+2.0,4.7),3.0,(0,0,1))
        if R0.random()<.6: ac(m,(x+1.7,y+.4,4.5),(0,0,1))
        rbox(m,(x,y+1.4,-4.03),(1.4,1.2,.05),.01,(.05,.07,.085),16,None,1)
rbox(m,(0,14.9,0),(30.4,.5,8.6),.04,CO,8);cyl(m,(8,15,0),(8,17.6,0),1.3,(.62,.64,.62),0,24,.1);sgn(m,'v15',(-15.03,9,0),1.4,5.6,(-1,0,0));sgn(m,'v15',(15.03,9,0),1.4,5.6,(1,0,0))
# ---- thatched farmhouse
m=nd('minka');body(m,12,7,2.6,PL,8);[rbox(m,(x,1.35,z),(.18,2.7,.18),.02,WDD,12,None,1) for x in np.linspace(-6,6,7) for z in(-3.52,3.52)];shoji(m,(-3,1.3,3.56),3.7,1.9,(0,0,1),5);shoji(m,(1,1.3,3.56),3.7,1.9,(0,0,1),5);rbox(m,(4.6,1.25,3.58),(2.0,2.2,.08),.01,WDD,12);rbox(m,(-1,.38,4.15),(8.2,.12,1.1),.02,WD,12)
def thatch(m,w,d,y,rise,ov):
    for s in(1,-1):
        G=[];us=np.linspace(0,1,8)
        for u in us: G.append([((d/2+ov)*v,y+rise*(1-u)**.92+.10*math.sin(v*9+u*5)*.4,s*(u*(w/2+ov))) for v in np.linspace(-1,1,15)])
        loft(m,A(G),(.24,.18,.095),26,two=True);G2=A(G)-A([0,.55,0]);loft(m,G2,(.13,.095,.05),26,two=True);loft(m,A([G[-1],G2[-1]]),(.30,.23,.12),26,two=True)
    for s in(1,-1): ext(m,[(-(w/2),y-.1),((w/2),y-.1),(0,y+rise-.5)],(s*(d/2),0,0),(0,0,1),(0,1,0),(s,0,0),.2,.01,(.36,.26,.14),12,1);[loft(m,A([[(s*(d/2+ov),y+rise*(1-u)**.92-q*.55,k*u*(w/2+ov)) for u in np.linspace(0,1,8)] for q in(0,1)]),(.30,.23,.12),26,two=True) for k in(1,-1)]
    pipe(m,[(-(d/2+ov),y+rise+.05,0),(d/2+ov,y+rise+.05,0)],.30,(.17,.13,.07),26,10);[ (rbox(m,(x,y+rise+.15,0),(.14,.14,1.9),.03,WDD,12,rx(.0)),[rbox(m,(x,y+rise-.25,k*.55),(.12,1.3,.12),.03,WDD,12,rx(-k*.75),1) for k in(1,-1)]) for x in np.linspace(-d/2,d/2,7)]
thatch(m,7,12,2.6,4.6,.9);[lump(m,(-4.8+k*.8,.35,4.9),(.4,.4,.4),(.07,.12,.03),k,8) for k in range(3)]
# ---- pole with transformer, arms and lamp. wires start at the ends of its arms
m=nd('jpole');cyl(m,(0,-.3,0),(0,10.5,0),.19,(.44,.43,.41),8,14,r2=.13);[cyl(m,(0,.3+k*.3,0),(0,.45+k*.3,0),.195,YE if k%2 else DK,0,14) for k in range(6)]
for y,w in((9.9,1.9),(9.1,1.5)): rbox(m,(0,y,0),(w,.10,.10),.01,ST,1);[ (cyl(m,(x,y+.05,0),(x,y+.28,0),.035,(.75,.74,.70),0,8),cyl(m,(x,y+.12,0),(x,y+.18,0),.075,(.75,.74,.70),0,10)) for x in(-w/2+.1,0.35,w/2-.1)]
cyl(m,(.42,7.0,0),(.42,8.1,0),.30,(.46,.48,.47),0,20,.05);rbox(m,(.25,7.5,0),(.2,.1,.5),.02,ST,1);[rbox(m,(.42+.31*math.cos(a),7.55,.31*math.sin(a)),(.05,.8,.02),.005,(.40,.42,.41),0,ry(-a),1) for a in np.linspace(0,2*pi,13)[:-1]];pipe(m,[(0,6.3,0),(-.5,6.55,0),(-1.3,6.5,0)],.03,ST,1,7);rbox(m,(-1.5,6.45,0),(.7,.10,.20),.03,ST,0);rbox(m,(-1.5,6.39,0),(.55,.03,.14),.01,(1,.92,.78),4);[cyl(m,(-.02,2+k*.45,(.2 if k%2 else -.2)),(-.02,2+k*.45,(.36 if k%2 else -.36)),.012,ST,1,5) for k in range(11)];rbox(m,(0,2.6,.2),(.26,.8,.02),.004,WH,0);sgn(m,'v15',(0,2.6,.215),.2,.78,(0,0,1))
m=nd('vend')
for i in range(4): rbox(m,(-1.6+i*1.06,.95,0),(1.0,1.86,.74),.04,[(.65,.03,.025),(.78,.78,.76),(.03,.10,.42),(.80,.52,.02)][i],0,None,2);sgn(m,'vm%d'%i,(-1.6+i*1.06,.97,.376),.96,1.8,(0,0,1))
rbox(m,(2.55,.5,0),(.5,1.0,.5),.05,(.2,.45,.25),0);rbox(m,(0,.03,.0),(5.2,.1,1.2),.02,CO,8)
m=nd('postbox');rbox(m,(0,.95,0),(.46,.72,.40),.06,(.62,.03,.025),0,None,3);cyl(m,(0,0,0),(0,.62,0),.06,(.62,.03,.025),0,12);rbox(m,(0,1.12,.205),(.34,.05,.02),.005,DK,3);rbox(m,(0,.80,.205),(.28,.24,.01),.004,WH,0)
# little van, square and tall
m=nd('kei');col=(.72,.73,.72);ext(m,[(-1.65,.32),(1.62,.32),(1.66,.95),(1.35,1.18),(1.05,1.80),(-1.60,1.84),(-1.68,1.0)],(0,0,0),(0,0,-1),(0,1,0),(1,0,0),1.44,.09,col,0,3)
for s in(1,-1):
    ext(m,[(-1.45,1.10),(-.55,1.10),(-.55,1.68),(-1.45,1.68)],(s*.725,0,0),(0,0,-1),(0,1,0),(s,0,0),.02,.005,(.03,.05,.055),2,1);ext(m,[(-.45,1.10),(1.15,1.12),(.92,1.68),(-.45,1.68)],(s*.725,0,0),(0,0,-1),(0,1,0),(s,0,0),.02,.005,(.03,.05,.055),2,1)
    for z in(1.05,-1.12): x=s*.63;lathe(m,[(-.09,.18),(-.09,.26),(-.05,.285),(.05,.285),(.09,.26),(.09,.18)],(x,.285,z),(1,0,0),DK,3,22);lathe(m,[(-.07,1e-3),(-.07,.18),(.07,.18),(.07,1e-3)],(x,.285,z),(1,0,0),AL,1,20)
    rbox(m,(s*.52,.78,-1.66),(.24,.16,.05),.03,(1,.97,.88),4);rbox(m,(s*.60,1.0,1.69),(.12,.30,.04),.02,(.7,.03,.02),4);rbox(m,(s*.82,1.22,-1.05),(.14,.18,.07),.03,DK,0)
M=rx(-.42);rbox(m,(0,1.50,-1.22),(1.26,.62,.02),.02,(.03,.05,.055),2,rx(.45),1);rbox(m,(0,1.45,1.665),(1.2,.45,.02),.02,(.03,.05,.055),2);rbox(m,(0,.42,-1.68),(1.38,.2,.08),.03,DK,0);rbox(m,(0,.52,-1.72),(.33,.165,.012),.004,(.85,.75,.08),0)
# ---- level crossing, yellow and black
m=nd('fumi');cyl(m,(0,0,0),(0,3.9,0),.07,YE,0,16);[cyl(m,(0,.3+k*.6,0),(0,.6+k*.6,0),.074,DK,0,16) for k in range(6)]
for a in(.62,-.62): rbox(m,(0,3.55,.08),(1.35,.17,.02),.006,YE,0,rz(a));[rbox(m,A([0,3.55,.092])+rz(a)@A([q,0,0]),(.17,.172,.004),.002,DK,0,rz(a),1) for q in(-.48,-.0,.48)]
rbox(m,(0,2.75,.05),(1.0,.44,.06),.12,DK,0,None,4)
for i,x in enumerate((-.30,.30)): cyl(m,(x,2.75,.08),(x,2.75,.115),.15,(1,1,1),18 if i else 17,24,.012);loft(m,A([[(x+.17*math.cos(a),2.75+.17*math.sin(a),z) for a in np.linspace(-.2,pi+.2,14)] for z in(.08,.36)]),DK,0,two=True)
rbox(m,(0,2.15,.06),(.70,.26,.05),.02,DK,0);[rbox(m,(q*.17,2.15,.09),(.24,.14,.01),.004,(1,.25,.05),17) for q in(1,-1)];rbox(m,(0,.85,-.40),(.40,1.1,.42),.04,YE,0);[rbox(m,(0,.45+k*.26,-.40),(.41,.10,.43),.02,DK,0) for k in range(4)];lathe(m,[(0,.16),(.10,.15),(.18,.06),(.19,1e-3)],(0,3.9,0),(0,1,0),ST,0,20)
m=nd('fumiarm');rbox(m,(-.4,0,0),(.7,.30,.12),.04,DK,0);[rbox(m,(.35+k*.7,0,0),(.70,.09,.05),.012,DK if k%2 else YE,0,None,2) for k in range(9)];[surf(m,[[(1.2+k*1.6+w,-.05-.8*t,.0) for w in(-.05,.05)] for t in(0,1)],(.8,.6,.05),0) for k in range(4)]
# ---- shrine things
def torii(k,w,h,r,col,plaque=True):
    m=nd(k)
    for s in(1,-1): pipe(m,[(s*w*.545,-.2,0),(s*w*.5,h*.98,0)],[r,r*.92],col,0,20);lathe(m,[(-.2,r*1.5),(.22*h/5,r*1.5),(.26*h/5,r*1.25)],(s*w*.545,0,0),(0,1,0),DK,0,22)
    G=[];
    for t in np.linspace(-1,1,17): x=t*w*.80;y=h+h*.055*abs(t)**2.4;G.append([(x,y,-r*1.15),(x,y,r*1.15),(x+t*.10*r,y+r*1.7,r*1.45),(x+t*.10*r,y+r*1.7,-r*1.45)])
    loft(m,A(G),col,0,True,two=True);G2=A(G);G2[...,1]+=r*1.7;G2[:,0:2]=A(G)[:,[3,2]];G2[:,2:,1]=A(G)[:,2:,1]+r*.55;G2[:,2:]=np.stack([A(G)[:,2]+[0,r*.55,r*.25],A(G)[:,3]+[0,r*.55,-r*.25]],1);loft(m,G2,(.05,.045,.045),0,True,two=True)
    rbox(m,(0,h*.80,0),(w*1.26,r*1.6,r*.95),.02,col,0);rbox(m,(0,h*.90,0),(r*1.7,h*.16,r*.8),.02,col,0)
    if plaque: rbox(m,(0,h*.90,r*.75),(r*2.6,h*.17,.06),.02,(.05,.04,.03),0);sgn(m,'v15',(0,h*.90,r*.75+.036),r*1.7,h*.145,(0,0,1))
torii('torii',5.4,6.2,.30,VM);torii('torii_s',2.3,2.9,.13,VM,False);torii('torii_w',13,15,.85,VM)
m=nd('jlantern');lathe(m,[(0,.42),(.18,.42),(.24,.30),(.34,.16),(1.05,.13),(1.15,.24),(1.28,.34),(1.34,.34)],(0,0,0),(0,1,0),(.42,.42,.38),8,8);rbox(m,(0,1.53,0),(.40,.38,.40),.02,(1,.72,.36),4);[rbox(m,(a*.19,1.53,b*.19),(.10,.40,.10),.01,(.42,.42,.38),8) for a in(1,-1) for b in(1,-1)]
b=Mesh();sqroof(b,.48,1.72,.28,.08,.10,(.40,.40,.36),9.);m.put(b);lathe(m,[(0,.10),(.10,.12),(.2,.06),(.26,1e-3)],(0,1.98,0),(0,1,0),(.42,.42,.38),8,12)
def hall(k,w,d,h,rise,col):
    m=nd(k);rbox(m,(0,.5,0),(w+2.4,1.0,d+2.4),.05,(.44,.43,.39),8);[rbox(m,(0,.15+.17*i,d/2+2.6-.32*i),(w*.5,.18,.5),.02,(.44,.43,.39),8,None,1) for i in range(5)];rbox(m,(0,1.12,0),(w+1.4,.22,d+1.4),.03,WD,12)
    [cyl(m,(x,1.2,z),(x,1.2+h,z),.17,col,0,16) for x in np.linspace(-w/2,w/2,5) for z in(-d/2,d/2)];[cyl(m,(x,1.2,0),(x,1.2+h,0),.17,col,0,16) for x in(-w/2,w/2)];body(m,w-.2,d-.2,1.2+h,PL,8,y0=1.2);[shoji(m,(x,1.2+h*.42,d/2-.06),w/4-.4,h*.78,(0,0,1),4) for x in(np.linspace(-w/2,w/2,5)[:-1]+w/8)];rbox(m,(0,1.2+h*.93,0),(w+.3,.30,d+.3),.03,col,0)
    pipe(m,[(x,1.95,d/2+.62) for x in(-w/2-.5,-w*.26)],.04,col,0,8);pipe(m,[(x,1.95,d/2+.62) for x in(w*.26,w/2+.5)],.04,col,0,8)
    sqroof(m,w/2+1.9,1.2+h+.25,rise*.55,w/2-1.2,.55,KW2,hd=d/2+1.9);b=Mesh();gable(b,2*(d/2-1.2)+1.6,2*(w/2-1.2)+.4,1.2+h+.25+rise*.50,rise*.62,.5,KW2,lift=.3);m.put(b,ry(pi/2));[ext(m,[(-(d/2-1.2)*.95,1.2+h+.25+rise*.5),((d/2-1.2)*.95,1.2+h+.25+rise*.5),(0,1.2+h+.25+rise*1.05)],(s*(w/2-1.1),0,0),(0,0,1),(0,1,0),(s,0,0),.15,.01,PL,8,1) for s in(1,-1)]
    pipe(m,[(0,1.2+h*.92,d/2+.9),(0,2.4,d/2+.9)],.035,(.7,.55,.3),0,6);lathe(m,[(0,.16),(.10,.18),(.2,.12),(.24,.04)],(0,1.2+h*.9,d/2+.9),(0,1,0),(.7,.5,.1),7,16);rbox(m,(0,1.75,d/2+1.0),(1.6,.7,.7),.03,WD,12)
    return m
hall('shrine',9,7,3.4,4.6,VM);hall('temple',15,11,4.6,6.4,(.20,.10,.05))
m=nd('pagoda');rbox(m,(0,.6,0),(9.5,1.2,9.5),.05,(.44,.43,.39),8);y=1.2
for f in range(5):
    w=6.6-f*.72;h=2.7-f*.12;[rbox(m,(a*w/2,y+h/2,b*w/2),(.28,h,.28),.02,VM,0) for a in(-1,-.33,.33,1) for b in(-1,1)];[rbox(m,(b*w/2,y+h/2,a*w/2),(.28,h,.28),.02,VM,0) for a in(-.33,.33) for b in(-1,1)];body(m,w-.1,w-.1,y+h,PL,8,y0=y)
    for k in range(4): M=ry(k*pi/2);rbox(m,M@A([0,y+h*.45,w/2]),(w*.28,h*.74,.08),.01,(.10,.16,.09),0,M,1);rbox(m,M@A([0,y+h-.18,w/2+.1]),(w+.5,.30,.35),.02,VM,0,M,1);[rbox(m,M@A([x,y+h+.05,w/2+.35]),(.30,.22,.75),.02,VM,0,M,1) for x in np.linspace(-w/2,w/2,5)];pipe(m,[M@A([x,y+.85,w/2+.75]) for x in(-w/2-.75,w/2+.75)],.05,VM,0,6);[cyl(m,M@A([x,y+.05,w/2+.75]),M@A([x,y+.85,w/2+.75]),.035,VM,0,5) for x in np.linspace(-w/2-.75,w/2+.75,7)]
    rbox(m,(0,y+.04,0),(w+1.7,.10,w+1.7),.02,VM,0);sqroof(m,w/2+2.35,y+h+.12,1.45 if f<4 else 2.5,w/2-.6 if f<4 else .25,.55,KW2,.40);y+=h+1.15
top=y+1.2;cyl(m,(0,top,0),(0,top+8,0),.09,(.45,.33,.10),1,12);[lathe(m,[(-.05,.25),(-.05,.62-.035*k),(.05,.62-.035*k),(.05,.25)],(0,top+1.2+k*.55,0),(0,1,0),(.45,.33,.10),1,22) for k in range(9)];lathe(m,[(0,.6),(.3,.75),(.5,.4),(.6,.1)],(0,top,0),(0,1,0),(.45,.33,.10),1,22);ell(m,(0,top+8.1,0),(.22,.3,.22),(.6,.45,.12),7,0,12) if 0 else lathe(m,[(-.2,1e-3),(0,.22),(.25,.12),(.45,1e-3)],(0,top+8,0),(0,1,0),(.6,.45,.12),7,14)
# castle keep on a curved stone base
m=nd('castle');hw=lambda t:14+7.5*(1-t)**1.7;ys=np.linspace(0,1,9);ring=lambda r:[(r*a,0,r*b) for a,b in [(-1,-1),(-.5,-1),(0,-1),(.5,-1),(1,-1),(1,-.5),(1,0),(1,.5),(1,1),(.5,1),(0,1),(-.5,1),(-1,1),(-1,.5),(-1,0),(-1,-.5)]];loft(m,A([[(x,-3+t*14,z) for x,_,z in ring(hw(t))] for t in ys]),(.40,.39,.35),27,True,flip=True,two=False);cap(m,A([(x,11,z) for x,_,z in ring(14)]),(.42,.40,.36),8,(0,1,0));y=11
for f,(w,d,h) in enumerate(((23,20,5.2),(18.5,16,4.6),(13.5,11.5,4.2),(9,7.6,4.0))):
    body(m,w,d,y+h,(.80,.80,.76),0,y0=y);rbox(m,(0,y+.6,0),(w+.1,1.2,d+.1),.02,(.05,.045,.04),12,None,1)
    for s in(1,-1):
        [rbox(m,(x,y+h*.55,s*(d/2+.03)),(1.1,1.3,.08),.01,(.06,.06,.06),16,None,1) for x in np.arange(-w/2+1.8,w/2-1,2.6)];[rbox(m,(s*(w/2+.03),y+h*.55,z),(.08,1.3,1.1),.01,(.06,.06,.06),16,None,1) for z in np.arange(-d/2+1.8,d/2-1,2.6)]
    nx=((18.5,16),(13.5,11.5),(9,7.6),(3.4,2.4))[f];sqroof(m,w/2+1.9,y+h,2.3 if f<3 else 1.8,nx[0]/2-.2 if f<3 else w/2-1.4,.7,KW,.5,hd=d/2+1.9)
    if f in(0,1): 
        for s in(1,-1): b=Mesh();gable(b,6.4-f,3.4,0,2.5-.3*f,.4,KW,lift=.3,rib=.45);tri(b,6.0-f,2.2,0,1.75,(.80,.80,.76),0);m.put(b,ry(0 if s>0 else pi),(0,y+h+.7,s*(d/2+.2)))
    y+=h+(1.9 if f<3 else 1.5)
b=Mesh();gable(b,6.2,7.4,y-.1,2.6,.6,KW,lift=.5);tri(b,5.4,2.3,y-.1,3.6,(.80,.80,.76),0);m.put(b,ry(pi/2));[ (pipe(m,[(s*4.2,y+2.6,0),(s*4.0,y+3.4,0),(s*3.5,y+3.9,0),(s*3.6,y+4.5,0)],[.35,.32,.22,.05],(.70,.50,.10),7,10)) for s in(1,-1)]
# red arched bridge 14 m
m=nd('redbridge');Bx=lambda x:2.0*(1-(x/7)**2);xs=np.linspace(-7,7,29)
for s in(1,-1):
    loft(m,A([[(x,Bx(x)-.45,s*1.35-.12),(x,Bx(x)-.45,s*1.35+.12),(x,Bx(x),s*1.35+.12),(x,Bx(x),s*1.35-.12)] for x in xs]),VM,0,True,two=True)
    for y,r in((1.05,.07),(.62,.045)): pipe(m,[(x,Bx(x)+y,s*1.35) for x in xs],r,VM,0,8)
    for x in np.linspace(-6.7,6.7,9): rbox(m,(x,Bx(x)+.55,s*1.35),(.16,1.35,.16),.02,VM,0);lathe(m,[(0,.11),(.06,.13),(.16,.10),(.26,.02)],(x,Bx(x)+1.22,s*1.35),(0,1,0),(.55,.42,.12),7,12)
    for x in(-3.4,3.4): cyl(m,(x,-2.6,s*1.1),(x,Bx(x)-.3,s*1.1),.15,VM,0,12)
for x in np.linspace(-6.9,6.9,46): rbox(m,(x,Bx(x)+.03,0),(.27,.07,2.7),.01,(.42,.25,.12),12,rz(math.atan(-4*x/49)),1)
# koinobori mast
m=nd('koi');cyl(m,(0,0,0),(0,9.4,0),.07,(.7,.7,.68),0,10);lathe(m,[(-.2,.05),(0,.24),(.2,.05)],(0,9.5,0),(0,1,0),(.7,.5,.1),7,14)
for i,(y,L) in enumerate(((8.6,3.6),(7.5,3.0),(6.5,2.5),(5.7,2.0))):
    a,bb,e,f=UV['k%d'%i];G=[];U_=[]
    for t in np.linspace(0,1,12):
        r=L*.115*(1-.55*t**2)*(1 if t<.98 else .7);G.append([(.25+L*t,y-.10*L*t*t+.09*L*math.sin(t*6+i)*t,0)+A([0,r*math.cos(q),r*.8*math.sin(q)]) for q in np.linspace(0,2*pi,13)]);U_.append([(a+(e-a)*t,bb+(f-bb)*abs(1-(k/6))) for k in range(13)])
    loft(m,A(G),(1,1,1),22,uv=A(U_),two=True);p=A(G[-1]).mean(0);[surf(m,[[p+[0,s*.05,0],p+[0,s*.20,0]],[p+[L*.16,s*.06,0],p+[L*.16,s*.34*L*.3,0]]],[(.12,.13,.15),(.6,.1,.07),(.06,.22,.55),(.1,.4,.18)][i],0) for s in(1,-1)]
# ---- plants. sakura: spreading dark trunk, clouds of blossom
def sakura(k,H,W,seed,nn):
    m=nd(k);R=np.random.RandomState(seed);tr=(.075,.052,.045);fk=A([.1,H*.30,0]);pipe(m,[(0,-.3,0),(.12,H*.12,.05),fk],[.34,.27,.22],tr,12,10)
    for i in range(nn):
        a=i*2.4+R.rand()*.5;rad=W*math.sqrt((i+.4)/nn);h=H*(.60+.33*math.sqrt(max(0,1-(rad/W)**2))+.07*R.normal());c=A([rad*math.cos(a),h,rad*math.sin(a)]);mid=fk*.45+c*.55+[0,-.4,0]
        if i%3==0: pipe(m,[fk,mid,c],[.14,.08,.025],tr,12,5)
        s=W*(.19+.09*R.rand());k_=.86+.24*R.rand();lump(m,c,(s*1.2,s*.80,s*1.2),(.90*k_,.52*k_,.61*k_),seed*41+i,10,1.,24)
sakura('sakura',7.2,4.3,3,34);sakura('sakura2',6.0,3.5,9,26)
m=nd('matsu');pipe(m,[(0,-.2,0),(.5,1.6,.1),(.1,3.2,.3),(.8,5.0,0)],[.26,.20,.15,.08],(.16,.09,.055),12,9)
for i,(x,y,z,s) in enumerate(((.9,5.4,0,1.5),(-1.4,3.9,.6,1.4),(1.9,3.7,-.7,1.2),(-.4,4.7,-1.2,1.2),(.2,4.5,1.5,1.1),(-1.9,2.9,-.5,.9))): lump(m,(x,y,z),(s,s*.36,s),(.030,.075,.028),200+i,14,1.);pipe(m,[(.3,y*.75,.1),(x*.7,y-.35,z*.7),(x,y-.1,z)],[.09,.06,.03],(.16,.09,.055),12,6)
RL.tree('sugi',19,2.6,(.022,.055,.026),14,'con');N['sugi']=RL.N.pop('sugi')
m=nd('bamboo');R=np.random.RandomState(8)
for i in range(16):
    x,z=R.uniform(-1.9,1.9,2);H=R.uniform(8,12);b=R.uniform(-1.6,1.6,2);pp=[(x+b[0]*t**2.4,H*t,z+b[1]*t**2.4) for t in np.linspace(0,1,7)];pipe(m,pp,[.06,.058,.054,.048,.04,.028,.01],(.16,.27,.06),0,7,caps=False)
    for t in(.55,.68,.80,.90,.98): p=A([x+b[0]*t**2.4,H*t,z+b[1]*t**2.4]);lump(m,p+R.normal(size=3)*[.35,.1,.35],(.85,.42,.85),(.10,.19,.035),i*9+int(t*10),8,1.)
m=nd('tea') # clipped tea hedge, 6 m of three rows
for q in(-1.9,0,1.9): G=[[(q+.78*math.cos(a)*(1+.05*math.sin(z*5+a*3)),max(0,.86*math.sin(a)**.7 if math.sin(a)>0 else 0)*(1+.04*math.sin(z*7)),z) for a in np.linspace(0,pi,11)] for z in np.linspace(-3,3,13)];loft(m,A(G),(.055,.115,.022),5,two=True)
m=nd('rice');R=np.random.RandomState(2) # 4 m patch of seedlings in water
for i in range(7):
    for j in range(9):
        x,z=-1.75+i*.58+R.normal()*.03,-1.8+j*.45+R.normal()*.03
        for q in range(4): a=R.rand()*6.28;v=A([math.cos(a),0,math.sin(a)]);u=A([-v[2],0,v[0]])*.022;h=R.uniform(.28,.42);p=A([x,0,z]);m.add([p-u,p+u,p+[0,h,0]+v*.10],np.tile([0,1.,0],(3,1)),[[0,1,2]],tuple(A((.13,.27,.045))*R.uniform(.8,1.3)),5)
m=nd('scare');cyl(m,(0,0,0),(0,1.9,0),.03,WD,12,8);cyl(m,(-.75,1.4,0),(.75,1.4,0),.025,WD,12,8);ext(m,[(-.35,.7),(.35,.7),(.28,1.5),(.72,1.5),(.72,1.28),(.78,1.5),(.3,1.62),(-.3,1.62),(-.78,1.5),(-.72,1.28),(-.28,1.5)][:3]+[(-.28,1.5)],(0,0,0),(1,0,0),(0,1,0),(0,0,1),.16,.03,(.12,.20,.42),0);[rbox(m,(s*.52,1.42,0),(.5,.22,.16),.05,(.12,.20,.42),0) for s in(1,-1)];ell(m,(0,1.86,0),(.17,.19,.17),(.72,.62,.45),0,14);lathe(m,[(0,.42),(.05,.36),(.22,.10),(.26,1e-3)],(0,1.95,0),(0,1,0),(.62,.46,.17),0,24)
# ---- station: wooden building beyond the platform, name board, canopy
m=nd('jsta');b=Mesh();body(b,7,16,3.6,PL,8);body(b,7.06,16.06,1.3,(.24,.14,.075),12);gable(b,7,16,3.6,2.3,1.2,KW);tri(b,7,2.2,3.5,7.95,PL,8);[ (rbox(b,(3.55,1.75,z),(.10,2.0,1.9),.01,(1,.80,.50),4,None,1),[rbox(b,(3.62,1.75,z+q),(.06,2.0,.05),.01,WDD,0,None,1) for q in(-.95,-.32,.32,.95)],rbox(b,(3.62,1.2,z),(.06,.05,1.9),.01,WDD,0,None,1)) for z in(-5.8,-3,3,5.8)]
rbox(b,(3.56,1.35,0),(.08,2.6,2.6),.01,(1,.84,.56),4);b2=Mesh();gable(b2,3.6,2.6,3.0,1.0,.3,KW);b.put(b2,ry(pi/2),(4.6,0,0));[rbox(b,(5.8,1.5,z),(.18,3.0,.18),.02,WDD,12) for z in(-1.7,1.7)];board(b,'h11',(5.95,3.05,0),2.6,.62,(1,0,0),.08);rbox(b,(3.64,3.0,-4.4),(.10,.8,.8),.02,DK,0);sgn(b,'clock',(3.70,3.0,-4.4),.72,.72,(1,0,0));[ (board(b,'p%d'%k,(3.66,1.7,-7.2+q),.8,.8,(1,0,0),.03)) for k,q in((3,0),(1,14.4))];m.put(b,np.eye(3),(-11.8,RL.PH,0))
m=nd('jname');[rbox(m,(x,1.35,0),(.07,2.7,.07),.015,ST,0) for x in(-1.55,1.55)];rbox(m,(0,2.05,0),(3.3,.92,.10),.03,WH,0);sgn(m,'st0',(0,2.05,.054),3.2,.80,(0,0,1));sgn(m,'st1',(0,2.05,-.054),3.2,.80,(0,0,-1))
# lattice tower, orange and white
m=nd('jtower');hs=[(0,32),(30,17),(62,9.5),(100,5.2),(140,2.6),(190,1.1)];Oc=(.75,.16,.03)
rad=lambda y:float(np.interp(y,[a for a,_ in hs],[b for _,b in hs]));ys=[0,10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190]
for i in range(19):
    a,b=rad(ys[i]),rad(ys[i+1]);c=Oc if (i//3)%2==0 else WH;c0=[(a,a),(-a,a),(-a,-a),(a,-a)];c1=[(b,b),(-b,b),(-b,-b),(b,-b)];t=.5 if i<6 else .3
    for q in range(4):
        P0,P1=A([c0[q][0],ys[i],c0[q][1]]),A([c1[q][0],ys[i+1],c1[q][1]]);Q0,Q1=A([c0[(q+1)%4][0],ys[i],c0[(q+1)%4][1]]),A([c1[(q+1)%4][0],ys[i+1],c1[(q+1)%4][1]]);cyl(m,P0,P1,t,c,0,6);cyl(m,P1,Q1,t*.6,c,0,4)
        if i: cyl(m,P0,Q1,t*.45,c,0,4);cyl(m,Q0,P1,t*.45,c,0,4)
for y,w in((64,24),(126,9)): rbox(m,(0,y,0),(w,5,w),.4,WH,0);rbox(m,(0,y+.3,0),(w+.1,2.2,w+.1),.1,(1,.85,.55),16)
cyl(m,(0,190,0),(0,222,0),.5,Oc,0,8,r2=.1)
# ---- bullet train, 25 m cars, +-  nose towards -z
def secB(k): # k 0 full body .. 1 nose tip
    a=np.linspace(-.28*pi,pi*.5,22);P=[(1.68*abs(math.cos(t))**.55*np.sign(math.cos(t)),1.0+(2.62 if math.sin(t)>0 else 1.0)*abs(math.sin(t))**.72*np.sign(math.sin(t))) for t in a];P=A(P);return P
def bcar(k,nose):
    m=nd(k);S0=secB(0);H=12.45;zs=[(z,1,1,0) for z in(H,H-.05,5,0,-5)]
    if nose:
        for t in np.linspace(0,1,22): zs.append((-5-8.4*t,1-.82*t**2.3,1-.80*t**1.25,-.30*t**1.6))
    else: zs+=[(-H+.05,1,1,0),(-H,1,1,0)]
    WHB=(.80,.82,.83)
    for s in(1,-1):
        G=[];C_=[]
        for z,sx,sy,dy in zs: G.append([(s*x*sx,.42+(y-.42)*sy+dy*.0,z) for x,y in S0])
        loft(m,A(G),WHB,0,flip=s<0)
        G2=lambda y0,y1,o:A([[(s*((np.interp(y,S0[:,1],S0[:,0]))*sx+o),.42+(y-.42)*sy,z) for y in np.linspace(y0,y1,4)] for z,sx,sy,_ in(zs if nose else zs)])
        loft(m,G2(1.18,1.42,.008),(.02,.10,.40),0,flip=s<0);loft(m,G2(1.46,1.51,.008),(.75,.52,.05),0,flip=s<0)
        for i in range(18 if not nose else 12): z=H-1.9-i*1.18;rbox(m,(s*1.655,2.12,z),(.05,.56,.62),.06,(.02,.028,.034),2,rz(s*.10),2)
        for z in((H-.9,) if nose else (H-.75,-H+.75)): rbox(m,(s*1.672,1.95,z),(.03,1.9,.75),.03,(.74,.76,.77),0);rbox(m,(s*1.68,2.35,z),(.03,.6,.36),.05,(.02,.028,.034),2)
        rbox(m,(s*1.42,.50,0 if not nose else 2.5),(.06,.62,24.4 if not nose else 19),.02,(.30,.31,.33),0)
    if nose:
        G=[[(x,.42+(3.40-.42)*(1-.80*t**1.25)*(1-.10*(x/.95)**2)*.995+.02,-5-8.4*t) for x in np.linspace(-.95,.95,9)*(1-.5*t)] for t in np.linspace(.20,.46,8)];loft(m,A(G),(.02,.027,.033),2,two=True)
        for s in(1,-1): ell(m,(s*.62,1.14,-11.5),(.24,.09,.75),(1,.97,.88),4,14,rx(-.22))
        rbox(m,(0,.36,-11.6),(1.6,.3,2.4),.1,(.12,.12,.13),0)
    rbox(m,(0,.62,0 if not nose else 2.0),(2.7,.42,24 if not nose else 18),.05,(.10,.10,.11),0)
    for z in(9.3,-9.3 if not nose else -4.4):
        for q in(-1.2,1.2): [lathe(m,[(-.06,1e-3),(-.06,.43),(.06,.43),(.06,1e-3)],(s*.72,.43,z+q),(1,0,0),(.35,.34,.33),1,20) for s in(1,-1)]
        rbox(m,(0,.55,z),(2.5,.30,3.4),.06,(.2,.2,.21),0)
    if not nose: rbox(m,(0,3.72,0),(1.5,.16,5),.07,(.7,.72,.73),0)
bcar('bnose',1);bcar('bmid',0)

# far town houses, a few dozen triangles each
for k,w,d,h,rs,col,rc in(('jlowA',8,8,5.6,2.,(.60,.57,.50),KW),('jlowB',9,7,3.2,2.2,(.48,.40,.30),(.13,.115,.11)),('jlowC',11,9,9.5,.4,(.58,.57,.54),(.40,.40,.39))):
    m=nd(k);[quad(m,P,n,col,0) for P,n in(([(-w/2,h,d/2),(w/2,h,d/2),(w/2,-1,d/2),(-w/2,-1,d/2)],(0,0,1)),([(w/2,h,-d/2),(-w/2,h,-d/2),(-w/2,-1,-d/2),(w/2,-1,-d/2)],(0,0,-1)),([(w/2,h,d/2),(w/2,h,-d/2),(w/2,-1,-d/2),(w/2,-1,d/2)],(1,0,0)),([(-w/2,h,-d/2),(-w/2,h,d/2),(-w/2,-1,d/2),(-w/2,-1,-d/2)],(-1,0,0)))]
    o=.7;a=A([0,rs,d/2+o]);[quad(m,[(-w/2-o,h+rs,0),(w/2+o,h+rs,0),(w/2+o,h-.25,s*(d/2+o)),(-w/2-o,h-.25,s*(d/2+o))],(0,.9,s*.4),rc,13) for s in(1,-1)];[m.add([(s*w/2,h,-d/2),(s*w/2,h,d/2),(s*w/2,h+rs-.1,0)],np.tile([s,0,0.],(3,1)),[[0,1,2]],col,0) for s in(1,-1)]
    for y in(([1.5,4.3] if h<6 else [1.5,4.4,7.3]) if h>4 else [1.5]):
        for s in(1,-1):
            for x in(-w*.25,w*.25): quad(m,[(x-.8*s,y+.6,s*(d/2+.03)),(x+.8*s,y+.6,s*(d/2+.03)),(x+.8*s,y-.6,s*(d/2+.03)),(x-.8*s,y-.6,s*(d/2+.03))],(0,0,s),(.05,.07,.085),16);z=x;quad(m,[(s*(w/2+.03),y+.6,z+.6*s),(s*(w/2+.03),y+.6,z-.6*s),(s*(w/2+.03),y-.6,z-.6*s),(s*(w/2+.03),y-.6,z+.6*s)],(s,0,0),(.05,.07,.085),16)

# rape blossom along the line, azalea hedge
m=nd('nano');R=np.random.RandomState(6)
for i in range(56):
    x,z=R.uniform(-1.6,1.6),R.uniform(-2,2);h=R.uniform(.5,.95);a=R.rand()*6.28;v=A([math.cos(a),0,math.sin(a)]);u=A([-v[2],0,v[0]]);p=A([x,-.05,z]);m.add([p-u*.045,p+u*.045,p+[0,h,0]+v*.06],np.tile([0,1.,0],(3,1)),[[0,1,2]],(.12,.24,.04),5)
    for q_ in range(5): b=a+q_*2.4;q=p+[0,h-.03*q_+.04,0]+A([math.cos(b),0,math.sin(b)])*(.02+.028*q_);w=A([-math.sin(b),0,math.cos(b)])*.042;c=(.86*R.uniform(.8,1.1),.66*R.uniform(.8,1.1),.02);m.add([q-w,q+w,q+[0,.075,0]+A([math.cos(b),0,math.sin(b)])*.03],np.tile([0,1.,0],(3,1)),[[0,1,2]],c,0)
m=nd('azalea')
for i in range(5): lump(m,(0,.42,-2+i),(.62,.62,.68),(.055,.10,.028),300+i,10,.8);[lump(m,(R.uniform(-.4,.4),.70+R.uniform(-.1,.1),-2+i+R.uniform(-.4,.4)),(.17,.12,.17),[(.75,.05,.28),(.85,.55,.65),(.80,.78,.76)][(i+j)%3],400+i*7+j,6,.8,24) for j in range(5)]

m=nd('pstone');rbox(m,(0,.2,0),(3.4,.4,3.4),.04,(.44,.43,.39),8);rbox(m,(0,.95,0),(2.0,1.2,2.0),.05,(.36,.36,.34),8);sgn(m,'h11',(0,.95,1.006),1.6,.45,(0,0,1));sgn(m,'h11',(1.006,.95,0),1.6,.45,(1,0,0))
