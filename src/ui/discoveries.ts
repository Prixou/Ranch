import type { DiscoveryId } from '../core/types';
import type { Game } from '../game';
import { worksLessons } from './lessons';
import { openPages, type Page } from './pages';
import type { RenownBadge } from './renown';

/** Le temps de voir de quoi il s'agit avant que la page ne s'ouvre, en secondes. */
const PAUSE = 1.5;
/** Un « ! » n'a rien d'urgent : jamais juste après une autre page, ni dès l'arrivée au ranch. */
const LULL = 40;

/** Ce que l'on apprend la première fois que chaque chose arrive : une page, rarement deux. */
const LESSONS: Record<DiscoveryId, readonly (readonly [image: string, title: string, text: string])[]> = {
  adoption: [
    ['board', 'Trouver une famille', 'Chaque famille dit ce qu’elle cherche. Touchez « Proposer… » pour choisir un de vos animaux : plus il lui correspond, plus il y a d’étoiles, de pièces et de réputation.'],
    ['care', 'Le bonheur', 'Toutes les familles veulent un animal heureux. Touchez un animal du ranch pour ouvrir sa fiche, puis « Caresser » : quelques caresses par jour lui font du bien.'],
  ],
  rarity: [['uncommon', 'Un animal plus rare', 'Une seule victoire ne suffit pas : il en faut deux pour un animal peu commun, et trois pour un rare. Mais une famille donne bien plus de pièces pour l’adopter.']],
  chroma: [['chroma', 'Un chromatique !', 'Ses couleurs ne ressemblent à celles d’aucun autre, et c’est très, très rare. Une famille donnerait une fortune pour l’adopter, et tout le monde parlerait de vous… À moins que vous ne préfériez le garder ?']],
  wish: [['wish', 'Une envie !', 'Un « ! » au-dessus de la tête ? Cet animal a envie d’une attraction. Touchez-le, puis « Allons-y ! » : jouer à ce qui lui plaît le rend deux fois plus heureux.']],
  album: [['album', 'Votre album', 'Vos photos sont rangées dans le jeu : touchez « Photos », en haut de l’écran, pour les revoir, leur donner une légende ou les trier. Rien ne s’enregistre sur votre appareil.']],
  helper: [
    ['helper', 'Un coup de main', 'Un « ! » sur la carte ? Là-bas, quelqu’un a besoin de vous aujourd’hui. Touchez cette personne : son animal joue avec vous, et n’importe quelle médaille suffit pour l’aider.'],
    ['helper_2', 'Et en échange', 'Un service en vaut un autre. Plus vous aidez quelqu’un, plus vous en apprenez sur lui, et un jour, c’est lui qui vous donne un coup de main.'],
  ],
  works: [['works', 'Les travaux', 'Un « ! » sautille sur l’auberge ? Vous avez de quoi commencer des travaux. Touchez-la pour voir ce qui est prévu, puis donnez le départ quand vous voulez : rien ne commence sans vous.']],
  house: [
    ['house', 'Votre maison', 'Avec l’outil Décorer, posez vos meubles où vous voulez : on en trouve à la boutique de la fête foraine. Vos animaux viennent y passer un moment, et vous pourrez l’agrandir.'],
    ['computer', 'L’ordinateur', 'Plus de place au ranch ? Depuis la fiche d’un animal, votre ordinateur lui trouve une place chez les voisins. Il y garde son bonheur et son surnom, et revient dès que vous le voulez.'],
  ],
  season: [['season', 'Une nouvelle saison', 'Une saison dure sept jours. Les arbres, l’herbe et la lumière changent, et chaque saison a son rendez-vous au ranch : un moment à passer avec vos animaux.']],
  mail: [['mail', 'Le courrier', 'Une lettre vous attend ! Touchez la boîte aux lettres, près du portail, pour l’ouvrir. Le facteur passe chaque matin, avec des nouvelles des animaux que vous avez confiés.']],
  lostBall: [['ball', 'La balle perdue', 'La balle de l’enfant d’à côté est tombée au ranch. Touchez-la pour la renvoyer par-dessus la clôture : on vous attend de l’autre côté !']],
  carnet: [
    ['carnet', 'Votre carnet', 'Touchez les gens que vous croisez : on remarque parfois un petit détail, et il s’écrit dans votre carnet. Trois petits points au-dessus d’une tête ? Cette personne a quelque chose à vous montrer.'],
    ['secret', 'Des secrets partout', 'Un éclat dans l’herbe, un bruit sur un toit, une drôle de souche… Touchez ce qui vous intrigue, au ranch comme en promenade : il y a souvent une petite surprise, et quelques pièces.'],
  ],
  worry: [['worry', 'Un petit souci', 'Parfois, un animal a besoin de vous. Suivez le « ! », et touchez-le ou portez-le au bon endroit. Rien de grave : si vous êtes ailleurs, cela finit toujours par s’arranger.']],
  reporter: [['reporter', 'La photographe', 'Elle prépare son journal, et sa bulle montre la photo qu’elle aimerait. Choisissez l’outil Photo, en bas de l’écran, et prenez la scène : elle vous paie, et votre photo fait la une du lendemain !']],
  family: [['family', 'Une famille repasse', 'Un animal que vous avez confié revient vous dire bonjour. Posez un de vos animaux près de lui : ils papotent, et le vôtre gagne du bonheur.']],
  friends: [['friends', 'Les amis de papi', 'Papi avait quatre amis au ranch, partis vivre ailleurs. En voici un, avec sa famille ! Donnez-lui un coup de main, puis prenez-les en photo : papi sera si content d’avoir des nouvelles.']],
  undecided: [['undecided', 'Une famille hésite', 'Trois de vos animaux lui plaisent. Touchez-les un par un pour les présenter : les étoiles montrent lequel lui va le mieux. Puis confiez celui que vous choisissez.']],
  hideaway: [['hideaway', 'Une dernière partie', 'Au moment de partir, il s’est caché ! Cherchez ce qui remue, puis touchez-le : sa famille l’attend au portail.']],
  inseparable: [['inseparable', 'Les inséparables', 'Deux de vos animaux ne se quittent plus. Le jour où vous confierez l’un à une famille, elle adoptera l’autre aussi : deux adoptions d’un coup !']],
  duo: [['duo', 'Deux inséparables', 'Un petit cœur s’envole entre eux ? Ces deux-là ne se quittent pas. Ils proposent un jeu en duo, un peu différent : gagnez, et les deux vous suivent au ranch ! Il leur faut deux places, et une même famille les adoptera tous les deux.']],
  champion: [['champion', 'Le champion du lieu', 'Sur son estrade, un champion attend un adversaire à sa taille. Gagnez l’or dans les trois jeux du lieu : il acceptera votre défi. Trois victoires à remporter, trois trophées à poser chez vous !']],
  child: [['child', 'Un rêve d’enfant', 'À force de regarder par-dessus la clôture, l’enfant d’à côté voudrait un animal à son tour. Sa demande vous attend dans Adoptions, et elle y restera : rien ne presse.']],
  petals: [['petals', 'La pluie de pétales', 'Le cerisier est en fleur. Touchez-le trois fois pour le secouer : les pétales s’envolent, et vos animaux adorent courir après !']],
  fireflies: [['fireflies', 'La nuit des lucioles', 'Des lucioles se sont perdues dans l’herbe. Touchez-les : elles rejoignent les autres au-dessus de la mare, pour finir leur dessin.']],
  leaves: [['leaves', 'Le grand tas de feuilles', 'Touchez les petits tas : vos animaux les poussent jusqu’au grand. Et quand tout y est, à qui le premier plongeon ?']],
  snowpal: [['snowpal', 'Le bonhomme de neige', 'L’enfant d’à côté a une idée. Faites rouler la boule dans la neige, elle grossit : une pour le corps, puis une pour la tête !']],
};

