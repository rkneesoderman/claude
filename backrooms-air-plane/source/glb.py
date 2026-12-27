import json,struct,numpy as np,cv2,sys
from lod import *
NAMES={0:'paint',1:'bare_metal',2:'glass',3:'rubber_dark',4:'light',5:'fuselage_skin',6:'wing_skin',7:'chrome',8:'tail_skin',9:'pool_tile',10:'pool_tile_engine'}
PBR={0:(0,.35),1:(.9,.35),2:(0,.05),3:(0,.85),4:(0,.5),5:(0,.3),6:(.3,.35),7:(1,.1),8:(0,.35),9:(0,.3),10:(0,.3)};TEX={5:'fus.png',6:'wingt.png',8:'tail.png'}
def write(fn,parts):
    """parts: list of (name,(P,N,C,U,T),offset)"""
    B=bytearray();V=[];AC=[];M=[];ND=[];mats=[];mi={};IM=[];TX=[]
    def view(b,t=None):
        while len(B)%4:B.append(0)
        V.append(dict(buffer=0,byteOffset=len(B),byteLength=len(b),**({'target':t} if t else {})));B.extend(b);return len(V)-1
    def acc(a,ct,ty,t,norm=False,mm=False):
        d=dict(bufferView=view(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
        if norm:d['normalized']=True
        if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        AC.append(d);return len(AC)-1
    def mat(k):
        if k in mi:return mi[k]
        m=dict(name=NAMES[k],pbrMetallicRoughness=dict(metallicFactor=PBR[k][0],roughnessFactor=PBR[k][1]))
        if k in TEX: IM.append(dict(bufferView=view(open(TEX[k],'rb').read()),mimeType='image/png',name=TEX[k][:-4]));TX.append(dict(source=len(IM)-1,sampler=0));m['pbrMetallicRoughness']['baseColorTexture']=dict(index=len(TX)-1)
        if k in(9,10): m['pbrMetallicRoughness']['baseColorFactor']=[.012,.19,.21,1]
        if k==4: m['emissiveFactor']=[1,1,1]
        mats.append(m);mi[k]=len(mats)-1;return mi[k]
    for name,(P,N,C,U,T),off in parts:
        pr=[];tm=C[T[:,0],3].astype(int)
        for k in np.unique(tm):
            t=T[tm==k];u,inv=np.unique(t,return_inverse=True);at=dict(POSITION=acc(P[u].astype('<f4'),5126,'VEC3',34962,mm=True),NORMAL=acc((N[u]/(np.linalg.norm(N[u],axis=1)[:,None]+1e-9)).astype('<f4'),5126,'VEC3',34962))
            if k in TEX: at['TEXCOORD_0']=acc(U[u].astype('<f4'),5126,'VEC2',34962)
            elif k not in(9,10): at['COLOR_0']=acc(np.c_[np.round(np.clip(C[u,:3],0,1)*65535),np.full(len(u),65535)].astype('<u2'),5123,'VEC4',34962,True)
            pr.append(dict(attributes=at,indices=acc(inv.reshape(-1).astype('<u4'),5125,'SCALAR',34963),material=mat(k)))
        M.append(dict(name=name,primitives=pr));ND.append(dict(name=name,mesh=len(M)-1,**({'translation':[float(q) for q in off]} if off is not None else {})))
    while len(B)%4:B.append(0)
    G=dict(asset=dict(version='2.0',generator='Backrooms Air plane kit'),scene=0,scenes=[dict(name='Backrooms Air',nodes=list(range(len(ND))))],nodes=ND,meshes=M,materials=mats,accessors=AC,bufferViews=V,buffers=[dict(byteLength=len(B))])
    if IM:G.update(images=IM,textures=TX,samplers=[dict(magFilter=9729,minFilter=9987)])
    j=json.dumps(G,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    open(fn,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(B),0x004E4942)+B);print(fn,sum(len(p[1][4]) for p in parts),'tris',(28+len(j)+len(B))//1024,'KB')
def unpack(s):
    import base64
    b=base64.b64decode(s);nv,nt=struct.unpack('<II',b[:8]);h=np.frombuffer(b,'<f4',4,8);o=24;q=np.frombuffer(b,'<u2',nv*4,o).reshape(-1,4);o+=nv*8;n=np.frombuffer(b,'i1',nv*4,o).reshape(-1,4)[:,:3]/127.;o+=nv*4;c=np.frombuffer(b,'u1',nv*4,o).reshape(-1,4).astype(float);o+=nv*4;u=np.frombuffer(b,'<u2',nv*2,o).reshape(-1,2)/65535;o+=nv*4
    c[:,:3]=(c[:,:3]/255)**2;return h[:3]+q[:,:3]/65535.*h[3],n,c,u,np.frombuffer(b,'<u4' if nv>65535 else '<u2',nt*3,o).reshape(-1,3).astype(int)
if __name__=='__main__':
    import plane
    D=json.load(open('plane.json'));o=np.array([plane.EX,plane.EY,plane.EZ])
    def parts(get,names):
        r=[]
        for k in names:
            m=get(k)
            if k=='fan': r+=[('fan_right',m,o),('fan_left',m,o*[-1,1,1])]
            else: r.append((k,m,None))
        return r
    write('out_high.glb',parts(lambda k:weld(plane.NODES[k]),plane.NODES))
    for l,f in(('0','out_game.glb'),('1','out_light.glb')): write(f,parts(lambda k:unpack(D[k+l]),plane.NODES))
