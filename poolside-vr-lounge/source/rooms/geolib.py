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
        if g.geom_type!='Polygon' or g.area<1e-7: continue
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
UX,UY,UZ=(1,0,0),(0,1,0),(0,0,1)
def rrect(x0,y0,x1,y1,r,only_top=False):
    b=box(x0+r,y0+r,x1-r,y1-r).buffer(r,quad_segs=12)
    return unary_union([b,box(x0,y0,x1,y1-r)]) if only_top else b

def revolve(cx,cz,prof,mat,d=1.,seg=24,sx=1.,sz=1.,wob=None):
    """lathe a (radius,height) profile"""
    prof=np.array(prof,float);n=len(prof);a=np.linspace(0,2*pi,seg+1);s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))])
    P=[];uv=[];rm=prof[:,0].max()
    for k,(r,y) in enumerate(prof):
        for t in a:
            q=np.array([math.cos(t)*r*sx,y,math.sin(t)*r*sz])
            if wob: q=wob(q,t)
            P.append(q+[cx,0,cz]);uv.append([t*rm,s_[k]])
    P=np.array(P);T=[]
    for k in range(n-1):
        for j in range(seg):
            p=k*(seg+1)+j;q=p+seg+1;T+=[[p,q,p+1],[q,q+1,p+1]]
    T=np.array(T);fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);N=np.zeros_like(P)
    for c in range(3): np.add.at(N,T[:,c],fn)
    for k in range(n): N[k*(seg+1)]=N[k*(seg+1)+seg]=N[k*(seg+1)]+N[k*(seg+1)+seg]
    N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
    mid=P-np.array([cx,prof[:,1].mean(),cz])
    if (N*mid).sum()<0: N*=-1
    ok=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)>1e-7
    patches.append(dict(P=P,N=N,uv=np.array(uv),T=T[ok],mat=mat,d=d))
def tube(path,r,mat,d=1.,seg=10):
    p=np.array(path,float);t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];up=np.array([0,0,1.])
    P=[];N=[];uv=[];L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))])
    for i in range(len(p)):
        a=np.cross(t[i],up if abs(t[i][2])<.95 else np.array([1.,0,0]));a/=np.linalg.norm(a)+1e-9;b=np.cross(t[i],a)
        for j in range(seg+1):
            w=2*pi*j/seg;n=a*math.cos(w)+b*math.sin(w);P.append(p[i]+n*r);N.append(n);uv.append([r*w,L[i]])
    T=[]
    for i in range(len(p)-1):
        for j in range(seg):
            q=i*(seg+1)+j;T+=[[q,q+seg+1,q+1],[q+seg+1,q+seg+2,q+1]]
    patches.append(dict(P=np.array(P),N=np.array(N),uv=np.array(uv),T=np.array(T),mat=mat,d=d))
def furniture():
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

    global PEDN
