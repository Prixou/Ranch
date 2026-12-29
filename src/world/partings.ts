import { pmdDirectionFromVector } from '../assets/pmd';
import { clamp, distance } from '../core/math';
import type { ItemDef, Point, Wealth } from '../core/types';
import type { Actor } from './actor';
import { BESIDE, Duo, lengthOf, pointAt, trot } from './duo';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Le portail du ranch, fermé puis grand ouvert. */
const GATE = { closed: 'gate', open: 'gate_open' } as const;
/** Il s'ouvre quand quelqu'un en est à cette distance, en pixels. */
const GATE_RANGE = 74;
/** Demi-largeur du passage : longer la clôture ne l'ouvre pas ; et la place qu'il prend, en hauteur. */
const GATE_WIDTH = 50;
const GATE_ROOM = 20;
/** Allure d'une famille, en pixels par seconde ; elle presse le pas si le ranch est grand. */
const PACE = 72;
const LONGEST_WALK = 9;
/** Deux familles ne passent jamais le portail en même temps : la suivante attend autant de secondes. */
const TURN = 2.6;
/** D'où elle arrive, sous le portail, et la distance où l'on cesse de la voir. */
const ROAD = 120;
const FADE = [34, 66] as const;
/** Une famille s'arrête à cette distance de son Pokémon. */
const REACH = 32;
/** Des gens qui se croisent se font de la place à partir de cette distance. */
const MEETING = 96;
/** Et de chaque côté du Pokémon, aux retrouvailles. */
const AROUND = 25;
const HELLO = 2.6;
/** Au départ, le Pokémon attend au plus autant de secondes que sa famille passe devant. */
const PATIENCE = 1.2;
/** En chemin, la famille s'arrête voir d'autres Pokémon : combien au plus, à quel détour près, à quelle distance, combien de temps. */
const VISITS = 2;
const DETOUR = 220;
const GLANCE = 40;
const GLANCE_TIME = 1.7;
/** Parti plus loin que ça entre-temps, on ne s'arrête plus pour lui. */
const GONE = 110;
/** Six familles de deux personnes par train de vie, dans l'ordre de la planche. */
const RANKS: readonly Wealth[] = ['modest', 'average', 'wealthy', 'patron'];
const FAMILIES = 6;
const PEOPLE = 2;

