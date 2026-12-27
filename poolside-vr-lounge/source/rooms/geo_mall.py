from geokit2 import *
# 0 white tile/wall 1 white plastic 2 glossy floor 3 fabric 4 ceiling 5 lamp 6 roller shutter/dark 7 mustard rail 8 plants 9 warm shop light
FL=-1.0;H=4.7;X=9.5;ZF,ZB=-26.,7.;rng=np.random.default_rng(4)
pool=box(-3.1,-7.3,3.1,-2.7).buffer(-.6).buffer(.6,quad_segs=8);sq=box(-1.85,-1.85,1.85,2.3)
UPZ=-15.5;UY_=1.3  # raised level at the back
poly((0,0,0),UX,UZ,sq,2,(0,1,0),1.7);poly((0,0,0),UX,UZ,box(-X,UPZ,X,ZB).difference(pool).difference(sq),2,(0,1,0),.75)
poly((0,UY_,0),UX,UZ,box(-X,ZF,X,UPZ-1.8),2,(0,1,0),.5)
sweep([(x,FL,z) for x,z in list(pool.exterior.coords)[:-1]],(0,1.,0),0,(0,-.5,-5),True,.6,closed=True)
rim=pool.buffer(.28,quad_segs=8).difference(pool);ext(rim,(0,.10,0),UX,UZ,UY,.22,0,.9,back=False)
# steps up at the left, ramp with mustard rails at the right
n=8
for i in range(n): bx(-4.6,UY_*(i+1)/n/2,UPZ+.25-.25*i-.0,9.8,UY_*(i+1)/n,.25,0,dens=.6,skip='y-z-')
poly((0,0,UPZ-1.8+.01),UX,UY,box(-X,0,X,UY_),0,(0,0,1),.4)
R0,R1=(3.0,-9.6),(3.0,-17.3)
def slab(x0,x1,z0,y0,z1,y1,mat,d=.7):
    L=math.hypot(z1-z0,y1-y0);v=np.array([0,(y1-y0)/L,(z1-z0)/L]);nn=np.array([0,abs(z1-z0)/L,(y1-y0)/L]);poly((0,y0,z0),UX,v,box(x0,0,x1,L),mat,tuple(nn),d)
slab(3.0,5.6,-9.6,0,-17.3,UY_,2)
for x,s in((3.0,-1),(5.6,1)):
    poly((x,0,0),UZ,UY,Polygon([(-9.6,0),(-17.3,0),(-17.3,UY_+.45),(-9.6,.45)]),0,(s,0,0),.6);poly((x-s*.18,0,0),UZ,UY,Polygon([(-9.6,0),(-17.3,0),(-17.3,UY_+.45),(-9.6,.45)]),0,(-s,0,0),.5)
    slab(min(x,x-s*.18),max(x,x-s*.18),-9.6,.45,-17.3,UY_+.45,0,.6)
    xx=x-s*.09;tube([(xx,.45,-9.7),(xx,.86,-9.7),(xx,.95,-9.85),(xx,.95+.0,-10.2),(xx,UY_+.92,-17.0),(xx,UY_+.92,-17.5),(xx,UY_+.45,-17.6)],.055,7,.8,8)
    for k in range(5): z=-10.6-k*1.5;y=UY_*(z+9.6)/-7.7;tube([(xx,y+.42,z),(xx,y+.92,z)],.025,7,.5,6)
# triangular tiled planter with plants and a second one by the seat
def planter(pg,h):
    ext(pg.difference(pg.buffer(-.16)),(0,h/2,0),UX,UZ,UY,h,0,.8,back=False);poly((0,h-.10,0),UX,UZ,pg.buffer(-.15),6,(0,1,0),.3)
    c=pg.buffer(-.35);x0,z0,x1,z1=c.bounds;k=0
    while k<max(4,int(c.area*2.4)):
        x,z=rng.uniform(x0,x1),rng.uniform(z0,z1)
        if not c.contains(Point(x,z)): continue
        k+=1
        for j in range(8):
            a=j*2.4+rng.random();L=rng.uniform(.45,.95);w=.055;d=np.array([math.sin(a),0,math.cos(a)]);t=np.linspace(0,1,5);p=[np.array([x,h-.1,z])+d*L*.75*q+np.array([0,L*(1.25*q-.75*q*q),0]) for q in t];e=np.cross(d,[0,1,0])*w
            pp=np.array([q+e*s*math.sin(min(1,.25+tq)*pi*.93)*1. for q,tq in zip(p,t) for s in(-1,1)]);T=[]
            for i in range(4): m=2*i;T+=[[m,m+1,m+2],[m+1,m+3,m+2]]
            nrm=np.array([0,1.,0])*.8-d*.3;nrm/=np.linalg.norm(nrm);patches.append(dict(P=pp,N=np.tile(nrm,(10,1)),uv=np.array([[s*w,q*L] for q in t for s in(-1,1)]),T=np.array(T),mat=8,d=.5))
