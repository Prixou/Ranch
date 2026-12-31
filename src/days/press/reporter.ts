import { distance } from '../../core/math';
import type { Point, Rect } from '../../core/types';
import { ROWS } from '../../story/cast';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { Brief, World } from '../../world/world';
import type { Happening } from '../agenda';
import type { Live } from '../live';
import { awake, isClear } from '../worries/worry';
import { chooseIdea, frameAround, type Idea } from './ideas';
import { publish, publishHers } from './press';

/** Le journal vient voir l'auberge une fois finie, puis de temps en temps. */
const OPENS = 3;
const EVERY = 3;
/** Son allure. */
const PACE = 88;
/** Elle attend sa photo jusque-là, en secondes, puis prend la sienne. */
const PATIENCE = 150;
/** Ce que vaut une bonne photo : au départ, puis ce qu'ajoute chaque niveau de réputation. */
const FEE = { base: 40, step: 15 } as const;
const JOY = 2;
/** Elle se tient à cette distance de ce qu'elle regarde, hors du cadre, et s'approche quand cela s'éloigne trop. */
const ASIDE = 92;
const FAR = 90;
/** Autant de détours pour s'en approcher, et autant de secondes avant de se déplacer encore. */
const DETOURS = 3;
const STAY = 5;
const DROPS = [0, 14, -14, 28, -28, 44] as const;
/** Ce que l'on doit voir ne touche pas le bord de l'écran, en part de sa largeur et de sa hauteur. */
const MARGIN = 0.03;
/** Secondes pendant lesquelles on dit ce qui manquait. */
const HINT = 5;
/** Son appareil, sur le ventre, par rapport à ses pieds. */
const LENS = { x: 7, z: 14 } as const;
const FLASH = [0.06, 0.12, 0.1] as const;

/** La photographe du journal : elle voudrait une photo du ranch, et montre laquelle dans sa bulle. */
export const reporter: Happening = {
  id: 'reporter',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  hasSomeone: (game) => awake(game).length > 0,
  canHappen: (game) => game.agenda.repairs >= OPENS && !game.centre.proof && awake(game).length > 0,
  play: visit,
  settle: (game) => publishHers(game),
};

/** Une photo demandée, jusqu'à ce que quelqu'un la prenne. */
class Assignment implements Brief {
  readonly since: number;
  isDone = false;
  private missed: { text: string; at: number } | null = null;

  constructor(
    private readonly live: Live,
    readonly author: Walker,
    public idea: Idea,
  ) {
    this.since = live.world.time;
  }

  get picture(): Brief['picture'] {
    return this.idea.picture;
  }

  get label(): string {
    return this.idea.label;
  }

  get advice(): string | null {
    return this.missed && this.live.world.time - this.missed.at < HINT ? this.missed.text : null;
  }

  get isReady(): boolean {
    return !this.isDone && this.idea.isReady();
  }

  get frames(): Rect[] {
    const { idea, live } = this;
    const cast = idea.cast();
    if (cast.length === 0) return [idea.spot()];
    return this.isReady ? [frameAround(live.world, cast)] : cast.map((actor) => frameAround(live.world, [actor]));
  }

  includes(actor: Actor): boolean {
    return this.idea.cast().includes(actor);
  }

  petted(actor: Actor): void {
    this.idea.petted?.(actor);
  }

  dropped(actor: Actor): void {
    this.idea.dropped?.(actor);
  }

  shot(view: Rect, isHers = false): boolean {
    const { idea, live } = this;
    if (this.isDone) return false;
    const cast = idea.cast();
    if (isHers && (!idea.isReady() || cast.length === 0 || !isInside(frameAround(live.world, cast), view))) return false;
    if (!idea.isReady() || cast.length === 0) return this.miss(idea.advice);
    if (!isInside(frameAround(live.world, cast), view)) return this.miss(cast.length > 1 ? 'Il faut les voir tous les trois en entier.' : `Il faut voir ${cast[0]!.record.nickname} en entier.`);
    this.isDone = true;
    if (!live.isTrial) publish(live.game, idea.scoop, cast, { view, props: idea.props?.() ?? [] });
    return !live.isTrial;
  }

