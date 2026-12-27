from geokit2 import *
# 0 white 1 plastic 2 charcoal cut-outs 3 fabric 4 magenta 5 orange 6 yellow 7 lime 8 cyan 9 violet
FL=-1.0;rng=np.random.default_rng(21);X=9.5;ZF,ZB=-11.5,7.5;HT=6.6;RC=1.9
ponds=unary_union([Point(-3.9,-3.9).buffer(1.75,quad_segs=16),Point(-1.9,-5.6).buffer(.85,quad_segs=12),Point(4.3,-5.3).buffer(1.35,quad_segs=14)])
sq=box(-1.8,-1.8,1.8,2.2);rf=box(-X+RC,ZF+RC,X-RC,ZB-RC)
poly((0,0,0),UX,UZ,sq,0,(0,1,0),1.7);poly((0,0,0),UX,UZ,rf.difference(ponds).difference(sq),0,(0,1,0),.7)
for g in ponds.geoms if hasattr(ponds,'geoms') else [ponds]: sweep([(x,FL,z) for x,z in list(g.exterior.coords)[:-1]],(0,-FL,0),8,(g.centroid.x,-.5,g.centroid.y),True,.6,closed=True)
# endless white backdrop: floor curves up into walls; plan is a rounded box
cl=[(X-RC,ZF+RC),(X-RC,ZB-RC),(-X+RC,ZB-RC),(-X+RC,ZF+RC)]
def side(o,U,L,n):
    o,U,n=[np.array(q,float) for q in(o,U,n)];pr=[(RC*math.sin(t),RC-RC*math.cos(t)) for t in np.linspace(0,pi/2,9)]+[(RC,HT)]
    sweep([o+n*a+np.array([0,b,0]) for a,b in pr],U*L,0,tuple(o+U*L/2+np.array([0,3.,0])-n*2),True,.6)
side((-X+RC,0,ZF+RC),UX,2*(X-RC),(0,0,-1));side((-X+RC,0,ZB-RC),UX,2*(X-RC),(0,0,1));side((X-RC,0,ZF+RC),UZ,ZB-ZF-2*RC,(1,0,0));side((-X+RC,0,ZF+RC),UZ,ZB-ZF-2*RC,(-1,0,0))
for (x,z),a0 in zip(cl,(-pi/2,0,pi/2,pi)):
    A=np.linspace(a0,a0+pi/2,10);pr=[(RC*math.sin(t),RC-RC*math.cos(t)) for t in np.linspace(0,pi/2,9)]+[(RC,HT)];P=np.array([[x+r*math.cos(a),y,z+r*math.sin(a)] for r,y in pr for a in A]);N=np.array([[-math.sin(t)*math.cos(a),math.cos(t),-math.sin(t)*math.sin(a)] for t in list(np.linspace(0,pi/2,9))+[pi/2] for a in A]);S=np.r_[0,np.cumsum([math.dist(p,q) for p,q in zip(pr,pr[1:])])]
    T=[]
    for j in range(len(pr)-1):
        for i in range(9): q=j*10+i;T+=[[q,q+10,q+1],[q+1,q+10,q+11]]
    patches.append(dict(P=P,N=N,uv=np.array([[RC*(a-a0),s] for s in S for a in A]),T=np.array(T),mat=0,d=.6))
# rainbow ribbon: out of the floor, up the wall, over in a loop above the seat
def bend(P,n):
    P=np.array(P,float);t=np.linspace(0,len(P)-1,n);i=np.minimum(t.astype(int),len(P)-2);f=(t-i)[:,None];g=lambda k:P[np.clip(k,0,len(P)-1)]
    a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f**2+(-a+3*b-3*c+d)*f**3)
pa=bend([(2.6,.03,-1.6),(2.6,.03,-5.),(2.5,.06,-8.),(2.2,.9,-10.3),(1.7,2.7,-11.1),(1.0,4.6,-10.6),(.2,5.9,-8.8),(-.6,6.2,-6.4),(-1.2,5.2,-4.7),(-1.5,4.1,-5.4),(-1.9,4.0,-7.0),(-2.9,5.1,-8.4),(-4.6,6.6,-9.2),(-6.8,8.2,-9.6)],78)
for k,m in enumerate((4,5,6,7,8,9)):
    q=pa.copy();q[:,0]+=k*.235;sweep(q,(.225,0,0),m,None,False,.8)