planter(Polygon([(-1.4,-10.6),(2.2,-10.6),(2.2,-13.6)]).buffer(.05,join_style=2),.55)
planter(box(-7.6,-6.6,-5.6,-3.0),.55);planter(box(6.6,.2,8.2,3.6),.55)
# mustard rail with a curl in front of the planter
tube([(-1.5,.55,-10.4),(-1.5,.95,-10.4),(-1.35,1.05,-10.4),(1.9,1.05,-10.4),(2.1,.95,-10.4),(2.1,.55,-10.4)],.045,7,.8,8)
# side walls: brick piers and closed shops
def front(s,z0,z1,kind):
    x=s*X;w=z1-z0;o=box(z0+.3,0,z1-.3,3.0);poly((x,0,0),UZ,UY,box(z0,0,z1,H).difference(o),0,(-s,0,0),.6)
    c=[(z0+.3,0),(z0+.3,3.),(z1-.3,3.),(z1-.3,0)];sweep([(x,b,a) for a,b in c],(s*.35,0,0),0,(x+s*.2,1.4,(z0+z1)/2),True,.4)
    poly((x+s*.35,0,0),UZ,UY,o,9 if kind==2 else 6,(-s,0,0),.4)
    if kind==2:
        for k in range(1,4): bx(x+s*.30,1.5,z0+.3+(w-.6)*k/4,.05,3.0,.05,6,dens=.3,skip='y-')
        bx(x+s*.28,1.05,(z0+z1)/2,.06,.06,w-.6,6,dens=.3)
    bx(x-s*.10,3.42,(z0+z1)/2,.18,.55,w-1.1,1 if kind else 6,dens=.5)
Zs=[-26,-20.5,-15.2,-9.9,-4.6,.9,7]
for s in(-1,1):
    for k in range(6): front(s,Zs[k],Zs[k+1],{(1,3):2,(-1,2):2,(-1,4):1,(1,1):1}.get((s,k),k%2))
    for z in Zs[1:-1]: bx(s*(X-.22),H/2,z,.46,H,.62,7 if False else 0,dens=.6,skip='y+y-')
poly((0,0,ZB),UX,UY,box(-X,0,X,H),0,(0,0,-1),.5)
o=box(-3.2,UY_,3.2,UY_+2.6);poly((0,0,ZF),UX,UY,box(-X,0,X,H).difference(o),0,(0,0,1),.5);poly((0,0,ZF-.5),UX,UY,o,9,(0,0,1),.3)
for k in range(5): bx(-3.2+k*1.6,UY_+1.3,ZF-.2,.07,2.6,.07,6,dens=.3,skip='y-y+')
# ceiling with square lamps; many are off
La=[];Ld=[]
for i,x in enumerate(np.arange(-8,8.1,2.0)):
    for j,z in enumerate(np.arange(-25,6.5,2.35)):
        (La if rng.random()<.30 and abs(x)<7.9 else Ld).append(box(x-.36,z-.36,x+.36,z+.36))
La=unary_union(La);Ld=unary_union(Ld)
poly((0,H,0),UX,UZ,box(-X,ZF,X,ZB).difference(La).difference(Ld),4,(0,-1,0),.5);poly((0,H+.05,0),UX,UZ,La.buffer(.03),5,(0,-1,0),.25);poly((0,H+.05,0),UX,UZ,Ld.buffer(.03),1,(0,-1,0),.25)
for x in(-4.4,6.9): 
    for z in(-8.6,-19.): revolve(x,z,[(.34,0),(.34,H)],0,.6,20)
# benches
for x,z,r in((-3.8,-8.9,0),(7.7,-7.2,pi/2)):
    bx(x,.43,z,1.7,.07,.5,7,r,.8);[bx(x+math.cos(r)*k,.2,z-math.sin(r)*k,.10,.4,.42,6,r,.5,'y-') for k in(-.6,.6)]
# fountain bowl
revolve(0,-5.0,[(.22,FL),(.18,-.2),(.16,.42),(.50,.62),(.86,.76),(.90,.80),(.80,.80),(.3,.70),(1e-3,.68)],0,1.,32)
NF=len(patches);furniture();NSHIP=len(patches)
