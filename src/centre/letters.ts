import { chance, pick, randomBetween } from '../core/math';
import type { Character, Household, LetterGift, LetterRecord, MailConfig, OldFriend } from '../core/types';
import { householdTitle } from './families';

/** Lieux des photos jointes aux lettres ; chacun est composé dans src/render/postcard.ts. */
export type PhotoPlace =
  | 'hall' | 'cushion' | 'train' | 'home' | 'cake' | 'portrait'
  | 'race' | 'street' | 'curtain' | 'hideout' | 'shelf' | 'snack' | 'socks' | 'ball' | 'thunder' | 'vacuum'
  | 'morning' | 'neighbours' | 'drawers' | 'rain' | 'gate' | 'nap' | 'sofa' | 'watering' | 'evening' | 'teddy'
  // Chez papi, et devant la boîte aux lettres
  | 'cards' | 'trolley' | 'funfair' | 'tulips' | 'pancakes' | 'napping' | 'armchair' | 'waiting' | 'leaving' | 'wall' | 'feast' | 'letterbox';

/** Un texte, et le lieu de la photo qui l’accompagne. */
type Template = readonly [text: string, place: PhotoPlace];

/** Attente d’une famille avant chaque lettre, en jours du ranch : la première rassure dès le lendemain, les autres donnent des nouvelles de loin en loin. */
const DELAYS: readonly (readonly [number, number])[] = [[1, 1], [4, 6], [10, 14], [20, 28]];
/** Passé autant de jours, « le premier soir à la maison » n’est plus une nouvelle. */
const FIRST_NEWS = 4;
const LETTERS_PER_FAMILY = DELAYS.length;
/** Chance que le facteur choisisse la famille la plus récente, encore tout émue, avant les autres. */
const FRESH = 0.65;

/** Jour de la lettre suivante ; `null` quand la famille a tout raconté. */
export const nextLetterOn = (sent: number, today: number): number | null => (DELAYS[sent] ? today + Math.round(randomBetween(...DELAYS[sent])) : null);

/** Ceux qui écrivent sans avoir de Pokémon confié : la lettre porte leur nom à sa place. */
const FRIENDS = { papi: 'Papi', postman: 'Le facteur', lucette: 'Lucette' } as const;
export type Friend = keyof typeof FRIENDS;
export const isFriend = (uid: string): uid is Friend => uid in FRIENDS;
export const nameOf = (friend: Friend): string => FRIENDS[friend];

/** Une seule lettre par matin : d’abord une famille dont c’est la toute première, le plus souvent, sinon l’une des autres. */
export function pickSender<Entry extends { letters: number; confidedAt: number }>(due: readonly Entry[]): Entry | undefined {
  const fresh = due.filter(({ letters }) => letters === 0).sort((a, b) => b.confidedAt - a.confidedAt)[0];
  return fresh && chance(FRESH) ? fresh : pick(due);
}

/** Très rarement, un merci glissé dans l’enveloppe. `keepsakes` : meubles déjà reçus ; on n’en reçoit un deux fois qu’après les avoir tous. */
export function drawGift({ giftChance, furnitureShare, furniture, coins }: MailConfig, stars: number, keepsakes: readonly string[]): LetterGift | null {
  if (!chance(giftChance[stars - 1] ?? 0)) return null;
  const fresh = furniture.filter((id) => !keepsakes.includes(id));
  const item = chance(furnitureShare) ? pick(fresh.length > 0 ? fresh : furniture) : undefined;
  return item ? { kind: 'decor', item } : { kind: 'coins', amount: Math.round(randomBetween(...coins) / 10) * 10 };
}

/** Lettre à écrire ensuite : une famille qui a attendu son tour trop longtemps ne raconte plus l’arrivée. */
export const letterToWrite = (sent: number, daysSince: number): number => (sent === 0 && daysSince > FIRST_NEWS ? 1 : sent);

