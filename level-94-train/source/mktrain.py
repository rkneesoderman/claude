import train as K,base64,json
from hp import *
from lod import *
src={k:weld(m) for k,m in K.NODES.items()};print({k:len(m[4]) for k,m in src.items()});hi=sum(len(m[4]) for m in src.values())
F=np.diag([-1.,1,1])
def at(k,off,mir=False):
    P,T=src[k][0],src[k][4];P=P@F.T+[2*K.CX,0,0] if mir else P;return (P+np.array(off),T[:,::-1] if mir else T)
gr=np.array([[-30,0,-30],[30,0,-30],[30,0,30],[-30,0,30]],float);gt=np.array([[0,1,2],[0,2,3]])
oc_out=[(src['coach'][0],src['coach'][4]),(gr,gt)]+[(src['bogie'][0]+[0,0,z],src['bogie'][4]) for z in(-9,9)]
oc_lo=[(src['loco'][0],src['loco'][4]),(gr,gt)]+[(src['bogie'][0]+[0,0,z],src['bogie'][4]) for z in(-5,5)]
oc_in=[at('i_shell',(0,0,0)),at('i_floor',(0,0,0))]
for mir in(0,1):
    for i in range(-3,4): oc_in+=[at('i_win',(0,0,K.ZC+i*K.WPz),mir),at('i_ceil',(0,0,K.ZC+i*K.WPz),mir)]
    for i in range(-3,4): oc_in.append(at('i_seat',(0,0,i*.92),mir))
LODS=dict(coach=(.0035,.016,.07),loco=(.0035,.016,.07),bogie=(.004,.02,.09),axle=(.003,.02),i_win=(.0010,.006,.02),i_ceil=(.0012,.008),i_seat=(.0022,.012,.04),i_floor=(0,),i_shell=(.0016,),i_tray=(.0004,),cab=(.0010,),lever=(.0005,))
OUT={};st={}
for k,es in LODS.items():
    R=[src[k] if e==0 else reduce('tr_'+k+str(l),src[k],e,.004,.12 if l==0 else .05,l>0) for l,e in enumerate(es)]
    if k in('coach','bogie'): oc=oc_out;off=np.array([0,0,0 if k=='coach' else 9])
    elif k=='loco': oc=oc_lo;off=np.zeros(3)
    elif k=='axle': oc=[(src['axle'][0],src['axle'][4])];off=np.zeros(3)
    elif k in('cab','lever'): oc=[(src['cab'][0],src['cab'][4])];off=np.zeros(3) if k=='cab' else np.array([0,.9,0])
    else: oc=oc_in;off=np.array([0,0,K.ZC if k in('i_win','i_ceil') else 0])
    a=ao(oc,[(r[0]+off,r[1]) for r in R],96,3. if k in('coach','loco','bogie','axle') else 1.4)
    for l,(r,x) in enumerate(zip(R,a)):
        if k in('i_win',): x=np.maximum(x,.35)
        if k in('coach','loco'): x=np.where((r[0][:,1]>.9),np.maximum(x,.62),x);x=np.where(np.abs(r[2][:,3]-11)<.5,1.,x) if r[2].shape[1]>3 else x
        if k=='bogie': x=np.maximum(x,.25)
        OUT[k+str(l)]=base64.b64encode(pack(*r,x)).decode();st[k+str(l)]=len(r[4])
print(st);json.dump(OUT,open('train.json','w'));json.dump(dict(high=hi,**st),open('train_stats.json','w'));print('high',hi,'KB',len(json.dumps(OUT))//1024)
