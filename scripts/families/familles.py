# Les 24 familles, style B : grands yeux, visage de face. Six par niveau de moyens.
import numpy as np
import pinceau as P;P.OPT.update({'yeux':1})
from pinceau import *
from visages import visage,yeux,sourcils,nez,bouche,joues,meches,buste,ROND,RONDE,CARRE,FIN
Y,X=np.mgrid[0:64,0:64];rondm=lambda B:np.any([np.hypot(X+.5-a,Y+.5-b)<r for a,b,r in B],0)
IN=lambda t,c=None:(t.lev>0.95)&((t.col==c) if c else True)
# --- cheveux : (derrière, devant)
def ar_long(t,c,l=56,e=-.5):t.forme([(16,18),(13.5,30),(12.5,44),(14,l),(20,l+2),(44,l+2),(50,l),(51,44),(49.5,30),(47,18)],c,7,e,None);meches(t,[([(16,36),(15.5,46),(17,l-2)],1.6),([(47,34),(48.5,45),(47,l-2)],1.2),([(19,40),(19,50)],3.6)],IN(t))
def ar_court(t,c):t.forme([(16,18),(15.5,30),(19,37),(44,37),(47.5,30),(47,18)],c,5,-1,None)
def ar_ondes(t,c,l=54):
    m=rondm([(17,22,6),(14.5,30,5.5),(15.5,38,6),(13.5,46,5.5),(16,l-2,5.5),(46,22,6),(49,30,5.5),(47.5,38,6),(50,46,5.5),(47.5,l-2,5.5)])|((X>17)&(X<46)&(Y>20)&(Y<46));t.forme(m,c,6,-.3,None);meches(t,[([(12,30),(14,26),(17,25)],4),([(13,46),(12,42),(15,38)],4),([(16,52),(18,46),(15,41)],1.6),([(50,46),(47,41),(50,35)],1.6),([(45,36),(48,31),(46,26)],3.6)],IN(t))
FR={
 'raie':([(16.5,31),(14.8,22),(16.5,13),(22.5,7),(31,4.8),(40,6.5),(46.5,12.5),(48,22),(46,32),(43.8,26),(42,20),(36,18),(29,15),(23,19),(20,24)],[([(27,8),(21,13),(18,21)],4.4),([(30,8),(37,11),(43,17)],4),([(28,12),(35,14),(41,18)],1.8),([(26,12),(22,17)],2)]),
 'frange':([(16,33),(14.5,22),(17,12),(23.5,6.5),(32,5),(41,7),(47,13),(49,23),(47,34),(44.5,30),(43.5,23.5),(38,24.5),(31,24),(24,24.5),(19.5,23.5),(18.5,31)],[([(28,8),(22,14),(21,22)],4.4),([(32,8),(29,15),(29,22)],2),([(36,9),(38,16),(37,22)],3.8),([(42,12),(43,20)],1.8),([(25,12),(25,21)],2.2)]),
 'milieu':([(16,34),(14.5,23),(16.5,13),(23,7),(31,5.5),(40,7),(46.5,13),(48.5,23),(47,35),(44,29),(42,22),(37,17),(31,12.5),(25,17),(20.5,22),(18.8,29)],[([(31,6),(31,12)],.8),([(28,9),(21,15),(17.5,24)],4.4),([(26,13),(20,20)],2),([(35,9),(42,15),(46,24)],3.6),([(37,13),(43,21)],1.8)]),
 'brosse':([(17,29),(15.5,20),(16.5,12),(19,8),(22,9),(25,5.5),(28,8),(32,4.5),(35,7.5),(39,5),(41,8.5),(45,8.5),(47,13),(48,21),(45.5,30),(43.5,24),(41.5,19),(36,17),(31,18.5),(26,17),(21.5,19),(19.5,24)],[([(21,11),(19,17)],4),([(26,8),(24,14)],4.2),([(33,7),(31,14)],4),([(39,8),(38,14)],3),([(43,12),(44,20)],1.7)]),
 'meche':([(16.5,31),(14.5,21),(17,12),(22,6),(30,3),(40,4),(47,10),(49,20),(46.5,31),(44,26),(42.5,20),(38,20.5),(31,19),(25,23),(19.5,25.5),(18.8,29)],[([(33,5),(24,10),(18,20)],4.4),([(37,7),(28,13),(22,21)],2),([(40,8),(33,14),(28,19)],3.8),([(43,11),(44,19)],1.8)]),
 'arriere':([(17,27),(15.5,19),(18,10.5),(24,5.5),(32,4),(41,6),(47,11.5),(48,20),(45.5,28),(43.5,21),(39.5,15.5),(32,13.5),(24,15),(20,20)],[([(21,15),(23,9),(29,6)],4.4),([(28,13),(30,8),(34,6)],2),([(34,13),(37,9),(40,8)],3.8),([(40,15),(44,13)],1.8)]),
 'boucles':None}
