import type { Game } from '../game';
import { OLD_FRIENDS } from '../days/friends';
import type { Friend } from '../days/friends/friend';
import { HAPPENINGS } from '../days/happenings';
import { firstBall } from '../days/neighbour';
import { feastScenes } from '../story/feast';
import { MEMORIES } from '../story/memories';
import type { Scene } from '../story/scene';
import { wonBallScene } from '../story/wonBall';
import { groundsScene } from '../story/grounds';
import { worksScene } from '../story/works';
import { BALL_LESSON, worksLessons } from './lessons';
import { openPages } from './pages';
import type { RenownBadge } from './renown';
import { playScenes } from './story';

/** Secondes sans rien toucher et sans fenêtre ouverte, avant une scène, puis avant une petite chose au ranch. */
const CALM = { scene: 2.5, happening: 2 };
/** Secondes de tranquillité au ranch entre deux choses ; la toute première arrive plus vite, et la fête des retrouvailles aussi. */
const REST = { first: 30, other: 90 };
/** On ne regarde qu'autant de fois par seconde. */
const CHECK = 0.25;
const FAIR = 'fair';
/** Ce que la vue vise pour montrer l'auberge, en pixels du monde au-dessus de son pied : assez haut pour que son « ! » sorte de sous le menu, même sur un petit écran. */
const INN_SIGHT = 130;
const WINDOWS = 'dialog[open], .reward, #ui.has-panel, #ui.is-inspecting, .popup:not([hidden])';

/** Fait arriver une chose à la fois, et seulement quand le joueur est disponible : les travaux qu'il a lancés et les souvenirs, puis la vie du ranch. */
export class Happenings {
  private calm = 0;
  private rest = 0;
  private wait = 0;
  /** Le dernier chantier que l'on a annoncé. */
  private told = -1;

