# Un petit pinceau à pixels : des formes lissées, éclairées d'en haut à gauche, rangées en demi-tons et cernées de leur propre couleur.
import numpy as np
from PIL import Image,ImageDraw
N=64
OPT={}
def carte(x,y,quoi='forme',my=0):# déplace le dessin selon la variante essayée
    if OPT.get('tete'):
        k=np.interp(y,[45,54],[1.13,.8]);x=31+(x-31)*k;y=np.interp(y,[-6,46,66],[-6.5,49.5,66])
    d=OPT.get('quart',0)
    if d:x-=d*(1.0 if quoi=='trait' else .75 if quoi=='poil' else .45 if quoi=='haut' else 0)
    return x,y
R={k:[tuple(int(c[i:i+2],16) for i in(1,3,5)) for c in v.split()] for k,v in {
 'rose':'#7a2f38 #b5574f #dd8468 #f4b08c #ffd2b0 #ffe9d6','clair':'#7d3a35 #b8654d #e2946c #f7c096 #ffdeb8 #fff1dd','dore':'#5e2c2a #97543a #c47f4e #e2a869 #f3cb8e #fde6bb','brun':'#43202a #6f3b30 #955639 #b97549 #d69964 #eebf8e','fonce':'#2b1526 #4a2730 #6b3b38 #8a5344 #ab7158 #cd9674',
 'noir':'#1b1019 #2f1e2a #473240 #624955 #876b70 #b79c94','cbrun':'#25121c #432327 #653830 #87513b #ab7350 #d2a076','chatain':'#3f1d22 #6d3829 #985a33 #c08244 #e0ad66 #f8d899','blond':'#6e3a22 #a8692a #d79a35 #f4c552 #ffe388 #fff7ca','roux':'#4d1722 #862f26 #bb4f2b #e27a3a #f8a75c #ffd69a','gris':'#3a3852 #615f7c #8a8aa2 #b2b3c4 #d6d8e0 #f4f5f7','blanc':'#5a5a80 #8d90b0 #b9bdd2 #dcdfea #f3f4f8 #ffffff','lavande':'#3c2a66 #644a94 #8d70bd #b598da #d9c4f0 #f6ecff',
 'kaki':'#232f28 #3d5036 #5d7446 #82985a #abbd7c #d9e2ae','jean':'#161f42 #28396b #405a93 #6083b9 #8fb0d8 #c8def0','brique':'#3f1424 #742a34 #a84840 #d26d50 #ee9a74 #ffcfa8','bleu':'#14284e #234c80 #3576ac #55a2cf #8bcbe6 #c9edf6','jaune':'#6a3420 #a5642a #d99336 #f6c04c #ffe07e #fff6c4','vert':'#122f38 #1f5548 #35805a #59a970 #90cf92 #ccefc2','prune':'#241236 #43235e #693985 #9458a8 #bd86c8 #e4bfe4','nuit':'#0f0d22 #1d1a3a #302e58 #4a4a7c #7375a6 #abadd2','bordeaux':'#2a0c20 #561830 #862b40 #b34a52 #d87a70 #f4b6a0','ivoire':'#7a5a5c #ab8d86 #d6bfae #f0dfc8 #fbf3e2 #ffffff','crose':'#5f1f4a #9c3f70 #d06a90 #f298ac #ffc4c8 #ffe8e4','turquoise':'#0f3844 #1b6068 #2f908c #58bfae #93e0ca #d0f7e6','or':'#4a2413 #8a4f1d #c47f26 #f0b83e #ffdf78 #fff8cc','paille':'#5e3420 #99632b #cb9540 #ecc35f #fbe292 #fff7cc','bois':'#33161a #5c2c22 #85472c #ad6a3b #d09354 #edc07e'}.items()}
def blur(a,r):
    k=max(1,int(r*3));w=np.exp(-.5*(np.arange(-k,k+1)/r)**2);w/=w.sum()
    for ax in(0,1):
        q=np.pad(a,[(k,k) if i==ax else (0,0) for i in(0,1)],mode='edge');a=sum(c*(q[j:j+a.shape[0]] if ax==0 else q[:,j:j+a.shape[1]]) for j,c in enumerate(w))
    return a
def lisse(P,ferme=True,n=10):
    P=np.array(P,float);m=len(P);o=[]
    for i in range(m if ferme else m-1):
        g=lambda k:P[(i+k)%m] if ferme else P[min(max(i+k,0),m-1)]
        a,b,c,d=g(-1),g(0),g(1),g(2)
        for t in np.linspace(0,1,n,endpoint=False):o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not ferme:o.append(P[-1])
    return np.array(o)