def devant(t,c,g):
    if g=='boucles':
        m=rondm([(18,24,4),(17,17,5),(21,11,5.5),(28,8,5.5),(36,8,5.5),(43,12,5.5),(46.5,18,5),(46,25,4.2),(25,17,4),(32,16,4.2),(39,17,4)]);t.forme(m,c,5,.2,(0,2))
        for a,b in((17,17),(21,11),(28,8),(36,8),(43,12),(32,16),(25,17),(46,19),(39,17)):t.ligne([(a-3,b),(a-1.5,b-2.5),(a+1.5,b-2)],4.3,dans=IN(t));t.ligne([(a+2.5,b+1),(a+.5,b+3)],1.6,dans=IN(t))
        return
    p,l=FR[g];m=t.forme(p,c,7,.2,(0,2));meches(t,l,m&(t.lev>.95))
# --- tenues
def col_chemise(t,c='ivoire'):t.forme([(24,47),(32,54),(41,47),(44,51),(37,57),(32,54.5),(27,57),(21,51)],c,3,0,(0,1))
def pull(t,p,c,col='rond',c2='ivoire',cote=True):
    b=buste(t,p,c)
    if cote:[t.ligne([(x,53),(x-(31-x)*.05,66)],2.1 if x<40 else 1.5,dans=IN(t,c)) for x in range(8,60,4)]
    if col=='rond':t.forme([(23,48),(32,55),(41,48),(43,51),(33,58.5),(21,51.5)],c,3,.4,(0,1))
    if col=='roule':t.forme([(23.5,43),(31,46),(39.5,43),(42,50),(33,54.5),(22,50.5)],c,5,.3,(0,2))
    if col=='chemise':col_chemise(t,c2)
def veste(t,p,c,c2='ivoire',cr=None,biais=0):
    buste(t,p,c,[(2,66),(4,57),(13,52),(23,48),(32,52),(42,48),(52,52),(59,57),(61,66)]);t.forme([(24,47),(32,53),(41,47),(43,51),(34,67),(30,67),(22,51)],c2,4,0,(0,1))
    if cr:t.forme([(29.5,53),(35.5,53),(34.5,57),(37,67),(28.5,67),(31,57)],cr,3,0,(1,1))
    t.forme([(22,48),(27,57),(31,67),(16,67),(18,59),(15,55)],c,4,.7,(1,1));t.forme([(43,48),(38,57),(34.5,67),(50,67),(47,59),(50,55)],c,4,0,(0,1))
def carreaux(t,c):
    for y in(56,61):t.ligne([(4,y),(60,y)],1.5,dans=IN(t,c),lis=False)
    for x in(9,17,47,55):t.ligne([(x,50),(x,66)],1.8,dans=IN(t,c),lis=False)
def raies(t,c,c2,pas=5):
    for y in range(53,66,pas):t.ligne([(2,y),(62,y)],3.6,c2,2,dans=IN(t,c),lis=False)
def noeud(t,c,x=32,y=54):t.forme([(x-7,y-3),(x,y),(x+7,y-3),(x+7,y+4),(x,y+1.5),(x-7,y+4)],c,3,0,(0,1));t.pose(x-1,y,['ab','bb'],{'a':(c,4),'b':(c,1.5)})
def fourrure(t,c='ivoire'):t.forme(rondm([(13,54,4.6),(18,51.5,4.6),(24,52.5,4.6),(28,56.5,4.6),(33,58.5,4.6),(38,56.5,4.6),(43,52.5,4.6),(48,51.5,4.6),(53,54,4.6)]),c,5,0,(1,3));[t.ligne([(a,q-2),(a+1,q+2)],2.2,dans=IN(t,c)) for a,q in((16,53),(21,51),(26,54),(31,58),(36,58),(41,54),(46,51),(51,53))]
def perles(t,c='ivoire',y=50):
    for a,b in((23,0),(25,1.6),(27,3),(29,4),(31,4.6),(33,4.6),(35,4),(37,3),(39,1.6),(41,0)):t.pose(a,int(y+b),['ab','bb'],{'a':(c,5),'b':(c,2.6)})
def bijou(t,x,y,c):t.pose(x-2,y,['.aaa.','abcbd','abbbd','.ddd.'],{'a':('or',4),'b':(c,3),'c':(c,5),'d':('or',1.5)})
def boucleo(t,c,y=36):
    for x in(17,45):t.pose(x-1,y,['.a.','abb','.b.'],{'a':(c,5),'b':(c,2.6)})
