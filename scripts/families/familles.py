#!/usr/bin/env python3
"""Dessine les 24 familles du tableau des adoptions : leurs portraits en pied, et les mêmes personnes en petits marcheurs.

    python3 scripts/families/familles.py [planche.png]

portraits.py dessine une personne debout, marcheurs.py la même qui marche ; distribution.py dit qui est qui.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from distribution import FAMILLES, GENS, GRAND_PERE
from marcheurs import DIRS, marcheur
from portraits import personne

L,HAUT=64,92
SOL=70
# mur (base, motif, éclat), soubassement (base, ombre, éclat) : chaque train de vie a sa pièce
PIECES={'modest':((226,178,122),(216,164,108),(238,196,142),(156,98,54),(118,70,40),(190,128,74)),'average':((178,196,148),(164,184,134),(196,212,166),(170,112,64),(128,78,44),(204,146,88)),
'wealthy':((146,172,196),(130,156,184),(168,192,212),(148,92,56),(108,64,40),(186,126,76)),'patron':((176,84,84),(158,68,72),(224,172,84),(132,74,48),(94,50,36),(214,156,72))}
def piece(rang):
    mur,motif,eclat,bois,sombre,clair=PIECES[rang];a=np.zeros((HAUT,L,3),'u1');a[:]=mur;y,x=np.mgrid[0:HAUT,0:L]
    if rang=='modest':a[x%11==0]=motif;a[(x%11==1)]=eclat
    elif rang=='average':a[(x%10==4)&(y%10<4)]=motif;a[(x%10==9)&(y%10>5)&(y%10<9)]=eclat
    elif rang=='wealthy':a[(x//5)%2==0]=motif;a[x%10==5]=eclat
    else:a[((x+y)%12==0)|((x-y)%12==0)]=motif;a[(x%12==6)&(y%12==6)]=eclat
    # l'ombre du plafond, le soubassement en volume, puis le plancher vu d'en haut
    a[:3]=(a[:3]*.82).astype('u1')
    b=(y>=52)&(y<SOL);a[b]=bois;a[b&(x%13==0)]=sombre;a[b&(x%13==1)]=clair;a[52]=sombre;a[53]=clair;a[54]=clair;a[55]=sombre;a[SOL-3]=clair;a[SOL-2]=bois;a[SOL-1]=sombre
    s=y>=SOL;a[s]=(206,150,92);a[s&((y-SOL)%7==6)]=(168,112,66);a[s&((y-SOL)%7==0)]=(224,172,112);a[s&((x+(y-SOL)//7*23)%37==0)&((y-SOL)%7<6)]=(168,112,66);a[SOL:SOL+2]=(150,98,60)
    return Image.fromarray(a).convert('RGBA')
def ombre(image,cx,cy,rx):
    a=np.array(image);y,x=np.mgrid[0:HAUT,0:L];m=((x-cx)/rx)**2+((y-cy)/3.4)**2<1;a[m,:3]=(a[m,:3]*.66).astype('u1');return Image.fromarray(a)
def nette(a):
    a=a.copy();a[a[...,3]<255]=0;return Image.fromarray(a)
def portrait(rang,gens):
    image=piece(rang)
    for i in(0,1):image=ombre(image,20+i*30,HAUT-6,13)
    # l'enfant se tient un pas devant
    for i in sorted((0,1),key=lambda i:gens[i]['corps']=='e'):
        q=nette(personne(gens[i]));bas=q.getbbox()[3];image.alpha_composite(q,(4+i*29,max(0,HAUT-4-bas)),(0,max(0,bas-HAUT+4)))
    return image
def seul(rang,qui):
    """Portrait d'une personne seule, de la tête aux pieds."""
    image=ombre(piece(rang),35,HAUT-6,13);q=nette(personne(qui));bas=q.getbbox()[3];image.alpha_composite(q,((L-q.width)//2+3,max(0,HAUT-4-bas)),(0,max(0,bas-HAUT+4)));return image
def nuage(l,h,n,formes):
    """Une bulle de pensée, en n cases : crème, ourlée de brun, plus sombre en bas."""
    a=np.zeros((h,n*l,4),'u1');y,x=np.mgrid[0:h,0:l]
    m=np.zeros((h,l),bool)
    for cx,cy,rx,ry in formes:m|=((x-cx)/rx)**2+((y-cy)/ry)**2<1
    bord=m.copy()
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):bord|=np.roll(m,(dy,dx),(0,1))
    for i in range(n):
        c=a[:,i*l:(i+1)*l];c[bord]=(74,44,26,255);c[m]=(255,247,226,255)
        c[m&~np.roll(m,-2,0)]=(222,196,150,255);c[m&~np.roll(m,-1,0)]=(196,162,112,255);c[m&~np.roll(m,1,0)]=(255,255,255,255)
    return a,x,y
def bulle():
    """La bulle de quelqu'un qui se tait : zéro, un, deux puis trois points."""
    l=36;a,x,y=nuage(l,28,4,[(9,10,8.4,8.2),(17.5,9,10,8.8),(26,10,8.4,8.2),(17.5,12.5,13,6.6),(17,22,3.2,2.5),(15,26,1.7,1.4)])
    for i in range(4):
        c=a[:,i*l:(i+1)*l]
        for k in range(i):
            q=((x-9.5-k*8)/2.5)**2+((y-10.5)/2.5)**2<1;c[q]=(110,62,34,255);c[q&(y<10)&(x<9.5+k*8)]=(168,104,58,255)
    return Image.fromarray(a)
def envie(ajout=0):
    """La bulle d'un Pokémon qui a une envie : le jeu dessine dedans ce qu'il voudrait ; avec `ajout` pixels de plus, il y tient plusieurs dessins."""
    m=ajout/2;milieu=[(22.5,13.8,12,11.6),(23.5+m,12.8,13,11.8),(24.5+ajout,13.8,12,11.6)] if ajout else [(23.5,13.4,14,12.2)]
    return Image.fromarray(nuage(48+ajout,44,1,[(12.5,15,11.4,11.6),*milieu,(34.5+ajout,15,11.4,11.6),(23.5+m,19.6,19.4+m,9),(23+m,33.4,3.6,2.7),(20.6+m,39,2,1.7)])[0])
if __name__=='__main__':
    ici=Path(__file__).resolve().parents[2]/'public/assets/ui';planche=Image.new('RGB',(6*L*3,4*HAUT*3));petits=[]
    for j,(rang,familles) in enumerate(FAMILLES.items()):
        bande=Image.new('RGBA',(6*L,HAUT))
        for i,gens in enumerate(familles):bande.paste(portrait(rang,gens),(i*L,0));petits+=gens
        bande.save(ici/f'families_{rang}.png',optimize=True);planche.paste(bande.convert('RGB').resize((6*L*3,HAUT*3),0),(0,j*HAUT*3))
    petits+=GRAND_PERE+GENS
    # ceux de l'histoire, dans l'ordre de src/story/cast.ts : papi, le facteur, l'enfant d'à côté, la photographe, Lucette
    amis=[('average',GRAND_PERE[1]),('modest',GENS[0])]+list(zip(('modest','wealthy','average'),GENS[-3:]))
    bande=Image.new('RGBA',(len(amis)*L,HAUT))
    for i,(rang,qui) in enumerate(amis):bande.paste(seul(rang,qui),(i*L,0))
    bande.save(ici/'friends.png',optimize=True)
    # une ligne par personne : cinq directions de quatre pas, la gauche se lit en miroir
    marche=Image.new('RGBA',(20*32,len(petits)*44))
    for r,qui in enumerate(petits):
        for i,d in enumerate(DIRS):
            for pas in range(4):marche.paste(nette(marcheur(qui,d,pas)),((i*4+pas)*32,r*44))
    marche.save(ici/'walkers.png',optimize=True)
    bulle().save(ici/'thought.png',optimize=True);envie().save(ici/'wish.png',optimize=True);envie(30).save(ici/'wish_wide.png',optimize=True)
    if len(sys.argv)>1:planche.save(sys.argv[1])
