import { MEDALS } from '../core/types';
import type { CapsuleKind, CreatureRecord, Direction, GameContent, ItemDef, Medal, MinigameId, Point, PusherRecord, Qualities, Scenery, SoundId, SpeciesDef } from '../core/types';
import { DUEL_INFO } from './champions/info';
import { FAIR_INFO } from './fair/info';
import type { Sight, Stage } from './stage';

export interface Player {
  record: CreatureRecord;
  species: SpeciesDef;
}

/** Tout ce dont un mini-jeu a besoin pour démarrer. */
export interface MinigameSetup {
  stage: Stage;
  /** Le décor y est déjà celui du lieu (voir dressed). */
  content: GameContent;
  scenery: Scenery;
  /** Pokémon sauvage avec qui l'on joue. */
  wild: Player;
  /** Son inséparable, quand on joue avec les deux (voir `duo`). */
  mate?: Player | null;
  /** Le champion du lieu, dans un duel : `wild` est alors l'ami du ranch qui joue pour nous. */
  rival?: Player;
  /** Ami du ranch qui participe, pour les jeux qui en demandent un. */
  friend: Player | null;
  /** Espèces dont on n'a pas encore la peluche, pour la machine à pinces. */
  missing?: readonly string[];
  /** 1 = facile ; chaque cran resserre un peu le jeu. */
  difficulty: number;
  play: (sound: SoundId, pitch?: number, volume?: number) => void;
  /** La machine à pièces telle qu'on l'a laissée, et de quoi la garder ; absents, la partie ne laisse pas de trace. */
  pusher?: PusherRecord | null;
  keepPusher?: (record: PusherRecord) => void;
}

/** Palier de difficulté : 0 facile, 1 moyen, 2 difficile. Chacun change vraiment le jeu, et pas seulement ses réglages. */
export const tierOf = (difficulty: number): 0 | 1 | 2 => (difficulty <= 1 ? 0 : difficulty <= 3 ? 1 : 2);
export const TIER_LABEL = ['Facile', 'Moyen', 'Difficile'] as const;

export interface Outcome {
  /** `null` : perdu, sans gravité. */
  medal: Medal | null;
  summary: string;
  /** Baies ramassées, à mettre au panier du ranch. */
  berries?: number;
  /** Score d'une attraction, pour battre son record. */
  points?: number;
  /** Exploits réussis pendant la partie (voir fair.json). */
  feats?: string[];
  /** Espèce de la peluche sortie de la machine à pinces. */
  plush?: string;
  /** Monnaie de la fête trouvée dans les capsules de la machine à pièces. */
  purse?: number;
  /** Capsules gagnées aux machines. */
  capsules?: CapsuleKind[];
}

/** Une partie en cours. Tout se joue à la main : la souris ou un doigt, jamais un personnage. */
export interface Minigame {
  /** Consigne du moment, affichée en haut de l'écran. */
  readonly hint: string;
  /** Score du moment. */
  readonly score: string;
  /** La médaille que valent déjà ses points, pour un jeu qui la donne au score. */
  readonly award?: Medal | null;
  /** Renseigné une fois la partie finie. */
  readonly outcome: Outcome | null;
  /** Le curseur de la souris reste visible : rien dans le jeu n'en tient lieu. */
  readonly showsCursor?: boolean;
  /** Place à montrer, s'il faut voir plus loin que d'habitude. */
  readonly sight?: Sight;
  update(dt: number): void;
  draw(): void;
  /** `isTouch` : au doigt, un appui peut être le début d'un glissement. */
  press(point: Point, isTouch?: boolean): void;
  move?(point: Point, isTouch?: boolean): void;
  /** Le doigt ou le bouton se relève. */
  release?(point?: Point): void;
  /** Flèches, pour jouer au clavier. */
  steer?(direction: -1 | 0 | 1): void;
  /** Chacune des quatre flèches, au moment où on l'enfonce. */
  tap?(side: Direction): void;
  /** Espace, dans un jeu où l'on vise ; sinon, il vaut un appui au milieu de l'écran. */
  strike?(): void;
  /** Le joueur s'en va : ce jeu-là garde son état, et peut avoir quelque chose à remettre. */
  quit?(): Outcome | null;
}

/** Difficulté d'une attraction en mode difficile, et niveau du lieu à partir duquel on y joue. */
export const HARD = { difficulty: 4, from: 3 } as const;

