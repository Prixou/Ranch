# La Clairière des animaux

Une vieille auberge que l'on remet debout, et qui devient un centre d'adoption : on explore, on se fait des amis, on leur trouve une famille. Un jeu en pixel art, pour un usage personnel, écrit avec Vite, TypeScript et Canvas 2D.

Ses 175 animaux viennent du Bestiaire de la Clairière. Une autre version du jeu, avec des Pokémon, existe toujours à part, avec sa propre sauvegarde : elle ne change plus (voir [docs/PLAN.md](docs/PLAN.md)).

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
| `npm run typecheck` | Vérifie le code, sans rien produire |
| `npm run build` | Vérifie, puis fabrique le jeu dans `dist/`, à déposer tel quel sur un hébergement statique |
| `npm run build:page` | Même chose dans `dist-page/`, avec les images réunies en paquets, dans `packs/` : une page en ligne ne peut pas dépasser 512 fichiers |
| `npm run preview` | Sert le contenu de `dist/` pour l'essayer |
| `npm run assets` | Recrée les images et les sons **absents** |
| `npm run assets:force` | Les recrée tous, en **écrasant** les vôtres |
| `python3 scripts/animals/build.py` | Redessine les 175 animaux, ou seulement ceux que l'on nomme (Python, avec `numpy` et `Pillow`) |
| `python3 scripts/families/familles.py` | Redessine les familles : petits marcheurs et portraits, chez elles (Python aussi) |

Le jeu ne va rien chercher ailleurs : tout est dans ses propres fichiers.

## Jouer

Papi ne pouvait plus s'occuper seul de son auberge. On la reprend, on la répare, et la vie revient autour : la route, le hameau, les voyageurs.

1. **Explorer.** La forêt d'abord, puis la plage, la fête foraine, la montagne, la grotte, la neige et le volcan. On touche un animal sauvage ; il propose un mini-jeu selon son caractère. Un animal commun devient un ami dès la première victoire, un rare en demande trois. Après cinq amis du même nom, **une baie** suffit. Certains ne sortent que la nuit.
2. **Préparer.** Une seule jauge, le **bonheur** : les caresses aident un peu, les jeux beaucoup, jusqu'à une limite qui grandit avec la réputation.
3. **Faire adopter.** Trois familles attendent au tableau. Plus l'animal leur ressemble, plus il vaut d'étoiles, et plus le don est généreux. Elles cherchent surtout une allure (mignon, grand, bleu…) ou le lieu d'où il vient. Ensuite, elles écrivent.
4. **Grandir.** La réputation ouvre dix niveaux : de nouveaux lieux, et des lieux qui s'agrandissent. Les pièces paient la maison, ses pièces, et les terrains du ranch (12 places, puis 24, 40 et 64).

Rien ne presse et rien n'est perdu : pas de faim, pas de limite de temps au tableau, pas d'échec définitif. Les règles détaillées, l'équilibre et la suite prévue sont dans [docs/PLAN.md](docs/PLAN.md) ; les petits secrets, tous dévoilés, dans [docs/SECRETS.md](docs/SECRETS.md).

Le **Bestiaire** montre en silhouette les animaux jamais vus, avec un indice. Pour tout adopter librement, le **bac à sable** est dans les Réglages.

| Geste | Effet |
| --- | --- |
| Toucher un animal | Au ranch, le caresser ; en promenade, l'aborder |
| Le faire glisser (au doigt : appui prolongé) | Le soulever, et le poser ailleurs |
| Toucher quelqu'un | Le saluer, et parfois remarquer un détail |
| Glisser le sol, flèches ou ZQSD | Déplacer la vue |
| Molette, `+` et `−`, ou pincer | Zoomer |
| `1`, `2`, `3`… | Les outils de la barre, dans l'ordre |
| `E` | Explorer |
| `T` | Adoptions et album du centre |
| `C` | Animaux : ceux du ranch, ceux qui logent chez les voisins, le Bestiaire |
| `L` | Boîte aux lettres |
| `J` | Carnet |
| `P` | Album photo |
| `R`, `G` | En décorant : tourner l'objet, placer librement ou par case |
| Espace, flèches | Dans un mini-jeu : bondir, changer de couloir, se déplacer |
| `N`, `M` | Teinte du jour et de la nuit, son |
| `F2` | Inspecteur des images, et essai des mini-jeux sans toucher à la partie |
| `Échap` | Ranger l'outil, fermer |

La partie s'enregistre toute seule dans le navigateur. Dans les **Réglages**, on l'exporte dans un fichier `.json`, et on l'importe ailleurs. Une sauvegarde de la version avec des Pokémon s'importe aussi : chacun devient un animal qui lui ressemble. Si le jeu est ouvert dans deux onglets, seul le dernier enregistre.