/** Les lignes d'une famille sur la planche des marcheurs : une par personne. */
export function familyRows(look: number, wealth: Wealth): number[] {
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
  /** Hauteur d'un saut, en pixels. */
  z?: number;
  /** Il se tait : points déjà affichés dans sa bulle, de 0 à 3. */
  dots?: number;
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

interface Party {
  readonly actor: Actor;
  readonly duo: Duo;
  /** Du bout du chemin jusqu'au Pokémon : par le plus court, puis, à l'aller, par ceux que l'on passe voir. */
  readonly direct: readonly Point[];
  route: readonly Point[];
  length: number;
  /** Ceux que l'on va voir, et à quelle distance du départ. */
  visits: { at: number; friend: Actor }[];
  phase: 'waiting' | 'coming' | 'looking' | 'greeting' | 'leaving';
  /** Chemin parcouru par la première personne, depuis le bout du chemin. */
  at: number;
  /** Secondes dans cette phase ; négatif : son tour n'est pas encore venu. */
  time: number;
}

/**
 * Les familles qui viennent chercher leur Pokémon, et regardent les autres en passant. L'adoption est déjà faite et enregistrée : ceci n'est
 * que le spectacle, que l'on peut manquer sans rien perdre.
 */
export class Partings {
  private parties: Party[] = [];
  /** Les personnages d'une scène (src/story, src/days), qui suivent leur scénario et rien d'autre, et ce dont ils se servent. */
  cast: { people: Walker[]; actors: Actor[]; props: Prop[] } = { people: [], actors: [], props: [] };
  /** Un monde fait pour une scène : le scénario tient le portail, et l'on sort de l'image sans s'effacer. */
  isStaged = false;
  private isAjar = false;
  /** L'heure à laquelle la prochaine famille peut passer le portail. */
  private nextTurn = 0;

  constructor(private readonly world: World) {}

  /** Le Pokémon a quitté le ranch ; il attend sur place que sa famille arrive. */
  add(actor: Actor, look: number, wealth: Wealth): void {
    const gate = this.gate;
    if (!gate) return;
    const { terrain } = this.world;
    const meeting = terrain.nearestWalkable(actor);
    const inside = terrain.nearestWalkable({ x: gate.x, y: gate.y - 44 });
    const path = terrain.findPath(inside, meeting) ?? [meeting];
    const route = [{ x: gate.x, y: gate.y + ROAD }, inside, ...path];
    const people = familyRows(look, wealth).map((row, i) => ({ x: gate.x + i * BESIDE, y: gate.y + ROAD, row, direction8: 4, stride: 0, isWalking: false }));
    Object.assign(actor, { z: 0, vx: 0, vy: 0, perch: null, isSought: false, wish: null, mood: 'idle' });
    this.parties.push({ actor, duo: new Duo(this.world, people), direct: route, route, length: lengthOf(route), visits: [], phase: 'waiting', at: 0, time: 0 });
  }

  /** Les au revoir sont dits : les familles se mettent en route. Renvoie où regarder. */
  begin(): Point | null {
    const waiting = this.parties.filter(({ phase }) => phase === 'waiting');
    const { time } = this.world;
    for (const party of waiting) {
      const start = clamp(this.nextTurn, time, time + TURN * waiting.length);
      this.nextTurn = start + TURN;
      Object.assign(party, { phase: 'coming', time: time - start });
      this.plan(party);
    }
    return waiting.at(-1)?.actor ?? null;
  }

  /** Choisit qui la famille ira regarder en passant. Elle repart toujours avec le sien, et lui seul. */
  private plan(party: Party): void {
    const { terrain } = this.world;
    const [road, inside] = party.direct as [Point, Point];
    const meeting = party.direct.at(-1)!;
    const straight = distance(inside, meeting);
    const friends = this.world.actors
      .filter((friend) => !friend.isAloft && !friend.perch && friend.mood !== 'sleep' && distance(friend, party.actor) > REACH * 2)
      .map((friend) => ({ friend, detour: distance(inside, friend) + distance(friend, meeting) - straight }))
      .filter(({ detour }) => detour < DETOUR)
      .sort((a, b) => a.detour - b.detour)
      .slice(0, VISITS)
      .sort((a, b) => distance(inside, a.friend) - distance(inside, b.friend));
    const route = [road, inside];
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
      party.visits.push({ at, friend });
    }
    const rest = terrain.findPath(route.at(-1)!, meeting);
    if (party.visits.length === 0 || !rest) {
      party.visits = [];
      return;
    }
    party.route = [...route, ...rest];
    party.length = lengthOf(party.route);
  }

  /** Une famille est là, ou en chemin. */
  get isBusy(): boolean {
    return this.parties.length > 0;
  }

  clear(): void {
    this.parties = [];
    this.cast = { people: [], actors: [], props: [] };
  }

  get actors(): Actor[] {
    return [...this.cast.actors, ...this.parties.map(({ actor }) => actor)];
  }

  get people(): Walker[] {
    return [...this.cast.people, ...this.parties.flatMap(({ phase, duo }) => (phase === 'waiting' ? [] : duo.people))];
  }

  /** Au-delà du portail, on s'efface peu à peu sur le chemin ; dans l'histoire, on sort de l'image. */
  opacityAt({ y, opacity }: Point & { opacity?: number }): number {
    if (opacity !== undefined || this.isStaged) return opacity ?? 1;
    const { gate } = this;
    return gate ? 1 - clamp((y - gate.y - FADE[0]) / (FADE[1] - FADE[0]), 0, 1) : 1;
  }

  update(dt: number): void {
    for (const party of this.parties) this.advance(party, dt);
    this.parties = this.parties.filter(({ phase, at }) => phase !== 'leaving' || at > 0);
    if (!this.isStaged && (this.isAjar || this.parties.length + this.cast.people.length > 0)) this.swing();
  }

  private advance(party: Party, dt: number): void {
    const { actor, duo, visits } = party;
    const { people } = duo;
    const pace = Math.max(PACE, lengthOf(party.direct) / LONGEST_WALK);
    const { length } = party;
    const goal = Math.max(0, length - REACH);
    party.time += dt;
    if (party.time < 0) return void this.lead(party, null, pace, dt);
    if (party.phase === 'coming') {
      const next = visits[0];
      party.at = Math.min(goal, next?.at ?? goal, party.at + pace * dt);
      if (next && party.at === next.at) {
        const isHere = this.world.actors.includes(next.friend) && distance(next.friend, people[0]!) < GONE;
        if (isHere) {
          Object.assign(party, { phase: 'looking', time: 0 });
          // S'il dort, on le regarde sans le réveiller.
          if (next.friend.mood !== 'sleep') {
            next.friend.hop(90);
            this.world.emote(next.friend, 'music', 2);
          }
          this.world.emoteAt(people[1]!, 44, 'heart', 1);
        } else visits.shift();
      } else if (party.at === goal) {
        Object.assign(party, { phase: 'greeting', time: 0 });
        actor.mood = 'happy';
        actor.hop(120);
        this.world.emote(actor, 'heart', 5);
        this.world.playSound('pet');
      }
    } else if (party.phase === 'looking' && party.time > GLANCE_TIME) {
      visits.shift();
      party.phase = 'coming';
    } else if (party.phase === 'greeting' && party.time > HELLO) {
      Object.assign(party, { phase: 'leaving', time: 0 });
      party.route = party.direct;
      party.length = lengthOf(party.direct);
      party.at = Math.max(0, party.length - REACH);
      actor.mood = 'idle';
    } else if (party.phase === 'leaving') party.at = Math.max(0, party.at - pace * dt);

    const isLeaving = party.phase === 'leaving';
    const isGreeting = party.phase === 'greeting';
    const { route, at } = party;
    const { terrain } = this.world;
    const isMeeting = this.isCrossing(people) || this.parties.some((other) => other !== party && other.phase !== 'waiting' && other.time >= 0 && (other.phase === 'leaving') !== isLeaving && distance(other.duo.people[0], people[0]!) < MEETING);
    // Au moment des retrouvailles, on l'entoure sans le cacher.
    if (isGreeting) duo.gather([-AROUND, AROUND].map((x) => terrain.nearestWalkable({ x: actor.x + x, y: actor.y - 3 })), pace, dt);
    else duo.advance({ route, at, pace, isBack: isLeaving, isMeeting, isOnRoad: !this.isInside(pointAt(route, at)) }, dt);
    const seen = isGreeting ? actor : party.phase === 'looking' ? visits[0]!.friend : null;
    if (seen) for (const person of people) if (!person.isWalking) person.direction8 = pmdDirectionFromVector(seen.x - person.x, seen.y - person.y);
    // Il les laisse passer devant avant de les suivre.
    const isBehind = isLeaving && (party.time > PATIENCE || distance(people[0]!, actor) > REACH * 0.8);
    if (isBehind) party.time = PATIENCE + 1;
    const tail = isBehind ? pointAt(route, at + REACH + duo.tail) : null;
    const { shift } = duo;
    this.lead(party, tail && { x: tail.x + shift.x, y: tail.y + shift.y }, pace, dt);
  }

  /** Quelqu'un d'une petite scène du ranch passe tout près. */
  private isCrossing(people: readonly Walker[]): boolean {
    return this.cast.people.some((other) => other.isWalking && distance(other, people[0]!) < MEETING);
  }

  /** De ce côté-ci du portail : au-delà, c'est la route. */
  isInside({ y }: Point): boolean {
    const { gate } = this;
    return !gate || y < gate.y - GATE_ROOM;
  }

  /** Le Pokémon attend, regarde venir sa famille, puis la suit. */
  private lead({ actor, duo, phase }: Party, target: Point | null, pace: number, dt: number): void {
    trot(actor, target, pace * 1.4, dt);
    if (actor.speed <= 5 && phase !== 'waiting') actor.face(duo.people[0]);
    // Son petit bond de joie retombe tout seul.
    if (!actor.isGrounded || actor.vz > 0) {
      actor.vz -= 520 * dt;
      actor.z = Math.max(0, actor.z + actor.vz * dt);
      if (actor.z === 0) actor.vz = 0;
    }
    actor.animate(dt, 0);
  }

  /** Le portail, qu'il soit ouvert ou fermé ; `undefined` ailleurs qu'au ranch. */
  get gate(): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => def.id === GATE.closed || def.id === GATE.open);
  }

  /** Le portail s'ouvre devant qui arrive, et se referme derrière lui. */
  private swing(): void {
    const { gate, cast } = this;
    if (!gate) return;
    const walking = [...cast.people, ...cast.actors, ...this.parties.flatMap(({ phase, duo, actor }) => (phase === 'waiting' ? [] : [...duo.people, ...(phase === 'leaving' ? [actor] : [])]))];
    const isNear = walking.some((who) => Math.abs(who.x - gate.x) < GATE_WIDTH && distance(who, gate) < GATE_RANGE);
    this.isAjar = isNear;
    const wanted = isNear ? GATE.open : GATE.closed;
    if (gate.def.id === wanted) return;
    gate.def = this.world.decorDef(wanted) ?? gate.def;
    this.world.playSound('drop', isNear ? 0.8 : 0.65);
  }
}
