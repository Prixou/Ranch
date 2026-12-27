from pinceau1 import *
from gens1 import G,fond
import numpy as np
W,H=26,40
def mini(peau,haut,bas,chaus,cheveux,coupe,yeux='cbrun',robe=False,enfant=0,manche=None,tablier=None,barbe=None,chapeau=None,extra=None):
    t=Toile(W,H);e=enfant;d=lambda P:[(x,y+e if y<27 else y) for x,y in P];k=(0,1)
    if coupe in('puff','long'):
        P={'puff':[(4,12),(3,6),(8,1),(14,0),(20,2),(23,7),(22,13),(18,17),(8,17)],'long':[(6,8),(5,18),(6,24),(20,24),(21,18),(20,8)]}[coupe];t.forme(d(P),cheveux,5,0,None)
    if not robe:
        t.forme([(8.5,28),(13.4,28),(13,37),(8.5,37)],bas,3,0,None,droit=True);t.forme([(12.6,28),(17.5,28),(17.5,37),(13,37)],bas,3,-1,None,droit=True)
    t.forme([(7.5,36),(12.6,36),(12.6,39.5),(7,39.5)],chaus,2,0,None,droit=True);t.forme([(13.4,36),(18.5,36),(19,39.5),(13.4,39.5)],chaus,2,0,None,droit=True)
    b=t.forme(d([(8,20),(18,20)])+([(20.5,37),(5.5,37)] if robe else [(18.3,31),(7.7,31)]),haut,5,0,None,droit=True)
    if tablier:t.forme(d([(9.5,23),(16.5,23)])+[(18,35),(8,35)],tablier,3,0,None,droit=True)
    m=manche or haut
    for a,z in((5.4,0),(17.6,-1)):t.forme(d([(a+(1 if a<9 else 0),20.5),(a+(3 if a<9 else 2),20.5)])+[(a+3,28.5),(a,28.5)],m,2,z,None,droit=True);t.pose(int(a+.6),28,['aa','bb'],{'a':(peau,3),'b':(peau,1)})
    v=t.forme(d([(7,8),(13,6),(19,8),(19.6,14),(17.5,19),(13,20.8),(8.5,19),(6.4,14)]),peau,5,0,k)
    for x in(9,15):t.pose(x,13+e,['kk','kk','wk'] if x==9 else ['kk','kk','kw'],{'k':(yeux,0),'w':('blanc',4)})
    t.pose(12,16+e,['aa'],{'a':(peau,2)});t.pose(11,18+e,['.bb.'],{'b':('bordeaux',2)})
    t.pose(8,16+e,['a'],{'a':(peau,4)})
    C={'court':[(5.8,14),(5,7),(8,2.5),(13,1.5),(18,2.5),(21,7),(20.2,14),(18.5,10.5),(14,9),(8.5,10)],'epis':[(5.5,14),(3.5,8),(6,5),(7,1.5),(11,3),(13.5,-.5),(16,2.5),(20,2),(20.5,6),(22.5,9),(20.5,14.5),(18,10),(15,12),(12.5,9),(10,12),(8,9.5)],'long':[(5.8,16),(5,8),(8,3),(13,2),(18,3),(21,8),(20.2,16),(18.5,10.5),(14,8.5),(8,11)],'puff':[(5.8,12),(6.5,6),(13,4.5),(19.5,6),(20.2,12),(17,8.8),(9,8.8)],'chignon':[(5.8,14),(5,8),(8,4),(13,3),(18,4),(21,8),(20.2,14),(18.5,10.5),(13,8),(7.5,10.5)]}
    if coupe=='chignon':t.forme(d([(9,1.5),(13,-1),(17,1.5),(16,5),(10,5)]),cheveux,3,0,None)
    h=t.forme(d(C[coupe if coupe in C else 'court']),cheveux,4,0,k);t.ligne(d([(8,7),(11,4.5),(14,4)]),5,dans=h&(t.lev>0))
    if coupe=='couettes':
        for x,z in((3,0),(23,-1)):t.forme(d([(x-3,9),(x,7),(x+3,9),(x+2.4,15),(x,18.5),(x-2.4,15)]),cheveux,3,z,None);t.pose(x-1,8+e,['aba'],{'a':('jaune',4),'b':('jaune',2)})
    if barbe:t.forme(d([(6.4,14),(8.5,17),(13,16.6),(17.5,17),(19.6,14),(19.6,19),(16.5,23.5),(13,25),(9.5,23.5),(6.4,19)]),barbe,4,0,k);t.pose(12,18+e,['bb'],{'b':('bordeaux',1)})
    if extra:extra(t,e)
    if chapeau:
        g,c=chapeau
        if g=='toque':t.forme([(5,3),(8,-1),(18,-1),(22,2),(20,5),(20,9),(6,9),(6,5)],c,4,0,k)
        if g in('bord','suroit'):
            z=0 if g=='bord' else 1;q=t.forme([(7,9),(7.5,3),(13,0),(18.5,3),(19,9)],c,5,0,None);
            if g=='bord':t.ligne([(7,7),(19,7)],2,'brique',1.6,dans=q&(t.lev>0))
            t.forme([(1.5,11),(6,8),(13,7.4),(20,8),(24.5,11),(19,11.5),(13,10.6),(7,11.5)],c,2,0,k)
    return t
