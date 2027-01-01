# Le plan de La Clairière

Le ranch est une **auberge** qui devient un **centre d'adoption**. On explore un lieu, on se lie d'amitié avec un animal grâce à un mini-jeu, on le prépare au ranch, une famille l'adopte. Le don fait grandir le centre, qui ouvre de nouveaux lieux.

Le joueur est un humain que l'on ne voit jamais : tout se joue à la main, à la souris ou au doigt. L'ambiance est **tranquille, avec des défis** : pas de punition ni d'échec définitif, mais des mini-jeux de plus en plus corsés et des médailles à décrocher.

**Direction artistique, pour tout ce qui se fait désormais** : pixel art façon Stardew Valley, en vue de trois-quarts, avec les matières de la carte (herbe, terre, bois, pierre brune, arbres, clôtures), des volumes et de vraies ombres portées. Pas de scène à plat : ni rideau, ni aplat de couleur, ni décor vu strictement de face. Un objet montre toujours son dessus et son épaisseur : on le construit tranche par tranche (`lathe` dans `scripts/decors/yard.mjs`), jamais comme une façade. Un mini-jeu doit donner l'impression de se passer sur la carte. Les onze stands de la fête sont faits ainsi : pré, lisière du bois et clôture au fond (`meadow`, `gantry` et `pennants` dans `src/minigames/fair/stand.ts`).

**Deux versions, deux pages en ligne, deux sauvegardes** (choix du joueur) :

- **la version Pokémon**, terminée, que l'on ne touche plus : page `a642c666-17a9-4952-8b4c-54b520effab2`, code du commit `6691a14` ;
- **la version animaux**, celle de ce dépôt, où vont toutes les nouveautés : page `e0ffb52a-90ba-401c-ac0c-490c570483ea` (« La Clairière des animaux »), avec les **175 animaux du Bestiaire de la Clairière** à la place des Pokémon. Ni types, ni évolutions, ni légendaires : ce qui compte, c'est **le lieu où vit l'animal** (forêt, plage, montagne, grotte, neige, volcan).

Une partie de la version Pokémon se reprend ici : Réglages, « Exporter la sauvegarde » d'un côté, « Importer » de l'autre. Chaque Pokémon y devient un animal qui lui ressemble, toujours le même pour une espèce, et rien ne se perd (`src/save/former.ts`).

**Les animaux** (`scripts/animals/`, fiches dans `creatures.json`) sont dessinés et animés par le code, dans huit directions : au repos, en marche, endormis, contents, et en plein vol pour les 26 qui volent. Chacun a son portrait, sa robe chromatique, son lieu, sa rareté, ses goûts et sa petite phrase. 50 sont communs, 63 peu communs, 62 rares. En ajouter un : chapitre 4 de `public/assets/README_ASSETS.md`.

À la plage, ceux qui savent nager (`swims`) vont jusqu'au large (`Terrain` tient une seconde grille pour les nageurs) ; ceux que la liste du lieu marque `marine` ne sortent jamais au sec. Dans la grotte et au volcan, ils vivent dans les bassins.

## Où en est-on

| Version | Contenu | État |
| --- | --- | --- |
| 1 | Forêt, trois mini-jeux, adoptions, jauges, dons, réputation, lettres, réserve, ranch de 12 à 64 places | **faite** |
| 2 | Niveaux 2 et 3 : forêt 2, plage, balle, trésor, liane | **faite** |
| 3 | Niveau 4 : fête foraine, sa monnaie et sa boutique, décoration du ranch, intérieur de la maison, plage 2, Anneaux et Danse | **faite** |
| 4 | Niveaux 5 et 6 : forêt 3, plage 3 et montagne 1, grotte 1 ; niveau 7 : montagne 2 | faite |
| 5 | Grotte, neige et volcan : les trois niveaux de chaque carte (faits) ; leurs jeux propres et les concours de beauté | en cours |
| 6 | Niveaux 9 et 10 : les Jeux de la clairière, derniers lieux, grandes quêtes | à venir |

## Deux chapitres

1. **L'auberge.** Le joueur y loge, avec les animaux de passage (12 places, sans réserve). Elle est en triste état : on la remet debout (voir « Une journée au ranch »). Des **voyageurs** adoptent les animaux, et leurs dons paient la maison. La réputation grandit déjà, et les familles écrivent dès que la boîte aux lettres est réparée.
2. **La maison et le centre.** Au **niveau 3**, pour 3 000 pièces, la maison s'ouvre dans « Explorer » et apporte l'**ordinateur**, qui trouve aux animaux une place chez les voisins quand le ranch est plein ; elle ne se voit pas au ranch. L'auberge devient le **centre d'adoption** : elle change d'apparence. Les récompenses mises de côté s'y rattacheront peu à peu.

Prix et bâtiments : `house` dans `ranch_config.json`.

## Le style graphique

Des dessins originaux **dans l'esprit de Stardew Valley**, pour les cartes, les mini-jeux et les photos. Les animaux gardent l'allure du bestiaire. Pour tout nouveau décor :

- **Vue plongeante** : on voit le dessus, la face et un flanc de chaque objet, jamais une façade à plat.
- **Lumière en haut à gauche**, contours colorés plutôt que noirs, couleurs franches dont l'ombre tire vers une autre teinte.
- **Une ombre à sa forme** : elle part du pied, file vers la droite et montre ce qui la porte (barreaux, feuillage, toile), plus sombre au contact du sol.
- **Quatre saisons** : l'herbe jaunit au pied des objets en automne, la neige se pose sur ce qui voit le ciel.
- Une **falaise** ferme chaque carte au nord, et le paysage se prolonge jusqu'au bord de la fenêtre.

**Les menus** (fait) : une vieille carte au trésor, parchemin, encre et or, choisie parmi quinze propositions, puis enrichie : bordure graduée, coins de bronze, sceaux et rubans. Les règles sont dans la charte.

**Les familles** (fait) : 24 familles de deux personnes, six par train de vie, dessinées en pied d'après un modèle choisi par le joueur (`scripts/families/`). Les mêmes existent en **petits marcheurs** à huit directions : après une adoption, la famille passe le portail, rejoint son animal et repart avec lui. L'adoption est enregistrée avant la scène, on peut donc la manquer sans rien perdre.

**Toutes les tailles d'écran** : tout reste accessible de 320 × 500 (petit téléphone, droit) à 667 × 340 (couché), jusqu'au grand écran. Le menu tient sur une rangée, une fenêtre trop haute défile sous son titre, une longue liste défile seule, et les boutons du bas restent visibles. Téléphone couché, l'image des tutoriels passe à gauche du texte. La vue peut dépasser la carte de tout ce que les boutons cachent, en haut comme en bas et à chaque zoom (`clearEdges`, `src/ui/interface.ts`) : rien ne reste coincé sous le menu. Tout nouvel écran se vérifie à ces tailles-là, en plus du PC (1280 × 760) et du téléphone (390 × 780).

## Le début de la partie

Le ranch ouvre **vide** : ni animaux, ni arbres, ni visiteurs. Tout se débloque avec la réputation (voir « Les dix niveaux »).

**Rien n'est offert au joueur** : ce qui se pose au ranch ou dans la maison s'achète ou se gagne, et c'est lui qui le met en place. Ne font exception que les cadeaux qu'il a lui-même demandés : la balle de l'enfant d'à côté, les rares cadeaux des familles, le prisme du niveau 10, la une encadrée de la Gazette et les petits bonus des secrets (voir « Les gens d'ici »). Toute nouvelle idée passe par la boutique de la fête foraine, une machine ou un exploit.

**L'histoire** (écrite par le joueur, jouée à l'ouverture dans le vrai ranch, comme un petit film **sans une parole** : tout se lit dans les gestes, dans plusieurs coins du ranch (portail, auberge, pré, mare, ponton) ; chaque animal part au portail avec sa famille, **Nuance, l'animal de cœur du grand-père, ne le quitte jamais**, et le film finit sur leur départ, puis le titre sur fond noir ; vient alors **la lettre de papi** (`src/ui/letter.ts`), qui explique la situation, avec une photo des beaux jours (`scripts/capture-letter.mjs`), à relire depuis les Réglages) : plus personne ne venait au ranch, car le grand-père n'arrivait plus à s'en occuper seul ; il peinait déjà à s'occuper de lui, dans son coin reculé. Une fois parti à la retraite, le joueur reprend le ranch et réalise son rêve : rendre heureux humains et animaux, en choisissant une famille adaptée à chaque animal rencontré.

Un **tutoriel** l'emmène aussitôt en forêt, où Soufflin, un lièvre aux oreilles de pissenlit, lui propose la **cueillette de baies**. Une fois amis, ils rentrent ensemble au ranch, et un message indique la suite : les voyageurs. On peut le passer ; il est reproposé tant qu'on n'a rencontré personne.

### La trame

**Une vieille auberge abandonnée, que l'on remet debout, puis tout ce qu'il y a autour, avec de plus en plus de monde.** Choisi par le joueur.

1. **Papi s'en va**, et les saisons passent sur plusieurs années (`src/story/asleep.ts`) : l'herbe gagne, la lanterne s'éteint, la clôture casse, le hameau se vide, un arbre barre la route, la mare se couvre, un orage troue le toit. Le joueur trouve l'auberge exactement comme le film la laisse.
2. **L'auberge se répare vite**, dès le niveau 1 : trois étapes rapprochées, à **2, 3 et 5 animaux** accueillis. Ensuite, on l'améliore ; elle n'est plus en travaux.
3. **La vie revient autour**, et **tout est fini avant le niveau 3** (`src/story/grounds.ts`) : trois chantiers doubles pendant le niveau 2, la route et la clôture, le chemin et le hameau, la mare et le jardin. Un chantier de plus = des gens de plus pour aider : l'enfant d'à côté, le facteur, puis une, deux et trois familles que l'on a comblées.
4. **Le ranch se remplit** : les promeneurs et les animaux sauvages passent dès que la route est rouverte, le marchand arrive avec le hameau, et l'auberge prend un, puis deux, puis trois animaux en pension.
5. **La fête des retrouvailles**, au niveau 10 : papi revient.

**C'est le joueur qui lance les travaux.** Dès qu'un chantier est possible, un « ! » sautille sur l'auberge, la vue glisse une fois jusqu'à elle et une phrase le dit ; la toute première fois, une page l'explique. On touche l'auberge, ou ce qui est à réparer : une fenêtre montre ce qui est prévu et demande « Commencer les travaux ? » (`src/ui/works.ts`). « Plus tard » laisse le « ! » en place, et rien ne presse. Un accord donné interrompt une simple visite sans rien en perdre, mais attend qu'une famille venue chercher son animal soit repartie (`awaitsWorks`, `agreeToWorks`).

Les lettres de papi racontent ces chantiers après coup, du niveau 2 au niveau 7.

**Mises de côté** (le joueur n'en a pas voulu) : le vieux registre aux pages arrachées, la clairière oubliée depuis une nuit étrange, l'animal qui attend quelqu'un, refaire la photo « Nos beaux jours ».

## Une journée au ranch

**Une journée dure 20 minutes réelles** (`clock.dayLengthSeconds`), **une saison 7 jours** (`sky.json`), soit un peu plus de deux heures : le facteur passe assez souvent, la nuit ne dure que 7 minutes. L'horloge n'avance que dans le jeu, y compris pendant les sorties et les mini-jeux. Une partie commence à 9 h ; une longue absence se finit au matin.

**Trois petites choses par jour, au plus** : une le matin, une à la mi-journée, une le soir (`src/days/agenda.ts`). Jamais deux à la fois, au moins une minute et demie de calme entre deux, et rien pendant une fenêtre, une sortie, un tutoriel ou une fête de niveau (`src/ui/happenings.ts`). Un « ! » suffit à les signaler : pas de liste de quêtes, et rien à perdre si l'on n'est pas là. Une nouveauté = un fichier dans `src/days/`, ajouté à `HAPPENINGS`. Les scènes et les petites choses se jouent **sans une parole**, comme le film.

| Quand | Quoi | État |
| --- | --- | --- |
| Matin | **Le facteur et Escale**, son pélican : ils passent le portail et déposent la lettre du jour, s'il y en a une | **fait** |
| Mi-journée | **L'enfant d'à côté** : sa balle passe par-dessus la clôture, on la lui renvoie ; il revient tous les trois jours au plus tôt. Sans réponse, un animal la lui rapporte | **fait** |
| Mi-journée | **Les clients de l'auberge**, tous les deux jours au plus tôt, dès la chambre d'amis réparée : un voyageur nous laisse son animal jusqu'au lendemain ; ils arrivent à deux une fois la route rouverte, à trois au niveau 5 | **fait** |
| Mi-journée | **La photographe du journal**, tous les trois jours au plus tôt, une fois l'auberge finie : elle voudrait une photo du ranch | **fait** |
| Mi-journée | **Une famille repasse** avec l'animal qu'on lui a confié, tous les trois jours au plus tôt : il vient s'amuser avec les nôtres | **fait** |
| Mi-journée | **Une famille hésite** entre trois animaux, tous les quatre jours au plus tôt : elle demande à les voir avant de choisir | **fait** |
| Mi-journée | **L'enfant d'à côté se décide**, une seule fois, à partir du niveau 7 : il voudrait un animal à lui | **fait** |
| Mi-journée | **Le rendez-vous de la saison**, une fois par saison, à partir de son troisième jour : la pluie de pétales, le grand tas de feuilles, le lapin de neige | **fait** |
| Soir | **Les inséparables**, tous les cinq jours au plus tôt : deux animaux du ranch ne se quittent plus | **fait** |
| Soir | **Le client va dormir** : vers 21 h, il monte les marches et la porte de l'auberge s'ouvre pour lui | **fait** |
| Le lendemain matin | Il ressort au lever du jour, puis **le voyageur revient** le chercher à partir de 9 h, et paie | **fait** |
| Soir | **La nuit des lucioles**, le rendez-vous de l'été | **fait** |
| Soir | **Les petits soucis**, les autres jours : un seau sur la tête, un ballon dans l'arbre, une dispute, un mauvais rêve, un étourdi sur le toit | **fait** |
| Soir | **La fête des retrouvailles**, une seule fois, au niveau 10 : papi et Nuance reviennent | **fait** |

**Les clients de l'auberge** (`src/days/boarder.ts`, `src/world/guests.ts`, `rooms` dans `src/game.ts`) : ceux qui arrivent ensemble se suivent à la file, chacun pose son bagage, et l'on revient les chercher ensemble ; leurs envies viennent l'une après l'autre, jamais deux fois la même en même temps. Pendant son séjour, l'animal a **cinq envies** (`FANCIES`), réparties sur la journée : manger, jouer, une caresse, un copain, un coin précis du ranch. Une bulle les montre, et au bout de 45 secondes sans nous il sautille d'impatience. **Au début, il compte sur nous pour tout ; plus le ranch a de jeux, moins il a besoin de nous** (`soloShare`) : une envie comblée tout seul pour un ou deux jeux différents, deux pour trois ou quatre, jusqu'à quatre sur cinq à partir de sept jeux. La première est toujours pour nous, sauf si on le laisse attendre. Ce qu'il fait seul rapporte autant. La nuit, il dort à l'intérieur (`guestSleeps`, `guestWakes` : une suite du séjour, qui ne prend la place de rien d'autre), et on ne vient le chercher que **le lendemain**. Pour revoir la scène, les heures filent sous nos yeux, horloge comprise (`clock.shown`). Le voyageur paie le séjour, et chaque envie comblée ajoute des pièces. Le prix par animal est doux, puisqu'ils viennent à plusieurs : un séjour rapporte en tout une quarantaine de pièces au début, environ 300 au niveau 10. Il ne compte ni dans les places du ranch, ni dans les amis du Bestiaire. Deux envies comblées donnent un point de réputation (trois au plus par séjour), qui s'envole avec les pièces ; un niveau gagné ainsi se fête une fois les voyageurs repartis.

**Les petits soucis** (`src/days/worries/`) se règlent en dix secondes, d'une caresse ou en portant l'animal. La première fois, la caméra montre l'endroit et une phrase dit quoi faire ; ensuite, le « ! » suffit. Si personne ne vient, tout s'arrange seul au bout d'une minute et demie. Le même ne revient pas avant trois jours.

**La photographe et son journal** (`src/days/press/`, `src/centre/gazette.ts`) : sa bulle montre la photo qu'elle voudrait (un animal juste après une caresse, un autre sur un jeu ou à la gamelle, trois copains ensemble, une partie de balle). Un cadre doré dit quand c'est le moment, le bouton Photo fait le reste. Elle paie 40 pièces, plus 15 par niveau. Le lendemain, le facteur apporte **La Gazette de la Clairière** : la photo du joueur à la une, un article, deux nouvelles brèves, et la une encadrée pour le mur de la maison. Personne n'a pris de photo ? Au bout de deux minutes et demie, elle prend la sienne, et le journal paraît quand même. On garde les douze derniers numéros.

**Les quatre amis de papi** (`src/days/friends/`) : en promenade, une fois par lieu, on tombe sur un vieil ami de papi et sa famille : **Lazuli** la loutre en forêt (niveau 2 du lieu), **Ploc** la grenouille à la plage, **Nimbo** le yak des nuages à la fête foraine, **Grenat** le rouge-gorge à la montagne, par beau temps et de jour. On leur donne un coup de main (rattraper des baies, planter un parasol, relancer un manège, retrouver un chapeau), ils prennent la pose, et la photo part chez papi. Il répond le lendemain et raconte un vieil objet de l'auberge (livre d'or, lampe-tempête, poste de radio, tableau des clés), vendu le jour où il a fermé : on peut dès lors le racheter à la boutique de la fête, étagère « Souvenirs de l'auberge » (`after` dans `fair.json`). Les quatre photos s'accrochent chez lui, visibles dans ses lettres.

