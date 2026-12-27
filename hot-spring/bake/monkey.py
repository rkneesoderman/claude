"""python monkey.py out.json: a Japanese macaque in winter coat, about 2,000 triangles, standing on all fours and facing -z.
Metres, y up. Sizes from published measurements: head and body 57 cm, tail 9 cm, 42 cm at the shoulder."""
import numpy as np,sys,json,base64
from skimage import measure
J={'pelvis':((0,.335,.17),(0,.345,.02)),'chest':((0,.345,.02),(0,.365,-.17)),'neck':((0,.365,-.17),(0,.425,-.255)),'head':((0,.425,-.255),(0,.445,-.40)),'tail':((0,.36,.23),(0,.335,.325))}
for s,x in(('L',-1),('R',1)):
    J['arm'+s]=((x*.072,.335,-.165),(x*.088,.185,-.135));J['fore'+s]=(J['arm'+s][1],(x*.078,.035,-.185));J['hand'+s]=(J['fore'+s][1],(x*.078,.014,-.255))
    J['thigh'+s]=((x*.062,.325,.165),(x*.092,.185,.085));J['shin'+s]=(J['thigh'+s][1],(x*.078,.045,.20));J['foot'+s]=(J['shin'+s][1],(x*.080,.014,.085))
N=list(J)
def cone(p,a,b,ra,rb): # distance to a tapering limb
    a,b=np.array(a,'f'),np.array(b,'f');d=b-a;t=np.clip(((p-a)@d)/(d@d),0,1);return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def ell(p,c,r):q=(p-np.array(c,'f'))/np.array(r,'f');l=np.linalg.norm(q,axis=-1);return(l-1)*min(r)
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def body(p):
    d=ell(p,(0,.325,-.125),(.108,.122,.135));d=smin(d,ell(p,(0,.318,.03),(.112,.112,.17)),.06);d=smin(d,ell(p,(0,.322,.165),(.108,.115,.105)),.06)
    d=smin(d,cone(p,(0,.36,-.18),(0,.425,-.27),.095,.082),.05)                                  # thick winter ruff
    h=ell(p,(0,.452,-.290),(.078,.077,.080));h=smin(h,ell(p,(0,.412,-.288),(.094,.068,.056)),.03) # skull and cheek whiskers
    h=smin(h,ell(p,(0,.462,-.352),(.049,.024,.022)),.016);h=smin(h,cone(p,(0,.430,-.335),(0,.415,-.362),.041,.033),.016)
    for x in(-1,1):h=smin(h,ell(p,(x*.024,.446,-.345),(.021,.020,.017)),.012) # brow, muzzle
    for x in(-1,1):h=smin(h,ell(p,(x*.080,.462,-.278),(.012,.023,.017)),.008)
    d=smin(d,h,.025);d=smin(d,cone(p,*J['tail'],.030,.020),.03)
    for s in'LR':
        d=smin(d,cone(p,*J['arm'+s],.056,.042),.045);d=smin(d,cone(p,*J['fore'+s],.041,.025),.02);d=smin(d,cone(p,*J['hand'+s],.021,.013),.012)
        d=smin(d,cone(p,*J['thigh'+s],.078,.053),.045);d=smin(d,cone(p,*J['shin'+s],.048,.027),.02);a,b=J['foot'+s];d=smin(d,cone(p,(a[0],.026,a[2]),b,.023,.014),.012)
    return d
st=.0085;g=[np.arange(a,b,st,'f') for a,b in((-.20,.20),(-.02,.57),(-.46,.38))];P=np.stack(np.meshgrid(*g,indexing='ij'),-1);D=body(P)
v,f,n,_=measure.marching_cubes(D,0,spacing=(st,)*3);v=v+np.array([x[0] for x in g]);print('dense',len(v),len(f))
import bpy;me=bpy.data.meshes.new('m');me.from_pydata(v.tolist(),[],f.tolist());o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o)
w=o.vertex_groups.new(name='w') # spend the triangles on the face, hands and feet
for i,q in enumerate(v):w.add([i],1. if q[2]<-.30 and q[1]>.36 else .5 if q[1]<.10 else .15,'REPLACE')
m=o.modifiers.new('d','DECIMATE');m.ratio=2300/len(f);m.vertex_group='w';m.vertex_group_factor=1.2;m.invert_vertex_group=True;dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg).to_mesh()
v=np.array([tuple(q.co) for q in e.vertices],'f');f=np.array([tuple(q.vertices) for q in e.polygons]);h=.003;n=np.stack([body(v+np.eye(3,dtype='f')[k]*h)-body(v-np.eye(3,dtype='f')[k]*h) for k in range(3)],-1);n/=np.linalg.norm(n,axis=1,keepdims=True)
c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);bad=(c*n[f].mean(1)).sum(1)<0;f[bad]=f[bad][:,::-1]
# skin: each point follows the bones nearest to it
R=dict(pelvis=.10,chest=.105,neck=.085,head=.078,tail=.025);R|={k+s:r for s in'LR' for k,r in(('arm',.05),('fore',.033),('hand',.018),('thigh',.066),('shin',.038),('foot',.02))}
d=np.stack([cone(v,*J[k],R[k],R[k]) for k in N],1)
for i,k in enumerate(N): # a leg never drags the other side
    if k[-1] in'LR':d[:,i]+=np.maximum(0,-v[:,0]*(1 if k[-1]=='R' else -1)-.005)*4
K=np.array([.045 if k in('pelvis','chest','neck') else .016 for k in N]);W=np.exp(-np.maximum(d-d.min(1,keepdims=True),0)/K);hd=(v[:,2]<-.30)&(v[:,1]>.38);W[hd]=0;W[hd,N.index('head')]=1
ix=np.argsort(-W,1)[:,:4];wt=np.take_along_axis(W,ix,1);wt/=wt.sum(1,keepdims=True)
# how long the coat is: none on the face, palms and soles, longest on the shoulders, back and cheeks
face=np.sqrt((v[:,0]/np.interp(v[:,1],[.39,.45],[.033,.046]))**2+((v[:,1]-.434)/.050)**2);L=np.full(len(v),.024);L[v[:,1]<.13]=.010;L[(v[:,1]>.36)]=.030;L[v[:,1]<.045]=.002;q=(v[:,2]<-.325)&(v[:,1]>.36);L[q]=np.clip((face[q]-.92)*.05,0,.02)
b=np.zeros(len(v),dtype=[('p','<f4',3),('n','i1',4),('j','u1',4),('w','u1',4),('l','<f4')]);b['p']=v;b['n'][:,:3]=np.round(n*127);b['j']=ix;b['w']=np.round(wt*255);b['l']=L
i=f.astype('<u2');json.dump(dict(names=N,bones=[[list(map(float,a)),list(map(float,c))] for a,c in J.values()],t=int(i.size),v=base64.b64encode(b.tobytes()).decode(),i=base64.b64encode(i.tobytes()).decode()),open(sys.argv[1],'w'));print(len(v),'corners',len(f),'triangles')