const FIRST: readonly Template[] = [
  ['{nom} a visité toutes les pièces, puis s’est endormi au milieu du couloir. Il est déjà chez lui.', 'hall'],
  ['Premier soir à la maison : {nom} a choisi son coin, et personne n’a osé le contredire.', 'cushion'],
  ['Le voyage s’est très bien passé. {nom} a regardé le paysage tout du long.', 'train'],
  ['À peine arrivé, {nom} a fait le tour du jardin, puis il s’est assis au milieu, comme pour dire : c’est bon, je reste.', 'gate'],
  ['{nom} a mangé de bon appétit, puis il a reniflé tout le monde, un par un. On a tous été acceptés.', 'snack'],
  ['On avait préparé un beau panier pour {nom}. Il dort à côté, mais il dort bien.', 'nap'],
  ['{nom} a regardé par la fenêtre jusqu’au soir. Puis il est venu s’asseoir avec nous, tout près.', 'curtain'],
  ['Ce matin, {nom} attendait devant la porte de la cuisine. Il a déjà ses habitudes.', 'snack'],
  ['Tout le monde voulait dormir avec {nom}. C’est lui qui a choisi, et il a choisi le tapis.', 'cushion'],
];

const LAST: readonly Template[] = [
  ['Voilà déjà un bon moment que {nom} vit avec nous. On ne se souvient plus très bien de la vie d’avant.', 'home'],
  ['Nous avons fêté l’arrivée de {nom} avec un grand gâteau. Il en a mangé la moitié.', 'cake'],
  ['{nom} a maintenant sa photo dans l’entrée, entre les grands-parents et la mer.', 'portrait'],
  ['On a mesuré {nom} contre le mur de la cuisine, à côté des enfants. Il a grandi, lui aussi.', 'portrait'],
  ['On ne vous écrit plus très souvent : c’est bon signe. {nom} va bien, et nous aussi.', 'sofa'],
  ['On a repeint la boîte aux lettres, avec tous nos noms dessus. Celui de {nom} est écrit en premier.', 'street'],
  ['Il n’y a rien de spécial à raconter, à part que {nom} est heureux, et que cela se voit.', 'home'],
];

/** L'enfant d'à côté écrit lui-même ses lettres, toujours dans le même ordre. */
const FROM_NEIGHBOUR: readonly Template[] = [
  ['{nom} dort au pied de mon lit. Cette nuit, j’ai vérifié trois fois qu’il était bien là. Il était bien là.', 'teddy'],
  ['La balle ne passe presque plus par-dessus la clôture : {nom} la rattrape avant. Presque.', 'ball'],
  ['Quand votre portail grince, {nom} lève la tête. Moi aussi. On joue à deviner qui arrive.', 'gate'],
  ['J’ai dessiné {nom} sur mon cahier d’école. À la place de la note, il y avait un cœur. Plus tard, j’aurai une auberge, moi aussi.', 'portrait'],
];

/** Deux inséparables sont partis ensemble : la lettre dit un mot de l'autre. */
const TOGETHER = ['{ami} ne le quitte pas d’une semelle.', '{ami} va très bien aussi : ils partagent tout, même le panier.', 'Et {ami} ? Juste à côté de lui, bien sûr.', 'Avec {ami}, ils ne font jamais rien l’un sans l’autre.'];

const THANKS = ['P.-S. : nous avons glissé quelque chose pour vous dans l’enveloppe.', 'Acceptez ce petit présent, vous l’avez bien mérité.', 'Voici de quoi vous remercier. Il y a tout notre cœur dedans.'];