**Les familles qui repassent** (`src/days/family.ts`) : leur animal marche devant, reconnaît le ranch, file retrouver les nôtres, puis essaie tous les jeux ; sa famille le suit des yeux. Au bout de deux petites minutes, elle l'appelle et ils repartent ensemble. Un animal du ranch posé près de lui papote et gagne un peu de bonheur. On revoit d'abord ceux que l'on n'a pas vus depuis le plus longtemps, jamais moins de deux jours après l'adoption. Rien d'autre à y gagner, ni pièces ni réputation.

**Des adoptions différentes** (`src/days/adoptions/`) :

- **La famille qui hésite** vient pour une demande du tableau et s'arrête devant trois animaux à qui elle plairait. On les touche pour les présenter : chacun s'avance, et ses étoiles disent s'il lui plaît un peu, beaucoup, ou si c'est le coup de foudre. On confie celui que l'on veut, un autre encore, ou aucun : la demande reste alors au tableau.
- **Les inséparables** : ils se suivent partout. La famille de l'un adopte l'autre aussi, avec un don et de la réputation pour chacun, et la même lettre donne des nouvelles des deux. Un seul duo naît ainsi à la fois, mais ceux que l'on ramène de promenade restent liés aussi ; rien n'oblige à les séparer du ranch.
- **Il se cache** le jour du départ (`src/world/hideout.ts`) : après quatre adoptions, une fois sur cinq environ, jamais deux fois en trois jours. Sa famille cherche, une herbe ou un buisson remue, on le touche. Sans nous, il sort tout seul.
- **L'enfant d'à côté** ose enfin demander un animal mignon. Sa demande attend au tableau aussi longtemps qu'il le faut ; il écrit ensuite ses propres lettres, et revient jouer à la balle avec son ami.

**Les rendez-vous de saison** (`src/days/seasons/`) : tout le ranch s'amuse ensemble, et ce qui en reste ne s'en va qu'avec la saison. On les lance d'un geste ; si personne n'y touche, les animaux (ou le vent) s'en chargent au bout d'un moment.

| Saison | Ce que l'on fait | Ce qui en reste |
| --- | --- | --- |
| Printemps | On secoue un cerisier, les animaux courent après les pétales, puis le vent les emporte dans sa ronde | Un tapis de pétales |
| Été | Deux Loupiote, des lucioles, mènent les autres au-dessus de la mare ; on rattrape celles qui se sont perdues, et leur dessin s'anime | Rien : c'est une nuit |
| Automne | On pousse les petits tas de feuilles jusqu'au grand, puis chacun plonge dedans | Le grand tas |
| Hiver | L'enfant d'à côté apporte une écharpe, on roule deux boules de neige | Un lapin de neige au milieu du ranch |

**La fête des retrouvailles** (`src/story/feast.ts`, `src/story/fireworks.ts`), le grand moment du niveau 10. Elle se joue un soir, entre 18 h 30 et 22 h 30, une fois lue la dernière lettre de papi et ses **quatre amis** retrouvés (`isFeastDue`, `src/game.ts`). S'il en manque, une lettre dit lesquels et où les chercher. Deux scènes sans paroles : tout le monde arrive et met la table, une place reste vide, puis papi et Nuance passent le portail et la photographe prend la photo ; ensuite on danse autour du feu, sous un feu d'artifice qui finit par un cœur. Les animaux du joueur y sont, ainsi que celui de l'enfant d'à côté. Le ranch se réveille le **lendemain matin** ; le facteur apporte la lettre de papi, avec **la vraie photo de la soirée**, à garder encadrée dans la maison (`photo` dans la sauvegarde). On ne voit jamais papi repartir.

**L'aire de jeux** (`scripts/decors/playground.mjs`, `src/ai/leisure.ts`) : le joueur la compose lui-même. Douze jeux se vendent à la boutique de la fête, étagère « Aire de jeux », de 25 à 90 festidollars : tas de paille, baquet, bac à sable, balançoires, toboggans, piscines, bassin de balles, trampoline. Il les pose où il veut avec « Décorer » ; les animaux y vont tout seuls, ou on les y pose. Le ranch vit très bien sans : un client a alors envie de la gamelle, de voir la lanterne, de sentir les fleurs (sauf l'hiver), d'un copain, de la balle ou d'une caresse. Les quatre jeux que donnait autrefois la chambre d'amis sont repris une fois pour toutes aux parties d'avant (`takeBack`, `src/save/saveFile.ts`).

**L'auberge se répare** (`renovation` dans `ranch_config.json`) selon le nombre d'animaux accueillis en tout, ceux que l'on a confiés compris. À chaque étape, une fois l'accord du joueur donné, les animaux du ranch se mettent au travail (`src/story/works.ts`), puis un **souvenir de papi** se rejoue au même endroit (`src/story/memories.ts`), et une page dit ce qui change.

| Animaux accueillis | L'auberge | Ce qui s'ouvre | Le souvenir |
| --- | --- | --- | --- |
| 0 | Volets cloués, toit crevé, herbes hautes, boîte aux lettres par terre | | |
| 2 | Les planches : la porte rouvre, une bâche sur le toit | La boîte aux lettres et le facteur | Un soir de pluie |
| 3 | Le toit : tuiles neuves, fenêtres allumées | La chambre d'amis et ses clients | Un soir autour du feu |
| 5 | La fête : peinture, fleurs et lampions | L'auberge est finie | La photo |

**Autour de l'auberge** (`renovation.grounds`) : trois chantiers doubles, une fois l'auberge finie. Chacun attend autant de points de réputation (`points`) ; les étapes qui ont les mêmes se jouent à la suite, et leurs pages s'ouvrent ensemble. Ce qui est à l'abandon se dit dans `worn` (un objet neuf et sa version abîmée), ce qui n'est pas encore là dans `absent`.

| Réputation | Le chantier | Ce qui change |
| --- | --- | --- |
| 10 points, soit le niveau 2 | L'arbre tombé devient des planches, et les planches un pont | Les promeneurs et les animaux sauvages passent sur la route ; deux clients à la fois |
| 10 points | La clôture et le portail | |
| 20 points | Le chemin et ses lanternes | |
| 20 points | Le hameau : la chaumière, la tour, l'étal du marchand | Le marchand s'installe ; les deux maisons sont comme neuves, mais vides |
| 30 points | La mare et son ponton | |
| 30 points | Le jardin | Tout est réparé |

