import { chance, clamp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point, Rect } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const LIVES = 3;
/** Temps pour cacher la baie, puis avant de mélanger. */
const HIDE_TIME = 1.5;
const SHOW_TIME = 1.5;
/** Durée d'un échange, à la première manche puis au plus vite. */
const SWAP = [0.52, 0.17] as const;
/** Manche à laquelle on atteint la pleine vitesse, et celles où un gobelet s'ajoute. */
const FULL_SPEED = 13;
const EXTRA = [6, 11] as const;
const CUP = { width: 56, height: 62 };

type Phase = 'hiding' | 'mixing' | 'asking' | 'showing';
interface Swap {
  a: number;
  b: number;
  time: number;
  /** Il fait semblant : les gobelets reviennent à leur place. */
  isFeint: boolean;
}

/** La table de Larcin : trois gobelets, une baie, et l'on ne cligne pas des yeux. */
export class CupShuffle extends Stand {
  private round = 1;
  private lives = LIVES;
  private phase: Phase = 'hiding';
  private age = -0.8;
  /** Place de chaque gobelet, de gauche à droite. */
  private places = [0, 1, 2];
  /** Gobelet qui cache la baie. */
  private berry = 1;
  private swaps: Swap[] = [];
  private picked: number | null = null;

  constructor(setup: MinigameSetup) {
    super(setup, 'cups');
  }

  protected get advice(): string {
    if (this.phase === 'hiding') return 'Il cache la baie : retenez le gobelet';
    if (this.phase === 'mixing') return 'Suivez-le des yeux…';
    if (this.phase === 'asking') return 'Où est la baie ? Touchez le gobelet';
    return this.picked === this.berry ? 'Oui, la voilà !' : 'Raté… elle était là';
  }

  override get score(): string {
    return `Manche ${this.round}\n${'♥'.repeat(this.lives)}${'♡'.repeat(LIVES - this.lives)}`;
  }

  protected override get summary(): string {
    return this.points > 0 ? `Vous avez suivi la baie pendant ${plural(this.points, 'manche')}.` : 'Larcin a encore tout rangé ailleurs !';
  }

  // ── Manches ────────────────────────────────────────────────────────────────

  protected tick(dt: number, isOn: boolean): void {
    if (!isOn) return;
    this.age += dt;
    if (this.phase === 'hiding' && this.age > HIDE_TIME) this.mix();
    else if (this.phase === 'mixing') this.shuffle();
    else if (this.phase === 'showing' && this.age > SHOW_TIME) this.next();
  }

  private mix(): void {
    const speed = Math.min(1, (this.round - 1) / (FULL_SPEED - 1));
    const count = this.places.length;
    const total = Math.round(3 + this.round * 0.8);
    this.swaps = Array.from({ length: Math.min(total, 14) }, () => {
      const a = Math.floor(Math.random() * count);
      const b = (a + 1 + Math.floor(Math.random() * (count - 1))) % count;
      return { a, b, time: lerp(SWAP[0], SWAP[1], speed) * randomBetween(0.85, 1.15), isFeint: this.round > 3 && chance(0.16) };
    });
    this.enter('mixing');
  }

  private shuffle(): void {
    const swap = this.swaps[0];
    if (!swap) {
      this.enter('asking');
      this.play('bell', 1.4, 0.35);
      return;
    }
    if (this.age < swap.time) return;
    this.age -= swap.time;
    if (!swap.isFeint) for (const [cup, place] of this.places.entries()) this.places[cup] = place === swap.a ? swap.b : place === swap.b ? swap.a : place;
    this.swaps.shift();
    this.play('drop', 1.9 + Math.random() * 0.2, 0.25);
  }

  private next(): void {
    if (this.lives === 0) return this.end();
    if (this.picked === this.berry) {
      this.round++;
      const size = 3 + EXTRA.filter((round) => this.round >= round).length;
      if (size > this.places.length) this.effects.say('Un gobelet de plus !', '#ffc4df', 22, { x: this.stage.width / 2, y: this.table - 40 });
      while (this.places.length < size) this.places.push(this.places.length);
    }
    this.berry = pick(this.places.map((_, cup) => cup))!;
    this.picked = null;
    this.enter('hiding');
  }

  press(point: Point): void {
    if (!this.isOn || this.phase !== 'asking') return;
    const cup = this.places.findIndex((_, i) => {
      const at = this.cupAt(i);
      return Math.abs(point.x - at.x) < Math.min(CUP.width, this.step) / 2 + 3 && point.y < at.y + 14 && point.y > at.y - CUP.height - 14;
    });
    if (cup < 0) return;
    this.picked = cup;
    this.enter('showing');
    const at = this.cupAt(this.berry);
    if (cup === this.berry) {
      this.points++;
      if (this.places.length >= 4) this.achieve('four');
      if (this.lives === LIVES && this.points >= 6) this.achieve('clean');
      if (this.lives === LIVES && this.points >= 12) this.achieve('master');
      if (this.lives === 1) this.achieve('late');
      this.effects.say(pick(['Bravo !', 'Bien vu !', 'Quel œil !'])!, '#ffe873', 24, { x: at.x, y: at.y - 74 });
      this.effects.burst(GOLD, { x: at.x, y: at.y - 20 }, 22, 130);
      this.play('pickup', 1.2 + this.points * 0.04, 0.8);
    } else {
      this.lives--;
      this.effects.say('Raté !', '#ffb3a6', 22, { x: this.cupAt(cup).x, y: at.y - 74 });
      this.play('drop', 0.6, 0.8);
    }
  }

