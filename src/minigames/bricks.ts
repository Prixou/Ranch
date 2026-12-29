import { chance, clamp, damp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { ash, ASH, drawEmbers, paintVolcano } from './lavaScene';
import { decorOf, drawSignal, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';

/** Durée de la partie, seul puis à deux : deux boules vont plus vite qu'une. */
const LAST = 75;
const DUO_LAST = 55;
/** Par palier : allure de la boule, part de blocs de basalte, un garde qui la renvoie, et un maçon qui rebâtit. */
const TIERS = [
  { speed: 176, hard: 0.12, guard: false, mason: false },
  { speed: 194, hard: 0.26, guard: true, mason: false },
  { speed: 212, hard: 0.34, guard: true, mason: true },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 95], ['silver', 70], ['bronze', 30]],
  [['gold', 92], ['silver', 65], ['bronze', 28]],
  [['gold', 88], ['silver', 60], ['bronze', 25]],
];
const PARTY_TIME = 2.6;
/** Pas du mur ; un bloc occupe un peu moins au sol. */
const [WIDE, DEEP] = [31, 23];
const [HALF_WIDE, HALF_DEEP] = [15, 11];
const BALL = 6;
/** Portée du bouclier de part et d'autre, et sa distance devant le Pokémon. */
const [REACH, AHEAD] = [35, 13];
/** À deux : chacun un bouclier plus petit, et chacun sa boule ; le mur compte d'autant plus de basalte. */
const DUO_REACH = 26;
const DUO_HARD = 0.26;
const BUILDS = 6.5;
/** Ce que l'idole laisse tomber : allure de la chute, et combien de temps durent le grand bouclier et la boule ardente. */
const [SINK, WIDE_TIME, BLAZE_TIME] = [62, 9, 6];
const BROAD = 1.45;
const BOONS = [['Une boule de plus !', '#ffc85c'], ['Grand bouclier !', '#a8f0dc'], ['Boule ardente !', '#ff9a5c']] as const;
/** Blocs qui repoussent quand une boule est perdue. */
const REGROWN = 3;
const DECORS = ['brick_boon', 'brick_block', 'brick_shield', 'lava_ball', 'volc_brazier', 'volc_idol', 'volc_organ', 'volc_organ_small', 'volc_rock_big', 'volc_rock_small', 'volc_tree', 'volc_vent', 'volc_obsidian', 'volc_blaze', 'volc_lamp'] as const;
type DecorId = (typeof DECORS)[number];
type Kind = 'clay' | 'basalt' | 'idol' | 'magma';
const CELL: Record<Kind, number> = { clay: 0, basalt: 2, idol: 4, magma: 5 };
const DUST: Record<Kind, readonly string[]> = { clay: ['#e69a68', '#cc704a', '#f6c690'], basalt: ['#96817f', '#5c4c50', '#d8c8bd'], idol: ['#ffe873', '#f9d264', '#ffffff'], magma: ['#fff0a8', '#fba23c', '#da5216'] };

interface Block extends Point {
  c: number;
  r: number;
  kind: Kind;
  left: number;
  shake: number;
  /** Secondes depuis qu'il est là : il tombe en place. */
  age: number;
}
interface Boon extends Point {
  kind: 0 | 1 | 2;
}
interface Ball extends Point {
  vx: number;
  vy: number;
}

