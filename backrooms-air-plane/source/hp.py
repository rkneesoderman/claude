"""high-detail modelling kit: every part is a smooth, bevelled surface; reduced later"""
import numpy as np, math
pi=math.pi
A=np.array
class Mesh:
    def __init__(s): s.p=[];s.n=[];s.c=[];s.uv=[];s.t=[];s.k=0
    def add(s,P,N,T,col,mat=0,uv=None):
        P=np.asarray(P,float).reshape(-1,3);n=len(P);T=np.asarray(T,int).reshape(-1,3)
        a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=1);T=T[ar>1e-10]
        s.p.append(P);s.n.append(np.asarray(N,float).reshape(-1,3));col=np.asarray(col,float)
        s.c.append(np.c_[np.broadcast_to(col,(n,3)),np.full(n,mat)]);s.uv.append(np.zeros((n,2)) if uv is None else np.asarray(uv,float).reshape(-1,2));s.t.append(T+s.k);s.k+=n
    def get(s): return [np.concatenate(q) for q in(s.p,s.n,s.c,s.uv,s.t)]
    def tris(s): return sum(len(t) for t in s.t)
    def put(s,o,M=np.eye(3),off=(0,0,0)):
        P,N,C,U,T=o.get();M=A(M,float);P=P@M.T+A(off);N=N@np.linalg.inv(M);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
        if np.linalg.det(M)<0:T=T[:,::-1]
        s.p.append(P);s.n.append(N);s.c.append(C);s.uv.append(U);s.t.append(T+s.k);s.k+=len(P)