**Les maisons du hameau** : l'enfant d'à côté habite la sienne. La chaumière et la tour restent **inoccupées pour le moment**, volets clos, un écriteau avec une clé devant la porte ; les toucher le dit. Deux histoires du carnet les rouvrent (« Les gens d'ici », plus bas) : la lavandière s'installe dans la chaumière, le lecteur dans la tour. Jusque-là, `renovation.empty` montre leur version vide à la place de `hamlet_thatch` et `hamlet_tower`, que l'on voit dans le film du début, au temps de papi ; `vacant` (`src/secrets/keepsakes.ts`) les en retire le moment venu, et la maison se rallume, avec sa cheminée et qui y vit (`RESIDENTS`, `src/days/passersby.ts`).

**Devant le ranch** (`src/days/passersby.ts`) : une rivière, un pont, une route et un hameau, où la vie passe sans rien demander au joueur. Toutes les visites arrivent par là. Le marchand tient son étal de 8 h 30 à 18 h avec Pépite, son hamster doré, et l'on arrose le potager chez l'enfant d'à côté. Le linge et la lavandière reviennent avec la chaumière habitée. L'arrêt de la carriole n'a pas été retenu.

**La balle** ne s'obtient plus au niveau 2 : l'enfant d'à côté la gagne au chamboule-tout de la **fête foraine** et l'offre à l'un de nos animaux, à notre première visite (`src/story/wonBall.ts`). C'est la seule façon de l'avoir : une partie d'avant, qui l'avait déjà, la rend et la reçoit de lui à sa prochaine visite. Les travaux que ses animaux ont déjà mérités, eux, sont faits.

Toutes les scènes se revoient dans les Réglages, « Revoir une scène ».

**Mis de côté** (le joueur n'est pas emballé) : les rencontres pendant les sorties. **Si on en a envie plus tard** : que la fête revienne chaque année, et des empreintes dans la neige du ranch.

## Les gens d'ici

Demandé par le joueur : que chaque personnage **serve à quelque chose** et cache **des bouts d'histoire**, qu'aucun ne soit là pour faire nombre, et des **petits secrets partout**, avec de petits bonus. De nouveaux personnages sont permis, s'ils servent.

**Le principe.** Le joueur est quelqu'un que l'on ne voit pas : il **observe**. On touche quelqu'un, il s'arrête, se tourne vers nous et réagit ; parfois on remarque un détail, et une phrase s'écrit dans **le carnet**. C'est toujours une observation, jamais une réplique : personne ne parle. Pas d'événement de plus dans la journée, pas de fenêtre qui s'ouvre toute seule : un petit papier glisse en haut de l'écran et repart. Chacun a trois ou quatre bouts d'histoire ; le dernier se joue dans une petite scène, change quelque chose pour de bon, et l'on apprend enfin **son prénom**.

**Se repérer** : une bulle « … » au-dessus de quelqu'un veut dire qu'il y a quelque chose à remarquer. Dans le carnet, ce qui manque est une **devinette**. Pour être aidé davantage, deux sources disent **où et quand** : la Gazette, dans l'encart « La piste du jour » de chaque numéro (gratuit), et le marchand, qui vend une **rumeur** par jour. Toutes deux parlent d'abord de ceux que l'on connaît déjà.

**Le carnet** (`src/secrets/`, `src/ui/notebook.ts`) a deux parties : « Les gens d'ici », une page par personnage, et « Petits secrets », lieu par lieu. Il retient tout dans `agenda.seen`, sous `note:<nom>`. Un secret de plus = une ligne dans `src/secrets/folk.ts` (quelqu'un) ou `src/secrets/nooks.ts` (un lieu), et sa petite scène dans `ranch.ts`, `road.ts`, `hamlet.ts`, `home.ts` ou `places/<lieu>.ts` ; puis `node scripts/list-secrets.mjs` remet à jour la liste complète, **[docs/SECRETS.md](SECRETS.md)** (tout y est dévoilé). Aucune remarque ne doit devenir introuvable : ce qui dépend d'une maison vide, d'une lettre ou d'un jour a toujours une autre occasion. Un secret répond au doigt à tout moment : la scène attend sans arrêt qu'on le touche, et ce qu'il fait tout seul se joue à côté (`stage.aside`). Ce qui lui ressemble répond aussi, d'une petite réaction à lui (`lookalikes`) : on sait alors que ce n'est pas là.

| Qui | À quoi il sert | Son histoire |
| --- | --- | --- |
| **Le facteur** et Escale | Il porte nos **cartes** : la famille à qui l'on écrit repasse le lendemain avec son animal (un timbre, 5 pièces) | Il apporte les lettres de tout le monde et n'en reçoit jamais. On lui écrit |
| **Le marchand** | **La trouvaille du jour** (un objet de la fête, en pièces du ranch) et **la rumeur** (10 pièces) | Il a dormi à l'auberge un soir d'orage sans pouvoir payer, et il est reparti avec la clé de la chambre du fond, celle qui manque dans la lettre du tableau des clés |
| **Pépite** | **Pile ou face**, une fois par jour, 10 pièces | Sa pièce a deux têtes de hamster, mais c'est nous qui choisissons. Et quelqu'un de masqué passe parfois en ballon |
| **La mamie d'à côté** | On arrose **le potager** une fois par jour ; au troisième arrosage, une caisse de courgettes, et tout le ranch est un peu plus heureux | Le sel que papi allait emprunter n'a jamais servi à rien : il y en a onze paquets à l'auberge |
| **L'enfant d'à côté** | **L'Oberge**, sa boîte à chaussures : on allume sa lanterne le soir, un tout petit animal y dort, et laisse une pièce ou deux | Elle grandit comme la nôtre, en trois fois, jusqu'à l'écriteau « Ici ossi, on adopte. » |
| **La photographe** | Elle paie nos photos, et son journal donne **la piste du jour** | Elle n'est sur aucune photo. On la prend, pour une fois |
| **Le rédacteur en chef** | Une prime à chaque déguisement trouvé | C'est Méli-Mélo, un ornithorynque qui a pris un peu de tout. Il se cache dans chaque lieu, en objet, avec toujours le même bec (3 festidollars chacun). Reconnu sept fois, il avoue dans la Gazette, à la place de la piste du jour (10 festidollars et 40 pièces) |
| **Lucette** | Chacun de ses quatre as offre **une partie à la fête foraine** | Nuance les lui a volés, et les glisse dans les lettres de papi des niveaux 2, 4, 6 et 7. Voilà pourquoi, dans celle du niveau 8, elle gagne sans tricher |
| **Papi et Nuance** | Ses lettres, ses conseils | Les trois trésors que Nuance a enterrés au ranch |
| **La marcheuse** | Elle dit **où se trouve un animal rare en ce moment** (c'est toujours vrai) | Elle fait le tour du monde à pied : elle part par la gauche et revient par la droite |
| **Le lecteur** | **La page du jour** : où vit ce que cherche une famille du tableau | Il manque la dernière page de son livre, accrochée à la girouette de la tour. On la lui rend, il lève les yeux, et il **s'installe dans la tour** |
| **La lavandière** | **Des draps propres** : les clients de l'auberge paient mieux | Elle est partie quand l'auberge n'a plus eu de draps à laver. Quand les clients reviennent, elle aussi : elle **rallume la chaumière** |
| **La dame à la canne** | **La danse** : une fois par semaine, tout le ranch danse et devient plus heureux | Elle venait danser ici tous les samedis, sur la chanson du poste de radio |
| **Le vieux capitaine** | **La lampe-tempête** allumée le soir fait venir un client le lendemain | Une nuit de gros temps, il a pris l'auberge pour un phare |

**Un habitant par lieu**, avec un **coup de main** à donner : chaque jour, l'un d'eux (un seul, parmi les lieux ouverts) a besoin de nous. Un « ! » le dit sur la carte d'« Explorer ». On joue un mini-jeu du lieu avec **son** animal, il paie 15, 25 ou 40 pièces selon la médaille, et son histoire avance (rien avant le troisième jour, ni pendant le tuto). Une fois l'histoire finie, il nous rend un service à lui (`src/secrets/favours.ts`). Une page de découverte explique le tout à la première demande.

| Lieu | Qui, et son animal | Coup de main | Son histoire | Son service |
| --- | --- | --- | --- | --- |
| Forêt | La garde forestière, et Rallonge le teckel | Baie perchée | Elle compte les arbres, et il y en a toujours un de trop : Ramure, un scarabée à bois de cerf | Autant de fois que l'on veut : Rallonge file jusqu'à un animal que l'on n'a jamais rencontré (ou, à défaut, au plus rare), et le garde là le temps d'arriver |
| Plage | Le maître-nageur, et Bouée le caneton | Pêche | Il surveille la mer depuis vingt ans sans jamais y avoir mis un pied | Autant de fois que l'on veut : un coup de sifflet, et ceux qui nagent au loin reviennent au bord |
| Fête foraine | Le forain, et Bambou le panda | (le stand du jour) | Il fait tourner la grande roue, et n'est jamais monté dessus | Dès le début : le **stand du jour**, marqué d'une étoile. Trois parties par jour y sont payées double |
| Montagne | Le berger, et Refuge le saint-bernard | Troupeau | Son treizième mouton est un nuage, et il ne veut pas qu'on le lui dise | Autant de fois que l'on veut : un air de flûte rassemble ceux des alentours |
| Grotte | Le mineur, et Boussole la taupe | Wagonnet | Il cherche la sortie depuis mardi, en suivant ses propres flèches | Une géode par jour, 8 à 14 pièces dedans |
| Neige | La cuisinière, et Baron le morse | Glissade | La soupe de papi était la sienne : c'était la cuisinière de l'auberge | Un chocolat chaud par jour : la prochaine partie difficile l'est un cran de moins |
| Volcan | Le forgeron, et Enclume le rhinocéros | Casse-briques | Il a forgé toutes les clés de l'auberge | Un porte-bonheur par jour : la prochaine partie perdue avec un animal sauvage compte quand même |

**Les deux maisons vides** du hameau restent « inoccupées pour le moment » tant que ces histoires ne sont pas finies. Le lecteur, puis la lavandière, les rouvrent : volets, lumière et cheminée.

**Les bonus restent petits**, exception demandée par le joueur à « rien n'est offert » : 10 à 20 pièces pour un secret, 40 à 60 pour une histoire finie, quelques pièces pour ce qui revient chaque jour. En tout, 2 015 pièces et 55 festidollars pour tout le carnet, sur une partie qui en compte 116 000.

### Les petits secrets

Rien ne les annonce : on les devine, on les croise, on les touche. Une chose cachée brille à peine, de temps en temps. La plupart restent là une fois trouvés, juste pour le plaisir. **La liste complète, avec l'endroit et le bonus de chacun : [docs/SECRETS.md](SECRETS.md).**

| Où | Combien | Dans l'esprit de |
| --- | --- | --- |
| Au ranch | 8 | Un trèfle par jour, l'étoile filante, une chouette sur le toit, la ronde de minuit, et une vieille formule au clavier |
| Au hameau et sur la route | 4 | Un petit locataire dans la tour, l'abreuvoir qui remue, une flèche de trop |
| À la maison | 3 | L'ordinateur qui se sert tout seul de sa souris, une peluche de trop |
| Les sept lieux | 31 | De trois à cinq par lieu, ouverts niveau par niveau ; dans les six lieux à champion, celui-ci a aussi sa petite habitude de la nuit |

Un secret d'un quartier pas encore ouvert ne se devine pas : sa devinette n'apparaît qu'avec le quartier. Les bonus : 6 à 20 pièces, 2 ou 3 festidollars à la fête, et parfois tout le ranch un peu plus heureux.

## Le ciel

**Saisons** (sept jours du ranch chacune) : les mêmes au ranch et dans les biomes. **Météo** (pluie, orage, vent, neige, brume) : seulement en promenade ; au ranch, il fait toujours beau (`isCalm`, `src/world/sky.ts`). Chaque animal a son temps et sa saison préférés : elle se montre alors plus souvent en promenade, sans que les rares deviennent plus courantes. Sous la pluie, les baies poussent deux fois plus vite.

L'outil Photo range les clichés dans un **album**, gardé par le navigateur (100 au plus). Rien ne se télécharge sans qu'on le demande.

## Devenir amis

| Rareté | Mini-jeux à gagner | Difficulté |
| --- | --- | --- |
| Courant | 1 | 1 |
| Peu courant | 2 | 2 puis 3 |
| Rare | 3 | 3, 4 puis 5 |

Le bronze suffit. L'or rapporte quelques pièces. Une défaite rapproche quand même un peu.

**La forêt garde ses habitants** : on retrouve les mêmes animaux à chaque visite, même après avoir quitté le jeu. Seul le temps réel les renouvelle : chacun reste **de 20 à 30 minutes**, que l'on soit là ou non, puis un autre prend sa place en une vingtaine de secondes ; après une heure, tous sont nouveaux. Celui que l'on découvre en arrivant reste au moins 5 minutes, et ressortir puis revenir ne relance pas ce délai. Jouer avec lui garantit aussi 5 minutes de plus ; ensuite il part comme les autres, même si l'amitié était commencée. Personne ne disparaît sous les yeux du joueur. Ceux de la nuit rentrent au matin. On trouve **15 à 20 animaux** en arrivant (deux fois plus qu'au début du projet, pour que la carte vive) ; tant que l'on reste, d'autres s'ajoutent peu à peu, jusqu'à **26**. Raretés : **80 % de courants, 17 % de peu courants, 3 % de rares**, de jour comme de nuit et par tous les temps. Réglages dans `src/outing/outing.ts`.

**Deux inséparables dans la nature** (fait) : dès le niveau 2, il y a presque toujours au moins une paire quelque part (`PAIR_ODDS`, `ensurePair` dans `src/outing/outing.ts`). Ils se promènent côte à côte, et un cœur s'envole entre eux. Même rareté, mêmes heures, même terrain. On les aborde ensemble, ils proposent un **jeu en duo**, et une victoire compte pour les deux : ils rejoignent le ranch d'un coup, liés pour toujours. Il faut deux places libres. À la fête foraine, personne ne se présente en duo.

| Jeu en duo | Où | Ce qui change à deux |
| --- | --- | --- |
| Cache-cache | Forêt | Deux cercles, deux pistes ; il faut attraper l'un et l'autre pour gagner, deux fois chacun pour l'or |
| Trésor | Plage | L'un part du trou, l'autre d'ailleurs : on creuse là où leurs pistes se croisent. Deux coups de pelle en moins |
| Pont de corde | Montagne | Encordés l'un derrière l'autre : on reste du bon côté jusqu'à ce que le second soit passé |
| Écho des cristaux | Grotte | Chacun son estrade et son onde (blanche, dorée), qui se croisent |
| Boules de neige | Neige | Un fort chacun ; toucher à gauche ou à droite choisit qui lance, pendant que l'autre se baisse |
| Casse-briques | Volcan | Deux petits boucliers en miroir, et chacun sa boule ; plus de basalte et moins de temps |
| La balle | Partout | Chacun sa moitié du terrain, et des passes avant de tirer |

Les autres jeux restent à un seul animal : la poursuite, le surf, la pêche, la glissade… n'ont de place que pour un, et tous les lieux ont déjà deux jeux en duo. Médailles vérifiées avec des robots : aussi accessibles à deux que seul.

**Qui vit où** : les 175 animaux sont tous à rencontrer, chacun dans **un seul lieu** et à un seul niveau : forêt 30, et 29 à la plage, à la montagne, dans la grotte, à la neige et au volcan. Listes dans `biome_*.json` ; la rareté est celle de `creatures.json`.

| | Communs | Peu communs | Rares | Aux niveaux 1, 2, 3 |
| --- | --- | --- | --- | --- |
| Forêt | 13 | 11 | 6 | 16, puis 24, puis 30 |
| Plage | 6 | 12 | 11 | 14, 21, 29 |
| Montagne | 6 | 10 | 13 | 13, 22, 29 |
| Grotte | 11 | 8 | 10 | 13, 23, 29 |
| Neige | 5 | 11 | 13 | 12, 20, 29 |
| Volcan | 9 | 11 | 9 | 13, 22, 29 |

Comme huit animaux croisés sur dix sont communs, la plage, la montagne et la neige montrent souvent les mêmes : leurs communs sont donc tous là dès le niveau 1, et deux du même nom évitent de se suivre (`REPEAT`, `src/outing/outing.ts`). **À décider avec le joueur** : passer là-bas quelques « peu communs » en « communs ».

**La rareté saute aux yeux** : la fiche d'un animal sauvage s'ouvre sur un écriteau sculpté (trèfle : commun ; saphir : peu commun ; étoile d'or : rare), sans pourcentage, et son portrait est dans un cadre de la même couleur (`src/ui/rarity.ts`, `scripts/decors/rarity.mjs`).

**Il change parfois d'envie** : un animal qui demande plusieurs victoires (peu commun ou rare) a **30 % de chances**, après chaque partie, gagnée ou perdue, de proposer un autre jeu du lieu (`CHANGE_OF_MIND` dans `src/ui/playground.ts`). Il s'en souvient d'une visite à l'autre.

**Animaux bien connus** : le Bestiaire compte les amis sauvages de chaque nom. Après 5 amis du même nom, le joueur peut tendre **une baie** au lieu de jouer, quelle que soit sa rareté. Jouer reste possible, pour les médailles et les baies. Réglages : `FAMILIAR_AFTER` et `LURE_PRICE`.

Le **caractère** appartient à chaque animal, pas à son espèce. Il choisit le mini-jeu et compte pour l'adoption.

| Caractère | Mini-jeu prévu | Aujourd’hui |
| --- | --- | --- |
| Rapide | Poursuite | Poursuite |
| Joueur | Balle | Balle dès le niveau 2, poursuite avant |
| Fort | Bras de fer | Poursuite |
| Timide | Cache-cache | Cache-cache |
| Craintif | Approche | Cache-cache |
| Curieux | Trésor | Trésor dès le niveau 3, cache-cache avant |
| Malin | Mémoire | Cache-cache |
| Gourmand | Baie perchée | Baie perchée |
| Joyeux | Danse | Baie perchée |
| Inquiet | Coup de main | Baie perchée |

Avant la première partie de chaque mini-jeu, un **tutoriel en pages** donne le but, puis une règle à la fois, chacune avec son image prise pendant une vraie partie ; il se valide par « Compris ! ». On le retrouve ensuite d'un clic à chaque rencontre, avec « Comment jouer ? ». Tout nouveau mini-jeu doit avoir le sien (`scripts/capture-tutorials.mjs`).

- **Poursuite** : vue de dessus, trois couloirs. On évite les obstacles, on ramasse des baies pour l'élan (toujours seules, juste derrière un obstacle : jamais d'enchaînement ; à la souris, l'ami suit le pointeur librement), et l'on bondit sur le sauvage une fois tout près, dans son couloir, avant qu'il n'atteigne la forêt. Ce qu'il aime choisit le sentier (boue pour ceux qui nagent, rochers, sous-bois), son caractère sa ruse : le rapide s'essouffle, le joueur esquive deux fois, le fort fait dévaler des pierres : rondes, annoncées par un « ! », elles descendent un couloir du haut de l'écran en écrasant ce qui s'y trouve (tous les sauvages au palier difficile). L'ami compte aussi : sa Vitesse, son Saut (longueur du bond), et ceux qui volent passent au-dessus des flaques. Sans ami au ranch, le sauvage propose un autre jeu.
- **Cache-cache** : l'animal laisse des **traces** qui s'effacent peu à peu ; on les suit sur la carte du biome, une **flèche jaune** au bord de l'écran montre la suite, et un **cercle de craie** entoure le coin où il se cache : petit en facile, une fois et demie plus large en moyen, deux fois en difficile, et les traces s'arrêtent à son bord. Au bout de la piste, plusieurs cachettes possibles : un feuillage qui tremble ou un museau trahit la bonne, une cachette vide coûte 3 secondes. Débusqué, il **détale** vers une autre cachette, entouré d'un viseur (plus lentement la première fois, le temps de comprendre) ; il ne s'attrape qu'une fois lancé, court par à-coups, et accélère si on le rate de peu. À partir du niveau 3, il fait aussi un demi-tour en pleine course. Il passe derrière les arbres comme tout le monde : ceux qui le cachent deviennent translucides le temps de le laisser voir (`thinOut`, `renderer.ts`). Tout s'enchaîne sans nouvelle piste : on l'attrape en pleine course, ou on touche la cachette où on l'a vu entrer, et il repart. Après une prise, il file se cacher sans que l'on puisse le reprendre aussitôt. De 55 secondes (facile) à 35 (difficile) ; une prise donne le bronze, deux l'argent, trois l'or et la fin de la partie. Plus il est rare, plus les traces s'effacent vite, avec des bonds qui les coupent (niveau 2) et une fausse piste (niveau 3). Les arbres qui bordent la carte ne comptent pas.
- **Baie perchée** : les fruits mûrissent dans l'arbre, tremblent, puis se décrochent ; on glisse le panier dessous en évitant les pommes de pin. Les baies vont au panier du ranch. Au palier difficile, le vent les dévie, mais elles tombent toujours dans l'écran.
- **Jeu de balle** : l'animal frappe, un cercle se referme là où la balle arrive, et votre main la renvoie si l'on touche au bon moment. **30 échanges** à tenir, un coup parfait comptant double ; on a trois balles, et la médaille dépend de celles qui restent. L'allure monte avec la série et retombe après une balle perdue. Il varie ses coups : hautes, puis rapides (il prévient d'un bond), puis tournantes, et des feintes à partir de la difficulté 3. La tolérance se resserre avec la difficulté. Pas besoin d'ami au ranch. Réglages : `src/minigames/ball.ts`.

## Préparer et confier

Une seule jauge : le **bonheur** (les jeux, la balle, la compagnie des autres). Il ne baisse jamais. L'ancienne sociabilité l'a rejoint : la plus haute des deux a été gardée. La confiance ne concerne plus que les animaux sauvages, le temps de devenir amis.

**Chaque animal devient heureux à sa vitesse** : une valeur tirée une fois pour toutes, de ×0,5 à ×1,5 (`zest`, `drawZest` dans `src/centre/nature.ts`), multiplie tout ce qu'il gagne. La plupart sont autour de ×1, un sur cent environ est sous ×0,6 ou au-dessus de ×1,4. **Elle ne se montre jamais au joueur.** Le bonheur garde donc ses décimales ; à l'écran, il s'arrondit vers le bas.

Le bonheur est une affaire de longue haleine :

- **Il ne monte pas tout seul** : caresses (2 points, 4 fois par jour du jeu et par animal : `petsPerDay`), décorations et discussions le rendent un peu plus heureux, jusqu'à 40 seulement (`COSY` dans `src/centre/reputation.ts`). On peut caresser autant que l'on veut, mais les suivantes ne comptent pas. Au-delà, il faut jouer avec lui.
- **Il a une limite par niveau de réputation** : 50, 55, 60, 70, 80, 90, 95, puis 100 à partir du niveau 8 (`HAPPINESS_LIMITS` dans `src/centre/reputation.ts`).
- **Il monte de moins en moins vite** : un quart de moins à partir de 50, la moitié à partir de 70, un tiers à partir de 85 (`CONTENTMENT` dans `src/centre/reputation.ts`). De 15 à 90, il faut environ 34 parties à la médaille d'argent.

Une gamelle près de l'auberge donne la nourriture de base, sans rien rapporter : il n'y a pas de faim. Les nourritures spéciales sont un bonus de bonheur, limité par animal et par jour (3 au départ) ; l'outil Nourriture reste caché jusqu'à leur arrivée. Décorations et liens entre pensionnaires sont **absents au début** : ils s'obtiennent avec la réputation (`unlocks` dans `ranch_config.json`) ; la balle, à la fête foraine. Les cadeaux apportés par les pensionnaires sont **mis de côté** (`gifts.enabled`).

Le tableau accueille **trois familles au plus**. Il est plein au tout début ; ensuite, une famille arrive à la fois, en temps réel, même jeu fermé : environ toutes les 8 minutes au niveau 1, toutes les 4 au niveau 10 (`families` dans `ranch_config.json`). Confier un animal ou **décliner** une famille laisse sa place vide jusqu'à l'arrivée suivante, mais le tableau ne reste jamais vide longtemps : **s'il n'y a plus personne, la prochaine famille arrive en 30 secondes** (`EMPTY_WAIT` ; jamais une famille rare après un refus, pour qu'on n'en cherche pas une en déclinant en boucle). Personne ne se lasse d'attendre.

Une étoile par critère : l'envie (allure, lieu d'où il vient, animal précis), le caractère, le bonheur. Ce sont trois **préférences** : aucune n'est indispensable, mais il faut **au moins une étoile**, n'importe laquelle. Le reste ne change que la récompense.

