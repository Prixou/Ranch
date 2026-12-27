# Les 24 familles, dans l'esprit des portraits de Stardew Valley. Écrit public/assets/ui/families_*.png, et une planche si on lui donne un chemin.
#   python3 scripts/families/familles.py [planche.png]
import sys
from pathlib import Path
from visages import *
def debut(peau,bas=0):BAS[0]=bas;t=Toile();t.peau=peau;return t
def traits(t,h,iris,g='elle',nz='fin',b='sourire',s='doux',f='douce',oreille=True,y=27,j=True,ton=1,by=39,cil='brune'):
    p=t.peau;tete(t,p,f,oreille);yeux(t,p,iris,g,y,cil);sourcils(t,h,y-4,s,ton);nez(t,p,nz);bouche(t,p,b,by)
    if j:joues(t,p)
def boutons(t,r,x=31,ys=(59,)):
    for y in ys:t.pose(x,y,['ab','bb'],{'a':(r,4),'b':(r,1)})
def bucheron():
    t=debut('rose');h='brune';corps(t,'rose','rouge',cou=7);tissu=t.a&(t.n=='rouge')
    for x in(12,22,40,50):t.trait([(x,50),(x-1,63)],('rouge',1),tissu)
    t.trait([(5,60),(58,60)],('rouge',1),tissu);traits(t,h,'vert','lui','fort','petit','epais','forte',y=27,ton=0,j=False);cotes(t,h);barbe(t,h);bonnet(t,'jean');return t
def bonnet(t,r):
    t.forme([(12,21),(13,9),(22,2),(32,0),(42,2),(50,9),(51,20),(40,17),(24,17)],r)
    for x in(20,27,34,41):t.trait([(x+1,4),(x,16)],(r,2))
    t.forme([(11,20),(20,16),(32,15),(44,16),(52,20),(52,25),(42,21),(30,20),(20,21),(11,25)],r,(1,2),(1,1),porte=True)
def etudiante():
    t=debut('clair',5);h='chatain';queue(t,[(31,6),(30,-1),(36,-5),(44,-4),(48,1),(45,7)],h,(39,6),9,-8,reflet=-7,sillons=[]);dos(t,h,35);corps(t,'clair','turquoise');col(t,'turquoise','roule');traits(t,h,'brune','elle');coiffe(t,h,'balayee',[(29,17)]);return t
def gamin():
    t=debut('rose',2);h='roux';corps(t,'rose','jaune');col(t,'rouge');traits(t,h,'bleu','lui','fin','rire',f='ronde',y=28)
    t.pose(20,35,['f.f','.f.'],{'f':('rose',1)});t.pose(34,35,['f.f','.f.'],{'f':('rose',1)});cotes(t,h);t.masse([(16,16),(46,16),(45,24),(42,20),(39,25),(35,20),(31,25),(27,20),(23,25),(20,21),(17,27)],h,(33,8),[(42,20),(35,20),(27,20)],reflet=20)
    t.forme([(13,19),(14,8),(23,1),(34,-1),(45,3),(51,11),(51,20),(40,17),(24,17)],'bleu');t.trait([(33,0),(29,16)],('bleu',2));t.trait([(41,2),(45,17)],('bleu',2));t.forme([(20,16),(34,14),(42,17),(34,21),(20,23),(8,25),(5,22),(10,18)],'rouge',(1,2),(1,1),porte=True);return t
def papi():
    t=debut('rose');h='blanc';corps(t,'rose','marron',cou=6);col(t,'creme','chemise');traits(t,h,'bleu','petit','fort','petit','epais','ronde',y=29,ton=3,by=43)
    t.pose(24,13,['..llll','.lll..'],{'l':('rose',4)});t.masse(arc([(15,32),(12,27),(12,20),(15,15),(18,15)])+[(17.5,21),(17,28)],h,(16,12),larg=4);t.masse(arc([(43,15),(48,13),(52.5,19),(53,27),(49,34)])+[(47,28),(45,23)],h,(46,10),larg=7,sillons=[(49,30)]);moustache(t,h);return t
