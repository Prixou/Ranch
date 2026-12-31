import { chance, clamp, damp, lerp, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { CaveScene, Darkness, type Hollow, type Light } from './caveScene';
import { Effects } from './effects';
import { decorOf, drawSignal, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

/** Par palier : petits perdus, secondes d'huile, chauves-souris endormies, et si elles emportent le dernier de la file. */
const TIERS = [
  { lost: 9, oil: 80, bats: 0, steals: false },
  { lost: 9, oil: 74, bats: 5, steals: false },
  { lost: 10, oil: 72, bats: 7, steals: true },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 8], ['silver', 5], ['bronze', 2]],
  [['gold', 7], ['silver', 5], ['bronze', 2]],
  [['gold', 7], ['silver', 4], ['bronze', 2]],
];
const PARTY_TIME = 2.6;
/** La grotte : des salles posées sur une grille, reliées par des galeries. */
const [COLUMNS, ROWS, CELL_WIDTH, CELL_HEIGHT] = [4, 4, 196, 178];
const [WIDEST, NARROWEST] = [92, 50];
const PACE = 132;
const OVER_FINGER = 34;
/** Champignon lumineux : secondes d'huile rendues, puis temps avant de se rallumer. */
const [REFILL, REGROW] = [9, 26];
/** Écart entre deux petits de la file, en points de son chemin. */
const GAP = 20;
const WAKES_AFTER = 0.55;
const DECORS = ['cave_mouth', 'cave_shrooms', 'cave_stalagmite', 'cave_azure', 'cave_rose', 'cave_rock_small', 'cave_fossil', 'cave_moss', 'lamp_lantern'] as const;
type DecorId = (typeof DECORS)[number];

interface Little extends Point {
  species: SpeciesDef | undefined;
  state: 'lost' | 'line' | 'home';
  home: Point;
  age: number;
  facing: number;
}
interface Bat extends Point {
  perch: Point;
  state: 'asleep' | 'hunting' | 'leaving';
  lit: number;
  age: number;
}
interface Shroom extends Point {
  wait: number;
}

