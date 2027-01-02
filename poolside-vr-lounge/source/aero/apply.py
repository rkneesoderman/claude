import re
P='/home/claude/claude/poolside-vr-lounge/source/main.js';s=open(P).read()
def R(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:100]);s=s.replace(a,b)
def cut(i,op='{',cl='}'):
    """end of the bracket that opens at or after i"""
    j=s.index(op,i);d=0;k=j;st=None
    while True:
        c=s[k]
        if st:
            if c=='\\':k+=1
            elif c==st: st=None
        elif c in '\'"`': st=c
        elif s.startswith('/*',k): k=s.index('*/',k)+1
        elif c==op:d+=1
        elif c==cl:
            d-=1
            if d==0:return k+1
        k+=1
# covers go: the icons replace them
i=s.index(" /* the covers of the games */");j=s.index(" /* chess pieces as shapes",i);s=s[:i]+s[j:]
R("(S[k]||C[k]||S.city)(g)","(S[k]||S.city)(g)");R("return{get,piece,face}})();","return{get,piece}})();")
i=s.index("const IFE=(()=>{");a=s.index(" const F_=(s,w)=>",i);b=s.index(" o.toast=(a,b)=>",a)
s=s[:a]+open('aero.js').read()+s[b:]
i=s.index(" const BG=()=>{const t=th()");j=s.index(" const GM={\n",i);s=s[:i]+s[j:]
# old drawing out of each game
g0=s.index(" const GM={\n");
while True:
    m=re.search(r",\s*draw\(g\)\{",s[g0:s.index(" const ORD=",g0)])
    if not m: break
    i=g0+m.start();e=cut(i);s=s[:i]+s[e:]
i=s.index("  PAL:[['#0c0f2c'",g0);j=s.index("\n",i);s=s[:i]+s[j+1:]
m=re.search(r",\s*car\(x,y,w,c,me\)\{",s[g0:]);i=g0+m.start();e=cut(i);s=s[:i]+s[e:]
R(" const ORD=[",open('games.js').read()+" const ORD=[")
i=s.index(" const pages={\n",g0);e=cut(i);assert s[e]==';';s=s[:i]+open('pages.js').read().rstrip('\n')+s[e+1:]
for a,b in(("hop:{n:'Cloud Hopper',d:'Tap to flap'","hop:{n:'Bubble Hopper',d:'Tap to flap'"),("brick:{n:'Brick Pool'","brick:{n:'Reef Breaker'"),("snake:{n:'Hallway Snake'","snake:{n:'Garden Snake'"),("tiles:{n:'Pool Tiles'","tiles:{n:'Glass Tiles'"),("road:{n:'Night Drive'","road:{n:'Open Road'")): R(a,b)
R("['#d8433a','#3a8fd0','#e8e4d8','#e8a82c','#4a9a6a','#8a5ac0']","['#e02a1c','#1f86e0','#e6f0f4','#ff8a1c','#22a84a','#9a3cd0']")
R("const mv=()=>{let ch=false;","g.mv=1;const pa=g.a.slice();const mv=()=>{let ch=false;");R("if(mv()){g.k();","if(mv()){g.pa=pa;g.pt=performance.now();g.k();")
# messages and the pointer
i=s.index("if(o.tst&&!g){const L=");e=cut(i);s=s[:i]+"if(o.tst&&!g){const L=o.tst[0]+(o.tst[1]?'.  '+o.tst[1]:''),dk=o.page!=='map'&&o.page!=='drv';q.font=F_(27,650);const w=Math.min(960,q.measureText(L).width+110)|0,x=((W-w)/2)|0,y=dk?468:o.page==='map'?H-158:H-70;glass(x,y,w,58,14,'rgba(226,246,255,.72)');ball(x+36,y+29,20);glow(L,x+68,y+31,27,'left',650,w-88)}"+s[e:]
i=s.index("if(o.ptr){q.beginPath();q.arc(o.ptr.x,o.ptr.y,9,0,7);");e=cut(i);s=s[:i]+"if(o.ptr){const{x,y}=o.ptr;q.fillStyle=rg(q,x,y,24,'rgba(255,255,255,1)',[.28,'rgba(190,250,255,.95)'],[.42,'rgba(60,190,255,.45)'],[1,'rgba(60,190,255,0)']);q.fillRect(x-24,y-24,48,48)}"+s[e:]
# real pictures of the places
R("const IFE=(()=>{","/* photographs of the real places, taken from the rides themselves */\nconst PHO={i:null,w:384,h:240,c:6,at:{}};function photos(){if(PHO.on)return;PHO.on=1;const im=new Image();im.onload=()=>{PHO.i=im;IFE.dirty=true};im.onerror=()=>{PHO.on=0};im.src='rooms/places.webp'}\nconst IFE=(()=>{")
open(P,'w').write(s)
