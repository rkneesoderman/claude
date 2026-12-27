"""Writes the train as GLB files: the engine and five coaches, sharing meshes, plus the upstairs and the driver's cab on their own. Run mktrain.py first."""
import json,struct,base64,numpy as np
import train as K
from lod import weld
OUT={0:('paint',0,.35),1:('steel',.4,.4),2:('glass',0,.05),3:('rubber_dark',0,.85),4:('light',0,.5),7:('chrome',.8,.15),9:('pool_tile',0,.3),11:('livery',0,.35)}
INN={0:('plastic',0,.45),1:('metal',.4,.4),2:('dark_gloss',0,.1),3:('rubber',0,.85),4:('light',0,.5),5:('seat_fabric',0,.95),6:('carpet',0,1),7:('chrome',1,.15),8:('prints',0,.6),9:('screen',0,.25),10:('light_strip',0,.5),12:('wood',0,.45),13:('led_sign',0,.4),14:('dials',0,.3)}
TEX={'livery':'livery','prints':'prints','screen':'screen','led_sign':'led','dials':'dials'};GLOW={'light','light_strip','screen','led_sign'}
def unpack(s):
    b=base64.b64decode(s);nv,nt=struct.unpack('<II',b[:8]);h=np.frombuffer(b,'<f4',4,8);o=24;q=np.frombuffer(b,'<u2',nv*4,o).reshape(-1,4);o+=nv*8;n=np.frombuffer(b,'i1',nv*4,o).reshape(-1,4)[:,:3]/127.;o+=nv*4;c=np.frombuffer(b,'u1',nv*4,o).reshape(-1,4).astype(float);o+=nv*4;u=np.frombuffer(b,'<u2',nv*2,o).reshape(-1,2)/65535;o+=nv*4
    c[:,:3]=(c[:,:3]/255)**2;return h[:3]+q[:,:3]/65535.*h[3],n,c,u,np.frombuffer(b,'<u4' if nv>65535 else '<u2',nt*3,o).reshape(-1,3).astype(int)
