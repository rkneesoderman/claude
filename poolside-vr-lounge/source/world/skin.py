import cairocffi as cairo,numpy as np,cv2,math,plane
from plane import top,bot,L,wpt,LE,TE,YW,fl,KX,TX
pi=math.pi;rng=np.random.default_rng(4)
def surf(w,h): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h);return s,cairo.Context(s)
def arr(s): return np.frombuffer(s.get_data(),np.uint8).reshape(s.get_height(),s.get_width(),4)[...,:3].copy()
def rr(c,x,y,w,h,r): c.new_sub_path();c.arc(x+w-r,y+r,r,-pi/2,0);c.arc(x+w-r,y+h-r,r,0,pi/2);c.arc(x+r,y+h-r,r,pi/2,pi);c.arc(x+r,y+r,r,pi,1.5*pi);c.close_path()
TEAL=(.02,.42,.46);TL2=(.05,.56,.58);YE=(.96,.74,.10);NV=(.02,.10,.16)
# ---------- fuselage: u along the body, v round it from the belly
W,H=4096,1024;s,c=surf(W,H);g,q=surf(W,H) # g = gloss
PX=W/L;PY=H/(2*pi*2.02)
def V(z,y,side): # row for a height on either side
    t,b=float(top(z)),float(bot(z));a=math.asin(max(-1,min(1,(y-(t+b)/2)/((t-b)/2))));a=a if side>0 else pi-a;return (a+pi/2)/(2*pi)*H
c.set_source_rgb(.90,.915,.925);c.paint();q.set_source_rgb(.55,.55,.55);q.paint()
# belly wave: pool tiles sweeping up to the tail
def edge(z): return -1.12+.10*math.sin(z*.35)+3.4*max(0,(z-25)/13)**1.7 if z>4 else -1.12-.6*(1-z/4)**2
zz=np.linspace(0,L,900)
for col,dy in((YE,.20),((1,1,1),.105),(TL2,.06),(TEAL,0)):
    for sd in(1,-1):
        c.new_path();c.move_to(0,0 if sd>0 else H)
        for z in zz:
            y=min(edge(z)+dy,float(top(z))+.0);c.line_to(z*PX,V(z,y,sd))
        c.line_to(W,0 if sd>0 else H);c.close_path();c.set_source_rgb(*col);c.fill()
base=arr(s);tealmask=(np.abs(base.astype(int)-np.array([TEAL[2],TEAL[1],TEAL[0]])*255).sum(-1)<12)
# tile grid inside the teal
np.seterr(all='ignore');yy,xx=np.mgrid[0:H,0:W];cell=PX*.20;cy=PY*.20
tx=(xx/cell).astype(int);ty=(yy/cy).astype(int);h=np.sin(tx*127.1+ty*311.7)*43758.5;h=h-np.floor(h);gr=(np.minimum(xx%cell,yy%cy)<1.4)
b=base.astype(float);k=(.86+.28*h)[...,None];b2=b*k;b2[gr]=b[gr]*.55+np.array([150,150,140])*.45;b=np.where(tealmask[...,None],b2,b)
s2=np.dstack([np.clip(b,0,255).astype(np.uint8),np.full((H,W),255,np.uint8)]).copy();s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H,bytearray(s2.tobytes()));c=cairo.Context(s)
def line(x0,y0,x1,y1,w=1.1,a=.30,col=(.12,.15,.18)): c.set_line_width(w);c.set_source_rgba(*col,a);c.move_to(x0,y0);c.line_to(x1,y1);c.stroke()
# skin joints and rivets
FR=np.arange(4.6,42,.5334*4)
for z in FR:
    line(z*PX,0,z*PX,H,1.3,.42)
    for e in(-3.2,3.2,):
        for y in np.arange(0,H,5.2): c.rectangle(z*PX+e-.5,y,1.,1.)
    c.set_source_rgba(.1,.12,.14,.30);c.fill()
for a in(-1.15,-.62,.62,1.05,1.36): 
    for v in((a+pi/2)/(2*pi)*H,((pi-a)+pi/2)/(2*pi)*H):
        line(4.6*PX,v,41*PX,v,1.1,.34)
        for x in np.arange(4.6*PX,41*PX,5.2): c.rectangle(x,v-3.4,1.,1.);c.rectangle(x,v+2.4,1.,1.)
        c.set_source_rgba(.1,.12,.14,.26);c.fill()
for z in np.arange(4.8,41,.5334):   # frames under the skin show as very faint rivet rows
    for y in np.arange(0,H,10.4): c.rectangle(z*PX,y,1,1)
c.set_source_rgba(.1,.12,.14,.13);c.fill()
def both(z,y,w,h,f):
    for sd in(1,-1):
        c.save();c.translate(z*PX,V(z,y,sd))
        if sd>0:c.rotate(pi)
        c.scale(PX,PY);f(c,sd);c.restore()
