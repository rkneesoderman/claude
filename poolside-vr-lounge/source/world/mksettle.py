import settle as K,base64,json,sys
from hp import *
from lod import *
src={k:weld(m) for k,m in K.N.items()};print({k:len(m[4]) for k,m in src.items()})
E_=dict(church=(.03,.16,.6),farmh=(.025,.15,.5),terr=(.025,.16,.5),shop=(.02,.14,.5),wareh=(.02,.2,.8),works=(.03,.2,.8),stack=(.03,.25),tanks=(.03,.2,.7),cont=(.015,.12,.5),hangar=(.03,.25,.9),glass=(.015,.12),obarn=(.02,.15),swall=(0,),pfence=(.0,.04),fgate=(.004,),fbridge=(.012,.08),bins=(.02,.15),cross=(.01,.08),substn=(.012,.12),birch=(.03,.18,.5),cypr=(.01,.12))
gr=np.array([[-60,0,-60],[60,0,-60],[60,0,60],[-60,0,60]],float);gt=np.array([[0,1,2],[0,2,3]]);O={}
for k,es in E_.items():
    R=[src[k] if e==0 else reduce('st_'+k+str(l),src[k],e,.002,.3 if l==0 else .1,l>0) for l,e in enumerate(es)]
    oc=[(src[k][0],src[k][4]),(gr-[0,.02,0],gt)];a=ao(oc,[(r[0],r[1]) for r in R],48,3.)
    for l,(r,x) in enumerate(zip(R,a)): O[k+str(l)]=base64.b64encode(pack(*r,np.maximum(x,.32))).decode()
    print(k,[len(r[4]) for r in R],flush=True)
r=src['swallb'];a=ao([(r[0]*[.9,1,1],r[4]),(gr-[0,.02,0],gt)],[(r[0],r[1])],48,3.)[0];O['swall1']=base64.b64encode(pack(*r,np.maximum(a,.75))).decode()
json.dump(O,open('settle.json','w'));print('KB',len(json.dumps(O))//1024)
