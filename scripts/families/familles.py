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
# les coiffures qui servent plusieurs fois
RAIE=[([(41,5),(49,13),(51,24),(48,34)],9),([(37,4),(46,10),(48,18),(45,27)],9),([(38,4),(37,13),(30,19),(18,23)],12),([(37,4),(26,5),(17,12),(13,25)],10)]
COURT=[([(40,7),(49,14),(50,23),(48,31)],8),([(38,5),(48,7),(54,9)],7),([(38,5),(45,12),(47,19),(45,25)],9),([(37,4),(39,12),(37,18),(33,22)],9),([(35,4),(31,11),(29,17),(24,21)],10),([(34,4),(23,7),(17,15),(14,25)],10),([(35,5),(25,2),(16,5)],7)]
FRANGE=[([(42,8),(50,16),(51,28),(50,38)],9),([(20,9),(13,18),(12,29),(13,39)],8),([(40,6),(46,12),(46,19),(44,25)],9),([(36,5),(39,12),(39,18),(36,23)],9),([(31,5),(31,12),(30,18),(28,23)],9),([(27,5),(24,11),(22,17),(21,23)],9),([(24,6),(18,11),(16,18),(16,25)],8)]
LONG=[([(42,8),(51,18),(53,36),(53,58)],12),([(44,12),(48,24),(49,40),(46,60)],9),([(20,9),(13,18),(12,36),(11,57)],11)]
MILIEU=[([(33,5),(43,9),(48,18),(48,31)],11),([(33,5),(39,12),(45,17),(46,25)],7),([(33,5),(23,7),(16,15),(14,29)],11),([(33,5),(27,11),(20,16),(17,23)],7)]
COTES=[([(46,15),(51,21),(51,30)],8),([(18,16),(13,21),(13,30)],6)]
def bucheron():
    t=debut('rose');h='brune';dos(t,h);corps(t,'rose','rouge',cou=7)
    for x in(12,22,40,50):t.trait([(x,50),(x-1,63)],('rouge',1),t.a&(t.c==R['rouge'][3]).all(2))
    t.trait([(5,60),(58,60)],('rouge',1),t.a&(t.c==R['rouge'][3]).all(2))
    traits(t,h,'vert','lui','fort','petit','epais','forte',y=26,ton=0,j=False)
    t.forme([(16,31),(19,37),(25,36),(31,37),(38,35),(45,28),(47,34),(45,44),(38,51),(29,54),(21,50),(16,42)],h)
    for P in([(20,41),(22,48)],[(28,46),(28,52)],[(36,42),(34,50)],[(42,38),(40,46)]):t.trait(P,(h,1))
    t.pose(24,41,['mmmmmm','.rrrr.'],{'m':(h,0),'r':('rose',2)});t.meche([(27,37),(21,37),(17,40)],5,h);t.meche([(27,37),(34,37),(39,40)],5,h);bonnet(t,'jean');return t
def bonnet(t,r):
    t.forme([(12,21),(13,9),(22,2),(32,0),(42,2),(50,9),(51,20),(40,17),(24,17)],r)
    for x in(20,27,34,41):t.trait([(x+1,4),(x,16)],(r,2))
    t.forme([(10,20),(20,16),(32,15),(44,16),(52,20),(52,25),(42,21),(30,20),(20,21),(11,26)],r,(1,2),(1,1))
def etudiante():
    t=debut('clair',4);h='chatain';t.forme([(33,5),(32,-2),(38,-6),(47,-4),(50,3),(46,9),(39,10)],h);dos(t,h,36);corps(t,'clair','turquoise');col(t,'turquoise','roule');traits(t,h,'brune','elle');calotte(t,h);meches(t,h,[([(42,8),(50,16),(50,27),(48,37)],8),([(38,5),(46,12),(47,20),(44,27)],9),([(36,5),(37,13),(32,20),(24,24)],11),([(34,5),(25,8),(18,14),(14,28)],10)]);return t
def gamin():
    t=debut('rose',2);h='roux';dos(t,h,34);corps(t,'rose','jaune');col(t,'rouge');traits(t,h,'bleu','lui','fin','rire',f='ronde',y=28)
    t.pose(20,35,['f.f','.f.'],{'f':('rose',1)});t.pose(34,35,['f.f','.f.'],{'f':('rose',1)});meches(t,h,[([(45,16),(50,21),(50,30)],7),([(42,14),(45,20),(43,26)],8),([(34,14),(35,20),(31,25)],8),([(26,14),(25,19),(21,25)],8),([(18,14),(15,20),(14,28)],7)])
    t.forme([(13,19),(14,8),(23,1),(34,-1),(45,3),(51,11),(51,20),(40,17),(24,17)],'bleu');t.trait([(33,0),(29,16)],('bleu',1));t.forme([(20,16),(34,14),(42,17),(34,21),(20,23),(8,25),(5,22),(10,18)],'rouge',(1,2),(1,1));return t
