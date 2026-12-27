import numpy as np,cv2
rng=np.random.default_rng(5)
# tiles: 8x8 per repeat
n=512;t=n//8;im=np.zeros((n,n,3),np.float32);im[:]=(96,101,88)
im=cv2.resize(im,(n,n))
for i in range(8):
    for j in range(8):
        v=rng.normal(0,3.2);w=rng.normal(0,1.5)
        c=np.array([238+v+w,234+v,219+v-w],np.float32)
        x0,y0=i*t+1.6,j*t+1.6;S=8
        a=np.zeros((t*S,t*S),np.uint8);cv2.rectangle(a,(int(1.7*S),int(1.7*S)),(int((t-1.7)*S),int((t-1.7)*S)),255,-1)
        a=cv2.resize(a,(t,t),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
        g=np.linspace(3,-3,t)[:,None,None]
        im[j*t:j*t+t,i*t:i*t+t]=im[j*t:j*t+t,i*t:i*t+t]*(1-a)+(c+g)*a
cv2.imwrite('tile.webp',np.clip(im,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
# ripple height field (tileable) -> slope map + traced caustics
N=256;xs=np.arange(N)/N*2*np.pi;X,Y=np.meshgrid(xs,xs);h=np.zeros((N,N))
for _ in range(46):
    k=rng.integers(-7,8,2);m=np.hypot(*k)
    if m<1.5:continue
    h+=np.cos(k[0]*X+k[1]*Y+rng.random()*6.28)/m**1.25
gx=(np.roll(h,-1,1)-np.roll(h,1,1));gy=(np.roll(h,-1,0)-np.roll(h,1,0));s=max(abs(gx).max(),abs(gy).max())
nm=np.stack([gx/s*.5+.5,gy/s*.5+.5,(h-h.min())/(h.max()-h.min())],-1)
cv2.imwrite('nrm.webp',(nm*255).round().astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,96])
M=N*8;gxu=cv2.resize(np.pad(gx,8,mode='wrap'),None,fx=8,fy=8,interpolation=cv2.INTER_CUBIC)[64:-64,64:-64]/s;gyu=cv2.resize(np.pad(gy,8,mode='wrap'),None,fx=8,fy=8,interpolation=cv2.INTER_CUBIC)[64:-64,64:-64]/s
q=np.arange(M)/8;QX,QY=np.meshgrid(q,q);A=15.
bx=np.floor(QX+gxu*A).astype(int)%N;by=np.floor(QY+gyu*A).astype(int)%N
c=np.bincount((by*N+bx).ravel(),minlength=N*N).reshape(N,N)/64.
c=cv2.GaussianBlur(np.pad(c,8,mode='wrap'),(0,0),.8)[8:-8,8:-8]
print('caus',c.mean(),np.percentile(c,[5,50,95,99.5]))
cv2.imwrite('caus.webp',np.clip(c*64,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,90])
m=dict(np.load('mesh.npz'));import geo;k=(m['ID']<geo.NSHIP)[m['T'][:,0]];m['T']=m['T'][k];n0=int((m['ID']<geo.NSHIP).sum())
for q in('P','UV','L','M'):m[q]=m[q][:n0]
assert m['T'].max()<n0
from struct import pack
with open('mesh.bin','wb') as f:
    f.write(pack('<II',len(m['P']),len(m['T'])))
    (np.round(m['P']*1000)).astype('<i2').tofile(f)
    (np.round(m['UV']*1000)).astype('<i2').tofile(f)
    (np.round(m['L']/2048*65535)).astype('<u2').tofile(f)
    m['T'].astype('<u2').tofile(f)
    m['M'].astype(np.uint8).tofile(f)
