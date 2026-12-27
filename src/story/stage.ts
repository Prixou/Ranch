import type { SpriteBank } from '../assets/bank';
import { pmdDirectionFromVector } from '../assets/pmd';
import { newCreature } from '../centre/nature';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { clamp, distance } from '../core/math';
import type { GameContent, Point } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import { Actor } from '../world/actor';
import type { Walker } from '../world/partings';
import { Food, Toy, type DecorInstance } from '../world/things';
import { World } from '../world/world';

/** Une action de la scène : elle rend la main à chaque instant, jusqu'à ce qu'elle soit finie. */
export type Action<T = void> = Generator<void, T, void>;
/** Ce qui se passe devant l'image : le rideau et le titre. Personne ne parle, tout se lit dans les gestes. */
export interface Theatre {
  curtain(isDown: boolean, seconds: number): void;
  title(): void;
}

/** Ce que l'on veut voir au moins, en pixels du monde : la caméra se rapproche tant que cela tient. */
const VIEW = { width: 230, height: 270 };
/** Un saut de quelqu'un : hauteur en pixels, durée en secondes. */
const JUMP = { height: 9, seconds: 0.36 };
const GRAVITY = 520;
const TILE = 32;
/** Une saison s'efface en autant de secondes, et l'écran reste noir un instant entre deux scènes. */
const SEASON = 3;
const DARK = 0.5;
/** Une saison qui ne tourne pas : le temps ne change que quand le scénario le dit. */
const STILL = 1e6;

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

/** Le ranch d'autrefois, un monde à part où se joue l'histoire : rien de ce qui s'y passe ne touche à la partie. */
export class Stage {
  readonly world: World;
  readonly renderer: Renderer;
  hour = 9;
  /** Vrai quand le joueur a touché l'écran du titre. */
  isAnswered = false;
  private dt = 0;
  private view: Point = { x: 0, y: 0 };
  private script: Action | null = null;
  /** Ce qui se joue en fond, sans que le scénario l'attende. */
  private asides: Action[] = [];
  /** La saison des images avant l'histoire : on la remet en partant. */
  private readonly dress: string | null;

  constructor(
    private readonly content: GameContent,
    private readonly sprites: SpriteBank,
    events: EventBus<GameEvents>,
    diagnostics: Diagnostics,
    canvas: HTMLCanvasElement,
    readonly theatre: Theatre,
  ) {
    const { ranch } = content;
    // Personne ne passe, rien ne pousse : seul le scénario fait entrer quelqu'un.
    const still = { visitors: { ...ranch.visitors, enabled: false }, eggs: { ...ranch.eggs, enabled: false }, gifts: { ...ranch.gifts, enabled: false } };
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    this.dress = sprites.season;
    this.world = new World({ ...content, ranch: { ...ranch, ...still, decor: [...ranch.decor, ...ranch.house.before] } }, sprites, bus, diagnostics);
    this.setSky('spring', 'clear');
    this.renderer = new Renderer(canvas, this.world, sprites);
    this.resize(canvas.width, canvas.height);
  }

  /** Attend les images de ces Pokémon. */
  async prepare(species: readonly string[]): Promise<void> {
    await Promise.all(species.map((id) => this.content.species.get(id)).map((def) => def && this.sprites.whenReady(def, false)));
  }

  play(script: Action): void {
    this.script = script;
  }

  leave(): void {
    this.sprites.season = this.dress;
  }

  resize(width: number, height: number): void {
    const { renderer } = this;
    const { camera } = renderer;
    renderer.resize(width, height);
    camera.floor = height / 6;
    camera.zoomTo(Math.max(1, Math.min(Math.round(height / VIEW.height), Math.floor(width / VIEW.width))));
    this.aim();
  }

  update(dt: number): void {
    this.dt = dt;
    this.world.update(dt);
    this.asides = this.asides.filter((aside) => !aside.next().done);
    this.script?.next();
    this.world.clock.hour = this.hour;
    for (const actor of this.friends) this.breathe(actor);
    this.aim();
  }

  render(): void {
    this.renderer.draw(CLEAN_VIEW);
  }