def papi():
    t=debut('rose');h='blanc';corps(t,'rose','marron',cou=6);col(t,'creme','chemise');traits(t,h,'bleu','petit','fort','petit','epais','ronde',y=29,ton=3,by=43)
    t.pose(24,14,['...lll','.lll..'],{'l':('rose',4)});meches(t,h,[([(28,37),(21,38),(15,42)],7),([(27,37),(34,37),(41,41)],7),([(45,14),(50,20),(50,28)],8),([(46,20),(52,27),(49,36)],8),([(19,14),(14,20),(14,29)],6)]);return t
def salopette():
    t=debut('clair');h='brune';corps(t,'clair','jaune');t.forme([(20,55),(24,57),(39,56),(43,54),(44,90),(20,90)],'jean')
    for a in([(17,51),(20,50),(25,59),(21,60)],[(41,48),(45,49),(42,59),(38,59)]):t.forme(a,'jean',(1,1),None,False)
    boutons(t,'or',22,(57,));boutons(t,'or',39,(57,));t.forme([(13,30),(4,33),(1,41),(5,50),(10,45),(14,38)],h);t.forme([(49,28),(57,31),(61,40),(57,49),(52,44),(48,37)],h);t.forme([(11,29),(15,28),(16,34),(12,35)],'rouge',(1,1),None);t.forme([(48,27),(52,27),(52,33),(48,33)],'rouge',(1,1),None)
    traits(t,h,'brune',b='rire',f='ronde');calotte(t,h);meches(t,h,FRANGE[2:]);return t
def mecano():
    t=debut('hale');h='blond';dos(t,h,34);t.peau='hale';veste(t,'jean','creme');traits(t,h,'bleu','lui','rond','coin','epais','forte',y=28,ton=1);t.pose(35,36,['ss.','.ss'],{'s':('noir',2)});calotte(t,h)
    meches(t,h,[([(43,12),(50,18),(50,28)],9),([(38,13),(47,8),(54,6)],10),([(33,13),(39,6),(45,1)],11),([(28,13),(29,6),(31,0)],11),([(23,15),(20,8),(17,3)],11),([(19,20),(14,14),(9,11)],10),([(40,8),(43,14),(41,21)],8),([(31,8),(30,14),(26,20)],8),([(24,8),(18,14),(14,25)],8)]);return t
def institutrice():
    t=debut('clair');h='roux';dos(t,h,60,2);veste(t,'turquoise','creme',5);traits(t,h,'vert',b='sourire');calotte(t,h);meches(t,h,LONG+MILIEU);lunettes(t,'violet');return t
def lunettes(t,r,c=0):
    L={'o':(r,c)};t.pose(30,26,['oooooooo','o......o','o......o','o......o','o......o','o......o','.oooooo.'],L);t.pose(16,26,['ooooooo','o.....o','o.....o','o.....o','o.....o','o.....o','.ooooo.'],L);t.pose(23,28,['ooooooo'],L);t.pose(38,28,['oooooo'],L)
def jardinier():
    t=debut('hale',2);h='gris';dos(t,h,35);corps(t,'hale','creme',cou=7);t.forme([(19,56),(43,55),(46,90),(17,90)],'vert')
    for a in([(16,50),(20,49),(24,59),(19,60)],[(42,48),(46,49),(43,59),(38,59)]):t.forme(a,'vert',(1,1),None,False)
    traits(t,h,'brune','lui','fort','petit','epais','ronde',y=28,by=43);meches(t,h,COTES+[([(28,38),(22,38),(16,42)],7),([(27,38),(34,38),(40,42)],7)])
    t.forme([(14,18),(16,7),(24,1),(34,0),(44,4),(49,12),(50,20)],'paille');t.forme([(14,16),(32,12),(50,14),(50,19),(32,17),(14,21)],'rouge',(1,1),(1,1));t.forme([(1,21),(14,17),(32,15),(50,16),(63,20),(60,24),(46,22),(30,21),(16,23),(4,26)],'paille',(1,2),(1,1));return t
