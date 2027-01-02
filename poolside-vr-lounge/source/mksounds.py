"""Recorded sounds for the lounge. Short ones go in rooms/sounds.json, loops in rooms/ambience.json. See SOUNDS.md for who made them."""
import subprocess,base64,json,os
S='/tmp/snd/';M='/tmp/mood/public/sounds/';B='/tmp/blk/data/resources/sounds/';I=S+'ironloon_peninsular-reveries/public/';O=S+'OpenTTD_OpenSFX/src/wav/osfx_';K=S+'iwenzhou_kenney/';U=S+'Calinou_kenney-interface-sounds/addons/kenney_interface_sounds/';T=S+'nbrosowsky_tonejs-instruments/samples/';Q=S+'KenneyNL_Starter-Kit-'
import glob
idx={os.path.basename(f):f for f in glob.glob(K+'**/*.ogg',recursive=True)}
k=lambda n:idx[n+'.ogg']
# name: (file, start, length, gain)
ONE={'splash':[(I+'mission-orbit/audio/splashdown-light.ogg',0,1.6),(I+'chompers/audio/chomp-splash.ogg',0,1.2)],'plop':[(I+'chompers/audio/miss-plop.ogg',0,1)],'drip':[(M+'nature/droplets.mp3',t,.7) for t in(1.,4.,7.5,11.)],
'bounce':[(k('cloth1'),0,.5),(k('cloth3'),0,.5)],'thud':[(Q+'3D-Platformer/sounds/land.ogg',0,.7)],'stone':[(k('chipLay1'),0,.4),(k('chipLay2'),0,.4)],'glass':[(U+f'glass_00{i}.wav',0,.8) for i in(1,2,4)],'metal':[(k('metalPot1'),0,.8),(k('metalPot2'),0,.8)],
'pick':[(k('cloth2'),0,.4)],'swish':[(I+'spot-on/audio/pick-up-whoosh.ogg',0,.7)],'pop':[(O+'47.wav',0,.5),(I+'chompers/audio/collect-pop.ogg',0,.5)],'bubble':[(O+'46.wav',0,.8)],'squeak':[(k('creak1'),0,.5)],'click':[(U+'click_002.wav',0,.3)],'tap':[(U+'select_002.wav',0,.3)],'ok':[(U+'confirmation_001.wav',0,1)],'no':[(U+'error_004.wav',0,.8)],'tick':[(U+'tick_002.wav',0,.2)],'scratch':[(k('cardSlide1'),0,.35),(k('cardSlide4'),0,.35)],
'win':[(k('jingles_STEEL03'),0,3),(k('jingles_STEEL10'),0,3)],'lose':[(k('jingles_STEEL04'),0,3)],'card':[(k('cardPlace1'),0,.5),(k('cardPlace3'),0,.5)],'slide':[(k('cardSlide3'),0,.5),(k('cardSlide6'),0,.5)],'wood':[(k('bookPlace1'),0,.5),(k('bookPlace2'),0,.5)],'take':[(k('chipsCollide1'),0,.6)],'stack':[(k('chipsStack1'),0,.5),(k('chipsStack3'),0,.5)],'putt':[(k('chop'),0,.35)],'cup':[(k('diceThrow1'),0,.9)],'brick':[(U+'glass_005.wav',0,.5),(U+'glass_006.wav',0,.5)],'paddle':[(U+'drop_002.wav',0,.4)],'flap':[(k('cloth4'),0,.35)],'coin':[(k('handleCoins2'),0,.8)],'skid':[(Q+'Racing/audio/skid.ogg',0,1.3)],'crash':[(O+'15.wav',0,1.6)],'rev':[(O+'25.wav',0,3.)],
'latch':[(k('metalLatch'),0,.5)],'fizz':[(I+'train-sounds/audio/air-brake-hiss.ogg',0,1.)],'air':[(I+'train-sounds/audio/air-brake-hiss.ogg',0,2.2)],'gulp':[(O+'51.wav',0,.7)],'canput':[(k('metalClick'),0,.4)],
'dchime':[(I+'train-sounds/audio/passenger-door-chime.ogg',0,3)],'doors':[(k('doorClose_2'),0,1.)],'horn':[(O+'10.wav',0,4)],'fasthorn':[(I+'train-sounds/audio/highspeed-horn.ogg',0,3)],'bushorn':[(O+'35.wav',0,1.4)],'pass':[(I+'train-sounds/audio/highspeed-passby.ogg',0,6)],'xing':[(O+'14.wav',0,4)],'clank':[(I+'train-sounds/audio/coupler-clank.ogg',0,1.6)],'touch':[(O+'23.wav',0,2)],'whoosh':[(O+'71.wav',0,3)],'bird':[(O+'66.wav',0,2),(O+'72.wav',0,2)],'rumble':[(k('doorClose_4'),0,1.2)],
'xylo':[(T+'xylophone/C6.wav',0,1.6)],'harp':[(T+'harp/C5.wav',0,4)],'harpl':[(T+'harp/C3.wav',0,5)],'flame':[(k('cloth2'),0,.5)]}
LOOP={'pool':(M+'nature/droplets.mp3',8,16,.9),'stream':(B+'stream.ogg',5,14,.8),'under':(M+'places/underwater.mp3',5,16,1),'hum':(I+'train-sounds/audio/electric-hum.ogg',0,4,1),'birds':(B+'birds.ogg',10,22,1),'wind':(B+'wind.ogg',10,16,1),'trees':(M+'nature/wind-in-trees.mp3',5,16,1),'night':(B+'summer-night.ogg',5,14,1),'fan':(M+'things/ceiling-fan.mp3',5,12,1),'subway':(M+'places/subway-station.mp3',10,24,1),'airport':(M+'places/airport.mp3',10,26,1),'plane':(M+'transport/airplane.mp3',10,18,1),'train':(M+'transport/inside-a-train.mp3',10,24,1),'road':(M+'urban/highway.mp3',10,18,1),'diesel':(I+'train-sounds/audio/diesel-idle.ogg',0,6,1),'motor':(I+'train-sounds/audio/electric-hum.ogg',0,4,1),'rainroof':(M+'rain/rain-on-car-roof.mp3',6,16,1),'rain':(B+'rain.ogg',6,16,1),'wiper':(M+'things/windshield-wipers.mp3',4,8.,1),'sea':(B+'waves.ogg',5,24,1),'shop':(M+'places/supermarket.mp3',10,24,1),'quiet':(M+'places/library.mp3',10,20,1)}
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout or 0)
def enc(f,a,d,loop,kb):
    L=dur(f);d=min(d,L-a);o='/tmp/o.ogg'
    if loop:
        # the end is faded into the start, so it goes round without a seam
        import numpy as np
        p=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(d),'-i',f,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float);n=int(min(1.5,d/5)*48000);u=np.linspace(0,np.pi/2,n);h=p[:n].copy();p=p[n:].copy();p[-n:]=p[-n:]*np.cos(u)+h*np.sin(u);p*=.085/max(1e-5,np.sqrt((p**2).mean()));p=np.tanh(p*1.1)/1.1
        r=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','48000','-ac','1','-i','-','-c:a','libopus','-b:a',f'{kb}k',o],input=p.astype(np.float32).tobytes(),capture_output=True);return base64.b64encode(open(o,'rb').read()).decode()
    fl=f"[0:a]aformat=channel_layouts=mono:sample_rates=48000,atrim={a}:{a+d},asetpts=N/SR/TB,{'' if d<.3 else 'silenceremove=start_periods=1:start_threshold=-48dB,'}afade=t=out:st={max(0.02,d-0.12):.3f}:d=0.12{'' if d<.3 else ',dynaudnorm=p=0.7:m=8:g=3'}[z]"
    r=subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-filter_complex',fl,'-map','[z]','-c:a','libopus','-b:a',f'{kb}k',o],capture_output=True,text=True)
    if r.returncode: print('FAIL',f,r.stderr[:300]);return None
    return base64.b64encode(open(o,'rb').read()).decode()
out='/home/claude/claude/poolside-vr-lounge/rooms/'
one={n:[e for e in(enc(f,a,d,False,48) for f,a,d in L) if e] for n,L in ONE.items()};loops={n:enc(f,a,d,True,56) for n,(f,a,d,g) in LOOP.items()}
json.dump(one,open(out+'sounds.json','w'));json.dump(loops,open(out+'ambience.json','w'))
print({n:sum(map(len,v))//1000 for n,v in one.items()});print({n:len(v or '')//1000 for n,v in loops.items()});print(os.path.getsize(out+'sounds.json')//1024,os.path.getsize(out+'ambience.json')//1024,'KB')
