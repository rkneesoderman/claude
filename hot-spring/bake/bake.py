"""Lights the scene offline and packs it for the browser: python bake.py outdir atlas_size samples"""
import bpy,sys,os,time,math,struct,gzip,json,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import scene
from mathutils import Vector as V
OUTD,SZ,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);os.makedirs(OUTD,exist_ok=True);T0=time.time();DRAFT=SZ<4096
def log(*a):print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
O=scene.build();sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';C=sc.cycles;C.max_bounces=5;C.sample_clamp_indirect=4;C.transparent_max_bounces=10;sc.render.use_persistent_data=False;vl=bpy.context.view_layer
log('built');NEAR=13.2;json.dump(scene.land(),open(f'{OUTD}/land.json','w'));json.dump(scene.walkable(),open(f'{OUTD}/walk.json','w'));log('walkable')
def sel(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    vl.objects.active=o[0]
far=[o for n,o in O.items() if n.startswith('fir') and (o.location.y>NEAR or n.startswith('firf'))];firs=[o for n,o in O.items() if n.startswith('fir') and o.location.y<=NEAR and not n.startswith('firf')];glow=[O['andonpaper']]+[o for n,o in O.items() if n.startswith(('flame','gapfill','flow','glowpaper'))];water=O['water'];water.hide_render=True # light reaches the floor of the bath; the page tints it by how much water lies in between
stat=[o for o in O.values() if o not in far and o not in firs and o not in glow and o is not water]

# ---- lighter meshes. The scans keep their own uv, so their normal maps still carry the fine detail into the bake ----
KEEP={'bedstone':420,'wedge':800,'rim':2000,'boulder':2600,'step':900,'seat':1500,'spoutstone':1500,'base':2200}
dg=bpy.context.evaluated_depsgraph_get()
for o in stat:
    k=o.name.split('_')[0]
    if k in KEEP:m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,KEEP[k]/len(o.data.polygons))
    if o.name in('snow_big','snow_rim','snow_roof','ground','snowground','snow_hsroof','snow_inn','snowyard','snow_path'):m=o.modifiers.new('d','DECIMATE');m.ratio=.42 if 'ground' not in o.name else .6
    if o.name=='fence':pass
sel(*stat);bpy.ops.object.convert(target='MESH');vl.update()
for n in('ground','snowground'): # the far slope belongs to the painted-in distance
    o=O[n];import bmesh;b=bmesh.new();b.from_mesh(o.data)
    if n=='ground':bmesh.ops.delete(b,geom=[f for f in b.faces if not(abs(f.calc_center_median().x)<6.6 and -7.4<f.calc_center_median().y<4.8)],context='FACES')
    b.to_mesh(o.data);b.free()
log('light meshes',sum(len(o.data.polygons) for o in stat))

# ---- second uv: one place in an atlas for every visible bit of surface ----
def kind(o):
    n=o.name
    if n.startswith('snow'):return 1
    if n=='bed':return 6
    if n.startswith('bedstone'):return 2
    if n.startswith('hs'):return 0
    if n.startswith('icicles'):return 5
    if n.startswith(('rim','wedge','boulder','step','seat','spoutstone','base','lantern','ground')):return 2
    if n.startswith('hoops'):return 4
    if n.startswith(('fence','ropes','roofbamboo','maple','towels','spoutpipetaru')):return 0
    return 3
def dens(o): # detail per metre
    n=o.name
    for k,d in (('bedstone',.7),('bed',.85),('hssasa',1.1),('hsgrass',.7),('hsroots',.8),('snow_clods',.5),('snowyard',.28),('snow_path',.9),('snow_hsroof',.16),('snow_inn',.12),('snow_lamps',.4),('hsthatch',.22),('hsroof',.3),('hsfloor',.8),('hswood',.42),('hsinnback',.05),('hsbamboo',.5),('hscloth',.9),('hsindigo',.8),('hsmats',.6),('hsplaster',.22),('hsstone',.7),('hsiron',.8),('ground',.55),('snowground',.32),('snow_big',.45),('snow_roof',.18),('roof',.32),('snow_maple',.35),('maple',.7),('ropes',.6),('fenceposts',.5),('fence',.62),('icicles',.5),('shelter',.55),('snow_fence',.35),('snow',.7),('boulder',.75),('lantern',1.8),('oke',2.2),('taru',1.25),('towels',1.4),('hoops',1.2),('andon',1.4),('spout',1.2),('wedge',.9),('rim',1.),('deck',1.),('step',1.),('seat',1.),('base',1.)):
        if n.startswith(k):return d
    return 1.