def glossbox(z,y,w,h,r,v):
    for sd in(1,-1): q.save();q.translate(z*PX,V(z,y,sd));q.scale(PX,PY);rr(q,-w/2,-h/2,w,h,r);q.set_source_rgb(v,v,v);q.fill();q.restore()
# windows
for i in range(62):
    z=6.55+i*.5334
    if any(abs(z-d)<.62 for d in(5.35,15.0,26.6,37.2)): continue
    if z>38.6: break
    def f(c,sd):
        rr(c,-.150,-.205,.30,.41,.13);c.set_source_rgb(.66,.69,.71);c.fill();rr(c,-.115,-.168,.23,.336,.10);c.set_source_rgb(.035,.045,.058);c.fill();rr(c,-.092,-.145,.184,.29,.085);gr=cairo.LinearGradient(0,-.15,0,.15);gr.add_color_stop_rgb(0,.10,.13,.17);gr.add_color_stop_rgb(1,.02,.028,.04);c.set_source(gr);c.fill()
        k=rng.random()
        if k<.42: rr(c,-.092,-.145,.184,.29*(.25+k),.03);c.set_source_rgb(.70,.70,.67);c.fill()
    both(z,.27,0,0,f);glossbox(z,.27,.23,.336,.10,1.)
# doors
for z,w,h in((5.35,.86,1.88),(15.0,.80,1.80),(26.6,.80,1.80),(37.2,.80,1.62)):
    yc=.10 if z<35 else .22
    def f(c,sd):
        rr(c,-w/2-.05,-h/2-.05,w+.10,h+.10,.2);c.set_source_rgba(.25,.28,.30,.55);c.set_line_width(.02);c.stroke();rr(c,-w/2,-h/2,w,h,.16);c.set_source_rgba(.12,.14,.16,.9);c.set_line_width(.016);c.stroke()
        rr(c,-.09,-.56,.18,.26,.08);c.set_source_rgb(.05,.06,.075);c.fill();rr(c,-.26,-.10,.17,.12,.03);c.set_source_rgba(.2,.22,.24,.9);c.set_line_width(.012);c.stroke()
        c.set_source_rgb(.70,.06,.04);c.select_font_face('DejaVu Sans',0,1);c.set_font_size(.052);c.move_to(-.30,.14);c.show_text('EXIT  LIFT HANDLE');c.set_font_size(.04);c.set_source_rgba(.1,.12,.14,.8);c.move_to(-.28,.72);c.show_text('KEEP CLEAR OF DOOR')
        for k in(-.6,.6): c.rectangle(-w/2-.03,k,.05,.13)
        c.set_source_rgba(.2,.22,.24,.8);c.fill()
    both(z,yc,w,h,f)
# titles
def title(c,sd):
    c.select_font_face('DejaVu Sans',0,1);c.set_font_size(1.16);t='BACKROOMS AIR';e=c.text_extents(t);c.move_to(-e[2]/2,.0);c.text_path(t);c.set_source_rgb(*NV);c.fill()
for sd in(1,-1):
    c.save();c.translate(20.9*PX,V(20.9,.74,sd));c.rotate(pi if sd>0 else 0);c.scale(PX*.92,PY*.78);title(c,sd);c.restore()
    for z,y,t,fs in((34.6,.72,'N33CRY',.36),(4.15,-.55,'Level 36',.24),(16.8,-.62,'NO STEP',.09),(23.4,-.62,'NO STEP',.09),(7.3,-.72,'STATIC PORT  KEEP CLEAN',.055),(31.2,-.42,'CARGO  OPEN ONLY ON GROUND',.055)):
        c.save();c.translate(z*PX,V(z,y,sd));c.rotate(pi if sd>0 else 0);c.scale(PX,PY);c.select_font_face('DejaVu Sans',0,1);c.set_font_size(fs);e=c.text_extents(t);c.move_to(-e[2]/2,0);c.show_text(t);c.set_source_rgb(*(NV));c.new_path();c.move_to(-e[2]/2,0);c.show_text(t);c.restore()
# access panels
for _ in range(120):
    z=rng.uniform(4,40);a=rng.uniform(-1.4,-.7) if rng.random()<.8 else rng.uniform(1.2,1.5);v=((a if rng.random()<.5 else pi-a)+pi/2)/(2*pi)*H;w,h=rng.uniform(.14,.6)*PX,rng.uniform(.12,.4)*PY;rr(c,z*PX,v,w,h,4);c.set_line_width(1.);c.set_source_rgba(.1,.12,.14,.34);c.stroke()
