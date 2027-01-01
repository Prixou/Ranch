# Guide des images, des sons et des réglages

Les animaux, les décors, les objets et les sons viennent tous de ce dossier : changez un fichier, et le jeu change. Seul le relief des cartes (herbe, chemins, falaises, berges) est peint par le jeu, d'après le plan que vous dessinez. La façon de dessiner, elle, est dans [docs/DA.md](../../docs/DA.md).

**Sommaire**

1. [L'essentiel en une minute](#1-lessentiel-en-une-minute)
2. [Ce que contient chaque dossier](#2-ce-que-contient-chaque-dossier)
3. [Les règles communes à toutes les images](#3-les-règles-communes-à-toutes-les-images)
4. [Les animaux](#4-les-animaux)
5. [Objets et décors : items.json](#5-objets-et-décors--itemsjson)
6. [Le ranch : ranch_config.json](#6-le-ranch--ranch_configjson)
7. [Les lieux : biome_….json](#7-les-lieux--biome_json)
8. [Les saisons et la météo](#8-les-saisons-et-la-météo)
9. [Les sons](#9-les-sons)
10. [Refaire les images](#10-refaire-les-images)
11. [L'inspecteur (F2)](#11-linspecteur-f2)
12. [Dépannage](#12-dépannage)

---

## 1. L'essentiel en une minute

1. Lancez le jeu avec `npm run dev`.
2. Remplacez n'importe quelle image de ce dossier par la vôtre, **en gardant le même nom et la même taille**.
3. Dans le jeu, appuyez sur **F2**, puis sur **« Recharger les assets »**. Votre partie continue, avec la nouvelle image.

Si la taille change, une ligne de `data/items.json` est à corriger : l'inspecteur la signale.

---

## 2. Ce que contient chaque dossier

```
public/assets/
├── README_ASSETS.md      ce guide
├── data/                 les réglages, en texte
│   ├── creatures.json    les 175 animaux
│   ├── items.json        nourritures, jouets, œufs, cadeaux et décors
│   ├── ranch_config.json carte du ranch, limites, jour et nuit, saisons, météo, sons
│   ├── biome_….json      forêt, plage, montagne, neige, grotte, volcan et fête : leurs habitants et leur carte
│   ├── home.json         la maison, ses pièces et ses niveaux
│   └── fair.json         la fête foraine : prix, lots, boutique
├── animals/              <animal>.webp, <animal>_chroma.webp et les portraits
├── environment/          les décors
│   ├── shadows/          l'ombre de chaque décor
│   └── seasons/          les mêmes, aux couleurs d'une saison
├── items/                petits objets et pièces des mini-jeux
├── photos/               le décor des photos envoyées par les familles
├── ui/                   menus, émotes, promeneurs, portraits, images des tutoriels et des découvertes
├── weather/              pluie, neige, feuilles, pétales, lucioles, brume
└── audio/                les sons
```

---

## 3. Les règles communes à toutes les images

- **Un pixel de l'image = un pixel du jeu.** N'agrandissez jamais un dessin avant de l'enregistrer.
- **Fond transparent**, sans bord flou.
- **Les pieds en bas, au milieu** : le jeu pose le bas de l'image, en son centre, à l'endroit indiqué.
- Noms en minuscules, sans accent ni espace.

Deux formats, choisis par `mode` :

| `mode` | L'image |
| --- | --- |
| `single_png` | Un seul dessin. C'est le format par défaut |
| `strip` | Plusieurs dessins côte à côte, tous de la même taille : `frameWidth` et `frameHeight` |

`frameCount` limite le nombre de cases (par défaut, toute la largeur), et `fps` donne la vitesse. Avec `"fps": 0`, rien ne bouge : un décor semé sur la carte garde un seul dessin de la planche, tiré au hasard ; posé par le joueur, il prend le premier.

---

## 4. Les animaux

Ils sont dessinés par `scripts/animals/`, qui écrit aussi leurs mesures dans `creatures.json`.

### Leur fiche

```json
{
  "id": "soufflin", "name": "Soufflin", "category": "Lièvre pissenlit",
  "description": "Sa queue s’envole en aigrettes quand il court.",
  "home": "forest", "rarity": "common", "traits": ["mignon", "petit", "brun"], "speed": 60,
  "favoriteFood": "food_berry_gold", "weathers": ["wind"], "seasons": ["spring"]
}
```

| Champ | Rôle |
| --- | --- |
| `home` | Le lieu où il vit : `forest`, `beach`, `mountain`, `cave`, `snow` ou `volcano`. Familles, météo, saisons et décors s'en servent |
| `rarity` | `common`, `uncommon` ou `rare` |
| `traits` | Ce qui saute aux yeux. Les familles demandent « un animal bleu », « un animal costaud »… |
| `speed` | Sa vitesse, en pixels par seconde |
| `favoriteFood`, `weathers`, `seasons` | Ce qu'il préfère |
| `swims`, `flies`, `nocturnal` | `true` : il nage, il vole, il sort la nuit |
| `size` | Agrandit ou réduit son image (`1`) |
| `hitboxRadius` | La place qu'il prend au sol, en pixels. Déduite de son corps si elle manque |
| `variantChance` | Chance d'être chromatique (une sur 8 192) |
| `frames`, `body` | Ses mesures, écrites par `build.py` : ne pas les changer à la main |

`rhythm`, en haut du fichier, donne la durée de chaque image, en soixantièmes de seconde.

### Son image

`animals/soufflin.webp` empile quatre planches, de haut en bas : au repos, en marche, endormi, content ; ceux qui volent (`"flies": true`) en ont une cinquième, en plein vol. Chacune a huit lignes, une par direction (de face, puis en tournant par sa droite), et une colonne par image du mouvement. `soufflin_chroma.webp` est la même, aux couleurs chromatiques. `portraits.webp` et `portraits_chroma.webp` réunissent tous les portraits, dans l'ordre de `creatures.json`.

### Ajouter ou changer un animal

1. Sa fiche et ses couleurs sont dans `ROSTER`, dans `scripts/animals/creatures.py` ; sa forme est la fonction donnée par `fn`.
2. `python3 scripts/animals/build.py soufflin` dessine ses deux planches, refait les portraits et note ses mesures. Sans nom, tous les animaux sont refaits. Pour un animal qui vole, notez d'abord `"flies": true` dans `creatures.json`.
3. Pour qu'on le rencontre, ajoutez-le aux `species` d'un lieu (chapitre 7).

---

## 5. Objets et décors : items.json

Cinq listes (`foods`, `toys`, `eggs`, `gifts`, `decorations`), avec des champs communs :

| Champ | Rôle | Par défaut |
| --- | --- | --- |
| `id` | Identifiant, cité ailleurs | **obligatoire** |
| `name` | Nom affiché | l'`id` |
| `file` | Chemin de l'image depuis `public/assets/` | `items/<id>.png` |
| `mode`, `frameWidth`, `frameHeight`, `frameCount`, `fps` | Voir le chapitre 3 | un seul dessin |
| `scale`, `offsetY` | Taille, et décalage vers le bas en pixels | `1`, `0` |
| `shadow` | Image de l'ombre, voir plus bas | aucune |
| `shadowRadius` | Sans `shadow` : demi-largeur d'une ombre ronde | `0` |
| `hueShift` | Fait tourner la couleur dominante, en degrés : trois baies viennent d'un seul dessin | `0` |

- **`foods`** : `happiness`, le bonheur donné (moitié plus si c'est la préférée).
- **`toys`** : `radius` (taille pour les rebonds), `bounce` (de 0 à 0,95) et `friction` (freinage au sol).
- **`eggs`**, **`gifts`** : les aspects possibles d'un œuf et d'un paquet.

### Les décorations

| Champ | Rôle |
| --- | --- |
| `collider` | Un rectangle infranchissable au pied de l'objet : `width`, `height`. On passe derrière le reste |
| `flat` | `true` : posé à plat sur le sol, on marche dessus |
| `fixed` | `true` : il appartient à la carte ou à une scène, on ne peut ni l'acheter ni le poser |
| `room` | Où il se pose : `ranch`, `house` ou `any` |
| `mount` | Comment : `ground` (au sol), `wall` (au mur), `wallpaper` (papier peint) ou `floor` (plancher) |
| `shelf` | Son rayon à la boutique. Sans lui, il se déduit du reste |
| `grid`, `joins` | Aligne l'objet sur une grille en pixels ; ses voisins se raccordent |
| `turns` | Ses autres côtés : `side` (`right`, `back`, `left`) et ce qui change (taille, `collider`, `spots`). L'image s'appelle `<image>_<côté>.png` |
| `seasonal`, `seasonalShadow` | Une autre image, ou une autre ombre, à certaines saisons : `{ "winter": "environment/seasons/tree_winter.png" }` |
| `glow`, `light`, `lamps` | Rayon de sa lueur la nuit, sa couleur (`warm`, `cool`, `violet`) et la place de ses lampes, en pixels depuis le pied |
| `windows` | Fenêtres éclairées la nuit : `x`, `y`, `width`, `height`, en pixels depuis le pied |
| `harvest` | Fait pousser des baies : `item`, `growSeconds` et `spots` (en pixels de l'image, depuis son coin haut gauche) |
| `giftHomes` | Les animaux de ces lieux l'offrent en souvenir |
| `plush` | Une peluche : le nom de l'animal dont elle prend l'image. Pas de `file` |
| `pages` | Un cadre qui montre les unes du journal |

Les prix sont dans `fair.json`, jamais ici.

### Ce que les animaux en font : `use`

```json
"use": { "action": "sit", "homes": ["forest", "mountain"], "spots": [{ "x": -9, "z": 11 }, { "x": 9, "z": 11 }] }
```

| Champ de `use` | Rôle |
| --- | --- |
| `action` | Se reposer (`nap`, `sit`, `warm`, `hide`, `shelter`), s'occuper (`dance`, `admire`, `sniff`, `snack`, `eat`) ou jouer (`slide`, `bounce`, `splash`, `dive`, `dig`, `swing`, `seesaw`) |
| `homes` | Les animaux de ces lieux l'apprécient le plus. Les autres viennent aussi, moins souvent |
| `appeal` | Son attrait par rapport aux autres (`1`) |
| `shelter` | `true` : on vient aussi s'y abriter de la pluie |
| `spots` | Les places, un animal chacune, en pixels depuis le pied : `x` vers la droite, `y` vers le bas, `z` vers le haut |
| `dip`, `filling` | De combien il s'y enfonce, et dans quoi : `straw`, `leaves` ou `balls` |
| `sway` | Comment l'objet le balance : `x`, `z`, `angle` |
| `track` | Par où il monte (`climb`), puis glisse (`glide`) |

### Les ombres

La lumière vient d'en haut à gauche. L'ombre d'un décor est un petit PNG, désigné par `shadow` :

- Une seule couleur, `#1d1433`, sur fond transparent. Seule la transparence compte : `112` au bord, `190` dans l'ombre portée, `232` au contact du sol.
- **Le pied du décor est au centre exact de l'image**, et non en bas : l'ombre s'étend librement vers la droite.
- Pour une planche (`strip`), autant de cases que le décor.

Le jeu réunit toutes les ombres avant de les poser : deux ombres qui se croisent ne se foncent pas. Elles pâlissent la nuit et sous les nuages.

---

## 6. Le ranch : ranch_config.json

Toutes les positions sont en **cases** depuis le coin haut gauche, et les décimales sont permises. `y` indique toujours le **pied** de l'objet.

La carte se dessine au clavier, une lettre par case :

```json
"legend": { ".": "ground", "=": "path", "~": "water" },
"layout": [
  ".......~~~~.",
  "..==...~~~~.",
  "...===......"
]
```

| Champ | Rôle |
| --- | --- |
| `name` | Nom du ranch |
| `map.cols`, `map.rows`, `map.tileSize` | Dimensions en cases, et taille d'une case en pixels (`32`). Jamais plus de 4096 pixels de côté, agrandissements compris |
| `map.layout`, `map.legend` | Le plan, et la signification de chaque caractère |
| `map.smoothEdges` | `true` : berges et chemins arrondis |
| `map.land` | L'allure du terrain, peint par le jeu : `meadow`, `forest`, `beach`… |
| `map.shallows`, `map.frozen` | Bord de mer : largeur où l'on a pied, en cases. Eau gelée |
| `map.cliff`, `map.ridge`, `map.falls` | La falaise qui ferme la carte au nord, point par point, ses reliefs et ses chutes d'eau |
| `map.tiles` | Trois tuiles : l'eau, puis l'herbe et le chemin des mini-jeux |
| `walkableZones`, `obstacles` | Où l'on se promène, et les endroits interdits : `x`, `y`, `width`, `height`, et `"shape": "ellipse"` pour une zone ronde |
| `fences` | Rangées de clôture : `fromX`, `toX`, `y`, ou bien `x`, `fromY`, `toY` |
| `decor` | Objets posés un par un : `item`, `x`, `y` |
| `scatter` | Semis dans une zone : `spacing` (écart), `jitter` (désordre), `density` (de 0 à 1), `seed` (change la répartition), `on` (`ground` ou `path`) |
| `spawn`, `view` | Où arrivent les nouveaux venus, et ce que la caméra montre à l'ouverture |
| `limits` | Animaux au ranch au début, nourritures, jouets, décorations et photos au plus, et ce que l'on peut faire par jour avec chaque animal |
| `renovation`, `house` | Les travaux de l'auberge et de ses alentours ; la maison |
| `expansions` | Les agrandissements : `name`, `cost`, `reputation`, `insert` (`direction`, `at`, `count`), `activeCreatures`, et leur terrain. Une bande s'insère dans la carte, le reste se décale |
| `families`, `mail` | Le tableau d'adoption et le courrier |
| `unlocks`, `prism` | Le niveau qui donne chaque nouveauté, ou `null` ; le grand achat de la fin |
| `visitors`, `eggs`, `gifts` | Mis de côté (`enabled: false`), gardés pour plus tard |
| `firstFriend`, `starters`, `nicknames` | Le premier ami, les animaux d'une nouvelle partie, les surnoms |
| `dayNight` | `dayLengthSeconds`, `startHour`, `night` (heures de sommeil) et `tints` (la lumière, heure par heure ; `#ffffff` = plein jour) |
| `icons`, `emotes`, `sounds` | Chemins des icônes, des émotes et des sons |

**Bords de carte :** le paysage se prolonge en miroir jusqu'au bord de la fenêtre. **Recoins :** un endroit dont on ne pourrait pas ressortir est fermé tout seul.

---

## 7. Les lieux : biome_….json

| Champ | Rôle |
| --- | --- |
| `id`, `name` | Identifiant et nom affiché |
| `levels` | Les niveaux du lieu : `reputation` (niveau qui l'ouvre), `population` (animaux présents : `min` et `max` en arrivant, `limit` au plus) et `news` (l'annonce) |
| `species` | Ses habitants : `id`, `rarity`, `nightOnly` (la nuit seulement), `marine` (dans l'eau) et `level` (niveau du lieu où il arrive) |
| `games`, `extras` | Les mini-jeux d'amitié : les trois propres au lieu (pour les fonceurs, les discrets, les gourmands), puis les autres |
| `attractions` | `game`, `host` (l'animal qui la tient), `level`, `x`, `y`, et `stand` à la fête |
| `champion`, `resident`, `shop` | Le champion et son duel, l'habitant du lieu, la boutique de la fête |
| `scenery` | Le décor des mini-jeux dans ce lieu : `swap` (décorations à remplacer), `track` (image du sentier), `refuge`, `trails` (noms des quatre sentiers) et `dust` (couleurs de la poussière) |
| `place` | Sa carte, écrite comme celle du ranch |

La rareté décide du nombre de mini-jeux à gagner, puis du don des familles. À la fête, `guests` remplace `species` : on n'y rencontre que des promeneurs.

---

## 8. Les saisons et la météo

`seasons.list` décrit les saisons dans l'ordre où elles se suivent, `seasons.days` leur durée en jours du ranch.

| Champ d'une saison | Rôle |
| --- | --- |
| `id`, `name`, `icon`, `message` | Identifiant, nom, petite image (`ui/season_<id>.png`) et phrase d'annonce |
| `tiles`, `repaint` | Tuiles propres à la saison : celles du ranch, puis celles des lieux (image de toute l'année → image de la saison) |
| `tints` | Lumière de la saison, écrite comme dans `dayNight` |
| `weather` | Part relative de chaque temps ; un temps absent n'arrive jamais |
| `drift`, `gust` | Ce qui flotte dans l'air en temps normal, puis par grand vent |

Le temps change toutes les `weather.everySeconds`. Le ranch, lui, reste toujours au beau temps.

| Champ d'un temps | Rôle |
| --- | --- |
| `id`, `name`, `icon`, `nightIcon`, `message` | Comme pour une saison ; `nightIcon` sert la nuit |
| `tint` | Teinte de la lumière (`#ffffff` = aucune) |
| `growth` | Vitesse de pousse des baies (`1`) |
| `wet`, `cold`, `windy`, `lightning` | `true` : donne envie de s'abriter, de se réchauffer, emporte le `gust` de la saison, ajoute des éclairs doux |
| `sound`, `particles` | Son de fond en boucle, et ce qui tombe du ciel |

Les particules acceptent les champs d'une image, plus ceux-ci : `count` (nombre visible sur 640 × 400 pixels), `fall` et `drift` (vitesses vers le bas et vers la droite), `sway` (balancement), `opacity`, `when` (`day` ou `night`), `glows` (brille dans le noir) et `splash` (image de l'impact au sol).

---

## 9. Les sons

Remplacez les fichiers de `audio/` en gardant leur nom. Pour un autre format (`.ogg`, `.mp3`), changez le chemin dans `"sounds"` de `ranch_config.json` ; `null` coupe le son. Un son absent est simplement ignoré. Les navigateurs n'autorisent le son qu'après un premier clic.

---

## 10. Refaire les images

Tout est dessiné par des scripts, sans autre outil que Node et Python.

| Images | Commande |
| --- | --- |
| Celles qui manquent (décors, ombres, objets, icônes, sons) | `npm run assets` |
| Quelques-unes, par une partie de leur nom | `npm run assets:force -- --only=palm` |
| Les animaux et leurs portraits | `python3 scripts/animals/build.py [noms]` |
| Les promeneurs et les adoptants | `python3 scripts/families/familles.py` |
| Les pages des tutoriels | `node scripts/capture-tutorials.mjs [jeu]` |
| Les pages des niveaux et des découvertes | `node scripts/capture-levels.mjs`, `node scripts/capture-discoveries.mjs` |

`npm run assets:force` sans rien d'autre **écrase tout**, y compris vos propres dessins. Les trois dernières jouent vraiment au jeu : lancez d'abord `npm run dev -- --port 4310`.

Les décors et leurs ombres sont dans `scripts/decors/` ; la météo, les émotes et les sons, dans `scripts/generate-placeholders.mjs`.

---

## 11. L'inspecteur (F2)

Il montre un animal dans tous ses états, de tous les côtés, chromatique ou non. Trois réglages s'essaient en direct, `size`, `hitboxRadius` et `speed` ; « Copier la config JSON » donne le bloc à coller dans `creatures.json`. On peut aussi y adopter un exemplaire, essayer un mini-jeu et recharger les images. La rubrique **Fichiers** liste tout ce qui manque ou qui est mal décrit.

---

## 12. Dépannage

| Ce que vous voyez | Ce qu'il faut faire |
| --- | --- |
| Une empreinte de patte à la place d'un animal | Son image n'est pas encore arrivée, ou elle manque : F2, rubrique Fichiers |
| Un damier magenta à la place d'un décor | Son image est introuvable : vérifiez le chemin, l'orthographe et les majuscules |
| L'image glisse ou montre deux moitiés | La largeur de l'image doit valoir `frameWidth` × le nombre de cases |
| Un animal flotte ou s'enfonce | Ses mesures ne sont plus les bonnes : relancez `build.py` avec son nom |
| Un réglage reste sans effet | Son nom est sans doute mal écrit : F2 signale les champs inconnus et propose le bon |
| Le dessin est flou | Il a été agrandi avant d'être enregistré : gardez sa taille d'origine et utilisez `scale` |
| Un message rouge parle d'un fichier JSON | Il indique la ligne à corriger. Le plus souvent, une virgule manque ou est en trop |
| Rien ne change après un remplacement | « Recharger les assets », ou actualiser la page |
| Le jeu ne démarre pas quand on double-clique sur `index.html` | Un navigateur ne peut pas lire ces fichiers sans serveur : lancez `npm run dev` |
