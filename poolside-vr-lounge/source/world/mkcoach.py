import coach as K,base64,json,sys
from hp import *
from lod import *
only=set(sys.argv[1:]);src={}
for k,m in K.N.items():
    if only and k not in only: continue
    if not (np.isfinite(m.get()[0]).all() and np.isfinite(m.get()[1]).all()): print('NaN',k)
    src[k]=weld(m)
print({k:len(m[4]) for k,m in src.items()});F=np.diag([-1.,1,1])
def at(k,off,mir=False):
    if k not in src: src[k]=weld(K.N[k])
    P,T=src[k][0],src[k][4];P=P@F.T+[2*K.CX,0,0] if mir else P;return (P+np.array(off),T[:,::-1] if mir else T)
LODS=dict(b_bay=(.0009,.006,.02),b_seat=(.0022,.011,.04),b_floor=(0,),b_shell=(.0012,),b_tray=(.0005,),b_front=(.0010,),b_guide=(.001,),b_dseat=(.003,),b_wheel=(.0007,),b_cap=(.0025,),bus=(.007,.022,.10),sedan=(.012,.05,.22),suv=(.012,.05,.22),pickup=(.012,.05,.22),truck=(.014,.04,.12),rv=(.007,.035,.11))
gr=np.array([[-30,0,-30],[30,0,-30],[30,0,30],[-30,0,30]],float);gt=np.array([[0,1,2],[0,2,3]]);oc_in=None
try:O=json.load(open('coach.json')) if only else {}
except Exception:O={}
ks=[k for k in LODS if not only or k in only]
if any(k.startswith('b_') for k in ks):
    oc_in=[at('b_shell',(0,0,0)),at('b_floor',(0,0,0)),at('b_front',(0,0,0)),at('b_dseat',(0,0,0)),at('b_guide',(0,0,0))]
    for mir in(0,1): oc_in+=[at('b_bay',(0,0,.02+i*K.PB),mir) for i in range(-1,4)]+[at('b_seat',(0,0,i*.84),mir) for i in range(-2,5)]
for k in ks:
    es=LODS[k];R=[src[k] if e==0 else reduce('co_'+k+str(l),src[k],e,.004,.14 if l==0 else .05,l>0) for l,e in enumerate(es)]
    if k in('b_cap','b_wheel'): oc=[(src[k][0],src[k][4])]
    elif k.startswith('b_'): oc=oc_in
    else: oc=[(src[k][0],src[k][4]),(gr,gt)]
    off=np.array([0,0,.02]) if k=='b_bay' else np.zeros(3);rn=64 if k.startswith('b_') else 48;rad=1.3 if k.startswith('b_') else 2.6
    a=[np.maximum(x,y) for x,y in zip(ao(oc,[(r[0]+off,r[1]) for r in R],rn,rad),ao(oc,[(r[0]+off,-r[1]) for r in R],rn,rad))]
    for l,(r,x) in enumerate(zip(R,a)): O[k+str(l)]=base64.b64encode(pack(*r,np.maximum(x,.35 if k=='b_bay' else .24))).decode()
    print(k,[len(r[4]) for r in R],flush=True)
json.dump(O,open('coach.json','w'));print('KB',len(json.dumps(O))//1024)