im=arr(s).astype(np.float32)/255;gl=arr(g)[...,0].astype(np.float32)/255
# weathering: soft streaks running aft and down from joints
n=rng.normal(size=(H//4,W//4)).astype(np.float32);st=cv2.GaussianBlur(n,(0,0),sigmaX=26,sigmaY=1.1);st/=st.std();st=cv2.resize(st,(W,H));lo=cv2.resize(cv2.GaussianBlur(rng.normal(size=(64,256)).astype(np.float32),(0,0),3),(W,H),interpolation=cv2.INTER_CUBIC);lo/=lo.std()
v=np.abs(np.linspace(-1,1,H))[:,None];im*=(1-.020*np.clip(st,0,3)*(.4+1.4*v**3)-.012*lo)[...,None];gl=np.clip(gl-.05*np.clip(st,0,2),0,1)
def save(n,im,gl,qy=84):
    a=np.dstack([np.clip(im,0,1),np.clip(gl,0,1)[...,None]]);a=(a*255+.5).astype(np.uint8);cv2.imwrite(n,a,[cv2.IMWRITE_WEBP_QUALITY,qy])
save('fus.webp',im,gl);cv2.imwrite('fus.png',(im*255).astype(np.uint8))
# ---------- wing: top view, x span, z chord
W,H=2048,1536;X=lambda x:x/18*W;Zp=lambda z:(z-14)/14*H
s,c=surf(W,H);c.set_source_rgb(.655,.675,.695);c.paint()
def P(x,f): return X(x),Zp(float(LE(x))+(float(TE(x))-float(LE(x)))*f)
def pl(pts,w=1.6,a=.6,col=(.10,.12,.14)):
    c.move_to(*pts[0]);[c.line_to(*q) for q in pts[1:]];c.set_line_width(w);c.set_source_rgba(*col,a);c.stroke()
def poly(pts,col,a=1): c.move_to(*pts[0]);[c.line_to(*q) for q in pts[1:]];c.close_path();c.set_source_rgba(*col,a);c.fill()
xs=np.linspace(1.2,TX,60)
fr=[.16,.30,.45,.58,.70];ribs=np.r_[np.arange(1.9,13.2,.86),np.arange(13.4,16.6,.8)]
for i in range(len(ribs)-1): # each skin panel a slightly different grey
    for j in range(len(fr)-1):
        a,b=ribs[i],ribs[i+1];k=rng.uniform(-.022,.022)
        if i%3==0: poly([P(a,fr[j]),P(b,fr[j]),P(b,fr[j+1]),P(a,fr[j+1])],(.655+k,.675+k,.695+k))
poly([P(x,0) for x in xs]+[P(x,.155) for x in xs[::-1]],(.80,.81,.82));  # polished slats
poly([P(x,fl(x)-.03) for x in xs[:48]]+[P(x,fl(x)+.085) for x in xs[:48][::-1]],(.700,.715,.73))
poly([P(x,fl(x)+.09) for x in xs[:48]]+[P(x,1.) for x in xs[:48][::-1]],(.60,.62,.64))
def rivrow(f,a=.42,step=.045):
    for x in np.arange(1.9,TX,step): u,v=P(x,f(x));c.rectangle(u,v-3,1.3,1.3);c.rectangle(u,v+3,1.3,1.3)
    c.set_source_rgba(.12,.14,.16,a);c.fill()
for f in fr[:-1]: pl([P(x,f) for x in xs],1.5,.55);rivrow(lambda x,f=f:f)
for x in ribs[::3]: pl([P(x,.155),P(x,float(fl(x))-.035)],1.7,.6)
for x in ribs:
    for f in np.arange(.17,.70,.012): u,v=P(x,f);c.rectangle(u-3,v,1.3,1.3);c.rectangle(u+3,v,1.3,1.3)
c.set_source_rgba(.12,.14,.16,.34);c.fill()
pl([P(x,.155) for x in xs],3.2,.8);pl([P(x,float(fl(x))-.032) for x in xs[:48]],2.4,.8);pl([P(x,float(fl(x))+.086) for x in xs[:48]],3.4,.9);pl([P(x,.752) for x in np.linspace(13.2,16.1,9)],2.6,.85)
for x in(2.6,5.0,6.6,8.97,11.37,13.77,16.2): pl([P(x,0),P(x,.155)],3,.8)
for x in(2.88,4.77,6.53,8.12,9.72,11.32,12.91): pl([P(x,float(fl(x))-.03),P(x,float(fl(x))+.085)],3,.85)
pl([P(6.35,float(fl(6.35))+.08),P(6.35,1.)],4,.9)
for x in np.arange(2.3,15.8,.62): # tank access plates and fuel cap
    u,v=P(x,.37);c.save();c.translate(u,v);c.rotate(.42);c.scale(1,.62);c.arc(0,0,20,0,2*pi);c.restore();c.set_line_width(1.6);c.set_source_rgba(.12,.14,.16,.55);c.stroke()
u,v=P(9.3,.24);c.arc(u,v,12,0,2*pi);c.set_source_rgb(.75,.60,.10);c.set_line_width(3);c.stroke()
pl([P(x,.60) for x in np.linspace(2.,6.2,8)],5,.95,(.04,.04,.05));pl([P(x,.215) for x in np.linspace(2.,6.2,8)],5,.95,(.04,.04,.05));pl([P(6.2,.215),P(6.2,.60)],5,.95,(.04,.04,.05))
poly([P(1.2,.23),P(4.,.23),P(4.,.59),P(1.2,.59)],(.30,.31,.32),.55)
c.select_font_face('DejaVu Sans',0,1)
def txt(x,f,t,fs,rot=pi/2,col=(.06,.07,.08),a=.95): # reads from the cabin
    u,v=P(x,f);c.save();c.translate(u,v);c.rotate(rot);c.scale(-1,1);c.set_font_size(fs);e=c.text_extents(t);c.move_to(-e[2]/2,e[3]/2);c.set_source_rgba(*col,a);c.show_text(t);c.restore()
for x in(3.8,7.4,8.95,10.5,12.1): txt(x,float(fl(x))+.025,'NO STEP',17,0)
for x in(5.4,8.6,12.3): txt(x,.90,'NO STEP',15,0)
txt(4.9,.66,'WALK INSIDE LINES',15,0);txt(9.3,.29,'FUEL',14,0)
for x in(3.9,7.9,11.): 
    for f in(.50,): u,v=P(x,f);c.rectangle(u-9,v-9,18,18);c.set_source_rgba(.75,.12,.05,.8);c.set_line_width(2);c.stroke()
im=arr(s).astype(np.float32)/255
n=rng.normal(size=(H//4,W//4)).astype(np.float32);st=cv2.GaussianBlur(n,(0,0),sigmaX=1.2,sigmaY=22);st/=st.std();st=cv2.resize(st,(W,H));lo=cv2.resize(cv2.GaussianBlur(rng.normal(size=(96,128)).astype(np.float32),(0,0),4),(W,H),interpolation=cv2.INTER_CUBIC);lo/=lo.std()
im*=(1-.030*np.clip(st,-1,3)-.022*lo)[...,None];gl=np.clip(.62-.09*st*.6-.06*lo,0,1);xsg=np.linspace(0,18,W)[None];zg=np.linspace(14,28,H)[:,None];gl=np.where((zg-LE(xsg))/(TE(xsg)-LE(xsg))<.15,.95,gl)
save('wingt.webp',im,gl);cv2.imwrite('wingt.png',(im*255).astype(np.uint8))
# ---------- tail: Backrooms wallpaper and Cry Man
W=H=1024;s,c=surf(W,H);c.set_source_rgb(.93,.72,.16);c.paint()
for x in range(-1,24):
    for y in range(-2,30):
        c.move_to(x*46,y*38+16);c.line_to(x*46+23,y*38);c.line_to(x*46+46,y*38+16)
    c.set_source_rgba(.70,.47,.05,.55);c.set_line_width(5);c.stroke();c.rectangle(x*46-2,0,3,H);c.set_source_rgba(.60,.42,.06,.45);c.fill()
c.set_source_rgba(.12,.12,.10,.75);c.set_line_width(2.4)
U=lambda z:(z-35.5)/9*W;VV=lambda y:(y-1.5)/7*H
rud=lambda y:(36+(y-1.75)/6.3*5.6)+.68*(6.1-(y-1.75)/6.3*3.95)
c.move_to(U(rud(2.5)),VV(2.5));c.line_to(U(rud(8)),VV(8));c.stroke();c.move_to(U(rud(2.5)),VV(2.5));c.line_to(W,VV(2.5));c.stroke()
im=arr(s).astype(np.float32)/255;cr=cv2.imread('/home/claude/bake/cry.png',-1).astype(np.float32)/255;d=330;cr=cv2.resize(cr,(d,d),interpolation=cv2.INTER_AREA)[::-1];x0,y0=int(U(41.15))-d//2,int(VV(4.55))-d//2;yq,xq=np.mgrid[0:d,0:d];a=np.clip(d*.485-np.hypot(xq-d/2,yq-d/2),0,1)[...,None];im[y0:y0+d,x0:x0+d]=im[y0:y0+d,x0:x0+d]*(1-a)+cr[...,:3]*a
save('tail.webp',im,np.full((H,W),.55,np.float32));cv2.imwrite('tail.png',(im*255).astype(np.uint8))
