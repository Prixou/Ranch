import type { MinigameInfo } from '../minigame';

/** Les jeux de la fête foraine. */
export type StandId = 'guess' | 'claw' | 'whack' | 'bumper' | 'cans' | 'balloons' | 'striker' | 'cups' | 'pinball' | 'pusher' | 'hoops';

/** Ce que chaque stand a de particulier. */
type Notice = Omit<MinigameInfo, 'friend' | 'attraction' | 'tiers'> & {
  question: string;
  wish: string;
  unit?: string;
  /** Points pour le bronze, l'argent et l'or ; absents, les médailles vont aux trois premiers ; `null` : des lots, ni points ni médailles. */
  medals?: readonly [number, number, number] | null;
};

const stand = ({ question, wish, unit = 'point', medals, ...info }: Notice): MinigameInfo => ({
  ...info,
  friend: { question, missing: 'Il faut un ami au ranch pour jouer : venez avec lui !', qualities: [] },
  attraction: { wish, unit, medalAt: medals === null ? null : { bronze: medals?.[0] ?? 3, silver: medals?.[1] ?? 2, gold: medals?.[2] ?? 1 }, isRanked: medals === undefined },
});

/** Celui qui tient chaque stand : il se montre aussi dans le jeu. */
export const HOSTS: Record<StandId, string> = {
  guess: 'melimelo',
  claw: 'ronin',
  whack: 'toctoc',
  bumper: 'pagaille',
  cans: 'virgule',
  balloons: 'voltige',
  striker: 'menhir',
  cups: 'larcin',
  pinball: 'bille',
  pusher: 'pepite',
  hoops: 'rebond',
};

/** Peluches de la machine à pinces, pilotes des autos, et animaux qui se promènent sur le flipper. */
export const PLUSHES = ['soufflin', 'nuance', 'bambou', 'pompon', 'bouee', 'flocon', 'octobre', 'borea'] as const;
export const DRIVERS = ['frange', 'avalanche', 'comete', 'hargne', 'panique'] as const;
export const ROLLERS = ['bajoue', 'sursaut', 'paillette', 'grelot'] as const;

