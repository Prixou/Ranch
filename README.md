# La Clairière

Un ranch de petites créatures à observer, nourrir et câliner, en 2D pixel art. Jeu original, écrit avec Vite, TypeScript et Canvas 2D.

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
| `npm run preview` | Sert le contenu de `dist/` pour l'essayer |
| `npm run assets` | Recrée les images et sons provisoires **absents** |
| `npm run assets:force` | Les recrée tous, en **écrasant** les vôtres |

Le dossier `dist/` se dépose tel quel sur un hébergement statique, même dans un sous-dossier.

## Jouer

Des Pokémon sauvages passent au ranch, de jour ou de nuit, par la forêt ou par la mare. Lancez-leur des baies pour gagner leur confiance : au bout de leurs cinq cœurs, ouvrez leur fiche pour les **accueillir**. Rien ne presse et rien n'est perdu : un visiteur reparti trop tôt reviendra, et se souviendra de vous.

Les cœurs comptent : caresses et repas les remplissent peu à peu.

- **Évolutions.** À trois cœurs (cinq pour la seconde évolution d'une lignée), la fiche propose de **faire évoluer** le Pokémon. Rien n'est automatique, et s'il y a plusieurs formes possibles, vous choisissez.
- **Grands amis.** À partir de quatre cœurs, ils viennent d'eux-mêmes voir ce que vous faites, là où se trouve votre curseur.
- **Œufs.** Deux Pokémon de l'enclos à trois cœurs, avec un type en commun, trouvent parfois un œuf. Il éclot tout seul en quelques minutes, plus vite quand un ami le couve ou quand vous le caressez. Le petit est au premier stade de la lignée d'un de ses parents, avec quatre fois plus de chances d'être shiny. Les légendaires n'ont pas d'œufs.
- **Cadeaux.** À partir de deux cœurs, un Pokémon apporte parfois un paquet là où se trouve votre curseur. Dedans, des baies ou un **souvenir** : dix décorations introuvables au catalogue, chacune liée à certains types (un brasero pour les Feu, un coquillage pour les Eau…). Un paquet attend aussi longtemps qu'il faut.

Le Pokédex montre en silhouette les espèces jamais vues, avec un indice. Pour tout adopter librement, activez le **bac à sable** dans le menu Sauvegarde ; c'est le réglage des parties commencées avant l'arrivée des visiteurs.

### Météo et saisons

Le ranch change de couleurs tous les trois jours de jeu : cerisiers en fleurs au printemps, lucioles les nuits d'été, feuilles rousses en automne, neige en hiver. Le temps, lui, tourne toutes les quelques minutes : pluie, orage, grand vent, brume ou neige.

- **Les visiteurs suivent le temps.** Les Eau aiment la pluie, les Glace la neige, les Spectre la brume… Ils passent alors bien plus souvent. Le Pokédex indique ce que préfère chaque espèce.
- **Au ranch aussi, on réagit.** Ceux qui adorent ce temps sautent de joie ; sous la pluie, les autres s'abritent près des arbres et de la grange, et quand il neige, le brasero attire du monde.
- **Sous la pluie, les baies poussent deux fois plus vite.**

Le menu Sauvegarde permet de tout désactiver. Dans le bac à sable, il permet aussi de passer à la saison ou au temps suivant.

### L'album photo

L'outil Photo range chaque cliché dans l'**album**, avec son moment (jour, heure, saison, temps qu'il fait) et les Pokémon qui y figurent. Vous pouvez y écrire une légende, marquer vos favorites, ne montrer que les photos d'un Pokémon, télécharger une image ou la retirer.

Chaque photo est aussi téléchargée ; une case au bas de l'album permet de s'en passer. L'album contient jusqu'à 100 photos. Il reste **dans le navigateur** et ne fait pas partie du fichier de sauvegarde : téléchargez celles que vous voulez emporter. Une nouvelle partie ne l'efface pas.

### Récolter, décorer, agrandir

Les baies grossissent sur les arbres de l'enclos ; quand elles sont mûres, **un clic les met au panier**. Nourrir les créatures reste gratuit : le panier ne sert qu'à embellir le ranch, avec l'outil **Décorer**.

- **Poser** : choisissez un objet, puis cliquez dans l'enclos. L'aperçu s'estompe là où il n'y a pas la place.
- **Déplacer** : faites glisser une décoration déjà posée.
- **Ranger** : choisissez « Ranger », puis cliquez sur l'objet. Toutes ses baies vous reviennent.
- **Regarder faire** : les Pokémon se servent de vos décorations. Ils dorment sur le foin ou le coussin, s'assoient sur le banc, se réchauffent au brasero le soir, dansent autour du totem, se cachent dans les buissons… Chacun a ses préférences selon ses types, et profiter d'un objet que vous avez posé renforce son amitié.
- **Agrandir** : trois nouveaux terrains, l'un après l'autre, avec des arbres et des places de plus dans l'enclos.

Les baies poussent aussi pendant votre absence. Dans le bac à sable, tout est offert.

| Geste | Effet |
| --- | --- |
| Clic sur une créature | La caresser |
| Clic sur un œuf | Le réchauffer un peu |
| Clic sur un cadeau | L'ouvrir |
| Clic sur un arbre à baies | Cueillir les baies mûres |
| Glisser une créature | La soulever et la déposer ailleurs, ou sur le panneau Créatures pour l'envoyer en réserve |
| Glisser le sol, flèches ou ZQSD | Déplacer la vue |
| Molette, `+` et `−` | Zoomer |
| `1` à `6` | Main, Nourriture, Balle, Cloche, Photo, Décorer |
| `2` ou `3` une seconde fois | Lancer une baie ou la balle vers le curseur, sans cliquer |
| `C` | Panneau des créatures : enclos, réserve, Pokédex |
| `P` | Album photo |
| `N` | Teinte jour et nuit |
| `M` | Son |
| `F2` | Inspecteur d'assets |
| `Échap` | Ranger l'outil, fermer |

Au doigt, pincez pour zoomer ; un appui prolongé soulève une créature sans la faire glisser.

La partie s'enregistre toute seule dans le navigateur. Le bouton **Sauvegarde** permet de l'exporter dans un fichier `.json` et de l'importer ailleurs. Si le jeu est ouvert dans deux onglets, seul le dernier enregistre.

## Le code

```
scripts/generate-placeholders.mjs   dessine les PNG et sons provisoires (fs et zlib uniquement)
src/
├── main.ts        démarrage
├── game.ts        la partie : ce que l'interface et les outils peuvent demander au jeu
├── core/          boucle de jeu, types, événements, calculs
├── data/          lecture et vérification des trois fichiers JSON
├── assets/        chargement par fetch(), découpe des planches, solutions de secours, sons
├── world/         le ranch : terrain, chemins, créatures, objets, horloge, saisons et météo
├── ai/            machine à états des créatures, un fichier par comportement
├── render/        dessin : sol, tri en profondeur, ombres, caméra, repères de debug
├── input/         souris, doigt, clavier, et un fichier par outil
├── save/          effectif, sauvegarde automatique, export et import
├── ui/            barre d'outils, panneau des créatures, inspecteur, photos et album
└── styles/        feuilles de style
```

| Pour… | Commencer par |
| --- | --- |
| Ajouter ou remplacer une espèce, une baie, un jouet, un décor | `public/assets/data/`, sans toucher au code |
| Ajouter un comportement | un fichier dans `src/ai/behaviours/`, à déclarer dans `src/ai/states.ts` et `src/ai/brain.ts` |
| Ajouter un outil | un fichier dans `src/input/tools/`, à déclarer dans `src/input/controller.ts` et `src/ui/toolbar.ts` |
| Ajouter un champ à une fiche | `src/core/types.ts` puis le lecteur correspondant de `src/data/` |

## Crédits

Les dessins et les sons fournis sont originaux et produits par le script du projet. Les deux polices, [Jersey 10](https://github.com/scfried/soft-type-jersey) et [Nunito](https://github.com/googlefonts/nunito), sont distribuées sous licence SIL Open Font License 1.1.
