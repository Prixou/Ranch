import { widthOf } from '../ai/leisure';
import { pmdDirectionFromVector } from '../assets/pmd';
import { chance, distance } from '../core/math';
import type { DecorDef, Point, Rect } from '../core/types';
import type { Game } from '../game';
import { Acting, type Action } from '../story/acting';
import { Actor } from '../world/actor';
import type { Cast, Prop, Walker } from '../world/partings';
import type { DecorInstance } from '../world/things';
import { carry } from '../world/expansion';
import type { World } from '../world/world';
import type { Carnet } from './carnet';
import { HABITS } from './habits';

/** Un petit rien qui se joue sans fin dans un coin du monde, et que rien n'annonce. */
export type Script = (stage: Backstage) => Action;

/** Ce que l'on peut toucher : quelqu'un, un Pokémon, un accessoire, un décor, ou un coin du monde. */
export type Thing = Walker | Actor | Prop | DecorInstance | Rect;

interface Target {
  thing: Thing;
  /** Le curseur change au-dessus de ce qui sert ; un secret, lui, ne se trahit pas. */
  isPlain: boolean;
  isTouched: boolean;
}

/** Il manque plus de tant d'heures depuis tout à l'heure : on était ailleurs, et tout reprend de zéro. */
const GAP = 0.4;
/** Un doigt ne vise pas mieux que ça, en pixels du monde. */
const FINGER = 30;
/** Au-delà, un décor se touche là où il est dessiné, pas dans les coins vides de son image. */
const LARGE = 48;
/** Quelqu'un, de ses pieds à son chapeau. */
const PERSON = { half: 13, height: 46, feet: 5 } as const;
/** Secondes entre deux regards : qui a quelque chose à nous montrer ? */
const GLANCE = 0.3;
/** Un éclat, de loin en loin, sur ce qui est caché : couleurs, et secondes entre deux. */
const GLINT = { colors: ['#fff8d8', '#ffe9a0', '#ffffff'], every: 5 } as const;
/** Une pause d'un pas ou deux : passé ce délai, on n'arrête pas quelqu'un qui marche. */
const BRAKE = 0.12;

/**
 * Ce qui se cache dans un monde, ranch, maison ou lieu de promenade : les gens que l'on touche s'arrêtent et réagissent (habits.ts), et de
 * petites scènes attendent qu'on les trouve. Rien ici n'empêche jamais de jouer.
 */
export class Backstage extends Acting {
  private targets = new Set<Target>();
  private stage: unknown[] = [];
  private hour = 0;
  private glance = 0;
  /** Ce que l'on retient d'une fois sur l'autre, tant que l'on reste ici. */
  readonly memory = new Map<string, unknown>();
  /** Ce que ces petites scènes ont posé dans le décor, et ce qu'elles ont mis de côté. */
  private readonly own = new Set<DecorInstance>();
  private hidden: DecorInstance[] = [];
  /** Quelqu'un qui vit ici, et son Pokémon. */
  local: { readonly who: Walker; readonly mate: Actor; isAway?: boolean } | null = null;

  constructor(
    readonly game: Game,
    world: World,
    private readonly scripts: readonly Script[],
  ) {
    super(world, game.content);
  }

  get carnet(): Carnet {
    return this.game.carnet;
  }

  protected override get cast(): Cast {
    return this.world.wings;
  }

  get time(): number {
    return this.world.time;
  }

  get props(): Prop[] {
    return this.cast.props;
  }

  update(dt: number): void {
    const { clock, terrain, wings } = this.world;
    const stage = [terrain, wings];
    const skipped = (clock.hour - this.hour + 24) % 24;
    this.hour = clock.hour;
    const isNew = terrain !== this.stage[0];
    if (stage.some((one, i) => one !== this.stage[i]) || skipped > GAP) {
      this.stage = stage;
      // Un terrain tout neuf a déjà retrouvé ses vrais décors.
      if (isNew) this.hidden = [];
      this.start();
    }
    this.advance(dt);
    this.glance -= dt;
    if (this.glance > 0) return;
    this.glance = GLANCE;
    for (const person of this.people) person.hasMore = !person.isGreeting && this.noticed(person) !== null;
  }

