# Ce que toutes les têtes partagent : trois quarts face, grosse tête, traits bas et menus.
from pinceau import *
FACE={'douce':[(16.5,22),(16,30),(17.2,35),(20,40.5),(25,45.5),(29,46.5),(36,43),(42,36.5),(45,28),(45,16),(32,9),(20,13)],
'ronde':[(15.5,22),(15,31),(15.6,37),(19,43),(25,46.5),(31,47),(39,43.5),(44,36.5),(45.5,28),(45,16),(32,9),(20,13)],
'forte':[(17,20),(16.6,29),(17.2,36),(19.5,43),(24,47.6),(31,48),(39,43.5),(43.5,36),(45,28),(45,16),(32,9),(20,13)]}
def corps(t,peau,r,P=None,cou=5):
    t.forme([(31-cou,40),(32+cou,38),(34+cou,56),(30-cou,56)],peau,(0,0),None,False,fond=True)
    P=P or ([(5,90),(5,60),(12,52.5),(23,49),(31,53),(39,48.5),(50,51.5),(58,59),(59,90)] if cou>5 else [(11,90),(10,60),(15,53),(24,49.5),(31,53),(38,49),(47,51.5),(53,58),(53,90)])
    return t.forme(P,r,(4,2),(2,2))
def tete(t,peau,f='douce',oreille=True):
    m=t.forme(FACE[f],peau,(4,3),None)
    if oreille:
        t.forme([(42.5,28),(46,25.5),(48.5,28),(47.5,33),(43.5,35.5)],peau,(1,1),None);t.pose(45,28,['bb','.b','b.'],{'b':(peau,1)})
    t.visage=m;return m
F=('noir',0)
YEUX={# œil proche (à droite), puis œil lointain
'elle':(['.LLLLL.','LLLLLLL','LwPPw.L','.wPIw..','.wIIw..','..bb...'],['.LLLL','LLLLL','LwPPw','.wPIw','.wIIw','..bb.']),
'lui':(['.LLLLL','LwPPwL','.wPIw.','..bb..'],['.LLLL','LwPPw','.wPIw','..bb.']),
'petit':(['LLLLL','.wPPL','.wPP.'],['LLLL','wPPL','wPP.']),
'rieur':(['..LLL..','.LLLLL.','LL...LL'],['..LL.','.LLLL','LL..L']),
'mi':(['bbbbbb','LLLLLL','LwPIwL','..bb..'],['bbbbb','LLLLL','LwPIw','..bb.'])}
def yeux(t,peau,iris,g='elle',y=27,cil='brune',x1=18,x2=31):
    L={'L':(cil,0),'w':'#fff4e8','P':(iris,1),'I':(iris,3),'b':(peau,2)};a,b=YEUX[g];t.pose(x2,y,a,L);t.pose(x1,y,b,L)
def sourcils(t,r,y=23,g='doux',ton=1,x1=18,x2=31):
    a,b={'doux':(['.xxxx.','x....x'],['.xxxx','x....']),'droit':(['xxxxxx'],['xxxxx']),'epais':(['.xxxxx.','xxxxxxx'],['.xxxx.','xxxxx.']),'haut':(['..xxx..','xx...x.'],['.xxx.','x...x'])}[g]
    L={'x':(r,ton)};t.pose(x1,y,b,L);t.pose(x2,y,a,L)
def nez(t,peau,g='fin'):
    a={'fin':['a','aa'],'rond':['.a..','a..b','.bbb'],'fort':['..a.','.a..','a..b','.bbb']}[g];t.pose(25 if g=='fin' else 24,35-len(a)+1,a,{'a':(peau,2),'b':(peau,1)})
def bouche(t,peau,g='sourire',y=39):
    a={'sourire':['m....m','.mmmm.','..ll..'],'coin':['.....m','mmmmm.','..ll..'],'rire':['mmmmmm','mwwwwm','.mrrm.','..mm..'],'petit':['m..m','.mm.'],'levres':['m....m','.rrrr.','..rr..'],'plat':['mmmmm','.ll..']}[g]
    t.pose(24,y,a,{'m':(peau,0),'l':(peau,2),'w':'#fffaf0','r':('rouge',2)})
def joues(t,peau):t.pose(17,34,['jjj'],{'j':(peau,2)});t.pose(34,34,['jjjj','.jj.'],{'j':(peau,2)})
def col(t,r,g='rond'):
    P={'rond':[(22,50),(31,55),(40,48.5),(42,52),(32,59),(20,53.5)],'chemise':[(22,48),(31,57),(40,47),(44,51),(39,59),(32,57),(25,60),(19,52)],'roule':[(23,45),(31,48),(39,44),(41,50),(38,54),(31,55.5),(24,54),(21.5,50)]}[g]
    if g=='chemise':t.forme([(22,48),(31,57),(26,61),(18,52)],r,(1,1),(1,1),False);t.forme([(40,47),(32,57),(38,61),(45,51)],r,(1,1),(1,1),False)
    else:t.forme(P,r,(2,1),(1,1))
def veste(t,r,dessous,cou=6):# une veste ouverte sur une chemise
    corps(t,t.peau,dessous,cou=cou);t.forme([(3,90),(4,60),(12,52),(23,47.5),(24,54),(29,66),(29,90)],r,(2,2),(2,2));t.forme([(40,47),(51,51.5),(59,59),(61,90),(33,90),(33,66),(38,55)],r,(3,2),(1,2))
    t.forme([(22,48),(18,55),(23,57),(21,60),(29,66),(25,54)],r,(1,1),(1,1),False);t.forme([(41,47.5),(46,54),(42,56.5),(44,60),(34,66),(38,55)],r,(1,1),(1,1),False)
