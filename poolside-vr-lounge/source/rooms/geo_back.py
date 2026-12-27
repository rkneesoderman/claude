import geolib as g;from geolib import *
# mats: 0 wallpaper 1 painted 2 carpet 3 fabric 4 ceiling tile 5 light panel 6 skirting
H=2.7
def w(x0,z0,x1,z1):return box(min(x0,x1),min(z0,z1),max(x0,x1),max(z0,z1))
B=(-13,-19,13,9);t=.12
def hw(x0,x1,z):return w(x0,z-t,x1,z+t)
def vw(x,z0,z1):return w(x-t,z0,x+t,z1)
walls=unary_union([box(B[0]-.3,B[1]-.3,B[2]+.3,B[3]+.3).difference(box(*B)),
 # the room you sit in: open front, one nook, doorways without doors
 vw(-4.2,-3.4,3.2),vw(-4.2,-7.6,-5.0),hw(-4.2,-2.6,3.2),hw(-.9,4.4,3.2),vw(4.4,-1.2,3.2),vw(4.4,-6.4,-3.0),
 hw(-4.2,-1.7,-7.6),hw(.6,2.6,-7.6),vw(.6,-10.4,-7.6),vw(-1.7,-13.2,-7.6),
 hw(4.4,8.6,-6.4),vw(8.6,-6.4,-2.2),hw(6.4,10.6,-1.2),vw(7.4,-1.2,4.4),hw(4.4,6.0,5.8),
 hw(-9.4,-4.2,-5.0),vw(-9.4,-9.6,-2.2),hw(-11.4,-6.2,.6),vw(-6.2,.6,5.6),hw(-6.2,-2.0,5.9),
 hw(.6,6.6,-10.4),vw(6.6,-14.6,-10.4),hw(-7.0,-1.7,-13.2),hw(1.4,4.4,-14.2),vw(4.4,-17,-14.2),vw(-5.2,-17,-13.2),hw(9,13,-9.4),
 box(-2.55,-4.75,-2.0,-4.2),box(2.1,-5.0,2.65,-4.45),box(-7.3,-2.6,-6.7,-2.0),box(2.5,-12.6,3.05,-12.05)])
inner=box(*B)
for poly_ in (walls.geoms if hasattr(walls,'geoms') else [walls]):
    for rg in [poly_.exterior]+list(poly_.interiors):
        c=np.array(rg.coords)
        if np.abs(c).max()>B[3]+.29 and not np.any(np.abs(c[:,0])<13.01) : continue
        s_=1 if rg.is_ccw else -1
        solid=rg==poly_.exterior or True
        for a,b in zip(c[:-1],c[1:]):
            if max(abs(a[0]),abs(b[0]))>13.2 or min(a[1],b[1])<-19.2 or max(a[1],b[1])>9.2: continue
            e=b-a;L=np.hypot(*e)
            if L<1e-6: continue
            u=e/L;n=np.array([u[1],-u[0]])
            m=(a+b)/2+n*.02
            if poly_.contains(Point(*m)): n=-n
            near=1. if np.hypot(*((a+b)/2-[0,-3]))<8 else .7
            u3=(u[0],0,u[1]);off=float(a@np.abs(u)*0)
            poly((a[0],0,a[1]),u3,UY,box(0,0,L,H),TILE,(n[0],0,n[1]),near)
            sk=.014;o=a+n*sk-u*sk
            poly((o[0],0,o[1]),u3,UY,box(0,0,L+2*sk,.11),6,(n[0],0,n[1]),near)
            poly((a[0]-u[0]*sk,.11,a[1]-u[1]*sk),u3,(n[0],0,n[1]),box(0,0,L+2*sk,sk),6,(0,1,0),.5)
free=inner.difference(walls)
seat=Point(0,-.35).buffer(1.7,quad_segs=16)
poly((0,0,0),UX,UZ,seat,FLOOR,(0,1,0),1.6)
poly((0,0,0),UX,UZ,free.difference(seat),FLOOR,(0,1,0),1.)
pan=[];off=[]
import random;rnd=random.Random(4)
for i in range(-5,6):
    for k in range(-8,4):
        b=box(i*2.4-.3,k*2.4+.6-.6,i*2.4+.3,k*2.4+.6+.6)
        if walls.intersects(b.buffer(.03)) or not inner.contains(b): continue
        dead=rnd.random()<.2 and np.hypot(i*2.4,k*2.4+3)>4.5
        (off if dead else pan).append(b)
P_=unary_union(pan+off)
poly((0,H,0),UX,UZ,free.difference(P_),4,(0,-1,0),1.)
for b in pan: poly((0,H,0),UX,UZ,b,5,(0,-1,0),.12)
for b in off: poly((0,H,0),UX,UZ,b,1,(0,-1,0),.4)
NF=len(patches)
furniture()
NSHIP=len(patches)
