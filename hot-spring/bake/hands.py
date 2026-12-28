"""hands.py <folder with left.glb and right.glb> <out.json>: the WebXR generic hands (MIT, @webxr-input-profiles/assets), packed small."""
import base64,json,math,struct,sys,numpy as np
F=['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
N=['wrist']+['thumb-'+x for x in('metacarpal','phalanx-proximal','phalanx-distal','tip')]+[f'{a}-finger-{x}' for a in('index','middle','ring','pinky') for x in F]
out={'names':N};b64=lambda a:base64.b64encode(a.tobytes()).decode()
for side in('left','right'):
    b=open(f'{sys.argv[1]}/{side}.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);d=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:'<f4',5123:'<u2',5121:'u1'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.frombuffer(d,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    p=j['meshes'][0]['primitives'][0];A=p['attributes'];sk=j['skins'][0];nm=[j['nodes'][k]['name'] for k in sk['joints']];to=np.array([N.index(x) for x in nm],'u1')
    ib=np.zeros((25,16),'<f4');ib[to]=acc(sk['inverseBindMatrices']);P=acc(A['POSITION']);w=ib[0].reshape(4,4).T;z=(P@w[:3,:3].T+w[:3,3])[:,2]
    v=np.zeros(len(P),[('p','<f4',3),('n','i1',4),('j','u1',4),('w','u1',4),('f','<f4')]);v['p']=P;v['n'][:,:3]=np.round(acc(A['NORMAL'])*127);v['j']=to[acc(A['JOINTS_0'])];v['w']=np.round(acc(A['WEIGHTS_0'])*255);v['f']=z
    q=P@w[:3,:3].T+w[:3,3];k=np.where(q[:,2]>-.03,(q[:,2]+.03)*.42-.03-q[:,2],0);iw=np.linalg.inv(w);P=(P+k[:,None]*iw[:3,2]).astype('<f4');v['p']=P;z=(P@w[:3,:3].T+w[:3,3])[:,2];v['f']=z # only a hand: hardly any wrist
    # the model stops at the wrist: close its open edge with a rounded end
    I=acc(p['indices']).astype('<u2').reshape(-1,3);nr=(acc(A['NORMAL'])@w[:3,:3].T)[:,2];I=I[~((nr[I].mean(1)>.9)&(z[I].mean(1)>-.029))];key={}
    for k in np.unique(I):key.setdefault(tuple(np.round(P[k],5)),k)
    w1=np.array([key.get(tuple(np.round(q,5)),0) for q in P]);E={}
    for t in I:
        for a_,b_ in((0,1),(1,2),(2,0)):E[(w1[t[a_]],w1[t[b_]])]=1
    nxt={b_:a_ for a_,b_ in E if (b_,a_) not in E};loops=[]
    while nxt:
        s0=next(iter(nxt));q=[s0];c_=nxt.pop(s0)
        while c_!=s0 and c_ in nxt:q.append(c_);c_=nxt.pop(c_)
        loops.append(q)
    L=max(loops,key=lambda q:z[q].mean());print('open edges',[(len(q),round(float(z[q].mean()),3)) for q in loops])
    wl=P@w[:3,:3].T+w[:3,3];iw=np.linalg.inv(w);ring=wl[L];mid=ring.mean(0);n0=len(v);rows=[];S_=[(0,1),(.007,.985),(.013,.92),(.018,.79),(.0215,.58),(.0235,.30),(.024,.02)]
    for s_,sc in S_:
        g=ring-mid;an=np.arctan2(g[:,1],g[:,0]);k=min(1,s_/.013);xy=g[:,:2]*sc;zz=ring[:,2]*(1-k)+(mid[2])*k+s_;row=np.zeros(len(L),v.dtype);q=np.c_[xy+mid[:2],zz];row['p']=q@iw[:3,:3].T+iw[:3,3]
        up_=math.sin(math.acos(min(1,sc)));nn=np.c_[np.cos(an)*sc,np.sin(an)*sc,np.full(len(L),up_)];nn=nn@iw[:3,:3].T
        if s_==0:nn=v['n'][L][:,:3]/127
        row['n'][:,:3]=np.round(nn*127);row['w'][:,0]=255;row['f']=zz;rows.append(row)
    v=np.concatenate([v]+rows);m=len(L);T=[]
    for a_ in range(len(S_)-1):
        for b_ in range(m):
            i0=n0+a_*m+b_;i1=n0+a_*m+(b_+1)%m;T+=[(i0,i1,i1+m),(i0,i1+m,i0+m)]
    I=np.concatenate([I,np.array(T,'<u2')]).astype('<u2');P=v['p']
    out[side]=dict(v=b64(v),i=b64(I),n=len(P),t=int(I.size),bind=[round(float(x),6) for x in ib.ravel()]);print(side,len(P),'z',z.min(),z.max())
json.dump(out,open(sys.argv[2],'w'))