def lig(c,l,r=None):return lambda t,e:[t.ligne([(6,y),(19,y)],l,c,dans=(t.lev>0)&(t.col==r)) for y in(24,28)]
def m_boul(t,e):t.pose(8,17,['xx.xx.xx','xxxxxxxx'][0:0]+['.xxxxxx.','xxxbbxxx'],{'x':('roux',2),'b':('bordeaux',2)});t.pose(9,24,['.a.a.a..','.a.a.a..','cccccccc','.cdcdcd.','..cccc..'],{'a':('paille',3),'c':('bois',3),'d':('bois',2)})
def m_comt(t,e):t.pose(7,13,['.ooo.ooo.','.o.oo..o.'][:1]+['.........'],{'o':('or',3)});t.pose(7,20,['aababbabaa','.babaabab.'],{'a':('ivoire',4),'b':('ivoire',2)})
def m_sal(c):
    def f(t,e):t.ligne([(9,20+e),(10,25)],3,c,1.6,dans=t.lev>0,lis=False);t.ligne([(16,20+e),(15,25)],2,c,1.6,dans=t.lev>0,lis=False)
    return f
def m_gent(t,e):t.pose(11,20,['aaaa','abba','.bb.','.bb.'],{'a':('ivoire',4),'b':('bordeaux',3)});t.pose(10,17,['xxxxxx'],{'x':('noir',1)})
def m_nat(t,e):m_sal('jean')(t,e);[t.forme([(x-2,17),(x+2,17),(x+1.5,26),(x-1.5,26)],'blond',2,z,None,droit=True) or 0 for x,z in((5,0),(21,-1)) if 0];[t.pose(x,17,['aab','aac','.b.','aab','aac','.b.','.r.'],{'a':('blond',4),'b':('blond',1),'c':('blond',2),'r':('brique',3)}) for x in(3,20)]
M=[mini('dore','jaune','jean','brique','blanc','court','bleu',barbe='blanc',chapeau=('suroit','jaune')),
 mini('rose','bleu','nuit','bois','roux','court',tablier='ivoire',extra=m_boul,chapeau=('toque','ivoire')),
 mini('fonce','paille','vert','bois','noir','puff','noir',tablier='vert',extra=m_sal('vert')),
 mini('clair','prune','prune','bordeaux','lavande','chignon',robe=True,extra=m_comt),
 mini('rose','vert','jean','brique','roux','epis',enfant=2),
 mini('clair','brique','jean','bois','blond','long',tablier='jean',extra=m_nat,chapeau=('bord','paille')),
 mini('brun','nuit','nuit','noir','noir','court','noir',extra=m_gent),
 mini('brun','crose','crose','brique','cbrun','couettes',robe=True,enfant=6)]
if __name__=='__main__':
    s=Image.new('RGB',(8*200,310),(120,190,80))
    for i,t in enumerate(M):
        im=t.image();im.save(f'm{i}.png');im=im.resize((W*7,H*7),0);s.paste(im,(i*200+8,16),im)
    s.save('tm.png')
    B=Image.open('../../tour/pc_1_02_ranch.png').convert('RGB')
    for i,(x,y) in enumerate([(365,372),(470,395),(560,340),(650,400),(748,350),(838,398),(1040,350),(890,392)]):
        im=M[i].image().resize((W*2,H*2),0);a=np.asarray(im)[...,3]>0;b=np.asarray(B).astype(float)
        yy,xx=np.nonzero(a);f=H*2-2;X=(x+xx+(f-yy)*.5).astype(int);Y=(y+f-(f-yy)*.18).astype(int);o=np.zeros(b.shape[:2],bool);o[Y,X]=1;p=np.pad(o,1);o|=p[1:-1,2:]|p[1:-1,:-2]|p[2:,1:-1];b[o]*=(.55,.6,.66);B=Image.fromarray(b.astype('u1'));B.paste(im,(x,y),im)
    B.crop((60,110,1220,522)).save('scene.png')
