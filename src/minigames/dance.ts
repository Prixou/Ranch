import { clamp, pick } from '../core/math';
import type { Direction, ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI } from './alps';
import { Effects } from './effects';
import { drawTube } from './gauge';
import { decorOf, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

/** Par palier : battements par minute, mesures du morceau, richesse du rythme, Krabby glissés parmi les notes, et coups à donner dans une ronde. */
const TIERS = [
  { tempo: 92, bars: 15, rich: 0, crabs: 0, drum: 8 },
  { tempo: 106, bars: 18, rich: 1, crabs: 0.45, drum: 11 },
  { tempo: 120, bars: 21, rich: 2, crabs: 0.7, drum: 14 },
] as const;
const BEATS = 4;
/** Battements avant la première note, et battements visibles d'avance sur la piste. */
const LEAD = 5;
const AHEAD = 3.3;
/** Rythmes d'une mesure, du plus calme au plus serré. */
const RHYTHMS: readonly (readonly (readonly number[])[])[] = [
  [[0, 2], [0, 1, 2], [0, 2, 3]],
  [[0, 1, 2, 3], [0, 1, 2, 2.5, 3], [0, 1.5, 2, 3]],
  [[0, 0.5, 1, 2, 3], [0, 1, 1.5, 2, 3], [0, 0.5, 1.5, 2, 3]],
  [[0, 0.5, 1, 2, 2.5, 3], [0, 0.5, 1, 1.5, 2, 3], [0, 1, 1.5, 2, 2.5, 3, 3.5]],
];
/** Mesures où l'on tape librement, en part du morceau : la ronde. */
const ROUNDELS = [0.36, 0.72] as const;
const ROUNDEL_WORTH = 4;
/** Écart avec la note, en secondes : parfait, puis simplement bon. */
const PERFECT = 0.12;
const GOOD = 0.27;
const STAR_WORTH = 2;
/** Pas de suite pour que la fête monte d'un cran. */
const PARTY = [8, 20] as const;
const PARTY_TIME = 2.4;
/** Part des points pour chaque médaille : un pas juste mais décalé en vaut les deux tiers. */
const MEDAL_AT: readonly [Medal, number][] = [['gold', 0.76], ['silver', 0.52], ['bronze', 0.4]];
const LATE = 0.66;

const SIDES = ['up', 'left', 'right', 'down'] as const satisfies readonly Direction[];
type Side = (typeof SIDES)[number];
/** Chaque dalle : son couloir, sa couleur, et sa note. */
const PADS: Record<Side, { x: number; color: string; note: number }> = {
  left: { x: -82, color: '#94c8f3', note: 1 },
  down: { x: -27, color: '#93db8d', note: 1.125 },
  up: { x: 28, color: '#ff9c84', note: 1.334 },
  right: { x: 83, color: '#ffe873', note: 1.5 },
};
const ROW = ['left', 'down', 'up', 'right'] as const satisfies readonly Side[];
const FLOOR = 236;
const HOP = 0.17;
/** Hauteur d'une dalle au-dessus du plancher. */
const RISE = 9;
const CRAB = 'pokemon_0098';
const CROWD = ['pokemon_0054', 'pokemon_0116', 'pokemon_0393', 'pokemon_0098'] as const;

interface Note {
  side: Side;
  beat: number;
  kind: 'step' | 'star' | 'crab';
  result: 'perfect' | 'good' | 'missed' | null;
}
interface Roundel {
  beat: number;
  hits: number;
}

/** Les notes descendent la piste, et l'on danse dessus au bon moment, jusqu'au bout du morceau. */
export class SandDance implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 232, height: 250 };
  private time = 0;
  private earned = 0;
  private asked = 0;
  private combo = 0;
  private best = 0;
  private lastBeat = -99;
  private endedAt: number | null = null;
  private spot: Side = 'down';
  private from: Side = 'down';
  private hopAge = 1;
  private stumble = 0;
  private readonly lit: Record<Side, number> = { up: 0, left: 0, right: 0, down: 0 };
  private readonly notes: Note[] = [];
  private readonly roundels: Roundel[] = [];
  private readonly length: number;
  private readonly tier: (typeof TIERS)[number];
  private readonly effects: Effects;
  private readonly crowd: SpeciesDef[];
  private readonly crab: SpeciesDef | undefined;
  private readonly decors: Record<'pads' | 'notes', ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, wild } = setup;
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.length = this.tier.bars * BEATS;
    this.effects = new Effects(stage, { gravity: 190, lift: 60, life: [0.4, 0.9], last: 0.7, above: 22, rise: 30 });
    this.crowd = CROWD.filter((id) => id !== wild.species.id).flatMap((id) => content.species.get(id) ?? []);
    this.crab = content.species.get(CRAB);
    this.decors = { pads: decorOf(content, 'dance_pads'), notes: decorOf(content, 'dance_notes') };
    this.compose();
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Bravo, l’artiste !';
    if (this.roundel) return 'La ronde : touchez n’importe où, le plus vite possible !';
    if (this.now < 0) return 'Touchez chaque dalle quand sa note arrive dessus';
    if (this.notes.some(({ kind, beat, result }) => kind === 'crab' && !result && beat - this.now < 3 && beat > this.now)) return 'Un Krabby ! Laissez-le passer';
    return this.heat > 1 ? 'Toute la plage danse avec vous !' : this.heat > 0 ? 'La fête monte, continuez !' : 'Suivez la musique';
  }

  get score(): string {
    const left = Math.max(0, Math.ceil((this.length - Math.max(0, this.now)) * this.beat));
    return `Réussite ${Math.round(this.share * 100)} %\n${left} s`;
  }

  /** Durée d'un battement, en secondes, et battement en cours. */
  private get beat(): number {
    return 60 / this.tier.tempo;
  }
  private get now(): number {
    return this.time / this.beat - LEAD;
  }
  private get roundel(): Roundel | undefined {
    return this.roundels.find(({ beat }) => this.now >= beat - 0.3 && this.now < beat + BEATS - 0.6);
  }
  /** De 0 à 2 : plus il enchaîne, plus la plage s'anime. */
  private get heat(): number {
    return PARTY.filter((needed) => this.combo >= needed).length;
  }

  // ── Le morceau ─────────────────────────────────────────────────────────────

  /** Des couplets de quatre mesures : une phrase, la même, une réponse, puis la première qui finit sur une étoile. */
  private compose(): void {
    const { tier, notes } = this;
    const roundels = ROUNDELS.map((share) => Math.round(tier.bars * share));
    let phrase: { side: Side; beat: number }[] = [];
    for (let bar = 0; bar < tier.bars; bar++) {
      if (roundels.includes(bar)) {
        this.roundels.push({ beat: bar * BEATS, hits: 0 });
        continue;
      }
      const verse = bar % 4;
      const isAnswer = verse === 2;
      const line = verse === 0 || isAnswer || phrase.length === 0 ? this.write(clamp(tier.rich + Math.floor((bar / tier.bars) * 2.2), 0, 3)) : phrase;
      if (!isAnswer) phrase = line;
      const own: Note[] = line.map(({ side, beat }, i) => ({ side, beat: bar * BEATS + beat, kind: verse === 3 && i === line.length - 1 ? 'star' : 'step', result: null }));
      // Un Krabby se promène dans un couloir voisin, jamais en même temps qu'une vraie note.
      if (bar > 2 && Math.random() < tier.crabs) {
        const free = [0.5, 1, 1.5, 2.5, 3, 3.5].filter((beat) => own.every((note) => Math.abs(note.beat - bar * BEATS - beat) >= 0.5));
        const beat = pick(free);
        if (beat !== undefined) {
          const near = own.filter((note) => Math.abs(note.beat - bar * BEATS - beat) < 1).map(({ side }) => side);
          own.push({ side: pick(SIDES.filter((side) => !near.includes(side)))!, beat: bar * BEATS + beat, kind: 'crab', result: null });
        }
      }
      notes.push(...own.sort((a, b) => a.beat - b.beat));
    }
  }

  /** Une phrase : un rythme, et un dessin de pas qui se danse bien. */
  private write(level: number): { side: Side; beat: number }[] {
    const rhythm = pick(RHYTHMS[level]!)!;
    const start = Math.floor(Math.random() * 4);
    const way = Math.random() < 0.5 ? 1 : 3;
    const other = Math.floor(Math.random() * 4);
    const figure = pick([
      // L'escalier, le va-et-vient, le pas doublé, et l'improvisation.
      (i: number) => start + i * way,
      (i: number) => (i % 2 ? start : start + 1 + (other % 3)),
      (i: number) => start + Math.floor(i / 2) * way,
      (i: number) => [start, other, start + 2, other + 1, start + 1][i % 5]!,
    ])!;
    return rhythm.map((beat, i) => ({ side: ROW[figure(i) % 4]!, beat }));
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press({ x }: Point): void {
    const away = x - this.setup.stage.width / 2;
    this.tap([...ROW].sort((a, b) => Math.abs(PADS[a].x - away) - Math.abs(PADS[b].x - away))[0]!);
  }

  /** Au clavier, chaque flèche a sa dalle. */
  tap(side: Direction): void {
    if (this.endedAt !== null) return;
    this.lit[side] = 0.2;
    const { roundel, beat } = this;
    if (roundel) return this.drum(roundel, side);
    // La note la plus proche dans le temps est jugée ; un pas dans le vide ne coûte rien.
    const gap = (note: Note): number => Math.abs(note.beat - this.now) * beat;
    const near = this.notes.filter((note) => note.result === null && gap(note) <= GOOD).sort((a, b) => gap(a) - gap(b));
    const crab = near.find((note) => note.kind === 'crab' && note.side === side);
    const note = near.find(({ kind }) => kind !== 'crab');
    if (note?.side === side) return this.land(note, gap(note) <= PERFECT);
    this.hop(side);
    if (crab) {
      crab.result = 'missed';
      this.earned = Math.max(0, this.earned - 1);
      this.fail(side, 'Pincé !');
    } else if (note) {
      note.result = 'missed';
      this.asked += note.kind === 'star' ? STAR_WORTH : 1;
      this.fail(side, 'Oups !');
    }
  }

  private land(note: Note, isPerfect: boolean): void {
    const worth = note.kind === 'star' ? STAR_WORTH : 1;
    const before = this.heat;
    note.result = isPerfect ? 'perfect' : 'good';
    this.asked += worth;
    this.earned += worth * (isPerfect ? 1 : LATE);
    this.combo++;
    this.best = Math.max(this.best, this.combo);
    this.hop(note.side);
    const at = this.placeOf(note.side);
    const { color, note: pitch } = PADS[note.side];
    const isStar = note.kind === 'star';
    this.effects.burst(isStar ? CONFETTI : [color, '#ffffff'], at, isStar ? 26 : isPerfect ? 12 : 6, isStar ? 170 : 100);
    this.effects.say(isStar ? 'Étoile !' : isPerfect ? 'Parfait !' : 'Bien', isPerfect || isStar ? '#ffe873' : '#fffdf5', isStar ? 26 : isPerfect ? 21 : 17, at);
    this.setup.play(isStar ? 'evolve' : 'pickup', isStar ? 1.5 : pitch, isStar ? 0.4 : 0.9);
    if (this.heat > before) {
      this.effects.say(this.heat > 1 ? 'Quelle ambiance !' : 'La fête commence !', '#ffb8dc', 28, { x: this.setup.stage.width / 2, y: this.top + 46 });
      this.effects.burst(CONFETTI, { x: this.setup.stage.width / 2, y: this.top + 30 }, 40, 210);
    }
  }

  /** La ronde : tout coup de tambour compte, jusqu'à la jauge pleine. */
  private drum(roundel: Roundel, side: Side): void {
    const { drum } = this.tier;
    this.hop(side);
    if (roundel.hits >= drum) return;
    roundel.hits++;
    this.earned += ROUNDEL_WORTH / drum;
    this.setup.play('drop', 1.2 + (roundel.hits / drum) * 0.9, 0.7);
    this.effects.burst([PADS[side].color, '#ffffff'], this.placeOf(side), 6, 120);
    if (roundel.hits < drum) return;
    this.combo += 2;
    this.effects.say('Quelle ronde !', '#ffe873', 30, { x: this.setup.stage.width / 2, y: this.floorY - 60 });
    this.effects.burst(CONFETTI, { x: this.setup.stage.width / 2, y: this.floorY - 40 }, 44, 220);
    this.setup.play('evolve', 1.5, 0.4);
  }

  private fail(side: Side, word: string): void {
    this.combo = 0;
    this.stumble = 0.35;
    this.effects.say(word, '#ffd0c4', 19, this.placeOf(side));
    this.setup.play('pet', 0.7, 0.5);
  }

  private hop(side: Side): void {
    this.from = this.spot;
    this.spot = side;
    this.hopAge = 0;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.hopAge += dt;
    this.stumble = Math.max(0, this.stumble - dt);
    for (const side of SIDES) this.lit[side] = Math.max(0, this.lit[side] - dt);
    this.effects.update(dt);
    if (this.endedAt !== null) {
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    // Un tambour marque chaque temps, plus fort sur le premier.
    const at = Math.floor(this.now + 1e-6);
    if (at !== this.lastBeat) {
      this.lastBeat = at;
      const isFirst = ((at % BEATS) + BEATS) % BEATS === 0;
      this.setup.play('drop', isFirst ? 1 : 1.5, isFirst ? 0.42 : 0.26);
      const roundel = this.roundels.find(({ beat }) => beat === at);
      if (roundel) this.asked += ROUNDEL_WORTH;
    }
    for (const note of this.notes) {
      if (note.result !== null || (this.now - note.beat) * this.beat <= GOOD) continue;
      note.result = 'missed';
      if (note.kind === 'crab') continue;
      this.asked += note.kind === 'star' ? STAR_WORTH : 1;
      this.combo = 0;
      this.effects.say('Raté', '#ffd0c4', 15, this.placeOf(note.side));
    }
    if (this.now < this.length + 0.8) return;
    this.endedAt = this.time;
    this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    this.effects.burst(CONFETTI, { x: this.setup.stage.width / 2, y: this.floorY - 50 }, 60, 260);
  }

  private get share(): number {
    return this.asked > 0 ? Math.min(1, this.earned / this.asked) : 0;
  }
  private get medal(): Medal | null {
    return MEDAL_AT.find(([, needed]) => this.share >= needed)?.[0] ?? null;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const percent = Math.round(this.share * 100);
    const { medal } = this;
    this.outcome = { medal, summary: `${percent} %, et ${this.best} pas de suite : ${medal === 'gold' ? `${nickname} a trouvé son partenaire de danse !` : medal ? `${nickname} en redemande.` : 'touchez la dalle au moment où la note s’y pose.'}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** Le haut de la piste, et la ligne des dalles. */
  private get top(): number {
    return Math.round(Math.max(56, this.setup.stage.height * 0.2));
  }
  private get floorY(): number {
    const { height } = this.setup.stage;
    return Math.round(height - Math.max(46, height * 0.2));
  }
  private placeOf(side: Side): Point {
    return { x: Math.round(this.setup.stage.width / 2 + PADS[side].x), y: this.floorY };
  }

  draw(): void {
    const { stage, wild } = this.setup;
    const { width } = stage;
    const { heat } = this;
    const middle = Math.round(width / 2);
    const pulse = 1 - (((this.now % 1) + 1) % 1);
    stage.still('scene', (still) => this.paintScene(still));
    // Plus la fête monte, plus la piste s'illumine sur les temps.
    if (heat > 0) for (const side of ROW) {
      const lane = middle + PADS[side].x - 23;
      stage.fill(`rgb(255 244 190 / ${Math.round(pulse * (heat > 1 ? 17 : 9))}%)`, { x: lane, y: this.top, width: 46, height: this.floorY - this.top });
    }
    for (const [i, x] of this.torches.entries()) stage.item(decorOf(this.setup.content, 'beach_torch'), x, this.torchY, { cell: Math.floor(this.time * 11 + i * 3) % 8 });
    this.drawCrowd();
    for (const side of SIDES) {
      const { x, y } = this.placeOf(side);
      stage.item(this.decors.pads, x, y + 17, { cell: SIDES.indexOf(side) + (this.lit[side] > 0 ? 4 : 0) });
    }
    this.drawNotes();
    this.drawDancer(wild.species, wild.record.variant, pulse);
    this.drawRoundel();
    this.effects.drawSpecks();
    if (this.combo > 3) stage.text(`${this.combo}`, middle, this.top + 34, { size: 24 + pulse * 5, color: ['#fffdf5', '#ffe873', '#ff9ec8'][heat]! });
    this.effects.drawShouts();
    if (this.now < 0) stage.text(this.now > -1 ? 'Dansez !' : String(Math.min(3, Math.ceil(-this.now) - 1) || 1), middle, (this.top + this.floorY) / 2, { size: 40 + pulse * 6, color: '#ffe873' });
    if (this.endedAt !== null) stage.text('Terminé !', middle, (this.top + this.floorY) / 2, { size: 36, color: '#ffe873' });
  }

  private get torches(): number[] {
    const { width } = this.setup.stage;
    const away = Math.min(FLOOR / 2 + 12, width / 2 - 9);
    return [width / 2 - away, width / 2 + away];
  }
  private get torchY(): number {
    return this.top + 6;
  }

  /** La plage le soir : la mer au fond, les palmiers, et la piste de planches peintes. */
  private paintScene(still: MinigameSetup['stage']): void {
    const { content } = this.setup;
    const { width, height } = still;
    const [x, shore] = [Math.round(width / 2), this.top - 44];
    still.ground();
    still.carpet('water', [{ x: 0, y: 0, width: Math.ceil(width) + 1, height: shore }]);
    for (let i = 0; i <= width; i += 2) {
      const wave = Math.round(Math.sin(i / 23) * 4 + Math.sin(i / 9) * 1.5);
      still.carpet('water', [{ x: i, y: shore - 8, width: 2, height: Math.max(0, wave + 8) }]);
      still.fill('#ffffff', { x: i, y: shore + wave - 2, width: 2, height: 3 });
      still.fill('#d9b173', { x: i, y: shore + wave + 1, width: 2, height: 5 });
    }
    // Le plancher, son épaisseur, et l'ombre qu'il porte sur le sable.
    const [left, top, bottom] = [x - FLOOR / 2, this.top - 6, this.floorY + 32];
    still.fill('rgb(90 48 60 / 30%)', { x: left + 6, y: top + 10, width: FLOOR + 4, height: bottom - top + 4 });
    still.pave(decorOf(content, 'dance_floor'), { x: left, y: top, width: FLOOR, height: bottom - top });
    for (const [color, y, tall] of [['#3a1f28', 0, 10], ['#ecc48c', 0, 1], ['#b57c4c', 1, 4], ['#8a5636', 5, 3]] as const) still.fill(color, { x: left + (y ? 1 : 0), y: bottom + y, width: FLOOR - (y ? 2 : 0), height: tall });
    for (let i = 0; i < FLOOR; i += 59) still.fill('#5a3426', { x: left + i, y: bottom + 1, width: 1, height: 7 });
    const decor = (id: string, at: number, foot: number): Prop => ({ def: decorOf(content, id), x: at, y: foot });
    const side = width / 2;
    const props = [decor('starfish', x - side * 0.6, bottom + 26), decor('seashells', x + side * 0.55, bottom + 30)];
    if (side > FLOOR / 2 + 44) {
      const out = FLOOR / 2 + 30;
      props.push(decor('palm', x - out - 34, this.top + 22), decor('palm_left', x + out + 38, this.top + 14), decor('beach_rock_flat', x - side + 26, height - 18), decor('sandcastle', x + side - 40, height - 14), decor('beach_rock_small', x + side - 14, this.floorY - 30));
      if (side > FLOOR / 2 + 170) props.push(decor('palm', x - side + 20, this.floorY - 24), decor('parasol', x + side - 66, this.floorY - 34));
    }
    if (height > bottom + 60) props.push(decor('beach_rock_small', x + side * 0.7, height - 14), decor('seaweed', x - side * 0.3, height - 12));
    still.dress(props.sort((a, b) => a.y - b.y));
    // Le soir tombe, et les torches éclairent la piste.
    still.fill('rgb(96 44 130 / 16%)');
    for (const at of this.torches) {
      still.cast([decor('beach_torch', at, this.torchY)]);
      for (const [radius, alpha] of [[62, 6], [44, 8], [26, 12]] as const) {
        const glow = new Path2D();
        glow.ellipse(at, this.torchY - 62, radius, radius * 0.8, 0, 0, Math.PI * 2);
        still.fill(`rgb(255 190 90 / ${alpha}%)`, glow);
      }
    }
  }

  /** Les baigneurs arrivent un par un quand la fête monte, et sautent sur les temps. */
  private drawCrowd(): void {
    const { stage } = this.setup;
    const { width } = stage;
    const middle = width / 2;
    const isWide = middle > FLOOR / 2 + 44;
    const spots = isWide
      ? [-1, 1, -1, 1].map((side, i) => ({ x: middle + side * (FLOOR / 2 + 30 + (i > 1 ? 14 : 0)), y: this.top + (this.floorY - this.top) * (i > 1 ? 0.84 : 0.46), facing: side < 0 ? 1 : 7 }))
      : [-60, 60, -20, 20].map((x) => ({ x: middle + x, y: this.top - 12, facing: FACING.down }));
    const isParty = this.endedAt !== null || !!this.roundel;
    this.crowd.slice(0, 2 + this.heat).forEach((species, i) => {
      const { x, y, facing } = spots[i]!;
      const lift = Math.abs(Math.sin(((this.now + (i % 2) * 0.5) * Math.PI) / (isParty ? 0.5 : 1))) * (3 + this.heat * 4 + (isParty ? 6 : 0));
      stage.shadow(x, y, 10);
      stage.creature({ species, variant: false, x, y, z: lift, state: isParty || this.heat > 1 ? 'happy' : 'idle', facing: isParty ? Math.floor(this.time * 8 + i) % 8 : facing, time: this.time });
    });
  }

  /** Les notes bondissent d'un temps à l'autre, et se posent sur leur dalle pile au bon moment. */
  private drawNotes(): void {
    const { stage } = this.setup;
    const road = this.floorY - this.top;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const { side, beat, kind, result } = this.notes[i]!;
      const left = beat - this.now;
      if (left > AHEAD || left < -0.7 || (result !== null && !(result === 'missed' && left < 0))) continue;
      const x = this.placeOf(side).x;
      const y = this.floorY - (left / AHEAD) * road;
      const isLost = left < 0 && result === 'missed';
      const z = Math.abs(Math.sin(left * Math.PI)) * 9 + (Math.abs(left) < 0.3 ? RISE * (1 - Math.abs(left) / 0.3) : 0);
      const alpha = isLost ? Math.max(0, 1 + left / 0.7) : Math.min(1, (AHEAD - left) * 4);
      stage.shadow(x, y + 2, kind === 'crab' ? 10 : 9);
      if (kind === 'crab') {
        if (this.crab) stage.creature({ species: this.crab, variant: false, x, y: y + 4, z: z * 0.5, state: 'walk', facing: FACING.down, time: this.time * 1.4, alpha });
        stage.text('!', x + 13, y - 24, { size: 17, color: '#ff8f85' });
        continue;
      }
      // Un halo dit quand toucher.
      if (Math.abs(left) * this.beat < PERFECT) {
        const glow = new Path2D();
        glow.ellipse(x, y - RISE + 2, 25, 15, 0, 0, Math.PI * 2);
        stage.fill('rgb(255 253 230 / 38%)', glow);
      }
      stage.item(this.decors.notes, x, y + 5 - z, { cell: kind === 'star' ? 4 : SIDES.indexOf(side), alpha, angle: Math.sin(left * Math.PI) * 0.16 });
    }
    for (const { beat, hits } of this.roundels) {
      const left = beat - this.now;
      if (left > AHEAD || left < 0 || hits > 0) continue;
      const y = this.floorY - (left / AHEAD) * road;
      const z = Math.abs(Math.sin(left * Math.PI)) * 12;
      for (const side of ROW) {
        const { x } = this.placeOf(side);
        stage.shadow(x, y + 2, 10);
        stage.item(this.decors.notes, x, y + 8 - z, { cell: 5 });
      }
    }
  }

  private drawRoundel(): void {
    const { roundel } = this;
    if (!roundel) return;
    const { stage } = this.setup;
    const width = 120;
    const x = Math.round(stage.width / 2 - width / 2);
    drawTube(stage, x, this.floorY - 70, width, roundel.hits / this.tier.drum, ['#e0563f', '#ff9c5a', '#ffe9b0']);
    stage.text(roundel.hits >= this.tier.drum ? 'Parfait !' : 'Tambourinez !', stage.width / 2, this.floorY - 86, { size: 24 + Math.abs(Math.sin(this.time * 12)) * 4, color: '#ffe873' });
  }

  private drawDancer(species: SpeciesDef, variant: boolean, pulse: number): void {
    const { stage } = this.setup;
    const t = clamp(this.hopAge / HOP, 0, 1);
    const [from, to] = [this.placeOf(this.from), this.placeOf(this.spot)];
    const isSpinning = this.endedAt !== null || !!this.roundel;
    const x = from.x + (to.x - from.x) * t + (this.stumble > 0 ? Math.sin(this.time * 50) * 2 : 0);
    const y = to.y - (this.lit[this.spot] > 0 ? RISE - 5 : RISE);
    const z = Math.sin(t * Math.PI) * 16 + (this.endedAt !== null ? Math.abs(Math.sin(this.time * 6)) * 12 : pulse * 3);
    stage.shadow(x, y + 1, 11);
    const facing = isSpinning ? Math.floor(this.time * 11) % 8 : t < 1 && this.from !== this.spot ? (to.x > from.x ? FACING.right : FACING.left) : FACING.down;
    stage.creature({ species, variant, x, y: y + 4, z: z + 1, state: t < 1 || isSpinning || this.heat > 1 ? 'happy' : 'idle', facing, time: this.time * 1.2 });
  }
}