/** Ce qui arrive à un Pokémon de ce caractère. */
const DAILY: Record<Character, readonly Template[]> = {
  fast: [
    ['{nom} arrive toujours à la porte avant nous. On a renoncé à faire la course.', 'race'],
    ['Le facteur a trouvé son maître : {nom} l’accompagne jusqu’au bout de la rue.', 'street'],
    ['On a voulu chronométrer {nom}, du portail à la cuisine. On n’a pas eu le temps de regarder la montre.', 'race'],
    ['{nom} va chercher le pain avec nous. Au retour, il nous attend déjà devant la maison.', 'street'],
  ],
  shy: [
    ['Au début {nom} restait derrière le rideau. Hier, il est venu s’asseoir à côté de nous.', 'curtain'],
    ['{nom} a montré sa cachette secrète à la petite dernière. C’est un grand honneur.', 'hideout'],
    ['{nom} a dit bonjour aux voisins. Enfin, il a cligné des yeux dans leur direction. C’est énorme.', 'neighbours'],
    ['Quand il y a du monde, {nom} s’assoit contre nos pieds. Alors on ne bouge plus de la soirée.', 'cushion'],
  ],
  greedy: [
    ['On a dû mettre les confitures plus haut. {nom} a appris à grimper.', 'shelf'],
    ['{nom} connaît l’heure du goûter mieux que l’horloge du salon.', 'snack'],
    ['On fait la cuisine à deux, maintenant. Nous préparons, et {nom} mange.', 'snack'],
    ['{nom} a goûté le savon. Il n’a pas aimé, mais il l’a fini.', 'drawers'],
  ],
  playful: [
    ['Toutes les chaussettes de la maison sont devenues des jouets. {nom} vous salue.', 'socks'],
    ['{nom} a inventé un jeu dont lui seul connaît les règles. Il gagne à chaque fois.', 'ball'],
    ['{nom} a caché cette lettre trois fois. Si vous la lisez, c’est que nous avons gagné.', 'socks'],
    ['On a joué à la balle jusqu’à la nuit. {nom} n’était pas fatigué. Nous, si.', 'ball'],
  ],
  wary: [
    ['L’orage a grondé, et {nom} est venu se blottir contre nous. On a veillé ensemble.', 'thunder'],
    ['{nom} n’a plus peur de l’aspirateur. Enfin, presque plus.', 'vacuum'],
    ['{nom} a mis des jours à traverser le salon. Aujourd’hui, il y fait la sieste.', 'nap'],
    ['{nom} ne mange plus dans son coin : il a maintenant sa place à table.', 'snack'],
  ],
  cheerful: [
    ['{nom} chante le matin. Faux, mais avec tellement de cœur.', 'morning'],
    ['Même les voisins viennent voir {nom} quand ils ont le cafard.', 'neighbours'],
    ['{nom} nous fait la fête à chaque retour, même quand on est juste sortis au jardin.', 'gate'],
    ['Le dimanche, {nom} réveille toute la maison. Personne n’arrive à lui en vouloir.', 'morning'],
  ],
  curious: [
    ['{nom} a ouvert tous les tiroirs. On a retrouvé une clé perdue depuis trois ans.', 'drawers'],
    ['{nom} passe des heures à regarder la pluie, comme s’il lisait un livre.', 'rain'],
    ['{nom} a démonté le réveil. Depuis, on se lève quand on veut.', 'drawers'],
    ['{nom} est resté une heure devant une fleur. On s’est assis à côté, et c’était bien.', 'watering'],
  ],
  clever: [
    ['{nom} sait ouvrir le portail. Il le referme aussi, heureusement.', 'gate'],
    ['{nom} fait semblant de dormir pour qu’on parle de lui.', 'nap'],
    ['{nom} a compris comment s’ouvre le placard à biscuits. On déménage le placard.', 'shelf'],
    ['On a voulu apprendre un tour à {nom}. C’est lui qui nous en a appris un.', 'ball'],
  ],
  strong: [
    ['{nom} a déplacé le canapé tout seul. Il est mieux là, en fait.', 'sofa'],
    ['Au jardin, {nom} porte les arrosoirs. Il en est très fier.', 'watering'],
    ['{nom} a rapporté toutes les courses en une seule fois. Et le petit dernier par-dessus.', 'street'],
    ['La vieille commode avait un tiroir coincé. {nom} l’a ouvert. Il ne se ferme plus.', 'drawers'],
  ],
  anxious: [
    ['{nom} vérifie chaque soir que tout le monde est rentré. Ensuite seulement, il dort.', 'evening'],
    ['Le doudou que vous aviez donné à {nom} ne le quitte plus.', 'teddy'],
    ['On laisse une petite lumière allumée dans le couloir. {nom} fait semblant que c’est pour nous.', 'hall'],
    ['{nom} garde une chaussette contre lui pour dormir. Toujours la même.', 'teddy'],
  ],
};

