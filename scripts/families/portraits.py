# Les familles en pied : 28 pixels sur 76, de trois quarts, deux yeux pour tout visage.
from pinceau import *
W,H=32,90
def personne(p):
    """peau, cheveux, coupe, haut, bas, corps ('f','m','e'), et des accessoires"""
    t=Toile(W,H);P=R[p['peau']];C=R[p['ch']];T=R[p['haut'][1]];B=R[p['bas'][1]];S=R[p.get('chaus','marron')];g=p['corps'];X=3
    # repères : épaules, taille, entrejambe, pieds ; un enfant est plus court, un homme plus large
    base=H-3
    if g=='e':ep,ta,en,pi=base-33,base-21,base-16,base;l=0
    elif g=='m':ep,ta,en,pi=base-52,base-34,base-27,base;l=1
    else:ep,ta,en,pi=base-51,base-35,base-27,base;l=0
    y0=ep-20# le haut du crâne
    e=g=='e'
    # ombre au sol
    for x in range(3,27):t.px(x,pi,(0,0,0));t.px(x,pi+1,(0,0,0)) if 6<x<24 else 0
    sol=t.a.copy()
    kind=p['bas'][0];cheville=pi-(6 if kind in('jean','court7') else 4)
    # jambes : la jambe du fond d'abord
    def jambe(L,ton,x):
        m=t.rangs(L);nu={'short':ta+(en-ta)+5,'jupe':ta+2,'robe':ta+2}.get(kind,cheville);y=np.mgrid[0:H,0:W][0]
        t.tour(m);t.met(m,P[ton-1]);t.met(m&(y<nu),B[ton])
        if ton==2:t.met(m&(y<nu)&~dec(m,1,0)&(y>en),B[3]);
        else:t.met(m&(y<nu)&~dec(m,-1,0),B[0])
        if kind=='jean':t.met(m&(y>=nu-2)&(y<nu),B[3] if ton==2 else B[2]);
        return m
    c0=X+4;h=en
    jambe([(ta,c0+1,c0+7),(h,c0+1,c0+6),(h+(pi-h)//2,c0+3,c0+7),(pi-2,c0+4 if not e else c0+3,c0+7 if not e else c0+6)],1,0)
    jambe([(ta,c0+4,c0+13+l),(h,c0+8,c0+13+l),(h+(pi-h)//2,c0+9 if not e else c0+9,c0+13+l),(pi-2,c0+11 if not e else c0+10,c0+14 if not e else c0+13)],2,0)
    def pied(x,ton):
        a=t.rangs([(pi-2,x+3,x+6),(pi-1,x,x+7)]);b=t.rangs([(pi,x-1,x+7)]);
        if p.get('bottes'):a|=t.rangs([(pi-10,x+3,x+7),(pi-2,x+3,x+7)])
        t.tour(a|b);t.met(a,S[ton]);t.met(b,(R['creme'] if p.get('semelle') else S)[ton+1 if ton<3 else 3]);t.px(x+1,pi-1,S[ton+1])
    pied(c0+(0 if not e else -1),1);pied(c0+(8 if not e else 7),2)
    # le bras du fond
    m=t.rangs([(ep+3,X+1,X+4),(ta-2,X,X+3),(ta+3,X,X+2)]);t.tour(m);manche=p.get('manche',99);y=np.mgrid[0:H,0:W][0];x=np.mgrid[0:H,0:W][1]
    bras=R[p['veste'][1]] if 'veste' in p else T
    fin=ep+6 if manche=='c' else ep if manche=='0' else ta-1
    t.met(m,P[1]);t.met(m&(y<fin),bras[0])
    # cou
    m=t.rangs([(ep-4,X+9-l,X+12),(ep+2,X+8-l,X+13)]);t.tour(m);t.met(m,P[1]);t.met(m&(y<ep-1),P[0])
    # buste
    f=g=='f'
    bas_haut={'robe':en+12 if not e else en+7}.get(kind,ta+(1 if kind!='jean' else 1))+p.get('long',0)
    L=[(ep-1,X+7,X+13),(ep,X+4-l,X+15+l),(ep+2,X+3-l,X+16+l),(ep+7,X+3-l,X+15+l if not f else X+14),(ta-3,X+5-l if f else X+4-l,X+13+l),(ta+1,X+4-l if not e else X+4,X+14+l)]
    if kind in('robe','jupe'):
        L2=[(ta-2 if kind=='robe' else ta,X+5,X+13),(ta+4,X+3,X+15),(bas_haut if kind=='robe' else en+(8 if not e else 5),X+2,X+17)];m=t.rangs(L2);Q=B if kind=='jupe' else T
        t.tour(m);t.met(m,Q[2]);t.met(m&(x<X+6)&(y>ta),Q[1])
        for a in(8,12,15):t.met(m&(x==X+a)&(y>ta+3+(a%3)),Q[1])
        t.met(m&~dec(m,0,-1),Q[3])
    if p.get('long'):L.append((bas_haut,X+3-l,X+15+l))
    m=t.rangs(L);t.tour(m);t.met(m,T[2]);t.met(m&(x<=X+4-l+(y>ep+9)*1),T[1])
    if f:t.met(m&(y>=ep+7)&(y<=ep+9)&(x<X+13),T[1]);t.met(m&(y==ep+4)&(x>X+4)&(x<X+11),T[3])
    else:t.met(m&(y==ep+8)&(x>X+3)&(x<X+9),T[1]);t.met(m&(y==ep+2)&(x>X+3)&(x<X+8),T[3])
    t.met(m&(y>=bas_haut-1)&(y<=bas_haut),T[1]);buste=m
    q=p.get('motif')
    if q=='raies':t.met(m&((y-ep)%4==2),R[p['m2']][2])
    if q=='carreaux':t.met(m&(((y-ep)%5==3)|((x-X)%5==1)),T[0])
    if q=='coeur':[t.px(X+a,ep+b,R[p['m2']][2]) for a,b in((6,5),(8,5),(6,6),(7,6),(8,6),(7,7))]
    # encolure
    if p.get('col')=='v':[t.met(m&(y==ep-1+i)&(abs(x-X-9.5)<=2.6-i),P[2 if i else 1]) for i in range(3)]
    elif p.get('col')=='rond':t.met(m&(y<=ep)&(x>=X+7)&(x<=X+12),P[2])
    elif p.get('col')=='roule':q=t.rangs([(ep-3,X+7,X+13),(ep,X+7,X+13)]);t.tour(q);t.met(q,T[3]);t.met(q&(x<X+9),T[2]);t.met(q&(y==ep),T[1])
    elif p.get('col')=='chemise':[t.px(X+a,ep+b,R[p.get('m3','creme')][k]) for a,b,k in((6,-1,3),(7,0,3),(8,1,3),(6,0,3),(7,1,2),(13,-1,3),(12,0,3),(11,1,3),(13,0,3),(12,1,2))]
    # salopette, tablier, cravate, nœud, collier, ceinture, écharpe
    if 'salopette' in p:
        Q=R[p['salopette']];q=m&(y>ep+6)&(x>=X+6)&(x<=X+13);t.met(q,Q[2]);t.met(q&(x<X+8),Q[1]);t.met(q&(y==ep+7),Q[3]);t.met(m&(y>ta-3),Q[2]);t.met(m&(y>ta-3)&(x<X+7),Q[1])
        for a in(6,13):t.met(m&(x==X+a)&(y<ep+8),Q[2]);t.px(X+a,ep+7,R['or'][3])
    if 'veste' in p:
        V=R[p['veste'][1]];o=p['veste'][0];lo={'longue':en+3,'courte':ta+1}[o]
        for q,k in((t.rangs([(ep,X+4-l,X+6),(ep+6,X+3-l,X+6),(ta,X+3-l,X+5),(lo,X+2-l,X+5)]),1),(t.rangs([(ep-1,X+12,X+14),(ep,X+12,X+15+l),(ep+6,X+12,X+16+l),(ta,X+12,X+15+l),(lo,X+12,X+16+l)]),2)):
            t.tour(q);t.met(q,V[2]);t.met(q&~dec(q,1,0) if k==1 else q&~dec(q,-1,0)&(y>ep+4),V[1]);t.met(q&~dec(q,-1,0) if k==1 else q&~dec(q,1,0),V[3] if k==2 else V[2]);t.met(q&(y==lo),V[1])
        if p.get('boutons'):[t.px(X+13,ep+a,R['or'][3]) for a in(7,11,15)]
    if 'cravate' in p:
        Q=R[p['cravate']];[t.px(X+a,ep+b,Q[k]) for a,b,k in((9,1,3),(10,1,2),(9,2,2),(9,3,2),(9,4,2),(9,5,2),(9,6,1),(10,3,1),(10,4,1),(10,5,1),(9,7,1))]
    if 'noeud' in p:Q=R[p['noeud']];[t.px(X+a,ep+b,Q[k]) for a,b,k in((7,0,3),(8,0,2),(7,1,2),(8,1,2),(9,0,1),(9,1,1),(10,0,3),(11,0,2),(10,1,2),(11,1,1),(7,2,1),(11,2,1))]
    if 'collier' in p:Q=R[p['collier']];[t.px(X+a,ep+b,Q[3]) for a,b in((7,0),(8,1),(9,2),(10,2),(11,1),(12,0))]
    if 'ceinture' in p:Q=R[p['ceinture']];t.met(m&(y==ta-1),Q[1]);t.met(m&(y==ta),Q[2]);t.px(X+8,ta,R['or'][3]);t.px(X+8,ta-1,R['or'][2])
    # le bras de devant
    xb=X+14+l;m=t.rangs([(ep+1,xb,xb+3),(ep+4,xb,xb+4),(ta-3,xb+1,xb+4),(ta,xb+1,xb+4)]);main=t.rangs([(ta+1,xb+1,xb+4),(ta+2,xb,xb+5),(ta+4,xb,xb+5),(ta+5,xb+1,xb+4)])
    t.tour(m|main);t.met(m|main,P[2]);t.met((m|main)&~dec(m|main,-1,0),P[1]);t.met(main&(y==ta+5),P[1]);
    fin=ep+7 if manche=='c' else ep if manche=='0' else ta
    z=m&(y<=fin)
    t.met(z,bras[2]);t.met(z&~dec(z,1,0),bras[3]);t.met(z&~dec(z,-1,0),bras[1]);t.met(z&(y==fin),bras[1] if manche!='c' else bras[3])
    if manche=='c':t.tour(z,bras[0],m|main)
    if p.get('bracelet'):t.met(m&(y==ta-1),R[p['bracelet']][2])
    # la tête
    tete(t,p,X,y0+0,P,C)
    if 'echarpe' in p:Q=R[p['echarpe']];q=t.rangs([(ep-2,X+6,X+14),(ep+1,X+6,X+14)])|t.rangs([(ep+1,X+11,X+14),(ep+10,X+11,X+13)]);t.tour(q);t.met(q,Q[2]);t.met(q&((x+y)%4==0),Q[1]);t.met(q&(y==ep-2),Q[3])
    for a in p.get('objet',[]):OBJ[a](t,p,X,ep,ta,en,pi,xb)
    im=np.array(t.image());im[sol&(im[...,:3].sum(2)==0)]=(20,14,24,90);return im
VISAGE={8:(8,15),9:(8,15),10:(8,15),11:(8,15),12:(8,15),13:(8,15),14:(8,15),15:(8,15),16:(9,14),17:(10,13)}
CRANE=[(1,10,15),(2,8,17),(3,7,18),(4,6,19),(5,6,19),(6,5,19),(12,5,19),(14,6,18),(15,7,17)]
# la fenêtre du visage laissée par la frange : rang -> (gauche, droite)
FRANGE={'balayee':{7:(13,14),8:(12,15),9:(10,15),10:(9,15),11:(8,15),12:(8,15)},'droite':{10:(8,15),11:(8,15),12:(8,15)},'milieu':{5:(11,12),6:(10,13),7:(9,14),8:(9,14),9:(8,15),10:(8,15),11:(8,15),12:(8,15)},
'epis':{7:(9,9),8:(9,10),9:(8,15),10:(8,15),11:(8,15),12:(8,15)},'arriere':{5:(9,14),6:(8,15),7:(8,15),8:(8,15),9:(8,15),10:(8,15),11:(8,15),12:(8,15)},'courte':{7:(8,9),8:(8,14),9:(8,15),10:(8,15),11:(8,15),12:(8,15)}}
def tete(t,p,X,Y,P,C):
    X-=1;y,x=np.mgrid[0:H,0:W];y=y-Y;x=x-X;coupe=p['coupe'];fr=p.get('frange','balayee');n=coupe
    V=t.rangs([(Y+a,X+b,X+c_) for a,(b,c_) in VISAGE.items()]);cr=t.rangs([(Y+a,X+b,X+c_) for a,b,c_ in CRANE])
    chauve=n=='chauve'
    # derrière : la longueur
    D=t.vide()
    if n=='longue':D=t.rangs([(Y+8,X+5,X+19),(Y+14,X+4,X+20),(Y+24,X+4,X+20),(Y+28,X+5,X+19)])
    if n=='ondulee':D=t.rangs([(Y+8,X+5,X+19),(Y+13,X+4,X+20),(Y+16,X+5,X+19),(Y+19,X+4,X+21),(Y+22,X+5,X+19)])
    if n=='carre':D=t.rangs([(Y+8,X+5,X+19),(Y+15,X+4,X+20),(Y+18,X+5,X+20)])
    if n=='queue':D=t.rangs([(Y+7,X+19,X+21),(Y+9,X+19,X+24),(Y+14,X+20,X+25),(Y+17,X+19,X+24),(Y+20,X+19,X+22),(Y+22,X+19,X+20)])
    if n=='couettes':D=t.rangs([(Y+10,X+2,X+4),(Y+13,X+0,X+4),(Y+18,X+1,X+4),(Y+21,X+2,X+3)])|t.rangs([(Y+10,X+20,X+23),(Y+13,X+20,X+25),(Y+18,X+21,X+25),(Y+21,X+22,X+23)])
    if n=='chignon':D=t.rangs([(Y-4,X+13,X+17),(Y-3,X+12,X+19),(Y+0,X+12,X+19),(Y+2,X+13,X+18)])
    if n=='tresse':
        for i in range(5):D|=t.rangs([(Y+14+i*4,X+18,X+21),(Y+15+i*4,X+17,X+22),(Y+16+i*4,X+17,X+22),(Y+17+i*4,X+18,X+21)])
    if n in('longue','ondulee','carre'):D&=~((y>16)&(x>8)&(x<15))
    if D.any() and n!='tresse':
        t.tour(D,K,~((y>15)&(x>8)&(x<15)&t.a&(np.abs(x-11.5)<2.6)));t.met(D,C[1]);t.met(D&~dec(D,-1,0),C[0]);t.met(D&((x*3+y)%7==0)&(y>3),C[0])
        if n in('queue','couettes','chignon'):t.met(D,C[2]);t.met(D&~dec(D,-1,-1),C[1]);t.met(D&((x+2*y)%7==0),C[1]);t.met(D&~dec(D,1,1)&((x+y)%3>0),C[3])
    if not chauve and n!='tempes':
        for a,(b,c_) in FRANGE[fr].items():V|=(y==a)&(x>=b)&(x<=c_)
    # le visage
    t.tour(V);t.met(V,P[2]);t.met(V&(x==15),P[1]);t.met(V&(y>=16),P[1]);t.met(V&(y==16)&(x<13),P[2])
    if chauve:
        t.tour(cr);t.met(cr|V,P[2]);t.met((cr|V)&((x>17)|((y>=16)&(x>12))),P[1]);t.met(cr&(y==4)&(x>9)&(x<13),P[3])
    else:
        F=FRANGE[fr];cv=t.vide()
        for a,(b,c_) in F.items():cv|=(y==a)&(x>=b)&(x<=c_)
        cv|=(y>12)&V
        if n in('courte','epis','tempes'):cr=t.rangs([(Y+a,X+b,X+c_) for a,b,c_ in [(1,10,15),(2,8,17),(3,7,18),(4,6,18),(5,6,19),(10,6,19),(12,7,18),(14,16,17)]])
        if n=='epis':
            for a,b in((8,1),(9,0),(12,0),(12,-1),(13,0),(16,0),(17,1),(17,0),(19,3),(20,3),(6,3),(5,3),(20,6),(5,7)):cr[Y+b,X+a]=1
        if n=='tempes':cr=t.rangs([(Y+6,X+6,X+7),(Y+12,X+6,X+7)])|t.rangs([(Y+5,X+17,X+19),(Y+14,X+16,X+18)])
        if n=='afro':
            Q=np.hypot(x-12.5,(y-5.5)*1.05)<9.2;cr=Q&(y<13)|(cr&(y<14))
        if n=='tempes':
            h0=t.rangs([(Y+a,X+b,X+c_) for a,b,c_ in CRANE[:-1]]);t.tour(h0|V);t.met(h0|V,P[2]);t.met((h0|V)&((x>17)|((y>=16)&(x>12))),P[1]);t.met(h0&(y==4)&(x>9)&(x<13),P[3])
        h=cr&~cv;t.tour(h,K,~V|h);t.met(h,C[2])
        bas=h&~dec(h,0,-1)
        t.met(h&(y>10)&(x>15),C[1]);t.met(h&(y>8)&(x<8),C[1]);t.met(h&(x>=18)&(y>5),C[1]);t.met(bas&(y>4),C[1])
        if n not in('tempes','afro'):
            for a,b in((14,3),(15,3),(16,4),(17,4),(17,5),(18,6),(9,5),(10,4),(11,4),(8,6),(13,4)):
                if h[Y+b,X+a]:t.px(X+a,Y+b,C[3])
            for a,b in((14,5),(13,6),(12,7),(11,7),(10,8),(16,7),(16,8),(17,9),(7,8),(7,7)) if fr!='droite' else ((9,7),(9,8),(12,7),(12,8),(15,7),(15,8),(17,8),(7,8)):
                if h[Y+b,X+a]:t.px(X+a,Y+b,C[1])
            for a,b in((6,10),(6,11),(16,11),(16,12)):
                if h[Y+b,X+a]:t.px(X+a,Y+b,C[0])
        if n=='afro':
            g=np.random.default_rng(3).random(h.shape);t.met(h&(g>.8)&(x-y<14),C[3]);t.met(h&(g<.22),C[1]);t.met(h&(x>18),C[1])
        if n in('longue','carre','ondulee'):# un pan devant l'épaule
            z=D&(x<8)&(y>9)&~V;t.met(z,C[2]);t.met(z&(x>6),C[1]);z=D&(x>16)&(y>10);t.met(z,C[1]);t.met(z&(x==18)&(y%5>1),C[2])
        if n=='tresse':
            t.tour(D);t.met(D,C[2]);t.met(D&((y-14)%4==3),C[0]);t.met(D&(((y-14)%4==1)&(x<20)),C[3]);t.met(D&(x>20),C[1])
        # ombre de la frange sur la peau
        t.met(dec(h,0,1)&V&~h&(y<12),P[1])
    if n not in('longue','ondulee','carre'):t.px(X+17,Y+11,P[2]);t.px(X+17,Y+12,P[2]);t.px(X+17,Y+13,P[1]);t.px(X+16,Y+12,P[1])
    if n=='queue' or n=='couettes':
        for a,b in(((19,8),(20,8),(20,9),(19,9)) if n=='queue' else ((4,11),(4,12),(19,11),(20,11),(20,12),(19,12))):t.px(X+a,Y+b,R[p.get('lien','rouge')][2])
    # barbe et moustache
    if p.get('barbe'):
        Q=R[p['barbe']];q=t.rangs([(Y+13,X+8,X+15),(Y+16,X+8,X+15),(Y+18,X+9,X+14),(Y+20,X+10,X+13)])&~((y==13)&(x>9)&(x<14))|((x>=15)&(x<17)&(y>10)&(y<16));t.tour(q,K,~V);t.met(q,Q[2]);t.met(q&((x>13)|(y>18)),Q[1]);t.met(q&(y==14)&(x>8)&(x<13),Q[3]);t.met((y==15)&(x>9)&(x<13),Q[0])
    if p.get('moustache'):
        Q=R[p['moustache']]
        for a,b,k in((8,15,2),(9,14,3),(10,14,3),(11,14,2),(12,14,3),(13,14,2),(14,15,1),(8,14,2),(9,15,2),(13,15,1),(14,14,2),(7,15,2)):t.px(X+a,Y+b,Q[k])
    # les yeux
    oe=R[p['yeux']]
    for a in(9,13):t.px(X+a,Y+11,oe[0]);t.px(X+a,Y+12,oe[1 if p['yeux']!='brune' else 0])
    if p.get('sourcils'):
        for a in(8,9,13,14):t.px(X+a,Y+9,R[p['sourcils']][1])
    if p.get('lunettes'):
        Q=R[p['lunettes']][1]
        for a in(8,12):
            for q,r in((0,2),(1,2),(2,2),(0,1),(2,1)):t.px(X+a+q,Y+11+r,Q)
        t.px(X+11,Y+11,Q)if False else None;t.px(X+15,Y+11,Q);t.px(X+16,Y+11,Q)
    if p.get('joues'):t.px(X+8,Y+14,mix(P[2],(224,100,96),.35));t.px(X+14,Y+14,mix(P[1],(224,100,96),.35))
    if 'chapeau' in p:chapeau(t,p,X,Y,x,y)
def mix(a,b,k):return tuple(int(i*(1-k)+j*k) for i,j in zip(a,b))
def bloc(t,m,Q,x,lum=True):
    t.tour(m);t.met(m,Q[2]);t.met(m&~dec(m,-2,0),Q[1])
    if lum:t.met(m&~dec(m,1,1)&(~(~dec(m,-2,0))),Q[3])
def chapeau(t,p,X,Y,x,y):
    n,r=p['chapeau'][:2];Q=R[r];r2=R[p['chapeau'][2]] if len(p['chapeau'])>2 else Q
    if n=='bonnet':
        bloc(t,t.rangs([(Y-1,X+10,X+15),(Y,X+8,X+17),(Y+2,X+6,X+19),(Y+5,X+5,X+20)]),Q,x)
        for a in(9,12,15,18):t.met(t.rangs([(Y+1,X+a,X+a),(Y+4,X+a,X+a)]),Q[1])
        b=t.rangs([(Y+6,X+5,X+20),(Y+8,X+5,X+20)]);bloc(t,b,r2,x);t.met(b&((x)%3==0),r2[1])
    if n=='casquette':
        bloc(t,t.rangs([(Y,X+9,X+16),(Y+1,X+7,X+18),(Y+3,X+6,X+19),(Y+6,X+5,X+20)]),Q,x);b=t.rangs([(Y+6,X+2,X+13),(Y+7,X+1,X+14),(Y+8,X+3,X+9)]);t.tour(b);t.met(b,r2[2]);t.met(b&(y==8),r2[1]);t.met(b&(y==6)&(x<10),r2[3])
    if n=='paille':
        bloc(t,t.rangs([(Y-2,X+9,X+15),(Y-1,X+7,X+17),(Y+4,X+6,X+18)]),Q,x);t.met(t.rangs([(Y+3,X+6,X+18),(Y+4,X+6,X+18)]),r2[1]);t.met(t.rangs([(Y+3,X+7,X+14)]),r2[2]);b=t.rangs([(Y+5,X+1,X+23),(Y+6,X-1,X+25),(Y+7,X+1,X+23)]);t.tour(b);t.met(b,Q[2]);t.met(b&(y==7),Q[1]);t.met(b&(y==5)&(x<15),Q[3])
    if n=='feutre':
        bloc(t,t.rangs([(Y-1,X+8,X+10),(Y-1,X+8,X+16),(Y,X+7,X+17),(Y+4,X+6,X+18)]),Q,x);t.px(X+12,Y-1,Q[1]);t.met(t.rangs([(Y+3,X+6,X+18),(Y+4,X+6,X+18)]),r2[1]);b=t.rangs([(Y+5,X+3,X+21),(Y+6,X+2,X+22)]);t.tour(b);t.met(b,Q[2]);t.met(b&(y==6),Q[1])
    if n=='haut':
        bloc(t,t.rangs([(Y-9,X+6,X+18),(Y+4,X+7,X+18)]),Q,x);b=t.rangs([(Y+2,X+7,X+18),(Y+4,X+7,X+18)]);t.met(b,r2[2]);t.met(b&(x>15),r2[1]);b=t.rangs([(Y+5,X+3,X+21),(Y+6,X+4,X+20)]);t.tour(b);t.met(b,Q[2]);t.met(b&(y==6),Q[1]);t.met(b&(y==5)&(x<11),Q[3])
    if n=='marin':
        bloc(t,t.rangs([(Y-1,X+7,X+16),(Y,X+4,X+20),(Y+2,X+4,X+21),(Y+3,X+6,X+19)]),Q,x);b=t.rangs([(Y+4,X+6,X+19),(Y+6,X+6,X+19)]);t.tour(b);t.met(b,r2[2]);t.met(b&(x>16),r2[1]);[t.px(X+a,Y+c_,R['or'][3]) for a,c_ in((10,4),(11,4),(10,5),(11,5))];b=t.rangs([(Y+7,X+4,X+14),(Y+8,X+5,X+10)]);t.tour(b);t.met(b,R['noir'][1]);t.met(b&(y==7)&(x<9),R['noir'][3])
    if n=='beret':
        bloc(t,t.rangs([(Y-1,X+8,X+17),(Y,X+5,X+20),(Y+3,X+4,X+22),(Y+5,X+6,X+20)]),Q,x);t.px(X+13,Y-2,K);t.px(X+13,Y-3,K)
    if n=='bandeau':b=((y==4)&(x>=6)&(x<=19))|((y==3)&(x>9)&(x<17));t.met(b,Q[2]);t.met(b&((x<8)|(x>17)),Q[1])
    if n=='couronne':[t.px(X+a,Y+b,R['or'][k]) for a,b,k in((9,2,2),(10,2,3),(11,2,2),(12,2,3),(13,2,2),(14,2,3),(15,2,2),(9,1,3),(12,1,3),(15,1,3),(12,0,3))]
    if n=='casque':
        b=(np.hypot(x-12.5,(y-6)*1.0)<11)&(np.hypot(x-12.5,(y-6))>9.3)&(y<7);t.met(b,Q[2]);b=t.rangs([(Y+8,X+17,X+20),(Y+9,X+16,X+21),(Y+13,X+16,X+21),(Y+14,X+17,X+20)]);bloc(t,b,Q,x)
    if n=='plume':
        chapeau(t,{'chapeau':('paille',r,p['chapeau'][2])},X,Y,x,y)
        [t.px(X+a,Y+b,R['creme'][k]) for a,b,k in((17,3,2),(18,2,3),(18,1,3),(19,1,2),(19,0,3),(20,-1,3),(21,-2,3),(22,-2,3),(20,0,2),(21,-1,2),(22,-1,2),(23,-1,1))]
def sac(t,p,X,ep,ta,en,pi,xb):
    Q=R[p.get('sac','marron')];m=t.rangs([(ta+9,xb-1,xb+7),(ta+16,xb-1,xb+7)]);t.tour(m)
    for y in range(ta+6,ta+9):t.px(xb,y,K);t.px(xb+5,y,K)
    for x in range(xb+1,xb+5):t.px(x,ta+5,K)
    t.met(m,Q[2]);t.met(t.rangs([(ta+9,xb-1,xb+7),(ta+10,xb-1,xb+7)]),Q[3]);t.met(t.rangs([(ta+15,xb-1,xb+7),(ta+16,xb-1,xb+7)]),Q[1]);t.px(xb+3,ta+11,R['or'][3])
def canne(t,p,X,ep,ta,en,pi,xb):
    for y in range(ta+1,pi+1):t.px(xb+6,y,R['marron'][2]);t.px(xb+7,y,K);t.px(xb+5,y,K) if y>ta+5 else 0
    for a in(4,5,6,7):t.px(xb+a,ta,R['or'][2 if a>5 else 3]);t.px(xb+a,ta-1,K)
def livre(t,p,X,ep,ta,en,pi,xb):
    m=t.rangs([(ta-4,X+7,X+14),(ta+3,X+7,X+14)]);bloc(t,m,R[p.get('livre','rouge')],0);t.met(t.rangs([(ta+3,X+7,X+14)]),R['creme'][3])
    q=t.rangs([(ta-1,xb-2,xb+2),(ta+2,xb-2,xb+1)]);t.tour(q);t.met(q,R[p['peau']][2])
def appareil(t,p,X,ep,ta,en,pi,xb):# pendu à son cou, l'objectif devant
    b=ep+13
    for i in range(b-ep-1):t.px(X+9+i*2//(b-ep),ep+1+i,R['marron'][1]);t.px(X+18-i*2//(b-ep),ep+1+i,R['marron'][1])
    m=t.rangs([(b,X+9,X+18),(b+6,X+9,X+18)]);t.tour(m);t.met(m,R['gris'][2]);t.met(t.rangs([(b,X+9,X+18),(b+1,X+9,X+18)]),R['gris'][3]);t.met(t.rangs([(b+6,X+9,X+18)]),R['gris'][1])
    for j,l in enumerate((1,2,2,1)):
        for i in range(-l,l+1):t.px(X+13+i,b+1+j+1,K if abs(i)==l or j in(0,3) else R['bleu'][3 if i<0 and j<2 else 2])
    t.px(X+17,b+1,R['or'][3]);t.px(X+10,b-1,R['rouge'][3]);t.px(X+11,b-1,R['rouge'][3])
OBJ={'sac':sac,'canne':canne,'livre':livre,'appareil':appareil}
