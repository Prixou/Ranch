# Les 24 familles, deux personnes chacune. Une seule personne à la peau noire : c'est le choix du joueur.
def q(corps,peau,ch,coupe,yeux,haut,bas,**k):
    k={'frange':'balayee',**k};return dict(corps=corps,peau=peau,ch=ch,coupe=coupe,yeux=yeux,haut=('t',haut),bas=tuple(bas.split()),**k)
FAMILLES={
'modest':[# un pêcheur et son petit-fils ; deux sœurs ; une fleuriste et sa fille ; grands-parents ; mère et fils ; jeune couple
 [q('m','hale','gris','courte','bleu','creme','pantalon kaki',frange='courte',motif='raies',m2='bleu',veste=('courte','jaune'),bottes=1,barbe='gris',chapeau=('bonnet','rouge')),q('e','hale','chatain','epis','vert','rouge','short jean',frange='epis',motif='raies',m2='creme',manche='c',chaus='bleu',semelle=1,chapeau=('casquette','vert','creme'))],
 [q('f','clair','chatain','queue','vert','creme','pantalon fonce',veste=('longue','jaune'),manche='c',bracelet='or',col='rond'),q('f','clair','chatain','ondulee','vert','jaune','jean jean',manche='c',col='rond',chaus='jaune',bracelet='rouge')],
 [q('f','rose','chatain','tresse','vert','rosev','pantalon marron',frange='droite',manche='c',salopette='vert',chapeau=('bandeau','rouge'),chaus='marron'),q('e','rose','chatain','tresse','vert','jaune','robe jaune',frange='droite',manche='c',chaus='vert',joues=1)],
 [q('m','rose','gris','courte','bleu','creme','pantalon fonce',frange='arriere',veste=('courte','bleu'),chapeau=('beret','fonce'),noeud='rouge',chaus='noir'),q('f','rose','gris','chignon','bleu','violet','jupe marron',frange='droite',lunettes='or',echarpe='rosev')],
 [q('f','clair','blond','carre','bleu','rosev','pantalon jean',frange='milieu',manche='c',salopette='jean',chaus='jaune'),q('e','clair','blond','courte','bleu','vert','short marron',frange='courte',manche='c',chaus='bleu',semelle=1)],
 [q('m','hale','blond','epis','bleu','creme','jean jean',frange='epis',veste=('courte','bleu'),col='rond',chaus='orange',semelle=1),q('f','clair','noir','carre','brune','rouge','pantalon fonce',frange='droite',manche='c',objet=['sac'],sac='kaki')]],
'average':[
 [q('f','clair','roux','longue','vert','creme','pantalon marron',frange='balayee',veste=('longue','turquoise'),lunettes='violet',objet=['livre']),q('e','clair','roux','couettes','vert','rosev','robe rosev',frange='droite',manche='c',chaus='rouge',joues=1)],
 [q('m','hale','gris','courte','brune','orange','jean jean',frange='balayee',col='roule',chaus='marron'),q('f','hale','gris','chignon','brune','bleu','jupe creme',frange='milieu',echarpe='jaune')],
 [q('f','clair','noir','queue','violet','turquoise','pantalon turquoise',frange='droite',manche='c',col='v',chaus='creme',lien='rosev'),q('m','clair','noir','courte','brune','orange','jean jean',frange='courte',veste=('courte','creme'),chaus='marron')],
 [q('m','clair','noir','epis','brune','violet','pantalon noir',frange='epis',veste=('courte','marron'),echarpe='jaune',chaus='marron'),q('f','clair','roux','carre','vert','creme','jupe turquoise',frange='droite',col='rond',bracelet='or',chaus='marron')],
 [q('m','hale','blond','courte','vert','vert','short marron',frange='courte',veste=('courte','orange'),bottes=1,chapeau=('casquette','orange','vert')),q('m','hale','blond','epis','vert','bleu','jean jean',frange='epis',motif='raies',m2='creme',manche='c',chaus='rouge',semelle=1,objet=['sac'],sac='orange')],
 [q('m','brun','noir','afro','brune','jaune','jean jean',frange='droite',col='roule',chaus='rouge',semelle=1,chapeau=('casque','rouge')),q('f','clair','chatain','tresse','vert','orange','jupe violet',col='v',manche='c',collier='or',chaus='orange')]],
'wealthy':[
 [q('f','clair','blond','carre','vert','vert','jupe vert',collier='creme',chaus='noir',objet=['sac'],sac='rouge'),q('m','clair','gris','courte','bleu','creme','pantalon nuit',frange='arriere',veste=('courte','nuit'),cravate='vert',chaus='noir')],
 [q('m','rose','gris','courte','bleu','creme','pantalon marron',frange='arriere',veste=('longue','marron'),moustache='gris',barbe='gris',noeud='rouge',chaus='noir'),q('f','rose','gris','carre','vert','rouge','robe rouge',frange='milieu',collier='or',chaus='noir')],
 [q('f','clair','chatain','tresse','vert','creme','pantalon creme',veste=('courte','rouge'),bottes=1,chaus='noir',noeud='creme'),q('e','clair','chatain','courte','vert','creme','pantalon creme',frange='courte',veste=('courte','nuit'),bottes=1,chaus='marron')],
 [q('f','clair','roux','chignon','vert','turquoise','pantalon nuit',veste=('longue','creme'),lunettes='violet',chaus='noir',objet=['sac'],sac='nuit'),q('m','clair','brune','courte','vert','bleu','pantalon creme',frange='arriere',col='chemise',barbe='brune',ceinture='marron',chaus='marron')],
 [q('f','rose','noir','ondulee','bleu','nuit','robe nuit',frange='milieu',col='v',collier='creme',echarpe='rosev',chaus='noir'),q('m','rose','gris','tempes','bleu','creme','pantalon nuit',veste=('longue','nuit'),noeud='violet',lunettes='or',chaus='noir')],
 [q('m','hale','chatain','courte','vert','creme','pantalon creme',veste=('courte','kaki'),moustache='chatain',chapeau=('feutre','creme','marron')),q('f','hale','brune','ondulee','vert','violet','robe violet',frange='milieu',manche='c',ceinture='marron',chaus='marron')]],
'patron':[
 [q('f','clair','gris','chignon','violet','violet','robe violet',chapeau=('couronne','or'),collier='or',chaus='noir',echarpe='creme'),q('e','clair','blond','longue','violet','bleu','robe bleu',frange='milieu',chapeau=('bandeau','or'),chaus='creme')],
 [q('m','rose','gris','tempes','bleu','creme','pantalon fonce',veste=('longue','nuit'),boutons=1,moustache='gris',noeud='rouge',chapeau=('haut','nuit','rouge'),objet=['canne'],chaus='noir'),q('f','rose','roux','chignon','vert','turquoise','robe turquoise',collier='or',chaus='or')],
 [q('f','clair','blond','ondulee','bleu','rouge','robe rouge',manche='0',col='v',collier='or',echarpe='creme',chaus='rouge'),q('m','clair','noir','courte','brune','creme','pantalon noir',frange='arriere',veste=('courte','noir'),noeud='noir',chaus='noir')],
 [q('m','clair','chatain','carre','bleu','creme','pantalon creme',frange='milieu',veste=('longue','bleu'),boutons=1,noeud='turquoise',bottes=1,chaus='noir'),q('f','clair','chatain','longue','bleu','jaune','robe jaune',chapeau=('bandeau','bleu'),collier='turquoise',chaus='bleu')],
 [q('m','hale','noir','chauve','brune','creme','pantalon noir',veste=('longue','noir'),barbe='noir',cravate='rouge',chaus='noir',objet=['canne']),q('f','hale','noir','longue','brune','or','robe or',frange='milieu',manche='c',collier='creme',chaus='or')],
 [q('f','clair','brune','couettes','brune','rosev','robe rosev',frange='droite',chapeau=('plume','rosev','violet'),noeud='violet',chaus='violet'),q('f','clair','brune','chignon','brune','violet','jupe rosev',lunettes='or',objet=['sac'],sac='violet',col='chemise')]]}
