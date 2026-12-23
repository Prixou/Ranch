import { chance, pick, randomBetween } from '../core/math';
import type { ItemDef, Point, Rect } from '../core/types';
import { decorOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

const ROUNDS = 5;
const SPOTS = ['bush', 'tree', 'pine', 'bush', 'hay_bale', 'tree', 'stone', 'pine', 'planter', 'bush', 'tree', 'log'];
/** Temps où il se montre, puis où l'on ferme les yeux. */
const HELLO = 1.1;
const EYES_SHUT = 1.7;
const REVEAL = 1.5;
/** Ce qui dépasse de la cachette, en pixels. */
const PEEK = 9;

interface Spot {
  /** Place dans la scène, de 0 à 1. */
  u: number;
  v: number;
  def: ItemDef | undefined;
  box: Rect;
  /** Temps restant du frémissement. */
  rustle: number;
  wasChecked: boolean;
}

type Phase = 'hello' | 'hiding' | 'seeking' | 'found' | 'missed';

/** Cinq parties de cache-cache d'affilée, avec quelques essais à chacune. */
export class HideAndSeek implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private phase: Phase = 'hello';
  private phaseTime = 0;
  private round = 1;
  private found = 0;
  private mistakes = 0;
  private triesLeft = 0;
  private readonly spots: Spot[] = [];
  private hideout: Spot | null = null;
  private peek: { side: -1 | 1; age: number } | null = null;
  private nextClue = 0;
  private readonly tries: number;
  private readonly patience: number;

  constructor(private readonly setup: MinigameSetup) {
    const { difficulty, content } = setup;
    this.tries = difficulty <= 2 ? 3 : 2;
    this.patience = 15 - Math.min(difficulty, 5);
    const count = Math.min(12, 7 + difficulty);
    const columns = setup.stage.width > setup.stage.height ? 4 : 3;
    const rows = Math.ceil(count / columns);
    const names = [...SPOTS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / columns);
      const inRow = Math.min(columns, count - row * columns);
      this.spots.push({
        u: ((i % columns) + 0.5) / inRow + randomBetween(-0.05, 0.05),
        v: (row + 1) / rows + randomBetween(-0.03, 0.03),
        def: decorOf(content, names[i]!),
        box: { x: 0, y: 0, width: 0, height: 0 },
        rustle: 0,
        wasChecked: false,
      });
    }
  }

  get hint(): string {
    switch (this.phase) {
      case 'hello':
        return `Manche ${this.round} sur ${ROUNDS}`;
      case 'hiding':
        return 'Fermez les yeux…';
      case 'seeking':
        return `Où est-il ? ${this.triesLeft} essai${this.triesLeft > 1 ? 's' : ''}`;
      case 'found':
        return 'Trouvé !';
      case 'missed':
        return 'Il était là !';
    }
  }

  get score(): string {
    return `${this.found} trouvé${this.found > 1 ? 's' : ''}`;
  }

  press(point: Point): void {
    if (this.phase !== 'seeking') return;
    const spot = this.spotAt(point);
    if (!spot || spot.wasChecked) return;
    if (spot === this.hideout) {
      this.found++;
      this.setup.play('pet', 1.3);
      this.enter('found');
      return;
    }
    spot.wasChecked = true;
    spot.rustle = 0.4;
    this.mistakes++;
    this.triesLeft--;
    this.setup.play('drop', 1.2, 0.7);
    if (this.triesLeft === 0) this.enter('missed');
  }

  update(dt: number): void {
    if (this.outcome) return;
    this.time += dt;
    this.phaseTime += dt;
    for (const spot of this.spots) spot.rustle = Math.max(0, spot.rustle - dt);
    if (this.peek && (this.peek.age += dt) > this.peekLength) this.peek = null;
    if (this.phase === 'hello' && this.phaseTime > HELLO) this.hide();
    else if (this.phase === 'hiding' && this.phaseTime > EYES_SHUT) this.enter('seeking');
    else if (this.phase === 'seeking') this.giveClues(dt);
    else if ((this.phase === 'found' || this.phase === 'missed') && this.phaseTime > REVEAL) this.nextRound();
  }

  private get peekLength(): number {
    return 1.05 - Math.min(this.setup.difficulty, 5) * 0.1;
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
    this.peek = null;
  }

  private hide(): void {
    const before = this.hideout;
    this.hideout = pick(this.spots.filter((spot) => spot !== before)) ?? null;
    for (const spot of this.spots) spot.wasChecked = false;
    this.triesLeft = this.tries;
    this.nextClue = 0.9;
    this.enter('hiding');
  }

  private giveClues(dt: number): void {
    const { difficulty } = this.setup;
    if (this.phaseTime > this.patience) {
      this.enter('missed');
      return;
    }
    this.nextClue -= dt;
    if (this.nextClue > 0 || !this.hideout) return;
    this.nextClue = randomBetween(1.5, 2.3) + difficulty * 0.12;
    // Le vent remue parfois un autre buisson : seul ce qui dépasse ne trompe jamais.
    if (chance(0.12 + difficulty * 0.09)) {
      const decoy = pick(this.spots.filter((spot) => spot !== this.hideout && !spot.wasChecked));
      if (decoy) decoy.rustle = 0.5;
    } else if (chance(0.5)) {
      this.hideout.rustle = 0.5;
    } else {
      this.peek = { side: chance(0.5) ? 1 : -1, age: 0 };
    }
    if (!this.peek) this.setup.play('drop', 1.9, 0.25);
  }

  private nextRound(): void {
    if (this.round < ROUNDS) {
      this.round++;
      this.enter('hello');
      return;
    }
    const { found, mistakes } = this;
    const medal = found === ROUNDS && mistakes <= 2 ? 'gold' : found >= 4 ? 'silver' : found === 3 ? 'bronze' : null;
    this.outcome = { medal, summary: `Trouvé ${found} fois sur ${ROUNDS} · ${mistakes} erreur${mistakes > 1 ? 's' : ''}` };
  }

  private spotAt({ x, y }: Point): Spot | null {
    let best: Spot | null = null;
    for (const spot of this.spots) {
      const { box } = spot;
      if (x < box.x - 5 || x > box.x + box.width + 5 || y < box.y - 5 || y > box.y + box.height + 5) continue;
      if (!best || spot.v > best.v) best = spot;
    }
    return best;
  }

  draw(): void {
    const { stage, wild } = this.setup;
    const { species, record } = wild;
    const [top, bottom] = [stage.height * 0.16 + 18, stage.height - 14];
    stage.ground();
    const size = stage.sizeOf(species, record.variant);
    const middle = { x: stage.width / 2, y: (top + bottom) / 2 + 16 };
    const isOut = this.phase === 'found' || this.phase === 'missed';

    for (const spot of [...this.spots].sort((a, b) => a.v - b.v)) {
      const x = spot.u * stage.width;
      const y = top + spot.v * (bottom - top);
      const isHideout = spot === this.hideout;
      if (isHideout && this.peek && this.phase === 'seeking') {
        const { side, age } = this.peek;
        const out = Math.sin((age / this.peekLength) * Math.PI) * PEEK;
        // On ne voit que le bout qui dépasse, du bon côté, au ras du sol.
        const reach = Math.max(0, spot.box.width / 2 - size.width / 2 + out);
        stage.creature({ species, variant: record.variant, x: x + side * reach, y: y - 1, facing: side > 0 ? FACING.right : FACING.left, time: this.time, clip: { x: side > 0 ? x : x - 80, y: y - 120, width: 80, height: 130 } });
      }
      stage.shadow(x, y, spot.box.width * 0.4);
      const sway = spot.rustle > 0 ? Math.sin(this.time * 46) * 1.8 : 0;
      spot.box = stage.item(spot.def, x + sway, y);
      if (spot.wasChecked && this.phase !== 'hello') stage.text('personne', x, y - spot.box.height - 5, { size: 10 });
      if (isHideout && isOut) {
        const state = this.phase === 'found' ? 'happy' : 'idle';
        stage.creature({ species, variant: record.variant, x, y: y + 9, z: Math.abs(Math.sin(this.phaseTime * 7)) * 7, state, time: this.time });
        stage.emote(this.phase === 'found' ? 'heart' : 'music', x, y - size.height - 8 - this.phaseTime * 8);
      }
    }
    if (this.phase === 'hello') {
      stage.shadow(middle.x, middle.y, 13);
      stage.creature({ species, variant: record.variant, ...middle, state: 'happy', time: this.time });
    }
    if (this.phase === 'hiding') {
      stage.fill('#2b1b36');
      stage.text(String(Math.max(1, 3 - Math.floor((this.phaseTime / EYES_SHUT) * 3))), stage.width / 2, stage.height / 2, { size: 60, color: '#ffe873' });
    }
  }
}
