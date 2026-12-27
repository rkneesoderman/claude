from geokit2 import *
# 0 siding 1 white trim 2 asphalt 3 fabric 4 roof 5 lamp 6 dark wood/metal 7 lit window 8 grass and leaves 9 concrete
rng=np.random.default_rng(12)
sq=box(-1.85,-1.85,1.85,2.3);road=box(-3.6,-70,3.6,26)
cross=box(-60,-34,60,-27)
rd=road.union(cross)
poly((0,0,0),UX,UZ,sq,2,(0,1,0),1.7);poly((0,0,0),UX,UZ,rd.intersection(box(-8,-26,8,12)).difference(sq),2,(0,1,0),.62);poly((0,0,0),UX,UZ,rd.difference(box(-8,-26,8,12)),2,(0,1,0),.15)
# kerbs, verge and pavement
drv=[box(s*3.6 if s>0 else -9.5,z-1.5,9.5 if s>0 else -3.6,z+1.5) for s,z in((-1,-8.2),(1,-3.4),(-1,-21.5),(1,-17.5),(1,9),(-1,5.5))];D_=unary_union(drv)
pav=unary_union([box(3.75,-26.8,5.2,26),box(-5.2,-26.8,-3.75,26)]);kerb=unary_union([box(3.6,-26.8,3.75,26),box(-3.75,-26.8,-3.6,26)])
poly((0,.10,0),UX,UZ,pav.union(kerb).union(D_),9,(0,1,0),.45)
for s in(-1,1): poly((s*3.6,0,0),UZ,UY,box(-26.8,0,26,.10),9,(-s,0,0),.4)
lawn=box(-32,-26.8,32,26).difference(box(-3.6,-30,3.6,30)).difference(pav).difference(kerb).difference(D_);poly((0,.09,0),UX,UZ,lawn,8,(0,1,0),.28)
poly((0,.05,0),UX,UZ,box(-60,-70,60,-34).difference(road),8,(0,1,0),.08)
def house(cx,cz,w,d,h,s,lit=(),st=0):
    """front faces the road: s=-1 house on the left"""
    U=np.array([0,0,1.])*-s;Nn=np.array([-s*1.,0,0]);x0=cx-s*d/2  # front plane x
    o=np.array([x0,.09,cz]);side=h;rf=w*.36
    fr=Polygon([(-w/2,0),(w/2,0),(w/2,side),(0,side+rf),(-w/2,side)])
    poly(o,U,UY,fr,0,tuple(Nn),.5);poly(o-Nn*d,U,UY,fr,0,tuple(-Nn),.12)
    for k in(-1,1): poly(o+U*k*w/2,-Nn,UY,box(0,0,d,side),0,tuple(U*k),.35)
    L=math.hypot(w/2,rf)
    for k in(-1,1):
        dn=(U*k*(w/2)-np.array([0,rf,0]))/L;n=np.cross(dn,-Nn);n*=np.sign(n[1]);poly(o+np.array([0,side+rf+.08,0])+Nn*.45,-Nn,dn,box(0,-.02,d+.9,L+.5),4,tuple(n),.3)
        a=o+Nn*.46+np.array([0,side+rf+.06,0]);b=a+dn*(L+.5);tube([a,b],.07,1,.4,4)
    def win(u,y,ww,hh,l,arch=False):
        q=box(u-ww/2,y-hh/2,u+ww/2,y+hh/2)
        if arch: q=q.union(Point(u,y+hh/2).buffer(ww/2,quad_segs=8).intersection(box(u-ww,y+hh/2,u+ww,y+hh/2+ww)))
        poly(o+Nn*.03,U,UY,q,7 if l else 6,tuple(Nn),.5);f=q.buffer(.09,join_style=2).difference(q);f=f.union(box(u-.03,y-hh/2,u+.03,y+hh/2+(ww/2 if arch else 0))).union(box(u-ww/2,y-.03,u+ww/2,y+.03));ext(f,o+Nn*.05,U,UY,Nn,.06,1,.5,back=False)
    win(-w*.27,1.55,1.3,1.2,'a' in lit);win(w*.29,1.55,1.3,1.2,'b' in lit);win(-w*.24,h-1.0,1.0,1.1,'c' in lit) if h>4 else None;win(w*.24,h-1.0,1.0,1.1,'d' in lit) if h>4 else None;win(0,side+rf*.30,.9,.6,'e' in lit,True)
    # door, porch, step
    poly(o+Nn*.03,U,UY,box(-.48,.18,.48,2.25),6,tuple(Nn),.6);ext(box(-.6,.18,.6,2.38).difference(box(-.48,0,.48,2.25)),o+Nn*.05,U,UY,Nn,.07,1,.5,back=False)
    c=o+Nn*.8;bx(c[0],.18,c[2],1.6,.2,2.6,9,dens=.5,skip='y-');bx(c[0],2.75,c[2],1.8,.12,3.0,1,dens=.4)
    for k in(-1.3,1.3): p=o+Nn*1.45+U*k;bx(p[0],1.45,p[2],.10,2.55,.10,1,dens=.5,skip='y-y+')
