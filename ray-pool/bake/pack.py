import sys, numpy as np
from PIL import Image
o='../baked/'
def rd(n,w,h,c): return np.fromfile('raw/'+n,np.uint8).reshape(h,w,c)
def sv(a,n,**k): Image.fromarray(a).save(o+n,**k)
sv(rd('tile',1024,1024,3),'tile.png',optimize=True)
def pad(a,n,m=8): # give each of the 64 frames a wrapped border, so compression cannot smear one frame into the next
    return np.concatenate([np.concatenate([np.pad(a[y*n:y*n+n,x*n:x*n+n],((m,m),(m,m),(0,0)),mode='wrap') for x in range(8)],1) for y in range(8)],0)
sv(pad(rd('waves',1024,1024,3),128),'waves.webp',quality=92,method=6)
sv(pad(rd('caustics',2048,2048,1),256)[:,:,0],'caustics.webp',quality=78,method=5)
sv(pad(rd('sea',2048,2048,3),256),'sea.webp',quality=92,method=5)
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