# second ribbon along the right wall, three wide stripes in a wave
pb=bend([(9.4,.6,7.),(9.35,1.6,3.),(9.35,3.4,-.5),(9.35,3.2,-3.8),(9.35,1.7,-6.4),(9.2,1.6,-8.6),(8.6,2.8,-10.6)],46)
for k,m in enumerate((8,7,6)): sweep(pb+[-.10-.02*k,k*.42,0],(0,.40,0),m,None,False,.5)
# flowers, all flat cut-outs
def flower(cx,cy,r,n,q=.34):
    return unary_union([af.rotate(af.translate(af.scale(Point(0,0).buffer(1,quad_segs=7),r*.36,r*q),r*.62,0),k*360/n,origin=(0,0)) for k in range(n)]+[Point(0,0).buffer(r*.42,quad_segs=6)])
FLOWERS=[]
def plant(x,z,h,r,m,c,n,ry=0.,lean=.0):
    U=np.array([math.cos(ry),0,-math.sin(ry)]);n_=np.array([math.sin(ry),0,math.cos(ry)]);o=np.array([x,0,z],float)
    t=np.linspace(0,1,12);st=LineString([(lean*a*a,h*a) for a in t]).buffer(.045,cap_style=2,quad_segs=3)
    lf=lambda s,y:af.translate(af.rotate(af.scale(Point(.5,0).buffer(.5,quad_segs=7),.75,.26,origin=(0,0)),s,origin=(0,0)),lean*(y/h)**2,y)
    ext(unary_union([st,lf(38,h*.25),lf(145,h*.42)]).simplify(.006),o,U,UY,n_,.05,7,.6)
    p=o+U*lean+np.array([0,h,0]);FLOWERS.append([*map(float,p),r,m,ry]);ext(af.rotate(flower(0,0,r,n),rng.random()*60,origin=(0,0)).simplify(.004),p+n_*.05,U,UY,n_,.05,m,.7);ext(Point(0,0).buffer(r*.27,quad_segs=7),p+n_*.10,U,UY,n_,.05,c,.8)
for a in((-6.6,-7.6,3.7,1.15,4,6,8,.55,.3),(-7.6,-5.2,2.5,.85,5,1,7,.9,-.2),(-5.3,-8.7,2.4,.8,8,6,9,.35,.2),(-6.2,-6.0,1.5,.58,9,6,8,.7,.1),(-8.0,-2.6,3.1,1.0,6,5,9,1.25,.25),(-7.7,-.4,1.9,.7,4,6,7,1.4,.1),
 (6.4,-8.3,3.3,1.05,8,1,9,-.55,-.25),(7.4,-6.2,2.2,.8,4,6,8,-.85,.2),(5.3,-9.0,1.9,.65,6,5,7,-.35,-.1),(6.5,-2.2,1.3,.5,5,6,8,-1.2,.05),(-3.,6.3,3.,1.,4,6,8,pi,.2),(3.4,6.5,2.4,.9,8,6,9,pi,-.2),(0.4,6.8,3.6,1.1,5,1,7,pi,.2)): plant(*a)
# skyline in layers along the back wall
def sky(y0,seed,hmax,w0=-7.4,w1=7.4):
    r=np.random.default_rng(seed);x=w0;s=[]
    while x<w1:
        w=r.uniform(.45,1.1);h=r.uniform(.35,1.)*hmax;b=box(x,0,x+w,h)
        if r.random()<.25: b=unary_union([b,box(x+w*.42,0,x+w*.58,h+.55)])
        if r.random()<.2: b=unary_union([b,Point(x+w/2,h).buffer(w*.42,quad_segs=6)])
        s.append(b);x+=w*r.uniform(.8,1.35)
    return unary_union(s).buffer(.001)
