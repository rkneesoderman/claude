import numpy as np, math, mapbox_earcut as ec
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
W=-0.18; F=-1.15; C=3.4
TILE,PLAS,FLOOR,FAB=0,1,2,3
patches=[]
def poly(o,U,V,shape,mat,n,d=1.):
    """planar patch; shape is shapely polygon in (u,v) metres; n = facing normal"""
    o,U,V=map(lambda a:np.array(a,float),(o,U,V))
    for g in (shape.geoms if hasattr(shape,'geoms') else [shape]):
        rings=[np.array(g.exterior.coords)[:-1]]+[np.array(i.coords)[:-1] for i in g.interiors]
        v=np.concatenate(rings); ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
        t=ec.triangulate_float64(v,ends).reshape(-1,3)
        P=o+v[:,:1]*U+v[:,1:]*V
        patches.append(dict(P=P,N=np.tile(np.array(n,float),(len(P),1)),uv=v,T=t,mat=mat,d=d))
def sweep(pts,E,mat,ref,inward,d=1.,smooth=True,closed=False,sub=1,v0=0.):
    p=np.array(pts,float);E=np.array(E,float)
    if closed: p=np.vstack([p,p[:1]])
    L=np.linalg.norm(E);seg=np.diff(p,axis=0);sl=np.linalg.norm(seg,axis=1);s=np.concatenate([[0],np.cumsum(sl)])
    fn=np.cross(seg,E);fn/=np.linalg.norm(fn,axis=1)[:,None]
    n=len(p);vn=np.zeros_like(p);vn[:-1]+=fn;vn[1:]+=fn
    if closed: vn[0]=vn[-1]=fn[0]+fn[-1]
    vn/=np.linalg.norm(vn,axis=1)[:,None]
    if ref is not None:
        m=n//2; r=np.array(ref,float)-(p[m]+E/2); s_=np.sign(vn[m]@r)*(1 if inward else -1)
        vn*=s_
    P=np.vstack([p,p+E]);N=np.vstack([vn,vn]);uv=np.vstack([np.c_[s,np.full(n,v0)],np.c_[s,np.full(n,v0+L)]])
    T=[]
    for i in range(n-1): T+=[[i,i+1,n+i],[i+1,n+i+1,n+i]]
    patches.append(dict(P=P,N=N,uv=uv,T=np.array(T),mat=mat,d=d))
def arc(cx,cy,r,a,b,n): return [(cx+r*math.cos(t),cy+r*math.sin(t)) for t in np.linspace(a,b,n)]
pi=math.pi
X0,X1,Z0,Z1,R=-8,6.5,-9,6,2.2
UX,UY,UZ=(1,0,0),(0,1,0),(0,0,1)
H=C-F
hall=(0,1,-1)
# corners
for cx,cz,a in ((X0+R,Z0+R,pi),(X1-R,Z0+R,1.5*pi),(X1-R,Z1-R,0),(X0+R,Z1-R,pi/2)):
    sweep([(x,F,z) for x,z in arc(cx,cz,R,a,a+pi/2,24)],(0,H,0),TILE,hall,True)
def archshape(cx,r,spring,n=36): return Polygon([(cx-r,F)]+[(cx-r,spring)]+arc(cx,spring,r,pi,0,n)+[(cx+r,F)])
# front wall + arcade
ax,ar,sp=-1.1,1.5,0.95
poly((0,0,Z0),UX,UY,box(X0+R,F,X1-R,C).difference(archshape(ax,ar,sp)),TILE,(0,0,1))
prof=[(ax-ar,F),(ax-ar,sp)]+arc(ax,sp,ar,pi,0,36)[1:-1]+[(ax+ar,sp),(ax+ar,F)]
z=Z0;hw=2.35
for k in range(5):
    vl=.9
    sweep([(x,y,z) for x,y in prof],(0,0,-vl),TILE,(ax,.9,z),True,d=.9 if k<2 else .6)
    z-=vl
    if k==4: break
    cl=1.25;d=.8 if k<2 else .5
    ring=box(ax-hw,F,ax+hw,C).difference(archshape(ax,ar,sp))
    poly((0,0,z),UX,UY,ring,TILE,(0,0,-1),d*.5); poly((0,0,z-cl),UX,UY,ring,TILE,(0,0,1),d)
    for s in (-1,1): poly((ax+s*hw,0,z-cl),UZ,UY,box(0,F,cl,C),TILE,(-s,0,0),d)
    if k>=2: poly((0,C,z-cl),UX,UZ,box(ax-hw,0,ax+hw,cl),TILE,(0,-1,0),.4)
    z-=cl
