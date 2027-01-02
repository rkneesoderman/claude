"""trees.py <baked folder>: the wood beyond the garden. Every tree is a picture standing at its true place and size, on real ground, so that it
slides past the ones behind it when you move. Only the mountains and the sky stay painted in the distance."""
import bpy,sys,os,time,math,json,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import scene;scene.FARTREE=1.
from mathutils import Vector as V;from scipy import ndimage as nd;from PIL import Image
D=sys.argv[1];T0=time.time();WHAT=os.environ.get('WHAT','ground,cards,far').split(',')
def log(*a):print(f'[{time.time()-T0:4.0f}s]',*a,flush=True)
O=scene.build();sc=bpy.context.scene;sc.render.engine='CYCLES';C=sc.cycles;C.device='CPU';C.max_bounces=4;C.transparent_max_bounces=12;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.use_adaptive_sampling=True;C.adaptive_threshold=.05;vl=bpy.context.view_layer;log('built')
J=json.load(open(D+'/trees.json')) if os.path.exists(D+'/trees.json') else {}
far=[o for n,o in O.items() if n.startswith('fir') and (o.location.y>13.2 or n.startswith('firf'))];near=[o for o in O.values() if o not in far]
def save(a,n,q,alpha=None):
    r=float(np.percentile(a if alpha is None else a[alpha>.5],99.8));c=np.clip(a/r,0,1)**(1/3)*255
    if alpha is not None:c=np.dstack([c,alpha*255])
    Image.fromarray(np.clip(c+.5,0,255).astype('u1')[::-1]).save(f'{D}/{n}.webp',quality=q,method=5,exact=True);J[n]=r;log('saved',n,round(r,3),os.path.getsize(f'{D}/{n}.webp')//1024,'KB')
def shot(w,h,spp,alpha=False):
    sc.render.resolution_x=w;sc.render.resolution_y=h;C.samples=spp;sc.render.film_transparent=alpha;i=sc.render.image_settings;i.file_format='OPEN_EXR';i.color_mode='RGBA';i.color_depth='16';sc.render.filepath=f'{D}/../tmp.exr';bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(sc.render.filepath);im.colorspace_settings.name='Non-Color';a=np.empty(w*h*4,'f');im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(h,w,4)
cam=bpy.data.cameras.new('p');co=bpy.data.objects.new('p',cam);bpy.context.collection.objects.link(co);sc.camera=co;cam.clip_end=3000
# ---- the trees: x, y, z, scale, kind (0-2 firs, 3-6 bare) ----
names=sorted({o.data.name for o in far if 'bare' not in o.name});L=[]
for o in far:
    if 'bare' in o.name:
        if o.name.endswith('b'):L.append([*o.location,o.scale.x*.66,3+int(o.data.name[4])])
    else:L.append([*o.location,o.scale.z/1.15,names.index(o.data.name)])
J['at']=[[round(v,2) for v in t] for t in L];log(len(L),'trees',names)
# ---- the ground they stand on ----
S,_=scene.tree_of([O[n] for n in('snowground','snowyard')]);up=V((0,0,1));st=1.;X=np.arange(-58,59,st);Y=np.arange(-60,61,st);Z=np.zeros((len(Y),len(X)),'f');cov=np.zeros_like(Z,bool)
for j,y in enumerate(Y):
    for i,x in enumerate(X):
        z=scene.ground(x,y);h=S.ray_cast(V((x,y,z+4)),-up)[0];cov[j,i]=h is not None;Z[j,i]=h.z-.10 if h is not None else z+.27
c=cov[:-1,:-1]&cov[1:,:-1]&cov[:-1,1:]&cov[1:,1:];c=nd.binary_erosion(nd.binary_fill_holes(nd.binary_closing(c,iterations=2)),iterations=1);J['ground']=dict(x=float(X[0]),y=float(Y[0]),st=st,nx=len(X),ny=len(Y),z=[int(v) for v in np.round(Z.ravel()*100)],skip=''.join('1' if v else '0' for v in c.ravel()));log('ground',(~c).sum(),'squares')
if 'ground' in WHAT:
    M=scene.Mesh();n=len(X);M.add([(x,y,Z[j,i]) for j,y in enumerate(Y) for i,x in enumerate(X)],[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(len(Y)-1) for i in range(n-1)],[[(0,0)]*4]*((n-1)*(len(Y)-1)));o=M.make('farground',bpy.data.materials['snow'],True,angle=180)
    u=o.data.uv_layers.new(name='top');o.data.uv_layers.active=u
    for p in o.data.loops:v=o.data.vertices[p.vertex_index].co;u.data[p.index].uv=((v.x-X[0])/(X[-1]-X[0]),(v.y-Y[0])/(Y[-1]-Y[0]))
    for q in('snowground','snowyard','ground'):O[q].hide_render=True
    im=bpy.data.images.new('b',1024,1024,float_buffer=True,is_data=True);nt=o.data.materials[0].node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=im;nt.nodes.active=t
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);vl.objects.active=o;C.samples=40;bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT','COLOR'},margin=4,uv_layer='top')
    a=np.empty(1024*1024*4,'f');im.pixels.foreach_get(a);a=a.reshape(1024,1024,4)[:,:,:3];a=np.dstack([nd.gaussian_filter(a[:,:,k],.9) for k in range(3)]);save(a,'farground',84);o.hide_render=True;o.hide_viewport=True
