import { pmdDirectionFromVector, steer, twist, TWIST } from '../assets/pmd';
import { newCreature } from '../centre/nature';
import { clamp, distance, lerp } from '../core/math';
import type { GameContent, ItemDef, Point, SpeciesDef, ToyDef } from '../core/types';
import { Actor } from '../world/actor';
import { nobody, type Cast, type Prop, type Walker } from '../world/partings';
import { Food, Toy } from '../world/things';
import type { World } from '../world/world';

/** Une action de la scène : elle rend la main à chaque instant, jusqu'à ce qu'elle soit finie. */
export type Action<T = void> = Generator<void, T, void>;

const TILE = 32;
/** Un saut de quelqu'un : hauteur en pixels, durée en secondes. */
const JUMP = { height: 9, seconds: 0.36 };
const GRAVITY = 520;
const NEW_BALL = 'ball_new';
/** Ce que l'on tient est à cette distance de soi, en pixels, et passe d'une main à l'autre à cette allure. */
const GRIP = 10;
const HANDOVER = 9;
/** L'eau d'un arrosoir. */
const DROPS = ['#dff6ff', '#8ed2f6', '#58a8e6'];
/** Le temps de le ramasser, en secondes. */
const PICK_UP = 0.2;
/** Images de la planche « dust ». */
const PUFFS = 7;

/** La file des coureurs, en pixels : le premier derrière le meneur, l'écart, le pas de côté ; et leur vitesse au plus. */
const FILE = { first: 40, gap: 25, side: 9, speed: 150 };