/** Où l'on doit être pour que la page ait un sens ; les autres sont pour le ranch. */
const PLACES: Partial<Record<DiscoveryId, 'outing' | 'house' | 'anywhere'>> = { adoption: 'anywhere', album: 'anywhere', carnet: 'anywhere', friends: 'outing', duo: 'outing', champion: 'outing', house: 'house' };

const pagesOf = (id: DiscoveryId): Page[] => LESSONS[id].map(([image, title, text]) => ({ image: `level_${image}`, title, text }));

/** Les pages à relire, rangées par thème : seulement ce que l'on a déjà rencontré. */
const THEMES: readonly (readonly [string, readonly DiscoveryId[]])[] = [
  ['Vos animaux', ['adoption', 'rarity', 'chroma', 'wish', 'duo', 'inseparable', 'champion', 'worry']],
  ['Le ranch', ['works', 'mail', 'album', 'carnet', 'house', 'season']],
  ['Les visites', ['lostBall', 'friends', 'helper', 'family', 'reporter', 'undecided', 'hideaway', 'child']],
  ['Les rendez-vous de saison', ['petals', 'fireflies', 'leaves', 'snowpal']],
];

export const lessonsLearned = (game: Game): { name: string; own: { title: string; play: () => void }[] }[] =>
  [
    ...THEMES.map(([name, ids]) => ({
      name,
      own: ids.filter((id) => game.knows(id)).map((id) => ({ title: LESSONS[id][0]![1], play: () => read(game, id) })),
    })),
    {
      name: 'L’auberge',
      own: Array.from({ length: game.worksDone }, (_, step) => worksLessons(game, step)).map((pages) => ({ title: pages[0]!.title, play: () => openPages(pages, 'Compris') })),
    },
  ];

