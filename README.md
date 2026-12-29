# La Clairière

Une auberge pour Pokémon, en 2D pixel art, qui devient un centre d'adoption : explorez, devenez amis, trouvez-leur une famille. Écrit avec Vite, TypeScript et Canvas 2D.

Toutes les images, tous les réglages et tous les sons vivent dans [`public/assets/`](public/assets/) : remplacez un fichier, et le ranch change. Le mode d'emploi complet est dans [README_ASSETS.md](public/assets/README_ASSETS.md).

## Lancer le jeu

Il faut Node.js 20.19 ou plus récent (22.12 pour la version 22).

```bash
npm install
```

```bash
npm run dev
```

Ouvrez ensuite <http://localhost:3000>.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Lance le jeu en développement |
| `npm run typecheck` | Vérifie les types, sans rien produire |
| `npm run build` | Vérifie les types puis fabrique le jeu dans `dist/` |
| `npm run build:page` | Même chose dans `dist-page/`, pour un hébergeur qui bloque les autres sites (voir plus bas) |
| `npm run preview` | Sert le contenu de `dist/` pour l'essayer |
| `npm run assets` | Recrée les images et sons provisoires **absents** |
| `npm run assets:force` | Les recrée tous, en **écrasant** les vôtres |
| `python3 scripts/families/familles.py` | Redessine les 24 familles : petits marcheurs et portraits, chez elles (Python, avec `numpy` et `Pillow`) |

Le dossier `dist/` se dépose tel quel sur un hébergement statique, même dans un sous-dossier.

### Version sans accès aux autres sites

Le jeu lit les images des Pokémon sur GitHub. Là où c'est bloqué, `npm run build:page` les cherche dans `dist-page/packs/`, à remplir avec `scripts/pack-sprites.py` à partir de clones de [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) (CC BY-NC 4.0), de [PokeAPI/sprites](https://github.com/PokeAPI/sprites) et de [pokeemerald-expansion](https://github.com/rh-hideout/pokeemerald-expansion) (RHH, Rom Hacking Hideout), qui donne leur marche à 50 espèces que SpriteCollab n'anime pas encore. Les images de `public/assets/` y sont réunies d’office dans `packs/decor.json`, pour que l’hébergeur ait peu de fichiers à servir.

## Jouer

La Clairière est un centre d'adoption pour Pokémon. Au début, le ranch est vide : ni Pokémon, ni arbres. À vous de lui donner vie.

Au début, vous tenez une **auberge** et vous y logez : des voyageurs adoptent les Pokémon de passage, et leurs dons paient votre **maison** (3 000 pièces, à partir du niveau 3 de réputation, `house` dans `ranch_config.json`). Une fois achetée, elle apporte le PC, et l'auberge devient un vrai **centre d'adoption**, avec des lettres et des photos.

1. **Explorer.** Partez en forêt, à la plage dès le niveau 3, à la montagne dès le niveau 5, dans la grotte au 6, dans la neige au 7, au volcan au 8, et cliquez sur un Pokémon sauvage. Il propose un mini-jeu selon son caractère : une poursuite, un cache-cache, une cueillette en forêt ; du surf, une chasse au trésor ou une partie de pêche à la plage ; des rochers à briser, une paroi à gravir ou un vol en parapente à la montagne ; des échanges à la balle (niveau 2) dans les deux. Un Pokémon courant devient votre ami dès la première victoire ; un rare en demande trois. Après cinq amis d'une même espèce, vous la connaissez assez pour qu'**une baie** suffise, sans jouer. Certains ne sortent que la nuit. Le cache-cache se joue sur la carte du biome elle-même : on suit ses traces, on le débusque, puis il court d'une cachette à l'autre jusqu'à la fin du temps, et on l'attrape en pleine fuite ; la poursuite demande un ami au ranch, et son sentier dépend du sauvage.
2. **Préparer.** Deux jauges (bonheur et sociabilité) comptent pour les familles. Jouer avec un Pokémon le rend plus heureux, de moins en moins vite, et jusqu'à une limite qui grandit avec votre réputation : 50 au niveau 1, 100 au niveau 8. Les caresses, elles, sont juste pour le plaisir.
3. **Faire adopter.** Le tableau des adoptions montre trois familles. Plus le Pokémon leur ressemble, plus il vaut d'étoiles, et plus le don est généreux. Les familles cherchent surtout une allure (mignon, grand, bleu…) ou un type. La troisième étoile demande une jauge bien remplie. À partir du niveau 6, de rares familles veulent un Pokémon comblé, une espèce précise ou même un shiny, et récompensent bien mieux. Elles vous écrivent ensuite.
4. **Grandir.** La réputation et les dons ouvrent de nouveaux terrains : 12 places, puis 24, 40 et 64. Le PC, sans limite de place, viendra avec la maison ; d'ici là, un ranch plein n'accueille plus personne tant qu'aucun Pokémon n'est confié.

