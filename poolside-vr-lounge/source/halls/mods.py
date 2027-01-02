import sys,math,random,numpy as np
import geolib as g
from zone import *
XC=5.55;XL=-50.;XR=20.;LZ=80.
def start(): g.patches.clear()
def L8(zones,walls,mat,thick,on,off,cut_h=0.):
    for lst,m in((on,mat),(off,7)):
        for b,h in lst:
            poly((0,h-.012,0),UX,UZ,b,m,(0,-1,0),.25)
            x0,z0,x1,z1=b.bounds;sweep([(x0-.03,h-.03,z0-.03),(x1+.03,h-.03,z0-.03),(x1+.03,h-.03,z1+.03),(x0-.03,h-.03,z1+.03)],(0,.03,0),6,((x0+x1)/2,h,(z0+z1)/2),False,.12,closed=True)
def kerb(mat,d=.5,y=-2.4):
    for x,n in((-XC,1),(XC,-1)): poly((x,0,0),UZ,UY,box(0,y,LZ,0),mat,(n,0,0),d)
def dn(a,_): return 1.5 if a<14 else 1.05 if a<28 else .7
def steps(x0,z0,x1,z1,n,f0,f1,side,h,**k):
    """zones going down from f0 to f1, across the box, starting at the given side"""
    r=[]
    for i in range(n):
        u,v=i/n,(i+1)/n;f=f0+(f1-f0)*(i+1)/(n+1)
        b={'x-':w(x0+(x1-x0)*u,z0,x0+(x1-x0)*v,z1),'x+':w(x1-(x1-x0)*u,z0,x1-(x1-x0)*v,z1),'z-':w(x0,z0+(z1-z0)*u,x1,z0+(z1-z0)*v),'z+':w(x0,z1-(z1-z0)*u,x1,z1-(z1-z0)*v)}[side]
        r.append(dict(sh=b,f=f,h=h,**k))
    return r
