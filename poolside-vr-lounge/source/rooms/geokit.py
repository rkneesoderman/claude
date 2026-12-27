from geolib import *
def bx(cx,cy,cz,w,h,d,mat,rot=0.,dens=1.,skip=''):
    """axis box (centre, size), turned about y"""
    c,s=math.cos(rot),math.sin(rot);ex=np.array([c,0,-s]);ez=np.array([s,0,c]);ey=np.array([0,1.,0]);o=np.array([cx,cy,cz],float)
    for nm,n,u,v,hn,hu,hv in(('x+',ex,ez,ey,w,d,h),('x-',-ex,ez,ey,w,d,h),('z+',ez,ex,ey,d,w,h),('z-',-ez,ex,ey,d,w,h),('y+',ey,ex,ez,h,w,d),('y-',-ey,ex,ez,h,w,d)):
        if nm in skip: continue
        poly(o+n*hn/2,u,v,box(-hu/2,-hv/2,hu/2,hv/2),mat,tuple(n),dens)
def wheel(cx,cy,cz,r,w,mat,rot=0.):
    c,s=math.cos(rot),math.sin(rot);ex=np.array([c,0,-s]);ez=np.array([s,0,c]);a=np.linspace(0,2*pi,15)[:-1]
    ps=[np.array([cx,cy,cz])-ex*w/2+ez*r*math.cos(t)+np.array([0,r*math.sin(t),0]) for t in a]
    sweep(ps,ex*w,mat,(cx,cy,cz),False,.5,closed=True)
    for sg in(-1,1): poly(np.array([cx,cy,cz])+ex*sg*w/2,ez,(0,1,0),Point(0,0).buffer(r,quad_segs=4),mat,tuple(ex*sg),.5)
def deck(mat=TILE):
    z1=2.3;pl=box(-1.9+1.1,-1.9+1.1,1.9-1.1,z1-.5).buffer(1.1,quad_segs=14).intersection(box(-3,-3,3,z1))
    poly((0,0,0),UX,UZ,pl,mat,(0,1,0),1.7)
    sweep([(x,-.62,z) for x,z in list(pl.exterior.coords)[:-1]],(0,.62,0),mat,(0,-.3,.2),False,1.,closed=True)
