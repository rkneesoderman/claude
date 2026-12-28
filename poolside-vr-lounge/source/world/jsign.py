from PIL import Image,ImageDraw,ImageFont
import numpy as np,random
S=2048;im=Image.new('RGB',(S,S),(30,30,30));d=ImageDraw.Draw(im);F9=lambda z:ImageFont.truetype('/tmp/jf/jp900.ttf',z);F7=lambda z:ImageFont.truetype('/tmp/jf/jp700.ttf',z)
cry=Image.open('/home/claude/bake/cry.png').convert('RGBA');cry=cry.crop(cry.getbbox())
UV={}
def cell(n,x,y,w,h,bg): d.rectangle((x,y,x+w-1,y+h-1),fill=bg);UV[n]=((x+2)/S,(y+2)/S,(x+w-2)/S,(y+h-2)/S);return x,y,w,h
def face(cx,cy,r): q=cry.resize((int(2*r),int(2*r)),Image.LANCZOS);im.paste(q,(int(cx-r),int(cy-r)),q)
def fit(t,w,h,F=F9):
    z=int(h)
    while z>8 and d.textlength(t,font=F(z))>w: z-=2
    return F(z)
H=[('涙川商店街','#c8261c','#fff'),('レモンケーキ','#f2c418','#5a3a00'),('喫茶 なみだ','#4a2c18','#f3e3c3'),('ラーメン','#b81810','#ffe14a'),('涙川書店','#1d4f8c','#fff'),('薬','#ffffff','#d2201c'),('居酒屋 泣き虫','#241a14','#ffd27a'),('コンビニ なみだ','#ffffff','#0b8a86'),('花屋','#e7f3e3','#2d7a35'),('電気店','#f6f6f2','#1a56b4'),('寿司','#12262c','#f7f2e2'),('涙川駅','#1c3f6e','#fff'),('お弁当','#e9772b','#fff'),('時計・めがね','#ece7d8','#33404a'),('中華そば','#f7ead0','#b01c12'),('涙川小学校','#dcd9cf','#3a3a38')]
for i,(t,b,f) in enumerate(H):
    x,y,w,h=cell('h%d'%i,(i%4)*512,(i//4)*128,512,128,b);cr=i in(1,2,6,7);d.text((x+w/2+(44 if cr else 0),y+h/2),t,font=fit(t,w*(.72 if cr else .88),h*.62),fill=f,anchor='mm')
    if cr: face(x+62,y+64,46)
V_=[('ラーメン','#d3261a','#fff'),('カラオケ','#f4d21c','#c4106a'),('居酒屋','#1b1412','#ffb84a'),('質屋','#fff','#d11a1a'),('歯科','#f3fbff','#1b66b0'),('美容室','#fbe6ee','#c02a6a'),('珈琲','#3b2417','#f0dcb0'),('寿司','#0f3b52','#fff'),('英会話','#1c57a8','#fff'),('薬局','#fff','#0c8a3c'),('ホテル','#5a1a6a','#ffe9a0'),('麻雀','#0c6a3a','#ffe14a'),('書店','#e8e2d0','#223a66'),('花火大会','#10183c','#ff8a4a'),('温泉','#fff6e6','#c8201c'),('涙川通り','#16624f','#fff')]
for i,(t,b,f) in enumerate(V_):
    x,y,w,h=cell('v%d'%i,i*128,512,128,512,b);d.rectangle((x+5,y+5,x+w-6,y+h-6),outline=f,width=4);n=len(t);z=min(100,int(470/n));t2=t.replace('ー','｜')
    for k,c in enumerate(t2): d.text((x+w/2,y+h/2+(k-(n-1)/2)*z*1.02),c,font=F9(int(z*.94)),fill=f,anchor='mm')
P=[('花火','涙川 花火大会','#0d1436','#ff9a4a'),('レモン','涙のレモネード','#f7cf2a','#4a3000'),('温泉','山の湯','#e9f1ea','#1f6b52'),('桜','桜まつり','#f8d3de','#a8234f'),('旅','電車の旅','#2c79b8','#fff'),('茶','新茶','#dcebc2','#2e5a1c'),('祭','夏祭り','#c42018','#ffe9b0'),('泣','泣いてもいい','#fff6dc','#23506e')]
for i,(a,b,bg,f) in enumerate(P):
    x,y,w,h=cell('p%d'%i,i*256,1024,256,256,bg);d.text((x+128,y+100),a,font=fit(a,200,130),fill=f,anchor='mm');d.text((x+128,y+206),b,font=fit(b,220,36,F7),fill=f,anchor='mm')
    if i in(1,7): face(x+208,y+48,34)
for i,(a,k,r,l,q) in enumerate((('涙川','なみだがわ','Namidagawa','空港','レモン'),('涙川','なみだがわ','Namidagawa','レモン','空港'))):
    x,y,w,h=cell('st%d'%i,i*1024,1280,1024,256,'#f7f7f2');d.rectangle((x,y+168,x+w,y+214),fill='#0b8a86');d.polygon([(x+w-90,y+168),(x+w-40,y+191),(x+w-90,y+214)],fill='#f2c418');d.text((x+512,y+64),a,font=F9(92),fill='#1a1a1a',anchor='mm');d.text((x+512,y+140),k,font=F7(36),fill='#1a1a1a',anchor='mm');d.text((x+512,y+192),r,font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',32),fill='#fff',anchor='mm');d.text((x+60,y+192),l,font=F7(32),fill='#fff',anchor='lm');d.text((x+w-120,y+192),q,font=F7(32),fill='#fff',anchor='rm');face(x+130,y+80,58)
R=random.Random(4)
for i,bg in enumerate(('#d8221a','#f4f4f2','#1a54b0','#f2c418')): # vending machines
    x,y,w,h=cell('vm%d'%i,i*256,1536,256,512,bg);d.rectangle((x+14,y+14,x+242,y+286),fill='#f3f8fa')
    for r in range(3):
        d.rectangle((x+14,y+92+r*90,x+242,y+100+r*90),fill='#b9c4c8')
        for c in range(9): col=R.choice(('#d8221a','#1a54b0','#17803c','#f2c418','#5a3018','#e9772b','#f6f6f6','#7a2a80'));X=x+20+c*25;d.rounded_rectangle((X,y+34+r*90,X+17,y+90+r*90),4,fill=col);d.rectangle((X+2,y+54+r*90,X+15,y+70+r*90),fill='#ffffff');d.rectangle((X+2,y+102+r*90,X+15,y+108+r*90),fill='#28b05a' if r<2 else '#d8221a')
    d.text((x+90,y+344),('つめたい','レモネード','お茶','なみだ水')[i],font=fit('レモネード',150,34,F7),fill='#fff' if i in(0,2) else '#222',anchor='mm');d.rectangle((x+190,y+320,x+236,y+400),fill='#30383c');d.rectangle((x+20,y+430,x+180,y+492),fill='#191c1e');face(x+212,y+452,30)
for i,(a,bg,f) in enumerate((('ゆ','#1c3f8c','#fff'),('らーめん','#b01c12','#fff')  )):
    x,y,w,h=cell('nr%d'%i,1024+(i%2)*512,1536+(i//2)*256,512,256,bg)
    for k in(1,2,3): d.line((x+k*128,y+60,x+k*128,y+256),fill='#0c0c0c',width=5)
    for k,c in enumerate(a if len(a)>1 else ' '+a+'  '): d.text((x+512*(k+.5)/max(len(a),4 if len(a)<2 else len(a)),y+140),c,font=F9(110),fill=f,anchor='mm')
for i,(a,b) in enumerate((('#20242a','#8a939c'),('#c8261c','#f7b8a0'),('#1a54b0','#a8c8f2'),('#2d8a4a','#bfe6b0'))): # carp streamers: head at the left
    x,y,w,h=cell('k%d'%i,1536+0,1792+i*64,512,64,a)
    for c in range(8,30):
        for r in range(3): X=x+c*17;Y=y+r*24+(c%2)*12;d.arc((X-13,Y-12,X+13,Y+14),90,270,fill=b,width=4)
    d.rectangle((x,y+48,x+w,y+64),fill='#f4efe4');d.rectangle((x,y,x+8,y+64),fill='#fff');d.ellipse((x+44,y+6,x+90,y+46),fill='#fff');d.ellipse((x+54,y+14,x+80,y+38),fill='#111');d.arc((x+90,y-8,x+140,y+70),270,90,fill=b,width=6)
x,y,w,h=cell('clock',1280,1792,256,256,'#f2efe4');im.paste(Image.new('RGB',(4,4)),(0,0));d.rectangle((1280,1792,1535,2047),fill='#23272a');d.ellipse((1286,1798,1530,2042),fill='#f6f4ea',outline='#1c1c1c',width=8)
import math
for k in range(12): a=k*math.pi/6;d.line([(1408+math.sin(a)*r,1920-math.cos(a)*r) for r in(92,112)],fill='#111',width=8)
d.line((1408,1920,1408+60*math.sin(5.2),1920-60*math.cos(5.2)),fill='#111',width=12);d.line((1408,1920,1408+88*math.sin(1.1),1920-88*math.cos(1.1)),fill='#111',width=8)
if __name__=='__main__': im.save('jsign.webp',quality=88);im.resize((1024,1024)).save('jsign.jpg')
