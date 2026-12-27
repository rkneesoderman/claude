import numpy as np,cv2,math
rng=np.random.default_rng(12);Q=lambda q:[cv2.IMWRITE_WEBP_QUALITY,q]
f=np.fromfile('sky_b.f',np.float32).reshape(640,2048,3);f=np.where(f>.8,.8+.2*(1-np.exp(-(f-.8)/.2)),f)
cv2.imwrite('sky_b.jpg',(np.clip(f,0,1)*255+rng.random(f.shape)*.9).astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,91,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
def tn(n,k,s):
    a=np.fft.fft2(rng.normal(size=(n,n)));fx=np.fft.fftfreq(n)[:,None]*n;fy=np.fft.fftfreq(n)[None]*n;r=np.hypot(fx,fy)+1e-6
    a*=(r**-s)*(r>k[0])*(r<k[1]);b=np.fft.ifft2(a).real;return b/b.std()
n=512;sm=lambda a,b,t:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
# wall: board-marked concrete, tie holes, drips (covers 2.4 m)
w=150+9*tn(n,(1,12),1.2)+5*tn(n,(30,256),.2);d=tn(n,(1,30),.9);st=cv2.blur(np.pad(d,((n,0),(0,0)),mode='wrap').astype(np.float32),(1,161))[n:];w-=13*np.clip(st/st.std(),0,3)
for y in(0,256):w[y:y+3]-=34;w[y+3:y+5]+=10
w[:,0:3]-=34;w[:,3:5]+=10
for y in(64,192,320,448):
    for x in(110,400):
        m=np.zeros((n,n),np.float32);cv2.circle(m,(x,y),8,1,-1,cv2.LINE_AA);w=w*(1-m)+88*m
cw=np.stack([w*.985,w*1.0,w*.985],-1);cv2.imwrite('concw.webp',np.clip(cw,0,255).astype(np.uint8),Q(84))
# floor: worn slab with hairline cracks (3.2 m)
g=128+10*tn(n,(1,10),1.2)+6*tn(n,(40,256),.1);c1=np.abs(tn(n,(1,14),1.5));g-=40*np.exp(-(c1/.012)**2)*(sm(.2,1.,tn(n,(1,5),1)));g[0:3]-=40;g[:,0:3]-=40
cv2.imwrite('concf.webp',np.clip(np.stack([g*.98,g,g*.99],-1),0,255).astype(np.uint8),Q(84))
# crate planks
k=np.zeros((256,256,3),np.float32);gr=tn(256,(1,100),.6);gr=cv2.blur(gr.astype(np.float32),(61,1))*4
for i in range(5):
    y0,y1=i*256//5,(i+1)*256//5;v=rng.uniform(.82,1.12);k[y0:y1]=np.array([72,116,160])*v;k[y0:y0+3]*=.35
k*=(1+.10*gr)[...,None]
for x0 in(0,226):k[:,x0:x0+30]=np.array([62,102,146])*(1+.08*gr.T[:,x0:x0+30,None]);k[:,(x0+30 if x0==0 else x0-3):(x0+33 if x0==0 else x0)]*=.4
for x0 in(15,241):
    for i in range(5):cv2.circle(k,(x0,int((i+.5)*51.2)),4,(50,55,60),-1,cv2.LINE_AA)
cv2.imwrite('crate.webp',np.clip(k,0,255).astype(np.uint8),Q(82))
# blue pool mosaic 12x12 (1 m)
b=np.full((n,n,3),(150,128,98),np.float32);t=n/12
for i in range(12):
    for j in range(12):
        q=rng.random();c=np.array([[176,112,40],[196,140,60],[158,92,26],[206,164,92]][rng.choice(4,p=[.4,.3,.2,.1])],np.float32)*rng.uniform(.93,1.07)
        y0,x0,y1,x1=int(j*t+2),int(i*t+2),int((j+1)*t-1),int((i+1)*t-1);b[y0:y1,x0:x1]=c*np.linspace(1.05,.95,y1-y0)[:,None,None]
cv2.imwrite('blue.webp',np.clip(b,0,255).astype(np.uint8),Q(88))
# neon mosaic: tiles of mixed sizes; about a third are lit, in rainbow colours (3.2 m)
N=1024;m=np.zeros((N,N,3),np.float32)+np.array([20,12,16]);gridn=32;u=N//gridn;occ=np.zeros((gridn,gridn),bool)
import colorsys
for y in range(gridn):
    for x in range(gridn):
        if occ[y,x]:continue
        s=1
        for z in rng.permutation([4,3,2,2,1]):
            if x+z<=gridn and y+z<=gridn and not occ[y:y+z,x:x+z].any():s=int(z);break
        occ[y:y+s,x:x+s]=True;lit=rng.random()<(.30 if s<3 else .22);h=((x+y)/64*1.0+rng.normal(0,.13)+.55)%1
        c=np.array(colorsys.hsv_to_rgb(h,.86 if lit else .45,1. if lit else rng.uniform(.26,.42)))[::-1]*255
        a,b2,p=y*u+3,x*u+3,s*u-6;yy,xx=np.mgrid[0:p,0:p]/p-.5;e=1-.42*(np.maximum(abs(yy),abs(xx))*2)**3 if lit else 1.06-.12*(yy+.5)
        m[a:a+p,b2:b2+p]=c*np.asarray(e)[...,None]
cv2.imwrite('neon.webp',np.clip(m,0,255).astype(np.uint8),Q(88))
# blinds (one window): slats, cords, uneven tilt
bl=np.zeros((256,256),np.float32)
for i in range(22):
    y0,y1=int(i*256/22),int((i+1)*256/22);v=rng.uniform(.80,1);bl[y0:y1]=np.linspace(.95,.62,y1-y0)[:,None]*v;bl[y1-2:y1]=.30
for x in(50,205):bl[:,x:x+2]*=.7
bl[:7]=.5;bl[:, :5]=.35;bl[:,-5:]=.35;cv2.imwrite('blinds.webp',np.clip(bl*255,0,255).astype(np.uint8),Q(84))
R=lambda q:cv2.resize(cv2.imread(q),(400,400));cv2.imwrite('dbg.png',np.vstack([cv2.resize(cv2.imread('sky_b.jpg'),(2400,620)),np.hstack([R(q+'.webp') for q in('concw','concf','crate','blue','neon','blinds')])]))
