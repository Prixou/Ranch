import { clamp, pick } from '../core/math';
import type { Direction, ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { Effects } from './effects';
import { decorOf, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

const ROUNDS = 7;
/** Danses au miroir, à partir du palier moyen. */
const MIRRORS = [3, 5] as const;
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;
const BEATS = 4;
/** Par palier : battements par minute, demi-temps permis, et ce que le tableau montre encore quand vient notre tour. */
const TIERS = [
  { tempo: 84, doubles: 0, isShown: true },
  { tempo: 94, doubles: 0.3, isShown: true },
  { tempo: 104, doubles: 0.45, isShown: false },
] as const;
/** Le tempo monte un peu à chaque enchaînement. */
const HASTE = 2;
/** Temps d'écoute avant le premier pas, en battements. */
const INTRO = 4;
/** Écart avec le pas attendu, en secondes : parfait, puis simplement bon. */
const PERFECT = 0.11;
const GOOD = 0.25;
const PARTY_TIME = 2;
/** Part des points pour chaque médaille : un pas juste mais décalé en vaut la moitié. */
const MEDAL_AT: readonly [Medal, number][] = [['gold', 0.8], ['silver', 0.58], ['bronze', 0.32]];

const SIDES = ['up', 'left', 'right', 'down'] as const satisfies readonly Direction[];
type Side = (typeof SIDES)[number];
/** Chaque dalle : sa place autour du centre, sa couleur, et sa note. */
const PADS: Record<Side, { x: number; y: number; color: string; note: number }> = {
  up: { x: 0, y: -44, color: '#ffc7b0', note: 1.5 },
  left: { x: -66, y: 0, color: '#c8e6fb', note: 1 },
  right: { x: 66, y: 0, color: '#fff3b8', note: 1.25 },
  down: { x: 0, y: 44, color: '#ccf2bd', note: 0.8 },
};
const [PAD_WIDTH, PAD_HEIGHT] = [30, 18];
const HOP = 0.2;
const CONFETTI = ['#ff9c84', '#63a2e2', '#ffe873', '#93db8d', '#cbb0f0'] as const;
const CROWD = ['pokemon_0098', 'pokemon_0054', 'pokemon_0116', 'pokemon_0393'] as const;

interface Step {
  side: Side;
  /** Battement où il tombe, dans la mesure. */
  beat: number;
  result: 'perfect' | 'good' | 'wrong' | 'missed' | null;
}
type Phase = 'intro' | 'show' | 'reply' | 'over';

/** Il montre une petite danse sur quatre dalles, on la refait en rythme. */
export class SandDance implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  private time = 0;
  private phase: Phase = 'intro';
  private phaseTime = 0;
  private round = 0;
  private steps: Step[] = [];
  private earned = 0;
  private asked = 0;
  private combo = 0;
  private lastBeat = -1;
  private shown = 0;
  /** Danse au miroir : gauche et droite, haut et bas s'échangent. */
  private isMirror = false;
  /** Où il se tient, d'où il a bondi, et depuis quand. */
  private spot: Side | null = null;
  private from: Side | null = null;
  private hopAge = 1;
  private readonly lit: Record<Side, number> = { up: 0, left: 0, right: 0, down: 0 };
  private stumble = 0;
  private readonly tier: (typeof TIERS)[number];
  private readonly effects: Effects;
  private readonly crowd: SpeciesDef[];
  private readonly pads: ItemDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, wild } = setup;
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.effects = new Effects(stage, { gravity: 190, lift: 60, life: [0.5, 1], last: 0.85, above: 16, rise: 30 });
    this.crowd = CROWD.filter((id) => id !== wild.species.id).flatMap((id) => content.species.get(id) ?? []).slice(0, 3);
    this.pads = decorOf(content, 'dance_pads');
  }

  get hint(): string {
    if (this.phase === 'over') return 'Bravo, l’artiste !';
    if (this.phase === 'reply') return this.isMirror ? 'Au miroir : faites chaque pas à l’opposé !' : 'À vous : les mêmes pas, en rythme !';
    return this.isMirror ? 'Danse au miroir : vous ferez l’inverse' : 'Regardez et écoutez bien…';
  }

  get score(): string {
    return `Danse ${Math.min(ROUNDS, this.round + 1)} sur ${ROUNDS}\nRéussite ${this.asked > 0 ? Math.round((this.earned / this.asked) * 100) : 0} %`;
  }

  /** Durée d'un battement, en secondes. */
  private get beat(): number {
    return 60 / (this.tier.tempo + this.round * HASTE);
  }

  private get centre(): Point {
    const { width, height } = this.setup.stage;
    return { x: Math.round(width / 2), y: Math.round(height * 0.6) };
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press({ x, y }: Point): void {
    const { centre } = this;
    const away = (side: Side): number => Math.hypot((x - centre.x - PADS[side].x) / PAD_WIDTH, (y - centre.y - PADS[side].y) / PAD_HEIGHT);
    const nearest = [...SIDES].sort((a, b) => away(a) - away(b))[0]!;
    if (away(nearest) < 1.7) this.tap(nearest);
  }

  /** Au clavier, chaque flèche a sa dalle. */
  tap(side: Direction): void {
    if (this.phase === 'over') return;
    this.light(side);
    if (this.phase !== 'reply') return;
    // On peut répondre un rien trop tôt ou trop tard : le pas le plus proche dans le temps est jugé.
    const now = this.phaseTime;
    const gap = ({ beat }: Step): number => Math.abs(beat * this.beat - now);
    const step = this.steps.filter(({ result }) => result === null).sort((a, b) => gap(a) - gap(b))[0];
    if (!step || gap(step) > GOOD) return;
    if (this.wanted(step) !== side) return this.fail(step, 'wrong');
    step.result = gap(step) <= PERFECT ? 'perfect' : 'good';
    const isPerfect = step.result === 'perfect';
    this.earned += isPerfect ? 1 : 0.5;
    this.combo++;
    this.hop(side);
    const at = this.placeOf(side);
    this.effects.burst([PADS[side].color, '#ffffff'], at, isPerfect ? 14 : 6, 90);
    this.effects.say(isPerfect ? 'Parfait !' : 'Bien', isPerfect ? '#ffe873' : '#fffdf5', isPerfect ? 24 : 18, at);
    this.setup.play('pickup', PADS[side].note, 0.9);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.hopAge += dt;
    this.stumble = Math.max(0, this.stumble - dt);
    for (const side of SIDES) this.lit[side] = Math.max(0, this.lit[side] - dt);
    this.effects.update(dt);
    const { beat } = this;
    // Un tambour marque chaque temps.
    const at = Math.floor(this.phaseTime / beat + 1e-6);
    if (at !== this.lastBeat && this.phase !== 'over') {
      this.lastBeat = at;
      if (at % BEATS !== 0 || this.phase !== 'intro') this.setup.play('drop', at % BEATS === 0 ? 1.1 : 1.5, 0.35);
    }
    if (this.phase === 'intro' && this.phaseTime >= INTRO * beat) this.compose();
    else if (this.phase === 'show') this.show();
    else if (this.phase === 'reply') this.listen();
    else if (this.phase === 'over' && this.phaseTime > PARTY_TIME) this.finish();
  }

  /** Une danse de plus : trois pas, puis quatre, puis des pas doublés ; le dernier temps souffle un peu tant que c'est facile. */
  private compose(): void {
    const { round, tier } = this;
    const count = this.setup.difficulty <= 1 && round < 4 ? BEATS - 1 : BEATS;
    this.steps = [];
    for (let beat = 0; beat < count; beat++) {
      this.steps.push({ side: this.pickSide(), beat, result: null });
      if (round > 0 && beat < BEATS - 1 && Math.random() < tier.doubles) this.steps.push({ side: Math.random() < 0.5 ? this.steps.at(-1)!.side : this.pickSide(), beat: beat + 0.5, result: null });
    }
    this.shown = 0;
    this.isMirror = this.setup.difficulty > 1 && (MIRRORS as readonly number[]).includes(round);
    if (this.isMirror) {
      this.effects.say('Au miroir !', '#cbb0f0', 32, { x: this.centre.x, y: this.centre.y - 70 });
      this.setup.play('bell', 1.5, 0.5);
    }
    this.enter('show');
  }

  /** La dalle attendue pour ce pas. */
  private wanted({ side }: Step): Side {
    return this.isMirror ? OPPOSITE[side] : side;
  }

  /** Jamais trois fois de suite la même dalle. */
  private pickSide(): Side {
    const [one, two] = [this.steps.at(-1)?.side, this.steps.at(-2)?.side];
    return pick(SIDES.filter((side) => side !== one || one !== two))!;
  }

  private show(): void {
    const step = this.steps[this.shown];
    if (step && this.phaseTime >= step.beat * this.beat) {
      this.shown++;
      this.hop(step.side);
      this.light(step.side);
      this.setup.play('pickup', PADS[step.side].note, 0.6);
    }
    if (this.phaseTime < BEATS * this.beat) return;
    // Sa mesure finie, la nôtre commence sans que le tambour s'arrête.
    this.enter('reply', this.phaseTime - BEATS * this.beat);
  }

  private listen(): void {
    const { beat, phaseTime } = this;
    for (const step of this.steps) if (step.result === null && phaseTime > step.beat * beat + GOOD) this.fail(step, 'missed');
    if (phaseTime < BEATS * beat || this.steps.some(({ result }) => result === null)) return;
    const { x, y } = this.centre;
    if (this.steps.every(({ result }) => result === 'perfect' || result === 'good')) {
      this.effects.say('Superbe !', '#ffe873', 30, { x, y: y - 62 });
      this.effects.burst(CONFETTI, { x, y: y - 40 }, 34, 170);
      this.setup.play('evolve', 1.5, 0.35);
    }
    this.round++;
    if (this.round < ROUNDS) {
      const late = phaseTime - BEATS * beat;
      this.compose();
      this.phaseTime = late;
      return;
    }
    this.enter('over');
    this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
  }

  private fail(step: Step, result: 'wrong' | 'missed'): void {
    step.result = result;
    this.combo = 0;
    this.stumble = 0.35;
    this.effects.say(result === 'wrong' ? 'Oups !' : 'Raté', '#ffd0c4', 18, this.placeOf(this.wanted(step)));
    if (result === 'wrong') this.setup.play('pet', 0.7, 0.6);
  }

  private enter(phase: Phase, late = 0): void {
    if (phase === 'reply') this.asked += this.steps.length;
    this.phase = phase;
    this.phaseTime = late;
    this.lastBeat = -1;
    if (phase === 'reply') this.hop(null);
  }

  private light(side: Side): void {
    this.lit[side] = 0.24;
  }

  private hop(side: Side | null): void {
    this.from = this.spot;
    this.spot = side;
    this.hopAge = 0;
  }

  private placeOf(side: Side | null): Point {
    const { x, y } = this.centre;
    return side ? { x: x + PADS[side].x, y: y + PADS[side].y } : { x, y: y + 4 };
  }

  private get share(): number {
    return this.asked > 0 ? this.earned / this.asked : 0;
  }

  private get medal(): Medal | null {
    return MEDAL_AT.find(([, needed]) => this.share >= needed)?.[0] ?? null;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const percent = Math.round(this.share * 100);
    this.outcome = { medal: this.medal, summary: percent >= 80 ? `${percent} % : ${nickname} a trouvé son partenaire de danse !` : percent >= 32 ? `${percent} % : ${nickname} en redemande.` : `${percent} % : écoutez bien le tambour, un pas par coup.` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, wild } = this.setup;
    const { width, height } = stage;
    const { centre } = this;
    stage.still('scene', (still) => this.paintScene(still));
    // Les flammes des torches vacillent, plus haut sur les temps.
    const pulse = 1 - ((this.phaseTime / this.beat) % 1);
    for (const [i, x] of this.torches.entries()) {
      stage.item(decorOf(this.setup.content, 'beach_torch'), x, centre.y - 62, { cell: Math.floor(this.time * 11 + i * 3) % 8 });
      stage.speck('#ffd873', x + Math.sin(this.time * 5 + i) * 4, centre.y - 150 - ((this.time * 20 + i * 9) % 16) - pulse * 5, 2);
    }

    // Le troisième passerait sous le tableau quand l'écran est bas : il se met de côté.
    const third = height > 400 ? { x: centre.x, y: centre.y - 84 } : { x: centre.x - 148, y: centre.y - 14 };
    const spots = [...[-1, 1].map((side) => ({ x: centre.x + side * Math.min(96, width / 2 - 20), y: centre.y - 56 })), third];
    this.crowd.forEach((species, i) => {
      const { x, y } = spots[i]!;
      const isGlad = this.phase === 'over' || this.combo > 5;
      stage.shadow(x, y, 9);
      stage.creature({ species, variant: false, x, y, z: Math.max(0, Math.sin((this.phaseTime / this.beat) * Math.PI)) * (isGlad ? 9 : 3), state: 'idle', facing: FACING.down, time: this.time });
    });

    for (const side of SIDES) {
      const { x, y } = this.placeOf(side);
      stage.item(this.pads, x, y + 23, { cell: SIDES.indexOf(side) + (this.lit[side] > 0 ? 4 : 0) });
    }
    this.drawCue();
    this.drawDancer(wild.species, wild.record.variant, pulse);
    this.drawBoard(pulse);
    this.effects.drawSpecks();
    this.effects.drawShouts();
    if (this.phase === 'intro') stage.text('En rythme avec le tambour !', width / 2, height * 0.92, { size: 18, color: '#ffe873' });
    if (this.phase === 'over') stage.text('Terminé !', width / 2, height * 0.92, { size: 30, color: '#ffe873' });
  }

  private get torches(): number[] {
    const { x } = this.centre;
    const away = Math.min(118, this.setup.stage.width / 2 - 8);
    return [x - away, x + away];
  }

  /** La plage le soir : la mer au fond, les palmiers, et la piste de sable tassé. */
  private paintScene(still: MinigameSetup['stage']): void {
    const { content } = this.setup;
    const { width, height } = still;
    const { x, y } = this.centre;
    const shore = Math.round(y - 150);
    still.ground();
    if (shore > 0) {
      still.carpet('water', [{ x: 0, y: 0, width: Math.ceil(width) + 1, height: shore }]);
      for (let i = 0; i <= width; i += 2) {
        const wave = Math.round(Math.sin(i / 23) * 4 + Math.sin(i / 9) * 1.5);
        still.fill('#ffffff', { x: i, y: shore + wave - 2, width: 2, height: 3 });
        still.fill('#d9b173', { x: i, y: shore + wave + 1, width: 2, height: 5 });
        still.carpet('water', [{ x: i, y: shore - 8, width: 2, height: Math.max(0, wave + 6) }]);
      }
    }
    const decor = (id: string, left: number, top: number): Prop => ({ def: decorOf(content, id), x: left, y: top });
    still.item(decorOf(content, 'dance_ring'), x, y + 84, { scale: 2 });
    const side = width / 2;
    const props = [decor('palm', x - side + 14, y - 92), decor('palm_left', x + side - 14, y - 96), decor('beach_rock_flat', x - side * 0.52, y - 118), decor('seashells', x + side * 0.7, y + 76), decor('starfish', x - side * 0.74, y + 88), decor('oyat', x + side * 0.84, y + 104), decor('oyat', x - side * 0.92, y + 60)];
    if (width > 330) props.push(decor('palm', x - side + 60, y - 46), decor('palm_left', x + side - 52, y - 40), decor('beach_rock_big', x + side - 34, y + 66), decor('sandcastle', x - side + 46, y + 48));
    still.dress(props.sort((a, b) => a.y - b.y));
    // Le soir tombe, et les torches éclairent la piste.
    still.fill('rgb(110 50 130 / 15%)');
    for (const left of this.torches) {
      still.cast([decor('beach_torch', left, y - 62)]);
      for (const [radius, alpha] of [[52, 6], [38, 8], [24, 12]] as const) {
        const glow = new Path2D();
        glow.ellipse(left, y - 134, radius, radius * 0.8, 0, 0, Math.PI * 2);
        still.fill(`rgb(255 190 90 / ${alpha}%)`, glow);
      }
    }
    if (height > y + 130) still.dress([decor('beach_rock_small', x + side * 0.4, y + 134), decor('seaweed', x - side * 0.3, y + 128)]);
  }

  /** Un anneau de lumière se referme sur la dalle attendue, pile au bon moment ; seulement tant que c'est facile. */
  private drawCue(): void {
    if (this.phase !== 'reply' || !this.tier.isShown) return;
    const { stage } = this.setup;
    const next = this.steps.find(({ result }) => result === null);
    if (!next) return;
    const left = next.beat * this.beat - this.phaseTime;
    if (left > this.beat || left < -GOOD) return;
    const { x, y } = this.placeOf(this.wanted(next));
    const grown = 1 + clamp(left / this.beat, 0, 1) * 0.9;
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      stage.speck(left < PERFECT ? '#ffe873' : '#fffdf5', x + Math.cos(angle) * 30 * grown, y + Math.sin(angle) * 17 * grown, 2);
    }
  }

  private drawDancer(species: SpeciesDef, variant: boolean, pulse: number): void {
    const { stage } = this.setup;
    const t = clamp(this.hopAge / HOP, 0, 1);
    const [from, to] = [this.placeOf(this.from), this.placeOf(this.spot)];
    const isOver = this.phase === 'over';
    const x = from.x + (to.x - from.x) * t + (this.stumble > 0 ? Math.sin(this.time * 50) * 2 : 0);
    const y = from.y + (to.y - from.y) * t;
    const z = Math.sin(t * Math.PI) * 18 + (isOver ? Math.abs(Math.sin(this.time * 6)) * 12 : pulse * 2);
    stage.shadow(x, y + 2, 11);
    // À la fin, il tourne sur lui-même.
    const facing = isOver ? Math.floor(this.time * 9) % 8 : t < 1 && this.spot ? FACING[this.spot] : FACING.down;
    stage.creature({ species, variant, x, y: y + 4, z: z + 2, state: t < 1 || isOver ? 'happy' : 'idle', facing, time: this.time });
  }

  /** Le tableau de bois : un pas par case, dans l'ordre ; il reste caché quand il faut s'en souvenir. */
  private drawBoard(pulse: number): void {
    if (this.phase === 'intro' || this.phase === 'over') return;
    const { stage } = this.setup;
    const cell = 24;
    const wide = BEATS * 2 * (cell / 2) + 16;
    const [left, top] = [Math.round(stage.width / 2 - wide / 2), 34];
    stage.fill('#3b2742', { x: left - 2, y: top - 2, width: wide + 4, height: 36 });
    stage.fill('#b4753a', { x: left, y: top, width: wide, height: 32 });
    stage.fill('#d39a4d', { x: left, y: top, width: wide, height: 3 });
    stage.fill('#8d522d', { x: left, y: top + 28, width: wide, height: 4 });
    stage.fill('#f3e3c4', { x: left + 5, y: top + 6, width: wide - 10, height: 20 });
    const at = clamp(this.phaseTime / this.beat, 0, BEATS);
    stage.fill(this.phase === 'reply' ? '#ffb84d' : '#9fd0ee', { x: Math.round(left + 8 + at * cell) - 1, y: top + 4, width: 2, height: 24 });
    for (let beat = 0; beat < BEATS; beat++) stage.fill('#c9ad8a', { x: left + 8 + beat * cell, y: top + 23, width: 1, height: 3 });
    this.steps.forEach((step, i) => {
      const isVisible = this.phase === 'show' ? i < this.shown : this.tier.isShown || step.result !== null;
      const x = left + 8 + step.beat * cell + 6;
      const color = step.result === 'wrong' || step.result === 'missed' ? '#c9ad8a' : { up: '#cf4a48', left: '#4279c4', right: '#dd9c2c', down: '#35975b' }[step.side];
      if (isVisible) drawArrow(stage, step.side, x, top + 16, color);
      else stage.text('?', x, top + 16, { size: 15 });
      if (step.result === 'perfect') stage.speck('#ffe873', x + 5, top + 9, 3);
    });
    stage.text(this.phase === 'reply' ? 'À vous !' : 'Regardez', stage.width / 2, stage.height * 0.92, { size: 18 + (this.phase === 'reply' ? pulse * 3 : 0), color: this.phase === 'reply' ? '#ffe873' : '#fffdf5' });
  }
}

/** Petite flèche de 9 pixels, tournée vers sa dalle. */
function drawArrow(stage: MinigameSetup['stage'], side: Side, x: number, y: number, color: string): void {
  for (let i = -4; i <= 4; i++) {
    const half = i < 0 ? 4 + i : 1;
    const along = side === 'up' || side === 'left' ? i : -i;
    if (side === 'up' || side === 'down') stage.fill(color, { x: x - half, y: y + along, width: half * 2 + 1, height: 1 });
    else stage.fill(color, { x: x + along, y: y - half, width: 1, height: half * 2 + 1 });
  }
}