  private start(): void {
    this.reset();
    this.empty();
    this.targets.clear();
    this.clearDecor();
    this.local = null;
    this.world.notices = this.game.outing?.world === this.world ? [] : this.world.notices;
    for (const person of this.people) person.isGreeting = false;
    for (const script of this.scripts) this.aside(script(this));
  }

  // ── Toucher ────────────────────────────────────────────────────────────────

  /** Vrai si l'on a touché quelqu'un, ou quelque chose de caché. */
  touch(point: Point): boolean {
    const found = this.at(point);
    if (!found) return false;
    if ('isTouched' in found) found.isTouched = true;
    else this.aside('row' in found ? this.greet(found) : this.pet(found));
    return true;
  }

  /** Là, le curseur devient une main : quelqu'un, ou quelque chose qui sert. */
  isPlainAt(point: Point): boolean {
    const found = this.at(point);
    return found !== null && (!('isTouched' in found) || found.isPlain);
  }

  /** Ce que l'on touche ici : le plus petit d'abord, il est posé sur le reste ; à taille égale, le plus près de nous. */
  private at(point: Point): Target | Walker | Actor | null {
    const own = [...this.targets].map((target) => ({ found: target as Target | Walker | Actor, thing: target.thing }));
    const taken = new Set(own.map(({ thing }) => thing));
    const others = [...this.people, ...this.world.extras].filter((who) => !taken.has(who) && this.world.partings.opacityAt(who) > 0.5).map((who) => ({ found: who, thing: who }));
    const hits = [...own, ...others].flatMap(({ found, thing }) => {
      const area = this.areaOf(thing);
      return this.isOn(point, thing, area) ? [{ found, size: area.width * area.height, depth: area.y + area.height }] : [];
    });
    return hits.sort((a, b) => (Math.abs(a.size - b.size) > 400 ? a.size - b.size : b.depth - a.depth))[0]?.found ?? null;
  }

  private get people(): Walker[] {
    const { partings, roadside, wings } = this.world;
    return [...partings.people, ...roadside.people, ...wings.people];
  }

  private areaOf(thing: Thing): Rect {
    const { world } = this;
    if (thing instanceof Actor) {
      const [half, height] = [Math.max(14, widthOf(world, thing) / 2), Math.max(26, world.headHeight(thing))];
      return { x: thing.x - half, y: thing.y - thing.z - height, width: half * 2, height: height + PERSON.feet };
    }
    if ('row' in thing) return { x: thing.x - PERSON.half, y: thing.y - (thing.z ?? 0) - PERSON.height, width: PERSON.half * 2, height: PERSON.height + PERSON.feet };
    if ('def' in thing) return world.boundsOf(thing.def as DecorDef, { x: thing.x, y: thing.y - ('z' in thing ? thing.z : 0) });
    return thing;
  }

  private isOn(point: Point, thing: Thing, { x, y, width, height }: Rect): boolean {
    const [dx, dy] = [Math.max(3, (FINGER - width) / 2), Math.max(3, (FINGER - height) / 2)];
    if (point.x < x - dx || point.x > x + width + dx || point.y < y - dy || point.y > y + height + dy) return false;
    if (!('def' in thing) || Math.min(width, height) < LARGE) return true;
    return this.world.isDrawnAt(thing.def as DecorDef, { x: thing.x, y: thing.y - ('z' in thing ? thing.z : 0) }, point);
  }

  /** Attend que l'on touche ceci ; faux si `whilst` cesse d'être vrai avant. */
  *touched(thing: Thing, { isPlain = false, whilst = () => true }: { isPlain?: boolean; whilst?: () => boolean } = {}): Action<boolean> {
    const target: Target = { thing, isPlain, isTouched: false };
    this.targets.add(target);
    while (!target.isTouched && whilst()) yield;
    this.targets.delete(target);
    return target.isTouched;
  }

  /** Attend que ce soit vrai, en regardant de temps en temps seulement. */
  *until(isTrue: () => boolean, pace = 0.5): Action {
    while (!isTrue()) yield* this.wait(pace);
  }

  // ── Les gens ───────────────────────────────────────────────────────────────

  /** Comme si on l'avait touché : il s'arrête, et réagit. */
  hail(who: Walker): void {
    this.aside(this.greet(who));
  }