export interface MinigameInfo {
  title: string;
  /** Le but, en une phrase. */
  goal: string;
  /** Les pages du tutoriel qui suivent le but : un titre, un texte, et l'image du même rang (voir scripts/capture-tutorials.mjs). */
  rules: readonly (readonly [title: string, text: string])[];
  /** Ce que chaque palier de difficulté change, dit au joueur ; une attraction n'en a pas. */
  tiers?: readonly [string, string, string];
  /** Pour les jeux qui demandent un ami du ranch : à qui l'on fait appel, et les qualités à montrer pour le choisir (aucune à la fête). */
  friend: { question: string; missing: string; qualities: readonly (keyof Qualities)[] } | null;
  /** Ce qui change quand on y joue avec deux inséparables ; absent, le jeu ne se joue qu'avec un seul Pokémon. Sa page de tutoriel : `tuto_<jeu>_duo`. */
  duo?: string;
  /** Espèces croisées pendant la partie, dont il faut les images. */
  cast?: readonly string[];
  /** Celles que l'on croise aussi en chromatique. */
  shinyCast?: readonly string[];
  /** Pour une attraction : ce dont un Pokémon a envie (« veut … »), ce que l'on compte, et combien il en faut pour chaque médaille ; `null` pour une machine, qui donne des lots. */
  attraction?: { wish: string; /** Ce que change le mode difficile, une fois le lieu au complet, et ses médailles. */ hard?: string; hardMedalAt?: Record<Medal, number>; unit: string; medalAt: Record<Medal, number> | null; /** Les médailles vont aux trois premiers, quel que soit leur score. */ isRanked?: boolean };
}

