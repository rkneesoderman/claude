import numpy as np,subprocess,struct,os
from concurrent.futures import ThreadPoolExecutor
os.makedirs('tmp',exist_ok=True)
def weld(m):
    P,N,C,U,T=m.get();K=np.c_[np.round(P,4),np.round(N,2),np.round(C,3),np.round(U,4)];K=np.ascontiguousarray(K+0.);_,i,inv=np.unique(K.view([('',K.dtype)]*K.shape[1]).ravel(),return_index=True,return_inverse=True)
    T=inv.ravel()[T];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];return P[i],N[i],C[i],U[i],T
def reduce(name,m,err,ratio=.02,nw=.4,prune=False):
    P,N,C,U,T=m if isinstance(m,tuple) else weld(m);f=f'tmp/{name}'
    with open(f+'.raw','wb') as o: o.write(struct.pack('<II',len(P),len(T)));P.astype('<f4').tofile(o);np.c_[N,C,U].astype('<f4').tofile(o);T.astype('<u4').tofile(o)
    print(subprocess.run(['node','red.mjs',f+'.raw',f+'.idx',str(err),str(ratio),str(nw)]+([prune if isinstance(prune,str) else 'prune'] if prune else []),capture_output=True,text=True).stdout.strip())
    T=np.fromfile(f+'.idx','<u4').reshape(-1,3).astype(int);u,inv=np.unique(T,return_inverse=True);return P[u],N[u],C[u],U[u],inv.reshape(-1,3)
def ao(occ,parts,spp=64,R=2.5):
    """occ: list of (P,T) that block light; parts: list of (P,N)"""
    s=np.concatenate([P[T].reshape(-1,3) for P,T in occ]);Pp=np.concatenate([p for p,_ in parts]);Nn=np.concatenate([n for _,n in parts])
    with open('tmp/ao.in','wb') as o: np.array([len(s)//3],'<i4').tofile(o);s.astype('<f4').tofile(o);np.array([len(Pp)],'<i4').tofile(o);Pp.astype('<f4').tofile(o);Nn.astype('<f4').tofile(o)
    subprocess.run(['./vao','tmp/ao.in','tmp/ao.out',str(spp),str(R)],check=True);a=np.fromfile('tmp/ao.out','<f4');out=[];k=0
    for p,_ in parts: out.append(a[k:k+len(p)]);k+=len(p)
    return out
def pack(P,N,C,U,T,a):
    """compact: positions 16 bit in a box, normals 8 bit, colour+material 8 bit, ao 8 bit, uv 16 bit. Triangles near-to-far friendly order kept"""
    lo=P.min(0);hi=P.max(0);sc=(hi-lo).max() or 1;q=np.round((P-lo)/sc*65535).astype('<u2')
    b=struct.pack('<II4f',len(P),len(T),*lo,sc)+np.c_[q,np.round(np.clip(a,0,1)*65535).astype('<u2')].tobytes()+np.c_[np.round(N*127).astype(np.int8),np.zeros(len(P),np.int8)].tobytes()+np.c_[np.round(np.sqrt(np.clip(C[:,:3],0,1))*255).astype(np.uint8),C[:,3].astype(np.uint8)].tobytes()+np.round(np.clip(U,0,1)*65535).astype('<u2').tobytes()
    return b+(T.astype('<u4') if len(P)>65535 else T.astype('<u2')).tobytes()