  /** Une chose que l'on attendait depuis longtemps : la vue se tourne vers elle, si l'on regardait ailleurs. */
  show(point: Point): void {
    if (!this.isInView(point, 0)) this.game.scene.renderer.camera.glideTo(point);
  }

  /** Ce que l'on remarquerait chez cette personne en la touchant maintenant. */
  private noticed(who: Walker): string | null {
    const id = HABITS.get(who.row)?.notices?.(this, who) ?? null;
    return id !== null && !this.carnet.has(id) ? id : null;
  }

  /** On vient de toucher quelqu'un : il s'arrête, se tourne vers nous, et l'on remarque parfois un détail. */
  private *greet(who: Walker): Action {
    if (who.isGreeting) return;
    const habit = HABITS.get(who.row);
    who.isGreeting = true;
    for (let time = 0; who.isWalking && time < BRAKE; time += this.dt) yield;
    // Une famille venue chercher son Pokémon ne s'arrête pas pour nous.
    const isBusy = who.isWalking;
    const before = who.direction8;
    if (!isBusy) yield* this.pivot(who, 0, 0.22);
    const id = this.noticed(who);
    if (id) this.carnet.find(id, { x: who.x, y: who.y - (who.z ?? 0) - PERSON.height / 2 });
    // Une chose à la fois : ce qu'il a à vendre ou à raconter, ce sera en le touchant de nouveau.
    yield* (id ? undefined : habit?.greet?.(this, who, isBusy)) ?? this.nod(who, isBusy);
    if (!isBusy) yield* this.pivot(who, before, 0.28);
    who.isGreeting = false;
  }

  /** Un petit signe : une note, un cœur, ou un bond. */
  *nod(who: Walker, isBusy = false): Action {
    const { world } = this;
    world.emoteAt(who, (who.z ?? 0) + PERSON.height, chance(0.6) ? 'music' : 'heart', isBusy ? 1 : 2);
    world.playSound('pet', 1.15, 0.6);
    // Assis tout en haut, ou dans l'eau, on ne saute pas.
    if (!isBusy && !who.dip && chance(0.4)) yield* this.jump(who);
    if (!isBusy) yield* this.wait(0.9);
  }

  /** Se tourne vers ceci, même pendant qu'il nous regarde. */
  *swivel(who: Walker, focus: Point, seconds = 0.3): Action {
    yield* this.pivot(who, pmdDirectionFromVector(focus.x - who.x, focus.y - who.y), seconds);
  }

  /** Le Pokémon de quelqu'un. */
  private *pet(actor: Actor): Action {
    this.world.emote(actor, chance(0.6) ? 'heart' : 'music', 3);
    this.world.playSound('pet');
    if (actor.isGrounded) actor.hop(110);
    yield;
  }

  // ── De quoi écrire une petite scène ────────────────────────────────────────