**La visite** : la famille qui vient chercher son animal peut s'arrêter en voir un ou deux autres, mais repart toujours avec celui que l'on a choisi. Ses deux personnes marchent ensemble (`src/world/duo.ts`) : la plus proche du but ouvre la marche, l'autre garde son côté et attend plutôt que de reculer ou de lui passer à travers. **Papi est unique** : aucune famille ne lui ressemble (ni chapeau de paille, ni moustache blanche), et il ne vient jamais adopter.

**Chaque chose à sa place** : le panneau Adoptions ne montre que les familles et l'album. La maison et les terrains du ranch s'achètent sur la carte d'Explorer, en touchant leur emplacement. Tous les niveaux (et le second prisme, une fois en vente) s'ouvrent en touchant son propre niveau.

**L'envie** : le plus souvent une allure (« un animal mignon », grand, petit, costaud, à quatre pattes, ou une couleur) ou un lieu (« un animal de la forêt », seulement parmi ceux qui sont ouverts) ; un animal précis 8 fois sur 100, 2 seulement s'il est rare. Les allures sont le champ `traits` de `creatures.json`, choisi d'après le dessin de chacun.

**Le bonheur** : 40 au niveau 1, que les caresses suffisent à atteindre ; ensuite 90 % de la limite du moment, 80 au plus. La troisième étoile reste donc un effort à tous les niveaux.

**Les familles rares** (aisées et mécènes) ne viennent qu'aux niveaux 6 et 7, environ une fois sur dix. Elles veulent 90 ou 95 de bonheur, un animal précis presque une fois sur deux (8 fois sur 100 s'il est rare), et un mécène sur vingt rêve d'un **chromatique**. Une étiquette « Visite rare » les signale. Tout se règle dans `MEANS` (`src/centre/families.ts`). L'adoption est définitive.