# ── Les coiffures ── le tour du crâne est arrondi, la frange est taillée en pointes
TOUR=[(13.5,31),(11.5,22),(12.5,13),(18.5,5.5),(28,2),(38,2.2),(47,6.5),(52,15),(52,25),(49,33)]
def arc(P):# une courbe ouverte qui passe par ces points
    P=np.array(P,float);o=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for t in np.linspace(0,1,8,endpoint=False):o.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return o+[tuple(P[-1])]
COUPE={# (tour, frange de droite à gauche, creux, racine)
'droite':(TOUR,[(46.5,35),(45,28),(43.5,20),(41.5,25),(38,20),(36,25.5),(32,20),(29.5,25.5),(26,20),(23,25),(20,20.5),(18.5,25),(17,31),(15,37)],[(38,20),(32,20),(26,20),(20,20.5)],(33,3)),
'balayee':(TOUR,[(47,33),(45,26),(43,19),(39.5,13),(38,17),(33,21),(26,24),(18,25),(21,22.5),(17.5,24),(16.5,30),(14.5,36)],[(39.5,13),(21,22.5)],(39,3)),
'milieu':(TOUR,[(47,35),(45,28),(42.5,21),(38,16),(32.5,11),(28,16),(22,20),(18,25),(17,31),(14.5,37)],[(32.5,11)],(33,3)),
'courte':([(16,28),(14,22),(13,15),(14,9),(19,4),(27,2),(36,1.5),(44,3.5),(49,9),(50.5,16),(48.5,26)],[(46,25),(44.5,18),(41,13.5),(37,18.5),(34,14),(28,20.5),(26,16),(20,21),(19,18),(17.5,22),(17,28)],[(41,13.5),(34,14),(26,16),(19,18)],(41,3)),
'arriere':([(14.5,30),(12,22),(13,13),(19,6),(28,2.5),(38,3),(46.5,7),(51.5,15),(51.5,24),(49,32)],[(46.5,29),(45,21),(41,14),(33,10.5),(25,11.5),(20,15),(18,21),(16.8,30)],[],(30,1)),
'tempes':([(14.5,29),(12,24),(13,17)],[(18,17),(17.5,23),(16.8,30)],[],(16,14))}
def coiffe(t,h,g,sillons=(),reflet=7,graine=1):
    a,b,c,o=COUPE[g];return t.masse(arc(a)+b,h,o,c,reflet=reflet,sillons=sillons,graine=graine)
def longs(t,h,g,bas=58,graine=1):# mêmes franges, avec deux pans qui descendent
    a,b,c,o=COUPE[g];a=[(10,bas),(9.5,46),(10.5,34)]+a[1:-1]+[(53.5,36),(54.5,48),(53,bas)]
    k=next(i for i,p in enumerate(b) if p[1]<23);b=[(49,bas-3),(46.5,bas),(47,44),(46.5,35)]+b[1:-1]+[(17,40),(18,bas-1),(14.5,bas-4)]
    return t.masse(arc(a)+b,h,o,c,larg=21,graine=graine,sillons=[(12,bas-6),(51,bas-6)])
def dos(t,h,bas=38,larg=0):# les cheveux derrière la tête
    t.masse(arc([(16-larg,bas),(12-larg,bas-6),(12,24),(16,10),(32,4),(48,10),(51,24),(51+larg,bas-6),(47+larg,bas)]),h,(32,2),fond=True,sillons=[(20,bas-2),(27,bas-2),(38,bas-2),(44,bas-2)])
def cotes(t,h):# ce qui dépasse d'un chapeau
    t.masse(arc([(14,15),(12,22),(13,30),(15,33)])+[(17,29),(18,15)],h,(16,10),larg=4)
    t.masse(arc([(43,15),(52,15),(52.5,24),(49.5,33),(46.5,34)])+[(46.5,27),(44.5,24)],h,(46,10),larg=6,sillons=[(49,31)])
def queue(t,P,h,o,larg=6,haut=8,sillons=(),reflet=5):return t.masse(arc(P+[P[0]]),h,o,larg=larg,haut=haut,sillons=sillons,reflet=reflet)
def moustache(t,h,l=11,y=37,croc=0):# une seule forme, deux ailes
    c=28;t.forme(arc([(c,y-1.5),(c-4,y-1.8),(c-l+1,y+1),(c-l-1,y+3-croc)])+arc([(c-l+1,y+4),(c-4,y+4),(c,y+2.6),(c+5,y+4),(c+l+1,y+4)])+arc([(c+l+3,y+3-croc),(c+l,y+.6),(c+5,y-1.8),(c,y-1.5)]),h,(1,2),(1,1),False,porte=True)
    t.trait([(c,y),(c,y+1)],(h,2))
def barbe(t,h,bas=51):# de l'oreille au menton, moustache comprise
    m=masque(arc([(15.6,28),(16,38),(20,46),(27,bas),(34,bas),(41,45),(46,36),(47,27)])+[(45.5,27),(43.5,33),(39,36.5),(33,36),(28,35),(23,36),(18.5,36.5),(17,33)])
    t.masse(m,h,(30,24),larg=18,haut=16,reflet=15,sillons=[(19,41),(23,46),(28,bas-1),(32,bas-3),(37,47),(42,41)],long=.22)
    t.trait([(21,39),(24,40.5),(26,40)],(h,1));t.trait([(31,40),(34,40.5),(37,39)],(h,1));t.pose(26,41,['mmmmm','.rrr.'],{'m':(h,0),'r':(t.peau,2)})
