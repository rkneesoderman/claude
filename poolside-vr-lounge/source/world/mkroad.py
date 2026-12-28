"""the bus route: a closed loop driven clockwise, so your window looks outward. heights, ground kinds and distance maps on a 50 m grid"""
import numpy as np,json,base64,cv2
from scipy.ndimage import gaussian_filter1d,gaussian_filter,zoom
from scipy.spatial import cKDTree
rs=np.random.RandomState(12)
ph=np.linspace(0,2*np.pi,20001)[:-1];r=3900+420*np.sin(2*ph+.6)+250*np.sin(3*ph+2.1)+120*np.sin(5*ph+.4)+48*np.sin(9*ph+1.)+20*np.sin(14*ph+2.)
X=r*np.sin(ph);Z=-r*np.cos(ph);P=np.c_[X,Z];d=np.r_[0,np.cumsum(np.hypot(*(np.roll(P,-1,0)-P).T))];LEN0=d[-1];u=d[:-1]/LEN0*24000;wg=lambda a,b,e:np.clip((u-a)/e,0,1)*np.clip((b-u)/e,0,1);r=r+46*np.sin(u/143)*wg(4700,6900,600)+44*np.sin(u/150+1)*wg(8300,11700,600)+40*np.sin(u/155)*wg(12600,16800,600)+30*np.sin(u/190)*wg(17500,21500,800);X=r*np.sin(ph);Z=-r*np.cos(ph);P=np.c_[X,Z];d=np.r_[0,np.cumsum(np.hypot(*(np.roll(P,-1,0)-P).T))];LEN0=d[-1];N=int(LEN0/10);LEN=LEN0;s=np.arange(N)*LEN/N
P=np.c_[np.interp(s,d,np.r_[X,X[0]]),np.interp(s,d,np.r_[Z,Z[0]])]
T=np.roll(P,-1,0)-np.roll(P,1,0);h=np.unwrap(np.arctan2(-T[:,0],-T[:,1]));k=np.gradient(h)/(LEN/N);print('LEN',LEN,'min radius',1/np.abs(k[2:-2]).max())
km=LEN/24000. # segment table is written for 24 km
S=lambda a:a*km
hk=[(0,6),(2300,6),(3000,44),(4150,44),(4700,26),(5600,34),(6500,20),(7100,6.5),(8000,6.5),(8700,40),(10200,120),(11500,205),(12400,225),(13600,170),(14300,150),(15000,150),(16500,118),(18000,96),(19000,96),(20500,60),(21800,22),(22600,6),(24000,6)]
y=np.interp(s,[S(a) for a,_ in hk],[b for _,b in hk]);y=gaussian_filter1d(y,16,mode='wrap')
def band(x,a,b,e): x=np.asarray(x,float);return np.clip((x-S(a))/S(e),0,1)*np.clip((S(b)-x)/S(e),0,1)
G=261;CS=50.;OX=-6500.;gx=OX+np.arange(G)*CS;XX,ZZ=np.meshgrid(gx,gx) # row = z
def noise(n,seed,oc=4):
    q=np.random.RandomState(seed);o=np.zeros((G,G))
    for i in range(oc): m=max(4,n*2**i);a=q.rand(m+3,m+3);o+=zoom(a,(G/(m)+.6),order=3)[:G,:G]*.5**i
    o-=o.min();return o/o.max()
