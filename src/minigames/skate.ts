import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { decorOf, drawFinale, drawSignal, FINALE, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { holeAt, paintBreak, shatter, type Break } from './iceBreak';
import { outOf, paintRink, type Rink } from './skateScene';
import { FACING, type Prop } from './stage';

const LAST = 55;
/** Par palier : baies présentes à la fois, durée d'une trace, patineurs qui la coupent, et si la glace cède dans les boucles. */
const TIERS = [
  { berries: 7, trail: 3.6, skaters: 0, breaks: false, slides: false },
  { berries: 8, trail: 3.3, skaters: 2, breaks: false, slides: true },
  { berries: 8, trail: 3.2, skaters: 2, breaks: true, slides: true },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 165], ['silver', 85], ['bronze', 25]],
  [['gold', 110], ['silver', 58], ['bronze', 18]],
  [['gold', 85], ['silver', 45], ['bronze', 15]],
];
/** Allure au plus, et distance du doigt pour l'atteindre. */
const [SPEED, FULL] = [178, 36];
const OVER_FINGER = 36;
const SOAKED = 1.4;
const HOLE_TIME = 6;
/** Au bouquet final : des grappes de plus, pleines d'étoiles. */
const RUSH = { berries: 14, stars: 0.6 } as const;
const PARTY_TIME = 2.6;
/** Une boucle plus petite n'entoure rien. */
const SMALLEST = 240;
const CRUMBS = ['#ffffff', '#d4f0fd', '#94cff2'] as const;
const DECORS = ['skate_berry', 'skate_sign', 'pine', 'frost_lantern', 'frost_feast', 'frost_cocoa', 'frost_skis', 'frost_swan', 'frost_shards', 'alp_mound', 'snowy_bush', 'snowy_rock_small', 'snowy_rock_big', 'alp_pal'] as const;
type DecorId = (typeof DECORS)[number];

interface Berry extends Point {
  /** Rouge ou bleue : 1 ; l'étoile : 3. */
  cell: 0 | 1 | 2;
  vx: number;
  vy: number;
  age: number;
}
interface Mark extends Point {
  at: number;
  /** Rien ne la relie à la précédente : il vient de sortir de l'eau, ou on l'a coupée. */
  isCut: boolean;
}
interface Loop {
  points: Point[];
  age: number;
  isRich: boolean;
}
interface Hole {
  shape: Path2D;
  broken: Break;
  points: Point[];
  age: number;
  middle: Point;
}
interface Skater extends Point {
  species: SpeciesDef | undefined;
  way: number;
  turn: number;
}

