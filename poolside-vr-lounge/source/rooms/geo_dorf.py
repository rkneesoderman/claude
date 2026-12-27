from geokit2 import *
# 0 white slab 1 white plastic 2 plaza paving 3 fabric 4 orange 5 glass front 6 dark grey 7 red 8 light strip 9 far city
FL=-1.0;rng=np.random.default_rng(11)
deck(0)
pool=box(-8,-18,8,5).buffer(0);isl=box(-5.2,-9.2,-2.6,-6.6)
plz=box(-60,-60,60,40)
poly((0,-.02,0),UX,UZ,plz.difference(box(-24,-34,24,16)),2,(0,1,0),.05);poly((0,-.02,0),UX,UZ,box(-24,-34,24,16).difference(pool),2,(0,1,0),.32)
sweep([(x,FL,z) for x,z in list(pool.exterior.coords)[:-1]],(0,FL*-1-.02,0),0,(0,-.5,-6),True,.4,closed=True)
# thin orange lip round the pool
ext(pool.buffer(.09,join_style=2).difference(pool),(0,.0,0),UX,UZ,UY,.05,4,.5,back=False)
# walkway behind the chair to the plaza
bx(0,-.09,3.8,1.8,.17,3.2,0,dens=.6)
# pergola of slats throwing stripes over the deck
for x in(-3.0,3.0):
    bx(x,3.55,1.2,.16,.26,7.0,1,dens=.6)
    for z in(-1.9,4.4): bx(x,1.6,z,.16,3.9,.16,1,dens=.6)
for k in range(13): bx(0,3.76,-2.1+k*.54,6.6,.20,.055,1,dens=.7)
bx(0,3.76,-2.42,6.9,.26,.07,4,dens=.6)
# left: glass office, white floor plates
def office(x0,x1,z0,z1,n,h=3.3,d=.25):
    H=n*h;b=((x0+x1)/2,(z0+z1)/2)
    for (o,U,w,nn) in(((x1,0,0),UZ,(z0,z1),(1,0,0)),((x0,0,0),UZ,(z0,z1),(-1,0,0)),((0,0,z1),UX,(x0,x1),(0,0,1)),((0,0,z0),UX,(x0,x1),(0,0,-1))): poly(o,U,UY,box(w[0],0,w[1],H),5,nn,d*.6)
    for k in range(n+1): bx(b[0],k*h+(.0 if k else .12),b[1],x1-x0+1.2,.34,z1-z0+1.2,0,dens=d,skip='' if k else 'y-')
office(-30,-13.5,-30,-4,4);office(-34,-16,2,20,3)
# orange fin wall on the office corner, big red panel
bx(-12.6,7.2,-4.6,.35,14.4,1.5,4,dens=.35);bx(-12.75,5.0,-17,.3,2.6,5.5,7,dens=.35)
# right: elevated guideway, gently curved
G=[(13.2+.0105*(z+6)**2 if z<-6 else 13.2,5.6,z) for z in np.linspace(34,-62,41)]
E_=np.array([1.7,0,0]);g=np.array(G)
sweep(g-[.85,0,0],E_,0,None,False,.22);patches[-1]['N']=np.tile([0,1.,0],(82,1))
sweep(g-[.85,.75,0],E_,0,None,False,.18);patches[-1]['N']=np.tile([0,-1.,0],(82,1))
for s in(-1,1): sweep(g+[s*.85,-.75,0],(0,.75,0),0 ,None,False,.3);patches[-1]['N']=np.tile([float(s),0,0],(82,1))
sweep(g+[-.87,-.42,0],(0,.16,0),4,None,False,.2);patches[-1]['N']=np.tile([-1.,0,0],(82,1))
for z in range(28,-62,-11):
    x=13.2+(.0105*(z+6)**2 if z<-6 else 0);bx(x,2.4,z,.75,4.9,1.1,0,dens=.3,skip='y+')
