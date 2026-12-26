import mujoco,numpy as np,time
from mujoco import rollout
from body import *
m=mujoco.MjModel.from_xml_string(xml());d=mujoco.MjData(m)
print('nq',m.nq,'nv',m.nv,'nu',m.nu,'mass',m.body_subtreemass[0],'sens',m.nsensordata)
hm=mujoco.MjModel.from_xml_string(xml('rough',(terrain(1,0),8.)))
d.qpos[7:]=STAND;d.qpos[2]=.912
for i in range(400):
    d.ctrl=ARMS@STAND; mujoco.mj_step(m,d)
    if i%40==0: print(round(d.qpos[2],3),d.ncon,np.round(d.sensordata[:2]),np.round(d.sensordata[4],3))
N=1024
s0=np.zeros((N,mujoco.mj_stateSize(m,mujoco.mjtState.mjSTATE_FULLPHYSICS)));s0[:,1:1+30]=np.r_[0,0,.912,1,0,0,0,STAND]
c=np.repeat((ARMS@STAND)[None,None],N,0).repeat(5,1)
for nt in (4,):
  with rollout.Rollout(nthread=nt) as ro:
    ds=[mujoco.MjData(m) for _ in range(nt)]
    for ms,lab in ((m,'flat'),([m]*700+[hm]*324,'mixed')):
        s=s0.copy(); s[:,3]+=(.4 if lab=='mixed' else 0)
        t=time.time()
        for k in range(20):
            st,se=ro.rollout(ms,ds,s,c); s=st[:,-1]
        print(lab,nt,int(N*20/(time.time()-t)),'brain steps/s',se.shape)