/** Il patine derrière la souris ou le doigt ; sa trace qui se referme libère les baies prises dans la glace. */
export class LakeSkate implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  private time = 0;
  private goal!: Point;
  private spot!: Point;
  private vx = 0;
  private vy = 0;
  private facing: number = FACING.down;
  private trail: Mark[] = [];
  private loops: Loop[] = [];
  private holes: Hole[] = [];
  private readonly berries: Berry[] = [];
  private readonly skaters: Skater[] = [];
  private soaked = 0;
  private safe = 0;
  private points = 0;
  private freed = 0;
  private best = 0;
  private endedAt: number | null = null;
  private steering: -1 | 0 | 1 = 0;
  private rink!: Rink;
  private size = '';
  private ground: HTMLCanvasElement | null = null;
  private props: Prop[] = [];
  /** Là où la glace a déjà cédé, au milieu du chemin. */
  private wells: Point[] = [];
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly decors: Record<DecorId, ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = TIERS[tierOf(difficulty)];
    this.scale = MEDAL_AT[tierOf(difficulty)]!;
    this.effects = new Effects(stage, { gravity: 240, lift: 50, life: [0.3, 0.7], last: 1.1, above: 26, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as LakeSkate['decors'];
    this.lay();
    for (let i = 0; i < this.tier.skaters; i++) {
      const species = content.species.get(MINIGAME_INFO.skate.cast![i % 2]!);
      this.skaters.push({ species, x: this.rink.x + (i ? 1 : -1) * this.rink.rx * 0.6, y: this.rink.y - this.rink.ry * 0.5, way: i ? 2.4 : 0.6, turn: 0 });
    }
  }

  get hint(): string {
    if (this.endedAt !== null) return 'La piste ferme !';
    if (this.soaked > 0) return 'Plouf ! Il remonte sur la glace…';
    if (this.isRush) return 'Des étoiles plein la glace : entourez-les !';
    if (this.freed === 0) return 'Tournez autour d’une baie et recoupez votre trace';
    return this.best < 3 ? 'Plusieurs baies dans une boucle valent bien plus !' : 'Belle boucle ! Visez les baies groupées';
  }

  get award(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.points);
    return `${plural(this.points, 'point')} · ${Math.max(0, Math.ceil(Math.min(LAST, this.left)))} s\n${goal ? goal.replace('points ', '') : 'Médaille d’or !'}`;
  }

  private get left(): number {
    return LAST + READY_TIME - this.time;
  }
  private get isRush(): boolean {
    return this.endedAt === null && this.left < FINALE;
  }

  // ── La patinoire ───────────────────────────────────────────────────────────

  private lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    const [top, bottom] = [height > 420 ? 104 : 88, height - 26];
    this.rink = { width: Math.ceil(width) + 1, height: Math.ceil(height) + 1, x: width / 2, y: (top + bottom) / 2, rx: Math.min(width / 2 - 14, 250), ry: (bottom - top) / 2 };
    this.ground = null;
    const { x, y, rx, ry } = this.rink;
    this.wells = rx < 150 ? [{ x: x + rx * 0.5, y: y - ry * 0.06 }] : [{ x: x + rx * 0.5, y: y - ry * 0.2 }, { x: x - rx * 0.48, y: y + ry * 0.3 }];
    this.props = this.scatter();
    // La fenêtre a changé : tout le monde se replace.
    this.spot = { x, y: y + ry * 0.35 };
    this.goal = { ...this.spot };
    this.trail = [];
    this.berries.length = 0;
    this.skaters.forEach((skater, i) => Object.assign(skater, { x: x + (i ? 1 : -1) * rx * 0.6, y: y - ry * 0.5 }));
    for (let i = 0; i < 12 && this.berries.length < this.tier.berries; i++) this.sow();
  }

  private scatter(): Prop[] {
    const { decors, rink: { width, height, x, y, rx, ry } } = this;
    const prop = (id: DecorId, px: number, py: number): Prop => ({ def: decors[id], x: Math.round(px), y: Math.round(py) });
    const list: Prop[] = [];
    const top = y - ry;
    for (let i = -1; i * 48 < width + 40; i++) list.push(prop('pine', i * 48 + ((i * 17) % 13), top - 34 + ((i * 29) % 11)));
    list.push(prop('frost_lantern', x - rx * 0.62, top + 2), prop('frost_lantern', x + rx * 0.62, top + 2), prop('skate_sign', x + Math.min(66, rx * 0.4), top - 6), prop('frost_cocoa', x - Math.min(60, rx * 0.36), top - 4));
    // Sur les côtés, la forêt se referme.
    for (const side of [-1, 1]) for (let px = rx + 34, row = 0; x - px > -40; px += 48, row++) for (let py = top + 34 + (row % 2) * 26; py < height + 70; py += 64) list.push(prop((row * 3 + Math.round(py)) % 6 === 0 ? 'snowy_rock_big' : 'pine', x + side * (px + ((py * 7) % 17)), py));
    if (rx > 150) list.push(prop('frost_feast', x, top - 2), prop('alp_pal', x - rx - 8, y + ry * 0.82), prop('frost_skis', x + rx * 1.02, y + ry * 0.9));
    else list.push(prop('alp_mound', 10, height - 2), prop('snowy_bush', width - 10, height - 4));
    return list.sort((a, b) => a.y - b.y);
  }

  /** Une petite grappe de baies, loin de lui et des trous. */
  private sow(): void {
    const { rink, tier, berries } = this;
    const many = pick(this.isRush ? [3, 4] : [1, 2, 2, 3, 3, 4])!;
    for (let tries = 0; tries < 40; tries++) {
      const at = { x: rink.x + randomBetween(-0.7, 0.7) * rink.rx, y: rink.y + randomBetween(-0.62, 0.72) * rink.ry };
      if (Math.max(Math.abs(at.x - rink.x) - rink.rx, Math.abs(at.y - rink.y) - rink.ry) > -48 || outOf(rink, at.x, at.y) > 0.78) continue;
      if (Math.hypot(at.x - this.spot?.x, at.y - this.spot?.y) < 56 || berries.some((one) => Math.hypot(one.x - at.x, one.y - at.y) < 62) || !this.isFree(at, 58)) continue;
      const way = Math.random() * Math.PI * 2;
      const [vx, vy] = tier.slides && chance(0.4) ? [Math.cos(way) * 13, Math.sin(way) * 13] : [0, 0];
      for (let i = 0; i < many; i++) {
        const angle = (i / many) * Math.PI * 2 + way;
        const far = many === 1 ? 0 : 15 + many * 2.4;
        const place = { x: at.x + Math.cos(angle) * far, y: at.y + Math.sin(angle) * far * 0.8 };
        if (outOf(rink, place.x, place.y) < 0.9) berries.push({ ...place, cell: chance(this.isRush ? RUSH.stars : many > 2 ? 0.1 : 0.05) ? 2 : i % 2 ? 1 : 0, vx, vy, age: -i * 0.08 });
      }
      return;
    }
  }

  /** Au bouquet final, les baies déjà prises dans la glace se changent en étoiles, l'une ou l'autre. */
  private shine(): void {
    this.hasShone = true;
    for (const berry of this.berries) {
      if (berry.cell === 2 || !chance(RUSH.stars)) continue;
      berry.cell = 2;
      this.effects.burst(['#ffe873', '#fffdf5', '#f9d264'], { x: berry.x, y: berry.y - 10 }, 10, 110);
    }
    this.setup.play('hatch', 1.3, 0.5);
  }

  private isFree(at: Point, margin: number): boolean {
    return outOf(this.rink, at.x, at.y) < 0.94 && this.isFirm(at, margin);
  }
  /** Ni trou d'eau ni glace rompue. */
  private isFirm({ x, y }: Point, margin: number): boolean {
    return !this.wells.some((well) => Math.hypot(well.x - x, (well.y - y) * 1.4) < margin) && !this.holes.some(({ points }) => isInside(points, { x, y }));
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
  }
  move({ x, y }: Point, isTouch = false): void {
    this.steering = 0;
    this.goal = { x, y: y - (isTouch ? OVER_FINGER : 0) };
  }
  /** Au clavier, il file tout droit et les flèches le font tourner. */
  steer(direction: -1 | 0 | 1): void {
    this.steering = direction;
    this.isKeyed = true;
  }
  private isKeyed = false;
  private hasShone = false;

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    for (const loop of this.loops) loop.age += dt;
    this.loops = this.loops.filter(({ age }) => age < 0.7);
    for (const hole of this.holes) hole.age += dt;
    this.holes = this.holes.filter(({ age }) => age < HOLE_TIME);
    this.trail = this.trail.filter(({ at }) => this.time - at < this.tier.trail);
    this.safe = Math.max(0, this.safe - dt);
    if (this.time < READY_TIME) return;
    for (const skater of this.skaters) this.moveSkater(skater, dt);
    this.moveBerries(dt);
    if (this.soaked > 0) this.climbOut(dt);
    else this.skate(dt);
    if (this.endedAt !== null) {
      if (chance(dt * 6)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    if (this.isRush && !this.hasShone) this.shine();
    if (this.berries.length < (this.isRush ? RUSH.berries : this.tier.berries) - 1) this.sow();
    if (this.time - READY_TIME < LAST) return;
    this.endedAt = this.time;
    this.setup.play(judge(this.scale, this.points).medal ? 'fanfare' : 'pet', 1, 0.8);
  }

  private skate(dt: number): void {
    const { spot, goal, rink } = this;
    if (this.steering !== 0) {
      const way = Math.atan2(this.vy, this.vx) + this.steering * dt * 3.6;
      this.goal = { x: spot.x + Math.cos(way) * FULL * 2, y: spot.y + Math.sin(way) * FULL * 2 };
    } else if (this.isKeyed && Math.hypot(this.vx, this.vy) > 20) {
      const way = Math.atan2(this.vy, this.vx);
      this.goal = { x: spot.x + Math.cos(way) * FULL * 2, y: spot.y + Math.sin(way) * FULL * 2 };
    }
    const [dx, dy] = [goal.x - spot.x, goal.y - spot.y];
    const far = Math.hypot(dx, dy);
    const pace = this.endedAt === null ? SPEED * Math.min(1, far / FULL) : 0;
    // La glace retient peu : il dérape un rien dans les virages.
    const grip = 5.2;
    this.vx = damp(this.vx, far > 1 ? (dx / far) * pace : 0, grip, dt);
    this.vy = damp(this.vy, far > 1 ? (dy / far) * pace : 0, grip, dt);
    const speed = Math.hypot(this.vx, this.vy);
    let [x, y] = [spot.x + this.vx * dt, spot.y + this.vy * dt];
    // La berge le ramène doucement.
    const beyond = (): number => Math.max(outOf(rink, x, y), outOf(rink, x, y - 11));
    if (beyond() > 0.95) {
      [x, y] = [lerp(x, rink.x, 0.02), lerp(y, rink.y, 0.02)];
      while (beyond() > 0.952) [x, y] = [lerp(x, rink.x, 0.01), lerp(y, rink.y, 0.01)];
    }
    this.spot = { x, y };
    if (speed > 14) this.facing = (Math.round(Math.atan2(this.vx, this.vy) / (Math.PI / 4)) + 8) % 8;
    if (speed > 90 && chance(dt * 24)) this.effects.add({ color: pick(CRUMBS)!, x, y, vx: -this.vx * 0.2 + randomBetween(-20, 20), vy: -randomBetween(20, 60), life: 0.35 });
    if (this.endedAt !== null) return;
    if (this.safe <= 0 && !this.isFirm(this.spot, 21)) return this.sink();
    const last = this.trail.at(-1);
    if (last && Math.hypot(last.x - x, last.y - y) < 5) return;
    this.trail.push({ x, y, at: this.time, isCut: !last || Math.hypot(last.x - x, last.y - y) > 30 });
    this.close();
  }

  /** La trace vient-elle de se recouper ? */
  private close(): void {
    const { trail } = this;
    const end = trail.length - 1;
    const [a, b] = [trail[end - 1], trail[end]];
    if (!a || !b || b.isCut) return;
    for (let i = end - 3; i > 0; i--) {
      if (trail[i + 1]!.isCut) return;
      const [c, d] = [trail[i - 1]!, trail[i]!];
      if (d.isCut) continue;
      // Passer tout près suffit : on ne vise pas au pixel.
      const at = crossing(a, b, c, d) ?? (end - i > 12 && Math.hypot(b.x - d.x, b.y - d.y) < 9 ? { x: d.x, y: d.y } : null);
      if (!at) continue;
      const points = [at, ...trail.slice(i, end).map(({ x, y }) => ({ x, y }))];
      if (areaOf(points) < SMALLEST) return;
      this.trail = [{ ...at, at: this.time, isCut: true }, { ...b, isCut: false }];
      this.harvest(points);
      return;
    }
  }

  private harvest(points: Point[]): void {
    const inside = this.berries.filter((berry) => berry.age > 0 && isInside(points, { x: berry.x, y: berry.y - 6 }));
    const middle = { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length };
    this.loops.push({ points, age: 0, isRich: inside.length > 1 });
    if (this.tier.breaks) this.breakIce(points, middle);
    if (inside.length === 0) return this.setup.play('pet', 1.1, 0.4);
    for (const berry of inside) {
      this.berries.splice(this.berries.indexOf(berry), 1);
      this.effects.burst(['#ffffff', '#c4e6fb', '#6ca6e0', ['#e3564a', '#4279c4', '#f9d264'][berry.cell]!], { x: berry.x, y: berry.y - 10 }, 16, 150);
    }
    const count = inside.length;
    const worth = inside.reduce((sum, { cell }) => sum + (cell === 2 ? 3 : 1), 0);
    // Chacune vaut autant que la boucle en compte, jusqu'à quatre.
    const won = worth * Math.min(4, count);
    this.points += won;
    this.freed += count;
    this.best = Math.max(this.best, count);
    this.effects.say(count > 1 ? `${count} d’un coup ! +${won}` : `+${won}`, count > 2 ? '#ffe873' : '#fffdf5', count > 1 ? 28 : 24, middle);
    this.setup.play('pickup', Math.min(2, 1 + count * 0.18), 0.9);
  }

  /** En difficile, le rond de glace découpé sombre pour un moment. */
  private breakIce(points: Point[], middle: Point): void {
    const seed = Math.floor(this.time * 60);
    const shrunk = shatter(points.map(({ x, y }) => ({ x: lerp(x, middle.x, 0.14), y: lerp(y, middle.y, 0.14) })), seed);
    this.holes.push({ points: shrunk, shape: rows(shrunk), broken: paintBreak(shrunk, seed, 0.6), age: 0, middle });
    this.safe = Math.max(this.safe, 0.45);
  }

  private sink(): void {
    this.soaked = SOAKED;
    this.trail = [];
    this.effects.burst(['#ffffff', '#6ca6e0', '#3f8fd8'], this.spot, 30, 190);
    this.effects.say('Plouf !', '#ffd0c4', 28, this.spot);
    this.setup.play('drop', 0.7, 0.9);
  }

  private climbOut(dt: number): void {
    this.soaked -= dt;
    if (this.soaked > 0) return;
    this.soaked = 0;
    this.safe = 1.1;
    [this.vx, this.vy] = [0, 0];
    // Il ressort du côté du large, sur de la bonne glace.
    const { rink, spot } = this;
    for (let far = 24; far < 200; far += 8) for (let i = 0; i < 12; i++) {
      const at = { x: spot.x + Math.cos(i * 0.52) * far, y: spot.y + Math.sin(i * 0.52) * far };
      if (outOf(rink, at.x, at.y) < 0.9 && this.isFree(at, 30)) return void (this.spot = at);
    }
  }

  private moveSkater(skater: Skater, dt: number): void {
    const { rink } = this;
    skater.turn = damp(skater.turn, Math.sin(this.time * 0.9 + skater.way) * 1.1, 2, dt);
    skater.way += skater.turn * dt;
    const next = { x: skater.x + Math.cos(skater.way) * 76 * dt, y: skater.y + Math.sin(skater.way) * 76 * dt };
    if (outOf(rink, next.x, next.y) > 0.86 || !this.isFree(next, 34)) skater.way += dt * 5;
    if (outOf(rink, next.x, next.y) < 0.95) Object.assign(skater, next);
    // Il passe sur la trace : elle s'efface jusque-là.
    let cut = this.trail.length - 1;
    while (cut >= 0 && !(this.time - this.trail[cut]!.at > 0.25 && Math.hypot(this.trail[cut]!.x - skater.x, (this.trail[cut]!.y - skater.y) * 1.3) < 11)) cut--;
    if (cut < 0) return;
    this.trail = this.trail.slice(cut + 1);
    if (this.trail[0]) this.trail[0].isCut = true;
    this.effects.burst(CRUMBS, skater, 10, 90);
    this.setup.play('drop', 1.7, 0.3);
  }

  private moveBerries(dt: number): void {
    for (const berry of this.berries) {
      berry.age += dt;
      if (berry.vx === 0 && berry.vy === 0) continue;
      const [x, y] = [berry.x + berry.vx * dt, berry.y + berry.vy * dt];
      if (outOf(this.rink, x, y) > 0.88 || !this.isFree({ x, y }, 32)) [berry.vx, berry.vy] = [-berry.vx, -berry.vy];
      else [berry.x, berry.y] = [x, y];
    }
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, goal } = judge(this.scale, this.points);
    this.outcome = { medal, berries: Math.round(this.freed / 3), summary: `${nickname} a libéré ${plural(this.freed, 'baie')}, dont ${this.best} d’un coup : ${plural(this.points, 'point')}.${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    this.drawGround();
    for (const hole of this.holes) this.drawHole(hole);
    this.drawTrail();
    for (const loop of this.loops) this.drawLoop(loop);
    const things: { y: number; draw: () => void }[] = [
      ...this.berries.filter(({ age }) => age > 0).map((berry) => ({ y: berry.y, draw: () => this.drawBerry(berry) })),
      ...this.skaters.map((skater) => ({ y: skater.y, draw: () => this.drawSkater(skater) })),
      { y: this.spot.y, draw: () => this.drawHero() },
    ];
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    this.drawFlakes();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, this.time, stage.height * 0.42);
    if (this.isRush) drawFinale(stage, this.left, 'Place aux étoiles !', stage.height * 0.28);
    if (this.endedAt !== null) stage.text('Terminé !', stage.width / 2, stage.height * 0.34, { size: 36, color: '#ffe873' });
  }

  private drawGround(): void {
    const { stage } = this.setup;
    this.ground ??= paintRink(this.rink);
    const { ground, props, wells } = this;
    stage.still(`skate ${this.size}`, (still) => {
      still.slice(ground, { x: 0, y: 0, width: ground.width, height: ground.height }, 0, 0);
      wells.forEach((well, i) => {
        const { image, x, y } = paintBreak(holeAt(well, 23, 16, 5 + i * 7), 5 + i * 7);
        still.slice(image, { x: 0, y: 0, width: image.width, height: image.height }, x, y);
      });
      still.dress(props);
    });
    for (const well of wells) this.drawRipples(well);
  }

  /** L'eau clapote : quelques traits clairs qui vont et viennent. */
  private drawRipples({ x, y }: Point, strength = 60): void {
    for (let i = 0; i < 3; i++) this.setup.stage.fill(`rgb(150 205 240 / ${strength}%)`, { x: Math.round(x - 9 + i * 5 + Math.sin(this.time * 1.8 + i * 2) * 3), y: Math.round(y - 1 + i * 4), width: 7 - i * 2, height: 1 });
  }

  /** Le sillon : blanc et net près de lui, puis il se referme. */
  private drawTrail(): void {
    const { stage } = this.setup;
    const { trail, time, tier } = this;
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < trail.length; i++) {
      const [from, to] = [trail[i - 1]!, trail[i]!];
      if (to.isCut) continue;
      const left = 1 - (time - to.at) / tier.trail;
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2);
      for (let k = 0; k < steps; k++) {
        const [x, y] = [lerp(from.x, to.x, k / steps), lerp(from.y, to.y, k / steps)];
        if (pass === 0) stage.speck('#3f86cc', x, y + 1, left > 0.35 ? 5 : 3);
        else if (left > 0.12) stage.speck(left > 0.3 ? '#ffffff' : '#d4f0fd', x, y, left > 0.35 ? 3 : 1);
      }
    }
  }

  private drawLoop({ points, age, isRich }: Loop): void {
    const { stage } = this.setup;
    const fade = 1 - age / 0.7;
    stage.fill(isRich ? `rgb(255 232 115 / ${Math.round(fade * 60)}%)` : `rgb(255 255 255 / ${Math.round(fade * 55)}%)`, rows(points));
    for (const { x, y } of points) stage.speck(isRich ? '#ffe873' : '#ffffff', x, y - age * 12, fade > 0.5 ? 4 : 2);
  }

  private drawHole({ shape, broken, age, middle }: Hole): void {
    const { stage } = this.setup;
    if (age < 0.35) {
      stage.fill(`rgb(47 94 160 / ${Math.round(age * 200)}%)`, shape);
      return;
    }
    const { image, x, y } = broken;
    stage.slice(image, { x: 0, y: 0, width: image.width, height: image.height }, x, y);
    // L'eau regèle peu à peu avant que le trou ne disparaisse.
    const freeze = clamp(1.4 - (HOLE_TIME - age), 0, 1);
    if (freeze > 0) stage.fill(`rgb(148 207 242 / ${Math.round(freeze * 90)}%)`, shape);
    this.drawRipples(middle, Math.round((1 - freeze) * 60));
  }

  private drawBerry({ x, y, cell, age }: Berry): void {
    const { stage } = this.setup;
    const pop = age < 0.25 ? Math.sin((age / 0.25) * Math.PI) * 7 : 0;
    stage.shadow(x, y - 1, 11);
    stage.item(this.decors.skate_berry, x, y + 7 - pop, { cell });
    if (cell === 2 && Math.sin(this.time * 5 + x) > 0.6) stage.speck('#fffbe0', x + 8, y - 18, 3);
  }

  private drawSkater({ x, y, species, way }: Skater): void {
    const { stage } = this.setup;
    if (!species) return;
    stage.shadow(x, y - 1, 11);
    stage.creature({ species, variant: false, x, y, state: 'walk', facing: (Math.round(Math.atan2(Math.cos(way), Math.sin(way)) / (Math.PI / 4)) + 8) % 8, time: this.time * 0.8 });
  }

  private drawHero(): void {
    const { stage, wild } = this.setup;
    const { spot: { x, y }, soaked, safe, vx } = this;
    const { species, record: { variant } } = wild;
    const isParty = this.endedAt !== null;
    if (soaked > 0) {
      // Seule sa tête dépasse.
      const bob = Math.round(Math.sin(this.time * 7) * 2);
      stage.creature({ species, variant, x, y: y + 12 + bob, state: 'idle', facing: FACING.down, time: this.time, clip: { x: x - 40, y: y - 80, width: 80, height: 82 } });
      stage.fill('rgb(196 230 251 / 90%)', { x: Math.round(x - 14), y: Math.round(y + 2), width: 28, height: 2 });
      return;
    }
    if (safe > 0 && !this.tier.breaks && Math.sin(this.time * 32) > 0.5) return;
    stage.shadow(x, y - 1, 13);
    const speed = Math.hypot(this.vx, this.vy);
    const glide = Math.sin(this.time * 6) * Math.min(1, speed / 120);
    stage.creature({ species, variant, x: x + Math.round(glide * 2), y, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 8 : 0, state: isParty ? 'happy' : 'idle', facing: isParty ? Math.floor(this.time * 9) % 8 : this.facing, time: this.time, angle: isParty ? 0 : (-vx / SPEED) * 0.14 });
  }

  private drawFlakes(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    for (let i = 0; i < 36; i++) {
      const x = (((i * 97 + this.time * (7 + (i % 5) * 3) + Math.sin(this.time + i) * 6) % (width + 20)) + width + 20) % (width + 20);
      stage.speck('#ffffff', x - 10, (i * 61 + this.time * (20 + (i % 5) * 9)) % (height + 10), i % 3 ? 1 : 2);
    }
  }
}

// ── Géométrie des boucles ────────────────────────────────────────────────────

/** Là où deux bouts de trace se croisent. */
function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const cross = rx * sy - ry * sx;
  if (Math.abs(cross) < 1e-6) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / cross;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}

function areaOf(points: readonly Point[]): number {
  return Math.abs(points.reduce((sum, { x, y }, i) => sum + x * points[(i + 1) % points.length]!.y - points[(i + 1) % points.length]!.x * y, 0)) / 2;
}

/** Bords franchis par une ligne horizontale, de gauche à droite. */
function edges(points: readonly Point[], y: number): number[] {
  const found: number[] = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]!;
    if (a.y > y !== b.y > y) found.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  });
  return found.sort((a, b) => a - b);
}

const isInside = (points: readonly Point[], { x, y }: Point): boolean => edges(points, y).filter((edge) => edge < x).length % 2 === 1;

/** L'intérieur d'une boucle, ligne par ligne : ses bords restent en pixels. */
function rows(points: readonly Point[]): Path2D {
  const path = new Path2D();
  const [top, bottom] = [Math.floor(Math.min(...points.map(({ y }) => y))), Math.ceil(Math.max(...points.map(({ y }) => y)))];
  for (let y = top; y < bottom; y += 1) {
    const found = edges(points, y + 0.5);
    for (let i = 0; i + 1 < found.length; i += 2) path.rect(Math.round(found[i]!), y, Math.round(found[i + 1]!) - Math.round(found[i]!), 1);
  }
  return path;
}
