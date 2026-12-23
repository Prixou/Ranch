"""Fabrique les paquets d’images de Pokémon pour « npm run build:page » (voir README).

Usage : python3 scripts/pack-sprites.py <clone SpriteCollab> <clone PokeAPI/sprites> <dossier de sortie>
Il faut Pillow. Les images sont recompressées en WebP sans perte.
"""
import os,sys,io,json,base64,xml.etree.ElementTree as T
from multiprocessing import Pool
from PIL import Image
sc,pa,out=sys.argv[1:4]; PER=7
def webp(p):
  im=Image.open(p).convert('RGBA'); b=io.BytesIO(); im.save(b,'WEBP',lossless=True,quality=60,method=4)
  assert Image.open(io.BytesIO(b.getvalue())).convert('RGBA').size==im.size
  return base64.b64encode(b.getvalue()).decode()
def species(dex):
  d={}
  xn=f"{sc}/sprite/{dex:04d}/AnimData.xml"
  for sh in(0,1):
    base=f"{dex:04d}"+("/0000/0001" if sh else "")
    own=f"{sc}/sprite/{base}/AnimData.xml"; x=own if os.path.exists(own) else xn
    if not os.path.exists(x): continue
    r=T.parse(x).getroot(); anims={a.findtext('Name').strip():a for a in r.iterfind('Anims/Anim')}
    keep=set()
    for n in('Idle','Walk','Sleep','EventSleep','Hop'):
      while n in anims and n not in keep:
        keep.add(n); c=(anims[n].findtext('CopyOf') or '').strip()
        if not c:
          p=f"{sc}/sprite/{base}/{n}-Anim.png"
          if os.path.exists(p): d[f"{base}/{n}-Anim.png"]=webp(p)
        n=c
    if x==own:
      s=f"<AnimData><ShadowSize>{(r.findtext('ShadowSize') or '1').strip()}</ShadowSize><Anims>"
      for n in anims:
        if n not in keep: continue
        a=anims[n]; s+=f"<Anim><Name>{n}</Name>"
        for t in('CopyOf','FrameWidth','FrameHeight'):
          v=(a.findtext(t) or '').strip()
          if v: s+=f"<{t}>{v}</{t}>"
        ds=a.findall('Durations/Duration')
        if ds: s+="<Durations>"+"".join(f"<Duration>{(q.text or '').strip()}</Duration>" for q in ds)+"</Durations>"
        s+="</Anim>"
      d[f"{base}/AnimData.xml"]=s+"</Anims></AnimData>"
  return d
def still(a):
  sub,dex=a; p=f"{pa}/sprites/pokemon/{sub}{dex}.png"
  return (f"{sub}{dex}.png",webp(p)) if os.path.exists(p) else None
if __name__=='__main__':
  os.makedirs(out,exist_ok=True)
  dump=lambda n,d:open(f"{out}/{n}.json",'w').write(json.dumps(d,separators=(',',':'),ensure_ascii=False).replace('","','",\n"'))
  with Pool() as p:
    al=p.map(species,range(1,1026),chunksize=8)
    for i in range(0,1025,PER):
      m={}
      for d in al[i:i+PER]: m.update(d)
      dump(f"pmd-{i//PER}",m)
    for sub,n in(('','still'),('shiny/','still-shiny')): dump(n,dict(filter(None,p.map(still,[(sub,k) for k in range(1,1026)],chunksize=32))))
