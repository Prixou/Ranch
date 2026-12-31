import { chance, clamp, pick, TAU } from '../../core/math';
import type { Point, Rect, SpeciesDef } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { CreaturePose, Stage } from '../stage';
import { GOLD, isIn, Stand, TOP } from './stand';

const PLAY_TIME = 50;
/** Il reste dans l'ombre un moment, où trouver son nom vaut deux points ; puis ses couleurs reviennent. */
const QUICK = 4;
const REVEAL_TIME = 1;
const MISTAKE = 2;
const HINTS = 2;
/** Devinettes préparées d'avance : leurs images ont le temps d'arriver. */
const AHEAD = 3;
/** Ceux que l'on a déjà vus d'abord, puis tous ceux des mêmes lieux, puis tout le monde : combien de questions avant d'élargir. */
const SEEN_UNTIL = 8;
const NEAR_UNTIL = 16;
/** En dessous, les mêmes noms reviendraient trop souvent. */
const ENOUGH = 10;
const SHADE = '#3b2742';
const SIGN = { width: 108, height: 34 };

/** Façons de se montrer : son ombre, son ombre qui passe, qui tourne, une lampe qui se promène, ou de tout près. */
const WAYS = ['shadow', 'parade', 'twirl', 'lamp', 'zoom'] as const;

interface Riddle {
  species: SpeciesDef;
  names: string[];
  way: (typeof WAYS)[number];
  isReady: boolean;
}

/** Le théâtre d'ombres : quatre noms, un seul est le bon. */
export class GuessWho extends Stand {
  private readonly queue: Riddle[] = [];
  private readonly met = new Set<string>();
  private asked = 0;
  private age = 0;
  private chosen: string | null = null;
  private readonly removed = new Set<string>();
  private hints = HINTS;
  private friendAt: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** Où se trouve la souris ; rien au doigt. */
  private pointer: Point | null = null;

  private quick = 0;
  private right = 0;
  private row = 0;
  private isHelped = false;

  constructor(setup: MinigameSetup) {
    super(setup, 'guess', PLAY_TIME);
    this.prepare();
  }

  private get riddle(): Riddle | undefined {
    return this.queue[0]?.isReady ? this.queue[0] : undefined;
  }

  protected get advice(): string {
    if (!this.riddle) return `${this.host.record.nickname} appelle le suivant…`;
    if (this.chosen !== null) return this.chosen === this.riddle.species.name ? 'Bien vu !' : `C’était ${this.riddle.species.name} !`;
    return this.hints > 0 ? `Quel est cet animal ? Touchez ${this.friend.record.nickname} pour un indice (${this.hints})` : 'Quel est cet animal ?';
  }

  protected override get pace(): number {
    return this.riddle && this.chosen === null ? 1 : 0;
  }

  // ── Questions ──────────────────────────────────────────────────────────────

  private prepare(): void {
    while (this.queue.length < AHEAD) {
      const rank = this.asked + this.queue.length;
      const pool = this.poolAt(rank);
      const species = pick(pool);
      if (!species) return;
      this.met.add(species.id);
      const riddle: Riddle = { species, names: this.namesFor(species, pool, rank), way: rank > 2 && chance(0.6) ? pick(WAYS.slice(1))! : 'shadow', isReady: false };
      this.queue.push(riddle);
      void this.stage.sprites.whenReady(species, false).then(() => {
        // Une image introuvable : on passe au suivant.
        if (this.stage.sprites.animation(species, 'idle', false).isAnimal) riddle.isReady = true;
        else if (this.queue.includes(riddle)) {
          this.queue.splice(this.queue.indexOf(riddle), 1);
          this.prepare();
        }
      });
    }
  }

  /** Parmi qui choisir la question suivante. */
  private poolAt(rank: number): SpeciesDef[] {
    const { content, known = [] } = this.setup;
    const all = [...content.species.values()].filter(({ id }) => !this.met.has(id));
    const seen = all.filter(({ id }) => known.includes(id));
    if (rank < SEEN_UNTIL && seen.length >= ENOUGH) return seen;
    const homes = new Set(known.map((id) => content.species.get(id)?.home));
    const near = all.filter(({ home }) => homes.has(home));
    return rank < NEAR_UNTIL && near.length >= ENOUGH ? near : all;
  }

  /** Trois autres noms, de plus en plus proches : du même lieu, puis de ceux qui lui ressemblent. */
  private namesFor({ name, home, traits }: SpeciesDef, pool: readonly SpeciesDef[], rank: number): string[] {
    const names = new Set([name]);
    const add = (candidates: readonly SpeciesDef[], until: number): void => {
      const others = candidates.filter((other) => !names.has(other.name));
      while (names.size < until && others.length > 0) names.add(others.splice(Math.floor(Math.random() * others.length), 1)[0]!.name);
    };
    const neighbours = pool.filter((other) => other.home === home);
    if (rank > 11) add(neighbours.filter((other) => other.traits.filter((trait) => traits.includes(trait)).length > 1), 2);
    if (rank > 7) add(neighbours, 3);
    add(pool, 4);
    return [...names].map((text) => ({ text, luck: Math.random() })).sort((a, b) => a.luck - b.luck).map(({ text }) => text);
  }