/** Le point situé à cette distance le long d'une suite de pas, et le sens de la marche à cet endroit. */
function trace(steps: readonly Point[], length: number): { spot: Point; heading: Point } {
  let left = length;
  for (let i = 1; i < steps.length; i++) {
    const [to, from] = [steps[i - 1]!, steps[i]!];
    const gap = distance(to, from);
    if (gap === 0 || (gap < left && i < steps.length - 1)) {
      left -= gap;
      continue;
    }
    const heading = { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
    return { spot: { x: to.x - heading.x * left, y: to.y - heading.y * left }, heading };
  }
  return { spot: steps[0]!, heading: { x: 1, y: 0 } };
}

export const at = (x: number, y: number): Point => ({ x: x * TILE, y: y * TILE });

/** De quoi jouer une scène sans un mot, dans n'importe quel monde : des gens qui marchent, des Pokémon, un ballon, quelques accessoires. */
export class Acting {
  /** Secondes écoulées depuis l'image précédente. */
  dt = 0;
  private script: Action | null = null;
  /** Ce qui se joue en fond, sans que le scénario l'attende. */
  private asides: Action[] = [];

  constructor(
    readonly world: World,
    protected readonly content: GameContent,
  ) {}

  play(script: Action): void {
    this.script = script;
  }

  /** Plus rien ne se joue, ni devant, ni en fond. */
  protected reset(): void {
    this.script = null;
    this.asides = [];
  }

  /** Vrai une fois le scénario arrivé au bout. */
  get isOver(): boolean {
    return this.script === null;
  }

  protected advance(dt: number): void {
    if (dt <= 0) return;
    this.dt = dt;
    // Une action de fond peut en lancer une autre : elle commence à l'image suivante.
    const running = this.asides;
    this.asides = [];
    const going = running.filter((aside) => !aside.next().done);
    this.asides = [...going, ...this.asides];
    if (this.script?.next().done) this.script = null;
    for (const actor of this.friends) this.breathe(actor);
  }

  /** Plus personne, et plus rien en fond. */
  protected empty(): void {
    Object.assign(this.cast, nobody());
  }

  /** Où l'on range ceux qui jouent. */
  protected get cast(): Cast {
    return this.world.partings.cast;
  }

  // ── Personnages ────────────────────────────────────────────────────────────

  get friends(): Actor[] {
    return this.cast.actors;
  }

  person(row: number, spot: Point, direction8 = 0): Walker {
    const person: Walker = { ...spot, row, direction8, stride: 0, isWalking: false };
    this.cast.people.push(person);
    return person;
  }

  /** La même personne, plus âgée ou chargée d'une valise. */
  recast(person: Walker, row: number): Walker {
    this.dismiss(person);
    return this.person(row, { x: person.x, y: person.y }, person.direction8);
  }

  friend(speciesId: string, spot: Point, lookAt?: Point, variant = false): Actor {
    const species = this.content.species.get(speciesId) ?? [...this.content.species.values()][0]!;
    const actor = Object.assign(new Actor(newCreature({ uid: `story-${speciesId}-${this.friends.length}`, speciesId: species.id, nickname: species.name, variant }), species), { x: spot.x, y: spot.y });
    if (lookAt) actor.face(lookAt);
    this.friends.push(actor);
    return actor;
  }

  /** Attend que l'on puisse dessiner ce Pokémon ; rien s'il n'est plus dans le jeu. */
  *summon({ speciesId, variant }: { speciesId: string; variant: boolean }): Action<SpeciesDef | undefined> {
    const species = this.content.species.get(speciesId);
    let isReady = !species;
    if (species) void this.world.whenDrawable(species, variant).then(() => (isReady = true));
    while (!isReady) yield;
    return species;
  }

  dismiss(who: Walker | Actor): void {
    const { cast } = this;
    cast.people = cast.people.filter((person) => person !== who);
    cast.actors = cast.actors.filter((actor) => actor !== who);
  }

  look(who: Walker | Actor, point: Point): void {
    if (who instanceof Actor) who.face(point);
    else who.direction8 = steer(who.direction8, point.x - who.x, point.y - who.y);
  }

  /** Marche jusqu'à ces points, l'un après l'autre, en contournant ce qui gêne ; `isStraight` : tout droit. */
  *walk(who: Walker | Actor, speed: number, spots: readonly Point[], isStraight = false): Action {
    const { terrain } = this.world;
    for (const spot of spots) {
      const path = isStraight ? [spot] : [...(terrain.findPath(who, terrain.nearestWalkable(spot)) ?? []), spot];
      for (const step of path) {
        for (;;) {
          if (!(who instanceof Actor)) yield* this.greeted(who);
          const gap = distance(who, step);
          const move = Math.min(gap, speed * this.dt);
          if (gap < 0.5) break;
          const [dx, dy] = [((step.x - who.x) / gap) * move, ((step.y - who.y) / gap) * move];
          who.x += dx;
          who.y += dy;
          if (who instanceof Actor) {
            Object.assign(who, { vx: dx / this.dt, vy: dy / this.dt });
            who.faceMovement();
          } else {
            who.direction8 = steer(who.direction8, dx, dy);
            Object.assign(who, { isWalking: true, stride: who.stride + move });
          }
          yield;
        }
      }
    }
    if (who instanceof Actor) Object.assign(who, { vx: 0, vy: 0 });
    else Object.assign(who, { isWalking: false, stride: 0 });
  }

  /** On vient de le toucher : il s'arrête un instant, et ce qu'il faisait attend. */
  protected *greeted(who: Walker): Action {
    if (who.isGreeting) Object.assign(who, { isWalking: false, stride: 0 });
    while (who.isGreeting) yield;
  }

  /** Suit quelqu'un à cette distance, tant que `isGoing` le dit ; `side` : de combien il se tient sur sa droite. */
  *follow(who: Actor, leader: Point, gap: number, speed: number, isGoing: () => boolean, side = 0): Action {
    while (isGoing()) {
      const goal = { x: leader.x + side, y: leader.y };
      const away = distance(who, goal);
      if (away > gap) {
        const move = Math.min(away - gap, speed * this.dt);
        const [dx, dy] = [((goal.x - who.x) / away) * move, ((goal.y - who.y) / away) * move];
        Object.assign(who, { x: who.x + dx, y: who.y + dy, vx: dx / this.dt, vy: dy / this.dt });
        if (move > speed * this.dt * 0.2) who.faceMovement();
      } else Object.assign(who, { vx: 0, vy: 0 });
      yield;
    }
    Object.assign(who, { vx: 0, vy: 0 });
  }

  /** Court à la file sur les pas de quelqu'un, un peu à droite, un peu à gauche, sans jamais lui marcher sur les pieds. */
  *trail(actors: readonly Actor[], leader: Point, isGoing: () => boolean): Action {
    // Les derniers pas du meneur, du plus récent au plus ancien ; il arrive de la gauche.
    const steps: Point[] = [{ x: leader.x, y: leader.y }, { x: leader.x - 400, y: leader.y }];
    let isFirst = true;
    while (isGoing()) {
      if (distance(leader, steps[0]!) > 4) steps.unshift({ x: leader.x, y: leader.y });
      for (const [i, actor] of actors.entries()) {
        const { spot, heading } = trace([leader, ...steps], FILE.first + i * FILE.gap);
        const side = i % 2 === 0 ? FILE.side : -FILE.side;
        const goal = { x: spot.x - heading.y * side, y: spot.y + heading.x * side };
        const away = distance(actor, goal);
        const move = isFirst ? away : Math.min(away, FILE.speed * this.dt);
        const [dx, dy] = away > 0.01 ? [((goal.x - actor.x) / away) * move, ((goal.y - actor.y) / away) * move] : [0, 0];
        Object.assign(actor, { x: actor.x + dx, y: actor.y + dy, vx: isFirst ? 1 : dx / this.dt, vy: isFirst ? 0 : dy / this.dt });
        actor.faceMovement();
      }
      isFirst = false;
      steps.length = Math.min(steps.length, 90);
      yield;
    }
  }

  /** De petits bonds, chacun à son moment, tant que `isGoing` le dit. */
  *frolic(actors: readonly Actor[], isGoing: () => boolean): Action {
    while (isGoing()) {
      const actor = actors[Math.floor(Math.random() * actors.length)];
      actor?.hop(90 + Math.random() * 40);
      yield* this.wait(0.35 + Math.random() * 0.5);
    }
  }

  /** Des sauts de joie, sur place. */
  *jump(person: Walker, count = 1): Action {
    for (let i = 0; i < count; i++) {
      for (let time = 0; time < JUMP.seconds; time += this.dt) {
        const t = time / JUMP.seconds;
        person.z = JUMP.height * 4 * t * (1 - t);
        yield;
      }
      person.z = 0;
      yield* this.wait(0.07);
    }
  }

  /** Se tourne peu à peu, un huitième de tour à la fois, par le plus court ; s'il se met en marche, il regarde où il va. */
  *turn(person: Walker, direction8: number, seconds: number): Action {
    yield* this.greeted(person);
    yield* this.pivot(person, direction8, seconds);
  }

  protected *pivot(person: Walker, direction8: number, seconds: number): Action {
    const gap = ((direction8 - person.direction8 + 12) % 8) - 4;
    for (let i = 0; i < Math.abs(gap) && !person.isWalking; i++) {
      person.direction8 = (person.direction8 + Math.sign(gap) + 8) % 8;
      yield* this.wait(seconds / Math.abs(gap));
    }
  }

  /** Il ne quitte pas des yeux ce qui bouge là-bas, et se tourne peu à peu quand il le faut. */
  *gaze(person: Walker, focus: () => Point, isGoing: () => boolean): Action {
    for (let rest = 0; isGoing(); rest -= this.dt) {
      const { x, y } = focus();
      const next = twist(person.direction8, steer(person.direction8, x - person.x, y - person.y));
      if (rest <= 0 && !person.isWalking && !person.isGreeting && next !== person.direction8) {
        person.direction8 = next;
        rest = TWIST;
      }
      yield;
    }
  }

  /** En attendant, il regarde par là, puis vers nous ou un peu à côté, et de nouveau par là. */
  *fidget(person: Walker, focus: () => Point, isGoing: () => boolean): Action {
    yield* this.wait(Math.random() * 1.5);
    while (isGoing()) {
      const { x, y } = focus();
      const toward = pmdDirectionFromVector(x - person.x, y - person.y);
      const aside = toward === 0 ? (Math.random() < 0.5 ? 1 : 7) : 0;
      const facing = person.direction8 === toward ? aside : toward;
      if (!person.isWalking) yield* this.turn(person, facing, 0.24);
      yield* this.wait(1.2 + Math.random() * 2.2);
    }
  }

  // ── Ballon et baies ────────────────────────────────────────────────────────

  /** Le ballon de l'enfant d'à côté : l'ancien, qui sera un jour le nôtre, ou celui qu'il gagne à la fête. */
  ball(spot: Point, isNew = false): Toy {
    const [def] = this.content.items.toys as [ToyDef];
    const { id, sprite, hueShift } = (isNew && this.world.decorDef(NEW_BALL)) || def;
    const toy = Object.assign(new Toy({ ...def, id, sprite, hueShift }, spot), spot);
    // Tenu, il ne suit que le scénario.
    Object.assign(toy, { isHeld: true, depth: spot.y });
    this.world.toys.push(toy);
    return toy;
  }

  /** Envoie le ballon jusque-là, en cloche, avec un petit rebond à l'arrivée. */
  *toss(ball: Toy, to: Point, height = 34, seconds = 0.75): Action {
    const from = { x: ball.x, y: ball.y };
    const spin = Math.sign(to.x - from.x) * 7;
    // En l'air, il passe au-dessus de tout.
    ball.depth = null;
    this.world.playSound('pickup', 1.2, 0.7);
    for (let time = 0; time < seconds; time += this.dt) {
      const t = time / seconds;
      Object.assign(ball, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: 8 * (1 - t) + height * 4 * t * (1 - t) });
      ball.angle += spin * this.dt;
      yield;
    }
    Object.assign(ball, { x: to.x, y: to.y, z: 0, depth: to.y });
    this.world.playSound('drop', 1.4, 0.5);
  }

  /** Lance une baie à quelqu'un, qui la croque en trois fois. */
  *feed(friend: Actor, from: Point, rank: number): Action {
    const defs = [...this.content.items.foods.values()];
    const food = Object.assign(new Food(defs[rank % defs.length]!, from), { z: 30 });
    this.world.foods.push(food);
    const to = { x: friend.x + Math.sign(from.x - friend.x) * 14, y: friend.y + 3 };
    for (let time = 0; time < 0.6; time += this.dt) {
      const t = time / 0.6;
      Object.assign(food, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: 24 * (1 - t) + 80 * t * (1 - t), vz: 0 });
      yield;
    }
    Object.assign(food, { ...to, z: 0, vx: 0, vy: 0 });
    this.look(friend, food);
    while (food.bitesLeft > 1) {
      yield* this.wait(0.45);
      food.bitesLeft--;
      friend.jolt(3);
      this.world.playSound('eat', 1.1, 0.4);
    }
    yield* this.wait(0.4);
    this.world.foods = this.world.foods.filter((other) => other !== food);
    this.world.emote(friend, 'heart', 2);
    friend.hop(110);
  }

  // ── Accessoires ────────────────────────────────────────────────────────────

  /** Pose un accessoire, qui ne suit que le scénario. */
  prop(item: string | ItemDef, spot: Point & { z?: number }, changes: Partial<Prop> = {}): Prop {
    const def: ItemDef = typeof item !== 'string' ? item : (this.world.decorDef(item) ?? [...this.content.items.decorations.values()][0]!);
    const prop: Prop = { def, x: spot.x, y: spot.y, z: spot.z ?? 0, angle: 0, ...changes };
    this.cast.props.push(prop);
    return prop;
  }

  drop(prop: Prop): void {
    const { cast } = this;
    cast.props = cast.props.filter((other) => other !== prop);
  }

  /** Un petit nuage de poussière, ou de neige, qui passe devant tout le reste. */
  puff(spot: Point & { z?: number }, seconds = 0.7, delay = 0, item = 'dust'): void {
    this.aside(
      (function* (acting: Acting): Action {
        yield* acting.wait(delay);
        const cloud = acting.prop(item, spot, { frame: 0, depth: 1e5 });
        for (let time = 0; time < seconds; time += acting.dt) {
          // Il gonfle vite, reste un peu, puis se défait.
          const t = time / seconds;
          cloud.frame = Math.min(PUFFS - 1, Math.floor(t < 0.25 ? (t / 0.25) * 3 : t < 0.6 ? 3 : 4 + ((t - 0.6) / 0.4) * (PUFFS - 4)));
          yield;
        }
        acting.drop(cloud);
      })(this),
    );
  }

  /** Porté sur la tête, tant que `isGoing` le dit ; `lift` : posé sur ce qu'il porte déjà. */
  *carry(who: Actor, prop: Prop, isGoing: () => boolean, lift = 0): Action {
    while (isGoing()) {
      Object.assign(prop, { x: who.x, y: who.y + 0.5 + lift * 0.1, z: this.world.headHeight(who) + who.z - 3 + lift });
      yield;
    }
  }

  /** Quelqu'un ramasse un objet et le tient à cette hauteur, du côté où il va, tant que `isGoing` le dit ; `side` : de quel côté au début. */
  *hold(who: Walker, thing: Point & { z: number }, height: number, isGoing: () => boolean, side = 1): Action {
    const from = { x: thing.x, y: thing.y, z: thing.z };
    let [reach, grasp] = [side, 0];
    while (isGoing()) {
      const { direction8 } = who;
      if (direction8 % 4 !== 0) side = direction8 < 4 ? 1 : -1;
      // D'une main à l'autre : il passe devant lui.
      reach += clamp(side - reach, -HANDOVER * this.dt, HANDOVER * this.dt);
      grasp = Math.min(1, grasp + this.dt / PICK_UP);
      const y = lerp(from.y, who.y + 0.5, grasp);
      Object.assign(thing, { x: lerp(from.x, who.x + reach * GRIP, grasp), y, z: lerp(from.z, height + (who.z ?? 0), grasp), depth: y });
      yield;
    }
    Object.assign(thing, { depth: undefined });
  }

  /** Quelqu'un arrose : l'arrosoir se penche d'un côté, et l'eau tombe en pluie. */
  *water(who: Walker, side: number, isGoing: () => boolean): Action<Prop> {
    const can = this.prop('works_can', who, { z: 10, frame: side > 0 ? 0 : 1 });
    let time = Math.random() * 3;
    let tilt = 1;
    while (isGoing()) {
      time += this.dt;
      // On l'interrompt : il redresse l'arrosoir.
      tilt = clamp(tilt + (who.isGreeting ? -4 : 4) * this.dt, 0, 1);
      Object.assign(can, { x: who.x + side * 12, y: who.y + 0.8, z: 11, angle: side * (0.35 + Math.sin(time * 2.2) * 0.2) * tilt });
      if (tilt === 1 && Math.random() < this.dt * 16) this.world.spray({ x: can.x + side * 13, y: can.y + 2 }, 12, DROPS, { count: 1, power: 26, spread: 4 });
      yield;
    }
    return can;
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  *wait(seconds: number): Action {
    for (let left = seconds; left > 0; left -= this.dt) yield;
  }

  /** Plusieurs actions à la fois, jusqu'à la fin de la dernière. */
  *together(...actions: Action[]): Action {
    let going = actions;
    while ((going = going.filter((action) => !action.next().done)).length > 0) yield;
  }

  /** Lance une action en fond, sans l'attendre. */
  aside(action: Action): void {
    this.asides.push(action);
  }

  /** Répète une action avec son avancement, de 0 à 1, qui part et arrive doucement. */
  *during(seconds: number, act: (progress: number) => void): Action {
    for (let time = 0; time < seconds; time += this.dt) {
      const t = clamp(time / seconds, 0, 1);
      act(t * t * (3 - 2 * t));
      yield;
    }
    act(1);
  }

  /** Un personnage n'a pas de vie propre ici : ses bonds retombent, ses images défilent. */
  private breathe(actor: Actor): void {
    const { dt } = this;
    if (!actor.isGrounded || actor.vz > 0) {
      // Perché, il retombe sur son perchoir.
      const floor = actor.perch ?? 0;
      actor.vz -= GRAVITY * dt;
      actor.z = Math.max(floor, actor.z + actor.vz * dt);
      if (actor.z === floor) actor.vz = 0;
    }
    actor.animate(dt, 0);
  }
}