export const MINIGAME_INFO: Record<MinigameId, MinigameInfo> = {
  race: {
    title: 'Poursuite',
    goal: 'Rattrapez-le avant qu’il ne soit à l’abri.',
    rules: [
      ['Changez de couloir', 'Votre ami suit la souris. Au doigt, glissez à gauche ou à droite ; au clavier, prenez les flèches.'],
      ['Évitez, ramassez', 'Un obstacle vous ralentit, une baie vous fait accélérer. Elles se cachent derrière les obstacles : contournez, puis rabattez-vous !'],
      ['Gare aux pierres', 'Parfois, une grosse pierre dévale un couloir, annoncée par un point d’exclamation. Écartez-vous : elle écrase tout !'],
      ['Bondissez !', 'Juste derrière lui, touchez l’écran, cliquez ou appuyez sur Espace pour l’attraper.'],
    ],
    tiers: ['Il court à votre portée, un obstacle à la fois.', 'Il va plus vite, et les obstacles barrent souvent deux couloirs.', 'Il file, les obstacles se resserrent, et de grosses pierres dévalent le sentier.'],
    friend: { question: 'Qui courra pour vous ?', missing: 'Il faut un ami au ranch pour courir. Jouez d’abord avec un Pokémon d’un autre caractère.', qualities: ['speed', 'jump'] },
  },
  hide: {
    title: 'Cache-cache',
    goal: 'Attrapez-le jusqu’à trois fois avant la fin du temps.',
    rules: [
      ['Suivez ses traces', 'Faites glisser la carte dans le sens de la flèche jaune : ses pas mènent à un cercle de craie. Il est caché dedans !'],
      ['Touchez la cachette où ça bouge', 'Une cachette vide vous fait perdre trois secondes.'],
      ['Il s’enfuit !', 'Touchez-le pendant qu’il court. Chaque fuite le fatigue ; les plus rares accélèrent si vous les ratez de peu.'],
      ['Trop tard ?', 'Touchez la cachette où il vient d’entrer, et il repart. Une seule prise suffit pour gagner.'],
    ],
    duo: 'Ils se cachent chacun de leur côté, dans deux cercles. Attrapez l’un et l’autre pour gagner, et deux fois chacun pour l’or !',
    tiers: ['Il court doucement et se montre souvent, dans un petit cercle.', 'Il court plus vite, se montre moins, et le cercle est plus large.', 'Il file comme une flèche, fait des demi-tours, et se cache dans un très grand cercle.'],
    friend: null,
  },
  berries: {
    title: 'Baie perchée',
    goal: 'Attrapez un maximum de baies dans le panier.',
    rules: [
      ['Glissez le panier', 'Une baie qui tremble va tomber : placez-vous dessous.'],
      ['Évitez les pièges', 'Laissez tomber les pommes de pin et les noix de coco. Vos baies iront au panier du ranch.'],
      ['L’averse finale', 'La dernière manche finit sous une averse de baies : attrapez tout !'],
    ],
    tiers: ['Les fruits tombent doucement.', 'Ils tombent plus vite, avec plus de pièges.', 'Une vraie averse, et le vent dévie les fruits !'],
    friend: null,
  },
  ball: {
    title: 'Jeu de balle',
    goal: 'Tenez 30 échanges avec lui.',
    rules: [
      ['Touchez la balle', 'Un cercle se referme là où elle arrive. Dès qu’il se referme sur elle, touchez, cliquez ou appuyez sur Espace.'],
      ['Parfait !', 'Pile au bon moment, l’échange compte double.'],
      ['Ses coups', 'Balles hautes, rapides ou tournantes : il essaie de vous surprendre.'],
      ['Trois balles', 'Vous pouvez en perdre deux. À la troisième, c’est fini, mais quinze échanges vous valent déjà le bronze.'],
    ],
    duo: 'Ils gardent chacun leur moitié du terrain, et se font des passes avant de tirer : regardez bien d’où part la balle ! Tenez 30 échanges avec eux.',
    tiers: ['Des balles tranquilles, puis hautes ou rapides.', 'Balles tournantes, et un rythme plus soutenu.', 'Feintes, balles rapides et tournantes dès le début.'],
    friend: null,
  },
  treasure: {
    title: 'Trésor',
    goal: 'Déterrez les six trésors avant d’avoir usé tous vos coups de pelle.',
    rules: [
      ['Creusez', 'Touchez le sol, et le fanion répond : bleu, c’est froid ; jaune, tiède ; orange, vous chauffez ; rouge, vous brûlez !'],
      ['Suivez ses traces', 'Il flaire le trou, puis fait quelques pas vers le trésor. Plus vous êtes près, plus ils sont sûrs.'],
      ['Quel flair !', 'Trouvé en deux coups, un trésor vous rend un coup de pelle.'],
      ['Gare aux vagues', 'La mer et le vent effacent tout sur leur passage : retenez où étaient les fanions.'],
    ],
    duo: 'L’un part de votre trou, l’autre cherche plus loin : creusez là où leurs pistes se croisent. Avec deux flairs, vous avez deux coups de pelle en moins.',
    tiers: ['17 coups de pelle, et une seule parcelle balayée par la mer ou le vent.', '14 coups, plus de rochers, et des fanions balayés dans deux parcelles.', '12 coups, des rochers partout, et des fanions vite balayés dans presque toutes les parcelles.'],
    friend: null,
  },
  surf: {
    title: 'Surf',
    goal: 'Menez-le sur sa vague jusqu’à la plage, en ramassant des étoiles : 16 points pour le bronze, 24 pour l’argent, 45 pour l’or.',
    rules: [
      ['Tenez, lâchez', 'Tenez le doigt, le bouton ou Espace : il monte la vague. Lâchez : il redescend.'],
      ['Sautez !', 'Prenez de l’élan depuis le creux jusqu’à la crête. En l’air, tenez pour une vrille, puis lâchez pour vous rétablir : 3 points par tour.'],
      ['Gare aux obstacles', 'Évitez ou sautez les rochers. Là où il y a des bulles, un Magicarpe va bondir ! Une chute fait perdre du temps.'],
    ],
    tiers: ['Une vague tranquille, un obstacle à la fois.', 'La vague accélère, les Magicarpes sautent plus tôt et les rochers vont par deux.', 'Une vague lancée à toute allure, des obstacles dès le départ, et chaque chute coûte 5 secondes au lieu de 3.'],
    friend: null,
    cast: ['pokemon_0129'],
  },
  fishing: {
    title: 'Pêche',
    goal: 'Attrapez des poissons pour gagner des points : 2 pour le bronze, 5 pour l’argent, 9 pour l’or, en une minute.',
    rules: [
      ['Visez', 'Relâchez avec un poisson dans le cercle, mais pas sur lui. Les petits valent 1 point, les gros 2 ou 4.'],
      ['Ça mord !', 'Attendez le « ! », puis touchez vite, ou appuyez sur Espace. Trop tôt, il s’enfuit.'],
      ['Il est calme : tenez', 'Gardez le doigt ou le bouton appuyé, et il vient vers vous.'],
      ['Il se débat : lâchez !', 'Relâchez aussitôt. Si l’anneau se remplit, la ligne casse.'],
    ],
    tiers: ['Les poissons mordent franchement et se débattent peu.', 'Il faut ferrer plus vite, et ils tirent plus longtemps.', 'Une demi-seconde pour ferrer, de longues secousses, et des poissons méfiants.'],
    friend: null,
    cast: ['pokemon_0129', 'pokemon_0370', 'pokemon_0223', 'pokemon_0211', 'pokemon_0320'],
  },
  vine: {
    title: 'Liane',
    goal: 'Volez de liane en liane, le plus loin possible.',
    rules: [
      ['Lâchez dans l’étoile', 'Touchez l’écran, cliquez ou appuyez sur Espace quand votre ami y passe : il s’envole vers la liane suivante.'],
      ['Parfait !', 'Pile dans l’étoile, le lâcher est parfait. Trois de suite donnent un grand élan.'],
      ['Les pièges', 'Une toile colle, une liane usée casse vite. S’il tombe, il remonte, mais le temps passe.'],
    ],
    friend: { question: 'Qui se balancera ?', missing: 'Il faut un ami au ranch pour se balancer.', qualities: ['jump', 'technique'] },
    attraction: { wish: 'faire de la liane', hard: 'On part du sous-bois, le vent balance toutes les lianes, et Saquedeneu ne rattrape plus personne.', unit: 'liane', medalAt: { bronze: 5, silver: 12, gold: 22 }, hardMedalAt: { bronze: 7, silver: 17, gold: 30 } },
    cast: ['pokemon_0012', 'pokemon_0114', 'pokemon_0167'],
  },
  rings: {
    title: 'Anneaux',
    goal: 'Traversez un maximum d’anneaux au-dessus de la mer.',
    rules: [
      ['Guidez Bekipan', 'Il suit la souris, ou le doigt. Au clavier, prenez les flèches. Suivez les perles : elles mènent d’un anneau à l’autre.'],
      ['Petit anneau, gros score', 'Rouge et blanc : 1 point, bleu : 2, doré : 5, étoilé : 8. Une figure passée en entier vaut 5 points de plus.'],
      ['L’ouragan', 'Perles et anneaux remplissent la jauge. Pleine, elle ouvre une porte arc-en-ciel : foncez dedans, et enchaînez les anneaux à toute allure !'],
      ['Gardez la série', 'Six anneaux sans se cogner, et chacun compte double ; quinze, et c’est triple ! Évitez les roches, les Goélise, et les bulles d’où bondit un Wailord.'],
    ],
    friend: { question: 'Qui montera sur Bekipan ?', missing: 'Il faut un ami au ranch pour s’envoler.', qualities: ['speed', 'technique'] },
    attraction: { wish: 'voler avec Bekipan', hard: 'Bekipan file plus vite, le vent pousse plus fort, et tous les pièges sont là dès le départ.', unit: 'point', medalAt: { bronze: 70, silver: 160, gold: 260 }, hardMedalAt: { bronze: 95, silver: 200, gold: 320 } },
    cast: ['pokemon_0279', 'pokemon_0278', 'pokemon_0321'],
  },
  herd: {
    title: 'Troupeau de Wattouat',
    goal: 'Ramenez un maximum de Wattouat dans l’enclos avant la fin du temps.',
    rules: [
      ['Guidez votre berger', 'Votre ami suit la souris, ou le doigt. Au clavier, prenez les flèches. Les Wattouat s’écartent de lui : passez derrière eux et poussez-les vers l’entrée.'],
      ['Par trois, c’est mieux', 'Chaque Wattouat vaut 1 point, le rose 3. Quand trois entrent à la suite, vous gagnez un point de plus.'],
      ['Le dormeur', 'Rien ne le fait bouger de loin : venez tout près pour le réveiller.'],
      ['Rocabot veut jouer', 'Un « ! » annonce d’où il surgit. Foncez vers lui, ou il disperse le troupeau.'],
      ['Six prés différents', 'Rochers, eau, murets, souches et foin arrêtent tout le monde. Cherchez les ponts et les passages.'],
    ],
    friend: { question: 'Qui sera votre berger ?', missing: 'Il faut un ami au ranch pour garder le troupeau.', qualities: ['speed', 'technique'] },
    attraction: { wish: 'garder les Wattouat', hard: 'L’orage gronde : le tonnerre disperse le troupeau, Rocabot vient plus souvent, et les Wattouat courent plus vite.', unit: 'point', medalAt: { bronze: 8, silver: 16, gold: 24 }, hardMedalAt: { bronze: 9, silver: 17, gold: 25 } },
    cast: ['pokemon_0179', 'pokemon_0744', 'pokemon_0181'],
    shinyCast: ['pokemon_0179'],
  },
  dance: {
    title: 'Danse',
    goal: 'Dansez sur les notes qui descendent la piste, jusqu’au bout du morceau.',
    rules: [
      ['Suivez la musique', 'Chaque note descend son couloir. Touchez la dalle au moment où elle s’y pose ; au clavier, prenez les quatre flèches.'],
      ['Pile sur le temps', 'Bien au milieu, le pas est parfait. Une étoile compte double. Enchaînez huit pas, et toute la plage vient danser !'],
      ['La ronde', 'Quand les tambours arrivent, touchez n’importe où, le plus vite possible, pour remplir la jauge.'],
      ['Gare aux Krabby', 'Ils traversent la piste à leur tour : laissez-les passer, ils pincent !'],
    ],
    tiers: ['Un air tranquille, une note par temps, et pas de Krabby.', 'Le rythme s’accélère, et des Krabby se glissent entre les notes.', 'Un morceau endiablé, des notes très serrées, et des Krabby partout.'],
    friend: null,
    cast: ['pokemon_0098', 'pokemon_0054', 'pokemon_0116', 'pokemon_0393'],
  },
  smash: {
    title: 'Casse-rochers',
    goal: 'Cassez les rochers qui dévalent la pente avant qu’ils ne vous échappent.',
    rules: [
      ['Au bon moment', 'Quand un rocher entre dans son cercle de galets, touchez ou cliquez son couloir. Au clavier, les flèches vous décalent d’un couloir, et Espace frappe sur place.'],
      ['Gardez la série', 'Pile au centre, c’est parfait : 3 points. Huit rochers de suite comptent double, vingt comptent triple ! Un coup dans le vide le fait trébucher un instant.'],
      ['Regardez bien', 'Un rocher fendu demande deux coups. Une géode pleine de cristaux vaut 5 points, et il en tombe tout un filon à la fin !'],
      ['Pas touche !', 'Laissez passer les Voltorbe : ils explosent, et la série repart de zéro.'],
    ],
    tiers: ['Des rochers un par un, et aucun Voltorbe.', 'Ils tombent plus vite, et des Voltorbe se glissent parmi eux.', 'Une avalanche : des rochers par deux, et des Voltorbe partout.'],
    friend: null,
    cast: ['pokemon_0100'],
  },
  climb: {
    title: 'Escalade',
    goal: 'Grimpez jusqu’au sommet en 45 secondes.',
    rules: [
      ['De prise en prise', 'Touchez ou cliquez une des prises éclairées, juste au-dessus de lui. Au clavier, prenez les flèches gauche, haut et droite.'],
      ['Lisez la paroi', 'Certaines prises ne mènent nulle part : regardez plus haut avant de choisir.'],
      ['Chaque prise compte', 'La terre s’effrite vite, un champignon vous lance trois prises plus haut, et une baie va au panier du ranch.'],
      ['Attention, dessous !', 'Des traits rouges préviennent qu’une pierre va tomber : changez de colonne.'],
    ],
    tiers: ['72 mètres, des prises solides, et rien qui tombe.', '80 mètres, plus de terre, et des pierres qui tombent.', '86 mètres, la brume cache le sommet, et il pleut des pierres.'],
    friend: null,
  },
  bridge: {
    title: 'Pont de corde',
    goal: 'Traversez le pont sans le laisser basculer.',
    rules: [
      ['Gardez l’équilibre', 'Il avance tout seul, et le pont tangue. S’il penche, poussez de l’autre côté : avec la souris, le doigt, ou les flèches gauche et droite.'],
      ['Des planches manquent', 'Penchez-le du côté où il reste du bois avant d’arriver au trou. Une planche fendue cède quand il approche.'],
      ['Le vent se lève', 'Une flèche montre où il va souffler : résistez en poussant contre lui.'],
      ['Soufflez un peu', 'Sur un piton, il ne risque rien. Au bord du pont, des baies attendent les plus adroits.'],
    ],
    duo: 'Ils marchent l’un derrière l’autre, encordés, et penchent ensemble. Devant un trou, restez du bon côté jusqu’à ce que le second soit passé !',
    tiers: ['Un pont calme, quelques planches en moins.', 'Plus long, plus de trous, et le vent souffle plus fort.', 'Le pont se balance sans arrêt, et les bourrasques s’enchaînent.'],
    friend: null,
    cast: ['pokemon_0021'],
  },
  slide: {
    title: 'Glissade',
    goal: 'Descendez la piste en luge jusqu’au chalet, le plus vite possible.',
    rules: [
      ['Dirigez la luge', 'Elle descend toute seule et suit la souris, ou le doigt. Au clavier, prenez les flèches gauche et droite.'],
      ['Passez les portes', 'Entre deux fanions, vous gagnez de l’élan, jusqu’à six fois de suite. Une porte manquée vous en fait perdre la moitié, et ajoute une seconde au chrono.'],
      ['Évitez, sautez', 'Un rocher vous change en boule de neige ! Un tremplin vous fait voler par-dessus.'],
      ['Restez sur la piste', 'La poudreuse des bords freine beaucoup. Les pentes raides, elles, font filer la luge.'],
    ],
    tiers: ['Une piste large, peu d’obstacles.', 'De la glace où l’on dérape, et des Obalie qui roulent en travers.', 'Une avalanche vous poursuit : si vous traînez, elle vous emporte !'],
    friend: null,
    cast: ['pokemon_0363'],
  },
  cart: {
    title: 'Wagonnet',
    goal: 'Rapportez un maximum de cristaux jusqu’au bout de la mine.',
    rules: [
      ['Sautez !', 'Le wagonnet roule tout seul. Touchez l’écran, cliquez ou appuyez sur Espace pour sauter ; tenez pour aller plus haut.'],
      ['Regardez la voie', 'Sautez par-dessus les trous et les éboulis. Un éboulis, un Nosferapti ou une chute coûtent cinq cristaux.'],
      ['Restez en bas', 'Des Nosferapti volent à hauteur de saut : passez dessous sans sauter.'],
      ['La voie du haut', 'Un cristal bleu vaut 1, un violet vaut 3. Les violets attendent sur les voies hautes et au bout des tremplins. Un filon ramassé en entier rapporte 4 cristaux de plus.'],
    ],
    tiers: ['Une bonne allure et de petits trous.', 'Plus vite, des trous plus larges et des éboulis sous les voies hautes.', 'La mine est dans le noir : votre lanterne n’éclaire que quelques mètres devant vous.'],
    friend: null,
    cast: ['pokemon_0041'],
  },
  fight: {
    title: 'Boules de neige',
    goal: 'Touchez ceux d’en face avec vos boules de neige avant la fin du temps.',
    rules: [
      ['Visez, relâchez', 'Tenez appuyé : votre Pokémon se dresse et vise. Suivez une cible, puis relâchez pour lancer.'],
      ['À l’abri !', 'Relâché, il se baisse derrière le fort et rien ne l’atteint. Un « ! » au-dessus d’une tête annonce une boule : lancez vite et baissez-vous.'],
      ['La grosse boule', 'Tenez un peu plus longtemps : la boule grossit et éclabousse tout autour. De quoi en toucher deux d’un coup !'],
      ['La série', 'Au bout de trois touches sans rater, chacune compte double. Une boule perdue ou reçue remet la série à zéro. Ceux que vous touchez se méfient : changez de cible ! À la fin, tout le monde sort : lancez !'],
    ],
    duo: 'Un fort chacun ! Touchez à gauche ou à droite pour choisir qui lance. Si l’un est visé, faites lancer l’autre pendant qu’il se baisse.',
    tiers: ['Peu de monde en face, et chacun prend son temps.', 'Des coureurs traversent la clairière : ils valent 2 points.', 'Dans la tempête, Charibari pousse des boules géantes : cassez-les avant qu’elles n’arrivent !'],
    friend: null,
    cast: ['pokemon_0225', 'pokemon_0238', 'pokemon_0363', 'pokemon_0399', 'pokemon_0401', 'pokemon_0417', 'pokemon_0506', 'pokemon_0531', 'pokemon_0580', 'pokemon_0582', 'pokemon_0659', 'pokemon_0728', 'pokemon_0878'],
  },
  bricks: {
    title: 'Casse-briques',
    goal: 'Renvoyez la boule de lave avec le bouclier et démolissez le mur.',
    rules: [
      ['Lancez la boule', 'Une flèche se balance : touchez, cliquez ou appuyez sur Espace quand elle pointe là où vous voulez tirer.'],
      ['Suivez la boule', 'Déplacez-le avec la souris, le doigt ou les flèches pour qu’il soit dessous quand elle revient.'],
      ['Visez avec le bouclier', 'Au milieu, elle repart tout droit. Sur le bord, elle file de côté.'],
      ['Chaque bloc a son secret', 'Le basalte demande deux coups, le magma explose, et l’idole dorée lâche un trésor.'],
      ['Attrapez les trésors', 'Glissez le bouclier dessous : une boule de plus, un grand bouclier, ou une boule ardente qui traverse tout.'],
      ['Une boule perdue ?', 'Une autre arrive aussitôt, mais trois blocs repoussent dans le mur.'],
    ],
    duo: 'Deux petits boucliers en miroir : quand l’un va à gauche, l’autre va à droite. Et chacun lance sa boule !',
    tiers: ['Un mur, une boule.', 'Un Limagma se promène devant le mur et renvoie la boule.', 'Un Magby rebâtit le mur derrière vous : dépêchez-vous !'],
    friend: null,
    cast: ['pokemon_0218', 'pokemon_0240'],
  },
  floor: {
    title: 'Le sol est en lave',
    goal: 'Sautez de colonne en colonne pour cueillir les baies au-dessus de la lave.',
    rules: [
      ['Sautez', 'Touchez une colonne voisine, ou la direction où aller. Au clavier, les quatre flèches.'],
      ['Ne restez pas en place', 'Une colonne tremble dès qu’il s’y pose, rougeoie, puis coule. Elle remonte un peu plus tard.'],
      ['Cueillez les baies', 'Une baie vaut 1 point. La dorée en vaut 3, mais elle disparaît vite ! À la fin, il en pleut.'],
      ['S’il tombe', 'Il ressort d’un bond, le derrière fumant, avec 2 points de moins.'],
    ],
    tiers: ['La lave, et rien d’autre.', 'Des boules de feu tombent : fuyez les cercles rouges.', 'La lave monte par rangées entières. Quand une rangée rougeoie, quittez-la !'],
    friend: null,
    cast: ['pokemon_0218', 'pokemon_0240', 'pokemon_0322'],
  },
  arm: {
    title: 'Bras de fer',
    goal: 'Tête contre tête, poussez vos trois adversaires hors du cercle.',
    rules: [
      ['Poussez en rythme', 'Un anneau se referme sur les deux têtes. Appuyez quand il touche le petit cercle doré. Au clavier, la barre d’espace fait pareil.'],
      ['Un seul essai', 'Trop tôt, et la poussée est perdue. Trois poussées parfaites de suite donnent un grand coup de tête !'],
      ['Gardez du souffle', 'Appuyer n’importe quand l’épuise. À bout de souffle, tapotez vite pour récupérer.'],
      ['Il charge !', 'L’anneau est rouge ? Restez appuyé jusqu’au choc : il rebondit, et vous gagnez du terrain.'],
      ['Trois adversaires', 'Le premier pousse tout droit, le deuxième adore charger, le troisième pousse deux fois de suite. Une victoire suffit pour le bronze.'],
    ],
    tiers: ['Des adversaires bien patients.', 'L’anneau fait parfois une pause en chemin : ne vous laissez pas avoir !', 'Plus vite, plus fort, et encore plus de feintes.'],
    friend: null,
    cast: ['pokemon_0322', 'pokemon_0776', 'pokemon_0324', 'pokemon_0240', 'pokemon_0554', 'pokemon_0909', 'pokemon_0004', 'pokemon_0498', 'pokemon_0155'],
  },
  echo: {
    title: 'Écho des cristaux',
    goal: 'Faites chanter les cristaux en les touchant quand l’onde de sa voix les traverse.',
    rules: [
      ['Il chante, l’onde part', 'Un cercle blanc s’élargit autour de lui. Les cristaux qui clignotent attendent leur tour.'],
      ['Touchez au bon moment', 'Touchez le cristal à l’instant où l’onde le traverse : l’anneau autour de lui devient doré. Au clavier, la barre d’espace suffit.'],
      ['Pile ou bien', '« Pile » rapporte 2 points, « Bien » en rapporte 1.'],
      ['Illuminez la grotte', 'Au bout de six notes de suite, chacune vaut 1 point de plus, et 2 au bout de quatorze. Une note dans le vide casse la série.'],
    ],
    duo: 'Ils se répondent d’un bout à l’autre de la salle : l’onde de l’un est blanche, celle de l’autre dorée, et elles se croisent. Suivez les deux !',
    tiers: ['L’onde part, et c’est tout.', 'L’écho rebondit sur les parois : rejouez les cristaux dans l’autre sens.', 'Tout va plus vite, et les cristaux ternes sont fêlés : n’y touchez pas !'],
    friend: null,
  },
  lamp: {
    title: 'Lampe',
    goal: 'Des petits se sont perdus dans le noir : retrouvez-les et ramenez-les à la sortie.',
    rules: [
      ['Guidez-le avec la lanterne', 'Il marche vers votre lumière : tenez-la là où il doit aller. Au clavier, les flèches gauche et droite le font tourner.'],
      ['Cherchez les yeux', 'Deux points brillent dans le noir : un petit est là. Passez près de lui, il se met dans la file. La flèche dorée montre le plus proche.'],
      ['Ramenez la file', 'La flèche bleue indique la sortie. Seuls ceux qui la passent comptent !'],
      ['Gardez de l’huile', 'La lumière baisse avec le temps. Les champignons lumineux la ravivent.'],
    ],
    tiers: ['Une promenade dans le noir.', 'Des Sonistrelle dorment : trop de lumière les réveille, et elles soufflent la flamme !', 'Réveillées, elles font fuir le dernier de la file.'],
    friend: null,
    cast: ['pokemon_0714', 'pokemon_0104', 'pokemon_0194', 'pokemon_0529', 'pokemon_0607', 'pokemon_0969'],
  },
  skate: {
    title: 'Patinage',
    goal: 'Libérez les baies prises dans la glace en traçant des boucles autour d’elles.',
    rules: [
      ['Faites-le glisser', 'Il suit la souris, ou le doigt, et laisse une trace sur la glace. Au clavier, les flèches gauche et droite le font tourner.'],
      ['Refermez la boucle', 'Tournez autour d’une baie, puis recoupez votre trace : le glaçon éclate. La trace s’efface vite, ne traînez pas.'],
      ['Voyez grand', 'Deux baies dans la même boucle valent 2 points chacune, trois en valent 3, quatre en valent 4 ! L’étoile compte triple, et la glace en est pleine à la fin.'],
      ['Attention aux trous', 'Là où la glace s’est rompue, l’eau est noire. S’il tombe dedans, il perd sa trace et un peu de temps.'],
    ],
    tiers: ['La glace est à vous.', 'D’autres patineurs coupent votre trace, et des glaçons dérivent.', 'La glace cède à l’intérieur de vos boucles : choisissez bien où tourner !'],
    friend: null,
    cast: ['pokemon_0580', 'pokemon_0363'],
  },
  ...FAIR_INFO,
  ...DUEL_INFO,
};

