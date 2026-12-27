"""Fabrique les paquets d’images de Pokémon pour « npm run build:page » (voir README).

Usage : python3 scripts/pack-sprites.py <clone SpriteCollab> <clone PokeAPI/sprites> <dossier de sortie> <clone pokeemerald-expansion>
Le dernier clone donne leur marche aux espèces que SpriteCollab n’anime pas encore (WALKERS).
Il faut Pillow. Les images sont recompressées en WebP sans perte.
"""
import os,sys,io,json,base64,xml.etree.ElementTree as T
from multiprocessing import Pool
from PIL import Image
sc,pa,out,ee=sys.argv[1:5]; PER=7
# Numéro de chaque espèce sans marche dans SpriteCollab, et son dossier dans graphics/pokemon/. Retirer une ligne quand SpriteCollab l’anime.
WALKERS={514:'simisear', 516:'simipour', 520:'tranquill', 522:'blitzle', 523:'zebstrika', 538:'throh', 558:'crustle',
         564:'tirtouga', 565:'carracosta', 591:'amoonguss', 592:'frillish', 616:'shelmet', 618:'stunfisk', 626:'bouffalant',
         668:'pyroar', 683:'aromatisse', 732:'trumbeak', 733:'toucannon', 735:'gumshoos', 756:'shiinotic', 765:'oranguru',
         839:'coalossal', 866:'mr_rime', 870:'falinks', 893:'zarude', 929:'dolliv', 931:'squawkabilly', 942:'maschiff',
         943:'mabosstiff', 944:'shroodle', 945:'grafaiai', 947:'brambleghast', 949:'toedscruel', 950:'klawf', 954:'rabsca',
         956:'espathra', 973:'flamigo', 986:'brute_bonnet', 990:'iron_treads', 993:'iron_jugulis', 999:'gimmighoul', 1001:'wo_chien',
         1002:'chien_pao', 1003:'ting_lu', 1008:'miraidon', 1014:'okidogi', 1020:'gouging_fire', 1021:'raging_bolt', 1022:'iron_boulder',
         1023:'iron_crown'}
# Ceux-là flottent ou battent des ailes sans arrêt.
FLYERS={'tranquill','frillish','trumbeak','toucannon','squawkabilly','iron_jugulis','rabsca'}
def webp(p):
  im=(p if isinstance(p,Image.Image) else Image.open(p)).convert('RGBA'); b=io.BytesIO(); im.save(b,'WEBP',lossless=True,quality=60,method=4)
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
def painted(folder,colors):
  """La planche d’origine, en couleurs : ses 16 teintes sont dans un fichier à part, un pour chaque pelage."""
  im=Image.open(f"{folder}/overworld.png")
  pal=[tuple(map(int,l.split())) for l in open(f"{folder}/overworld_{colors}.pal").read().splitlines()[3:19] if l.strip()]
  o=Image.new('RGBA',im.size); a,b=im.load(),o.load()
  for y in range(im.height):
    for x in range(im.width):
      if a[x,y]%16: b[x,y]=pal[a[x,y]%16]+(255,)
  return o
def lower(im,by):
  """Le même, un peu tassé : la tête descend de `by` pixels, les pieds ne bougent pas."""
  l,t,r,b=im.getbbox(); cut=t+round((b-t)*0.62); o=im.copy()
  o.paste((0,0,0,0),(0,0,im.width,cut)); o.paste(im.crop((0,0,im.width,cut-by)),(0,by)); return o
def walker(dex):
  """Quatre directions de deux images, refaites en huit directions, avec le repos et le sommeil."""
  d={}; folder=f"{ee}/graphics/pokemon/{WALKERS[dex]}"
  for sh in(0,1):
    im=painted(folder,'shiny' if sh else 'normal'); z=im.height
    cell=lambda i:im.crop((i*z,0,i*z+z,z)); flip=lambda c:c.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    down,up,left=[(cell(i),cell(i+1)) for i in(0,2,4)]
    right=(cell(6),cell(7)) if im.width==8*z else tuple(map(flip,left))
    rows=[down,right,right,right,up,left,left,left]
    # Un oiseau bat des ailes même à l’arrêt ; les autres respirent.
    flies=WALKERS[dex] in FLYERS
    anims={'Idle':([(a,b) if flies else (a,lower(a,1)) for a,b in rows],[14,14] if flies else [44,34]),
           'Walk':(rows,[9,9]),'Sleep':([(lower(down[0],2),lower(down[0],3))]*8,[50,50])}
    base=f"{dex:04d}"+("/0000/0001" if sh else "")
    s=f"<AnimData><ShadowSize>{2 if down[0].getbbox()[2]-down[0].getbbox()[0]>27 else 1}</ShadowSize><Anims>"
    for n,(cells,ticks) in anims.items():
      o=Image.new('RGBA',(z*len(ticks),z*8))
      for y,row in enumerate(cells):
        for x,c in enumerate(row): o.paste(c,(x*z,y*z))
      d[f"{base}/{n}-Anim.png"]=webp(o)
      s+=f"<Anim><Name>{n}</Name><FrameWidth>{z}</FrameWidth><FrameHeight>{z}</FrameHeight><Durations>"+"".join(f"<Duration>{q}</Duration>" for q in ticks)+"</Durations></Anim>"
    d[f"{base}/AnimData.xml"]=s+"</Anims></AnimData>"
  return d
def still(a):
  sub,dex=a; p=f"{pa}/sprites/pokemon/{sub}{dex}.png"
  return (f"{sub}{dex}.png",webp(p)) if os.path.exists(p) else None
if __name__=='__main__':
  os.makedirs(out,exist_ok=True)
  dump=lambda n,d:open(f"{out}/{n}.json",'w').write(json.dumps(d,separators=(',',':'),ensure_ascii=False).replace('","','",\n"'))
  with Pool() as p:
    al=[walker(i+1) if i+1 in WALKERS else d for i,d in enumerate(p.map(species,range(1,1026),chunksize=8))]
    for i in range(0,1025,PER):
      m={}
      for d in al[i:i+PER]: m.update(d)
      dump(f"pmd-{i//PER}",m)
    for sub,n in(('','still'),('shiny/','still-shiny')): dump(n,dict(filter(None,p.map(still,[(sub,k) for k in range(1,1026)],chunksize=32))))
