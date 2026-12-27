from geokit import *
# 0 wall concrete 1 white paint 2 floor 3 fabric 4 ceiling 5 lamp 6 dark metal 7 crate wood 8 safety yellow 9 rust pipe
B=(-16,-31,15,10);H=4.3
seat=Point(0,-.35).buffer(1.7,quad_segs=16)
cols=[(x,z) for x in(-9.6,-3.2,3.2,9.6) for z in(3.4,-4.6,-11.4,-18.2,-25)]
wallr=[box(6.9,-31,7.2,-15.2),box(6.9,-12.8,7.2,-8.6),box(7.2,-8.9,15,-8.6),box(-16,5.4,-5,5.7),box(-12.6,-31,-12.3,-21)]
W_=unary_union(wallr);solid_=unary_union([W_]+[box(x-.32,z-.32,x+.32,z+.32) for x,z in cols]);free=box(*B).difference(solid_)
poly((0,0,0),UX,UZ,seat,FLOOR,(0,1,0),1.6);poly((0,0,0),UX,UZ,free.difference(seat),FLOOR,(0,1,0),.8)
poly((0,H,0),UX,UZ,box(*B).difference(solid_),4,(0,-1,0),.6)
for x,z in cols:
    bx(x,.55,z,.64,1.1,.64,8,skip='y+y-');bx(x,(H+1.1)/2,z,.64,H-1.1,.64,TILE,skip='y+y-')
for g in W_.geoms:
    a,b,c,d=g.bounds;bx((a+c)/2,H/2,(b+d)/2,c-a,H,d-b,TILE,skip='y+y-',dens=.7)
poly((0,0,B[1]),UX,UY,box(B[0],0,B[2],H),TILE,(0,0,1),.6);poly((0,0,B[3]),UX,UY,box(B[0],0,B[2],H),TILE,(0,0,-1),.5)
poly((B[0],0,0),UZ,UY,box(B[1],0,B[3],H),TILE,(1,0,0),.6);poly((B[2],0,0),UZ,UY,box(B[1],0,B[3],H),TILE,(-1,0,0),.6)
for z in(3.4,-4.6,-11.4,-18.2,-25): bx((B[0]+B[2])/2,H-.24,z,B[2]-B[0],.48,.42,4,skip='y+x+x-',dens=.6)
import random;rn=random.Random(3)
for x in(-12.6,-6.4,0,6.0,12.4):
    for z in(7,-.7,-7.9,-14.8,-21.6,-28):
        dead=rn.random()<.3 and (abs(x)>1 or z<-20)
        bx(x,3.42,z,.20,.07,1.7,1,skip='y-',dens=.5)
        poly((x,3.385,z),UX,UZ,box(-.1,-.85,.1,.85),1 if dead else 5,(0,-1,0),.2)
        for s in(-.7,.7): bx(x,3.85,z+s,.02,.8,.02,6,skip='y+y-',dens=.2)
# pipes and ducts
for x,r,m in((1.75,.10,9),(2.1,.06,6),(-1.9,.14,6)): tube([(x,H-.62,z) for z in np.linspace(9.9,-30.9,9)],r,m,.4,8)
tube([(6.72,y,-9.4) for y in np.linspace(0,H,5)],.07,9,.5,7)
# black metal door in the right-hand wall
bx(6.86,1.05,-10.7,.07,2.1,1.0,6,skip='x+y-');bx(6.80,1.0,-10.35,.05,.05,.12,1)
# stairs up into the dark
for i in range(12): bx(-14.2,.09+i*.18/1.,-13-i*.3,2.6,.18*(1),.3,TILE,skip='y-z-',dens=.6)
for i in range(12): poly((-12.9,0,-13-i*.3-.15),UZ,UY,box(0,0,.3,.18*(i)+.001),TILE,(1,0,0),.4)
# crates
for x,z,s,r in((4.75,-6.3,.95,.15),(5.65,-7.2,.8,-.3),(-10.9,-9.3,1.1,.1),(-11.4,-7.9,.8,.5),(1.9,-13.4,.9,.35),(5.2,-16.4,1.1,0)): bx(x,s/2,z,s,s,s,7,r,skip='y-')
bx(4.85,1.3,-6.35,.7,.7,.7,7,.5,skip='y-')
# forklift
fx,fz,fr=-5.9,-7.4,.75
def F(x,y,z,w,h,d,m,sk=''):
    c,s=math.cos(fr),math.sin(fr);bx(fx+x*c+z*s,y,fz-x*s+z*c,w,h,d,m,fr,.9,sk)
def FW(x,y,z,r,w):
    c,s=math.cos(fr),math.sin(fr);wheel(fx+x*c+z*s,y,fz-x*s+z*c,r,w,6,fr)
F(0,.62,-.35,1.0,.62,1.35,8);F(0,.62,-1.2,1.0,.8,.4,6);F(0,1.0,-.45,.6,.14,.55,6);F(0,1.32,-.72,.6,.5,.12,6)
F(0,.42,.55,.95,.25,.5,8)
for sx in(-1,1):
    F(sx*.46,1.62,-1.05,.05,1.35,.05,6);F(sx*.46,1.62,.35,.05,1.35,.05,6);F(sx*.32,1.35,.92,.09,2.5,.12,6);F(sx*.3,.10,1.55,.12,.05,1.15,1)
    FW(sx*.47,.30,.55,.30,.20);FW(sx*.44,.24,-1.05,.24,.18)
F(0,2.31,-.35,.98,.05,1.45,6);F(0,.55,.99,.95,.5,.05,6);F(0,2.55,.92,.7,.09,.1,6)
NF=len(patches);furniture();NSHIP=len(patches)