### Boîte aux lettres

Elle se dresse au portail dès la première étape des travaux. Le **facteur** passe chaque matin et dépose **une lettre au plus** ; s'il n'a rien, il dit bonjour. Chaque famille écrit quatre lettres : le lendemain, puis 4 à 6, 10 à 14 et 20 à 28 jours du ranch après la précédente (`DELAYS` dans `src/centre/letters.ts`), avec une photo de l'animal dans le lieu que raconte le texte. **Papi** écrit à chaque nouveau niveau, de 2 à 10 : des nouvelles de lui et de Nuance, jamais une explication du jeu. Le facteur signe la toute première. Un « ! » sautille au-dessus de la boîte tant qu'il reste une lettre fermée. Elle en contient **8** : pleine, le facteur attend que l'on en ouvre une.

Une lettre contient parfois un cadeau : 4, 7 ou 12 % de chances selon les étoiles de l'adoption. Six fois sur dix, c'est un des huit meubles **introuvables ailleurs** (ranch : puits aux souhaits, nichoir, balancelle, charrette fleurie ; maison : fauteuil à oreilles, poney à bascule, horloge, courtepointe), sans doublon avant de les avoir tous ; sinon, 150 à 400 pièces. Tout se règle dans `mail` (`ranch_config.json`).

### Dons

| Famille | Chance au niveau 1 | Chance au niveau 10 | Don de base |
| --- | --- | --- | --- |
| Modeste | 60 % | 38 % | 60 à 120 |
| Moyenne | 40 % | 50 % | 120 à 220 |
| Aisée | jamais (dès le niveau 6) | 8 % | 400 à 700 |
| Mécène | jamais (dès le niveau 7) | 4 % | 900 à 1 500 |