poly((0,0,z-1.5),UX,UY,box(ax-hw,F,ax+hw,C),TILE,(0,0,1),.3)
for s in (-1,1): poly((ax+s*hw,0,z-1.5),UZ,UY,box(0,F,1.5,C),TILE,(-s,0,0),.3)
poly((0,C,z-1.5),UX,UZ,box(ax-hw,0,ax+hw,1.5),TILE,(0,-1,0),.3)
zend=z-1.5
poly((0,F,0),UX,UZ,box(ax-hw,zend,ax+hw,Z0),FLOOR,(0,1,0),.7)
# left wall + corridor
def rrect(x0,y0,x1,y1,r,only_top=False):
    b=box(x0+r,y0+r,x1-r,y1-r).buffer(r,quad_segs=12)
    return unary_union([b,box(x0,y0,x1,y1-r)]) if only_top else b
op=rrect(-2.6,F,-.2,2.3,.55,True)
poly((X0,0,0),UZ,UY,box(Z0+R,F,Z1-R,C).difference(op),TILE,(1,0,0))
co=[(X0,y,zz) for zz,y in list(op.exterior.coords)[:-1]]
i0=min(range(len(co)),key=lambda i:(co[i][1],co[i][2])); co=co[i0:]+co[:i0]
if co[1][1]<F+.01: co=co[1:]+co[:1]
sweep(co,(-4.2,0,0),TILE,(X0,1,-1.4),True,.7)
cx0=X0-4.2;cx1=cx0-1.8
poly((cx1,0,0),UZ,UY,box(-3.4,F,.6,C+1),TILE,(1,0,0),.7)
poly((cx0,0,0),UZ,UY,box(-3.4,F,.6,C+1).difference(op),TILE,(-1,0,0),.4)
for zz,n in((-3.4,1),(.6,-1)): poly((0,0,zz),UX,UY,box(cx1,F,cx0,C+1),TILE,(0,0,n),.5)
poly((0,F,0),UX,UZ,box(cx1,-3.4,X0,.6),FLOOR,(0,1,0),.6)
# right wall with portholes
wall=box(Z0+R,F,Z1-R,C)
for pz in(-1.0,.95,2.9):
    c=Point(pz,1.75).buffer(.74,quad_segs=16);wall=wall.difference(c)
    sweep([(X1,y,zz) for zz,y in list(c.exterior.coords)[:-1]],(.3,0,0),TILE,(X1,1.75,pz),True,1,closed=True)
poly((X1,0,0),UZ,UY,wall,TILE,(-1,0,0))
# back wall + bright doorway
door=rrect(-.75,-.01,.75,2.3,.5,True)
poly((0,0,Z1),UX,UY,box(X0+R,F,X1-R,C).difference(door),TILE,(0,0,-1))
dc=[(x,y,Z1) for x,y in list(door.exterior.coords)[:-1]]
sweep(dc,(0,0,2.),TILE,(0,1,Z1),True,.6,closed=True)
poly((0,0,Z1+3.5),UX,UY,box(-1.5,-.01,1.5,C),TILE,(0,0,-1),.5)
# floor + ceiling
poly((0,F,0),UX,UZ,box(X0,Z0,X1,Z1),FLOOR,(0,1,0))
sky=rrect(-5.4,-7.5,.4,-4.7,.9)
S=(3.95,-3.9);hole=Point(*S).buffer(1.6,quad_segs=20)
ceil=box(X0+R,Z0+R,X1-R,Z1-R).buffer(R+.12,quad_segs=24).difference(sky).difference(hole)
poly((0,C,0),UX,UZ,ceil,PLAS,(0,-1,0))
sweep([(x,C,zz) for x,zz in list(sky.exterior.coords)[:-1]],(0,.45,0),PLAS,(-2.5,C,-6),True,1,closed=True)
sweep([(x,C,zz) for x,zz in list(hole.exterior.coords)[:-1]],(0,1.5,0),TILE,(S[0],C,S[1]),True,1,closed=True)
# columns
def column(x,zz,r,top=C,d=1.): sweep([(a,F,b) for a,b in arc(x,zz,r,0,2*pi,41)[:-1]],(0,top-F,0),TILE,(x,1,zz),False,d,closed=True)
column(-3.7,-4.1,.48);column(1.0,-7.1,.48);column(-5.6,2.6,.48);column(4.4,2.4,.48)
column(S[0],S[1],.42,C+1.5)
# spiral steps
n=20;da=math.radians(25)
for i in range(n):
    a=-1.9+i*da;y=W-.35+(C+.9-W)*i/(n-1);b=a+da*1.06
    sh=Polygon(arc(0,0,1.5,a,b,7)+arc(0,0,.40,b,a,4))
    o=(S[0],y,S[1])
    poly(o,UX,UZ,sh,PLAS,(0,1,0),1.2);poly((S[0],y-.13,S[1]),UX,UZ,sh,PLAS,(0,-1,0),1.2)
    sweep([(S[0]+p,y-.13,S[1]+q) for p,q in arc(0,0,1.5,a,b,7)],(0,.13,0),PLAS,(S[0],y,S[1]),False,1.5)
    for t,sg in((a,-1),(b,1)):
        dx,dz=math.cos(t),math.sin(t)
        poly((S[0],y-.13,S[1]),(dx,0,dz),UY,box(.40,0,1.5,.13),PLAS,(-dz*sg,0,dx*sg),1.5)