# Personne d'autre ne lui ressemble : ni chapeau de paille, ni moustache blanche, et il ne vient jamais adopter.
# Le grand-père de l'histoire, du temps de l'auberge, puis à la retraite, puis sa valise à la main : les trois lignes qui suivent les familles.
_papi=dict(moustache='blanc',lunettes='or',salopette='jean',motif='carreaux',m2='creme')
GRAND_PERE=[q('m','rose','gris','tempes','bleu','rouge','pantalon jean',chapeau=('paille','paille','rouge'),bottes=1,**{**_papi,'moustache':'gris'}),
 q('m','rose','blanc','tempes','bleu','rouge','pantalon marron',veste=('courte','vert'),moustache='blanc',barbe='blanc',lunettes='or',chapeau=('paille','paille','rouge'),objet=['canne'])]
GRAND_PERE.append({**GRAND_PERE[1],'objet':['canne','valise']})
# Ceux que l'on croise dans l'histoire et au fil des jours, dans l'ordre de src/story/cast.ts : ils ne viennent jamais adopter.
GENS=[
 # le facteur
 q('m','rose','roux','courte','vert','bleu','pantalon nuit',frange='balayee',col='chemise',cravate='jaune',chapeau=('marin','bleu','jaune'),objet=['sac'],sac='marron',moustache='roux',chaus='noir'),
 # les familles des quatre amis de papi : Marill, Bulbizarre, Pikachu, Roucool
 q('f','clair','blond','longue','bleu','rosev','jupe bleu',frange='droite',col='rond',chapeau=('bandeau','turquoise'),chaus='marron'),q('f','clair','blond','chignon','bleu','vert','jean jean',objet=['sac'],col='rond'),
 q('m','hale','blanc','courte','bleu','creme','pantalon nuit',veste=('longue','nuit'),boutons=1,barbe='blanc',chapeau=('marin','creme','nuit'),chaus='noir'),q('e','hale','brune','courte','bleu','creme','short nuit',motif='raies',m2='bleu',manche='c',chaus='rouge',chapeau=('marin','creme','rouge')),
 q('m','rose','chatain','courte','brune','bleu','pantalon creme',frange='balayee',col='chemise',lunettes='noir'),q('e','rose','chatain','queue','brune','jaune','short jean',manche='c',chaus='turquoise',semelle=1),
 q('m','rose','brune','courte','vert','rouge','pantalon jean',motif='carreaux',bottes=1,barbe='brune',chapeau=('bonnet','bleu')),q('e','rose','roux','couettes','vert','vert','short jean',frange='droite',manche='c',joues=1),
 # l'enfant d'à côté
 q('e','rose','roux','epis','bleu','jaune','short bleu',frange='epis',motif='raies',m2='rouge',manche='c',chaus='rouge',semelle=1,chapeau=('casquette','bleu','rouge')),
 # la photographe du journal
 q('f','clair','noir','carre','brune','creme','pantalon noir',frange='droite',motif='raies',m2='bleu',chapeau=('beret','rouge'),echarpe='rouge',chaus='noir',objet=['appareil']),
 # Lucette, qui joue aux cartes avec papi, et qui triche
 q('f','rose','blanc','permanente','bleu','creme','jupe violet',frange='droite',col='rond',veste=('courte','rouge'),lunettes='or',collier='creme',chaus='marron'),
 # le hameau : le marchand, puis la mamie d'à côté dans son potager, et la lavandière de la chaumière
 q('m','hale','noir','courte','brune','creme','pantalon violet',frange='milieu',veste=('longue','turquoise'),barbe='noir',ceinture='or',chapeau=('feutre','violet','or'),chaus='marron'),
 q('f','rose','gris','tresse','vert','jaune','jupe marron',frange='milieu',motif='carreaux',m2='creme',salopette='vert',bottes=1,chaus='vert',chapeau=('bandeau','orange'),joues=1),
 q('f','rose','brune','chignon','brune','creme','jupe rouge',frange='milieu',salopette='bleu',manche='c',chapeau=('bandeau','rouge'),chaus='marron',joues=1),
 # les passants : la marcheuse, le lecteur, la dame à la canne
 q('f','clair','roux','queue','vert','kaki','short marron',frange='balayee',veste=('courte','orange'),bottes=1,objet=['sac'],sac='vert',chapeau=('casquette','vert','orange')),
 q('m','rose','blond','carre','bleu','creme','pantalon jean',frange='milieu',veste=('longue','violet'),lunettes='noir',objet=['livre'],chaus='marron'),
 q('f','rose','gris','chignon','bleu','rosev','jupe violet',frange='droite',col='rond',veste=('longue','bleu'),objet=['canne'],echarpe='creme',chaus='noir'),
 # un habitant par lieu : la garde forestière, le maître-nageur, le forain, le berger, le mineur, la cuisinière, le forgeron
 q('f','clair','roux','tresse','vert','creme','pantalon kaki',frange='balayee',col='chemise',veste=('courte','vert'),ceinture='marron',bottes=1,chapeau=('feutre','kaki','rouge')),
 q('m','hale','blond','epis','bleu','rouge','short rouge',frange='epis',manche='0',collier='or',chapeau=('casquette','creme','rouge'),chaus='creme'),
 q('m','rose','noir','courte','brune','creme','pantalon violet',frange='arriere',motif='raies',m2='rouge',veste=('courte','jaune'),boutons=1,noeud='rouge',moustache='noir',chapeau=('haut','rouge','jaune'),chaus='noir'),
 q('m','clair','chatain','carre','vert','creme','pantalon marron',frange='milieu',veste=('longue','creme'),echarpe='bleu',barbe='chatain',objet=['canne'],bottes=1,chapeau=('beret','fonce')),
 q('m','rose','brune','courte','bleu','creme','jean jean',frange='courte',motif='raies',m2='orange',salopette='jean',bottes=1,chapeau=('mine','jaune'),objet=['sac'],sac='kaki',joues=1),
 q('f','rose','chatain','chignon','brune','bleu','jupe bleu',frange='droite',salopette='creme',echarpe='rouge',chapeau=('toque','creme'),objet=['louche'],chaus='marron',joues=1),
 q('m','rose','roux','chauve','vert','creme','pantalon fonce',manche='c',salopette='marron',barbe='roux',bracelet='marron',bottes=1,cles=1,objet=['marteau'],chaus='noir')]