/** Une boule de lave, un bouclier de pierre, et un mur à démolir bloc par bloc. */
export class BlockBreaker implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  private time = 0;
  private blocks: Block[] = [];
  private balls: Ball[] = [];
  private total = 1;
  private broken = 0;
  private lost = 0;
  private spot = 0;
  private goal = 0;
  private steering: -1 | 0 | 1 = 0;
  /** Secondes avant que la prochaine boule arrive ; elle attend ensuite qu'on la lance. */
  private serve = 0.8;
  private waiting = 0;
  private boons: Boon[] = [];
  private wide = 0;
  private blaze = 0;
  private caught = 0;
  private rows = 5;
  /** Rebond du bouclier qui vient de renvoyer une boule, et lequel. */
  private bump = 0;
  private bumped = 0;
  private guard = { x: 0, way: 1, dizzy: 0 };
  private mason = { x: 0, wait: BUILDS };
  private endedAt: number | null = null;
  private size = '';
  private court = { left: 0, right: 0, top: 0, bottom: 0 };
  private ground: HTMLCanvasElement | null = null;
  private props: Prop[] = [];
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly decors: Record<DecorId, ItemDef | undefined>;
  private readonly cast: (SpeciesDef | undefined)[];

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = TIERS[tierOf(difficulty)];
    this.scale = MEDAL_AT[tierOf(difficulty)]!;
    this.effects = new Effects(stage, { gravity: 320, lift: 60, life: [0.3, 0.8], last: 0.9, above: 26, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as BlockBreaker['decors'];
    this.cast = MINIGAME_INFO.bricks.cast!.map((id) => content.species.get(id));
    this.lay();
  }

  get hint(): string {
    if (this.endedAt !== null) return this.blocks.length === 0 ? 'Plus un bloc debout !' : 'Le temps est écoulé';
    if (this.balls.length === 0) return this.serve > 0 ? 'Une autre boule arrive…' : this.setup.mate ? 'Touchez pour lancer les deux boules' : 'Touchez pour lancer la boule là où pointe la flèche';
    if (this.boons.length > 0) return 'Attrapez ce qui tombe avec le bouclier !';
    if (this.broken < 6 && this.setup.mate) return 'Quand l’un va à gauche, l’autre va à droite !';
    if (this.broken < 3) return 'Le bord du bouclier renvoie la boule de côté';
    return this.tier.mason ? 'Le maçon rebâtit : visez vite les derniers blocs' : 'Les blocs de magma explosent, l’idole cache un trésor';
  }

  get award(): Medal | null {
    return judge(this.scale, this.percent).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.percent);
    const left = Math.max(0, Math.ceil(this.lasts - Math.max(0, this.time - READY_TIME)));
    return `${this.percent} % démoli · ${left} s\n${goal ? goal.replace(/ points?/, ' %') : 'Médaille d’or !'}`;
  }

  private get lasts(): number {
    return this.setup.mate ? DUO_LAST : LAST;
  }
  private get percent(): number {
    return Math.min(100, Math.round((this.broken / this.total) * 100));
  }
  private get line(): number {
    return this.court.bottom - 20;
  }
  /** Où se tiennent les boucliers : à deux, en miroir l'un de l'autre. */
  private get spots(): number[] {
    const { court, spot } = this;
    return this.setup.mate ? [spot, court.left + court.right - spot] : [spot];
  }

  // ── Le terrain ─────────────────────────────────────────────────────────────

  private lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    this.ground = null;
    const across = Math.min(11, Math.floor((width - 22) / WIDE));
    const half = (across * WIDE) / 2 + 3;
    this.court = { left: Math.round(width / 2 - half), right: Math.round(width / 2 + half), top: height > 420 ? 104 : 78, bottom: height - (height > 420 ? 26 : 8) };
    this.spot = this.goal = width / 2 - (this.setup.mate ? 46 : 0);
    this.balls = [];
    this.boons = [];
    this.serve = 0.8;
    // Toujours de quoi voir venir la boule, même sur un petit écran.
    this.rows = clamp(Math.floor((this.line - this.court.top - 178) / DEEP), 2, 7);
    this.build(across, this.rows);
    this.guard.x = width / 2;
    this.mason.x = width / 2;
    this.props = this.scatter(width, height);
  }

  /** Un mur nouveau à chaque partie, toujours symétrique. */
  private build(across: number, rows: number): void {
    const { tier } = this;
    const middle = (across - 1) / 2;
    const shape = pick<(c: number, r: number) => boolean>([
      () => true,
      (c, r) => Math.abs(c - middle) <= rows - r + 0.6,
      (c, r) => (r + Math.round(Math.abs(c - middle))) % 3 !== 2,
      (c, r) => r === 0 || r === rows - 1 || Math.abs(c - middle) > middle - 1.2 || Math.abs(c - middle) < 1.2,
      (c, r) => Math.abs(c - middle) / (middle + 0.6) + Math.abs(r - (rows - 1) / 2) / (rows / 2) < 1.35,
      (c) => Math.round(Math.abs(c - middle)) % 3 !== 1,
    ])!;
    this.blocks = [];
    const twins = new Map<string, Kind>();
    for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) {
      if (!shape(c, r)) continue;
      const key = `${Math.abs(c - middle)},${r}`;
      const kind = twins.get(key) ?? (chance(tier.hard + (this.setup.mate ? DUO_HARD : 0)) ? 'basalt' : chance(0.09) ? 'magma' : 'clay');
      twins.set(key, kind);
      this.blocks.push(this.blockAt(c, r, kind));
    }
    for (const block of [...this.blocks].filter(({ r }) => r < rows - 1).sort(() => Math.random() - 0.5).slice(0, 3)) block.kind = 'idol';
    for (const block of this.blocks) block.left = block.kind === 'basalt' ? 2 : 1;
    this.total = this.blocks.length;
    this.broken = 0;
  }

  private blockAt(c: number, r: number, kind: Kind): Block {
    return { c, r, kind, x: this.court.left + 3 + (c + 0.5) * WIDE, y: this.court.top + 40 + r * DEEP, left: kind === 'basalt' ? 2 : 1, shake: 0, age: -r * 0.05 };
  }

  private scatter(width: number, height: number): Prop[] {
    const { decors, court } = this;
    const prop = (id: DecorId, x: number, y: number): Prop => ({ def: decors[id], x: Math.round(x), y: Math.round(y) });
    const side = court.left;
    if (side < 60) return [prop('volc_brazier', court.left + 8, court.top - 4), prop('volc_brazier', court.right - 8, court.top - 4), prop('volc_idol', width / 2, court.top - 6)];
    const list: Prop[] = [prop('volc_brazier', court.left - 24, court.top + 34), prop('volc_brazier', court.right + 24, court.top + 34), prop('volc_lamp', court.left - 22, height - 40), prop('volc_lamp', court.right + 22, height - 40)];
    for (const [far, y, one, two] of [[0.44, 0.4, 'volc_organ', 'volc_idol'], [0.62, 0.6, 'volc_blaze', 'volc_vent'], [0.32, 0.78, 'volc_vent', 'volc_organ_small'], [0.6, 0.95, 'volc_rock_big', 'volc_tree'], [0.16, 0.55, 'volc_rock_small', 'volc_obsidian']] as const) list.push(prop(one, side * far, height * y), prop(two, width - side * far, height * y + 8));
    return list.sort((a, b) => a.y - b.y);
  }

  private land(x: number, y: number): number {
    const { court } = this;
    const { width, height } = this.setup.stage;
    if (court.left < 60) return 60;
    // Les coins du plateau tombent dans la lave.
    const [u, v] = [Math.abs(x - width / 2) / (width * 0.5), Math.abs(y - height * 0.55) / (height * 0.62)];
    return (1.06 - (u ** 4 + v ** 4) ** 0.25) * 150;
  }

  private paint(): HTMLCanvasElement {
    const { stage } = this.setup;
    const { court } = this;
    return paintVolcano({
      width: Math.ceil(stage.width) + 1,
      height: Math.ceil(stage.height) + 1,
      land: (x, y) => this.land(x, y),
      marks: (x, y) => {
        // Un terrain dallé, bordé de murets : dessus clair, face dans l'ombre au nord.
        const out = Math.max(court.left - x, x - court.right);
        if (y < court.top - 12 || out > 12) return null;
        if (out > 0) return out > 11 ? ASH[0]! : (y + (out > 6 ? 0 : 7)) % 15 < 1 || Math.abs(out - 6) < 0.6 ? [124, 103, 101] : out < 2 ? [226, 214, 202] : [186, 168, 160];
        if (y < court.top + 14) {
          const down = y - court.top;
          if (down < 0) return (x + 8) % 17 < 1 ? [124, 103, 101] : down < -10 ? [226, 214, 202] : [186, 168, 160];
          return down > 12 ? [52, 40, 46] : (x + (down > 6 ? 8 : 0)) % 17 < 1 || Math.abs(down - 6) < 0.7 ? [58, 44, 50] : [96, 78, 78];
        }
        const row = Math.floor(y / 21);
        const [px, py] = [(((x + (row % 2) * 15) % 31) + 31) % 31, y % 21];
        const base = ash(x * 0.9 + 400, y * 0.9 + 700);
        const edge = px < 1 || py < 1 ? -26 : px < 2 || py < 2 ? 14 : 0;
        const shade = (y < court.top + 21 ? -26 : 0) + (x < court.left + 5 ? -22 : 0);
        return [clamp(base[0] * 0.5 + 78 + edge + shade, 0, 255), clamp(base[1] * 0.5 + 62 + edge + shade, 0, 255), clamp(base[2] * 0.5 + 66 + edge + shade, 0, 255)];
      },
    });
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point): void {
    this.move(point);
    this.launch();
  }
  move({ x }: Point): void {
    this.steering = 0;
    this.goal = x;
  }
  strike(): void {
    this.launch();
  }
  steer(direction: -1 | 0 | 1): void {
    this.steering = direction;
    if (direction === 0) this.goal = this.spot;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    this.bump = Math.max(0, this.bump - dt);
    for (const block of this.blocks) {
      block.age += dt;
      block.shake = Math.max(0, block.shake - dt);
    }
    const { court } = this;
    if (this.steering) this.goal = this.spot + this.steering * 60;
    this.spot = damp(this.spot, clamp(this.goal, court.left + 24, court.right - 24), 17, dt);
    if (this.time < READY_TIME) return;
    if (this.endedAt !== null) {
      if (this.percent > 40 && chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.wide = Math.max(0, this.wide - dt);
    this.blaze = Math.max(0, this.blaze - dt);
    if (this.balls.length === 0) {
      this.serve -= dt;
      this.waiting += dt;
    }
    this.sink(dt);
    // Par petits pas : même rapide, elle ne traverse rien.
    const steps = Math.max(1, Math.ceil((this.tier.speed * 1.4 * dt) / 3));
    for (let i = 0; i < steps; i++) for (const ball of [...this.balls]) this.roll(ball, dt / steps);
    if (this.tier.guard) this.walkGuard(dt);
    if (this.tier.mason) this.rebuild(dt);
    if (this.time - READY_TIME < this.lasts && this.blocks.length > 0) return;
    this.endedAt = this.time;
    this.balls = [];
    this.setup.play(judge(this.scale, this.percent).medal ? 'evolve' : 'pet', 1, 0.8);
  }

  /** La flèche se balance : on choisit où part la boule. */
  private get launching(): number {
    return Math.sin(this.waiting * 2.6) * 0.85;
  }
  private get isReady(): boolean {
    return this.balls.length === 0 && this.serve <= 0 && this.time >= READY_TIME && this.endedAt === null;
  }

  private launch(): void {
    if (!this.isReady) return;
    this.spots.forEach((x, i) => {
      const angle = this.launching * (i === 0 ? 1 : -1);
      this.balls.push({ x, y: this.line - AHEAD - 12, vx: Math.sin(angle) * this.tier.speed, vy: -Math.cos(angle) * this.tier.speed });
    });
    this.setup.play('pet', 1.4, 0.7);
  }

  private get reach(): number {
    return (this.setup.mate ? DUO_REACH : REACH) * (this.wide > 0 ? BROAD : 1);
  }

  /** Les trésors de l'idole descendent : il faut aller les chercher. */
  private sink(dt: number): void {
    for (const boon of this.boons) boon.y += SINK * dt;
    const caught = this.boons.filter(({ x, y }) => this.spots.some((spot) => Math.abs(x - spot) < this.reach + 8) && Math.abs(y - this.line + 6) < 14);
    this.boons = this.boons.filter((boon) => !caught.includes(boon) && boon.y < this.court.bottom + 26);
    for (const { kind, x, y } of caught) {
      const [word, color] = BOONS[kind];
      this.caught++;
      if (kind === 1) this.wide = WIDE_TIME;
      else if (kind === 2) this.blaze = BLAZE_TIME;
      else this.balls.push({ x, y: this.line - AHEAD - 10, vx: randomBetween(-0.5, 0.5) * this.pace, vy: -this.pace * 0.86 });
      this.effects.say(word, color, 26, { x, y: y - 22 });
      this.effects.burst([color, '#ffffff', '#ffe873'], { x, y: y - 8 }, 20, 140);
      this.setup.play('hatch', 1.2, 0.7);
    }
  }

  /** Elle s'emballe un peu à mesure que le mur tombe. */
  private get pace(): number {
    return this.tier.speed * (1 + (this.percent / 100) * 0.3);
  }

  private roll(ball: Ball, dt: number): void {
    const { court, line } = this;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < court.left + BALL || ball.x > court.right - BALL) {
      ball.x = clamp(ball.x, court.left + BALL, court.right - BALL);
      ball.vx = -ball.vx;
      this.setup.play('pet', 1.8, 0.15);
    }
    if (ball.y < court.top + 14 + BALL && ball.vy < 0) {
      ball.vy = -ball.vy;
      this.setup.play('pet', 1.8, 0.15);
    }
    const { guard } = this;
    if (this.tier.guard && guard.dizzy <= 0 && Math.hypot(ball.x - guard.x, (ball.y - this.guardLine) * 1.2) < 17) {
      const away = Math.atan2(ball.y - this.guardLine, ball.x - guard.x);
      [ball.vx, ball.vy] = [Math.cos(away) * this.pace, Math.sin(away) * this.pace];
      guard.dizzy = 1.6;
      this.effects.burst(['#ffffff', '#fba23c'], ball, 10, 120);
      this.setup.play('drop', 1.5, 0.5);
    }
    // Le bouclier la renvoie d'autant plus de côté qu'elle arrive loin du milieu.
    const { reach } = this;
    this.spots.forEach((spot, i) => {
      const off = ball.x - spot;
      const front = line - AHEAD + (Math.abs(off) / reach) ** 2 * 7;
      if (ball.vy <= 0 || ball.y <= front - BALL || ball.y >= front + 12 || Math.abs(off) >= reach + 4) return;
      const angle = clamp(off / reach, -1, 1) * 1.02;
      [ball.vx, ball.vy] = [Math.sin(angle) * this.pace, -Math.cos(angle) * this.pace];
      ball.y = front - BALL;
      this.bump = 0.18;
      this.bumped = i;
      this.effects.burst(['#ffe873', '#ffffff'], ball, 7, 100);
      this.setup.play('pickup', 0.75 + Math.abs(off) * 0.01, 0.4);
    });
    this.hit(ball);
    // Jamais tout à fait à l'horizontale : elle finit toujours par revenir.
    const speed = Math.hypot(ball.vx, ball.vy) || 1;
    if (Math.abs(ball.vy) < speed * 0.26) ball.vy = Math.sign(ball.vy || 1) * speed * 0.3;
    if (ball.y < court.bottom + 34) return;
    this.balls.splice(this.balls.indexOf(ball), 1);
    if (this.balls.length > 0) return;
    this.lost++;
    this.serve = 0.7;
    this.waiting = 0;
    this.wide = this.blaze = 0;
    for (let i = 0; i < REGROWN; i++) this.regrow();
    this.effects.say('Perdue !', '#ffd0c4', 24, { x: ball.x, y: court.bottom - 20 });
    this.effects.say('Le mur se répare', '#ffd0c4', 16, { x: this.court.left + (this.court.right - this.court.left) / 2, y: this.court.top + 40 });
    this.setup.play('drop', 0.7, 0.7);
  }

  private hit(ball: Ball): void {
    for (const block of this.blocks) {
      const [dx, dy] = [ball.x - block.x, ball.y - block.y];
      const [nx, ny] = [clamp(dx, -HALF_WIDE, HALF_WIDE), clamp(dy, -HALF_DEEP, HALF_DEEP)];
      const gap = Math.hypot(dx - nx, dy - ny);
      if (gap >= BALL) continue;
      // Ardente, elle traverse tout.
      if (this.blaze > 0) return this.strikeBlock(block, 2);
      // Le côté le moins enfoncé donne le sens du rebond.
      if (HALF_WIDE + BALL - Math.abs(dx) < HALF_DEEP + BALL - Math.abs(dy)) {
        ball.vx = Math.abs(ball.vx) * Math.sign(dx || 1);
        ball.x = block.x + Math.sign(dx || 1) * (HALF_WIDE + BALL);
      } else {
        ball.vy = Math.abs(ball.vy) * Math.sign(dy || 1);
        ball.y = block.y + Math.sign(dy || 1) * (HALF_DEEP + BALL);
      }
      return this.strikeBlock(block, 1);
    }
  }

  private strikeBlock(block: Block, force: number): void {
    block.left -= force;
    block.shake = 0.2;
    const at = { x: block.x, y: block.y - 10 };
    if (block.left > 0) {
      this.effects.burst(DUST[block.kind], at, 6, 90);
      return this.setup.play('pet', 0.7, 0.5);
    }
    if (!this.blocks.includes(block)) return;
    this.blocks.splice(this.blocks.indexOf(block), 1);
    this.broken++;
    this.effects.burst(DUST[block.kind], at, 14, 140);
    this.setup.play('pickup', 0.9 + (this.broken % 8) * 0.07, 0.55);
    if (block.kind === 'idol') {
      const kind = pick(([0, 1, 2] as const).filter((one) => !this.boons.some((other) => other.kind === one))) ?? 0;
      this.boons.push({ x: block.x, y: block.y, kind });
      this.effects.say('Un trésor !', '#ffe873', 24, at);
      this.setup.play('bell', 1.4, 0.5);
    }
    if (block.kind !== 'magma') return;
    this.effects.say('Boum !', '#ffc85c', 30, at);
    this.effects.burst(DUST.magma, at, 34, 230);
    this.setup.play('thunder', 1.5, 0.5);
    for (const near of this.blocks.filter((one) => Math.abs(one.c - block.c) <= 1 && Math.abs(one.r - block.r) <= 1)) this.strikeBlock(near, 2);
  }

  private get guardLine(): number {
    return this.court.top + 40 + this.rows * DEEP + 26;
  }
  private walkGuard(dt: number): void {
    const { guard, court } = this;
    guard.dizzy = Math.max(0, guard.dizzy - dt);
    if (guard.dizzy > 0) return;
    guard.x += guard.way * 46 * dt;
    if (guard.x < court.left + 26 || guard.x > court.right - 26) guard.way = -Math.sign(guard.x - (court.left + court.right) / 2);
  }

  /** Le maçon longe le mur du fond et repose un bloc de terre cuite. */
  private rebuild(dt: number): void {
    const { mason, court } = this;
    mason.wait -= dt;
    mason.x += Math.sin(this.time * 0.8) * 40 * dt;
    mason.x = clamp(mason.x, court.left + 16, court.right - 16);
    if (mason.wait > 0) return;
    mason.wait = BUILDS;
    this.regrow();
  }

  /** Un bloc de terre cuite reprend sa place, là où il y a du vide. */
  private regrow(): void {
    const { court } = this;
    if (this.broken < 4) return;
    const across = Math.round((court.right - court.left - 6) / WIDE);
    for (let tries = 0; tries < 30; tries++) {
      const block = this.blockAt(Math.floor(Math.random() * across), Math.floor(Math.random() * 3), 'clay');
      if (this.blocks.some((one) => one.c === block.c && one.r === block.r) || this.balls.some((ball) => Math.hypot(ball.x - block.x, ball.y - block.y) < 34)) continue;
      block.age = 0;
      this.blocks.push(block);
      this.broken--;
      this.setup.play('drop', 1.2, 0.4);
      return;
    }
  }

  private finish(): void {
    const { wild, mate } = this.setup;
    const names = [wild, ...(mate ? [mate] : [])].map(({ record }) => record.nickname).join(' et ');
    const { medal, goal } = judge(this.scale, this.percent);
    this.outcome = { medal, berries: Math.round(this.percent / 20), summary: `${names} ${mate ? 'ont' : 'a'} démoli ${this.percent} % du mur${this.lost ? `, avec ${plural(this.lost, 'boule perdue', 'boules perdues')}` : ' sans perdre une seule boule'}${this.caught ? ` et ${plural(this.caught, 'trésor attrapé', 'trésors attrapés')}` : ''}.${goal ? ` Il en faut ${goal.replace(/ points?/, ' %')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { time, props, decors, court, line, cast } = this;
    this.ground ??= this.paint();
    const { ground } = this;
    stage.still(`bricks ${this.size}`, (still) => {
      still.slice(ground, { x: 0, y: 0, width: ground.width, height: ground.height }, 0, 0);
      still.cast(props);
    });
    drawEmbers(stage, time, (x, y) => this.land(x, y) < -18, 14);
    // L'ombre de chaque bloc glisse vers la droite, d'un seul trait.
    const shade = new Path2D();
    for (const { x, y, age } of this.blocks) if (age > 0.18) shade.rect(Math.round(x - HALF_WIDE + 5), Math.round(y - HALF_DEEP + 4), HALF_WIDE * 2 + 2, HALF_DEEP * 2 - 1);
    stage.fill('rgb(40 22 44 / 38%)', shade);
    const things: { y: number; draw: () => void }[] = [
      ...props.map(({ def, x, y }) => ({ y, draw: () => void stage.item(def, x, y, { cell: def === decors.volc_brazier || def === decors.volc_vent ? Math.floor(time * 8) % 6 : 0 }) })),
      ...this.blocks.map((block) => ({ y: block.y + HALF_DEEP, draw: () => this.drawBlock(block) })),
      ...this.boons.map(({ x, y, kind }) => ({ y: y + 6, draw: () => this.drawBoon(x, y, kind) })),
      ...this.balls.map((ball) => ({ y: ball.y + 4, draw: () => this.drawBall(ball) })),
      ...this.spots.map((x, i) => ({ y: line + i, draw: () => this.drawHero(i === 0 ? this.setup.wild : this.setup.mate!, x, i) })),
    ];
    if (this.tier.guard) things.push({ y: this.guardLine, draw: () => this.drawGuard(cast[0]) });
    if (this.tier.mason && cast[1]) things.push({ y: court.top - 2, draw: () => stage.creature({ species: cast[1]!, variant: false, x: this.mason.x, y: court.top - 1, z: this.mason.wait > BUILDS - 0.5 ? 8 : 0, state: this.mason.wait < 1.2 ? 'happy' : 'walk', facing: FACING.down, time }) });
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, time, stage.height * 0.6);
    if (this.endedAt !== null) stage.text(this.blocks.length === 0 ? 'Mur démoli !' : 'Terminé !', stage.width / 2, stage.height * 0.4, { size: 36, color: '#ffe873' });
  }

  private drawBlock({ x, y, kind, left, shake, age }: Block): void {
    if (age < 0) return;
    const drop = age < 0.22 ? (1 - age / 0.22) * 46 : 0;
    const jolt = shake > 0 ? Math.round(Math.sin(shake * 70) * 1.6) : 0;
    // La base du dessin garde huit pixels de marge.
    this.setup.stage.item(this.decors.brick_block, Math.round(x) + jolt, Math.round(y + 13 - drop), { cell: CELL[kind] + (kind === 'basalt' && left < 2 ? 1 : 0) });
  }

  private drawBoon(x: number, y: number, kind: Boon['kind']): void {
    const { stage } = this.setup;
    stage.shadow(x + 2, y + 9, 9);
    stage.item(this.decors.brick_boon, Math.round(x), Math.round(y + 14 + Math.sin(this.time * 5 + x) * 2), { cell: kind });
  }

  private drawBall({ x, y, vx, vy }: Ball): void {
    const { stage } = this.setup;
    if (this.blaze > 0) for (let i = 0; i < 7; i++) stage.speck(['#fff0a8', '#ffc64a', '#ff7a3c'][i % 3]!, x + Math.cos(this.time * 14 + i * 0.9) * 11, y - 2 + Math.sin(this.time * 14 + i * 0.9) * 9, 4);
    for (let i = 1; i < 6; i++) stage.speck(['#ffe998', '#ffc64a', '#f8922a', '#e25a1c', '#b02a1c'][i - 1]!, x - vx * i * 0.016 + Math.sin(this.time * 30 + i) * 1.5, y - 2 - vy * i * 0.016, 6 - i);
    stage.shadow(x + 2, y + 5, 7);
    stage.item(this.decors.lava_ball, Math.round(x), Math.round(y + 11), { cell: Math.floor(this.time * 16) % 6 });
  }

  private drawGuard(species: SpeciesDef | undefined): void {
    const { stage } = this.setup;
    const { guard: { x, way, dizzy }, guardLine: y, time } = this;
    if (!species) return;
    stage.shadow(x, y + 3, 12);
    stage.creature({ species, variant: false, x, y: y + 5, state: dizzy > 0 ? 'idle' : 'walk', facing: dizzy > 0 ? Math.floor(time * 10) % 8 : way > 0 ? FACING.right : FACING.left, time });
    if (dizzy > 0) for (let i = 0; i < 3; i++) stage.speck('#ffe873', x + Math.cos(time * 7 + i * 2.1) * 11, y - 24 + Math.sin(time * 7 + i * 2.1) * 4, 3);
  }

  private drawHero({ species, record: { variant } }: Player, x: number, rank: number): void {
    const { stage, mate } = this.setup;
    const { line: y, goal, time } = this;
    const bump = rank === this.bumped ? this.bump : 0;
    const isParty = this.endedAt !== null;
    const isMoving = Math.abs(goal - this.spot) > 3;
    // Deux petits boucliers valent un grand : chacun le sien, à sa taille.
    const scale = mate ? DUO_REACH / REACH : 1;
    const launching = this.launching * (rank === 0 ? 1 : -1);
    stage.shadow(x, y + 5, 13);
    if (!isParty) {
      const top = Math.round(y + 8 - (bump > 0 ? 3 : 0));
      // Le grand bouclier : deux ailes de plus, qui clignotent avant de disparaître.
      if (this.wide > 1.5 || Math.floor(this.wide * 8) % 2 === 1) for (const side of [-1, 1]) stage.item(this.decors.brick_shield, Math.round(x + side * REACH * scale * (BROAD - 1)), top + 2, { scale });
      stage.item(this.decors.brick_shield, Math.round(x), top, { scale });
      if (this.isReady) for (let i = 1; i < 7; i++) stage.speck(i > 4 ? '#fffdf5' : '#ffe873', x + Math.sin(launching) * (12 + i * 9), y - AHEAD - 12 - Math.cos(launching) * (12 + i * 9), i === 6 ? 7 : 4);
      // La boule suivante attend, posée devant le bouclier.
      if (this.balls.length === 0 && this.time > READY_TIME) stage.item(this.decors.lava_ball, Math.round(x), Math.round(y - AHEAD - 6 + Math.sin(time * 9)), { cell: Math.floor(time * 6) % 6 });
    }
    stage.creature({ species, variant, x, y: y + 14, z: isParty ? Math.abs(Math.sin(time * 7)) * 9 : 0, state: isParty ? 'happy' : isMoving ? 'walk' : 'idle', facing: isParty ? FACING.down : FACING.up, time: time * 1.4 });
  }
}
