# python3 perches.py <baked folder>: adds to land.json where the monkeys may go besides the snow: along the fences and the bath roof,
# and which spots near the bathhouse have something standing on them. It is all measured from the finished meshes. y is up here.
import json,gzip,base64,sys,numpy as np
D=sys.argv[1]+'/';s=json.load(open(D+'scene.json'));L=json.load(open(D+'land.json'));rng=np.random.default_rng(1);pts=[]
for n in('mesh-a','mesh-b','mesh-c'):
    m=s['mesh'][n];b=gzip.decompress(base64.b64decode(json.load(open(D+n+'.json'))));V=np.frombuffer(b[:m['v']*20],'u1').reshape(-1,20);lo=np.array(m['lo']);hi=np.array(m['hi'])
    P=V[:,:6].copy().view('<u2')/65535*(hi-lo)+lo;T=P[np.frombuffer(b[m['v']*20:m['v']*20+m['i']*4],'<u4').reshape(-1,3)][:,:,[0,2,1]]*[1,1,-1]
    T=T[(T[:,:,0].min(1)<8)&(T[:,:,0].max(1)>-8)&(T[:,:,2].min(1)<13)&(T[:,:,2].max(1)>-13)];c=np.ceil(np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1)/.0008).astype(int).clip(3,200000)
    i=np.repeat(np.arange(len(T)),c);u=rng.random((len(i),2));f=u.sum(1)>1;u[f]=1-u[f];pts.append(T[i,0]+(T[i,1]-T[i,0])*u[:,:1]+(T[i,2]-T[i,0])*u[:,1:])
A=np.concatenate(pts);g=.04;W,H_=400,650;ix=((A[:,0]+8)/g).astype(int);iz=((A[:,2]+13)/g).astype(int);ok=(ix>=0)&(ix<W)&(iz>=0)&(iz<H_);top=np.full(W*H_,-9.);np.maximum.at(top,(iz*W+ix)[ok],A[ok,1]);top=top.reshape(H_,W)
def near(x,z,r):a,b=int((x+8)/g),int((z+13)/g);return top[b-r:b+r+1,a-r:a+r+1]
def line(p,q,roof):
    p=np.array(p);q=np.array(q);n=int(np.linalg.norm(q-p)/.12)+1;o=[]
    for i in range(n+1):
        x,z=p+(q-p)*i/n
        if roof: # the lie of the snow there: a plane through what is close by
            k=5;w=near(x,z,k);Z,X=np.mgrid[-k:k+1,-k:k+1]*g;v=w>-9;f=np.linalg.lstsq(np.stack([X[v],Z[v],np.ones(v.sum())],1),w[v],rcond=None)[0];y=f[2];nn=np.array([-f[0],1,-f[1]])
        else:y=np.median(near(x,z,2).max(1 if abs(p[0]-q[0])<abs(p[1]-q[1]) else 0));nn=np.array([0,1.,0])
        o.append([x,y,z,*(nn/np.linalg.norm(nn))])
    o=np.array(o);e=np.pad(o,((2,2),(0,0)),'edge');o[:,1]=np.mean([e[i:len(e)-4+i,1] for i in range(5)],0) if roof else np.maximum(o[:,1],np.mean([e[i:len(e)-4+i,1] for i in range(5)],0))
    return np.round(o,3).tolist()
L['tops']=dict(fenceNW=line((-7.25,-4.2),(-6.36,-1.4),0),fenceW=line((-6.3,-1.0),(-6.3,6.75),0),fenceSW=line((-6.15,7.02),(-4.45,7.04),0),fenceE=line((6.9,1.65),(6.9,6.75),0),fenceSE=line((6.75,7.02),(4.45,7.04),0),
    roofFront=line((-3.65,2.3),(3.65,2.3),1),roofRidge=line((-3.6,4.8),(3.6,4.8),1),roofW=line((-3.72,2.45),(-3.72,6.7),1),roofE=line((3.72,2.45),(3.72,6.7),1))
# a coarse plan of what stands in the way, over the deck and the snow on both sides of it
G=.16;X0,Z0,GW,GH=-6.1,-12.2,81,120;h=np.frombuffer(base64.b64decode(L['h']),'<u2').reshape(L['ny'],L['nx'])/4000-1
zz=-(L['y0']+np.arange(L['ny'])*L['step']);xx=L['x0']+np.arange(L['nx'])*L['step'];h=h.copy();d=(np.abs(xx)[None]<3.5)&((zz>2.62)&(zz<6.95))[:,None];h[d]=np.maximum(h[d],.24);L['h']=base64.b64encode(np.round((h+1)*4000).clip(0,65535).astype('<u2').tobytes()).decode() # the gaps between deck boards are no pits
a=((A[:,0]-L['x0'])/L['step']).round().astype(int);b=((-A[:,2]-L['y0'])/L['step']).round().astype(int);ok=(a>=0)&(a<L['nx'])&(b>=0)&(b<L['ny']);Q=A[ok];up=Q[:,1]-h[b[ok],a[ok]];Q=Q[(up>.13)&(up<1.0)]
i=((Q[:,0]-X0)/G).round().astype(int);j=((Q[:,2]-Z0)/G).round().astype(int);ok=(i>=0)&(i<GW)&(j>=0)&(j<GH);n=np.bincount(j[ok]*GW+i[ok],minlength=GW*GH);B=(n>4)
L['plan']=dict(x=X0,z=Z0,g=G,w=GW,h=GH,shut=base64.b64encode(np.packbits(B).tobytes()).decode());json.dump(L,open(D+'land.json','w'))
for k,v in L['tops'].items():print(k,len(v),v[0][:3],v[-1][:3],'normal',v[len(v)//2][3:])
if len(sys.argv)>2:
    for r in range(60,GH):print(''.join('#' if B[r*GW+c] else '.' for c in range(GW)),round(Z0+r*G,1))