A=[o for o in stat if o.name.startswith(('bed','rim','wedge','spout','step','seat','base','lantern','oke','taru','hoops','towels','andon','snow_spout','snow_rim','snow_step','snow_lan','boulder','snow_big'))];C_=[o for o in stat if o.name.startswith(('hs','snowyard','snow_path','snow_hsroof','snow_inn','snow_lamps'))];B=[o for o in stat if o not in A and o not in C_]
def area(me,uvn):
    n=len(me.loops);u=np.empty(n*2,'f');me.uv_layers[uvn].data.foreach_get('uv',u);u=u.reshape(-1,2);me.calc_loop_triangles();lt=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('loops',lt);q=u[lt.reshape(-1,3)];d1=q[:,1]-q[:,0];d2=q[:,2]-q[:,0];return np.abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]).sum()/2
def unwrap(o):
    me=o.data;n=o.name;l=me.uv_layers.new(name='bake') if 'bake' not in me.uv_layers else me.uv_layers['bake'];me.uv_layers.active=l
    if (n=='bed' or n.startswith(('snow','ground'))) and not n.startswith('snow_maple'):
        w=np.empty(len(me.loops),'i');me.loops.foreach_get('vertex_index',w);co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);co=co.reshape(-1,3);l.data.foreach_set('uv',co[w][:,:2].ravel())
    elif n.startswith(('bedstone','rim','wedge','boulder','step','seat','spoutstone','base')):
        u=np.empty(len(me.loops)*2,'f');me.uv_layers['UVMap'].data.foreach_get('uv',u);l.data.foreach_set('uv',u)
    else:
        sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=0,correct_aspect=False,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
    l=me.uv_layers['bake'];sc_=o.matrix_world.to_scale();wa=sum(p.area for p in me.polygons)*sc_.x*sc_.y;k=math.sqrt(wa/max(area(me,'bake'),1e-9))*dens(o)
    u=np.empty(len(me.loops)*2,'f');l.data.foreach_get('uv',u);l.data.foreach_set('uv',u*k)
AT=[]
for nm,grp in(('a',A),('b',B),('c',C_)):
    for o in grp:
        unwrap(o);g=o.data.attributes.new('kind','FLOAT','POINT');g.data.foreach_set('value',np.full(len(o.data.vertices),kind(o),'f'))
    sel(*grp);bpy.ops.object.join();o=vl.objects.active;o.name='atlas_'+nm;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o.data.uv_layers.active=o.data.uv_layers['bake'];bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=1.6/4096,shape_method='AABB' if nm!='a' else 'CONVEX');bpy.ops.object.mode_set(mode='OBJECT');AT.append((nm,o));log('packed',nm,len(o.data.polygons),'faces, filled %.0f%%'%(100*area(o.data,'bake')))

# ---- bake ----
def dn(col,alb,nor):
    import ctypes,glob
    for f in glob.glob(sys.prefix+'/lib/libtbb.so.12*')[:1]:ctypes.CDLL(f,mode=ctypes.RTLD_GLOBAL)
    import oidn
    h,w=col.shape[:2];d=oidn.NewDevice();oidn.CommitDevice(d);f=oidn.NewFilter(d,'RT');r=np.zeros_like(col,order='C');col=np.ascontiguousarray(col,'f')
    keep=[]
    for n,a in(('color',col),('albedo',alb),('normal',nor),('output',r)):
        if a is None:continue
        a=a if n=='output' else np.ascontiguousarray(a,'f');keep.append(a);oidn.SetSharedFilterImage(f,n,a,oidn.FORMAT_FLOAT3,w,h)
    lb=ctypes.CDLL(sorted(glob.glob(os.path.dirname(oidn.__file__)+'/lib.linux.x64/libOpenImageDenoise.so*'))[-1]);fn=getattr(lb,'oidnSetFilterBool',None) or lb.oidnSetFilter1b;fn.argtypes=[ctypes.c_void_p,ctypes.c_char_p,ctypes.c_bool];fn.restype=None;fn(f,b'hdr',True)
    oidn.CommitFilter(f);oidn.ExecuteFilter(f);oidn.ReleaseFilter(f);oidn.ReleaseDevice(d);return r