  constructor(
    private readonly game: Game,
    private readonly renown: RenownBadge,
  ) {
    for (const gesture of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(gesture, () => (this.calm = 0), { capture: true });
  }

  update(dt: number): void {
    this.wait += dt;
    if (this.wait < CHECK) return;
    const { game, wait } = this;
    this.wait = 0;
    if (this.isBusy) {
      this.calm = 0;
      return;
    }
    this.calm += wait;
    if (game.outing) {
      if (this.calm < CALM.scene || game.outing.search || game.outing.isPaused) return;
      if (game.outing.biome.id === FAIR && !game.outing.isTrial && !game.agenda.hasBall && game.roster.all.length > 0) winBall(game);
      else game.outing.reunion?.present();
      return;
    }
    this.rest += wait;
    const { agenda, worksDone } = game;
    if (game.isWorksAgreed) {
      this.rest = 0;
      repairInn(game, game.worksAhead);
      return;
    }
    if (this.calm < CALM.happening) return;
    if (agenda.memories < agenda.repairs) {
      if (this.calm < CALM.scene) return;
      this.rest = 0;
      repairInn(game, []);
      return;
    }
    if (game.awaitsWorks && this.told !== worksDone) {
      if (this.calm < CALM.scene) return;
      this.told = worksDone;
      this.calm = 0;
      if (game.inn) game.renderer.camera.glideTo({ x: game.inn.x, y: game.inn.y - INN_SIGHT });
      if (!game.teach('works')) game.toast(`Les travaux peuvent ${worksDone === 0 ? 'commencer' : 'continuer'} : touchez l’auberge !`);
      return;
    }
    if (game.isFeastDue && this.rest >= REST.first) {
      if (this.calm < CALM.scene) return;
      this.rest = 0;
      reunite(game);
      return;
    }
    const next = agenda.next(game, HAPPENINGS);
    if (!next || (!next.isRoutine && this.rest < (next === firstBall ? REST.first : REST.other))) return;
    this.rest = 0;
    game.perform(next);
  }

  /** Une partie en cours, une fenêtre ouverte, une famille en chemin, un niveau à fêter : ce sera pour plus tard. Une simple visite, elle, laisse la place aux travaux : rien de ce qu'elle apportait n'est perdu. */
  private get isBusy(): boolean {
    const { game, renown } = this;
    return game.isStaging || game.isCovered || (game.hasLive && !game.isWorksAgreed) || game.house !== null || game.isEditing || game.tutorial !== null || game.world.partings.isBusy || !renown.isSettled || game.centre.level > game.settings.taughtLevel || document.querySelector(WINDOWS) !== null;
  }
}

/** Un chantier : l'auberge d'abord, puis ce qui l'entoure. */
const siteScene = (game: Game, step: number): Scene => (step < game.innSteps ? worksScene(game, step) : groundsScene(game, step, step - game.innSteps));

/** Les étapes des travaux que l'on a lancées, puis le souvenir qu'elles réveillent ; ou ce souvenir seul, si l'on était parti avant de le voir. */
function repairInn(game: Game, steps: readonly number[]): void {
  const { agenda } = game;
  const advance = (step: number): void => {
    if (game.worksDone === step) game.repair();
  };
  const works = steps.map((step) => (): Scene => {
    const scene = siteScene(game, step);
    // Dans le noir : on ne voit pas l'auberge changer avant la scène.
    advance(step);
    return scene;
  });
  const past = steps[0] ?? agenda.memories;
  const memory = MEMORIES[past];
  playScenes(game, [...works, ...(memory ? [() => memory] : [])], () => {
    steps.forEach(advance);
    if (memory) agenda.memories = past + 1;
    game.save();
    if (steps.length > 0) openPages(steps.flatMap((step) => worksLessons(game, step)), 'Merci !');
  });
}

/** Un soir, papi et Nuance reviennent, et tout le monde est là. On retrouve le ranch au matin. */
function reunite(game: Game): void {
  const { day } = game.world.clock;
  playScenes(game, feastScenes(game, (photo) => game.openFeast(photo)), () => game.closeFeast(day));
}

/** À la fête foraine, l'enfant d'à côté nous donne sa balle. */
function winBall(game: Game): void {
  const fair = game.content.biomes.find(({ id }) => id === FAIR);
  if (!fair) return;
  playScenes(game, [() => wonBallScene(game, fair)], () => {
    game.receiveBall();
    openPages([BALL_LESSON], 'Merci !');
  });
}

/** Une scène que l'on rejoue quand on veut, sans rien changer à la partie. */
export interface Replay {
  title: string;
  play: () => void;
}

/** Toutes les scènes du jeu, rangées par thème. */
export function replaysOf(game: Game): { name: string; own: Replay[] }[] {
  const scene = (title: string, ...make: (() => Scene)[]): Replay => ({ title, play: () => playScenes(game, make, undefined, { leaveLabel: 'Fermer' }) });
  /** Une visite à la fois, vraie ou pour voir. */
  const isFree = (): boolean => {
    const isBusy = game.hasLive || game.world.partings.isBusy;
    if (isBusy) game.toast('Il y a déjà quelqu’un de passage au ranch : réessayez dans un instant.');
    return !isBusy;
  };
  const departure = (title: string, kind: 'hideaway' | 'pair'): Replay => ({ title, play: () => void (isFree() && game.rehearse(kind)) });
  const visit = (title: string, id: string): Replay => ({
    title,
    play: () => {
      if (!isFree()) return;
      const happening = HAPPENINGS.find((one) => one.id === id);
      if (happening?.hasSomeone?.(game) === false) game.toast('Aucun animal du ranch n’est disponible pour cette scène.');
      else if (happening) game.perform(happening, true);
    },
  });
  const fair = game.content.biomes.find(({ id }) => id === FAIR);
  const meet = (friend: Friend): Replay[] => game.content.biomes.filter(({ id }) => id === friend.place).map((biome) => ({ title: `${friend.name}, ${biome.name.toLocaleLowerCase('fr')}`, play: () => game.explore(biome, friend) }));
  return [
    { name: 'Au ranch', own: [visit('Le facteur', 'postman'), visit('La balle perdue', 'lostBall'), visit('Un client à l’auberge', 'guest'), visit('La photographe du journal', 'reporter'), visit('Une famille qui repasse', 'family')] },
    { name: 'Les adoptions', own: [visit('La famille qui hésite', 'undecided'), departure('Il se cache', 'hideaway'), visit('Les inséparables', 'inseparable'), departure('Le départ à deux', 'pair'), visit('L’enfant d’à côté se décide', 'neighbourAsks')] },
    { name: 'Les rendez-vous de saison', own: [visit('Le printemps : la pluie de pétales', 'petals'), visit('L’été : la nuit des lucioles', 'fireflies'), visit('L’automne : le grand tas de feuilles', 'leaves'), visit('L’hiver : le bonhomme de neige', 'snowpal')] },
    { name: 'Les petits soucis', own: [visit('Le seau sur la tête', 'pail'), visit('Le ballon dans l’arbre', 'balloon'), visit('La dispute', 'quarrel'), visit('Le mauvais rêve', 'sleepless'), visit('Sur le toit', 'roof')] },
    { name: 'Les amis de papi', own: OLD_FRIENDS.flatMap(meet) },
    { name: 'À la fête foraine', own: fair ? [scene('La balle gagnée', () => wonBallScene(game, fair))] : [] },
    { name: 'Les travaux', own: ['Les planches', 'Le toit', 'La fête', 'La route', 'La clôture', 'Le chemin', 'Le hameau', 'La mare', 'Le jardin'].map((title, step) => scene(title, () => siteScene(game, step))) },
    { name: 'Les souvenirs de papi', own: ['Un soir de pluie', 'Autour du feu', 'La photo'].map((title, i) => scene(title, () => MEMORIES[i]!)) },
    { name: 'La fête des retrouvailles', own: [scene('Le soir où papi revient', ...feastScenes(game))] },
  ];
}
