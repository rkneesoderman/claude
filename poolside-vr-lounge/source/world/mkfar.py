"""far versions of a few railway models, used beyond a hundred metres or so"""
import rail as K,base64,json
from hp import *
from lod import *
O={}
for k,e in dict(fir=.9,cow=.16,sheep=.14,poplar=.9).items():
    m=weld(K.N[k]);r=reduce('far_'+k,m,e,.002,.05,True);a=ao([(m[0],m[4])],[(r[0],r[1])],32,1.5)[0];O[k+'2']=base64.b64encode(pack(*r,np.maximum(a,.5))).decode();print(k,len(r[4]))
R='/home/claude/claude/poolside-vr-lounge/';d=json.load(open(R+'rooms/settle.json'));d.update(O);json.dump(d,open(R+'rooms/settle.json','w'))
