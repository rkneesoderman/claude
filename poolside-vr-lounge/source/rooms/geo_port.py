from geokit2 import *
# concourse: glass to the north (z=-8), shops to the south. 0 white panel 1 plaster 2 stone floor 3 fabric 4 ceiling metal 5 lamp 6 dark metal 7 yellow 8 teal 9 shop glow
X=45.;ZN,ZS=-8.,28.;SH=17.5;HW=6.9
arc_=lambda z:6.9+3.1*np.sin(np.pi*(z-ZN)/(ZS-ZN))**.8
sq=box(-2.2,-2.2,2.2,2.6);wk=[box(-36,9.2,-3,10.7),box(3,9.2,36,10.7),box(-36,11.5,-3,13.0),box(3,11.5,36,13.0)]
fl=box(-X,ZN,X,SH).difference(sq)
for w in wk: fl=fl.difference(w)
poly((0,0,0),UX,UZ,sq,2,(0,1,0),2.6)
for a in range(-3,3): poly((0,0,0),UX,UZ,fl.intersection(box(a*15,ZN,a*15+15,SH)),2,(0,1,0),1.)
for w in wk: # walkway belts and balustrades
    x0,z0,x1,z1=w.bounds;poly((0,.0,0),UX,UZ,w,6,(0,1,0),.8)
    for z in(z0-.09,z1+.09): bx((x0+x1)/2,.50,z,x1-x0,.72,.035,0,dens=.6,skip='y-');bx((x0+x1)/2,.07,z,x1-x0+.3,.14,.18,6,dens=.4,skip='y-')
# ceiling: triangle panels on a shallow vault, open joints to a dark void, light slots
Lx=2.8
zs=np.linspace(ZN,SH+.0,12);xs=np.arange(-X,X+.01,Lx*1.0)
def P3(x,z): return np.array([x,float(arc_(z)),z])
def panel(a,b,c,m):
    a,b,c=P3(*a),P3(*b),P3(*c);g=(a+b+c)/3;q=[g+(v-g)*.955 for v in(a,b,c)];U=q[1]-q[0];U/=np.linalg.norm(U);n=np.cross(U,q[2]-q[0]);n/=np.linalg.norm(n);n=n if n[1]<0 else -n;V=np.cross(n,U);poly(q[0],U,V,Polygon([((v-q[0])@U,(v-q[0])@V) for v in q]),m,tuple(n),.45)
for j in range(len(zs)-1):
    for i in range(len(xs)-1):
        o=Lx*.5 if j%2 else 0;x0,x1=xs[i]-o,xs[i]-o+Lx;z0,z1=zs[j],zs[j+1];xm=(x0+x1)/2
        if xm-Lx/2<-X-.1 or xm+Lx>X+.1: pass
        k=(i*7+j*13)%9
        panel((x0,z0),(x1,z0),(xm,z1),5 if (k==0 and 1<=j<=9) else 4);panel((xm,z1),(xm+Lx,z1),(x1,z0),5 if (k==4 and 1<=j<=9) else 4)
sweep([(-X-2,float(arc_(z))+.35,z) for z in np.linspace(ZN,SH,14)],(2*X+4,0,0),6,(0,0,5),True,.12)
# north glass wall: sill, mullions, transoms, raking struts
bx(0,.12,ZN,2*X,.24,.40,0,dens=.6,skip='y-');bx(0,HW-.15,ZN,2*X,.5,.5,0,dens=.4)
for x in np.arange(-44,44.1,2.75): bx(x,HW/2,ZN,.09,HW,.26,0,dens=.5,skip='y+y-')
for y in(1.9,4.3): bx(0,y,ZN,2*X,.07,.18,0,dens=.4)
# columns: tapered, with four branches up to the ceiling
for x in(-33,-22,-11,11,22,33):
    for z in(-3.2,15.2):
        revolve(x,z,[(.42,0),(.40,.12),(.30,.2),(.26,2.),(.24,4.2)],1,1.2,28)
        for a in range(4):
            t=a*pi/2+pi/4;ex,ez=x+2.3*math.cos(t),z+min(2.0,17.2-z if z>10 else 9)*math.sin(t);tube([(x+(ex-x)*k**1.5,4.1+(float(arc_(ez))-4.1)*k,z+(ez-z)*k**1.5) for k in np.linspace(0,1,8)],.09,1,.6,8)
