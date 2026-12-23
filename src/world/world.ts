import { Director } from '../ai/director';
import { REUNION_DURATION } from '../ai/behaviours/gather';
import { switchState, think } from '../ai/brain';
import type { SpriteBank } from '../assets/bank';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, clamp, damp, distance, randomBetween, TAU } from '../core/math';
import type { CreatureRecord, EmoteKind, FoodDef, GameContent, Point, SoundId, ToyDef } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { RANCH_FILE } from '../data/ranch';
import { unknownSpecies } from '../data/species';
import { Actor } from './actor';
import { DayClock } from './clock';
import { colliders, placeDecor } from './decor';
import { arrangeFormation, assignSlots, type Formation } from './formation';
import { GRAVITY, launchTowards, stepBody, type Body, type Material } from './physics';
import { Terrain } from './terrain';
import { PETTABLE_TRUST, Visitors } from './visitors';
import { Food, FOOD_BITES, Toy, type DecorInstance, type Emote } from './things';

const FOOD_MATERIAL: Material = { bounce: 0.42, friction: 6, carry: 18 };
/** Élan qu'un jouet garde en retombant sur la rive. */
const TOY_CARRY = 110;
const MAX_FLING_SPEED = 620;
/** Un jouet lâché hors de l'enclos rejoint la rive en suivant l'élan du geste pendant ce temps. */
const FLING_REACH = 0.5;
/** Une caresse trop rapprochée de la précédente compte peu : la patience paie. */
const PET_COOLDOWN = 2.5;
/** Jeux et caresses convainquent un visiteur plus vite qu'ils ne nourrissent une amitié. */
const VISITOR_WARMTH = 4;

export interface BellCall extends Point {
  startedAt: number;
  endsAt: number;
  /** Place réservée à chaque créature de l'enclos, y compris celles qui sont en l'air au moment de l'appel. */
  places: ReadonlyMap<Actor, Point>;
}

/** L'enclos vivant : créatures présentes, objets au sol, décor et ambiance. */
export class World {
  terrain!: Terrain;
  decor: DecorInstance[] = [];
  readonly actors: Actor[] = [];
  foods: Food[] = [];
  toys: Toy[] = [];
  emotes: Emote[] = [];
  bellCall: BellCall | null = null;
  readonly clock: DayClock;
  readonly visitors: Visitors;
  /** Ambiance jour/nuit activée par le joueur. */
  ambience = true;
  /** Secondes de jeu écoulées depuis le lancement. */
  time = 0;
  private readonly director = new Director();
  private readonly lastPetAt = new Map<string, number>();

  constructor(
    private content: GameContent,
    private sprites: SpriteBank,
    private readonly events: EventBus<GameEvents>,
    private readonly diagnostics: Diagnostics,
  ) {
    this.clock = new DayClock(content.ranch.dayNight);
    this.visitors = new Visitors(this, events, content, sprites);
    this.build();
  }

  /** Adopte des registres et des images relus, sans toucher aux créatures ni aux objets en jeu. */
  applyContent(content: GameContent, sprites: SpriteBank): void {
    this.content = content;
    this.sprites = sprites;
    this.clock.configure(content.ranch.dayNight);
    this.visitors.configure(content, sprites);
    this.build();
    for (const actor of this.actors) {
      actor.species = this.speciesOf(actor.record);
      if (actor.isAloft) continue;
      Object.assign(actor, this.terrain.nearestWalkable(actor));
      // Les anciens trajets n'ont plus de sens si la carte a changé ; l'appel de la cloche, lui, tient toujours.
      if (actor.mind.state === 'gather') switchState(actor, this, 'gather');
      else if (actor.mind.path.length > 0) switchState(actor, this, 'idle');
    }
    this.foods = this.foods.filter((food) => this.refreshThing(food, content.items.foods));
    this.toys = this.toys.filter((toy) => this.refreshThing(toy, content.items.toys));
  }

  get isNightTime(): boolean {
    return this.ambience && this.clock.isNight;
  }

