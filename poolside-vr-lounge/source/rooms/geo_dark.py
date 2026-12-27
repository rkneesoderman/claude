from geokit2 import *
# 0 black glass floor 1 dark chrome 2 gloss black frame 3 fabric 4 cyan 5 green 6 blue-violet 7 mountains 8 window lights 9 white-blue lamp
FL=-1.0;rng=np.random.default_rng(3)
deck(0)
sweep([(1.02*x,-.07,1.02*z) for x,z in arc(0,.2,2.05,0,2*pi,3)[:2]],(0,.01,0),2,(0,0,0),False,.1)
# glowing rim just under the deck edge
pl=box(-.8,-.8,.8,1.8).buffer(1.1,quad_segs=14).intersection(box(-3,-3,3,2.3))
ext(pl.buffer(.05).difference(pl.buffer(.0)),(0,-.09,0),UX,UZ,UY,.03,4,.5,back=False)
def portal(z,w,h,th,mat,r=1.7,t=.55):
    o=box(-w+r,-3,w-r,h-r).buffer(r,quad_segs=10).intersection(box(-50,-.95,50,50));i=box(-w+t+r*.8,-4,w-t-r*.8,h-t-r*.8).buffer(r*.8,quad_segs=10)
    fr=o.difference(i);ext(fr,(0,0,z),UX,UY,UZ,th,2,.55)
    ln=i.buffer(.17,quad_segs=10).difference(i.buffer(.10,quad_segs=10)).intersection(box(-50,-.9,50,50));poly((0,0,z+th/2+.012),UX,UY,ln,mat,(0,0,1),.4);poly((0,0,z-th/2-.012),UX,UY,ln,mat,(0,0,-1),.3)
    a,b,q=w-t-.015,h-t-.015,r*.8
    U_=[(-a,-.9),(-a,0.),(-a,b-q)]+arc(-a+q,b-q,q,pi,pi/2,9)[1:]+arc(a-q,b-q,q,pi/2,0,9)+[(a,0.),(a,-.9)]
    sweep([(x,y,z-.035) for x,y in U_],(0,0,.07),mat,(0,1.5,z),True,.4)
for k in range(8): portal(-5.2-k*4.6,5.4,5.0,.6,(4,5,6)[k%3])
for k in range(2): portal(6.2+k*4.6,5.4,5.0,.6,(6,4)[k%2])
# walkway behind
bx(0,-.10,7.4,1.7,.18,10.2,0,dens=.5)
for s in(-1,1): bx(s*.87,-.05,7.4,.03,.05,10.2,4,dens=.3)
# leaning black glass slabs beside the seat, edge-lit
for s in(-1,1):
    for k in range(3):
        z=-2.2+k*2.1;x=s*(4.0+.25*k);bx(x,1.0,z,.07,3.4+.5*(k%2),1.55,2,s*-.12,.7,'y-');bx(x-s*.05,1.0,z,.02,3.4+.5*(k%2),.03,(4,5,6)[k],s*-.12,.4,'y-')
        bx(x,2.72+.25*(k%2),z,.075,.03,1.56,(4,5,6)[k],s*-.12,.4)
# black lake shore peaks
def mt(x,z):
    r=np.hypot(x,z);a=np.arctan2(x,-z);h=.5*np.sin(a*3+1)+.35*np.sin(a*7+2.)+.28*np.sin(a*13+.5)+.18*np.sin(a*29)+.1*np.sin(a*53+1.)
    return -3+(17+13*h)*np.exp(-((r-150)/26)**2)+1.4*np.sin(x*.21+z*.13)*np.exp(-((r-150)/26)**2)
polar(np.array([108,122,132,141,150,160,175]),120,mt,7,.05)
# a small dark city on the far shore
for i in range(70):
    a=rng.uniform(-1.1,1.1) if i<50 else rng.uniform(1.6,4.6);r=rng.uniform(88,106);h=rng.uniform(4,13)+(14 if rng.random()<.15 else 0);bx(math.sin(a)*r,h/2-.5,-math.cos(a)*r,rng.uniform(2.5,5),h,rng.uniform(2.5,5),8,-a,.05,'y-')
NF=len(patches);furniture();NSHIP=len(patches)
