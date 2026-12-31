import { chance, clamp, distance, lerp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { Prop, Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 45;
const RADIUS = 15;
/** Un doigt n'est pas une aiguille. */
const REACH = 21;
const RAINBOW_REACH = 74;
const PRICE = 5;
/** Un ballon de la couleur annoncée par Voltige, qui en change après ce temps. */
const BONUS = 3;
const ORDER_TIME = [7, 10] as const;
/** Part des ballons qui ont cette couleur. */
const ORDER_SHARE = 0.34;
/** Au bouquet final, presque tous, et il ne change plus d'avis. */
const RUSH_SHARE = 0.85;
/** Une fléchette : son vol, le temps d'en reprendre une, et combien elle reste plantée. */
const FLIGHT = 0.2;
const RELOAD = 0.26;
const STUCK = 3.5;
const FEATHERS = 4;
const COLORS = [['#ec6b5e', '#ffb3a1'], ['#5c9fe2', '#b8dcf8'], ['#5cba62', '#a5e08c'], ['#f7c943', '#fff0a0'], ['#f47fb4', '#ffdcea']] as const;
const NAMES = ['rouges', 'bleus', 'verts', 'jaunes', 'roses'] as const;
const [GOLDEN, RAINBOW] = [5, 6];

interface Balloon extends Point {
  /** Case de sa planche ; −1 : Ombrelle, qui n'est pas un ballon. */
  kind: number;
  speed: number;
  phase: number;
  /** Secondes avant que l'arc-en-ciel voisin ne le fasse éclater. */
  fuse: number | null;
}

interface Dart {
  from: Point;
  to: Point;
  age: number;
  cell: number;
}

/** Le panneau de Voltige : des ballons montent devant la cible, un par fléchette, et ceux de la couleur qu'elle annonce valent trois fois plus. */
export class BalloonPop extends Stand {
  private balloons: Balloon[] = [];
  private wait = 0;
  private wind = 0;
  private gust = 8;
  /** La couleur annoncée, le temps qu'elle dure encore, et depuis quand on la sait. */
  private readonly order = { kind: 0, left: 0, age: 0 };
  /** Ballons de la bonne couleur éclatés : en tout, et sans se tromper. */
  private readonly hits = { total: 0, streak: 0 };
  private cheer = 0;
  private darts: Dart[] = [];
  private thrown = 0;
  /** Temps avant de tenir la prochaine fléchette. */
  private reload = 0;
  /** Où vise la main. */
  private aim: Point | null = null;
  private sulk = 0;

  /** Ombrelle n'a jamais été touchée. */
  private isCalm = true;

  constructor(setup: MinigameSetup) {
    super(setup, 'balloons', PLAY_TIME);
    this.announce();
    for (let i = 0; i < 3; i++) this.launch(randomBetween(0.45, 0.95));
  }

  protected get advice(): string {
    if (this.isRush) return `Rien que des ballons ${NAMES[this.order.kind]} !`;
    if (this.sulk > 0) return 'Ombrelle boude… Ne la touchez pas !';
    if (Math.abs(this.wind) > 12) return 'Un coup de vent !';
    return `Voltige veut des ballons ${NAMES[this.order.kind]} : ${BONUS} points !`;
  }

  protected override get bouquet(): string {
    return 'Lâcher de ballons !';
  }

  /** Demi-largeur du panneau, et de la bande où montent les ballons : jamais hors de la cible. */
  private get half(): number {
    return Math.round(Math.min(this.stage.width / 2 - 10, 178));
  }

  private inZone(x: number): number {
    const reach = this.half - 24;
    return clamp(x, this.stage.width / 2 - reach, this.stage.width / 2 + reach);
  }

  /** Voltige change de couleur. */
  private announce(): void {
    const kinds = COLORS.map((_, kind) => kind).filter((kind) => kind !== this.order.kind);
    Object.assign(this.order, { kind: pick(kinds) ?? 0, left: randomBetween(...ORDER_TIME), age: 0 });
    if (this.isOn) this.play('fanfare', 1.3, 0.35);
  }

  /** Quelques ballons s'envolent ensemble, chacun de sa couleur. */
  private launch(height = 0): void {
    const { stage } = this;
    const progress = 1 - this.left / PLAY_TIME;
    const y = height ? this.lawn - (this.lawn - TOP) * height : this.lawn + 34;
    const x = stage.width / 2 + randomBetween(-1, 1) * this.half;
    const speed = randomBetween(26, 38) * (1 + progress * 0.7) * clamp(stage.height / 330, 0.8, 1.35);
    const luck = this.isRush ? 1 : Math.random();
    const add = (kind: number, dx: number, dy: number, pace = 1): void => void this.balloons.push({ kind, x: this.inZone(x + dx), y: y + dy, speed: speed * pace, phase: Math.random() * 6, fuse: null });
    if (height === 0 && luck < 0.09) return add(GOLDEN, 0, 0, 1.7);
    if (height === 0 && luck < 0.15) return add(RAINBOW, 0, 0, 1.2);
    if (height === 0 && luck < 0.29 && this.balloons.filter(({ kind }) => kind < 0).length < 2) return add(-1, 0, 10, 0.95);
    const count = Math.floor(randomBetween(2, 5));
    for (let i = 0; i < count; i++) add(chance(this.isRush ? RUSH_SHARE : ORDER_SHARE) ? this.order.kind : Math.floor(Math.random() * COLORS.length), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * randomBetween(24, 40), randomBetween(0, 46), randomBetween(0.93, 1.08));
  }

  protected tick(dt: number, isOn: boolean): void {
    this.sulk = Math.max(0, this.sulk - dt);
    this.reload = Math.max(0, this.reload - dt);
    for (const dart of this.darts) {
      dart.age += dt;
      if (dart.age >= FLIGHT && dart.age - dt < FLIGHT) this.land(dart.to);
    }
    this.darts = this.darts.filter(({ age }) => age < FLIGHT + STUCK);
    this.cheer = Math.max(0, this.cheer - dt);
    if (this.time < 0.1) return;
    this.order.age += dt;
    if (isOn && !this.isRush && (this.order.left -= dt) <= 0) this.announce();
    if (isOn && (this.wait -= dt) <= 0) {
      this.launch();
      this.wait = randomBetween(0.6, 1) * clamp(300 / this.stage.width, 0.82, 1.2) * (1 - 0.3 * (1 - this.left / PLAY_TIME)) * (this.isRush ? 0.62 : 1);
    }
    // De temps en temps, le vent les pousse les uns contre les autres.
    if (isOn && (this.gust -= dt) < 0) {
      this.gust = randomBetween(7, 11);
      this.wind = (chance(0.5) ? 1 : -1) * 46;
      this.play('wind', 1, 0.35);
    }
    this.wind *= Math.exp(-dt * 0.9);
    for (const one of this.balloons) {
      one.y -= one.speed * dt;
      one.x = this.inZone(one.x + (Math.sin(this.time * 1.4 + one.phase) * 9 + this.wind) * dt);
      if (one.fuse !== null && (one.fuse -= dt) <= 0) this.pop(one);
    }
    this.separate();
    this.balloons = this.balloons.filter(({ y, fuse }) => y > this.beam - 14 && (fuse === null || fuse > 0));
  }

  /** Ils se bousculent sans se traverser. */
  private separate(): void {
    const { balloons } = this;
    for (const [i, a] of balloons.entries())
      for (const b of balloons.slice(i + 1)) {
        const gap = distance(a, b);
        if (gap >= RADIUS * 2 || gap === 0) continue;
        const push = (RADIUS * 2 - gap) * 0.12;
        const [x, y] = [((b.x - a.x) / gap) * push, ((b.y - a.y) / gap) * push];
        a.x -= x;
        a.y -= y;
        b.x += x;
        b.y += y;
      }
  }

  // ── Tir ────────────────────────────────────────────────────────────────────

  move(point: Point): void {
    this.aim = point;
  }

  press(point: Point): void {
    this.aim = point;
    if (!this.isOn || this.reload > 0) return;
    this.reload = RELOAD;
    this.darts.push({ from: this.hand, to: { x: point.x, y: Math.min(point.y, this.lawn - 4) }, age: 0, cell: this.thrown++ % FEATHERS });
    this.play('pickup', 1.5, 0.4);
  }

  /** La fléchette arrive : elle perce le ballon qui se trouve là, puis se plante. */
  private land(point: Point): void {
    this.play('drop', 0.9, 0.35);
    const near = this.balloons.map((one) => ({ one, gap: distance(one, point) })).filter(({ one, gap }) => gap < REACH && one.fuse === null).sort((a, b) => a.gap - b.gap)[0]?.one;
    if (!near) return;
    if (near.kind < 0) {
      this.sulk = 1.6;
      this.isCalm = false;
      this.win(-PRICE, near, 'Ombrelle !');
      this.play('pet', 0.55, 0.9);
      near.speed *= 3.5;
      this.hits.streak = 0;
      return;
    }
    if (near.kind === GOLDEN) {
      this.achieve('golden');
      this.win(PRICE, near, 'Doré !');
      this.effects.burst(GOLD, near, 22, 150);
      this.play('fanfare', 1.8, 0.45);
      this.balloons.splice(this.balloons.indexOf(near), 1);
      return;
    }
    if (near.kind === RAINBOW) {
      this.effects.say('Arc-en-ciel !', '#ffc4df', 20, near);
      this.cheer = 0.9;
      for (const one of this.balloons) if (one.kind >= 0 && one.fuse === null && distance(one, near) < RAINBOW_REACH) one.fuse = 0.01 + (distance(one, near) / RAINBOW_REACH) * 0.4;
      return;
    }
    const isWanted = near.kind === this.order.kind;
    this.hits.streak = isWanted ? this.hits.streak + 1 : 0;
    if (this.hits.streak >= 20) this.achieve('master');
    if (isWanted) this.cheer = 0.5;
    this.balloons.splice(this.balloons.indexOf(near), 1);
    this.pop(near);
  }

  strike(): void {}

  private pop({ x, y, kind }: Balloon): void {
    const isWanted = kind === this.order.kind;
    if (isWanted && ++this.hits.total >= 20) this.achieve('color');
    this.effects.burst(kind < COLORS.length ? COLORS[kind]! : GOLD, { x, y }, isWanted ? 14 : 9, 130);
    this.play('drop', isWanted ? 2 : 1.5, 0.6);
    this.win(kind === GOLDEN ? PRICE : isWanted ? BONUS : 1, { x, y });
  }

  protected override review(): void {
    if (this.isCalm && this.points >= 30) this.achieve('calm');
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** Bord de l'herbe, d'où montent les ballons. */
  private get lawn(): number {
    return Math.round(this.stage.height - clamp(this.stage.height * 0.2, 58, 92));
  }

  private get beam(): number {
    return Math.round(TOP + clamp((this.stage.height - 300) * 0.16, 0, 34));
  }

  /** La main, prête à lancer. */
  private get hand(): Point {
    return { x: this.stage.width / 2, y: this.stage.height - 20 };
  }

  protected paint(): void {
    const { stage, lawn } = this;
    const { width, height } = stage;
    this.backdrop('board', (still) => this.setBoard(still));
    this.creature(this.host, clamp(width / 2 - 170, 30, 90), lawn - 8 + Math.sin(this.time * 1.6) * 5, { state: this.sulk > 0 ? 'sleep' : 'idle' });
    for (const dart of this.darts) if (dart.age >= FLIGHT) this.drawStuck(dart);
    for (const one of this.balloons) this.drawBalloon(one);
    this.drawOrder();
    // L'herbe du premier plan : les ballons sortent de derrière.
    const lip = 52;
    stage.still('front', (still) => this.setFront(still, lip), { x: 0, y: lawn - lip, width, height: height - lawn + lip });
    this.watch(this.friend, width - clamp(width * 0.16, 30, 110), height - 14, this.cheer > 0);
    for (const dart of this.darts) if (dart.age < FLIGHT) this.drawFlying(dart);
    if (this.reload < RELOAD / 2 && this.left > 0) this.drawHeld();
  }

  private drawBalloon({ kind, x, y, phase }: Balloon): void {
    if (y > this.stage.height + 40) return;
    // En haut du panneau, il s'envole et disparaît.
    const alpha = clamp((y - this.beam + 14) / 30, 0, 1);
    if (kind < 0) {
      const species = this.species('ombrelle');
      if (species) this.stage.creature({ species, variant: false, x, y: y + 34, scale: 2, time: this.time + phase, alpha });
      return;
    }
    const tilt = Math.sin(this.time * 1.8 + phase) * 0.1 + this.wind * 0.004;
    this.prop('balloon', x, y + 51, { cell: kind, angle: tilt, pivot: 0.6, alpha });
    if (kind >= GOLDEN) this.glitter({ x: x - 14, y: y - 16, width: 28, height: 32 }, Math.round(phase * 9));
  }

  /** Une pancarte pendue à la poutre : le ballon que Voltige demande, et ce qu'il vaut. */
  private drawOrder(): void {
    const { stage, order, beam } = this;
    const x = Math.round(stage.width / 2);
    const bounce = Math.max(0, 1 - order.age * 2.5);
    const y = beam + 2 - Math.round(Math.sin(bounce * Math.PI) * 6);
    stage.fill('#3a1f28', { x: x - 37, y: y - 1, width: 74, height: 40 });
    stage.fill('#fff4d6', { x: x - 35, y: y + 1, width: 70, height: 36 });
    stage.fill(COLORS[order.kind]![0], { x: x - 35, y: y + 33, width: 70, height: 4 });
    this.prop('balloon', x - 16, y + 54, { cell: order.kind, pivot: 0.6, scale: 0.7 + bounce * 0.2 });
    stage.text(`+${BONUS}`, x + 14, y + 17, { size: 20, color: '#fffdf5' });
  }

  /** Plantée, la pointe dans le bois : elle vibre, puis finit par s'effacer. */
  private drawStuck({ from, to, age, cell }: Dart): void {
    const since = age - FLIGHT;
    const angle = Math.atan2(to.x - from.x, from.y - to.y) * 0.6 + Math.sin(since * 60) * 0.22 * Math.max(0, 1 - since * 4);
    this.prop('dart', to.x, to.y + 26, { cell, angle, pivot: 1, scale: 0.8, alpha: Math.min(1, (STUCK - since) * 2) });
  }

  private drawFlying({ from, to, age, cell }: Dart): void {
    const t = age / FLIGHT;
    this.prop('dart', lerp(from.x, to.x, t), lerp(from.y, to.y, t) + 18 - Math.sin(t * Math.PI) * 14, { cell, angle: Math.atan2(to.x - from.x, from.y - to.y), pivot: 0.5, scale: lerp(1.5, 0.8, t) });
  }

  private drawHeld(): void {
    const { hand, aim } = this;
    const angle = aim ? clamp(Math.atan2(aim.x - hand.x, Math.max(20, hand.y - aim.y)), -1.1, 1.1) : 0;
    this.prop('dart', hand.x, hand.y + 16 + this.reload * 60, { cell: this.thrown % FEATHERS, angle, pivot: 0.5, scale: 1.5 });
  }

  /** Un grand panneau de bois et sa cible peinte, à la lisière du bois. */
  private setBoard(still: Stage): void {
    const { beam, lawn } = this;
    const { width } = still;
    const { half } = this;
    const middle = width / 2;
    const isWide = width > half * 2 + 100;
    this.meadow(still, beam + (isWide ? 108 : 48), [], [[0, middle - half - 12], [middle + half + 16, width]]);
    if (width > half * 2 + 60) still.dress([this.decor('lantern', middle - half - 34, lawn - 18), this.decor('planter', middle + half + 32, lawn - 14), this.decor('stone', middle + half + 36, lawn - 62), this.decor('bush', middle - half - 40, lawn - 70)]);
    // Son ombre, sur l'herbe à sa droite.
    still.fill('rgb(29 20 51 / 27%)', { x: middle + half, y: beam + 26, width: 14, height: lawn - beam });
    const area = { x: Math.round(middle - half), y: beam + 8, width: half * 2, height: lawn - beam + 20 };
    still.pave(this.def('plank'), area);
    const size = Math.min(1, (lawn - beam - 34) / 180);
    this.prop('bull', middle, Math.round((beam + lawn) / 2 + 6 + 90 * size), { scale: size }, still);
    still.fill('rgb(29 20 51 / 24%)', { ...area, height: 16 });
    for (const side of [-1, 1]) still.pave(this.def('post'), { x: Math.round(middle + side * half) - 8, y: beam + 6, width: 16, height: lawn - beam + 20 });
    still.pave(this.def('beam'), { x: Math.round(middle - half - 14), y: beam, width: half * 2 + 28, height: 14 });
    still.pave(this.def('pennant'), { x: Math.round(middle - half + 8), y: beam + 13, width: Math.floor((half * 2 - 16) / 24) * 24, height: 18 });
  }

  private setFront(still: Stage, lip: number): void {
    const { width, height } = still;
    still.carpet('ground', [{ x: 0, y: lip, width: width + 1, height: height - lip + 1 }]);
    still.fringe(lip + 1);
    const props: Prop[] = [];
    for (const [share, id, drop, cell] of [[0.03, 'bush', 14, 0], [0.97, 'bush', 12, 0], [0.2, 'decor_flower', 12, 1], [0.36, 'decor_flower', 20, 4], [0.63, 'decor_flower', 14, 0], [0.76, 'decor_flower', 10, 3]] as const) props.push(this.decor(id, width * share, lip + drop, cell));
    if (width > 380) props.push(this.decor('hay_bale', width * 0.13, lip + 34));
    // Une ombre portée blanchirait le vide au-dessus de l'herbe : un simple rond suffit ici.
    for (const { def, x, y } of props) if (def?.id !== 'decor_flower') still.shadow(x, y - 3, 20);
    for (const { def, x, y, cell } of props) still.item(def, x, y, { cell: cell ?? 0 });
    still.image(still.clearing(132, 70), this.hand.x, height + 30);
  }
}
