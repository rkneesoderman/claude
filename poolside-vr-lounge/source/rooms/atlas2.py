import numpy as np,sys,importlib
room=sys.argv[1];patches=importlib.import_module('geo_'+room).patches
S=2048;PAD=4
def pack(ppm):
    rs=[]
    for i,p in enumerate(patches):
        lo=p['uv'].min(0);sz=(p['uv'].max(0)-lo)*ppm*p['d'];w,h=np.ceil(sz).astype(int)+2*PAD
        rs.append([max(w,h),min(w,h),i,w<h])
    rs.sort(key=lambda r:(-r[1],-r[0]))
    # skyline packing
    sky=np.zeros(S,int);out={}
    for w,h,i,rot in rs:
        if w>S:return None
        from numpy.lib.stride_tricks import sliding_window_view as sw
        m=sw(sky,w).max(1);x=int(np.argmin(m));y=int(m[x])
        if y+h>S:return None
        sky[x:x+w]=y+h;out[i]=(x,y,rot)
    return out
lo,hi=1,160;best=None
for _ in range(14):
    m=(lo+hi)/2;r=pack(m)
    if r:best=(m,r);lo=m
    else:hi=m
ppm,pos=best;print('texels/m',ppm,'patches',len(patches))
P=[];N=[];UV=[];L=[];M=[];T=[];b=0;ID=[]
for i,p in enumerate(patches):
    x,y,rot=pos[i];l=(p['uv']-p['uv'].min(0))*ppm*p['d']
    if rot:l=l[:,::-1]
    P.append(p['P']);N.append(p['N']);UV.append(p['uv']);L.append(l+[x+PAD,y+PAD]);M+=[p['mat']]*len(l);ID+=[i]*len(l)
    T.append(p['T']+b);b+=len(l)
P,N,UV,L,T=map(np.concatenate,(P,N,UV,L,T));M=np.array(M);ID=np.array(ID)
print('verts',len(P),'tris',len(T))
np.savez(f'r_{room}/mesh.npz',P=P,N=N,UV=UV,L=L,T=T,M=M,ID=ID,ppm=ppm)
with open(f'r_{room}/mesh.raw','wb') as f:
    np.array([len(T),S],np.int32).tofile(f)
    for a in(P[T],N[T],L[T]):a.astype(np.float32).tofile(f)
    M[T[:,0]].astype(np.int32).tofile(f);ID[T[:,0]].astype(np.int32).tofile(f)
