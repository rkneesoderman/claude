from geokit import *
# 0 blue tile 1 chrome/plastic 3 fabric 5 lamp 6 black
FL=-1.6;H=5.0
X0,X1,Z0,Z1=-20.,20.,-31.,5.   # outer shell
pool=unary_union([Point(1.6,-4.9).buffer(3.1,quad_segs=16),box(1.6,-8.0,12.0,-1.8).buffer(.01)])
pool=unary_union([box(-.2,-7.6,8.0,-2.9).buffer(1.0,quad_segs=10),box(3.4,-6.,8.0,3.0).buffer(1.0,quad_segs=10)]).buffer(1.1,quad_segs=10).buffer(-1.1,quad_segs=10).intersection(box(-30,-30,8.2,30)).simplify(.004)
sq=box(-1.85,-1.85,1.85,2.3).difference(pool)
floor=box(X0,Z0,X1,Z1).difference(pool).difference(sq)
poly((0,0,0),UX,UZ,sq,0,(0,1,0),1.7)
poly((0,0,0),UX,UZ,floor,0,(0,1,0),.62)
sweep([(x,FL,z) for x,z in list(pool.exterior.coords)[:-1]],(0,-FL-.0,0),0,(3,-.5,-4),True,.7,closed=True)
poly((0,H,0),UX,UZ,box(X0,Z0,X1,Z1),0,(0,-1,0),.5)
T=.9
def ell(c,r,h,n=22): return [(c+r*math.cos(t),h*math.sin(t)**.92) for t in np.linspace(pi,0,n)]
def arcade(axis,pos,a0,a1,cs,r=2.15,h=4.0,d=.6):
    """thick tiled wall with arches that spring from the floor. axis 'x': runs along x at z=pos"""
    U,Nn=(UX,UZ) if axis=='x' else (UZ,UX);w=box(a0,0,a1,H)
    for c in cs: w=w.difference(Polygon(ell(c,r,h)+[(c+r,-.1),(c-r,-.1)]))
    N_=np.array(Nn,float)
    for s in(-1,1): poly(N_*(pos+s*T/2),U,UY,w,0,tuple(N_*s),d)
    for c in cs:
        o=N_*(pos-T/2);sweep([o+np.array(U)*a+np.array([0,b,0]) for a,b in ell(c,r,h)],N_*T,0,tuple(N_*pos+np.array(U)*c+np.array([0,1.,0])),True,d)
    for a,s in((a0,-1),(a1,1)):
        if X0<a<X1 and Z0<a<Z1 or axis=='x' and X0<a<X1: poly(np.array(U)*a+N_*pos,Nn,UY,box(-T/2,0,T/2,H),0,tuple(np.array(U)*s),d)
XC=[-17.2,-11.6,-6.,-.4,5.2,10.8,16.4]  # bay centres, 5.6 m apart
for k,z in enumerate((-10.,-16.,-22.)): arcade('x',z,X0,X1,XC,d=(.8,.5,.35)[k])
for k,x in enumerate((-8.8,-14.4)): arcade('z',x,-9.55,Z1,[-6.6,-1.2,3.9 if 0 else 4.2-.0][:2],2.15,4.0,(.8,.45)[k])
arcade('z',8.7,-9.55,Z1,[-6.6,-1.2],2.15,4.,.8);arcade('z',14.3,-9.55,Z1,[-6.6,-1.2],2.15,4.,.4)
# shorter cross walls between the far arcades
for x in(-8.8,-3.2,2.4,8.): arcade('z',x,-15.55,-10.45,[-13.],1.75,3.5,.4)
for x in(-3.2,2.4): arcade('z',x,-21.55,-16.45,[-19.],1.75,3.5,.3)
for o,U,w,n in(((0,0,Z0),UX,(X0,X1),(0,0,1)),((X0,0,0),UZ,(Z0,Z1),(1,0,0)),((X1,0,0),UZ,(Z0,Z1),(-1,0,0))): poly(o,U,UY,box(w[0],0,w[1],H),6,n,.1)
poly((0,0,Z1),UX,UY,box(X0,0,X1,H),0,(0,0,-1),.5)
# lamps set flush in the ceiling behind the arches
for x,z,r in((-6.,-13.,.62),(5.2,-13.2,.62),(-.4,-19.,.7),(-11.6,-6.6,.62),(11.5,-6.6,.62),(-11.6,-19.,.5),(10.8,-19.,.5),(-11.4,-1.2,.45),(-3.6,2.6,.40),(-4.6,-5.6,.45),(11.5,-1.2,.45)): poly((0,H-.01,0),UX,UZ,Point(x,z).buffer(r,quad_segs=5),5,(0,-1,0),.2)
def ladder(x,z,dx,dz):
    d=np.array([dx,0,dz],float);w=np.array([-dz,0,dx],float)*.26;o=np.array([x,0,z],float)
    for s in(-1,1):
        a=np.linspace(pi,0,11);tube([o+w*s-d*.42]+[o+w*s-d*.12+d*.30*math.cos(q)+np.array([0,.55+.28*math.sin(q),0]) for q in a]+[o+w*s+d*.18+np.array([0,-.95,0])],.022,1,1.,8)
    for y in(-.3,-.6): c=o+d*.18;bx(c[0],y,c[2],.54 if dz else .1,.035,.54 if dx else .1,1,dens=.6)
ladder(-1.2,-5.4,1,0)
NF=len(patches);furniture();NSHIP=len(patches)
