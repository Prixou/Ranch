import { widthOf } from '../ai/leisure';
import { clamp, distance } from '../core/math';
import type { Fancy, Household, ItemDef, Point, Wealth } from '../core/types';
import { ROWS } from '../story/cast';
import type { Actor } from './actor';
import { abreast, Duo, ELBOWS, lengthOf, pointAt } from './duo';
import { findHideout } from './hideout';
import { Party, REACH } from './party';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Le portail du ranch, fermé puis grand ouvert. */
const GATE = { closed: 'gate', open: 'gate_open' } as const;
/** Dégondé, il reste ouvert jusqu'à ce qu'on le répare. */
export const BROKEN_GATE = 'gate_old';
/** Il s'ouvre quand quelqu'un en est à cette distance, en pixels. */
const GATE_RANGE = 74;
/** Demi-largeur du passage : longer la clôture ne l'ouvre pas ; et la place qu'il prend, en hauteur. */
const GATE_WIDTH = 50;
const GATE_ROOM = 20;
/** Deux familles ne passent jamais le portail en même temps : la suivante attend autant de secondes. */
const TURN = 2.6;
/** Hors de la carte, on s'efface entre ces deux distances du bord ; c'est de là que l'on arrive. */
const FADE = [6, 40] as const;
/** Des gens qui se croisent se font de la place à partir de cette distance. */
const MEETING = 96;
/** Dans le même sens, on laisse cette place à la famille de devant. */
const ROOM = 27;
/** En chemin, une famille s'arrête voir d'autres Pokémon : combien au plus, à quel détour près, et à quelle distance. */
const VISITS = 2;
const DETOUR = 220;
const GLANCE = 40;
/** Déjà sur place, elle attend son Pokémon à cette distance d'elle, sans compter sa carrure. */
const WELCOME = 22;
/** Six familles de deux personnes par train de vie, dans l'ordre de la planche. */
const RANKS: readonly Wealth[] = ['modest', 'average', 'wealthy', 'patron'];
const FAMILIES = 6;
const PEOPLE = 2;

/** Les lignes d'une famille sur la planche des marcheurs : une par personne. */
export function familyRows({ look, wealth, who }: Household): number[] {
  if (who) return [ROWS[who]];
  const family = RANKS.indexOf(wealth) * FAMILIES + (Math.abs(Math.floor(look)) % FAMILIES);
  return Array.from({ length: PEOPLE }, (_, i) => family * PEOPLE + i);
}

/** Quelqu'un d'une famille, à pied dans le ranch. */
export interface Walker extends Point {
  /** Sa ligne sur la planche des marcheurs. */
  readonly row: number;
  /** Orientation sur 8 directions, comme les Pokémon. */
  direction8: number;
  stride: number;
  /** Secondes depuis lesquelles il voudrait se tourner : il ne tourne pas la tête pour un rien. */
  doubt?: number;
  /** Hauteur d'un saut, en pixels. */
  z?: number;
  /** Ce qui cache le bas de son corps, sur tant de pixels : l'eau, ou le bord d'une nacelle. */
  dip?: { depth: number; into: 'water' | 'seat' };
  /** Il se tait : points déjà affichés dans sa bulle, de 0 à 3. */
  dots?: number;
  /** Il y a quelque chose à remarquer chez lui : une petite bulle le dit. */
  hasMore?: boolean;
  /** On vient de le toucher : il s'est arrêté pour nous regarder, et ce qu'il faisait attend. */
  isGreeting?: boolean;
  /** Ce dont il rêve, en images dans une bulle au-dessus de sa tête. */
  wants?: { picture: readonly Fancy[]; since: number };
  /** Il arrive ou s'en va peu à peu, de 0 à 1 ; sinon, c'est le chemin du portail qui en décide. */
  opacity?: number;
  isWalking: boolean;
}

/** Un accessoire de scène : une planche, un marteau, un nuage de poussière. */
export interface Prop extends Point {
  def: ItemDef;
  z: number;
  /** En radians. */
  angle: number;
  /** Image de sa planche ; sinon elle défile toute seule. */
  frame?: number;
  opacity?: number;
  /** Ce qu'il cache, et ce qui le cache ; sinon, selon ses pieds. */
  depth?: number;
  /** Rayon de son ombre au sol, en pixels ; aucune, sinon. */
  shadow?: number;
}

/** Des personnages qui suivent un scénario et rien d'autre, et ce dont ils se servent. */
export interface Cast {
  people: Walker[];
  actors: Actor[];
  props: Prop[];
}

export const nobody = (): Cast => ({ people: [], actors: [], props: [] });

/**
 * Les familles qui viennent chercher leur Pokémon, et regardent les autres en passant. L'adoption est déjà faite et enregistrée : ceci n'est
 * que le spectacle, que l'on peut manquer sans rien perdre.
 */
export class Partings {
  private parties: Party[] = [];
  /** Les personnages d'une scène (src/story, src/days). */
  cast = nobody();
  /** Un monde fait pour une scène : le scénario tient le portail, et l'on sort de l'image sans s'effacer. */
  isStaged = false;
  private isAjar = false;
  /** L'heure à laquelle la prochaine famille peut passer le portail. */
  private nextTurn = 0;

