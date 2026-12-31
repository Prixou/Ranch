import { chance, clamp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { CapsuleKind, Point } from '../../core/types';
import type { MinigameSetup, Outcome } from '../minigame';
import type { Stage } from '../stage';
import { DEN, DEPTH, FLOOR, LAMPS, RAM, REEL, SCREENS, seen, SIZES, TALL, TEN, WIDE } from './pusherArt';
import { GEM, GOLDEN, MEDAL, mostMissing, newPiece, type Piece, PLAIN, POD, PusherTable, radiusOf, STAR, TICKET } from './pusherTable';
import { GOLD, Stand, TOP } from './stand';

/** Le temps entre deux pièces versées. */
const PAUSE = 0.24;
/** Aller-retour du poussoir, et sa course. */
const PERIOD = 2.3;
const [NEAR, FAR] = [36, 64];
/** Les pièces tombent tout au fond, contre la paroi, loin du bord du poussoir. */
const BACK = 8;
/** Aller-retour du bec, en secondes, et chute d'une pièce jusqu'au poussoir. */
const SWEEP = 5.4;
const FALL = 0.5;
/** Hauteur d'où elle part, et celle des anneaux. */
const [MOUTH, RINGS] = [FLOOR + 82, FLOOR + 40];
const RING_AT = [-56, 0, 56] as const;
const RING_WIDTH = 9;
/** Épaisseur d'un étage de pièces. */
const STEP = 2;
/** Hauteur que la barre du jeu peut cacher, sur un téléphone couché. */
const BAR = 58;
/** L'anneau allumé change de place. */
const RING_TIME = 4.5;
/** Pièces pour allumer une ampoule, et pour que les rouleaux tournent ; un anneau en vaut deux de plus. */
const PER_LAMP = 6;
const LIGHTS = LAMPS.length * PER_LAMP;
const RING_BONUS = 2;
/** Une pièce versée sur tant : Pépite regarnit la machine de ce qui y manque le plus. */
const RESTOCK = 14;
/** Ce que vaut ce qui tombe devant, rendu en entier au gobelet. */
const WORTH: Readonly<Record<number, number>> = { [PLAIN]: 1, [GOLDEN]: 3, [GEM]: 6 };
/** Cagnotte : ce qu'elle vaut au départ et au plus. */
const [POT, POT_MAX] = [20, 50];
const WALL_TIME = 10;
const MEDALS = 8;
/** Moments où s'arrêtent les trois rouleaux ; le dernier se fait attendre quand les deux premiers vont ensemble. */
const STOPS = [0.8, 1.3, 1.9] as const;
const SUSPENSE = 1.1;
/** La dernière pièce lâchée, le poussoir fait encore quelques allers-retours. */
const LAST_PUSHES = PERIOD * 2.2;
const KEEP_EVERY = 3;
/** En dessous, une visite ne compte pas pour une partie. */
const REAL_PLAY = 25;

/** Les symboles des rouleaux, dans l'ordre de leur planche, et ce que valent trois pareils. */
const PRIZES = [
  { name: 'Pluie de pièces !', weight: 30 },
  { name: 'LE GROS LOT !', weight: 5 },
  { name: 'Les côtés se ferment !', weight: 17 },
  { name: 'Une médaille arrive !', weight: 10 },
  { name: 'Une capsule arrive !', weight: 8 },
] as const;
const [RAIN, JACKPOT, SHIELD, BADGE, CAPSULE] = [0, 1, 2, 3, 4];
/** Le reste du temps, deux symboles pareils : une petite pluie. */
const PAIR = 47;
const POD_NAMES = ['Capsule bleue', 'Capsule rouge', 'CAPSULE DORÉE'] as const;

interface Falling extends Piece {
  y: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  isWon: boolean;
}

interface Spin {
  age: number;
  result: readonly [number, number, number];
}

/** La machine de Pépite : le poussoir va et vient, tout s'entasse et finit par tomber. Rien ne s'y perd d'une partie à l'autre. */
export class CoinPusher extends Stand {
  override readonly sight = { width: WIDE, height: TALL + TOP, least: 300 };
  private readonly table = new PusherTable();
  private falling: Falling[] = [];
  private cup: number;
  private pot = POT;
  private charge = 0;
  private medals = new Set<number>();
  private won: CapsuleKind[] = [];
  /** Monnaie de la fête trouvée dans les capsules, remise à la fin. */
  private purse = 0;
  private poured = 0;
  /** Versées pendant cette partie, et ce qui en est tombé. */
  private visit = { poured: 0, coins: 0, medals: 0 };

  private wait = 0;
  /** Doigt posé : elles se versent l'une après l'autre ; `queue` : celles du bouton ×10. */
  private isPouring = false;
  private queue = 0;
  private rest = LAST_PUSHES;
  private combo = { count: 0, age: 0 };
  private phase = 0;
  private plate = NEAR;
  private walls = 0;
  private ring = { at: 1, age: 0, glow: 0 };
  private spin: Spin | null = null;
  private spins = 0;
  private reels: readonly number[] = [RAIN, JACKPOT, CAPSULE];
  private rain: { kind: number; sort: number; x: number; in: number }[] = [];
  private glee = 0;
  private keepIn = KEEP_EVERY;

  constructor(setup: MinigameSetup) {
    super(setup, 'pusher');
    const saved = setup.pusher;
    // Le gobelet a déjà reçu tous les seaux achetés ; un essai en a un.
    this.cup = saved?.cup ?? setup.content.fair.pusher.bucket;
    if (saved) {
      this.table.restore(saved.pieces);
      this.pot = Math.max(POT, saved.pot);
      this.charge = saved.charge;
      this.medals = new Set(saved.medals);
      this.won = [...saved.won];
      this.purse = saved.purse;
      this.poured = saved.poured;
    }
    if (this.table.pieces.length === 0) this.table.fill(FAR, plateAt);
    this.keep();
  }

  // ── D'une partie à l'autre ─────────────────────────────────────────────────

  private keep(): void {
    this.keepIn = KEEP_EVERY;
    const { table, cup, pot, charge, medals, won, purse, poured } = this;
    // Ce qui est encore en l'air compte comme arrivé.
    const flying = this.rain.map(({ kind, sort, x }) => newPiece(kind, sort, x, 14, true));
    const pieces = [...table.snapshot(), ...flying.flatMap(({ kind, sort, x, z }) => [kind * 10 + sort, Math.round(x * 10), z * 10, 4])];
    this.setup.keepPusher?.({ pieces, cup, pot, charge, medals: [...medals], won: [...won], purse, poured });
  }

  /** On s'arrête quand on veut : le gobelet et la machine attendent. */
  quit(): Outcome | null {
    if (this.won.length === 0 && this.purse === 0 && this.visit.poured < REAL_PLAY) {
      this.keep();
      return null;
    }
    this.finish();
    return this.outcome;
  }

  protected override finish(): void {
    super.finish();
    // Les lots sont remis : ils quittent la machine.
    this.won = [];
    this.purse = 0;
    this.keep();
  }

  protected get advice(): string {
    if (this.spin) return this.reels[0] === this.reels[1] && this.spin.age > STOPS[1] ? 'Encore un pareil…' : 'Les rouleaux tournent !';
    if (this.cup === 0) return this.falling.length > 0 || this.rain.length > 0 ? 'Ça tombe encore !' : 'Plus de pièces… Les dernières poussées !';
    if (this.walls > 0) return `Côtés fermés : encore ${Math.ceil(this.walls)} s`;
    return this.visit.poured === 0 ? 'Touchez, ou maintenez pour verser' : 'Visez l’anneau allumé !';
  }

  override get score(): string {
    return `${plural(this.cup, 'pièce')}\n${this.medals.size} / ${MEDALS} médailles`;
  }

  protected override get summary(): string {
    const { coins, medals } = this.visit;
    const gains = [coins > 0 && plural(coins, 'pièce regagnée', 'pièces regagnées'), medals > 0 && plural(medals, 'nouvelle médaille', 'nouvelles médailles')].filter(Boolean).join(' et ');
    const cup = this.cup > 0 ? `Il vous reste ${plural(this.cup, 'pièce')} dans le gobelet. La machine reste comme vous la laissez : tout sera là à votre retour.` : 'La machine reste comme elle est : rachetez un seau, et vous reprenez là où vous en étiez.';
    return `${gains ? `${gains}. ` : ''}${cup}`;
  }

  protected override get prizes(): Pick<Outcome, 'capsules' | 'purse'> {
    return { capsules: [...this.won], purse: this.purse };
  }

  // ── Verser ─────────────────────────────────────────────────────────────────

  /** Coin du meuble dans la scène : il est posé au bas de l'écran. */
  private get corner(): Point {
    const { width, height } = this.stage;
    return { x: Math.round((width - WIDE) / 2), y: Math.round(height - TALL - clamp((height - TALL - TOP) * 0.2, 0, 16)) };
  }

  /** Coin de l'enseigne : sur un écran trop bas, elle se pose à côté du meuble pour que les rouleaux se voient toujours. */
  private get sign(): Point {
    const { corner } = this;
    return this.isSplit ? { x: Math.round((corner.x - WIDE) / 2), y: BAR + 10 } : corner;
  }

  private get isSplit(): boolean {
    const { x, y } = this.corner;
    return y + REEL.y < BAR && x >= WIDE + 4;
  }

  press(point: Point): void {
    const { x, y } = this.corner;
    const [dx, dy] = [point.x - x, point.y - y];
    if (dx > TEN.x && dx < TEN.x + TEN.width + 14 && dy > TEN.y) return this.pourTen();
    this.isPouring = true;
    this.queue = 0;
    this.insert();
  }

  private pourTen(): void {
    if (!this.isOn) return;
    this.queue = Math.min(this.cup, this.queue + 10);
    this.play('pet', 1.3, 0.4);
  }

  release(): void {
    this.isPouring = false;
  }

  strike(): void {
    this.isPouring = true;
    this.insert();
  }

  /** Où est le bec : il balaie toute la largeur, à allure presque égale. */
  private get aim(): number {
    const turn = Math.abs((((this.time / SWEEP) % 1) * 2) - 1);
    return lerp(-84, 84, lerp(turn, turn * turn * (3 - 2 * turn), 0.4));
  }

  private insert(): void {
    if (!this.isOn || this.wait > 0 || this.cup === 0) return;
    this.cup--;
    this.poured++;
    this.visit.poured++;
    this.queue = Math.max(0, this.queue - 1);
    this.wait = PAUSE;
    this.drop(PLAIN, Math.floor(Math.random() * 3), this.aim, FALL);
    this.charge++;
    this.play('pickup', 0.9, 0.3);
    if (this.poured % RESTOCK === 0) this.restock(this.table.count(TICKET) === 0 && chance(this.setup.content.fair.pusher.ticket) ? TICKET : mostMissing(this.table));
  }

  private restock(kind: number): void {
    if (kind === TICKET) this.announce();
    this.rain.push({ kind, sort: this.sortOf(kind), x: randomBetween(-62, 62), in: 0.3 });
  }

  /** Le ticket d'or n'arrive que de temps en temps, et jamais deux à la fois. */
  private announce(): void {
    this.glee = 2;
    this.effects.say('UN TICKET D’OR !', '#ffe873', 24, { x: this.corner.x + WIDE / 2, y: Math.max(TOP + 30, this.corner.y + 100) });
    this.play('fanfare', 1.7, 0.6);
  }

  private sortOf(kind: number): number {
    if (kind === GEM || kind === PLAIN || kind === GOLDEN) return Math.floor(Math.random() * 3);
    if (kind === MEDAL) return this.nextMedal();
    // Une capsule rouge à la fois, et une dorée de temps en temps.
    if (kind === POD) return this.table.pieces.some((one) => one.kind === POD && one.sort > 0) || chance(0.55) ? 0 : chance(0.12) ? 2 : 1;
    return 0;
  }

  /** Le plus souvent une médaille qui manque. */
  private nextMedal(): number {
    const missing = Array.from({ length: MEDALS }, (_, i) => i).filter((i) => !this.medals.has(i));
    return missing.length > 0 && chance(0.45) ? pick(missing)! : Math.floor(Math.random() * MEDALS);
  }

  private drop(kind: number, sort: number, x: number, time: number): void {
    const one = newPiece(kind, sort, x, BACK, true, time);
    this.table.pieces.push(one);
  }

  // ── La machine tourne ──────────────────────────────────────────────────────

  protected tick(dt: number, isOn: boolean): void {
    this.wait = Math.max(0, this.wait - dt);
    this.walls = Math.max(0, this.walls - dt);
    this.glee = Math.max(0, this.glee - dt);
    if (this.isPouring || this.queue > 0) this.insert();
    if ((this.combo.age += dt) > 0.8) this.combo.count = 0;
    this.pushPlate(dt);
    this.turnRing(dt);
    this.pourRain(dt);
    this.turnReels(dt, isOn);
    for (const { piece, isWon } of this.table.spill()) {
      const out = piece.x < 0 ? -1 : 1;
      this.falling.push({ ...piece, y: FLOOR + piece.lift * STEP, vx: isWon ? 0 : out * 12, vy: 8, vz: isWon ? 34 : 0, age: 0, isWon });
      if (isWon) this.collect(piece);
      else this.lose(piece);
    }
    for (const one of this.falling) {
      one.age += dt;
      one.vy -= 420 * dt;
      one.x = clamp(one.x + one.vx * dt, -104, 104);
      one.y += one.vy * dt;
      one.z += one.vz * dt;
    }
    this.falling = this.falling.filter(({ age, y }) => age < 0.5 && y > 4);
    if (isOn && (this.keepIn -= dt) <= 0) this.keep();
    const isBusy = this.cup > 0 || this.spin !== null || this.spins > 0 || this.rain.length > 0;
    if (isBusy) this.rest = LAST_PUSHES;
    // Rien ne se termine : sans pièces, on s'en va, et la machine attend le prochain seau.
    else if (isOn && !this.outcome && (this.rest -= dt) <= 0) this.finish();
  }

  private pushPlate(dt: number): void {
    this.phase = (this.phase + dt / PERIOD) % 1;
    const wanted = plateAt(this.phase);
    const shift = wanted - this.plate;
    this.plate = wanted;
    for (const one of this.table.pieces) {
      if (one.drop <= 0) continue;
      const before = one.drop;
      one.drop -= dt;
      if (one.kind === PLAIN && before > RING_DROP && one.drop <= RING_DROP) this.passRing(one.x);
      if (one.drop > 0) continue;
      one.z = Math.min(one.z, this.plate - 4);
      this.table.land(one);
      one.lift = one.level;
      this.play('drop', one.kind > GEM ? 1.1 : 1.9, one.kind > GEM ? 0.5 : 0.28);
    }
    this.table.step(dt, this.plate, shift, this.walls > 0);
  }

  // ── Anneaux et rouleaux ────────────────────────────────────────────────────

  private turnRing(dt: number): void {
    const { ring } = this;
    ring.glow = Math.max(0, ring.glow - dt);
    if ((ring.age += dt) < RING_TIME) return;
    ring.at = (ring.at + (chance(0.5) ? 1 : 2)) % RING_AT.length;
    ring.age = 0;
  }

  private passRing(x: number): void {
    const { ring } = this;
    if (ring.glow > 0 || Math.abs(x - RING_AT[ring.at]!) > RING_WIDTH) return;
    ring.glow = 0.5;
    ring.age = RING_TIME - 0.5;
    this.charge += RING_BONUS;
    const at = this.at(x, RINGS, BACK);
    this.effects.burst(GOLD, at, 14, 110);
    this.effects.say('Dans l’anneau !', '#ffe873', 17, { x: at.x, y: at.y - 8 });
    this.play('bell', 1.6, 0.4);
  }

  private turnReels(dt: number, isOn: boolean): void {
    if (this.charge >= LIGHTS) {
      this.charge -= LIGHTS;
      this.spins++;
    }
    if (!this.spin && this.spins > 0 && isOn) {
      this.spins--;
      this.spin = { age: 0, result: this.draw3() };
      this.play('fanfare', 1.8, 0.3);
    }
    const { spin } = this;
    if (!spin) return;
    const before = spin.age;
    spin.age += dt;
    const { result } = spin;
    const last = STOPS[2] + (result[0] === result[1] ? SUSPENSE : 0);
    [STOPS[0], STOPS[1], last].forEach((stop, i) => before < stop && spin.age >= stop && this.play('drop', 1 + i * 0.2, 0.6));
    this.reels = result;
    if (spin.age < last + 0.35) return;
    this.spin = null;
    this.reward(result);
  }

  /** Trois rouleaux : trois symboles pareils, ou deux seulement. */
  private draw3(): readonly [number, number, number] {
    let roll = Math.random() * (PAIR + PRIZES.reduce((sum, { weight }) => sum + weight, 0));
    const at = PRIZES.findIndex(({ weight }) => (roll -= weight) < 0);
    if (at >= 0) return [at, at, at];
    const [twin, other] = [Math.floor(Math.random() * PRIZES.length), 1 + Math.floor(Math.random() * (PRIZES.length - 1))];
    const odd = (twin + other) % PRIZES.length;
    return pick([[twin, twin, odd], [twin, odd, twin], [odd, twin, twin]] as const)!;
  }

  private reward([a, b, c]: readonly [number, number, number]): void {
    const at = { x: this.corner.x + WIDE / 2, y: Math.max(TOP + 30, this.corner.y + 84) };
    if (a !== b || b !== c) {
      this.shower(3);
      this.effects.say('Petite pluie', '#fffdf5', 17, at);
      return this.play('pet', 1.3, 0.6);
    }
    this.glee = 2.4;
    this.effects.say(PRIZES[a]!.name, '#ffe873', a === JACKPOT ? 28 : 21, at);
    this.effects.burst([...GOLD, '#ffc4df', '#b8dcf8'], at, a === JACKPOT ? 70 : 36, 210);
    this.play('fanfare', a === JACKPOT ? 1.6 : 1.2, 0.8);
    if (a === RAIN) this.shower(8);
    else if (a === JACKPOT) {
      this.shower(this.pot);
      this.pot = POT;
    } else if (a === SHIELD) this.walls = WALL_TIME;
    else if (a === BADGE) this.restock(MEDAL);
    else this.rain.push({ kind: POD, sort: chance(0.1) ? 2 : chance(0.5) ? 1 : 0, x: randomBetween(-50, 50), in: 0.2 });
  }

  /** Des pièces tombent de partout, une sur six en or. */
  private shower(count: number): void {
    for (let i = 0; i < count; i++) this.rain.push({ kind: i % 6 === 5 ? GOLDEN : PLAIN, sort: Math.floor(Math.random() * 3), x: randomBetween(-86, 86), in: 0.2 + i * 0.075 });
  }

  private pourRain(dt: number): void {
    if (this.rain.length === 0) return;
    for (const one of this.rain) one.in -= dt;
    // Celles des rouleaux ne passent pas par les anneaux : elles tombent plus près de nous.
    for (const { kind, sort, x } of this.rain.filter((one) => one.in <= 0)) this.drop(kind, sort, x, FALL * 0.98 * RAIN_DROP);
    this.rain = this.rain.filter((one) => one.in > 0);
  }

  // ── Ce qui tombe ───────────────────────────────────────────────────────────

  private collect(piece: Piece): void {
    const { kind, sort } = piece;
    this.combo = { count: this.combo.count + 1, age: 0 };
    const { count } = this.combo;
    const at = this.at(piece.x, FLOOR, DEPTH);
    const worth = WORTH[kind] ?? 0;
    this.cup += worth;
    this.visit.coins += worth;
    this.play('pickup', 1.2 + Math.min(8, count) * 0.08, 0.5);
    if (count === 8) this.effects.say('Avalanche !', '#ffe873', 22, { x: at.x, y: at.y - 24 });
    if (count === 20) this.achieve('master');
    if (count >= 8) this.glee = 1;
    if (kind <= GEM) {
      if (worth > 1) this.effects.say(`+${worth}`, kind === GEM ? '#a4f0e0' : '#ffe873', 17, { x: at.x, y: at.y - 8 });
      return this.effects.burst(GOLD, at, kind === PLAIN ? 3 : 12, 90);
    }
    this.glee = 2;
    const news = kind === STAR ? this.catchStar() : kind === MEDAL ? this.catchMedal(sort) : kind === TICKET ? this.catchTicket() : this.catchPod(sort);
    this.effects.say(news, '#ffe873', 20, { x: this.corner.x + WIDE / 2, y: at.y - 30 });
    this.effects.burst(GOLD, at, 40, 200);
    this.play('fanfare', 1.4, 0.6);
  }

  private catchStar(): string {
    this.spins++;
    return 'Un tour de rouleaux !';
  }

  private catchPod(sort: number): string {
    const worth = this.setup.content.fair.pusher.pods[sort] ?? 0;
    this.purse += worth;
    this.keep();
    return `${POD_NAMES[sort] ?? POD_NAMES[0]} : +${worth}`;
  }

  /** Un objet au hasard, que l'on ne trouve que dans cette machine. */
  private catchTicket(): string {
    this.won.push('exclusive');
    this.keep();
    return 'LE TICKET D’OR !';
  }

  private catchMedal(sort: number): string {
    if (this.medals.has(sort)) {
      this.cup += 3;
      return 'En double : +3 pièces';
    }
    this.medals.add(sort);
    this.visit.medals++;
    const { size } = this.medals;
    if (size === MEDALS) {
      this.medals.clear();
      this.won.push('series');
      this.achieve('series');
      this.play('bell', 1, 1);
    }
    this.keep();
    return size === MEDALS ? 'LE GRAND LOT !' : `Médaille ${size} sur ${MEDALS} !`;
  }

  /** Tombée sur un côté : une pièce y nourrit la cagnotte, un lot revient plus tard. */
  private lose({ kind }: Piece): void {
    if (kind <= GEM) this.pot = Math.min(POT_MAX, this.pot + (WORTH[kind] ?? 0) / 8);
    this.play('drop', 0.6, 0.25);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** Un point de la machine, dans la scène. */
  private at(x: number, y: number, z: number): Point & { scale: number } {
    const spot = seen(x, y, z);
    return { ...spot, x: this.corner.x + spot.x, y: this.corner.y + spot.y };
  }

  protected paint(): void {
    const { stage, corner } = this;
    this.backdrop('fairground', (still) => this.setGround(still));
    stage.still('den', (still) => this.prop('den', corner.x + DEN.x + 107, corner.y + DEN.y + 214, {}, still));
    this.drawMedals();
    this.drawSpout();
    const share = clamp((this.plate - RAM.near) / (RAM.far - RAM.near), 0, 1);
    this.prop('ram', corner.x + RAM.x + RAM.width / 2, corner.y + RAM.y + RAM.height, { cell: Math.round(share * (RAM.count - 1)) });
    const order = ({ z, level, kind }: Piece): number => z + level * 8 + (kind > GEM ? 3 : 0);
    const pieces = [...this.table.pieces].sort((a, b) => order(a) - order(b));
    for (const one of pieces) if (one.isUp && one.drop <= 0) this.drawPiece(one, FLOOR + RAM.rise + one.lift * STEP);
    this.drawRings();
    for (const one of pieces) if (one.drop > 0) this.drawPiece(one, lerp(FLOOR + RAM.rise, MOUTH, clamp(one.drop / FALL, 0, 1) ** 1.7 * 0.96));
    for (const one of pieces) if (!one.isUp) this.drawPiece(one, FLOOR + one.lift * STEP);
    for (const one of this.falling) this.drawPiece(one, one.y);
    stage.still('fins', (still) => this.prop('den_front', corner.x + DEN.x + 107, corner.y + DEN.y + 214, {}, still));
    this.drawWalls();
    if (!this.isSplit) this.drawReels();
    stage.still('casing', (still) => this.setCasing(still));
    if (this.isSplit) this.drawReels();
    this.drawSign();
    this.drawPanel();
    this.drawWatchers();
  }

  /** Un coin de pré, et l'ombre du meuble. */
  private setGround(still: Stage): void {
    const { corner } = this;
    const { width, height } = still;
    const side = corner.x;
    const edge = Math.max(TOP + (side > 60 ? 116 : 56), corner.y - 14);
    this.meadow(still, edge, side > 60 ? [...(this.isSplit ? [] : [this.decor('lantern', side / 2, edge + 74)]), this.decor('planter', width - side / 2, edge + 70), this.decor('decor_flower', side / 2 + 26, height - 96, 1), this.decor('decor_flower', width - side / 2 - 20, height - 104, 3)] : [], side > 60 ? [[0, side - 6], [corner.x + WIDE + 6, width]] : [[0, width]]);
    const foot = corner.y + TALL - 4;
    const shade = new Path2D();
    for (const [i, [x, y]] of ([[corner.x + 8, foot - 8], [corner.x + WIDE - 4, foot - 60], [corner.x + WIDE + 40, foot - 42], [corner.x + WIDE + 44, foot - 12], [corner.x + WIDE + 14, foot + 7], [corner.x + 14, foot + 7]] as const).entries()) shade[i ? 'lineTo' : 'moveTo'](x, y);
    still.fill('rgb(29 20 51 / 27%)', shade);
  }

  private setCasing(still: Stage): void {
    const { x, y } = this.corner;
    this.prop('casing', x + WIDE / 2, y + TALL, {}, still);
    // Un reflet sur la vitre.
    for (const [at, wide] of [[30, 9], [44, 3]] as const) {
      const glint = new Path2D();
      glint.moveTo(x + at + 34, y + 84);
      glint.lineTo(x + at + 34 + wide, y + 84);
      glint.lineTo(x + at + wide - 14, y + 180);
      glint.lineTo(x + at - 14, y + 180);
      still.fill('rgb(255 255 255 / 7%)', glint);
    }
    this.setTitle(still, this.corner);
  }

  private setTitle(still: Stage, { x, y }: Point): void {
    still.text('POUSSE', x + 63, y + 33, { size: 19, color: '#ffe48d' });
    still.text('PIÈCES', x + 163, y + 33, { size: 19, color: '#ffe48d' });
  }

  /** L'enseigne et ses rouleaux, posées à côté : le haut du meuble, et sa plinthe d'or en dessous. */
  private drawSign(): void {
    if (!this.isSplit) return;
    const { x, y } = this.sign;
    const [head, base] = [81, 9];
    this.stage.still('sign', (still) => { this.prop('casing', WIDE / 2, TALL, {}, still); this.setTitle(still, { x: 0, y: 0 }); }, { x, y, width: WIDE, height: head });
    this.stage.still('plinth', (still) => this.prop('casing', WIDE / 2, base, {}, still), { x, y: y + head, width: WIDE, height: base });
  }

  private drawPiece({ kind, sort, x, z }: Piece, height: number): void {
    const { x: left, y: top, scale } = this.at(x, height, z);
    if (kind === PLAIN || kind === GOLDEN) {
      const size = clamp(Math.round(((scale - 0.74) / 0.26) * (SIZES - 1)), 0, SIZES - 1);
      return void this.prop('chip', left, top + 10, { cell: (kind * 3 + sort % 3) * SIZES + size });
    }
    const [id, sink] = kind === GEM ? ['gem', 8] : kind === MEDAL ? ['medal', 11] : kind === STAR ? ['lucky', 9] : kind === TICKET ? ['ticket', 15] : ['pod', 11];
    if (kind !== MEDAL) this.stage.shadow(left + 2, top + 2, radiusOf({ kind } as Piece) * 0.95);
    this.prop(id, left, top + sink, { cell: sort });
    if (kind > GEM) this.glitter({ x: left - 12, y: top - 16, width: 24, height: 22 }, 5);
  }

  /** Les huit médailles accrochées au fond : celles que l'on a brillent, les autres se devinent. */
  private drawMedals(): void {
    const { x, y } = this.corner;
    for (let i = 0; i < MEDALS; i++) this.prop('medal_small', x + WIDE / 2 + (i - 3.5) * 19, y + 103 + Math.abs(i - 3.5) * -1.2, { cell: i, alpha: this.medals.has(i) ? 1 : 0.24 });
  }

  private drawSpout(): void {
    const at = this.at(this.aim, MOUTH, BACK);
    const isOut = this.cup > 0 && this.wait <= 0.08;
    if (isOut) this.prop('chip', at.x, at.y + 11, { cell: 1 });
    this.prop('nozzle', at.x, at.y + 4, { squash: this.wait > PAUSE - 0.12 ? 0.12 : 0 });
  }

  private drawRings(): void {
    const { ring, time } = this;
    RING_AT.forEach((x, i) => {
      const at = this.at(x, RINGS, BACK);
      const isLit = i === ring.at && (ring.glow <= 0 || Math.floor(time * 14) % 2 === 0);
      if (isLit) {
        for (const radius of [22, 15]) {
          const halo = new Path2D();
          halo.arc(at.x, at.y, radius, 0, Math.PI * 2);
          this.stage.fill('rgb(255 232 115 / 14%)', halo);
        }
      }
      this.prop('ring', at.x, at.y + 13, { cell: isLit ? 1 : 0, squash: i === ring.at && ring.glow > 0 ? ring.glow * 0.4 : 0 });
    });
  }

  /** Les côtés fermés : une barrière de lumière au-dessus des trous. */
  private drawWalls(): void {
    if (this.walls <= 0 || (this.walls < 4 && Math.floor(this.time * 6) % 2)) return;
    for (const side of [-1, 1]) {
      const [far, near] = [this.at(side * 85, FLOOR, 122), this.at(side * 85, FLOOR, DEPTH)];
      const [farTop, nearTop] = [this.at(side * 85, FLOOR + 16, 122), this.at(side * 85, FLOOR + 16, DEPTH)];
      const wall = new Path2D();
      wall.moveTo(far.x, far.y);
      wall.lineTo(near.x, near.y);
      wall.lineTo(nearTop.x + side * 3, nearTop.y);
      wall.lineTo(farTop.x + side * 3, farTop.y);
      this.stage.fill('rgb(143 224 255 / 55%)', wall);
    }
  }

  private drawReels(): void {
    const { stage, sign, spin } = this;
    for (let i = 0; i < 3; i++) {
      const [x, y] = [sign.x + REEL.x + i * (REEL.size + REEL.gap), sign.y + REEL.y];
      const stop = i < 2 ? STOPS[i]! : STOPS[2] + (spin && spin.result[0] === spin.result[1] ? SUSPENSE : 0);
      const left = spin ? Math.max(0, stop - spin.age) : 0;
      stage.fill('#fdf2e2', { x, y, width: REEL.size, height: REEL.size });
      const roll = left * 9;
      const [turn, part] = [Math.floor(roll), roll % 1];
      const shown = this.reels[i]!;
      for (const [row, offset] of [[0, 0], [1, -1]] as const) {
        const cell = (shown + turn + row + PRIZES.length * 9) % PRIZES.length;
        const foot = y + REEL.size + Math.round((part + offset) * REEL.size);
        if (part === 0 && row === 1) continue;
        this.prop('symbol', x + REEL.size / 2, foot, { cell });
      }
      stage.fill('rgb(42 21 32 / 34%)', { x, y, width: REEL.size, height: 3 });
      stage.fill('rgb(42 21 32 / 20%)', { x, y: y + 3, width: REEL.size, height: 2 });
      stage.fill('rgb(42 21 32 / 26%)', { x, y: y + REEL.size - 3, width: REEL.size, height: 3 });
    }
  }

  /** Compteurs, voyants et boutons. */
  private drawPanel(): void {
    const { stage, corner, sign, time } = this;
    const [left, right] = SCREENS.map((one) => ({ x: sign.x + one.x, y: sign.y + one.y })) as [Point, Point];
    this.prop('chip', left.x + 9, left.y + 22, { cell: 3 * SIZES + 2 });
    stage.text(String(this.cup), left.x + 29, left.y + 13, { size: 17, color: this.cup > 10 ? '#ffe48d' : '#ff9a8c' });
    this.prop('symbol', right.x + 10, right.y + 23, { cell: JACKPOT, scale: 1 });
    stage.text(String(Math.floor(this.pot)), right.x + 33, right.y + 13, { size: 17, color: '#a4f0e0' });
    const lit = this.spin ? (Math.floor(time * 10) % 2 ? LAMPS.length : 0) : this.charge / PER_LAMP;
    LAMPS.forEach(({ x, y }, i) => i < Math.floor(lit) && this.prop('bulb', sign.x + x, sign.y + y + 5, { cell: 0 }));
    const isDown = this.isPouring || this.wait > PAUSE - 0.12;
    this.prop('go', corner.x + 113, corner.y + 331, { cell: isDown ? 1 : 0 });
    stage.text('LANCER', corner.x + 113, corner.y + (isDown ? 313 : 310), { size: 20, color: '#fffdf5' });
    this.prop('ten', corner.x + 191, corner.y + 331, { cell: this.queue > 0 ? 1 : 0 });
    stage.text('×10', corner.x + 191, corner.y + (this.queue > 0 ? 313 : 310), { size: 17, color: '#fffdf5' });
    // Ce que contiennent les capsules ; un ticket gagné vient se poser devant.
    this.prop('pod', corner.x + 26, corner.y + 330, { cell: 1, alpha: this.purse > 0 ? 1 : 0.45 });
    stage.text(`+${this.purse}`, corner.x + 52, corner.y + 314, { size: this.purse > 99 ? 12 : 15, color: '#fffdf5' });
    if (this.won.length > 0) this.prop('ticket', corner.x + 26, corner.y + 336);
  }

  /** Pépite et l'ami : de chaque côté s'il y a la place, sinon perchés sur le meuble. */
  private drawWatchers(): void {
    const { stage, corner } = this;
    const isGlad = this.glee > 0;
    if (corner.x > 44) {
      for (const [player, x] of [[this.host, corner.x / 2], [this.friend, stage.width - corner.x / 2]] as const) this.watch(player, x, stage.height - 24, isGlad);
      return;
    }
    if (corner.y < TOP + 34) return;
    for (const [player, x] of [[this.host, 66], [this.friend, 160]] as const) this.creature(player, corner.x + x, corner.y + 16, { state: isGlad ? 'happy' : 'idle', scale: 1 });
  }
}

/** Avancée du poussoir à ce moment de son aller-retour. */
const plateAt = (phase: number): number => lerp(NEAR, FAR, (1 - Math.cos(phase * Math.PI * 2)) / 2);

/** Moment de la chute où une pièce passe à la hauteur des anneaux ; celles de la pluie partent d'en dessous. */
const RING_DROP = FALL * ((RINGS - FLOOR - RAM.rise) / ((MOUTH - FLOOR - RAM.rise) * 0.96)) ** (1 / 1.7);
const RAIN_DROP = RING_DROP / FALL;
