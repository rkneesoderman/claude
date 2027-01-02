"""Floor plans to rooms. A plan is a list of zones (shape, floor height, ceiling height) and a shape for the walls."""
import numpy as np,math,random
from geokit2 import *
import geolib as g
from shapely.geometry import LineString,MultiLineString
from shapely.ops import linemerge
def w(x0,z0,x1,z1): return box(min(x0,x1),min(z0,z1),max(x0,x1),max(z0,z1))
T_=.13
def hw(x0,x1,z,t=T_): return w(x0,z-t,x1,z+t)
def vw(x,z0,z1,t=T_): return w(x-t,z0,x+t,z1)
def lines(q):
    if q.is_empty: return []
    if q.geom_type=='LineString': return [q]
    L=[l for l in getattr(q,'geoms',[]) if l.geom_type=='LineString']
    if not L: return []
    m=linemerge(MultiLineString(L));return [m] if m.geom_type=='LineString' else list(m.geoms)
def smooth_runs(c,ang=24):
    """cut a polyline where it turns sharply, so that round things stay round and corners stay corners"""
    c=np.array(c,float);out=[];s=0
    for i in range(1,len(c)-1):
        a,b=c[i]-c[i-1],c[i+1]-c[i];d=abs(math.degrees(math.atan2(a[0]*b[1]-a[1]*b[0],a@b)))
        if d>ang: out.append(c[s:i+1]);s=i
    out.append(c[s:]);return out
def vert(run,y0,y1,mat,toward,d):
    """a strip standing up along a run, facing the shape 'toward'"""
    if y1-y0<1e-4: return
    a,b=run[0],run[1];e=b-a;L=np.hypot(*e)
    if L<1e-6: return
    sweep([(x,y0,z) for x,z in run],(0,y1-y0,0),mat,None,False,d,v0=y0);p=patches[-1];n=p['N'][0][[0,2]]
    m=(a+b)/2
    if not toward.contains(Point(*(m+n*.03))): p['N']*=-1
def build(zones,walls,L,wm=0,skirt=None,fmat=2,cmat=4,dens=lambda x,z:1.,sidem=None,holes=None,ceil_cut=None):
    """zones: dicts sh,f,h and optionally fm,cm,wm,sm. later ones lie on top of earlier ones"""
    Z=[]
    for i,z in enumerate(zones):
        sh=z['sh']
        for q in zones[i+1:]: sh=sh.difference(q['sh'])
        sh=sh.difference(walls)
        if sh.area>1e-4: Z.append({**z,'s':sh,'full':z['sh'] if i==len(zones)-1 else z['sh'].difference(unary_union([q['sh'] for q in zones[i+1:]]+[Point(1e6,0).buffer(.1)]))})
    cut=ceil_cut if ceil_cut is not None else Point(1e6,0).buffer(.1)
    for z in Z:
        c=z['s'].representative_point()
        for part in(z['s'].geoms if hasattr(z['s'],'geoms') else [z['s']]):
            # big floors are cut up so that near parts can be sharper
            x0,z0,x1,z1=part.bounds
            for a in np.arange(math.floor(x0/12)*12,x1,12):
                q=part.intersection(box(a,z0-1,a+12,z1+1))
                if q.area<1e-5: continue
                d=dens(min(abs(a),abs(a+12)) if a*(a+12)>0 else 0,0)
                if z['f'] is not None: poly((0,z['f'],0),UX,UZ,q,z.get('fm',fmat),(0,1,0),d)
                if z['h'] is not None: poly((0,z['h'],0),UX,UZ,q.difference(cut),z.get('cm',cmat),(0,-1,0),d*.8)
    # walls, each face as high as the room in front of it
    for P_ in(walls.geoms if hasattr(walls,'geoms') else [walls]):
        for rg in [P_.exterior]+list(P_.interiors):
            ls=LineString(rg.coords)
            for z in Z:
                for l in lines(ls.intersection(z['full'].buffer(.004,join_style=2))):
                    if l.length<.03: continue
                    for run in smooth_runs(l.coords):
                        if len(run)<2: continue
                        m=(run[0]+run[1])/2;e=run[1]-run[0];n=np.array([e[1],-e[0]])/max(1e-9,np.hypot(*e));ok=[z['s'].contains(Point(*(m+s*n*.03))) for s in(1,-1)]
                        if not any(ok) or (m[1]<.001 or m[1]>L-.001) and abs(run[-1][1]-run[0][1])<1e-6: continue
                        y0=z['f'] if z['f'] is not None else z.get('wb',0);y1=z['h'] if z['h'] is not None else z.get('wt',3)
                        d=dens(abs(m[0]),0);vert(run,y0,y1,z.get('wm',wm),z['s'],d)
                        if skirt and z.get('sk',True):
                            h,t=skirt;nn=n if ok[0] else -n;r=np.array(run)+nn*t
                            vert(r,y0,y0+h,6,z['s'],d*.8);u=e/np.hypot(*e);k=np.hypot(*(run[-1]-run[0]))
                            if len(run)==2: poly((run[0][0],y0+h,run[0][1]),(u[0],0,u[1]),(nn[0],0,nn[1]),box(0,0,k,t),6,(0,1,0),.4)
    # steps between zones: pool sides below, bulkheads above
    for i,a in enumerate(Z):
        for b in Z[i+1:]:
            q=a['full'].boundary.intersection(b['full'].boundary)
            if q.is_empty: continue
            q=q.difference(walls.buffer(.001))
            for l in lines(q):
                if l.length<.02: continue
                for run in smooth_runs(l.coords):
                    if len(run)<2: continue
                    d=dens(abs(run[0][0]),0)
                    for k,sg in(('f',1),('h',-1)):
                        if a[k] is None or b[k] is None or abs(a[k]-b[k])<1e-4: continue
                        lo,hi=(a,b) if a[k]<b[k] else (b,a);face=lo if k=='f' else hi
                        vert(run,lo[k],hi[k],face.get('sm' if k=='f' else 'bm',sidem if k=='f' and sidem is not None else wm),face['s'],d)