  strike(): void {}

  private enter(phase: Phase): void {
    this.phase = phase;
    this.age = 0;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get table(): number {
    const { height } = this.stage;
    return Math.round(Math.max(TOP + 112, height * 0.6));
  }

  /** Écart entre deux gobelets. */
  private get step(): number {
    return Math.min(92, (this.stage.width - 16) / this.places.length);
  }

  private spot(place: number): number {
    return this.stage.width / 2 + (place - (this.places.length - 1) / 2) * this.step;
  }

  /** Où est un gobelet, au milieu d'un échange s'il y en a un : l'un passe devant, l'autre derrière. */
  private cupAt(cup: number): Point {
    const place = this.places[cup]!;
    const at = { x: this.spot(place), y: this.table + 46 };
    const swap = this.phase === 'mixing' ? this.swaps[0] : undefined;
    if (!swap || (place !== swap.a && place !== swap.b)) return at;
    const t = clamp(this.age / swap.time, 0, 1);
    const ease = swap.isFeint ? Math.sin(t * Math.PI) * 0.42 : t * t * (3 - 2 * t);
    const other = this.spot(place === swap.a ? swap.b : swap.a);
    return { x: lerp(at.x, other, ease), y: at.y + Math.sin(t * Math.PI) * (place === swap.a ? 13 : -13) };
  }

  /** De combien un gobelet se soulève. */
  private lift(cup: number): number {
    const { phase, age } = this;
    if (phase === 'hiding' && cup === this.berry) return 40 * clamp(Math.min((age + 0.5) * 4, (HIDE_TIME - 0.35 - age) * 5), 0, 1);
    if (phase === 'showing' && (cup === this.berry || cup === this.picked)) return 40 * clamp(cup === this.picked ? age * 6 : (age - 0.35) * 6, 0, 1);
    return 0;
  }

  protected paint(): void {
    const { stage, table, time } = this;
    const { width, height } = stage;
    this.backdrop('table', (still) => this.setTable(still));
    const isGlad = this.phase === 'showing';
    this.creature(this.host, width / 2, table + 12, { scale: table - TOP > 110 ? 4 : 3, z: isGlad && this.picked !== this.berry ? Math.abs(Math.sin(time * 8)) * 12 : 0, facing: this.phase === 'mixing' ? [1, 0, 7][Math.floor(this.age * 9) % 3]! : 0 });
    // Le plateau repasse devant les pieds de l'hôte.
    stage.pave(this.def('floor'), { ...this.top, height: 24 });
    stage.fill('#fbe2a2', { ...this.top, height: 2 });
    const order = this.places.map((_, cup) => cup).sort((a, b) => this.cupAt(a).y - this.cupAt(b).y);
    for (const cup of order) this.drawCup(cup);
    if (height - table > 130) this.watch(this.friend, width / 2, height - 14, isGlad && this.picked === this.berry, { facing: isGlad ? 0 : 4 });
  }

  /** Le plateau de la table. */
  private get top(): Rect {
    const { width } = this.stage;
    const size = Math.min(width - 12, 476);
    return { x: Math.round((width - size) / 2), y: this.table, width: size, height: 62 };
  }

  /** Une table de planches dressée dans le pré. */
  private setTable(still: Stage): void {
    const { table, top } = this;
    const { width, height } = still;
    const edge = Math.min(table - 34, 220);
    this.meadow(still, edge, [this.decor('hay_bale', width * 0.13, edge + 44), this.decor('planter', width * 0.88, edge + 40), this.decor('decor_flower', width * 0.28, table - 10, 1), this.decor('decor_flower', width * 0.74, table - 8, 4)], [[0, width / 2 - 62], [width / 2 + 62, width]]);
    const right = top.x + top.width;
    const foot = Math.min(height - 12, table + 128);
    still.fill('rgb(29 20 51 / 27%)', { x: top.x + 8, y: table + 76, width: top.width + 4, height: foot - table - 70 });
    for (const x of [top.x + 14, right - 14]) still.pave(this.def('post'), { x: x - 8, y: table + 70, width: 16, height: foot - table - 70 });
    still.fill('#3a1f28', { x: top.x - 1, y: table - 1, width: top.width + 2, height: 78 });
    still.pave(this.def('floor'), top);
    still.fill('#fbe2a2', { ...top, height: 2 });
    still.pave(this.def('beam'), { x: top.x - 1, y: table + 62, width: top.width + 2, height: 14 });
    if (height - foot > 24) still.dress([this.decor('decor_flower', width * 0.16, height - 14, 0), this.decor('decor_flower', width * 0.84, height - 20, 2)]);
  }

  private drawCup(cup: number): void {
    const { stage } = this;
    const { x, y } = this.cupAt(cup);
    const lift = this.lift(cup);
    stage.shadow(x, y + 3, 29);
    if (cup === this.berry && lift > 2) this.prop('berry', x, y + 8);
    const isWaiting = this.phase === 'asking' ? Math.max(0, Math.sin(this.time * 5 + cup)) * 1.5 : 0;
    this.prop('cup', x, y + 14 - lift - isWaiting, { angle: lift * 0.006 });
  }
}
