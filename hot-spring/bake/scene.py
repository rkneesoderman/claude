"""Builds the hot spring in Blender. Metres, Z up, water level at z=0. Run through render.py or bake.py."""
import bpy,math,random,os,numpy as np
from mathutils import Vector as V,Matrix,noise
from mathutils.bvhtree import BVHTree
A=os.environ.get('ASSETS','assets');R=random.Random(11);PI=math.pi
WL=0.0;DECK=.24;ROOF_Y=(-6.6,-2.55);ROOF_X=(-3.5,3.5)
TUB=(5.25,-4.35,.22,.70,.68) # the wooden bath: x, y, foot, outer radius at the rim, height
PERCH={} # limbs the monkey may use: name -> points along the top of the wood
OUT={} # name -> object, for the exporter

# ---------- helpers ----------
def pool(a): # edge of the bath as a function of angle; a lopsided gourd, never a circle
    r=1+.10*math.sin(2*a+.6)+.07*math.sin(3*a+2.1)+.035*math.sin(5*a+.4)
    return V((3.75*r*math.cos(a),2.75*r*math.sin(a)+.15,0))
OUTL=[pool(i/256*2*PI) for i in range(256)]
_O=np.array([[p.x,p.y] for p in OUTL])
def edge(x,y): # distance to the edge, negative inside
    d=np.hypot(_O[:,0]-x,_O[:,1]-y).min();a=math.atan2((y-.15)/2.75,x/3.75);q=pool(a)
    return -d if math.hypot(x/3.75,(y-.15)/2.75)<math.hypot(q.x/3.75,(q.y-.15)/2.75) else d
def sm(a,b,x):t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
def fbm(x,y,s,o=4,seed=0):return noise.fractal(V((x*s+seed,y*s-seed,seed*.7)),1,2,o)

class Mesh: # collects parts with uv and a per-part tint, then makes one object
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.t=[]
    def add(s,vs,fs,uvs,tint=1.,m=None):
        n=len(s.v);s.v+=[(m@V(p) if m else V(p)) for p in vs]
        for f,u in zip(fs,uvs):s.f.append([i+n for i in f]);s.uv+=u;s.t+=[tint]*len(f)
    def make(s,name,mat,smooth=True,bevel=0,seg=2,angle=35):
        me=bpy.data.meshes.new(name);me.from_pydata([tuple(p) for p in s.v],[],s.f);me.update()
        l=me.uv_layers.new(name='UVMap');l.data.foreach_set('uv',np.array(s.uv,'f').ravel())
        c=me.attributes.new('tint','FLOAT','CORNER');c.data.foreach_set('value',np.array(s.t,'f'))
        return put(name,me,mat,smooth,bevel,seg,angle)
def put(name,me,mat,smooth=True,bevel=0,seg=2,angle=35):
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    if mat:me.materials.clear();me.materials.append(mat)
    if bevel:b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.harden_normals=False
    if smooth:me.shade_smooth() if not bevel else me.shade_smooth()
    if smooth and angle<180:
        me.set_sharp_from_angle(angle=math.radians(angle))
    OUT[name]=o;return o
def box(M,c,s,m=None,tint=1.,board=True,k=None): # a board; the grain runs along its longest side
    x,y,z=[q/2 for q in s];vs=[(sx*x,sy*y,sz*z) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    fs=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];ax=max(range(3),key=lambda i:s[i])
    k=R.randrange(13) if k is None else k;off=R.random();uvs=[]
    for f in fs:
        nrm=[0,0,1,1,2,2][fs.index(f)];ot=[i for i in range(3) if i not in(ax,nrm)]
        if nrm==ax:uvs.append([((vs[i][(ax+1)%3])/1.89*.4+off,(k+.5+vs[i][(ax+2)%3]/.145*.4)/13) for i in f]);continue
        w=s[ot[0]];q=min(.9,w/.145)
        uvs.append([(vs[i][ax]/1.89+off,(k+.5+vs[i][ot[0]]/w*q*.94)/13) for i in f])
    T=Matrix.Translation(c);M.add(vs,fs,uvs,tint*R.uniform(.88,1.08),(T@m) if m else T)
def tube(M,pts,rad,n=10,tint=1.,uv=(1,1),caps=True): # round thing along a path; rad may be a list
    pts=[V(p) for p in pts];rad=rad if hasattr(rad,'__len__') else [rad]*len(pts);vs=[];fs=[];uvs=[];L=0;Ls=[]
    up=None;off=R.random()
    for i,p in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        if up is None:up=d.orthogonal().normalized()
        up=(up-d*up.dot(d)).normalized();s=d.cross(up)
        if i:L+=(p-pts[i-1]).length
        Ls.append(L);vs+=[p+(up*math.cos(j/n*2*PI)+s*math.sin(j/n*2*PI))*rad[i] for j in range(n)]
    for i in range(len(pts)-1):
        for j in range(n):
            k=(j+1)%n;fs.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j));u0,u1=j/n*uv[1],(j+1)/n*uv[1]
            uvs.append([(Ls[i]*uv[0]+off,u0),(Ls[i]*uv[0]+off,u1),(Ls[i+1]*uv[0]+off,u1),(Ls[i+1]*uv[0]+off,u0)])
    if caps:
        for e,rev in((0,1),(len(pts)-1,0)):
            f=[e*n+j for j in range(n)];f=f[::-1] if rev else f;fs.append(tuple(f));uvs.append([(.5+math.cos(j/n*6.283)*rad[e],.5+math.sin(j/n*6.283)*rad[e]) for j in range(n)])
    M.add(vs,fs,uvs,tint*R.uniform(.9,1.1))
def lathe(M,prof,n,m=None,tint=1.,uv=1.,rot=0,arc=None): # polygon-sided stone turning
    vs=[];fs=[];uvs=[];L=[0]
    for i in range(1,len(prof)):L.append(L[-1]+math.hypot(prof[i][0]-prof[i-1][0],prof[i][1]-prof[i-1][1]))
    for r,z in prof:vs+=[(r*math.cos(rot+j/n*2*PI),r*math.sin(rot+j/n*2*PI),z) for j in range(n)]
    for i in range(len(prof)-1):
        for j in range(n):
            k=(j+1)%n;fs.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j));w=2*PI*max(prof[i][0],.05)/n
            uvs.append([(j*w*uv,L[i]*uv),((j+1)*w*uv,L[i]*uv),((j+1)*w*uv,L[i+1]*uv),(j*w*uv,L[i+1]*uv)])
    M.add(vs,fs,uvs,tint,m)

# ---------- materials ----------
def mat(name,tex=None,scale=1.,color=(1,1,1),rough=1.,bump=1.,sat=1.,wet=0.,base=None,r0=.6,sss=0,grime=0.,noisec=0.,vec='uv',metal=0,emit=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N=t.nodes;K=t.links;p=N['Principled BSDF'];p.inputs['Metallic'].default_value=metal
    uv=N.new('ShaderNodeUVMap');uv.uv_map='UVMap';mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;K.new(uv.outputs[0],mp.inputs[0])
    def mix(a,b,f,mode='MIX'):
        x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode
        for s,q in((x.inputs[6],a),(x.inputs[7],b),(x.inputs[0],f)):
            if hasattr(q,'links') or isinstance(q,bpy.types.NodeSocket):K.new(q,s)
            else:s.default_value=q
        return x.outputs[2]
    def rgb(c):return(c[0],c[1],c[2],1)
    nor=None
    if tex:
        def im(f,cs):
            e=next(e for e in('.jpg','.png','.exr') if os.path.exists(f'{A}/tex/{tex}/{f}{e}'));i=N.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{A}/tex/{tex}/{f}{e}',check_existing=True);i.image.colorspace_settings.name=cs;K.new(mp.outputs[0],i.inputs[0]);return i.outputs[0]
        c=im('diff','sRGB')
        if sat!=1:h=N.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;K.new(c,h.inputs['Color']);c=h.outputs[0]
        c=mix(c,rgb(color),1.,'MULTIPLY');rr=im('rough','Non-Color');nn=N.new('ShaderNodeNormalMap');nn.uv_map='UVMap';nn.inputs['Strength'].default_value=bump;K.new(im('nor','Non-Color'),nn.inputs['Color']);nor=nn.outputs[0]
    else:
        c=mix(rgb(base),rgb(base),0.);rr=None
    at=N.new('ShaderNodeAttribute');at.attribute_name='tint';c=mix(c,at.outputs['Color'] if tex or base else c,1.,'MULTIPLY')
    geo=N.new('ShaderNodeNewGeometry')
    if noisec:
        nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=3.;nz.inputs['Detail'].default_value=8;K.new(geo.outputs['Position'],nz.inputs['Vector'])
        r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;r.inputs[3].default_value=1-noisec;r.inputs[4].default_value=1+noisec*.4;K.new(nz.outputs[0],r.inputs[0]);c=mix(c,r.outputs[0],1.,'MULTIPLY')
    ro=N.new('ShaderNodeMath');ro.operation='MULTIPLY';ro.inputs[1].default_value=rough
    if rr is not None:K.new(rr,ro.inputs[0])
    else:ro.inputs[0].default_value=r0;ro.inputs[1].default_value=1
    ro=ro.outputs[0]
    if wet: # dark and shiny close to the water
        s=N.new('ShaderNodeSeparateXYZ');K.new(geo.outputs['Position'],s.inputs[0]);nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=5;K.new(geo.outputs['Position'],nz.inputs['Vector'])
        a=N.new('ShaderNodeMath');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=-.3;K.new(nz.outputs[0],a.inputs[0]);K.new(s.outputs[2],a.inputs[2])
        r=N.new('ShaderNodeMapRange');r.interpolation_type='SMOOTHSTEP';r.inputs[1].default_value=-.05;r.inputs[2].default_value=wet;r.inputs[3].default_value=1;r.inputs[4].default_value=0;K.new(a.outputs[0],r.inputs[0])
        c=mix(c,mix(c,(.46,.45,.44,1),1.,'MULTIPLY'),r.outputs[0]);q=N.new('ShaderNodeMix');q.inputs[3].default_value=.12;K.new(ro,q.inputs[2]);K.new(r.outputs[0],q.inputs[0]);ro=q.outputs[0]
    K.new(c,p.inputs['Base Color']);K.new(ro,p.inputs['Roughness'])
    if nor:K.new(nor,p.inputs['Normal'])
    if sss:p.inputs['Subsurface Weight'].default_value=sss;p.inputs['Subsurface Radius'].default_value=(.02,.026,.035);p.inputs['Subsurface Scale'].default_value=1
    if emit:p.inputs['Emission Color'].default_value=rgb(emit[:3]);p.inputs['Emission Strength'].default_value=emit[3]
    return m
def snowmat():
    m=mat('snow',base=(.86,.89,.93),r0=.55,sss=.0);t=m.node_tree;N=t.nodes;K=t.links;p=N['Principled BSDF']
    g=N.new('ShaderNodeNewGeometry');a=N.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=22;a.inputs['Detail'].default_value=9;a.inputs['Roughness'].default_value=.72;K.new(g.outputs['Position'],a.inputs['Vector'])
    b=N.new('ShaderNodeBump');b.inputs['Distance'].default_value=.018;b.inputs['Strength'].default_value=.55;K.new(a.outputs[0],b.inputs['Height'])
    a2=N.new('ShaderNodeTexNoise');a2.inputs['Scale'].default_value=5.5;a2.inputs['Detail'].default_value=5;a2.inputs['Roughness'].default_value=.5;K.new(g.outputs['Position'],a2.inputs['Vector']);b2=N.new('ShaderNodeBump');b2.inputs['Distance'].default_value=.07;b2.inputs['Strength'].default_value=.5;K.new(a2.outputs[0],b2.inputs['Height']);K.new(b2.outputs[0],b.inputs['Normal']);K.new(b.outputs[0],p.inputs['Normal']);return m

# ---------- snow that settles ----------
def tree_of(objs):
    dg=bpy.context.evaluated_depsgraph_get();vs=[];fs=[]
    for o in objs:
        e=o.evaluated_get(dg);me=e.to_mesh();n=len(vs);mw=o.matrix_world;vs+=[mw@v.co for v in me.vertices];fs+=[tuple(i+n for i in p.vertices) for p in me.polygons];e.to_mesh_clear()
    return BVHTree.FromPolygons(vs,fs),vs
def settle(name,objs,mt,cell=.035,deep=.12,wide=.14,flat=.52,mask=None,cover=None,lump=.25):
    """Drop snow straight down on objs. It is thickest away from edges, rounds over at them, and slides off steep faces."""
    from scipy import ndimage as nd
    T,vs=tree_of(objs);a=np.array([tuple(v) for v in vs]);x0,y0=a.min(0)[:2]-.1;x1,y1=a.max(0)[:2]+.1;top=a[:,2].max()+1
    nx=int((x1-x0)/cell)+2;ny=int((y1-y0)/cell)+2;H=np.full((nx,ny),np.nan);S=np.zeros((nx,ny),bool);up=V((0,0,1))
    for i in range(nx):
        for j in range(ny):
            x=x0+i*cell;y=y0+j*cell;h=T.ray_cast(V((x,y,top)),-up)
            if h[0] is None:continue
            H[i,j]=h[0].z;ok=abs(h[1].z)>flat+.12*fbm(x,y,3.) and (mask is None or mask(x,y,h[0].z))
            if ok and cover:ok=cover.ray_cast(h[0]+up*.05,up)[0] is None
            S[i,j]=ok
    F=np.where(np.isnan(H),-9,H);step=np.maximum(nd.maximum_filter(F,3)-F,F-nd.minimum_filter(F,3));S&=step<cell*3.2
    S=nd.binary_opening(nd.gaussian_filter(S.astype(float),1.6)>.5,iterations=2)&(F>-8);G=nd.gaussian_filter(S.astype(float),1.5);Gx,Gy=np.gradient(G);d=nd.distance_transform_edt(S)*cell;Hs=nd.gaussian_filter(np.where(S,F,0),2)/np.maximum(nd.gaussian_filter(S.astype(float),2),1e-3)
    t=deep*np.sqrt(1-np.clip(1-d/wide,0,1)**2);idx=-np.ones((nx,ny),int);v=[];f=[]
    keep=nd.binary_dilation(S,np.ones((3,3),bool));
    for i,j in np.argwhere(keep):
        x=x0+i*cell;y=y0+j*cell
        if S[i,j]:k=min(1,d[i,j]/wide);z=F[i,j]*(1-k*.8)+Hs[i,j]*k*.8+t[i,j]*(1+lump*fbm(x,y,2.3,3,5))+.004
        else:
            # slide the border onto the smooth outline, then tuck it just under the surface it lies on
            g=V((Gx[i,j],Gy[i,j],0));l=g.length;k=max(-1.,min(1.6,(.5-G[i,j])/l)) if l>1e-4 else 0
            if l>1e-4:x+=g.x/l*k*cell;y+=g.y/l*k*cell
            h=T.ray_cast(V((x,y,top)),-up);near=np.mean([F[i+a_,j+b_] for a_ in(-1,0,1) for b_ in(-1,0,1) if 0<=i+a_<nx and 0<=j+b_<ny and S[i+a_,j+b_]])
            z=max(h[0].z if h[0] else near,near-cell*1.2)-.02
        idx[i,j]=len(v);v.append((x,y,z))
    rim=[(i,j) for i,j in np.argwhere(keep&~S)]
    for _ in range(5): # comb the outline smooth
        new={}
        for i,j in rim:
            nb=[v[idx[i+a_,j+b_]] for a_ in(-1,0,1) for b_ in(-1,0,1) if 0<=i+a_<nx and 0<=j+b_<ny and keep[i+a_,j+b_] and not S[i+a_,j+b_]]
            new[idx[i,j]]=tuple(np.mean(nb,0)*.6+np.array(v[idx[i,j]])*.4)
        for k,q in new.items():v[k]=q
    for i in range(nx-1):
        for j in range(ny-1):
            q=[idx[i,j],idx[i+1,j],idx[i+1,j+1],idx[i,j+1]]
            if min(q)>=0:f.append(q)
    if not f:return None
    W=np.zeros((nx,ny,3));W[keep]=np.array(v)[idx[keep]] # relax the top, never the edge: pulling on the edge is what makes it ragged
    for _ in range(7):
        q=(np.roll(W,1,0)+np.roll(W,-1,0)+np.roll(W,1,1)+np.roll(W,-1,1))/4;W[S]=W[S]*.45+q[S]*.55
    for i,j in np.argwhere(S):v[idx[i,j]]=tuple(W[i,j])
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.uv_layers.new(name='UVMap');c=me.attributes.new('tint','FLOAT','CORNER');c.data.foreach_set('value',np.ones(len(me.loops),'f'))
    return put(name,me,mt,True,angle=180)

# ---------- scanned things ----------
def lib(n,want):
    with bpy.data.libraries.load(f'{A}/{n}/{n}.blend') as(a,b):b.objects=[o for o in a.objects if want(o)]
    for o in b.objects:
        for x in list(o.modifiers):o.modifiers.remove(x)
        c=o.data.attributes.new('tint','FLOAT','CORNER') if 'tint' not in o.data.attributes else o.data.attributes['tint'];c.data.foreach_set('value',np.ones(len(o.data.loops),'f'))
        if not o.data.uv_layers and 'UVMap' in o.data.attributes: # some scans keep their uv as a plain attribute
            q=np.empty(len(o.data.loops)*3,'f');o.data.attributes['UVMap'].data.foreach_get('vector',q);o.data.attributes.remove(o.data.attributes['UVMap']);o.data.uv_layers.new(name='UVMap').data.foreach_set('uv',q.reshape(-1,3)[:,:2].ravel())
        if o.data.uv_layers:o.data.uv_layers[0].name='UVMap'
    for i in bpy.data.images:
        if i.source=='FILE' and i.filepath.startswith('//') and i.library is None:
            q=f'{A}/{n}/textures/'+os.path.basename(i.filepath.replace('\\','/'))
            if os.path.exists(q):i.filepath=q;i.reload()
    return list(b.objects)
def scanmat(n,wet=.3,tone=(1,1,1),sat=.6): # rebuild a scan's material on our own terms, so rocks can be wet
    import glob
    d=f'{A}/tex/_{n}';os.makedirs(d,exist_ok=True)
    for f in glob.glob(f'{A}/{n}/textures/*'):
        for k,o in(('_diff','diff'),('_nor','nor'),('_rough','rough')):
            if k in f:
                q=f'{d}/{o}{os.path.splitext(f)[1]}'
                if not os.path.exists(q):os.symlink(os.path.abspath(f),q)
    return mat(n+'_m','_'+n,1.,tone,1.,1.,sat,wet)
def rock(srcs,loc,size,rot=None,sink=.3,name='rock',i=None,flat=1.):
    s=srcs[i if i is not None else R.randrange(len(srcs))];o=bpy.data.objects.new(name,s.data.copy());bpy.context.collection.objects.link(o)
    k=size/max(s.dimensions[:2]);o.scale=(k*R.uniform(.9,1.1),k*R.uniform(.9,1.1),k*flat);o.rotation_euler=rot or(R.uniform(-.15,.15),R.uniform(-.15,.15),R.uniform(0,6.28))
    h=s.dimensions.z*k*flat;o.location=(loc[0],loc[1],loc[2]-h*sink);bpy.context.view_layer.update();name=f'{name}_{len(OUT):03}';o.name=name;OUT[name]=o;return o

WAY=[(-1.85,-11.2),(-2.15,-13.2),(-1.6,-15.2),(-.3,-17.0),(.55,-18.8),(.60,-21.0)] # the trodden way from the changing house to the inn
def curve(w,n):
    o=[]
    for i in range(len(w)-1):
        a,b,c,d=w[max(i-1,0)],w[i],w[i+1],w[min(i+2,len(w)-1)]
        for k in range(n):t=k/n;o.append(tuple(((b[j]*2)+(c[j]-a[j])*t+(a[j]*2-b[j]*5+c[j]*4-d[j])*t*t+(b[j]*3-a[j]-c[j]*3+d[j])*t**3)*.5 for j in(0,1)))
    return o+[w[-1]]
WAYC=curve(WAY,8)
def offway(x,y):  # distance from it
    b=9
    for (ax,ay),(bx,by) in zip(WAYC,WAYC[1:]):
        dx,dy=bx-ax,by-ay;t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));b=min(b,math.hypot(x-ax-dx*t,y-ay-dy*t))
    return b
