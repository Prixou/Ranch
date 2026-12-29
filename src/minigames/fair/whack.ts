import { chance, clamp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import { FINALE, type MinigameSetup } from '../minigame';
import type { Prop, Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 45;
/** Dernières secondes : ils sortent de partout. */
const RISE = 0.2;
const DUCK = 0.24;
/** Combien de temps ils restent dehors, au début puis à la fin. */
const STAY = [1.6, 1.15] as const;
/** Temps entre deux sorties, au début puis à la fin. */
const PAUSE = [0.85, 0.6] as const;
const RUSH_PAUSE = 0.46;
/** Jamais plus de monde dehors à la fois. */
const CROWD = 4;
/** On touche encore celui qui vient tout juste de rentrer la tête. */
const MERCY = 0.14;
const COMBOS = [[12, 3], [5, 2]] as const;
const SWING = 0.15;
/** Tapé, il reste sonné un instant avant de disparaître. */
const STUN = 0.24;
/** Bord d'herbe sous le stand. */
const APRON = 14;
/** Farandoles : des trous qui se suivent, l'un après l'autre. */
const PARADES = [[0, 1, 2, 5, 8], [6, 7, 8, 5, 2], [0, 3, 6, 7, 8], [2, 4, 6], [0, 4, 8], [1, 3, 7, 5], [3, 4, 5]] as const;
const EARTH = ['#a0663f', '#d8a56b', '#5a3524'];

const KINDS = {
  plain: { species: 'pokemon_0050', hits: 1, points: 1, stay: 1 },
  gold: { species: 'pokemon_0050', hits: 1, points: 3, stay: 0.85 },
  trio: { species: 'pokemon_0051', hits: 3, points: 5, stay: 1.9 },
  friend: { species: 'pokemon_0133', hits: 1, points: -3, stay: 1.15 },
} as const;

interface Mole {
  kind: keyof typeof KINDS;
  hole: number;
  age: number;
  stay: number;
  hits: number;
  /** Moment où il a commencé à rentrer. */
  leftAt: number | null;
  dizzy: number;
  /** Moment du dernier coup reçu. */
  struck: number | null;
  isDown: boolean;
}

/** Le stand de Forgerette : un plateau de gazon percé de neuf trous, un maillet de bois. */
export class WhackMole extends Stand {
  private moles: Mole[] = [];
  private wait = 0.3;
  private parade: number[] = [];
  private nextParade = 9;
  private combo = 0;
  private hits = 0;
  private trios = 0;
  private isGentle = true;
  private blow: { at: Point; age: number; isHit: boolean } | null = null;
  /** Où se trouve la souris ; rien au doigt. */
  private pointer: Point | null = null;

  constructor(setup: MinigameSetup) {
    super(setup, 'whack', PLAY_TIME);
  }

  private get bonus(): number {
    return COMBOS.find(([needed]) => this.combo >= needed)?.[1] ?? 1;
  }

  protected override get bouquet(): string {
    return 'Ils sortent de partout !';
  }

  protected get advice(): string {
    if (this.isRush) return 'Tapez, tapez, tapez !';
    return this.bonus > 1 ? `${this.combo} coups de suite : points ×${this.bonus} !` : 'Tapez les Taupiqueur, mais pas Évoli !';
  }

  // ── Terrain ────────────────────────────────────────────────────────────────

  /** Le stand tout entier : plateau, rangées de trous et façade. */
  private get booth(): { x: number; width: number; top: number; row: number; front: number; hasCanopy: boolean } {
    const { width, height } = this.stage;
    const size = Math.min(width - 10, 340);
    const front = height < 260 ? 22 : 36;
    const hasCanopy = height >= 290;
    const above = !hasCanopy ? (width > 400 ? 6 : 42) : width > 400 ? 58 : 128;
    const row = Math.round(clamp((height - TOP - APRON - front - above) / 3, 48, 84));
    return { x: Math.round((width - size) / 2), width: size, top: height - APRON - front - row * 3, row, front, hasCanopy };
  }

  private holeAt(hole: number): Point {
    const { x, width, top, row } = this.booth;
    return { x: Math.round(x + width / 2 + ((hole % 3) - 1) * ((width - 18) / 3)), y: Math.round(top + (Math.floor(hole / 3) + 0.5) * row + Math.min(7, row / 2 - 27)) };
  }

  private out({ age, leftAt }: Mole): number {
    return leftAt === null ? Math.min(1, age / RISE) : clamp(1 - (age - leftAt) / DUCK, 0, 1);
  }

  protected tick(dt: number, isOn: boolean): void {
    if (this.blow && (this.blow.age += dt) > SWING + 0.12) this.blow = null;
    for (const mole of this.moles) {
      mole.age += dt;
      mole.dizzy = Math.max(0, mole.dizzy - dt);
      if (mole.leftAt === null && (mole.age > mole.stay || !isOn)) mole.leftAt = mole.age;
    }
    this.moles = this.moles.filter((mole) => this.out(mole) > 0 || mole.leftAt === null);
    if (!isOn) return;
    this.nextParade -= dt;
    if (this.nextParade <= 0 && this.left > FINALE + 3) {
      const holes = pick(PARADES)!;
      this.parade = chance(0.5) ? [...holes] : [...holes].reverse();
      this.nextParade = randomBetween(8, 11);
      this.wait = 0.5;
      this.effects.say('Farandole !', '#c4f0b0', 24, { x: this.stage.width / 2, y: this.booth.top });
      this.play('bell', 1.5, 0.4);
    }
    if ((this.wait -= dt) > 0) return;
    const following = this.parade.shift();
    if (following !== undefined) {
      this.wait = this.parade.length > 0 ? 0.3 : 0.7;
      if (!this.moles.some(({ hole }) => hole === following)) this.moles.push({ kind: this.parade.length > 0 ? 'plain' : 'gold', hole: following, age: 0, stay: 1.15, hits: 1, leftAt: null, dizzy: 0, struck: null, isDown: false });
      return;
    }
    const progress = 1 - this.left / PLAY_TIME;
    this.wait = this.isRush ? RUSH_PAUSE : (PAUSE[0] + (PAUSE[1] - PAUSE[0]) * progress) * randomBetween(0.8, 1.25);
    const free = Array.from({ length: 9 }, (_, i) => i).filter((hole) => !this.moles.some((mole) => mole.hole === hole));
    const hole = pick(free);
    if (hole === undefined || this.moles.length >= CROWD) return;
    const luck = Math.random();
    const has = (kind: Mole['kind']): boolean => this.moles.some((mole) => mole.kind === kind);
    const kind = luck < 0.1 ? 'gold' : luck < 0.2 && progress > 0.12 && !has('trio') ? 'trio' : luck < 0.38 && progress > 0.06 && !has('friend') ? 'friend' : 'plain';
    this.moles.push({ kind, hole, age: 0, stay: (STAY[0] + (STAY[1] - STAY[0]) * progress) * KINDS[kind].stay, hits: KINDS[kind].hits, leftAt: null, dizzy: 0, struck: null, isDown: false });
  }

  // ── Coups ──────────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (!this.isOn) return;
    const mole = [...this.moles].filter((one) => !one.isDown && (one.leftAt === null || one.age - one.leftAt < MERCY)).sort((a, b) => b.hole - a.hole).find((one) => {
      const { x, y } = this.holeAt(one.hole);
      return Math.abs(point.x - x) < 34 && point.y < y + 18 && point.y > y - 50;
    });
    this.blow = { at: mole ? { x: this.holeAt(mole.hole).x, y: this.holeAt(mole.hole).y - 26 } : point, age: 0, isHit: mole !== undefined };
    if (!mole) {
      this.combo = 0;
      this.play('drop', 1.3, 0.35);
      this.effects.burst(EARTH, point, 5, 60);
      return;
    }
    const { points } = KINDS[mole.kind];
    mole.struck = mole.age;
    const at = { x: this.blow.at.x, y: this.blow.at.y - 4 };
    if (mole.kind === 'friend') {
      this.combo = 0;
      this.isGentle = false;
      this.win(points, at, 'Oh non !');
      this.play('pet', 0.6, 0.9);
      this.knock(mole);
      return;
    }
    this.combo++;
    this.hits++;
    if (this.combo >= 10) this.achieve('combo');
    if (this.combo >= 40) this.achieve('master');
    this.play('drop', 1.5 + Math.min(12, this.combo) * 0.06, 0.8);
    this.effects.burst(GOLD, at, mole.kind === 'gold' ? 20 : 9, 150);
    if (--mole.hits > 0) {
      mole.dizzy = 0.25;
      mole.stay += 0.25;
      return;
    }
    this.knock(mole);
    if (mole.kind === 'trio' && ++this.trios >= 2) this.achieve('trio');
    this.win(points * this.bonus, at, mole.kind === 'trio' ? 'Costaud !' : '');
    if (COMBOS.some(([needed]) => needed === this.combo)) {
      this.effects.say(`Points ×${this.bonus} !`, '#c4f0b0', 24, { x: this.stage.width / 2, y: this.booth.top });
      this.play('evolve', 1.5, 0.5);
    }
  }

  protected override review(): void {
    if (this.isGentle && this.hits >= 20) this.achieve('gentle');
  }

  private knock(mole: Mole): void {
    mole.isDown = true;
    mole.leftAt = mole.age + STUN;
  }

  move(point: Point, isTouch = false): void {
    this.pointer = isTouch ? null : point;
  }

  strike(): void {}

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, booth } = this;
    const { width, height } = stage;
    this.backdrop('booth', (still) => this.setBooth(still));
    // De part et d'autre du stand s'il y a la place, sinon derrière le plateau.
    const isWide = booth.x > 40;
    const [side, foot] = isWide ? [booth.x / 2 - 2, booth.top + booth.row * 2] : [booth.x + 42, booth.top - 5];
    this.watch(this.host, side, foot, this.combo >= 5);
    this.watch(this.friend, width - side, foot, this.combo >= 5, { facing: 7 });
    if (!isWide) stage.pave(this.def('beam'), { x: booth.x, y: booth.top - 7, width: booth.width, height: 14 });
    for (let hole = 0; hole < 9; hole++) {
      const mole = this.moles.find((one) => one.hole === hole);
      if (!mole) continue;
      const { x, y } = this.holeAt(hole);
      this.rise(mole, x, y);
      this.prop('lip', x, y + 19);
    }
    this.bulbs(Array.from({ length: 12 }, (_, i) => ({ x: booth.x + 16 + (i * (booth.width - 32)) / 11, y: height - APRON - 8 })));
    if (this.blow) this.hammer(this.blow);
    // La souris tient le maillet levé, prêt à frapper.
    else if (this.pointer) this.prop('mallet', this.pointer.x + 30, this.pointer.y + 22, { angle: 0.35 });
  }

  /** La grande caisse de bois et son auvent, comme sur la carte. */
  private setBooth(still: Stage): void {
    const { x, width: size, top, row, front, hasCanopy } = this.booth;
    const { width, height } = still;
    const [right, deck, foot] = [x + size, row * 3, height - APRON];
    const aside = x > 40 ? [this.decor('lantern', x / 2 - 26, top + 118), this.decor('planter', width - x / 2 + 22, top + 110), this.decor('hay_bale', x / 2 - 6, foot - 6), this.decor('stone', width - x / 2 + 4, foot - 4)] : [];
    const isWide = x > 40;
    this.meadow(still, isWide ? top + 62 : hasCanopy ? top - 6 : top + 10, aside, isWide ? [[0, x - 4], [right + 14, width]] : []);
    still.fill('rgb(29 20 51 / 27%)', { x: x + 8, y: foot - 6, width: size + 6, height: 13 });
    still.fill('rgb(29 20 51 / 27%)', { x: right, y: top + 12, width: 14, height: foot - top - 18 });
    if (hasCanopy) {
      const eaves = Math.max(TOP + 26, top - 96);
      still.pave(this.def('plank'), { x: x + 6, y: eaves, width: size - 12, height: top - eaves });
      still.fill('rgb(29 20 51 / 38%)', { x: x + 6, y: eaves, width: size - 12, height: 22 });
      for (const at of [x + 2, right - 14]) still.pave(this.def('post'), { x: at, y: eaves, width: 12, height: top - eaves });
      this.prop(size > 300 ? 'canopy_wide' : 'canopy', width / 2, eaves + 14, {}, still);
    }
    // Le plateau : un coin de pré dans un cadre de rondins, la terre retournée autour de chaque trou.
    still.carpet('ground', [{ x, y: top, width: size, height: deck }]);
    const column = (size - 18) / 3;
    const patch = still.clearing(Math.min(86, Math.round(column - 4)), 44);
    for (let hole = 0; hole < 9; hole++) still.image(patch, this.holeAt(hole).x, this.holeAt(hole).y + 27);
    const planted: Prop[] = [];
    for (let line = 0; line <= 3; line++) for (let gap = 0; gap < 4; gap++) {
      const at = { x: width / 2 + (gap - 1.5) * column, y: top + line * row + (line === 3 ? -9 : 12) };
      const [seed, isEdge] = [line * 4 + gap, gap === 0 || gap === 3];
      if (line === 3 && isEdge) continue;
      planted.push(this.decor(seed % 3 === 1 ? 'decor_flower' : 'tall_grass', at.x + (gap === 0 ? 24 : gap === 3 ? -22 : (seed % 3) * 5 - 4), at.y + (line === 0 ? 16 : 0), seed % 4));
      if (!isEdge && line > 0 && line < 3) planted.push(this.decor('decor_flower', at.x + 13 - (seed % 2) * 28, at.y + 7, (seed + 2) % 4));
    }
    still.dress(planted.sort((a, b) => a.y - b.y));
    still.fill('rgb(29 20 51 / 30%)', { x, y: top + 7, width: size, height: 6 });
    still.fill('rgb(29 20 51 / 24%)', { x: x + 10, y: top + 13, width: 5, height: deck - 13 });
    for (let hole = 0; hole < 9; hole++) {
      const at = this.holeAt(hole);
      still.shadow(at.x + 2, at.y + 7, 31);
      this.prop('burrow', at.x, at.y + 19, {}, still);
    }
    for (const at of [x, right - 11]) still.pave(this.def('post'), { x: at, y: top, width: 11, height: deck });
    // La façade, ses fanions et sa rampe d'ampoules.
    still.pave(this.def('plank'), { x: x + 2, y: top + deck, width: size - 4, height: front });
    if (front > 30) this.pennants(still, x + 10, right - 10, top + deck + 6);
    for (const y of [top - 7, top + deck - 7]) still.pave(this.def('beam'), { x, y, width: size, height: 14 });
    for (const at of [x, right - 2]) still.fill('#3a1f28', { x: at, y: top + deck, width: 2, height: front });
    still.fill('#3a1f28', { x, y: foot - 1, width: size, height: 2 });
  }

  private rise(mole: Mole, x: number, y: number): void {
    const { stage } = this;
    const species = this.species(KINDS[mole.kind].species);
    if (!species) return;
    const size = stage.sizeOf(species, false).height * 2;
    const out = this.out(mole);
    const since = mole.struck === null ? 1 : mole.age - mole.struck;
    // Sous le coup, il s'enfonce d'un bon tiers, tremble, puis remonte ou disparaît.
    const sunk = mole.isDown ? 0.36 : Math.max(0, 0.36 * (1 - since / 0.2));
    const shake = since < 0.25 ? Math.round(Math.sin(since * 80) * 3) : 0;
    const pose = { species, variant: false, x: x + shake, y: y + 7 + (1 - out * (1 - sunk)) * size, scale: 2, time: this.time, clip: { x: x - 40, y: y - 90, width: 80, height: 98 } };
    stage.creature(pose);
    if (mole.kind === 'gold') {
      stage.creature({ ...pose, tint: '#ffd94a', alpha: 0.55 });
      this.glitter({ x: x - 16, y: y - size * out, width: 32, height: size * out }, mole.hole);
    }
    if (since < 0.07) stage.creature({ ...pose, tint: '#fffdf5', alpha: 0.85 });
    if (mole.isDown && out > 0.2) for (let i = 0; i < 3; i++) stage.text('★', x + Math.cos(mole.age * 9 + i * 2.1) * 20, y - size * 0.6 + Math.sin(mole.age * 9 + i * 2.1) * 6, { size: 12, color: '#ffe873' });
    if (mole.kind === 'trio' && mole.hits < 3 && !mole.isDown) stage.text('✦'.repeat(3 - mole.hits), x, y - size - 4, { size: 12, color: '#ffe873' });
  }

  /** Il s'abat d'un coup sec, rebondit, puis s'efface aussitôt pour laisser voir. */
  private hammer({ at, age, isHit }: NonNullable<WhackMole['blow']>): void {
    const fall = Math.min(1, age / 0.05);
    const bounce = Math.max(0, age - 0.05) * 3.2;
    if (isHit && fall === 1) this.prop('pow', at.x, at.y + 18, { alpha: Math.max(0, 1 - (age - 0.05) * 6) });
    this.prop('mallet', at.x + 30, at.y + 20, { angle: 0.35 - fall * 0.85 + Math.min(0.6, bounce), squash: fall === 1 && age < 0.1 ? 0.12 : 0, alpha: age > SWING ? Math.max(0, 1 - (age - SWING) * 9) : 1 });
  }
}