def salopette():
    t=debut('clair');h='brune';corps(t,'clair','jaune');t.forme([(20,55),(24,57),(39,56),(43,54),(44,90),(20,90)],'jean')
    for a in([(17,51),(20,50),(25,59),(21,60)],[(41,48),(45,49),(42,59),(38,59)]):t.forme(a,'jean',(1,1),None,False)
    boutons(t,'or',22,(57,));boutons(t,'or',39,(57,));queue(t,[(14,30),(7,30),(3,37),(4,46),(8,51),(11,45),(14,38)],h,(13,29),7,8,[(7,47)]);queue(t,[(49,29),(56,30),(60,37),(59,46),(55,51),(52,44),(49,37)],h,(50,28),7,8,[(56,47)]);traits(t,h,'brune',b='rire',f='ronde');coiffe(t,h,'droite')
    for x in(11,48):t.forme([(x,30),(x+4,30),(x+4,35),(x,35)],'rouge',(1,1),(1,1))
    return t
def mecano():
    t=debut('hale',3);h='blond';veste(t,'jean','creme');traits(t,h,'bleu','lui','rond','coin','epais','forte',y=28);t.pose(35,36,['ss.','.ss'],{'s':('noir',2)})
    t.masse([(16.8,28),(14,29),(11.5,20),(8.5,15),(12.5,14.5),(11,8),(16.5,9),(17.5,2),(23,5.5),(28,-1),(31.5,4),(38,-1),(39.5,4.5),(47,2.5),(46,8),(53,9),(50,14),(54,18),(51,22),(49,29),(46.5,27),(44.5,20),(41,17),(38,21),(35,16.5),(30,21),(28,16.5),(23,20.5),(21,17),(18.5,21)],h,(32,10),[(41,17),(35,16.5),(28,16.5),(21,17)],reflet=1,sillons=[(45,14)]);return t
def lunettes(t,r,c=0):
    L={'o':(r,c)};t.pose(30,26,['.oooooo.','o......o','o......o','o......o','o......o','o......o','.oooooo.'],L);t.pose(16,26,['.ooooo.','o.....o','o.....o','o.....o','o.....o','o.....o','.ooooo.'],L);t.pose(23,28,['ooooooo'],L);t.pose(38,28,['oooooo'],L)
def institutrice():
    t=debut('clair',1);h='roux';dos(t,h,60,2);veste(t,'turquoise','creme',5);traits(t,h,'vert');longs(t,h,'milieu',54);lunettes(t,'violet');return t
def jardinier():
    t=debut('hale',2);h='gris';corps(t,'hale','creme',cou=7);t.forme([(19,56),(43,55),(46,90),(17,90)],'vert')
    for a in([(16,50),(20,49),(24,59),(19,60)],[(42,48),(46,49),(43,59),(38,59)]):t.forme(a,'vert',(1,1),None,False)
    traits(t,h,'brune','lui','fort','petit','epais','ronde',y=28,by=43);cotes(t,h);moustache(t,h,10,37)
    t.forme([(14,18),(16,7),(24,1),(34,0),(44,4),(49,12),(50,20)],'paille');t.forme([(14,16),(32,12),(50,14),(50,19),(32,17),(14,21)],'rouge',(1,1),(1,1));t.forme([(1,21),(14,17),(32,15),(50,16),(63,20),(60,24),(46,22),(30,21),(16,23),(4,26)],'paille',(1,2),(1,1),porte=True);return t
def infirmiere():
    t=debut('clair');h='noir';queue(t,[(48,19),(55,18),(60,25),(60.5,36),(55,49),(54,40),(50,31)],h,(49,18),10,10,[(57,44),(55,38)]);corps(t,'clair','turquoise');t.forme([(24,48),(31,55),(38,47),(40,50),(31,60),(22,52)],'creme',(1,1),None);t.pose(43,56,['.c.','ccc','.c.'],{'c':('rouge',3)})
    traits(t,h,'violet');coiffe(t,h,'droite');t.forme([(48,17),(52.5,18),(52.5,24),(48,24)],'rosev',(1,1),(1,1));return t
