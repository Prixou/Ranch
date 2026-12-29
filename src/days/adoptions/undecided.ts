import { widthOf } from '../../ai/leisure';
import { drawName, matchOf, MAX_STARS } from '../../centre/families';
import { createUid, distance, pick, randomBetween } from '../../core/math';
import type { Point, RequestRecord } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import { abreast, Duo } from '../../world/duo';
import { familyRows, type Walker } from '../../world/partings';
import type { Choice, Option, World } from '../../world/world';
import type { Happening } from '../agenda';
import type { Live } from '../live';
import { DOORSTEP, gather, HEAD, march, pathTo, ROAD } from '../stroll';
import { awake, isClear, overhead } from '../worries/worry';

/** Une famille du tableau vient choisir sur place, tous les quatre jours au plus. */
const EVERY = 4;
const CHOICES = 3;
/** Elle repart au bout de ce temps, en secondes, si personne ne lui présente plus personne. */
const PATIENCE = 120;
/** Un plus grand cacherait les autres. */
const LARGEST = { width: 64, height: 60 } as const;
/** La petite réunion se tient un peu au-dessus du portail ; s'il n'y a pas la place, on cherche autour. */
const PLACE = { x: 12, y: -200, tries: 90, step: 3.5 } as const;
/** La famille à gauche ; eux à droite, en arc, le plus grand au fond : on voit tout le monde. */
const FAMILY: readonly Point[] = [
  { x: -46, y: -8 },
  { x: -27, y: 17 },
];
const ARC = { xs: [32, 44, 31], gap: 34, share: 0.78, more: 8 } as const;
/** Ils accourent. */
const EAGER = 1.6;
const ARRIVAL = 9;

/** Une famille qui hésite entre trois Pokémon : on les lui présente, et c'est à nous de choisir. */
export const undecided: Happening = {
  id: 'undecided',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  pastime: 'fait connaissance avec une famille',
  hasSomeone: (game) => visitOf(game, true) !== undefined,
  canHappen: (game) => visitOf(game, false) !== undefined,
  play,
};

interface Suitor {
  actor: Actor;
  stars: number;
}

interface Setting {
  family: readonly Point[];
  /** La place de chacun, dans le même ordre. */
  spots: readonly Point[];
  view: Point;
}

/** Qui vient, entre qui elle hésite, et où cela se passe. */
function visitOf(game: Game, isTrial: boolean): { request: RequestRecord; suitors: readonly Suitor[]; setting: Setting } | undefined {
  const { world, centre } = game;
  const { gate } = world.partings;
  const ready = awake(game).filter((actor) => widthOf(world, actor) <= LARGEST.width && world.headHeight(actor) <= LARGEST.height && !world.marine.has(actor.species.id) && !game.agenda.duo?.includes(actor.uid));
  if (!gate || ready.length < CHOICES) return undefined;
  const requests = centre.requests.filter(({ who }) => !who);
  for (const request of [...requests, ...(isTrial ? [someone()] : [])]) {
    const suitors = shortlist(game, request, ready, gate, isTrial);
    const setting = suitors.length === CHOICES ? settingFor(world, { x: gate.x + PLACE.x, y: gate.y + PLACE.y }, suitors.map(({ actor }) => actor)) : undefined;
    if (setting) return { request, suitors, setting };
  }
  return undefined;
}

/** Celui qui lui plaît le plus, et deux autres qui ne lui plaisent pas autant, si possible ; du plus grand au plus petit. */
function shortlist(game: Game, request: RequestRecord, ready: readonly Actor[], near: Point, isTrial: boolean): Suitor[] {
  const all = ready
    .map((actor) => ({ actor, stars: starsOf(request, actor, isTrial) }))
    .filter(({ actor, stars }) => stars > 0 && game.rarityOf(actor.species) !== 'legendary')
    .sort((a, b) => distance(a.actor, near) - distance(b.actor, near));
  const best = [...all].sort((a, b) => b.stars - a.stars)[0];
  if (!best) return [];
  const others = all.filter((one) => one !== best).sort((a, b) => Number(a.stars === best.stars) - Number(b.stars === best.stars));
  return [best, ...others].slice(0, CHOICES).sort((a, b) => game.world.headHeight(b.actor) - game.world.headHeight(a.actor));
}

/** Combien il lui plaît ; pour voir, chacun lui plaît au moins un peu. */
const starsOf = (request: RequestRecord, { record, species }: Actor, isTrial: boolean): number => Math.max(isTrial ? 1 : 0, matchOf(request, record, species).stars);

