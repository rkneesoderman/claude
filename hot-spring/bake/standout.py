"""Saves the best of the modelled things as models of their own: python standout.py <folder> [name...]
Each gets a .blend (pictures packed inside), a .glb, its textures and a preview rendered here. Edit SETS to add one."""
import bpy,sys,os,math,json,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import scene
from mathutils import Vector as V
SETS={'Snow_Viewing_Stone_Lantern':(['lantern138','snow_lan0'],['flame139'],'Yukimi-doro, the low wide-hatted garden lantern, with a cap of settled snow'),
 'Cedar_Soaking_Tub':(['taru','hoopstaru','spoutpipetaru','spouttrestletaru','spoutropetaru','snow_spout2'],[],'Coopered wooden bath with copper hoops, fed by a hollowed log on a trestle'),
 'Hot_Spring_Source_Box':(['spoutbox','spoutpipe','spout','spouttrestle','spoutrope','snow_spout'],[],'Plank box over the source, with the trough that carries the water, rope lashings and snow'),
 'Snow_Laden_Beech':(['maplebeech','snow_maple2','hsroots'],[],'Old bare beech with snow lying along every limb, roots gripping the bank')}
OUTD=sys.argv[1];want=sys.argv[2:] or list(SETS);O=scene.build();sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';C=sc.cycles;vl=bpy.context.view_layer;SZ=2048
def sel(l):
    bpy.ops.object.select_all(action='DESELECT')
    for x in l:x.select_set(True)
    vl.objects.active=l[0]
made={}
for n in want:
    src,fl,about=SETS[n];l=[]
    for k in src+fl:o=O[k].copy();o.data=O[k].data.copy();bpy.context.collection.objects.link(o);l.append(o)
    if 'hsroots' in src: # only the roots of this tree
        import bmesh;o=l[src.index('hsroots')];b=bmesh.new();b.from_mesh(o.data);bmesh.ops.delete(b,geom=[v for v in b.verts if (v.co.x-.35)**2+(v.co.y-6.6)**2>3],context='VERTS');b.to_mesh(o.data);b.free()
    sel(l);bpy.ops.object.convert(target='MESH');body=l[:len(src)];fire=l[len(src):];sel(body)
    if len(body)>1:bpy.ops.object.join()
    o=vl.objects.active;o.name=n;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);made[n]=(o,fire,about)
for k,o in list(O.items()):bpy.data.objects.remove(o)
for o in list(bpy.data.objects):
    if o.type=='LIGHT' and o.data.type=='POINT':bpy.data.objects.remove(o)
for m in bpy.data.materials: # colour of metal is read as plain colour
    if m.node_tree:
        for q in m.node_tree.nodes:
            if q.type=='BSDF_PRINCIPLED':q.inputs['Metallic'].default_value=0
def tex(o,kind,cs,d,fn):
    im=bpy.data.images.new(fn,SZ,SZ,alpha=False);im.colorspace_settings.name=cs
    for m in o.data.materials:
        t=m.node_tree;q=t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage');q.name='BAKE';q.image=im
        for w in t.nodes:w.select=False
        q.select=True;t.nodes.active=q
    sel([o]);C.samples=4 if kind!='DIFFUSE' else 1;kw=dict(pass_filter={'COLOR'}) if kind=='DIFFUSE' else {}
    bpy.ops.object.bake(type=kind,margin=8,use_clear=True,**kw);im.filepath_raw=f'{d}/textures/{fn}.png';im.file_format='PNG';im.save();return im
for n,(o,fire,about) in made.items():
    for q in made.values():
        for x in(q[0],*q[1]):x.hide_render=q[0] is not o
    d=f'{OUTD}/{n}';os.makedirs(d+'/textures',exist_ok=True);c=[o.matrix_world@v.co for v in o.data.vertices];lo=V([min(p[i] for p in c) for i in range(3)]);hi=V([max(p[i] for p in c) for i in range(3)])
    l=o.data.uv_layers.new(name='bake');o.data.uv_layers.active=l;sel([o]);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(64),island_margin=.0015);bpy.ops.object.mode_set(mode='OBJECT')
    o.data.uv_layers.active=o.data.uv_layers['bake'];I=[tex(o,k,cs,d,f'{n}_{s}') for k,cs,s in(('DIFFUSE','sRGB','color'),('ROUGHNESS','Non-Color','roughness'),('NORMAL','Non-Color','normal'))]
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF']
    for im,s in zip(I,('Base Color','Roughness','Normal')):
        q=t.nodes.new('ShaderNodeTexImage');q.image=im;out=q.outputs[0]
        if s=='Normal':w=t.nodes.new('ShaderNodeNormalMap');t.links.new(out,w.inputs['Color']);out=w.outputs[0]
        t.links.new(out,p.inputs[s])
    o.data.materials.clear();o.data.materials.append(m);o.data.polygons.foreach_set('material_index',np.zeros(len(o.data.polygons),'i'))
    for u in[u.name for u in o.data.uv_layers if u.name!='bake']:o.data.uv_layers.remove(o.data.uv_layers[u])
    for a in[a.name for a in o.data.attributes if a.name in('tint','kind')]:o.data.attributes.remove(o.data.attributes[a])
    mid=V(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    for x in(o,*fire): # stands on the origin
        x.data.transform(x.matrix_world);x.matrix_world.identity();x.data.transform(__import__('mathutils').Matrix.Translation(-mid))
    sel([o,*fire]);bpy.ops.export_scene.gltf(filepath=f'{d}/{n}.glb',use_selection=True,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=92)
    for im in I:im.pack()
    bpy.data.libraries.write(f'{d}/{n}.blend',{o,*fire},compress=True)
    # its picture, out in the same winter light
    s=hi-lo;bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,.012 if s.z<3 else .5));g=vl.objects.active;w=bpy.data.materials.new('floor');w.use_nodes=True;w.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.8,.83,.87,1);w.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.9;g.data.materials.append(w);cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);bpy.context.collection.objects.link(co);sc.camera=co;cam.lens=55
    r=s.length;co.location=(r*.72,-r*1.72,s.z*.55+r*.42);co.rotation_euler=(V((0,0,s.z*.46))-co.location).to_track_quat('-Z','Y').to_euler();C.samples=40;C.use_denoising=True;sc.render.resolution_x=1200;sc.render.resolution_y=900;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=1.1
    sc.render.filepath=f'{d}/{n}_preview.png';bpy.ops.render.render(write_still=True);bpy.data.objects.remove(g);bpy.data.objects.remove(co)
    open(f'{d}/about.json','w').write(json.dumps(dict(name=n,about=about,metres=[round(v,2) for v in s],faces=len(o.data.polygons),texture=f'{SZ}x{SZ} colour, roughness, normal'),indent=1));print('made',n,len(o.data.polygons),flush=True)