  private miss(text: string): false {
    this.missed = { text, at: this.live.world.time };
    this.live.aside(shakeHead(this.live, this.author));
    return false;
  }
}

function* visit(live: Live): Action {
  const { world, game, isFirst } = live;
  const { gate } = world.partings;
  const idea = chooseIdea(live);
  if (!gate || !idea) return void (live.isTrial || publishHers(game));
  const her = live.person(ROWS.reporter, { x: gate.x + 6, y: world.partings.road.y }, 4);
  if (isFirst) live.point({ x: gate.x - 24, y: gate.y - 60 });
  yield* live.walk(her, PACE, [{ x: gate.x - 4, y: gate.y - 64 }], true);
  live.greet(her);
  // Le ranch lui plaît : elle regarde partout, puis se décide.
  for (const direction8 of [6, 0, 2, 0]) {
    her.direction8 = direction8;
    yield* live.wait(0.42);
  }
  yield* live.jump(her, 1);
  for (let i = 0; i < DETOURS && isFar(her, idea.spot()); i++) yield* live.walk(her, PACE, [standBy(world, her, idea.spot())]);
  const brief = new Assignment(live, her, idea);
  world.brief = brief;
  idea.begin?.(her);
  world.playSound('pet', 1.3, 0.6);
  const hasPage = live.teach('reporter');
  if (hasPage || isFirst) {
    const { x, y } = middleOf(idea.spot());
    live.point({ x: (her.x + x) / 2, y: (her.y + y) / 2 });
    if (!hasPage) game.toast('La photographe du journal voudrait une photo du ranch : sa bulle montre laquelle.', 'rare');
  }
  live.aside(attend(live, brief));
  for (let waited = 0; !brief.isDone; waited += live.dt) {
    if (brief.idea.isLost()) {
      const other = chooseIdea(live);
      if (!other) break;
      brief.idea = other;
      other.begin?.(her);
    }
    const isBusy = brief.idea.cast().some(({ isAloft }) => isAloft) || brief.isReady;
    if (waited > PATIENCE && !isBusy) break;
    // Hors de vue, un « ! » dit de quel côté chercher.
    const spot = brief.frames[0]!;
    world.hint = isInside(spot, game.renderer.camera.visibleArea()) ? null : { x: spot.x + spot.width / 2, y: spot.y };
    yield;
  }
  world.brief = world.hint = null;
  Object.assign(her, { isWalking: false, stride: 0 });
  const cast = brief.idea.cast().filter((actor) => live.has(actor));
  yield* brief.isDone ? celebrate(live, her, cast) : flash(live, her, cast);
  yield* live.wait(0.5);
  yield* live.walk(her, PACE, [{ x: gate.x - 4, y: gate.y - 64 }]);
  yield* live.walk(her, PACE, [{ x: gate.x + 4, y: world.partings.road.y }], true);
}

/** En attendant, elle suit des yeux ce qu'elle voudrait, et se rapproche s'il le faut. */
function* attend(live: Live, brief: Assignment): Action {
  const { world } = live;
  const her = brief.author;
  let glance = 0;
  let rest = 0;
  while (world.brief === brief && !brief.isDone) {
    const spot = brief.idea.spot();
    if ((rest -= live.dt) < 0 && isFar(her, spot) && !brief.isReady) {
      for (const steps = live.walk(her, PACE, [standBy(world, her, spot)]); world.brief === brief && !brief.isDone && !steps.next().done; ) yield;
      Object.assign(her, { isWalking: false, stride: 0 });
      rest = STAY;
    }
    if ((glance -= live.dt) < 0) {
      // Vers le Pokémon, puis vers nous : alors, cette photo ?
      const isAway = her.direction8 !== 0;
      if (isAway) her.direction8 = 0;
      else live.look(her, middleOf(spot));
      glance = isAway ? 1.1 : 2.6;
    }
    yield;
  }
}