def infirmiere():
    t=debut('clair');h='noir';t.forme([(48,20),(57,20),(62,30),(60,44),(54,51),(54,38),(48,31)],h);corps(t,'clair','turquoise');t.forme([(24,48),(31,55),(38,47),(40,50),(31,60),(22,52)],'creme',(1,1),None);t.pose(43,56,['.c.','ccc','.c.'],{'c':('rouge',3)})
    traits(t,h,'violet');calotte(t,h);meches(t,h,FRANGE[2:]);t.forme([(47,17),(52,18),(52,24),(47,24)],'rosev',(1,1),None);return t
def papa():
    t=debut('rose');h='chatain';dos(t,h,34);corps(t,'rose','bleu',cou=6);col(t,'creme','chemise');traits(t,h,'brune','lui','rond','sourire','epais','forte',y=28);calotte(t,h);meches(t,h,COURT);return t
def lyceenne():
    t=debut('clair');h='blond';dos(t,h,60,1);corps(t,'clair','rosev');col(t,'creme');traits(t,h,'bleu',b='rire',ton=2);calotte(t,h);meches(t,h,LONG+FRANGE[2:]);t.forme([(12,19),(18,8),(30,3),(43,5),(51,15),(48,17),(41,9),(30,7),(20,11),(15,20)],'turquoise',(1,1),(1,1));return t
def musicien():
    t=debut('brun',4);h='noir';t.forme([(11,22),(7,12),(14,2),(26,-3),(40,-3),(52,3),(56,14),(53,27),(47,32),(15,30)],h);corps(t,'brun','jaune',cou=6);col(t,'jaune','roule');traits(t,h,'brune','lui','rond','rire','epais','forte',y=28,cil='noir',ton=0)
    t.forme([(13,25),(9,16),(13,5),(22,-1),(34,-3),(46,0),(54,9),(54,22),(49,27),(46,18),(40,14),(30,13),(21,15),(17,20)],h)
    for x,y in((16,8),(23,4),(31,2),(39,4),(46,8),(20,12),(28,8),(36,9),(43,13),(49,17)):t.pose(x,y,['.ll','l..'],{'l':(h,3)});t.pose(x+2,y+2,['.d','d.'],{'d':(h,1)})
    t.forme([(45,24),(52,24),(54,31),(51,37),(45,36)],'rouge');t.trait([(50,24),(55,14)],('rouge',2),ep=2);return t
def perles():
    t=debut('clair');h='blond';dos(t,h,44,2);corps(t,'clair','vert');t.pose(22,51,['o...............o','.o.............o.','..oo.........oo..','....ooooooooo....'],{'o':('creme',4)});traits(t,h,'vert',b='levres',s='haut',ton=2);calotte(t,h);meches(t,h,[([(42,8),(51,16),(54,30),(48,43)],11),([(20,9),(12,18),(9,30),(15,42)],10)]+RAIE[1:3]);t.pose(47,36,['oo','oo'],{'o':('creme',4)});return t
def notable():
    t=debut('rose');h='gris';dos(t,h,34);veste(t,'marron','creme');noeud(t,'rouge');traits(t,h,'bleu','petit','fort','petit','epais','forte',y=29,by=42);calotte(t,h,15);meches(t,h,[([(41,5),(49,12),(51,22),(49,31)],9),([(30,5),(41,6),(47,13),(46,22)],11),([(29,5),(20,8),(15,15),(14,25)],10)]);t.forme([(24,43),(31,43),(31,48),(28,51),(25,48)],h);meches(t,h,[([(27,38),(22,38),(18,41)],6),([(27,38),(33,38),(38,41)],6)])
    t.pose(30,27,['oooooooo','o......o','o......o','o......o','o......o','.oooooo.'],{'o':('or',2)});t.pose(16,27,['ooooooo','o.....o','o.....o','o.....o','o.....o','.ooooo.'],{'o':('or',2)});t.pose(23,29,['ooooooo'],{'o':('or',2)});return t
def noeud(t,r):t.forme([(23,52),(31,55),(31,58),(23,61)],r,(1,1),(1,1),False);t.forme([(39,51),(31,55),(31,58),(40,61)],r,(1,1),(1,1),False);t.forme([(29,54),(33,54),(33,59),(29,59)],r,(1,1),None,False)
def cavaliere():
    t=debut('clair');h='chatain';dos(t,h,38);veste(t,'rouge','creme',5);traits(t,h,'vert',s='droit',b='coin');calotte(t,h);meches(t,h,RAIE)
    for i in range(5):t.forme([(46+i*.8,33+i*5),(52+i*.8,32+i*5),(54+i*.6,37+i*5),(50,40+i*5),(46,38+i*5)],h,(2,1),(1,1))
    t.forme([(47,55),(54,55),(54,59),(47,59)],'vert',(1,1),None);return t