  // ── Décor et ciel ──────────────────────────────────────────────────────────

  /** Change la saison et le temps ; l'ancienne image s'efface en fondu, avec tout ce que l'on déplace au même moment. */
  season(id: string, weather = 'clear'): void {
    this.setSky(id, weather);
    this.renderer.changeSeason(SEASON);
  }

  /** Nouvelle scène, rideau baissé : plus personne, une autre saison, un autre endroit, et rien ne reste de l'image d'avant. */
  cut(season: string, hour: number, view: Point, weather = 'clear'): void {
    const { cast } = this.world.partings;
    Object.assign(cast, { people: [], actors: [] });
    Object.assign(this.world, { emotes: [], toys: [], foods: [] });
    this.setSky(season, weather);
    this.renderer.refresh(this.sprites);
    this.hour = hour;
    this.show(view);
  }

  grow(item: string, spots: readonly Point[]): void {
    const def = this.world.decorDef(item);
    if (def) this.world.decor = [...this.world.decor, ...spots.map((spot): DecorInstance => ({ def, ...spot }))];
  }

  remove(item: string): void {
    this.world.decor = this.world.decor.filter(({ def }) => def.id !== item);
  }

  gate(isOpen: boolean): void {
    const gate = this.world.decor.find(({ def }) => def.id === 'gate' || def.id === 'gate_open');
    const def = this.world.decorDef(isOpen ? 'gate_open' : 'gate');
    if (!gate || !def || gate.def === def) return;
    // Un objet neuf : son ombre change avec lui.
    this.world.decor = this.world.decor.map((decor) => (decor === gate ? { ...gate, def } : decor));
    this.world.playSound('drop', isOpen ? 0.8 : 0.65);
  }

  *time(hour: number, seconds: number): Action {
    const from = this.hour;
    yield* this.during(seconds, (t) => (this.hour = from + (hour - from) * t));
  }

  // ── Personnages ────────────────────────────────────────────────────────────

  get friends(): Actor[] {
    return this.world.partings.cast.actors;
  }

  person(row: number, spot: Point, direction8 = 0): Walker {
    const person: Walker = { ...spot, row, direction8, stride: 0, isWalking: false };
    this.world.partings.cast.people.push(person);
    return person;
  }

  /** La même personne, plus âgée ou chargée d'une valise. */
  recast(person: Walker, row: number): Walker {
    this.dismiss(person);
    return this.person(row, { x: person.x, y: person.y }, person.direction8);
  }

  friend(speciesId: string, spot: Point, lookAt?: Point): Actor {
    const species = this.content.species.get(speciesId) ?? [...this.content.species.values()][0]!;
    const actor = Object.assign(new Actor(newCreature({ uid: `story-${speciesId}-${this.friends.length}`, speciesId: species.id, nickname: species.name }), species), spot);
    if (lookAt) actor.face(lookAt);
    this.friends.push(actor);
    return actor;
  }

  dismiss(who: Walker | Actor): void {
    const { cast } = this.world.partings;
    cast.people = cast.people.filter((person) => person !== who);
    cast.actors = cast.actors.filter((actor) => actor !== who);
  }

  look(who: Walker | Actor, point: Point): void {
    if (who instanceof Actor) who.face(point);
    else who.direction8 = pmdDirectionFromVector(point.x - who.x, point.y - who.y);
  }