/** Non de la tête : ce n'est pas encore ça. */
function* shakeHead(live: Live, her: Walker): Action {
  for (const direction8 of [7, 1, 7, 1, 0]) {
    if (her.isWalking) return;
    her.direction8 = direction8;
    yield* live.wait(0.13);
  }
}

/** C'est exactement ce qu'il lui fallait. */
function* celebrate(live: Live, her: Walker, cast: readonly Actor[]): Action {
  const { world, game, isTrial } = live;
  const amount = FEE.base + FEE.step * game.centre.level;
  her.direction8 = 0;
  yield* live.wait(0.35);
  world.emoteAt(her, 44, 'heart', 5);
  world.playSound('evolve', 1.2, 0.6);
  for (let i = 0; i < 3; i++) world.fly(world.decorDef('tip_coin'), { x: her.x + (i - 1) * 9, y: her.y }, 34, i);
  if (!isTrial) {
    game.centre.earn(amount);
    game.events.emit('coinsEarned', { amount, from: her });
    world.say(`+${amount}`, her, 50);
  }
  for (const actor of cast) {
    world.emote(actor, 'heart', 3);
    if (!actor.isAloft && actor.perch === null) actor.hop(110);
    if (!isTrial) world.nurture(actor, JOY);
  }
  game.toast(isTrial ? 'La photographe est ravie !' : `La photographe est ravie : ${amount} pièces, et votre photo fera la une demain !`, 'rare');
  yield* live.jump(her, 2);
}

/** Pas de photo ? Elle prend la sienne : l'éclair part, et le journal paraîtra quand même. */
function* flash(live: Live, her: Walker, cast: readonly Actor[]): Action {
  const { world, game } = live;
  const someone = cast[0] ?? live.around(her, 400)[0];
  if (someone) live.look(her, someone);
  yield* live.wait(0.6);
  const side = her.direction8 % 4 === 0 ? 0 : her.direction8 < 4 ? 1 : -1;
  const star = live.prop('camera_flash', { x: her.x + side * LENS.x, y: her.y + 1, z: LENS.z - 14 }, { frame: 0, depth: 1e5 });
  world.playSound('shutter');
  for (const [frame, seconds] of FLASH.entries()) {
    star.frame = frame;
    yield* live.wait(seconds);
  }
  live.drop(star);
  if (someone) world.emote(someone, 'surprise');
  if (!live.isTrial) publishHers(game, someone ? [someone] : []);
  yield* live.wait(0.5);
  her.direction8 = 0;
  world.emoteAt(her, 44, 'music', 2);
  yield* live.jump(her, 1);
  game.toast('Pas de souci : la photographe a pris une photo elle-même. Le journal arrivera demain.');
}

const middleOf = ({ x, y, width, height }: Rect): Point => ({ x: x + width / 2, y: y + height });
const reachOf = ({ width }: Rect): number => ASIDE + Math.max(0, width - 40) / 2;
const isFar = (her: Point, spot: Rect): boolean => distance(her, middleOf(spot)) > reachOf(spot) + FAR;

/** À côté de ce qu'elle regarde : ni dans le cadre, ni derrière quelque chose. */
function standBy(world: World, her: Point, spot: Rect): Point {
  const middle = middleOf(spot);
  const reach = reachOf(spot);
  const [from] = [1, -1]
    .flatMap((side) => DROPS.map((drop) => ({ x: middle.x + side * reach, y: middle.y + drop })))
    .filter((point) => isClear(world, point))
    .sort((a, b) => distance(a, her) + Math.abs(a.y - middle.y) - distance(b, her) - Math.abs(b.y - middle.y));
  return from ?? world.terrain.nearestWalkable({ x: middle.x + (her.x < middle.x ? -reach : reach), y: middle.y });
}

function isInside(box: Rect, view: Rect): boolean {
  const [side, above] = [view.width * MARGIN, view.height * MARGIN];
  return box.x > view.x + side && box.x + box.width < view.x + view.width - side && box.y > view.y + above && box.y + box.height < view.y + view.height - above;
}
