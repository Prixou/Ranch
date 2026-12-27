# Les petits marcheurs : cinq directions (la gauche se dessine en miroir), quatre images de marche.
from pinceau import *
from portraits import mix
W,H=32,44
DIRS='S','SE','E','NE','N'
def marcheur(p,d,f):
    t=Toile(W,H);P=R[p['peau']];C=R[p['ch']];T=R[p['haut'][1]];B=R[p['bas'][1]];S=R[p.get('chaus','marron')];g=p['corps'];kind=p['bas'][0]
    e=g=='e';l=1 if g=='m' else 0;X=4;a=(0,1,0,-1)[f];bob=1 if a else 0
    sol=H-3;haut_=33 if g!='e' else 27;y0=sol-haut_+bob# le haut du crâne
    y,x=np.mgrid[0:H,0:W];x=x-X
    ep=y0+14;ta=ep+(7 if not e else 5);dos=d in('N','NE');cote=d=='E'
    for q in range(5 if not cote else 6,20 if not cote else 18):t.px(X+q-(0),sol,(0,0,0))
    for q in range(7,17):t.px(X+q,sol+1,(0,0,0))
    ombre=t.a.copy();V=R[p['veste'][1]] if 'veste' in p else None;man=p.get('manche',99);M=V or T
    def rg(L):return t.rangs([(q,X+b,X+c_) for q,b,c_ in L])
    # jambes
    def jambe(x0,x1,dx,leve,ton):
        fin=sol-1-leve;nu={'short':ta+4,'jupe':ta,'robe':ta}.get(kind,99);m=rg([(ta,x0,x1),(ta+3,x0+dx//2,x1+dx//2),(fin,x0+dx,x1+dx)]);t.tour(m);t.met(m,P[ton-1]);t.met(m&(y<=nu),B[ton]);t.met(m&(y<=nu)&~dec(m,1,0),B[min(ton+1,3)] if ton==2 else B[ton])
        t.met(m&~dec(m,-1,0)&(y<=nu),B[ton-1])
        h=3 if p.get('bottes') else 1;k=m&(y>fin-h);t.met(k,S[ton]);o=1 if cote else 0
        s_=rg([(fin,x0+dx-(0 if d!='S' else 0),x1+dx+(2 if cote else 1 if d in('SE','NE') else 0))]);t.tour(s_);t.met(s_,S[ton]);t.met(s_&(y==fin)&(x>=x0+dx+1),S[min(ton+1,3)])
    if d in('S','N'):
        for (u,v),q,ton in(((8-l,11),a>0,1 if d=='S' else 2),((12,15+l),a<0,2)):jambe(u,v,0,2 if q else 0,ton)
    elif cote:jambe(9,13,-3*a,1 if a<0 else 0,1);jambe(10,14,3*a,1 if a>0 else 0,2)
    else:jambe(12 if d=='SE' else 11,15,2*a,2 if a<0 else 0,1);jambe(8,12,-2*a,2 if a>0 else 0,2)
    # bras
    def bras(x0,x1,dx,dy,ton):
        fin=ta-1+dy;m=rg([(ep+1,x0,x1),(ep+4,x0+dx//2,x1+dx//2),(fin,x0+dx,x1+dx)]);h=rg([(fin+1,x0+dx,x1+dx),(fin+2,x0+dx,x1+dx)]);t.tour(m|h);t.met(m|h,P[ton]);t.met((m|h)&~dec(m|h,-1,0),P[ton-1])
        z=m&(y<=(ep+3 if man=='c' else ep-1 if man=='0' else 99));t.met(z,M[ton]);t.met(z&~dec(z,1,0),M[min(ton+1,3)] if ton==2 else M[ton]);t.met(z&~dec(z,-1,0),M[ton-1])
    if d=='S' or d=='N':bras(4-l,6-l,0,-a,1 if d=='S' else 2);bras(17+l,19+l,0,a,2 if d=='S' else 1)
    elif cote:bras(11,13,3*a,0,1)
    elif d=='SE':bras(16,18,a,-abs(a),1)
    else:bras(16+l,18+l,a,0,2)
    # buste
    x0,x1=(7-l,16+l) if not cote else (9-l,14+l)
    if d in('SE','NE'):x0,x1=8-l,15+l
    lo=ta+1
    if kind=='robe':lo=ta+5
    m=rg([(ep-1,x0+1,x1-1),(ep,x0,x1),(ta-1,x0+(0 if g=='m' else 1),x1-(0 if g=='m' else 1)),(ta+1,x0,x1)])
    if kind in('jupe','robe'):
        j=rg([(ta,x0+1,x1-1),(lo if kind=='robe' else ta+5,x0-1,x1+1)]);Q=B if kind=='jupe' else T;t.tour(j);t.met(j,Q[2]);t.met(j&(x>=x1-2),Q[1]);t.met(j&(x%4==1)&(y>ta+1),Q[1]);t.met(j&~dec(j,0,-1),Q[3])
    t.tour(m);t.met(m,T[2]);t.met(m&(x>=x1-1),T[1]);t.met(m&(y==ep+1)&(x<x1-3)&(x>x0),T[3]);t.met(m&(y==ta+1),T[1])
    q=p.get('motif')
    if q=='raies':t.met(m&((y-ep)%3==1),R[p['m2']][2])
    if q=='carreaux':t.met(m&(((y-ep)%4==2)|(x%4==1)),T[0])
    if 'salopette' in p:
        Q=R[p['salopette']];t.met(m&(y>ep+2)&(x>x0+1)&(x<x1-1)|(m&(y>ta-2)),Q[2]);t.met(m&((x==x0+2)|(x==x1-2)),Q[2]);t.met(m&(y>ep+2)&(x>=x1-2),Q[1])
    avant=11.5 if d=='S' else 13.5 if d=='SE' else 14.5
    if not dos:
        c_=p.get('col')
        if c_=='rond' or c_=='v':t.met(m&(y<=ep)&(abs(x-avant)<2),P[2])
        if c_=='chemise' and not V:t.met(m&(y<=ep)&(abs(x-avant)<3),R['creme'][3])
    if p.get('col')=='roule':q=rg([(ep-1,8,15),(ep,8,15)]);t.met(q,T[3]);t.met(q&(x>12),T[2])
    if V:
        lon=ta+(5 if p['veste'][0]=='longue' else 1);v=m|(rg([(ta,x0,x1),(lon,x0-1,x1+1)]) if lon>ta+1 else m);
        fente=(abs(x-avant)<1.6) if not dos else np.zeros_like(m)
        if cote:fente=(x>=14)&(y<=ta+1)
        t.tour(v&~fente|m);t.met(v&~fente,V[2]);t.met(v&~fente&(x>=x1-1),V[1]);t.met(v&~fente&(y==ep+1)&(x<x1-3)&(x>x0),V[3]);t.met(v&~fente&~dec(v,0,-1),V[1])
        if not cote:t.met(v&~fente&(dec(fente&v,-1,0)|dec(fente&v,1,0)),V[1])
        t.met(v&fente&(y>ta+1),B[1])
    if not dos:
        c0=int(avant)
        if 'cravate' in p:[t.px(X+c0,ep+i,R[p['cravate']][2 if i<4 else 1]) for i in range(6)]
        if 'noeud' in p:[t.px(X+c0+i,ep,R[p['noeud']][3 if i%3 else 2]) for i in range(-1,3 if not cote else 1)]
        if 'collier' in p:[t.px(X+c0+i,ep+(0 if abs(i-.5)>1 else 1),R[p['collier']][3]) for i in range(-1,3 if not cote else 1)]
    if 'ceinture' in p and not V:t.met(m&(y==ta),R[p['ceinture']][1]);t.px(X+int(avant),ta,R['or'][3]) if not dos else 0
    if 'echarpe' in p:q=rg([(ep-1,7,16),(ep+1,7,16)]);t.tour(q);t.met(q,R[p['echarpe']][2]);t.met(q&(x%3==0),R[p['echarpe']][1])
    if cote:bras(10,13,-3*a,0,2)
    if d=='SE':bras(6-l,8-l,-a,-abs(a),2)
    if d=='NE':bras(6-l,8-l,-a,0,2)
    tete(t,p,d,X,y0,P,C)
    if 'sac' in p.get('objet',[]) and not dos:
        Q=R[p.get('sac','marron')];s0={'S':17,'SE':3,'E':8-3*a}[d]+(l if d=='S' else -l);q=rg([(ta+3,s0,s0+5),(ta+6,s0,s0+5)]);t.tour(q);t.met(q,Q[2]);t.met(q&(y==ta+3),Q[3])
    if 'canne' in p.get('objet',[]):
        s0={'S':19+l,'SE':6-l,'E':12-3*a,'N':3-l,'NE':18}[d]
        for q in range(ta+1,sol):t.px(X+s0,q,R['marron'][3])
        t.px(X+s0-1,ta+1,R['or'][3]);t.px(X+s0,ta+1,R['or'][2])
    o=np.array(t.image());o[ombre&(o[...,:3].sum(2)==0)]=(20,14,24,90);return o
CAP=[(0,9,14),(1,7,16),(2,6,17),(3,5,18),(9,5,18),(11,6,17),(12,7,16)]
def tete(t,p,d,X,Y,P,C):
    y,x=np.mgrid[0:H,0:W];y=y-Y;x=x-X;n=p['coupe'];fr=p.get('frange','balayee')
    rg=lambda L:t.rangs([(Y+q,X+b,X+c_) for q,b,c_ in L])
    cap=rg(CAP)
    if d=='S':vis=rg([(6,7,16),(11,7,16),(12,8,15),(13,10,13)])
    elif d=='SE':vis=rg([(6,9,17),(11,9,17),(12,10,16),(13,11,14)])
    elif d=='E':vis=rg([(6,11,17),(11,11,17),(12,11,16),(13,11,15)])
    elif d=='NE':vis=rg([(8,16,18),(11,15,17),(12,14,16)])
    else:vis=t.vide()
    dos=d in('N','NE')
    # la longueur
    D=t.vide()
    if n in('longue','ondulee','carre'):
        z={'longue':20,'ondulee':18,'carre':15}[n]
        if d=='S':D=rg([(8,4,6),(z,4,6)])|rg([(8,17,19),(z,17,19)])
        elif d=='SE':D=rg([(8,4,8),(z,4,8)])|rg([(12,17,18),(z-2,17,18)])
        elif d=='E':D=rg([(8,4,9),(z,3,9)])
        elif d=='NE':D=rg([(8,4,15),(z,4,14)])
        else:D=rg([(8,4,19),(z,5,18)])
        if n=='ondulee':D&=~(((y%4)==0)&((x==4)|(x==19)))
    if n=='queue':D=rg({'S':[(7,19,20),(10,19,21),(14,19,20)],'SE':[(6,2,5),(9,0,5),(15,1,4),(17,2,3)],'E':[(5,1,5),(8,-1,5),(14,-1,3),(17,0,2)],'NE':[(5,5,9),(8,4,9),(16,5,9),(18,6,8)],'N':[(5,9,14),(8,9,14),(16,10,14),(18,11,12)]}[d])
    if n=='tresse':D=rg({'S':[(12,17,19),(21,17,19)],'SE':[(12,5,8),(21,5,7)],'E':[(11,6,9),(20,5,8)],'NE':[(10,8,11),(21,8,11)],'N':[(10,10,13),(21,10,13)]}[d])
    if n=='couettes':
        g_=[(8,2,4),(10,1,4),(15,1,3),(17,2,3)];r_=[(q,23-c_,23-b) for q,b,c_ in g_];D=rg(g_)|rg(r_) if d in('S','N') else rg([(8,4,7),(10,2,7),(15,3,6),(17,4,5)]) if d=='E' else rg(g_)|(rg([(9,18,20),(14,18,19)]) if d=='NE' else rg([(9,19,20),(13,19,20)]))
    if n=='chignon':D=rg([(-4,10,13),(-3,9,14),(0,9,14)] if d in('S','N') else [(-4,8,11),(-3,7,12),(0,7,12)] if d!='E' else [(-3,5,8),(-2,4,9),(1,4,9)])
    if D.any():
        t.tour(D);t.met(D,C[2]);t.met(D&~dec(D,-1,-1),C[1]);t.met(D&((x*2+y)%5==0),C[1]);t.met(D&~dec(D,1,1)&(x<12),C[3] if n in('queue','couettes','chignon') else C[2])
        if n=='tresse':t.met(D&(y%3==0),C[0]);t.met(D&(y%3==1),C[3])
    peau=n in('chauve','tempes')
    if peau:h=t.vide();cr=cap
    else:
        cr=cap
        if n=='afro':cr=(np.hypot(x-11.5,(y-5)*1.05)<9)&(y<12)
        if n in('epis',) or fr=='epis':
            for a,b in((6,1),(7,0),(9,-1),(12,-1),(13,-1),(15,0),(17,1),(18,2),(5,2),(19,4),(4,5)):cr[Y+b,X+a]=1
        # la frange
        bas={'balayee':lambda u:7-(u/9)*2.2 if u<7 else 5,'droite':lambda u:7,'milieu':lambda u:4+abs(u-4.5)*.75,'epis':lambda u:6+(int(u)%3==1),'arriere':lambda u:3.6,'courte':lambda u:5+(int(u)%3==0)}[fr]
        g0={'S':7,'SE':9,'E':11}.get(d,99);w={'S':1,'SE':1.1,'E':1.4}.get(d,1)
        lim=np.vectorize(lambda u:bas(min(max(u,0),9)))((x-g0)*w) if d in('S','SE') else np.vectorize(lambda u:bas(9-min(max(u,0),9)) if fr in('balayee',) else bas(min(max(u,0),9)))((x-g0)*w)
        V=vis if dos else rg([(3,*{'S':(7,16),'SE':(9,17),'E':(11,18)}[d]),(13,*{'S':(7,16),'SE':(9,17),'E':(11,18)}[d])])&(y>=lim)
        h=cr&~V
        if fr=='arriere' or n in('courte','epis'):h&=~((y>10)&(not dos)&(d!='E'))
    m=vis|(cr if peau else h);t.tour(m|vis);t.met(m,P[2])
    if not dos:t.met(vis&(x>=(16 if d=='S' else 17)),P[1]);t.met(vis&(y>=12),P[1])
    if peau:
        t.met(cr&(x>15),P[1]);t.met(cr&(y==2)&(x>7)&(x<11),P[3])
        if n=='tempes':
            z={'S':((x<7)|(x>16)),'SE':x<9,'E':x<11,'NE':x<15,'N':x<99}[d]&cr&(y>5);t.met(z,C[2]);t.met(z&(x>13),C[1]);t.met(z&(y>10),C[1])
    else:
        t.met(h,C[2]);t.met(h&(x>15),C[1]);t.met(h&(y>(10 if dos else 8)),C[1]);t.met(h&~dec(h,0,-1)&(y>3),C[1])
        if n=='afro':g=np.random.default_rng(5).random((H,W));t.met(h&(g>.8)&(x<13),C[3]);t.met(h&(g<.2),C[1])
        else:
            for a,b in((8,3),(9,3),(10,2),(11,3),(13,3),(7,4),(14,4)):
                if h[Y+b,X+a]:t.px(X+a,Y+b,C[3])
            for a,b in((8,5),(10,5),(12,4),(15,5),(6,6),(11,1)) if not dos else ((8,6),(8,7),(11,5),(11,6),(11,7),(14,6),(14,7),(6,8),(9,9),(13,9)):
                if h[Y+b,X+a]:t.px(X+a,Y+b,C[1])
            t.met(h&(x==5)&(y>4)&(y<(99 if dos else 0)),C[1])
        if not dos:t.met(dec(h,0,1)&vis&~h&(y<9),P[1])
    # oreille, yeux, barbe
    if d=='E' and n not in('longue','ondulee','carre'):t.px(X+10,Y+9,P[2]);t.px(X+10,Y+10,P[1])
    if d=='S' and n not in('longue','ondulee','carre','afro'):t.px(X+5,Y+9,P[2]);t.px(X+18,Y+9,P[1]);t.px(X+6,Y+9,P[1]);t.px(X+17,Y+9,P[1])
    oe=R[p['yeux']];Z={'S':(9,14),'SE':(12,16),'E':(15,)}.get(d,())
    if p.get('barbe') and not dos:
        Q=R[p['barbe']];q=(vis&(y>=10)|rg([(13,*{'S':(9,14),'SE':(10,15),'E':(11,15)}[d]),(15,*{'S':(10,13),'SE':(11,14),'E':(12,15)}[d])]))&~((y==10)&(x>Z[0]-1)&(x<Z[-1]+1));t.met(q,Q[2]);t.met(q&((y>12)|(x>14)),Q[1]);t.tour(q,K,~vis&~t.a);[t.px(X+int((Z[0]+Z[-1])/2)+i,Y+12,Q[0]) for i in(0,1)]
    for a in Z:t.px(X+a,Y+9,oe[0]);t.px(X+a,Y+10,oe[1 if p['yeux']!='brune' else 0])
    if p.get('moustache') and not dos:
        Q=R[p['moustache']];c0=int((Z[0]+Z[-1])/2)+(1 if d=='E' else 0)
        for i in range(-2,4 if d!='E' else 2):t.px(X+c0+i,Y+11,Q[3 if i<1 else 2])
        t.px(X+c0-2,Y+12,Q[2]);t.px(X+c0+3,Y+12,Q[1]) if d!='E' else 0
    if p.get('lunettes') and not dos:
        for a in Z:
            for i,j in((-1,11),(0,11),(1,11)):t.px(X+a+i,Y+j,R[p['lunettes']][1]) if vis[Y+j,X+a+i] else 0
    if p.get('joues') and d=='S':t.px(X+8,Y+11,mix(P[2],(224,100,96),.4));t.px(X+15,Y+11,mix(P[2],(224,100,96),.4))
    lien=R[p.get('lien','rouge')][2]
    if n=='queue':[t.px(X+a,Y+b,lien) for a,b in {'S':((18,7),(18,8)),'SE':((5,7),(5,8)),'E':((5,6),(5,7)),'NE':((6,5),(7,5),(8,5)),'N':((10,5),(11,5),(12,5),(13,5))}[d]]
    if n=='couettes':[t.px(X+a,Y+b,lien) for a,b in {'S':((4,8),(4,9),(19,8),(19,9)),'N':((4,8),(4,9),(19,8),(19,9)),'E':((7,8),(7,9)),'SE':((4,8),(4,9)),'NE':((4,8),(4,9),(18,9))}[d]]
    if 'chapeau' in p:chapeau(t,p['chapeau'],d,rg,x,y,X,Y)
def chapeau(t,c,d,rg,x,y,X,Y):
    n=c[0];Q=R[c[1]];q2=R[c[2]] if len(c)>2 else Q
    def bloc(L,Q):m=rg(L);t.tour(m);t.met(m,Q[2]);t.met(m&(x>15),Q[1]);t.met(m&~dec(m,1,1)&(x<13),Q[3]);return m
    # la visière regarde devant
    v={'S':(6,17),'SE':(9,20),'E':(12,21)}.get(d)
    if n=='bonnet':m=bloc([(-1,9,14),(0,7,16),(2,5,18),(4,5,18)],Q);t.met(m&(x%3==0),Q[1]);m=bloc([(4,4,19),(5,4,19)],q2)
    if n=='casquette':
        bloc([(-1,8,15),(0,6,17),(2,5,18),(5,5,18)],Q)
        if v:m=bloc([(5,*v),(6,v[0]+1,v[1]-1 if d=='S' else v[1])],q2)
    if n=='paille' or n=='plume':m=bloc([(-3,8,15),(-2,6,17),(2,6,17)],Q);t.met(m&(y>=1),q2[2]);m=bloc([(3,1,22),(4,0,23),(5,2,21)],Q);t.met(m&(y==5),Q[1])
    if n=='plume':[t.px(X+a,Y+b,R['creme'][3]) for a,b in((16,0),(17,-1),(18,-2),(19,-3),(20,-3),(18,-1),(19,-2))]
    if n=='feutre':m=bloc([(-2,8,15),(-1,6,17),(2,6,17)],Q);t.met(m&(y>=1),q2[1]);m=bloc([(3,3,20),(4,2,21)],Q);t.met(m&(y==4),Q[1])
    if n=='haut':m=bloc([(-7,6,17),(2,7,16)],Q);t.met(m&(y>0),q2[2]);m=bloc([(3,3,20),(4,4,19)],Q)
    if n=='marin':
        bloc([(-2,7,16),(-1,4,19),(0,4,19),(1,5,18)],Q);m=bloc([(2,6,17),(4,6,17)],q2)
        if v:t.px(X+(v[0]+v[1])//2,Y+3,R['or'][3]);t.px(X+(v[0]+v[1])//2,Y+2,R['or'][3]);bloc([(5,*v)],R['noir'])
    if n=='beret':bloc([(-2,8,16),(-1,5,19),(1,4,20),(3,5,18)],Q)
    if n=='bandeau':t.met((y==3)&(x>5)&(x<18),Q[2])
    if n=='couronne':[t.px(X+a,Y+b,R['or'][3]) for a,b in((8,2),(9,1),(10,2),(11,1),(12,0),(13,1),(14,2),(15,1),(12,2),(9,2),(15,2))]
    if n=='casque':
        t.met((np.hypot(x-11.5,y-5)<10.4)&(np.hypot(x-11.5,y-5)>8.9)&(y<5),Q[2])
        for a in {'S':(3,18),'N':(3,18),'E':(9,),'SE':(5,),'NE':(5,)}[d]:bloc([(6,a,a+2),(10,a,a+2)],Q)