def capitaine():
    t=debut('hale',2);h='blanc';dos(t,h,36);veste(t,'nuit','creme',7);traits(t,h,'bleu','lui','fort','petit','epais','forte',y=27,ton=3,j=False)
    t.forme([(16,31),(19,37),(25,36),(31,37),(38,35),(45,28),(47,34),(45,43),(38,49),(29,52),(21,48),(16,41)],h);t.pose(24,41,['mmmmmm','.rrrr.'],{'m':(h,1),'r':('hale',2)})
    for P in([(20,41),(22,46)],[(28,45),(28,50)],[(36,42),(34,48)],[(42,38),(40,45)]):t.trait(P,(h,1))
    meches(t,h,[([(27,37),(21,37),(17,40)],5),([(27,37),(34,37),(39,40)],5)]);t.forme([(9,13),(14,4),(28,0),(44,1),(54,8),(54,15),(40,15),(20,16)],'creme');t.forme([(13,14),(32,12),(51,14),(51,20),(32,18),(13,20)],'nuit',(1,1),(1,1));t.forme([(13,19),(28,17),(42,19),(34,23),(20,24),(11,25)],'noir',(1,1),(1,1));t.pose(25,12,['.oo.','oooo','.oo.','o..o','.oo.'],{'o':('or',3)});boutons(t,'or',20,(60,));boutons(t,'or',41,(60,));return t