def lunettes(t,c='bois',rond_=True):
    a,b=(3.4,2.2) if c=='or' else (1.3,.7)
    for x0 in(19,31):t.pose(x0,26,['.ooooooo.']+['o.......o']*7+['.OOOOOOO.'],{'o':(c,a),'O':(c,b)});t.pose(x0+1,28,['h'],{'h':('blanc',5)})
    t.pose(28,29,['ooo'],{'o':(c,a)});t.ligne([(40,29),(43,29)],b,c,dans=IN(t))
def barbe(t,c,l=52,bouch=True,e=0):
    m=t.forme([(17.8,29),(20,35.5),(25,37),(31,36),(37,37),(41.5,34.5),(44,28),(45.3,36),(42.5,44.5),(38,l-3),(32,l),(26,l-2.5),(20.5,45),(17.5,38)],c,7,e,(1,3));meches(t,[([(23,41),(24,46)],1.8),([(28,43),(29,l-3)],1.8),([(35,43),(35,l-4)],1.8),([(25,41),(26,46)],4),([(32,43),(32,l-4)],4)],m&(t.lev>.95))
    t.pose(26,40,['l.....l','.lrrrl.','..rrr..'],{'l':('bordeaux',.6),'r':('brique',3)})
def moustache(t,c,y=36,g=0):
    p=[[(21,y+3),(24,y),(29,y-.5),(34,y),(37.5,y+3),(33,y+3.6),(29.2,y+2.4),(25.5,y+3.6)],[(17.5,y),(20,y+1.8),(24,y-.6),(29,y-.8),(34.5,y-.6),(38.5,y+1.8),(41.5,y-.5),(40,y+4),(34,y+4.4),(29.2,y+2.6),(24.5,y+4.4),(18.5,y+4)]][g];t.forme(p,c,3,.2,(0,1),trait=.5);t.ligne([(29,y),(29,y+2)],1)
def tete(t,p,f,iris,genre,cs,bou='sourire',n=2,br=['.xxxx.','xx..xx'],lv=1.4,rous=False,jo=True,nx=27):
    visage(t,p,f);yeux(t,p,iris,genre,y=28)
    if jo:joues(t,p,19,36,35)
    nez(t,p,nx-(1 if n==1 else 0),34 if n==2 else 33,n)
    if bou:bouche(t,p,26,40,bou)
    sourcils(t,cs,21,32,25,br,lv)
    if rous:
        for x,y in((22,36),(24,37),(26,36),(33,36),(35,37),(37,36)):t.lev[y,x]=2.4
T=[];N_=[]
def fam(nom):
    def d(f):T.append(f);N_.append(nom);return f
    return d
# ===== modestes
@fam('Bûcheron')
def a1():
    t=Toile();p='rose';ar_court(t,'cbrun');buste(t,p,'brique');carreaux(t,'brique');col_chemise(t,'brique');tete(t,p,CARRE,'vert','doux','cbrun',None,1);barbe(t,'cbrun',52);moustache(t,'cbrun',36,1)
    t.forme([(16.5,24),(16,15),(20,8),(27,4.5),(35,4.5),(43,8),(47,15),(46.5,24)],'jean',8,0,None);[t.ligne([(x,6),(x+(x-31)*.12,17)],1.8,dans=IN(t,'jean')) for x in range(20,46,4)];t.forme([(15.5,17),(31,15),(47.5,17),(47.8,24),(31,21.5),(15.3,24)],'jean',4,.4,(0,2),droit=True);t.forme(rondm([(31.5,3.5,4)]),'ivoire',4,0,None);return t
@fam('Étudiante')
def a2():
    t=Toile();p='clair';m=t.forme(rondm([(31,4,7),(26,6,4.5),(37,5,5)]),'chatain',5,0,None);meches(t,[([(26,4),(30,1),(35,3)],4),([(28,8),(33,6),(37,8)],1.6)],m);ar_court(t,'chatain');pull(t,p,'gris','roule');tete(t,p,ROND,'bois','cils','chatain','sourire',2,rous=True);devant(t,'chatain','milieu')
    t.forme([(17,28),(20,28),(19.5,41),(17.5,43),(16,36)],'chatain',2,.3,(1,0));t.forme([(43.5,28),(46.5,28),(47,37),(45,43),(43.6,40)],'chatain',2,-.3,None);return t
