import japan as K,base64,json,sys
from hp import *
from lod import *
only=set(sys.argv[1:]);src={k:weld(m) for k,m in K.N.items() if not only or k in only};print({k:len(m[4]) for k,m in src.items()})
E_=dict(jhA=(.012,.10,.4),jhB=(.012,.10,.4),konbini=(.008,.10),zakA=(.015,.12,.6),zakB=(.015,.12,.6),zakC=(.015,.12,.6),danchi=(.03,.18,.7),minka=(.02,.15),jpole=(.005,.05,.16),vend=(.006,),postbox=(.006,),kei=(.006,.05),fumi=(.004,.03),fumiarm=(.004,),torii=(.006,.05),torii_s=(.006,.04),torii_w=(.02,.12),jlantern=(.006,.03),shrine=(.014,.14),temple=(.018,.18),pagoda=(.035,.2,.7),castle=(.06,.3),redbridge=(.008,.06),koi=(.006,.05),sakura=(.02,.13,.42),sakura2=(.02,.13,.40),jlowA=(0,),jlowB=(0,),jlowC=(0,),matsu=(.025,.12),sugi=(.05,.30,1.0),bamboo=(.03,.15,.45),tea=(.03,.30),rice=(0,),scare=(.008,),nano=(0,),pstone=(0,),azalea=(.01,.10),jsta=(.010,.10),jname=(.004,),jtower=(.05,.6),bnose=(.006,.05),bmid=(.006,.05))
for i in range(4):E_['jshop%d_'%i]=(.010,.10,.45)
gr=np.array([[-60,0,-60],[60,0,-60],[60,0,60],[-60,0,60]],float);gt=np.array([[0,1,2],[0,2,3]])
try:O=json.load(open('japan.json')) if only else {}
except Exception:O={}
for k,es in E_.items():
    if k not in src: continue
    R=[src[k] if e==0 else reduce('jp_'+k+str(l),src[k],e,.004,.3 if l==0 else .1,l>0) for l,e in enumerate(es)]
    oc=[(src[k][0],src[k][4])]+([] if k in('bnose','bmid','fumiarm','jsta','redbridge') else [(gr-[0,.02,0],gt)])
    a=ao(oc,[(r[0],r[1]) for r in R],48 if len(src[k][4])<60000 else 24,2.0)
    for l,(r,x) in enumerate(zip(R,a)):
        x=np.maximum(x,.30);
        if k[:4]=='bnos' or k=='bmid': x=np.where(r[0][:,1]>.9,np.maximum(x,.7),x)
        O[k+str(l)]=base64.b64encode(pack(*r,x)).decode()
    print(k,[len(r[4]) for r in R],flush=True)
json.dump(O,open('japan.json','w'));print('KB',len(json.dumps(O))//1024)
