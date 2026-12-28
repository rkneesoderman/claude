import roadside as K,base64,json,sys
from hp import *
from lod import *
only=set(sys.argv[1:]);src={}
for k,m in K.N.items():
    if only and k not in only: continue
    q=m.get()
    if not (np.isfinite(q[0]).all() and np.isfinite(q[1]).all()): print('NaN',k)
    src[k]=weld(m)
E_=dict(grail=(.002,.012),delin=(.004,),hlamp=(.006,.05),dlamp=(.006,.05),slamp=(.006,.04),gantry=(.01,.06),spd=(.004,),chevs=(.004,),tlight=(.006,.04),sag1=(.012,.06,.2),sag2=(.012,.06,.2),sag3=(.012,.06),prick=(.008,.03),sage=(0,),dgrass=(0,),joshua=(.02,.10),palm1=(.0,),palm2=(.0,),palmA=(0,),palmB=(0,),pine1=(.03,.22,.9),pine2=(.03,.2,.8),pine3=(.03,.25,1.),redw=(.03,.25,1.),fern=(.004,.05),bould1=(.02,.10),bould2=(.015,.08),gbould=(.02,.10),mesa1=(.5,4.),mesa2=(.5,4.),butte=(.4,3.),arch=(.08,.6),tw1=(.03,.3,1.2),tw2=(.03,.3,1.2),tw3=(.03,.3,1.2),bl1=(.02,.2,.8),bl2=(.02,.2,.8),bl3=(.02,.2,.8),bstn=(.012,.12),btow=(.03,.3),bdeck=(.012,.09),tport=(.02,),bh1=(.012,.10,.4),bh2=(.012,.10,.4),bh3=(.012,.10,.4),umbr=(.008,.05),lguard=(.012,.08),lighth=(.02,.12),sail=(.02,.1),pier=(.03,.25),wheel=(.05,.25),gondo=(.03,),diner=(.012,.09),dsign=(.01,.08),fuel=(.012,.09),picn=(.01,),motel=(.012,.10),msign=(.01,.08),wtow=(.03,.2),wmill=(.01,.08),wfan=(.01,),dead=(.02,.12),dpole=(.008,.06))
for i in range(8): E_['sgn%d'%i]=(.005,)
for i in range(4): E_['bill%d'%i]=(.012,.08)
gr=np.array([[-90,0,-90],[90,0,-90],[90,0,90],[-90,0,90]],float);gt=np.array([[0,1,2],[0,2,3]])
try:O=json.load(open('roadside.json')) if only else {}
except Exception:O={}
fl='gantry bdeck btow wheel gondo wfan pier sail lighth'.split();st={}
for k in E_:
    if only and k not in only: continue
    es=E_[k];R=[src[k] if e==0 else reduce('rs_'+k+str(l),src[k],e,.02 if e>.05 else .004,.3 if l==0 else .1,l>0) for l,e in enumerate(es)]
    oc=[(src[k][0],src[k][4])]+([] if k in fl else [(gr-[0,.03,0],gt)]);big=k[:2] in('tw','bl','me','bu','ar') and k not in('bould1','bould2')
    f=lambda s:ao(oc,[(r[0],s*r[1]) for r in R],40,14. if big else 2.4);a=[np.maximum(x,y) for x,y in zip(f(1),f(-1))]
    for l,(r,x) in enumerate(zip(R,a)): O[k+str(l)]=base64.b64encode(pack(*r,np.maximum(x,.34))).decode()
    st[k]=[len(r[4]) for r in R]
for a,b in(('palmA0','palm11'),('palmB0','palm21')):
    if a in O: O[b]=O.pop(a)
print(st);json.dump(O,open('roadside.json','w'));print('KB',len(json.dumps(O))//1024)