@fam('Gamin à casquette')
def a3():
    t=Toile();p='rose';ar_court(t,'blond');buste(t,p,'ivoire',[(9,66),(11,59),(17,55),(26,52),(32,55),(39,52),(47,55),(53,59),(55,66)]);raies(t,'ivoire','brique');f=[(17,30),(17,22),(22,16),(31,15),(40,16.5),(45,23),(45.5,32),(43,40),(38,45.5),(31,48),(24.5,46),(19,41),(17.2,36)]
    visage(t,p,f);yeux(t,p,'bleu','rond',y=29);joues(t,p,18,37,37);nez(t,p,27,36,2);bouche(t,p,26,41,'grand');sourcils(t,'chatain',21,32,26,['.xxxx.','xx....'],2)
    for x,y in((22,37),(24,38),(35,38),(37,37)):t.lev[y,x]=2.4
    t.forme([(16.5,31),(15,22),(20,19),(24,26),(27,20),(31,25.5),(35,20),(39,25),(43,20),(47.5,23),(45.8,32),(43.5,27),(19.5,27)],'blond',4,0,(0,2));h=t.forme([(14.5,22),(16,12),(23,6),(32,4.5),(41,6.5),(47,12.5),(48.5,22),(31,18.5)],'bleu',9,0,(0,2));meches(t,[([(31,5),(31,18)],1.6),([(23,7),(20,18)],1.8),([(40,7),(43,18)],1.6)],h&(t.lev>.95));t.forme([(12,22),(20,18.5),(31,17.3),(42,18.5),(50.5,22),(47,25),(38,22),(31,21.3),(23,22),(15.5,25)],'brique',4,.2,(0,2));return t
@fam('Papi en gilet')
def a4():
    t=Toile();p='clair';t.forme([(15.5,20),(14,28),(17,36),(21,36),(42,36),(46,36),(49,28),(47,20)],'blanc',5,-.5,None);veste(t,p,'kaki','ivoire',None);t.pose(32,60,['ab','bb'],{'a':('bois',4),'b':('bois',2)});tete(t,p,RONDE,'bleu','doux','blanc','sourire',1,['xxxxx.','xxx.xx'],3);t.ligne([(24,18.5),(31,17.5),(38,18.5)],2.6,dans=IN(t,p));t.ligne([(23,21.5),(31,20.5),(39,21.5)],2.7,dans=IN(t,p));lunettes(t,'bois');moustache(t,'blanc',37)
    for q in([(16.5,18),(14.5,24),(15,31),(18.5,34),(19.5,28),(19,22)],[(44,19),(47.5,21),(48.5,28),(46.5,34),(43.8,31),(43.5,24)]):t.forme(q,'blanc',4,0,(1,1))
    return t
@fam('Fille en salopette')
def a5():
    t=Toile();p='clair';t.forme([(15.5,18),(14,30),(15,41),(20,43),(44,43),(48.5,40),(49,30),(47.5,18)],'cbrun',6,-.5,None);buste(t,p,'jaune');t.forme([(24,48),(32,53.5),(41,48),(42,51),(33,57),(23,51)],'jaune',2,.5,(0,1));t.forme([(22,66),(23,58),(41,58),(43,66)],'jean',4,0,(0,1))
    t.forme([(17,49),(21,48),(26,58),(26,62),(23,62)],'jean',2,.5,(1,1),droit=True);t.forme([(44,48),(48,49),(43,62),(39.5,62),(39.5,58)],'jean',2,0,(1,1),droit=True);[t.pose(x,59,['aa','ab'],{'a':('or',4),'b':('or',2)}) for x in(23,40)];tete(t,p,ROND,'cbrun','rond','cbrun','grand',2);devant(t,'cbrun','frange');t.pose(41,17,['a..a','.aa.','.aa.','a..a'],{'a':('jaune',4)});return t
@fam('Mécano')
def a6():
    t=Toile();p='rose';ar_court(t,'blond');veste(t,p,'jean','brique');tete(t,p,CARRE,'bleu','vif','chatain','coin',1,['.xxxxx','xx....'],1.6);[t.ligne([(x,y),(x,y+1)],2.6,dans=IN(t,p)) for x,y in((23,43),(26,44),(30,45),(34,44),(37,42))];devant(t,'blond','brosse');t.ligne([(35,41),(38,40)],1.6,'gris',dans=IN(t));return t
# ===== moyennes
@fam('Institutrice')
def b1():
    t=Toile();p='rose';ar_ondes(t,'roux');veste(t,p,'turquoise','ivoire');t.pose(31,56,['a','.','.'],{'a':('or',3)});tete(t,p,ROND,'vert','cils','roux','sourire',2,rous=True);devant(t,'roux','raie');lunettes(t,'prune');return t
