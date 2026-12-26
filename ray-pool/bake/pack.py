import sys, numpy as np
from PIL import Image
o='../baked/'
def rd(n,w,h,c): return np.fromfile('raw/'+n,np.uint8).reshape(h,w,c)
def sv(a,n,**k): Image.fromarray(a).save(o+n,**k)
t=rd('tile',512,512,2); sv(np.dstack([t,t[:,:,:1]*0]),'tile.png',optimize=True)
sv(rd('waves',1024,1024,3),'waves.webp',quality=92,method=6)
sv(rd('caustics',2048,2048,1)[:,:,0],'caustics.webp',quality=78,method=5)
for i,n in enumerate(['day','sunset','night']):
    sv(rd(f'light{i}',2048,2048,3),f'light-{n}.webp',quality=92,method=5)
    sv(rd(f'share{i}',2048,2048,3)[:,:,:3],f'share-{n}.webp',quality=80,method=5)
    sv(rd(f'cube{i}',1536,1024,3),f'mirror-{n}.webp',quality=94,method=5)
    sv(rd(f'sky{i}',4096,2048,3),f'sky-{n}.webp',quality=95,method=5)
for n in ['room.json','probes.json']: open(o+n,'w').write(open('raw/'+n).read())
