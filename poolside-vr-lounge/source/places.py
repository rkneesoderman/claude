import cv2,numpy as np
L={'bus:Central':'bc','Big bridge':'b2','Coast road':'b3','Lemon Beach':'b4','Pine mountains':'b5','Yellow tunnel':'b6','The diner':'b7','Desert':'b8','Dust Town':'b9','City at night':'b10','train:Central':'t1','Japan':'t11','Airport':'t3','Farms':'t4','River bridge':'t5','Hill farms':'t6','Lemon Halt':'t7','The Poolrooms':'t8','Level 0':'t9','Night city':'t12','Taxi':'f1','Takeoff':'f2','Over the city':'f3','Into the clouds':'f4','Cruise':'f5','Landing':'f6'}
W,H,C=384,240,6;n=len(L);S=np.zeros((-(-n//C)*H,C*W,3),np.uint8);at={}
for i,(k,f) in enumerate(L.items()):
    a=cv2.imread(f'/home/claude/g-{f}.jpg');h,w=a.shape[:2]
    if f in('t4','t8','t9','t6'): a=a[int(h*.02):int(h*.80),int(w*.24):]
    h,w=a.shape[:2];r=W/H
    if w/h>r: q=int(h*r);a=a[:,(w-q)//2:(w+q)//2]
    else: q=int(w/r);a=a[int((h-q)*.35):int((h-q)*.35)+q]
    a=cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA);hs=cv2.cvtColor(a,cv2.COLOR_BGR2HSV).astype(np.float32);hs[...,1]=np.clip(hs[...,1]*1.22,0,255);hs[...,2]=np.clip(hs[...,2]*1.05,0,255);a=cv2.cvtColor(hs.astype(np.uint8),cv2.COLOR_HSV2BGR)
    S[i//C*H:i//C*H+H,i%C*W:i%C*W+W]=a;at[k]=i
cv2.imwrite('/home/claude/claude/poolside-vr-lounge/rooms/places.webp',S,[cv2.IMWRITE_WEBP_QUALITY,80]);cv2.imwrite('/tmp/pl.jpg',S)
p='/home/claude/claude/poolside-vr-lounge/source/main.js';s=open(p).read();import json,re
s=re.sub(r"c:6,at:\{.*?\}\};function photos","c:6,at:"+json.dumps(at,separators=(',',':')).replace('"',"'")+"};function photos",s)
s=s.replace("const i=PHO.i&&PHO.at[k],s=","photos();const i=PHO.i&&(PHO.at[cur+':'+k]??PHO.at[k]),s=");open(p,'w').write(s)