@fam('Jardinier')
def b2():
    t=Toile();p='dore';ar_court(t,'gris');buste(t,p,'ivoire');[t.ligne([(x,50),(x,66)],3,'bleu',1.4,dans=IN(t,'ivoire'),lis=False) for x in range(6,60,6)];t.forme([(19,66),(22,55),(42,55),(46,66)],'kaki',5,0,(0,1));t.forme([(20,48),(23,47.5),(25,56),(21.5,57)],'kaki',2,.3,(1,0),droit=True);t.forme([(41,47.5),(44,48),(43,57),(39.5,56)],'kaki',2,0,(1,0),droit=True);tete(t,p,CARRE,'bois','doux','gris','sourire',1,['.xxxxx','xxx.xx'],1.8);t.ligne([(23,20),(39,20)],2.4,dans=IN(t,p));moustache(t,'gris',37,1)
    c=t.forme([(17,16),(18,7),(24,2.5),(32,1),(40,2.5),(45.5,7.5),(47,16)],'paille',8,0,None);[t.ligne([(17,y),(47,y)],2,dans=c&(t.lev>.95)) for y in(5,8)];t.forme([(17,11),(31,9.5),(47,11),(47,16),(31,15),(17,16)],'vert',3,0,None,droit=True);c=t.forme([(5,21),(12,16),(21,14.5),(32,14),(43,14.5),(53,16.5),(60,21.5),(50,22),(41,19.5),(32,19),(22,19.5),(13,22)],'paille',4,0,(0,3));[t.ligne([(x,15),(31+(x-31)*1.4,22)],2,dans=c&(t.lev>.95)) for x in range(8,60,5)];return t
@fam('Infirmière')
def b3():
    t=Toile();p='clair';t.forme([(44,14),(52,15),(56,23),(54,34),(50,41),(47.5,35),(48,26),(44,22)],'noir',5,-.2,None);ar_court(t,'noir');veste(t,p,'blanc','turquoise');t.pose(44,59,['.aa.','aaaa','aaaa','.aa.'],{'a':('brique',3)});t.pose(45,59,['a','a','a','a'],{'a':('blanc',5)}) if 0 else None;tete(t,p,ROND,'cbrun','cils','noir','sourire',2,lv=.9);devant(t,'noir','frange');t.forme([(43,14),(46,12),(48.5,15.5),(46,18.5)],'turquoise',2,.3,None);return t
@fam('Papa en pull')
def b4():
    t=Toile();p='rose';ar_court(t,'chatain');pull(t,p,'bleu','chemise');tete(t,p,CARRE,'bois','vif','chatain','grand',0,['.xxxxx','xxx.xx'],1.2);m=IN(t,p)&(Y>38)&(((X+Y)%3)==0)&((X<25)|(X>34)|(Y>43));t.lev[m]=np.maximum(t.lev[m]-.6,1);devant(t,'chatain','meche');return t
@fam('Lycéenne')
def b5():
    t=Toile();p='clair';ar_long(t,'blond',57);pull(t,p,'crose','rond',cote=False);t.pose(29,60,['a.a.a','aaaaa','.aaa.','..a..'],{'a':('ivoire',4)});tete(t,p,ROND,'bleu','cils','blond','grand',2,lv=1.6);devant(t,'blond','milieu');t.forme([(17,17),(23,10.5),(31,8.5),(39,10.5),(45.8,16.5),(47,13.5),(40,7.5),(31,5.3),(22,7.5),(16,14)],'turquoise',3,.3,(0,1));return t
@fam('Musicien')
def b6():
    t=Toile();p='fonce';pull(t,p,'jaune','roule');tete(t,p,ROND,'cbrun','doux','noir','grand',1,['.xxxxx','xx..xx'],.8);h=rondm([(18,22,4),(18,15,5),(22,9,6),(29,6,6.5),(36,6.5,6.5),(42,10.5,6),(46,16,5),(46,23,4)])|((Y<17)&(Y>8)&(X>18)&(X<45));t.forme(h,'noir',7,0,(0,2));r=np.random.default_rng(1)
    for a,b in r.uniform((17,3),(46,17),(26,2)):t.ligne([(a,b),(a+1.4,b-.4)],3.4 if b<11 else 1.5,dans=IN(t,'noir')&h)
    t.forme([(14.5,28),(17,25.5),(19,28),(19,34),(17,36.5),(14.5,34)],'brique',3,0,(1,0));t.forme([(43.5,28),(46,25.5),(48,28),(48,34),(46,36.5),(43.5,34)],'brique',3,-.3,None);t.ligne([(16,26),(17,12),(24,3),(32,.8),(40,3),(47,12),(47,26)],2,'brique',2.2,dans=np.ones((64,64),bool));return t