# robot arm on its island
bx(-3.9,-.4,-7.9,2.6,1.1,2.6,0,dens=.6,skip='y-')
rx,rz=-3.9,-7.9
revolve(rx,rz,[(.78,.15),(.78,.32),(.62,.40),(.56,.44),(.56,.95),(.50,1.06),(1e-4,1.08)],4,.8,26)
revolve(rx,rz,[(.80,.15),(.80,.21)],6,.6,26)
# three tall white blades with orange edges at the end of the pool
for k,(x,h) in enumerate(((-3.2,7.5),(0.,10.5),(3.2,7.5))):
    bx(x,h/2-.4,-20.2-k%2*1.6,.42,h+.8,2.6,0,dens=.4,skip='y-');bx(x,h/2-.4,-18.86-k%2*1.6,.44,h+.82,.10,4,dens=.4,skip='y-')
# faceted low-poly wall at the end of the pool: white and grey facets breaking into orange and red
xs=np.linspace(-15,11.5,15);ys=np.linspace(-.02,7.6,6);V={}
for a,x in enumerate(xs):
    for b,y in enumerate(ys):
        e=b in(0,)
        V[a,b]=np.array([x+(0 if a in(0,14) else rng.uniform(-.55,.55)),y+(0 if e else rng.uniform(-.4,.4))+(1.7*math.sin(a*1.1)*.5 if b==5 else 0),-24.6+(0 if e else rng.uniform(-1.1,1.1))])
for a in range(14):
    for b in range(5):
        q=[V[a,b],V[a+1,b],V[a+1,b+1],V[a,b+1]];tr=((0,1,2),(0,2,3)) if (a+b)%2 else ((0,1,3),(1,2,3))
        for t in tr:
            P=np.array([q[k] for k in t]);n=np.cross(P[1]-P[0],P[2]-P[0]);n/=np.linalg.norm(n);n*=np.sign(n[2]);c=P.mean(0);h=math.hypot((c[0]-3.6)/5.,(c[1]-3.4)/3.2)+rng.uniform(-.35,.35)
            m=4 if h<.5 else 7 if h<.72 else 6 if h<.80 else (0 if rng.random()<.72 else 2)
            e1=(P[1]-P[0])/np.linalg.norm(P[1]-P[0]);e2=np.cross(n,e1);patches.append(dict(P=P,N=np.tile(n,(3,1)),uv=np.c_[(P-P[0])@e1,(P-P[0])@e2],T=np.array([[0,1,2]]),mat=m,d=.35))
# parallel route lines: along the office, then on the paving as chevrons
for y,m,h in((3.42,4,.13),(3.62,7,.07),(6.72,4,.13)): bx(-12.87,y,-17,.05,h,27.2,m,dens=.25)
for k in range(15):
    z=4.-k*1.5
    for x in(-9.6,9.6): poly((x,-.012,z),UX,UZ,Polygon([(-.55,0),(0,-.55),(.55,0),(.55,.32),(0,-.23),(-.55,.32)]),4 if k%5 else 7,(0,1,0),.5)
for x in(-8.75,8.75): poly((x,-.012,0),UX,UZ,box(-.05,-18.4,.05,5.4),4,(0,1,0),.3)
# far white city
used=[]
for i in range(150):
    a=rng.uniform(-pi,pi);r=rng.uniform(62,150);x,z=math.sin(a)*r,-math.cos(a)*r
    if abs(x-(13.2+.0105*(z+6)**2))<11 and z<-6 or any(abs(x-p)<14 and abs(z-q)<14 for p,q in used): continue
    used.append((x,z));h=rng.uniform(8,26)+(26 if rng.random()<.22 else 0)*rng.random()+r*.06;w=rng.uniform(6,12);bx(x,h/2,z,w,h,rng.uniform(6,12),9,0,.05,'y-')
    if rng.random()<.3: bx(x,h+1.5,z,w*.45,3,w*.45,9,0,.05,'y-')
NF=len(patches);furniture();NSHIP=len(patches)