def column(x,z,r,y0,y1,mat=0,d=1.,seg=28): sweep([(a,y0,b) for a,b in arc(x,z,r,0,2*pi,seg+1)[:-1]],(0,y1-y0,0),mat,(x,(y0+y1)/2,z),False,d,closed=True,v0=y0)
def boxy(x0,y0,z0,x1,y1,z1,mat,d=1.,bottom=False,top=True):
    for z,n in((z0,-1),(z1,1)): poly((0,0,z),UX,UY,box(x0,y0,x1,y1),mat,(0,0,n),d)
    for x,n in((x0,-1),(x1,1)): poly((x,0,0),UZ,UY,box(z0,y0,z1,y1),mat,(n,0,0),d)
    if top: poly((0,y1,0),UX,UZ,box(x0,z0,x1,z1),mat,(0,1,0),d)
    if bottom: poly((0,y0,0),UX,UZ,box(x0,z0,x1,z1),mat,(0,-1,0),d)
def archwall(axis,at,a0,a1,y0,y1,arches,th,mat=0,d=1.):
    """a wall with arches through it. axis 'x': lies along z at x=at; 'z': lies along x at z=at. arches: (centre,half width,spring height,bottom)"""
    sh=box(a0,y0,a1,y1)
    for c,r,sp,b in arches: sh=sh.difference(Polygon([(c-r,b)]+[(c-r,sp)]+arc(c,sp,r,pi,0,20)+[(c+r,b)]))
    if axis=='x': ext(sh,(at,0,0),UZ,UY,(1,0,0),th,mat,d)
    else: ext(sh,(0,0,at),UX,UY,(0,0,1),th,mat,d)
def panels(zones,walls,step,size,seed,dead,lim,skip=None):
    """ceiling lights on a grid, where there is ceiling for them"""
    rnd=random.Random(seed);on=[];off=[];sx,sz=step
    for z in zones:
        if not z.get('lit'): continue
        ok=z['only'];x0,z0,x1,z1=ok.bounds
        for i in range(math.ceil(x0/sx),math.floor(x1/sx)+1):
            for k in range(math.ceil(z0/sz-.5),math.floor(z1/sz-.5)+1):
                X,Zz=i*sx,(k+.5)*sz;b=box(X-size[0]/2,Zz-size[1]/2,X+size[0]/2,Zz+size[1]/2)
                if not ok.contains(b.buffer(.04)) or walls.intersects(b.buffer(.05)): continue
                r=rnd.random()
                if r<z.get('gap',0): continue
                (off if r>1-dead else on).append((b,z['h']))
    return on,off
def only(zones):
    for i,z in enumerate(zones):
        s=z['sh']
        for q in zones[i+1:]: s=s.difference(q['sh'])
        z['only']=s
