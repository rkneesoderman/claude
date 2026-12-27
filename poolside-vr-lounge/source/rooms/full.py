import numpy as np,subprocess,cv2,sys,importlib,os
room,spp=sys.argv[1],sys.argv[2];g=importlib.import_module('geo_'+room);patches=g.patches
d='r_'+room;np_=d+'/np';os.makedirs(np_,exist_ok=True)
K={'ray':4.,'train':3.,'mall':2.4,'sub':5.,'one':5.,'neon':1.3,'blue':1.5,'flood':1.6,'slide':1.6,'arch':1.6}.get(room,1.)
src=open('comp.py').read().replace('*np.array([.74,.70,.62],np.float32)','*'+('np.array([.80,.80,.76],np.float32)' if room=='aero' else '1.')).replace("print('max'",f"f*={K};print('max'");open(d+'/comp.py','w').write(src)
def go(w,s):
    subprocess.run(['/home/claude/bake/bake2','2048','48','1','sun.f'],cwd=w,check=True);subprocess.run(['/home/claude/bake/bake2','1024',s,'0','ind.f'],cwd=w,check=True);subprocess.run([sys.executable,'/home/claude/bake/'+d+'/comp.py','1024'],cwd=w,check=True)
go(d,spp)
m=dict(np.load(d+'/mesh.npz'));P,L,T,M,ID,N=[m[k] for k in('P','L','T','M','ID','N')]
ped=[i for i,p in enumerate(patches) if i>=g.NF and np.hypot(p['P'][:,0],p['P'][:,2]+.66).max()<.37]
plat=[i for i,p in enumerate(patches) if i<g.NF and np.abs(p['P'][:,1]).max()<1e-6 and np.hypot(p['P'][:,0],p['P'][:,2]).max()<3.05]
print('ped',ped,'plat',plat);assert len(ped)==4 and len(plat)==1
t=T[~np.isin(ID[T[:,0]],ped)];Lm=L.copy();Lm[ID!=plat[0]]=-1000
with open(np_+'/mesh.raw','wb') as f:
    np.array([len(t),2048],np.int32).tofile(f)
    for a in(P[t],N[t],Lm[t]):a.astype(np.float32).tofile(f)
    M[t[:,0]].astype(np.int32).tofile(f);ID[t[:,0]].astype(np.int32).tofile(f)
subprocess.run(['cp',d+'/cfg.txt',np_]);go(np_,'600')
l=L[ID==plat[0]];x0,y0=np.floor(l.min(0)).astype(int)-3;x1,y1=np.ceil(l.max(0)).astype(int)+3
J=[cv2.IMWRITE_JPEG_QUALITY,94,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
cv2.imwrite(d+'/plat_on.jpg',cv2.imread(d+'/light.png')[y0:y1,x0:x1],J);cv2.imwrite(d+'/plat_off.jpg',cv2.imread(np_+'/light.png')[y0:y1,x0:x1],J);open(d+'/plat.txt','w').write(f'{x0},{y0}')
from struct import pack
with open(d+'/mesh.bin','wb') as f:
    f.write(pack('<II',len(P),len(T)));P.astype('<f4').tofile(f);m['UV'].astype('<f4').tofile(f);np.round(L/2048*65535).astype('<u2').tofile(f);T.astype('<u2').tofile(f);M.astype(np.uint8).tofile(f)
print('verts',len(P))
