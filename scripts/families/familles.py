#!/usr/bin/env python3
"""Dessine les 24 familles du tableau des adoptions : les petits marcheurs, et leurs portraits, où on les retrouve chez elles.

    python3 scripts/families/familles.py [planche.png]

marcheurs.py dessine une personne, chez_eux.py sa famille dans son décor ; distribution.py dit qui est qui.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from chez_eux import AMIS, H, L, scene
from chez_eux import FAMILLES as LIEUX
from distribution import FAMILLES, GENS, GRAND_PERE
from marcheurs import DIRS, marcheur

def nette(a):
    a=a.copy();a[a[...,3]<255]=0;return Image.fromarray(a)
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
    ici=Path(__file__).resolve().parents[2]/'public/assets/ui';planche=Image.new('RGB',(6*L,4*H));petits=[]
    for j,(rang,familles) in enumerate(FAMILLES.items()):
        bande=Image.new('RGB',(6*L,H))
        for i,gens in enumerate(familles):bande.paste(scene(LIEUX[rang][i],gens).convert('RGB'),(i*L,0));petits+=gens
        bande.save(ici/f'families_{rang}.png',optimize=True);planche.paste(bande,(0,j*H))
    petits+=GRAND_PERE+GENS
    # ceux de l'histoire, dans l'ordre de PORTRAITS (src/story/cast.ts) ; le capitaine est de la famille de Bulbizarre
    bande=Image.new('RGB',(len(AMIS)*L,H))
    for i,(lieu,qui) in enumerate(zip(AMIS,(GRAND_PERE[1],GENS[0],*GENS[9:18],GENS[3],*GENS[18:25]))):bande.paste(scene(lieu,[qui]).convert('RGB'),(i*L,0))
    bande.save(ici/'friends.png',optimize=True)
    # une ligne par personne : cinq directions de quatre pas, la gauche se lit en miroir
    marche=Image.new('RGBA',(20*32,len(petits)*44))
    for r,qui in enumerate(petits):
        for i,d in enumerate(DIRS):
            for pas in range(4):marche.paste(nette(marcheur(qui,d,pas)),((i*4+pas)*32,r*44))
    marche.save(ici/'walkers.png',optimize=True)
    bulle().save(ici/'thought.png',optimize=True);envie().save(ici/'wish.png',optimize=True);envie(30).save(ici/'wish_wide.png',optimize=True)
    if len(sys.argv)>1:planche.save(sys.argv[1])
