import pinceau as P,gens
from PIL import Image,ImageDraw,ImageFont
F=lambda s,b=1:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
V=[('A','La version actuelle','',{}),('B','Grands yeux','regards plus vivants, plus mignons',{'yeux':1}),('C','De trois quarts','le visage se tourne vers le côté',{'quart':3.4}),('D','Grosse tête','visage en grand, épaules étroites',{'tete':1,'yeux':1}),('E','Peint','sans contour foncé, tout en ombres',{'peint':1}),('F','B + C + D','tout à la fois',{'tete':1,'yeux':1,'quart':3})]
L=[0,2,3,5,6,7];s=Image.new('RGB',(330+6*264,70+len(V)*264),'#1d2130');d=ImageDraw.Draw(s);d.text((20,14),'Quelle direction pour les portraits ?',font=F(34),fill='#fff')
import textwrap
for v,(n,t,x,o) in enumerate(V):
    P.OPT.clear();P.OPT.update(o);y=70+v*264;d.text((20,y+50),n,font=F(64),fill='#f0c050');d.text((20,y+130),t,font=F(25),fill='#fff')
    for k,l in enumerate(textwrap.wrap(x,24)):d.text((20,y+166+k*26),l,font=F(18,0),fill='#aeb6d0')
    for c,i in enumerate(L):s.paste(gens.G[i]().image(gens.fond(i)).convert('RGB').resize((256,256),0),(330+c*264,y))
s.save('variantes.png')
