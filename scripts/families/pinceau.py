# Un pinceau à pixels pour des portraits de 64 pixels : aplats francs, ombres découpées net, contours sombres et colorés. Aucun dégradé.
import numpy as np
from PIL import Image,ImageDraw
N=64
BAS=[0]# de combien descendre le portrait, pour qu'un grand chapeau tienne dans le cadre
# contour, ombre profonde, ombre, base, lumière
R={k:[tuple(int(c[i:i+2],16) for i in(1,3,5)) for c in v.split()] for k,v in {
 'clair':'#6e2530 #c4604e #e88f6c #fcc196 #ffdfb4','rose':'#6e2234 #bf5650 #e58468 #fab48e #ffd4aa','hale':'#5c2028 #a85038 #cf7a4c #eba66c #fbc88c','brun':'#3a1524 #6e3430 #8e4c38 #b06a48 #ca8a5c',
 'noir':'#150f1c #28212e #3b3442 #524a5a #80788c','brune':'#2a1020 #4a2028 #6c3430 #8e4c38 #b87450','chatain':'#3c1624 #703028 #9c4e30 #c47840 #e8a85c','blond':'#6a2c20 #b06024 #dc942c #f8c848 #fff08c','roux':'#501424 #942c24 #cc4c28 #f07c34 #ffb45c','gris':'#2e2c4c #5c5c80 #8888a8 #b4b8cc #e4e8f0','blanc':'#4c4870 #8c8cb0 #b8bcd4 #e0e4f0 #ffffff',
 'rouge':'#48102c #841c34 #b83038 #e05440 #fc8c60','bleu':'#141c50 #243c84 #2c64b0 #4494d8 #80ccf4','vert':'#10303c #1c5440 #2c7c44 #54a848 #98d460','jaune':'#642c1c #b0601c #e09824 #fccc40 #fff490','violet':'#28104c #4c2078 #7434a0 #a058c4 #d490e4','rosev':'#581444 #a03064 #d85080 #f484a0 #ffbcc4','nuit':'#100e2c #201c48 #302c64 #484884 #7074b0','creme':'#604048 #a88074 #d4b494 #f4e0b8 #fffae0','turquoise':'#0c2c48 #14585c #1c8880 #40b8a0 #8ce8c0','marron':'#2c1020 #542428 #7c3c2c #a45c38 #cc8850','kaki':'#20283c #3c4838 #5c6c3c #849850 #b8c870','orange':'#501820 #983018 #d0581c #f48c2c #ffc45c','paille':'#5c2c20 #a0642c #d0983c #f4cc60 #fff4a0','jean':'#141c44 #283868 #3c5890 #5c80b4 #90b0d8','or':'#4c2014 #9c5c18 #dc9c24 #fcd84c #fffcb4'}.items()}
def lisse(P,n=8):
    P=np.array(P,float);m=len(P);o=[]
    for i in range(m):
        a,b,c,d=(P[(i+k)%m] for k in(-1,0,1,2))
        for t in np.linspace(0,1,n,endpoint=False):o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return o
def masque(P):
    k=6;im=Image.new('L',(N*k,N*k));ImageDraw.Draw(im).polygon([(x*k,(y+BAS[0])*k) for x,y in P],fill=1)
    return np.asarray(im).reshape(N,k,N,k).mean((1,3))>=.5
def pousse(m,dx,dy):
    q=np.zeros_like(m);ys,xs=np.nonzero(m);xs,ys=xs+dx,ys+dy;b=(xs>=0)&(xs<N)&(ys>=0)&(ys<N);q[ys[b],xs[b]]=1;return q