class G:
    def __init__(s): s.B=bytearray();s.V=[];s.A=[];s.M=[];s.N=[];s.mt=[];s.mi={};s.I=[];s.T=[];s.me={};s.tri={}
    def view(s,b,t=None):
        while len(s.B)%4:s.B.append(0)
        s.V.append(dict(buffer=0,byteOffset=len(s.B),byteLength=len(b),**({'target':t} if t else {})));s.B.extend(b);return len(s.V)-1
    def acc(s,a,ct,ty,t,norm=False,mm=False):
        d=dict(bufferView=s.view(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
        if norm:d['normalized']=True
        if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        s.A.append(d);return len(s.A)-1
    def mat(s,q):
        if q in s.mi:return s.mi[q]
        n,me,ro=q;m=dict(name=n,doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=me,roughnessFactor=ro))
        if n in TEX:
            f=TEX[n];s.I.append(dict(bufferView=s.view(open(f'../textures/{f}.png','rb').read()),mimeType='image/png',name=f));s.T.append(dict(source=len(s.I)-1,sampler=0));m['pbrMetallicRoughness']['baseColorTexture']=dict(index=len(s.T)-1)
            if n in GLOW:m['emissiveTexture']=dict(index=len(s.T)-1)
        if n in GLOW:m['emissiveFactor']=[1,1,1]
        s.mt.append(m);s.mi[q]=len(s.mt)-1;return s.mi[q]
    def mesh(s,key,m,tab):
        if key in s.me:return s.me[key]
        P,N,C,U,T=m;tm=C[T[:,0],3].astype(int);pr=[]
        fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);bad=(fn*N[T].sum(1)).sum(1)<0;T=T.copy();T[bad]=T[bad][:,::-1]
        for k in np.unique(tm):
            t=T[tm==k];u,inv=np.unique(t,return_inverse=True);n=N[u]/(np.linalg.norm(N[u],axis=1)[:,None]+1e-9);n[np.linalg.norm(n,axis=1)<.5]=[0,1,0];q=tab[k];at=dict(POSITION=s.acc(P[u].astype('<f4'),5126,'VEC3',34962,mm=True),NORMAL=s.acc(n.astype('<f4'),5126,'VEC3',34962))
            if q[0] in TEX:at['TEXCOORD_0']=s.acc(U[u].astype('<f4'),5126,'VEC2',34962)
            else:at['COLOR_0']=s.acc(np.c_[np.round(np.clip(C[u,:3],0,1)*65535),np.full(len(u),65535)].astype('<u2'),5123,'VEC4',34962,True)
            pr.append(dict(attributes=at,indices=s.acc(inv.reshape(-1).astype('<u4'),5125,'SCALAR',34963),material=s.mat(q)))
        s.M.append(dict(name=key,primitives=pr));s.me[key]=len(s.M)-1;s.tri[s.me[key]]=len(T);return s.me[key]
    def node(s,name,ch=None,mesh=None,t=None,mir=False):
        d=dict(name=name)
        if ch:d['children']=ch
        if mesh is not None:d['mesh']=mesh
        if t and any(t):d['translation']=[float(x) for x in t]
        if mir:d['scale']=[-1,1,1]
        s.N.append(d);return len(s.N)-1
    def write(s,fn,root):
        while len(s.B)%4:s.B.append(0)
        g=dict(asset=dict(version='2.0',generator='Level 94 Line train kit'),scene=0,scenes=[dict(name='Level 94 Line',nodes=[root])],nodes=s.N,meshes=s.M,materials=s.mt,accessors=s.A,bufferViews=s.V,buffers=[dict(byteLength=len(s.B))],images=s.I,textures=s.T,samplers=[dict(magFilter=9729,minFilter=9987)])
        j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(fn,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.B),0x004E4942)+s.B)
        print(fn,sum(s.tri[n['mesh']] for n in s.N if 'mesh' in n),'triangles in the scene,',(28+len(j)+len(s.B))//1024,'KB')
D=json.load(open('train.json'));PITCH=26.15
def build(fn,ext):
    """ext: None = full detail, else a level of the reduced models"""
    g=G();get=lambda k,l:weld(K.NODES[k]) if l is None else unpack(D[k+str(max(i for i in range(l+1) if k+str(i) in D))])
    ms=lambda k,l,tab:g.mesh(k,get(k,l),tab) if k not in g.me else g.me[k]
    def bogies(pv): return [g.node(f'bogie_{n}',[g.node(f'wheels_{n}_{i+1}',mesh=ms('axle',ext,OUT),t=(0,.46,z)) for i,z in enumerate((-1.25,1.25))],ms('bogie',ext,OUT),(0,0,s*pv)) for n,s in(('front',-1),('rear',1))]
    top=[];eng=[g.node('engine_body',mesh=ms('loco',ext,OUT))]+bogies(5)
    top.append(g.node('engine',eng))
    for c in range(5):
        ch=[g.node(f'coach_{c+1}_body',mesh=ms('coach',ext,OUT))]+bogies(9)
        top.append(g.node(f'coach_{c+1}',ch,t=(0,0,22.85+c*PITCH)))
    g.write(fn,g.node('level_94_line',top))
def upstairs(fn):
    g=G();ms=lambda k:g.me[k] if k in g.me else g.mesh(k,unpack(D[k+'0']),INN);I=[g.node(k,mesh=ms('i_'+k)) for k in('floor','shell','tray')]
    P,N,C,U,T=unpack(D['i_seat0']);U=U.copy();U[:,0]=np.where(C[:,3]==9,1-U[:,0],np.where(C[:,3]==8,1.25-U[:,0],U[:,0]));g.mesh('i_seat_R',(P,N,C,U,T),INN) # mirrored seats keep readable screens
    for m in(0,1):
        X=2*K.CX*m;sd='LR'[m];I+=[g.node(f'{k}_{sd}{i+5}',mesh=ms('i_'+k2),t=(X,0,K.ZC+i*K.WPz),mir=m) for k,k2 in(('window','win'),('ceiling','ceil')) for i in range(-4,5)]+[g.node(f'seats_{sd}{i+9}',mesh=ms('i_seat_R' if m else 'i_seat'),t=(X,0,i*.92),mir=m) for i in range(-8,8)]
    g.write(fn,g.node('upstairs',I))
def cab(fn):
    g=G();get=lambda k:g.mesh(k,unpack(D[k+'0']),INN);lev=[g.node(f'lever_{n}',mesh=get('lever'),t=(x,.80,-.60)) for n,x in(('power',-.60),('brake',.52))]
    g.write(fn,g.node('driver_cab',lev,get('cab')))
if __name__=='__main__':
    cab('train_cab.glb');upstairs('train_upstairs.glb')
    build('train_high.glb',None);build('train_game.glb',0);build('train_light.glb',1)