/** Temps d'attente avant le signal de départ, en secondes. */
export const READY_TIME = 1.3;
const GO_TIME = 0.7;

/** « Prêt ? », puis « Partez ! » qui s'envole quand le jeu a déjà commencé. */
export function drawSignal(stage: Stage, elapsed: number, y: number): void {
  if (elapsed < READY_TIME) stage.text('Prêt ?', stage.width / 2, y, { size: 36 + Math.max(0, 0.2 - elapsed) * 60 });
  else if (elapsed < READY_TIME + GO_TIME) {
    const age = (elapsed - READY_TIME) / GO_TIME;
    stage.text('Partez !', stage.width / 2, y - age * 10, { size: 44 + age * 6, color: '#ffe873', alpha: 1 - age ** 3 });
  }
}

/** Dernières secondes d'une partie au chronomètre : tout s'emballe, pour finir en beauté. */
export const FINALE = 9;
const SHOUT_TIME = 1.5;

/** Le bouquet final s'annonce en grand, puis les trois dernières secondes se comptent. */
export function drawFinale(stage: Stage, left: number, words: string, y: number): void {
  if (left <= 0 || left > FINALE) return;
  const age = (FINALE - left) / SHOUT_TIME;
  const size = Math.min(40, (stage.width - 24) / (words.length * 0.5));
  if (age < 1) stage.text(words, stage.width / 2, y - age ** 3 * 14, { size: size * (1 + Math.max(0, 0.12 - age) * 5), color: '#ffe873', alpha: Math.min(1, (1 - age) * 4) });
  if (left > 3) return;
  const part = left % 1;
  stage.text(String(Math.ceil(left)), stage.width / 2, y, { size: 40 + part * 22, color: '#fffdf5', alpha: 0.35 + part * 0.5 });
}

