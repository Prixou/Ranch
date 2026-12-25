import { clamp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point, Rect } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const COINS = 25;
const PAUSE = 0.42;
const PERIOD = 2.5;
/** Une pièce vue de biais : sa profondeur vaut cette part de sa largeur. */
const FLAT = 0.74;
const RADIUS = 11.5;
const [PLAIN, GOLDEN, GIFT, STAR] = [0, 1, 3, 4];
const GIFT_COINS = 5;
const POINTS: Readonly<Record<number, number>> = { [PLAIN]: 1, [GOLDEN]: 3, [GIFT]: 1, [STAR]: 15 };
/** De temps en temps, Miaouss glisse un petit bonus sur le plateau. */
const TREAT = 5;
const FALL = 0.35;
/** Position moyenne du bord du plateau, et sa course, en part de la tablette. Plus en arrière, le fond retient les pièces : elles finissent par en tomber. */
const [MIDDLE, STROKE] = [0.22, 0.12];
/** Une fois la dernière pièce lâchée, le plateau fait encore quelques allers-retours. */
const LAST_PUSHES = PERIOD * 2.2;

interface Coin extends Point {
  kind: number;
  radius: number;
  /** Posée sur le plateau, ou sur la tablette. */
  isUp: boolean;
  /** Secondes avant d'arriver sur le plateau. */
  drop: number;
}

interface Falling extends Coin {
  vx: number;
  vy: number;
  age: number;
}

/** La machine de Miaouss : le plateau va et vient, et pousse tout vers le bord. */
export class CoinPusher extends Stand {
  private coins: Coin[] = [];
  private falling: Falling[] = [];
  private purse = COINS;
  private dropped = 0;
  private wait = 0;
  private aim: number;
  private isAimed = false;
  private rest = LAST_PUSHES;
  private combo = { count: 0, age: 0 };

  constructor(setup: MinigameSetup) {
    super(setup, 'pusher');
    this.aim = this.stage.width / 2;
    this.fill();
  }

  protected get advice(): string {
    if (this.purse === 0) return 'Encore un petit effort, plateau…';
    return this.dropped === 0 ? 'Touchez l’endroit où lâcher une pièce' : 'Visez là où les pièces sont près du bord';
  }

  override get score(): string {
    return `${plural(this.points, 'point')}\n${plural(this.purse, 'pièce')}`;
  }

  // ── Machine ────────────────────────────────────────────────────────────────

