import { chance, clamp, damp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { CapsuleKind, Point, Rect } from '../../core/types';
import type { MinigameSetup, Outcome } from '../minigame';
import type { Stage } from '../stage';
import { PLUSHES } from './info';
import { GOLD, Stand, TOP } from './stand';

const SPEED = 190;
/** Longueur du câble qui compte pour le balancement. */
const CABLE = 46;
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
const [WALL, RIM] = [64, 58];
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

/** La machine de Krabboss : on vise, la pince descend, et on la referme soi-même. Trois coups pour sortir un lot. */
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
  private prize: Lot | null = null;
  private debt = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'claw');
    this.tries = this.rules.tries;
    this.fill();
    this.x = this.target = this.stage.width / 2;
    this.reach = this.high;
  }

  private get rules() {
    return this.setup.content.fair.claw;
  }

  protected get advice(): string {
    if (this.prize) return 'Un lot !';
    if (this.phase === 'aim') return Math.abs(this.swing) > 0.12 ? 'Elle se balance : attendez un peu…' : 'Placez la pince, puis relâchez';
    if (this.phase === 'down') return 'Touchez pour refermer la pince !';
    return this.held ? 'Tiens bon, tiens bon…' : '';
  }

  override get score(): string {
    return `${plural(this.tries, 'coup')}\n${plural(this.lots.length + (this.held ? 1 : 0), 'lot')}`;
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
    const size = Math.min(width - 20, 270);
    const top = Math.max(TOP + 18, height - 60 - 330);
    return { x: Math.round((width - size) / 2), y: top, width: size, height: height - 60 - top };
  }

  private get floor(): number {
    return this.glass.y + this.glass.height - 6;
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
        const isInTrap = !isSetup && lot.x < WALL - 3;
        if (lot.y > -RIM) lot.x = isInTrap ? clamp(lot.x, radius + 5, Math.max(radius + 5, WALL - 5 - radius)) : Math.max(lot.x, WALL + radius);
        else {
          // Le bord de la trappe : un lot posé dessus finit par basculer d'un côté.
          const [dx, dy] = [lot.x - (WALL - 3), lot.y + RIM];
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
      const isResting = lot.vy > 0 && (lot.y - y) / STEP < lot.vy * 0.6;
      lot.vx = ((lot.x - x) / STEP) * (isResting ? (isSetup ? 0.99 : 0.93) : 0.998) + (isSetup && isResting ? randomBetween(-7, 7) : 0);
      lot.vy = (lot.y - y) / STEP;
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
    this.age += dt;
    this.glide(dt);
    this.debt += dt;
    for (; this.debt >= STEP; this.debt -= STEP) this.settle();
    this.collect(isOn);
    if (this.phase === 'aim') {
      if (isOn && this.isOrdered && Math.abs(this.target - this.x) < 3) this.descend();
    } else if (this.phase === 'down') this.sink(dt);
    else if (this.phase === 'wait') {
      if (!isOn || this.age < SETTLE) return;
      if (this.prize || this.tries === 0) this.end();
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
    this.lots.push({ ...this.held!, x: x - this.glass.x, y: y - this.floor, vx, vy: 0 });
    this.held = null;
  }

  private slip(): void {
    this.effects.say('Il a glissé !', '#ffd0c4', 18, this.grip);
    this.play('drop', 0.7, 0.7);
    this.let(this.speed * 0.5);
  }

  /** Ce qui tombe dans la trappe est gagné, même par accident ; un seul lot par partie. */
  private collect(isOn: boolean): void {
    const lot = this.lots.find(({ x, y }) => x < WALL - 3 && y > -34);
    if (!lot) return;
    this.lots.splice(this.lots.indexOf(lot), 1);
    if (!isOn || this.prize) return;
    this.prize = lot;
    if (this.phase === 'aim' || this.phase === 'down') this.enter('wait');
    this.age = 0;
    const at = { x: this.glass.x + WALL / 2 + 10, y: this.floor - 76 };
    const isRare = lot.kind !== 'small';
    this.effects.burst(GOLD, at, isRare ? 44 : 20, isRare ? 210 : 140);
    this.effects.say({ small: 'Une capsule !', plush: 'Une peluche !', golden: 'La capsule dorée !' }[lot.kind], '#ffe873', isRare ? 24 : 20, at);
    this.play('evolve', isRare ? 1.7 : 1.4, 0.7);
    if (this.tries === this.rules.tries - 1) this.achieve('first');
    if (this.tries === 0) this.achieve('last');
    if (lot.kind === 'plush') this.achieve('plush');
    if (lot.kind === 'golden') this.achieve('master');
  }

  protected override get summary(): string {
    if (!this.prize) return 'Rien cette fois : les trois coups sont passés.';
    return { small: 'Vous repartez avec une capsule.', plush: 'Vous repartez avec une peluche, c’est rare !', golden: 'La capsule dorée ! Presque personne n’en a jamais vu.' }[this.prize.kind];
  }

  protected override get prizes(): Pick<Outcome, 'plush' | 'capsules'> {
    const { prize } = this;
    if (!prize) return {};
    return prize.kind === 'plush' ? { plush: prize.species } : { capsules: [prize.kind] };
  }

  /** Bout du câble, à la hauteur des griffes. */
  private get grip(): Point {
    const y = this.floor + this.reach;
    return { x: this.x + Math.sin(this.swing) * Math.min(CABLE, y - this.glass.y - 14), y };
  }

  /** Milieu de ce qu'elle tient : il penche avec elle. */
  private get palm(): Point {
    const { x, y } = this.grip;
    return { x: x + Math.sin(this.swing) * (48 - HOLD), y: y - HOLD };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, glass, floor } = this;
    stage.still('cabinet', (still) => this.setCabinet(still));
    for (const lot of [...this.lots].sort((a, b) => a.y - b.y)) this.drawLot(lot, glass.x + lot.x, floor + lot.y);
    // La trappe cache ce qui y tombe.
    this.prop('chute', glass.x + WALL / 2, glass.y + glass.height);
    if (this.phase === 'aim' && this.isOn) {
      const { tip } = this;
      for (let y = glass.y + 82; y < floor - 14; y += 9) stage.speck(Math.abs(this.swing) < 0.06 ? '#c4f0b0' : '#8496d8', tip, y, 2);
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
    // Une ampoule par coup qui reste.
    for (let i = 0; i < this.rules.tries; i++) this.prop('bulb', stage.width / 2 + (i - (this.rules.tries - 1) / 2) * 20, glass.y - 1, { cell: i < this.tries ? 0 : 1 });
    // De part et d'autre de la machine ; sur un écran étroit, devant, et tout petits pour ne cacher aucun lot.
    const isWide = glass.x > 90;
    const side = isWide ? glass.x - 52 : 40;
    const [ground, scale] = isWide ? [stage.height - 44, 2] : [stage.height - 8, 1];
    this.watch(this.host, side, ground, this.prize !== null, { scale });
    this.watch(this.friend, stage.width - side, ground, this.prize !== null, { scale });
  }

  /** Une grande caisse de bois vitrée, posée dans le pré. */
  private setCabinet(still: Stage): void {
    const { glass } = this;
    const { x, y, width: size, height: tall } = glass;
    const { width, height } = still;
    const foot = height - 34;
    const right = x + size;
    this.meadow(still, Math.max(y + 28, TOP + 50), width > size + 80 ? [this.decor('planter', x - 40, foot - 60), this.decor('hay_bale', right + 42, foot - 60), this.decor('lantern', x - 62, foot - 110), this.decor('bush', right + 60, foot - 110)] : []);
    still.fill('rgb(29 20 51 / 27%)', { x: x + 6, y: foot - 4, width: size + 18, height: 12 });
    still.pave(this.def('plank'), glass);
    still.fill('rgb(29 20 51 / 30%)', { x, y, width: size, height: 20 });
    still.fill('#241f33', { x, y: y + 5, width: size, height: 6 });
    still.fill('#9b9cb8', { x, y: y + 6, width: size, height: 2 });
    // De la terre au fond, où reposent les lots.
    still.carpet('path', [{ x: Math.round(x), y: y + tall - 30, width: size, height: 30 }]);
    still.fill('rgb(29 20 51 / 30%)', { x, y: y + tall - 30, width: size, height: 5 });
    still.pave(this.def('floor'), { x: x - 6, y: y + tall + 12, width: size + 12, height: foot - y - tall - 12 });
    still.fill('#3a1f28', { x: x - 6, y: foot - 1, width: size + 12, height: 2 });
    for (const side of [x - 4, right + 4]) still.pave(this.def('post'), { x: Math.round(side) - 8, y: y - 8, width: 16, height: foot - y + 8 });
    for (const top of [y - 14, y + tall]) still.pave(this.def('beam'), { x: Math.round(x) - 14, y: top, width: size + 28, height: 14 });
  }

  /** `x`, `y` : son milieu. */
  private drawLot({ kind, species: id, cell, angle }: Lot, x: number, y: number): void {
    const { radius } = LOTS[kind];
    if (kind !== 'plush') {
      // Un dixième de tour à la fois : les pixels restent nets.
      this.prop('capsule', x, y + 15.5, { cell, angle: (Math.round(angle / 0.2) * 0.2) || 0, pivot: 0.5 });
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
    const top = glass.y + 10;
    const steps = Math.ceil((gy - 48 - top) / 3);
    for (let i = 0; i <= steps; i++) stage.speck(i % 2 ? '#cdd2da' : '#6d6c88', lerp(x, gx, i / Math.max(1, steps)), top + i * 3, 3);
    stage.fill('#241f33', { x: Math.round(x) - 13, y: glass.y + 2, width: 26, height: 12 });
    stage.fill('#b4753a', { x: Math.round(x) - 12, y: glass.y + 3, width: 24, height: 10 });
    stage.fill('#ebc172', { x: Math.round(x) - 12, y: glass.y + 3, width: 24, height: 3 });
    if (this.held) this.drawLot({ ...this.held, angle: -swing }, this.palm.x, this.palm.y);
    const cell = this.held ? 1 : phase === 'close' ? (age < 0.1 ? 1 : 2) : phase === 'up' ? 2 : 0;
    this.prop('claw', gx, gy, { cell, angle: -swing, pivot: 1 });
    // Bon moment pour refermer : le bout des griffes s'allume.
    const found = phase === 'down' ? this.grab() : null;
    if (found) for (const s of [-1, 1]) stage.speck(found.miss < FIRM ? '#8dff9a' : '#ffe873', gx + s * 18, gy - 2, found.miss < FIRM ? 5 : 3);
  }
}