  update(dt: number): void {
    this.time += dt;
    this.clock.advance(dt);
    this.director.update(this, dt);
    for (const actor of this.actors) {
      actor.wantX = 0;
      actor.wantY = 0;
      think(actor, this, dt);
    }
    this.keepApart(dt);
    for (const actor of this.actors) {
      this.move(actor, dt);
      actor.trackProgress(dt);
    }
    this.updateThings(dt);
    this.updateEmotes(dt);
    this.visitors.update(dt);
    if (this.bellCall && this.time > this.bellCall.endsAt + 3) this.bellCall = null;
  }

  // ── Créatures ──────────────────────────────────────────────────────────────

  /** Fait entrer une créature : à sa dernière position connue, sinon d'un bond depuis la grange. */
  addActor(record: CreatureRecord, arriveAt?: Point): Actor {
    const actor = new Actor(record, this.speciesOf(record));
    this.actors.push(actor);
    const { spawn } = this.content.ranch;
    if (record.position && !arriveAt) {
      Object.assign(actor, this.terrain.nearestWalkable(record.position));
      return actor;
    }
    const landing = arriveAt ?? this.terrain.randomWalkable(spawn, 24, 90) ?? spawn;
    Object.assign(actor, arriveAt ? { x: landing.x, y: landing.y, z: 60 } : { x: spawn.x, y: spawn.y });
    actor.direction = 'down';
    switchState(actor, this, 'falling', { slot: this.terrain.nearestWalkable(landing) });
    return actor;
  }

  removeActor(uid: string): void {
    const index = this.actors.findIndex((actor) => actor.uid === uid);
    if (index === -1) return;
    const actor = this.actors[index]!;
    // Repasser par « repos » libère la baie ou le jouet que la créature avait réservé.
    switchState(actor, this, 'idle');
    this.actors.splice(index, 1);
  }

  clear(): void {
    this.actors.length = 0;
    this.foods = [];
    this.toys = [];
    this.emotes = [];
    this.bellCall = null;
    this.visitors.reset();
  }

  pet(actor: Actor): void {
    if (actor.isAloft || actor.visit?.isLeaving) return;
    if (actor.visit && actor.record.friendship < PETTABLE_TRUST) {
      // Encore méfiant : un petit bond de surprise, sans rancune.
      this.emote(actor, 'surprise');
      switchState(actor, this, 'wander');
      actor.hop(110);
      return;
    }
    const recent = this.time - (this.lastPetAt.get(actor.uid) ?? -Infinity) < PET_COOLDOWN;
    this.lastPetAt.set(actor.uid, this.time);
    this.befriend(actor, recent ? 0.5 : 2);
    this.emote(actor, 'heart', 4);
    // Les petites créatures ont une voix plus aiguë.
    this.playSound('pet', clamp(16 / actor.species.hitboxRadius, 0.75, 1.35));
    switchState(actor, this, 'happy');
  }

  lift(actor: Actor): void {
    this.playSound('pickup');
    switchState(actor, this, 'held', { slot: { x: actor.x, y: actor.y } });
  }

  carry(actor: Actor, ground: Point): void {
    actor.mind.slot = { x: clamp(ground.x, 0, this.terrain.width), y: clamp(ground.y, 0, this.terrain.height) };
  }

  /** Repose la créature ; au-dessus de l'eau ou hors de l'enclos, elle rejoint le bord le plus proche. */
  release(actor: Actor): void {
    switchState(actor, this, 'falling', { slot: this.terrain.nearestWalkable(actor) });
  }

  befriend(actor: Actor, points: number): void {
    if (actor.visit) {
      this.visitors.trust(actor, points * VISITOR_WARMTH);
      return;
    }
    const before = actor.record.friendship;
    actor.record.friendship = clamp(before + points, 0, 100);
    if (actor.record.friendship !== before) this.events.emit('friendshipChanged', { uid: actor.uid });
  }

  findActor(uid: string | null): Actor | undefined {
    return this.actors.find((actor) => actor.uid === uid);
  }