n1,n2,n3,n4=noise(5,1),noise(9,2,4),noise(18,3,4),noise(7,4,3);rid=1-np.abs(2*noise(8,8,5)-1)
tr=cKDTree(P);dist,ix=tr.query(np.c_[XX.ravel(),ZZ.ravel()]);ix=ix.reshape(G,G);dist=dist.reshape(G,G);sg=s[ix];hh=h[ix];lat=(XX-P[ix,0])*np.cos(hh)-(ZZ-P[ix,1])*np.sin(hh);L=lat<0;ry=y[ix];R0=np.hypot(XX,ZZ)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
sea=np.clip(band(sg,2500,8900,500),0,1);bay=band(sg,2750,4350,160);forest=band(sg,8300,14900,900);desert=band(sg,14300,21000,1000);plain=band(sg,20000,22600,900);city=np.maximum(band(sg,-1e4,2350,150),band(sg,22300,1e5,300));town=band(sg,6750,8050,200);tun=band(sg,11850,12420,40)
H=np.zeros((G,G))
# inland side
inl=ry+ (n2-.45)*14*sm(20,300,dist)+sm(150,1500,dist)*(60+260*n1*rid)*(1-city*.85)+sm(1100,2600,dist)*rid*430*(1-.4*desert)*(1-.5*city)
inl+=forest*sm(16,240,dist)*(55+70*n3)
inl=inl*(1-desert)+desert*(ry+(n3-.5)*12*sm(30,300,dist)+sm(900,2400,dist)*(70+330*rid*n1))
# outer side
out=ry+(n2-.45)*14*sm(20,300,dist)+sm(900,3000,dist)*330*rid*(1-city)
lk=ry-sm(18,150,dist)*62;lk=np.where(dist>420,np.maximum(lk,ry-62+sm(620,1500,dist)*(260+360*rid)),lk);out=out*(1-forest)+forest*lk
out=out*(1-desert)+desert*(ry+(n3-.5)*10*sm(30,300,dist)+sm(1500,3600,dist)*(40+260*rid*n1)-8*sm(20,200,dist)*n2)
cl=26+70*n3 # width of the headland
so=np.where(dist<cl,ry-3*sm(8,cl,dist),ry-(ry+16)*sm(0,1,(dist-cl)/(28+ry*.55)));bch=ry-(ry+7)*sm(34,190,dist);so=so*(1-town)+bch*town;so=np.where(dist>420,-26,so)
out=out*(1-sea)+sea*so
H=np.where(L,out,inl)
H=np.where((bay>0)&(~L),H*(1-bay)+bay*np.where(dist<950,-14,-14+sm(950,1500,dist)*(120+300*rid)),H)
H=H*(1-tun)+tun*np.maximum(H,ry+34*(1-sm(60,210,dist))+H*0+ (H-ry)*sm(60,300,dist))
# the sea wraps the outside all along the coast angles; far outside rim
H=H*(1-city)+city*(ry+(H-ry)*sm(1200,2400,dist)*.6)
dr=np.minimum(1,dist/16);H=ry*(1-dr)+H*dr if 0 else np.where(dist<14,ry,H)
fa=sm(500,1100,dist)*(~L);H=H*(1-fa)+gaussian_filter(H,7)*fa+fa*(rid-.5)*120*sm(900,2000,dist);sf=gaussian_filter(H,.8);w=sm(90,200,dist)*(1-0*sea);H=H*(1-w)+sf*w;H=np.clip(H,-30,1500)
# ground kinds
bw=band(sg,2790,4310,70)*(dist<900);H=H*(1-bw)+bw*(-16)
sand=np.clip(np.where(L,sea,0)*sm(9,1,H)*(H>-9),0,1);sand=np.maximum(sand,np.where(L,town,0)*sm(18,52,dist)*(H>-9));B=np.stack([desert,forest,city,np.maximum(sand,0)],-1);B[...,:3]=gaussian_filter(B[...,:3],(2.5,2.5,0))
img=(np.clip(B,0,1)*255).astype(np.uint8)
json.dump(dict(len=LEN,km=km,p=[[round(float(a),2),round(float(b),2)] for a,b in P],y=[round(float(v),2) for v in y],g=G,cs=CS,o=OX,h=base64.b64encode(np.round((H+40)*30).astype('<u2').tobytes()).decode(),b=base64.b64encode(img.tobytes()).decode(),d=base64.b64encode(np.clip(dist,0,255).astype(np.uint8).tobytes()).decode()),open('road.json','w'))
import os;print('KB',os.path.getsize('road.json')//1024,'H',H.min(),H.max(),'grade',np.abs(np.gradient(y)/(LEN/N)).max())
im=cv2.applyColorMap((np.clip((H+30)/700,0,1)*255).astype(np.uint8),cv2.COLORMAP_VIRIDIS);im[H<0]=(140,70,20);im=cv2.resize(im,(783,783),interpolation=cv2.INTER_NEAREST);q=((P-OX)/CS*3).astype(int);cv2.polylines(im,[q],True,(255,255,255),2)
for a in range(0,24): i=int(S(a*1000)/LEN*N);cv2.putText(im,str(a),tuple(int(v) for v in q[i]),0,.6,(0,0,255),2)
cv2.imwrite('road.jpg',im)