/** Pour voir la scène quand personne n'attend au tableau. */
const someone = (): RequestRecord => ({ id: createUid('t'), family: drawName(), look: Math.floor(Math.random() * 6), wealth: 'average', wish: { kind: 'trait', value: 'mignon' }, temperament: 'lively', target: 50, message: '' });

/** Un coin du ranch assez dégagé pour que l'on y voie tout le monde. */
function settingFor(world: World, near: Point, actors: readonly Actor[]): Setting | undefined {
  const [, middle, front] = actors.map((actor) => Math.max(ARC.gap, world.headHeight(actor) * ARC.share + ARC.more)) as [number, number, number];
  const drops = [-middle, 0, front];
  for (let i = 0; i < PLACE.tries; i++) {
    const [turn, reach] = [i * 2.4, i * PLACE.step];
    const [x, y] = [near.x + Math.cos(turn) * reach, near.y + Math.sin(turn) * reach * 0.7];
    const family = FAMILY.map((place) => ({ x: x + place.x, y: y + place.y }));
    const spots = ARC.xs.map((far, k) => ({ x: x + far, y: y + drops[k]! }));
    if ([...family, ...spots].every((spot) => isClear(world, spot)) && spots.every((spot) => world.terrain.isLineFree(family[1]!, spot))) return { family, spots, view: { x, y: y - 14 } };
  }
  return undefined;
}

function* play(live: Live): Action {
  const { world, game, isFirst, isTrial } = live;
  const { gate } = world.partings;
  const visit = visitOf(game, isTrial);
  if (!gate || !visit) return;
  const { request, suitors, setting } = visit;
  const { terrain } = world;
  const start = { x: gate.x, y: gate.y + ROAD };
  const duo = new Duo(world, abreast(familyRows(request), start).map(({ row, ...spot }) => live.person(row, spot, 4)));
  const [first] = duo.people;
  const inside = terrain.nearestWalkable({ x: gate.x, y: gate.y - DOORSTEP });
  if (isFirst) live.point({ x: gate.x, y: gate.y - 70 });

  // Trois curieux accourent, et se mettent en rang.
  let isHere = true;
  for (const [i, { actor }] of suitors.entries()) live.aside(stand(live, actor, setting.spots[i]!, first, () => isHere));
  const [inner] = [...setting.family].sort((a, b) => distance(a, inside) - distance(b, inside)) as [Point];
  yield* march(live, duo, [start, { x: gate.x, y: gate.y }, ...pathTo(world, inside, inner)]);
  yield* gather(live, duo, setting.family, () => setting.spots[1]!);
  const isInPlace = ({ actor }: Suitor, i: number): boolean => !live.has(actor) || distance(actor, setting.spots[i]!) < 8;
  for (let waited = 0; waited < ARRIVAL && !suitors.every(isInPlace); waited += live.dt) yield;
  for (const person of duo.people) world.emoteAt(person, HEAD, 'heart', 1);
  world.playSound('pet', 1.1);
  yield* live.jump(duo.people.at(-1)!, 1);

  const choice = new Hesitation(live, request, duo, suitors, setting.view);
  world.choice = choice;
  world.care = { actors: suitors.map(({ actor }) => actor), petted: (actor) => choice.touch(actor) };
  if (live.teach('undecided') || isFirst || live.isInView(setting.view)) live.point(setting.view);
  const isWaiting = (): boolean => isTrial || game.centre.requests.includes(request);
  while (!choice.isClosed && isWaiting() && choice.idle < PATIENCE && choice.options.length > 0) {
    choice.update();
    yield;
  }
  choice.isClosed = true;
  first.dots = undefined;
  world.choice = world.care = world.hint = null;

  // Choisi : la suite est l'affaire du départ. Les deux autres le regardent s'en aller.
  if (!world.partings.cast.people.includes(first)) {
    yield* farewell(live, first, suitors);
    return;
  }
  isHere = false;
  for (const { actor } of suitors) if (live.has(actor)) live.free(actor);
  if (choice.isHappy) yield* live.together(...duo.people.map((person, i) => live.jump(person, 2 - i)));
  else if (isWaiting()) game.toast(`La famille ${request.family} va encore y réfléchir. Sa demande reste au tableau.`);
  world.emoteAt(first, HEAD, choice.isHappy ? 'heart' : 'music', 2);
  yield* live.wait(0.4);
  yield* march(live, duo, [...pathTo(world, duo.leaderTo(inside), inside), { x: gate.x, y: gate.y }, start]);
}

/** Il vient se mettre en place, et y reste, tourné vers elle ; posé ailleurs, il revient. */
function* stand(live: Live, actor: Actor, spot: Point, focus: Point, isGoing: () => boolean): Action {
  while (isGoing() && live.has(actor)) {
    if (live.borrow(actor)) {
      if (distance(actor, spot) > 5) {
        yield* live.send(actor, spot, EAGER);
        yield* live.wait(0.15);
      } else if (actor.speed < 5) actor.face(focus);
    }
    yield;
  }
}