/** Ce qui arrive à un Pokémon de ce type. */
const BY_TYPE: Record<string, readonly Template[]> = {
  Normal: [['{nom} n’a rien fait d’extraordinaire cette semaine. C’était parfait.', 'nap']],
  Feu: [['On a rangé le radiateur. Avec {nom}, le salon est chaud tout l’hiver.', 'cushion'], ['{nom} a voulu allumer les bougies. Il nous reste une moitié de gâteau.', 'cake']],
  Eau: [['Depuis que {nom} est là, le jardin n’a plus jamais soif. Nous non plus : il vise mal.', 'watering'], ['{nom} a pris son bain tout seul. Puis le couloir a pris le sien.', 'hall']],
  Plante: [['Les plantes de la maison poussent toutes du côté où dort {nom}.', 'cushion'], ['{nom} passe ses matinées dans les fleurs. On l’arrose une fois sur deux, sans faire exprès.', 'watering']],
  Électrik: [['La lampe du salon s’allume quand {nom} rit. On n’achète plus d’ampoules.', 'sofa'], ['{nom} a regardé l’orage comme on regarde un vieil ami.', 'thunder']],
  Glace: [['Quand il fait chaud, toute la famille fait la sieste autour de {nom}.', 'nap']],
  Combat: [['{nom} s’entraîne avec les coussins. Les coussins perdent.', 'cushion']],
  Poison: [['Personne n’ose dire à {nom} qu’il sent un peu fort. On ouvre la fenêtre, et on l’aime.', 'curtain']],
  Sol: [['Le potager a été retourné en une nuit. Merci à {nom}, même si on avait déjà planté.', 'watering']],
  Vol: [['{nom} fait un tour au-dessus des toits chaque matin, puis il vient réclamer son petit-déjeuner.', 'morning'], ['Les volets s’ouvrent avec {nom}, maintenant. À six heures.', 'curtain']],
  Psy: [['{nom} sait ce qu’il y a au dîner avant nous.', 'snack']],
  Insecte: [['{nom} nous a montré une fleur que nous n’avions jamais vue. Elle était dans notre jardin.', 'watering']],
  Roche: [['{nom} sert de cale-porte, et il prend cela très au sérieux.', 'hall']],
  Spectre: [['On a cherché {nom} tout l’après-midi. Il était dans le mur.', 'hideout']],
  Dragon: [['{nom} garde le portail. Personne ne le lui a demandé, mais on se sent en sécurité.', 'gate']],
  Ténèbres: [['{nom} ne dort presque pas la nuit. Il veille sur nous depuis le jardin.', 'evening']],
  Acier: [['{nom} adore les cuillères. On mange beaucoup de tartines.', 'snack']],
  Fée: [['Depuis que {nom} est là, même l’oncle grognon sourit.', 'neighbours']],
};

interface Sending {
  /** Numéro de la lettre ; 0 pour la première. */
  sent: number;
  character: Character;
  types: readonly string[];
  nickname: string;
  family: string;
  who?: Household['who'];
  hasGift?: boolean;
  /** Le nom de son inséparable, adopté avec lui. */
  partner?: string;
  /** Où travaille le joueur : « à l’auberge », puis « au centre ». */
  place: string;
  /** Lettres déjà reçues : on ne raconte pas deux fois la même chose. */
  known: readonly string[];
}