  constructor(private readonly world: World) {}

  /** Le Pokémon a quitté le ranch, avec son inséparable s'il en a un ; il attend sur place que sa famille arrive. `duo` : elle est déjà là, et c'est lui qui la rejoint. */
  add(actors: readonly Actor[], household: Household, duo?: Duo): void {
    const { gate, world, cast } = this;
    const [actor] = actors;
    if (!gate || !actor) return;
    const { terrain } = world;
    if (duo) cast.people = cast.people.filter((person) => !duo.people.includes(person));
    const meeting = terrain.nearestWalkable(duo ? this.besideOf(duo, actor) : actor);
    const inside = terrain.nearestWalkable({ x: gate.x, y: gate.y - 44 });
    const direct = [this.road, inside, ...(terrain.findPath(inside, meeting) ?? [meeting])];
    const walkers = abreast(familyRows(household), direct[0]!).map((place) => ({ ...place, direction8: 4, stride: 0, isWalking: false }));
    for (const one of actors) Object.assign(one, { z: 0, vx: 0, vy: 0, perch: null, isSought: false, wish: null, mood: 'idle' });
    this.parties.push(new Party(world, actors, duo ?? new Duo(world, walkers), direct, duo !== undefined));
  }

  /** Tout près d'une famille qui attend, du côté d'où il arrive : il ne passe pas au travers. */
  private besideOf({ people }: Duo, actor: Actor): Point {
    const xs = people.map(({ x }) => x);
    const side = Math.sign(actor.x - (Math.min(...xs) + Math.max(...xs)) / 2) || 1;
    const [edge] = [...people].sort((a, b) => side * (b.x - a.x)) as [Walker];
    return { x: edge.x + side * (WELCOME + widthOf(this.world, actor) / 2), y: Math.max(...people.map(({ y }) => y)) - 4 };
  }

  /** Les au revoir sont dits : les familles se mettent en route. `isPlayful` : le Pokémon se cache, s'il trouve où. */
  begin(isPlayful = false): { view: Point; isHiding: boolean } | null {
    const waiting = this.parties.filter(({ phase }) => phase === 'waiting');
    const { world, gate } = this;
    const { time } = world;
    let parting: ReturnType<Partings['begin']> = null;
    for (const party of waiting) {
      const start = clamp(this.nextTurn, time, time + TURN * waiting.length);
      this.nextTurn = start + TURN;
      const [actor, friend] = party.actors as [Actor, Actor?];
      const hideout = isPlayful && !party.isHere && !friend ? findHideout(world, actor, party.meeting) : null;
      party.begin(start - time, hideout);
      if (!hideout && !party.isHere) this.plan(party);
      // S'il se cache, on regarde d'abord arriver sa famille.
      parting = { view: hideout && gate ? { x: gate.x, y: gate.y - 60 } : actor, isHiding: hideout !== null };
    }
    return parting;
  }

  /** Choisit qui la famille ira regarder en passant. Elle repart toujours avec le sien, et lui seul. */
  private plan(party: Party): void {
    const { terrain } = this.world;
    const [road, inside] = party.direct as [Point, Point];
    const { meeting } = party;
    const straight = distance(inside, meeting);
    // Chaque famille va voir les siens : deux familles ne s'arrêtent pas devant le même.
    const seen = new Set(this.parties.flatMap(({ visits }) => visits.map(({ friend }) => friend)));
    const friends = this.world.actors
      .filter((friend) => !friend.isAloft && !friend.perch && friend.mood !== 'sleep' && !seen.has(friend) && party.actors.every((actor) => distance(friend, actor) > REACH * 2))
      .map((friend) => ({ friend, detour: distance(inside, friend) + distance(friend, meeting) - straight }))
      .filter(({ detour }) => detour < DETOUR)
      .sort((a, b) => a.detour - b.detour)
      .slice(0, VISITS)
      .sort((a, b) => distance(inside, a.friend) - distance(inside, b.friend));
    const route = [road, inside];
    const visits: Party['visits'] = [];
    for (const { friend } of friends) {
      const path = terrain.findPath(route.at(-1)!, terrain.nearestWalkable(friend));
      if (!path) continue;
      const leg = [route.at(-1)!, ...path];
      const stop = pointAt(leg, Math.max(0, lengthOf(leg) - GLANCE));
      const at = lengthOf(route) + Math.max(0, lengthOf(leg) - GLANCE);
      // On garde le trajet jusqu'à l'arrêt : le reste mènerait sur les pattes du Pokémon.
      let walked = 0;
      for (const [i, point] of path.entries()) {
        walked += distance(leg[i]!, point);
        if (walked >= lengthOf(leg) - GLANCE) break;
        route.push(point);
      }
      route.push(stop);
      visits.push({ at, friend });
    }
    const rest = terrain.findPath(route.at(-1)!, meeting);
    if (visits.length === 0 || !rest) return;
    Object.assign(party, { visits, route: [...route, ...rest], length: lengthOf([...route, ...rest]) });
  }

