from geokit2 import *
# 0 sand 1 white plastic 2 glossy white floor 3 fabric 4 pink coral 5 orange coral 6 green 7 rock 8 light ring 9 violet coral
rng=np.random.default_rng(8);RD=4.7
def hs(x,z):
    r=np.hypot(x,z);return -.55+.22*np.sin(x*.55+1.)*np.cos(z*.47)+.10*np.sin(x*1.3+z*.9)+np.clip((r-13)/40,0,1)**1.3*(5.5+3.5*np.sin(np.arctan2(x,-z)*3+1.)+1.6*np.sin(np.arctan2(x,-z)*8))
sq=box(-1.8,-1.8,1.8,2.2);fl=Point(0,0).buffer(RD,quad_segs=20)
poly((0,0,0),UX,UZ,sq,2,(0,1,0),1.7);poly((0,0,0),UX,UZ,fl.difference(sq),2,(0,1,0),.8)
polar(np.array([RD-.05,5.6,6.8,8.2,10,12,14.5,17.5,21,26,32,40,52]),72,hs,0,.28)
# rim bench with a light ring, and the ribs of the dome (the glass itself is left out: nothing extra to draw)
revolve(0,0,[(RD-.62,0),(RD-.62,.40),(RD-.56,.46),(RD-.06,.46),(RD,.40),(RD+.12,.30),(RD+.12,-.9)],1,.7,44)
revolve(0,0,[(RD-.635,.05),(RD-.635,.10)],8,.5,44);revolve(0,0,[(RD-.03,.475),(RD-.12,.475)],8,.4,44)
HD=4.6
for k in range(12):
    a=(k+.5)/12*2*pi;tube([(math.sin(a)*RD*math.cos(t),.40+HD*math.sin(t),-math.cos(a)*RD*math.cos(t)) for t in np.linspace(0,1.40,12)],.048,1,.8,6)
for t in(.52,1.02): tube(ring_path(0,0,RD*math.cos(t),.40+HD*math.sin(t),44),.036,1,.7,5)
tube(ring_path(0,0,RD*math.cos(1.40),.40+HD*math.sin(1.40),30),.075,1,.7,7)
def rock(x,z,r,h,m=7,seed=0,sg=14):
    ph=rng.random(6)*6.28;y=float(hs(np.array(x),np.array(z)))-.15
    def wob(q,t):
        k=1+.20*math.sin(t*2+ph[0]+q[1]*2)+.13*math.sin(t*3+ph[1]-q[1]*3)+.07*math.sin(t*7+ph[2]);return np.array([q[0]*k,q[1]+y,q[2]*k])
    revolve(x,z,[(r,0),(r*1.03,h*.25),(r*.92,h*.5),(r*.72,h*.75),(r*.42,h*.93),(1e-3,h)],m,.5,sg,wob=wob)
def branch(p,d,L,r,m,k):
    n=4;q=p+d*L+np.array([0,L*.12,0]);pts=[p+(q-p)*t+np.array([0,L*.10*math.sin(t*pi),0]) for t in np.linspace(0,1,n)]
    tube(pts,1.,m,.45,5);w=patches[-1];rr=np.repeat(np.linspace(r,r*.68,n),6)[:,None];w['P']-=w['N']*(1-rr);w['uv']=w['uv']*[max(r,.05),1]
    if k==0:
        revolve(q[0],q[2],[(r*.68,q[1]-.005),(r*.66,q[1]+r*.35),(1e-3,q[1]+r*.7)],m,.4,5);return
    for i in range(3 if k>1 else 2):
        v=d+rng.normal(size=3)*.55;v[1]=abs(v[1])*.8+.35;v/=np.linalg.norm(v);branch(q-d*L*.06,v,L*.72,r*.68,m,k-1)
def coral(x,z,s,m): y=float(hs(np.array(x),np.array(z)));[branch(np.array([x,y-.05,z]),(lambda v:v/np.linalg.norm(v))(np.array([math.cos(a)*.5,1.,math.sin(a)*.5])),.42*s,.075*s,m,2) for a in(rng.random()*6+np.arange(2)*3.1)]
def brain(x,z,r,m): y=float(hs(np.array(x),np.array(z)));revolve(x,z,[(r,y-.1),(r*1.02,y+r*.15),(r*.93,y+r*.42),(r*.70,y+r*.66),(r*.38,y+r*.80),(1e-3,y+r*.84)],m,.6,18)
def table(x,z,r,h,m):
    y=float(hs(np.array(x),np.array(z)));revolve(x,z,[(r*.16,y-.1),(r*.13,y+h*.6),(r*.35,y+h*.9),(r*.95,y+h),(r,y+h+.04),(r*.9,y+h+.07),(1e-3,y+h+.02)],m,.5,20)
P_=lambda a,r:(math.sin(a)*r,-math.cos(a)*r)
for a,r,s,m in((-.50,6.3,1.5,4),(-.75,7.4,1.2,5),(.42,6.6,1.35,9),(.70,7.6,1.5,4),(1.25,6.4,1.2,5),(-1.3,6.6,1.4,9),(.05,9.3,1.6,5),(-.22,8.3,1.1,9),(2.2,7,1.4,4),(-2.3,7,1.4,5),(3.0,8,1.5,9)): coral(*P_(a,r),s,m)
for a,r,q,m in((-.33,6.2,.62,5),(-.62,5.75,.40,9),(.56,5.85,.50,4),(.25,7.1,.8,6),(.95,6.6,.7,5),(-1.0,6.3,.75,4),(-1.65,6.4,.6,6),(1.7,6.8,.8,9),(2.7,6.6,.8,5),(-2.8,7.,.7,4)): brain(*P_(a,r),q,m)
for a,r,q,h,m in((-.95,8.8,1.3,1.1,4),(.33,9.4,1.5,1.2,9),(1.0,9.0,1.2,1.0,5),(-.08,7.6,.8,.6,4),(-1.9,8.5,1.4,1.,9),(2.45,9,1.3,1.1,5)): table(*P_(a,r),q,h,m);table(*P_(a+.06,r+.1),q*.6,h*1.7,m)
for a,r,q,h in((-.62,11.5,2.2,3.4),(-.40,14,3.,5.2),(.62,12.5,2.4,4.),(.95,15,3.4,6.),(1.6,11,2.,2.8),(-1.35,12.5,2.8,4.6),(.12,17,3.2,3.6),(2.4,13,3.,5.),(-2.4,13,2.6,4.),(3.1,13,2.4,3.4),(.30,6.3,.45,.5),(-.80,6.4,.5,.55)): rock(*P_(a,r),q,h)
# an underwater city of white pods in the distance
for a,r,q,h in((-.12,31,3.2,6.),(.06,36,2.4,10.),(-.27,37,2.8,7.5),(.22,33,2.2,5.),(1.9,32,3.,7.),(-1.9,34,3.,6.)):
    x,z=P_(a,r);y=float(hs(np.array(x),np.array(z)));revolve(x,z,[(q*.35,y-1),(q*.28,y+h*.6),(q*.9,y+h*.78),(q,y+h*.9),(q*.9,y+h*1.03),(q*.5,y+h*1.16),(1e-3,y+h*1.2)],1,.12,22);revolve(x,z,[(q*1.012,y+h*.86),(q*1.012,y+h*.94)],8,.1,22)
NF=len(patches);furniture();NSHIP=len(patches)