# ------------------------------------------------------------ Backrooms
def back(k):
    start();H=3.1;E=.28
    Z=[dict(sh=w(XL,0,-XC,LZ),f=0,h=H,lit=1,gap=.08),dict(sh=w(XC,0,XR,LZ),f=0,h=H,lit=1,gap=.1),dict(sh=w(-XC,0,XC,LZ),f=None,h=6.3,lit=1,wb=-2.4,sk=False)]
    W=[];D=[]
    def door(x0,z0,x1,z1,h=2.2): D.append(dict(sh=w(x0,z0,x1,z1),f=0,h=h,sk=False))
    col=lambda x,z,s=.3: W.append(w(x-s,z-s,x+s,z+s))
    for s in(-1,1):
        for z in(4,12,20,28,36,44,52,60,68,76):
            if (k,s,z) not in((0,-1,20),(0,-1,44),(1,-1,28),(1,1,44),(0,1,60)): col(s*6.05,z,.32)
    if k==0:
        # a tall open room, a sunken seating pit, a low passage and a knot of small rooms
        Z+=[dict(sh=w(-33,27,-10,49),f=0,h=5.4,lit=1),dict(sh=w(-50,52,-9,57.4),f=0,h=2.42,lit=1,gap=.5),dict(sh=w(-24,7,-11,19),f=-.62,h=H+.55,lit=1)]
        Z+=steps(-24,10.5,-22.2,15.5,4,0,-.62,'x-',H+.55)+steps(-12.4,10.5,-11,15.5,3,0,-.62,'x+',H+.55)
        for x in(-27.5,-15.5):
            for z in(32.5,43.5): col(x,z,.42)
        W+=[hw(-50,-33,27),hw(-29,-22,27),vw(-33,27,33),vw(-33,38,49),hw(-33,-26,49),hw(-22.5,-12,49),hw(-6.4,-9,24.2),vw(-9,21,24.2)]
        W+=[hw(-50,-40,52),hw(-37.5,-28,52),hw(-25,-9,52),hw(-50,-44,57.4),hw(-41.5,-19,57.4),hw(-16.5,-9,57.4)]
        # small rooms
        W+=[vw(-16,57.4,63),vw(-16,65.4,73),hw(-16,-9.5,69),hw(-27,-18.2,64),vw(-27,57.4,60.5),vw(-27,62.8,76),hw(-27,-20,76),hw(-40,-29.5,70),vw(-40,57.4,64),vw(-40,66.5,80-3),hw(-50,-42.5,68)]
        # the quiet left part with recesses
        W+=[vw(-28,3,11),vw(-28,14,23),hw(-38,-28,3),hw(-36,-28,23),vw(-38,3,9),vw(-38,11.5,20),hw(-50,-41,14),hw(-33.4,-28,13),vw(-44,18,27)]
        for z in(6,16.5): W.append(w(-28.9,z,-28,z+1.2))
        door(-33.2,33,-32.8,38,2.6);door(-22,26.8,-10,27.2,2.9);door(-40,51.8,-37.5,52.2);door(-28,51.8,-25,52.2);door(-44,57.2,-41.5,57.6);door(-19,57.2,-16.5,57.6);door(-16.2,63,-15.8,65.4);door(-27.2,60.5,-26.8,62.8);door(-28.2,11,-27.8,14,2.3);door(-40.2,64,-39.8,66.5)
        # right: shallow rooms one after another
        W+=[hw(9,20,16),hw(6.4,11,31),hw(13.5,20,31),vw(13,31,37),vw(13,39.5,47),hw(13,20,47),hw(9.5,16,56),vw(16,56,67),hw(6.4,13,70),w(18.6,20,20,22),w(18.6,26,20,28)]
        Z.append(dict(sh=w(13,31,20,47),f=0,h=2.5,lit=1,gap=.4))
    else:
        # the long hall of pillars, a stair to a raised floor, and a dark stretch
        Z+=[dict(sh=w(-46,8,-9,38),f=0,h=3.7,lit=1),dict(sh=w(-50,44,-26,70),f=.9,h=H+.9,lit=1,gap=.35),dict(sh=w(-22,46,-9,60),f=0,h=2.5,lit=1,gap=.85),dict(sh=w(-22,62,-9,74),f=0,h=4.9,lit=1)]
        Z+=[{**s} for s in steps(-26,52,-23.2,58,5,.9,0,'x-',H+.9)]
        for i,x in enumerate((-41.5,-34.5,-27.5,-20.5,-13.5)):
            for j,z in enumerate((12.5,19.5,26.5,33.5)):
                if (i,j) not in((2,1),(3,2)): col(x,z,.36)
        W+=[w(-31,18.6,-24,18.9),w(-17.1,26,-16.8,34),hw(-50,-46,8),vw(-46,8,20),vw(-46,23,38),hw(-46,-30,38),hw(-27,-16,38),hw(-12.5,-9,38)]
        W+=[vw(-26,44,52),vw(-26,58,70),hw(-50,-26,44),hw(-44,-26,70),hw(-50,-46.5,70),vw(-38,44,50),vw(-38,53,61),hw(-38,-31,61),hw(-50,-43,57)]
        W+=[vw(-22,46,50.5),vw(-22,59.5,65),vw(-22,67.5,74),hw(-22,-9,46),hw(-22,-15,61),hw(-12.6,-9,61),vw(-9,46,49),vw(-9,55,61),hw(-22,-17.5,74),hw(-14,-9,74),w(-15.9,66.9,-15.1,69.1)]
        door(-46.2,20,-45.8,23);door(-30,37.8,-27,38.2,2.5);door(-16,37.8,-12.5,38.2,2.5);door(-15,60.8,-12.6,61.2);door(-22.2,65,-21.8,67.5,2.3);door(-17.5,73.8,-14,74.2,2.5)
        W+=[hw(8.5,20,12),vw(12,12,22),vw(12,25,34),hw(12,17,34),hw(6.4,15,50),vw(15,50,58),vw(15,60.5,72),hw(8,15,72),w(18.5,38,20,41),w(18.5,44,20,47)]
        Z.append(dict(sh=w(12,12,20,34),f=0,h=2.55,lit=1,gap=.3));door(11.8,22,12.2,25)
    W+=[w(XL-.5,-.01,XL,LZ+.01),w(XR,-.01,XR+.5,LZ+.01)]
    Z+=D;walls=unary_union(W).intersection(box(-60,0,60,LZ));only(Z)
    build(Z,walls,LZ,0,(.13,.018),2,4,dn)
    on,off=panels(Z,walls,(3.0,3.0),(.62,1.24),k+3,.07,None);L8(Z,walls,5,0,on,off);kerb(1)
    ship=len(g.patches)
    poly((0,-1.9,0),UX,UZ,box(-XC,0,XC,LZ),7,(0,1,0),.01)
    return list(g.patches),ship,None
# ------------------------------------------------------------ Poolrooms
WL=-.26
def sky(shape,h,top,d=1.):
    for s in(shape.geoms if hasattr(shape,'geoms') else [shape]):
        c=s.centroid;sweep([(x,h,z) for x,z in list(s.exterior.coords)[:-1]],(0,top,0),4,(c.x,h,c.y),True,d,closed=True,smooth=True)
        poly((0,h+top,0),UX,UZ,s.buffer(.02),5,(0,-1,0),.05);g.patches[-1]['open']=1
