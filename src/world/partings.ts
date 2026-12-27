import { pmdDirectionFromVector } from '../assets/pmd';
import { clamp, distance } from '../core/math';
import type { Point, Wealth } from '../core/types';
import type { Actor } from './actor';
import type { World } from './world';

/** Le portail du ranch, fermé puis grand ouvert. */
const GATE = { closed: 'gate', open: 'gate_open' } as const;
/** Il s'ouvre quand quelqu'un en est à cette distance, en pixels. */
const GATE_RANGE = 74;
/** Allure d'une famille, en pixels par seconde ; elle presse le pas si le ranch est grand. */
const PACE = 72;
const LONGEST_WALK = 9;
/** D'où elle arrive, sous le portail, et la distance où l'on cesse de la voir. */
const ROAD = 120;
const FADE = [34, 66] as const;
/** Une famille s'arrête à cette distance de son Pokémon. */
const REACH = 32;
/** Écart entre deux personnes, de front et l'une derrière l'autre. */
const BESIDE = 21;
const BEHIND = 7;
/** Et de chaque côté du Pokémon, aux retrouvailles. */
const AROUND = 25;
const HELLO = 2.6;
/** Six familles de deux personnes par train de vie, dans l'ordre de la planche. */
const RANKS: readonly Wealth[] = ['modest', 'average', 'wealthy', 'patron'];
const FAMILIES = 6;
const PEOPLE = 2;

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
  isWalking: boolean;
}

interface Party {
  readonly actor: Actor;
  readonly people: readonly Walker[];
  /** Du bout du chemin jusqu'au Pokémon. */
  readonly route: readonly Point[];
  readonly length: number;
  phase: 'waiting' | 'coming' | 'greeting' | 'leaving';
  /** Chemin parcouru par la première personne, depuis le bout du chemin. */
  at: number;
  time: number;
}

/**
 * Les familles qui viennent chercher leur Pokémon. L'adoption est déjà faite et enregistrée : ceci n'est
 * que le spectacle, que l'on peut manquer sans rien perdre.
 */
