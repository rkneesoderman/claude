"""python monkey_glb.py ../monkey.json ../model/SnowMonkey.glb: the snow monkey as an ordinary model file, for Blender or a game engine.
Metres, y up, facing +z, 17 bones. The same painting as FS_MONKEY in shaders.js, put into textures. The coat is LAYERS thin shells, one material each ('fur 1' and up); leave them out for a cheap monkey."""
import numpy as np,json,base64,struct,sys,io
from PIL import Image
SIZE,LAYERS=2048,8
d=json.load(open(sys.argv[1]));b=np.frombuffer(base64.b64decode(d['v']),dtype=[('p','<f4',3),('n','i1',4),('j','u1',4),('w','u1',4),('l','<f4')]);tri=np.frombuffer(base64.b64decode(d['i']),'<u2').reshape(-1,3)
P=b['p'].astype('f8');N=b['n'][:,:3]/127.;N/=np.linalg.norm(N,axis=1,keepdims=True);F=b['l'].astype('f8')
c=P[tri].mean(1);tri=tri[np.lexsort((c[:,0],np.round(c[:,1]/.03),np.round(c[:,2]/.05)))] # neighbours stay neighbours in the picture
# two triangles share a square of the picture
G=int(np.ceil(np.sqrt(len(tri)/2)));C=SIZE//G;k=np.arange(len(tri));ox,oy=(k//2%G)*C,(k//2//G)*C;up=k%2==1
A=np.array([[3.5,3.5],[C-11.,3.5],[3.5,C-11.]]);uv=np.where(up[:,None,None],C-A,A)+np.stack([ox,oy],-1)[:,None]
y,x=np.mgrid[0:C,0:C]+.5;half=(x+y>C);u,v=(np.where(half,C-q,q) for q in(x,y));w1=(u-3.5)/(C-14.5);w2=(v-3.5)/(C-14.5);W=np.stack([1-w1-w2,w1,w2],-1)
def spread(a): # a value at every corner to a picture
    a=a.reshape(len(a),-1);im=np.zeros((SIZE,SIZE,a.shape[1]))
    for t in range(0,len(tri),2):
        q=W@a[tri[t]];
        if t+1<len(tri):q=np.where(half[...,None],W@a[tri[t+1]],q)
        im[oy[t]:oy[t]+C,ox[t]:ox[t]+C]=q
    return im
B=spread(P);f_=spread(F)[...,0];X,Y,Z=B[...,0],B[...,1],B[...,2]
fr=lambda q:q-np.floor(q);mix=lambda a,b_,t:a+(b_-a)*t;ss=lambda a,b_,q:(lambda t:t*t*(3-2*t))(np.clip((q-a)/(b_-a),0,1))
def hsh(x,y):a,b_=fr(x*.1031),fr(y*.1031);s=a*(b_+33.33)+b_*(a+33.33)+a*(a+33.33);return fr((a+s+b_+s)*(a+s))
def n2(x,y):i,j=np.floor(x),np.floor(y);a,b_=x-i,y-j;a=a*a*(3-2*a);b_=b_*b_*(3-2*b_);return mix(mix(hsh(i,j),hsh(i+1,j),a),mix(hsh(i,j+1),hsh(i+1,j+1),a),b_)
qx=np.arctan2(X,Y-.30)*.12+Y*.25;qy=Z.copy();j1=n2(Z*45,Y*45)-.5;j2=n2(X*45+5,Z*45+5)-.5;qx+=j1*.018;qy+=j2*.018
a=n2(qx*620,qy*240)*.6+n2(qx*270+9,qy*110+9)*.4;E=lambda q:q[...,None];col=lambda *q:np.array(q)
def paint(S):
    belly=1-ss(.24,.36,Y);big=n2(Z*17+X*9,Y*17+X*9);fur=mix(col(.275,.245,.205),col(.42,.40,.365),E(belly*.8))*E(.72+.5*big);fur=mix(fur,col(.47,.44,.395),E(ss(.055,.085,abs(X))*(Z<-.25)*.55))
    c0=fur*mix(.50,1.22,S)*E(.8+.4*a);c0=np.where(E(f_<.0045),col(.115,.075,.062),c0)
    m=(Z<-.315)&(Y>.36);x=abs(X);dd=np.hypot(X/mix(.031,.044,ss(.395,.45,Y)),(Y-.434)/.049);skin=1-ss(.84,1.02,dd+(a-.5)*.22)
    q=mix(c0,col(.56,.54,.50)*E(.7+.5*a)*mix(.7,1.1,S),E((1-ss(1.,1.75,dd))*.75));g=np.broadcast_to(col(.44,.165,.165),c0.shape);g=mix(g,col(.30,.145,.13),E((1-ss(0,.030,x))*(1-ss(.41,.435,Y))*.5));g=g*E(.88+.24*n2(X*420,Y*420))
    g=mix(g,col(.27,.10,.08),E((1-ss(.004,.011,abs(Y-.4655)))*.55));ex,ey=(x-.0170)/.0098,(Y-.4545-(x-.017)*.12)/.0076;r=np.hypot(ex,ey);g=mix(g,col(.09,.04,.03),E(1-ss(1.02,1.42,r)))
    eye=mix(col(.34,.175,.045),col(.008,.008,.008),E(1-ss(.46,.56,r)))*E(1-ss(.86,1.02,r));g=np.where(E((r<1)&(-ey>-.42)),eye,g)
    g=mix(g,col(.07,.025,.02),E(1-ss(.0018,.0036,np.hypot(x-.0050-(Y-.418)*.5,(Y-.418)*.62))));g=mix(g,col(.12,.04,.035),E((1-ss(.0010,.0026,abs(Y-.3985+x*x*2)))*(1-ss(.024,.029,x))));c0=np.where(E(m),mix(q,g,E(skin)),c0)
    if S<.4:c0=np.where(E((Z>.235)&(x<.034)&(Y>.262)&(Y<.325)),mix(c0,col(.45,.19,.15),.8),c0)
    return c0
