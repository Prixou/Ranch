# Guide des assets du ranch

Les créatures, les décors, les objets et les sons viennent tous de ce dossier : remplacez un fichier, et le ranch change. Seul le relief des cartes (herbe, chemins, falaises, berges) est peint par le jeu, d'après le plan que vous dessinez.

**Sommaire**

1. [L'essentiel en une minute](#1-lessentiel-en-une-minute)
2. [Ce que contient chaque dossier](#2-ce-que-contient-chaque-dossier)
3. [Les règles communes à tous les PNG](#3-les-règles-communes-à-tous-les-png)
4. [Les trois formats d'image](#4-les-trois-formats-dimage)
5. [La fiche d'une espèce](#5-la-fiche-dune-espèce)
6. [Les états, et ce qui se passe si une image manque](#6-les-états-et-ce-qui-se-passe-si-une-image-manque)
7. [Pas à pas : remplacer les images d'une espèce](#7-pas-à-pas--remplacer-les-images-dune-espèce)
8. [Pas à pas : ajouter une nouvelle espèce](#8-pas-à-pas--ajouter-une-nouvelle-espèce)
9. [Calibrer un sprite avec l'inspecteur (F2)](#9-calibrer-un-sprite-avec-linspecteur-f2)
10. [Nourritures, jouets, œufs, cadeaux et décors : items.json](#10-nourritures-jouets-œufs-cadeaux-et-décors--itemsjson)
11. [La carte et l'ambiance : ranch_config.json](#11-la-carte-et-lambiance--ranch_configjson)
12. [Les sons](#12-les-sons)
13. [Régénérer les images provisoires](#13-régénérer-les-images-provisoires)
14. [Dépannage](#14-dépannage)

---

## 1. L'essentiel en une minute

1. Lancez le jeu avec `npm run dev`.
2. Remplacez n'importe quel `.png` de ce dossier par le vôtre, **en gardant le même nom**.
3. Dans le jeu, appuyez sur **F2** puis sur **« Recharger les assets »**. Votre partie continue, avec la nouvelle image.

Si votre image n'a pas la même taille ou le même nombre de frames que l'ancienne, il reste une étape : l'indiquer dans `data/creatures.json`. L'inspecteur (F2) vous prévient, trouve les bonnes valeurs avec vous et vous donne le bloc à coller.

---

## 2. Ce que contient chaque dossier

```
public/assets/
├── README_ASSETS.md          ce guide
├── data/                     les réglages, en texte
│   ├── creatures.json        toutes les espèces
│   ├── items.json            nourritures, jouets, décors
│   ├── ranch_config.json     carte, zones, clôtures, jour et nuit, saisons, météo, sons
│   └── biome_forest, biome_beach .json   la forêt et la plage : leurs habitants et leur carte
├── creatures/
│   └── <id_espece>/          un dossier par espèce, nommé comme son « id »
│       ├── idle.png          obligatoire : au repos
│       ├── walk.png          facultatif : marche
│       ├── sleep.png         facultatif : sommeil
│       ├── happy.png         facultatif : content, caressé
│       ├── variant.png       facultatif : variante rare
│       └── icon.png          facultatif : portrait carré pour l'interface
├── environment/              le décor
│   ├── tree, pine, great_tree, bush .png   arbres et buissons
│   ├── decor_flower, tall_grass, fern, reeds, lily_pad .png   plantes : plusieurs dessins côte à côte, tirés au hasard
│   ├── fence, fence_side, fence_post, gate .png   clôture de face, de côté, poteau d'angle, portail
│   ├── inn, centre, house .png   auberge, centre d'adoption, maison
│   ├── bowl, sign, woodpile, dock, stump, log .png   gamelle, panneau, tas de bois, ponton, souche, tronc couché
│   ├── bench, hay_bale, lantern, mushrooms, planter, stone .png   décorations à poser
│   ├── palm, parasol, towel, deckchair, sandcastle… .png   tout ce que l'on trouve à la plage
│   ├── souvenir_<nom>.png     décorations offertes par les créatures
│   ├── vine_*.png            mini-jeu de la liane : fonds, feuillage, toile, fleur, étoile
│   ├── *_tile.png            tuiles : l'eau des cartes, et le sol des mini-jeux
│   ├── shadows/              l'ombre de chaque décor, voir le chapitre 10
│   └── seasons/              les mêmes, aux couleurs d'une saison : tree_autumn.png, house_winter.png…
├── photos/                   photos envoyées par les familles : salon, couloir, cuisine, chambre, train (128 × 90, vitres transparentes), leurs meubles, les maisons, et leurs ombres dans ombres/
├── weather/                  pluie, neige, feuilles, pétales, lucioles, brume
├── items/
│   ├── food_berry.png        baie
│   ├── toy_ball.png          ballon
│   ├── basket.png            panier du mini-jeu des baies
│   ├── pinecone, coconut .png   pomme de pin et noix de coco à éviter
│   ├── dig_*.png             mini-jeu du trésor : pelle, trou, piquet, fanions (4 côte à côte), trouvailles (10), coffre (3)
│   ├── egg.png               œuf
│   ├── gift.png              paquet cadeau
│   └── tool_bell.png         cloche (bouton de la barre d'outils)
├── ui/
│   ├── emote_heart.png       cœur
│   ├── emote_zzz.png         sommeil
│   ├── emote_music.png       note de musique
│   ├── emote_surprise.png    visiteur sauvage qui se fait remarquer
│   ├── coin.png              pièce du centre
│   ├── families_*.png        portraits des familles (modest, average, wealthy, patron) : des scènes de 176 × 88 côte à côte, autant que vous voulez
│   ├── tool_hand.png         icône du bouton Main
│   ├── tool_decorate.png     icône du bouton Décorer
│   ├── tool_camera.png       icône du bouton Photo
│   └── season_<id>, weather_<id> .png   icônes de l'enseigne
└── audio/                    facultatif : le jeu marche très bien sans
    ├── pet.wav               caresse
    ├── pickup.wav            créature soulevée, objet lancé
    ├── drop.wav              créature reposée, rebond d'un objet
    ├── eat.wav               bouchée
    ├── bell.wav              cloche
    ├── evolve.wav            évolution
    ├── hatch.wav             éclosion d'un œuf
    ├── rain, wind, waves .wav   sons de fond, joués en boucle : pluie, vent, mer
    └── thunder.wav           tonnerre
```

---

## 3. Les règles communes à tous les PNG

- **Fond transparent**, sauf pour les tuiles, qui remplissent toute leur surface.
- **Taille d'origine.** Exportez votre pixel art sans l'agrandir : un pixel dessiné = un pixel du fichier. Le jeu l'agrandit lui-même, sans flou. Pour changer la taille à l'écran, utilisez `scale`.
- **Les pieds en bas, au centre.** Chaque image est posée au sol par le milieu de son bord inférieur, quelle que soit sa taille :

  ```
  ┌───────────┐
  │   ▄▄▄▄▄   │
  │  ███████  │
  │  ██ █ ██  │
  │   ▀▀ ▀▀   │
  └─────●─────┘   ● = point d'ancrage : les pieds, posés sur le sol
  ```

  S'il reste des lignes vides sous les pieds, la créature semble flotter. Ne redécoupez rien : `offsetY` corrige cela.
- **Tournée vers la droite.** Pour les images qui n'ont qu'un seul côté (`single_png` et `strip`), le jeu retourne le dessin quand la créature va à gauche. Si votre dessin regarde à gauche, ajoutez `"facing": "left"` à l'espèce.
- **Noms en minuscules**, sans espace ni accent. Sur beaucoup d'hébergeurs, `Idle.png` et `idle.png` sont deux fichiers différents.
- **Taille libre pour les émotes et la cloche.** Elles s'affichent toujours à la même hauteur au-dessus du ranch, quelle que soit celle de l'image. 16 pixels de haut pour une émote donnent le rendu le plus net.

---

## 4. Les trois formats d'image

Chaque image se décrit par un petit bloc. Une même espèce peut mélanger les formats : par exemple un repos en `grid_4dir` et un sommeil en `strip`.

### `single_png` : une seule image fixe

Le plus simple : un dessin, un fichier. Le jeu ajoute la vie (respiration au repos, petits bonds et écrasement en marchant).

```json
"idle": { "file": "idle.png", "mode": "single_png" }
```

La taille est lue dans l'image, il n'y a rien d'autre à renseigner. Si vous remplacez une planche animée, retirez donc `frameWidth` et `frameHeight` de son ancien bloc : sinon, le jeu ne montre que cette partie de votre dessin.

### `strip` : une ligne de frames

Les frames se suivent de gauche à droite, toutes de la même taille.

```
┌────┬────┬────┬────┐
│ 1  │ 2  │ 3  │ 4  │   frameHeight
└────┴────┴────┴────┘
 frameWidth            frameCount = 4   →   image de 4 × frameWidth de large
```

```json
"walk": { "file": "walk.png", "mode": "strip", "frameWidth": 32, "frameHeight": 32, "frameCount": 6, "fps": 10 }
```

### `grid_4dir` : quatre lignes, une par direction

```
              frame 1   frame 2   frame 3   frame 4
            ┌─────────┬─────────┬─────────┬─────────┐
 1re ligne  │  face   │  face   │  face   │  face   │  "down"
            ├─────────┼─────────┼─────────┼─────────┤
 2e ligne   │ gauche  │ gauche  │ gauche  │ gauche  │  "left"
            ├─────────┼─────────┼─────────┼─────────┤
 3e ligne   │ droite  │ droite  │ droite  │ droite  │  "right"
            ├─────────┼─────────┼─────────┼─────────┤
 4e ligne   │  dos    │  dos    │  dos    │  dos    │  "up"
            └─────────┴─────────┴─────────┴─────────┘
```

```json
"walk": { "file": "walk.png", "mode": "grid_4dir", "frameWidth": 40, "frameHeight": 40, "frameCount": 4, "fps": 8, "rowOrder": ["down", "left", "right", "up"] }
```

Vos lignes sont dans un autre ordre ? Ne touchez pas à l'image, changez `rowOrder` : citez les quatre directions de la ligne du haut à celle du bas. Le poussin d'exemple utilise `["down", "right", "up", "left"]`.

### Les champs d'une image

| Champ | Rôle | Si vous l'omettez |
| --- | --- | --- |
| `file` | Nom du fichier dans le dossier de l'espèce | le nom de l'état : `walk` → `walk.png` |
| `mode` | `"single_png"`, `"strip"` ou `"grid_4dir"` | `"single_png"` |
| `frameWidth` | Largeur d'une frame, en pixels | en `single_png`, largeur de l'image ; sinon, largeur ÷ `frameCount`, ou frames carrées sans `frameCount` |
| `frameHeight` | Hauteur d'une frame, en pixels | hauteur de l'image (÷ 4 en `grid_4dir`) |
| `frameCount` | Nombre de frames par ligne | autant que l'image peut en contenir |
| `fps` | Images par seconde ; `0` fige l'animation | `6` |
| `rowOrder` | Ordre des lignes, de haut en bas (`grid_4dir` seulement) | `["down", "left", "right", "up"]` |

---

## 5. La fiche d'une espèce

Voici un bloc complet de `data/creatures.json` :

```json
{
  "id": "blob_vert",
  "name": "Blob Vert",
  "category": "Gelée",
  "description": "Une gelée à la menthe qui ondule quand elle est contente.",
  "speed": 38,
  "favoriteFood": "food_berry",
  "variantChance": 0.05,
  "scale": 1,
  "offsetY": 0,
  "hitboxRadius": 12,
  "shadowRadius": 12,
  "icon": "icon.png",
  "animations": {
    "idle": { "file": "idle.png", "mode": "strip", "frameWidth": 32, "frameHeight": 32, "frameCount": 4, "fps": 5 },
    "walk": { "file": "walk.png", "mode": "strip", "frameWidth": 32, "frameHeight": 32, "frameCount": 6, "fps": 10 }
  }
}
```

| Champ | Rôle | Par défaut |
| --- | --- | --- |
| `id` | Nom du dossier `creatures/<id>/`. Les sauvegardes s'en servent : ne le changez plus ensuite | **obligatoire** |
| `name` | Nom affiché | l'`id` |
| `category` | Famille, affichée dans le jeu et utilisée pour ranger la liste des filtres | « Sans catégorie » |
| `description` | Petite phrase de la fiche | vide |
| `speed` | Vitesse de promenade, en pixels du ranch par seconde (30 = tranquille, 60 = vif, `0` = reste sur place) | `40` |
| `favoriteFood` | `id` d'une nourriture de `items.json` : attire davantage et compte double pour l'amitié | aucune |
| `types` | Liste de types (`["Eau", "Vol"]`) : ils décident de l'heure et de l'endroit des visites, voir `visitors` | aucun |
| `rarity` | Fréquence des visites sauvages : `"common"`, `"uncommon"`, `"rare"` ou `"legendary"`. Une espèce légendaire ne trouve jamais d'œuf | `"common"` |
| `evolvesFrom` | `id` de l'espèce dont celle-ci est l'évolution. Plusieurs espèces peuvent citer la même : le joueur choisit | aucune |
| `variantChance` | Chance d'obtenir la variante rare, à l'adoption comme chez un visiteur : `0.05` = 5 %, `0` = jamais | `0.05` |
| `scale` | Taille à l'écran : `2` = deux fois plus grand, `0.5` = moitié | `1` |
| `offsetY` | Décalage vertical en pixels **de l'image** : une valeur positive fait descendre le dessin | `0` |
| `hitboxRadius` | Rayon de la zone cliquable et de la place occupée, en pixels du ranch | `14` |
| `shadowRadius` | Demi-largeur de l'ombre, en pixels du ranch ; `0` = pas d'ombre | `12` |
| `facing` | Sens du dessin, `"right"` ou `"left"` (`single_png` et `strip`) | `"right"` |
| `icon` | Portrait pour l'interface | la première frame de `idle.png` |
| `animations` | Une image par état, voir ci-dessous | `idle.png`, image fixe |

`hitboxRadius` et `shadowRadius` ne suivent pas `scale` : si vous doublez la taille d'une créature, agrandissez-les aussi.

Le format JSON n'accepte pas les commentaires. Pour vous laisser une note, ajoutez un champ dont le nom commence par `_`, par exemple `"_note": "yeux à refaire"` : le jeu l'ignore.

---

## 6. Les états, et ce qui se passe si une image manque

Le jeu ne s'arrête jamais à cause d'un fichier absent ou abîmé :

| Image | Si elle manque |
| --- | --- |
| `idle` | Un damier magenta et blanc la remplace, avec le chemin attendu écrit dessus |
| `walk` | `idle.png`, animé par de petits bonds |
| `sleep` | `idle.png`, avec une respiration lente et des Zzz |
| `happy` | `idle.png`, avec des sauts de joie et des cœurs |
| `variant` | L'image normale, recolorée automatiquement : le pelage change de teinte ou, s'il est gris, noir ou blanc, devient doré |
| `icon` | La première frame de `idle.png` |

> **À retenir :** une image n'est chargée que si elle est citée dans `creatures.json`. Pour ajouter `walk.png` à une espèce qui n'en avait pas, déposez le fichier **et** ajoutez la ligne `"walk": { … }` dans `animations`.

La variante rare utilise `variant.png` pour tous ses états, animé par le jeu. Pour aller plus loin, vous pouvez déclarer aussi `variant_walk`, `variant_sleep` et `variant_happy`.

---

## 7. Pas à pas : remplacer les images d'une espèce

Exemple : donner votre propre dessin au renard.

1. **Copiez vos PNG** dans `creatures/renard_pixel/`, avec les mêmes noms (`idle.png`, `walk.png`…).
2. **Ouvrez** `data/creatures.json` et trouvez le bloc `"id": "renard_pixel"`.
3. **Décrivez vos images** dans `animations` : le bon `mode`, puis les dimensions. Pour un dessin unique, une ligne suffit :

   ```json
   "animations": {
     "idle": { "file": "idle.png", "mode": "single_png" }
   }
   ```

   Retirez les lignes des états que vous n'avez pas dessinés : le jeu s'en occupe (voir le tableau du chapitre 6). Si vous n'avez pas de portrait, retirez aussi `"icon"`.
4. **Rechargez** : F2, puis « Recharger les assets ».
5. **Calibrez** la taille et la position des pieds dans l'inspecteur, puis collez le bloc obtenu dans le fichier (chapitre 9).

---

## 8. Pas à pas : ajouter une nouvelle espèce

Exemple : un hérisson.

1. **Créez le dossier** `creatures/herisson_noisette/` : minuscules, sans espace ni accent.
2. **Déposez** au minimum `idle.png`.
3. **Ajoutez un bloc** dans la liste `"creatures"` de `data/creatures.json`. N'oubliez pas la virgule après l'accolade du bloc précédent :

   ```json
       {
         "id": "herisson_noisette",
         "name": "Hérisson Noisette",
         "category": "Forêt",
         "description": "Il collectionne les cailloux, mais seulement les ronds.",
         "speed": 30,
         "favoriteFood": "food_berry",
         "variantChance": 0.05,
         "scale": 1,
         "offsetY": 0,
         "hitboxRadius": 14,
         "shadowRadius": 12,
         "animations": {
           "idle": { "file": "idle.png", "mode": "single_png" }
         }
       }
   ```

4. **Rechargez** : F2, puis « Recharger les assets ».
5. **Choisissez votre espèce** en haut de l'inspecteur, réglez-la, puis cliquez sur « Adopter un exemplaire » pour la voir vivre au ranch. Elle est aussi disponible dans **Créatures → Adopter**.
6. **Facultatif :** ajoutez son `id` à `"starters"` dans `ranch_config.json` pour qu'elle soit présente dès le début d'une nouvelle partie.

Pour **retirer** une espèce, supprimez son bloc. Les créatures déjà adoptées ne sont pas perdues : elles restent dans la sauvegarde, affichées en damier, et retrouvent leur apparence si vous rétablissez le bloc.

---

## 9. Calibrer un sprite avec l'inspecteur (F2)

Appuyez sur **F2** ou sur le bouton **Debug**. Sur le ranch, chaque créature montre :

- un **cadre** : les limites de la frame affichée ;
- un **point rouge** : l'ancrage des pieds ;
- un **cercle** : la hitbox ;
- une **étiquette** : le fichier réellement utilisé, solution de secours comprise.

Dans le panneau :

1. **Choisissez l'espèce**, puis l'état et la direction à examiner.
2. **`scale`** : amenez-la à la bonne taille par rapport aux autres.
3. **`offsetY`** : cliquez sur **« Auto »**, qui mesure les lignes vides sous le dessin. Ajustez au pixel près si besoin, jusqu'à ce que les pieds touchent le point rouge.
4. **`shadowRadius`** et **`hitboxRadius`** : l'ombre sous les pieds, le cercle autour du corps.
5. **`mode`**, **`frameWidth`**, **`frameHeight`**, **`frameCount`**, **`fps`** : la planche affichée plus bas montre la découpe en direct.
6. **`rowOrder`** : en `grid_4dir`, dites quelle direction occupe chaque ligne. Un bouton applique le même ordre à toutes les planches de l'espèce.
7. **« Copier la config JSON »**, puis collez le bloc dans `data/creatures.json`, à la place de l'ancien bloc de cette espèce.

Les réglages sont visibles tout de suite mais ne modifient pas vos fichiers : c'est le bloc collé qui les rend définitifs.

« Recharger les assets » relit les images, les JSON et les sons sans toucher à votre partie. Vos réglages en cours restent en place. Si vous avez aussi modifié le bloc dans le fichier, c'est le fichier qui fait foi ; seuls les réglages que vous n'aviez pas encore copiés s'y ajoutent.

---

## 10. Nourritures, jouets, œufs, cadeaux et décors : items.json

Cinq listes, avec des champs communs :

| Champ | Rôle | Par défaut |
| --- | --- | --- |
| `id` | Identifiant, cité ailleurs (`favoriteFood`, `decor`…) | **obligatoire** |
| `name` | Nom affiché | l'`id` |
| `file` | Chemin de l'image **depuis `public/assets/`** | `items/<id>.png` |
| `scale`, `offsetY` | Comme pour les créatures | `1`, `0` |
| `shadowRadius` | Demi-largeur de l'ombre ronde, multipliée par `scale` | `0` |
| `shadow` | Image de l'ombre, pour remplacer l'ombre ronde : voir « Les ombres » ci-dessous | aucune |
| `hueShift` | Fait tourner la couleur dominante, en degrés. Les trois baies viennent ainsi d'un seul PNG | `0` |

Les champs `mode`, `frameWidth`, `frameHeight`, `frameCount` et `fps` fonctionnent aussi ici : une fleur qui se balance peut être un `strip`. Avec `"fps": 0`, un décor semé sur la carte garde un seul dessin de la planche, tiré au hasard : de quoi varier une forêt. Posé par le joueur, il prend le premier.

- **`foods`** : `happiness` (points de bonheur ; `6`, moitié plus si c'est la préférée). Chaque créature en accepte `limits.treatsPerDay` par jour du ranch. Chaque nourriture ajoutée apparaît comme un choix de l'outil Nourriture.
- **`toys`** : `radius` (taille pour les rebonds ; `7`), `bounce` (de 0 = mou à 0.95 = très rebondissant ; `0.68`) et `friction` (freinage au sol ; `0.9`).
- **`eggs`** : les aspects possibles d'un œuf, tirés au hasard. Sans cette liste, aucun œuf n'apparaît.
- **`gifts`** : les aspects possibles d'un paquet cadeau. Sans cette liste, aucun cadeau n'apparaît.
- **`decorations`** : `collider` (facultatif), un rectangle infranchissable posé au pied de l'objet. Il ne concerne que la base : une créature peut passer *derrière* un arbre. Les autres champs, tous facultatifs, sont décrits après le dessin.

  ```
       ▄▄▄▄▄▄▄
      █████████
       ▀▀▀█▀▀▀
          █
        ┌─█─┐  ← collider : { "width": 18, "height": 10 }
        └─●─┘
  ```

  | Champ | Rôle |
  | --- | --- |
  | `flat` | `true` : posé à plat sur le sol (serviette, étoile de mer). Les créatures marchent dessus |
  | `cost` | Prix en baies. L'objet apparaît alors dans l'outil Décorer ; `0` = offert. Sans ce champ, il ne se place que depuis `ranch_config.json` |
  | `reputation` | Niveau de réputation à atteindre pour l'acheter (1 par défaut) |
  | `grid` | Aligne l'objet sur une grille, en pixels. Pratique pour des barrières jointives |
  | `glow` | Rayon de sa lueur la nuit, en pixels |
  | `lamps` | Places des lumières, `x` et `y` en pixels depuis le pied. Sans ce champ, une seule, au milieu de l'image |
  | `windows` | Fenêtres éclairées la nuit : `x`, `y`, `width`, `height`, en pixels depuis le pied |
  | `harvest` | Fait pousser des baies dessus : `item` (l'`id` d'une nourriture, dont l'image est dessinée sur l'arbre), `growSeconds` (durée de la pousse) et `spots` (place de chaque baie, en pixels de votre PNG depuis son coin haut gauche) |

  Avec `use`, les créatures se servent de la décoration :

  ```json
  "use": { "action": "sit", "types": ["Normal", "Fée"], "spots": [{ "x": -9, "z": 11 }, { "x": 9, "z": 11 }] }
  ```

  | Champ de `use` | Rôle |
  | --- | --- |
  | `action` | `nap` (dormir), `sit` (s'asseoir), `warm` (se réchauffer, surtout le soir), `dance` (danser), `admire` (admirer), `sniff` (renifler), `snack` (grignoter), `eat` (manger à la gamelle, sans gagner de jauge), `hide` (se cacher) ou `shelter` (s'abriter, seulement quand il pleut) |
  | `types` | Types de créatures qui l'apprécient le plus. Les autres viennent aussi, moins souvent |
  | `shelter` | `true` : on vient aussi s'y abriter de la pluie |
  | `appeal` | Attrait par rapport aux autres décorations (`1`) |
  | `spots` | Les places, une créature chacune, en pixels depuis le pied de l'objet : `x` vers la droite, `y` vers le bas (`1`), `z` hauteur de l'assise. Sans `spots`, elles s'installent à gauche, à droite et devant |

  Avec `"giftTypes": ["Eau", "Glace"]`, la décoration devient aussi un souvenir : les créatures d'un de ces types peuvent l'offrir au joueur. Sans `cost`, c'est la seule façon de l'obtenir.

  Pour proposer une nouvelle décoration, il suffit donc d'un PNG et d'une ligne :

  ```json
  { "id": "fountain", "name": "Fontaine", "file": "environment/fountain.png", "shadowRadius": 20, "collider": { "width": 40, "height": 14 }, "cost": 30 }
  ```

### Les ombres

La lumière vient d'en haut à gauche. L'ombre d'un décor est un petit PNG, désigné par `shadow` :

- Une seule couleur, `#1d1433`, sur fond transparent. Seule la transparence compte : `112` au bord, `190` dans l'ombre portée, `232` au contact du sol.
- **Le pied du décor est au centre exact de l'image**, et non en bas : l'ombre s'étend librement vers la droite.
- Pour une planche (`strip`), autant de cases que le décor.
- `seasonalShadow` donne une autre ombre à une saison, si la forme change : `{ "winter": "environment/shadows/snowman.png" }`.

Le jeu réunit toutes les ombres avant de les poser : deux ombres qui se croisent ne se foncent pas. Elles pâlissent la nuit et sous les nuages. Sans `shadow`, le décor garde une ombre ronde, de la taille de `shadowRadius`.

---

## 11. La carte et l'ambiance : ranch_config.json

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
| `name` | Nom du ranch, affiché en haut à gauche |
| `map.cols`, `map.rows`, `map.tileSize` | Dimensions en cases, et taille d'une case en pixels (`32`). La carte ne dépasse pas 4096 pixels de côté |
| `map.layout`, `map.legend` | Le plan, et la signification de chaque caractère |
| `map.smoothEdges` | `true` : berges et chemins arrondis. `false` : cases bien carrées |
| `map.shallows` | Bord de mer : largeur, en cases, où l'on a pied. L'eau devient une mer, avec sa pente douce et ses vagues. Absent, c'est une mare |
| `map.land` | L'allure du terrain, peint par le jeu : `meadow` (pré), `forest` (sous-bois) ou `beach` (sable et dunes) |
| `map.cliff` | La falaise qui ferme la carte au nord : le **bord du plateau**, point par point (`x`, `y`), de gauche à droite. La paroi descend de 46 pixels sous ce bord, et l'on ne marche ni dessus ni derrière. Sans ce champ, pas de falaise |
| `map.falls` | Les chutes d'eau de cette falaise : `fromX`, `toX`, et `toY`, où l'eau touche le sol |
| `map.tiles` | Trois tuiles : l'eau de la carte, puis l'herbe et le chemin des mini-jeux |
| `walkableZones` | Les zones où les créatures se promènent. L'eau en est retirée automatiquement |
| `obstacles` | Zones interdites supplémentaires, même invisibles |
| `fences` | Rangées de clôture. Horizontale : `fromX`, `toX`, `y`, au pas de la largeur de votre image. Verticale : `x`, `fromY`, `toY`, un poteau par case |
| `decor` | Objets posés un par un : `item`, `x`, `y` |
| `scatter` | Semis d'objets dans une zone : `spacing` (écart), `jitter` (désordre), `density` (de 0 à 1), `seed` (change la répartition), `on` (`ground` ou `path` : sur ce sol seulement) |
| `spawn` | Où arrivent les créatures adoptées ou sorties du PC |
| `view` | Le point que la caméra montre à l'ouverture ; les premiers pensionnaires s'installent autour |
| `limits` | Gourmandises qu'une créature accepte par jour (`treatsPerDay`). Nombre maximal de créatures dans l'enclos, de nourritures et de jouets au sol, de décorations posées par le joueur (`decor`) et de photos dans l'album (`photos`) |
| `expansions` | Les agrandissements à acheter, voir ci-dessous |
| `visitors` | Les visiteurs sauvages, voir ci-dessous |
| `evolution`, `eggs` | Les évolutions et les œufs, voir ci-dessous |
| `unlocks` | Nouveautés absentes au début du jeu (`food`, `toy`, `shovel`, `decor`, `company`, `gifts`, `charm`, `pc`) : niveau de réputation qui les donne, ou `null` |
| `gifts` | Les cadeaux des créatures, voir ci-dessous |
| `firstFriend` | L'espèce qui attend le joueur en forêt pendant le tutoriel ; elle doit vivre dans un biome |
| `starters` | Les espèces présentes au début d'une nouvelle partie ; `[]` = aucune |
| `nicknames` | Les surnoms donnés aux nouveaux venus |
| `dayNight` | `enabled`, `dayLengthSeconds` (durée d'une journée), `startHour`, `night` (heures de sommeil) et `tints` (la teinte de la lumière, heure par heure ; `#ffffff` = plein jour) |
| `seasons`, `weather` | Les saisons et le temps qu'il fait, voir ci-dessous |
| `icons`, `emotes`, `sounds` | Chemins des icônes, des émotes et des sons |

### Les agrandissements

Le joueur les achète dans l'ordre de la liste. Chacun insère une bande de terrain dans la carte : ce qui se trouve au-delà se décale, les clôtures et les zones à cheval s'allongent, et rien d'autre ne bouge.

| Champ d'un élément de `expansions` | Rôle |
| --- | --- |
| `name`, `cost` | Nom affiché, et prix en pièces |
| `reputation` | Niveau de réputation demandé, de 1 à 10 |
| `insert` | `direction` (`columns` ou `rows`), `at` (la colonne ou la ligne où insérer) et `count` (combien de cases) |
| `activeCreatures` | Places gagnées au ranch |
| `decor`, `ponds` | Objets et mares rondes du nouveau terrain. Les positions se comptent sur la carte **déjà agrandie** |
| `cliff` | La suite de la falaise au-dessus du nouveau terrain. Sans ce champ, elle s'allonge toute droite |

Le côté de la carte reste limité à 4096 pixels, agrandissements compris.

### Les biomes : biome_forest.json, biome_beach.json

| Champ | Rôle |
| --- | --- |
| `id`, `name` | Identifiant et nom affiché |
| `levels` | Les niveaux du lieu, du premier au dernier : `reputation` (niveau de réputation qui l'ouvre), `population` (Pokémon présents : `min` et `max` en arrivant, `limit` au plus) et `news` (l'annonce) |
| `species` | Ses habitants : `id`, `rarity` (`common`, `uncommon`, `rare`, `legendary`), `nightOnly` (`true` : la nuit seulement) et `level` (niveau du lieu où il arrive) |
| `games`, `extras` | Les mini-jeux d’amitié : les trois propres au lieu (pour les fonceurs, les discrets, les gourmands), puis ceux qu’il partage avec d’autres |
| `attractions` | Les attractions : `game`, `host` (le Pokémon qui la tient), `level`, `x`, `y` |
| `scenery` | Le décor des mini-jeux dans ce lieu, voir ci-dessous |
| `place` | Sa carte, écrite comme celle du ranch : `map`, `walkableZones`, `decor`, `scatter`, `view`… |

Les mini-jeux ont été dessinés pour la forêt ; `scenery` les habille autrement ailleurs. Tout y est facultatif :

| Champ de `scenery` | Rôle |
| --- | --- |
| `swap` | Décorations à remplacer, par leur `id` : `"pine": "palm"` met des cocotiers à la place des sapins |
| `track` | Image du sentier de la poursuite |
| `refuge` | L'endroit où le Pokémon poursuivi se met à l'abri (« la palmeraie ») |
| `trails` | Noms des quatre sentiers : `wet`, `rocky`, `wild`, `plain` |
| `dust` | Couleurs de la poussière soulevée |

La `rarity` d'un biome décide du nombre de mini-jeux à gagner, puis du don des familles. Les sons, les émotes et l'heure sont ceux du ranch.

### Les visiteurs sauvages

Ils sont coupés (`enabled: false`) depuis que l'on va soi-même à la rencontre des Pokémon. Les œufs aussi, en attendant la maison.


| Champ de `visitors` | Rôle |
| --- | --- |
| `enabled` | `false` : plus aucun visiteur |
| `max` | Visiteurs présents en même temps |
| `everySeconds` | Attente entre deux arrivées, `min` et `max` en secondes |
| `staySeconds` | Durée d'une visite. Un repas la prolonge ; un visiteur en pleine confiance ne part plus |
| `nightTypes`, `dayTypes` | Types qui préfèrent la nuit ou le jour. Les autres viennent à toute heure |
| `shoreTypes` | Types qui arrivent par l'eau |
| `rarities` | Pour chaque rareté : `chance` (part relative des visites) et `trustPerMeal` (confiance gagnée par nourriture, sur 100, doublée pour la préférée) |

### Les évolutions et les œufs

L'amitié va de 0 à 100 ; un cœur vaut 20.

| Champ | Rôle |
| --- | --- |
| `evolution.enabled` | `false` : plus aucune évolution |
| `evolution.firstFriendship`, `nextFriendship` | Amitié demandée pour la première évolution d'une lignée, puis pour les suivantes |
| `eggs.enabled` | `false` : plus aucun nouvel œuf |
| `eggs.max` | Œufs présents en même temps |
| `eggs.friendship` | Amitié demandée à chacun des deux parents |
| `eggs.everySeconds` | Attente entre deux œufs, `min` et `max` en secondes |
| `eggs.hatchSeconds` | Durée d'incubation d'un œuf laissé seul ; couvé, il éclot deux fois plus vite |
| `eggs.shinyBoost` | Multiplie `variantChance` pour les petits nés d'un œuf |

### Les cadeaux

Absents tant que `unlocks.gifts` n'est pas atteint.

| Champ de `gifts` | Rôle |
| --- | --- |
| `enabled` | `false` : plus aucun nouveau cadeau |
| `max` | Paquets présents en même temps |
| `friendship` | Amitié à partir de laquelle une créature offre des cadeaux |
| `everySeconds` | Attente entre deux cadeaux, `min` et `max` en secondes |
| `berries` | Nombre de baies d'un paquet, `min` et `max` |
| `souvenirChance` | Chance, de 0 à 1, de trouver un souvenir plutôt que des baies. Le tout premier cadeau est toujours un souvenir |

### Les saisons et la météo

Chaque élément de `seasons.list` décrit une saison, dans l'ordre où elles se suivent. `seasons.days` donne leur durée, en jours du ranch.

| Champ d'une saison | Rôle |
| --- | --- |
| `id`, `name`, `message` | Identifiant (`spring`, `winter`…), nom affiché, et phrase d'annonce |
| `icon` | Petite image de l'enseigne. Par défaut `ui/season_<id>.png` |
| `types` | Types de visiteurs deux fois plus fréquents |
| `tiles` | Tuiles propres à la saison : `ground`, `path`, `water`. Une image absente laisse celle de toute l'année. Les couleurs des cartes, elles, suivent la saison toutes seules |
| `repaint` | Même chose pour les tuiles des biomes : image de toute l'année → image de la saison |
| `tints` | Lumière de la saison, heure par heure, écrite comme dans `dayNight`. Facultatif |
| `weather` | Part relative de chaque temps ; un temps absent de la liste n'arrive jamais |
| `drift`, `gust` | Particules (voir plus bas) qui flottent dans l'air en temps normal, puis par grand vent |

Pour qu'un **décor** change aussi d'allure, donnez-lui des images de saison dans `items.json`, de la même taille que l'image de base :

```json
"file": "environment/tree.png", "seasonal": { "winter": "environment/seasons/tree_winter.png" }
```

Le temps change toutes les `weather.everySeconds` ; le premier de `weather.list` est celui des nouvelles parties.

| Champ d'un temps | Rôle |
| --- | --- |
| `id`, `name`, `icon`, `nightIcon`, `message` | Comme pour une saison. `nightIcon` remplace l'icône la nuit ; `message` ne s'affiche qu'à la première rencontre |
| `types` | Types qui l'adorent : ils passent cinq fois plus souvent, et sautent de joie |
| `tint` | Teinte de la lumière (`#ffffff` = aucune) |
| `growth` | Vitesse de pousse des baies (`1`) |
| `wet`, `cold`, `windy`, `lightning` | `true` : donne envie de s'abriter, donne envie de se réchauffer, emporte le `gust` de la saison, ajoute des éclairs doux et du tonnerre |
| `sound` | Son de fond en boucle : `rain` ou `wind` |
| `particles` | Ce qui tombe du ciel |

Les **particules** acceptent tous les champs d'une image, plus ceux-ci :

| Champ | Rôle |
| --- | --- |
| `count` | Nombre visible sur 640 × 400 pixels du ranch |
| `fall`, `drift` | Vitesses vers le bas et vers la droite, en pixels par seconde (négatives dans l'autre sens) |
| `sway` | Ampleur du balancement, en pixels |
| `opacity` | De 0 à 1 |
| `when`, `glows` | `day` ou `night` pour un seul moment de la journée ; `true` pour briller dans le noir |
| `splash` | Image animée des impacts au sol |

Avec `"fps": 0`, chaque particule garde une seule frame de la planche : pratique pour des flocons tous différents.

Les zones (`walkableZones`, `obstacles`) s'écrivent `{ "x", "y", "width", "height" }`, avec `"shape": "ellipse"` si vous les voulez rondes.

**Bords de carte :** le paysage se prolonge en miroir jusqu'au bord de la fenêtre. Falaise, chemins et mer ne s'arrêtent donc jamais net, même sur un très grand écran.

**Recoins :** un endroit d'où les créatures ne pourraient pas ressortir (îlot, fente derrière un bâtiment) est fermé automatiquement.

**Tuiles :** elles se répètent bord à bord, à leur taille réelle. Leur bord droit doit donc prolonger leur bord gauche, et leur bas prolonger leur haut. 32 × 32 et 64 × 64 conviennent bien.

---

## 12. Les sons

Remplacez les fichiers de `audio/` en gardant leur nom. Pour un autre format (`.ogg`, `.mp3`), changez le chemin dans `"sounds"` de `ranch_config.json`. Pour couper un son, mettez `null` à la place du chemin.

Un son absent ou illisible est simplement ignoré. Les navigateurs n'autorisent le son qu'après un premier clic : c'est normal que rien ne sonne avant.

---

## 13. Régénérer les images provisoires

Les images fournies ont été créées par un script qui n'utilise que Node :

```bash
npm run assets
```

Cette commande recrée uniquement les fichiers **absents** : elle ne touche jamais à vos images. Pour retrouver l'image provisoire d'un fichier, supprimez-le puis relancez la commande.

```bash
npm run assets:force
```

Celle-ci **écrase tout**, y compris vos propres dessins et vos sons. Gardez-en une copie avant.

Les décors et leurs ombres sont dessinés dans `scripts/decors/`, tout le reste dans `scripts/generate-placeholders.mjs`. Pour n'en refaire que quelques-uns, par exemple les cocotiers :

```bash
npm run assets:force -- --only=palm
```

---

## 14. Dépannage

L'inspecteur (F2) tient la liste des fichiers absents ou mal décrits, en clair, dans la rubrique **Fichiers**. C'est le premier endroit à regarder.

| Ce que vous voyez | Ce qu'il faut faire |
| --- | --- |
| Un damier magenta | `idle.png` est introuvable. Le chemin attendu est écrit dessus : vérifiez le dossier, l'orthographe et les majuscules |
| La créature flotte ou s'enfonce | Il y a des lignes vides sous ses pieds : F2, `offsetY`, « Auto » |
| Elle marche à reculons | Votre dessin regarde à gauche : ajoutez `"facing": "left"` |
| Elle montre son dos quand elle descend | L'ordre des lignes est différent : ajustez `rowOrder` |
| L'image glisse ou montre deux moitiés | `frameWidth` ou `frameCount` ne correspond pas : la largeur de l'image doit valoir `frameWidth` × `frameCount` |
| On ne voit qu'un morceau du dessin | En `single_png`, retirez `frameWidth` et `frameHeight`. Dans les autres modes, corrigez-les : F2 indique la taille de l'image et la partie utilisée |
| Un réglage du JSON reste sans effet | Son nom est sans doute mal écrit : F2 signale les champs inconnus et propose le bon |
| `walk.png` est là, mais ne s'affiche jamais | Ajoutez la ligne `"walk"` dans `animations` |
| Le dessin est flou | Il a été agrandi avant l'export : exportez-le à sa taille d'origine et utilisez `scale` |
| Un message rouge parle d'un fichier JSON | Il indique la ligne à corriger. Le plus souvent, une virgule manque ou est en trop |
| Rien ne change après un remplacement | Cliquez sur « Recharger les assets » ou actualisez la page. Avec `npm run preview`, relancez d'abord `npm run build` : cette commande sert une copie du dossier |
| Le jeu ne démarre pas quand on double-clique sur `index.html` | Un navigateur ne peut pas lire ces fichiers sans serveur : lancez `npm run dev` |
