import numpy as np,cv2,json,base64,pickle,random,mapbox_earcut as ec,sys
from shapely.geometry import box,Point
OUT='/home/claude/claude/poolside-vr-lounge/rooms/';J={}
b=lambda a:base64.b64encode(a.tobytes()).decode()
for kind in('back','pool'):
    for k in(0,1):
        d=f'{kind}{k}';m=pickle.load(open(d+'/mesh.pkl','rb'));P,UV,L,T,M=[m[q] for q in('P','UV','L','T','M')]
        # walls are told apart from floors for the texture direction; positions to 2 mm
        o=dict(n=len(P),p=b(np.round(P*250).astype('<i2')),u=b(np.round(UV*250).astype('<i2')),l=b(np.round(L/2048*65535).astype('<u2')),m=b(M.astype(np.uint8)),t=b(T.astype('<u2')))
        im=cv2.imread(d+'/light.png');cv2.imwrite(OUT+f'hall_{d}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,90])
        if kind=='pool':
            w=m['water'];V=[];I=[];n=0
            for g in(w.geoms if hasattr(w,'geoms') else [w]):
                r=[np.array(g.exterior.coords)[:-1]]+[np.array(q.coords)[:-1] for q in g.interiors];v=np.concatenate(r);e=np.cumsum([len(q) for q in r]).astype(np.uint32);I.append(ec.triangulate_float64(v,e)+n);V.append(v);n+=len(v)
            o['wp']=b(np.concatenate(V).astype('<f4'));o['wt']=b(np.concatenate(I).astype('<u2'))
            rnd=random.Random(5+k);q=w.buffer(-1.);pts=[]
            while len(pts)<16:
                x,z=rnd.uniform(-46,18),rnd.uniform(2,78)
                if q.contains(Point(x,z)) and all((x-a)**2+(z-c)**2>9 for a,c in pts): pts.append((round(x,1),round(z,1)))
            o['fl']=pts
            # looking up: the light of the ceiling and how high it is
            R=4;wd,ht=70*R,80*R;zb=np.full((ht,wd),99.);C=np.zeros((ht,wd,3),np.float32);li=im[...,::-1].astype(np.float32)/255
            N=m['N'];al={5:3.2}
            for t in T:
                if N[t[0],1]>-.5: continue
                p=P[t][:,[0,2]];p=(p-[-50,0])*R;h=P[t[0],1];x0,y0=np.floor(p.min(0)).astype(int);x1,y1=np.ceil(p.max(0)).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,wd),min(y1,ht)
                D=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(p[1,1]-p[0,1])
                if abs(D)<1e-9 or x1<=x0 or y1<=y0: continue
                X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);a=((X-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(Y-p[0,1]))/D;c=((p[1,0]-p[0,0])*(Y-p[0,1])-(X-p[0,0])*(p[1,1]-p[0,1]))/D;ok=(a>=-1e-6)&(c>=-1e-6)&(a+c<=1.000001)&(h<zb[y0:y1,x0:x1])
                if not ok.any(): continue
                l=L[t[0]]+a[...,None]*(L[t[1]]-L[t[0]])+c[...,None]*(L[t[2]]-L[t[0]]);li_=li[np.clip(l[...,1].astype(int),0,2047),np.clip(l[...,0].astype(int),0,2047)]**2*4*.85
                if M[t[0]]==5: li_=np.full_like(li_,2.2)*[.92,1,1.06]
                zb[y0:y1,x0:x1][ok]=h;C[y0:y1,x0:x1][ok]=li_[ok]
            bad=(zb>50);C[bad]=C[~bad].mean(0)*.7;zb[bad]=5;C=cv2.GaussianBlur(C,(0,0),.8);im2=np.dstack([np.sqrt(np.clip(C/4,0,1))[...,::-1]*255,np.clip(zb/12,0,1)*255]);im2=cv2.resize(im2.astype(np.float32),(256,256),interpolation=cv2.INTER_AREA)
            cv2.imwrite(OUT+f'hall_{d}_up.png',np.clip(im2[...,:3],0,255).astype(np.uint8));o['uh']=b(np.clip(im2[...,3],0,255).astype(np.uint8))
        J[d]=o
json.dump(J,open(OUT+'halls.json','w'))
import shutil
for n in('wall','carpet','ceil','tile'): shutil.copy(n+'.webp',OUT+f'hall_{n}.webp')