# platform
pl=unary_union([box(-1.9+1.2,-1.9+1.2,1.9-1.2,Z1).buffer(1.2,quad_segs=20)]).intersection(box(-3,-3,3,Z1))
poly((0,0,0),UX,UZ,pl,TILE,(0,1,0),1.7)
pc=[p for p in list(pl.exterior.coords)[:-1]]
i0=max(range(len(pc)),key=lambda i:pc[i][1]*10+pc[i][0]);pc=pc[i0:]+pc[:i0]
if pc[1][1]>Z1-.01: pc=pc[1:]+pc[:1]
sweep([(x,F,zz) for x,zz in pc],(0,-F,0),TILE,(0,-.5,2),False,1.2)
# pedestal
PZ=-.66
sweep([(a,0,b) for a,b in arc(0,PZ,.19,0,2*pi,33)[:-1]],(0,.5,0),TILE,(0,.25,PZ),False,1.8,closed=True)
sweep([(a,.5,b) for a,b in arc(0,PZ,.36,0,2*pi,41)[:-1]],(0,.035,0),PLAS,(0,.5,PZ),False,2.5,closed=True)
disc=Point(0,PZ).buffer(.36,quad_segs=10)
poly((0,.535,0),UX,UZ,disc,PLAS,(0,1,0),2.5);poly((0,.5,0),UX,UZ,disc,PLAS,(0,-1,0),1.2)
# chair: bent shell between two loop arms
from shapely.geometry import LineString
def bez(p,n=14):
    p=np.array(p,float);t=np.linspace(0,1,n)[:,None];return ((1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]).tolist()
line=bez([(-.36,.40),(-.2,.45),(.0,.40),(.12,.37)])+bez([(.12,.37),(.27,.33),(.30,.52),(.35,.72)])[1:]+bez([(.35,.72),(.38,.86),(.42,.98),(.46,1.05)])[1:]
shell=LineString(line).buffer(.055,quad_segs=6)
def solid(sh,x0,x1,mat,d):
    for x,nx in((x0,-1),(x1,1)): poly((x,0,0),UZ,UY,sh,mat,(nx,0,0),d)
    for k,rg in enumerate([sh.exterior]+list(sh.interiors)):
        pts=[(x0,y,zz) for zz,y in list(rg.coords)[:-1]]
        q=np.array(pts);c=Polygon(rg);area=c.exterior.is_ccw
        sweep(pts,(x1-x0,0,0),mat,None,False,d,closed=True)
        P=patches[-1];e=P['P'][1]-P['P'][0];m=(P['P'][0]+P['P'][1])/2;t=m+.004*(P['N'][0]+P['N'][1])/2
        inside=Polygon(sh.exterior,[r for r in sh.interiors]).contains(Point(t[2],t[1]))
        if inside: P['N']*=-1
solid(shell,-.30,.30,FAB,2.2)
arm=box(-.32+.1,.0+.1,.36-.1,.62-.1).buffer(.1,quad_segs=8)
arm=arm.difference(box(-.32+.14,.14-.09,.36-.14,.62-.13).buffer(.07,quad_segs=8))
for a,b in((-.37,-.305),(.305,.37)): solid(arm,a,b,PLAS,2.2)

# bake-only light seal around the ceiling joint (not shipped)
NSHIP=len(patches)
rim=box(X0+R,Z0+R,X1-R,Z1-R).buffer(R+.115,quad_segs=24)
sweep([(x,C-.85,zz) for x,zz in list(rim.exterior.coords)[:-1]],(0,.86,0),TILE,(-1,C,-1),True,.12,closed=True)