export function writeLetter({ sent, character, types, nickname, family, who, hasGift = false, partner, place, known }: Sending): string {
  const isLast = sent === LETTERS_PER_FAMILY - 1;
  const own = who && FROM_NEIGHBOUR[sent];
  const templates = own ? [own] : sent === 0 ? FIRST : isLast ? LAST : [...DAILY[character], ...types.flatMap((type) => BY_TYPE[type] ?? [])];
  const fresh = templates.filter(([text]) => !known.some((letter) => tells(letter, text.split('{nom}'))));
  const [text] = pick(fresh.length > 0 ? fresh : templates)!;
  const closing = isLast && !own ? ` Merci encore, et bon courage ${place} !` : '';
  const thanks = hasGift ? ` ${pick(THANKS)}` : '';
  const other = partner ? ` ${pick(TOGETHER)!.replace('{ami}', partner)}` : '';
  return `${text.replaceAll('{nom}', nickname)}${other}${closing}${thanks}\n— ${householdTitle({ family, who })}`;
}

const tells = (letter: string, parts: readonly string[]): boolean => parts.every((part) => letter.includes(part));

// ── Papi ─────────────────────────────────────────────────────────────────────

/** Une lettre par niveau gagné, le lendemain matin : il raconte sa vie et celle d’Évoli, jamais les règles du jeu. */
const FROM_PAPI: Record<number, Template> = {
  2: [
    'Coucou,\nLe facteur est passé me voir. On peut de nouveau venir chez toi par la route, à ce qu’il dit. Le vieux pont, je l’avais construit de mes mains ; le tien ne grince même pas. J’ai fait semblant d’avoir une poussière dans l’œil.\nIci, on joue aux cartes l’après-midi. Lucette triche. Évoli le sait : il la fixe sans cligner des yeux.\nJe t’embrasse.',
    'cards',
  ],
  3: [
    'Coucou,\nOn m’a raconté que des gens ont fait la route exprès pour t’aider à tout remettre debout. De mon temps, ils venaient surtout parce qu’ils étaient perdus.\nÉvoli s’est fait un ami : le chariot du goûter. Il l’accompagne de chambre en chambre, tous les jours à quatre heures.\nRepose-toi un peu, aussi.',
    'trolley',
  ],
  4: [
    'Coucou,\nLes lanternes du chemin brillent de nouveau, à ce qu’on dit. J’en avais planté la moitié : celles qui penchaient. Et la fête foraine est revenue ! J’entends la musique depuis ma fenêtre.\nMon voisin de chambre ronfle si fort qu’Évoli dort maintenant avec une patte sur l’oreille.\nAmuse-toi pour moi !',
    'funfair',
  ],
  5: [
    'Coucou,\nLe facteur se plaint : son sac est plus lourd, avec tout le courrier que tu reçois. Il se plaint avec un grand sourire. Il dit aussi que les maisons d’à côté sont comme neuves, et qu’il n’y manque que des gens. C’est là-bas que j’allais emprunter du sel.\nÉvoli a creusé un trou au milieu des tulipes. Officiellement, personne n’a rien vu.\nJe pense bien à toi.',
    'tulips',
  ],
  6: [
    'Coucou,\nOn parle de toi à la salle à manger ! Le cousin de la cuisinière est passé voir ta mare. Il en est revenu trempé, et il veut déjà y retourner. J’ai fait de belles siestes, sur ce ponton.\nÉvoli a pris du poids. Moi aussi. C’est la faute des crêpes du jeudi.\nJe suis fier de toi.',
    'pancakes',
  ],
  7: [
    'Coucou,\nOn m’a montré une photo sur l’ordinateur de l’accueil : une belle auberge, un jardin en fleurs, du monde partout. J’ai demandé où c’était. « Mais c’est chez vous ! » Je l’ai regardée jusqu’au dîner.\nÉvoli a gagné le concours de sieste. Il n’y avait que lui, mais quand même.\nCouvre-toi bien, si tu vas jusqu’à la neige.',
    'napping',
  ],
  8: [
    'Coucou,\nQuand j’ai ouvert l’auberge, il y avait trois chaises, et l’une des trois ne tenait pas debout. Regarde où tu en es aujourd’hui.\nLucette m’a enfin battu sans tricher. Je crois que c’était pire.\nÉvoli t’envoie une léchouille. C’est la tache, en bas de la lettre.',
    'armchair',
  ],
  9: [
    'Coucou,\nCette nuit, j’ai rêvé de l’auberge. Il y avait du monde à toutes les fenêtres, et ça sentait la soupe.\nEn me réveillant, je me suis dit que ce n’était pas un rêve : c’est comme ça chez toi, maintenant.\nÉvoli regarde la route tous les soirs. Je crois qu’il attend quelque chose.',
    'waiting',
  ],
  10: [
    'Coucou,\nVoilà, je n’ai plus rien à t’apprendre. C’est même toi qui pourrais me donner des leçons.\nTon rêve, tu l’as fait. Des gens heureux, des Pokémon heureux : je n’aurais jamais cru revoir ça devant notre vieille porte.\nGarde-moi une place à table. On ne sait jamais.',
    'leaving',
  ],
};

