from geokit2 import *
# 0 tile wall 1 white plastic 2 checker floor 3 fabric 4 ceiling 5 lamp 6 red wall 7 blue-green wall 8 pool tile
FL=-1.1;X=4.8;H=4.2;ZF,ZB=-9.6,4.2;PX0,PX1,PZ0,PZ1=-2.7,2.7,-7.0,-3.0
sq=box(-1.7,-1.8,1.7,2.2);pool=box(PX0,PZ0,PX1,PZ1)
CH={}
def P(name,*a): CH[name]=len(patches);poly(*a)
P('plat',(0,0,0),UX,UZ,sq,2,(0,1,0),1.7)
P('floor',(0,0,0),UX,UZ,box(-X,ZF,X,ZB).difference(sq).difference(pool),2,(0,1,0),1.)
La=box(-1.5,-6.2,1.5,-3.8);P('ceil',(0,H,0),UX,UZ,box(-X,ZF,X,ZB).difference(La),4,(0,-1,0),.7);poly((0,H,0),UX,UZ,La,5,(0,-1,0),.3)
P('left',(-X,0,0),UZ,UY,box(ZF,0,ZB,H),6,(1,0,0),1.);P('right',(X,0,0),UZ,UY,box(ZF,0,ZB,H),7,(-1,0,0),1.)
P('front',(0,0,ZF),UX,UY,box(-X,0,X,H),0,(0,0,1),1.);P('back',(0,0,ZB),UX,UY,box(-X,0,X,H),0,(0,0,-1),.8)
sweep([(x,FL,z) for x,z in list(pool.exterior.coords)[:-1]],(0,-FL,0),8,(0,-.5,-5),True,.5,closed=True);poly((0,FL,0),UX,UZ,pool,8,(0,1,0),.5)
NF=len(patches);furniture();NSHIP=len(patches)
