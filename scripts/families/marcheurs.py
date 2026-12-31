# Les petits marcheurs : cinq directions (la gauche se dessine en miroir), quatre images de marche.
# Proportions du modèle choisi par le joueur : 33 pixels de haut dont 14 de tête, cheveux en mèches, grands yeux, bras écartés, pieds ouverts.
from pinceau import *
W,H=32,44
X=4
DIRS='S','SE','E','NE','N'
def pal(n):q=R[n];return [*q,mix(q[3],(255,255,255),.42)]
def teinte(o):
    # le contour prend la couleur de ce qu'il borde : profond dehors, plus doux entre deux vêtements
    n=o.copy();plein=o[...,3]==255;trait=plein&(o[...,:3]==K).all(2);h,w=trait.shape
    for y,x in zip(*np.nonzero(trait)):
        v=[(y+b,x+a) for a,b in((0,1),(0,-1),(1,0),(-1,0)) if 0<=y+b<h and 0<=x+a<w]
        q=[o[i,j,:3].astype(int) for i,j in v if plein[i,j] and not trait[i,j]]
        if q:n[y,x,:3]=mix(K,min(q,key=sum),.42 if len(v)==4 and all(plein[i,j] for i,j in v) else .24)
    return n
def bruit(a,b,g=0):return ((a*73856093^b*19349663^g*83492791)>>5)%97/97
def peint(t,m,Q,n):
    """Pose un volume : `n` est le ton de chaque pixel, de 0 (creux) à 4 (reflet)."""
    n=np.clip(n,0,4)
    for k in range(5):t.met(m&(n==k),Q[k])