  decor(...items: string[]): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => items.includes(def.id));
  }

  /** Pose quelque chose, avec sa vraie ombre ; tout s'en va quand les scènes recommencent. */
  put(item: string, spot: Point, changes: Partial<DecorInstance> = {}): DecorInstance {
    const { world } = this;
    const def = world.decorDef(item);
    const decor: DecorInstance = { def: def ?? [...this.content.items.decorations.values()][0]!, x: Math.round(spot.x), y: Math.round(spot.y), ...changes };
    this.own.add(decor);
    // Un nouveau tableau : les ombres se repeignent.
    if (def) world.decor = [...world.decor, decor];
    return decor;
  }

  take(decor: DecorInstance): void {
    this.own.delete(decor);
    this.world.decor = this.world.decor.filter((other) => other !== decor);
  }

  /** Met de côté un vrai décor du lieu ; il revient quand les scènes recommencent. */
  hide(decor: DecorInstance): void {
    this.hidden.push(decor);
    this.world.decor = this.world.decor.filter((other) => other !== decor);
  }

  private clearDecor(): void {
    if (this.own.size + this.hidden.length > 0) this.world.decor = [...this.world.decor.filter((decor) => !this.own.has(decor)), ...this.hidden];
    this.own.clear();
    this.hidden = [];
  }

  /** Le même objet, un peu changé : ouvert, plus grand, habité. */
  become(decor: DecorInstance, item: string): void {
    const { world } = this;
    decor.def = world.decorDef(item) ?? decor.def;
    world.decor = [...world.decor];
  }

  /** Un coin du monde, en cases de son plan d'origine, ou de son plan agrandi jusqu'à ce niveau : il suit le terrain quand on l'agrandit encore. */
  spot(x: number, y: number, since = 1): Point {
    const { outing } = this.game;
    const [land, grown] = outing?.world === this.world ? [outing.biome.place, outing.biome.level - 1] : [this.content.ranch, this.world.garden.expansions];
    return carry({ x: x * land.tileSize, y: y * land.tileSize }, land.expansions.slice(since - 1, grown), land.tileSize);
  }

  /** Le jour d'aujourd'hui décide, et n'en change pas d'avis : de 0 à 1. */
  luck(salt: number, day = this.world.clock.day): number {
    const value = Math.sin(day * 127.1 + salt * 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  /** D'un point à l'autre par les airs, en arc ; `z` : la hauteur d'arrivée. */
  *glide(who: Actor | Prop, to: Point & { z: number }, seconds: number, arc = 0): Action {
    const from = { x: who.x, y: who.y, z: who.z };
    if (who instanceof Actor) who.face({ x: to.x, y: to.y - to.z / 4 });
    for (let time = 0; time < seconds; time += this.dt) {
      const t = Math.min(1, time / seconds);
      const ease = t * t * (3 - 2 * t);
      Object.assign(who, { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease, z: from.z + (to.z - from.z) * ease + arc * 4 * t * (1 - t) }, who instanceof Actor ? { vz: 0 } : {});
      yield;
    }
    Object.assign(who, to, who instanceof Actor ? { vz: 0 } : {});
  }

  *fade(who: { opacity?: number }, from: number, to: number, seconds = 0.6): Action {
    yield* this.during(seconds, (t) => (who.opacity = from + (to - from) * t));
    if (to === 1) who.opacity = undefined;
  }

  /** Personne n'apparaît sous nos yeux : on attend que cet endroit soit hors de vue ; faux si cela dure trop. */
  *unseen(spot: Point, patience = 12, margin = 70): Action<boolean> {
    for (let time = 0; this.isInView(spot, margin); time += this.dt) {
      if (time > patience) return false;
      yield;
    }
    return true;
  }

  /** Quelqu'un prend sa place sans que l'on voie d'où il sort : déjà là si l'on ne regardait pas, sinon il arrive à pied par `way`. */
  *settle(who: Actor | Walker, way: readonly Point[], spot: Point, speed = 70): Action {
    const isHidden = yield* this.unseen(spot, 4);
    if (isHidden) return void Object.assign(who, { x: spot.x, y: spot.y });
    yield* this.walk(who, speed, [...way, spot], true);
  }

  isTime(...hours: readonly (readonly [number, number])[]): boolean {
    const { hour } = this.world.clock;
    return hours.some(([from, to]) => (from < to ? hour >= from && hour < to : hour >= from || hour < to));
  }

  /** Un éclat discret, de loin en loin, là où il y a quelque chose à trouver. */
  *glint(spot: () => Point & { z?: number }, whilst: () => boolean): Action {
    yield* this.wait(Math.random() * GLINT.every);
    while (whilst()) {
      const { x, y, z = 0 } = spot();
      this.world.spray({ x, y }, z + 4, GLINT.colors, { count: 3, power: 26, spread: 7 });
      yield* this.wait(GLINT.every * (0.8 + Math.random() * 0.6));
    }
  }

  /** Vrai si le joueur voit cet endroit. */
  isInView({ x, y }: Point, margin = 40): boolean {
    const { camera, canvas } = this.game.scene.renderer;
    if (this.game.scene.world !== this.world) return false;
    const { x: left, y: top } = camera.toScreen({ x: x - margin, y: y - margin });
    const { x: right, y: bottom } = camera.toScreen({ x: x + margin, y: y + margin });
    return right > 0 && bottom > 0 && left < canvas.width && top < canvas.height;
  }

  /** Celui-ci passe, le temps de l'approcher. */
  near(who: Point, spot: Point, reach: number): boolean {
    return distance(who, spot) < reach;
  }
}
