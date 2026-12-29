import { chance, clamp, damp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { CapsuleKind, Point, Rect } from '../../core/types';
import type { MinigameSetup, Outcome } from '../minigame';
import type { Stage } from '../stage';
import { drawControls, FRAME, paintClaw, paintTrap } from './clawArt';
import { PLUSHES } from './info';
import { GOLD, Stand, TOP } from './stand';

const SPEED = 190;
/** Longueur du câble qui compte pour le balancement. */
const CABLE = 46;
/** Au plus, ce qu'elle attend au-dessus de la trappe avant de lâcher : le temps de ne plus se balancer. */
const POISE = 1.6;
const TIMES = { close: 0.24, up: 0.6, carry: 0.6, open: 0.3 } as const;
/** Descente : vive, puis lente à l'approche du tas. */
const [FAST, SLOW] = [210, 74];
const NEAR = 34;
/** Écart avec la prise idéale : bien tenu, puis à peine tenu. */
const FIRM = 9;
const GRAZE = 20;
/** Le milieu d'un lot bien pris est à cette hauteur au-dessus du bout des griffes. */
const HOLD = 13;
/** Au fond, elle se referme seule, et mollement. */
const LIMP = 10;
/** Chance qu'un lot à peine tenu tombe en route. */
const SLIP = 0.7;
const GRAVITY = 900;
const STEP = 1 / 120;
/** Trappe : son bord droit, et sa hauteur. */
const [WALL, RIM] = [64, 54];
/** Au plus, ce qu'un recalage déplace un lot en un pas, et l'élan qu'il peut lui donner : il se dégage, il ne bondit pas. */
const NUDGE = 1.6;
const FLING = 70;
/** Temps laissé au tas pour s'écrouler avant la suite. */
const SETTLE = 0.8;
/** Couleurs des capsules ordinaires ; la dorée est la dernière. */
const [COLORS, GILT] = [4, 4];

type Kind = 'plush' | Extract<CapsuleKind, 'small' | 'golden'>;
/** Rayon, et ce qui reste de marge pour bien prendre chaque lot. */
const LOTS: Record<Kind, { radius: number; ease: number }> = { small: { radius: 14, ease: 1 }, plush: { radius: 17, ease: 0.85 }, golden: { radius: 14, ease: 0.7 } };

/** Un lot, placé depuis le bas à gauche de la vitre : `y` est négatif. */
interface Lot extends Point {
  kind: Kind;
  species: string;
  cell: number;
  vx: number;
  vy: number;
  angle: number;
}

type Phase = 'aim' | 'down' | keyof typeof TIMES | 'wait';

/** La machine de Krabboss : on vise, la pince descend, et on la referme soi-même. Quelques coups pour sortir plusieurs lots. */
export class PlushClaw extends Stand {
  private lots: Lot[] = [];
  private tries: number;
  private x: number;
  private target: number;
  /** Hauteur du bout des griffes, depuis le fond. */
  private reach = 0;
  private speed = 0;
  private swing = 0;
  private swingSpeed = 0;
  private phase: Phase = 'aim';
  private age = 0;
  private from = 0;
  private isPressed = false;
  /** L'ordre de descendre attend que la pince soit arrivée. */
  private isOrdered = false;
  private held: Lot | null = null;
  private slipsAt = Infinity;
  /** Lots sortis, et depuis quand le dernier est tombé. */
  private readonly won: Lot[] = [];
  private cheer = 0;
  private debt = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'claw');
    this.tries = this.rules.tries;
    this.x = this.target = 0;
  }

  /** Le tas se fait à la première image, une fois la scène à sa taille. */
  private set(): void {
    if (this.lots.length > 0 || this.age > 0) return;
    this.fill();
    this.x = this.target = this.stage.width / 2;
    this.reach = this.high;
  }

  private get rules() {
    return this.setup.content.fair.claw;
  }

  protected get advice(): string {
    if (this.cheer > 0) return this.isFull ? 'Le tiroir est plein !' : 'Un lot ! Et on continue…';
    if (this.phase === 'aim') return Math.abs(this.swing) > 0.12 ? 'Elle se balance : attendez un peu…' : 'Placez la pince, puis relâchez';
    if (this.phase === 'down') return 'Touchez pour refermer la pince !';
    return this.held ? 'Tiens bon, tiens bon…' : '';
  }

  override get score(): string {
    return `${plural(this.tries, 'coup')}\n${this.won.length} / ${this.rules.prizes} lots`;
  }

  /** Le tiroir ne contient que quelques lots. */
  private get isFull(): boolean {
    return this.won.length >= this.rules.prizes;
  }

  // ── Lots ───────────────────────────────────────────────────────────────────

  /** Des capsules, rarement une peluche, et très rarement une capsule dorée, tout au fond. */
  private fill(): void {
    const { items, plush, golden } = this.rules;
    const kinds: Kind[] = Array.from({ length: items }, () => 'small');
    if (chance(plush)) kinds[Math.floor(Math.random() * items)] = 'plush';
    if (chance(golden)) kinds[0] = 'golden';
    const missing = PLUSHES.filter((id) => this.setup.missing?.includes(id));
    kinds.forEach((kind, i) => {
      const species = pick(missing.length > 0 && chance(0.75) ? missing : PLUSHES)!;
      this.lots.push({ kind, species, cell: kind === 'golden' ? GILT : i % COLORS, x: randomBetween(WALL + 20, this.glass.width - 20), y: -20 - i * 30, vx: 0, vy: 0, angle: randomBetween(-0.6, 0.6) });
    });
    for (let i = 0; i < 480; i++) this.settle(true);
  }

  /** La vitrine. */
  private get glass(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 32, 270);
    const low = height - 72;
    const top = Math.max(TOP + 20, low - 330);
    return { x: Math.round((width - size) / 2), y: top, width: size, height: low - top };
  }

  private get floor(): number {
    return this.glass.y + this.glass.height - 8;
  }

  /** Bout des griffes quand la pince est en haut. */
  private get high(): number {
    return this.glass.y + 64 - this.floor;
  }

  /** Les lots roulent et s'écroulent comme des balles un peu lourdes. */
  private settle(isSetup = false): void {
    const { lots, glass } = this;
    const right = glass.width - 4;
    const before = lots.map(({ x, y }) => ({ x, y }));
    const speeds = lots.map(({ vx }) => vx);
    for (const lot of lots) {
      lot.vy += GRAVITY * STEP;
      lot.x += lot.vx * STEP;
      lot.y += lot.vy * STEP;
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < lots.length; i++)
        for (let j = i + 1; j < lots.length; j++) {
          const [a, b] = [lots[i]!, lots[j]!];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const gap = Math.hypot(dx, dy) || 0.01;
          const push = (LOTS[a.kind].radius + LOTS[b.kind].radius - gap) / 2;
          if (push <= 0) continue;
          a.x -= (dx / gap) * push;
          a.y -= (dy / gap) * push;
          b.x += (dx / gap) * push;
          b.y += (dy / gap) * push;
        }
      for (const lot of lots) {
        const { radius } = LOTS[lot.kind];
        if (this.phase === 'down') this.shove(lot, radius);
        // La cloison de la trappe, arrondie en haut : un lot posé sur son bord bascule du côté où il penche.
        if (isSetup) lot.x = Math.max(lot.x, WALL + radius);
        else {
          const from = before[lots.indexOf(lot)]!;
          const side = (from.y > -RIM ? from.x : lot.x) < WALL - 3 ? -1 : 1;
          const [dx, dy] = [from.y > -RIM ? Math.max(0.1, (lot.x - WALL + 3) * side) * side : lot.x - WALL + 3, Math.min(0, lot.y + RIM)];
          const gap = Math.hypot(dx, dy) || 0.01;
          if (gap < radius) {
            lot.x += (dx / gap || 0.1) * (radius - gap);
            lot.y += (dy / gap) * (radius - gap);
          }
        }
        lot.x = clamp(lot.x, (isSetup ? WALL : 4) + radius, right - radius);
        lot.y = Math.min(lot.y, -radius);
      }
    }
    lots.forEach((lot, i) => {
      const { x, y } = before[i]!;
      if (!isSetup) {
        // Coincé dans un autre lot ou contre un bord, il s'en écarte peu à peu.
        const limit = Math.hypot(lot.vx, lot.vy) * STEP + NUDGE;
        const moved = Math.hypot(lot.x - x, lot.y - y);
        if (moved > limit) [lot.x, lot.y] = [lerp(x, lot.x, limit / moved), lerp(y, lot.y, limit / moved)];
      }
      const isResting = lot.vy > 0 && (lot.y - y) / STEP < lot.vy * 0.6;
      lot.vx = ((lot.x - x) / STEP) * (isResting ? (isSetup ? 0.99 : 0.93) : 0.998) + (isSetup && isResting ? randomBetween(-7, 7) : 0);
      lot.vy = (lot.y - y) / STEP;
      if (!isSetup) {
        // Un choc transmet l'élan, il n'en invente pas.
        const most = Math.max(FLING, Math.abs(speeds[i]!) * 1.05);
        [lot.vx, lot.vy] = [clamp(lot.vx, -most, most), Math.max(lot.vy, -FLING)];
      }
      // Sans ce seuil, un tas au repos frémirait sans fin.
      if (isResting && Math.hypot(lot.vx, lot.vy) < 9) lot.vx = lot.vy = 0;
      if (lot.vx === 0 && lot.vy === 0) [lot.x, lot.y] = [lerp(x, lot.x, 0.35), lerp(y, lot.y, 0.35)];
      lot.angle += (lot.vx * STEP) / LOTS[lot.kind].radius;
    });
  }

  /** La calotte de la pince écarte ce qui se trouve dessous. */
  private shove(lot: Lot, radius: number): void {
    const [dx, dy] = [lot.x - (this.tip - this.glass.x), lot.y - (this.reach - 41)];
    const gap = Math.hypot(dx, dy) || 0.01;
    const push = radius + 11 - gap;
    if (push <= 0) return;
    lot.x += (dx / gap || 0.1) * push;
    lot.y += (dy / gap) * push;
  }

  // ── Pince ──────────────────────────────────────────────────────────────────

  private aimAt({ x }: Point): void {
    this.target = clamp(x, this.glass.x + 26, this.glass.x + this.glass.width - 18);
  }

  press(point: Point): void {
    if (this.phase === 'down') return this.close();
    if (this.phase !== 'aim') return;
    this.isPressed = true;
    this.aimAt(point);
  }

  move(point: Point): void {
    if (this.phase === 'aim' && !this.isOrdered) this.aimAt(point);
  }

  release(): void {
    if (this.isOn && this.phase === 'aim' && this.isPressed) this.isOrdered = true;
    this.isPressed = false;
  }

  steer(direction: -1 | 0 | 1): void {
    this.target = direction === 0 ? this.x : direction < 0 ? this.glass.x + 26 : this.glass.x + this.glass.width - 18;
  }

  /** Espace : elle descend là où elle est, puis se referme. */
  strike(): void {
    if (this.phase === 'down') return this.close();
    if (!this.isOn || this.phase !== 'aim') return;
    this.target = this.x;
    this.isOrdered = true;
  }

  private get tip(): number {
    return this.x + Math.sin(this.swing) * CABLE;
  }

  protected tick(dt: number, isOn: boolean): void {
    this.set();
    this.age += dt;
    this.cheer = Math.max(0, this.cheer - dt);
    this.glide(dt);
    this.debt += dt;
    for (; this.debt >= STEP; this.debt -= STEP) this.settle();
    this.collect(isOn);
    if (this.phase === 'aim') {
      if (isOn && this.isOrdered && Math.abs(this.target - this.x) < 3) this.descend();
    } else if (this.phase === 'down') this.sink(dt);
    else if (this.phase === 'wait') {
      if (!isOn || this.age < SETTLE) return;
      if (this.isFull || this.tries === 0) this.end();
      else this.ready();
    } else {
      const t = clamp(this.age / TIMES[this.phase], 0, 1);
      if (this.phase === 'up') this.reach = lerp(this.from, this.high, t * (2 - t));
      if (this.held && (this.phase === 'up' || this.phase === 'carry') && (this.slipsAt -= dt) <= 0) this.slip();
      if (t >= 1) this.advance();
    }
  }

  /** Le chariot suit, le câble se balance derrière lui. */
  private glide(dt: number): void {
    const before = this.speed;
    const isFree = this.phase === 'aim' || this.phase === 'carry';
    const goal = this.phase === 'carry' ? this.glass.x + WALL / 2 : this.target;
    const wish = isFree ? clamp((goal - this.x) * 7, -SPEED, SPEED) : 0;
    this.speed = damp(this.speed, wish, 11, dt);
    this.x += this.speed * dt;
    this.swingSpeed += (-this.swing * 62 - ((this.speed - before) / dt) * 0.0085) * dt;
    this.swingSpeed *= Math.exp(-dt * 2.6);
    this.swing = clamp(this.swing + this.swingSpeed * dt, -0.5, 0.5);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.age = 0;
    this.from = this.reach;
  }

  private descend(): void {
    this.isOrdered = false;
    this.tries--;
    this.enter('down');
    this.play('drop', 0.9, 0.4);
  }

  private sink(dt: number): void {
    const x = this.tip - this.glass.x;
    const top = Math.min(-RIM, ...this.lots.filter((lot) => Math.abs(lot.x - x) < 30).map((lot) => lot.y));
    this.reach += (this.reach < top - NEAR ? FAST : SLOW) * dt;
    if (this.reach < 0) return;
    this.reach = 0;
    this.close(LIMP);
  }

  /** Le lot le mieux placé entre les griffes, et son écart avec la prise idéale. */
  private grab(extra = 0): { lot: Lot; miss: number } | null {
    const x = this.tip - this.glass.x;
    // L'adresse de l'ami resserre un peu la pince.
    const skill = (this.friend.record.qualities.technique - 3) * 0.6;
    const near = this.lots.map((lot) => ({ lot, miss: Math.max(0, Math.hypot(lot.x - x, lot.y - (this.reach - HOLD)) - skill) / LOTS[lot.kind].ease + extra }));
    return near.sort((a, b) => a.miss - b.miss).find(({ miss }) => miss < GRAZE) ?? null;
  }

  private close(extra = 0): void {
    const found = this.grab(extra);
    this.enter('close');
    if (!found) {
      this.play('drop', 1.4, 0.4);
      return this.effects.say('Raté !', '#ffd0c4', 18, { x: this.tip, y: this.floor + this.reach - 50 });
    }
    const { lot, miss } = found;
    const isFirm = miss < FIRM;
    this.lots.splice(this.lots.indexOf(lot), 1);
    this.held = lot;
    this.slipsAt = isFirm || !chance(SLIP) ? Infinity : randomBetween(0.45, 1.1);
    this.play('pickup', isFirm ? 1.3 : 1, 0.6);
    this.effects.say(isFirm ? 'Bien pris !' : 'De justesse…', isFirm ? '#c4f0b0' : '#ffe0a8', 18, { x: this.tip, y: this.floor + this.reach - 56 });
  }

  private advance(): void {
    if (this.phase === 'close') return this.enter('up');
    if (this.phase === 'up' && this.held) return this.enter('carry');
    if (this.phase === 'carry' && this.held) {
      const x = this.palm.x - this.glass.x;
      const { radius } = LOTS[this.held.kind];
      if (this.age < POISE && (Math.abs(this.swing) > 0.1 || x < radius + 6 || x > WALL - radius - 6)) return;
      this.let(0);
      return this.enter('open');
    }
    // Le lot lâché tombe encore, ou roule jusqu'à la trappe : on attend de savoir.
    this.enter('wait');
  }

  private ready(): void {
    this.enter('aim');
    this.isPressed = false;
    this.target = clamp(this.x, this.glass.x + 26, this.glass.x + this.glass.width - 18);
  }

  /** Lâche ce qu'elle tient, avec son élan. */
  private let(vx: number): void {
    const { x, y } = this.palm;
    const { radius } = LOTS[this.held!.kind];
    this.lots.push({ ...this.held!, x: clamp(x - this.glass.x, radius + 5, this.glass.width - radius - 5), y: y - this.floor, vx, vy: 0 });
    this.held = null;
  }

  private slip(): void {
    this.effects.say('Il a glissé !', '#ffd0c4', 18, this.grip);
    this.play('drop', 0.7, 0.7);
    this.let(this.speed * 0.5);
  }

  /** Ce qui tombe dans la trappe est gagné, même par accident. */
  private collect(isOn: boolean): void {
    const lot = this.lots.find(({ x, y }) => x < WALL - 3 && y > -34);
    if (!lot) return;
    this.lots.splice(this.lots.indexOf(lot), 1);
    if (!isOn || this.isFull) return;
    this.won.push(lot);
    this.cheer = 1.4;
    if (this.isFull && (this.phase === 'aim' || this.phase === 'down')) this.enter('wait');
    if (this.phase === 'wait') this.age = 0;
    const at = { x: this.glass.x + WALL / 2 + 10, y: this.floor - 76 };
    const isRare = lot.kind !== 'small';
    this.effects.burst(GOLD, at, isRare ? 44 : 20, isRare ? 210 : 140);
    this.effects.say({ small: 'Une capsule !', plush: 'Une peluche !', golden: 'La capsule dorée !' }[lot.kind], '#ffe873', isRare ? 24 : 20, at);
    this.play('evolve', isRare ? 1.7 : 1.4, 0.7);
    if (lot.kind === 'golden') this.achieve('master');
  }

  protected override get summary(): string {
    const { won } = this;
    if (won.length === 0) return 'Rien cette fois : elle a gardé tous ses lots.';
    if (won.some(({ kind }) => kind === 'golden')) return 'La capsule dorée ! Presque personne n’en a jamais vu.';
    const isRare = won.some(({ kind }) => kind === 'plush');
    return `Vous repartez avec ${plural(won.length, 'lot')}${isRare ? ', dont une peluche : c’est rare !' : '.'}`;
  }

  protected override get prizes(): Pick<Outcome, 'plush' | 'capsules'> {
    const plush = this.won.find(({ kind }) => kind === 'plush')?.species;
    return { ...(plush && { plush }), capsules: this.won.flatMap(({ kind }) => (kind === 'plush' ? [] : [kind])) };
  }

  /** Bout du câble, à la hauteur des griffes. */
  private get grip(): Point {
    const y = this.floor + this.reach;
    return { x: this.x + Math.sin(this.swing) * Math.min(CABLE, y - this.glass.y - 14), y };
  }

  /** Milieu de ce qu'elle tient : il penche avec elle. */
  private get palm(): Point {
    const { x, y } = this.grip;
    return { x: x + Math.sin(this.swing) * (54 - HOLD), y: y - HOLD };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    this.set();
    const { stage, glass, floor } = this;
    this.backdrop('cabinet', (still) => this.setCabinet(still));
    for (const lot of this.lots) if (lot.y > -LOTS[lot.kind].radius - 3) stage.shadow(glass.x + lot.x, floor - 1, LOTS[lot.kind].radius);
    for (const lot of [...this.lots].sort((a, b) => a.y - b.y)) this.drawLot(lot, glass.x + lot.x, floor + lot.y);
    // Le verre de la trappe passe devant ce qui y tombe.
    paintTrap(stage, glass, WALL, RIM);
    if (this.phase === 'aim' && this.isOn) {
      const { tip } = this;
      for (let y = glass.y + 86; y < floor - 14; y += 9) stage.speck(Math.abs(this.swing) < 0.06 ? '#c4f0b0' : '#8496d8', tip, y, 2);
    }
    this.drawClaw();
    // Reflets de la vitre.
    const lean = glass.height * 0.4;
    const from = glass.width * 0.62 - lean;
    stage.still('shine', (still) => {
      const shine = new Path2D();
      for (const [x, size] of [[lean, 14], [lean + glass.width * 0.1, 5]] as const) {
        shine.moveTo(x, 0);
        shine.lineTo(x + size, 0);
        shine.lineTo(x + size - lean, glass.height);
        shine.lineTo(x - lean, glass.height);
        shine.closePath();
      }
      still.fill('rgb(255 255 255 / 9%)', shine);
    }, { x: glass.x + from, y: glass.y, width: lean + glass.width * 0.1 + 5, height: glass.height });
    // Une ampoule par coup qui reste, au fronton ; au tableau, la manette et ce que le tiroir contient déjà.
    for (let i = 0; i < this.rules.tries; i++) this.prop('bulb', stage.width / 2 + (i - (this.rules.tries - 1) / 2) * 20, glass.y - 5, { cell: i < this.tries ? 0 : 1 });
    const panel = glass.y + glass.height + 26;
    drawControls(stage, { x: glass.x + WALL + 28, y: panel }, clamp(this.speed / 90, -1, 1), this.phase === 'down');
    const slot = Math.min(30, (glass.width - WALL - 92) / this.rules.prizes);
    for (let i = 0; i < this.rules.prizes; i++) this.drawSlot(glass.x + glass.width - 10 - (this.rules.prizes - i - 0.5) * slot, panel, this.won[i]);
    // De part et d'autre de la machine ; sur un écran étroit, devant, et tout petits pour ne cacher aucun lot.
    const isWide = glass.x > 90;
    const side = isWide ? glass.x - 56 : 34;
    const [ground, scale] = isWide ? [stage.height - 40, 2] : [stage.height - 3, 1];
    this.watch(this.host, side, ground, this.cheer > 0, { scale });
    this.watch(this.friend, stage.width - side, ground, this.cheer > 0, { scale });
  }

  /** La machine laquée, posée dans le pré. */
  private setCabinet(still: Stage): void {
    const { glass } = this;
    const { x, y, width: size } = glass;
    const { width, height } = still;
    const foot = height - 20;
    const right = x + size + FRAME;
    const isWide = width > size + 110;
    this.meadow(still, Math.max(y + 28, TOP + (isWide ? 112 : 50)), isWide ? [this.decor('planter', x - 46, foot - 70), this.decor('hay_bale', right + 34, foot - 66), this.decor('lantern', x - 70, foot - 120), this.decor('bush', right + 52, foot - 124)] : [], [[0, x - FRAME - 4], [right + 14, width]]);
    still.fill('rgb(29 20 51 / 27%)', { x: x - 2, y: foot - 5, width: size + 26, height: 14 });
    still.fill('rgb(29 20 51 / 27%)', { x: right, y: y + 14, width: 12, height: foot - y - 18 });
    paintClaw(still, glass, y - 19, foot, WALL);
  }

  /** Une place du tiroir : vide, ou le lot gagné. */
  private drawSlot(x: number, y: number, lot: Lot | undefined): void {
    const { stage } = this;
    for (const [color, radius] of [['#140d24', 11], ['#4a3c92', 10], ['#221a50', 8]] as const) stage.fill(color, { x: Math.round(x) - radius, y: y - radius, width: radius * 2, height: radius * 2 });
    if (!lot) return;
    if (lot.kind === 'plush') {
      const species = this.species(lot.species);
      if (species) stage.creature({ species, variant: false, x, y: y + 9, scale: 1, time: 0 });
    } else this.prop('capsule', x, y + 10, { cell: lot.cell, scale: 0.6 });
  }

  /** `x`, `y` : son milieu. */
  private drawLot({ kind, species: id, cell, angle }: Lot, x: number, y: number): void {
    const { radius } = LOTS[kind];
    if (kind !== 'plush') {
      // Un dixième de tour à la fois : les pixels restent nets.
      this.prop('capsule', x, y + 17, { cell, angle: (Math.round(angle / 0.2) * 0.2) || 0, pivot: 0.5 });
      if (kind === 'golden') this.glitter({ x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 }, 3);
      return;
    }
    const species = this.species(id);
    // Une peluche ne bouge pas : toujours la même image, à peine penchée.
    if (species) this.stage.creature({ species, variant: false, x, y: y + radius, scale: 2, time: 0, angle: clamp(angle, -0.3, 0.3), clip: this.glass });
  }

  private drawClaw(): void {
    const { stage, glass, x, phase, age, swing } = this;
    const { x: gx, y: gy } = this.grip;
    const top = glass.y + 18;
    const steps = Math.max(1, Math.ceil((gy - 52 - top) / 3));
    for (let i = 0; i <= steps; i++) stage.speck(i % 2 ? '#cdd2da' : '#6d6c88', lerp(x, gx, i / steps), top + i * 3, 3);
    // Le chariot, sur son rail.
    const cab = Math.round(x);
    for (const [color, inset] of [['#2a1520', 0], ['#a5692a', 1]] as const) stage.fill(color, { x: cab - 15 + inset, y: glass.y + 2 + inset, width: 30 - inset * 2, height: 17 - inset * 2 });
    stage.fill('#dda13a', { x: cab - 14, y: glass.y + 3, width: 28, height: 10 });
    stage.fill('#ffe48d', { x: cab - 14, y: glass.y + 3, width: 28, height: 4 });
    stage.fill('#d9545c', { x: cab - 4, y: glass.y + 8, width: 8, height: 4 });
    if (this.held) this.drawLot({ ...this.held, angle: -swing }, this.palm.x, this.palm.y);
    const cell = this.held ? 1 : phase === 'close' ? (age < 0.1 ? 1 : 2) : phase === 'up' ? 2 : 0;
    this.prop('claw', gx, gy + 4, { cell, angle: -swing, pivot: 1 });
    // Bon moment pour refermer : le bout des griffes s'allume.
    const found = phase === 'down' ? this.grab() : null;
    if (found) for (const s of [-1, 1]) stage.speck(found.miss < FIRM ? '#8dff9a' : '#ffe873', gx + s * 18, gy - 2, found.miss < FIRM ? 5 : 3);
  }
}
