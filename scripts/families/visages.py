# Les traits communs à toutes les familles : visage, yeux, sourcils, nez, bouche, joues.
import numpy as np
from pinceau import *
ROND=[(18,26),(18.5,19),(23,14),(31,13),(39,14.5),(43,20),(43,28),(41.5,35),(37.5,41),(31,45),(26,43.5),(21,38.5),(18.8,33)]
RONDE=[(17,27),(17.5,19),(23,14),(31,13),(39.5,14.5),(44,20),(44.5,29),(43.5,37),(38.5,43),(31,45.5),(24.5,44),(19,39),(17.2,33)]
CARRE=[(18,26),(18.5,19),(23,14),(31,13),(39,14.5),(43,20),(43.4,29),(42.8,37),(38.5,43),(32,46),(26,45),(20.5,40),(18.2,34)]
FIN=[(19,26),(19.5,19),(24,14),(31,13),(38.5,14.5),(42.5,20),(42.5,28),(40.5,35.5),(36,42),(30.5,46),(26.5,43.5),(22,38),(19.6,33)]
def buste(t,peau,r,forme=None,cou=5.5,rond=9):
    t.forme([(32-cou,38),(32+cou+1,38),(32+cou+2,54),(32-cou-2,54)],peau,5,-1,None)
    return t.forme(forme or [(4,66),(6,57),(14,52.5),(24,49.5),(32,53),(41,49.5),(51,52.5),(58,57),(60,66)],r,rond,0,None)
def visage(t,peau,f=ROND,oreille=True):
    if oreille:t.forme([(41.5,28),(44.5,26.5),(46.3,29),(45,34),(42.5,35)],peau,3,-.5,None,trait=.8);t.ligne([(44,29),(44.2,32)],1.4)
    m=t.forme(f,peau,8,.5,(0,4),trait=.8,plat=.62)
    y,x=np.mgrid[0:64,0:64];sh=m&(t.lev>1)&(x>39-np.abs(y-31)*.1);t.lev[sh]=np.minimum(t.lev[sh],2.5);t.m=m;t.face=True
    return m
# l'œil : une paupière sombre, un blanc adouci sous le cil, un iris posé dedans et un seul éclat
OEIL={'doux':['.llll.','lWhiWl','.wijw.','..jj..','.s..s.'],'vif':['.lllll','lWhiWl','.wiiw.','.wjjw.','..ss..'],'cils':['.llll.l','lWhiWl.','.wijw..','..jj...','.s..s..'],'las':['.ssss.','llllll','.WiiWl','..jj..','.ssss.'],'rieur':['......','..lll.','.l...l','......','..ss..'],'fin':['..lll.','.lhill','.wijw.','..ss..','......'],'rond':['.llll.','lWhiWl','lwiiw.','.wijw.','..jj..','.s..s.']}
GRAND={'doux':['.lllll.','lWhiiWl','.whijw.','.wijjw.','..jjj..','..s.s..'],'las':['.lllll.','llllllW','.WhiiWl','.wijjw.','..jjj..','.sss...'],'cils':['.lllll.l','lWhiiWl.','.whijw..','.wijjw..','..jjj...','..s.s...'],'rond':['..llll.','.lWWWWl','lwhiiwl','.whijw.','.wijjw.','..jjj..','..s.s..']};GRAND['vif']=GRAND['doux'];GRAND['rieur']=GRAND['doux'];GRAND['fin']=GRAND['doux']
def yeux(t,peau,iris,genre='doux',x1=21,x2=32,y=28,rx=0):
    n='noir' if peau in('fonce','brun') else 'cbrun'
    L={'l':(n,.3),'W':('ivoire',2.2),'w':('ivoire',4),'i':(iris,.5 if iris=='cbrun' else 1),'j':(iris,2 if iris=='cbrun' else 3),'h':('ivoire',5),'s':(peau,2.2)}
    B=OPT.get('yeux');g=(GRAND if B else OEIL)[genre];w=len(g[0]);q=[r[::-1] for r in g];q=[r[1:] for r in q] if OPT.get('quart') else q;t.pose(x1-(w-6)+(1 if OPT.get('quart') else 0),y,[r.replace('iih','hii').replace('ih','hi') for r in q],L);t.pose(x2+rx,y,g,L)
def sourcils(t,r,x1=21,x2=32,y=24,g=['.xxxx.','xx..xx'],lev=1.3):
    L={'x':(r,lev),'y':(r,max(lev-.6,0))};y-=1 if OPT.get('yeux') else 0;t.pose(x1,y,[q[::-1] for q in g],L);t.pose(x2,y,g,L)
def nez(t,peau,x=28,y=33,g=0):
    L={'a':(peau,4.6),'b':(peau,2.5),'c':(peau,1.5),'m':(peau+'_j',3.6),'d':(peau,2)}
    t.pose(x,y,[['...b','.a.b','.aad','.ccd'],['..ab.','.aamb','.aamd','dcccd'],['.a.','.ab','.cc']][g],L)
def bouche(t,peau,x=26,y=39,g='sourire',lev='bordeaux'):
    G={'sourire':['l.....l','.lllll.','..rrr..','...s...'],'grand':['lllllll','.wwwww.','.ltttl.','..rrr..'],'coin':['......l','.lllll.','..rr...'],'levres':['l.....l','.lllll.','..RRR..','...s...'],'petit':['l...l','.lll.','..r..'],'ouvert':['.llll.','.ltl..','..r...']}[g]
    t.pose(x,y,G,{'l':(peau,.8),'w':('ivoire',4.4),'t':('bordeaux',2.6),'s':(peau,2.4),'r':(peau+'_j',3.1),'R':('bordeaux',3)})
def joues(t,peau,x1=19,x2=36,y=35,r='rose'):
    for x in(x1,x2):
        for q,row in enumerate(['.xxxx.','xxxxxx','.xxxx.']):
            for i,c in enumerate(row):
                X,Y=carte(x+i+.5,y+q+.5,'trait');X,Y=int(X),int(Y)
                if c=='x' and t.col[Y,X]==peau and t.lev[Y,X]>=1.5:t.col[Y,X]=peau+'_j'
def meches(t,L,m=None):
    for P,l in L:t.ligne(P,l,dans=m,rel=False)
