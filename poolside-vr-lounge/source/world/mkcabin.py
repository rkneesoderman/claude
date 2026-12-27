import cabin as K,base64,json
from hp import *
from lod import *
src={k:weld(m) for k,m in K.NODES.items()};print({k:len(m[4]) for k,m in src.items()},'total one of each',sum(len(m[4]) for m in src.values()))
F=np.diag([-1.,1,1])
def at(k,off,mir=False):
    P,T=src[k][0],src[k][4];P=P@F.T+[3,0,0] if mir else P;return (P+np.array(off),T[:,::-1] if mir else T)
occ=[at('shell',(0,0,0))]
for mir in(0,1):
    for i in range(-5,5): occ.append(at('win',(0,0,i*K.WP),mir))
    for i in range(-3,3): occ.append(at('bin',(0,0,i*K.BL),mir));occ.append(at('psu',(0,0,i*.81),mir))
    for i in range(-2,3): occ.append(at('seat',(0,0,i*.81),mir))
LODS={'win':(.0008,.006,.02),'shade':(.001,.006),'bin':(.0012,.005),'psu':(.0012,.006,.02),'seat':(.0024,.013,.06),'tray':(.0004,),'shell':(.0035,),'floor':(0,)}
OUT={};st={};R={}
for k,es in LODS.items():
    for l,e in enumerate(es): R[k+str(l)]=src[k] if e==0 else reduce(k+str(l),src[k],e,.006,.12 if l==0 else .05,l>0)
occ.append(at('floor',(0,0,0)))
a=ao(occ,[(r[0],r[1]) for r in R.values()],128,1.4)
for (k,r),x in zip(R.items(),a):
    if k[:-1] in('win','shade'): x=np.maximum(x,.35)
    OUT[k]=base64.b64encode(pack(*r,x)).decode();st[k]=len(r[4])
print(st);json.dump(OUT,open('cabin.json','w'));json.dump(dict(high=sum(len(m[4]) for m in src.values()),**st),open('cabin_stats.json','w'));print('KB',len(json.dumps(OUT))//1024)