/** Il suit votre lanterne dans le noir ; ceux qu'il retrouve marchent derrière lui jusqu'à la sortie. */
export class LanternWalk implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  private time = 0;
  private oil: number;
  private spot: Point;
  /** La lanterne, à l'écran puis dans la grotte. */
  private pointer: Point | null = null;
  private lantern: Point;
  private eye: Point;
  private speed = 0;
  private facing: number = FACING.down;
  private path: Point[] = [];
  private saved = 0;
  private endedAt: number | null = null;
  private steering: -1 | 0 | 1 = 0;
  private way = Math.PI / 2;
  private isKeyed = false;
  private readonly exit: Point;
  private readonly cave: CaveScene;
  private readonly littles: Little[] = [];
  private readonly bats: Bat[] = [];
  private readonly shrooms: Shroom[] = [];
  private readonly crystals: (Point & { def: ItemDef | undefined })[] = [];
  private readonly props: Prop[] = [];
  private readonly dark = new Darkness();
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly decors: Record<DecorId, ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = TIERS[tierOf(difficulty)];
    this.scale = MEDAL_AT[tierOf(difficulty)]!;
    this.oil = this.tier.oil;
    this.effects = new Effects(stage, { gravity: 240, lift: 50, life: [0.3, 0.7], last: 1.1, above: 26, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as LanternWalk['decors'];
    const { hollows, rooms } = dig();
    this.cave = new CaveScene(hollows);
    const door = rooms[1]!;
    // La sortie s'ouvre dans la paroi du haut de la deuxième salle.
    this.exit = { x: door.x, y: door.y - 26 };
    this.spot = { x: door.x, y: door.y + 6 };
    this.lantern = { ...this.spot };
    this.eye = { ...this.spot };
    this.furnish(rooms.filter((room) => room !== door));
  }

  get hint(): string {
    if (this.endedAt !== null) return this.saved >= this.tier.lost ? 'Tout le monde est rentré !' : 'La lanterne s’éteint…';
    const line = this.line.length;
    if (this.oil < 14) return line > 0 ? 'Plus beaucoup d’huile : vite, à la sortie !' : 'Un champignon lumineux ravive la lanterne';
    if (line > 0) return `${plural(line, 'petit')} derrière lui : ramenez-les à la sortie`;
    return this.saved === 0 ? 'Des yeux brillent dans le noir : allez les chercher' : 'Suivez la flèche dorée';
  }

  get award(): Medal | null {
    return judge(this.scale, this.saved).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.saved);
    return `${plural(this.saved, 'petit rentré', 'petits rentrés')} · ${Math.ceil(this.oil)} s\n${goal ? goal.replace('points ', '') : 'Médaille d’or !'}`;
  }

  private get line(): Little[] {
    return this.littles.filter(({ state }) => state === 'line');
  }
  private get reach(): number {
    return lerp(NARROWEST, WIDEST, clamp(this.oil / 45, 0, 1)) + Math.sin(this.time * 11) * 1.2;
  }

  // ── La grotte ──────────────────────────────────────────────────────────────

  private furnish(rooms: Point[]): void {
    const { content } = this.setup;
    const cast = MINIGAME_INFO.lamp.cast!.slice(1).map((id) => content.species.get(id));
    const { tier, cave, decors } = this;
    const order = [...rooms].sort(() => Math.random() - 0.5);
    const around = (room: Point, far: number): Point => {
      for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const at = { x: room.x + Math.cos(angle) * far, y: room.y + Math.sin(angle) * far * 0.8 };
        if (cave.distance(at.x, at.y) < -15) return at;
      }
      return { ...room };
    };
    for (let i = 0; i < tier.lost; i++) {
      const home = around(order[i % order.length]!, i < order.length ? 20 : 34);
      this.littles.push({ ...home, home, species: cast[i % cast.length], state: 'lost', age: Math.random() * 3, facing: FACING.down });
    }
    for (let i = 0; i < 6; i++) this.shrooms.push({ ...around(order[(i * 2 + 1) % order.length]!, 36), wait: 0 });
    for (let i = 0; i < tier.bats; i++) {
      const perch = around(order[(i * 2) % order.length]!, 38);
      this.bats.push({ ...perch, perch, state: 'asleep', lit: 0, age: Math.random() * 4 });
    }
    // Pierres et cristaux longent les parois, jamais au milieu du passage.
    const taken: Point[] = [this.exit, ...this.littles, ...this.shrooms, ...this.bats];
    const kinds: DecorId[] = ['cave_stalagmite', 'cave_azure', 'cave_rose', 'cave_rock_small', 'cave_moss', 'cave_rock_small', 'cave_rose', 'cave_moss'];
    for (let tries = 0, n = 0; tries < 900 && n < 44; tries++) {
      const at = { x: randomBetween(-20, COLUMNS * CELL_WIDTH), y: randomBetween(0, ROWS * CELL_HEIGHT) };
      const d = cave.distance(at.x, at.y);
      if (d > -9 || d < -17 || taken.some((one) => Math.hypot(one.x - at.x, one.y - at.y) < (one === this.exit ? 96 : 38))) continue;
      const kind = kinds[n++ % kinds.length]!;
      taken.push(at);
      this.props.push({ def: decors[kind], ...at });
      if (kind === 'cave_azure' || kind === 'cave_rose') this.crystals.push({ ...at, def: decors[kind] });
    }
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
  }
  move({ x, y }: Point, isTouch = false): void {
    [this.steering, this.isKeyed] = [0, false];
    this.pointer = { x, y: y - (isTouch ? OVER_FINGER : 0) };
  }
  /** Au clavier, il avance et les flèches le font tourner. */
  steer(direction: -1 | 0 | 1): void {
    this.steering = direction;
    this.isKeyed = true;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage } = this.setup;
    this.time += dt;
    this.effects.update(dt);
    this.cave.prepare(this.left, this.top, stage.width, stage.height);
    if (this.time < READY_TIME) return;
    for (const little of this.littles) little.age += dt;
    if (this.endedAt !== null) {
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.oil = Math.max(0, this.oil - dt);
    this.walk(dt);
    this.follow(dt);
    for (const shroom of this.shrooms) this.sniff(shroom, dt);
    for (const bat of this.bats) this.moveBat(bat, dt);
    this.eye.x = damp(this.eye.x, this.spot.x, 4, dt);
    this.eye.y = damp(this.eye.y, this.spot.y, 4, dt);
    if (this.oil > 0 && this.saved < this.tier.lost) return;
    this.endedAt = this.time;
    this.setup.play(judge(this.scale, this.saved).medal ? 'fanfare' : 'pet', 1, 0.8);
  }

  private get left(): number {
    return Math.round(this.eye.x - this.setup.stage.width / 2);
  }
  /** Le bandeau du haut cache un peu la grotte : on le vise plus bas. */
  private get top(): number {
    return Math.round(this.eye.y - this.setup.stage.height / 2 - 14);
  }

  private onScreen({ x, y }: Point): Point {
    return { x: x - this.left, y: y - this.top };
  }

  private walk(dt: number): void {
    const { spot, cave } = this;
    if (this.isKeyed) {
      this.way += this.steering * dt * 3.4;
      this.lantern = { x: spot.x + Math.cos(this.way) * 40, y: spot.y + Math.sin(this.way) * 40 };
    } else if (this.pointer) this.lantern = { x: this.pointer.x + this.left, y: this.pointer.y + this.top };
    const [dx, dy] = [this.lantern.x - spot.x, this.lantern.y - spot.y];
    const far = Math.hypot(dx, dy);
    this.speed = damp(this.speed, far > 7 ? PACE * clamp(far / 40, 0.35, 1) : 0, 9, dt);
    if (this.speed < 4 || far < 1) return;
    let [x, y] = [spot.x + (dx / far) * this.speed * dt, spot.y + (dy / far) * this.speed * dt];
    // Contre la roche, il glisse le long de la paroi.
    for (let i = 0; i < 3; i++) {
      const d = cave.distance(x, y);
      if (d < -8) break;
      const [gx, gy] = [cave.distance(x + 3, y) - cave.distance(x - 3, y), cave.distance(x, y + 3) - cave.distance(x, y - 3)];
      const slope = Math.hypot(gx, gy) || 1;
      x -= (gx / slope) * (d + 8.4);
      y -= (gy / slope) * (d + 8.4);
    }
    if (cave.distance(x, y) > -3) return;
    this.facing = headed(dx, dy);
    this.spot = { x, y };
    const last = this.path[0];
    if (!last || Math.hypot(last.x - x, last.y - y) >= 1.5) this.path.unshift({ x, y });
    this.path.length = Math.min(this.path.length, (this.tier.lost + 1) * GAP);
  }

  private follow(dt: number): void {
    const { spot, path, exit } = this;
    this.line.forEach((little, i) => {
      const at = path[Math.min(path.length - 1, (i + 1) * 13)];
      if (!at) return;
      const [x, y] = [damp(little.x, at.x, 9, dt), damp(little.y, at.y, 9, dt)];
      if (Math.hypot(x - little.x, y - little.y) > 0.3) little.facing = headed(x - little.x, y - little.y);
      [little.x, little.y] = [x, y];
    });
    for (const little of this.littles) {
      if (little.state !== 'lost' || little.age < 0.8 || Math.hypot(little.x - spot.x, little.y - spot.y) > 27) continue;
      little.state = 'line';
      little.age = 0;
      this.effects.burst(['#ffe873', '#ffffff', '#ff9ab0'], this.onScreen(little), 12, 90);
      this.setup.play('pickup', 1 + this.line.length * 0.1, 0.8);
    }
    if (Math.hypot(spot.x - exit.x, spot.y - exit.y) > 40) return;
    const back = this.line;
    if (back.length === 0) return;
    for (const little of back) {
      little.state = 'home';
      little.age = 0;
    }
    this.saved += back.length;
    // Une file bien remplie rapporte aussi un peu d'huile.
    this.oil = Math.min(this.tier.oil, this.oil + back.length * 2);
    this.effects.burst(CONFETTI, this.onScreen(exit), 14 + back.length * 5, 150);
    this.effects.say(`+${back.length}`, '#ffe873', 30, this.onScreen(exit));
    this.setup.play('hatch', 1 + back.length * 0.06, 0.8);
  }

  private sniff(shroom: Shroom, dt: number): void {
    shroom.wait = Math.max(0, shroom.wait - dt);
    if (shroom.wait > 0 || Math.hypot(shroom.x - this.spot.x, shroom.y - this.spot.y) > 26) return;
    shroom.wait = REGROW;
    this.oil = Math.min(this.tier.oil, this.oil + REFILL);
    this.effects.burst(['#aef2ff', '#6fd0f2', '#ffffff'], this.onScreen(shroom), 18, 120);
    this.effects.say(`+${REFILL} s`, '#aef2ff', 24, this.onScreen(shroom));
    this.setup.play('bell', 1.4, 0.6);
  }

  private moveBat(bat: Bat, dt: number): void {
    const { spot, tier } = this;
    bat.age += dt;
    if (bat.state === 'asleep') {
      const isLit = Math.hypot(bat.x - this.lantern.x, (bat.y - this.lantern.y) * 1.18) < this.reach * 0.62;
      bat.lit = clamp(bat.lit + (isLit ? dt : -dt * 0.6), 0, 1);
      if (bat.lit < WAKES_AFTER || bat.age < 3) return;
      bat.state = 'hunting';
      bat.age = 0;
      this.setup.play('pet', 1.9, 0.6);
      return;
    }
    const tail = this.line.at(-1);
    const goal = bat.state === 'leaving' ? bat.perch : tier.steals && tail ? tail : spot;
    const [dx, dy] = [goal.x - bat.x, goal.y - bat.y];
    const far = Math.hypot(dx, dy);
    const pace = Math.min(far, (bat.state === 'leaving' ? 120 : 104) * dt * clamp(bat.age * 1.6, 0, 1));
    if (far > 1) [bat.x, bat.y] = [bat.x + (dx / far) * pace, bat.y + (dy / far) * pace];
    if (bat.state === 'leaving') {
      if (far < 4) [bat.state, bat.lit, bat.age] = ['asleep', 0, 0];
      return;
    }
    // Hors d'haleine, elle abandonne.
    if (bat.age > 5) return void (bat.state = 'leaving');
    if (far > 14) return;
    bat.state = 'leaving';
    this.setup.play('drop', 1.3, 0.8);
    if (tier.steals && tail) {
      tail.state = 'lost';
      tail.age = 0;
      Object.assign(tail, tail.home);
      this.effects.say('Le dernier s’est enfui !', '#ffd0c4', 20, this.onScreen(spot));
    } else {
      this.oil = Math.max(1, this.oil - 5);
      this.effects.say('−5 s', '#ffd0c4', 26, this.onScreen(spot));
    }
    this.effects.burst(['#8c58de', '#d8b6ff', '#3a1a78'], this.onScreen(bat), 14, 110);
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, goal } = judge(this.scale, this.saved);
    this.outcome = { medal, berries: Math.ceil(this.saved / 2), summary: `${nickname} a ramené ${plural(this.saved, 'petit')} sur ${this.tier.lost}.${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { left, top, time, decors, exit } = this;
    const on = <T extends Point>(one: T): T => ({ ...one, x: Math.round(one.x - left), y: Math.round(one.y - top) });
    const isSeen = ({ x, y }: Point): boolean => x > left - 70 && x < left + stage.width + 70 && y > top - 20 && y < top + stage.height + 80;
    this.cave.draw(stage, left, top);
    const props = [...this.props, ...this.shrooms.map(({ x, y }) => ({ def: decors.cave_shrooms, x, y }))].filter(isSeen).map(on);
    const mouth = on({ def: decors.cave_mouth, x: exit.x, y: exit.y - 4 });
    stage.cast(props);
    const things: { y: number; draw: () => void }[] = [
      { y: mouth.y - 40, draw: () => stage.item(mouth.def, mouth.x, mouth.y) },
      ...props.map(({ def, x, y, ...rest }) => ({ y, draw: () => void stage.item(def, x, y, rest) })),
      ...this.littles.filter((one) => one.state !== 'home' && isSeen(one)).map((one) => ({ y: one.y - top, draw: () => this.drawLittle(one, on(one)) })),
      ...this.bats.filter((bat) => bat.state === 'asleep' && isSeen(bat)).map((bat) => ({ y: bat.y - top, draw: () => this.drawBat(bat, on(bat)) })),
      { y: this.spot.y - top, draw: () => this.drawHero(on(this.spot)) },
    ];
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    const lamp = on(this.lantern);
    stage.item(decors.lamp_lantern, lamp.x, lamp.y + 8 + Math.round(Math.sin(time * 3)), { cell: Math.floor(time * 7) % 3, angle: clamp((this.lantern.x - this.spot.x) / 160, -0.2, 0.2) });
    this.drawDarkness(lamp, on);
    for (const bat of this.bats) if (bat.state !== 'asleep' && isSeen(bat)) this.drawBat(bat, on(bat));
    this.drawGuides(on);
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, time, stage.height * 0.36);
    if (this.endedAt !== null) stage.text(this.saved >= this.tier.lost ? 'Tous rentrés !' : 'Terminé !', stage.width / 2, stage.height * 0.34, { size: 36, color: '#ffe873' });
  }

  private drawDarkness(lamp: Point, on: <T extends Point>(one: T) => T): void {
    const { stage } = this.setup;
    const { time, exit } = this;
    const pulse = Math.sin(time * 2) * 2;
    const lights: Light[] = [
      { ...lamp, r: this.reach },
      { ...on(this.spot), r: 26 },
      { ...on({ x: exit.x, y: exit.y - 22 }), r: 74 },
      ...this.shrooms.map((one) => ({ ...on({ x: one.x, y: one.y - 12 }), r: one.wait > 0 ? 0 : 34 + pulse })),
      ...this.crystals.map((one) => ({ ...on({ x: one.x, y: one.y - 14 }), r: 20 - pulse })),
    ];
    // Au départ, la grotte s'assombrit ; à la fin, elle s'éclaire.
    const depth = time < READY_TIME ? 0.35 + (time / READY_TIME) * 0.57 : this.endedAt !== null ? Math.max(0.2, 0.92 - (time - this.endedAt)) : 0.92;
    this.dark.warm(stage, { ...lamp, r: this.reach * 0.8 });
    this.dark.draw(stage, lights, depth);
  }

  /** Ce qui se voit malgré le noir : les yeux des petits, et les flèches. */
  private drawGuides(on: <T extends Point>(one: T) => T): void {
    const { stage } = this.setup;
    const { time, spot, endedAt } = this;
    const lost = this.littles.filter(({ state }) => state === 'lost');
    for (const one of lost) {
      if (Math.hypot(one.x - this.lantern.x, one.y - this.lantern.y) < this.reach * 0.7 || (one.age * 0.8) % 3 < 0.16) continue;
      const { x, y } = on(one);
      for (const side of [-1, 1]) {
        stage.speck('#ffe873', x + side * 4, y - 13, 3);
        stage.speck('#ffffff', x + side * 4, y - 14, 1);
      }
    }
    if (endedAt !== null || time < READY_TIME) return;
    const near = lost.sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y))[0];
    if (near) this.drawArrow(on(spot), on(near), '#ffd24a');
    if (this.line.length > 0) this.drawArrow(on(spot), on(this.exit), '#9fe6ff');
  }

  private drawArrow(from: Point, to: Point, color: string): void {
    const { stage } = this.setup;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const far = Math.hypot(dx, dy);
    if (far < 70) return;
    const reach = 44 + Math.sin(this.time * 6) * 2;
    const [ux, uy] = [dx / far, dy / far];
    const middle = { x: from.x + ux * reach, y: from.y - 10 + uy * reach };
    // Un chevron, cerné de nuit pour rester lisible partout.
    for (const [paint, size] of [['#1b1334', 4], [color, 2]] as const) for (let i = 0; i <= 7; i++) for (const side of [-1, 1]) stage.speck(paint, middle.x - ux * i + -uy * side * i, middle.y - uy * i + ux * side * i, size);
  }

  private drawLittle({ species, state, age, facing }: Little, { x, y }: Point): void {
    const { stage } = this.setup;
    if (!species) return;
    stage.shadow(x, y - 1, 9);
    const hop = state === 'line' && age < 0.4 ? Math.sin((age / 0.4) * Math.PI) * 12 : 0;
    stage.creature({ species, variant: false, x, y, z: hop, state: state === 'line' && this.speed > 8 ? 'walk' : 'idle', facing, time: this.time + x * 0.01, scale: 0.8 });
    if (state === 'lost' && age % 3 < 1 && Math.hypot(this.spot.x - x, this.spot.y - y) > 0) stage.emote('surprise', x, y - 24);
  }

  private drawBat({ state, lit, age }: Bat, { x, y }: Point): void {
    const { stage } = this.setup;
    const species = this.setup.content.species.get(MINIGAME_INFO.lamp.cast![0]!);
    if (!species) return;
    const isAsleep = state === 'asleep';
    stage.shadow(x, y - 1, 9);
    stage.creature({ species, variant: false, x: x + (isAsleep && lit > 0.15 ? Math.round(Math.sin(this.time * 40)) : 0), y, z: isAsleep ? 0 : 14 + Math.sin(age * 12) * 4, state: isAsleep ? 'idle' : 'walk', facing: FACING.down, time: isAsleep ? 0 : this.time * 1.6 });
    if (isAsleep) stage.emote(lit > 0.15 ? 'surprise' : 'zzz', x, y - 26);
  }

  private drawHero({ x, y }: Point): void {
    const { stage, wild } = this.setup;
    const { species, record: { variant } } = wild;
    const isParty = this.endedAt !== null && this.saved > 0;
    stage.shadow(x, y - 1, 12);
    stage.creature({ species, variant, x, y, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 8 : 0, state: isParty ? 'happy' : this.speed > 8 ? 'walk' : 'idle', facing: isParty ? FACING.down : this.facing, time: this.time * 1.3 });
  }
}

const headed = (dx: number, dy: number): number => (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8;

/** Creuse une grotte nouvelle : chaque salle rejoint la voisine, sans qu'aucune soit isolée. */
function dig(): { hollows: Hollow[]; rooms: Point[] } {
  const rooms: Point[] = [];
  for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) rooms.push({ x: (column + 0.5 + randomBetween(-0.13, 0.13)) * CELL_WIDTH + (row % 2 ? 26 : -26), y: (row + 0.5 + randomBetween(-0.12, 0.12)) * CELL_HEIGHT });
  const hollows: Hollow[] = rooms.map(({ x, y }) => {
    const wide = randomBetween(8, 26);
    return { ax: x - wide, ay: y, bx: x + wide, by: y + randomBetween(-8, 8), r: randomBetween(48, 58) };
  });
  const links = rooms.flatMap((_, i) => [...(i % COLUMNS < COLUMNS - 1 ? [[i, i + 1]] : []), ...(i + COLUMNS < rooms.length ? [[i, i + COLUMNS]] : [])]).sort(() => Math.random() - 0.5);
  const group = rooms.map((_, i) => i);
  for (const [from, to] of links as [number, number][]) {
    const isJoined = group[from] === group[to];
    if (isJoined && !chance(0.4)) continue;
    const [old, now] = [group[to]!, group[from]!];
    group.forEach((one, i) => { if (one === old) group[i] = now; });
    const [a, b] = [rooms[from]!, rooms[to]!];
    const bend = { x: (a.x + b.x) / 2 + randomBetween(-18, 18), y: (a.y + b.y) / 2 + randomBetween(-18, 18) };
    hollows.push({ ax: a.x, ay: a.y, bx: bend.x, by: bend.y, r: 32 }, { ax: bend.x, ay: bend.y, bx: b.x, by: b.y, r: 32 });
  }
  return { hollows, rooms };
}
