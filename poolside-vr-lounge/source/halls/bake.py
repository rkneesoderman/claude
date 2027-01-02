import numpy as np,subprocess,sys,os,math,cv2,pickle
import mods
S=2048;PAD=3;spp=int(sys.argv[2]);kind=sys.argv[1];only_=sys.argv[3:] 
from numpy.lib.stride_tricks import sliding_window_view as sw
def pack(ps,ppm):
    rs=[]
    for i,p in enumerate(ps):
        sz=(p['uv'].max(0)-p['uv'].min(0))*ppm*p['d'];a,b=np.ceil(sz).astype(int)+2*PAD;rs.append([max(a,b),min(a,b),i,a<b])
    rs.sort(key=lambda r:(-r[1],-r[0]));sky=np.zeros(S,int);o={}
    for a,b,i,rot in rs:
        if a>S: return None
        m=sw(sky,a).max(1);x=int(np.argmin(m));y=int(m[x])
        if y+b>S: return None
        sky[x:x+a]=y+b;o[i]=(x,y,rot)
    return o
M=[getattr(mods,kind)(k) for k in(0,1)]
def flat(ps):
    P=np.concatenate([p['P'][p['T'].reshape(-1)] for p in ps]);N=np.concatenate([p['N'][p['T'].reshape(-1)] for p in ps]);m=np.concatenate([[p['mat']]*len(p['T']) for p in ps]);return P.reshape(-1,3,3),N.reshape(-1,3,3),m
CFG=dict(back='0 1 0\n0 0 0\n0 0 0\n.74 .62 .28 0 0 0\n.72 .66 .46 0 0 0\n.44 .35 .19 0 0 0\n.3 .4 .3 0 0 0\n.80 .77 .64 0 0 0\n.8 .8 .8 9.6 8.9 6.6\n.60 .50 .28 0 0 0\n.42 .40 .34 0 0 0\n.5 .5 .5 0 0 0\n.5 .5 .5 0 0 0\n',
 pool='.42 1 .34\n52 44 33\n6.4 7.6 8.2\n.80 .84 .80 0 0 0\n.84 .84 .80 0 0 0\n.60 .74 .71 0 0 0\n.1 .35 .4 0 0 0\n.86 .87 .84 0 0 0\n.8 .8 .8 0 0 0\n.8 .8 .8 0 0 0\n.4 .42 .42 0 0 0\n.5 .5 .5 0 0 0\n.5 .5 .5 0 0 0\n')[kind]
for k in(0,1):
    if only_ and str(k) not in only_: continue
    ps,ship,water=M[k];d=f'{kind}{k}';os.makedirs(d,exist_ok=True);sp=ps[:ship]
    lo,hi=1,60
    for _ in range(11):
        m=(lo+hi)/2;r=pack(sp,m)
        if r: pos,ppm=r,m;lo=m
        else: hi=m
    P=[];N=[];UV=[];L=[];T=[];MM=[];ID=[];b=0
    for i,p in enumerate(sp):
        x,y,rot=pos[i];l=(p['uv']-p['uv'].min(0))*ppm*p['d'];l=l[:,::-1] if rot else l
        P.append(p['P']);N.append(p['N']);UV.append(p['uv']);L.append(l+[x+PAD,y+PAD]);T.append(p['T']+b);b+=len(l);MM+=[p['mat']]*len(l);ID+=[i]*len(l)
    P,N,UV,L,T=map(np.concatenate,(P,N,UV,L,T));MM=np.array(MM);ID=np.array(ID)
    print(d,'texel/m',round(ppm,1),'verts',len(P),'tris',len(T),flush=True)
    pickle.dump(dict(P=P,N=N,UV=UV,L=L,T=T,M=MM,water=water),open(d+'/mesh.pkl','wb'))
    op=np.array([bool(p.get('open')) for p in sp]);t=T[~op[ID[T[:,0]]]]
    A=[(P[t],N[t],L[t],MM[t[:,0]],ID[t[:,0]])]
    for o,q in((-80,M[1-k][0]),(80,M[1-k][0]),(160,ps),(-160,ps)):
        p_,n_,m_=flat([p for p in q if not p.get('open')]);p_=p_+np.array([0,0,o]);A.append((p_,n_,np.full(p_.shape[:2]+(2,),-1000.),m_,np.full(len(m_),99999)))
    ext=[p for p in ps[ship:]];p_,n_,m_=flat(ext);A.append((p_,n_,np.full(p_.shape[:2]+(2,),-1000.),m_,np.full(len(m_),99999)))
    cap=[]
    for z in(-160.1,240.1): cap+=[[(-60,-4,z),(40,-4,z),(40,20,z)],[(-60,-4,z),(40,20,z),(-60,20,z)]]
    cap=np.array(cap,float);A.append((cap,np.tile([0,0,1.],(4,3,1)),np.full((4,3,2),-1000.),np.zeros(4,int),np.full(4,99998)))
    with open(d+'/mesh.raw','wb') as f:
        n=sum(len(a[0]) for a in A);np.array([n,S],np.int32).tofile(f)
        for j in range(3): np.concatenate([a[j] for a in A]).astype(np.float32).tofile(f)
        for j in(3,4): np.concatenate([a[j] for a in A]).astype(np.int32).tofile(f)
    open(d+'/cfg.txt','w').write(CFG)
    src=open('/home/claude/bake/comp.py').read().replace('*np.array([.74,.70,.62],np.float32)','').replace("4.2*r/1024","2.0*r/1024").replace("print('max'",f"f*={.80 if kind=='back' else .40};print('max'");open(d+'/comp.py','w').write(src)
    B=os.path.abspath('bake2')
    if kind=='pool': subprocess.run([B,'2048','24','1','sun.f'],cwd=d,check=True)
    else:
        z=np.zeros((S,S,3),np.float32);z.tofile(d+'/sun.f')
    subprocess.run([B,'1024',str(spp),'0','ind.f'],cwd=d,check=True)
    if kind=='back':
        i=np.fromfile(d+'/ind.f.id',np.int32).reshape(1024,1024);np.repeat(np.repeat(i,2,0),2,1).tofile(d+'/sun.f.id')
    subprocess.run([sys.executable,'comp.py','1024'],cwd=d,check=True)
