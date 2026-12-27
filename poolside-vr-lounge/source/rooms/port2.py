import numpy as np,subprocess,cv2,sys,importlib,os
from struct import pack
spp=sys.argv[1];d='r_port';M0="""{sky}
.66 .66 .64 0 0 0
.60 .60 .58 0 0 0
.42 .40 .37 0 0 0
.10 .16 .30 0 0 0
.62 .63 .64 0 0 0
.8 .8 .8 {l}
.06 .06 .07 0 0 0
.84 .54 .04 0 0 0
.04 .30 .32 0 0 0
.70 .55 .38 0 0 0
"""
g=importlib.import_module('geo_port')
comp=open('comp.py').read().replace('*np.array([.74,.70,.62],np.float32)','').replace("print('max'","f*=K;print('max'")
R=[]
for n,sky,l,K in(('A','0 0 0','14 14 13',1.),('B','3 3 3','0 0 0',1.)):
    w=d+'/'+n;os.makedirs(w,exist_ok=True);subprocess.run(['cp',d+'/mesh.raw',w]);open(w+'/cfg.txt','w').write('0 1 0\n0 0 0\n'+M0.format(sky=sky,l=l))
    if spp!='0': subprocess.run(['/home/claude/bake/bake2','2048','1','1','sun.f'],cwd=w,check=True) and subprocess.run(['/home/claude/bake/bake2','1024',spp,'0','ind.f'],cwd=w,check=True)
    open(w+'/comp.py','w').write('K=%f\n'%K+comp);print(n,subprocess.run([sys.executable,'comp.py','1024'],cwd=w,capture_output=True,text=True).stdout);R.append(cv2.imread(w+'/light.png').mean(2))
im=np.dstack([R[0]*0,R[1],R[0]]).astype(np.uint8);cv2.imwrite(d+'/light.png',im)
m=dict(np.load(d+'/mesh.npz'));P,L,T,M,ID=[m[k] for k in('P','L','T','M','ID')]
# furniture proxies are baked but not shipped
k=ID[T[:,0]]<g.NSHIP;T=T[k];u,inv=np.unique(T,return_inverse=True);T=inv.reshape(-1,3);P,L,UV,M,N,ID=[a[u] for a in(P,L,m['UV'],M,m['N'],ID)]
i=[i for i,p in enumerate(g.patches[:g.NF]) if np.abs(p['P'][:,1]).max()<1e-6 and np.hypot(p['P'][:,0],p['P'][:,2]).max()<3.6][0];l=L[ID==i];x0,y0=np.floor(l.min(0)).astype(int)-3;x1,y1=np.ceil(l.max(0)).astype(int)+3
J=[cv2.IMWRITE_JPEG_QUALITY,94,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444];[cv2.imwrite(d+'/plat_'+k+'.jpg',im[y0:y1,x0:x1],J) for k in('on','off')];open(d+'/plat.txt','w').write(f'{x0},{y0}');subprocess.run(['cp',d+'/A/sun.f.id',d+'/sun.f.id'])
np.savez(d+'/ship.npz',P=P,N=N,UV=UV,L=L,T=T,M=M,ID=ID,ppm=m['ppm'])
with open(d+'/mesh.bin','wb') as f: f.write(pack('<II',len(P),len(T)));P.astype('<f4').tofile(f);UV.astype('<f4').tofile(f);np.round(L/2048*65535).astype('<u2').tofile(f);T.astype('<u2').tofile(f);M.astype(np.uint8).tofile(f)
print('verts',len(P),'tris',len(T))
