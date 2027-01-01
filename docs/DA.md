# La charte graphique de La Clairière

Tout ce qui se dessine dans le jeu suit cette charte, **dès le premier essai** : décors, objets, mini-jeux, jauges, lots. On ne livre jamais une première version plate « à améliorer plus tard ».

## L'idée

Du pixel art à la Stardew Valley, vu d'un peu au-dessus : des objets que l'on pourrait prendre en main, posés dans un lieu vivant.

- **Du volume partout.** On voit le dessus *et* le devant d'un objet, son épaisseur, ses creux. Un rond plein, un rectangle avec un liseré ou une façade vue pile de face, c'est non.
- **Une matière reconnaissable** : veines du bois, joints de la pierre, tresse de l'osier, reflets du verre, grain de la neige.
- **Une vraie ombre portée**, tournée comme celles des autres décors.
- **Des couleurs riches, jamais délavées** : des rampes de six ou sept tons, le ton de base vers le milieu, le presque blanc réservé aux éclats.
- **Un contour sombre et teinté**, jamais noir pur.
- **De face par défaut** ; seul le joueur tourne un objet.
- **Le naturel a l'air naturel** : pas de bord droit, pas de plante posée sur deux terrains, pas d'arbre dans une falaise, rien qui flotte sans raison.
- **Du vivant** : ça se balance, ça brille, ça rebondit, un animal passe par là. Mignon avant tout.

## Comment dessiner

1. On sculpte avec `carve` (`scripts/decors/solid.mjs`) : boules, œufs, bâtons, boîtes, cônes, anneaux, réunis, creusés, tournés. Réglages habituels : `plunge` 0,56 et `punch` 0,5.
2. Chaque partie a sa rampe, son ton de base, et un `paint` qui donne la matière : `wood`, `post`, `grain`…
3. Le dessin entre dans `scripts/decors/index.mjs`, l'objet dans `public/assets/data/items.json`, et son ombre se calcule sur la même sculpture (`castOf`).
4. `stage.fill` ne sert qu'aux lueurs, aux reflets et au sol. **Une chose que l'on touche, que l'on attrape ou que l'on évite a toujours sa vraie image.** Les jauges passent par `drawTube`.
5. **Vue droite, sans fuite vers le fond** (décision du joueur) : le dessus d'un meuble a la même largeur devant et derrière, comme dans tout le jeu. Jamais de plateau en trapèze. Le volume vient du dessin : matières, relief, ombres, objets posés dessus.
6. **Une façade a du relief** : tiroirs, portes et panneaux ressortent (`panels` dans `interior.mjs`), avec moulure, bouton et pied ; jamais de simples traits peints. Ce qui est au mur a une épaisseur et une ombre sur le mur (`hung`) ; un tapis ou une serviette, une tranche et des plis (`thick`) ; une petite chose posée à plat, une ombre qui ne fait que déborder (`laid`).

## Dans un mini-jeu

- On doit se sentir **sur la carte du lieu** : même sol, mêmes arbres, même lumière.
- La bonne distance : ni collé, ni perdu. On règle `sight`, puis on regarde à la vraie taille sur PC (1280 × 760) et sur téléphone (390 × 780).
- Ce qui est en l'air le montre : une ombre au sol, et de l'espace entre les deux.
- Rien de ce qu'il faut suivre ne sort de l'écran sans une flèche ou un repère.
- Il se passe toujours quelque chose : pas de longue attente où l'on ne fait que regarder.
- Des médailles généreuses : un joueur appliqué obtient l'or, un débutant repart avec le bronze, et taper au hasard ne suffit pas.
- Les obstacles se contournent : quelques-uns, bien lisibles, jamais un mur au milieu.

## Les menus et les cases de texte

Une vieille carte au trésor, comme celle d'Explorer : c'est le style choisi par le joueur parmi quinze.