# ---- a picture of each kind of tree, from four sides, in the same light ----
for o in O.values():o.hide_render=True
for l in bpy.data.objects:
    if l.type=='LIGHT' and l.data.type!='SUN':l.hide_render=True
if 'cards' in WHAT:
    W=2048;A=np.zeros((W,W,4),'f');J['cells']=[]
    me=bpy.data.meshes.new('fl');me.from_pydata([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[],[(0,1,2,3)]);me.materials.append(bpy.data.materials['snow']);fl=bpy.data.objects.new('fl',me);bpy.context.collection.objects.link(fl);fl.visible_camera=False
    cam.type='ORTHO';kinds=[[bpy.data.meshes.get(n.replace('LOD2','LOD1')) or bpy.data.meshes[n]] for n in names]+[[bpy.data.meshes[f'tmpb{v}'],bpy.data.meshes[f'tmps{v}']] for v in range(4)]
    for k,ds in enumerate(kinds):
        fir=k<3;obs=[]
        for d in ds:o=bpy.data.objects.new('k',d);bpy.context.collection.objects.link(o);o.scale=(.8,.8,1.15) if fir else (1,1,1);obs.append(o)
        P=np.array([tuple(obs[0].matrix_basis@v.co) for v in ds[0].vertices]);H=float(P[:,2].max())+.1;rr=float(np.percentile(np.hypot(P[:,0],P[:,1]),99.7))+.05
        for r in range(4 if fir else 2):
            for o in obs:o.rotation_euler=(0,0,r*1.571+k*.5)
            w,h=(256,512) if fir else (512,512);ht=max(H,2*rr*h/w);cam.ortho_scale=ht if h>=w else 2*rr;co.location=(0,-60,ht/2);co.rotation_euler=(math.pi/2,0,0);a=shot(w,h,48,True)
            if fir:i=k*4+r;x,y=(i%8)*256,(i//8)*512
            else:i=(k-3)*2+r;x,y=(i%4)*512,1024+(i//4)*512
            A[y:y+h,x:x+w]=a;J['cells'].append([k,x/W,y/W,w/W,h/W,round(ht*w/h/2,3),round(ht,3)]);log('kind',k,'turn',r,'height',round(H,2),'half width',round(rr,2))
        for o in obs:bpy.data.objects.remove(o)
    bpy.data.objects.remove(fl);al=np.clip(A[:,:,3],0,1);c=A[:,:,:3]/np.maximum(al,.02)[:,:,None]*(al>.02)[:,:,None]
    k=al.copy();f=A[:,:,:3].copy() # colour spreads out past the needles, so that smaller copies keep no dark edges
    for s in(1,2,4,8,16):
        k2=nd.gaussian_filter(k,s);f2=np.dstack([nd.gaussian_filter(f[:,:,i],s) for i in range(3)]);m=(al<.06)&(k2>1e-4)&(k<.02);c[m]=(f2/np.maximum(k2,1e-6)[:,:,None])[m];k=np.maximum(k,m*1.);f[m]=c[m]
    save(c,'trees',88,al)
if 'far' in WHAT:
    scene.ridges();cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR';co.rotation_euler=(math.pi/2,0,0);co.location=(0,-1.5,1.6);a=shot(3072,1536,24)[:,:,:3]
    for o in O.values():o.hide_viewport=True
    vl.update();dg=bpy.context.evaluated_depsgraph_get();gw,gh=384,192;E=np.full((gh,gw),400.,'f')
    for j in range(gh):
        for i in range(gw):
            b=((j+.5)/gh-.5)*math.pi;t=((i+.5)/gw-.5)*2*math.pi;ok,loc,*_=sc.ray_cast(dg,co.location,V((math.sin(t)*math.cos(b),math.cos(t)*math.cos(b),math.sin(b))))
            if ok:E[j,i]=(loc-co.location).length
    q=(1536/gh,3072/gw);s=nd.zoom((E>=399).astype('f'),q,order=1);d=nd.zoom(E,q,order=1);f=(1-np.exp(-np.maximum(d-9,0)/95))*(1-s);a=a*(1-f[:,:,None])+np.array((.335,.350,.368),'f')*f[:,:,None];save(a,'far',90)
    Image.open(D+'/far.webp').resize((2048,1024),Image.LANCZOS).save(D+'/lite-far.webp',quality=88,method=5)
# the outline of each picture at ten heights, so that no time goes into the empty air beside a tree
im=np.asarray(Image.open(D+'/trees.webp').convert('RGBA'))[:,:,3]>40;W,LV=im.shape[0],10;J['edge']=[]
for k,x,y,w,h,_,_ in J['cells']:
    a=im[::-1][int(y*W):int((y+h)*W),int(x*W):int((x+w)*W)];n=a.shape[0]
    def ext(i,j):
        c=np.flatnonzero(a[max(0,int(i)):max(1,int(j))].any(0));return (c[0]/a.shape[1]-.006,(c[-1]+1)/a.shape[1]+.006) if len(c) else None
    bands=[ext(n*i/(LV-1)-1,n*(i+1)/(LV-1)+1) for i in range(LV-1)]
    for i in range(LV):
        b=[q for q in bands[max(0,i-1):i+1] if q];J['edge']+=[round(float(max(0,min(q[0] for q in b))),3),round(float(min(1,max(q[1] for q in b))),3)] if b else [.5,.5]
json.dump(J,open(D+'/trees.json','w'),separators=(',',':'));log('done')