def ground(x,y):
    e=edge(x,y);z=.16+.05*fbm(x,y,.8)
    back=max(0,y-3.6)+max(0,abs(x)-5.6)*.55;z+=.30*back**1.1*.55*sm(-3.5,1,y)+.22*fbm(x,y,.33,4,3)*sm(1,5,e)
    z=min(z,7+.1*z)
    if e<.55:z=-.75+(z+.75)*sm(-.05,.55,e)
    if -13<y<-2.4 and abs(x)<4.2:z=min(z,.02+max(0,z-.02)*sm(-11.4,-13,y)) # level under the buildings, easing out into the woods
    if y<-8:t=.30*max(0,abs(x-.4)-5.2-max(0,-y-20)*.35)**1.12+.34*max(0,-y-29)**1.1;z+=sm(-8,-13,y)*(t if t<2 else 2+4*(1-math.exp(-(t-2)/4))) # woods climbing on both sides of the way to the inn
    return z

FARTREE=.5 # trees in the small mirrored surroundings (env). The wood you actually see is made by trees.py at true size, as cards standing where the trees stand
def footing(): # stones on the floor of the bath that carry the rim, the sitting stones and the spout: clear water shows what nothing stands on
    keep_=R.getstate();R.seed(5);S=lib('rock_moss_set_02',lambda n:n.startswith('rock_moss'));m=scanmat('rock_moss_set_02',.16,(1.5,1.49,1.48),.5)
    for o in S:o.data.materials.clear();o.data.materials.append(m)
    def stand(x,y,wide,top,k=None):
        s=S[k if k is not None else R.choice((1,3,4,5))];lo=bedz(x,y)-.10;top=min(top,lo+.10+wide*.62) if wide<.45 else top;o=bpy.data.objects.new('rimfoot',s.data.copy());bpy.context.collection.objects.link(o);q=wide/max(s.dimensions[:2]);o.scale=(q*R.uniform(.9,1.1),q*R.uniform(.9,1.1),max((top-lo)/s.dimensions.z,.2));o.rotation_euler=(0,0,R.uniform(0,6.28));o.location=(x,y,0);bpy.context.view_layer.update()
        zs=[(o.matrix_world@v.co).z for v in o.data.vertices];o.location.z=lo-min(zs);o.name=f'rimfoot_{len(OUT):03}';OUT[o.name]=o
    a=0
    while a<2*PI:
        p=pool(a);n=(p-V((0,.15,0))).normalized();w=R.uniform(.46,.74);q=p+n*R.uniform(-.02,.10);stand(q.x,q.y,w,R.uniform(-.13,-.04))
        if R.random()<.55:q=p-n*R.uniform(.20,.34);stand(q.x,q.y,w*.55,R.uniform(-.48,-.34))
        a+=w*.56/math.hypot(3.75*math.sin(a),2.75*math.cos(a))
    for n_,w in(('seat',.86),('spoutstone',.74)):
        for o in[o for k,o in list(OUT.items()) if k.startswith(n_)]:
            c=[o.matrix_world@V(b) for b in o.bound_box];x=sum(p.x for p in c)/8;y=sum(p.y for p in c)/8;h=max(max(p.x for p in c)-min(p.x for p in c),max(p.y for p in c)-min(p.y for p in c));stand(x,y,h*1.02,-.04 if n_=='seat' else 0)
            for i in range(4):b=i*1.6+R.uniform(0,1);stand(x+math.cos(b)*h*.42,y+math.sin(b)*h*.36,R.uniform(.24,.40),R.uniform(-.50,-.30))
    for o in S:bpy.data.objects.remove(o)
    R.setstate(keep_)
def bedz(x,y): # gravel washed into low banks, a little shallower along the stones
    e=edge(x,y);return ground(x,y)+(.045+.045*fbm(x,y,1.1,4,31)+.014*fbm(x,y,5.,3,8)+.13*sm(-1.0,-.05,e))*sm(.22,-.12,e)-.03*sm(-.05,.25,e)
def bed():
    keep_=R.getstate();R.seed(77)
    xs=np.linspace(-4.7,4.7,172);ys=np.linspace(-3.5,3.7,132);P=[(x,y,bedz(x,y)) for x in xs for y in ys];ny=len(ys);e=[edge(x,y) for x,y,_ in P]
    F=[(i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1) for i in range(len(xs)-1) for j in range(ny-1)];F=[f for f in F if min(e[k] for k in f)<.16];u=sorted({k for f in F for k in f});n={k:i for i,k in enumerate(u)}
    M=Mesh();M.add([P[k] for k in u],[[n[k] for k in f] for f in F],[[(P[k][0],P[k][1]) for k in f] for f in F]);M.make('bed',mat('gravel','ganges_river_pebbles',1/1.5,(1.55,1.50,1.25),.9,1.6,.55,noisec=.55),True,angle=180)
    S=lib('rock_moss_set_02',lambda n:n.startswith('rock_moss'));m=scanmat('rock_moss_set_02',.01,(2.6,2.5,2.15),.5)
    for o in S:o.data.materials.clear();o.data.materials.append(m)
    pts=[];k=0
    while len(pts)<58 and k<4000: # stones on the bottom: many small, a few you could sit on, gathered towards the sides
        k+=1;a=R.uniform(0,2*PI);q=pool(a);t=R.random()**.55*.95;x=q.x*t;y=.15+(q.y-.15)*t;s=.11+.42*R.random()**2.6
        if min([9]+[math.hypot(x-b[0],y-b[1])-(s+b[2])*.42 for b in pts])<0 or edge(x,y)>-.12 or(abs(x)<1.3 and y<-.9 and s>.2):continue
        pts.append((x,y,s));rock(S,(x,y,bedz(x,y)),s,(R.uniform(-.25,.25),R.uniform(-.25,.25),R.uniform(0,6.28)),R.uniform(.22,.42),'bedstone')
    for o in S:bpy.data.objects.remove(o)
    R.setstate(keep_)