/** Le tout premier mot dans la boîte réparée. */
const FROM_POSTMAN: Template = ['Bonjour,\nÇa fait plaisir de revoir cette boîte aux lettres debout !\nJe passe tous les matins. Les jours où je n’ai rien pour vous, je viendrai quand même dire bonjour : Cadoizo y tient beaucoup.', 'letterbox'];

/** Ceux à qui l’on a écrit, et Lucette, dont on a retrouvé les quatre as. */
const REPLIES = {
  /** Sa toute première lettre reçue. */
  thanks: {
    from: 'postman',
    text: 'Bonjour,\nJ’ai reconnu votre écriture avant de lire l’adresse : je l’ai portée dans tout le pays.\nJ’ai lu la lettre debout. Puis assis. Puis encore debout. C’est la première que je reçois, voyez-vous. D’habitude, je fais seulement semblant d’en chercher une au fond du sac.\nCelle que Cadoizo garde sous l’aile, c’est moi qui l’avais écrite. On va pouvoir la ranger.\nPour vos cartes, ne mettez plus de timbre. Je saurai où aller.',
    place: 'letterbox',
    signature: 'Anselme',
  },
  /** Onze paquets de sel, et une explication. */
  salt: {
    from: 'papi',
    text: 'Coucou,\nTon enveloppe a craqué sous la dent. Évoli a tout léché, il a bu pendant une heure.\nOnze paquets ? Il devait m’en manquer un douzième.\nTu sais, il y a des portes auxquelles on n’ose pas frapper sans raison. Le sel, c’est une très bonne raison. Elle ouvrait toujours tout de suite, la salière déjà à la main.\nOn n’en a jamais parlé. On parlait surtout de courgettes.',
    place: 'pancakes',
    signature: 'Papi',
  },
  /** Les quatre as sont chez nous. */
  aces: {
    from: 'lucette',
    text: 'Bonjour,\nIl paraît que mes quatre as sont chez vous. Gardez-les : je vous les offre, bien encadrés.\nSans eux, j’ai perdu onze parties d’affilée. Je ne me suis jamais autant amusée.\nVotre grand-père dit que je triche encore. C’est vrai, mais plus aux cartes : je lui prends ses crêpes.\nÉvoli a tout vu. Il a eu la moitié.',
    place: 'cards',
    signature: 'Lucette',
  },
} as const satisfies Record<string, { from: Friend; text: string; place: PhotoPlace; signature: string }>;
export type Reply = keyof typeof REPLIES;
/** Le cadre où Lucette a mis ses quatre as. */
export const ACES_FRAME = 'aces_frame';
/** À quelle réponse on a affaire ; `null` pour toutes les autres lettres. */
export const replyIn = (letter: string): Reply | null => (Object.keys(REPLIES) as Reply[]).find((id) => REPLIES[id].text === letter) ?? null;
/** Signée d’un prénom, pour une fois. */
export const signatureIn = (letter: string): string | null => Object.values(REPLIES).find(({ text }) => text === letter)?.signature ?? null;
/** Le niveau dont papi parle dans cette lettre ; 0 pour toutes les autres. */
export const levelIn = (letter: string): number => Number(Object.entries(FROM_PAPI).find(([, [text]]) => text === letter)?.[0] ?? 0);

