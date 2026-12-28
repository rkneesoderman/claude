"""lite.py <baked folder>: the textures at sizes a headset or phone can hold"""
import sys
from PIL import Image
D=sys.argv[1]+'/'
for n,s in(('atlas-a',(2048,2048)),('atlas-b',(2048,2048)),('atlas-c',(2048,2048)),('far',(3072,1536))):Image.open(f'{D}{n}.webp').convert('RGB').resize(s,Image.LANCZOS).save(f"{D}lite-{n}.webp",quality=88,method=5)
i=Image.open(D+'fir.webp').convert('RGBA');i.resize((512,1536),Image.BOX).save(D+'lite-fir.webp',quality=86,method=5)