g=sky(0,4,2.5);ext(g,(0,.02,-9.85),UX,UY,UZ,.06,8,.4,back=False);g=sky(0,9,1.6);ext(g,(0,.02,-9.45),UX,UY,UZ,.06,2,.4,back=False)
# standing rings and dots
for x,y,z,r,m,m2 in((-3.3,2.3,-9.1,1.15,5,6),(4.6,3.9,-9.6,1.35,9,4),(8.4,5.2,-7.2,.8,5,6),(-8.6,4.9,-4.6,.95,8,7),(-1.7,1.25,-8.9,.55,7,8)):
    c=Point(0,0);ry=math.atan2(-x,-z)+pi;ry=math.atan2(x,z)+pi;U=np.array([math.cos(ry),0,-math.sin(ry)]);n_=np.array([math.sin(ry),0,math.cos(ry)]);o=np.array([x,y,z])
    ext(c.buffer(r,quad_segs=12).difference(c.buffer(r*.80,quad_segs=12)),o,U,UY,n_,.06,m,.5);ext(c.buffer(r*.62,quad_segs=10).difference(c.buffer(r*.46,quad_segs=10)),o,U,UY,n_,.06,m2,.5);ext(c.buffer(r*.27,quad_segs=8),o,U,UY,n_,.06,m,.5)
# left wall: a listener in headphones with flourishes and birds, all flat
W_=lambda y,z,d=0.:np.array([-X+.12+d,y,z])
def wall(sh,y,z,m,d=0.): ext(sh,W_(y,z,d),(0,0,-1.),UY,(1.,0,0),.05,m,.5,back=False)
def curl(turns,r0,w,tail,flip=1):
    t=np.linspace(0,turns*2*pi,46);rr=r0*(1-.80*t/t[-1]);p=[(flip*(math.cos(a)*q-r0),math.sin(a)*q) for a,q in zip(t,rr)];p=[(0+.0*k,-tail*(1-k/9)) for k in range(9)]+p
    return unary_union([LineString(p).buffer(w,quad_segs=4)]+[Point(p[-1]).buffer(w*2.1,quad_segs=6)]).simplify(.004)
head=unary_union([af.scale(Point(0,2.05).buffer(.62,quad_segs=12),.86,1.1),box(-.24,1.0,.24,1.7),af.scale(Point(0,.1).buffer(1.35,quad_segs=14),1.,.82).intersection(box(-3,.0,3,3))])
hair=af.scale(Point(.05,2.28).buffer(.66,quad_segs=10),1.02,.98).difference(box(-3,0,3,2.02))
wall(unary_union([head,hair]).buffer(0),1.35,1.6,2,.06)
band=af.scale(Point(0,2.12).buffer(.86,quad_segs=14),.92,1.05).difference(af.scale(Point(0,2.12).buffer(.74,quad_segs=14),.92,1.05)).intersection(box(-3,2.1,3,4));wall(band,1.35,1.6,4,.13)
for s in(-1,1): wall(af.scale(Point(s*.74,2.02).buffer(.36,quad_segs=8),.62,1.),1.35,1.6,4,.14)
for y,z,tn,r0,w,tl,f,m in((1.9,3.4,1.5,.95,.085,1.6,1,8),(2.3,4.3,1.3,.70,.07,2.0,1,4),(1.7,-.1,1.5,.90,.085,1.4,-1,5),(2.6,-.9,1.25,.62,.06,2.3,-1,7),(3.6,3.0,1.2,.5,.05,1.0,1,9),(4.2,.3,1.3,.5,.05,1.2,-1,8)): wall(curl(tn,r0,w,tl,f),y,z,m,.0)
bird=unary_union([Polygon([(0,0),(.25,.28),(.62,.34),(.30,.14),(.08,-.10),(-.08,-.10),(-.30,.14),(-.62,.34),(-.25,.28)]).buffer(.012)])
for y,z,k,m in((5.0,2.6,1.,2),(5.5,1.2,.7,2),(4.9,-1.0,.8,8),(5.7,3.9,.55,4)): wall(af.scale(bird,k,k,origin=(0,0)),y,z,m)
# three arrows shooting up by the skyline
for x,h,m in((5.9,3.0,7),(6.6,3.9,5),(7.3,2.6,8)): ext(Polygon([(-.13,0),(.13,0),(.13,h-.55),(.36,h-.55),(0,h),(-.36,h-.55),(-.13,h-.55)]),(x,.02,-9.3),UX,UY,UZ,.05,m,.4,back=False)
NF=len(patches);furniture();NSHIP=len(patches)