# ===== aisées
@fam('Dame aux perles')
def c1():
    t=Toile();p='clair';t.forme([(16,16),(13,28),(13.5,40),(19,44),(23,41),(41,41),(46,44),(50.5,39),(50,27),(47.5,16)],'blond',7,-.3,None);buste(t,p,'vert');t.forme([(22,48),(32,60),(42,48),(43.5,46.5),(20.5,46.5)],p,4,.2,None,trait=False);t.ligne([(21,48),(32,61),(43,48)],1,'vert',1.6,dans=IN(t));tete(t,p,FIN,'vert','cils','chatain','levres',0);devant(t,'blond','raie');t.forme([(16.5,24),(20,26),(20.5,36),(23.5,40),(18,43.5),(13.5,40),(13.5,31)],'blond',4,.3,(1,1));t.forme([(45,24),(49,29),(50.5,38),(46,43.5),(41.5,40.5),(43.5,34)],'blond',4,0,None);perles(t);boucleo(t,'ivoire',35);return t
@fam('Notable')
def c2():
    t=Toile();p='rose';ar_court(t,'gris');veste(t,p,'bois','jaune');col_chemise(t);noeud(t,'bordeaux',32,53);carreaux(t,'bois');tete(t,p,CARRE,'bleu','doux','gris',None,0,['.xxxxx','xxx.xx'],1.6);devant(t,'gris','arriere');t.forme([(24,43),(27.5,42),(33,42),(36,43),(34.5,49),(30.5,51.5),(26.5,48.5)],'gris',4,0,(0,1));bouche(t,p,26,40,'sourire');moustache(t,'gris',36);lunettes(t,'or');return t
@fam('Cavalière')
def c3():
    t=Toile();p='rose';ar_court(t,'roux');veste(t,p,'bordeaux','ivoire');t.forme([(27,49),(37,49),(38,55),(36,63),(28,63),(26,55)],'ivoire',4,0,(0,1));t.ligne([(29,54),(30,61)],2.4,dans=IN(t,'ivoire'));t.ligne([(34,54),(34,61)],2.4,dans=IN(t,'ivoire'));bijou(t,32,51,'vert');tete(t,p,FIN,'vert','vif','roux','coin',2,['.xxxxx','xx....'],1.3,rous=True);devant(t,'roux','meche')
    for i,(a,b) in enumerate(((46,36),(47.5,42),(47.5,48),(46,54))):t.forme([(a-4,b),(a,b-3.5),(a+4,b),(a+2.6,b+4),(a-2.6,b+4)],'roux',4,-.1,(0,1));t.ligne([(a-2,b),(a,b+2)],4,dans=IN(t))
    t.forme([(43.5,57),(48.5,57),(48,60),(44,60)],'nuit',2,0,None,droit=True);return t
@fam('Capitaine')
def c4():
    t=Toile();p='dore';ar_court(t,'blanc');veste(t,p,'nuit','ivoire','nuit');[t.pose(x,y,['ab','bb'],{'a':('or',5),'b':('or',2.5)}) for x in(24,41) for y in(58,63)];tete(t,p,CARRE,'bleu','las','blanc',None,1,['.xxxxx','xxxxxx'],3);barbe(t,'blanc',50);moustache(t,'blanc',36,1);t.forme([(12,14),(16,6),(24,2.5),(32,2),(41,3),(48.5,7),(52,14),(46,18),(17,18)],'ivoire',7,0,(0,2));t.forme([(16.5,15.5),(31,14),(46.8,15.5),(46.5,21),(31,19),(16.8,21)],'nuit',4,.2,(0,1),droit=True);t.forme([(15.5,21),(23,18.6),(31,18),(39,18.6),(47.5,21),(44,25),(38,22.8),(31,22.2),(24,22.8),(19,25)],'nuit',3,.8,(0,2));t.pose(28,12,['..a..','.aba.','a.b.a','abbba','.aaa.'],{'a':('or',4),'b':('or',2.4)});return t
@fam('Artiste')
def c5():
    t=Toile();p='clair';t.forme([(15.5,18),(13.5,30),(14,42),(21,43),(43,43),(49.5,42),(50,30),(47.5,18)],'noir',6,-.5,None);buste(t,p,'ivoire');raies(t,'ivoire','nuit',4);t.forme([(22,47),(31,52),(41,47),(44,50),(37,56),(30,57),(21,52)],'brique',4,0,(0,2));t.forme([(27,54),(33,55),(31,66),(24,66)],'brique',3,-.2,(1,1));tete(t,p,ROND,'cbrun','cils','noir','levres',2,lv=.8);devant(t,'noir','frange');t.forme([(11,17),(10,10),(17,4),(28,1),(40,2),(49,8),(51,15),(46,18),(31,15.5),(17,19)],'bordeaux',8,.3,(0,2));t.ligne([(31,2),(32,-1)],1,'bordeaux',1.6,dans=np.ones((64,64),bool));return t
