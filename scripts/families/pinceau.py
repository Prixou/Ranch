# Les couleurs et la toile communes aux familles en pied et aux petits marcheurs.
import numpy as np
from PIL import Image
K=(34,18,32)
def c(h):return tuple(int(h[i:i+2],16) for i in(1,3,5))
# ombre profonde, ombre, base, lumière
R={k:[c(x) for x in v.split()] for k,v in {
 'clair':'#8a4a48 #c98a6c #f0bc92 #fbd6b0','rose':'#8c4440 #cf8468 #f2b18a #fccaa6','hale':'#6e3a30 #a96a48 #d59a66 #ebb984','brun':'#3c2024 #5e3630 #84513e #a26b50',
 'brune':'#2c1820 #4a2a28 #6b4030 #94603e','chatain':'#41231f #6b3d28 #96592f #d08a4a','blond':'#7a4a22 #b67c2c #e3b244 #f8dc7c','roux':'#5a2018 #983a1e #cf5f28 #f29a4c','noir':'#17131c #272230 #3a3444 #5f586c','gris':'#4a4a5a #77788a #a4a6b6 #d2d4de','blanc':'#7c7e94 #adb0c2 #dcdee8 #ffffff',
 'jaune':'#7c4c20 #c08a28 #f2c03c #fbdc70','rouge':'#5c1c28 #922e34 #c84a40 #ea7a5c','bleu':'#26365e #365c92 #4c8ac0 #86bfe0','jean':'#33507a #5c86b4 #8db6d8 #c2e0ee','fonce':'#1e1c26 #2e2c36 #45424e #625e6c','vert':'#1e3a2c #2e5e3e #4a8a4c #82b862','creme':'#8a7060 #c4ab8e #ece0c4 #ffffff','rosev':'#6e2c4a #ac4c6e #e07e96 #f8b0b8','violet':'#38204e #5a3678 #8456a4 #b48acc','turquoise':'#17404a #286e70 #40a094 #82d0b8','marron':'#38201c #5e3828 #8a5838 #b48254','kaki':'#343a28 #54603a #7c8a50 #a8b474','nuit':'#1a1a34 #282a50 #3e4476 #636ca0','orange':'#74301c #b4541c #e88830 #f8b860','or':'#7c4c18 #bc841f #f0c23c #fff09c','paille':'#8a5c28 #c09440 #e8c866 #faeaa0'}.items()}
class Toile:
    def __init__(s,w,h):s.w,s.h=w,h;s.c=np.zeros((h,w,3),int);s.a=np.zeros((h,w),bool)
    def px(s,x,y,q):
        if 0<=x<s.w and 0<=y<s.h:s.c[y,x]=q;s.a[y,x]=1
    def vide(s):return np.zeros((s.h,s.w),bool)
    def rangs(s,L):# {rang:(gauche,droite)} ou une liste de (rang,gauche,droite), complétée entre deux rangs
        m=s.vide();L=sorted(L)
        for (y,a,b),(y2,a2,b2) in zip(L,L[1:]+L[-1:]):
            for q in range(y,max(y2,y+1)):
                t=(q-y)/max(y2-y,1);A=int(np.floor(a+(a2-a)*t+.5));B=int(np.floor(b+(b2-b)*t+.5))
                if 0<=q<s.h:m[q,max(A,0):max(B+1,0)]=1
        return m
    def met(s,m,q):s.c[m]=q;s.a|=m
    def tour(s,m,q=K,dans=None):# le contour, posé dehors
        p=np.pad(m,1);o=(p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:])&~m
        if dans is not None:o&=dans
        s.met(o,q)
    def image(s):
        o=np.zeros((s.h,s.w,4),'u1');o[...,:3]=s.c;o[...,3]=s.a*255;o[~s.a]=0;return Image.fromarray(o)
def dec(m,dx,dy):
    q=np.zeros_like(m);h,w=m.shape;ys,xs=np.nonzero(m);xs=xs+dx;ys=ys+dy;b=(xs>=0)&(xs<w)&(ys>=0)&(ys<h);q[ys[b],xs[b]]=1;return q
def mix(a,b,k):return tuple(int(i*(1-k)+j*k) for i,j in zip(a,b))
