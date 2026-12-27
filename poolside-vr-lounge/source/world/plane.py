from hp import *
# craft space: nose z=0, tail z=44.5, x right, y up, fuselage axis y=0, ground y=-3.72. Materials: 0 paint 1 bare metal 2 glass 3 rubber/dark 4 light 5 fuselage skin (texture) 6 wing skin (texture) 7 chrome 8 tail (texture)
W_=(.80,.82,.84);GR=(.56,.58,.60);DK=(.045,.048,.055);AL=(.62,.63,.65);ST=(.40,.41,.43);RB=(.028,.028,.030);WG=(.50,.52,.545);RED=(.62,.03,.02)
L=44.5;GY=-3.72
Z=[0,.05,.16,.4,.8,1.3,1.75,2.3,2.8,3.6,4.6,6,30,33,36,39,42,43.6,44.35]
top=pchip(Z,[-.55,-.36,-.19,.02,.29,.52,.72,1.22,1.52,1.80,1.99,2.07,2.07,2.05,1.99,1.88,1.72,1.60,1.50])
bot=pchip(Z,[-.55,-.72,-.88,-1.08,-1.30,-1.50,-1.62,-1.75,-1.85,-1.96,-2.04,-2.07,-2.07,-1.78,-1.18,-.50,.24,.66,.92])
hw=pchip(Z,[1e-3,.17,.33,.56,.84,1.10,1.28,1.46,1.60,1.77,1.90,1.975,1.975,1.90,1.70,1.34,.82,.46,.26])
def S(z,th): # th: 0=right, pi/2=up
    z=np.asarray(z,float);t,b,w=top(z),bot(z),hw(z);return np.stack([w*np.cos(th),(t+b)/2+(t-b)/2*np.sin(th),z*np.ones_like(th)],-1)
def SN(z,th):
    e=1e-3;return (lambda n:n/np.linalg.norm(n,axis=-1,keepdims=True))(np.cross(S(z,th+e)-S(z,th-e),S(np.minimum(np.asarray(z)+e,44.3),th)-S(np.maximum(np.asarray(z)-e,0),th)))
def solve(x,y): # skin point on the nose seen from the front
    lo,hi=.02,8.
    for _ in range(40):
        z=(lo+hi)/2;t,b,w=top(z),bot(z),hw(z);f=(x/w)**2+((y-(t+b)/2)/((t-b)/2))**2-1;lo,hi=(z,hi) if f>0 else (lo,z)
    return z
