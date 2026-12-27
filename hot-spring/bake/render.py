"""Test photographs: python render.py out.png view samples width"""
import bpy,sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import scene;from mathutils import Vector as V
t=time.time();O=scene.build();print('built',round(time.time()-t,1),'s',sum(len(o.data.polygons) for o in O.values()),'faces')
VIEWS={'tub':((3.0,-5.6,1.75),(5.3,-4.2,.6),28),'tub2':((4.1,-2.6,1.6),(5.35,-4.6,.75),30),'beech':((.4,1.0,1.4),(.9,6.2,2.0),30),'beechfar':((.5,-4.7,1.84),(.9,6.2,1.7),35),'src':((-1.5,.3,1.5),(-4.1,2.0,.75),32),'src2':((-3.3,3.6,1.7),(-4.5,2.1,.9),32),'spout':((-1.6,.4,.9),(-3.7,1.9,.5),35),'tubs':((-.2,-4.3,1.0),(-.85,-3.3,.3),45),'rim':((3.2,.2,.7),(3.6,2.6,.35),35),'fclose':((-4.9,-2.6,1.4),(-6.3,-1.9,1.2),50),'eye':((.4,-4.4,1.72),(-.4,3,1.25),24),'lantern':((-.6,.3,.95),(-2.5,3.1,.6),40),'fence':((-3.6,-2.0,1.5),(-6.3,.4,1.0),28),'deck':((1.9,-5.8,1.6),(-1.2,-2.4,.35),26),'back':((-1.5,3.4,1.9),(.8,-4.5,1.2),24),'top':((0,-14,11),(0,1,0),28)}
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.render.threads_mode='AUTO';out,views,n,w=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]),int(sys.argv[4])
s.cycles.samples=n;s.cycles.use_denoising=True;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=12;s.cycles.sample_clamp_indirect=4;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.05
s.render.resolution_x=w;s.render.resolution_y=int(w*.62);s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=float(os.environ.get('EXP','1.0'));s.render.use_persistent_data=True
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(co);s.camera=co
for v in views:
    p,a,l=VIEWS[v];co.location=p;co.rotation_euler=(V(a)-V(p)).to_track_quat('-Z','Y').to_euler();c.lens=l;t=time.time();s.render.filepath=out.replace('.png',f'_{v}.png');bpy.ops.render.render(write_still=True);print(v,round(time.time()-t,1),'s')
