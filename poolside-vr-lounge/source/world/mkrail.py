import rail as K,base64,json,sys
from hp import *
from lod import *
src={k:weld(m) for k,m in K.N.items()};print({k:len(m[4]) for k,m in src.items()})
E_=dict(mast=(.004,.07),signal=(.004,.03),cabinet=(.006,),kmpost=(.004,),xpost=(.004,.03),xarm=(.004,),houseA=(.022,.13,.5),houseB=(.022,.15,.5),houseC=(.022,.13,.5),barn=(.012,.12),silo=(.012,.1),tractor=(.006,.05),bale=(.012,.05),cow=(.008,.05),sheep=(.008,.04),turb=(.03,.3),rotor=(.03,.2),pylon=(.0,.45),boat=(.008,),oak=(.03,.22,.6),oak2=(.03,.18,.5),poplar=(.03,.18),fir=(.02,.16),bush=(.02,.09,.22),tuft=(0,),bloom=(0,),plat=(.004,.06),canopy=(.004,.03),bench=(.003,.02),lampost=(.005,.03),nameb=(.004,),hangs=(.004,),halt=(.008,.06),shed=(.008,.20),hallw=(.008,.12),kiosk=(.006,.04),olive=(.015,.07),via=(.008,.18),truss=(.006,.05),pier=(.02,),portal=(.01,.1),tlamp=(.004,),pcol=(.01,),parch=(.008,),slide=(.010,),pstep=(.006,),ring=(.006,),ball=(.008,),wallp=(0,),wheat=(0,),corn=(0,),lav=(0,),sunf=(0,))
gr=np.array([[-60,0,-60],[60,0,-60],[60,0,60],[-60,0,60]],float);gt=np.array([[0,1,2],[0,2,3]]);O={}
for k,es in E_.items():
    if k in('tuft','bloom','wheat','corn','lav','sunf'): pass
    R=[src[k] if e==0 else reduce('rl_'+k+str(l),src[k],e,.004,.3 if l==0 else .1,l>0) for l,e in enumerate(es)]
    oc=[(src[k][0],src[k][4])]
    if k not in('via','truss','pier','portal','tlamp','rotor','shed','hallw','plat','canopy','xarm','hangs','pcol','parch','slide','pstep','ring'): oc.append((gr-[0,.02,0],gt))
    if k in('via','truss','plat'): L=12 if k!='plat' else 10;oc+=[(src[k][0]+[0,0,s*L],src[k][4]) for s in(1,-1)]
    a=ao(oc,[(r[0],r[1]) for r in R],64 if len(src[k][4])<60000 else 40,2.2)
    for l,(r,x) in enumerate(zip(R,a)): x=np.maximum(x,.30);O[k+str(l)]=base64.b64encode(pack(*r,x)).decode()
    print(k,[len(r[4]) for r in R],flush=True)
json.dump(O,open('rail.json','w'));print('KB',len(json.dumps(O))//1024)