/** Tout s'arrête le temps de lire, puis reprend là où l'on en était. */
export function read(game: Game, id: DiscoveryId, next: () => void = () => {}): void {
  game.isReading = true;
  openPages(pagesOf(id), 'Compris', () => {
    game.isReading = false;
    next();
  });
}

/** Une chose que l'on n'avait jamais vue : dès que le joueur est disponible, une page l'explique. */
export class Discoveries {
  private wait = PAUSE;
  private lull = 0;
  private isPressed = false;

  constructor(
    private readonly game: Game,
    private readonly renown: RenownBadge,
  ) {
    window.addEventListener('pointerdown', () => (this.isPressed = true), { capture: true });
    for (const gesture of ['pointerup', 'pointercancel'] as const) window.addEventListener(gesture, () => (this.isPressed = false), { capture: true });
  }

  update(dt: number): void {
    const { game } = this;
    if (this.isBusy) {
      this.wait = PAUSE;
      return;
    }
    this.lull += dt;
    this.noticeWish();
    // On l'a trouvé tout seul, ou l'on était déjà reparti.
    if (!game.world.partings.isBusy) game.forget('hideaway');
    const here = game.outing ? 'outing' : game.house ? 'house' : 'ranch';
    const lesson = game.lessons.find(({ id }) => ['anywhere', here].includes(PLACES[id] ?? 'ranch'));
    if (!lesson) return void (this.wait = PAUSE);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = PAUSE;
    this.lull = 0;
    read(game, lesson.id, () => {
      game.learn(lesson.id);
      if (lesson.note) game.toast(lesson.note, 'rare');
      // On le montre, là-bas, sur son estrade.
      if (lesson.id === 'champion' && game.outing?.champion) game.outing.renderer.camera.glideTo(game.outing.champion);
    });
  }

  /** Le premier « ! » du ranch : on tourne la vue vers lui. */
  private noticeWish(): void {
    const { game } = this;
    if (this.lull < LULL || game.outing || game.house || game.hasLive || game.lessons.length > 0 || game.knows('wish')) return;
    const wisher = game.world.actors.find(({ wish, isAloft }) => wish && !isAloft);
    if (!wisher) return;
    game.renderer.camera.glideTo(wisher);
    game.teach('wish');
  }

  /** Un geste en cours, une fenêtre ouverte, une scène, un niveau à fêter : la page attend. */
  private get isBusy(): boolean {
    const { game, renown } = this;
    return this.isPressed || game.isStaging || game.isCovered || game.tutorial !== null || game.isEditing || !!game.outing?.search || !renown.isSettled || (!game.outing && !game.house && game.centre.level > game.settings.taughtLevel) || document.querySelector('dialog[open], .reward') !== null;
  }
}