def rx(a): c,s=math.cos(a),math.sin(a);return A([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a): c,s=math.cos(a),math.sin(a);return A([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a): c,s=math.cos(a),math.sin(a);return A([[c,-s,0],[s,c,0],[0,0,1]])
def gridT(n,m,closed=False):
    i=np.arange(n-1)[:,None];j=np.arange(m if closed else m-1)[None];jn=(j+1)%m;a=i*m+j;b=i*m+jn;c=(i+1)*m+j;d=(i+1)*m+jn
    return np.stack([np.stack([a,c,b],-1),np.stack([b,c,d],-1)],2).reshape(-1,3)
def gnorm(G,closed=False):
    """normals of an n*m*3 grid"""
    du=np.gradient(G,axis=0);dv=(np.roll(G,-1,1)-np.roll(G,1,1))/2 if closed else np.gradient(G,axis=1)
    N=np.cross(du,dv);l=np.linalg.norm(N,axis=-1,keepdims=True);bad=l[...,0]<1e-12
    N=N/np.maximum(l,1e-12)
    if bad.any():
        for i,j in zip(*np.where(bad)):
            q=N[max(0,i-1):i+2].reshape(-1,3).sum(0);N[i,j]=q/(np.linalg.norm(q)+1e-9)
    return N
def loft(m,G,col,mat=0,closed=False,uv=None,flip=False,two=False):
    G=np.asarray(G,float);N=gnorm(G,closed);T=gridT(G.shape[0],G.shape[1],closed)
    # gridT winds (du x dv); triangles a,c,b => (du,dv) order gives +N
    if flip: N=-N;T=T[:,::-1]
    m.add(G,N,T,col,mat,uv)
    if two: m.add(G,-N,T[:,::-1],col,mat,uv)
def cap(m,ring,col,mat=0,n=None):
    r=np.asarray(ring,float);c=r.mean(0);k=len(r);
    nn=np.cross(np.roll(r,-1,0)-c,r-c).sum(0) if n is None else A(n,float);nn=nn/(np.linalg.norm(nn)+1e-12)
    T=np.stack([np.zeros(k,int),1+np.arange(k),1+(np.arange(k)+1)%k],1);t=np.cross(r[0]-c,r[1]-c)
    if np.cross(r-c,np.roll(r,-1,0)-c).sum(0)@nn<0:T=T[:,::-1]
    m.add(np.vstack([c,r]),np.tile(nn,(k+1,1)),T,col,mat)
def rbox(m,c,sz,r=.01,col=(.5,.5,.5),mat=0,M=None,seg=3):
    """box with rounded edges and corners"""
    h=A(sz,float)/2;r=min(r,h.min()*.98);a=np.r_[np.linspace(-pi/4,0,seg+1),np.linspace(0,pi/4,seg+1)];sg=np.r_[-np.ones(seg+1),np.ones(seg+1)]
    M=np.eye(3) if M is None else M;c=A(c,float)
    for ax in range(3):
        u,v=(ax+1)%3,(ax+2)%3
        for s in(1,-1):
            tu,tv=np.meshgrid(np.tan(a),np.tan(a),indexing='ij');su,sv=np.meshgrid(sg,sg,indexing='ij');n=np.zeros(tu.shape+(3,));n[...,ax]=s;n[...,u]=tu;n[...,v]=tv;n/=np.linalg.norm(n,axis=-1,keepdims=True)
            o=np.zeros_like(n);o[...,ax]=s*(h[ax]-r);o[...,u]=su*(h[u]-r);o[...,v]=sv*(h[v]-r)
            P=(o+n*r).reshape(-1,3)@M.T+c;N=n.reshape(-1,3)@M.T;T=gridT(len(a),len(a))
            m.add(P,N,T if s>0 else T[:,::-1],col,mat)
def lathe(m,prof,c,ax=(0,0,1),col=(.5,.5,.5),mat=0,seg=48,hard=(),flip=True,up=None,arc=(0,2*pi)):
    """spin (along,radius) round an axis; 'hard' lists profile points with a crease"""
    ax=A(ax,float);ax/=np.linalg.norm(ax);u=np.cross(ax,A([0,1,0]) if abs(ax[1])<.9 else A([1,0,0]));u/=np.linalg.norm(u);v=np.cross(ax,u);full=abs(arc[1]-arc[0]-2*pi)<1e-6
    t=np.linspace(*arc,seg+1)[:-1] if full else np.linspace(*arc,seg+1);dirs=np.cos(t)[:,None]*u+np.sin(t)[:,None]*v
    pr=[list(q) for q in prof];cuts=[0]+[h for h in hard]+[len(pr)-1]
    for i in range(len(cuts)-1):
        q=A(pr[cuts[i]:cuts[i+1]+1])
        if len(q)<2: continue
        G=A(c,float)+q[:,0][:,None,None]*ax+q[:,1][:,None,None]*dirs[None]
        loft(m,G,col,mat,full,flip=flip)
def pipe(m,path,r,col,mat=0,seg=10,closed=False,caps=True):
    p=np.asarray(path,float);t=np.gradient(p,axis=0)
    if closed:t=(np.roll(p,-1,0)-np.roll(p,1,0))
    t/=np.linalg.norm(t,axis=1)[:,None]+1e-12;n=np.cross(t[0],[0,1,0] if abs(t[0][1])<.9 else [1,0,0]);n/=np.linalg.norm(n);G=[];r=np.broadcast_to(r,len(p));w=np.linspace(0,2*pi,seg+1)[:-1]
    for i in range(len(p)):
        n=n-t[i]*(n@t[i]);n/=np.linalg.norm(n)+1e-12;b=np.cross(t[i],n);G.append(p[i]+r[i]*(np.cos(w)[:,None]*n+np.sin(w)[:,None]*b))
    if closed:G.append(G[0])
    loft(m,G,col,mat,True,flip=True)
    if caps and not closed: cap(m,G[0],col,mat,-t[0]);cap(m,G[-1],col,mat,t[-1])
def cyl(m,a,b,r,col,mat=0,seg=20,bev=.0,r2=None):
    a,b=A(a,float),A(b,float);L=np.linalg.norm(b-a);r2=r if r2 is None else r2;e=min(bev,r*.5,L*.3)
    if e>0: pr=[(0,1e-4),(0,r-e),(e*.3,r-e*.3),(e,r),(L-e,r2),(L-e*.3,r2-e*.3),(L,r2-e),(L,1e-4)];lathe(m,pr,a,b-a,col,mat,seg,hard=(1,6))
    else: lathe(m,[(0,1e-4),(0,r),(L,r2),(L,1e-4)],a,b-a,col,mat,seg,hard=(1,2))
def ext(m,pts,o,U,V,n,th,bev,col,mat=0,seg=2,hol=None):
    """bevelled extrusion of a closed outline"""
    import shapely.geometry as sg,mapbox_earcut as ec
    g=sg.Polygon(pts,hol);o,U,V,n=[A(q,float) for q in(o,U,V,n)];bev=min(bev,th*.45)
    if np.cross(U,V)@n<0: V=-V;g=sg.Polygon([(x,-y) for x,y in pts],[[(x,-y) for x,y in h] for h in hol or []])
    inn=g.buffer(-bev,join_style=2) if bev>0 else g
    if inn.is_empty: inn=g;bev=0
    for q in(inn.geoms if hasattr(inn,'geoms') else [inn]):
        R=[A(q.exterior.coords)[:-1]]+[A(i.coords)[:-1] for i in q.interiors];v=np.concatenate(R);t=ec.triangulate_float64(v,np.cumsum([len(x) for x in R]).astype(np.uint32)).reshape(-1,3);e1=v[t[:,1]]-v[t[:,0]];e2=v[t[:,2]]-v[t[:,0]];neg=(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])<0;t[neg]=t[neg][:,::-1]
        for s in(1,-1): m.add(o+n*s*th/2+v[:,:1]*U+v[:,1:]*V,np.tile(n*s,(len(v),1)),t if s>0 else t[:,::-1],col,mat)
        for x in R:
            ar=sg.Polygon(x).exterior.is_ccw;d=np.roll(x,-1,0)-x;L=np.linalg.norm(d,axis=1)[:,None]+1e-12;en=np.c_[d[:,1],-d[:,0]]/L*(1 if ar else -1)
            if x is not R[0]: en=-en
            vn=en+np.roll(en,1,0);vl=np.linalg.norm(vn,axis=1)[:,None]+1e-9;vn/=vl;k=1/np.maximum((vn*en).sum(1),.35)[:,None]
            smooth=(en*np.roll(en,1,0)).sum(1)>.7
            w=np.linspace(0,pi/2,seg+1) if bev>0 else A([pi/2]);prof=[(th/2-bev+bev*math.cos(a),bev*math.sin(a),math.cos(a),math.sin(a)) for a in w];prof=prof+[(-y,b,-c,s_) for y,b,c,s_ in prof[::-1]]
            N0=len(x)
            for e in range(N0):
                f=(e+1)%N0;na=vn[e] if smooth[e] else en[e];nb=vn[f] if smooth[f] else en[e];P=[];N=[]
                for y,b,cn,sn in prof:
                    for q_,nn_,kk in((x[e],na,e),(x[f],nb,f)):
                        z=q_+vn[kk]*k[kk]*b;P.append(o+n*y+U*z[0]+V*z[1]);N.append(n*cn+(U*nn_[0]+V*nn_[1])*sn)
                T=gridT(len(prof),2);P=A(P);t0=np.cross(P[T[0,1]]-P[T[0,0]],P[T[0,2]]-P[T[0,0]])+np.cross(P[T[-1,1]]-P[T[-1,0]],P[T[-1,2]]-P[T[-1,0]])
                m.add(P,N,T if t0@(U*en[e][0]+V*en[e][1])>0 else T[:,::-1],col,mat)
def pchip(xs,ys):
    from scipy.interpolate import PchipInterpolator;return PchipInterpolator(xs,ys)
def rr2(w,h,r,n=5,cx=0,cy=0):
    o=[]
    for x,y,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),(-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,1.5*pi)): o+=[(cx+x+r*math.cos(a+k*pi/2/n),cy+y+r*math.sin(a+k*pi/2/n)) for k in range(n+1)]
    return o