/** Ceux qui restent sautillent quand il s'en va, puis reprennent leur journée. */
function* farewell(live: Live, first: Walker, suitors: readonly Suitor[]): Action {
  const { world } = live;
  while (world.partings.isBusy && !first.isWalking) yield;
  for (const { actor } of suitors.filter((one) => live.has(one.actor))) {
    world.emote(actor, 'music', 2);
    actor.hop(120);
    yield* live.wait(0.35);
  }
  yield* live.wait(2.4);
}

/** Elle les regarde l'un après l'autre, et ne sait pas ; chaque Pokémon qu'on lui présente gagne autant de cœurs que d'étoiles. */
class Hesitation implements Choice {
  picked: Option | null = null;
  isClosed = false;
  /** Pour voir : on a choisi, et tout le monde est content. */
  isHappy = false;
  /** Secondes depuis que l'on s'est occupé d'elle. */
  idle = 0;
  private act: Action | null = null;
  private focus: Point;
  private readonly all: readonly Option[];

  constructor(
    private readonly live: Live,
    readonly request: RequestRecord,
    readonly duo: Duo,
    suitors: readonly Suitor[],
    readonly view: Point,
  ) {
    this.all = suitors.map(({ actor }) => ({
      actor,
      // S'il évolue entre-temps, il ne lui plaît peut-être plus autant.
      get stars() {
        return starsOf(request, actor, live.isTrial);
      },
      isKnown: false,
    }));
    this.focus = suitors[1]!.actor;
    // Dès que le Pokémon est choisi, c'est lui que l'on regarde.
    const isTheirs = (): boolean => !this.isClosed && live.world.partings.cast.people.includes(duo.people[0]);
    for (const person of duo.people) live.aside(live.gaze(person, () => this.focus, isTheirs));
    live.aside(this.ponder());
  }

  get isTrial(): boolean {
    return this.live.isTrial;
  }

  /** Ceux qui sont toujours au ranch, et qui lui plaisent. */
  get options(): readonly Option[] {
    return this.all.filter(({ actor, stars }) => stars > 0 && this.live.has(actor));
  }

  update(): void {
    const { live, picked } = this;
    this.idle += live.dt;
    if (this.act?.next().done) this.act = null;
    const [back = this.all[0]!] = this.options;
    live.world.hint = picked ? null : overhead(live.world, back.actor);
  }

  touch(actor: Actor): void {
    const option = this.options.find((one) => one.actor === actor);
    if (option) this.present(option);
  }

  present(option: Option): void {
    if (this.isClosed) return;
    this.idle = 0;
    this.picked = option;
    this.act = this.show(option);
  }

  close(isHappy = false): void {
    Object.assign(this, { isClosed: true, isHappy });
  }

  /** Il fait le beau, et la famille montre combien il lui plaît. */
  private *show(option: Option): Action {
    const { live, duo } = this;
    const { world } = live;
    const { actor, stars } = option;
    this.focus = actor;
    duo.people[0].dots = undefined;
    actor.hop(140);
    world.emote(actor, 'music', 3);
    world.playSound('pickup', randomBetween(1, 1.2));
    yield* live.wait(0.55);
    if (!actor.isAloft) actor.hop(110);
    yield* live.wait(0.45);
    for (let i = 0; i < stars; i++) {
      world.emoteAt(duo.people[i % duo.people.length]!, HEAD, 'heart', 1);
      world.playSound('pet', 1 + i * 0.15, 0.8);
      yield* live.wait(0.3);
    }
    option.isKnown = true;
    if (stars === MAX_STARS) yield* live.together(...duo.people.map((person) => live.jump(person, 1)));
  }

  /** Lequel ? On regarde l'un, puis l'autre, et l'on se tait. */
  private *ponder(): Action {
    const { live, duo } = this;
    const [first] = duo.people;
    while (!this.isClosed) {
      yield* live.wait(randomBetween(1, 2));
      const { options } = this;
      if (this.act || this.isClosed || options.length === 0) continue;
      this.focus = pick(options.filter(({ actor }) => actor !== this.focus))?.actor ?? this.focus;
      if (Math.random() < 0.4) continue;
      for (let dots = 0; dots <= 3 && !this.act && !this.isClosed; dots++) {
        first.dots = dots;
        yield* live.wait(0.36);
      }
      if (!this.act) yield* live.wait(0.5);
      first.dots = undefined;
    }
  }
}