srgb=lambda c:(np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055).clip(0,1)*255+.5).astype('u1')
def png(i,**k):o=io.BytesIO();Image.fromarray(i).save(o,**k);return o.getvalue()
skin=png(srgb(paint(0.)),format='PNG',optimize=True);fur=png(np.dstack([srgb(paint(1.)),(np.where(f_<.003,0,a).clip(0,1)*255).astype('u1')]),format='PNG',optimize=True)
# ---------- the file ----------
buf=bytearray();views=[];acc=[]
def view(raw,target=None):
    while len(buf)%4:buf.append(0)
    views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw))|({'target':target} if target else {}));buf.extend(raw);return len(views)-1
def put(a,kind,target=34962,**k):
    a=np.ascontiguousarray(a);t={'f':5126,'B':5121,'H':5123}[a.dtype.char];o=dict(bufferView=view(a.tobytes(),target),componentType=t,count=len(a),type=kind)|k
    if k.pop('box',0):o.pop('box');o|=dict(min=[float(q) for q in a.min(0)],max=[float(q) for q in a.max(0)])
    acc.append(o);return len(acc)-1
T=np.array([-1.,1.,-1.]);flat=tri.ravel();UV=put((uv.reshape(-1,2)/SIZE).astype('f'),'VEC2')
w=b['w'][flat].astype('f8');j=b['j'][flat];w/=w.sum(1,keepdims=True);w=np.round(w*255).astype(int);w[np.arange(len(w)),w.argmax(1)]+=255-w.sum(1);joints=np.where(w>0,j,0).astype('u1');JO=put(joints,'VEC4');WE=put(w.astype('u1'),'VEC4',normalized=True)
NO=put((N*T)[flat].astype('f'),'VEC3');hairy=np.repeat((F[tri]>=.003).any(1),3);IX=put(np.nonzero(hairy)[0].astype('u2'),'SCALAR',34963)
mats=[dict(name='skin',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.8))];prims=[dict(attributes=dict(POSITION=put((P*T)[flat].astype('f'),'VEC3',box=1),NORMAL=NO,TEXCOORD_0=UV,JOINTS_0=JO,WEIGHTS_0=WE),material=0)]
for i in range(1,LAYERS+1):
    S=i/LAYERS;q=P+(N+[0,-.45*S,.35*S])*F[:,None]*S*.82;s=mix(.5,1.22,S)/1.22
    mats.append(dict(name=f'fur {i}',alphaMode='MASK',alphaCutoff=round(mix(.24,.70,S),4),pbrMetallicRoughness=dict(baseColorTexture=dict(index=1),baseColorFactor=[s,s,s,1],metallicFactor=0,roughnessFactor=1)));prims.append(dict(attributes=dict(POSITION=put((q*T)[flat].astype('f'),'VEC3',box=1),NORMAL=NO,TEXCOORD_0=UV,JOINTS_0=JO,WEIGHTS_0=WE),indices=IX,material=i))
NM=d['names'];up_=dict(chest='pelvis',neck='chest',head='neck',tail='pelvis')
for s in'LR':up_|={'arm'+s:'chest','fore'+s:'arm'+s,'hand'+s:'fore'+s,'thigh'+s:'pelvis','shin'+s:'thigh'+s,'foot'+s:'shin'+s}
H=np.array([q[0] for q in d['bones']])*T;nodes=[]
for i,n in enumerate(NM):
    p=NM.index(up_[n]) if n in up_ else None;o=dict(name=n,translation=[round(float(q),5) for q in(H[i]-(H[p] if p is not None else 0))]);ch=[k for k,m in enumerate(NM) if up_.get(m)==n]
    if ch:o['children']=ch
    nodes.append(o)
inv=np.tile(np.eye(4),(17,1,1));inv[:,3,:3]=-H;IB=put(inv.reshape(17,16).astype('f'),'MAT4',None);nodes+=[dict(name='SnowMonkey',mesh=0,skin=0),dict(name='Armature',children=[0])]
im=[dict(name=n,mimeType='image/'+m,bufferView=view(r)) for n,m,r in(('skin','png',skin),('fur','png',fur))]
while len(buf)%4:buf.append(0)
g=dict(asset=dict(version='2.0',generator='hot-spring/bake/monkey_glb.py'),scene=0,scenes=[dict(name='Snow monkey',nodes=[18,17])],nodes=nodes,meshes=[dict(name='SnowMonkey',primitives=prims)],skins=[dict(name='SnowMonkey',joints=list(range(17)),inverseBindMatrices=IB,skeleton=0)],materials=mats,textures=[dict(source=0,sampler=0),dict(source=1,sampler=0)],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],images=im,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(sys.argv[2],'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf);print(len(tri),'triangles,',len(buf)//1024,'KB')