  /** La tablette, vue de biais : le fond en haut, le bord devant. */
  private get table(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 28, 260);
    const top = Math.round(Math.max(TOP + 34, Math.min(TOP + 150, height * 0.37)));
    return { x: Math.round((width - size) / 2), y: top, width: size, height: Math.round(Math.min(height - top - 66, 196)) };
  }

  /** Bord du plateau. */
  private get plate(): number {
    const { y, height } = this.table;
    return y + height * (MIDDLE - STROKE * Math.cos((this.time / PERIOD) * Math.PI * 2));
  }

  /** Au-delà, les côtés sont ouverts : ce qui y glisse est perdu. */
  private get gutter(): number {
    const { y, height } = this.table;
    return y + height * 0.72;
  }

  private coin(kind: number, x: number, y: number, isUp = false, drop = 0): Coin {
    return { kind, x, y, isUp, drop, radius: kind === STAR ? 19 : RADIUS };
  }

  /** Au départ, la tablette est déjà bien garnie. */
  private fill(): void {
    const { x, y, width, height } = this.table;
    const room = height * (1 - MIDDLE - STROKE);
    const count = Math.round((width * room) / 318);
    const spot = (): [number, number] => [randomBetween(x + 14, x + width - 14), y + height - randomBetween(12, room)];
    this.coins.push(this.coin(STAR, x + width * randomBetween(0.35, 0.65), y + height * 0.68));
    for (let i = 0; i < count; i++) this.coins.push(this.coin(i < 4 ? GOLDEN : i < 6 ? GIFT : PLAIN, ...spot()));
    for (let i = 0; i < 160; i++) this.jostle(true, y + height * (MIDDLE + STROKE));
  }

  press(point: Point): void {
    this.move(point);
    this.insert();
  }

  move({ x }: Point): void {
    this.isAimed = true;
    this.aim = this.clampAim(x);
  }

  strike(): void {
    this.insert();
  }

  private clampAim(x: number): number {
    const { table } = this;
    return clamp(x, table.x + 14, table.x + table.width - 14);
  }

  private insert(): void {
    if (!this.isOn || this.wait > 0 || this.purse === 0) return;
    this.purse--;
    this.dropped++;
    this.wait = PAUSE;
    const { y, height } = this.table;
    this.coins.push(this.coin(PLAIN, this.aim + randomBetween(-1, 1), y + height * 0.05, true, FALL));
    this.play('pickup', 0.9, 0.4);
    if (this.dropped % TREAT !== 0) return;
    const hasStar = this.coins.some(({ kind }) => kind === STAR);
    const kind = this.dropped % (TREAT * 3) === 0 && !hasStar ? STAR : pick([GOLDEN, GOLDEN, GIFT])!;
    const { x, width } = this.table;
    this.coins.push(this.coin(kind, randomBetween(x + 30, x + width - 30), y + height * 0.05, true, FALL + 0.35));
  }

  protected tick(dt: number, isOn: boolean): void {
    this.wait = Math.max(0, this.wait - dt);
    if ((this.combo.age += dt) > 0.8) this.combo.count = 0;
    // Sans souris ni doigt, la fente va et vient toute seule.
    if (!this.isAimed) this.aim = this.stage.width / 2 + Math.sin(this.time * 1.3) * (this.table.width / 2 - 16);
    const before = this.plate;
    // `time` a déjà avancé : le plateau d'avant se retrouve par sa course.
    const { height } = this.table;
    const shift = height * STROKE * ((Math.PI * 2) / PERIOD) * Math.sin((this.time / PERIOD) * Math.PI * 2) * dt;
    for (const coin of this.coins) {
      if (coin.drop > 0) {
        coin.drop -= dt;
        if (coin.drop <= 0) this.play('drop', 1.9, 0.35);
      } else if (coin.isUp) coin.y += shift;
    }
    this.jostle(false, before);
    this.spill(isOn);
    for (const one of this.falling) {
      one.age += dt;
      one.vy += 620 * dt;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
    }
    this.falling = this.falling.filter(({ age }) => age < 0.5);
    if (isOn && this.purse === 0 && (this.rest -= dt) <= 0) this.end();
    else if (this.purse > 0) this.rest = LAST_PUSHES;
  }

  /** Les pièces se poussent les unes les autres, sans élan : seul le plateau les fait avancer. */
  private jostle(isSetup: boolean, plate = this.plate): void {
    const { table, gutter } = this;
    const { coins } = this;
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < coins.length; i++) {
        const a = coins[i]!;
        if (a.drop > 0) continue;
        for (let j = i + 1; j < coins.length; j++) {
          const b = coins[j]!;
          if (b.drop > 0 || a.isUp !== b.isUp) continue;
          const [dx, dy] = [b.x - a.x, (b.y - a.y) / FLAT];
          const reach = a.radius + b.radius - 1.5;
          const square = dx * dx + dy * dy;
          if (square >= reach * reach || square === 0) continue;
          const gap = Math.sqrt(square);
          const push = ((reach - gap) / gap) * 0.5;
          // La grande étoile est lourde : elle cède moins.
          const share = a.radius === b.radius ? 0.5 : a.radius > b.radius ? 0.22 : 0.78;
          a.x -= dx * push * share * 2;
          a.y -= dy * FLAT * push * share * 2;
          b.x += dx * push * (1 - share) * 2;
          b.y += dy * FLAT * push * (1 - share) * 2;
        }
      }
      for (const coin of coins) {
        if (coin.drop > 0) continue;
        const depth = coin.radius * FLAT;
        if (coin.isUp) {
          coin.y = Math.max(coin.y, table.y + depth);
          if (coin.y > plate - 2) {
            coin.isUp = false;
            coin.y = plate + depth;
          }
        } else coin.y = Math.max(coin.y, plate + depth);
        if (isSetup) coin.y = Math.min(coin.y, table.y + table.height - depth);
        if (coin.isUp || isSetup || coin.y < gutter) coin.x = clamp(coin.x, table.x + coin.radius, table.x + table.width - coin.radius);
      }
    }
  }

  /** Ce qui dépasse du bord tombe : devant, c'est gagné. */
  private spill(isOn: boolean): void {
    const { table } = this;
    const edge = table.y + table.height;
    this.coins = this.coins.filter((coin) => {
      const isWon = coin.y > edge;
      const isLost = coin.x < table.x || coin.x > table.x + table.width;
      if (coin.drop > 0 || (!isWon && !isLost)) return true;
      this.falling.push({ ...coin, vx: isWon ? 0 : Math.sign(coin.x - this.stage.width / 2) * 60, vy: 20, age: 0 });
      if (!isOn) return false;
      if (isWon) this.collect(coin);
      else this.play('drop', 0.6, 0.3);
      return false;
    });
  }

  private collect({ kind, x, y }: Coin): void {
    this.combo = { count: this.combo.count + 1, age: 0 };
    const at = { x, y: y + 4 };
    const { count } = this.combo;
    this.win(POINTS[kind]!, at, kind === STAR ? 'L’étoile !' : count === 5 ? 'Avalanche !' : '');
    this.play('pickup', 1.2 + Math.min(8, count) * 0.08, 0.6);
    if (kind === STAR) {
      this.effects.burst(GOLD, at, 40, 200);
      this.play('evolve', 1.4, 0.6);
    } else this.effects.burst(GOLD, at, kind === GOLDEN ? 12 : 4, 90);
    if (kind !== GIFT) return;
    this.purse += GIFT_COINS;
    this.effects.say(`+${GIFT_COINS} pièces !`, '#a4f0e0', 20, { x, y: y - 26 });
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, table, plate } = this;
    const { width, height } = stage;
    stage.still('machine', (still) => this.setMachine(still));
    const sorted = [...this.coins].sort((a, b) => a.y - b.y);
    for (const coin of sorted) if (!coin.isUp) this.drawCoin(coin);
    // Le plateau, par-dessus ce qu'il pousse.
    const deep = Math.round(plate - table.y);
    stage.pave(this.def('floor'), { x: table.x, y: table.y, width: table.width, height: deep - 7 });
    stage.fill('#fbe2a2', { x: table.x, y: table.y + deep - 10, width: table.width, height: 3 });
    stage.fill('#8d522d', { x: table.x, y: table.y + deep - 7, width: table.width, height: 7 });
    stage.fill('rgb(20 10 50 / 35%)', { x: table.x, y: table.y + deep, width: table.width, height: 4 });
    stage.fill('rgb(20 10 50 / 30%)', { x: table.x, y: table.y, width: table.width, height: 5 });
    for (const coin of sorted) if (coin.isUp) this.drawCoin(coin);
    for (const one of this.falling) this.drawCoin(one);
    this.drawSlot();
    const side = clamp(width / 2 - 86, 28, 200);
    this.watch(this.host, side, height - 8, this.combo.count > 2);
    this.watch(this.friend, width - side, height - 8, this.combo.count > 2);
  }

  /** Une grosse caisse de bois au fond de pierre, posée dans le pré. */
  private setMachine(still: Stage): void {
    const { table } = this;
    const { width, height } = still;
    const { x, width: size } = table;
    const right = x + size;
    const edge = table.y + table.height;
    const foot = Math.min(height - 16, edge + 62);
    this.meadow(still, TOP + 56, width > size + 100 ? [this.decor('lantern', x - 50, 176), this.decor('planter', x - 46, foot - 10), this.decor('hay_bale', right + 52, foot - 14), this.decor('bush', right + 56, 170), this.decor('stone', right + 54, 216)] : []);
    still.fill('rgb(29 20 51 / 27%)', { x: x + 6, y: foot - 5, width: size + 20, height: 12 });
    still.pave(this.def('plank'), { x, y: TOP, width: size, height: table.y - TOP });
    still.fill('rgb(29 20 51 / 30%)', { x, y: TOP, width: size, height: 18 });
    still.pave(this.def('slab'), table);
    // Le bac où tombent les pièces, puis la façade.
    still.fill('#2a1520', { x, y: edge + 8, width: size, height: 22 });
    still.fill('#3a1f28', { x, y: edge + 8, width: size, height: 5 });
    still.pave(this.def('floor'), { x, y: edge + 30, width: size, height: foot - edge - 30 });
    for (const side of [x - 5, right + 5]) still.pave(this.def('post'), { x: Math.round(side) - 8, y: TOP - 4, width: 16, height: foot - TOP + 4 });
    // Gouttières ouvertes sur les côtés.
    for (const side of [x - 9, right - 1]) still.fill('#1b0d17', { x: side, y: this.gutter, width: 10, height: edge - this.gutter });
    still.pave(this.def('beam'), { x: x - 14, y: TOP - 10, width: size + 28, height: 14 });
    still.fill('#fbe2a2', { x: x - 10, y: edge, width: size + 20, height: 3 });
    still.fill('#8d522d', { x: x - 10, y: edge + 3, width: size + 20, height: 5 });
    still.fill('#3a1f28', { x: x - 13, y: foot, width: size + 26, height: 1 });
  }

  private drawCoin({ kind, x, y, drop, isUp }: Coin): void {
    const lift = drop > 0 ? Math.min(1, drop / FALL) ** 2 * (this.table.y - TOP) : 0;
    if (drop > FALL) return;
    const rise = isUp ? 9 : 0;
    if (kind === STAR) {
      this.stage.shadow(x, y + 4 - rise, 17);
      this.prop('nugget', x, y + 12 - lift - rise);
      return this.glitter({ x: x - 18, y: y - 24 - rise, width: 36, height: 32 }, 5);
    }
    this.prop('coin', x, y + 10 - lift - rise, { cell: kind });
  }

  private drawSlot(): void {
    if (this.purse === 0) return;
    const { stage, aim, table } = this;
    const y = TOP + 12;
    stage.fill('#3a1d26', { x: aim - 15, y, width: 30, height: 14 });
    stage.fill('#b4753a', { x: aim - 14, y: y + 1, width: 28, height: 12 });
    stage.fill('#ebc172', { x: aim - 14, y: y + 1, width: 28, height: 3 });
    stage.fill('#3a1d26', { x: aim - 9, y: y + 9, width: 18, height: 3 });
    if (this.wait <= 0.1) this.prop('coin', aim, y + 24, { cell: PLAIN });
    for (let dot = y + 32; dot < table.y + 10; dot += 8) stage.speck('#fff6cd', aim, dot, 2);
  }
}