  press(point: Point): void {
    const { riddle } = this;
    if (!this.isOn || !riddle || this.chosen !== null) return;
    if (isIn(point, this.friendAt, 6)) return this.whisper(riddle);
    const name = riddle.names.find((_, i) => isIn(point, this.signAt(i), 2));
    if (name === undefined || this.removed.has(name)) return;
    this.chosen = name;
    const at = this.signAt(riddle.names.indexOf(name));
    const middle = { x: at.x + at.width / 2, y: at.y + 4 };
    if (name === riddle.species.name) {
      const isQuick = this.age < QUICK;
      this.right++;
      this.row++;
      if (isQuick && ++this.quick >= 5) this.achieve('quick');
      if (!this.isHelped && this.right >= 8) this.achieve('alone');
      if (this.row >= 8) this.achieve('row');
      if (this.row >= 20) this.achieve('master');
      this.win(isQuick ? 2 : 1, middle, isQuick ? 'Rapide !' : '');
      this.effects.burst(GOLD, middle, isQuick ? 16 : 9, 110);
      this.play('pickup', isQuick ? 1.4 : 1.15, 0.7);
    } else {
      this.row = 0;
      this.left -= MISTAKE;
      this.effects.say(`−${MISTAKE} s`, '#ffb3a6', 17, middle);
      this.play('drop', 0.7, 0.7);
    }
    this.age = 0;
  }

  /** La pancarte sous la souris se soulève. */
  move(point: Point, isTouch = false): void {
    this.pointer = isTouch ? null : point;
  }

  strike(): void {}

  /** L'ami souffle : deux mauvais noms de moins. */
  private whisper({ names, species }: Riddle): void {
    if (this.hints === 0 || this.removed.size > 0) return;
    this.hints--;
    this.isHelped = true;
    const wrong = names.filter((name) => name !== species.name);
    wrong.splice(Math.floor(Math.random() * wrong.length), 1);
    for (const name of wrong) this.removed.add(name);
    this.effects.say('Psst !', '#c4f0b0', 16, { x: this.friendAt.x + this.friendAt.width / 2, y: this.friendAt.y });
    this.play('pet', 1.3, 0.7);
  }