  /** Marche jusqu'à ces points, l'un après l'autre, en contournant ce qui gêne ; `isStraight` : tout droit. */
  *walk(who: Walker | Actor, speed: number, spots: readonly Point[], isStraight = false): Action {
    const { terrain } = this.world;
    for (const spot of spots) {
      const path = isStraight ? [spot] : [...(terrain.findPath(who, terrain.nearestWalkable(spot)) ?? []), spot];
      for (const step of path) {
        for (;;) {
          const gap = distance(who, step);
          const move = Math.min(gap, speed * this.dt);
          if (gap < 0.5 || this.dt === 0) break;
          const [dx, dy] = [((step.x - who.x) / gap) * move, ((step.y - who.y) / gap) * move];
          who.x += dx;
          who.y += dy;
          if (who instanceof Actor) {
            Object.assign(who, { vx: dx / this.dt, vy: dy / this.dt });
            who.faceMovement();
          } else {
            who.direction8 = pmdDirectionFromVector(dx, dy);
            Object.assign(who, { isWalking: true, stride: who.stride + move });
          }
          yield;
        }
      }
    }
    if (who instanceof Actor) Object.assign(who, { vx: 0, vy: 0 });
    else Object.assign(who, { isWalking: false, stride: 0 });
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

  /** La caméra suit ce point, avec un peu de retard. */
  *track(target: () => Point, isGoing: () => boolean): Action {
    while (isGoing()) {
      const { x, y } = target();
      const pull = Math.min(1, this.dt * 3.5);
      this.show({ x: this.view.x + (x - this.view.x) * pull, y: this.view.y + (y - this.view.y) * pull });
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

  /** Se tourne peu à peu, un huitième de tour à la fois, par le plus court. */
  *turn(person: Walker, direction8: number, seconds: number): Action {
    const gap = ((direction8 - person.direction8 + 12) % 8) - 4;
    for (let i = 0; i < Math.abs(gap); i++) {
      person.direction8 = (person.direction8 + Math.sign(gap) + 8) % 8;
      yield* this.wait(seconds / Math.abs(gap));
    }
  }

  // ── Ballon et baies ────────────────────────────────────────────────────────

  ball(spot: Point): Toy {
    const toy = Object.assign(new Toy([...this.content.items.toys.values()][0]!, spot), spot);
    // Tenu, il ne suit que le scénario.
    toy.isHeld = true;
    this.world.toys.push(toy);
    return toy;
  }

  /** Envoie le ballon jusque-là, en cloche, avec un petit rebond à l'arrivée. */
  *toss(ball: Toy, to: Point, height = 34, seconds = 0.75): Action {
    const from = { x: ball.x, y: ball.y };
    const spin = Math.sign(to.x - from.x) * 7;
    this.world.playSound('pickup', 1.2, 0.7);
    for (let time = 0; time < seconds; time += this.dt) {
      const t = time / seconds;
      Object.assign(ball, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: 8 * (1 - t) + height * 4 * t * (1 - t) });
      ball.angle += spin * this.dt;
      yield;
    }
    Object.assign(ball, { ...to, z: 0 });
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

  *curtain(isDown: boolean, seconds = 0.9): Action {
    this.theatre.curtain(isDown, seconds);
    yield* this.wait(isDown ? seconds + DARK : seconds);
  }

  show(point: Point): void {
    this.view = { x: point.x, y: point.y };
  }

  /** Promène la caméra jusqu'à ce point, en douceur. */
  *pan(to: Point, seconds: number): Action {
    const from = { ...this.view };
    yield* this.during(seconds, (t) => this.show({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
  }

  /** Répète une action avec son avancement, de 0 à 1, qui part et arrive doucement. */
  private *during(seconds: number, act: (progress: number) => void): Action {
    for (let time = 0; time < seconds; time += this.dt) {
      const t = clamp(time / seconds, 0, 1);
      act(t * t * (3 - 2 * t));
      yield;
    }
    act(1);
  }

  private setSky(season: string, weather: string): void {
    const { world, content } = this;
    world.sky.configure(content.ranch, { season, hasWeather: true, tint: null, drift: null });
    world.sky.restore({ season, since: 1, weather, remaining: STILL, known: [] }, 1);
    this.sprites.season = season;
  }

  private aim(): void {
    const { camera } = this.renderer;
    camera.centerOn(this.view);
  }

  /** Un personnage n'a pas de vie propre ici : ses bonds retombent, ses images défilent. */
  private breathe(actor: Actor): void {
    const { dt } = this;
    if (!actor.isGrounded || actor.vz > 0) {
      actor.vz -= GRAVITY * dt;
      actor.z = Math.max(0, actor.z + actor.vz * dt);
      if (actor.z === 0) actor.vz = 0;
    }
    actor.animate(dt, 0);
  }
}