def bake(o,size,kind_,spp,filt,uv='bake',margin=6):
    im=bpy.data.images.new('t',size,size,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color'
    for m in o.data.materials:
        t=m.node_tree;n=t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage');n.name='BAKE';n.image=im
        for q in t.nodes:q.select=False
        n.select=True;t.nodes.active=n
    o.data.uv_layers.active=o.data.uv_layers[uv];o.data.uv_layers[uv].active_render=False;C.samples=spp;C.use_adaptive_sampling=False;C.use_denoising=False;sel(o)
    kw=dict(type=kind_,margin=margin,margin_type='EXTEND',use_clear=True)
    if kind_=='DIFFUSE':kw['pass_filter']=filt
    bpy.ops.object.bake(**kw);a=np.empty(size*size*4,'f');im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(size,size,4)[:,:,:3].copy()
from PIL import Image
RF=f'{OUTD}/../range.json';RNG=json.load(open(RF)) if os.environ.get('REUSE') else {}
def save(a,n,q=88):
    r=float(np.percentile(a[a.max(2)>0],99.7));a=np.cbrt(np.clip(a/r,0,1));rs=np.random.default_rng(1).random(a.shape[:2])[:,:,None]-.5
    Image.fromarray(np.clip(a*255+.5+rs*.6,0,255).astype('u1')[::-1]).save(f'{OUTD}/{n}.webp',quality=q,method=5);RNG[n]=r;json.dump(RNG,open(RF,'w'));log('saved',n,round(r,3),os.path.getsize(f'{OUTD}/{n}.webp')//1024,'KB')
def heal(l,al):
    # snow tucked under a neighbour bakes black, and that black would bleed into the visible edge: carry the nearest lit snow in
    from scipy import ndimage as nd
    m=l.mean(2);snow=al.min(2)>.6;bad=snow&(m<.3*np.median(m[snow&(m>.004)]));i=nd.distance_transform_edt(~(snow&~bad),return_distances=False,return_indices=True)
    q=l[i[0],i[1]];q=np.dstack([nd.gaussian_filter(q[:,:,k],3) for k in range(3)]);w=nd.gaussian_filter(bad.astype('f'),1.2)[:,:,None]*snow[:,:,None];log('healed %.1f%% of the snow'%(100*bad.sum()/max(snow.sum(),1)));return l*(1-w)+q*w
for nm,o in AT:
    # REUSE=ab carries on from the light of the last bake. Packing is not repeatable, so the layout is kept beside it
    uf_=f'{OUTD}/../{nm}_uv.npy';lay=o.data.uv_layers['bake'].data;u_=np.empty(len(lay)*2,'f')
    if nm in os.environ.get('REUSE',''):
        if os.path.exists(uf_):
            q=np.load(uf_);assert len(q)==len(u_),'the model changed: run the full bake';lay.foreach_set('uv',q)
        lit,alb=[np.load(f'{OUTD}/../{nm}_{k}.npy').astype('f') for k in('lit','alb')];save(np.maximum(heal(lit,alb),0)*alb,'atlas-'+nm);continue
    lay.foreach_get('uv',u_);np.save(uf_,u_)
    alb=bake(o,SZ,'DIFFUSE',1,{'COLOR'});log('colour',nm);lit=bake(o,SZ,'DIFFUSE',SPP,{'DIRECT','INDIRECT'});log('light',nm)
    try:lit=dn(lit,alb.copy(),None);log('denoised')
    except Exception as e:log('no denoise',e)
    np.save(f'{OUTD}/../{nm}_alb.npy',alb.astype('f2'));np.save(f'{OUTD}/../{nm}_lit.npy',lit.astype('f2'));save(np.maximum(heal(lit,alb),0)*alb,'atlas-'+nm)

# ---- geometry out ----
def f16(x):return np.asarray(x,'<f4').tobytes()
def pack(o,name,uvn='bake',kinds=True,light=None):
    me=o.data;uvn=uvn if uvn in me.uv_layers else me.uv_layers[0].name;me.calc_loop_triangles();n=len(me.loops);vi=np.empty(n,'i');me.loops.foreach_get('vertex_index',vi);co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    mw=np.array(o.matrix_world);P=(co@mw[:3,:3].T+mw[:3,3])[vi];nr=np.empty(n*3,'f');me.corner_normals.foreach_get('vector',nr);N=nr.reshape(-1,3)@np.linalg.inv(mw[:3,:3]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    u=np.empty(n*2,'f');me.uv_layers[uvn].data.foreach_get('uv',u);u=u.reshape(-1,2);k=np.zeros(n,'f')
    if kinds:q=np.empty(len(me.vertices),'f');me.attributes['kind'].data.foreach_get('value',q);k=q[vi]
    lt=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('loops',lt)
    lo=P.min(0);hi=P.max(0);p=np.round((P-lo)/np.maximum(hi-lo,1e-6)*65535).astype('<u2');uf=u-np.floor(u.min(0)) if uvn!='bake' else u;us=max(1.,uf.max())
    d=np.zeros(n,dtype=[('p','<u2',3),('k','u1'),('x','u1'),('u','<u2',2),('n','i1',3),('z','i1'),('c','u1',4)]);d['p']=p;d['k']=np.round(k);d['u']=np.round(np.clip(uf/us,0,1)*65535);d['n']=np.round(N*127)
    if light is not None:d['c'][:,:3]=light[vi]
    v,inv=np.unique(d,return_inverse=True);ix=inv.ravel()[lt].astype('<u4');import base64;open(f'{OUTD}/{name}.json','w').write(json.dumps(base64.b64encode(gzip.compress(v.tobytes()+ix.tobytes(),9)).decode()));META[name]=dict(v=len(v),i=len(ix),lo=lo.tolist(),hi=hi.tolist(),us=float(us));log('mesh',name,len(v),'verts',len(ix)//3,'tris',os.path.getsize(f'{OUTD}/{name}.json')//1024,'KB')
META={}
for nm,o in AT:pack(o,'mesh-'+nm)
# near firs: light per vertex, colour from the scan
for o in firs:
    o.data=o.data.copy()
    while len(o.data.color_attributes):o.data.color_attributes.remove(o.data.color_attributes[0])
    c=o.data.color_attributes.new('lit','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=c
C.samples=max(3,SPP//2);sel(*firs);bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS')
LS=[]
for o in firs:q=np.empty(len(o.data.vertices)*4,'f');o.data.color_attributes['lit'].data.foreach_get('color',q);LS.append(q.reshape(-1,4)[:,:3])
r=float(np.percentile(np.concatenate(LS),99.5));RNG['fir']=r;log('fir light',r)
log('fir materials',[m.name for m in firs[0].data.materials],[u.name for u in firs[0].data.uv_layers])
for o in firs:
    g=o.data.attributes.get('kind') or o.data.attributes.new('kind','FLOAT','POINT');q=np.zeros(len(o.data.vertices),'f')
    mi=np.empty(len(o.data.polygons),'i');o.data.polygons.foreach_get('material_index',mi);lv=np.empty(len(o.data.loops),'i');o.data.loops.foreach_get('vertex_index',lv);pi=np.repeat(np.arange(len(mi)),[p.loop_total for p in o.data.polygons]);q[lv]=[10+[j for j,s in enumerate(('twigs','dead','branches')) if s in o.data.materials[k].name][0] for k in mi[pi]];g.data.foreach_set('value',q)
sel(*firs);bpy.ops.object.join();F=vl.objects.active;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);q=np.empty(len(F.data.vertices)*4,'f');F.data.color_attributes['lit'].data.foreach_get('color',q);pack(F,'mesh-fir','UVMap',True,np.round(np.sqrt(np.clip(q.reshape(-1,4)[:,:3]/r,0,1))*255))
# things that shine by themselves, and the colours of the scanned firs
for o in glow:g=o.data.attributes.new('kind','FLOAT','POINT');g.data.foreach_set('value',np.full(len(o.data.vertices),25 if 'glowpaper' in o.name else 20 if 'paper' in o.name else 22 if 'gap' in o.name else 24 if 'flowtub' in o.name else 23 if 'flow' in o.name else 21,'f'))
sel(*glow);bpy.ops.object.join();GL_=vl.objects.active;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);pack(GL_,'mesh-glow','UVMap')
glow=[GL_]
def firtex():
    import glob
    d=scene.A+'/fir_sapling_medium/textures/';sheet=Image.new('RGBA',(1024,3072))
    for i,k in enumerate(('twigs','branches_dead','branches')):
        g=lambda w:next(iter(sorted(f for f in glob.glob(d+'*') if f'medium_{k}_{w}' in f)),None);im=Image.open(g('diff') or d+'fir_sapling_medium_branches_diff_2k.png').convert('RGB').resize((1024,1024),3);a=g('alpha');im.putalpha(Image.open(a).convert('L').resize((1024,1024),3) if a else 255);sheet.paste(im,(0,1024*i))
    sheet.save(f'{OUTD}/fir.webp',quality=86,method=5,exact=False)
firtex()
LIGHTS=[dict(p=list(o.matrix_world.translation),e=o.data.energy,c=list(o.data.color)) for o in bpy.data.objects if o.type=='LIGHT' and o.data.type=='POINT']
# water: light arriving on its surface
for f in water.data.uv_layers['UVMap'].data:f.uv=(f.uv[0]/10+.5,f.uv[1]/10+.5)
water.hide_render=False;C.samples=SPP;lw=bake(water,256,'DIFFUSE',SPP*2,{'DIRECT','INDIRECT'},'UVMap',16);
from scipy import ndimage as nd
k_=(lw.max(2)>0).astype('f');lw=np.dstack([nd.gaussian_filter(lw[:,:,i],2.2)/np.maximum(nd.gaussian_filter(k_,2.2),.02) for i in range(3)]);save(lw,'waterlight',94)
pack(water,'mesh-water','UVMap',False)

# ---- the distance, and the surroundings as the water and wet stone see them ----
cam=bpy.data.cameras.new('p');co=bpy.data.objects.new('p',cam);bpy.context.collection.objects.link(co);sc.camera=co;cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR';co.rotation_euler=(math.pi/2,0,0);C.use_denoising=True;C.use_adaptive_sampling=True;C.adaptive_threshold=.06;C.denoiser='OPENIMAGEDENOISE'
def air(a,p): # aerial perspective: each pixel's distance, found by asking the scene along a coarse grid of directions, fades it into the colour of the air
    from scipy import ndimage as nd
    h,w=a.shape[:2];gw,gh=768,384;D=np.full((gh,gw),400.,'f');dg=bpy.context.evaluated_depsgraph_get()
    for j in range(gh):
        b=((j+.5)/gh-.5)*math.pi
        if b<-.9:continue
        for i in range(gw):
            t=((i+.5)/gw-.5)*2*math.pi;ok,loc,*_=sc.ray_cast(dg,V(p),V((math.sin(t)*math.cos(b),math.cos(t)*math.cos(b),math.sin(b))))
            if ok:D[j,i]=(loc-V(p)).length
    lum=a.mean(2);d=nd.zoom(nd.median_filter(D,3),(h/gh,w/gw),order=1);sky=D>=399;s_=nd.zoom(sky.astype('f'),(h/gh,w/gw),order=1)
    tone=np.array((.335,.350,.368),'f');f=(1-np.exp(-np.maximum(d-9,0)/95))*(1-s_);log('air');return a*(1-f[:,:,None])+tone*f[:,:,None]
def pano(n,p,w,h,spp,q=88):
    if os.environ.get('REUSE') and os.path.exists(f'{OUTD}/{n}.webp') and n in RNG:return # kept from the last bake
    co.location=p;sc.render.resolution_x=w;sc.render.resolution_y=h;C.samples=spp;sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_depth='16';sc.render.filepath=f'{OUTD}/../{n}.exr';bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(sc.render.filepath);im.colorspace_settings.name='Non-Color';a=np.empty(w*h*4,'f');im.pixels.foreach_get(a);a=a.reshape(h,w,4)[:,:,:3].copy();a=air(a,p) if n=='far' else a;save(a,n,q)
scene.ridges();cam.clip_end=3000
pano('env',(0,.3,.5),1024,512,SPP*2)
for o in [AT[0][1],F,water,GL_]:o.visible_camera=False
AT[2][1].hide_render=True;gone=AT[1][1]
# keep only the far slope and far firs in this one
gone.hide_render=True;M=scene.Mesh();xs=np.linspace(-75,75,90);ys=np.linspace(-60,60,110);P=[(x,y,scene.ground(x,y)+.3) for x in xs for y in ys];Fq=[(i*110+j,(i+1)*110+j,(i+1)*110+j+1,i*110+j+1) for i in range(89) for j in range(109)];M.add(P,Fq,[[(0,0)]*4 for _ in Fq]);sl=M.make('farslope',bpy.data.materials['snow'],True,angle=180)
for o in [q for _,q in AT]+[F,water,GL_]:o.hide_viewport=True
vl.update()
pano('far',(0,-1.5,1.6),4096 if DRAFT else 6144,2048 if DRAFT else 3072,max(12,SPP//2),90)
json.dump(dict(range=RNG,mesh=META,lights=LIGHTS),open(f'{OUTD}/scene.json','w'));log('done',sum(os.path.getsize(f'{OUTD}/{f}') for f in os.listdir(OUTD))/1e6,'MB')
