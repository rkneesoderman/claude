from PIL import Image,ImageDraw,ImageFont
import glob,subprocess
F=subprocess.run(['fc-match','-f','%{file}','Liberation Sans Narrow:bold'],capture_output=True,text=True).stdout;FB=subprocess.run(['fc-match','-f','%{file}','Liberation Sans:bold'],capture_output=True,text=True).stdout
S=2;W=2048;im=Image.new('RGB',(W*S,W*S),(40,40,40));d=ImageDraw.Draw(im);cry=Image.open('/home/claude/bake/cry.png').convert('RGBA')
def T(t,x,y,h,c,an='mm',mw=None,f=FB):
    h=int(h*S)
    while True:
        q=ImageFont.truetype(f,h)
        if mw is None or d.textlength(t,font=q)<=mw*S: break
        h-=3
    d.text((x*S,y*S),t,font=q,fill=c,anchor=an)
R=lambda x,y,w,h,c,r=0,o=None,ow=0:d.rounded_rectangle([x*S,y*S,(x+w)*S,(y+h)*S],r*S,fill=c,outline=o,width=ow*S)
def face(x,y,r,sx=1.): q=cry.resize((int(2*r*S*sx),int(2*r*S)),Image.LANCZOS);mk=Image.new('L',q.size,0);ImageDraw.Draw(mk).ellipse([4,4,q.size[0]-5,q.size[1]-5],fill=255);im.paste(q,(int((x-r*sx)*S),int((y-r)*S)),mk)
G=(0,92,58);Wt=(245,245,238);Y=(255,196,30);K=(24,26,28);TE=(8,84,92);CR=(245,234,204);RD=(196,40,24)
def green(x,y,w,h,c=G): R(x,y,w,h,c);R(x+7,y+7,w-14,h-14,c,16,Wt,5)
green(0,0,1024,256);T('Lemon Beach',50,85,74,Wt,'lm');T('7',974,85,74,Wt,'rm');T('Pine Pass',50,175,74,Wt,'lm');T('12',974,175,74,Wt,'rm')
green(1024,0,1024,256);T('Last Lemon Diner',1074,85,70,Wt,'lm');T('14',1998,85,70,Wt,'rm');T('Dust Town',1074,175,70,Wt,'lm');T('18',1998,175,70,Wt,'rm')
B=[('Welcome to','Central',G),('Lemon Beach','Next right',G),('Diner ahead','Coffee, cake, fuel',(0,72,140)),('LEVEL 0 TUNNEL','Turn on your lights',(70,54,8)),('Scenic view','Please cry quietly',(104,62,22)),('Dust Town','Motel, no pool',G),('NO LEMONS','next 60 miles',(200,140,10)),('You are leaving','Dust Town',G)]
for i,(a,b,c) in enumerate(B): x,y=(i%4)*512,256+(i//4)*256;green(x,y,512,256,c);T(a,x+256,y+92,66,Wt,mw=450);T(b,x+256,y+172,56,Wt if i not in(6,) else K,mw=450)
R(0,768,256,256,(246,246,240),0);R(10,778,236,236,(246,246,240),18,K,7);T('SPEED',128,815,48,K);T('LIMIT',128,862,48,K);T('55',128,950,120,K)
R(256,768,256,256,Y);[d.polygon([((256+60)*S,(768+20)*S),((256+130)*S,(768+20)*S),((256+210)*S,(768+128)*S),((256+130)*S,(768+236)*S),((256+60)*S,(768+236)*S),((256+140)*S,(768+128)*S)],fill=K)]
R(512,768,512,256,RD);R(524,780,488,232,RD,20,Y,8);T('LAST LEMON',768,838,72,(255,244,214),mw=440);T('DINER',768,945,118,Y,mw=440)
R(1024,768,512,256,(2,92,98));R(1036,780,488,232,(2,92,98),20,(255,130,90),8);T('MOTEL 0',1280,862,112,(255,244,214),mw=440);T('VACANCY',1280,962,60,(255,120,80),mw=440)
R(1536,768,512,256,K);T('HOTEL',1792,850,110,(255,210,120),mw=450);T('ZERO',1792,955,100,(255,210,120),mw=450)
# billboards: drawn squashed, the panels are 2.6 to 1
def bb(x,y,c1): R(x,y,1024,256,c1)
bb(0,1024,(255,206,50));face(180,1152,112,1.5);T("CRY MAN'S LEMONADE",670,1105,84,(110,40,10),mw=640);T('Cold. Sour. Worth crying over.',670,1195,58,(120,60,10),mw=620)
bb(1024,1024,(10,92,104));T('BACKROOMS AIR',1536,1100,104,Wt,mw=900);T('Fly somewhere with windows',1536,1200,62,Y,mw=860)
bb(0,1280,(196,232,228));[R(x,1280,5,256,(120,184,184)) for x in range(0,1024,64)];[R(0,y,1024,3,(120,184,184)) for y in range(1280,1536,25)];T('THE POOLROOMS',512,1366,108,(4,84,96),mw=900);T('Open all night. No exit.',512,1470,68,(4,84,96),mw=860)
bb(1024,1280,(216,182,58));face(1200,1408,108,1.5);T('LEVEL 94 LINE',1690,1365,92,(12,74,82),mw=620);T('Miss the bus? Take the train.',1690,1465,56,(60,46,8),mw=620)
SG=[('LEMON FUEL',TE,Y),('BUS STATION',K,(255,176,48)),('DEEP END RECORDS',(110,24,60),Wt),('COFFEE & CAKE',(86,44,20),CR),('TEARS BOOKSHOP',(18,56,110),Wt),('OFFICE',(30,32,34),(255,120,90))]
for i,(t,c,f) in enumerate(SG): x,y,h=768*(i%2),1536+256/3*(i//2),256/3;R(x,y,768,h+1,c);T(t,x+384,y+h/2,64,f,mw=700)
R(1536,1536,512,512,TE);R(1536,1536,512,60,Y);R(1536,1988,512,60,Y);face(1792,1720,118,1.0);T('CITY OF',1792,1885,56,Wt);T('CENTRAL',1792,1945,76,Y,mw=440)
R(0,1792,1024,256,TE);T('CENTRAL BUS STATION',512,1920,104,(255,238,190),mw=960)
im.resize((W,W),Image.LANCZOS).save('rsign.webp',quality=90,method=5);im.resize((1024,1024)).save('rsign.jpg')
