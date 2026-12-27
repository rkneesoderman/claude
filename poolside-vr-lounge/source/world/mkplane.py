import plane,json,base64,numpy as np
from lod import *
src={k:weld(m) for k,m in plane.NODES.items()}
occ=[]
for k,(P,N,C,U,T) in src.items():
    if k=='trim': continue
    if k=='fan':
        for s in(1,-1): occ.append((P+[s*plane.EX,plane.EY,plane.EZ],T))
    else: occ.append((P,T))
occ.append((np.array([[-40,plane.GY,-10],[40,plane.GY,-10],[40,plane.GY,60],[-40,plane.GY,60]],float),np.array([[0,1,2],[0,2,3]])))
OUT={};S={}
for lod,errs in(('0',dict(trim=.0022,body=.0036,wing=.0016,eng=.0022,fan=.0020,gear=.0040,nose=.0040,_=.0014)),('1',dict(trim=.02,body=.012,wing=.010,eng=.012,fan=.010,gear=.016,nose=.014,_=.008))):
    R={k:reduce(k+lod,m,errs.get(k.rstrip('LR') if k not in('fan','nose') else k,errs['_']),.004,.2 if lod=='0' else .12,prune=lod!='0') for k,m in src.items()}
    off={k:(np.array([plane.EX,plane.EY,plane.EZ]) if k=='fan' else 0) for k in R}
    a=ao(occ,[(R[k][0]+off[k],R[k][1]) for k in R],96 if lod=='0' else 48,3.);tot=0
    for (k,r),x in zip(R.items(),a):
        if k[:4] in('flap','spoi','slat','trim'): x=np.maximum(x,.62)
        OUT[k+lod]=base64.b64encode(pack(*r,x)).decode();tot+=len(r[4])
    S[lod]=tot;print('LOD',lod,'triangles',tot)
al=plane.Mesh()
for k,m in plane.NODES.items():
    if k=='fan':
        for q in(1,-1): al.put(m,off=(q*plane.EX,plane.EY,plane.EZ))
    else: al.put(m)
r=reduce('all2',weld(al),.11,.002,.05,True);x=ao(occ,[(r[0],r[1])],48,3.)[0];OUT['all2']=base64.b64encode(pack(*r,x)).decode();S['2']=len(r[4])
OUT['hinge']=plane.HINGE;r=reduce('all3',weld(al),.05,.0035,.03,'sloppy');x=ao(occ,[(r[0],r[1])],48,3.)[0];OUT['all3']=base64.b64encode(pack(*r,x)).decode();json.dump(OUT,open('plane.json','w'));json.dump(dict(high=sum(len(m[4]) for m in src.values())+41328,**S),open('plane_stats.json','w'));print(S,'KB',len(json.dumps(OUT))//1024)
