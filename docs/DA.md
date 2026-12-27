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
- **Du vivant** : ça se balance, ça brille, ça rebondit, un Pokémon passe par là. Mignon avant tout.

## Comment dessiner

1. On sculpte avec `carve` (`scripts/decors/solid.mjs`) : boules, œufs, bâtons, boîtes, cônes, anneaux, réunis, creusés, tournés. Réglages habituels : `plunge` 0,56 et `punch` 0,5.
2. Chaque partie a sa rampe, son ton de base, et un `paint` qui donne la matière : `wood`, `post`, `grain`…
3. Le dessin entre dans `scripts/decors/index.mjs`, l'objet dans `public/assets/data/items.json`, et son ombre se calcule sur la même sculpture (`castOf`).
4. `stage.fill` ne sert qu'aux lueurs, aux reflets et au sol. **Une chose que l'on touche, que l'on attrape ou que l'on évite a toujours sa vraie image.** Les jauges passent par `drawTube`.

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

## Avant de montrer quoi que ce soit

- [ ] Chaque objet a un dessus, un devant, une matière et une ombre.
- [ ] Aucun ne jure à côté de ses voisins : je l'ai vu dans son décor, pas seulement seul.
- [ ] Je l'ai regardé agrandi, puis à la vraie taille, sur PC et sur téléphone.
- [ ] Rien n'est coupé, rien ne flotte, rien ne cache ce qu'il faut voir.
- [ ] J'ai aussi refait, sans attendre qu'on me le demande, ce qui est encore plat **autour** de ce que je touche.
- [ ] Les images du tutoriel montrent la nouvelle version.

## Les exceptions voulues

- La petite main au cœur : choisie telle quelle, on n'y touche pas.
- Les images des Pokémon restent celles d'origine.
- La machine à pièces suit le modèle fourni par le joueur, avec de toutes petites pièces.
- Pas de mini-montagnes ni de mini-volcans en décoration, et pas de grotte dans le flipper.

## Les familles

- Des portraits de 64 pixels, en buste, **à la manière exacte de Stardew Valley** : grosse tête tournée de trois quarts, cheveux qui couvrent le front, traits menus et bas, cou court.
- **Aplats francs** : une base, une ombre découpée à droite, un éclat à gauche, un contour sombre et coloré. Jamais de dégradé ni de demi-tons.
- **Une chevelure est une seule masse** (`masse` dans `scripts/families/pinceau.py`) : un tour lisse, une frange taillée en pointes, des sillons qui suivent le sens des cheveux, un reflet dentelé, une ombre portée sur la peau. Jamais de mèches cernées une à une : ça fait un assemblage de formes. Pareil pour les barbes, les tresses et les chapeaux.
- **Ce qui met mal à l'aise, à ne plus refaire** : visage de face et symétrique, grands yeux fixes à reflet blanc, front nu, long cou, la même tête pour tout le monde. Les yeux varient selon la personne.
- Chaque personne se reconnaît à sa silhouette (coiffure, chapeau, tenue). La tenue laisse deviner le train de vie ; le fond est le même mur chaud pour tout le monde.
- La distribution choisie : surtout des personnes à la peau claire, une seule à la peau noire.
- Ces dessins sont originaux : on reprend l'esprit, pas les personnages du jeu.