Rien ne presse et rien n'est perdu : ni limite de temps au tableau, ni échec définitif. Le plan complet et la suite prévue sont dans [docs/PLAN.md](docs/PLAN.md).

Une partie commencée avant l'arrivée du centre est convertie à l'ouverture : tous les Pokémon passent au PC, avec leurs surnoms et leurs cœurs.

- **Évolutions.** Mises de côté pour l'instant (`evolution.enabled` dans `ranch_config.json`).
- **Grands amis.** À partir de quatre cœurs, ils viennent d'eux-mêmes voir ce que vous faites, là où se trouve votre curseur.

Le Pokédex montre en silhouette les espèces jamais vues, avec un indice. Pour tout adopter librement, activez le **bac à sable** dans le menu Sauvegarde.

### La balle

Elle arrive au niveau 2. **Au ranch**, lancez-la : jusqu'à trois Pokémon courent jouer avec. C'est un petit coup de pouce : chaque partie ajoute 1 point à leurs trois jauges, trois fois par jour du ranch et par Pokémon (`playsPerDay`) ; ensuite, ils jouent pour le plaisir. **En forêt**, les Pokémon joueurs proposent le **jeu de balle** : un cercle se referme là où elle arrive, et vous la renvoyez au bon moment.

### Les lieux grandissent, avec leurs attractions

Chaque lieu a trois niveaux, qui s'ouvrent avec la réputation. **Au niveau 2, la forêt s'agrandit** : un sentier mène à l'est, jusqu'au grand arbre, avec huit espèces de plus et davantage de Pokémon.

Saquedeneu y tient la **liane**, la première attraction. Un ami du ranch s'y balance ; touchez l'écran (ou Espace) quand il passe dans l'étoile dorée, et il s'envole vers la liane suivante. Trois lâchers **parfaits** de suite donnent un grand élan. En chemin, la forêt change (clairière, sous-bois, cascade, canopée au couchant) et les lianes aussi : longues, courtes, fleuries, ou si usées qu'elles cassent. Papilusion peut vous emporter, Mimigal tend ses toiles, et Saquedeneu vous rattrape une fois. Une autre chute fait seulement perdre un peu de temps. On vise un record et une médaille, et l'ami en ressort **plus heureux**.

De temps en temps, un pensionnaire du ranch porte un **point d'exclamation** : il a envie d'une attraction que vous avez débloquée. Sa fiche dit laquelle et vous y emmène ; si vous jouez avec lui, le bonheur gagné est doublé. Son envie passe au bout de cinq minutes, sans conséquence.

### La plage et ses trésors

Au niveau 3, un nouveau lieu s'ouvre : **la plage**, avec ses vraies vagues, ses dunes, ses cabines et vingt espèces. Les Pokémon Eau aiment avoir les pattes dans l'eau, et tous laissent des traces dans le sable. La poursuite, la cueillette, la balle et le cache-cache s'y jouent aussi, dans ce décor.

Vous recevez en même temps une **pelle**, et les Pokémon curieux proposent des **chasses au trésor**. Creusez : le fanion dit si vous chauffez, et le Pokémon flaire la piste en laissant ses traces. Il y a six trésors à trouver avant d'avoir usé tous vos coups de pelle, jusqu'au grand coffre. Gare aux vagues, qui effacent tout !