  /** Créature sous un point du monde ; la plus proche de l'écran l'emporte. */
  actorAt(point: Point, tolerance = 0): Actor | null {
    let found: Actor | null = null;
    for (const actor of this.actors) {
      const radius = actor.species.hitboxRadius;
      const center = { x: actor.x, y: actor.y - actor.z - radius };
      if (distance(point, center) <= radius + tolerance && (!found || actor.y > found.y)) found = actor;
    }
    return found;
  }

  // ── Cloche ─────────────────────────────────────────────────────────────────

  ringBell(point: Point, formation: Formation): void {
    // Un visiteur sauvage ne connaît pas encore la cloche.
    const residents = this.actors.filter((actor) => !actor.visit);
    const { center, slots } = arrangeFormation(formation, this.terrain.nearestWalkable(point), residents.length, this.terrain);
    // Chaque créature qui se met en route repousse la fin de la réunion : voir le comportement « gather ».
    this.bellCall = { ...center, startedAt: this.time, endsAt: this.time + REUNION_DURATION, places: assignSlots(residents, slots, center) };
    this.playSound('bell');
    for (const actor of residents) if (!actor.isAloft) switchState(actor, this, 'gather');
  }

  /** Vrai si la cloche appelle encore cette créature : portée au moment de l'appel, elle y répond en touchant le sol. */
  isCalling(actor: Actor): boolean {
    const call = this.bellCall;
    return call !== null && this.time < call.endsAt && call.places.has(actor);
  }

  // ── Nourriture et jouets ───────────────────────────────────────────────────

  /** Lance une nourriture depuis la main du joueur (`from`) vers `target`. */
  throwFood(def: FoodDef, from: Point, target: Point): void {
    const food = new Food(def, from);
    food.z = 30;
    this.toss(food, target);
    this.foods.push(food);
    if (this.foods.length > this.content.ranch.limits.foods) {
      const oldest = this.foods.findIndex((other) => other.eaterUid === null);
      this.foods.splice(Math.max(0, oldest), 1);
    }
    this.playSound('pickup', 1.25);
  }

  /** Prend un bout de nourriture ; renvoie `true` quand elle est terminée. */
  bite(food: Food, actor: Actor): boolean {
    if (food.bitesLeft === FOOD_BITES) this.playSound('eat');
    food.bitesLeft--;
    if (food.bitesLeft > 0) return false;
    this.foods = this.foods.filter((other) => other !== food);
    const isFavorite = actor.species.favoriteFood === food.def.id;
    actor.record.hunger = Math.max(0, actor.record.hunger - food.def.nutrition);
    actor.record.energy = Math.min(1, actor.record.energy + 0.05);
    if (actor.visit) this.visitors.feed(actor, isFavorite);
    else this.befriend(actor, food.def.friendship * (isFavorite ? 2 : 1));
    this.emote(actor, 'heart', isFavorite ? 4 : 1);
    if (isFavorite) this.emote(actor, 'music');
    return true;
  }

  /** Prépare un jouet dans la main du joueur. */
  takeToy(def: ToyDef, at: Point): Toy {
    const toy = new Toy(def, at);
    this.toys.push(toy);
    this.holdToy(toy);
    return toy;
  }

  removeToy(toy: Toy): void {
    this.toys = this.toys.filter((other) => other !== toy);
  }

  holdToy(toy: Toy): void {
    toy.isHeld = true;
    toy.soaring = false;
    toy.z = 16;
    toy.vx = 0;
    toy.vy = 0;
    toy.vz = 0;
    this.playSound('pickup', 1.1);
  }

  /**
   * Lance un jouet tenu selon l'élan du geste ; lâché au-dessus de l'eau, il vole jusqu'à la rive.
   * Au-delà de la limite, le plus ancien est repris.
   */
  flingToy(toy: Toy, velocity: Point): void {
    const oldest = this.toys.find((other) => other !== toy);
    if (oldest && this.toys.length > this.content.ranch.limits.toys) this.removeToy(oldest);
    toy.isHeld = false;
    toy.idleFor = 0;
    const speed = Math.hypot(velocity.x, velocity.y);
    const limit = speed > MAX_FLING_SPEED ? MAX_FLING_SPEED / speed : 1;
    toy.vx = velocity.x * limit;
    toy.vy = velocity.y * limit;
    toy.vz = 120 + Math.min(speed, MAX_FLING_SPEED) * 0.3;
    if (!this.terrain.isWalkable(toy.x, toy.y)) this.toss(toy, { x: toy.x + toy.vx * FLING_REACH, y: toy.y + toy.vy * FLING_REACH });
  }

