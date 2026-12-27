import numpy as np,cv2,sys
r=int(sys.argv[1])
def load(n,res):return np.fromfile(n,np.float32).reshape(res,res,3),np.fromfile(n+'.id',np.int32).reshape(res,res)
I,ii=load('ind.f',r);D,di=load('sun.f',2048)
def blur(img,ids,s):
    # chart-aware gaussian: neighbours only count inside the same chart
    acc=img.copy();w=np.ones(ids.shape,np.float32);w[ids<0]=0;acc[ids<0]=0;out=acc.copy();ww=w.copy()
    R=int(s*2.5+.5);pi=np.pad(img,((R,R),(R,R),(0,0)));pd=np.pad(ids,R,constant_values=-9);h,wd=ids.shape
    for dy in range(-R,R+1):
        for dx in range(-R,R+1):
            if dx==dy==0 or dx*dx+dy*dy>R*R:continue
            m=(pd[R+dy:R+dy+h,R+dx:R+dx+wd]==ids)&(ids>=0);g=np.exp(-(dx*dx+dy*dy)/(2*s*s))*m
            out+=pi[R+dy:R+dy+h,R+dx:R+dx+wd]*g[...,None].astype(np.float32);ww+=g.astype(np.float32)
    ww[ww==0]=1;return out/ww[...,None]
I=blur(I,ii,4.2*r/1024)
def dilate(img,mask,n):
    img=img.copy();m=(mask).astype(np.float32);img[m==0]=0
    k=np.ones((3,3),np.float32)
    for _ in range(n):
        a=cv2.filter2D(img,-1,k,borderType=cv2.BORDER_CONSTANT);b=cv2.filter2D(m,-1,k,borderType=cv2.BORDER_CONSTANT)
        t=(m==0)&(b>0);img[t]=a[t]/b[t][:,None];m[t]=1
    return img
I=dilate(I,ii>=0,3);D=dilate(D,di>=0,5)*np.array([.74,.70,.62],np.float32)
f=np.maximum(cv2.resize(I,(2048,2048),interpolation=cv2.INTER_LINEAR),0)+D
print('max',f.max(),'median',np.median(f[di>=0]))
e=np.sqrt(np.clip(f/4.,0,1))*255+np.random.default_rng(1).random(f.shape)-.5
im=np.clip(e+.5,0,255).astype(np.uint8)[...,::-1]
cv2.imwrite('light.png',im);cv2.imwrite('light.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,94,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]);cv2.imwrite('light_v.jpg',cv2.resize(im,(1024,1024)))