@fam('Vigneron')
def c6():
    t=Toile();p='dore';ar_ondes(t,'cbrun',40);veste(t,p,'ivoire','bleu');t.forme([(44,60),(48,57),(52,60),(50,64),(46,64)],'prune',2,.3,(0,1));tete(t,p,CARRE,'vert','vif','cbrun','sourire',0,['.xxxxx','xxx.xx'],1);moustache(t,'cbrun',36);devant(t,'cbrun','raie');t.forme([(17,14),(18,5.5),(25,3),(31,4.5),(38,2.5),(45,5.5),(47,14)],'ivoire',6,0,None);t.forme([(17,10),(31,8.5),(47,10),(47,14.5),(31,13),(17,14.5)],'nuit',3,.3,None,droit=True);t.forme([(7,18.5),(14,14),(23,12.8),(32,12.5),(42,12.8),(51,14.5),(57.5,19),(48,19.5),(40,17.5),(31,17),(22,17.5),(14,19.5)],'ivoire',3,0,(0,3));return t
# ===== mécènes
@fam('Comtesse')
def d1():
    t=Toile();p='clair';h=t.forme([(20,14),(17,6),(21,-1),(31,-4),(42,-1),(46.5,6),(43.5,14)],'blanc',8,0,None);meches(t,[([(22,10),(24,3),(31,0)],4.8),([(27,10),(31,4),(38,3)],2.2),([(38,11),(41,5)],1.8)],h);ar_court(t,'blanc');buste(t,p,'prune');t.forme([(18,49),(25,57),(32,59),(39,57),(46,49),(43,46),(21,46)],p,4,.2,None,trait=False);t.ligne([(17,50),(25,58),(32,60),(39,58),(47,50)],3.4,'or',1.8,dans=IN(t));tete(t,p,FIN,'prune','cils','lavande','levres',0,lv=1.6);devant(t,'blanc','arriere');meches(t,[],None)
    for a,b in((20,14),(23,11),(27,9),(31,8),(35,9),(39,11),(42,14)):t.pose(a-1,b-2,['.a.','aba','ccc'],{'a':('or',4.4),'b':('turquoise',4),'c':('or',2)})
    for a,b in((24,50),(27,52),(30,53),(33,53),(36,52),(39,50)):t.pose(a,b,['ab','bc'],{'a':('turquoise',5),'b':('turquoise',3),'c':('or',2)})
    bijou(t,32,55,'turquoise');boucleo(t,'turquoise',35);return t
@fam('Baron')
def d2():
    t=Toile();p='rose';ar_court(t,'gris');veste(t,p,'nuit','ivoire');noeud(t,'ivoire',32,53);t.forme([(44,58),(48,56),(51,59),(48,62)],'bordeaux',2,.3,(0,1));tete(t,p,RONDE,'bleu','doux','gris',None,1,['.xxxxx','xxxxxx'],1.6);bouche(t,p,26,41,'petit');moustache(t,'gris',36,1)
    t.pose(31,27,['.ooooo.','o.....o','o.....o','o.....o','o.....o','o.....o','.OOOOO.'],{'o':('or',3.8),'O':('or',2)});t.ligne([(37,33),(41,42),(40,53)],3.4,'or',1,dans=IN(t))
    t.forme([(18,21),(17.5,27),(19.5,32),(16.2,31),(15.2,24)],'gris',2,0,None);t.forme([(19,15),(18,3),(18,-4),(46,-4),(45.5,3),(45,15)],'nuit',7,0,None);t.ligne([(23,-1),(23,9)],4,dans=IN(t,'nuit'));t.forme([(18.6,9),(31,10.5),(45,9),(45.2,14),(31,16),(18.8,14)],'bordeaux',3,0,None,droit=True);t.forme([(11,17),(18,14),(31,16),(45,14),(53,17),(47,20.5),(31,20),(17,20.5)],'nuit',3,.5,(0,3));return t
