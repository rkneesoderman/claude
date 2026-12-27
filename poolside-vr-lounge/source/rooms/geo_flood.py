from geokit import *
# 0 white ceramic 1 white paint 2 ceiling 3 fabric 5 blinds (faint) 6 white window 7 yellow window 8 figure window 9 round lamp
FL=-1.0;H=15.6;X=7.2;ZF,ZB=-13.5,6.5
deck()
poly((0,-.01,0),UX,UZ,box(-1.1,2.3,1.1,ZB),TILE,(0,1,0),.8)
for s in(-1,1): poly((s*1.1,0,0),UZ,UY,box(2.3,FL,ZB,-.01),TILE,(s,0,0),.4)
SP={('f',0,3):8,('l',4,4):6,('r',4,3):7,('b',2,2):6}
def facade(o,u,n,L0,L1,name,cut=None):
    """wall with a grid of recessed windows; u along the wall, n facing in"""
    o=np.array(o,float);u=np.array(u,float);n=np.array(n,float);w=box(L0,FL,L1,H)
    if cut is not None: w=w.difference(cut)
    k=int((L1-L0)//2.75);m=(L0+L1)/2
    for i in range(k):
        for j in range(5):
            c=m+(i-(k-1)/2)*2.75;y=1.05+j*2.95;r=box(c-.72,y,c+.72,y+1.62)
            if cut is not None and cut.buffer(.3).intersects(r): continue
            w=w.difference(r);q=[o+u*a+np.array([0,b,0]) for a,b in((c-.72,y),(c+.72,y),(c+.72,y+1.62),(c-.72,y+1.62))]
            for a,b,nn in((0,1,(0,1,0)),(2,3,(0,-1,0)),(1,2,-u),(3,0,u)):
                e=q[b]-q[a];ln=np.linalg.norm(e);poly(q[a]-n*.28,e/ln,n,box(0,0,ln,.28),TILE,tuple(nn),.5)
            poly(o-n*.28,u,(0,1,0),r,SP.get((name,i,j),5),tuple(n),.35)
            poly(o+n*.006,u,(0,1,0),box(c-.79,y-.07,c+.79,y+1.69).difference(r),2,tuple(n),.25)
    poly(o,u,(0,1,0),w,TILE,tuple(n),.8)
spout=box(2.55,FL,4.45,5.1)
facade((0,0,ZF),(1,0,0),(0,0,1),-X,X,'f',spout);facade((-X,0,0),(0,0,1),(1,0,0),ZF,ZB,'l');facade((X,0,0),(0,0,1),(-1,0,0),ZF,ZB,'r');facade((0,0,ZB),(1,0,0),(0,0,-1),-X,X,'b')
sweep([(2.55,FL,ZF),(4.45,FL,ZF),(4.45,5.1,ZF),(2.55,5.1,ZF)],(0,0,-1.3),TILE,(3.5,2,ZF),True,.6,closed=True)
poly((0,0,ZF-1.3),UX,UY,spout,4,(0,0,1),.4)
lamps=[Point(x,z).buffer(.30,quad_segs=5) for x,z in((-5.6,-11.6),(0,-11.9),(5.9,-8.5),(-6.,-4.),(5.9,-1.5),(-5.8,3.5),(2.,4.8))];L_=unary_union(lamps)
poly((0,H,0),UX,UZ,box(-X,ZF,X,ZB).difference(L_),2,(0,-1,0),.4)
for g in lamps: poly((0,H,0),UX,UZ,g,9,(0,-1,0),.2)
# wall lamps low down, small and round
for s in(-1,1):
    for z in(-9.8,-4.3,1.2): poly((s*(X-.012),0,0),UZ,UY,Point(z+.0,3.3).buffer(.11,quad_segs=4),9,(-s,0,0),.3)
# black frames
NF=len(patches);furniture();NSHIP=len(patches)