/** Il a reçu la photo d’un de ses quatre amis : il le raconte tel qu’il l’a connu, et se souvient d’un objet de l’auberge, vendu depuis à la fête foraine. `known` : la phrase à laquelle on reconnaît sa lettre, même ancienne. */
const FOR_A_PHOTO: Record<OldFriend, { text: string; known: string; item: string }> = {
  marill: {
    text: 'Coucou,\nMarill ! Toujours aussi rond, toujours aussi gourmand. J’ai montré la photo à tout le couloir, et Évoli a voulu la renifler : il y a une trace de truffe dans le coin.\nMarill avait signé le livre d’or de l’auberge avec la patte mouillée : la page gondole encore. Je l’ai vendu à la boutique de la fête foraine, le jour où j’ai fermé. Il y est peut-être toujours.',
    known: 'Toujours aussi rond, toujours aussi gourmand.',
    item: 'inn_guestbook',
  },
  bulbizarre: {
    text: 'Coucou,\nBulbizarre à la plage ! Quand il est arrivé chez moi, il avait peur d’une flaque. Maintenant, il a son parasol, comme une vedette.\nUn capitaine m’avait laissé sa lampe, un soir de gros temps. Il disait que l’auberge était le phare du coin. Évoli a essayé de la souffler, elle a tenu bon. Elle doit briller à la boutique de la fête foraine, maintenant.',
    known: 'il avait peur d’une flaque.',
    item: 'inn_stormlamp',
  },
  pikachu: {
    text: 'Coucou,\nPikachu a relancé la grande roue ? Ça ne m’étonne pas : chez moi, il rallumait la radio rien qu’en éternuant.\nCette vieille radio ne capte qu’une seule station, et seulement quand on danse devant. La boutique de la fête foraine me l’a rachetée. Lucette me demande souvent pourquoi j’ai fait ça.',
    known: 'il rallumait la radio rien qu’en éternuant.',
    item: 'inn_radio',
  },
  roucool: {
    text: 'Coucou,\nRoucool rapporte le linge, maintenant ! À l’auberge, il rapportait les clés que les voyageurs oubliaient de rendre. Toutes, sauf une : celle de la chambre du fond.\nLe tableau des clés est parti à la boutique de la fête foraine, avec le reste. Si tu retrouves la dernière clé, laisse-la : on dort très bien la porte ouverte.',
    known: 'Toutes, sauf une : celle de la chambre du fond.',
    item: 'inn_keys',
  },
};
/** L’objet de l’auberge dont parle cette lettre ; `null` pour toutes les autres. */
export const memoryIn = (letter: string): string | null => Object.values(FOR_A_PHOTO).find(({ known }) => letter.includes(known))?.item ?? null;
/** Ajouté à la quatrième. */
const FULL_WALL = 'Voilà, ils sont tous les quatre au mur. Ma chambre n’a jamais été aussi pleine.';

/** Il lui manque encore des photos : papi dit combien, et où il croit savoir ses amis. */
const EMPTY_FRAMES: Template = ['Coucou,\nJ’ai accroché quatre cadres au mur de ma chambre, un pour chacun de mes vieux amis. {nom} pour moi.\nÉvoli dort juste en dessous. Je crois qu’il garde la place.', 'wall'];
const FRAMES_LEFT = ['', 'Il m’en reste un à remplir.', 'Il m’en reste deux à remplir.', 'Il m’en reste trois à remplir.', 'Ils sont encore tous vides.'];
const WHEREABOUTS: Record<OldFriend, string> = { marill: 'Marill est parti vivre en forêt.', bulbizarre: 'Bulbizarre s’est installé à la plage.', pikachu: 'Pikachu ne quitte plus la fête foraine.', roucool: 'Roucool niche à la montagne.' };