# shops along the south: fascias, piers, floors, back walls
SHN=6;W_=2*X/SHN
for i in range(SHN):
    x0=-X+i*W_;x1=x0+W_;cx=(x0+x1)/2
    bx(x0,3.2,SH+.25,1.0,6.4,.9,0,dens=.7,skip='y-');bx(cx,5.35,SH+.1,W_-1.0,1.1,.5,[8,6,7,1,8,6][i],dens=.8);bx(cx,4.74,SH+.2,W_-1.0,.10,.7,6,dens=.4)
    poly((0,0,0),UX,UZ,box(x0+.5,SH,x1-.5,27),2,(0,1,0),.8);poly((0,4.6,0),UX,UZ,box(x0,SH,x1,27),1,(0,-1,0),.4);poly((0,0,27),UX,UY,box(x0,0,x1,4.7),[8,1,7,1,8,1][i],(0,0,-1),.6)
    for s,xx in((1,x0+.02),(-1,x1-.02)): poly((xx,0,0),UZ,UY,box(SH,0,27,4.7),1,(s,0,0),.5)
    for q in(-4.5,-1.5,1.5,4.5): poly((cx+q,4.58,0),UX,UZ,box(-.6,19,.6,25.6),5,(0,-1,0),.2)
bx(X,3.2,SH+.25,1.0,6.4,.9,0,dens=.7,skip='y-')
poly((0,0,SH+.36),UX,UY,box(-X,5.85,X,10.2),0,(0,0,-1),.35)
# ends: wide openings into a dim corridor
for s in(-1,1):
    w=box(ZN,0,SH+.4,10.2).difference(box(3.5,0,15.5,4.2).buffer(-.3).buffer(.3).union(box(3.5,0,15.5,1)));poly((s*X,0,0),UZ,UY,w,1,(-s,0,0),.45)
    ext(box(3.2,0,15.8,4.5).difference(box(3.5,-1,15.5,4.2)),(s*(X-.03),0,0),UZ,UY,(-s,0,0),.12,8,.5,back=False)
    a,b=sorted((s*X,s*(X+26)));poly((0,0,0),UX,UZ,box(a,3.5,b,15.5),2,(0,1,0),.3);poly((0,4.2,0),UX,UZ,box(a,3.5,b,15.5),4,(0,-1,0),.25);poly((s*(X+26),0,0),UZ,UY,box(3.5,0,15.5,4.2),6,(-s,0,0),.3)
    for z,n in((3.5,1),(15.5,-1)): poly((0,0,z),UX,UY,box(a,0,b,4.2),1,(0,0,n),.25)
    for q in range(3): poly((s*(X+5+q*8),4.18,0),UX,UZ,box(-.6,6,.6,13),5,(0,-1,0),.15)
# jet bridge doors either side of your seat
for x in(4.95,-39.05):
    ext(box(x-1.5,0,x+1.5,3.0),(0,0,ZN+.35),UX,UY,UZ,.30,0,.9);ext(box(x-1.0,.02,x+1.0,2.3),(0,0,ZN+.52),UX,UY,UZ,.05,6,.8,back=False);bx(x,2.68,ZN+.53,2.4,.42,.05,7,dens=.9)
# soft blockers so that furniture leaves contact shadows; never shipped
NF=len(patches);furniture();NSHIP=len(patches)
import json,os
if os.path.exists('/home/claude/fly/term_at.json'):
    BL=dict(bench=(2.5,.42,.62),planter=(1.7,.7,1.7),podium=(2.4,1.12,.75),kiosk=(.6,1.5,.5),vend=(1.0,1.9,.85),bins=(1.5,1.0,.5),table=(.8,.74,.8),stool=(.4,.7,.4),counter=(5.2,1.1,.8),rack=(1.6,1.6,.7),totem=(.9,2.2,.25),cart=(.7,.9,1.1),case=(.42,.62,.26),shelf=(3.6,2.3,.45),chair=(.5,.8,.5))
    for k,v in json.load(open('/home/claude/fly/term_at.json')).items():
        if k in BL:
            for p in v: w,h,d=BL[k];y=.30 if k=='bench' else 0.05;bx(p[0],y+(h-y)/2,p[1],w,h-y,d,1,p[2],.02,'')