  /** Coup de museau : le jouet repart à l'opposé de la créature, avec un peu de fantaisie. */
  kick(toy: Toy, actor: Actor): void {
    const angle = Math.atan2(toy.y - actor.y, toy.x - actor.x) + randomBetween(-0.7, 0.7);
    const strength = randomBetween(130, 230);
    toy.vx = Math.cos(angle) * strength;
    toy.vy = Math.sin(angle) * strength;
    toy.vz = randomBetween(150, 240);
    toy.idleFor = 0;
    if (chance(0.4)) this.befriend(actor, 0.5);
    this.playSound('drop', 1.6, 0.5);
  }

  findFood(id: string | null): Food | undefined {
    return this.foods.find((food) => food.id === id);
  }

  findToy(id: string | null): Toy | undefined {
    return this.toys.find((toy) => toy.id === id);
  }

  toyAt(point: Point, tolerance = 4): Toy | null {
    return this.toys.find((toy) => distance(point, { x: toy.x, y: toy.y - toy.z - toy.def.radius }) <= toy.def.radius + tolerance) ?? null;
  }

  // ── Émotes et sons ─────────────────────────────────────────────────────────

  emote(actor: Actor, kind: EmoteKind, count = 1): void {
    const height = this.headHeight(actor) + actor.z;
    // Un Zzz s'attarde au-dessus du dormeur, les autres émotes s'envolent.
    const [life, rise] = kind === 'zzz' ? [2.1, 13] : [1.3, 24];
    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? 14 : 4;
      this.emotes.push({
        kind,
        x: actor.x + randomBetween(-spread, spread),
        y: actor.y,
        z: height + randomBetween(0, count > 1 ? 8 : 2),
        // Les émotes d'une même gerbe apparaissent en cascade.
        age: -i * 0.09,
        life: life * randomBetween(0.85, 1.15),
        rise,
        drift: randomBetween(-5, 5),
        phase: Math.random() * TAU,
      });
    }
  }

  /** Hauteur du sommet visible de la créature au-dessus de ses pieds. */
  headHeight(actor: Actor): number {
    const { sheet } = this.sprites.animation(actor.species, 'idle', actor.record.variant);
    const offsetY = sheet.isPmd || (actor.species.autoOffsetY && !sheet.isMissing) ? sheet.bottomMargin : actor.species.offsetY;
    const scale = sheet.isPmd ? 1 : actor.species.scale;
    return (sheet.frameHeight - sheet.visibleArea.y - offsetY) * scale;
  }

  playSound(id: SoundId, pitch = 1, volume = 1): void {
    this.events.emit('sound', { id, pitch, volume });
  }

  // ── Rouages internes ───────────────────────────────────────────────────────

  private build(): void {
    this.terrain = new Terrain(this.content.ranch);
    this.decor = placeDecor(this.content, this.sprites, this.terrain, this.diagnostics);
    this.terrain.block(colliders(this.decor));
    if (!this.terrain.hasWalkableArea) {
      this.diagnostics.error(RANCH_FILE, 'aucun endroit praticable : vérifiez « walkableZones » et « obstacles ». Toute la carte est ouverte en attendant');
      this.terrain.openEverything();
    }
  }

  private speciesOf(record: CreatureRecord) {
    return this.content.species.get(record.speciesId) ?? unknownSpecies(record.speciesId);
  }

  private refreshThing<Def extends { id: string }>(thing: Body & { def: Def }, defs: readonly Def[]): boolean {
    const def = defs.find((candidate) => candidate.id === thing.def.id);
    if (!def) return false;
    thing.def = def;
    if (!thing.soaring) Object.assign(thing, this.terrain.nearestWalkable(thing));
    return true;
  }

  /** Envoie un objet en cloche vers l'endroit praticable le plus proche de `target`. */
  private toss(body: Body, target: Point): void {
    const landing = this.terrain.nearestWalkable(target);
    body.soaring = true;
    launchTowards(body, landing, clamp(distance(body, landing) / 560, 0.4, 0.85));
  }

  private move(actor: Actor, dt: number): void {
    if (actor.mind.state === 'held') {
      actor.animate(dt, clamp(actor.vx * 0.004, -0.55, 0.55));
      return;
    }
    if (actor.mind.state !== 'falling') {
      actor.vx = damp(actor.vx, actor.wantX, 9, dt);
      actor.vy = damp(actor.vy, actor.wantY, 9, dt);
      this.shift(actor, actor.vx * dt, actor.vy * dt);
      if (actor.speed > 5) actor.faceMovement();
      if (!actor.isGrounded) {
        actor.vz -= GRAVITY * dt;
        actor.z += actor.vz * dt;
        if (actor.z <= 0) {
          actor.z = 0;
          actor.vz = 0;
          actor.jolt(3.5);
        }
      }
    }
    actor.animate(dt, 0);
  }

  /** Déplace en glissant le long des obstacles plutôt qu'en s'y arrêtant net. */
  private shift(actor: Actor, dx: number, dy: number): void {
    const { terrain } = this;
    if (terrain.isWalkable(actor.x + dx, actor.y + dy)) {
      actor.x += dx;
      actor.y += dy;
    } else if (terrain.isWalkable(actor.x + dx, actor.y)) {
      actor.x += dx;
    } else if (terrain.isWalkable(actor.x, actor.y + dy)) {
      actor.y += dy;
    }
  }

  /** Repousse en douceur les créatures qui se chevauchent ; celles qui sont occupées ne bougent pas. */
  private keepApart(dt: number): void {
    const { actors } = this;
    const ease = Math.min(1, dt * 7);
    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i]!;
        const b = actors[j]!;
        const room = (a.species.hitboxRadius + b.species.hitboxRadius) * 0.8;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) > room || Math.abs(dy) > room || a.isSqueezing || b.isSqueezing) continue;
        const gap = Math.hypot(dx, dy);
        if (gap >= room) continue;
        const [weightA, weightB] = [pushWeight(a), pushWeight(b)];
        const total = weightA + weightB;
        if (total === 0) continue;
        const angle = gap > 0.01 ? Math.atan2(dy, dx) : Math.random() * TAU;
        const push = (room - gap) * ease;
        const [px, py] = [Math.cos(angle) * push, Math.sin(angle) * push];
        this.shift(a, (-px * weightA) / total, (-py * weightA) / total);
        this.shift(b, (px * weightB) / total, (py * weightB) / total);
      }
    }
  }

  private updateThings(dt: number): void {
    for (const food of this.foods) {
      if (food.isResting) continue;
      if (stepBody(food, this.terrain, dt, FOOD_MATERIAL) === 'bounce') this.playSound('drop', 1.5, 0.35);
    }
    for (const toy of this.toys) {
      if (toy.isHeld) continue;
      if (toy.isResting) {
        toy.idleFor += dt;
        continue;
      }
      const impact = -toy.vz;
      if (stepBody(toy, this.terrain, dt, { ...toy.def, carry: TOY_CARRY }) === 'bounce') this.playSound('drop', 1.4, clamp(impact / 500, 0.1, 0.6));
      toy.angle += (toy.vx / toy.def.radius) * dt;
    }
  }

  private updateEmotes(dt: number): void {
    for (const emote of this.emotes) {
      emote.age += dt;
      if (emote.age < 0) continue;
      emote.z += emote.rise * dt;
      emote.x += emote.drift * dt;
    }
    this.emotes = this.emotes.filter((emote) => emote.age < emote.life);
  }
}

function pushWeight(actor: Actor): number {
  switch (actor.mind.state) {
    case 'held':
    case 'falling':
    case 'sleep':
    case 'eat':
      return 0;
    default:
      return 1;
  }
}