/** Score à atteindre pour chaque médaille. */
export function medalsOf(game: MinigameId, difficulty: number): Record<Medal, number> | null {
  const { medalAt = null, hardMedalAt = medalAt } = MINIGAME_INFO[game].attraction ?? {};
  return difficulty > 1 ? hardMedalAt : medalAt;
}

/** Médaille que vaut un score à une attraction. */
export function medalFor(game: MinigameId, points: number, difficulty = 1): Medal | null {
  const needed = medalsOf(game, difficulty);
  return (needed && [...MEDALS].reverse().find((medal) => points >= needed[medal])) ?? null;
}

const MEDAL_NAME: Record<Medal, string> = { bronze: 'le bronze', silver: 'l’argent', gold: 'l’or' };

/** Ce que vaut un score selon un barème allant de l'or au bronze : la médaille, le prochain but, et de quoi le rappeler. */
export function judge(scale: readonly (readonly [Medal, number])[], points: number): { medal: Medal | null; goal: string | null; advice: string } {
  const next = [...scale].reverse().find(([, needed]) => points < needed);
  return {
    medal: scale.find(([, needed]) => points >= needed)?.[0] ?? null,
    goal: next ? `${next[1]} points pour ${MEDAL_NAME[next[0]]}` : null,
    advice: next ? ` Il en faut ${next[1]} pour ${MEDAL_NAME[next[0]]}.` : '',
  };
}

/** Ce qu'il faut pour la médaille suivante d'une attraction, en deux mots : « 24 pour l'argent ». */
export function nextMedal(game: MinigameId, points: number, difficulty = 1): string {
  const needed = medalsOf(game, difficulty);
  return needed ? aim((['gold', 'silver', 'bronze'] as const).map((medal) => [medal, needed[medal]] as const), points) : '';
}

export const aim = (scale: readonly (readonly [Medal, number])[], points: number): string => judge(scale, points).goal?.replace('points ', '') ?? 'Médaille d’or !';

export const MEDAL_LABEL: Record<Medal, string> = { bronze: 'Médaille de bronze', silver: 'Médaille d’argent', gold: 'Médaille d’or' };

export const decorOf = ({ items }: GameContent, id: string): ItemDef | undefined => items.decorations.get(id);