def wild(snow,bark,rocks): # what a winter wood has besides snow and firs
    keep_=R.getstate();R.seed(404);import colorsys
    leaf=mat('sasa',base=(.17,.20,.065),r0=.5,noisec=.5);dry=mat('drygrass',base=(.36,.25,.13),r0=.8,noisec=.5)
    def shore(x,y):return ground(x,y)+.27
    Lf=Mesh();Dr=Mesh();K=Mesh()
    def blade(M,p,d,l,w,droop,tint): # a leaf that bends under its own weight
        side=V((-d.y,d.x,0)).normalized();c=V(p);vs=[];n=5
        for i in range(n+1):
            t=i/n;ww=w*math.sin(PI*min(1,.12+t*.88))**.7*(1 if i<n else 0);vs+=[c-side*ww,c+side*ww+V((0,0,.12*ww))];d=(d+V((0,0,-droop/n))).normalized();c=c+d*(l/n)
        M.add(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)],[[(0,i/n),(1,i/n),(1,(i+1)/n),(0,(i+1)/n)] for i in range(n)],tint)
    def dry_ok(x,y):return edge(x,y)>.95 and abs(x)<6.6 and not(abs(x)<4.3 and y<-2.2) and math.hypot(x-TUB[0],y-TUB[1])>1.5 and all(math.hypot(x-a,y-b)>.62 for a,b in((4.35,-2.2),(4.95,-1.35),(5.35,-.4),(5.6,.65)))
    spots=[]
    for o in rocks:
        if o.name.startswith('boulder') and R.random()<.85:
            a=R.uniform(0,6.28);d=max(o.dimensions[:2])*.52+.05;spots.append((o.location.x+math.cos(a)*d,o.location.y+math.sin(a)*d))
    spots+=[(R.uniform(-6.4,6.4),R.uniform(1.5,7.2)) for _ in range(26)]
    for x,y in((-3.0,-12.3),(-.9,-12.6),(-3.3,-14.2),(.2,-14.6),(-3.0,-16.4),(1.0,-16.2),(2.3,-18.4),(-1.3,-19.2)):spots.append((x,y))
    for x,y in spots:
        if y>-9 and not dry_ok(x,y):continue
        if y<-9 and offway(x,y)<1.05:continue
        z=shore(x,y);kind_=R.random()
        if kind_<.55:
            for s_ in range(R.randrange(3,7)): # bamboo grass, bent over by the last fall
                b=V((x+R.gauss(0,.13),y+R.gauss(0,.13),z-.05));h=R.uniform(.12,.34);ln=V((R.gauss(0,.35),R.gauss(0,.35),1)).normalized();tip=b+ln*h;tube(Dr,[b,b+ln*h*.5,tip],[.0028,.0024,.0016],4,1.1)
                for q in range(R.randrange(3,6)):a=R.uniform(0,6.28);blade(Lf,tip-ln*h*.3*q/5,V((math.cos(a),math.sin(a),R.uniform(.1,.6))).normalized(),R.uniform(.11,.20),R.uniform(.010,.017),R.uniform(.7,1.5),R.uniform(.6,1.25))
        else:
            for s_ in range(R.randrange(9,18)):a=R.uniform(0,6.28);blade(Dr,(x+R.gauss(0,.05),y+R.gauss(0,.05),z-.06),V((math.cos(a)*.35,math.sin(a)*.35,1)).normalized(),R.uniform(.20,.46),R.uniform(.0018,.0032),R.uniform(.4,1.6),R.uniform(.6,1.3))
    Lf.make('hssasa',leaf,True,angle=180);Dr.make('hsgrass',dry,True,angle=180)
    for i in range(150): # lumps that have dropped from the branches
        x=R.uniform(-6.3,6.3);y=R.uniform(2.6,7.4) if R.random()<.7 else R.uniform(-22,-12)
        if (y>0 and not dry_ok(x,y)) or (y<0 and not .8<offway(x,y)<4):continue
        s=.014+.045*R.random()**2.5;lathe(K,[(0,s*.8),(s*.6,s*.62),(s,0),(s*.8,-s*.6)],7,Matrix.Translation((x,y,shore(x,y)+(.045 if y>0 else .02)+s*.1))@Matrix.Rotation(R.uniform(0,6),4,'Z')@Matrix.Diagonal((R.uniform(.7,1.3),R.uniform(.7,1.3),R.uniform(.6,1),1)))
    K.make('snow_clods',snow,True,angle=180)
    Rt=Mesh()
    for bx,by,r0 in((.35,6.6,.20),(3.95,4.3,.125)): # roots gripping the bank
        for k in range(6):
            a=k*1.05+R.uniform(-.3,.3);pts=[];rs=[]
            for i in range(7):t=i/6;d=r0*.45+t*(1.9+R.uniform(0,.5))*r0*3.2;a+=R.uniform(-.14,.14);x=bx+math.cos(a)*d;y=by+math.sin(a)*d;pts.append((x,y,ground(x,y)+.27+r0*(.55*(1-t)**3-.34*t)));rs.append(r0*(.30*(1-t)+.04))
            tube(Rt,pts,rs,8,1.,(.8,.5))
    Rt.make('hsroots',bark,True,angle=180)
    # bare beech, birch and oak standing among the firs; near enough to see, too far to touch
    V3=[]
    for v in range(4):
        M=Mesh();Sx=Mesh()
        def grow(p,d,r,l,dep):
            n=5 if dep<2 else 3;pts=[p];rs=[r];c=p.copy()
            for i in range(n):d=(d+V((R.uniform(-.1,.1),R.uniform(-.1,.1),R.uniform(-.02,.10)))*(.6+.4*dep)).normalized();c=c+d*(l/n);pts.append(c.copy());rs.append(r*(1-(.5 if dep else .55)*(i+1)/n))
            tube(M,pts,rs,max(4,9-dep*2),1.,(.8,.5),False)
            for i in range(n):
                q=pts[i+1]-pts[i]
                if dep and abs(q.normalized().z)<.85:tube(Sx,[pts[i]+V((0,0,rs[i]*.8)),pts[i+1]+V((0,0,rs[i+1]*.8))],[rs[i]*.8+.004,rs[i+1]*.8+.004],4,1.,(1,1),False)
            if dep<4:
                for k in range((7,4,4,3)[dep]):
                    i=R.randrange(2 if dep==0 else 1,n+1);a=R.uniform(0,6.28);ax=V((math.cos(a),math.sin(a),R.uniform(.25,.9))).normalized();grow(pts[i],(d*.55+ax*.9).normalized(),rs[i]*R.uniform(.4,.62),l*R.uniform(.36,.56),dep+1)
        grow(V((0,0,-.2)),V((R.uniform(-.08,.08),R.uniform(-.08,.08),1)),.17+.03*v,7.5+v*.9,0)
        a=M.make(f'tmpb{v}',mat(f'farbark{v}','chinese_cedar_bark',1,((.42,.40,.38),(.80,.79,.77),(.34,.30,.27),(.50,.47,.44))[v],1,1,.35),True,angle=180);b=Sx.make(f'tmps{v}',snow,True,angle=180);V3.append((a.data,b.data))
        for o in(a,b):OUT.pop(o.name);bpy.data.objects.remove(o)
    n=0
    for i in range(400):
        if n>=84:break
        side=R.random()
        x,y=(R.uniform(-26,26),R.uniform(10.5,36)) if side<.6 else (R.choice((-1,1))*R.uniform(11,26),R.uniform(-32,8)) if side<.85 else (R.uniform(-26,26),R.uniform(-48,-31))
        if y<13.3 and abs(x)<11:continue
        s=FARTREE*R.uniform(.75,1.35);r_=R.uniform(0,6.28);v=V3[R.randrange(4)]
        for k,d in enumerate(v):o=bpy.data.objects.new(f'firf_bare{n:03}{"bs"[k]}',d);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y));o.scale=(s,s,s);o.rotation_euler=(0,0,r_);OUT[o.name]=o
        n+=1
    R.setstate(keep_)

def ridges(): # the valley beyond: forested slopes, white between the trees. Only ever seen from afar, in the painted distance
    sn=mat('farsnow',base=(.80,.84,.90),r0=.9);t=sn.node_tree;N=t.nodes;K=t.links;p=N['Principled BSDF'];g=N.new('ShaderNodeNewGeometry')
    def nz(sc,d,ro=.6):
        m=N.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(1,1,.30);K.new(g.outputs['Position'],m.inputs[0]);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=d;n.inputs['Roughness'].default_value=ro;K.new(m.outputs[0],n.inputs['Vector']);return n.outputs[0]
    a=N.new('ShaderNodeMath');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=.9;K.new(nz(.045,4),a.inputs[0]);K.new(nz(.9,5,.75),a.inputs[2]);q=N.new('ShaderNodeMapRange');q.inputs[1].default_value=.86;q.inputs[2].default_value=1.02;K.new(a.outputs[0],q.inputs[0])
    x=N.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[6].default_value=(.78,.82,.88,1);x.inputs[7].default_value=(.085,.095,.085,1);K.new(q.outputs[0],x.inputs[0]);K.new(x.outputs[2],p.inputs['Base Color'])
    M=Mesh();na,nr=360,34;P=[]
    for i in range(na):
        a=i/na*2*PI;c,s=math.cos(a),math.sin(a);top=52+34*noise.fractal(V((c*1.6,s*1.6,3)),1,2,5)+26*max(0,s)+10*max(0,-s)
        for j in range(nr):t=j/(nr-1);d=62+190*t;P.append((c*d,s*d,2+top*sm(0,1,t)**.9*(1+.16*noise.fractal(V((c*d*.035,s*d*.035,1)),1,2,5))-6*(1-sm(0,.12,t))))
    M.add(P,[(i*nr+j,((i+1)%na)*nr+j,((i+1)%na)*nr+j+1,i*nr+j+1) for i in range(na) for j in range(nr-1)],[[(0,0)]*4]*(na*(nr-1)));return M.make('ridges',sn,True,angle=180)