### La montagne

Au niveau 5, on grimpe aux **alpages** : trois terrasses fleuries reliées par des escaliers de pierre, une cascade, un chalet, du foin et vingt espèces. Chacun a ses trois jeux. Dans la neige : la **Glissade**, une descente en luge de porte en porte, les **Boules de neige**, d'un fort à l'autre, et le **Patinage**, où l'on libère des baies en traçant des boucles sur la glace. Dans la grotte : le **Wagonnet**, qui saute de voie en voie, la **Lampe**, pour ramener des petits perdus dans le noir, et l'**Écho des cristaux**, qu'une voix fait chanter. Au volcan : le **Bras de fer**, tête contre tête dans le cercle, **Le sol est en lave**, de colonne en colonne, et le **Casse-briques**, à la boule de lave.

**Au niveau 7, la montagne s'agrandit** : un col avec ses drapeaux et son arche, une bergerie et son enclos, un éboulis plein de cristaux, et huit espèces de plus. Pharamp y propose une attraction, le **Troupeau de Wattouat** : votre ami devient berger et pousse les Wattouat jusque dans l'enclos, à travers six prés différents : rochers, ruisseau, étang, murets, sapins ou balles de foin.

**Au niveau 9, elle s'ouvre jusqu'au sommet** : deux escaliers franchissent la falaise et mènent à la neige éternelle, avec son lac, son temple de glace, son refuge et huit espèces de plus, dont Griknot et Draby. Le troupeau se joue alors aussi sous l'orage.

**La grotte, la neige et le volcan** ont trois niveaux chacun : l'entrée, le lac souterrain et la salle des cristaux (niveaux 6, 8 et 10) ; la sapinière, la piste et la banquise (7, 9 et 10) ; la montagne de cendre, les sources chaudes et le cratère (8, 9 et 10). Une quarantaine d'espèces vivent dans chacun. Trois jeux n'existent que là : dans la neige, la **Glissade**, une descente en luge de porte en porte, et les **Boules de neige**, où l'on vise d'un fort à l'autre ; dans la grotte, le **Wagonnet**, qui saute de voie en voie pour rapporter des cristaux.

### Météo et saisons

Le ranch change de couleurs tous les trois jours de jeu : cerisiers en fleurs au printemps, lucioles les nuits d'été, feuilles rousses en automne, neige en hiver. Le temps, lui, tourne toutes les quelques minutes : pluie, orage, grand vent, brume ou neige.

- **La forêt, la plage et la montagne suivent le même ciel.** Les Insecte aiment la pluie, les Vol le grand vent, les Spectre la brume… Par leur temps préféré, on les croise bien plus souvent. Le Pokédex indique ce que préfère chaque espèce.
- **Au ranch aussi, on réagit.** Ceux qui adorent ce temps sautent de joie ; sous la pluie, les autres s'abritent près des arbres et de l'auberge, et quand il neige, le brasero attire du monde.
- **Sous la pluie, les baies poussent deux fois plus vite.**

Le menu Sauvegarde permet de tout désactiver. Dans le bac à sable, il permet aussi de passer à la saison ou au temps suivant.

### L'album photo