def pool(k):
    start();H=5.6
    Z=[dict(sh=w(XL,0,-XC,LZ),f=0,h=H),dict(sh=w(XC,0,XR,LZ),f=0,h=H),dict(sh=w(-XC,0,XC,LZ),f=None,h=7.9,wb=-2.4)]
    W=[];cols=[];sk=[];arches=[]
    if k==0:
        p1=rrect(-37,6,-12,33,4.5);deep=rrect(-35,8.5,-16,30.5,3.5)
        Z+=[dict(sh=w(-41,1.6,-8.6,36.4),f=0,h=7.8),dict(sh=p1,f=-1.25,h=7.8),dict(sh=deep,f=-2.5,h=7.8)]
        Z+=steps(-15.6,13,-12,24,6,0,-1.25,'x+',7.8)
        for x in(-31,-20.5):
            for z in(12.5,26.5): cols.append((x,z,.62,-2.5,7.8))
        for x,z,r in((-26,19.5,3.4),(-34,10,1.3),(-17,29,1.3),(-17,10,1.3),(-34,29,1.3)): sk.append((Point(x,z).buffer(r,quad_segs=16),7.8,1.1))
        Z+=[dict(sh=w(XL,38.4,-9.,57.6),f=0,h=3.5),dict(sh=w(-46,43.5,-12,52.5),f=-1.15,h=3.5),dict(sh=w(-30.5,43.5,-28,52.5),f=0,h=3.5)]
        Z+=steps(-14.4,45.5,-12,50.5,4,0,-1.15,'x+',3.5)
        for x in(-41,-35.5,-23,-17.5):
            for z in(43.1,52.9): W.append(w(x-.33,z-.33,x+.33,z+.33))
        for x in(-38,-20): sk.append((rrect(x-4,47,x+4,49,.95),3.5,.9))
        arches+=[('z',37.4,-50,-8.6,0,7.8,[(x,2.1,2.1,0) for x in(-45,-37,-30,-23,-16)],.5),('z',58.2,-50,-9,0,5.6,[(x,1.7,1.9,0) for x in(-46,-40,-12.5)]+[(-24,3.1,2.2,0)],.5)]
        C=(-24.,69.2);ro=Point(*C).buffer(9.4,quad_segs=24)
        ring=Point(*C).buffer(9.9,quad_segs=24).difference(ro)
        for a,da in((0,.34),(pi/2,.2),(-pi/2,.34),(pi,.3),(.95,.2),(-.95,.2)):
            ring=ring.difference(Polygon([C,(C[0]+14*math.cos(a-da),C[1]+14*math.sin(a-da)),(C[0]+14*math.cos(a+da),C[1]+14*math.sin(a+da))]))
        W.append(ring);Z+=[dict(sh=ro,f=0,h=9.6),dict(sh=Point(*C).buffer(6.2,quad_segs=20),f=-.62,h=9.6),dict(sh=Point(*C).buffer(5.5,quad_segs=20),f=-2.3,h=9.6)]
        for i in range(10): a=i*pi/5+.31;cols.append((C[0]+7.7*math.cos(a),C[1]+7.7*math.sin(a),.3,0,9.6))
        sk.append((Point(*C).buffer(3.6,quad_segs=20),9.6,1.4))
        for z in(64,70,76): sk.append((Point(-43.5,z-1).buffer(1.,quad_segs=10),H,1.))
        Z+=[dict(sh=w(-48,61.5,-39,77),f=-1.5,h=H)]+steps(-42,66,-39,72,5,0,-1.5,'x+',H)
        # right side: a long canal under arches
        Z+=[dict(sh=w(10.5,4,16.5,36),f=-1.5,h=H),dict(sh=w(10.5,42,16.5,76),f=-1.5,h=H)]
        arches+=[('x',8.6,2,78,0,H,[(z,2.15,2.3,0) for z in range(6,78,6)],.55)]
        for z in(12,28,50,68): sk.append((Point(13.5,z).buffer(1.5,quad_segs=12),H,1.))
    else:
        b=unary_union([rrect(-44,7,-26,34,4),Point(-25,15).buffer(8,quad_segs=24),Point(-18,28).buffer(7.5,quad_segs=24),rrect(-25,20,-11,34,3.5)]).buffer(1.5).buffer(-1.5)
        isl=Point(-27,24).buffer(2.6,quad_segs=16)
        Z+=[dict(sh=w(XL,2,-8.6,38.6),f=0,h=4.5),dict(sh=b,f=-.75,h=4.5),dict(sh=b.buffer(-.7),f=-1.15,h=4.5),dict(sh=b.buffer(-1.6),f=-1.7,h=4.5),dict(sh=isl,f=.16,h=4.5)]
        for x in(-47,-40,-33,-26.9,-19,-12):
            for z in(5.,13,24,36.3):
                if (x,z) in((-26.9,13),(-19,24),(-12,24),(-12,13)): continue
                W.append(w(x-.45,z-.45,x+.45,z+.45))
        for x,z0,z1 in((-36.5,9,31),(-22.5,8,18),(-15.5,20,32)): sk.append((rrect(x-.75,z0,x+.75,z1,.7),4.5,.9))
        arches+=[('z',39.6,-50,-8.6,0,10.6,[(x,1.5,3.6,0) for x in(-46,-41,-36,-31,-26,-21,-16,-11.4)],.6)]
        # a tall flooded hall with a staircase climbing out of the water
        Z+=[dict(sh=w(-46,40,-8.6,77.96),f=0,h=10.6),dict(sh=w(-46,42.6,-11,74.5),f=-1.5,h=10.6),dict(sh=w(-46,57.3,-11,59.3),f=-.14,h=10.6),dict(sh=w(-30,50,-23,67),f=-2.6,h=10.6)]
        Z+=steps(-14.2,45,-11,54,5,0,-1.5,'x+',10.6)
        n=17
        for i in range(n): Z.append(dict(sh=w(-36.2-i*.5,61,-36.7-i*.5,66) ,f=-1.5+(i+1)*.33,h=10.6))
        Z.append(dict(sh=w(-46,61,-44.7,66),f=-1.5+(n+1)*.33-.0,h=10.6))
        for x in(-38,-28,-18): sk.append((w(x-1.1,44,x+1.1,73),10.6,1.2))
        for z in(46,52,70): cols.append((-33,z,.55,-1.5,10.6))
        arches+=[('z',78.2,-50,-8.6,0,10.6,[(-40,2.2,2.2,0),(-24,2.2,2.2,0),(-14,2.2,2.2,0)],.5)]
        W.append(w(-46.4,39.7,-46,78.3))
        # right side: three round baths in alcoves
        for z in(15,40,65):
            Z+=[dict(sh=w(7.6,z-9,20,z+9),f=0,h=4.4),dict(sh=Point(13.2,z).buffer(5,quad_segs=20),f=-.6,h=4.4),dict(sh=Point(13.2,z).buffer(4.2,quad_segs=20),f=-1.5,h=4.4)]
            sk.append((Point(13.2,z).buffer(2.1,quad_segs=16),4.4,1.))
            W+=[w(7.6,z+9,20,z+9.6),w(7.6,z-9.6,20,z-9)]
            for d in(-6.3,6.3): cols.append((8.3,z+d,.36,0,4.4))
    # the wall with arches where one part ends and the next begins
    Z+=[dict(sh=w(XL,0,-XC,.5),f=0,h=H)]
    arches+=[('z',1.05,-50,-8.6,0,7.8 if k==0 else 5.6,[(x,1.8,2.1,0) for x in(-44,-35,-26,-17)]+[(-11.4,1.5,2.1,0)],.5)]
    for z in range(4,80,8):
        if not(k==0 and z in(20,44,68)): cols.append((-8.75,z,.34,0,7.9 if 0 else H+2.3))
        cols.append((6.35,z,.34,0,7.9))
    W+=[w(XL-.5,-.01,XL,LZ+.01),w(XR,-.01,XR+.5,LZ+.01)]
    Z.insert(1,dict(sh=w(-8.95,0,-XC,LZ),f=0,h=7.9));Z.insert(3,dict(sh=w(XC,0,7.,LZ),f=0,h=7.9))
    walls=unary_union(W).intersection(box(-60,0,60,LZ));only(Z)
    for z_ in(10,30,50,70): sk.append((w(-4,z_-3.2,4,z_+3.2),7.9,1.))
    cut=unary_union([s for s,_,_ in sk]);build(Z,walls,LZ,0,None,2,4,dn,sidem=2,ceil_cut=cut)
    for s,h,t in sk: sky(s,h,t,.8)
    for c in cols: column(*c,0,1.2 if abs(c[0])<16 else .8)
    for a in arches: archwall(*a,0,dn(abs(a[1]) if a[0]=='x' else 20,0))
    # blue line of tile at the water's edge and a pale kerb
    kerb(2)
    water=unary_union([z['only'] for z in Z if z['f'] is not None and z['f']<WL-.02]).difference(walls).buffer(.02)
    ship=len(g.patches)
    poly((0,-1.9,0),UX,UZ,box(-XC,0,XC,LZ),7,(0,1,0),.01)
    return list(g.patches),ship,water
