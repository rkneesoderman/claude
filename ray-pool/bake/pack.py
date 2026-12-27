import sys, numpy as np
from PIL import Image
o='../baked/'
def rd(n,w,h,c): return np.fromfile('raw/'+n,np.uint8).reshape(h,w,c)
def sv(a,n,**k): Image.fromarray(a).save(o+n,**k)
sv(rd('tile',1024,1024,3),'tile.png',optimize=True)
sv(rd('waves',1024,1024,3),'waves.webp',quality=92,method=6)
sv(rd('caustics',2048,2048,1)[:,:,0],'caustics.webp',quality=78,method=5)
sv(rd('sea',2048,2048,3),'sea.webp',quality=88,method=5)
def blur(a): # choppy water never shows a sharp cloud
    a=a.astype(float)
    for ax,s in ((1,12),(0,6)):
        k=np.exp(-.5*(np.arange(-3*s,3*s+1)/s)**2); k/=k.sum()
        p=np.pad(a,[(3*s,3*s) if ax==i else (0,0) for i in range(3)],mode='wrap' if ax else 'edge')
        a=np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),ax,p)
    return (a+.5).astype(np.uint8)
for i,n in enumerate(['day','sunset','night']):
    sv(rd(f'light{i}',2048,2048,3),f'light-{n}.webp',lossless=True,method=4)
    sv(rd(f'share{i}',2048,2048,3)[:,:,:3],f'share-{n}.webp',lossless=True,method=4)
    sv(rd(f'cube{i}',3072,2048,3),f'mirror-{n}.webp',quality=94,method=5)
    sv(blur(rd(f'soft{i}',512,256,3)),f'soft-{n}.webp',lossless=True)
    sv(rd(f'sky{i}',4096,2048,3),f'sky-{n}.webp',quality=95,method=5)
for n in ['room.json','probes.json']: open(o+n,'w').write(open('raw/'+n).read())