L'outil Photo range chaque cliché dans l'**album**, avec son moment (jour, heure, saison, temps qu'il fait) et les Pokémon qui y figurent. Vous pouvez y écrire une légende, marquer vos favorites, ne montrer que les photos d'un Pokémon, télécharger une image ou la retirer.

Rien ne se télécharge sans qu'on le demande. L'album contient jusqu'à 100 photos. Il reste **dans le navigateur** et ne fait pas partie du fichier de sauvegarde : téléchargez celles que vous voulez emporter. Une nouvelle partie ne l'efface pas.

### Récolter, décorer, agrandir

> Près de l'auberge, une **gamelle** toujours pleine donne la nourriture de base : chacun y passe quand il en a envie. Personne n'a jamais faim, et elle ne remplit aucune jauge. Les baies à lancer sont mises de côté, en attendant des nourritures spéciales : un bonus de bonheur, limité à trois par Pokémon et par jour du ranch.
>
> **Pour l'instant, les niveaux de réputation n'ouvrent que la forêt agrandie, la liane et la balle, au niveau 2, puis la plage, la pelle et la maison, au niveau 3** : les décorations, les liens entre pensionnaires (avec la cloche), les cadeaux, le Charme Chroma, le PC et les agrandissements sont prêts, mais mis de côté pour revenir petit à petit. Chacun se rouvre dans `ranch_config.json` en remplaçant `null` par un niveau (`unlocks`, et `reputation` de chaque agrandissement). Le bac à sable donne tout.

Les premières baies se gagnent à la **baie perchée**, en forêt : tout ce que vous attrapez va au panier, qui s'affiche dès que les baies servent : pour décorer, ou quand une espèce est assez connue pour venir contre une baie. Avec l'outil Décorer, vous pouvez planter des arbres ; ceux à baies en portent de nouvelles régulièrement, et **un clic les met au panier**. Nourrir les créatures reste gratuit : le panier sert à embellir le ranch, avec l'outil **Décorer**, et à amadouer les espèces que vous connaissez bien.

- **Poser** : choisissez un objet, puis cliquez dans le ranch. L'aperçu s'estompe là où il n'y a pas la place.
- **Déplacer** : faites glisser une décoration déjà posée.
- **Tourner** : touchez un siège, un lit, le Ponyta à bascule, une balancelle, une charrette ou une clôture déjà posés, et ils font un quart de tour. Le bouton « Tourner » fait pivoter l'objet en main avant de le poser.
- **Ranger** : choisissez « Ranger », puis cliquez sur l'objet. Toutes ses baies vous reviennent.
- **Regarder faire** : les Pokémon se servent de vos décorations. Ils dorment sur le foin ou le coussin, s'assoient sur le banc, se réchauffent au brasero le soir, dansent autour du totem, se cachent dans les buissons… Chacun a ses préférences selon ses types, et profiter d'un objet que vous avez posé le rend un peu plus heureux.
- **Agrandir**, depuis le panneau Adoptions : trois nouveaux terrains, l'un après l'autre, qui portent le ranch à 24, 40 puis 64 places. Ils se paient en pièces et demandent une réputation de niveau 3, 6 et 9.

Les baies poussent aussi pendant votre absence. Dans le bac à sable, tout est offert.

| Geste | Effet |
| --- | --- |
| Clic sur une créature | La caresser |
| Clic sur un Pokémon sauvage, en promenade | Jouer avec lui |
| Clic sur un arbre à baies | Cueillir les baies mûres |
| Glisser une créature | La soulever et la déposer ailleurs, ou, une fois le PC obtenu, sur le panneau Pokémon pour l'y envoyer |
| Glisser le sol, flèches ou ZQSD | Déplacer la vue |
| Molette, `+` et `−` | Zoomer |
| `1`, `2`, `3`… | Les outils de la barre, dans l'ordre |
| La même touche une seconde fois | Avec la nourriture ou la balle, la lancer vers le curseur, sans cliquer |
| `E` | Explorer |
| `T` | Tableau des adoptions, album du centre |
| `L` | Boîte aux lettres |
| `R` | En mode Modification : tourner la décoration visée, ou celle en main |
| `P` | Album photo |
| `C` | Panneau des Pokémon : ranch, PC, Pokédex |
| Espace, flèches | Dans un mini-jeu : bondir, changer de couloir, déplacer le panier |
| `N` | Teinte jour et nuit |
| `M` | Son |
| `F2` | Inspecteur d'assets, et essai des mini-jeux sans toucher à la partie (aussi dans Réglages, « Essayer les mini-jeux ») |
| `Échap` | Ranger l'outil, fermer |

Au doigt, pincez pour zoomer ; un appui prolongé soulève une créature sans la faire glisser.

La partie s'enregistre toute seule dans le navigateur. Le bouton **Sauvegarde** permet de l'exporter dans un fichier `.json` et de l'importer ailleurs. Si le jeu est ouvert dans deux onglets, seul le dernier enregistre.

## Le code

```
scripts/generate-placeholders.mjs   dessine les PNG et sons provisoires (fs et zlib uniquement)
scripts/decors/                     les décors et leurs ombres : un fichier par famille, liste dans index.mjs
scripts/capture-tutorials.mjs       prend les images du tutoriel des mini-jeux (Playwright et ffmpeg)
scripts/capture-levels.mjs          prend les images des pages « Niveau gagné »
scripts/capture-discoveries.mjs     prend les images des pages « première fois »
src/
├── main.ts        démarrage
├── game.ts        la partie : ce que l'interface et les outils peuvent demander au jeu
├── core/          boucle de jeu, types, événements, calculs
├── data/          lecture et vérification des fichiers JSON
├── assets/        chargement par fetch(), découpe des planches, solutions de secours, sons
├── world/         le ranch : terrain, chemins, créatures, objets, horloge, saisons et météo
├── centre/        adoptions : familles, réputation, lettres, caractères
├── outing/        promenade dans un biome, ses Pokémon sauvages et le cache-cache
├── minigames/     poursuite, baie perchée, jeu de balle, trésor, liane, et leur petite scène
├── ai/            machine à états des créatures, un fichier par comportement
├── render/        dessin : terrain peint (land.ts), tri en profondeur, ombres, caméra, repères de debug
├── input/         souris, doigt, clavier, et un fichier par outil
├── save/          effectif, sauvegarde automatique, export et import
├── ui/            barre d'outils, panneau des créatures, inspecteur, photos et album
└── styles/        feuilles de style
```

| Pour… | Commencer par |
| --- | --- |
| Ajouter ou remplacer une espèce, une baie, un jouet, un décor | `public/assets/data/`, sans toucher au code |
| Changer les couleurs de l'herbe, des chemins ou des falaises | les palettes de `src/render/land.ts`, une par saison |
| Ajouter un comportement | un fichier dans `src/ai/behaviours/`, à déclarer dans `src/ai/states.ts` et `src/ai/brain.ts` |
| Ajouter un biome | un fichier `public/assets/data/biome_<nom>.json`, à déclarer dans `src/data/biomes.ts` ; sa ligne `scenery` habille aussi les mini-jeux |
| Agrandir un biome | dans son fichier : un niveau de plus dans `levels` (réputation, nombre de Pokémon, annonce), un agrandissement dans `place.expansions` (bande ajoutée, `layout`, décors), et `"level": 2` sur les nouvelles espèces |
| Ajouter une attraction | `attractions` dans le fichier du biome (jeu, Pokémon hôte, niveau, position), et le mini-jeu avec son `attraction` (médailles) dans `src/minigames/minigame.ts` ; le ranch en donne aussitôt envie (`src/world/wishes.ts`) |
| Ajouter une lettre et sa photo | le texte dans `src/centre/letters.ts`, le lieu dans `src/render/postcard.ts` |
| Ajouter un mini-jeu | un fichier dans `src/minigames/`, à déclarer dans `catalogue.ts`, `minigame.ts` et `src/centre/nature.ts` |
| Ajouter un outil | un fichier dans `src/input/tools/`, à déclarer dans `src/input/controller.ts` et `src/ui/toolbar.ts` |
| Ajouter un champ à une fiche | `src/core/types.ts` puis le lecteur correspondant de `src/data/` |

## Crédits

Les dessins et les sons fournis sont originaux et produits par le script du projet. Seule exception : les images des tutoriels, `public/assets/ui/tuto_*.webp` et `level_*.webp`, montrent des parties où l'on voit des Pokémon, d'après [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) (CC BY-NC 4.0). Les polices, [Almendra](https://fonts.google.com/specimen/Almendra) pour les titres, [Bitter](https://github.com/solmatas/BitterPro) pour les textes et [Jersey 10](https://github.com/scfried/soft-type-jersey) pour ce qui s'écrit dans le décor, sont distribuées sous licence SIL Open Font License 1.1.