  /** Une famille est là, ou en chemin. */
  get isBusy(): boolean {
    return this.parties.length > 0;
  }

  clear(): void {
    this.parties = [];
    this.cast = nobody();
  }

  get actors(): Actor[] {
    return [...this.cast.actors, ...this.parties.flatMap(({ actors }) => actors)];
  }

  get people(): Walker[] {
    return [...this.cast.people, ...this.parties.flatMap(({ isShown, duo }) => (isShown ? duo.people : []))];
  }

  /** Au bord de la carte, on s'efface peu à peu sur le chemin ; dans l'histoire, on sort de l'image. */
  opacityAt({ x, y, opacity }: Point & { opacity?: number }): number {
    if (opacity !== undefined || this.isStaged) return opacity ?? 1;
    const { width, height } = this.world.terrain;
    return 1 - clamp((Math.max(-x, x - width, y - height) - FADE[0]) / (FADE[1] - FADE[0]), 0, 1);
  }

  /** Le bout du chemin, tout en bas, passé le pont et le hameau : on n'y voit plus personne, pas même le Pokémon qui suit sa famille. */
  get road(): Point {
    return { x: this.gate?.x ?? this.world.terrain.width / 2, y: this.world.terrain.height + FADE[1] + REACH };
  }

  update(dt: number): void {
    for (const party of this.parties) party.update(dt, this.isCrossing(party), this.isTailing(party));
    this.parties = this.parties.filter(({ isGone }) => !isGone);
    if (!this.isStaged && (this.isAjar || this.parties.length + this.cast.people.length > 0)) this.swing();
  }

  /** Les autres familles qui sont en ce moment au ranch. */
  private othersThan(party: Party): Party[] {
    return this.parties.filter((other) => other !== party && other.isShown && other.time >= 0);
  }

  /** Personne ne se tient déjà là : ni une autre famille, ni un Pokémon du ranch. */
  isFree(spot: Point, party: Party): boolean {
    return [...this.world.actors, ...this.othersThan(party).flatMap(({ duo, actors }) => [...duo.people, ...actors])].every((who) => distance(who, spot) > ELBOWS);
  }

  /** D'autres gens arrivent tout près : une famille dans l'autre sens, ou quelqu'un d'une petite scène du ranch. */
  private isCrossing(party: Party): boolean {
    const [first] = party.duo.people;
    const isNear = (other: Walker): boolean => distance(other, first) < MEETING;
    return this.cast.people.some((other) => other.isWalking && isNear(other)) || this.othersThan(party).some((other) => this.isFacing(party, other) && isNear(other.duo.people[0]));
  }

  /** L'une vient à la rencontre de l'autre. Deux familles qui repartent vont au même portail : elles ne se croisent jamais. */
  private isFacing(party: Party, other: Party): boolean {
    if (party.isLeaving && other.isLeaving) return false;
    return other.isMoving ? !other.duo.isAlong(party.duo) : other.isLeaving !== party.isLeaving;
  }

  /** Une autre famille est juste devant, dans le même sens ou arrêtée là : on ne lui marche pas sur les pieds. */
  private isTailing(party: Party): boolean {
    const isAhead = (one: Party, other: Party): boolean => [...one.duo.people, ...(one.isLeaving ? one.actors : [])].some((who) => other.duo.hasInFront(who, ROOM));
    return this.othersThan(party).some((other) => {
      if ((other.isMoving && this.isFacing(party, other)) || !isAhead(other, party)) return false;
      // Chacune devant l'autre, à un croisement : la première venue passe.
      return !isAhead(party, other) || this.parties.indexOf(other) < this.parties.indexOf(party);
    });
  }

  /** De ce côté-ci du portail : au-delà, c'est la route. */
  isInside({ y }: Point): boolean {
    const { gate } = this;
    return !gate || y < gate.y - GATE_ROOM;
  }

  /** Le portail, qu'il soit ouvert ou fermé ; `undefined` ailleurs qu'au ranch. */
  get gate(): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => def.id === GATE.closed || def.id === GATE.open || def.id === BROKEN_GATE);
  }

  /** Le portail s'ouvre devant qui arrive, et se referme derrière lui. */
  private swing(): void {
    const { gate, cast } = this;
    if (!gate) return;
    const { wings } = this.world;
    const walking = [...cast.people, ...cast.actors, ...wings.people, ...this.parties.flatMap(({ isShown, isLeaving, duo, actors }) => [...(isShown ? duo.people : []), ...(isLeaving ? actors : [])])];
    const isNear = walking.some((who) => Math.abs(who.x - gate.x) < GATE_WIDTH && distance(who, gate) < GATE_RANGE);
    this.isAjar = isNear;
    const wanted = isNear ? GATE.open : GATE.closed;
    if (gate.def.id === wanted || gate.def.id === BROKEN_GATE) return;
    gate.def = this.world.decorDef(wanted) ?? gate.def;
    this.world.playSound('drop', isNear ? 0.8 : 0.65);
  }
}