/** Le lendemain de la fête : il est reparti sans un bruit, et la photo est dans l’enveloppe. */
const AFTER_THE_FEAST: Template = [
  'Coucou,\nQuand le soleil s’est levé, tout le monde dormait encore. Alors nous sommes repartis sur la pointe des pieds, Évoli et moi. Il sentait la tarte.\nQuand j’ai ouvert l’auberge, il y avait trois chaises. Hier soir, j’ai compté treize assiettes.\nLa photographe a tiré sa photo en double. La mienne est au-dessus de mon lit, et voici la tienne.\nGarde-nous une place à table. Évoli connaît le chemin.',
  'feast',
];
/** Le cadre où va la photo de cette soirée. */
export const FEAST_FRAME = 'feast_photo';

/** Le mot du facteur, la lettre de papi pour ce niveau, sa réponse à la photo d’un ami, ou celle du lendemain de la fête ; `null` s’il n’a rien à raconter. `isWallFull` : c’était la dernière photo. */
export function friendLetter(from: 'postman' | 'feast' | Reply | number | OldFriend | readonly OldFriend[], isWallFull = false): (Pick<LetterRecord, 'text'> & { uid: Friend; gift?: LetterGift }) | null {
  if (typeof from === 'string' && from in REPLIES) return { uid: REPLIES[from as Reply].from, text: REPLIES[from as Reply].text, ...(from === 'aces' ? { gift: { kind: 'decor', item: ACES_FRAME } } : {}) };
  if (from === 'postman') return { uid: 'postman', text: FROM_POSTMAN[0] };
  if (from === 'feast') return { uid: 'papi', text: AFTER_THE_FEAST[0], gift: { kind: 'decor', item: FEAST_FRAME } };
  if (typeof from === 'number') return FROM_PAPI[from] ? { uid: 'papi', text: FROM_PAPI[from][0] } : null;
  if (typeof from === 'string') {
    const { text } = FOR_A_PHOTO[from as OldFriend];
    return { uid: 'papi', text: isWallFull ? `${text}\n${FULL_WALL}` : text };
  }
  const missing = [FRAMES_LEFT[from.length], ...from.map((id) => WHEREABOUTS[id]), `Si tu passes par là aux beaux jours, embrasse-${from.length > 1 ? 'les' : 'le'}`];
  return { uid: 'papi', text: EMPTY_FRAMES[0].replace('{nom}', missing.join(' ')) };
}

/** Les nouvelles du ranch changent au fil des versions ; ce qu'Évoli et les voisins de papi font là-bas, non : c'est à cela que l'on reconnaît sa lettre. */
const fromPapi = ([text, place]: Template): Template => [text.split('\n')[2]!, place];

const TEMPLATES = [...FIRST, ...LAST, ...FROM_NEIGHBOUR, ...Object.values(DAILY).flat(), ...Object.values(BY_TYPE).flat(), ...Object.values(FROM_PAPI).map(fromPapi), ...Object.values(FOR_A_PHOTO).map(({ known }): Template => [known, 'wall']), ...Object.values(REPLIES).map(({ text, place }): Template => [text, place]), EMPTY_FRAMES, AFTER_THE_FEAST, FROM_POSTMAN].map(([text, place]) => ({ parts: text.split('{nom}'), place }));

/** Lieu de la photo d’une lettre, retrouvé d’après son texte : les lettres déjà reçues ont ainsi la leur. */
export function placeOf(letter: string): PhotoPlace {
  return TEMPLATES.find(({ parts }) => tells(letter, parts))?.place ?? 'home';
}