def marcheur(p,d,f):
    t=Toile(W,H);P=pal(p['peau']);C=pal(p['ch']);T=pal(p['haut'][1]);B=pal(p['bas'][1]);S=pal(p.get('chaus','marron'));g=p['corps'];kind=p['bas'][0]
    e=g=='e';fem=g=='f';a=(0,1,0,-1)[f];bob=1 if a else 0;dos=d in('N','NE');cote=d=='E';face=d in('S','N')
    pi=H-4;y0=pi-(31 if not e else 25)+bob;ep=y0+14;ta=ep+(6 if not e else 4);ou=ta+2# les pieds, le crâne, les épaules, la taille, l'ourlet
    y,x=np.mgrid[0:H,0:W];x=x-X
    def rg(L):return t.rangs([(q,X+b,X+c_) for q,b,c_ in L])
    for q in range(5,19 if not cote else 18):t.px(X+q,pi+1,(0,0,0))
    for q in range(7,17):t.px(X+q,pi+2,(0,0,0))
    ombre=t.a.copy();V=pal(p['veste'][1]) if 'veste' in p else None;man=p.get('manche',99);M=V or T;botte=p.get('bottes')
    nu={'short':ou+3 if not e else ou+2,'jupe':ta,'robe':ta}.get(kind,99)
    # ── les jambes, et des pieds bien ouverts ──
    def jambe(L,pied,loin,leve):
        m=rg([(q-(leve if q>ou+1 else 0),b,c_) for q,b,c_ in L]);s_=rg([(q-leve,b,c_) for q,b,c_ in pied]);t.tour(m|s_)
        lo=[c_ for _,b,c_ in L];n=np.full(m.shape,1 if loin else 2);n+=(~dec(m,1,0)&m&(not loin))*1;n-=(~dec(m,-1,0)&m)*1;n-=(y<=ou+1)*1
        n-=((y==ou+4-leve)&(x>=max(lo)-1))*1# le pli du genou
        peint(t,m,P,np.maximum(n,1 if not loin else 0));peint(t,m&(y<=nu),B,n)
        if kind=='short':t.met(m&(y==nu),B[1])
        if kind=='jean':t.met(m&(y==pi-3-leve),B[3 if not loin else 2])
        if kind in('short','jupe','robe') and not botte:t.met(m&(y>=pi-3-leve),pal('creme')[1 if loin else 2])
        if botte:k=m&(y>=pi-5-leve);peint(t,k,S,n);t.met(k&(y==pi-5-leve),S[2 if loin else 3])
        n=np.full(m.shape,1 if loin else 2);n+=(~dec(s_,0,1)&s_)*1;n-=((y==pi-leve))*1;peint(t,s_,S,n)
        z=np.nonzero(s_&(y==pi-1-leve))[1]
        if len(z) and not dos and not (loin and d=='SE'):# la pointe, éclairée
            q=(z.min()+1 if d=='S' and z.mean()<X+11.5 else z.max()-1);t.px(q,pi-1-leve,S[3 if loin else 4])
        if p.get('semelle'):t.met(s_&(y==pi-leve),pal('creme')[2 if loin else 3])
    h=ou
    if face:
        G=([(h,8,11),(h+2,8,11),(pi-3,8,10)],[(pi-2,7,10),(pi-1,6,10),(pi,6,9)]);D_=([(h,12,15),(h+2,12,15),(pi-3,13,15)],[(pi-2,13,16),(pi-1,13,17),(pi,14,17)])
        if d=='N':G=(G[0],[(pi-2,7,10),(pi-1,7,10),(pi,7,10)]);D_=(D_[0],[(pi-2,13,16),(pi-1,13,16),(pi,13,16)])
        jambe(*G,False,2 if a>0 else 0);jambe(*D_,d=='S',2 if a<0 else 0)
    elif cote:
        for u,loin,le in((-3*a,True,1 if a<0 else 0),(3*a,False,1 if a>0 else 0)):
            o=1 if loin and not a else 0;jambe([(h,10+o,13),(h+2,10+o+u//3,13+u//3),(pi-3,10+o+u,12+o+u)],[(pi-2,10+o+u,13+o+u),(pi-1,10+o+u,15+o+u),(pi,10+o+u,15+o+u)],loin,le)
    else:
        u=2*a if d=='SE' else -2*a
        jambe([(h,12,14),(pi-4,12+u,14+u)],[(pi-3,12+u,14+u),(pi-2,12+u,15+u),(pi-1,12+u,15+u)] if d=='SE' else [(pi-3,12+u,14+u),(pi-1,12+u,15+u)],True,1 if u<0 else 0)
        jambe([(h,8,11),(h+2,8,11),(pi-3,8-u,10-u)],[(pi-2,8-u,10-u),(pi-1,8-u,12-u),(pi,8-u,12-u)] if d=='SE' else [(pi-2,8-u,11-u),(pi,8-u,11-u)],False,1 if u>0 else 0)
    # ── les bras : l'épaule, le coude qui s'écarte, le poing ──
    L_=4 if e else 6
    def bras(cl,loin=False,miroir=False):
        """`cl` : le début et la largeur de la manche à l'épaule, au coude et au poignet, puis le poing."""
        (b0,w0),(b1,w1),(b2,w2),(b3,w3),dy=cl;q=lambda b,w:(23-b-w+1,23-b) if miroir else (b,b+w-1)
        m=rg([(ep+1,*q(b0,w0)),(ep+L_//2,*q(b1,w1)),(ep+L_-1+dy,*q(b2,w2))]);z=ep+L_+dy;p_=rg([(z,*q(b3,w3)),(z+1,*q(b3,w3))]+([(z+2,*q(b3+(0 if miroir else 1)-(0 if not miroir else -1),w3-1))] if not e else []))
        t.tour(m|p_);n=np.full(m.shape,1 if loin else 2);n+=(~dec(m,1,0)&m&(not loin)&(y>ep+1))*1;n-=(~dec(m,-1,0)&m)*1
        fin={'c':ep+max(2,L_//2),'0':ep}.get(man,99);peint(t,m,P,np.maximum(n,1));peint(t,m&(y<=fin),M,n)
        t.met(m&(y==min(fin,ep+L_-1+dy)),M[1 if loin or man==99 else 3])
        n=np.full(m.shape,1 if loin else 2);n+=((~dec(p_,0,1)&p_)&(not loin))*1;n-=(~dec(p_,0,-1)&p_)*1;peint(t,p_,P,n)
        if p.get('bracelet') and not loin:t.met(m&(y==ep+L_-1+dy),pal(p['bracelet'])[3])
    A=((5,2),(4,2),(3,2),(2,3)) if not e else ((6,2),(5,2),(4,2),(3,3))
    if face:bras((*A,-a if a>0 else 0),d=='N' and False);bras((*A,-1 if a<0 else 0),d=='S',True)
    elif cote:bras(((11,2),(12+a,2),(13+2*a,2),(14+3*a if a>=0 else 13+3*a,3),0),True)
    elif d=='SE':bras(((15,2),(16,2),(16+a,2),(16+a,3),-abs(a)),True)
    elif d=='NE':bras(((6,2),(6,2),(6-a,2),(6-a,2),0),True)
    # ── le buste ──
    if face:N=[(0,8,15),(1,7,16),(3,7 if not fem else 8,16 if not fem else 15),(5,8 if not fem else 9,15 if not fem else 14),(6,8 if not fem else 9,15 if not fem else 14),(7,7 if g!='e' else 8,16 if g!='e' else 15),(8,7,16)]
    elif cote:N=[(0,9,13),(1,9,14),(3,9,14),(5,9 if not fem else 10,13),(6,9 if not fem else 10,13),(7,9,14),(8,9,14)]
    else:N=[(0,8,14),(1,7,15),(3,7 if not fem else 8,15 if not fem else 14),(5,8,14 if not fem else 13),(6,8,14 if not fem else 13),(7,8,15),(8,7 if g=='m' else 8,15)]
    if e:N=[(max(0,q-2) if q>1 else q,b,c_) for q,b,c_ in N if q!=3]
    N=[(ep+q,b,c_) for q,b,c_ in N];m=rg(N);x1=max(c_ for _,b,c_ in N);x0=min(b for _,b,c_ in N);av={'S':11.5,'SE':12.5,'E':14}.get(d,11.5)
    def volume(m,cx=None):
        n=np.full(m.shape,2);n-=(~dec(m,-1,0)&m)*1;n-=(~dec(m,1,0)&m)*1 if face else (~dec(m,-2,0)&m&(x>12))*1
        u=np.abs(x-(cx if cx is not None else 10.5 if not cote else 11.5));n+=((y>ep)&(y<ep+(4 if not e else 3))&(u<2.6))*1;n-=(y==ta-1)*1*(u>1.5);return n
    if kind in('robe','jupe'):
        lo=(ou+4 if not e else ou+2) if kind=='robe' else (ou+3 if not e else ou+1);u=1 if a else 0
        j=rg([(ta,x0+1,x1-1),(ta+2,x0,x1),(lo,x0-1-(u if cote else 0),x1+1)]);Q=B if kind=='jupe' else T;t.tour(j);n=np.full(m.shape,2);n+=((x-x0)%3==1)*1;n-=((x-x0)%3==0)*1;n-=(x>=x1-1)*1;n-=(y<=ta+1)*1;peint(t,j,Q,n);t.met(j&~dec(j,0,-1),Q[3]);t.met(j&~dec(j,0,-1)&(x>x1-2),Q[1])
        m&=y<=ta
    t.tour(m,K,~t.a|(y>ep+1));n=volume(m)
    if m[ou].any():n-=((y>ta)&m)*1
    n+=((y==ep+2)&(x==x0+2))*1;peint(t,m,T,n)
    pli=((x==x0+3)&(y==ta-2))|((x==x0+4)&(y==ta-1))|((x==x1-3)&(y==ta-3));t.met(m&pli&(not e),T[1])
    q=p.get('motif');r=(y-ep)%3
    if q=='raies':peint(t,m&(r==1),pal(p['m2']),n)
    if q=='carreaux':t.met(m&(r==2),T[1]);t.met(m&((x-x0)%3==1),T[1]);t.met(m&(r==2)&((x-x0)%3==1),T[0]);t.met(m&(r==0)&((x-x0)%3==2)&(x<x1-1),T[4])
    if 'salopette' in p:
        Q=pal(p['salopette']);z=m&(((y>ep+2)&(x>x0+1)&(x<x1-1))|(y>ta-2));peint(t,z,Q,volume(m));t.met(m&((x==x0+2)|(x==x1-2))&(y<=ep+2),Q[2])
        if not dos:t.met(m&(y==ep+3)&((x==x0+2)|(x==x1-2)),pal('or')[3]);t.met(m&(y==ep+3)&(x>x0+2)&(x<x1-2),Q[3]);t.met(m&(y==ta-1)&(np.abs(x-av)<1.6),Q[1])
    if not dos:# l'encolure
        k=p.get('col');z=m&(np.abs(x-av)<(2 if not cote else 1.2))
        if k in('rond','v'):t.met(z&(y==ep),P[1]);t.met(z&(y==ep+1)&(np.abs(x-av)<1) if k=='v' else m&False,P[1])
        elif k=='chemise' and not V:t.met(z&(y==ep),pal('creme')[4]);t.met(m&(y==ep+1)&(np.abs(np.abs(x-av)-1.5)<.6),pal('creme')[3]);[t.px(X+int(av),ep+b,T[4]) for b in(3,5)]
        else:t.met(z&(y==ep),T[0])
    if not V and 'ceinture' not in p and 'salopette' not in p and not e and kind in('jean','pantalon') or 'ceinture' in p:
        Q=pal(p.get('ceinture','marron'));z=m&(y==ta);t.met(z,Q[1]);t.met(z&(x>x1-3),Q[0])
        if not dos:t.px(X+int(av),ta,pal('or')[4]);t.px(X+int(av)+(1 if d=='S' else -1),ta,pal('or')[2])
    if V:
        lon=ou+(4 if not e else 1) if p['veste'][0]=='longue' else ou;v=m|(rg([(ta,x0+1,x1-1),(lon,x0-1,x1+1)]) if lon>ou else rg([(ta,x0+1,x1-1),(ou,x0,x1)]));fe=np.abs(x-av)<(1.6 if d=='S' else 1.1)
        fe=((x>=14)&(y<=ou) if cote else fe&(y<=lon)) if not dos else m&False;w=v&~fe
        t.tour(w,K,~m|(y>ta));n=volume(v,8.5 if d=='S' else None);n-=((y>ou)&((x-x0)%4==3))*1;n-=(y==lon)*1;peint(t,w,V,n)
        if d=='S':t.met(w&(x>13),V[2]);t.met(w&(x>15),V[1])
        if not dos and not cote:
            bord=w&(dec(fe&v,-1,0)|dec(fe&v,1,0));t.met(bord,V[1]);t.met(bord&(y<ep+3),V[4]);t.met(w&(y==ta)&((x==x0+1)|(x==x0+2)|(x==x1-1)),V[0])
            t.met(fe&v&(y>ou),B[1])
        if dos:t.met(w&(np.abs(x-11)<1)&(y>ta),V[0]);t.met(w&(y==ta)&(x>x0+1)&(x<x1-1),V[1])
        if p.get('boutons') and not dos:[t.px(X+int(av)-2+(1 if cote else 0),ep+b,pal('or')[4]) for b in(2,4,6)]
    k=int(av)
    if not dos:
        if 'cravate' in p:[t.px(X+k,ep+i,pal(p['cravate'])[3 if i<2 else 2 if i<5 else 1]) for i in range(1,6 if not e else 4)]
        if 'noeud' in p:[t.px(X+k+i,ep+1,pal(p['noeud'])[3 if i in(-1,2) else 1]) for i in range(-1,3 if not cote else 1)]
        if 'collier' in p:[t.px(X+k+i,ep+(1 if abs(i-.5)>1 else 2),pal(p['collier'])[4 if i%2 else 3]) for i in range(-1,3 if not cote else 1)]
    if 'echarpe' in p or p.get('col')=='roule':
        Q=pal(p.get('echarpe',p['haut'][1]));q=rg([(ep-1,8,15),(ep,7,16)] if not cote else [(ep-1,9,14),(ep,8,14)]);t.tour(q);peint(t,q,Q,2+((x%3==0)&(y==ep-1))*1-(x%3==1)*1-(x>14)*1)
        if 'echarpe' in p and not dos:q=rg([(ep+1,13,14),(ep+4,13,14)]);t.tour(q);peint(t,q,Q,2+(x==13)*1-(y%2)*1)
    # ── le bras de devant ──
    if cote:bras(((10,3),(10-a,3),(10-2*a,2),(9-3*a,3),0))
    elif d=='SE':bras(((5,3),(4-(a>0),3),(4-a,2),(3-a,3),-abs(a)))
    elif d=='NE':bras(((15,3),(16,2),(16+a,2),(16+a,3),0))
    tete(t,p,d,y0,P,C)
    if 'sac' in p.get('objet',[]) and not dos:
        Q=pal(p.get('sac','marron'));s0={'S':17,'SE':1-a,'E':8-3*a}[d];b=ep+L_+3;q=rg([(b,s0,s0+5),(b+3,s0,s0+5)]);t.tour(q);peint(t,q,Q,2+(y==b)*1-(y==b+3)*1-(x==s0+5)*1);t.px(X+s0+2,b+1,pal('or')[4]);t.px(X+s0+1,b-1,Q[1]);t.px(X+s0+4,b-1,Q[1])
    if 'appareil' in p.get('objet',[]) and not dos:# pendu à son cou, l'objectif devant
        Q=pal('gris');s0={'S':8,'SE':10,'E':13}[d];b=ep+4;l=6 if not cote else 3
        for i in range(3):t.px(X+s0+(i==2),ep+1+i,pal('marron')[1]);t.px(X+s0+l-(i==2),ep+1+i,pal('marron')[1]) if not cote else 0
        q=rg([(b,s0,s0+l),(b+4,s0,s0+l)]);t.tour(q);peint(t,q,Q,3+(y==b)*1-(y==b+3)*1-(y==b+4)*2);t.met(q&(y>b+1)&(y<b+4),pal('noir')[2]);k=s0+(2 if not cote else l-1)
        for i,j,c in((0,1,1),(1,1,2),(2,1,1),(0,2,3),(1,2,4),(2,2,2),(0,3,1),(1,3,2),(2,3,1)):t.px(X+k+i,b+j,pal('bleu')[c]) if not cote or i<2 else 0
        t.px(X+s0+l-1 if not cote else X+s0+1,b-1,pal('rouge')[3])
    if 'valise' in p.get('objet',[]):# à bout de bras, de l'autre côté que la canne
        Q=pal('marron');s0={'S':-3,'SE':14+a,'E':3-3*a,'N':16,'NE':0}[d];l=7 if cote else 9;b=ep+L_+2;q=rg([(b,s0,s0+l),(b+6,s0,s0+l)]);t.tour(q)
        peint(t,q,Q,2+(y==b)*2+(y==b+1)*1-(y==b+6)*1-(x==X+s0+l)*1);t.met(q&((x==X+s0+2)|(x==X+s0+l-2)),Q[0]);[t.px(X+s0+k,b+3,pal('or')[4]) for k in(2,l-2)]
        [t.px(X+s0+k,b-1,Q[1]) for k in range(3,l-2)]
    if 'canne' in p.get('objet',[]):
        s0={'S':21,'SE':3-a,'E':11-3*a,'N':2,'NE':19}[d]
        for q in range(ep+L_+1,pi+1):t.px(X+s0,q,R['marron'][3 if q%4 else 2])
        t.px(X+s0-1,ep+L_,R['or'][3]);t.px(X+s0,ep+L_,R['or'][2])
    for nom in('louche','marteau'):# tenus au bout du bras : on voit bien à quoi ils servent
        if nom not in p.get('objet',[]):continue
        s0={'S':21,'SE':3-a,'E':11-3*a,'N':2,'NE':19}[d];b=ep+L_+1;m_=pal('gris' if nom=='louche' else 'marron');G_=pal('gris')
        for q in range(b,b+6):t.px(X+s0,q,m_[3 if q%3 else 2])
        q=rg([(b+5,s0-1,s0+1),(b+7,s0-1,s0+1)] if nom=='louche' else [(b+5,s0-2,s0+2),(b+7,s0-2,s0+2)]);t.tour(q);peint(t,q,G_,2+(y==b+5)*1+((x==X+s0-1)&(y<b+7))*1-(y==b+7)*1-(x>X+s0)*1)
    if p.get('cles') and not dos:# son trousseau, à la ceinture
        s0={'S':8,'SE':9,'E':12}[d]
        for i,j,k in((0,0,3),(-1,1,4),(1,1,2),(0,2,3),(-1,2,2)):t.px(X+s0+i,ta+j,pal('or')[k])
    o=np.array(t.image());o[ombre&(o[...,:3].sum(2)==0)]=(20,14,24,90);return teinte(o)
# ── la tête ──
# le bord des cheveux, volontairement irrégulier : une mèche dépasse toujours quelque part
COURTS={'S':[(-1,9,14),(0,8,15),(1,5,17),(2,6,18),(3,6,17),(4,5,18),(6,5,18),(7,4,19),(8,5,18),(10,5,18),(11,6,17)],
 'SE':[(-1,8,13),(0,7,15),(1,6,18),(2,5,17),(3,5,18),(5,4,18),(8,4,18),(9,5,18),(11,5,17),(12,6,10),(13,7,9)],
 'E':[(-1,8,13),(0,7,15),(1,6,18),(2,5,17),(3,5,18),(5,4,18),(8,4,18),(9,5,17),(11,5,12),(12,6,11),(13,7,9)],
 'NE':[(-1,9,14),(0,7,16),(1,5,17),(2,6,18),(4,5,18),(7,4,19),(9,5,18),(11,5,17),(12,6,15),(13,8,13)],
 'N':[(-1,9,14),(0,8,15),(1,5,18),(2,6,17),(4,5,18),(7,4,19),(9,5,18),(11,5,18),(12,6,17),(13,8,15)]}
LISSES={k:[(0,9,14),(1,7,16),(2,6,17),(3,5,18),(9,5,18),(11,5 if k!='S' else 6,18 if k in('N',) else 17),(12,6,17),(13,8,15)] for k in DIRS}
VIS={'S':[(6,7,16),(11,7,16),(12,8,15),(13,10,13)],'SE':[(6,9,17),(11,9,17),(12,10,16),(13,11,14)],'E':[(6,11,17),(11,11,17),(12,11,16),(13,11,14)],'NE':[(8,16,18),(11,15,17),(12,14,16)]}
# jusqu'où descend la frange, colonne après colonne à partir de la tempe
FRANGES={'balayee':(9,8,8,7,7,6,7,7,8,9),'droite':(9,8,8,9,8,8,8,9,8,9),'milieu':(10,9,8,7,5,5,7,8,9,10),'epis':(9,8,7,8,9,9,8,7,8,9),'arriere':(5,4,4,3,3,3,4,4,5,6),'courte':(8,7,6,7,7,6,7,6,7,8)}
def tete(t,p,d,Y,P,C):
    y,x=np.mgrid[0:H,0:W];y=y-Y;x=x-X;n=p['coupe'];fr=p.get('frange','balayee');dos=d in('N','NE');rg=lambda L:t.rangs([(Y+q,X+b,X+c_) for q,b,c_ in L])
    vis=rg(VIS[d]) if d!='N' else t.vide();chauve=n in('chauve','tempes');long=n in('longue','ondulee','carre');coiffe=p.get('chapeau',('',))[0] not in('','casque','bandeau','couronne')
    sx={'S':12,'SE':10.5,'E':9,'NE':10.5,'N':11.5}[d]
    vis_pres=dec(vis,1,0)|dec(vis,-1,0)
    def meches(m):
        """Des mèches qui rayonnent depuis l'épi : chacune a son côté clair, son creux et parfois un reflet."""
        an=np.arctan2(x-sx,(np.minimum(y,6) if long else y)+4.5);u=an*6.4+.35*np.sin(y*.9);k_=np.floor(u).astype(int);v=u-k_;ro=np.hypot(x-sx,y+1.5)
        g=np.vectorize(lambda i,j:bruit(int(i)+50,int(j)//2+9))(k_,y);z=np.vectorize(lambda i,j:bruit(int(i)+31,int(j)+77,3))(x,y)
        q=np.full(m.shape,2);q+=(v<.45)*1;q-=(v>.78)*1;q+=((g>.62)&(ro>3.2)&(ro<8.5)&(v<.5)&(x<16))*1;q-=(g<.2)*1;q-=(z<.13)*1
        
        if long:q-=(x>16.5)*1;q-=(~dec(m,0,-1)&m&(y>9))*1;q+=((g>.55)&(v<.5)&(y>11)&(y<15)&(x<16))*1;q-=((y>8)&(y<14)&vis_pres)*1
        else:q-=((x>15.5)|(x<6.5))*1;q-=(y>(9.5 if dos else 8.5))*1;q-=(y>11.5)*1
        q-=((ro<2.4))*1;q=np.maximum(q,0+(y<6)*1);peint(t,m,C,q)
    def pend(m):
        q=np.full(m.shape,2);u=(x+(((y+1)//3)%2))%4;q+=(u==1)*1;q-=(u==3)*1;q+=((u==1)&((y+x)%7<3)&(x<17))*1;q-=(~dec(m,0,-1)&m)*1;q-=((x>16)|(y>17))*1;q-=(m&~dec(m,1,0)&(x<8))*1*(not dos);peint(t,m,C,q)
    # la longueur, derrière
    D=t.vide()
    if long:
        z={'longue':19,'ondulee':18,'carre':14}[n]
        D={'S':lambda:rg([(8,4,6),(z-1,3,6),(z,4,5),(z+1,4,4)])|rg([(8,17,19),(z-1,17,20),(z,18,19),(z+1,19,19)]),'SE':lambda:rg([(8,4,8),(z-1,3,8),(z,4,7),(z+1,5,6)])|rg([(11,17,18),(z-3,17,18),(z-2,18,18)]),
         'E':lambda:rg([(8,4,9),(z-1,2,8),(z,3,7),(z+1,4,5)]),'NE':lambda:rg([(8,4,15),(z-1,3,14),(z,4,12),(z+1,6,9)]),'N':lambda:rg([(8,4,19),(z-1,4,19),(z,5,18),(z+1,7,9)])|rg([(z+1,12,15)])}[d]()
        if n=='ondulee':D&=~(((y%4)==1)&((x<4)|(x>19)|((x==4)&(d!='E'))))
    if n=='queue':D=rg({'S':[(6,19,19),(8,19,20),(12,19,20),(14,19,19)],'SE':[(5,3,5),(7,2,4),(12,1,3),(15,2,3),(16,2,2)],'E':[(4,3,5),(6,1,4),(11,0,2),(14,1,2),(16,1,1)],'NE':[(4,6,8),(7,6,8),(13,5,7),(16,6,7),(17,6,6)],'N':[(4,10,13),(7,10,13),(14,10,13),(17,11,12),(18,12,12)]}[d])
    if n=='tresse':D=rg({'S':[(12,17,19),(21,17,19)],'SE':[(12,5,8),(21,5,7)],'E':[(11,6,9),(20,5,8)],'NE':[(10,8,11),(21,8,11)],'N':[(10,10,13),(21,10,13)]}[d])
    if n=='couettes':
        g_=[(8,2,4),(10,0,4),(14,0,3),(17,1,3),(18,2,2)];r_=[(q,23-c_,23-b) for q,b,c_ in g_];D=rg(g_)|rg(r_) if d in('S','N') else rg([(8,4,7),(10,2,7),(15,2,6),(17,4,5)]) if d=='E' else rg(g_)|(rg([(9,18,20),(14,18,19)]) if d=='NE' else rg([(9,19,20),(13,19,20)]))
    if n=='chignon' and d in('S','SE'):# à l'arrière du crâne : il dépasse de face, et se voit en entier de profil
        u,v={'S':(0,0),'SE':(-1,0)}[d];D=rg([(-4+v,10+u,13+u),(-3+v,9+u,14+u),(-1+v,9+u,14+u),(v,10+u,13+u),(1+v,10+u,13+u)])
    if n=='chignon' and d=='E':# de profil, il est derrière le crâne : la tête, dessinée ensuite, en cache une part
        b_=(x-4.5)**2+(y+.5)**2<3.3**2;t.tour(b_);v=np.hypot(x-3.8,y+1.4);peint(t,b_,C,2+(v<1.8)*1+((x==3)&(y==-2))*1-(v>3.1)*1-(v>4.2)*1)
    if D.any():
        t.tour(D);pend(D) if n!='chignon' else peint(t,D,C,2+((x-u<11)&(y<v-2))*1+((x-u==11)&(y==v-3))*1-((x-u+y)%4==1)*(y>v-3)*1-(x-u>12)*1-(y>v-1)*2)
        if n=='tresse':peint(t,D,C,1+(y%3)*1+((y%3==1)&(x<15))*1-(x>17)*1)
    # la chevelure et la fenêtre du visage
    if chauve:h=t.vide();cr=rg([(0,9,14),(1,7,16),(2,6,17),(3,5,18),(9,5,18),(11,6,17),(12,7,16)])
    else:
        cr=rg((COURTS if (n in('courte','epis') or fr=='epis') and not coiffe else LISSES)[d]);cr|=rg(LISSES[d][:5])
        if n=='epis' and not coiffe:cr|=rg([(-2,12,13)])|rg([(0,4,5)])|rg([(-1,17,17),(0,17,18)])
        if n=='afro':cr=(np.hypot(x-11.5,(y-4.5)*1.05)<9.3)&(y<12)&~((np.abs(np.arctan2(y-4.5,x-11.5)*4%1-.5)<.12)&(np.hypot(x-11.5,(y-4.5)*1.05)>8.5))
        if n=='permanente':
            # une mise en plis : des boucles rondes, serrées autour de la tête
            bc=[(11.5+6.6*np.cos(a),5+6*np.sin(a)) for a in np.linspace(np.pi*.86,np.pi*2.14,9)]+[(11.5+3.2*np.cos(a),4.4+3*np.sin(a)) for a in np.linspace(np.pi*.8,np.pi*2.2,6)]+[(11.5,5)]
            if d in('N','NE'):bc+=[(6.5,9),(9.8,8.6),(13.2,8.6),(16.5,9)]
            bd=np.stack([np.hypot(x-a,y-b) for a,b in bc]);bq=bd.argmin(0);bx=x-np.array([a for a,_ in bc])[bq];by=y-np.array([b for _,b in bc])[bq]
            cr=(bd.min(0)<2.5)|((np.hypot(x-11.5,y-5)<6.4)&(y<12))
        h=cr.copy()
        if not dos:
            F=FRANGES[fr];c0={'S':7,'SE':9,'E':11}[d];la={'S':10,'SE':9,'E':8}[d]
            for i in range(la):
                b=F[min(9,round(i*(9/(la-1))))] if d!='E' or fr not in('balayee',) else (7,7,8,8,8,9,9,9)[i]
                h&=~((x==c0+i)&(y>=b)&(y<14))
            if d=='S':h&=~((y>=12)&(x>6)&(x<17))
            if not long:h&=~((y>9)&(x>(9 if d!='S' else 6))&(d!='S'))
            if n in('courte','epis','afro','permanente') and d=='S':h&=~(y>10)
        elif d=='NE':h&=~vis
    if not chauve and not dos:vis=vis|(cr&~h&(y<7))# le front, sous des cheveux coiffés en arrière
    m=vis|(cr if chauve else h);t.tour(m,K,~D if long else None)
    # le visage : une joue rosée, l'ombre de la frange, la mâchoire
    q=np.full(m.shape,3);q-=(y>=12)*1;q-=(x>=(16 if d=='S' else 17))*1;q-=((x<=7)&(d=='S'))*1;q-=(y<=7)*1;peint(t,vis,P,np.minimum(q,3))
    if chauve:
        q=np.full(m.shape,2);q+=(np.hypot((x-10)*.8,y-3.5)<2.8)*1;q+=((y==2)&(x>8)&(x<12))*1;q-=(x>15)*1;q-=(y<1)*1;peint(t,cr&~(vis&(y>5)),P,q)
        if n=='tempes':z={'S':((x<7)|(x>16)),'SE':x<9,'E':x<11,'NE':x<15,'N':x<99}[d]&cr&(y>5);t.tour(z,K,~t.a);pend(z)
    else:
        if n=='afro':g=np.random.default_rng(5).random((H,W));peint(t,h,C,2+(g>.72)*1+((g>.85)&(x<12)&(y<5))*1-(g<.25)*1-(x>16)*1-(y>8)*1)
        elif n=='permanente':peint(t,h,C,2+((bx+by<-.6)&(np.hypot(bx+.7,by+.7)<1.5))*1-(bx+by>1.7)*1-((bd.min(0)>2.1)|(x>16))*1)
        else:meches(h|(D&~vis) if long else h)
        if n=='chignon' and dos:# vu de dos, il est posé sur l'arrière du crâne, avec son ombre sur les cheveux
            c0={'N':11.5,'NE':9}[d];b_=(((x-c0)/3.6)**2+((y-.5)/3.4)**2<1);z=dec(b_,0,2)&h&~b_;t.met(z,C[0]);t.tour(b_)
            peint(t,b_,C,2+(np.hypot(x-c0+1,y+.8)<1.7)*1+((x==int(c0)-1)&(y==-1))*1-(np.hypot(x-c0+.8,y+.6)>3)*1-((np.abs(np.hypot(x-c0,y-.5)-2)<.35)&(x+y>c0))*1)
        if n=='queue' and dos:t.tour(D);pend(D)# de dos, elle passe devant
        if not dos:t.met(dec(h,0,1)&vis&~h,P[1])
    libre=vis&~h
    if not long and n not in('afro','permanente') and not dos:
        for a in((6,17) if d=='S' else (10,) if d=='E' else (8,)):t.px(X+a,Y+9,P[2]);t.px(X+a,Y+10,P[2 if a<12 else 1]);t.px(X+a,Y+11,P[0]) if d!='S' else 0
    # les yeux : trois pixels de haut, le blanc du côté des tempes
    oe=pal(p['yeux']);Z={'S':((9,8),(14,15)),'SE':((12,11),(16,None)),'E':((15,14),)}.get(d,());bl=mix((255,255,255),P[3],.18)
    for a,b in Z:
        t.px(X+a,Y+9,mix(K,oe[0],.35));t.px(X+a,Y+10,oe[0] if p['yeux']!='brune' else K);t.px(X+a,Y+11,oe[2] if p['yeux']!='brune' else oe[1])
        if b:t.px(X+b,Y+9,mix(K,P[0],.6) if p['corps']!='m' else P[1]);t.px(X+b,Y+10,bl);t.px(X+b,Y+11,mix(bl,P[2],.45))
    if not dos:
        for a in {'S':(8,15),'SE':(11,17),'E':(14,)}[d]:
            if libre[Y+12,X+a]:t.px(X+a,Y+12,mix(P[2],(230,92,92),.5 if p.get('joues') else .28))
        if d=='E':t.px(X+18,Y+10,P[2]);t.px(X+18,Y+11,P[1]);t.px(X+19,Y+10,mix(K,P[0],.5))
    if p.get('barbe') and not dos:
        Q=pal(p['barbe']);q=(vis&(y>=12))|(vis&(y>=11)&((x<Z[0][0]-1)|(x>Z[-1][0]+1)))|rg({'S':[(13,8,15),(14,9,14),(15,10,13)],'SE':[(13,10,16),(14,11,15),(15,12,14)],'E':[(13,11,16),(14,11,16),(15,12,15)]}[d]);t.tour(q,K,~t.a);peint(t,q,Q,2+((x+y)%3==0)*1-(x>14)*1-(y>13)*1)
    if p.get('moustache') and not dos:
        Q=pal(p['moustache']);c0={'S':11.5,'SE':14,'E':15.5}[d];z=(y==12)&(np.abs(x-c0)<(3 if d!='E' else 2));t.met(z,Q[3]);t.met(z&(x>c0+1),Q[2]);t.met((y==13)&((x==np.ceil(c0-3))|(x==np.floor(c0+3)))&(d!='E'),Q[2])
    if p.get('lunettes') and not dos:
        Q=pal(p['lunettes'])
        for a,b in Z:
            for i,j in((-2,10),(-2,11),(-1,12),(0,12),(1,11),(1,10)):
                u=a+(i if b is None or b<a else -i)
                if vis[Y+j,X+u]:t.px(X+u,Y+j,Q[2 if j<12 else 1])
        if d=='S':t.px(X+11,Y+10,Q[2]);t.px(X+12,Y+10,Q[2])
    lien=pal(p.get('lien','rouge'))
    if n=='queue':[t.px(X+a,Y+b,lien[3 if i%2 else 1]) for i,(a,b) in enumerate({'S':((18,6),(18,7)),'SE':((5,6),(5,7)),'E':((5,5),(5,6)),'NE':((6,4),(7,4),(8,4)),'N':((10,4),(11,4),(12,4),(13,4))}[d])]
    if n=='couettes':[t.px(X+a,Y+b,lien[3 if i%2 else 1]) for i,(a,b) in enumerate({'S':((4,8),(4,9),(19,8),(19,9)),'N':((4,8),(4,9),(19,8),(19,9)),'E':((7,8),(7,9)),'SE':((4,8),(4,9)),'NE':((4,8),(4,9),(18,9))}[d])]
    if 'chapeau' in p:chapeau(t,p['chapeau'],d,rg,x,y,X,Y)
def chapeau(t,c,d,rg,x,y,X,Y):
    n=c[0];Q=R[c[1]];q2=R[c[2]] if len(c)>2 else Q
    def bloc(L,Q):m=rg(L);t.tour(m);t.met(m,Q[2]);t.met(m&(x>15),Q[1]);t.met(m&~dec(m,1,1)&(x<13),Q[3]);return m
    # la visière regarde devant
    v={'S':(6,17),'SE':(9,20),'E':(12,21)}.get(d)
    if n=='bonnet':m=bloc([(-1,9,14),(0,7,16),(2,5,18),(4,5,18)],Q);t.met(m&(x%3==0),Q[1]);t.met(m&(x%3==1)&(y%2==0)&(x<14),Q[3]);m=bloc([(4,4,19),(5,4,19)],q2);t.met(m&(x%2==0),q2[1]);t.met(m&(x%2==1)&(x<12)&(y==4),q2[3]);b_=rg([(-4,11,13),(-2,10,13)]);t.tour(b_);t.met(b_,q2[2]);t.met(b_&((x+y)%2==0),q2[3]);t.met(b_&(x>12),q2[1])
    if n=='casquette':
        m=bloc([(-1,8,15),(0,6,17),(2,5,18),(5,5,18)],Q);t.met(m&((x==9)|(x==14))&(y>0),Q[1]);t.px(X+12,Y-1,q2[3])
        if v:m=bloc([(5,*v),(6,v[0]+1,v[1]-1 if d=='S' else v[1])],q2)
    if n=='paille' or n=='plume':m=bloc([(-3,8,15),(-2,6,17),(2,6,17)],Q);t.met(m&(y<1)&((x+y)%3==0),Q[1]);t.met(m&(y>=1),q2[2]);t.met(m&(y>=1)&(x>14),q2[1]);t.met(m&(y==1)&(x<11),q2[3]);m=bloc([(3,1,22),(4,0,23),(5,2,21)],Q);t.met(m&(y==4)&(x%3==1),Q[1]);t.met(m&(y==5),Q[1]);t.met(m&(y==5)&(x%4==2),Q[0])
    if n=='plume':[t.px(X+a,Y+b,R['creme'][3]) for a,b in((16,0),(17,-1),(18,-2),(19,-3),(20,-3),(18,-1),(19,-2))]
    if n=='feutre':m=bloc([(-2,8,15),(-1,6,17),(2,6,17)],Q);t.met(m&(y>=1),q2[1]);m=bloc([(3,3,20),(4,2,21)],Q);t.met(m&(y==4),Q[1])
    if n=='haut':m=bloc([(-7,6,17),(2,7,16)],Q);t.met(m&(x==8)&(y<0)&(y>-6),Q[3]);t.met(m&(y>0),q2[2]);t.met(m&(y>0)&(x<11),q2[3]);m=bloc([(3,3,20),(4,4,19)],Q)
    if n=='marin':
        bloc([(-2,7,16),(-1,4,19),(0,4,19),(1,5,18)],Q);m=bloc([(2,6,17),(4,6,17)],q2)
        if v:t.px(X+(v[0]+v[1])//2,Y+3,R['or'][3]);t.px(X+(v[0]+v[1])//2,Y+2,R['or'][3]);bloc([(5,*v)],R['noir'])
    if n=='beret':bloc([(-2,8,16),(-1,5,19),(1,4,20),(3,5,18)],Q)
    if n=='bandeau':t.met((y==3)&(x>5)&(x<18),Q[2])
    if n=='couronne':[t.px(X+a,Y+b,R['or'][3]) for a,b in((8,2),(9,1),(10,2),(11,1),(12,0),(13,1),(14,2),(15,1),(12,2),(9,2),(15,2))]
    if n=='mine':# un casque de mineur, sa lampe devant
        m=bloc([(-2,8,15),(-1,6,17),(2,5,18),(4,5,18)],Q);t.met(m&(np.abs(x-{'S':11.5,'N':11.5,'SE':13,'NE':10}.get(d,15))<1.2)&(y<3),Q[3]);m=bloc([(4,4,19),(5,3 if d not in('SE','E') else 5,20 if d not in('SE','E') else 21)],Q);t.met(m&(y==5),Q[1])
        if v:
            l0={'S':10,'SE':13,'E':16}[d];q=rg([(0,l0,l0+3),(3,l0,l0+3)]);t.tour(q);t.met(q,R['creme'][3]);t.met(q&(x==l0+3),R['or'][3]);t.met(q&(y==3),R['or'][2]);t.px(X+l0+1,Y+1,(255,255,255))
    if n=='toque':# une toque bien gonflée, un peu de travers
        m=rg([(-7,7,12),(-6,5,17),(-4,4,19),(-2,5,18),(-1,6,17)]);t.tour(m);q=np.full(m.shape,2);q+=(np.hypot(x-8.5,y+5)<2.6)*1+(np.hypot(x-14,y+4.4)<2)*1;q-=(x>16)*1+(y>-3)*((x%4)==1);q=np.clip(q,1,3);[t.met(m&(q==k),Q[k]) for k in range(4)]
        m=bloc([(0,6,17),(3,5,18)],Q);t.met(m&(x%4==0),Q[2]);t.met(m&(y==3),Q[1])
    if n=='casque':
        t.met((np.hypot(x-11.5,y-5)<10.4)&(np.hypot(x-11.5,y-5)>8.9)&(y<5),Q[2])
        for a in {'S':(3,18),'N':(3,18),'E':(9,),'SE':(5,),'NE':(5,)}[d]:bloc([(6,a,a+2),(10,a,a+2)],Q)