export const FAIR_INFO: Record<StandId, MinigameInfo> = {
  guess: stand({
    title: 'Quel est cet animal ?',
    goal: 'Reconnaissez un maximum d’animaux cachés derrière le drap.',
    rules: [
      ['Choisissez son nom', 'Regardez bien l’ombre, puis touchez la bonne pancarte : 2 points. Ses couleurs reviennent toutes seules au bout de 4 secondes, et il ne vaut plus que 1 point.'],
      ['Des surprises', 'Parfois il défile, tourne sur lui-même, ou ne se montre qu’à la lueur d’une lampe ou de tout près.'],
      ['Un doute ?', 'Touchez votre ami : il retire deux mauvais noms, deux fois par partie. Une erreur coûte 2 secondes.'],
    ],
    question: 'Qui vous soufflera les réponses ?',
    wish: 'jouer aux devinettes',
    medals: [4, 10, 18],
    cast: [HOSTS.guess],
  }),
  claw: stand({
    title: 'Machine à pinces',
    goal: 'Sortez jusqu’à trois lots de la machine, en cinq coups de pince.',
    rules: [
      ['Visez, lâchez', 'La pince suit votre doigt ou la souris. Quand elle ne se balance plus, relâchez, cliquez ou appuyez sur Espace : elle descend.'],
      ['Refermez-la vous-même', 'Touchez ou cliquez encore quand le bout des griffes s’allume en vert, autour du lot.'],
      ['Mal pris, il glisse', 'Trop tôt, trop tard ou de travers, le lot peut retomber dans le tas. Vous avez cinq coups, sans limite de temps.'],
      ['Trois lots au plus', 'Chaque lot sorti va dans le tiroir, et la partie continue. Une capsule contient une petite décoration. Plus rare : une peluche. Presque introuvable : la capsule dorée.'],
    ],
    question: 'Qui vous encouragera ?',
    wish: 'essayer la machine à pinces',
    medals: null,
    cast: [HOSTS.claw, ...PLUSHES],
  }),
  whack: stand({
    title: 'Tape-Taupe',
    goal: 'Tapez sur les taupes dès qu’elles sortent de leur trou.',
    rules: [
      ['Tapez !', 'Touchez ou cliquez sur chaque taupe avant qu’elle ne rentre. Une dorée vaut 3 points. À la fin, elles sortent de partout !'],
      ['Trois coups', 'Têtu ne recule jamais : il faut le taper trois fois, pour 5 points.'],
      ['Pas Nuance !', 'Elle passe juste la tête pour regarder. La toucher vous coûte 3 points.'],
      ['Sans rater', 'Cinq coups réussis de suite doublent vos points, douze les triplent. Un coup dans le vide, et tout est à refaire.'],
      ['La farandole', 'De temps en temps, elles sortent l’une après l’autre, de trou en trou. La dernière est dorée !'],
    ],
    question: 'Qui tiendra le maillet avec vous ?',
    wish: 'taper des taupes',
    medals: [50, 125, 175],
    cast: [HOSTS.whack, 'boussole', 'tetu', 'nuance'],
  }),
  bumper: stand({
    title: 'Autos tamponneuses',
    goal: 'Finissez premier des six pilotes, en percutant les autres par-derrière.',
    rules: [
      ['Guidez-le', 'Son auto suit votre doigt ou la souris. Au clavier, les flèches tournent.'],
      ['Foncez !', 'Touchez ou cliquez vers une auto : la vôtre bondit dessus. La jauge sous l’auto dit quand le boost est prêt. Au clavier, Espace.'],
      ['Visez le dos', 'Dans le dos, 3 points, et le boost revient aussitôt. Sur le côté, 1 point. Le dossier du siège est à l’arrière.'],
      ['De face, rien', 'Quand deux autos se cognent de face, personne ne gagne de point.'],
      ['Un « ! »', 'Cette auto vous vise : échappez-vous. Si elle vous touche, elle marque, mais vous ne perdez aucun point.'],
      ['Le classement', 'En haut, les six pilotes dans l’ordre. Les trois premiers à la fin gagnent une médaille.'],
      ['Le turbo', 'L’éclair fait filer trois secondes celui qui le ramasse. Soyez plus rapide que les autres !'],
    ],
    question: 'Qui conduira ?',
    wish: 'conduire une auto tamponneuse',
    cast: [HOSTS.bumper, ...DRIVERS],
  }),
  cans: stand({
    title: 'Chamboule-tout',
    goal: 'Faites tomber un maximum de boîtes avec douze balles.',
    rules: [
      ['Tirez, lâchez', 'Tirez la balle en arrière comme avec un lance-pierre : les points montrent où elle va. Puis lâchez.'],
      ['Visez le bas', 'Une boîte sans appui tombe toute seule. Une étagère vidée rapporte 3 points de plus.'],
      ['Strike !', 'Tout faire tomber d’un seul coup vous rend votre balle.'],
      ['Un sursaut !', 'Une gerboise se cache parfois parmi les boîtes : touchez-la, elle bondit et fait tout sauter autour d’elle.'],
      ['Au clavier', 'Espace fait danser une mire devant les boîtes. Appuyez encore quand elle est au bon endroit.'],
    ],
    question: 'Qui lancera avec vous ?',
    wish: 'jouer au chamboule-tout',
    medals: [8, 24, 40],
    cast: [HOSTS.cans, 'sursaut'],
  }),
  balloons: stand({
    title: 'Tir aux ballons',
    goal: 'Éclatez les ballons à coups de fléchettes, avant qu’ils ne s’envolent.',
    rules: [
      ['Lancez une fléchette', 'Touchez ou cliquez sur un ballon : la fléchette y file et l’éclate. Une fléchette, un ballon : 1 point.'],
      ['La couleur de Voltige', 'La pancarte montre la couleur qu’elle demande : ces ballons-là valent 3 points. Elle en change souvent, gardez un œil dessus ! À la fin, c’est le grand lâcher !'],
      ['Les plus précieux', 'Un ballon doré vaut 5 points. L’arc-en-ciel fait éclater tout ce qui l’entoure.'],
      ['Pas Ombrelle !', 'Cette méduse flotte parmi les ballons : la viser vous coûte 5 points.'],
    ],
    question: 'Qui tirera avec vous ?',
    wish: 'éclater des ballons',
    medals: [70, 120, 170],
    cast: [HOSTS.balloons, 'ombrelle'],
  }),
  striker: stand({
    title: 'Cloche de force',
    goal: 'Frappez huit fois le plus fort possible, jusqu’à la cloche.',
    rules: [
      ['Au bon moment', 'Touchez, cliquez ou appuyez sur Espace quand la jauge est au plus haut. Elle change d’allure à chaque coup, et jamais dans le même ordre.'],
      ['La cloche !', 'Plus il frappe juste, plus le curseur monte : jusqu’à 10 points, et 5 de plus si la cloche sonne.'],
      ['Sa Puissance', 'Un ami puissant fait sonner la cloche même si vous n’êtes pas parfait. Sa Puissance se lit sur sa fiche, au ranch.'],
    ],
    question: 'Qui frappera ?',
    wish: 'faire sonner la cloche',
    medals: [30, 50, 72],
    cast: [HOSTS.striker],
  }),
  cups: stand({
    title: 'Les trois gobelets',
    goal: 'Suivez des yeux le gobelet qui cache la baie.',
    rules: [
      ['Regardez bien', 'Larcin cache une baie sous un gobelet, puis il range tout ailleurs, de plus en plus vite.'],
      ['Où est-elle ?', 'Quand tout s’arrête, touchez le bon gobelet.'],
      ['Trois essais', 'Vous pouvez vous tromper deux fois. À la troisième, c’est fini. Méfiez-vous de ses feintes !'],
    ],
    question: 'Qui gardera l’œil ouvert avec vous ?',
    wish: 'jouer aux gobelets',
    unit: 'manche',
    medals: [2, 5, 8],
    cast: [HOSTS.cups],
  }),
  pinball: stand({
    title: 'Flipper',
    goal: 'Gardez la bille en jeu et envoyez-la sur les animaux.',
    rules: [
      ['Les batteurs', 'Touchez la moitié gauche ou droite de l’écran. Au clavier, les flèches, ou Espace pour les deux.'],
      ['Attrapez-les !', 'Un animal touché file se cacher : 10 points, et un autre arrive.'],
      ['La rampe', 'Lancez la bille dedans : elle remonte vers les étoiles, et vos points augmentent. Les quatre étoiles allumées font de même.'],
      ['Les gardiens', 'Votre ami et un cloporte roulé en boule veillent sur les couloirs du bord : chacun renvoie la bille une fois. Quatre animaux attrapés les font revenir.'],
      ['Trois billes', 'Entre les batteurs ou dans un couloir fléché de rouge, la bille est perdue. À la troisième, c’est fini. Si aucun batteur ne l’a touchée, elle revient.'],
    ],
    question: 'Qui jouera avec vous ?',
    wish: 'jouer au flipper',
    medals: [100, 200, 350],
    cast: [HOSTS.pinball, ...ROLLERS, 'pelote'],
  }),
  pusher: stand({
    title: 'Machine à pièces',
    goal: 'Faites tomber les capsules et les médailles devant vous et, plus rare, le ticket d’or. La machine reste comme vous la laissez, d’une visite à l’autre.',
    rules: [
      ['Lâchez une pièce', 'Le bec doré va et vient tout seul. Touchez, cliquez ou appuyez sur Espace quand il passe au bon endroit. Maintenez pour verser, ou touchez « ×10 ».'],
      ['Jusqu’au bord', 'Le poussoir fait tout avancer. Ce qui tombe devant est à vous : les pièces retournent dans le gobelet, une capsule contient des festidollars pour la boutique, et un ticket d’or donne un objet qu’on ne trouve qu’ici. Dans les trous des côtés, c’est perdu.'],
      ['L’anneau allumé', 'Une pièce qui passe dedans allume les ampoules bien plus vite. Toutes allumées, les trois rouleaux tournent.'],
      ['Les rouleaux', 'Trois symboles pareils : pluie de pièces, côtés fermés, médaille, capsule… ou le gros lot, que nourrissent les pièces perdues.'],
      ['Les huit médailles', 'Elles s’accrochent au fond de la machine et y restent. Les huit réunies donnent un grand lot, que l’on ne trouve nulle part ailleurs.'],
      ['Tant qu’il y a des pièces', 'Tous vos seaux sont versés dans le gobelet : on joue jusqu’à la dernière pièce, et on revient quand on en rachète. Partez quand vous voulez, tout vous attend. Une pièce d’or en vaut 3, une gemme 6.'],
    ],
    question: 'Qui vous portera chance ?',
    wish: 'jouer à la machine à pièces',
    medals: null,
    cast: [HOSTS.pusher],
  }),
  hoops: stand({
    title: 'Basket',
    goal: 'Marquez un maximum de paniers en 45 secondes.',
    rules: [
      ['Lancez', 'Posez le doigt sur le ballon et glissez vers le panier, d’un geste vif. À la souris, pareil.'],
      ['Rien que le filet', 'Un tir parfait, sans toucher l’arceau, vaut 3 points au lieu de 2.'],
      ['Le chariot', 'Tous les cinq ballons, le chariot roule ailleurs : ajustez votre geste. Le cinquième est doré, il compte double.'],
      ['En feu !', 'Trois paniers de suite enflamment le ballon : chaque panier compte double jusqu’au prochain raté. À la fin, tous les ballons sont dorés !'],
      ['Il bouge !', 'Après quelques paniers, le panneau se met à glisser : visez là où il sera.'],
      ['Les feintes', 'Le panneau tremble ? Il va s’arrêter net, faire demi-tour ou un crochet. Marquez pendant la feinte : 2 points de plus.'],
    ],
    question: 'Qui jouera avec vous ?',
    wish: 'jouer au basket',
    medals: [30, 72, 130],
    cast: [HOSTS.hoops],
  }),
};