def papa():
    t=debut('rose',1);h='chatain';corps(t,'rose','bleu',cou=6);col(t,'creme','chemise');traits(t,h,'brune','lui','rond','sourire','epais','forte',y=28);coiffe(t,h,'courte');return t
def lyceenne():
    t=debut('clair',1);h='blond';dos(t,h,60,1);corps(t,'clair','rosev');col(t,'creme');traits(t,h,'bleu',b='rire',ton=2);longs(t,h,'droite',55,3);m=masque(arc([(12.5,18),(18,9),(29,5.5),(42,7),(51,15)])+arc([(50,18),(41,10),(29,8.5),(20,12),(14,20)]));t.forme(m,'turquoise',(1,1),(1,1));return t
def musicien():
    t=debut('brun',4);h='noir';corps(t,'brun','jaune',cou=6);col(t,'jaune','roule');traits(t,h,'brune','lui','rond','rire','epais','forte',y=28,cil='noir',ton=0)
    m=np.zeros((N,N),bool)
    for x,y,r in((14,20,4),(13,13,5),(17,7,5.5),(24,3,5.5),(32,1.5,5.5),(40,3,5.5),(47,8,5.5),(50,15,5),(50,22,4.5),(32,9,10),(22,11,7),(42,12,8),(47,19,4)):Y,X=np.mgrid[0:N,0:N]+.5;m|=np.hypot(X-x,Y-BAS[0]-y)<r
    t.portee(m);t.forme(m,h,(4,3),None);i=dedans(dedans(m));g=np.random.default_rng(4)
    for y in range(1,24,4):
        for x in range(12+(y//4%2)*2,52,5):
            Y=y+BAS[0]+int(g.integers(0,2));X=x+int(g.integers(0,2))
            if i[min(Y+1,63),X] and X+2<N:
                l=x+y*.7<40;t.pose(X,Y-BAS[0],['.ll' if l else '...','d..','.d.'],{'l':(h,4),'d':(h,1)})
    t.forme(masque(arc([(46,26),(50,16),(48,5),(40,-3),(28,-6)])+arc([(28,-8),(42,-5.5),(51,3),(53.5,15),(50,27)])),'rouge',(1,1),(1,1));t.forme([(45,24),(52,24),(54,31),(51,37),(45,36)],'rouge');return t
def perles():
    t=debut('clair',1);h='blond';dos(t,h,42);corps(t,'clair','vert');t.pose(24,51,['p.p.........p.p','...p.p...p.p...','.....p.p.p.....'],{'p':('creme',4)});traits(t,h,'vert',b='levres',s='haut',ton=2)
    t.masse(arc([(19,43),(12,42),(8.5,34),(10,23),(12.5,13),(19,5.5),(28,2),(38,2.2),(47,6.5),(53,16),(56,30),(53,41),(46,43)])+[(48,37),(45,28),(43,19),(39.5,13),(38,17),(33,21),(26,24),(18,25),(21,22.5),(17.5,24),(16.5,31),(17,38)],h,(39,3),[(39.5,13),(21,22.5)],larg=22,sillons=[(12,38),(51,38),(29,17)]);t.pose(46,36,['pp','pp'],{'p':('creme',4)});return t
def notable():
    t=debut('rose',1);h='gris';veste(t,'marron','creme');noeud(t,'rouge');traits(t,h,'bleu','petit','fort','petit','epais','forte',y=29,by=42);coiffe(t,h,'arriere',[(24,9),(37,10),(43,15)],4);t.forme([(24,44),(32,44),(31,49),(28,51),(25,49)],h,(1,1),(1,1));moustache(t,h,8,38)
    t.pose(30,27,['.oooooo.','o......o','o......o','o......o','.oooooo.'],{'o':('or',2)});t.pose(16,27,['.ooooo.','o.....o','o.....o','o.....o','.ooooo.'],{'o':('or',2)});t.pose(23,28,['ooooooo'],{'o':('or',2)});return t
def noeud(t,r):t.forme([(23,52),(31,55),(31,58),(23,61)],r,(1,1),(1,1),False);t.forme([(39,51),(31,55),(31,58),(40,61)],r,(1,1),(1,1),False);t.forme([(29,54),(33,54),(33,59),(29,59)],r,(1,1),None,False)
def tresse(t,h,x,y,n,dx=.6,l=4.5):# des maillons qui se chevauchent, sans contour entre eux
    m=np.zeros((N,N),bool);Q=[]
    for i in range(n):
        w=l-(i*.25);a=x+dx*i;b=y+4.6*i;q=masque(lisse([(a-w,b),(a,b-2.6),(a+w,b),(a+w-.6,b+3.4),(a,b+5),(a-w+.6,b+3.4)]));m|=q;Q.append((a,b,w))
    t.forme(m,h,(3,0),None)
    for a,b,w in Q:t.trait([(a-w+1,b+1),(a,b+4)],(h,1),m);t.trait([(a,b+4),(a+w-1,b+1)],(h,1),m);t.trait([(a-w+1.5,b+3),(a-1,b+5)],(h,4),dedans(m))
def cavaliere():
    t=debut('clair',1);h='chatain';veste(t,'rouge','creme',5);traits(t,h,'vert',s='droit',b='coin');tresse(t,h,50,31,5);t.forme([(48,53),(57,53),(56,57),(49,57)],'vert',(1,1),(1,1));coiffe(t,h,'balayee',[(29,17)],graine=4);return t
def capitaine():
    t=debut('hale',2);h='blanc';veste(t,'nuit','creme',7);traits(t,h,'bleu','lui','fort','petit','epais','forte',y=27,ton=3,j=False);cotes(t,h);barbe(t,h,50)
    t.forme([(9,13),(14,4),(28,0),(44,1),(54,8),(54,15),(40,15),(20,16)],'creme');t.forme([(13,14),(32,12),(51,14),(51,20),(32,18),(13,20)],'nuit',(1,1),(1,1));t.forme([(13,19),(28,17),(42,19),(34,23),(20,24),(11,25)],'noir',(1,1),(1,1),porte=True);t.pose(25,12,['.oo.','oooo','.oo.','o..o','.oo.'],{'o':('or',3)});boutons(t,'or',20,(58,));boutons(t,'or',41,(58,));return t
def artiste():
    t=debut('clair',3);h='noir';dos(t,h,42);m=corps(t,'clair','creme')
    for y in(56,60):t.met(m&((np.arange(N)[:,None]//2)==y//2)&dedans(m),R['bleu'][1])
    t.forme([(22,48),(31,53),(40,47),(42,51),(33,57),(21,53)],'rouge',(1,1),(1,1));traits(t,h,'brune',b='coin')
    t.masse(arc([(18,42),(13,42),(11,32),(12,20),(15,12),(32,8),(49,12),(52,22),(53,33),(51,42),(45,42)])+[(47,35),(45,28),(43.5,20),(41.5,25),(38,20),(36,25.5),(32,20),(29.5,25.5),(26,20),(23,25),(20,20.5),(18.5,25),(17,31),(17,38)],h,(33,3),[(38,20),(32,20),(26,20),(20,20.5)],reflet=13,sillons=[(14,39),(49,39)])
    t.forme([(8,13),(12,4),(24,-1),(40,-2),(54,3),(57,10),(50,14),(32,12),(15,17)],'rouge',porte=True);t.trait([(33,-1),(35,-3)],('rouge',1),ep=2);return t
def vigneron():
    t=debut('hale',1);h='chatain';veste(t,'kaki','creme');traits(t,h,'vert','lui','fort','sourire','epais','forte',y=28,by=42);cotes(t,h);moustache(t,h,10,37,4)
    t.forme([(14,18),(15,7),(23,2),(32,4),(42,1),(50,8),(51,19)],'creme');t.forme([(14,14),(32,11),(51,13),(51,18),(32,16),(14,19)],'marron',(1,1),(1,1));t.forme([(4,21),(14,17),(32,15),(50,16),(61,19),(59,23),(46,21),(30,20),(16,22),(6,25)],'creme',(1,2),(1,1),porte=True)
    for x,y in((45,57),(48,57),(46,60)):t.pose(x,y,['ab','bb'],{'a':('violet',4),'b':('violet',2)})
    return t
def comtesse():
    t=debut('clair',8);h='gris';queue(t,[(20,8),(18,0),(24,-7),(34,-8),(43,-5),(47,2),(45,9)],h,(32,10),18,-16,reflet=-13);corps(t,'clair','violet');t.pose(23,50,['o.............o','.oo.........oo.','...oooo.oooo...','.......t.......'],{'o':('or',3),'t':('turquoise',3)})
    traits(t,h,'violet','mi',s='haut',b='levres');coiffe(t,h,'balayee',[(28,17),(45,20)],8);t.pose(23,2,['..t....o....t..','.ooo..ooo..ooo.','ooooooooooooooo'],{'o':('or',3),'t':('turquoise',4)});t.pose(46,36,['o','t','t'],{'o':('or',3),'t':('turquoise',3)});return t
def baron():
    t=debut('rose',6);h='gris';veste(t,'nuit','creme');noeud(t,'noir');traits(t,h,'bleu','petit','fort','petit','epais','ronde',y=29,by=43);cotes(t,h);moustache(t,h,12,38,5)
    t.pose(30,27,['.ooooo.','o.....o','o.....o','o.....o','o.....o','.ooooo.','......o','......o'],{'o':('or',3)});t.forme([(18,17),(16.5,-5),(47.5,-5),(47,17)],'nuit',(4,2),(3,2),False);t.forme([(17,12),(32,10),(47.5,11),(47.5,17),(32,15),(17,18)],'rouge',(1,1),(1,1));t.forme([(7,18),(18,17),(32,15),(47,16),(57,17),(55,22),(44,21),(30,20),(17,22),(9,23)],'nuit',(1,2),(1,1),porte=True);return t
def diva():
    t=debut('clair',1);h='blond';dos(t,h,52,1);corps(t,'clair','rouge',[(8,90),(9,60),(14,56),(24,56),(31,59),(39,56),(48,55),(54,60),(55,90)]);t.forme([(14,54),(24,49),(39,48),(49,53),(47,57),(31,59),(17,58)],'clair',(3,2),None);t.forme([(7,57),(13,52),(22,54.5),(31,57),(41,54.5),(50,51),(57,55),(56,61),(43,60),(31,63),(20,60.5),(8,62)],'creme');[t.pose(x,y,['.l','l.'],{'l':('creme',2)}) for x,y in((13,55),(20,57),(27,58),(36,58),(43,56),(50,54))]
    traits(t,h,'bleu',b='levres',s='haut',ton=2);t.pose(33,40,['m'],{'m':('brune',0)})
    t.masse(arc([(13,56),(7.5,50),(9.5,43),(7,36),(10.5,28),(11,20),(13,12),(19,5),(28,1.5),(38,2),(47,6.5),(53,15),(54.5,25),(58,34),(54.5,42),(57.5,49),(52,55)])+[(50,51),(52,46),(48,40),(49,34),(45.5,27),(43,19),(39.5,13),(38,17),(33,21),(26,24),(18,25),(21,22.5),(17.5,24),(16.5,31),(13.5,38),(16,44),(12.5,50)],h,(39,3),[(39.5,13),(21,22.5)],larg=23,sillons=[(11,50),(54,50),(29,17)]);return t
def heritier():
    t=debut('clair',1);h='chatain';dos(t,h,43);veste(t,'bleu','creme',5);[t.forme([(31-w,y),(31,y-2.5),(31+w,y),(31+w-.5,y+4.5),(31+w*.3,y+3.5),(31,y+5.5),(31-w*.4,y+3.5),(31-w+.5,y+4.5)],'creme',(2,1),(1,1)) for w,y in((7,59),(6,54.5),(5,50))];t.forme([(28.5,49),(33.5,49),(33.5,52.5),(28.5,52.5)],'turquoise',(1,1),(1,1));traits(t,h,'bleu','lui','fin','coin','droit',y=28)
    t.masse(arc([(17,43),(11,43),(9.5,39),(11.5,32),(11,21),(12.5,13),(18.5,5.5),(28,2),(38,2.2),(47,6.5),(52,15),(52,30),(55,39),(52,43),(46,42)])+[(47,35),(45,28),(42.5,21),(38,16),(32.5,11),(28,16),(22,20),(18,25),(17,31),(16,38)],h,(33,3),[(32.5,11)],sillons=[(13,39),(50,39),(24,16),(43,16)]);return t
def magnat():
    t=debut('hale');h='noir';veste(t,'noir','creme',7);t.forme([(29,54),(34,54),(36,70),(28,70)],'rouge',(1,1),None,False);traits(t,h,'brune','lui','fort','petit','epais','forte',y=27,ton=0,j=False);t.pose(24,13,['..lllll','.llll..'],{'l':('hale',4)});barbe(t,h,50);t.pose(46,34,['oo','oo'],{'o':('or',3)});return t
def demoiselle():
    t=debut('clair',3);h='brune';corps(t,'clair','rosev');col(t,'creme');noeud(t,'violet');traits(t,h,'brune')
    for P,o in(([(13,16),(18,16),(17,28),(12,36),(14,43),(11,49),(6,46),(8,40),(6,34),(11,26)],(15,14)),([(46,16),(51,16),(54,26),(59,34),(56,40),(58,46),(53,49),(50,43),(52,36),(47,28)],(49,14))):queue(t,P,h,o,7,24,[(o[0]+(-5 if o[0]<30 else 6),45),(o[0],33)],reflet=14)
    t.masse([(15,14),(50,14),(46,24),(43.5,20),(41.5,25),(38,20),(36,25.5),(32,20),(29.5,25.5),(26,20),(23,25),(20,20.5),(18.5,25),(16,26)],h,(33,3),[(38,20),(32,20),(26,20),(20,20.5)],reflet=30)
    t.forme([(16,15),(17,4),(25,-1),(38,-2),(47,4),(49,14)],'rosev');t.forme([(16,10),(32,7),(49,9),(49,15),(32,13),(16,16)],'violet',(1,1),(1,1));t.forme([(3,19),(14,15),(32,12),(50,13),(62,17),(60,21),(46,19),(30,18),(16,20),(5,23)],'rosev',(1,2),(1,1),porte=True)
    t.forme([(43,13),(45,5),(51,0),(58,0),(61,4),(56,5),(51,9),(47,14)],'creme');t.trait([(45,12),(49,6),(55,3)],('creme',2));return t
RANGS={'modest':[bucheron,etudiante,gamin,papi,salopette,mecano],'average':[institutrice,jardinier,infirmiere,papa,lyceenne,musicien],'wealthy':[perles,notable,cavaliere,capitaine,artiste,vigneron],'patron':[comtesse,baron,diva,heritier,magnat,demoiselle]}
# le mur chaud des portraits, en trois aplats
FOND=np.zeros((N,N,3),'u1');FOND[:]=(232,168,104);FOND[:34]=(240,184,120);FOND[:13]=(248,200,136)
if __name__=='__main__':
    ici=Path(__file__).resolve().parents[2]/'public/assets/ui';planche=Image.new('RGB',(6*266-10,4*266-10),(74,44,22))
    for j,(rang,L) in enumerate(RANGS.items()):
        bande=Image.new('RGBA',(6*N,N))
        for i,f in enumerate(L):q=f().image(FOND);bande.paste(q,(i*N,0));planche.paste(q.convert('RGB').resize((256,256),0),(i*266,j*266))
        bande.save(ici/f'families_{rang}.png')
    if len(sys.argv)>1:planche.save(sys.argv[1])