NODES={}
def node(n): NODES[n]=NODES.get(n) or Mesh();return NODES[n]
B=node('body')
# ---- fuselage
zs=np.unique(np.r_[np.linspace(0,1,60)**1.7*6,np.linspace(6,30,110),np.linspace(30,44.35,70)]);th=np.linspace(-pi/2,1.5*pi,193)
G=S(zs[:,None],th[None]);uv=np.stack(np.broadcast_arrays(zs[:,None]/L,(th[None]+pi/2)/(2*pi)),-1)
N=SN(zs[:,None],th[None]*np.ones((len(zs),1)));N[0]=[0,0,-1];T=gridT(len(zs),len(th))
f=G.reshape(-1,3);t=T[5000];s=np.cross(f[t[1]]-f[t[0]],f[t[2]]-f[t[0]])@N.reshape(-1,3)[t[0]]
B.add(G,N,T if s>0 else T[:,::-1],W_,5,uv)
# APU exhaust
lathe(B,[(0,.20),(.16,.215),(.17,.20),(.02,.18),(-.3,.16)],(0,1.21,44.3),(0,0,1),ST,1,40,flip=True);lathe(B,[(-.2,.0),(-.2,.17)],(0,1.21,44.3),(0,0,1),DK,3,30,flip=False)
# ---- cockpit glass, with a frame standing proud
def pane(q,sx):
    q=A(q);n,m=17,13;u=np.linspace(0,1,n)[:,None,None];v=np.linspace(0,1,m)[None,:,None];g=(1-u)*(1-v)*q[0]+u*(1-v)*q[1]+u*v*q[2]+(1-u)*v*q[3]
    P=np.zeros((n,m,3));
    for i in range(n):
        for j in range(m): x,y=g[i,j];P[i,j]=(x,y,solve(x,y))
    Nn=gnorm(P);Nn*=np.sign(Nn[n//2,m//2]@A([.3,.4,-1]));
    e=np.minimum(np.minimum(np.linspace(0,1,n),1-np.linspace(0,1,n))[:,None]*1.,np.minimum(np.linspace(0,1,m),1-np.linspace(0,1,m))[None]);P=P+Nn*(.010-.004*np.clip(e*14,0,1))[...,None]
    P[...,0]*=sx;flip=np.cross(P[1,0]-P[0,0],P[0,1]-P[0,0])@(Nn[0,0]*A([sx,1,1]))<0;loft(B,P,(.012,.016,.022),2,flip=flip)
    per=[P[0,j] for j in range(m)]+[P[i,-1] for i in range(1,n)]+[P[-1,j] for j in range(m-2,-1,-1)]+[P[i,0] for i in range(n-2,0,-1)];pipe(B,per,.022,DK,3,8,closed=True)
for sx in(1,-1):
    pane([(.045,.70),(.74,.67),(.66,1.17),(.045,1.22)],sx);pane([(.86,.66),(1.24,.66),(1.13,1.12),(.78,1.16)],sx);pane([(1.31,.67),(1.52,.74),(1.41,1.03),(1.20,1.10)],sx)
    # wipers
    a=A([sx*.12,.67,solve(.12,.67)-.03]);b=A([sx*.55,.80,solve(.55,.80)-.035]);pipe(B,[a,(a+b)/2+A([0,.0,-.02]),b],.012,DK,3,8);rbox(B,b+A([sx*.0,.10,.03]),(.022,.52,.03),.008,RB,3,rz(sx*-.35))
    # probes, static ports, antennas
    for z,a in((1.55,-.10),(1.95,-.22),(2.05,-.02)):
        p=S(z,a);n=SN(z,a);p[0]*=sx;n[0]*=sx;q=p+n*.11;pipe(B,[p,p+n*.07,q+A([0,0,-.03]),q+A([0,0,-.20])],A([.022,.016,.012,.010]),AL,7,10);cyl(B,p-n*.01,p+n*.008,.05,AL,7,24,.004)
    cyl(B,S(2.35,-.35)*A([sx,1,1])-SN(2.35,-.35)*A([sx,1,1])*.01,S(2.35,-.35)*A([sx,1,1])+SN(2.35,-.35)*A([sx,1,1])*.012,.075,AL,7,32,.004)
def blade(p,h,c,th=.03,rake=.5,col=W_,dn=False):
    g=[];s=-1 if dn else 1
    for k in np.linspace(0,1,9):
        cc=c*(1-.45*k);a=np.linspace(0,2*pi,25)[:-1];g.append(np.stack([th*(1-.5*k)*np.sin(a)*(1+np.cos(a))/1.3,np.full(24,s*h*k),cc*(-np.cos(a))/2+rake*h*k],-1)+A(p))
    loft(B,g,col,0,True,flip=dn);cap(B,g[-1],col,0,(0,s,0))
for z,h in((8.2,.34),(16.5,.30),(27.6,.36)): blade((0,2.055,z),h,.42)
for z,h in((7.0,.30),(12.4,.34),(30.4,.30)): blade((0,float(bot(z))+.015,z),h,.40,dn=True)
rbox(B,(0,2.10,20.5),(.62,.20,2.9),.10,W_,0,seg=8) # satcom hump
for z,y,s in((19.0,2.14,1),(20.4,-2.36,-1)): lathe(B,[(0,.09),(.03,.09),(.08,.075),(.115,.04),(.125,1e-3)],(0,y+(.08 if s>0 else 0),z),(0,s,0),(.8,.05,.03),4,28)
# doors, exits: proud outline frame and handle
def onskin(z,y,sx):
    t,b=top(z),bot(z);a=np.arcsin(np.clip((y-(t+b)/2)/((t-b)/2),-1,1));p=S(z,a);n=SN(z,a);p[0]*=sx;n[0]*=sx;return p,n
def outline(zc,yc,w,h,r,sx,rad=.012,col=ST,mat=1,lift=.002):
    pts=[]
    for x,y in rr2(w,h,r,6):
        pts.append((x,y))
    P=[]
    for i in range(len(pts)):
        a,b=A(pts[i]),A(pts[(i+1)%len(pts)]);k=max(1,int(np.linalg.norm(b-a)/.06))
        for q in range(k): c=a+(b-a)*q/k;p,n=onskin(zc+c[0],yc+c[1],sx);P.append(p+n*lift)
    pipe(node('trim'),P,rad,col,mat,8,closed=True)
for sx in(1,-1):
    for z,w,h in((5.35,.86,1.88),(15.0,.80,1.80),(26.6,.80,1.80),(37.2,.80,1.62)):
        yc=.10 if z<35 else .22;outline(z,yc,w,h,.16,sx);p,n=onskin(z-w*.22,yc-.05,sx);rbox(B,p+n*.012,(.035,.075,.20),.012,ST,1);p,n=onskin(z,yc+h/2+.05,sx);rbox(B,p+n*.01,(.03,.03,w*1.1),.01,ST,1)
    if sx>0:
        for z,w in((10.4,1.82),(31.2,1.82)): outline(z,-1.18,w,1.22,.10,1)
    # window frames: 0.533 m pitch
    for i in range(62):
        z=6.55+i*.5334
        if any(abs(z-d)<.62 for d in(5.35,15.0,26.6,37.2)) : continue
        if z>38.6: break
        outline(z,.27,.268,.372,.12,sx,.010,(.70,.72,.74),1,.0)
# ---- belly fairing with pack inlets, wing root fillet
zb=np.linspace(13.2,28.4,70);k=np.sin(np.pi*np.clip((zb-13.2)/15.2,0,1))**.55;a=np.linspace(pi+.05,2*pi-.05,49)
G=np.stack([np.stack([(1.9+.38*q)*np.cos(a)*(1+.0*q)*np.abs(np.cos(a))**-.18,-1.05-(1.02+.42*q)*np.abs(np.sin(a))**.72,np.full(49,z)],-1) for z,q in zip(zb,k)]);loft(B,G,W_,9,flip=True,uv=None);
for s in(1,-1):
    rbox(B,(s*.75,-2.42,15.6),(.52,.09,.62),.03,DK,3,rx(-.12));rbox(B,(s*.75,-2.47,18.3),(.44,.05,.9),.02,ST,1)
# ---- aerofoil and wing. Built for x>0, mirrored for the left
def foil(n=60,t=.12,a=0.,b=1.,camb=.018):
    x=(1-np.cos(np.linspace(0,pi,n)))/2;x=a+(b-a)*x;yt=5*t*(.2969*np.sqrt(x)-.126*x-.3516*x**2+.2843*x**3-.1036*x**4)+.0008;yc=camb*np.sin(np.pi*x**1.25)
    return x,yc+yt,yc-yt*.93
LE=lambda x:15.05+(np.asarray(x)-.0)*.515;KX,TX=6.35,16.6
TE=lambda x:np.where(np.asarray(x)<KX,22.75,22.75+(np.asarray(x)-KX)*(25.15-22.75)/(TX-KX))
YW=lambda x:-1.36+(np.asarray(x)-1.6)*.092
TK=lambda x:np.interp(x,[0,2,KX,TX],[.150,.148,.118,.106]);TW=lambda x:np.interp(x,[1.6,KX,TX],[.050,.022,-.012])
def wpt(x,c,s): # skin point at span x, chord fraction c, side +1 top
    le,ch=float(LE(x)),float(TE(x)-LE(x));t=float(TK(x));c=np.asarray(c,float);yt=5*t*(.2969*np.sqrt(np.maximum(c,0))-.126*c-.3516*c**2+.2843*c**3-.1036*c**4)+.0008;yc=.018*np.sin(np.pi*np.maximum(c,0)**1.25);y=yc+(yt if s>0 else -yt*.93);w=float(TW(x))
    return np.stack([np.full(c.shape,x),float(YW(x))+y*ch-(c-.4)*ch*w,le+c*ch],-1)
wuv=lambda P:np.stack([(P[...,0])/18.,(P[...,2]-14.)/14.],-1)
def slab(m,x0,x1,c0,c1,nx=30,nc=24,mat=6,col=WG,cs=None,thin=None,lift=0,clos=True):
    """closed piece of wing between spans and chord fractions; c0/c1 may be functions of x"""
    f0=c0 if callable(c0) else (lambda x:c0);f1=c1 if callable(c1) else (lambda x:c1);X=np.linspace(x0,x1,nx);U=[];D=[]
    for x in X:
        a=(1-np.cos(np.linspace(0,pi,nc)))/2 if not cs else np.linspace(0,1,nc);c=f0(x)+(f1(x)-f0(x))*a
        u=wpt(x,c,1);d=wpt(x,c,-1)
        if thin is not None: d=u-A([0,thin,0])*np.minimum(1,np.minimum(a,1-a)*10+.35)[:,None]
        u=u+A([0,lift,0]);d=d+A([0,lift,0]);U.append(u);D.append(d)
    U,D=A(U),A(D);loft(m,U,col,mat,uv=wuv(U),flip=True);loft(m,D,GR,6 if mat==6 else mat,uv=wuv(D)+A([0,0]),flip=False)
    if clos:
        for e in(0,-1): q=np.vstack([U[e],D[e][::-1]]);cap(m,q,GR,0,(-1 if e==0 else 1,0,0))
        for e in(0,-1):
            g=np.stack([U[:,e],D[:,e]],1)
            if np.abs(g[:,0]-g[:,1]).max()>.004: loft(m,g,GR,0,flip=(e==0))
def side(name): return node(name)
W=Mesh()
fl=lambda x:np.interp(x,[1.6,KX,13.2],[.735,.70,.735])   # front of the flaps
sp=lambda x:fl(x)-.0
slab(W,1.2,13.15,.035,lambda x:fl(x)-.035,90,50)            # box
slab(W,13.15,TX,.035,lambda x:.73,30,50)
slab(W,1.2,2.35,lambda x:fl(x)-.04,.97,8,20)                # root behind
slab(W,1.2,2.55,0,.05,10,16,col=AL)                         # fixed inboard nose
# spoilers' shelf over the flap cove
slab(W,2.35,13.15,lambda x:fl(x)-.05,lambda x:fl(x)-.028,60,6)
SPH=[];SL=Mesh();SO=Mesh();SI=Mesh();FI=Mesh();FO=Mesh();AI=Mesh()
for i,(a,b) in enumerate([(2.9,4.75),(6.55,8.1),(8.14,9.7),(9.74,11.3),(11.34,12.9)]): slab(SI if i==0 else SO,a,b,lambda x:fl(x)-.030,lambda x:fl(x)+.085,16,14,thin=.022,lift=.004,col=WG,clos=True)
slab(W,4.79,6.51,lambda x:fl(x)-.03,lambda x:fl(x)+.085,10,8,thin=.03,lift=.003)
slab(W,2.35,2.87,lambda x:fl(x)-.03,lambda x:fl(x)+.085,5,8,thin=.03,lift=.003)
slab(W,12.93,13.15,lambda x:fl(x)-.03,lambda x:fl(x)+.085,4,8,thin=.03,lift=.003)
for m_,a,b in((FI,2.42,6.28),(FO,6.42,13.05)):
    X=np.linspace(a,b,40);n=28;r=[]
    for x in X:
        c=fl(x)-.005+(1-(fl(x)-.005))*(1-np.cos(np.linspace(0,pi,n)))/2;u=wpt(x,c,1);d=wpt(x,c,-1);e=np.clip((c-c[0])/.12,0,1);mid=(u[0]+d[0])/2;sink=np.clip(1-(c-c[0])/.15,0,1)[:,None]
        u=u-A([0,1,0])*(.055*sink)-(u-mid)*0;q=np.sqrt(np.clip((c-c[0])/.05,0,1))[:,None];y0=(u[0,1]+d[0,1])/2;u[:,1]=y0+(u[:,1]-y0)*q[:,0];d[:,1]=y0+(d[:,1]-y0)*q[:,0];r.append(np.vstack([u,d[::-1][1:-1]]))
    loft(m_,r,WG,6,True,uv=wuv(A(r)),flip=True);cap(m_,r[0],GR,0,(-1,0,0));cap(m_,r[-1],GR,0,(1,0,0))
slab(AI,13.22,16.1,.755,1.0,24,18);slab(W,16.13,TX,.73,1.,6,14)
slab(SL,2.62,5.0,0,.15,24,20,col=AL,mat=6);
for a,b in((6.6,8.95),(9.0,11.35),(11.4,13.75),(13.8,16.2)): slab(SL,a,b,0,.155,24,20,col=AL,mat=6)
slab(W,2.5,TX,.012,.05,60,10,col=AL,mat=1) # fixed nose under the slats
# flap track fairings: slim boats
for x,l,r in((6.36,3.3,.27),(9.1,2.7,.21),(11.9,2.3,.18)):
    z1=float(TE(x))+.72;y=float(YW(x))-.20;t=np.linspace(0,1,40);rad=r*np.sin(pi*np.clip(t,0,1)**.62)**.75;a=np.linspace(0,2*pi,33)[:-1]
    G=[np.stack([x+.62*q*np.cos(a),y-.12-.10*tt+1.0*q*np.sin(a),np.full(32,z1-l+l*tt)],-1) for tt,q in zip(t,rad+1e-3)];loft(W,G,WG,0,True,flip=True)
# winglet: a smooth blend from the tip
n=46;G=[];lw=2.5
c0=float(TE(TX)-LE(TX))
for k in np.linspace(0,1,n):
    a=min(k/.34,1);ang=1.36*(a*a*(3-2*a));R=.85
    s=k*lw
    if k==0: px,py=0.,0.;pa=0.
    else:
        ds=lw/(n-1);px+=ds*math.cos((ang+pa)/2);py+=ds*math.sin((ang+pa)/2)
    pa=ang;ch=c0*(1-.68*k**1.15);le=float(LE(TX))+k*1.42*1.0+.10*k*k;x_,yu,yl=foil(34,.095,camb=.012);nx,ny=-math.sin(ang),math.cos(ang);ba=wpt(TX,A([.4]),1)[0]
    up=np.stack([TX+px+nx*yu*ch,float(YW(TX))+py+ny*yu*ch+0*x_,le+x_*ch],-1);dn=np.stack([TX+px+nx*yl*ch,float(YW(TX))+py+ny*yl*ch,le+x_*ch],-1);G.append(np.vstack([up,dn[::-1][1:-1]]))
loft(W,G,W_,9,True,uv=np.stack([np.repeat(np.linspace(0,1,n)[:,None],66,1),np.tile(np.linspace(0,1,66),(n,1))],-1),flip=True);cap(W,G[-1],W_,9,(.0,1,0))
# lights, wicks
rbox(W,(TX+.10,float(YW(TX))+.02,float(LE(TX))+.04),(.16,.05,.16),.02,(.0,.9,.25),4,seg=5)
for x in np.linspace(9,16.3,9): p=wpt(x,A([.995]),1)[0];pipe(W,[p,p+A([0,-.005,.10]),p+A([0,-.01,.22])],.004,DK,3,5)
for y in(.7,1.3,1.9): pass
rbox(W,(1.95,-1.18,16.0),(.05,.16,.30),.03,(1,.98,.9),4,seg=4) # wing root landing light
# ---- engine
E=Mesh();EX,EY,EZ=5.75,-2.02,12.95;c=(EX,EY,EZ);Q=.94
lip=[(1.05,1.0),(.62,.965),(.30,.965),(.12,1.0),(.03,1.045),(0,1.09),(.03,1.135),(.12,1.18),(.30,1.215)]
lathe(E,[(a,b*Q) for a,b in lip],c,(0,0,1),AL,7,112)
lathe(E,[(a,b*Q) for a,b in[(.30,1.215),(.7,1.255),(1.3,1.275),(1.9,1.262),(2.4,1.215),(2.85,1.13),(3.15,1.045),(3.16,1.03),(2.9,1.05),(2.2,1.06),(1.6,1.04),(1.05,1.0)]],c,(0,0,1),W_,10,112,hard=(6,7))
for z,r in((.31,1.217),(1.42,1.277),(2.02,1.255)): pipe(E,[A(c)+A([math.cos(a)*r*Q,math.sin(a)*r*Q,z]) for a in np.linspace(0,2*pi,97)[:-1]],.0045,DK,3,5,closed=True)
for s in(1,-1): # strake and latches
    a=.78;p=A(c)+A([s*math.cos(a)*1.24*Q,math.sin(a)*1.24*Q,1.0]);d=A([s*math.cos(a),math.sin(a),0]);g=[p-d*.02,p+d*.24+A([0,0,.62]),p+d*.24+A([0,0,.98]),p-d*.02+A([0,0,1.15])];o=np.cross(d,[0,0,1])
    ext(E,[(0,0),(.62,.26),(.98,.26),(1.15,0)],p-d*.03,(0,0,1),d,o,.022,.008,W_,0)
    for z in(1.55,1.8,2.05,2.3): q=A(c)+A([s*.10,-1.268*Q,z]);rbox(E,q,(.12,.02,.05),.006,ST,1)
FN=Mesh();NB=18
for i in range(NB): # wide twisted blades with a metal leading edge
    G=[]
    for k in np.linspace(0,1,26):
        r=.30+.62*k;tw=.42+.62*k**.9;ch=.27+.14*math.sin(pi*min(1,k*.95+.08));sw=.085*math.sin(k*pi*1.25)-.10*k*k;x_,yu,yl=foil(20,.075-.045*k,camb=.055)
        X=(x_-.45)*ch;pts=[]
        for xx,yy in list(zip(X,yu*ch))+list(zip(X[::-1][1:-1],(yl*ch)[::-1][1:-1])):
            ax=xx*math.cos(tw)-yy*math.sin(tw);tg=xx*math.sin(tw)+yy*math.cos(tw)+sw;an=tg/r;pts.append((r*math.sin(an),r*math.cos(an),.62+ax))
        G.append(pts)
    G=A(G)@rz(2*pi*i/NB).T;loft(FN,G,(.105,.11,.12),1,True,flip=True);loft(FN,np.concatenate([G[:,-3:],G[:,:4]],1)*A([1,1,1])+A([0,0,-.0012]),(.66,.67,.69),7,flip=True)
lathe(FN,[(.02,1e-3),(.05,.05),(.12,.11),(.25,.19),(.42,.265),(.60,.30),(.85,.315)],(0,0,0),(0,0,1),(.05,.052,.058),0,64)
sp_=[];sq=np.linspace(.4,5.6,60)
for a in sq: z=.045+.40*(a/5.6)**1.3;r=np.interp(z,[.02,.05,.12,.25,.42,.60],[0,.05,.11,.19,.265,.30]);sp_.append((math.cos(a*1.15)*r,math.sin(a*1.15)*r,z-.006))
pipe(FN,sp_,np.interp(np.linspace(0,1,60),[0,1],[.008,.024]),(.88,.88,.86),0,8)
for i in range(44): # stator vanes
    a=2*pi*i/44;G=[]
    for k in np.linspace(0,1,8):
        r=.40+.60*k;x_,yu,yl=foil(10,.08,camb=.05);pts=[(r*math.sin(a+yy*.24/r),r*math.cos(a+yy*.24/r),1.12+xx*.24) for xx,yy in list(zip(x_,yu))+list(zip(x_[::-1][1:-1],yl[::-1][1:-1]))];G.append(pts)
    loft(E,A(G)*A([.93,.93,1])+A(c),ST,1,True,flip=True)
lathe(E,[(.86,.29),(1.6,.52),(2.4,.66),(3.0,.68),(3.6,.60),(4.15,.47),(4.16,.45),(3.9,.46)],c,(0,0,1),AL,1,72,hard=(5,6));lathe(E,[(3.7,.30),(4.1,.31),(4.5,.22),(4.85,.09),(4.92,1e-3)],c,(0,0,1),(.33,.30,.28),1,48);lathe(E,[(3.85,.29),(3.85,.47)],c,(0,0,1),DK,3,48,flip=False)
lathe(E,[(1.38,.30),(1.38,1.0)],c,(0,0,1),(.02,.02,.022),3,48)
# pylon
G=[]
for t in np.linspace(0,1,34):
    z=14.0+t*7.0;h1=np.interp(t,[0,.12,.35,.62,1],[-.92,-.68,-.60,-.88,-1.02]);
    lowr=np.interp(t,[0,.12,.45,.72,1],[-.95,-.98,-1.05,-1.38,-1.06]);w=.21*math.sin(pi*min(1,t*.96+.03))**.6;a=np.linspace(0,2*pi,29)[:-1];G.append(np.stack([EX+w*np.sign(np.cos(a))*np.abs(np.cos(a))**.6,(h1+lowr)/2+(h1-lowr)/2*np.sign(np.sin(a))*np.abs(np.sin(a))**.6,np.full(28,z)],-1))
loft(E,G,W_,0,True,flip=True)
# ---- main gear (x>0): two wheels, oleo, links, stay, lines, door
def wheel(m,c,r,w,sd):
    c=A(c,float);p=[(-w/2+.02,r*.58),(-w/2,r*.66),(-w/2+.004,r*.80),(-w/2+.03,r*.92),(-w/2+.07,r*.985)]
    pr=p[:]
    for k in np.linspace(-.5,.5,29): # tread grooves
        x=k*(w-.16);g=.012 if abs(((k*5)%1)-.5)>.40 and abs(k)<.46 else 0;pr.append((x,r*(1-.10*k*k*.5)-g))
    pr+=[(-a,b) for a,b in p[::-1]];lathe(m,pr,c,(1,0,0),RB,3,72)
    for s in(1,-1):
        lathe(m,[(s*(w/2-.02),r*.58),(s*(w/2-.015),r*.555),(s*(w/2-.06),r*.50),(s*(w/2-.09),r*.34),(s*(w/2-.05),r*.26),(s*(w/2-.02),r*.20),(s*(w/2-.02),1e-3)],c,(1,0,0),(.66,.67,.68),0,56,flip=s>0)
        for i in range(10): a=2*pi*i/10;q=c+A([s*(w/2-.085),math.cos(a)*r*.42,math.sin(a)*r*.42]);cyl(m,q-A([s*.02,0,0]),q+A([s*.022,0,0]),.017,AL,7,8,.003)
        for i in range(9): a=2*pi*(i+.5)/9;q=c+A([s*(w/2-.082),math.cos(a)*r*.31,math.sin(a)*r*.31]);cyl(m,q-A([s*.01,0,0]),q+A([s*.012,0,0]),.030,DK,3,14)
    for k in range(5): lathe(m,[(sd*(-.10-k*.022),.10),(sd*(-.10-k*.022),r*.50),(sd*(-.113-k*.022),r*.50),(sd*(-.113-k*.022),.10)],c,(1,0,0),(.17,.15,.14),1,40,hard=(1,2),flip=sd<0)
MG=Mesh();gx,gz=3.80,22.2;ay=GY+.585
for s in(1,-1): wheel(MG,(gx+s*.465,ay,gz),.585,.43,s)
cyl(MG,(gx-.62,ay,gz),(gx+.62,ay,gz),.075,ST,1,24,.01);cyl(MG,(gx,ay-.10,gz),(gx,ay+.42,gz),.105,ST,1,28,.02);cyl(MG,(gx,ay+.30,gz),(gx,ay+.95,gz),.082,(.80,.81,.83),7,32,.0);cyl(MG,(gx,ay+.80,gz),(gx,-1.25,gz),.150,W_,0,36,.02)
for y in(ay+.80,ay+1.15,-1.7): lathe(MG,[(0,.15),(0,.178),(.05,.178),(.05,.15)],(gx,y,gz),(0,1,0),W_,0,36,hard=(1,2))
for s,z0 in((1,.11),): # torque links
    k=A([gx,ay+.62,gz+.46])
    for y in(ay+.30,ay+.98):
        for e in(-.07,.07): pipe(MG,[(gx+e,y,gz+.10),(gx+e*.3,k[1],k[2])],A([.030,.020]),W_,0,10)
    cyl(MG,k-A([.08,0,0]),k+A([.08,0,0]),.026,AL,7,14)
pipe(MG,[(gx-.05,-2.3,gz),(gx-1.05,-1.72,gz),(gx-1.75,-1.38,gz)],.055,W_,0,16);cyl(MG,(gx-.95,-1.86,gz-.09),(gx-.95,-1.62,gz+.09),.075,ST,1,18,.01);pipe(MG,[(gx,-2.0,gz-.14),(gx-.1,-1.55,gz-.62)],.045,(.75,.76,.78),7,14)
for k,(ox,oz) in enumerate(((.16,.05),(.17,-.03),(-.13,.12))): pipe(MG,[(gx+ox,-1.4,gz+oz),(gx+ox*1.05,-2.0,gz+oz),(gx+ox*1.1,ay+1.0,gz+oz),(gx+ox*1.5,ay+.6,gz+oz+.10),(gx+ox*1.2,ay+.25,gz+oz+.05),(gx+ox*2.0,ay+.06,gz+oz)],.013,DK if k else (.55,.30,.05),3,8)
ext(MG,[(-.45,0),(.45,0),(.38,-1.55),(-.30,-1.55)],(gx+.33,-1.28,gz),(0,0,1),(0,1,0),(1,0,0),.045,.015,W_,0)
# ---- nose gear
NG=Mesh();nz=5.9;nr=.38;ny=GY+nr
for s in(1,-1): wheel(NG,(s*.25,ny,nz),nr,.22,s)
cyl(NG,(-.26,ny,nz),(.26,ny,nz),.05,ST,1,20,.01);cyl(NG,(0,ny-.06,nz),(0,ny+.75,nz-.03),.055,(.80,.81,.83),7,26);cyl(NG,(0,ny+.55,nz-.02),(0,-1.85,nz-.10),.092,W_,0,30,.015);pipe(NG,[(0,-2.55,nz-.05),(0,-2.05,nz-.95)],.05,W_,0,14)
for s in(1,-1):
    pipe(NG,[(s*.07,ny+.62,nz+.06),(s*.02,ny+.42,nz+.30),(s*.06,ny+.16,nz+.05)],.020,W_,0,10);lathe(NG,[(0,1e-3),(0,.085),(-.02,.092),(-.07,.075),(-.10,.03),(-.10,1e-3)],(s*.17,-2.42,nz-.17),(0,0,-1),(1,.98,.92),4,28,flip=False);pipe(NG,[(s*.17,-2.42,nz-.08),(0,-2.40,nz-.05)],.018,ST,1,8)
    ext(NG,[(-.95,0),(.62,0),(.62,-.52),(-.95,-.42)],(s*.40,-1.98,nz-.05),(0,0,1),(0,1,0),(s,0,0),.03,.01,W_,0)
rbox(NG,(0,ny+.42,nz+.03),(.16,.10,.05),.02,ST,1);pipe(NG,[(.06,-2.0,nz),(.08,ny+.8,nz),(.10,ny+.35,nz+.08),(.12,ny+.1,nz)],.010,DK,3,8)
# ---- tail
def lift_surf(m,root,tip,cr,ct,t,mat,col,vert=False,cut=None,n=40,uvf=None):
    x_,yu,yl=foil(40,t,camb=0.);G=[]
    for k in np.linspace(0,1,n):
        o=A(root)+(A(tip)-A(root))*k;ch=cr+(ct-cr)*k;e=1. if k<.96 else math.sqrt(max(0,1-((k-.96)/.0401)**2))*.9+.1;off=yu*ch*e
        pt=lambda y,z:(o+A([y,0,z])) if vert else (o+A([0,y,z]))
        G.append([pt(y,x*ch) for x,y in zip(x_,off)]+[pt(-y,x*ch) for x,y in list(zip(x_,off))[::-1][1:-1]])
    G=A(G);loft(m,G,col,mat,True,uv=None if uvf is None else uvf(G),flip=not vert);cap(m,G[-1],col,mat,A(tip)-A(root))
lift_surf(B,(0,1.75,36.0),(0,8.05,41.6),6.1,2.15,.10,8,W_,True,uvf=lambda G:np.stack([(G[...,2]-35.5)/9.,(G[...,1]-1.5)/7.],-1))
ext(B,[(-3.1,-.25),(.75,-.25),(.75,.78)],(0,2.12,36.0),(0,0,1),(0,1,0),(1,0,0),.20,.09,W_,0,seg=5)
for s in(1,-1):
    lift_surf(B,(s*.35,1.02,39.4),(s*6.25,1.60,42.95),4.1,1.45,.10,0,WG if 0 else (.60,.62,.64)) if s>0 else None
H=Mesh();lift_surf(H,(.35,1.02,39.4),(6.25,1.60,42.95),4.1,1.45,.10,0,(.60,.62,.64));B.put(H,np.diag([-1,1,1]))
for s in(1,-1): pipe(B,[(s*.9,1.12,42.55),(s*6.1,1.63,44.0)],.006,DK,3,5);pipe(B,[(s*.9,1.02,42.55),(s*6.1,1.53,44.0)],.006,DK,3,5)
for y in np.linspace(4,7.6,6): z=36+(y-1.75)/6.3*5.6+6.1-(y-1.75)/6.3*3.95;pipe(B,[(0,y,z),(0,y,z+.2)],.004,DK,3,5)
pipe(B,[(0,2.6,41.2),(0,7.95,43.35)],.007,DK,3,5)
rbox(B,(0,8.05,42.9),(.07,.06,.24),.03,(1,1,1),4)
MIR=np.diag([-1.,1,1])
for nm,mm in(('wing',W),('eng',E),('flapin',FI),('flapout',FO),('spoil',SO),('spoili',SI),('ail',AI),('slat',SL),('gear',MG)):
    node(nm+'L').put(mm,MIR);node(nm+'R').put(mm)
NODES['fan']=FN;NODES['nose']=NG

def hp_(x,c,s,dy=0): p=wpt(x,A([c]),s)[0];p[1]+=dy;return [round(float(v),4) for v in p]
HINGE=dict(flapin=[hp_(2.42,fl(2.42)+.03,-1,-.10),hp_(6.28,fl(6.28)+.03,-1,-.10)],flapout=[hp_(6.42,fl(6.42)+.03,-1,-.06),hp_(13.05,fl(13.05)+.03,-1,-.06)],spoil=[hp_(6.55,fl(6.55)-.03,1),hp_(12.9,fl(12.9)-.03,1)],spoili=[hp_(2.9,fl(2.9)-.03,1),hp_(4.75,fl(4.75)-.03,1)],ail=[hp_(13.22,.76,1,-.05),hp_(16.1,.76,1,-.04)],slat=[hp_(2.62,.02,1),hp_(16.2,.02,1)],gear=[[3.8,-1.30,21],[3.8,-1.30,23]],nose=[[-1,-1.95,5.85],[1,-1.95,5.85]],fan=[EX,EY,EZ])
