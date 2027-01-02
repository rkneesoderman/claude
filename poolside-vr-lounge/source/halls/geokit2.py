from geokit import *
from shapely.geometry import LineString
from shapely import affinity as af
def ext(sh,o,U,V,n,th,mat,d=1.,emat=None,back=True):
    """cut-out with thickness: sh in (U,V) through o, facing n"""
    o,U,V,n=[np.array(q,float) for q in(o,U,V,n)]
    for g in(sh.geoms if hasattr(sh,'geoms') else [sh]):
        if g.geom_type!='Polygon' or g.area<1e-7: continue
        poly(o+n*th/2,U,V,g,mat,tuple(n),d)
        if back: poly(o-n*th/2,U,V,g,mat,tuple(-n),d*.6)
        for r in [g.exterior]+list(g.interiors):
            c=np.array(r.coords)[:-1];sweep([o-n*th/2+U*a+V*b for a,b in c],n*th,mat if emat is None else emat,None,False,d*.7,closed=True)
            p=patches[-1];m=(p['P'][0]+p['P'][1])/2+.002*(p['N'][0]+p['N'][1])/2-o
            if g.contains(Point(m@U,m@V)): p['N']*=-1
def ring_path(x,z,r,y,n=48): return [(x+r*math.cos(a),y,z+r*math.sin(a)) for a in np.linspace(0,2*pi,n+1)]
def field(xs,zs,h,mat,d,keep=None):
    X,Z=np.meshgrid(xs,zs);Y=h(X,Z);e=.05;N=np.stack([-(h(X+e,Z)-h(X-e,Z))/(2*e),np.ones_like(X),-(h(X,Z+e)-h(X,Z-e))/(2*e)],-1);N/=np.linalg.norm(N,axis=-1)[...,None]
    P=np.stack([X,Y,Z],-1).reshape(-1,3);w=len(xs);T=[]
    for j in range(len(zs)-1):
        for i in range(w-1):
            q=j*w+i;T+=[[q,q+w,q+1],[q+1,q+w,q+w+1]]
    patches.append(dict(P=P,N=N.reshape(-1,3),uv=P[:,[0,2]].copy(),T=np.array(T),mat=mat,d=d))
def polar(rs,na,h,mat,d,secs=6):
    """ring of ground split into sectors so each chart stays flat"""
    for s in range(secs):
        a=np.linspace(s*2*pi/secs,(s+1)*2*pi/secs,na//secs+1);A,R=np.meshgrid(a,rs);X=np.sin(A)*R;Z=-np.cos(A)*R;Y=h(X,Z);e=.05
        N=np.stack([-(h(X+e,Z)-h(X-e,Z))/(2*e),np.ones_like(X),-(h(X,Z+e)-h(X,Z-e))/(2*e)],-1);N/=np.linalg.norm(N,axis=-1)[...,None]
        P=np.stack([X,Y,Z],-1).reshape(-1,3);w=len(a);T=[]
        for j in range(len(rs)-1):
            for i in range(w-1): q=j*w+i;T+=[[q,q+w,q+1],[q+1,q+w,q+w+1]]
        patches.append(dict(P=P,N=N.reshape(-1,3),uv=P[:,[0,2]].copy(),T=np.array(T),mat=mat,d=d))
