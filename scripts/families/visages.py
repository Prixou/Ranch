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
def dos(t,h,bas=38,larg=0):# la masse de cheveux derrière la tête
    t.forme([(13,22),(11-larg,32),(12-larg,bas-4),(17-larg,bas),(46+larg,bas),(51+larg,bas-5),(51+larg,30),(50,16),(41,6),(22,6)],h,(3,2),None,fond=True)
def calotte(t,h,y=17):# le crâne couvert, sous les mèches
    t.forme([(13,y+7),(12.5,15),(18,7),(30,3.5),(42,5),(50,13),(51,y+9),(46,y+10),(42,y),(30,y-4),(19,y)],h,(3,2),None)
def meches(t,h,L):
    for P,l in L:t.meche(P,l,h)
