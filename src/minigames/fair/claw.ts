import { clamp, damp, lerp, pick, randomBetween, weighted } from '../../core/math';
import type { Point, Rect } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import { PLUSHES } from './info';
import type { Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 60;
/** Écart avec le milieu de la peluche : bien tenue, puis à peine tenue. */
const FIRM = 7;
const GRAZE = 17;
const SPEED = 190;
/** Longueur du câble qui compte pour le balancement. */
const CABLE = 46;
const TIMES = { down: 0.55, grab: 0.22, up: 0.55, carry: 0.55, drop: 0.3 } as const;
const GAP = 35;
/** Valeur de chacune, et sa part dans la machine. */
const KINDS = [
  { kind: 'plain', points: 1, share: 62 },
  { kind: 'ribbon', points: 2, share: 22 },
  { kind: 'gold', points: 5, share: 7 },
  { kind: 'trap', points: -2, share: 9 },
] as const;
const ASKED = 3;

interface Plush {
  species: string;
  kind: (typeof KINDS)[number]['kind'];
  /** Hauteur d'où elle tombe encore, et sa façon de pencher. */
  fall: number;
  tilt: number;
}

type Phase = 'aim' | keyof typeof TIMES;

/** La machine de Krabboss : on vise, on attend que ça ne balance plus, on lâche. */
/** Peluches demandées en une partie, pour le grand succès. */
const MASTER = 5;

export class PlushClaw extends Stand {
  private pile: Plush[] = [];
  private x: number;
  private target: number;
  private speed = 0;
  private swing = 0;
  private swingSpeed = 0;
  private phase: Phase = 'aim';
  private age = 0;
  /** L'ordre de descendre attend que la pince soit arrivée. */
  private isOrdered = false;
  /** Emplacement visé, ce qu'elle tient, et l'instant où elle la lâchera si elle la tient mal. */
  private slot = -1;
  private held: Plush | null = null;
  private slipsAt = Infinity;
  private fallen: (Plush & Point & { vy: number }) | null = null;
  private wanted: string = PLUSHES[0];
  private news = 0;

  /** Peluches sorties de la machine : le joueur en gardera une. */
  private readonly won: string[] = [];
  private asked = 0;
  private firms = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'claw', PLAY_TIME);
    this.pile = Array.from({ length: this.columns * 2 - 1 }, () => this.stuff());
    this.x = this.target = this.stage.width / 2;
    this.ask();
  }

  protected get advice(): string {
    if (this.phase === 'aim') return Math.abs(this.swing) > 0.12 ? 'Elle se balance : attendez un peu…' : 'Placez la pince, puis relâchez';
    if (this.held && this.phase !== 'drop') return 'Tiens bon, tiens bon…';
    return 'Descente !';
  }

  // ── Peluches ───────────────────────────────────────────────────────────────

  private stuff(): Plush {
    const { kind } = weighted(KINDS, ({ share }) => share)!;
    const isTrap = kind === 'trap' && this.pile.filter((plush) => plush.kind === 'trap').length < 2;
    return { species: pick(PLUSHES)!, kind: kind === 'trap' && !isTrap ? 'plain' : kind, fall: 0, tilt: randomBetween(-0.12, 0.12) };
  }

  /** Il demande toujours une peluche présente dans la machine. */
  private ask(): void {
    const here = this.pile.filter(({ kind, species }) => kind !== 'trap' && species !== this.wanted);
    this.wanted = pick(here)?.species ?? this.wanted;
    this.news = 0.6;
  }

  /** La vitrine. */
  private get glass(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 20, 330);
    const top = Math.max(TOP + 18, height - 60 - 330);
    return { x: Math.round((width - size) / 2), y: top, width: size, height: height - 60 - top };
  }

  private get columns(): number {
    return Math.floor((this.glass.width - 64) / GAP);
  }

  /** Une rangée devant, une derrière, décalées. */
  private placeOf(slot: number): Point {
    const { glass, columns } = this;
    const isBack = slot >= columns;
    const left = glass.x + glass.width - 22 - (columns - 1) * GAP;
    return { x: left + (isBack ? (slot - columns + 0.5) * GAP : slot * GAP), y: glass.y + glass.height - (isBack ? 30 : 8) };
  }

  private get trap(): Point {
    return { x: this.glass.x + 32, y: this.glass.y + this.glass.height };
  }

  // ── Pince ──────────────────────────────────────────────────────────────────

  private aimAt({ x }: Point): void {
    this.target = clamp(x, this.glass.x + 26, this.glass.x + this.glass.width - 18);
  }

  press(point: Point): void {
    if (this.phase === 'aim') this.aimAt(point);
  }

  move(point: Point): void {
    if (!this.isOrdered) this.aimAt(point);
  }

  release(): void {
    if (this.isOn && this.phase === 'aim') this.isOrdered = true;
  }

  steer(direction: -1 | 0 | 1): void {
    this.target = direction === 0 ? this.x : direction < 0 ? this.glass.x + 26 : this.glass.x + this.glass.width - 18;
  }

  /** Espace : elle descend là où elle est. */
  strike(): void {
    if (!this.isOn || this.phase !== 'aim') return;
    this.target = this.x;
    this.isOrdered = true;
  }

  private get tip(): number {
    return this.x + Math.sin(this.swing) * CABLE;
  }

  protected tick(dt: number, isOn: boolean): void {
    this.age += dt;
    this.news = Math.max(0, this.news - dt);
    for (const plush of this.pile) plush.fall = Math.max(0, plush.fall - dt * 420);
    this.glide(dt);
    if (this.fallen) {
      this.fallen.vy += 700 * dt;
      this.fallen.y += this.fallen.vy * dt;
      if (this.fallen.y > this.glass.y + this.glass.height) this.fallen = null;
    }
    if (this.phase === 'aim') {
      if (isOn && this.isOrdered && Math.abs(this.target - this.x) < 3) this.descend();
      return;
    }
    if (this.held && (this.phase === 'up' || this.phase === 'carry') && (this.slipsAt -= dt) <= 0) this.slip();
    if (this.age >= TIMES[this.phase]) this.advance();
  }

  /** Le chariot suit, le câble se balance derrière lui. */
  private glide(dt: number): void {
    const before = this.speed;
    const isFree = this.phase === 'aim' || this.phase === 'carry';
    const goal = this.phase === 'carry' ? this.trap.x : this.target;
    const wish = isFree ? clamp((goal - this.x) * 7, -SPEED, SPEED) : 0;
    this.speed = damp(this.speed, wish, 11, dt);
    this.x += this.speed * dt;
    this.swingSpeed += (-this.swing * 62 - ((this.speed - before) / dt) * 0.0085) * dt;
    this.swingSpeed *= Math.exp(-dt * 2.6);
    this.swing = clamp(this.swing + this.swingSpeed * dt, -0.5, 0.5);
  }

  private descend(): void {
    this.isOrdered = false;
    const { tip } = this;
    const near = this.pile.map((_, slot) => ({ slot, gap: Math.abs(this.placeOf(slot).x - tip) })).filter(({ gap }) => gap < GAP * 0.55).sort((a, b) => a.gap - b.gap)[0];
    this.slot = near?.slot ?? -1;
    this.enter('down');
    this.play('drop', 0.9, 0.4);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.age = 0;
  }

  private advance(): void {
    if (this.phase === 'down') {
      this.catch();
      return this.enter('grab');
    }
    if (this.phase === 'grab') return this.enter('up');
    if (this.phase === 'up') return this.held ? this.enter('carry') : this.reset();
    if (this.phase === 'carry') {
      if (!this.held) return this.reset();
      this.deliver(this.held);
      this.held = null;
      return this.enter('drop');
    }
    this.reset();
  }

  private reset(): void {
    this.enter('aim');
    this.target = clamp(this.x, this.glass.x + 26, this.glass.x + this.glass.width - 18);
  }

  private catch(): void {
    const plush = this.pile[this.slot];
    if (!plush) return;
    const at = this.placeOf(this.slot);
    const gap = Math.abs(at.x - this.tip);
    if (gap > GRAZE) return this.effects.say('Raté !', '#ffd0c4', 16, { x: at.x, y: at.y - 40 });
    this.pile[this.slot] = { ...this.stuff(), fall: 260 };
    this.held = plush;
    // L'adresse de l'ami resserre un peu la pince.
    const firm = FIRM + (this.friend.record.qualities.technique - 3) * 0.8;
    this.slipsAt = gap < firm || Math.random() > (gap - firm) / (GRAZE - firm) + 0.15 ? Infinity : randomBetween(0.25, 0.85);
    this.play('pickup', gap < firm ? 1.3 : 1, 0.6);
    this.firms = gap < firm ? this.firms + 1 : 0;
    if (this.firms >= 3) this.achieve('firm');
    if (gap < firm) this.effects.say('Bien prise !', '#c4f0b0', 16, { x: at.x, y: at.y - 44 });
  }

  private slip(): void {
    const at = this.grip;
    this.fallen = { ...this.held!, x: at.x, y: at.y + 34, vy: 0 };
    this.held = null;
    this.effects.say('Elle a glissé !', '#ffd0c4', 17, at);
    this.play('drop', 0.7, 0.7);
  }

  private deliver(plush: Plush): void {
    const at = { x: this.trap.x + 14, y: this.trap.y - 70 };
    if (plush.kind === 'trap') {
      this.effects.burst(['#ffe873', '#ff9a4a', '#ec6b5e', '#fffdf5'], at, 34, 190);
      this.win(-2, at, 'Boum !');
      this.play('thunder', 1.5, 0.45);
      return;
    }
    const isAsked = plush.species === this.wanted;
    const { points } = KINDS.find(({ kind }) => kind === plush.kind)!;
    this.win(points * (isAsked ? ASKED : 1), at, isAsked ? 'Demandée !' : '');
    this.effects.burst(GOLD, at, isAsked || plush.kind === 'gold' ? 26 : 10, 130);
    this.play(isAsked ? 'evolve' : 'pickup', isAsked ? 1.7 : 1.4, 0.6);
    this.won.push(plush.species);
    if (isAsked && ++this.asked >= 2) this.achieve('asked');
    if (this.asked >= MASTER) this.achieve('master');
    if (plush.kind === 'gold') this.achieve('golden');
    if (isAsked) this.ask();
  }

  protected override get prizes(): { plushes: string[] } {
    return { plushes: [...new Set(this.won)] };
  }

  /** Hauteur de la pince, au bout du câble. */
  private get depth(): number {
    const { glass, phase, age } = this;
    const high = glass.y + 58;
    const low = this.slot >= 0 ? this.placeOf(this.slot).y - 22 : glass.y + glass.height - 14;
    const t = clamp(age / TIMES[phase === 'aim' ? 'down' : phase], 0, 1);
    if (phase === 'down') return lerp(high, low, t * t);
    if (phase === 'grab') return low;
    return phase === 'up' ? lerp(low, high, t * (2 - t)) : high;
  }

  private get grip(): Point {
    const { depth, glass, swing, x } = this;
    return { x: x + Math.sin(swing) * (depth - glass.y - 8), y: depth };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, glass } = this;
    stage.still('cabinet', (still) => this.setCabinet(still));
    const order = this.pile.map((_, slot) => slot).sort((a, b) => this.placeOf(a).y - this.placeOf(b).y);
    const clip = glass;
    for (const slot of order) {
      const { x, y } = this.placeOf(slot);
      const plush = this.pile[slot]!;
      // Posée, elle tient dans la vitre : rien à découper.
      this.drawPlush(plush, x, y - plush.fall, plush.fall > 0 ? clip : undefined);
    }
    if (this.fallen) this.drawPlush(this.fallen, this.fallen.x, this.fallen.y, clip);
    if (this.phase === 'aim' && this.isOn) {
      const { tip } = this;
      for (let y = glass.y + 82; y < glass.y + glass.height - 34; y += 9) stage.speck(Math.abs(this.swing) < 0.06 ? '#c4f0b0' : '#8496d8', tip, y, 2);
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
    this.drawOrder();
  }

  /** Une grande caisse de bois vitrée, posée dans le pré. */
  private setCabinet(still: Stage): void {
    const { glass, trap } = this;
    const { x, y, width: size, height: tall } = glass;
    const { width, height } = still;
    const foot = height - 34;
    const right = x + size;
    this.meadow(still, Math.max(y + 28, TOP + 50), width > size + 80 ? [this.decor('planter', x - 40, foot - 20), this.decor('hay_bale', right + 42, foot - 24), this.decor('lantern', x - 36, foot - 110), this.decor('bush', right + 40, foot - 90)] : []);
    still.fill('rgb(29 20 51 / 27%)', { x: x + 6, y: foot - 4, width: size + 18, height: 12 });
    still.pave(this.def('plank'), glass);
    still.fill('rgb(29 20 51 / 30%)', { x, y, width: size, height: 20 });
    still.fill('#241f33', { x, y: y + 5, width: size, height: 6 });
    still.fill('#9b9cb8', { x, y: y + 6, width: size, height: 2 });
    // De la terre au fond, où reposent les peluches.
    still.carpet('path', [{ x: Math.round(x), y: y + tall - 30, width: size, height: 30 }]);
    still.fill('rgb(29 20 51 / 30%)', { x, y: y + tall - 30, width: size, height: 5 });
    this.prop('chute', trap.x, trap.y, {}, still);
    still.pave(this.def('floor'), { x: x - 6, y: y + tall + 12, width: size + 12, height: foot - y - tall - 12 });
    still.fill('#3a1f28', { x: x - 6, y: foot - 1, width: size + 12, height: 2 });
    for (const side of [x - 4, right + 4]) still.pave(this.def('post'), { x: Math.round(side) - 8, y: y - 8, width: 16, height: foot - y + 8 });
    for (const top of [y - 14, y + tall]) still.pave(this.def('beam'), { x: Math.round(x) - 14, y: top, width: size + 28, height: 14 });
  }

  private drawPlush({ species: id, kind, tilt }: Plush, x: number, y: number, clip?: Rect): void {
    const species = this.species(kind === 'trap' ? 'pokemon_0100' : id);
    if (!species) return;
    // Une peluche ne bouge pas : toujours la même image.
    const pose = { species, variant: false, x, y, scale: 2, time: 0, angle: tilt, clip };
    this.stage.creature(pose);
    const { height, width } = this.stage.sizeOf(species, false);
    if (kind === 'gold') {
      this.stage.creature({ ...pose, tint: '#ffd94a', alpha: 0.6 });
      this.glitter({ x: x - width, y: y - height * 2, width: width * 2, height: height * 2 }, Math.round(tilt * 90));
    }
    if (kind === 'ribbon') this.prop('ribbon', x + 4, y - height * 2 + 12);
  }

  private drawClaw(): void {
    const { stage, glass, x, phase, age, swing } = this;
    const { x: gx, y: gy } = this.grip;
    const top = glass.y + 10;
    const steps = Math.ceil((gy - 44 - top) / 3);
    for (let i = 0; i <= steps; i++) stage.speck(i % 2 ? '#cdd2da' : '#6d6c88', lerp(x, gx, (i / Math.max(1, steps)) * 0.6), top + i * 3, 3);
    stage.fill('#241f33', { x: Math.round(x) - 13, y: glass.y + 2, width: 26, height: 12 });
    stage.fill('#b4753a', { x: Math.round(x) - 12, y: glass.y + 3, width: 24, height: 10 });
    stage.fill('#ebc172', { x: Math.round(x) - 12, y: glass.y + 3, width: 24, height: 3 });
    if (this.held) this.drawPlush({ ...this.held, tilt: -swing }, gx, gy + 34, glass);
    const cell = this.held ? 1 : phase === 'grab' ? (age < 0.1 ? 1 : 2) : phase === 'up' ? 2 : 0;
    this.prop('claw', gx, gy + 6, { cell, angle: -swing, pivot: 1 });
  }

  /** Krabboss, et sa demande dans une bulle. */
  private drawOrder(): void {
    const { stage } = this;
    const { width, height } = stage;
    const side = clamp(width / 2 - 88, 32, 260);
    const y = height - 26;
    this.watch(this.host, side, y, this.news > 0);
    this.watch(this.friend, width - side + 4, y, this.phase === 'drop');
    // Elle sautille quand la demande change.
    const at = { x: side + 62, y: y - 14 - Math.round(Math.abs(Math.sin(this.news * 9)) * 7) };
    stage.still('bubble', (still) => {
      const bubble = (size: number): Path2D => {
        const path = new Path2D();
        path.ellipse(40, 23, 25 + size, 19 + size, 0, 0, Math.PI * 2);
        path.moveTo(22, 31 + size);
        path.lineTo(4 - size, 26);
        path.lineTo(20, 17 - size);
        return path;
      };
      still.fill('#3b2742', bubble(2));
      still.fill('#fffdf5', bubble(0));
    }, { x: at.x - 40, y: at.y - 23, width: 70, height: 46 });
    const species = this.species(this.wanted);
    if (species) stage.creature({ species, variant: false, x: at.x, y: at.y + 13, time: 0, scale: 1 });
    stage.text(`×${ASKED}`, at.x + 30, at.y + 12, { size: 17, color: '#ffe873' });
  }
}
