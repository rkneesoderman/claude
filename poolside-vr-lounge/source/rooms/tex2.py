import numpy as np,cv2,math
rng=np.random.default_rng(3)
f=np.fromfile('sky.f',np.float32).reshape(1024,4096,3)
az=(np.arange(4096)+.5)/4096*2*np.pi;az=np.where(az>np.pi,az-2*np.pi,az)[None];el=((1-(np.arange(1024)+.5)/1024)**2*np.pi/2)[:,None]
for k,rr,hh,ww_,sg in((0,150,30,26,.6),(1,165,22,17,-.5)):
    q=(az+1.25)/2.5;y=hh+np.sin(q*5+k*2)*13*sg+q*12;w_=ww_*np.clip(np.sin(np.clip(q,0,1)*np.pi),0,1)**.7*(.55+.45*np.sin(q*4+k))+1e-3
    v=(np.tan(np.minimum(el,1.4))*rr-y)/w_;sm=lambda a,b,t:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
    al=(np.clip(v,0,1)**2.5*sm(1,.95,v)+.25*sm(0,.1,v)*np.clip(1-v,0,1))*sm(0,.25,q)*sm(1,.7,q)*(v>0)*(v<1)*.6
    c_=np.stack([.55+.3*np.clip(q,0,1)+0*v,1+0*v+0*q,.62+.38*np.clip(q,0,1)+0*v],-1);f=f*(1-al[...,None])+c_*al[...,None]
f=np.where(f>.8,.8+.2*(1-np.exp(-(f-.8)/.2)),f);cv2.imwrite('sky.jpg',(np.clip(f,0,1)*255+rng.random(f.shape)*.9).astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,88,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
def tn(n,k,s): # tileable noise
    a=np.fft.fft2(rng.normal(size=(n,n)));fx=np.fft.fftfreq(n)[:,None]*n;fy=np.fft.fftfreq(n)[None]*n;r=np.hypot(fx,fy)+1e-6
    a*=(r**-s)*(r>k[0])*(r<k[1]);b=np.fft.ifft2(a).real;return b/b.std()
import cairocffi as c
# wallpaper: alternating bands, thin rules, and a column of small stacked chevrons
n=512;s=c.ImageSurface(c.FORMAT_RGB24,n,n);x=c.Context(s)
def col(h):x.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(0,2,4)])
col('d9c36b');x.paint();W=n/4
for i in range(4):
    X=i*W
    col('cfb75c');x.rectangle(X+W*.5,0,W*.5,n);x.fill()
    col('b79d45');[ (x.rectangle(X+W*q-1.1,0,2.2,n),x.fill()) for q in(.02,.48,.54,.96)]
    col('b1963f');x.set_line_width(4.2);x.set_line_join(c.LINE_JOIN_MITER)
    for k in range(-1,9):
        y=k*n/8+(n/16 if i%2 else 0);m=X+W*.25
        for d in(0,15): x.move_to(m-17,y+16+d);x.line_to(m,y+d);x.line_to(m+17,y+16+d);x.stroke()
a=np.frombuffer(s.get_data(),np.uint8).reshape(n,n,4)[...,:3].astype(np.float32).copy()
a*=(1+.018*tn(n,(1,8),1)+.022*tn(n,(40,256),.2))[...,None];cv2.imwrite('wall.webp',np.clip(a,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
b=1+.045*tn(n,(1,10),1.1)+.10*tn(n,(30,256),.1);car=np.array([96,146,172],np.float32)[None,None]*np.clip(b,.5,1.5)[...,None];cv2.imwrite('carpet.webp',np.clip(car,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
# ceiling tile, 2x2 tiles, pinholes + T-bar
t=np.full((n,n,3),(214,232,236),np.float32)*(1+.012*tn(n,(3,60),.6))[...,None];u=t.astype(np.uint8).copy()
for _ in range(2600): p=tuple(int(v) for v in rng.integers(0,n*16,2));cv2.circle(u,p,int(rng.uniform(10,26)),(168,186,190),-1,cv2.LINE_AA,4)
for i in(0,n//2):
    for w,cl in((9,(150,166,170)),(6,(226,238,240))):
        for ax in(0,1):
            for o in range(-w,w):
                (u.__setitem__((slice(None),(i+o)%n),cl) if ax else u.__setitem__(((i+o)%n,slice(None)),cl))
cv2.imwrite('ceil.webp',u,[cv2.IMWRITE_WEBP_QUALITY,84])
# grass seen from above/afar
s=c.ImageSurface(c.FORMAT_RGB24,n,n);x=c.Context(s);x.set_source_rgb(.20,.47,.05);x.paint()
for _ in range(15000):
    p=rng.random(2)*n;l=rng.uniform(8,24);an=rng.normal(-pi/2 if False else -1.57,.55);v=rng.uniform(.65,1.35);q=rng.random();x.set_source_rgb(min(1,(.22+.25*q)*v),min(1,(.56+.14*q)*v),.07*v);x.set_line_width(rng.uniform(1.4,3))
    for ox in(-n,0,n):
        for oy in(-n,0,n):
            if -30<p[0]+ox<n+30 and -30<p[1]+oy<n+30:x.move_to(p[0]+ox,p[1]+oy);x.rel_line_to(l*math.cos(an),l*math.sin(an));x.stroke()
a=np.frombuffer(s.get_data(),np.uint8).reshape(n,n,4)[...,:3];cv2.imwrite('grass.webp',a,[cv2.IMWRITE_WEBP_QUALITY,80])
# leaves: layered glossy leaflets, dark gaps underneath
s=c.ImageSurface(c.FORMAT_RGB24,n,n);x=c.Context(s);x.set_source_rgb(.03,.16,.03);x.paint()
for k in range(5200):
    lay=k/5200;p=rng.random(2)*n;L_=rng.uniform(13,25);an=rng.random()*6.28;v=.30+.75*lay*rng.uniform(.8,1.15)
    for ox in(-n,0,n):
        for oy in(-n,0,n):
            if -30<p[0]+ox<n+30 and -30<p[1]+oy<n+30:
                x.save();x.translate(p[0]+ox,p[1]+oy);x.rotate(an)
                for sg,q in((1,1.),(-1,1.28)):
                    x.set_source_rgb(min(1,.27*v*q),min(1,.62*v*q),.08*v);x.move_to(0,0);x.curve_to(L_*.3,sg*L_*.42,L_*.75,sg*L_*.34,L_,0);x.close_path();x.fill()
                x.restore()
cv2.imwrite('leaf.webp',np.frombuffer(s.get_data(),np.uint8).reshape(n,n,4)[...,:3],[cv2.IMWRITE_WEBP_QUALITY,80])
P=lambda q:cv2.resize(cv2.imread(q),(512,512));cv2.imwrite('dbg.png',np.vstack([cv2.resize(cv2.imread('sky.jpg'),(2048,560)),np.hstack([P('wall.webp'),P('carpet.webp'),P('ceil.webp'),P('grass.webp')])]))