  protected tick(dt: number, isOn: boolean): void {
    if (!isOn || !this.riddle) return;
    this.age += dt;
    if (this.chosen === null || this.age < REVEAL_TIME) return;
    this.queue.shift();
    this.asked++;
    this.age = 0;
    this.chosen = null;
    this.removed.clear();
    this.prepare();
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get columns(): number {
    return this.stage.width >= 460 ? 4 : 2;
  }

  private signAt(index: number): Rect {
    const { width, height } = this.stage;
    const { columns } = this;
    const gap = Math.min(8, (width - columns * SIGN.width) / (columns + 1));
    const rows = 4 / columns;
    return {
      ...SIGN,
      x: Math.round(width / 2 + ((index % columns) - columns / 2) * (SIGN.width + gap) + gap / 2),
      y: Math.round(height - 8 - (rows - Math.floor(index / columns)) * (SIGN.height + 5)),
    };
  }

  /** Bord de la scène, et le drap tendu au-dessus. */
  private get floor(): number {
    return this.signAt(0).y - 16;
  }

  private get sheet(): Rect {
    const { width } = this.stage;
    const size = clamp(width - 84, 130, 250);
    const top = Math.max(TOP + 20, this.floor - 270);
    return { x: Math.round((width - size) / 2), y: top, width: size, height: this.floor - 10 - top };
  }

  protected paint(): void {
    const { stage, riddle, sheet, floor } = this;
    const { width } = stage;
    this.backdrop('screen', (still) => this.setScreen(still));
    if (riddle) this.present(riddle);
    else stage.text('…', width / 2, sheet.y + sheet.height / 2, { size: 30 });
    const side = Math.max(26, sheet.x - 22);
    this.watch(this.host, side, floor + 6, this.chosen !== null);
    const { width: w, height: h } = stage.sizeOf(this.friend.species);
    this.friendAt = { x: width - side - w, y: floor + 8 - h * 2, width: w * 2, height: h * 2 };
    this.watch(this.friend, width - side, floor + 8, this.chosen === riddle?.species.name);
    if (this.hints > 0 && this.chosen === null) stage.text('?', width - side, this.friendAt.y - 6 - Math.abs(Math.sin(this.time * 3)) * 3, { size: 20, color: '#c4f0b0' });
    riddle?.names.forEach((name, i) => this.signpost(name, i, riddle));
  }

  /** Un drap tendu entre deux poteaux, au bout du pré : une séance en plein air. */
  private setScreen(still: Stage): void {
    const { sheet, floor } = this;
    const { x, y, width: size, height: tall } = sheet;
    const { width } = still;
    const [left, right] = [x - 10, x + size + 10];
    const aside = width > 440 ? [this.decor('lantern', left - 62, floor - 34), this.decor('hay_bale', right + 60, floor - 30), this.decor('bush', left - 98, floor - 8), this.decor('planter', right + 98, floor - 6)] : [];
    this.meadow(still, Math.min(y + 96, floor - 70), [...aside, this.decor('decor_flower', left - 14, floor - 26, 1), this.decor('decor_flower', right + 18, floor - 24, 4)], [[0, left - 10], [right + 12, width]]);
    still.fill('rgb(29 20 51 / 27%)', { x: left + 8, y: floor - 3, width: size + 22, height: 9 });
    this.gantry(still, left, right, y - 20, floor);
    for (let at = x + 14; at < x + size; at += 26) still.pave(this.def('rope'), { x: at, y: y - 8, width: 6, height: 10 });
    still.fill('#3a1d26', { x: x - 1, y: y - 1, width: size + 2, height: tall + 2 });
    still.pave(this.def('sheet'), sheet);
    still.fill('#fffdf5', { x, y, width: size, height: 3 });
    still.fill('#c5a691', { x, y: y + tall - 3, width: size, height: 3 });
  }

  private signpost(name: string, index: number, { species }: Riddle): void {
    const { x, y } = this.signAt(index);
    const isAnswer = name === species.name;
    const cell = this.chosen !== null ? (isAnswer ? 1 : name === this.chosen ? 2 : 3) : this.removed.has(name) ? 3 : 0;
    const isAimed = cell === 0 && this.pointer !== null && isIn(this.pointer, this.signAt(index), 2);
    const lift = cell === 1 ? Math.max(0, Math.sin(this.age * 12)) * 3 : isAimed ? 3 : 0;
    this.stage.fill('rgb(29 20 51 / 27%)', { x: x + 4, y: y + 6, width: SIGN.width + 2, height: SIGN.height });
    this.prop('sign', x + SIGN.width / 2, y + SIGN.height - lift, { cell });
    this.stage.text(name, x + SIGN.width / 2, y + 17 - lift, { size: name.length > 11 ? 16 : 19, alpha: cell === 3 ? 0.45 : 1 });
  }

  private present({ species, way }: Riddle): void {
    const { stage, sheet, age } = this;
    const { width, height } = stage.sizeOf(species);
    const scale = clamp(Math.floor(Math.min((sheet.height - 22) / height, (sheet.width - 20) / width)), 1, 5);
    const x = sheet.x + sheet.width / 2;
    const y = sheet.y + sheet.height - Math.max(10, (sheet.height - height * scale) / 2);
    const pose: Omit<CreaturePose, 'tint'> = { species, variant: false, x, y, scale, time: this.time, clip: sheet };
    if (this.chosen !== null) {
      stage.shadow(x, y, width * scale * 0.4);
      return stage.creature({ ...pose, z: this.chosen === species.name ? Math.abs(Math.sin(age * 9)) * 10 : 0 });
    }
    const alpha = Math.min(1, age * 5);
    // Passé son temps d'ombre, ses couleurs reviennent peu à peu.
    const clear = clamp((age - QUICK) / 1.2, 0, 1);
    const shade = (shape: Omit<CreaturePose, 'tint'>): void => {
      if (clear < 1) stage.creature({ ...shape, tint: SHADE });
      if (clear > 0) stage.creature({ ...shape, alpha: clear });
    };
    if (way === 'parade') {
      const span = sheet.width + width * scale;
      return shade({ ...pose, x: sheet.x - (width * scale) / 2 + ((age / 3.4 + 0.12) % 1) * span, state: 'walk', facing: 2 });
    }
    if (way === 'twirl') return shade({ ...pose, alpha, facing: Math.floor(age * 4) % 8 });
    if (way === 'zoom') {
      const near = Math.max(scale, 9 - Math.floor(age * 1.8));
      return stage.creature({ ...pose, scale: near, y: y - (height * scale) / 2 + (height * near) / 2 });
    }
    if (way === 'lamp') {
      stage.creature(pose);
      const night = new Path2D();
      night.rect(sheet.x, sheet.y, sheet.width, sheet.height);
      const reach = Math.min(width, height) * scale * 0.26 + age * 3 + clear * Math.max(width, height) * scale;
      const lamp: Point = { x: x + Math.sin(age * 1.9) * width * scale * 0.4, y: y - (height * scale) / 2 + Math.cos(age * 2.7) * height * scale * 0.36 };
      night.arc(lamp.x, lamp.y, reach, 0, TAU, true);
      return stage.fill('#1c1430', night);
    }
    shade({ ...pose, alpha });
  }
}