Le don est multiplié par ½, 1 ou 8 selon les étoiles (`STAR_BONUS`, affiché sur la demande et au choix de l'animal), et par 1, 1,5 ou 3 selon la rareté. Un chromatique (1 chance sur 8192 au départ, voir les prismes) multiplie encore le don par 8, et la réputation par 10. Le portrait et le message laissent deviner la famille, jamais le montant. Une fois l'adieu fait, les pièces s'envolent en tournant vers le porte-monnaie, et des étoiles vers la réputation (`src/ui/rewards.ts`).

### Équilibre des pièces

Les pièces viennent d'abord des animaux que l'on ramène, que l'on soigne et que l'on confie ; les petites visites ne sont qu'un plus ; seuls les clients de l'auberge donnent aussi un peu de réputation. Mesuré sur des parties simulées :

- **Petites visites** (clients, photographe) : autour de 5 % des pièces au début, 12 % au plus à la fin, pour deux à trois minutes par journée de vingt. Un client n'est aisé qu'à partir du niveau 6, mécène à partir du niveau 7, comme les familles (`wealthsAt`, `src/centre/families.ts`).
- **Adoptions** : environ 1 260 pièces de l'heure au niveau 2, 2 800 au niveau 10 ; 116 000 à 128 000 pièces, et une cinquantaine d'heures, pour finir le niveau 10.
- **Dépenses** : 3 000 pour la maison, 80 000 pour ses niveaux, 22 500 pour les terrains, 50 000 pour le prisme, soit 155 500 : on ne peut pas tout avoir d'un coup, il faut choisir. Il en reste toujours un peu pour la fête.

### Prismes

Trois prismes, à obtenir dans n'importe quel ordre. Chacun double les chances de croiser un chromatique.

| Prisme | Comment l'obtenir | État |
| --- | --- | --- |
| Réputation | Niveau 10 (`unlocks.prism` dans `ranch_config.json`) | **fait** |
| Fête foraine | Le lot le plus difficile à gagner | avec la fête foraine |
| Le troisième | À acheter au centre, 50 000 pièces, au niveau 10 (`prism` dans `ranch_config.json`) | **fait** |

| Prismes | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Chromatique | 1/8192 | 1/4096 | 1/2048 | 1/1024 |

### Réputation

Une adoption vaut 1, 4 ou 24 points selon ses étoiles, ×2 pour un animal peu commun, ×4 pour un rare, et encore ×2 chez une famille aisée ou ×4 chez un mécène. Un chromatique multiplie ces points par 10 (`CHROMA_RENOWN`). La réputation ne baisse jamais, et **les adoptions en rapportent l'essentiel**, dès l'auberge. Un **client de l'auberge** en ajoute un point pour deux envies comblées (`praiseFor`, `src/world/guests.ts`), au moment où l'on vient le rechercher : de 7 à 14 % du total selon les niveaux, sans changer la durée du jeu (parties simulées). Le Bestiaire aura ses propres récompenses. Le dernier niveau demande une cinquantaine d'heures, que l'on confie vite ou que l'on soigne chaque adoption (parties simulées avec les vraies règles).

**L'équilibre voulu** : soigner ses adoptions va au moins aussi vite que les bâcler, et l'on gagne environ 100 000 à 150 000 pièces jusqu'au niveau 10, pour 105 500 pièces d'achats (maison et ses agrandissements, terrains du ranch). Ensuite, le prisme. À resimuler après tout changement des dons, des étoiles ou des prix.

Elle se voit partout : l'écriteau sous le nom du ranch montre le niveau et les points qui manquent, il fête chaque gain, et l'ouvrir déroule le chemin des dix niveaux.

## Les dix niveaux

**Sont en place : les trois niveaux de la forêt, de la plage et de la fête foraine, la maison, les agrandissements du ranch, la balle, la pelle, la cloche et les liens, le prisme** ; le reste sera ouvert ligne par ligne. Règle : **au moins un nouveau lieu, ou un lieu qui grandit, à chaque niveau**. « ✔ » : déjà programmé, à rouvrir.

**Monter d'un niveau** (fait) : à l'adoption, la barre se remplit jusqu'au bout ; après les au revoir, les étoiles s'envolent, puis une fenêtre fête le niveau (l'étoile surgit, avec la liste des nouveautés) et l'explique, **une page et une image par nouveauté**. On n'y parle pas des mini-jeux des animaux sauvages, qui ont leur propre tutoriel. Plusieurs niveaux d'un coup se fêtent l'un après l'autre. La famille passe le portail ensuite. On peut passer, et tout revoir en touchant son niveau. Textes : `src/ui/lessons.ts` ; fête : `src/ui/levelUp.ts` ; images : `scripts/capture-levels.mjs`. Une nouveauté de plus à un niveau = une page de plus.

**Découvrir** (fait) : tout ce qui arrive pour la première fois a sa page, une image prise dans le jeu et deux ou trois phrases : le premier dossier d'adoption, un animal plus rare, un chromatique, une envie, les premiers travaux, le courrier, la photo et l'album, la maison et l'ordinateur, une nouvelle saison, et chaque visite (balle perdue, souci, photographe, famille qui repasse ou qui hésite, amis de papi, inséparables, dernière partie de cache-cache, rêve de l'enfant, rendez-vous de saison). Le jeu s'arrête le temps de lire. Une page à la fois, jamais pendant un geste ou une scène ; ensuite, un simple mot en bas de l'écran suffit. Une ancienne partie ne réexplique pas ce qu'elle a déjà vécu. Tout se relit dans Réglages, « Relire un tutoriel ». Textes : `src/ui/discoveries.ts` ; images : `scripts/capture-discoveries.mjs`. Une chose de plus à découvrir = une page de plus (`DISCOVERIES`, `core/types.ts`).

| Niveau | Points | Lieux | Nouveautés | Mini-jeux |
| --- | --- | --- | --- | --- |
| 1 | 0 | **Forêt 1** | Auberge, 12 places | Poursuite, cache-cache, baie perchée (faits) |
| 2 | 10 | **Forêt 2** (faite) | Une lettre de papi, comme à chaque niveau (faite) | Liane, Balle (faites) |
| 3 | 40 | **Plage 1** (faite) | **Maison et ordinateur** (3 000 pièces, faits), 24 places (1 500, faites) | Trésor (fait) |
| 4 | 110 | **Fête foraine 1**, **plage 2** (faites) | Décorations et arbres ✔, la balle de l'enfant d'à côté (faite) | Six stands, Danse, Anneaux (faits) |
| 5 | 250 | **Montagne 1**, forêt 3 (faites) | Œufs dans la maison, liens et cloche (faits) | Liane en difficile (faite), Casse-rochers, Escalade, Pont de corde (faits) |
| 6 | 480 | **Grotte 1** (faite), plage 3 (faite), **fête foraine 2** (faite) | 40 places (6 000) (faites), visites surprises (encens) | Trois stands de plus, Anneaux en difficile (faits), Approche |
| 7 | 820 | **Neige 1** (faite), montagne 2 (faite) | Nourritures spéciales | Coup de main, Troupeau de moutons (fait) |
| 8 | 1 270 | **Volcan 1**, grotte 2 (faits), **fête foraine 3** (faite) | **Concours de beauté** | Deux stands de plus (faits), Mémoire |
| 9 | 1 830 | Neige 2, volcan 2, montagne 3 (faits) | **Les Jeux de la clairière**, 64 places (15 000, faites) | Glissade, Ring |
| 10 | 2 500 | Grotte 3, neige 3, volcan 3 (faits) | **Grandes quêtes**, prisme de la réputation (fait) | Une épreuve par quête |

À partir du niveau 6, les paliers sont longs : prévoir une petite récompense à mi-chemin (décoration exclusive, baies, papier à lettres).

**Carrure** : chaque animal est dessiné à sa taille, du cloporte au mammouth ; les mini-jeux où un géant ne tiendrait pas n'en invitent pas. `size`, dans `creatures.json`, permet encore de l'ajuster.

### Trois niveaux par lieu

| | La carte | Animaux en arrivant | Au plus | Animaux différents | Ce qui s'ajoute |
| --- | --- | --- | --- | --- | --- |
| **1** | La carte de départ | 15 à 20 | 26 | 12 à 16 | Un nouveau mini-jeu d'amitié |
| **2** | Un passage s'ouvre vers une nouvelle partie | 21 à 27 | 35 | 20 à 24 | L'**attraction** du lieu |
| **3** | Un dernier coin, plus secret | 26 à 32 | 42 | 29 ou 30 | De nouveaux rares, l'attraction en difficile |

Au niveau 3, le stand de l'attraction propose **Normal ou Difficile**, avec ses propres médailles et son propre record, et moitié plus de bonheur pour l'ami (`HARD` dans `src/minigames/minigame.ts`, `hard` et `hardMedalAt` dans la fiche du jeu).

Les raretés ne changent pas (80 / 17 / 3) : plus de monde fait simplement croiser plus de rares. Nombres à ajuster en jouant, dans le fichier du biome (`levels`). À la première visite d'un lieu qui vient de grandir, au moins quatre nouveaux venus sont déjà là.

| Lieu | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Forêt | Clairière et mare (fait) | Le grand arbre et ses lianes (fait) | Le bois ancien, dans la brume (fait) |
| Plage | Le sable et les rochers (fait) | Le ponton et les îlots (fait) | Le récif, à marée basse (fait) |
| Montagne | Les alpages (faits) | Le col et l'éboulis (faits) | Le sommet (fait) |
| Grotte | L'entrée | Le lac souterrain | La salle des cristaux |
| Neige | La sapinière et sa rivière gelée | La piste | La banquise |
| Volcan | La montagne de cendre | Les sources chaudes | Le cratère |
| Fête foraine (niveaux 4, 6 et 8) | La grande roue et le manège : 6 stands (fait) | L'allée des machines : 9 stands (fait) | L'allée des champions : 11 stands (fait) |

À la fête, on ne se lie d'amitié avec personne : les animaux que l'on y croise sont des promeneurs.

### Les mini-jeux

#### Des jeux propres à chaque lieu (forêt, plage et montagne faites)

Dans chaque fiche de lieu, `games` donne ses trois jeux et `extras` ses annexes ; `src/centre/nature.ts` dit lequel plaît à quel caractère. Cette répartition remplace, au fur et à mesure, les tableaux de caractères et d'attractions plus bas. Chaque lieu a **au moins trois jeux d'amitié qu'on ne trouve que chez lui**, plus des **jeux annexes** partagés entre plusieurs lieux.

| Lieu | Rapide, fort, malin | Timide, curieux, craintif | Gourmand, inquiet, joyeux | Annexes (proposition) |
| --- | --- | --- | --- | --- |
| Forêt | Poursuite (faite) | Cache-cache (fait) | Baie perchée (faite) | Balle, 1, 2, 3 soleil |
| Plage | Surf (fait) | Trésor (fait) | Pêche (faite) | Balle, Danse (faites) |
| Montagne | Casse-rochers (fait) | Escalade (faite) | Pont de corde (fait) | 1, 2, 3 soleil, Mémoire |
| Grotte | Wagonnet (fait) | Lampe (faite) | Écho des cristaux (fait) | 1, 2, 3 soleil, Danse |
| Neige | Glissade (faite) | Bataille de boules de neige (faite) | Patinage (fait) | Balle, Mémoire |
| Volcan | Bras de fer (fait) | Le sol est en lave (fait) | Casse-briques (fait) | Danse, Mémoire |

**Chaque lieu a maintenant ses trois jeux propres**, et la balle en plus partout. Casse-rochers, Escalade et Pont de corde restent à la montagne ; leurs parois, vallée et pont aux couleurs des autres lieux (`scripts/decors/dyed.mjs`) sont gardés.

**Glissade** (`slide.ts`, piste peinte point par point dans `slideScene.ts`) : une descente en luge contre la montre. Chaque porte franchie donne de l'élan, la poudreuse freine, un tremplin fait voler par-dessus les rochers. Moyen : glace vive et Pelote, des lagopèdes tout ronds, qui roulent en travers ; difficile : une avalanche le poursuit.

**Boules de neige** (`fight.ts`, clairière peinte dans `fightScene.ts`) : tenir pour se dresser et viser, relâcher pour lancer et se baisser ; tenir plus longtemps fait une grosse boule. Trois touches d'affilée, et chacune compte double. Moyen : des coureurs ; difficile : Congère, un bison blanc, pousse des boules géantes dans la tempête.

**Patinage** (`skate.ts`, lac peint dans `skateScene.ts`) : il glisse vers la souris ou le doigt et laisse une trace ; une trace refermée libère les baies prises dans la glace, et chacune vaut autant que la boucle en compte, jusqu'à quatre. Moyen : des patineurs coupent la trace ; difficile : la glace cède dans les boucles. Les trous d'eau sont cassés dans la glace même (`iceBreak.ts`) : tranche, eau noire, plaques qui flottent, fissures autour.

**Lampe** (`lamp.ts`, grotte creusée au hasard et peinte par morceaux dans `caveScene.ts`) : il suit la lanterne dans le noir, les petits perdus se mettent en file, et seuls ceux qui passent la sortie comptent. L'huile est le temps qui reste. Moyen : des chauves-souris endormies, que la lumière réveille ; difficile : elles font fuir le dernier de la file.

**Écho des cristaux** (`echo.ts`) : l'onde de son chant court sur le sol ; on touche chaque cristal quand elle le traverse. Moyen : l'écho revient ; difficile : des cristaux fêlés à éviter.

**Aucune médaille sans jouer** : des robots tricheurs (ne rien faire, marteler, cliquer au hasard, garder la même flèche…) ont essayé tous les jeux sauf Cache-cache et les machines à pinces et à pièces. Ne rien faire ne doit rien donner, marteler au plus le bronze ou un argent de chance ; une première partie honnête vise l'argent. Et deux parties de suite ne doivent pas se ressembler : trésors de l'idole au Casse-briques, un caractère par adversaire au Bras de fer, danses au miroir, averse de baies, filons complets, chariot de ballons, jauges tirées au sort, colonnes manquantes.

**Ce qui rend une partie vivante** :
- **La médaille se gagne sous nos yeux** : dès que les points suffisent, elle éclate au-dessus de la barre puis s'y range (`award` dans `Minigame`, `showAward` dans `playground.ts`), et le score dit ce qu'il manque pour la suivante (`nextMedal`, `aim`). Pas à la glissade, au pont, à la danse ni à la poursuite, où elle peut encore se perdre.
- **Le bouquet final** : les neuf dernières secondes (`FINALE`) s'annoncent en grand et changent la partie. Boules de neige : tout le monde sort. Sol en lave : pluie de baies. Patinage : les baies deviennent des étoiles. Casse-rochers : un filon de géodes. Tape-Taupe : elles sortent de partout. Ballons : un grand lâcher, presque tous de la couleur demandée. Basket : tous les ballons sont dorés. Les paliers de médailles en tiennent compte, mesurés avec trois robots (débutant, moyen, fort).
- **Du public à la fête** (`fair/crowd.ts`) : derrière la clôture et dans le pré, des familles et des promeneurs regardent, jamais deux fois la même personne, et sautent de joie quand on réussit ; d'autres stands se voient au loin.

**Bras de fer** (`arm.ts`) : tête contre tête, on pousse quand l'anneau se referme, on reste appuyé quand l'autre charge, et on ménage son souffle : un seul essai par anneau. Trois adversaires, chacun sa manière. Dès le moyen, des anneaux feintent.

**Le sol est en lave** (`floor.ts`) : des colonnes de basalte coulent peu après qu'il s'y pose ; les baies sont dessus. Moyen : des boules de feu ; difficile : des rangées entières sombrent. Tomber coûte deux points, jamais la partie.

**Casse-briques** (`bricks.ts`) : un mur différent à chaque partie, un bouclier, une boule de lave que l'on lance soi-même. L'idole lâche un trésor à attraper (boule de plus, grand bouclier, boule ardente) ; une boule perdue fait repousser trois blocs. Moyen : Scorie, un scarabée, renvoie la boule ; difficile : Cocorico le coq rebâtit. Les trois jeux du volcan partagent `lavaScene.ts`.

**Wagonnet** (`cart.ts`) : vu de côté, on saute d'un appui, plus haut si l'on tient. Des cristaux à rapporter au bout de la mine, entre trous, éboulis, chauves-souris, voies hautes et tremplins. Moyen : plus vite, éboulis sous les voies hautes ; difficile : dans le noir, à la lanterne. Les gares sont sur de vrais quais, au départ comme au terminus.

**Chaque carte a sa propre structure**, jamais une autre recolorée : la montagne monte en terrasses ; la grotte est creusée dans la roche pleine (`#` dans `layout`), salles et galeries comprises ; on arrive dehors, dans une clairière au pied de la falaise, et l'on entre par une arche de roche (`cave_gate`) ; la neige est une vallée boisée où passe une rivière gelée, entre un versant et une colline que la piste dévale par de vraies pentes (`slope` dans `stairs`), puis une banquise ouverte sur l'horizon ; au volcan, la forêt verte brûle puis cède à la cendre, qu'une rivière de lave traverse depuis le lac du cratère, et ses sources chaudes sont creusées dans le sol (`o` dans `layout` : on y nage). Une paroi dont le bord part à `y: -90` s'arrête là : elle s'enfonce dans le sol avant d'y disparaître.

**Le tour de chaque carte lui ressemble**, jamais des arbres de jardin par défaut : sapins et rochers dressés à la montagne et devant la grotte, coulée de lave, orgues de basalte et sapins calcinés au volcan, forêt enneigée et banquise à la neige, jungle et large à la plage.

**Ciel propre à un lieu** (`place.climate`) : la grotte a une pénombre fixe et des spores ; `daylight` y rend l'heure du dehors devant l'entrée, `shafts` place les rais de soleil et `grounds` donne à chaque salle son sol et sa roche (terre à l'entrée, mousse autour du bassin, ocre à la mine, sable au fossile, violet aux cristaux, ardoise au lac) ; la neige un hiver sans fin, le volcan des braises et jamais de pluie. `frozen` : lacs gelés où l'on marche ; dans les mares, ceux qui vivent dans l'eau nagent.

**Explorer** est une vieille carte plein écran : une seule grande terre en relief (pas d'îles flottantes) sur un parchemin aux bords brûlés, avec boussole, soleil, lune, un aigle et une baleine gravés dans la marge. `scripts/decors/atlas.mjs` peint le tout d'un bloc puis le découpe en un calque par lieu. Chaque lieu a sa pancarte et ses étoiles de niveau ; un lieu fermé n'est qu'esquissé à l'encre, sous la brume, sans nom ni bouton, avec le niveau qui l'ouvre.

Annexes : Joueur → Balle, Joyeux → Danse, Malin → Mémoire, Craintif → 1, 2, 3 soleil (l'ancienne « Approche »). Si le lieu n'a pas l'annexe d'un caractère, cet animal propose l'un des trois jeux du lieu. Casse-rochers, Casse-briques et Glissade devenant des jeux d'amitié, leurs lieux auront une autre attraction, à trouver.

Les deux lieux ouverts n'ont plus que la balle en commun. En attendant leur annexe, les malins et les craintifs suivent la colonne de leur lieu, et les joyeux aussi tant que la plage n'est pas au niveau 2.

**Anneaux** : 45 secondes sur le dos d'Escale, le pélican facteur. On glisse de côté, à la souris, au doigt ou aux flèches ; rouge et blanc 1 point, bleu 2, doré 5, étoilé 8. Six anneaux sans se cogner et chacun compte double, quinze et c'est triple. Aiguilles de roche et goélands cassent la série, les courants d'air poussent. Le trajet est tiré au hasard parmi huit figures, ouvertes peu à peu. Des perles relient les anneaux et remplissent la jauge : pleine, elle ouvre une **porte arc-en-ciel** (3 points), puis cinq secondes d'ouragan où les anneaux s'enchaînent. Une figure sans en manquer un vaut 5 points et un looping. Une baleine bondit parfois hors de l'eau. Médailles : 70, 160 et 260 points ; en difficile 95, 200 et 320. Réglages : `src/minigames/rings.ts`.

**Danse** (`dance.ts`) : une vraie chanson de 45 secondes. Des notes descendent quatre couloirs jusqu'à quatre dalles-tambours ; on touche la dalle quand la note s'y pose. Une étoile compte double, la **ronde** se tambourine le plus vite possible, une note de Castagne, la crevette boxeuse, se laisse passer (moyen et difficile). Plus on enchaîne, plus la plage vient danser. Médailles : 40, 52 et 76 % de réussite.

**Surf** : 45 secondes sur la vague. Tenir fait monter, lâcher fait descendre ; avec de l'élan, on décolle de la crête, et tenir en l'air fait vriller (3 points par tour, il faut se rétablir avant de retomber). Étoiles à ramasser, récifs à éviter ou à sauter, poissons volants au deuxième tiers, vague plus haute au dernier. Une chute coûte 3, 4 ou 5 secondes selon le palier, jamais la partie. Médailles : 8, 22 et 45 points. Réglages : `src/minigames/surf.ts`.

**Décor du surf** : la scène se voit de face. Ciel qui dore à mesure du trajet, île qui monte sur l'horizon (c'est la plage où l'on arrive), mer en perspective, puis la vague : une crête de mousse, une lèvre épaisse qui surplombe et fait de l'ombre, des filets d'eau et une dentelle d'écume jusqu'au creux ; derrière, la lèvre bascule en rideau d'eau et s'écrase dans une mousse qui bouillonne. Les étoiles (`surf_star`) sont sculptées et tournent sur elles-mêmes. L'eau est peinte par `src/minigames/waveArt.ts`, la planche, les nuages et l'île par `scripts/decors/surf.mjs`.

**Pêche** : une minute. On **vise** (la mire suit la souris ou le doigt, et l'on relâche pour lancer) : il faut un poisson dans le cercle, sans lui tomber dessus ; sa valeur s'affiche alors (1, 2 ou 4 points). On attend la vraie touche après zéro à trois fausses, puis on tient pour ramener (ombre bleue, flèches vertes) et on lâche quand la prise se débat (ombre rouge, flèches rouges) ; un anneau autour d'elle dit l'effort de la ligne, qui casse s'il se remplit. Une barre en bas montre les trois médailles à atteindre. Cinq espèces, relâchées aussitôt. Médailles : 2, 5 et 9 points. Réglages : `src/minigames/fishing.ts`.

**Casse-rochers** : 45 secondes au pied de la falaise. Les rochers roulent dans trois couloirs ; on touche le couloir quand le rocher entre dans son cercle (3 points pile au centre, 1 sinon). Huit coups de suite doublent les points, vingt les triplent. Les géodes valent 5 points, les rochers fendus demandent deux coups, et l'on laisse passer les Bogue, des hérissons roulés en boule. Médailles d'or à 170, 200 et 230 points.

**Escalade** : 45 secondes sur la paroi, 72, 80 ou 86 mètres. On touche la prise suivante, à gauche ou à droite ; il faut lire deux ou trois rangées à l'avance, car certaines mènent à un cul-de-sac. La terre s'effrite, les champignons font sauter trois rangées, les cailloux préviennent avant de tomber. Une corniche d'herbe toutes les douze prises laisse souffler. Bronze à 40 %, argent à 72 %, or au sommet.

**Pont de corde** : trois tronçons de pont au-dessus de la vallée, séparés par deux pitons où l'on souffle. L'animal avance seul et penche de plus en plus s'il n'est pas au milieu : on pousse de l'autre côté. Il manque des planches d'un côté ou de l'autre, certaines cèdent à son approche, et le vent prévient avant de souffler. Un faux pas ne fait perdre qu'un peu de temps ; au septième, il fait demi-tour. Or à 1 faux pas (2 en difficile), argent à 3 (4), bronze à l'arrivée. Les trois jeux sont réglés avec un joueur simulé, 30 parties par niveau. (Il remplace le Vol plané, trop proche des Anneaux.)

**La montagne** : son relief est fait de terrasses (`terraces` dans la fiche du lieu, `src/world/relief.ts`), reliées par des escaliers de pierre. Un animal ne change de terrasse que par eux. Un agrandissement donne à son tour, pour chaque ressaut, les points de bord et les escaliers de la bande ajoutée.

**Troupeau de moutons** (Rocaille le bélier, à l'enclos du col) : 75 secondes dans un pré fermé par un muret. Six prés tirés au sort, jamais le même deux fois de suite (`pastures.ts`) : l'éboulis, le ruisseau et ses deux ponts, l'étang et ses baigneurs, les vieux murets et leurs brèches, la lande et ses souches, les foins et leurs allées. Rien ni personne ne traverse un obstacle : le berger trouve seul son chemin, les moutons longent ce qui les gêne. L'ami du ranch suit le doigt ou la souris, les moutons s'écartent de lui et l'entrée les attire un peu : personne ne reste coincé dans un coin. Un point par mouton, trois pour le rose, un de plus quand trois entrent à la suite. Les troupeaux passent de 3 à 8 têtes ; à partir du deuxième, un dormeur qu'il faut approcher, puis Avalanche, un samoyède qui ne sait pas s'arrêter, qui prévient avant de disperser tout le monde et qu'on chasse en allant vers lui. En difficile, l'orage : le tonnerre gronde, puis les éparpille. Bronze à 8, argent à 16, or à 24 (9, 17 et 25 en difficile).

Pour les étoffer : tube à traverser, course contre un autre surfeur ; trésors et bottes au bout de la ligne, pêche de nuit, un très gros poisson rare.

Deux familles : ceux qui servent à **devenir amis**, choisis par le caractère de l'animal, et les **attractions**, une par lieu, tenues par un animal hôte, où l'on vise un score et une médaille avec un ami du ranch. Chaque jeu sort dans une version simple, puis **s'étoffe** quand son lieu grandit. Tout se joue d'un doigt ou à la souris.

| Pour devenir amis | Caractère | Principe | Pour l'étoffer |
| --- | --- | --- | --- |
| Poursuite (fait) | Rapide | Rattraper le sauvage | Haies à sauter, obstacles qui tombent, un terrain par lieu |
| Cache-cache (fait) | Timide | Suivre, débusquer, attraper | Fausses traces, deux fuyards à la fois |
| Baie perchée (fait) | Gourmand | Attraper les fruits | Vent, rafales |
| Balle (faite) | Joueur | Se renvoyer la balle au bon moment | Deux balles à la fois, coups propres à chacun, public qui encourage |
| Trésor (fait) | Curieux | Creuser en suivant son flair, « tu chauffes » | Fausses pistes, trésor en plusieurs morceaux |
| Danse (faite) | Joyeux | Reproduire ses pas en rythme | Pas doubles, morceaux plus rapides |
| Bras de fer | Fort | Pousser au bon moment, garder son souffle | Feintes, adversaires plus lourds |
| Approche | Craintif | Avancer quand il ne regarde pas | Brindilles qui craquent, courants d'air |
| Coup de main | Inquiet | Dégager et guider un petit perdu | Plusieurs petits, tempête |
| Mémoire | Malin | Retrouver des paires, puis « quel est cet animal ? » | Silhouettes, cris, cartes qui bougent |

| Attraction | Lieu | Principe |
| --- | --- | --- |
| Liane (faite) | Forêt 2 | Prendre de l'élan, lâcher au bon moment, aller loin |
| Anneaux (faits) | Plage 2 | Voler dans des anneaux qui valent plus ou moins de points |
| Troupeau de moutons (fait) | Montagne 2 | Pousser les moutons dans l'enclos avec un ami berger |
| Casse-briques | Volcan | Renvoyer la balle pour briser les panneaux |
| Glissade | Neige 2 | Descendre la piste au plus vite |
| Ring | Volcan 2 | Pousser les autres hors du cercle |

**Liane** : l'ami se balance, un seul geste pour lâcher. 40 secondes ; une baie attrapée en vol en rend 2, un nouveau lieu 4, soit une minute environ. Le Saut porte plus loin, la Technique agrandit la prise. Réglé avec un joueur simulé : maladroit bronze, moyen argent, bon or.

| Lianes | Lieu | Ce qu'on y trouve | Médaille au bout |
|---|---|---|---|
| 1 à 8 | La clairière | Lianes simples, pour apprendre ; un papillon peut passer dès la 7e | Bronze (8) |
| 9 à 18 | Le sous-bois | Longues (lentes, grand vol) et courtes (rapides) ; le papillon, les toiles de Plic | Argent (18) |
| 19 à 32 | La cascade | Usées (cassent au 2e balancement) et fleuries (propulsent deux lianes plus loin) | Or (32) |
| 33 et plus | La canopée, au couchant | Tout à la fois, et le vent balance les lianes | Le record |

L'**étoile** marque le milieu du bon moment ; elle n'apparaît que si le passage laisse le temps de réussir. Lâcher à 5 centièmes près, c'est « Parfait ! » ; trois de suite, un **grand élan** qui saute deux lianes. **Phalène** le papillon, attrapé en vol, en saute deux aussi. Une **toile** colle une seconde. **Mollo** le paresseux rattrape la première chute ; les autres coûtent un peu plus d'une seconde. Gardé pour plus tard : un petit pouvoir selon l'ami (ceux qui volent, ceux qui grimpent), deux chemins, haut et bas.

L'attraction se rejoue sans limite, ne donne ni pièces ni réputation, mais du **bonheur** : 1, puis 2, 3 et 5 selon la médaille, de moins en moins à mesure qu'il est heureux. Réglages : `src/minigames/vine.ts`, `vineCourse.ts` (lianes et lieux), `JOY` dans `src/game.ts`.

**Trois paliers de difficulté** (`tierOf`) : facile (animal commun), moyen (peu commun ou rare), difficile (après plusieurs victoires avec le même). Chaque palier change le jeu lui-même, pas seulement ses chiffres, et l'écran d'avant-partie dit en une phrase ce qui change (`tiers` dans `minigame.ts`) : trésors entre plus de rochers et fanions balayés presque partout, vent sur les baies, feintes à la balle, obstacles roulants à la poursuite, chutes plus coûteuses au surf, touches très brèves à la pêche.

**Trésor** : six trésors à déterrer en 17, 14 ou 12 coups de pelle selon le palier, sans chronomètre. Chaque trou plante un **fanion** : froid, tiède (moins de 132 pixels), « tu chauffes » (82), « tu brûles » (43). Le sauvage vient flairer le trou et fait quelques pas vers le trésor ; ses **traces** se trompent d'autant moins que l'on est près. Trouvé en deux coups, un trésor en rend un.

| Parcelle | Ce qui change |
| --- | --- |
| 1 | Un trésor, une petite parcelle |
| 2 et 3, dans un ordre tiré au sort | Des rochers où l'on ne peut pas creuser ; une **vague** (dans un bois, un coup de vent) qui efface fanions et traces toutes les 8 secondes |
| 4 | Deux trésors à la fois : le fanion répond pour le plus proche |
| 5 | Le grand coffre, à ouvrir en cinq coups |

Médailles : 1, 3 et 5 trésors. Réglé avec un joueur simulé : au hasard rien, débutant argent, bon or ; à la difficulté la plus haute, même un bon joueur vise surtout l'argent. Réglages : `src/minigames/treasure.ts`.

**Un même mini-jeu, un décor par lieu** : la poursuite, la baie perchée, la balle et le trésor prennent les couleurs du lieu où l'on joue (cocotiers, promenade en planches, noix de coco…). C'est la ligne `scenery` du fichier du biome, sans une ligne de code. Le cache-cache, lui, se joue sur la carte même.

**Balle au ranch** : une partie dure une dizaine de secondes et ajoute 2 points de bonheur (moins s'il est déjà très heureux), au plus trois fois par animal et par jour du ranch (10 minutes) : un petit coup de pouce, l'essentiel doit venir des mini-jeux. La fiche dit s'il a encore envie d'y jouer. Réglages : `playsPerDay` dans `ranch_config.json`, `playEnded` dans `src/world/world.ts`.

**Envies** : au ranch, un pensionnaire à la fois porte un point d'exclamation, « X veut faire de la liane ! ». Seules les attractions débloquées comptent, et toute nouvelle attraction s'y ajoute d'elle-même. Une envie toutes les 1 à 2 minutes et demie, qui passe au bout de 5 ; y répondre double le bonheur gagné. Réglages : `src/world/wishes.ts`.

**Champions** (faits, `src/minigames/champions/`). Un champion attend dans chaque lieu sauvage, sur son estrade, dès le **niveau 2** du lieu. Il n'accepte un défi que si l'on a **l'or dans les trois jeux du lieu** ; sa fiche dit lesquels il manque, et un « ! » flotte sur lui dès qu'on peut le battre. Le duel n'est pas l'un de ces jeux en plus dur : c'est un jeu à part, où il joue vraiment contre nous. Un ami du ranch relève le défi à notre place, et en revient plus heureux, qu'il gagne ou non.

| Lieu | Champion | Son duel | Il faut |
| --- | --- | --- | --- |
| Forêt | Ronce, le sanglier au roncier | La grande cueillette | Plus de baies que lui en trois manches, sous le même arbre |
| Plage | Cobalt, le homard bleu | À qui le trésor ? | Trois trésors avant lui : chacun son tour, et les fanions servent aux deux |
| Montagne | Ibéryl, le bouquetin aux cornes de cristal | La course au sommet | Arriver en haut le premier ; celui du dessus fait rouler des pierres |
| Grotte | Écho, la chauve-souris à pavillons | Le chant des cristaux | Deux manches : reprendre son air, puis l'allonger d'une note |
| Neige | Jarl, le mammouth chef de clan | L'assaut des remparts | Le toucher jusqu'à ce qu'il se rende, avec trois cœurs |
| Volcan | Panache, le lion de fumée | Le dernier debout | Deux manches : chaque colonne touchée coule pour de bon |

Trois paliers, de plus en plus durs, dans l'ordre : chaque **première victoire** donne son trophée de bronze, d'argent ou d'or, à poser au ranch ou dans la maison (rayon « Trophées » de Décorer). Ni pièces ni réputation : la réputation vient des adoptions, et ces trophées ne s'achètent pas. Le meilleur métal est épinglé sur la pancarte du lieu, dans Explorer. Les réglages sont dans `biome_<lieu>.json` (`champion`) et dans les `TIERS` de chaque duel, équilibrés par des robots : le bronze se gagne presque toujours, l'or demande de bien jouer.

**Stands de la fête foraine** (faits, `src/minigames/fair/`). Neuf jeux coûtent 30 pièces du ranch la partie et rapportent des festidollars ; les deux machines se paient en festidollars et donnent des objets. Une partie rend aussi l'ami qui joue plus heureux, et garde le record.

| Fête | Stands |
| --- | --- |
| 1 | Quel est cet animal ?, Tape-Taupe, chamboule-tout, tir aux ballons, les trois gobelets, basket |
| 2 | Autos tamponneuses, cloche de force, flipper |
| 3 | Machine à pinces, machine à pièces (payantes : voir « Monnaie de la fête ») |

Le stand de chaque jeu dépend d'une ligne de `biome_fair.json` (`attractions`, `level`). **Médailles volontairement généreuses** : un premier essai doit pouvoir donner le bronze, une bonne partie l'argent, et l'or rester accessible sans être parfait. Le tir aux ballons se joue aux fléchettes : une fléchette, un ballon, 1 point ; 3 s'il est de la couleur affichée sur la pancarte (elle change toutes les 7 à 10 s), 5 s'il est doré ; seul l'arc-en-ciel fait éclater ses voisins. Tous les ballons montent devant le panneau. Le Tape-Taupe est un vrai stand de bois à neuf trous, avec son auvent ; il en sort des Boussole, des taupes, et un pic épeiche tient le marteau. Au chamboule-tout, les piles sont tirées au sort (27 formes, trois difficultés), avec boîtes dorées et hérissons roulés en boule placés au hasard ; une forme ne revient qu'une fois toutes celles de sa difficulté vues. Flipper : un couloir de perte de chaque côté, un trou central élargi, et une secousse si la bille dort sur un batteur ; une rampe qui augmente le multiplicateur (jusqu'à ×5) et deux gardiens, l'ami à gauche et un tatou roulé en boule à droite, qui sauvent chacun la bille une fois par balle ; une balle qu'aucun batteur n'a touchée n'est jamais comptée perdue ; idées gardées pour plus tard : multibille, animal géant. Autos tamponneuses : classement des six pilotes, les trois premiers ont une médaille ; percuter dans le dos vaut +3, sur le côté +1, de face rien, et **personne ne perd jamais de points** (l'ancienne règle, avec des points perdus et une toupie à chaque choc, empêchait de s'amuser). Un **coup de boost** au toucher, au clic ou avec Espace fait bondir vers l'auto visée ; un choc dans le dos le recharge aussitôt. Le joueur garde le volant quand on le percute ; une seule auto le chasse à la fois, elle s'annonce par un « ! », et il a 5 s de répit ensuite ; les autres se cognent surtout entre elles ; le turbo ne donne que de la vitesse et chacun peut le ramasser ; plus d'auto dorée, une couronne suit celui qui mène. Les autos sont sculptées, avec seize orientations (`scripts/decors/dodgem.mjs`) ; sur la carte, trois d'entre elles roulent pour de vrai sur la piste, un animal au volant, sans jamais refaire le même tour (`src/world/rink.ts`). Machine à pièces : laquée vert et or, vue en perspective, avec un bec qui balaie toute la largeur ; on choisit le moment, plus l'endroit. Petites pièces (50 au départ, doigt maintenu pour verser), sans limite de temps : la partie dure tant qu'il en reste. Une pièce dorée en rend 2, un jeton vert 5, l'étoile 10. Le lot, c'est la capsule, qui contient une décoration introuvable ailleurs ; une nouvelle arrive toutes les 60 pièces versées. Machine à pinces : dix lots, trois coups, sans limite de temps, un seul lot par partie. On vise, la pince descend, et **on la referme soi-même** ; elle attend d'être stable au-dessus de la trappe pour lâcher ; mal pris, le lot retombe dans le tas, qui s'écroule pour de vrai. Ces deux machines n'ont **ni points ni médailles**. Basket : le panneau glisse sans jamais sauter ; après 7 paniers il fait des feintes (arrêt, demi-tour, crochet), annoncées plus longtemps que le vol du ballon, et marquer pendant l'une d'elles vaut 2 points de plus. Prisme de la fête : à décider plus tard. Non retenus : feu d'artifice, marchand de glaces, grand gâteau, piste de danse, funambule, attrape-pompon.

#### Monnaie de la fête, boutique et décoration (faits)

**Festidollars** : la monnaie de la fête, à part des pièces du ranch, jamais d'argent réel. Tout se règle dans `fair.json` ; les prix sont provisoires, l'équilibrage viendra plus tard.

- **Entrée** : chaque partie se paie, pour qu'on ne puisse pas enchaîner sans fin. 30 pièces du ranch (`entry`) aux neuf jeux ; l'argent des adoptions fait donc vivre la fête.
- **Médailles** de ces neuf jeux : bronze 2, argent 5, or 10, et 1 pour avoir joué.
- **Exploits** : trois par jeu à médailles (aucun aux machines à pinces et à pièces), un petit bonus à chaque partie où on les réussit (faire sonner la cloche, 5 paniers de suite…).
- **Grands succès** : dix-huit, uniques et vraiment difficiles ; la récompense se prend soi-même, hors du jeu, dans « Succès ».
- **Machine à pinces** : un ticket (25). Le même objet peut ressortir. Dix lots : des capsules (une petite décoration), une peluche dans 35 % des parties (huit à collectionner), une capsule dorée dans 4 % (trois objets en or). Cinq essais, et l'on repart avec trois lots au plus. **Mis de côté** : une amélioration payante pour en rapporter davantage. Réglages : `claw` et `capsules` dans `fair.json`.
- **Machine à pièces** (`pusher.ts` pour la partie, `pusherTable.ts` pour les pièces) : des seaux de 50 petites pièces. **Tous les seaux achetés sont versés d'un coup dans le gobelet** : une partie ne se termine jamais, on joue jusqu'à la dernière pièce, et l'on revient quand on en rachète. Elle est **gardée telle quelle** d'une partie à l'autre, pièces, lots, gobelet et médailles compris ; reprendre est gratuit tant qu'il reste des pièces au gobelet. **Taux voulu par le joueur : 20 à 25 pièces tombent devant pour 100 jouées, et chaque pièce tombée est rendue en entier** ; c'est `SLOPE` (le bombé du plateau, qui envoie le reste sur les côtés) qui le règle, à remesurer après tout changement (environ 23 la dernière fois, rouleaux compris). Les pièces tombent tout au fond (`BACK`), et le poussoir reste assez profond pour qu'elles s'y posent loin de son bord. Le dessus de la pile glisse un peu plus vite que le dessous à chaque poussée (`GLIDE`) ; pas de bonus « grands coups de poussoir », retiré à la demande du joueur. Trois anneaux allument des ampoules, dix ampoules lancent les rouleaux (pluie de pièces, cagnotte, barrières, médaille, capsule). Huit médailles donnent un grand lot du trésor de Pépite. Les capsules contiennent des festidollars pour la boutique (bleue 5, rouge 10, dorée 25), et parfois un **ticket d'or** arrive : il donne au hasard un objet que l'on ne trouve que dans cette machine (`exclusive` dans `fair.json`, qui règle aussi ces valeurs) ; un objet déjà possédé rapporte 5 festidollars.
- **Boutique**, tenue par Brocante, le poulpe collectionneur : trois grands rayons, **Maison**, **Auberge** et **Fête foraine**, chacun avec ses étagères (`aisles` dans `fair.json`) ; un objet qui va dedans comme dehors est aux deux endroits. Prix fixes, rien au hasard, et rien d'offert, pas même un premier ticket ou un premier seau.

**Décorer le ranch** : l'outil « Décorer » ouvre le mode Modification (`src/ui/editor.ts`). Le jeu est en pause, les menus s'effacent, et l'inventaire s'ouvre en bas, rangé par rayons ; on y pose, déplace, range, coupe et sème. Certaines décorations servent aux animaux (trampoline, banc, lit…) : +1 de bonheur, quatre fois par animal et par jour au plus (`comfortsPerDay` dans `ranch_config.json`), et jamais au-delà de 40. L'essentiel vient toujours des mini-jeux.

**Libre ou par case** : deux boutons en haut du mode Modification (ou la touche `G`), au ranch comme dans la maison ; le choix est gardé dans les réglages. « Libre » pose au pixel près, comme avant. « Par case » montre un quadrillage de 32 px (`src/world/cells.ts`, `src/render/cells.ts`) : chaque objet se range au milieu des cases qu'il occupe, dorées si la place est libre, rouges sinon ; deux voisins se touchent, un meuble se colle au mur, un tableau s'aligne sur le mur du fond. Au ranch, le quadrillage suit les dalles de chemin et les clôtures. Changer de mode ne déplace rien de ce qui est déjà posé.

**273 décorations** à obtenir (257 à la boutique ou aux machines, 8 cadeaux de familles, 8 peluches) ; **400 visées à terme**. Les nouvelles sont sculptées dans `scripts/decors/garden.mjs` (jardin) et `home.mjs` (maison), une ligne par objet ; `workshop.mjs` en tire les quatre côtés, la neige et l'ombre. `shelf` (`items.json`) donne leur rayon, commun à la boutique et à l'inventaire (`src/ui/shelves.ts`). Le succès « Le meilleur client » demande 60 achats différents.

**Tourner les décorations** : seuls les objets où cela change quelque chose se tournent (canapé, lit, fauteuil, poney à bascule, banc, balancelle, charrette ; la clôture n'a que deux sens). Un appui sur l'objet posé, le bouton « Tourner » ou la touche `R`. Dans `items.json`, `turns` liste les autres côtés dans l'ordre (`right`, `back`, `left`), chacun avec son emprise et ses places ; les images suivent le nom du fichier (`home_sofa_right.png`, ombre et saisons comprises), sculptées dans `scripts/decors/turns.mjs`. La fiche enregistre `turn` (0 à 3). De dos, un animal assis est dessiné derrière le dossier (`y` négatif).

**Les chemins** (pas japonais, rondins, briques, gravier, pétales) se raccordent d'une case à l'autre : le motif continue, et la bordure n'est dessinée que là où le chemin s'arrête (`scripts/decors/paving.mjs`, `src/render/paths.ts`).

**Tout le décor d'origine se personnalise** : lanternes, souches, rondins, rochers, arbres, fleurs… se rangent (« Ranger ») et reviennent dans la barre, prêts à être reposés ; les objets isolés se déplacent aussi en les glissant. « Couper l'herbe » et « Semer l'herbe » agissent en glissant. « Décor d'origine » remet tout comme au premier jour, sans toucher aux achats. Seuls restent les bâtiments, les barrières, le ponton et la gamelle (`fixed` dans `items.json`). Jusqu'à 300 décorations au ranch. **Les arbres à baies** ne viennent plus avec les agrandissements : ils s'achètent à la boutique de la fête (rouges 40, bleues 50, dorées 70).

**Intérieur de la maison** (`home.json`, `src/house/`) : un lieu à part, sans vue extérieure ; on y entre par « Explorer » (affichage à revoir). Meubles au sol, cadres et guirlandes au mur, papiers peints et sols. Quelques animaux du ranch y viennent, l'ordinateur ouvre la réserve : ceux qui logent chez les voisins. **Huit niveaux**, en pièces du ranch : les trois premiers agrandissent la pièce principale, les suivants ajoutent des pièces de tailles différentes, chacune à sa place : la porte donne sur un grand salon central, et toutes les autres pièces s'ouvrent dessus. Les ouvertures ne peuvent pas être barrées. Chaque pièce a un `id` : si elle bouge d'un niveau à l'autre, ses meubles la suivent (`HomeRecord.rooms` note le plan) ; un meuble gêné par une ouverture se décale, ou retourne en réserve. Un même papier peint et un même sol partout, pour l'instant.

| Niveau | Nouveauté | Prix | Animaux | Meubles |
| --- | --- | --- | --- | --- |
| 1. La petite maison | une pièce, 10 × 11 | avec la maison | 3 | 60 |
| 2. La maison douillette | 12 × 12 | 2 000 | 4 | 70 |
| 3. Le grand salon | 16 × 14 | 4 000 | 5 | 80 |
| 4. La chambre | 11 × 10, au fond du salon | 7 000 | 7 | 100 |
| 5. La cuisine | 9 × 11, à gauche | 10 000 | 8 | 115 |
| 6. La salle de bain | 7 × 7, à droite | 14 000 | 10 | 135 |
| 7. La chambre d'amis | 9 × 9, à côté de la chambre | 18 000 | 12 | 155 |
| 8. La grande maison | une véranda de 10 × 8, à droite | 25 000 | 14 | 180 |

**Les Jeux de la clairière** : haies et course de relais.

## Plus tard

- **Mini-jeux, idées proposées** (à valider par le joueur) : la danse à deux inséparables ; un défi du jour, un jeu et une règle tirés au sort, une fois par jour. (Troisième idée, les champions : choisie et faite.)
- **Machine à pinces** : une amélioration pour rapporter plus de trois lots par partie.
- **Graphismes** : portraits, biomes et animations de mini-jeux seront embellis au fil des versions. Tout est en fichiers PNG, remplaçables sans toucher au code ; la taille d'un biome se règle dans son fichier.
- **Maison** (achat, ordinateur, intérieur, meubles et agrandissements : **faits**) : la collection personnelle du joueur, avec les 175 animaux pour but. Huit niveaux, de 3 à 14 animaux. Les œufs y sont réservés. **L'ordinateur se débloque avec elle** : avant, un ranch plein (12 places) n'accueille plus personne, il faut d'abord confier un animal. Ceux qui logeaient déjà chez les voisins restent visibles et peuvent revenir.
- **Fête foraine** : un encens y fait venir des visiteurs au ranch.
- **Les Jeux de la clairière** : équipes de trois, trois épreuves, sur la Vitesse, la Puissance, la Technique, l'Endurance et le Saut. À y mettre : course de haies, prise de fanions, poussée hors du cercle, casse-blocs, attrape-disques, saut de lampes, relais, chute de l'anneau, boules de neige, balle au but, et un **ballon prisonnier**. Ces qualités sont déjà enregistrées pour chaque animal.
- **Concours de beauté** : Sang-froid, Beauté, Grâce, Intelligence, Robustesse ; trois manches, quatre rangs, des rubans.