L'**album photo** (100 images au plus) reste dans le navigateur et ne fait pas partie du fichier : téléchargez les photos que vous voulez emporter.

## Le code

```
scripts/animals/                    dessine et anime les 175 animaux (Python)
scripts/families/                   dessine les familles et les habitants (Python)
scripts/decors/                     sculpte les décors, les objets et leurs ombres ; liste dans index.mjs
scripts/generate-placeholders.mjs   lance ces sculptures, et fabrique les sons
scripts/draw-plates.mjs             dessine les cadres des menus
scripts/capture-*.mjs               prend, en jouant, les images des tutoriels, des niveaux, des découvertes et de la lettre
scripts/list-secrets.mjs            remet à jour docs/SECRETS.md
src/
├── main.ts        démarrage
├── game.ts        la partie : ce que l'interface et les outils peuvent demander au jeu
├── core/          boucle de jeu, types, événements, calculs, petits mots de français
├── data/          lecture et vérification des fichiers JSON
├── assets/        chargement, découpe des planches, images de secours, sons
├── world/         le ranch : terrain, chemins, animaux, objets, horloge, saisons
├── ai/            ce que font les animaux, un fichier par comportement
├── centre/        adoptions, réputation, lettres, caractères, fête foraine, Gazette
├── outing/        promenade dans un lieu, ses animaux sauvages et le cache-cache
├── minigames/     un fichier par mini-jeu ; `fair/` pour la fête, `champions/` pour les duels
├── story/         le film du début, les travaux, les souvenirs, la fête des retrouvailles
├── days/          ce qui arrive dans une journée : facteur, clients, visites, saisons
├── secrets/       le carnet, les histoires de chacun, les petits secrets
├── house/         l'intérieur de la maison
├── render/        dessin : terrain peint, tri en profondeur, ombres, caméra, cartes postales
├── input/         souris, doigt, clavier, et un fichier par outil
├── save/          effectif, sauvegarde automatique, export et import, album
├── ui/            menus, fenêtres, tutoriels, inspecteur
└── styles/        feuilles de style
```

| Pour… | Commencer par |
| --- | --- |
| Ajouter ou changer un animal | chapitre 4 de [README_ASSETS.md](public/assets/README_ASSETS.md) |
| Ajouter ou remplacer un objet, un décor | `public/assets/data/items.json`, sans toucher au code ; son dessin dans `scripts/decors/` |
| Changer les couleurs de l'herbe, des chemins ou des falaises | les palettes de `src/render/land.ts`, une par saison |
| Ajouter un comportement | un fichier dans `src/ai/behaviours/`, à déclarer dans `src/ai/states.ts` et `src/ai/brain.ts` |
| Ajouter un lieu | un fichier `public/assets/data/biome_<nom>.json`, à déclarer dans `src/data/biomes.ts` ; sa ligne `scenery` habille aussi les mini-jeux |
| Agrandir un lieu | dans son fichier : un niveau de plus dans `levels`, un agrandissement dans `place.expansions`, et `"level"` sur les nouveaux animaux |
| Ajouter une attraction | `attractions` dans le fichier du lieu (jeu, animal hôte, niveau, position), et le mini-jeu avec son `attraction` (médailles) dans `src/minigames/minigame.ts` |
| Ajouter un mini-jeu | un fichier dans `src/minigames/`, à déclarer dans `catalogue.ts`, `minigame.ts` et `src/centre/nature.ts`, puis ses images de tutoriel |
| Ajouter une chose à la journée | un fichier dans `src/days/`, à ajouter à `HAPPENINGS` |
| Ajouter un secret | une ligne dans `src/secrets/folk.ts` ou `nooks.ts`, et sa petite scène à côté |
| Ajouter une lettre et sa photo | le texte dans `src/centre/letters.ts`, le lieu dans `src/render/postcard.ts` |
| Ajouter un outil | un fichier dans `src/input/tools/`, à déclarer dans `src/input/controller.ts` et `src/ui/toolbar.ts` |
| Ajouter un champ à une fiche | `src/core/types.ts`, puis le lecteur correspondant de `src/data/` |

Avant de dessiner quoi que ce soit : [la charte graphique](docs/DA.md).

## Crédits

Dessins, animations et sons sont originaux, produits par les scripts du projet. Les polices, [Almendra](https://fonts.google.com/specimen/Almendra) pour les titres, [Bitter](https://github.com/solmatas/BitterPro) pour les textes et [Jersey 10](https://github.com/scfried/soft-type-jersey) pour ce qui s'écrit dans le décor, sont distribuées sous licence SIL Open Font License 1.1.