def dedans(m):p=np.pad(m,1,mode='edge');return m&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
class Toile:
    def __init__(s):s.c=np.zeros((N,N,3),'u1');s.a=np.zeros((N,N),bool);s.n=np.full((N,N),'','U10')
    def met(s,m,c):s.c[m]=c;s.a|=m
    # une forme : base, ombre en croissant à droite et en bas, éclat en haut à gauche, contour
    def forme(s,P,r,ombre=(3,2),lum=(2,2),rond=True,contour=0,dans=None,fond=False,porte=False):
        m=P if isinstance(P,np.ndarray) else masque(lisse(P) if rond else P)
        if dans is not None:m=m&dans
        if porte:s.portee(m)
        s.n[m]=r;nom=r;r=R[r];s.met(m,r[2 if fond else 3])
        if ombre:
            p=pousse(m,-ombre[0],-ombre[1]);p[N-1-ombre[1]:]=pousse(m,-ombre[0],0)[N-1-ombre[1]:];s.met(m&~p,r[1 if fond else 2])
        if lum and not fond:
            i=dedans(m);s.met(i&~pousse(i,*lum)&~(i&~pousse(m,-ombre[0]-1,-ombre[1]-1) if ombre else 0),r[4])
        if contour is not None:s.met(m&~dedans(m),r[contour] if contour else s.fonce(nom))
        return m
    # une chevelure : une seule masse. Les mèches partent de la racine `o`, s'écartent puis tombent ; `creux` sont les creux
    # de la frange, d'où remonte un sillon. Un reflet dentelé fait le tour du crâne.
    def masse(s,P,r,o,creux=(),larg=20,haut=20,reflet=7,fond=False,graine=1,sillons=(),long=.8):
        m=P if isinstance(P,np.ndarray) else masque(P);C=R[r];g=np.random.default_rng(graine)
        y,x=np.mgrid[0:N,0:N]+.5;y=y-BAS[0];d=np.clip((y-o[1])/haut,0,1);W=lambda d:larg*np.sqrt(1-(1-d)**2)+2.5
        k=(x-o[0])/W(d);t=np.full((N,N),1 if fond else 3)
        t[k>.62]-=1;bord=m&~(pousse(m,0,-2)|(y+BAS[0]>N-3));t[bord]=np.minimum(t[bord],1 if fond else 2)
        if not fond:
            b=np.floor(k*9+20).astype(int);h=g.uniform(-1.6,1.6,60)[b.clip(0,59)];e=g.uniform(1.6,3.6,60)[b.clip(0,59)]
            v=y-o[1]-reflet-5*k*k-h;t[(v>0)&(v<e)&(k<.55)&(k>-1.15)]=4
        for (a,c),long in [(p,.62) for p in creux]+[(p,long) for p in sillons]:
            q=(a-o[0])/W(np.clip((c-o[1])/haut,0,1));ys=np.arange(o[1]+(c-o[1])*(1-long),c+1,.25)
            for yy in ys:
                xx=o[0]+q*W(np.clip((yy-o[1])/haut,0,1));X,Y=int(xx),int(yy+BAS[0])
                if 0<=X<N and 0<=Y<N:
                    t[Y,X]=(0 if fond else 1) if yy>c-(c-o[1])*.3 else min(t[Y,X],2 if not fond else 0)
        s.portee(m)
        for n in range(5):s.met(m&(t==n),C[n])
        s.met(m&~dedans(m),s.fonce(r));s.n[m]=r;return m
    def fonce(s,r):return tuple((np.array(R[r][0])*.45+np.array(R[r][1])*.55).astype(int))
    # l'ombre que porte une forme sur la peau, juste dessous
    def portee(s,m,dx=1,dy=2):
        o=(pousse(m,dx,dy)|pousse(m,0,1)|pousse(m,dx,1))&~m
        for p in('clair','rose','hale','brun'):
            z=o&(s.n==p)
            for a,b in((4,2),(3,2)):s.c[z&(s.c==R[p][a]).all(2)]=R[p][b]
    def trait(s,P,c,dans=None,ep=1):
        im=Image.new('L',(N,N));ImageDraw.Draw(im).line([(int(x),int(y)+BAS[0]) for x,y in P],fill=1,width=ep);m=np.asarray(im)>0
        if dans is not None:m=m&dans
        s.met(m,R[c[0]][c[1]])
    def pose(s,x,y,g,L):
        y+=BAS[0]
        for j,q in enumerate(g):
            for i,c in enumerate(q):
                if c in L and 0<=y+j<N and 0<=x+i<N:
                    r=L[c];s.c[y+j,x+i]=R[r[0]][r[1]] if isinstance(r,tuple) else tuple(int(r[k:k+2],16) for k in(1,3,5));s.a[y+j,x+i]=1
    def image(s,fond=None):
        o=np.zeros((N,N,4),'u1')
        if fond is not None:o[...,:3]=fond;o[...,3]=255
        for r in np.unique(s.n[s.a]):# le tour du personnage, seul, est tout à fait sombre
            if r:s.c[s.a&~dedans(s.a)&(s.n==r)]=R[r][0]
        o[s.a,:3]=s.c[s.a];o[s.a,3]=255;return Image.fromarray(o)