export class Partings {
  private parties: Party[] = [];
  /** Les personnages de l'histoire (src/story), qui suivent leur scénario et rien d'autre. */
  cast: { people: Walker[]; actors: Actor[] } = { people: [], actors: [] };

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
    const family = RANKS.indexOf(wealth) * FAMILIES + (Math.abs(Math.floor(look)) % FAMILIES);
    const people = Array.from({ length: PEOPLE }, (_, i) => ({ x: gate.x + i * BESIDE, y: gate.y + ROAD, row: family * PEOPLE + i, direction8: 4, stride: 0, isWalking: false }));
    Object.assign(actor, { z: 0, vx: 0, vy: 0, perch: null, isInFront: false, wish: null, mood: 'idle' });
    this.parties.push({ actor, people, route, length: lengthOf(route), phase: 'waiting', at: 0, time: 0 });
  }

  /** Les au revoir sont dits : les familles se mettent en route. Renvoie où regarder. */
  begin(): Point | null {
    const waiting = this.parties.filter(({ phase }) => phase === 'waiting');
    for (const party of waiting) party.phase = 'coming';
    return waiting.at(-1)?.actor ?? null;
  }

  clear(): void {
    this.parties = [];
  }

  get actors(): Actor[] {
    return [...this.cast.actors, ...this.parties.map(({ actor }) => actor)];
  }

  get people(): Walker[] {
    return [...this.cast.people, ...this.parties.flatMap(({ phase, people }) => (phase === 'waiting' ? [] : people))];
  }

  /** Au-delà du portail, on s'efface peu à peu sur le chemin ; dans l'histoire, on sort de l'image. */
  opacityAt(who: Point): number {
    const { gate, cast } = this;
    const { y } = who;
    const isActing = [...cast.people, ...cast.actors].some((other) => other === who);
    return gate && !isActing ? 1 - clamp((y - gate.y - FADE[0]) / (FADE[1] - FADE[0]), 0, 1) : 1;
  }

  update(dt: number): void {
    if (this.parties.length === 0) return;
    for (const party of this.parties) this.advance(party, dt);
    this.parties = this.parties.filter(({ phase, at }) => phase !== 'leaving' || at > 0);
    this.swing();
  }

  private advance(party: Party, dt: number): void {
    const { actor, people, route, length } = party;
    const pace = Math.max(PACE, length / LONGEST_WALK);
    const goal = Math.max(0, length - REACH);
    party.time += dt;
    if (party.phase === 'coming') {
      party.at = Math.min(goal, party.at + pace * dt);
      if (party.at === goal) {
        Object.assign(party, { phase: 'greeting', time: 0 });
        actor.mood = 'happy';
        actor.hop(120);
        this.world.emote(actor, 'heart', 5);
        this.world.playSound('pet');
      }
    } else if (party.phase === 'greeting' && party.time > HELLO) {
      party.phase = 'leaving';
      actor.mood = 'idle';
    } else if (party.phase === 'leaving') party.at = Math.max(0, party.at - pace * dt);

    const isLeaving = party.phase === 'leaving';
    const here = pointAt(route, party.at);
    const ahead = pointAt(route, party.at + (isLeaving ? -8 : 8));
    const [dx, dy] = [ahead.x - here.x, ahead.y - here.y];
    const norm = Math.hypot(dx, dy) || 1;
    // Toujours du même côté du chemin, à l'aller comme au retour : de l'autre, il y a un buisson.
    const side = isLeaving ? -1 : 1;
    for (const [i, person] of people.entries()) {
      // La seconde personne marche à côté de la première, un rien en retrait.
      // Au moment des retrouvailles, on l'entoure sans le cacher.
      const target = party.phase === 'greeting' ? { x: actor.x + (i === 0 ? -1 : 1) * AROUND, y: actor.y - 3 } : { x: here.x - (dy / norm) * BESIDE * i * side - (dx / norm) * BEHIND * i, y: here.y + (dx / norm) * BESIDE * i * side * 0.8 - (dy / norm) * BEHIND * i };
      step(person, target, pace * (i === 0 ? 1 : 1.5), dt);
      if (!person.isWalking && party.phase === 'greeting') person.direction8 = pmdDirectionFromVector(actor.x - person.x, actor.y - person.y);
    }
    this.lead(party, isLeaving ? pointAt(route, party.at + REACH) : null, pace, dt);
  }

  /** Le Pokémon attend, regarde venir sa famille, puis la suit. */
  private lead({ actor, people, phase }: Party, target: Point | null, pace: number, dt: number): void {
    const from = { x: actor.x, y: actor.y };
    if (target) {
      const gap = distance(actor, target);
      const move = Math.min(gap, pace * 1.4 * dt);
      if (gap > 0.01) Object.assign(actor, { x: actor.x + ((target.x - actor.x) / gap) * move, y: actor.y + ((target.y - actor.y) / gap) * move });
    }
    Object.assign(actor, { vx: (actor.x - from.x) / dt, vy: (actor.y - from.y) / dt });
    if (actor.speed > 5) actor.faceMovement();
    else if (phase !== 'waiting') actor.face(people[0]!);
    // Son petit bond de joie retombe tout seul.
    if (!actor.isGrounded || actor.vz > 0) {
      actor.vz -= 520 * dt;
      actor.z = Math.max(0, actor.z + actor.vz * dt);
      if (actor.z === 0) actor.vz = 0;
    }
    actor.animate(dt, 0);
  }

  private get gate() {
    return this.world.decor.find(({ def }) => def.id === GATE.closed || def.id === GATE.open);
  }

  /** Le portail s'ouvre devant la famille et se referme derrière elle. */
  private swing(): void {
    const { gate } = this;
    if (!gate) return;
    const isNear = this.parties.some(({ phase, people, actor }) => phase !== 'waiting' && [...people, ...(phase === 'leaving' ? [actor] : [])].some((who) => distance(who, gate) < GATE_RANGE));
    const wanted = isNear ? GATE.open : GATE.closed;
    if (gate.def.id === wanted) return;
    gate.def = this.world.decorDef(wanted) ?? gate.def;
    this.world.playSound('drop', isNear ? 0.8 : 0.65);
  }
}

function step(person: Walker, target: Point, speed: number, dt: number): void {
  const gap = distance(person, target);
  const move = Math.min(gap, speed * dt);
  person.isWalking = move > speed * dt * 0.25;
  if (gap < 0.01) return;
  const [dx, dy] = [((target.x - person.x) / gap) * move, ((target.y - person.y) / gap) * move];
  if (person.isWalking) person.direction8 = pmdDirectionFromVector(dx, dy);
  person.stride = person.isWalking ? person.stride + move : 0;
  person.x += dx;
  person.y += dy;
}

const lengthOf = (route: readonly Point[]): number => route.slice(1).reduce((sum, point, i) => sum + distance(route[i]!, point), 0);

/** Le point du trajet à cette distance de son début. */
function pointAt(route: readonly Point[], at: number): Point {
  let left = Math.max(0, at);
  for (let i = 1; i < route.length; i++) {
    const [from, to] = [route[i - 1]!, route[i]!];
    const gap = distance(from, to);
    if (left <= gap && gap > 0) return { x: from.x + ((to.x - from.x) * left) / gap, y: from.y + ((to.y - from.y) * left) / gap };
    left -= gap;
  }
  return route.at(-1)!;
}
