"""Downloads the CC0 scans the scene uses into $ASSETS (about 250 MB)."""
import requests,sys,os,json,concurrent.futures as cf
H={'User-Agent':'asset-fetcher/1.0'};A=os.environ.get('ASSETS','assets');s=requests.Session();s.headers.update(H)
def dl(u,p):
    if os.path.exists(p):return
    os.makedirs(os.path.dirname(p),exist_ok=True);r=s.get(u,timeout=60);r.raise_for_status();open(p,'wb').write(r.content)
def model(n,res='2k'):
    f=s.get(f'https://api.polyhaven.com/files/{n}',timeout=30).json();b=f['blend'][res]['blend'];d=fA+'/{n}'
    dl(b['url'],f'{d}/{n}.blend')
    for k,v in b.get('include',{}).items():dl(v['url'],f'{d}/{k}')
    return n
def tex(n,res='2k'):
    f=s.get(f'https://api.polyhaven.com/files/{n}',timeout=30).json();d=fA+'/tex/{n}'
    for k,o in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
        if k in f and res in f[k]:
            x=f[k][res];fm='jpg' if 'jpg' in x else 'png';dl(x[fm]['url'],f'{d}/{o}.jpg' if fm=='jpg' else f'{d}/{o}.png')
    return n
for t in 'hinoki_planks japanese_cedar_bark chinese_cedar_bark bamboo_veneer ganges_river_pebbles rock_boulder_dry'.split():print(tex(t))
for m in 'rock_moss_set_01 rock_moss_set_02 fir_sapling_medium'.split():print(model(m))