@fam('Diva')
def d3():
    t=Toile();p='clair';ar_ondes(t,'blond',50);buste(t,p,'bordeaux');t.forme([(20,48),(32,62),(44,48),(43,46),(21,46)],p,4,.2,None,trait=False);fourrure(t);tete(t,p,FIN,'bleu','cils','chatain',None,0,['.xxx..','xx.xxx'],1.2);t.pose(26,40,['..RRR..','RlllllR','.RrrrR.','...s...'],{'R':('bordeaux',3),'l':('bordeaux',1),'r':('brique',3.4),'s':(p,2.4)});t.pose(36,39,['a'],{'a':('cbrun',1)});devant(t,'blond','raie');boucleo(t,'or',36);bijou(t,32,60,'bordeaux');return t
@fam('Héritier')
def d4():
    t=Toile();p='clair';ar_ondes(t,'chatain',44);veste(t,p,'bleu','ivoire');t.ligne([(23,49),(28,58),(31,66)],3.8,'or',1.4,dans=IN(t));t.ligne([(43,49),(38,58),(35,66)],3.4,'or',1.4,dans=IN(t));t.forme(rondm([(29,50,3),(35,50,3),(32,54,4.4),(30,59,4),(35,60,4)]),'ivoire',4,0,(0,1));[t.ligne([(a,b),(a+2,b+2)],2.2,dans=IN(t,'ivoire')) for a,b in((29,52),(33,53),(29,58),(34,60))];tete(t,p,FIN,'bleu','vif','chatain','coin',0,['.xxxx.','xx..xx'],1.5);devant(t,'chatain','meche');return t
@fam('Magnat')
def d5():
    t=Toile();p='dore';veste(t,p,'nuit','prune');col_chemise(t);t.ligne([(24,60),(31,64),(39,60)],3.8,'or',1.6,dans=IN(t));tete(t,p,RONDE,'cbrun','las','noir',None,1,['.xxxxx','xxxxxx'],.7);t.ligne([(23,17),(27,15.5)],5,dans=IN(t,p));barbe(t,'noir',50);moustache(t,'noir',36);t.pose(44,33,['a','b'],{'a':('or',5),'b':('or',2)});t.pose(46,58,['aab','abb'],{'a':('bordeaux',4),'b':('bordeaux',2)});return t
@fam('Demoiselle')
def d6():
    t=Toile();p='clair';ar_court(t,'cbrun')
    for a,e in((15.5,0),(48,-.4)):
        for b in(33,39,45,51):t.forme([(a-4,b),(a,b-3.6),(a+4,b),(a+2.8,b+3.4),(a-2.8,b+3.4)],'cbrun',3,e,(0,1));t.ligne([(a-2.5,b),(a+1.5,b-1.5)],4+e,dans=IN(t))
    buste(t,p,'crose');t.forme(rondm([(20,51,3.6),(25,54,3.6),(30,56,3.6),(35,56,3.6),(40,54,3.6),(44,51,3.6)]),'ivoire',3,.2,(0,2));noeud(t,'bordeaux',32,58);tete(t,p,ROND,'bois','cils','cbrun','sourire',2);devant(t,'cbrun','raie')
    t.forme([(18,14),(19,5),(26,1.5),(33,1),(41,3),(46,7),(47,14)],'crose',7,0,None);t.forme([(18,9.5),(31,8),(47,9.5),(47,14),(31,12.5),(18,14)],'bordeaux',3,0,None,droit=True);t.forme([(4,20),(11,14.5),(21,12.6),(32,12.2),(43,12.6),(54,14.5),(60,20),(50,20),(41,17.6),(31,17),(22,17.6),(13,20.5)],'crose',4,0,(0,3));m=t.forme([(41,12),(46,3),(54,0),(59,4),(56,8),(50,9),(44,14)],'ivoire',4,0,(1,2));meches(t,[([(43,12),(48,5),(56,3)],2.2)],m);bijou(t,42,10,'turquoise');return t
def fond(i):
    a,b,c=[((214,170,112),(202,153,96),(184,132,80)),((190,196,140),(168,178,120),(142,154,102)),((160,188,196),(134,164,178),(108,138,156)),((196,150,160),(174,124,142),(146,98,122))][i//6];d=np.hypot(X-24,Y-20)/52+.05*((X+Y)%2);o=np.zeros((64,64,3),'u1')
    for k,l in((0,a),(.42,b),(.8,c)):o[d>=k]=l
    return o
if __name__=='__main__':# une planche par train de vie : python3 scripts/families/familles.py
    from pathlib import Path
    sortie=Path(__file__).resolve().parents[2]/'public/assets/ui'
    for r,nom in enumerate(('modest','average','wealthy','patron')):
        s=Image.new('RGB',(6*64,64))
        for c in range(6):s.paste(T[r*6+c]().image(fond(r*6+c)).convert('RGB'),(c*64,0))
        s.save(sortie/f'families_{nom}.png',optimize=True)