- **Riche en détails, jamais simplet** : le joueur l'a demandé. Un panneau a sa bordure graduée tenue par quatre coins de bronze à rosace, des volutes, un papier à grain et une rose des vents en filigrane ; une carte a ses coins de cuir ; un bouton, son biseau, son filet et ses clous ; une icône de menu, son sceau gradué et son ruban.
- **Tout vient de `scripts/draw-plates.mjs`** : on n'invente pas un cadre à part. L'ornement tient dans les bords et les coins ; derrière un texte, le papier reste calme.
- **Trois accents** : cire rouge (`berry`) pour l'action principale, or (`honey`) pour ce qui est choisi, vert (`leaf`) pour agrandir ou terminer.
- **Encre sur papier** : jamais de texte clair sur parchemin. Le clair est réservé aux boutons rouges et verts.
- **Titres** en Almendra, **textes** en Bitter. Le pixel (Jersey 10) reste pour ce qui s'écrit dans le décor d'un jeu.
- Les icônes gardent leur pixel art, dans un sceau rond quand elles ouvrent un menu.

## Les scènes de l'histoire

- **Aucune parole** : la joie se saute, se court, se partage (un ballon, une baie) ; la tristesse marche lentement, se retourne, et se tait (« … » en bulle, un point après l'autre).
- On marche lentement, mais on se retourne d'un seul mouvement ; à la course, chacun garde sa place dans la file, jamais dans les pieds du meneur.
- Un départ s'éteint en long fondu vers le noir ; les saisons passent en fondu enchaîné, sans rideau.
- Personne n'en cache un autre, et la caméra bouge doucement.

## Avant de montrer quoi que ce soit

- [ ] Chaque objet a un dessus, un devant, une matière et une ombre.
- [ ] Aucun ne jure à côté de ses voisins : je l'ai vu dans son décor, pas seulement seul.
- [ ] Je l'ai regardé agrandi, puis à la vraie taille, sur PC et sur téléphone.
- [ ] Rien n'est coupé, rien ne flotte, rien ne cache ce qu'il faut voir.
- [ ] J'ai aussi refait, sans attendre qu'on me le demande, ce qui est encore plat **autour** de ce que je touche.
- [ ] Les images du tutoriel montrent la nouvelle version.

## Les exceptions voulues

- La petite main au cœur : choisie telle quelle, on n'y touche pas.
- Les animaux sont ceux du Bestiaire de la Clairière, fidèles à leur dessin d'origine (`scripts/animals/`). Un nouvel animal suit la même main : huit directions, grosse tête, contour teinté, un détail qui le rend unique.
- La machine à pièces suit le modèle fourni par le joueur, avec de toutes petites pièces : meuble vert et or, vue en vraie perspective (`scripts/decors/pusher.mjs`).
- Les images des menus et des outils sont de petits objets sculptés eux aussi (`scripts/decors/icons.mjs`, 48 px), jamais des symboles à plat.
- Pas de mini-montagnes ni de mini-volcans en décoration, et pas de grotte dans le flipper.

## Les familles

- **Une famille, c'est deux personnes** : couple, parent et enfant, sœurs, grands-parents…
- **Le portrait montre la famille chez elle** : les petits marcheurs eux-mêmes, affinés en double définition, au milieu des vrais meubles et décors du jeu (`scripts/families/chez_eux.py`). Jamais d'autres personnages, ni de buste, ni de grand visage : ceux que l'on voit sur la fiche sont ceux qui passeront le portail. Un petit sourire, un éclat dans les yeux, et parfois l'un des deux tourné vers l'autre. Le lieu raconte qui ils sont : la barque du pêcheur, les fleurs de la fleuriste, le piano des musiciens. Une grande personne dépasse un fauteuil.
- **Les petits marcheurs** : grosse tête, corps court, huit directions, quatre pas. **Le modèle du joueur** (un sprite de jeu de rôle, à ne plus quitter) : 33 pixels de haut dont 14 de tête, cheveux en mèches irrégulières et mouchetées, yeux de trois pixels avec du blanc, bras écartés du corps et poings visibles, taille marquée par la ceinture, pieds ouverts, contours teintés et jamais noirs. Une personne se décrit une seule fois, dans `scripts/families/distribution.py`.
- Une chevelure est une seule masse : jamais de mèches cernées une à une, ni de trou où l'on voit le décor ; jamais de grands yeux fixes.
- La distribution choisie : surtout des personnes à la peau claire, **une seule à la peau noire**.
- Ces dessins sont originaux : on reprend l'esprit, pas les personnages d'un autre jeu.