house(-14.,-9.6,9.,8.,3.1,-1,'a');house(14.5,-6.8,9.4,8.,5.2,1,'de');house(-14.5,-21.5,9.6,8.,5.2,-1,'b');house(14.,-19.4,9.,8.,3.1,1,'');house(14.,6.8,9.,8.,3.1,1,'b');house(-14.5,7.4,9.4,8.,5.2,-1,'c')
# the house at the end of the street, front on
def endhouse(cx,cz,w,h,lit):
    o=np.array([cx,.05,cz]);fr=Polygon([(-w/2,0),(w/2,0),(w/2,h),(0,h+3.4),(-w/2,h)]);poly(o,UX,UY,fr,0,(0,0,1),.3)
    L=math.hypot(w/2,3.4)
    for k in(-1,1): dn=np.array([k*w/2,-3.4,0])/L;n=np.array([k*3.4,w/2,0])/L;poly(o+np.array([0,h+3.48,.5]),(0,0,-1),dn,box(0,0,9,L+.5),4,tuple(n),.15)
    for u,y,l in((-2.6,1.6,0),(2.6,1.6,0),(-2.4,4.3,0),(2.4,4.3,1),(0,4.3,0)): poly(o+np.array([0,0,.03]),UX,UY,box(u-.6,y-.65,u+.6,y+.65),7 if l and lit else 6,(0,0,1),.4);ext(box(u-.7,y-.75,u+.7,y+.75).difference(box(u-.6,y-.65,u+.6,y+.65)).union(box(u-.03,y-.65,u+.03,y+.65)),o+np.array([0,0,.05]),UX,UY,UZ,.06,1,.3,back=False)
endhouse(1.5,-41,10.5,5.4,1);endhouse(-15,-42,10,5.2,0);endhouse(18,-43,10,5.2,0)
# street lamps: hooked poles, each with a pool of light
for x,z in((4.6,-6.5),(-4.6,-17.),(4.6,-25.6),(-4.6,8.)):
    s=-1 if x>0 else 1;tube([(x,.1,z),(x,2.,z),(x,4.6,z),(x+s*.12,5.05,z),(x+s*.5,5.32,z),(x+s*1.1,5.36,z)],.055,6,.4,7);bx(x+s*1.35,5.32,z,.62,.12,.28,6,dens=.4,skip='y-');poly((x+s*1.35,5.255,z),UX,UZ,box(-.27,-.12,.27,.12),5,(0,-1,0),.4)
# trees and hedges
def tree(x,z,h,r):
    tube([(x,0,z),(x+.05,h*.3,z),(x-.05,h*.55,z+.05)],.16,6,.4,7)
    for k in range(6):
        a=k*2.4;q=r*rng.uniform(.55,.85);cx,cz,cy=x+math.cos(a)*r*.55*(k>0),z+math.sin(a)*r*.55*(k>0),h*.62+rng.uniform(-.2,.5)*r;ph=rng.random()*6
        revolve(cx,cz,[(1e-3,cy-q),(q*.7,cy-q*.72),(q,cy-q*.1),(q*.86,cy+q*.5),(q*.45,cy+q*.9),(1e-3,cy+q)],8,.3,9,wob=lambda p,t,ph=ph:p*np.array([1+.14*math.sin(t*3+ph),1,1+.14*math.cos(t*2+ph)]))
for x,z,h,r in((-7.8,-3.6,4.6,1.5),(7.6,-11.8,5.6,1.8),(-8.4,-15.2,5.,1.6),(8.2,2.4,4.2,1.4),(-7.6,13.,5.,1.6),(7.4,-23.5,4.6,1.5),(9.,-31+4.5,4.,1.3)): tree(x,z,h,r)
for x,z,w,d in((-9.2,-13.2,.7,2.4),(9.2,-9.6,.7,2.2),(-9.2,-6.2,.7,1.4),(9.4,.0,.7,3.)): bx(x,.5,z,w,.9,d,8,dens=.5,skip='y-')
# mailboxes, bins and a parked car
for x,z in((4.35,-5.4),(-4.35,-10.2),(4.35,-19.6)): bx(x,.6,z,.08,1.0,.08,6,dens=.5,skip='y-');bx(x,1.18,z,.22,.24,.46,1,dens=.8)
def car(x,z):
    b=Polygon([(-2.1,.28),(2.1,.28),(2.15,.62),(2.0,.82),(1.15,.92),(.45,1.38),(-1.05,1.40),(-1.75,.95),(-2.12,.88)]).buffer(.04,quad_segs=2);ext(b,(x,0,z),(0,0,-1),UY,UX,1.66,6,.5)
    g=Polygon([(.98,.95),(.40,1.32),(-.98,1.34),(-1.5,.97)]);[poly((x+s*.86,0,z),(0,0,-1),UY,g,4,(s,0,0),.4) for s in(-1,1)]
    for s in(-1,1):
        for k in(-1.35,1.35): wheel(x+s*.78,.31,z+k,.31,.2,6)
        bx(x+s*.55,.70,z-2.14,.38,.13,.05,1,dens=.6);bx(x+s*.6,.74,z+2.13,.34,.12,.05,7 if False else 4,dens=.6)
car(2.55,-10.6)
# picket fence on the left
for k in range(16): bx(-5.5,.48,-1.8+k*.32+4.2,.03,.8,.16,1,dens=.5,skip='y-')
for y in(.35,.7): bx(-5.54,y,4.8,.03,.07,5.2,1,dens=.4)
NF=len(patches);furniture();NSHIP=len(patches)