def walkable(): # where a visitor can tread the snow, and how high it lies. x right, y = -z in the browser
    names=[n for n in OUT if n.startswith(('ground','snow','rim','wedge','boulder','base','deck','step','stone','lantern','spout','fence','post','shelter','hs','bed','oke','taru','maple'))and not n.startswith(('snow_clods','hssasa','hsgrass','snow_roof','snow_hsroof','snow_inn'))]
    T,_=tree_of([OUT[n] for n in names]);S,_=tree_of([OUT[n] for n in('snowground','snowyard','snow_path')]);firs=[(o.location.x,o.location.y) for n,o in OUT.items() if n.startswith('fir')]
    x0,y0,st,nx,ny=-8.,-24.,.1,161,321;H=np.zeros((ny,nx));up=V((0,0,1))
    for j in range(ny):
        for i in range(nx):
            x=x0+i*st;y=y0+j*st;h=S.ray_cast(V((x,y,ground(x,y)+1.2)),-up)
            if h[0] is None or edge(x,y)<.5:continue
            z=h[0].z;t=T.ray_cast(V((x,y,z+1.9)),-up)
            if t[0] is None or t[0].z>z+.05 or h[1].z<.72 and h[1].z>-.72:continue
            if any((T.find_nearest(V((x,y,z+q)),.24)[0] is not None) for q in(.5,.95,1.5)) or any((x-a)**2+(y-b)**2<.16 for a,b in firs):continue
            H[j,i]=z+1
    import base64;return dict(x0=x0,y0=y0,step=st,nx=nx,ny=ny,h=base64.b64encode(np.round(H*4000).clip(0,65535).astype('<u2').tobytes()).decode())

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sn=snowmat()
    hino=mat('hinoki','hinoki_planks',1,(.74,.69,.62),.8,1.2,.72,wet=0,noisec=.18)
    post=mat('post','hinoki_planks',1,(.30,.245,.20),.95,1.3,.75,noisec=.35)
    boo=mat('bamboo','bamboo_veneer',1,(.62,.55,.38),.75,.5,.75,noisec=.35)
    rope=mat('rope',base=(.022,.016,.012),r0=.9)
    bark=mat('barkroof','japanese_cedar_bark',1,(.8,.75,.7),1,1.6)
    gran=mat('granite','rock_boulder_dry',1.4,(.52,.53,.54),1,1.3,.25,noisec=.45)
    paper=mat('paper',base=(.9,.8,.62),r0=.8,emit=(1,.58,.27,2.6));flame=mat('flame',base=(1,.8,.5),r0=1,emit=(1,.46,.15,75))
    cop=mat('copper',base=(.62,.30,.17),r0=.35,metal=1);cloth=mat('towel',base=(.82,.83,.84),r0=.95)
    peb=mat('pebbles','ganges_river_pebbles',1/2.16,(.55,.56,.58),.8,1.4,.45,wet=.35)

    # ground: wet pebbles in the ring the bath keeps warm, snow beyond it
    xs=np.concatenate([np.linspace(-26,-7,24)[:-1],np.linspace(-7,7,176),np.linspace(7,26,24)[1:]]);ys=np.concatenate([np.linspace(-31,-6.8,120)[:-1],np.linspace(-6.8,7,172),np.linspace(7,34,40)[1:]])
    nx,ny=len(xs),len(ys);P=[(x,y,ground(x,y)) for x in xs for y in ys];F=[(i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1) for i in range(nx-1) for j in range(ny-1)]
    E_=[edge(x,y) if abs(x)<5.2 and abs(y)<4 else 9 for x,y,_ in P];FG=[f for f in F if max(E_[k] for k in f)>-.4]
    def fold(x,y,z): # down the steep sides the picture follows the slope, so pebbles stay round
        n=V((x/3.75**2,(y-.15)/2.75**2));l=n.length;return(x+n.x/l*z*1.15,y+n.y/l*z*1.15) if z<.1 and l>.02 else(x,y)
    M=Mesh();M.add(P,FG,[[fold(*P[k]) for k in f] for f in FG]);g=M.make('ground',peb,True,angle=180);bed()
    def snowline(x,y):return edge(x,y)-(.72+.35*fbm(x,y,.9,3,9))
    P2=[];ok=[]
    for x in xs:
        for y in ys:
            q=snowline(x,y)
            if y<-2.4 and abs(x)<4.0:q=min(q,max(abs(x)-(3.75 if y>-6.3 else 3.19),-y-(11.2 if -3.0<x<-.7 else 11.09),-.2)) # under the roofs. Round the changing house it runs in under the walls
            # overflow from the wooden bath keeps the stones round it and along its boards bare
            q=min(q,math.hypot(x-TUB[0],y-TUB[1])-1.02-.14*fbm(x,y,1.3,3,2),max(abs(x-4.0)-.72,abs(y-TUB[1])-.72)-.05*fbm(x,y,2.,3,6))
            t=.30*math.sqrt(1-max(0,1-max(q,0)/.45)**2)
            if y<-11:t*=.08+.92*sm(.60,.86,offway(x,y))
            P2.append((x,y,ground(x,y)+t*(1+.3*fbm(x,y,1.1,4,2))+(.0 if q>0 else -.05)));ok.append(q>-.06)
    F2=[f for f in F if any(ok[k] for k in f)];used=sorted({k for f in F2 for k in f});re={k:i for i,k in enumerate(used)}
    for nm_,FF in(('snowground',[f for f in F2 if P2[f[0]][1]>=-7.35]),('snowyard',[f for f in F2 if P2[f[0]][1]<-7.35])):
        used=sorted({k for f in FF for k in f});re={k:i for i,k in enumerate(used)};M=Mesh();M.add([P2[k] for k in used],[[re[k] for k in f] for f in FF],[[(P2[k][0],P2[k][1]) for k in f] for f in FF]);M.make(nm_,sn,True,angle=180)

    # stones around the bath: big ones set first, smaller ones wedged between, as a gardener would
    r1=lib('rock_moss_set_01',lambda n:n.startswith('rock_moss'));r2=lib('rock_moss_set_02',lambda n:n.startswith('rock_moss'))
    m1=scanmat('rock_moss_set_01',.16,(1.45,1.45,1.46),.42);m2=scanmat('rock_moss_set_02',.16,(1.5,1.49,1.48),.5)
    for o in r1:o.data.materials.clear();o.data.materials.append(m1)
    for o in r2:o.data.materials.clear();o.data.materials.append(m2)
    S=r1+r2;rocks=[];a=0
    while a<2*PI:
        p=pool(a);front=p.y<-1.9 and abs(p.x)<2.3;far=p.y>1
        s=R.uniform(.55,.8) if front else R.uniform(.85,1.35)*(1.35 if far and R.random()<.45 else 1);n=(p-V((0,.15,0))).normalized()
        if front:o=rock(r2,p+n*.14+V((0,0,.02)),s*1.15,(R.uniform(-.05,.05),R.uniform(-.05,.05),R.uniform(0,6)),.72,'rim',i=[1,3,4,5][R.randrange(4)],flat=.8)
        else:o=rock(S,p+n*s*.22,s,None,.33,'rim')
        rocks.append(o);a+=s*.72/math.hypot(3.75*math.sin(a),2.75*math.cos(a))
    for i in range(46):
        a=R.uniform(0,2*PI);p=pool(a);n=(p-V((0,.15,0))).normalized()
        if p.y<-1.6 and abs(p.x)<3.2:continue
        s=R.uniform(.16,.45);q=p+n*R.uniform(.35,1.0);rocks.append(rock(S,(q.x,q.y,ground(q.x,q.y)+.02),s,None,.62,'wedge'))
    big=[(-3.9,3.3,1.9,4),(-2.6,3.9,1.5,0),(.4,3.95,1.7,6),(2.0,3.8,2.2,5),(3.5,3.45,1.35,0),(4.9,1.6,1.7,1),(-5.65,1.0,1.25,9),(1.1,4.9,2.3,2),(-1.2,5.4,2.0,10),(5.4,3.6,2.2,7),(-5.2,4.6,2.4,8),(3.4,5.6,2.2,11)]
    for x,y,s,i in big:rocks.append(rock(S,(x,y,ground(x,y)),s,None,.26,'boulder',i=i%len(S)))
    for o in[o for o in rocks if o.name.startswith('wedge') and o.location.y>1.2]:rocks.remove(o);OUT.pop(o.name);bpy.data.objects.remove(o) # buried on the snowy bank, and odd where they poke out
    inn=[(1.7,.9,.9),(-2.1,.55,.7)] # sitting stones just breaking the surface
    for x,y,s in inn:rocks.append(rock(r2,(x,y,.05),s,(0,0,R.uniform(0,6)),.8,'seat',i=3))
    steps=[(4.35,-2.2),(4.95,-1.35),(5.35,-.4),(5.6,.65)];ST=[]
    for x,y in steps:ST.append(rock(r2,(x,y,ground(x,y)+.30),.62,(0,0,R.uniform(0,6)),.8,'step',i=[3,1][R.randrange(2)],flat=.7))

    # deck of loose-laid hinoki boards on bearers
    M=Mesh();w=.138;x=-3.45
    while x<3.45:
        y=-7.0
        for cut in(R.uniform(-5.4,-4.4),-2.62):box(M,V((x+w/2,(y+cut)/2,DECK-.016+R.uniform(-.0012,.0012))),(w-.007,cut-y-.004,.032));y=cut
        x+=w
    M.make('deck',hino,True,.003)
    M=Mesh()
    for y in(-6.8,-5.6,-4.4,-3.3,-2.72):box(M,V((0,y,DECK-.09)),(6.9,.09,.11))
    box(M,V((0,-2.6,DECK-.055)),(6.94,.035,.14)) # fascia
    # shelter
    zt=2.45
    for x in(-3.3,3.3):
        for y in(-2.85,-6.5):box(M,V((x,y,zt/2-.05)),(.135,.135,zt+.3))
        box(M,V((x,-4.68,zt+.09)),(.12,4.7,.19))
    for y in(-2.85,-6.5):box(M,V((0,y,zt+.27)),(7.9,.13,.20));box(M,V((0,y,2.42 if y<-6 else zt-.02)),(6.6,.05,.13))
    box(M,V((0,-4.68,zt+1.13)),(7.9,.13,.18));
    for x in(-3.3,0,3.3):box(M,V((x,-4.68,zt+.62)),(.11,.11,.9))
    pit=math.atan2(.86,1.85)
    for i in range(18):
        x=-3.75+i*7.5/17
        for s in(-1,1):box(M,V((x,-4.68+s*1.22,zt+1.27-.62)),(.058,2.95,.078),Matrix.Rotation(-s*pit,4,'X'))
    for i in range(24): # sheathing boards seen from below
        t=(i+.5)/24
        for s in(-1,1):box(M,V((0,-4.68+s*t*2.72,zt+1.325-t*2.72*math.tan(pit))),(8.0,.135,.014),Matrix.Rotation(-s*pit,4,'X'))
    for x in np.arange(-3.23,3.24,.146):box(M if abs(x)>.66 else Mesh(),V((x,-6.55,1.2)),(.139,.016,1.95)) # back wall boards, open in the middle
    keep_=R.getstate();[box(M,V((s*.63,-6.55,1.3)),(.10,.12,2.3)) for s in(-1,1)];[box(M,V((s*1.97,-6.56,2.27)),(2.64,.02,.22)) for s in(-1,1)];R.setstate(keep_)
    shelter=M.make('shelter',post,True,.004)
    # cedar-bark roof in overlapping courses, each held by a split bamboo
    M=Mesh();B=Mesh()
    for s in(-1,1):
        for c in range(9):
            t=c/9*2.75+.02;l=.42;y0=t;y1=min(t+l,2.92);x=-4.1
            while x<4.1:
                wx=min(R.uniform(.28,.5),4.12-x);z=lambda q:zt+1.40-q*math.tan(pit)+.0;e=R.uniform(0,.03);k=R.uniform(-.004,.01)
                vs=[(x,-4.68+s*y0,z(y0)+.012),(x+wx,-4.68+s*y0,z(y0)+.012),(x+wx,-4.68+s*(y1+e),z(y1+e)+.045+k),(x,-4.68+s*(y1+e*.6),z(y1+e)+.045)];vs+=[(a_,b_,c_-.016) for a_,b_,c_ in vs]
                fs=[(0,1,2,3),(7,6,5,4),(3,2,6,7),(0,3,7,4),(2,1,5,6)];u=R.random()
                if s<0:pass
                else:fs=[f[::-1] for f in fs]
                M.add(vs,fs,[[(u+vs[i][0],abs(vs[i][1]+4.68)/2+u) for i in f] for f in fs],R.uniform(.6,1.15));x+=wx
            tube(B,[(-4.1,-4.68+s*(y1-.07),z(y1-.07)+.062),(4.1,-4.68+s*(y1-.07),z(y1-.07)+.062)],.013,6,.6)
    roof=M.make('roof',bark,False)
    tube(B,[(-4.15,-4.68,zt+1.47),(4.15,-4.68,zt+1.47)],.06,12,.55);B.make('roofbamboo',boo)

    # icicles along the eave, thickest where the drips run together
    M=Mesh();ice=mat('ice',base=(.62,.72,.80),r0=.08);x=-4.0;ye=-4.68+2.90;ze=zt+1.40-2.92*math.tan(pit)+.02
    while x<4.0:
        l=max(.03,(.10+.20*max(0,noise.noise(V((x*1.9,3,0)))+.35))*R.uniform(.5,1.35));rr=.006+l*.028;pts=[];rs=[];w_=R.uniform(-.01,.01)
        for i in range(8):t=i/7;pts.append((x+w_*t,ye+R.uniform(-.001,.001),ze-l*t));rs.append(rr*(1-t)**.75*(1+.16*math.sin(t*23+x*9))+.0008)
        tube(M,pts,rs,7);x+=R.uniform(.025,.13)
    M.make('icicles',ice,True,angle=180)

    # kenninji-gaki: closed split bamboo, five rails, palm-rope ties, a rain cap
    B=Mesh();K=Mesh();Q=Mesh()
    dark=Mesh() # stands inside the fences and the back wall, so no light slips between slats
    def fence(p,q,h=1.85,base=None):
        p=V(p);q=V(q);d=(q-p);L=d.length;d/=L;n=V((d.y,-d.x,0));k=int(L/1.8)+1
        m_=int(L/.15)+1;pt=[p+d*L*i/m_-n*.003 for i in range(m_+1)];g_=[ground(c.x,c.y) for c in pt];dark.add([(c.x,c.y,z) for c,g in zip(pt,g_) for z in(min(g,.5)-.05,max(g,0)+h)],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(m_)],[[(0,0)]*4]*m_)
        for i in range(k+1):
            c=p+d*L*i/k-n*.05;zb=ground(c.x,c.y);tube(Q,[(c.x,c.y,zb-.3),(c.x,c.y,zb+h+.02)],.047,10,.55,(1/1.89,.08))
        t=0
        while t<L:
            w=R.uniform(.030,.038);c=p+d*(t+w/2);zb=min(ground(c.x,c.y),.5)-.05;z1=max(ground(c.x,c.y),0)+h+R.uniform(-.006,.006);node=R.uniform(0,.32);zs=[zb]
            while node<z1-zb:
                for e in(-.012,-.003,.003,.012):zs.append(zb+node+e)
                node+=R.uniform(.27,.36)
            zs=sorted(z for z in zs if zb<=z<=z1)+[z1];vs=[];fs=[];uv=[];tn=R.choice([1,1,1,.8,.65,1.15,.9]);u0=R.random()
            for iz,z in enumerate(zs):
                isn=iz%4 in(2,3) and iz<len(zs)-1
                for j in range(5):a_=PI*(j/4);r=w/2*(1.0+(.09 if isn else 0));vs.append(c-d*math.cos(a_)*w/2*.985+n*(math.sin(a_)*r*.62)+V((0,0,z)))
            for iz in range(len(zs)-1):
                for j in range(4):fs.append((iz*5+j,iz*5+j+1,iz*5+j+6,iz*5+j+5));uv.append([(zs[iz]*1+u0,u0+j*.01),(zs[iz]+u0,u0+(j+1)*.01),(zs[iz+1]+u0,u0+(j+1)*.01),(zs[iz+1]+u0,u0+j*.01)])
            B.add(vs,fs,uv,tn);t+=w
        for r in range(5):
            f=.13+r*.185*1.02;seg=[];
            for i in range(int(L/.3)+2):
                c=p+d*min(L,i*.3)+n*.024;seg.append((c.x,c.y,max(ground(c.x,c.y),0)+h*f+.004*math.sin(i*1.7)))
            tube(B,seg,.021,8,.95)
            for i in range(int(L/.45)):
                c=p+d*(.22+i*.45)+n*.026;z=max(ground(c.x,c.y),0)+h*f
                for q_ in(-.006,0,.006):
                    ring=[c+d*q_+n*(math.cos(a_)*.0245)+V((0,0,z+math.sin(a_)*.0245)) for a_ in np.linspace(0,2*PI,11)];tube(K,ring,.0032,5,caps=False)
                tube(K,[c+n*.027+V((0,0,z)),c+n*.036+d*.012+V((0,0,z-.035)),c+n*.031+d*.017+V((0,0,z-.085))],.0028,5);tube(K,[c+n*.027+V((0,0,z)),c+n*.036-d*.010+V((0,0,z-.03)),c+n*.031-d*.02+V((0,0,z-.07))],.0028,5)
        cap=[]
        for i in range(int(L/.3)+2):c=p+d*min(L,i*.3);cap.append((c.x,c.y,max(ground(c.x,c.y),0)+h+.02))
        tube(B,cap,.048,12,.8)
    fence((-6.3,-7.0,0),(-6.3,1.2,0));fence((-6.3,1.2,0),(-7.4,4.6,0));fence((6.9,-1.5,0),(6.9,-7.0,0));fence((6.9,-7.0,0),(3.4,-7.05,0));fence((-3.4,-7.05,0),(-6.3,-7.0,0))
    [dark.add([(a_,-6.55,.235),(b_,-6.55,.235),(b_,-6.55,2.165),(a_,-6.55,2.165)],[(0,1,2,3)],[[(0,0)]*4]) for a_,b_ in((-3.27,-.66),(.66,3.27))];OUT['gapfill']=dark.make('gapfill',boo,True)
    fen=[B.make('fence',boo,True,angle=60),K.make('ropes',rope,True),Q.make('fenceposts',post,True)]

    # yukimi-doro: the low, wide-hatted snow-viewing lantern. Proportions from a 1.5 shaku lantern (500 wide, 630 high), scaled up
    def lantern(x,y,z,s,rz):
        T=Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')@Matrix.Scale(s,4);M=Mesh();H=PI/6
        for i in range(3): # curved legs
            a_=i*2*PI/3+H;c=V((math.cos(a_),math.sin(a_),0));t=c.cross(V((0,0,1)));vs=[];path=[(.215,0,.052),(.222,.05,.046),(.205,.12,.043),(.165,.175,.048),(.11,.20,.055)]
            for r,h,w in path:
                for q_,e in((-1,-.033),(1,-.033),(1,.033),(-1,.033)):vs.append(c*(r+e)+t*(q_*w)+V((0,0,h+(e*.5 if h>.1 else 0))))
            fs=[(i_*4+j,i_*4+(j+1)%4,i_*4+4+(j+1)%4,i_*4+4+j) for i_ in range(4) for j in range(4)]+[(3,2,1,0),(16,17,18,19)];M.add(vs,fs,[[(vs[k_].x+vs[k_].y*.5,vs[k_].z+vs[k_].y*.3) for k_ in f] for f in fs],1,T)
        lathe(M,[(0,.19),(.15,.19),(.205,.215),(.215,.245),(.205,.262),(.16,.268),(0,.268)],6,T,1,1,H)           # chudai
        for i in range(6): # fire box: six corner posts, sill and head, real openings
            a_=i*PI/3+H;c=V((math.cos(a_),math.sin(a_),0))*.128;b=V((math.cos(a_+PI/3),math.sin(a_+PI/3),0))*.128;m_=(c+b)/2;d=(b-c).normalized();n=m_.normalized();rot=Matrix.Rotation(math.atan2(d.y,d.x),4,'Z')
            for ctr,sz in((c*.93+V((0,0,.335)),(.036,.036,.135)),(m_*.93+V((0,0,.281)),(.12,.028,.028)),(m_*.93+V((0,0,.389)),(.12,.028,.028))):
                bx=Mesh();box(bx,V((0,0,0)),sz,None,1);M.add([T@(ctr+rot@v) for v in bx.v],bx.f,[[(bx.v[k_].x*1.3+a_,bx.v[k_].z*1.3+bx.v[k_].y) for k_ in f] for f in bx.f])
        # hat: hexagonal, dished, with lifted corners
        vs=[];fs=[];nr=9;na=36;prof=[(.0,.52),(.05,.518),(.10,.503),(.155,.478),(.205,.452),(.245,.435),(.262,.428),(.262,.402),(.13,.400)]
        for r,h in prof:
            for j in range(na):
                a_=j/na*2*PI;q_=(a_-H)%(PI/3)-PI/6;hx=math.cos(PI/6)/math.cos(q_);k_=(abs(q_)/(PI/6))**3;l=r/.262;vs.append((r*(hx*l+(1-l))*math.cos(a_)*1.03,r*(hx*l+(1-l))*math.sin(a_)*1.03,h+.026*k_*l**3))
        fs=[(i_*na+j,i_*na+(j+1)%na,(i_+1)*na+(j+1)%na,(i_+1)*na+j)[::-1] for i_ in range(nr-1) for j in range(na)];M.add(vs,fs,[[(vs[k_][0],vs[k_][1]+vs[k_][2]) for k_ in f] for f in fs],1,T)
        lathe(M,[(0,.51),(.045,.51),(.05,.528),(.034,.538),(.045,.555),(.05,.575),(.036,.6),(.012,.622),(0,.63)][::-1],16,T,1,1)
        o=M.make('lantern%d'%len(OUT),gran,True,.004,2,40);sb=o.modifiers.new('d','SUBSURF');sb.subdivision_type='SIMPLE';sb.levels=sb.render_levels=2
        tx=bpy.data.textures.new('stone','CLOUDS');tx.noise_scale=.035;ds=o.modifiers.new('n','DISPLACE');ds.texture=tx;ds.strength=.006*s;ds.texture_coords='GLOBAL'
        M=Mesh();lathe(M,[(0,.272),(.028,.272),(.030,.30),(.02,.33),(.006,.352),(0,.36)][::-1],10,T);M.make('flame%d'%len(OUT),flame)
        q=bpy.data.lights.new('lan','POINT');q.energy=17*s*s;q.color=(1,.50,.19);q.shadow_soft_size=.035*s;l=bpy.data.objects.new('lan',q);l.location=T@V((0,0,.325));bpy.context.collection.objects.link(l);return o
    stand=rock(r2,(-2.35,3.05,.22),1.25,(0,0,1.2),.55,'base',i=3);bpy.context.view_layer.update()
    TT,_=tree_of([stand]);h=TT.ray_cast(V((-2.35,3.05,4)),V((0,0,-1)))[0];lans=[lantern(-2.35,3.05,h.z-.02,1.35,.35)]
    lans.append(lantern(6.0,-2.6,ground(6.0,-2.6)+.24,1.15,.8))

    # hanging paper lamps under the eave
    M=Mesh();W=Mesh()
    for x in(-2.2,2.2):
        c=V((x,-3.15,1.93));box(M,c,(.17,.17,.27),None,1)
        for sx in(-1,1):
            for sy in(-1,1):box(W,c+V((sx*.092,sy*.092,0)),(.016,.016,.34))
        for z in(-.15,.0,.15):
            for s_ in(-1,1):box(W,c+V((0,s_*.092,z)),(.2,.012,.012));box(W,c+V((s_*.092,0,z)),(.012,.2,.012))
        box(W,c+V((0,0,.18)),(.25,.25,.018));tube(W,[c+V((0,0,.18)),c+V((0,0,.56))],.006,6)
        q=bpy.data.lights.new('andon','POINT');q.energy=20;q.color=(1,.60,.29);q.shadow_soft_size=.1;l=bpy.data.objects.new('andon',q);l.location=c-V((0,0,.17));bpy.context.collection.objects.link(l)
    M.make('andonpaper',paper,False);W.make('andonframe',post,True,.0015)

    # yuguchi: the spring leaves the rocks through a bamboo pipe, fills a wooden box and runs down a hollowed log into the bath
    flume=mat('flume','hinoki_planks',1,(.56,.46,.36),.8,1.3,.8,noisec=.35)
    sp=[V((-4.35,2.0,.98)),V((-2.62,1.28,.70))];d=(sp[1]-sp[0]).normalized();s_=d.cross(V((0,0,1))).normalized();u=s_.cross(d);M=Mesh();vs=[];n=14;L=(sp[1]-sp[0]).length
    for i in range(9):
        c=sp[0]+d*L*i/8
        for j in range(n+1):a_=PI+PI*j/n;r=.115*(1+.05*noise.noise(c*3+V((j*.4,0,0))));vs.append(c+s_*math.cos(a_)*r+u*(math.sin(a_)*r))
        for j in range(n+1):a_=2*PI-PI*j/n;vs.append(c+s_*math.cos(a_)*.082+u*(math.sin(a_)*.078))
    k=2*(n+1);fs=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(8) for j in range(k)]+[(e+j,e+k-1-j,e+k-2-j,e+j+1)[::g_] for e,g_ in((0,1),(8*k,-1)) for j in range(n)]
    M.add(vs,fs,[[((q-sp[0]).dot(d)/1.89,(4.5+(q-sp[0]).dot(s_)*5)/13) for q in(vs[i] for i in f)] for f in fs]);o=M.make('spout',flume,True,angle=40)
    import bmesh;b=bmesh.new();b.from_mesh(o.data);bmesh.ops.recalc_face_normals(b,faces=b.faces);print('spout flipped',sum(1 for f,g in zip(b.faces,o.data.polygons) if f.normal.dot(g.normal)<0),'of',len(b.faces));b.to_mesh(o.data);b.free() # wrong side out, it would bake black
    for x,y,z,s in((-4.35,2.0,.38,1.0),(-3.45,1.66,.14,.9)):rocks.append(rock(S,(x,y,z),s,None,.5,'spoutstone'))
    o=rocks.pop(-2);OUT.pop(o.name);bpy.data.objects.remove(o);keep_=R.getstate() # the box stands where that stone was; everything after it stays as it was
    h=V((d.x,d.y,0)).normalized();c0=V((sp[0].x,sp[0].y,0))-h*.20;T=Matrix.Translation(c0)@Matrix.Rotation(math.atan2(h.y,h.x),4,'Z');X=Mesh();Y=Mesh();Z=Mesh();W=Mesh()
    ro=T.to_3x3().to_4x4();bx=lambda c,z_,a_=0:box(X,T@V(c),z_,ro@Matrix.Rotation(a_,4,'Z'))
    for i in range(6):
        z=.235+i*.158
        for y in(-.31,.31):bx((0,y,z),(.60,.03,.152))
        bx((-.285,0,z),(.03,.60,.152))
        if z<.80:bx((.285,0,z),(.03,.60,.152))
    bx((.285,0,.825),(.03,.60,.05))
    for y in(-1,1):bx((.285,y*.217,.94),(.03,.166,.175))
    for x in(-.318,.318):
        for y in(-.30,.30):bx((x,y,.62),(.045,.065,1.02))
    for x in(-.27,-.09,.075):bx((x,R.uniform(-.012,.012),1.125+R.uniform(0,.004)),(.165,.76,.026),R.uniform(-.02,.02))
    X.make('spoutbox',flume,True,.003)
    a=T@V((-.24,.10,1.01));b=V((-5.35,4.15,1.24));m_=26;tube(Y,[a+(b-a)*i/m_ for i in range(m_+1)],[.037 if i%6==3 else .032 for i in range(m_+1)],14,1.);Y.make('spoutpipe',boo,True)
    def stake(p0,p1,r):tube(Z,[p0+(p1-p0)*i/4 for i in range(5)],[r*1.08,r,r*1.03,r*.97,r*.92],9,.9)
    def lash(c,ax,r):
        e=ax.orthogonal().normalized();g=ax.cross(e)
        for q in(-.014,-.005,.004,.013):tube(W,[c+ax*q+(e*math.cos(t)+g*math.sin(t))*r for t in np.linspace(0,2*PI,13)],.0048,6,caps=False)
    for t,wd in((.40,.17),): # crossed stakes that cradle the log
        c=sp[0]+(sp[1]-sp[0])*t;k_=c+V((0,0,-.155))
        for q in(-1,1):e=(s_*q*wd+V((0,0,.25))).normalized();stake(k_-e*.75+h*q*.02,k_+e*.30+h*q*.02,.023)
        lash(k_,s_,.040);lash(k_,(s_+V((0,0,1))).normalized(),.044)
    c=a+(b-a)*.5;k_=c-V((0,0,.055))
    for q in(-1,1):e=(h*q*.5+V((0,0,1))).normalized();f_=(b-a).normalized()*q*.015;stake(k_-e*.95+f_,k_+e*.16+f_,.017)
    lash(k_,h,.030)
    Z.make('spouttrestle',post,True);W.make('spoutrope',rope,True)
    F_=Mesh();pt=[sp[0]-d*.10+d*(L+.10)*i/20 for i in range(21)];F_.add([q+s_*e*.066-u*.047 for q in pt for e in(-1,1)],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(20)],[[(0,0)]*4]*20)
    F_.add([T@V(q) for q in((-.27,-.295,.955),(.27,-.295,.955),(.27,.295,.955),(-.27,.295,.955))],[(0,1,2,3)],[[(0,0)]*4]);F_.make('flow',flume,True);R.setstate(keep_)

    # an above-ground bath: 1.4 m of straight-grained staves 38 mm thick, drawn tight by copper hoops, standing on bearers
    tx,ty,tz,tr,th=TUB;M=Mesh();C=Mesh();n=42;hr=lambda z:tr*(.945+.055*z/th)
    for i in range(n):
        a0=i/n*2*PI;a1=(i+.988)/n*2*PI;e=R.uniform(-.0016,.0016);T=Matrix.Translation((tx,ty,tz));am=(a0+a1)/2;vs=[]
        for z in(0,th*.33,th*.66,th):
            for a_ in(a0,am,a1):vs.append((math.cos(a_)*(hr(z)+e),math.sin(a_)*(hr(z)+e),z))
            for a_ in(a1,am,a0):vs.append((math.cos(a_)*(hr(z)-.038),math.sin(a_)*(hr(z)-.038),z))
        fs=[(k_*6+j,k_*6+(j+1)%6,k_*6+6+(j+1)%6,k_*6+6+j) for k_ in range(3) for j in range(6)]+[(5,4,3,2,1,0),(18,19,20,21,22,23)];pk=R.randrange(13);uo=R.random()
        M.add(vs,fs,[[(uo+vs[k_][2]/1.89,(pk+.08+.84*[0,.5,1,1,.5,0][k_%6])/13) for k_ in f] for f in fs],R.choice([.8,.9,1,1,1.08,1.16]),T)
    for z in(.075,.135,.47):
        for q in range(2 if z<.1 else 1):r=hr(z);lathe(C,[(r+.0004,z),(r+.0032,z+.002),(r+.0036,z+.011),(r+.0032,z+.020),(r+.0004,z+.022)],96,Matrix.Translation((tx,ty,tz)))
    for y in(-.42,0,.42):box(M,V((tx,ty+y,tz-.045)),(1.25,.10,.09))
    # boards from the deck, and a step up to the rim
    for i in range(8):box(M,V((3.47+.072+i*.142,ty,DECK-.018+R.uniform(-.002,.002))),(.132,1.16,.034),Matrix.Rotation(R.uniform(-.006,.006),4,'Z'))
    for y in(-.42,.42):box(M,V((3.95,ty+y,DECK-.085)),(1.02,.085,.10))
    for x in(4.245,4.385):box(M,V((x,ty,DECK+.222)),(.132,.74,.032))
    for y in(-.30,.30):box(M,V((4.315,ty+y,DECK+.105)),(.24,.032,.205))
    M.make('taru',hino,True,.0025,1)
    C.make('hoopstaru',cop,True,angle=60)
    # its water comes along a bamboo pipe carried by a forked post
    B=Mesh();Z=Mesh();W=Mesh();a=V((6.86,-5.36,1.32));b=V((5.70,-4.66,1.17));m_=16
    tube(B,[a+(b-a)*i/m_ for i in range(m_+1)],[.036 if i%6==4 else .031 for i in range(m_+1)],14,1.);e=(b-a).normalized();dk=Mesh();sd=e.orthogonal().normalized();s2=e.cross(sd)
    dk.add([b+e*.0015+(sd*math.cos(j/12*6.2832)+s2*math.sin(j/12*6.2832))*.024 for j in range(12)],[tuple(range(12))],[[(0,0)]*12]);dk.make('gapfillpipe',boo,False)
    c=a+(b-a)*.52;gz=ground(c.x,c.y);sd=V((-e.y,e.x,0)).normalized();tube(Z,[(c.x,c.y,gz-.2),(c.x+.006,c.y,gz+.5),(c.x,c.y,c.z-.05)],[.036,.033,.031],10,.9)
    for q in(-1,1):tube(Z,[c+V((0,0,-.13)),c+sd*q*.055+V((0,0,-.03)),c+sd*q*.075+V((0,0,.085))],[.019,.018,.013],8,.9)
    for q in(-.012,-.004,.004,.012):tube(W,[c+e*q+(sd*math.cos(t)*1.25+V((0,0,math.sin(t))))*.037 for t in np.linspace(0,2*PI,13)],.0045,6,caps=False)
    B.make('spoutpipetaru',boo,True);Z.make('spouttrestletaru',post,True);W.make('spoutropetaru',rope,True)
    F_=Mesh();rw=hr(th-.07)-.040
    F_.add([(tx,ty,tz+th-.07)]+[(tx+math.cos(j/48*6.2832)*rw*k_/4,ty+math.sin(j/48*6.2832)*rw*k_/4,tz+th-.07) for k_ in range(1,5) for j in range(48)],[(0,1+j,1+(j+1)%48) for j in range(48)]+[(1+k_*48+j,49+k_*48+j,49+k_*48+(j+1)%48,1+k_*48+(j+1)%48) for k_ in range(3) for j in range(48)],[[(0,0)]*3]*48+[[(0,0)]*4]*144);F_.make('flowtub',mat('tubwater',base=(.42,.40,.30),r0=.1),True,angle=180);R.setstate(keep_)

    # wash things: cooper-made tubs with copper hoops, a stool, folded towels
    M=Mesh();C=Mesh();Tn=Mesh()
    def oke(x,y,r,h,rz,tilt=0,yo=False):
        T=Matrix.Translation((x,y,DECK+(r*1.02 if tilt else 0)))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(tilt,4,'X')@Matrix.Translation((0,0,-h/2 if tilt else 0));n=18
        for i in range(n):
            a0=i/n*2*PI;a1=(i+.985)/n*2*PI;hh=h;vs=[]
            for z,ro in((0,r*.93),(hh,r)):
                for a_ in(a0,(a0+a1)/2,a1):vs.append((math.cos(a_)*ro,math.sin(a_)*ro,z))
                for a_ in(a1,(a0+a1)/2,a0):vs.append((math.cos(a_)*(ro-.013),math.sin(a_)*(ro-.013),z))
            fs=[(j,(j+1)%6,6+(j+1)%6,6+j) for j in range(6)]+[(5,4,3,2,1,0),(6,7,8,9,10,11)];pk=R.randrange(13);uo=R.random();M.add(vs,fs,[[(uo+vs[k_][2]/1.89,(pk+.3+.4*(k_%6)/6)/13) for k_ in f] for f in fs],R.uniform(.9,1.15),T)
        vs=[(math.cos(j/24*6.283)*(r*.93-.012),math.sin(j/24*6.283)*(r*.93-.012),z) for z in(.012,.026) for j in range(24)];M.add(vs,[tuple(range(23,-1,-1)),tuple(range(24,48))],[[(vs[k_][0]/1.89,(6.5+vs[k_][1]*3)/13) for k_ in f] for f in(range(23,-1,-1),range(24,48))],1,T)
        for z in(.16,.74):
            ro=r*(.93+.07*z);lathe(C,[(ro+.0002,z*h),(ro+.0022,z*h+.001),(ro+.0022,z*h+.011),(ro+.0002,z*h+.012)],48,T)
    oke(-1.0,-3.25,.118,.115,.3);oke(-.68,-3.45,.118,.115,1.1);oke(2.55,-3.3,.118,.115,2.0,1.45);oke(-2.75,-5.2,.19,.25,0);keep_=R.getstate();oke(3.72,-4.80,.125,.12,.7);R.setstate(keep_)
    for x,y,rz in((1.25,-4.3,.25),):
        r_=Matrix.Rotation(rz,4,'Z');c=V((x,y,DECK));box(M,c+V((0,0,.215)),(.36,.21,.026),r_)
        for s_ in(-1,1):box(M,c+r_@V((s_*.13,0,.1)),(.024,.18,.2),r_)
        box(M,c+V((0,0,.09)),(.25,.022,.05),r_)
    M.make('oke',hino,True,.0015,1);C.make('hoops',cop,True,angle=60)
    for i,(x,y,z,rz) in enumerate(((1.25,-4.3,DECK+.228,.3),(1.255,-4.297,DECK+.252,.36),(-2.05,-3.2,DECK,1.2))):
        for l in range(4):box(Tn,V((x,y,z+.003+l*.006)),(.25-l*.001,.15-l*.0015,.0058),Matrix.Rotation(rz,4,'Z'))
    t=Tn.make('towels',cloth,True,.0026,2);t.modifiers.new('ss','SUBSURF').levels=1


    # ---------- how you came here: a changing house joined to the bath, and a lantern path back to the inn ----------
    keep_=R.getstate();R.seed(23);YD=-11.2;F=Mesh();I=Mesh();B=Mesh();C=Mesh();N_=Mesh();T_=Mesh();G=Mesh();K=Mesh();Pw=Mesh();Pl=Mesh();Dk=Mesh();Ir=Mesh();Mt=Mesh()
    ind=mat('indigo',base=(.028,.045,.11),r0=.95);tat=mat('igusa',base=(.40,.39,.22),r0=.9,noisec=.25);iron=mat('iron',base=(.03,.03,.032),r0=.5);plas=mat('plaster',base=(.62,.58,.50),r0=.95,noisec=.2);win=mat('window',base=(.9,.8,.62),r0=.8,emit=(1,.56,.24,2.2))
    # floor: long boards, with a sunken stone entry by the outer door where the sandals wait
    x=-3.22
    while x<3.2:
        w=.155;y0=-10.28 if -2.72<x<-.98 else YD+.02
        for a,b in((y0,-8.7+.4*math.sin(x*7)),(-8.7+.4*math.sin(x*7),-6.98)):box(F,V((x+w/2,(a+b)/2,DECK-.016)),(w-.004,b-a-.003,.03))
        x+=w
    for x0_,x1_,y0_,y1_,z_ in((-3.31,3.31,-10.262,-6.50,DECK-.033),(-3.31,-2.70,-11.21,-10.25,DECK-.033),(-1.02,3.31,-11.21,-10.25,DECK-.033),(-2.72,-1.0,-11.21,-10.25,.03),(-3.75,-3.2,-6.75,-6.2,.10),(3.2,3.75,-6.75,-6.2,.10)):box(Dk,V(((x0_+x1_)/2,(y0_+y1_)/2,(z_-.25)/2)),(x1_-x0_,y1_-y0_,z_+.25)) # solid underneath, so nothing shows between the boards
    box(I,V((-1.86,-11.19,.045)),(1.80,.17,.25)) # the sill, which the snow stops against
    box(I,V((-1.86,-10.27,DECK-.09)),(1.84,.05,.16));box(K,V((-1.86,-10.76,.05)),(1.84,.98,.06),None,.8,k=2)
    for i in range(2): # sandals, side by side, pointing the way you will go home
        for q in(-.055,.055):c=V((-2.15+i*.42+q,-10.62-i*.06,.082));box(I,c+V((0,0,.045)),(.085,.23,.016));[box(I,c+V((0,e,.018)),(.08,.018,.042)) for e in(-.05,.05)]
    # walls of lapped boards on posts, a panel behind them, a low ceiling
    def wall(p,q,z0,z1,holes=(),out_=1):
        p=V(p);q=V(q);d=q-p;L=d.length;d/=L;n=V((d.y,-d.x,0))*out_;rz=Matrix.Rotation(math.atan2(d.y,d.x),4,'Z');z=z0
        while z<z1:
            h=min(.178,z1-z);xs=[0,L]
            for a,b,c0_,c1_ in holes:
                if z+h>c0_+.02 and z<c1_-.02:xs+=[a,b]
            xs.sort();
            for a,b in zip(xs[::2],xs[1::2]):
                if b-a>.03:box(I,p+d*((a+b)/2)+n*.012+V((0,0,z+h/2)),(b-a,.017,h+.018),rz@Matrix.Rotation(-.035*out_,4,'X'));box(I,p+d*((a+b)/2)-n*.016+V((0,0,z+h/2)),(b-a,.016,h),rz)
            z+=h
        for a,b,c0_,c1_ in holes:
            for e in(a,b):box(I,p+d*e+V((0,0,(c0_+c1_)/2)),(.06,.10,c1_-c0_+.10),rz)
            for e in((c0_,) if c0_>.4 else ())+(c1_,):box(I,p+d*((a+b)/2)+V((0,0,e)),(b-a+.12,.11,.055),rz)
        return p,d,n,rz
    def shoji(w_,a,b,z0,z1,cols,rows): # paper behind a lattice, lit from within
        p,d,n,rz=w_;c=p+d*((a+b)/2)
        for q,m_ in((n*.012,1),):
            e=[c+d*s*(b-a)/2+V((0,0,z))+q*0 for s,z in((-1,z0),(1,z0),(1,z1),(-1,z1))];Pw.add(e,[(0,1,2,3)],[[(0,0),(1,0),(1,1),(0,1)]])
        for i in range(cols+1):t=a+(b-a)*i/cols;[box(I,p+d*t+n*s*.014+V((0,0,(z0+z1)/2)),(.034 if i in(0,cols//2,cols) else .013,.016,z1-z0),rz) for s in(-1,1)]
        for i in range(rows+1):t=z0+(z1-z0)*i/rows;[box(I,c+n*s*.014+V((0,0,t)),(b-a,.016,.034 if i in(0,rows) else .013),rz) for s in(-1,1)]
    HT=2.62;we=wall((3.3,-6.62,0),(3.3,YD,0),.02,HT,[(1.5,3.3,1.088,1.978)],-1);shoji(we,1.5,3.3,1.088,1.978,8,3);wall((-3.3,-6.62,0),(-3.3,YD,0),.02,HT,(),1)
    ws=wall((-3.3,YD,0),(3.3,YD,0),.02,HT,[(.90,2.0,.02,2.14),(3.9,5.7,1.088,1.978)],1);shoji(ws,3.9,5.7,1.088,1.978,8,3)
    for x in(-3.3,3.3):
        for y in(-6.62,-8.9,YD):box(I,V((x,y,HT/2)),(.13,.13,HT+.1))
    for x in(-1.0,.35):box(I,V((x,YD,HT/2)),(.12,.13,HT))
    for i in range(24):box(I,V((0,-6.72-i*.187,2.44)),(6.5,.183,.014)) # ceiling
    for y in(-7.6,-8.9,-10.2):box(I,V((0,y,2.385)),(6.5,.07,.09))
    # the outer door, slid back on its rail
    dr=(V((-1.27+.02,YD-.055,0)),V((1,0,0)),V((0,-1,0)),Matrix.Identity(4));shoji(dr,.02,1.06,.62,2.06,6,6);box(I,V((-1.27+.56,YD-.055,.34)),(1.04,.024,.52));box(I,V((-1.3,YD-.055,2.12)),(2.5,.05,.05))
    # gable above both ends, and the roof, its ridge square to the bath roof
    pt=.50;zr=HT+.12+3.9*pt
    for y in(-6.60,YD-.02):
        for i in range(13):
            z=HT+i*.155;h_=(zr-z-.16)/pt
            if h_>.1:box(I,V((0,y,z+.075)),(2*min(h_,3.4),.02,.165),Matrix.Rotation(.0,4,'X'))
    for y in np.arange(-6.3,-12.0,-.62):
        for s in(-1,1):box(I,V((s*1.95,y,zr-.17-1.95*pt)),(4.36,.06,.085),Matrix.Rotation(s*math.atan(pt),4,'Y'))
    box(I,V((0,-9.0,zr-.12)),(.14,6.3,.18));H=Mesh();H2=Mesh()
    for s in(-1,1):
        for c in range(12):
            t=c/12*3.85+.02;y=-6.15
            while y>-12.05:
                wy=min(R.uniform(.28,.5),y+12.1);z=lambda q:zr-q*pt;t1=min(t+.46,4.05);e=R.uniform(0,.03);k=R.uniform(-.004,.01)
                vs=[(s*t,y,z(t)+.012),(s*t,y-wy,z(t)+.012),(s*(t1+e),y-wy,z(t1+e)+.045+k),(s*(t1+e*.6),y,z(t1+e)+.045)];vs+=[(a_,b_,c_-.018) for a_,b_,c_ in vs];fs=[(0,1,2,3),(7,6,5,4),(3,2,6,7),(0,3,7,4),(2,1,5,6)];u_=R.random()
                if s>0:fs=[f[::-1] for f in fs]
                H.add(vs,fs,[[(u_+vs[i][1],abs(vs[i][0])/2+u_) for i in f] for f in fs],R.uniform(.6,1.15));y-=wy
            tube(H2,[(s*(t1-.07),-6.1,z(t1-.07)+.062),(s*(t1-.07),-12.1,z(t1-.07)+.062)],.013,6,.6)
    tube(H2,[(0,-6.05,zr+.07),(0,-12.15,zr+.07)],.06,12,.55);hroof=H.make('hsroof',bark,False);H2.make('hsroofbamboo',boo)
    # noren: short split curtains with the hot water sign, one at each way in
    def noren(cx,y,z1,w_,h_,face):
        n_=2;tube(B,[(cx-w_/2-.10,y,z1+.01),(cx+w_/2+.10,y,z1+.01)],.013,8,.8);pw=w_/n_
        for i in range(n_):
            vs=[];uv=[];nx_,nz_=10,8;x0=cx-w_/2+i*pw+.006
            for a in range(nz_+1):
                for b in range(nx_+1):u=b/nx_;v=a/nz_;vs.append((x0+u*(pw-.012),y+face*(.012*math.sin(u*9+i*2)*v+.018*v*v*math.sin(i*3+1)),z1-v*h_))
            fs=[(a*(nx_+1)+b,a*(nx_+1)+b+1,(a+1)*(nx_+1)+b+1,(a+1)*(nx_+1)+b) for a in range(nz_) for b in range(nx_)];N_.add(vs,fs,[[(0,0)]*4]*len(fs))
        for path,wd in(([(-.62,.55),(-.66,.1),(-.58,-.35),(-.40,.05),(-.05,.42),(.38,.45),(.68,.15),(.60,-.25),(.25,-.48),(-.08,-.42)],.10),([(.12,.85),(.16,.3),(.14,-.3),(-.05,-.75),(-.30,-.95)],.11)): # the letter yu
            q=[];P_=[V((a,b,0)) for a,b in path]
            for i in range(len(P_)-1):
                a,b,c,d=P_[max(i-1,0)],P_[i],P_[i+1],P_[min(i+2,len(P_)-1)]
                for k in range(6):t=k/6;q.append(((b*2)+(c-a)*t+(a*2-b*5+c*4-d)*t*t+(b*3-a-c*3+d)*t**3)*.5)
            q.append(P_[-1]);S_=h_*.40;vs=[]
            for i,c in enumerate(q):
                e=(q[min(i+1,len(q)-1)]-q[max(i-1,0)]).normalized();m_=V((-e.y,e.x,0));t=i/(len(q)-1);w2=wd*(.55+.6*math.sin(min(1,t*1.25)*2.4))
                for s in(-1,1):r=c+m_*s*w2;vs.append((r.x*S_,wd*.03,z1-h_*.5+r.y*S_))
            fs=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(q)-1)];
            for e in(-1,1):C.add([(cx-e*a,y+e*(.030+.22*(b-.0029)),c) for a,b,c in vs],fs if e>0 else [f[::-1] for f in fs],[[(0,0)]*4]*len(fs)) # it reads the right way from both sides
    noren(0,-6.45,2.38,1.16,.36,1);noren(-1.85,YD-.12,2.30,1.0,.34,-1)
    # shelves of baskets along one wall, some already full
    for z in(.32,.80,1.28,1.72):box(I,V((-3.02,-8.75,z)),(.44,2.96,.024))
    for i in range(7):box(I,V((-3.02,-7.28-i*.49,1.02)),(.44,.022,1.42))
    def basket(c,w_,d_,h_):
        for r in range(int(h_/.022)):
            z=.011+r*.022;k_=1+.10*z/h_;loop=[c+V((math.copysign(abs(math.cos(t))**.5,math.cos(t))*d_/2*k_,math.copysign(abs(math.sin(t))**.5,math.sin(t))*w_/2*k_+.004*math.sin(t*24+r*PI),z)) for t in np.linspace(0,2*PI,33)];tube(B,loop,.0115,5,R.uniform(.55,.8),caps=False)
        B.add([c+V((sx*d_*.47,sy*w_*.47,.012)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],[[(0,0),(1,0),(1,1),(0,1)]],.6)
    for i in range(6):
        for j,z in enumerate((.332,.812,1.292)):
            c=V((-3.02,-7.525-i*.49,z));basket(c,.38,.34,.17)
            if (i*5+j*3)%4==0:
                for l in range(4):box(N_ if (i+j)%2 else C,c+V((0,0,.045+l*.034)),(.25,.30,.030),Matrix.Rotation(R.uniform(-.1,.1),4,'Z'))
    # mats, a bench, a washstand, a stove with a kettle for the cold
    for i in range(2):box(T_,V((.25+i*.94,-8.95,DECK+.012)),(.91,1.82,.024),None,1);[box(N_,V((.25+i*.94+s*.445,-8.95,DECK+.0135)),(.03,1.82,.025)) for s in(-1,1)]
    box(I,V((.72,-10.15,DECK+.40)),(1.7,.36,.045));[box(I,V((.72+s*.62,-10.15,DECK+.19)),(.045,.30,.38)) for s in(-1,1)];box(I,V((.72,-10.15,DECK+.16)),(1.2,.05,.05))
    box(C,V((.35,-10.15,DECK+.437)),(.30,.22,.028));box(N_,V((.36,-10.15,DECK+.463)),(.28,.20,.022))
    box(I,V((3.0,-8.2,DECK+.62)),(.46,1.5,.045));[box(I,V((3.0,-8.2+s*.70,DECK+.30)),(.42,.045,.60)) for s in(-1,1)]
    lathe(K,[(0,DECK+.665),(.13,DECK+.665),(.19,DECK+.72),(.205,DECK+.765),(.19,DECK+.765),(.17,DECK+.72),(.11,DECK+.685),(0,DECK+.68)][::-1],28,Matrix.Translation((2.99,-8.45,0)),1.2);box(C,V((2.98,-7.8,DECK+.66)),(.22,.30,.03))
    for i in range(5):box(I,V((3.215,-7.05-i*.0-.0+(-9.9 if 0 else 0)-i*.13,1.72)),(.05,.018,.018))
    c=V((2.62,-10.45,DECK));box(K,c+V((0,0,.012)),(.95,.95,.03),None,.7,k=2);lathe(Ir,[(0,.13),(.20,.13),(.235,.20),(.245,.42),(.215,.58),(.17,.64),(.235,.655),(.235,.675),(0,.68)][::-1],24,Matrix.Translation(c))
    for a in(0,2.09,4.19):tube(Ir,[c+V((math.cos(a)*.17,math.sin(a)*.17,.17)),c+V((math.cos(a)*.24,math.sin(a)*.24,.02))],.018,6)
    tube(Ir,[c+V((.10,-.1,.67)),c+V((.10,-.1,2.25))],.055,14);lathe(Ir,[(0,.69),(.085,.69),(.105,.74),(.095,.80),(.05,.835),(.045,.845),(.012,.85),(.014,.87),(0,.875)][::-1],18,Matrix.Translation(c+V((-.05,.06,0))));tube(Ir,[c+V((-.14,.06,.76)),c+V((-.20,.06,.83))],.012,6);tube(Ir,[c+V((-.05+.09*math.cos(t),.06,.80+.14*math.sin(t))) for t in np.linspace(.2,PI-.2,9)],.006,5)
    Fl=Mesh();q=c+V((-.247,.0,.33));Fl.add([q+V((0,s*.07,z)) for s,z in((-1,-.035),(1,-.035),(1,.035),(-1,.035))],[(0,1,2,3)],[[(0,0)]*4]);Fl.make('flamestove',mat('ember',base=(1,.5,.2),r0=1,emit=(1,.30,.06,14)),False)
    def glow_(c,e,col,r,nm):q=bpy.data.lights.new(nm,'POINT');q.energy=e;q.color=col;q.shadow_soft_size=r;l=bpy.data.objects.new(nm,q);l.location=c;bpy.context.collection.objects.link(l)
    glow_(c+V((-.40,0,.33)),5,(1,.36,.10),.06,'zstove')
    c=V((.7,-8.9,2.02));box(Pl,c,(.30,.30,.24),None,1);[box(I,c+V((sx*.155,sy*.155,0)),(.018,.018,.28)) for sx in(-1,1) for sy in(-1,1)];[box(I,c+V((0,0,z)),(.33,.33,.012)) for z in(-.13,.13)];tube(I,[c+V((0,0,.13)),c+V((0,0,.40))],.006,6);glow_(c-V((0,0,.18)),42,(1,.62,.32),.12,'zroom')
    # ground of the yard: trodden snow, still holding the prints of whoever came before you
    way=[V((a,b,0)) for a,b in WAY];cp=[]
    for i in range(len(way)-1):
        a,b,c_,d=way[max(i-1,0)],way[i],way[i+1],way[min(i+2,len(way)-1)]
        for k in range(40):t=k/40;cp.append(((b*2)+(c_-a)*t+(a*2-b*5+c_*4-d)*t*t+(b*3-a-c_*3+d)*t**3)*.5)
    cp.append(way[-1]);Ln=[0]
    for a,b in zip(cp,cp[1:]):Ln.append(Ln[-1]+(b-a).length)
    def along(s):
        i=min(len(cp)-2,max(0,int(np.searchsorted(Ln,s))-1));t=(s-Ln[i])/(Ln[i+1]-Ln[i]);p=cp[i].lerp(cp[i+1],t);d=(cp[i+1]-cp[i]).normalized();return p,d
    pr=[];s=.25;sd_=1
    while s<Ln[-1]-.2:pr.append((s+R.uniform(-.03,.03),sd_*.10+R.uniform(-.02,.02)+.17,1));pr.append((s+.3+R.uniform(-.05,.05),-sd_*.10-.20+R.uniform(-.03,.03),-1));sd_*=-1;s+=.37
    ns=int(Ln[-1]/.035);nw=35;vs=[];Pz=np.array([(a,b) for a,b,_ in pr])
    for i in range(ns+1):
        s=Ln[-1]*i/ns;p,d=along(s);m_=V((-d.y,d.x,0))
        for j in range(nw+1):
            l=(j/nw-.5)*1.36;q=p+m_*l;dd=((Pz[:,0]-s)/.135)**2+((Pz[:,1]-l)/.055)**2;dent=float(np.maximum(0,1-dd).max())**.4 if dd.min()<1 else 0;edge_=sm(.44,.68,abs(l))
            vs.append((q.x,q.y,ground(q.x,q.y)+.115+.02*fbm(q.x,q.y,2.6,3,8)+.012*fbm(q.x,q.y,11,2,3)-.05*dent+.015*math.exp(-(dd.min()-1.25)**2*7)+edge_*.05-.055*sm(.35,0,s)-(.10 if j in(0,nw) else 0)))
    fs=[(i*(nw+1)+j,(i+1)*(nw+1)+j,(i+1)*(nw+1)+j+1,i*(nw+1)+j+1) for i in range(ns) for j in range(nw)];M=Mesh();M.add(vs,fs,[[(vs[k][0],vs[k][1]) for k in f] for f in fs]);M.make('snow_path',sn,True,angle=180)
    PERCH['way']=[[round(p.x,3),round(p.y,3),round(ground(p.x,p.y)+.115,3)] for p in(along(Ln[-1]*i/30)[0] for i in range(31))]
    LP=[]
    for s,sd_ in((1.0,1),(3.1,-1),(5.3,1),(7.5,-1),(9.3,1)): # low post lanterns
        p,d=along(s);c=p+V((-d.y,d.x,0))*sd_*.98;c.z=ground(c.x,c.y);rz=Matrix.Rotation(math.atan2(d.y,d.x),4,'Z');box(I,c+V((0,0,.36)),(.10,.10,.84),rz);box(Pl,c+V((0,0,.90)),(.17,.17,.22),rz,1)
        for sx in(-1,1):
            for sy in(-1,1):box(I,c+rz@V((sx*.09,sy*.09,.90)),(.018,.018,.26),rz)
        box(I,c+V((0,0,.78)),(.22,.22,.02),rz);box(G,c+V((0,0,1.045)),(.32,.32,.03),rz);glow_(c+V((0,0,.90)),7.5,(1,.56,.24),.07,'zpath');LP.append(c)
    # the inn: long, low and dark under deep thatch, its paper windows lit
    X0,X1,Y0,Y1=-5.6,6.6,-21.7,-27.6;zg=.18;wl=[]
    for i in range(9):x=X0+(X1-X0)*i/8;box(I,V((x,Y0,1.35)),(.16,.16,2.7));wl.append(x)
    box(I,V(((X0+X1)/2,Y0,.30)),(X1-X0,.18,.2));box(I,V(((X0+X1)/2,Y0,2.28)),(X1-X0,.12,.13));box(I,V(((X0+X1)/2,Y0,2.72)),(X1-X0+.5,.2,.2));fr=(V((0,Y0,0)),V((1,0,0)),V((0,-1,0)) if 0 else V((0,1,0)),Matrix.Identity(4))
    for i in range(8):
        a,b=wl[i]+.08,wl[i+1]-.08;box(G,V(((a+b)/2,Y0,2.50)),(b-a,.05,.34))
        if i==4:shoji(fr,a+.02,b-.02,.55,2.2,8,7);box(I,V(((a+b)/2,Y0,.46)),(b-a,.05,.2))
        elif i in(0,7):box(G,V(((a+b)/2,Y0,1.65)),(b-a,.05,1.2));[box(I,V((a+(b-a)*(k+.5)/9,Y0+.02,.72)),((b-a)/9-.006,.03,.76)) for k in range(9)]
        else:shoji(fr,a+.02,b-.02,1.02,2.2,10,4);[box(I,V((a+(b-a)*(k+.5)/9,Y0+.02,.68)),((b-a)/9-.006,.03,.68)) for k in range(9)]
    for x in(X0,X1):box(G,V((x,(Y0+Y1)/2,1.7)),(.06,Y0-Y1,2.0));box(I,V((x,(Y0+Y1)/2,.65)),(.09,Y0-Y1,.9))
    box(I,V((.55,Y0+.55,.30)),(1.9,.9,.12)) # doorstep
    for x in(-.22,1.35):c=V((x,Y0+.42,1.92));tube(Pl,[c+V((0,0,z)) for z in(-.22,-.17,-.06,.06,.17,.22)],[.06,.105,.13,.13,.105,.06],14);tube(I,[c+V((0,0,.22)),c+V((0,0,.62))],.006,5);glow_(c+V((0,.24,-.05)),9,(1,.50,.20),.12,'zpath')
    ex,ey=1.15,1.15;xm=(X0+X1)/2;ym=(Y0+Y1)/2;Th=Mesh();rows=14;pr_=[];ze=2.55;zt_=6.9 # thatch, hipped, cut thick at the eave
    for i in range(rows+1):
        t=i/rows;sag=math.sin(t*PI)*-.16;hx=(X1-X0)/2+ex-t*3.4;hy=(Y0-Y1)/2+ey-t*((Y0-Y1)/2+ey-.12);pr_.append((hx,hy,ze+.45+(zt_-ze-.45)*t+sag))
    ring=[((X1-X0)/2+ex-.55,(Y0-Y1)/2+ey-.55,ze+.12),((X1-X0)/2+ex-.10,(Y0-Y1)/2+ey-.10,ze)]+[((X1-X0)/2+ex,(Y0-Y1)/2+ey,ze+.12)]+pr_;nq=120;vs=[];uvs=[]
    for hx,hy,z in ring:
        for j in range(nq):
            t=j/nq*4;k=int(t);f=t-k;a,b=[(-1,-1),(1,-1),(1,1),(-1,1)][k],[(1,-1),(1,1),(-1,1),(-1,-1)][k];x=(a[0]+(b[0]-a[0])*f)*hx;y=(a[1]+(b[1]-a[1])*f)*hy;vs.append((xm+x,ym+y,z+.05*fbm(x,y+z,1.3,3,2)))
    fs=[(i*nq+j,i*nq+(j+1)%nq,(i+1)*nq+(j+1)%nq,(i+1)*nq+j) for i in range(len(ring)-1) for j in range(nq)];Th.add(vs,fs,[[(vs[k][0]*.9+vs[k][1]*.9,vs[k][2]*.8) for k in f] for f in fs])
    tube(Th,[(xm-(X1-X0)/2+2.0,ym,zt_+.05),(xm+(X1-X0)/2-2.0,ym,zt_+.05)],.26,12,.8,(.6,.6));inn=Th.make('hsthatch',mat('thatch','japanese_cedar_bark',1,(.72,.62,.48),1,1.6,.6),True,angle=50)
    box(Dk,V((xm,Y1,1.4)),(X1-X0,.05,2.8),None,1);Dk.make('hsinnback',post,False)
    F.make('hsfloor',hino,True,.002,1);I.make('hswood',post,True);B.make('hsbamboo',boo,True);N_.make('hsindigo',ind,True);C.make('hscloth',cloth,True);T_.make('hsmats',tat,False);G.make('hsplaster',plas,False);K.make('hsstone',gran,True);Ir.make('hsiron',iron,True);Pw.make('glowpaperwin',win,False);Pl.make('glowpaperlamp',paper,False)
    bpy.context.view_layer.update();settle('snow_hsroof',[hroof],sn,.07,.46,.30,.3,mask=lambda x,y,z:y<-7.0 or z>3.2,lump=.2);settle('snow_inn',[inn],sn,.11,.55,.45,.35,mask=lambda x,y,z:z>3.0,lump=.2)
    M=Mesh()
    for c in LP:box(M,c+V((0,0,1.09)),(.29,.29,.075),None,1)
    o=M.make('snow_lamps',sn,True,.03,3);R.setstate(keep_)

    # snow settles on everything open to the sky
    bpy.context.view_layer.update();cov,_=tree_of([roof])
    warm=lambda x,y,z:z>.24+.10*fbm(x,y,2.,3,4) and edge(x,y)>-.32
    groups={}
    for o in rocks:groups.setdefault('rim' if o.name.startswith(('rim','wedge','spout')) else 'big',[]).append(o)
    settle('snow_rim',groups['rim'],sn,.02,.19,.17,.70,warm,cov);settle('snow_big',groups['big'],sn,.028,.36,.30,.62,warm,cov)
    settle('snow_step',ST,sn,.02,.05,.08,.75,lambda x,y,z:fbm(x,y,3.,3,1)>.12,cov)
    settle('snow_spout',[OUT['spoutbox'],OUT['spoutpipe']],sn,.014,.085,.075,.6,lambda x,y,z:z>1.0);settle('snow_spout2',[OUT['spoutpipetaru']],sn,.01,.04,.04,.45,lambda x,y,z:x>5.86);settle('snow_base',[stand],sn,.02,.055,.08,.7,None,cov)
    for i,l in enumerate(lans):settle(f'snow_lan{i}',[l],sn,.011,.085,.085,.5)
    settle('snow_roof',[roof],sn,.06,.44,.30,.3,lump=.2);settle('snow_fence',[fen[0]],sn,.018,.05,.036,.25)

    # trees: scanned firs, snow on the upper side of every twig
    firs=lib('fir_sapling_medium',lambda n:n in[f'fir_sapling_medium_{c}_LOD{k}' for c in'abc' for k in(1,2)]);firs.sort(key=lambda o:(o.name[-1],o.name))
    for m in {x for o in firs for x in o.data.materials}:
        t=m.node_tree;p=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED']
        if not p:continue
        p=p[0];l=p.inputs['Base Color'].links;g_=t.nodes.new('ShaderNodeNewGeometry');sx=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(g_.outputs['Normal'],sx.inputs[0]);ab=t.nodes.new('ShaderNodeMath');ab.operation='ABSOLUTE';t.links.new(sx.outputs[2],ab.inputs[0])
        nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=3.2;nz.inputs['Detail'].default_value=6;t.links.new(g_.outputs['Position'],nz.inputs['Vector']);ad=t.nodes.new('ShaderNodeMath');ad.operation='MULTIPLY';t.links.new(ab.outputs[0],ad.inputs[0]);t.links.new(nz.outputs[0],ad.inputs[1])
        r_=t.nodes.new('ShaderNodeMapRange');r_.inputs[1].default_value=.16;r_.inputs[2].default_value=.30;t.links.new(ad.outputs[0],r_.inputs[0]);x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[7].default_value=(.80,.85,.92,1);t.links.new(r_.outputs[0],x.inputs[0])
        if l:t.links.new(l[0].from_socket,x.inputs[6])
        t.links.new(x.outputs[2],p.inputs['Base Color'])
    spots=[(-7.9,6.4,1.0),(-4.6,8.3,1.15),(-1.7,8.0,.8),(.9,9.6,1.25),(3.9,8.4,1.0),(6.9,6.2,1.1),(-6.2,5.9,.45),(5.9,5.0,.5),(-3.3,6.3,.4),(2.4,7.0,.5),(8.8,2.6,.9),(-9.3,2.2,1.05)]
    for i in range(170):
        y=R.uniform(9,33);x=R.uniform(-25,25)
        if all((x-a_)**2+(y-b_)**2>2.2 for a_,b_,_ in spots):spots.append((x,y,R.uniform(.9,1.7)))
    for i,(x,y,s) in enumerate([(-6.6,-13.6,1.1),(-8.6,-17.6,1.3),(5.4,-13.4,1.15),(7.6,-17.2,1.3),(-4.6,-17.6,.6),(3.9,-17.9,.55),(-10.5,-10.5,1.2),(9.6,-10.8,1.2),(-9.2,-22.5,1.25),(10.4,-22.3,1.3)]): # the woods on the way to the inn
        f=firs[i%3+3];o=bpy.data.objects.new(f'firs_{i:02}',f.data);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y)-.05);o.scale=(s*.8,s*.8,s*1.15);o.rotation_euler=(0,0,i*2.4);OUT[o.name]=o
    keep_=R.getstate();R.seed(31)
    for i in range(150):
        y=R.uniform(-52,-30);x=R.uniform(-34,34);s=FARTREE*R.uniform(1.0,1.8);f=firs[i%3+3];o=bpy.data.objects.new(f'firf_{i:03}',f.data);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y)-.05);o.scale=(s*.8,s*.8,s*1.15);o.rotation_euler=(0,0,i*1.7);OUT[o.name]=o
    for i in range(60):
        s_=R.choice((-1,1));x=s_*R.uniform(12.5,27);y=R.uniform(-30,-8);s=FARTREE*R.uniform(1.0,1.7);f=firs[i%3+3];o=bpy.data.objects.new(f'firf_{i+150:03}',f.data);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y)-.05);o.scale=(s*.8,s*.8,s*1.15);o.rotation_euler=(0,0,i*1.7);OUT[o.name]=o
    for i in range(420): # the wood goes on and on behind
        y=R.uniform(13,46);x=R.uniform(-34,34);s=FARTREE*R.uniform(.7,1.7);f=firs[i%3+3];o=bpy.data.objects.new(f'firf_{i+300:03}',f.data);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y)-.05);o.scale=(s*.8,s*.8,s*1.15);o.rotation_euler=(0,0,i*1.7);OUT[o.name]=o
    R.setstate(keep_)
    for i,(x,y,s) in enumerate(spots):
        if y>13.2:s*=FARTREE
        f=firs[i%3+(3 if y>9.4 else 0)];o=bpy.data.objects.new(f'fir_{i:02}',f.data);bpy.context.collection.objects.link(o);o.location=(x,y,ground(x,y)-.05);o.scale=(s*.8,s*.8,s*1.15);o.rotation_euler=(0,0,R.uniform(0,6.28));OUT[o.name]=o
    # a bare maple leaning over the water, with snow lying along each limb
    M=Mesh();Sx=Mesh()
    def limb(p,d,r,l,depth):
        n=max(3,int(l/.14));pts=[p];rs=[r];c=p.copy()
        for i in range(n):
            d=(d+V((R.uniform(-.2,.2),R.uniform(-.2,.2),R.uniform(-.10,.17)))*(.55+.12*depth)).normalized();c=c+d*(l/n);pts.append(c.copy());rs.append(r*(1-.42*(i+1)/n))
        tube(M,pts,rs,max(5,12-depth*2),1.,(.8,.5 if depth<2 else .2))
        if depth<2 and 'low' not in PERCH:PERCH[f'maple{sum(k_.startswith("maple") for k_ in PERCH)}']=[[q.x,q.y,q.z+r_] for q,r_ in zip(pts,rs)]
        for i in range(n):
            q=pts[i+1]-pts[i]
            if abs(q.normalized().z)<.78:
                w=max(.006,rs[i]*.8);a_=pts[i]+V((0,0,rs[i]*.75));b=pts[i+1]+V((0,0,rs[i+1]*.75));tube(Sx,[a_-q*.02,(a_+b)/2+V((0,0,w*.35)),b+q*.02],[w*.75,w,w*.75],6)
        if depth<5:
            for k_ in range(2 if depth else 3) :
                i=R.randrange(max(1,n//3),n+1) if k_ else n;ax=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,.45))).normalized();limb(pts[i],(d+ax*R.uniform(.55,1.0)+V((0,0,.12))).normalized(),rs[i]*R.uniform(.55,.78),l*R.uniform(.6,.82),depth+1)
            if depth>1:
                for k_ in range(2):
                    i=R.randrange(1,n+1);ax=V((R.gauss(0,1),R.gauss(0,1),R.gauss(.2,.5))).normalized();limb(pts[i],ax,rs[i]*.4,l*.5,max(depth+1,4))
    limb(V((3.95,4.3,ground(3.95,4.3)-.1)),V((-.42,-.34,.95)),.125,1.55,0)
    br=mat('treebark','chinese_cedar_bark',1.6,(.92,.86,.80),1,2.6,.45,noisec=.5);M.make('maple',br,True,angle=180);Sx.make('snow_maple',sn,True,angle=180)
    # an old beech behind the boulders, with limbs stout enough to carry a monkey
    keep_=R.getstate();R.seed(5);M=Mesh();Sx=Mesh();g0=ground(.35,6.6)
    def bough(pts,r0,r1,key=None,twigs=3):
        p=[V(q) for q in pts];s=[];n=7
        for i in range(len(p)-1): # a smooth curve through the points
            a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
            for k_ in range(n):t=k_/n;s.append(((b*2)+(c-a)*t+(a*2-b*5+c*4-d)*t*t+(b*3-a-c*3+d)*t**3)*.5+V((R.uniform(-.008,.008),R.uniform(-.008,.008),R.uniform(-.006,.006))))
        s.append(p[-1]);N_=len(s)-1;rs=[r0+(r1-r0)*(i/N_)**.8 for i in range(N_+1)];tube(M,s,rs,12,1.,(.8,.4))
        if key:PERCH[key]=[[q.x,q.y,q.z+r] for q,r in zip(s,rs)]
        for i in range(N_):
            q=s[i+1]-s[i]
            if abs(q.normalized().z)<.7 and key is None:tube(Sx,[s[i]+V((0,0,rs[i]*.75))-q*.02,(s[i]+s[i+1])/2+V((0,0,rs[i]*1.0)),s[i+1]+V((0,0,rs[i+1]*.75))+q*.02],[rs[i]*.6,rs[i]*.8,rs[i+1]*.6],6)
        for k_ in range(twigs):i=int(N_*(.45+.5*(k_+1)/twigs));dr=(s[i]-s[i-1]).normalized();limb(s[i],(dr+V((R.uniform(-.7,.7),R.uniform(-.7,.7),R.uniform(.1,.8)))).normalized(),rs[i]*.55,R.uniform(.55,.95),2)
        return s
    bough([(.35,6.6,g0-.15),(.31,6.58,g0+.5),(.38,6.55,g0+1.25),(.30,6.62,g0+2.1),(.42,6.75,g0+3.0),(.36,6.8,g0+4.1)],.20,.085,None,3);PERCH['trunk']=[[.33,6.38,g0+.05],[.32,6.385,g0+.5],[.38,6.37,g0+1.05]]
    bough([(.37,6.56,g0+1.18),(.75,6.30,g0+1.42),(1.30,6.02,g0+1.52),(1.95,5.66,g0+1.60)],.085,.043,'low',3)
    bough([(.32,6.60,g0+1.85),(-.15,6.28,g0+2.12),(-.70,5.98,g0+2.16),(-1.25,5.80,g0+2.28)],.080,.036,'left',4)
    bough([(.36,6.68,g0+2.45),(.85,6.62,g0+2.86),(1.5,6.45,g0+3.06),(2.2,6.38,g0+3.30)],.070,.028,None,4)
    M.make('maplebeech',br,True,angle=180);Sx.make('snow_maple2',sn,True,angle=180);R.setstate(keep_)

    wild(sn,br,rocks)
    # water: milky with fine sulphur, so light goes a hand's depth into it and comes back pale blue
    M=Mesh();n=96;vs=[(0,.15,0)];
    for k_ in range(1,25):
        for j in range(n):p=pool(j/n*2*PI);q=V((0,.15,0)).lerp(p,k_/24*1.09);vs.append((q.x,q.y,0))
    fs=[(0,1+j,1+(j+1)%n) for j in range(n)]+[(1+(k_-1)*n+j,1+k_*n+j,1+k_*n+(j+1)%n,1+(k_-1)*n+(j+1)%n) for k_ in range(1,24) for j in range(n)]
    M.add(vs,fs,[[(vs[k_][0],vs[k_][1]) for k_ in f] for f in fs]);wm=mat('water',base=(.36,.58,.62),r0=.04);p=wm.node_tree.nodes['Principled BSDF'];p.inputs['IOR'].default_value=1.33
    N=wm.node_tree.nodes;K=wm.node_tree.links;g_=N.new('ShaderNodeNewGeometry');z_=N.new('ShaderNodeTexNoise');z_.inputs['Scale'].default_value=5;z_.inputs['Detail'].default_value=3;K.new(g_.outputs['Position'],z_.inputs['Vector']);b=N.new('ShaderNodeBump');b.inputs['Distance'].default_value=.012;b.inputs['Strength'].default_value=.35;K.new(z_.outputs[0],b.inputs['Height']);K.new(b.outputs[0],p.inputs['Normal'])
    M.make('water',wm,True,angle=180)

    # sky: a winter morning under thin high cloud. Most of the light comes from all over; a low, veiled sun comes over the left shoulder of whoever looks at the bath
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;N=w.node_tree.nodes;K=w.node_tree.links;c=N.new('ShaderNodeTexCoord');s=N.new('ShaderNodeSeparateXYZ');K.new(c.outputs['Generated'],s.inputs[0]);r=N.new('ShaderNodeValToRGB');K.new(s.outputs[2],r.inputs[0])
    e=r.color_ramp.elements;e[0].position=0;e[0].color=(.80,.82,.84,1);e[1].position=1;e[1].color=(.50,.60,.76,1)
    for q_,cl in((.10,(.82,.84,.86,1)),(.30,(.72,.77,.84,1)),(.6,(.58,.67,.80,1))):x=e.new(q_);x.color=cl
    mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.6,1.6,5.5);K.new(c.outputs['Generated'],mp.inputs[0]);z=N.new('ShaderNodeTexNoise');z.inputs['Detail'].default_value=8;z.inputs['Roughness'].default_value=.58;z.inputs['Distortion'].default_value=.6;K.new(mp.outputs[0],z.inputs['Vector'])
    q=N.new('ShaderNodeMapRange');q.inputs[1].default_value=.30;q.inputs[2].default_value=.72;q.inputs[3].default_value=.80;q.inputs[4].default_value=1.16;K.new(z.outputs[0],q.inputs[0]);x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;K.new(r.outputs[0],x.inputs[6]);K.new(q.outputs[0],x.inputs[7])
    K.new(x.outputs[2],N['Background'].inputs[0]);N['Background'].inputs[1].default_value=.42
    q=bpy.data.lights.new('sun','SUN');q.energy=1.5;q.color=(1,.91,.78);q.angle=.09;l=bpy.data.objects.new('sun',q);l.rotation_euler=(math.radians(47),0,math.radians(-64));bpy.context.collection.objects.link(l)
    for o in bpy.data.objects: # by day the lamps are only a glow, except under the roof of the changing house
        if o.type=='LIGHT' and o.data.type=='POINT':o.data.energy*=.8 if -11.4<o.matrix_world.translation.y<-6.6 else .30
    footing()
    return OUT

def land(): # how high the snow and stone of the far bank stand, for the monkey's feet
    names=[n for n in OUT if n.startswith(('ground','bed','snowground','rim','wedge','boulder','base','seat','snow_rim','snow_big','snow_base','deck','step','snow_step'))];T,_=tree_of([OUT[n] for n in names]);x0,y0,st,nx,ny=-7.,-6.92,.08,176,244;H=np.zeros((ny,nx))
    for j in range(ny):
        for i in range(nx):h=T.ray_cast(V((x0+i*st,y0+j*st,9)),V((0,0,-1)));H[j,i]=h[0].z if h[0] else ground(x0+i*st,y0+j*st)
    import base64;return dict(x0=x0,y0=y0,step=st,nx=nx,ny=ny,h=base64.b64encode(np.round((H+1)*4000).clip(0,65535).astype('<u2').tobytes()).decode(),limbs={k:[[round(c,3) for c in p] for p in v] for k,v in PERCH.items()})