def teinte(n,l):# demi-tons, un peu moins vifs et plus terreux
    a=int(np.floor(l));b=min(a+1,5);c=np.array(R[n][a],float)*(1-(l-a))+np.array(R[n][b],float)*(l-a);g=c@(.3,.59,.11)
    return np.clip((c*.86+g*.14)*(1.0,.975,.92),0,255).astype(int)
for k in('rose','clair','dore','brun','fonce'):# la peau, puis la même qui rougit
    v={'brun':.26,'fonce':.24}.get(k,.3);R[k+'_j']=[tuple(int(a*(1-v)+b*v) for a,b in zip(c,(222,70,72))) for c in R[k]]
class Toile:
    def __init__(s,w=N,h=N):s.w,s.h=w,h;s.lev=np.full((h,w),-1.);s.col=np.zeros((h,w),'U10');s.m=None
    face=False
    def quoi(s,P):
        if not s.face:return 'forme'
        c=np.array(P)[:,1];return 'forme' if c.min()>44 else 'poil' if c.min()>28 else 'haut'
    def masque(s,P,droit=False):
        P=np.array(P,float) if droit else lisse(P);k=8;P=np.array([carte(x,y,s.quoi(P)) for x,y in P]);im=Image.new('L',(s.w*k,s.h*k));ImageDraw.Draw(im).polygon([tuple(p*k) for p in P],fill=1);return np.asarray(im).reshape(s.h,k,s.w,k).mean((1,3))>=.5
    def forme(s,P,r,rond=7,biais=0,ombre=(1,2),trait=.25,droit=False,dans=None,plat=1.):
        m=P if isinstance(P,np.ndarray) and P.dtype==bool else s.masque(P,droit)
        if dans is not None:m=m&dans
        # relief gonflé depuis le bord, éclairé d'en haut à gauche, puis rangé en paliers nets
        d=np.zeros((s.h,s.w));q=m.copy()
        for i in range(int(rond)):
            d+=q;p=np.pad(q,1,mode='edge');q=q&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
        z=blur(np.sqrt(np.clip(1-(1-d/rond)**2,0,1))*rond,1.3)*plat;gy,gx=np.gradient(z);n=np.sqrt(gx**2+gy**2+1);t=(gx*.62+gy*.72+.62)/n
        L=np.clip(np.digitize(t,[.16,.32,.48,.66,.9,1.02,1.1])*.5+1+biais,1,5)
        if ombre and (s.lev>=0).any():
            sh=np.roll(np.roll(m,ombre[1],0),ombre[0],1)&~m&(s.lev>1);sh[:ombre[1]]=0;s.lev[sh]=np.maximum(s.lev[sh]-.9,.9)
        s.lev[m]=L[m];s.col[m]=r;s.m=m
        if trait is not False:
            p=np.pad(m,1,mode='edge');b=m&~(p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]);cl=m&~(p[:-2,1:-1]&p[1:-1,:-2])&p[2:,1:-1]&p[1:-1,2:]
            
            if OPT.get('peint'):s.lev[b]=np.maximum(s.lev[b]-1.1,1.);s.lev[cl]=np.maximum(L[cl]-.3,2)
            else:s.lev[b]=trait;s.lev[cl]=trait+.6
        return m
    def ligne(s,P,lev,r=None,ep=1,dans=None,rel=False,lis=True):
        k=8;im=Image.new('L',(s.w*k,s.h*k));P=[carte(x,y,s.quoi(P)) for x,y in P];P=lisse(P,False) if lis and len(P)>2 else np.array(P,float);D=ImageDraw.Draw(im);D.line([tuple((p+.5)*k) for p in P],fill=1,width=int(ep*k))
        m=np.asarray(im).reshape(s.h,k,s.w,k).mean((1,3))>=.4;dans=s.m if dans is None else dans;m=m&dans
        if rel:s.lev[m]=np.clip(s.lev[m]+lev,1,5)
        else:s.lev[m]=lev
        if r:s.col[m]=r
    def pose(s,x,y,rows,legende):# un petit dessin, pixel par pixel
        w,h=len(rows[0]),len(rows);cx,cy=carte(x+w/2,y+h/2,'trait' if s.face and y+h<47 else 'forme');x,y=int(round(cx-w/2)),int(round(cy-h/2))
        for j,row in enumerate(rows):
            for i,c in enumerate(row):
                if c!='.' and 0<=y+j<s.h and 0<=x+i<s.w:
                    r,l=legende[c]
                    if r:s.col[y+j,x+i]=r
                    s.lev[y+j,x+i]=l
    def image(s,fond=None):
        o=np.zeros((s.h,s.w,4),'u1')
        if fond is not None:o[...,:3]=fond;o[...,3]=255
        for y in range(s.h):
            for x in range(s.w):
                if s.lev[y,x]>=0:o[y,x,:3]=teinte(s.col[y,x],s.lev[y,x]);o[y,x,3]=255
        return Image.fromarray(o)
