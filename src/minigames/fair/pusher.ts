import { chance, clamp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point, Rect } from '../../core/types';
import type { MinigameSetup, Outcome } from '../minigame';
import type { Stage } from '../stage';
import { BAR, CROWN, DESK, drawPanels, drawPlate, FAR as BACK, FIN, FINS, FRAME, paintCabinet, paintFins, paintPanes, POCKET, seen, showcases } from './pusherArt';
import { GOLD, Stand, TOP } from './stand';

const COINS = 50;
const PAUSE = 0.24;
const PERIOD = 2;
/** Une pièce vue de biais : sa profondeur vaut cette part de sa largeur. */
const FLAT = 0.74;
const RADIUS = 6;
const STAR_RADIUS = 14;
/** Place que prend une pièce sur la tablette, et écart de profondeur au-delà duquel deux pièces ne se touchent pas. */
const [ROOM, FAR] = [79, 20];
const [PLAIN, GOLDEN, GIFT, STAR, CAPSULE] = [0, 1, 3, 4, 5];
/** Pièces rendues par ce qui tombe devant ; les autres ne rendent rien. */
const REFUND: Readonly<Record<number, number>> = { [GOLDEN]: 2, [GIFT]: 5, [STAR]: 10 };
/** Pièces à verser avant que Miaouss ne remette une capsule. */
const NEXT_CAPSULE = 60;
/** De temps en temps, Miaouss glisse un petit bonus sur le plateau. */
const TREAT = 7;
const FALL = 0.35;
/** Aller-retour du bec qui lâche les pièces, en secondes. */
const SWEEP = 5.2;
/** Tailles dessinées d'une pièce, du fond vers le bord. */
const SIZES = 4;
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
  /** Doigt posé : elles se versent l'une après l'autre. */
  private isPouring = false;
  private rest = LAST_PUSHES;
  private combo = { count: 0, age: 0 };

  private capsules = 0;
  private isFilled = false;

  constructor(setup: MinigameSetup) {
    super(setup, 'pusher');
  }

  protected get advice(): string {
    if (this.purse === 0) return 'Encore un petit effort, plateau…';
    return this.dropped === 0 ? 'Le bec va et vient : touchez pour lâcher, maintenez pour verser' : 'Lâchez quand le bec passe au bon endroit';
  }

  override get score(): string {
    return `${plural(this.purse, 'pièce')}\n${plural(this.capsules, 'capsule')}`;
  }

  // ── Machine ────────────────────────────────────────────────────────────────

  /** La tablette, vue de biais : le fond en haut, le bord devant. */
  private get table(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 44, 236);
    const low = height - 5 - DESK - POCKET;
    // Sur un écran haut, c'est surtout la tablette qui s'allonge.
    const wall = clamp((low - TOP - CROWN) * 0.33, 66, 104);
    const top = Math.round(TOP + CROWN + wall);
    return { x: Math.round((width - size) / 2), y: top, width: size, height: Math.round(Math.min(low - top, 236)) };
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
    return { kind, x, y, isUp, drop, radius: kind === STAR || kind === CAPSULE ? STAR_RADIUS : RADIUS };
  }

  /** Au départ, la tablette est déjà bien garnie ; à la première image, une fois la scène à sa taille. */
  private fill(): void {
    if (this.isFilled) return;
    this.isFilled = true;
    const { x, y, width, height } = this.table;
    const room = height * (1 - MIDDLE - STROKE);
    const count = Math.round((width * room) / ROOM);
    const spot = (): [number, number] => [randomBetween(x + 8, x + width - 8), y + height - randomBetween(6, room)];
    this.coins.push(this.coin(STAR, x + width * randomBetween(0.35, 0.65), y + height * 0.68));
    // La capsule attend plus au fond, sur un côté : il faut la pousser jusqu'au bord.
    this.coins.push(this.coin(CAPSULE, x + width * (chance(0.5) ? randomBetween(0.24, 0.38) : randomBetween(0.62, 0.76)), y + height * randomBetween(0.78, 0.86)));
    for (let i = 0; i < count; i++) this.coins.push(this.coin(i % 14 === 0 ? GOLDEN : i % 45 === 1 ? GIFT : PLAIN, ...spot()));
    for (let i = 0; i < 160; i++) this.jostle(true, y + height * (MIDDLE + STROKE));
  }

  /** Où est le bec : il balaie toute la largeur, à allure presque égale. */
  private get aim(): number {
    const { x, width } = this.table;
    const turn = Math.abs((((this.time / SWEEP) % 1) * 2) - 1);
    return lerp(x + 14, x + width - 14, lerp(turn, turn * turn * (3 - 2 * turn), 0.4));
  }

  press(): void {
    this.isPouring = true;
    this.insert();
  }

  release(): void {
    this.isPouring = false;
  }

  strike(): void {
    this.insert();
  }

  private insert(): void {
    if (!this.isOn || this.wait > 0 || this.purse === 0) return;
    this.purse--;
    this.dropped++;
    this.wait = PAUSE;
    const { y, height } = this.table;
    this.coins.push(this.coin(PLAIN, this.aim, y + height * 0.05, true, FALL));
    this.play('pickup', 0.9, 0.4);
    if (this.dropped % NEXT_CAPSULE === 0 && !this.coins.some(({ kind }) => kind === CAPSULE)) this.coins.push(this.coin(CAPSULE, randomBetween(this.table.x + 40, this.table.x + this.table.width - 40), y + height * 0.05, true, FALL + 0.35));
    if (this.dropped % TREAT !== 0) return;
    const hasStar = this.coins.some(({ kind }) => kind === STAR);
    const kind = this.dropped % (TREAT * 3) === 0 && !hasStar ? STAR : pick([GOLDEN, GOLDEN, GIFT])!;
    const { x, width } = this.table;
    this.coins.push(this.coin(kind, randomBetween(x + 30, x + width - 30), y + height * 0.05, true, FALL + 0.35));
  }

  protected tick(dt: number, isOn: boolean): void {
    this.fill();
    this.wait = Math.max(0, this.wait - dt);
    if (this.isPouring) this.insert();
    if ((this.combo.age += dt) > 0.8) this.combo.count = 0;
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
    this.falling = this.falling.filter(({ age }) => age < 0.26);
    if (isOn && this.purse === 0 && (this.rest -= dt) <= 0) this.end();
    else if (this.purse > 0) this.rest = LAST_PUSHES;
  }

  /** Les pièces se poussent les unes les autres, sans élan : seul le plateau les fait avancer. */
  private jostle(isSetup: boolean, plate = this.plate): void {
    const { table, gutter } = this;
    // Rangées du fond vers le bord : chacune ne regarde que ses proches.
    const coins = this.coins.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 0; i < coins.length; i++) {
        const a = coins[i]!;
        if (a.drop > 0) continue;
        for (let j = i + 1; j < coins.length; j++) {
          const b = coins[j]!;
          if (b.y - a.y > FAR) break;
          if (b.drop > 0 || a.isUp !== b.isUp) continue;
          const [dx, dy] = [b.x - a.x, (b.y - a.y) / FLAT];
          const reach = a.radius + b.radius - 1;
          const square = dx * dx + dy * dy;
          if (square >= reach * reach || square === 0) continue;
          const gap = Math.sqrt(square);
          const push = ((reach - gap) / gap) * 0.5;
          // La grande étoile est lourde : elle cède moins.
          const share = a.radius === b.radius ? 0.5 : a.radius > b.radius ? 0.38 : 0.62;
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
        // Avant le départ, rien ne tombe : ni pièce ni lot perdus pendant le décompte. La capsule part même un peu en retrait.
        if (isSetup || !this.isOn) coin.y = Math.min(coin.y, table.y + table.height - (coin.radius === STAR_RADIUS ? 13 : 0.5));
        // Les barres ramènent vers le milieu ce qui longe les parois ; les cloisons partagent le bord.
        const inset = coin.radius + BAR.wide * clamp((coin.y - gutter + BAR.long) / BAR.long, 0, 1);
        if (coin.isUp || isSetup || coin.y < gutter) coin.x = clamp(coin.x, table.x + (coin.isUp ? coin.radius : inset), table.x + table.width - (coin.isUp ? coin.radius : inset));
        if (coin.isUp || coin.y < table.y + table.height - FIN * 0.8) continue;
        for (const share of FINS) {
          const gap = coin.x - table.x - (table.width / 2) * (1 + share);
          if (Math.abs(gap) < coin.radius + 3) coin.x += (Math.sign(gap) || 1) * (coin.radius + 3 - Math.abs(gap));
        }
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
    const at = { x, y: y - 8 };
    const { count } = this.combo;
    const refund = REFUND[kind] ?? 0;
    this.purse += refund;
    const news = kind === CAPSULE ? 'Une capsule !' : `${kind === STAR ? 'L’étoile ! ' : ''}${refund > 0 ? `+${refund} pièces` : count === 5 ? 'Avalanche !' : ''}`;
    if (news) this.effects.say(news, kind === GIFT ? '#a4f0e0' : '#ffe873', refund > 4 || kind === CAPSULE ? 21 : 17, at);
    this.play('pickup', 1.2 + Math.min(8, count) * 0.08, 0.6);
    if (count >= 20) this.achieve('master');
    if (kind === CAPSULE) this.capsules++;
    if (kind === STAR || kind === CAPSULE) {
      this.effects.burst(GOLD, at, 40, 200);
      this.play('evolve', 1.4, 0.6);
    } else this.effects.burst(GOLD, at, kind === GOLDEN ? 12 : 4, 90);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    this.fill();
    const { stage, table, plate } = this;
    const { width, height } = stage;
    stage.still('machine', (still) => this.setMachine(still));
    const sorted = [...this.coins].sort((a, b) => a.y - b.y);
    for (const coin of sorted) if (!coin.isUp) this.drawCoin(coin);
    // Le poussoir, par-dessus ce qu'il pousse.
    drawPlate(stage, table, seen(table, 0, plate).y);
    for (const coin of sorted) if (coin.isUp) this.drawCoin(coin);
    for (const one of this.falling) this.drawCoin(one);
    stage.still('fins', (still) => paintFins(still, table, this.gutter));
    this.drawSpout();
    drawPanels(stage, table, TOP, this.purse, this.capsules, this.isPouring || this.wait > PAUSE - 0.12);
    this.prop('coin', table.x + 13, table.y + table.height + POCKET + 27, { cell: GOLDEN * SIZES + SIZES - 1 });
    const span = table.width / 2 + 9 + FRAME;
    this.bulbs([-1, 1].flatMap((side) => Array.from({ length: 5 }, (_, n) => ({ x: width / 2 + side * (span - 5), y: TOP + 46 + n * 44 })).filter(({ y }) => y < table.y + table.height)));
    // À côté de la machine s'il y a la place ; sinon devant, tout petits pour ne rien cacher.
    const isWide = width / 2 - span > 44;
    const side = isWide ? (width / 2 - span) / 2 : 14;
    const scale = isWide ? 2 : 1;
    const ground = isWide ? height - 24 : height - 1;
    this.watch(this.host, side, ground, this.combo.count > 2, { scale });
    this.watch(this.friend, width - side, ground, this.combo.count > 2, { scale });
  }

  /** La machine laquée de Miaouss, posée dans le pré. */
  private setMachine(still: Stage): void {
    const { table } = this;
    const { width } = still;
    const foot = table.y + table.height + POCKET + DESK;
    const [left, right] = [table.x - 9 - FRAME, table.x + table.width + 9 + FRAME];
    this.meadow(still, TOP + 56, left > 60 ? [this.decor('lantern', left / 2, 172), this.decor('planter', width - left / 2, 168), this.decor('decor_flower', left / 2 + 26, foot - 60, 1), this.decor('decor_flower', width - left / 2 - 20, foot - 66, 3)] : []);
    still.fill('rgb(29 20 51 / 27%)', { x: left + 8, y: foot - 5, width: right - left + 4, height: 10 });
    still.fill('rgb(29 20 51 / 27%)', { x: right, y: TOP + 14, width: 11, height: foot - TOP - 19 });
    paintCabinet(still, table, TOP, this.gutter);
    showcases(table).forEach(({ x, y }, i) => this.prop('capsule', x, y + 5, { cell: i % 5, scale: 0.8 }, still));
    paintPanes(still, table);
  }

  protected override get summary(): string {
    return this.capsules > 0 ? `${plural(this.capsules, 'capsule')} pour ${plural(this.dropped, 'pièce')} !` : `${plural(this.dropped, 'pièce')}, et pas de capsule cette fois.`;
  }

  protected override get prizes(): Pick<Outcome, 'capsules'> {
    return { capsules: Array.from({ length: this.capsules }, () => 'exclusive') };
  }

  private drawCoin({ kind, x, y, drop, isUp }: Coin): void {
    if (drop > FALL) return;
    const { table } = this;
    const at = seen(table, x, y);
    const share = Math.max(0, drop / FALL);
    const lift = share ** 2 * (table.y - TOP - CROWN - 22);
    // En tombant, elle ricoche à peine d'un clou à l'autre.
    const sway = Math.sin(share * 14) * 3 * share;
    const rise = isUp ? 9 : 0;
    if (kind === STAR || kind === CAPSULE) {
      this.stage.shadow(at.x, at.y + 3 - rise, 12);
      this.prop(kind === STAR ? 'nugget' : 'capsule', at.x, at.y + 11 - lift - rise);
      return this.glitter({ x: at.x - 14, y: at.y - 18 - rise, width: 28, height: 25 }, 5);
    }
    const size = clamp(Math.floor(((at.scale - BACK) / (1 - BACK)) * SIZES), 0, SIZES - 1);
    this.prop('coin', at.x + sway, at.y + 7 - lift - rise, { cell: kind * SIZES + size });
  }

  /** Le rail et son bec d'or, qui ne s'arrête jamais. */
  private drawSpout(): void {
    const { stage, table } = this;
    const { x } = seen(table, this.aim, table.y);
    const y = TOP + CROWN + 1;
    const half = (table.width / 2) * BACK;
    stage.fill('#5d6699', { x: stage.width / 2 - half, y: y + 4, width: half * 2, height: 3 });
    stage.fill('#c2cdf0', { x: stage.width / 2 - half, y: y + 4, width: half * 2, height: 1 });
    if (this.purse > 0) for (let dot = y + 40; dot < table.y - 2; dot += 9) stage.speck('#fff6cd', x, dot, 2);
    if (this.purse > 0 && this.wait <= 0.1) this.prop('coin', x, y + 38, { cell: SIZES - 1 });
    this.prop('spout', x, y + 32, { squash: this.wait > PAUSE - 0.12 ? 0.14 : 0 });
  }
}