def artiste():
    t=debut('clair',3);h='noir';dos(t,h,43,1);m=corps(t,'clair','creme')
    for y in(54,58,62):t.met(m&(np.arange(N)[:,None]//2==y//2)&(t.c!=R['creme'][0]).any(2),R['bleu'][1])
    t.forme([(22,48),(31,53),(40,47),(42,51),(33,57),(21,53)],'rouge',(1,1),(1,1));traits(t,h,'brune',b='coin');calotte(t,h);meches(t,h,FRANGE);t.forme([(8,13),(12,4),(24,-1),(40,-2),(54,3),(57,10),(50,14),(32,12),(15,17)],'rouge');t.trait([(33,0),(35,-4)],('rouge',0),ep=2);return t
def vigneron():
    t=debut('hale');h='chatain';dos(t,h,34);veste(t,'kaki','creme');traits(t,h,'vert','lui','fort','sourire','epais','forte',y=28,by=42);meches(t,h,COTES+[([(28,38),(22,37),(17,38),(16,36)],6),([(27,38),(34,37),(39,38),(41,35)],6)])
    t.forme([(14,18),(15,7),(23,2),(32,4),(42,1),(50,8),(51,19)],'creme');t.forme([(14,14),(32,11),(51,13),(51,18),(32,16),(14,19)],'marron',(1,1),(1,1));t.forme([(4,21),(14,17),(32,15),(50,16),(61,19),(59,23),(46,21),(30,20),(16,22),(6,25)],'creme',(1,2),(1,1))
    for x,y in((45,57),(48,57),(46,60)):t.pose(x,y,['ab','bb'],{'a':('violet',4),'b':('violet',2)})
    return t
def comtesse():
    t=debut('clair',5);h='gris';t.forme([(20,10),(18,0),(26,-7),(40,-7),(47,1),(45,10)],h);dos(t,h,36);corps(t,'clair','violet');t.pose(23,51,['o.............o','.oo.........oo.','...oooo.oooo...','.......t.......'],{'o':('or',3),'t':('turquoise',3)})
    traits(t,h,'violet','mi',s='haut',b='levres');calotte(t,h);meches(t,h,[([(38,6),(48,11),(50,20),(48,30)],10),([(37,6),(43,13),(45,19),(45,25)],8),([(37,7),(35,15),(28,19),(18,23)],11),([(35,6),(24,8),(17,14),(14,27)],10)]);t.pose(21,4,['..t.....o.....t..','.ooo...ooo...ooo.','ooooooooooooooooo'],{'o':('or',3),'t':('turquoise',4)});t.pose(46,36,['o','t','t'],{'o':('or',3),'t':('turquoise',3)});return t
def baron():
    t=debut('rose',5);h='gris';dos(t,h,34);veste(t,'nuit','creme');noeud(t,'noir');traits(t,h,'bleu','petit','fort','petit','epais','ronde',y=29,by=43);meches(t,h,COTES+[([(28,38),(21,40),(15,37),(14,33)],6),([(27,38),(34,40),(41,37),(43,32)],6)])
    t.pose(30,27,['.ooooo.','o.....o','o.....o','o.....o','o.....o','.ooooo.','......o','......o'],{'o':('or',3)});t.forme([(17,17),(16,-6),(48,-6),(48,17)],'nuit',(4,2),(3,2),False);t.forme([(16,12),(32,10),(48,11),(48,17),(32,15),(16,18)],'rouge',(1,1),(1,1));t.forme([(7,18),(18,17),(32,15),(47,16),(57,17),(55,22),(44,21),(30,20),(17,22),(9,23)],'nuit',(1,2),(1,1));return t
def diva():
    t=debut('clair');h='blond';dos(t,h,56,3);corps(t,'clair','rouge',[(8,90),(9,60),(14,56),(24,56),(31,59),(39,56),(48,55),(54,60),(55,90)]);t.forme([(14,54),(24,49),(39,48),(49,53),(47,57),(31,59),(17,58)],'clair',(3,2),None,contour=1);t.forme([(6,57),(12,51.5),(21,54),(31,57),(41,54),(50,50.5),(57,55),(56,61),(43,59.5),(31,62.5),(20,60),(8,62)],'creme');[t.pose(x,y,['.l','l.'],{'l':('creme',2)}) for x,y in((13,55),(20,57),(27,58),(36,58),(43,56),(50,54))];traits(t,h,'bleu',b='levres',s='haut',ton=2);t.pose(33,40,['m'],{'m':('brune',0)});calotte(t,h);meches(t,h,[([(42,8),(52,17),(51,30),(56,42),(51,53)],11),([(20,9),(11,19),(13,31),(7,42),(12,52)],10)]+RAIE[1:]);return t
def heritier():
    t=debut('clair');h='chatain';dos(t,h,43,1);veste(t,'bleu','creme',5);[t.forme([(31-w,y),(31,y-2.5),(31+w,y),(31+w-.5,y+4.5),(31+w*.3,y+3.5),(31,y+5.5),(31-w*.4,y+3.5),(31-w+.5,y+4.5)],'creme',(2,1),(1,1)) for w,y in((7,59),(6,54.5),(5,50))];t.forme([(28.5,49),(33.5,49),(33.5,52.5),(28.5,52.5)],'turquoise',(1,1),(1,1),contour=0);traits(t,h,'bleu','lui','fin','coin','droit',y=28);calotte(t,h);meches(t,h,[([(42,7),(51,17),(50,29),(54,42)],10),([(20,9),(12,18),(13,30),(9,41)],8)]+RAIE[1:3]+[RAIE[3]]);return t
def magnat():
    t=debut('hale');h='noir';veste(t,'noir','creme',7);t.forme([(29,54),(34,54),(36,70),(28,70)],'rouge',(1,1),None,False);traits(t,h,'brune','lui','fort','petit','epais','forte',y=27,ton=0,j=False);t.pose(24,14,['...llll','.llll..'],{'l':('hale',4)})
    t.forme([(16.5,33),(20,38),(26,37),(33,37),(40,34),(44,28),(46,33),(43.5,42),(37,48),(28,51),(21,47),(17,41)],h);t.pose(24,41,['mmmmmm','.rrrr.'],{'m':(h,0),'r':('hale',2)});meches(t,h,[([(27,37),(22,37),(18,40)],5),([(27,37),(33,37),(38,40)],5)]);t.pose(46,34,['oo','oo'],{'o':('or',3)});return t
def demoiselle():
    t=debut('clair',3);h='brune';corps(t,'clair','rosev');col(t,'creme');noeud(t,'violet');traits(t,h,'brune');calotte(t,h);meches(t,h,FRANGE[2:]+[([(45,18),(54,25),(49,33),(56,40),(51,50)],8),([(17,18),(9,25),(13,33),(6,41),(10,50)],7)])
    t.forme([(16,15),(17,4),(25,-1),(38,-2),(47,4),(49,14)],'rosev');t.forme([(16,10),(32,7),(49,9),(49,15),(32,13),(16,16)],'violet',(1,1),(1,1));t.forme([(3,19),(14,15),(32,12),(50,13),(62,17),(60,21),(46,19),(30,18),(16,20),(5,23)],'rosev',(1,2),(1,1));t.meche([(43,12),(50,3),(59,2),(61,8)],8,'creme');return t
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
