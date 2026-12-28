import decor as K,base64,json,sys
from hp import *
from lod import *
only=set(sys.argv[1:]);src={}
for k,m in K.N.items():
    if only and k not in only: continue
    q=m.get();bad=~np.isfinite(q[0]).all(1)|~np.isfinite(q[1]).all(1)
    if bad.any(): print('NaN in',k,bad.sum())
    src[k]=weld(m)
E_=dict(forklift=(.0022,.012),pallet=(.002,),palstack=(.004,),crate=(.002,.012),drum=(.0015,),cone=(.0015,),exting=(.0012,),rack=(.004,.015),spool=(.003,),swivel=(.0012,),lawnchair=(.001,),lounger=(.0015,),ring=(.001,),ladder=(.0012,),lifebuoy=(.0015,),guard=(.003,),bulk=(.0015,),fwin=(.003,),socket=(.0005,),cooler=(.0015,),wagon=(.0025,.012),mailbox=(.0012,),hydrant=(.0015,),wheelie=(.002,),picket=(.002,),hooklamp=(.002,),lantern=(.001,),bench2=(.0015,),palm=(.0015,),snake=(0,),soda=(.0018,),arcade=(.0012,),fountain=(.0025,),kiosk=(.0018,),stag1=(.004,.012),stag2=(.004,.012),stag3=(.004,.012),brain1=(.006,.014),brain2=(.006,.014),plate=(.006,.035),fan=(.0025,.007),tubes=(.003,),anem=(.005,),kelp=(.004,.02),rock1=(.010,.02),rock2=(.010,.02),clam=(.003,),star=(.002,),dolphin=(.002,),turtle=(.0025,),helmet=(.0012,),ballchair=(.004,),pod=(.0012,),pflower=(.0012,),lotus=(.0015,),gate=(.0015,.006),case=(.0012,))
floorless='ring ladder lifebuoy bulk fwin socket ballchair pod pflower lotus helmet dolphin turtle fountain'.split()
gr=np.array([[-60,0,-60],[60,0,-60],[60,0,60],[-60,0,60]],float);gt=np.array([[0,1,2],[0,2,3]])
try:O=json.load(open('decor.json')) if only else {}
except Exception:O={}
for k in src:
    es=E_[k];R=[src[k] if e==0 else reduce('dc_'+k+str(l),src[k],e,.004,.3,l>0) for l,e in enumerate(es)]
    _oc=[(src[k][0],src[k][4])]+([] if k in floorless else [(gr-[0,.004,0],gt)]);a=[np.maximum(x,y) for x,y in zip(ao(_oc,[(r[0],r[1]) for r in R],64,1.0),ao(_oc,[(r[0],-r[1]) for r in R],64,1.0))]
    for l,(r,x) in enumerate(zip(R,a)): O[k+str(l)]=base64.b64encode(pack(*r,np.maximum(x,.5 if k in('lotus','ballchair') else .22))).decode()
    print(k,[len(r[4]) for r in R],flush=True)
RJ=json.load(open('rail.json'))
for a,b in(('houseA0','hA0'),('houseA1','hA1'),('houseB0','hB0'),('houseB1','hB1'),('houseC0','hC0'),('houseC1','hC1'),('oak0','oakA0'),('oak20','oakB0'),('bush0','bushA0')): O[b]=RJ[a]
json.dump(O,open('decor.json','w'));print('KB',len(json.dumps(O))//1024)
