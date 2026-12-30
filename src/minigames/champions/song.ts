import { chance, clamp, pick, randomBetween } from '../../core/math';
import type { Direction, Point } from '../../core/types';
import { CONFETTI } from '../alps';
import { CrystalEcho, GLOWS, NOTES, type Crystal, type Singer } from '../echo';
import { READY_TIME, tierOf, type MinigameSetup } from '../minigame';
import { drawStars, drawVerdict, farewellOf, PARTY, rivalOf, verdict } from './duel';

/** Deux manches gagnées, et le duel est plié. */
const NEEDED = 2;
/** Ce que change chaque palier : cristaux dans la salle, notes ajoutées à chaque tour, temps entre deux de ses notes, temps qu'on nous laisse pour chacune des nôtres, noir de la salle, et jusqu'où va sa mémoire. */
const TIERS = [
  { crystals: 4, adds: 1, beat: 0.62, patience: 6, depth: 0.42, memory: 3.6 },
  { crystals: 5, adds: 1, beat: 0.48, patience: 5, depth: 0.6, memory: 5 },
  { crystals: 6, adds: 2, beat: 0.4, patience: 4.2, depth: 0.72, memory: 7 },
] as const;
/** Temps mort entre deux tours, puis entre deux manches. */
const BREATH = 0.75;
const PAUSE = 2.6;

type Phase = 'his' | 'mine' | 'between';

/** Chacun reprend l'air de l'autre et l'allonge ; le premier qui se trompe perd la manche. */
export class SongDuel extends CrystalEcho {
  private phase: Phase = 'his';
  /** L'air, par rangs de cristaux, et où l'on en est. */
  private melody: number[] = [];
  private at = 0;
  private clock = 0;
  /** La note où il va se tromper, s'il se trompe. */
  private slip: number | null = null;
  private readonly wins = { mine: 0, his: 0 };
  /** Ce qu'il fallait jouer, montré à la fin d'une manche. */
  private missed: number | null = null;
  private news = '';
  /** Traits de voix, du chanteur à son cristal. */
  private calls: { from: Point; to: Point; color: string; age: number }[] = [];
  private rings: { at: Point; color: string; age: number }[] = [];
  private longest = 0;
  /** Au clavier : le cristal visé. */
  private chosen: number | null = null;

  constructor(setup: MinigameSetup) {
    super({ ...setup, mate: rivalOf(setup) });
    this.pass('his');
  }

  private get level(): (typeof TIERS)[number] {
    return TIERS[tierOf(this.setup.difficulty)];
  }

  protected override get wanted(): number {
    return this.level.crystals;
  }

  protected override get cracked(): number {
    return 0;
  }

  protected override get depth(): number {
    return this.level.depth * (1 - this.shine);
  }

  private get friend(): Singer {
    return this.singers[0]!;
  }

  private get champion(): Singer {
    return this.singers[1]!;
  }

  private get hasWon(): boolean {
    return this.wins.mine >= NEEDED;
  }

  override get award(): null {
    return null;
  }

  override get score(): string {
    return `Vous ${this.wins.mine} sur ${NEEDED}\n${this.champion.player.species.name} ${this.wins.his} sur ${NEEDED}`;
  }

  override get hint(): string {
    if (this.endedAt !== null) return '';
    const { name } = this.champion.player.species;
    if (this.phase === 'between') return this.news;
    if (this.phase === 'his') return `${name} chante : retenez son air`;
    const left = this.asked - this.at;
    if (this.at >= this.asked - this.level.adds) return this.level.adds > 1 ? `Inventez ${left > 1 ? 'deux notes' : 'encore une note'} : à lui de les retenir !` : 'Ajoutez une note de votre choix !';
    return `À vous : rejouez les ${this.melody.length === 1 ? 'mêmes notes' : `${this.melody.length} notes`}, dans l’ordre`;
  }

  // ── Notes ──────────────────────────────────────────────────────────────────

  override press(point: Point): void {
    const near = this.crystals.map((one, i) => ({ i, gap: Math.hypot(one.x - point.x, one.y - 20 - point.y) })).sort((a, b) => a.gap - b.gap)[0];
    if (near && near.gap < 46) this.answer(near.i);
  }

  override strike(): void {
    if (this.chosen !== null) this.answer(this.chosen);
  }

  /** Les flèches vont d'un cristal à l'autre, la barre d'espace le fait chanter. */
  tap(side: Direction): void {
    const from = this.chosen === null ? this.friend : this.crystals[this.chosen]!;
    const [dx, dy] = side === 'left' ? [-1, 0] : side === 'right' ? [1, 0] : side === 'up' ? [0, -1] : [0, 1];
    const next = this.crystals.map((one, i) => {
      const along = (one.x - from.x) * dx + (one.y - from.y) * dy;
      return { i, along, cost: along + Math.abs((one.x - from.x) * dy + (one.y - from.y) * dx) * 1.6 };
    }).filter(({ i, along }) => i !== this.chosen && along > 6).sort((a, b) => a.cost - b.cost)[0];
    if (next) this.chosen = next.i;
  }

  private answer(index: number): void {
    if (this.phase !== 'mine' || this.endedAt !== null) return;
    const isNew = this.at >= this.melody.length;
    if (isNew && index === this.melody.at(-1)) {
      this.effects.say('Une autre !', '#d9d2f0', 18, this.above(index));
      return;
    }
    if (!isNew && index !== this.melody[this.at]) return this.lose(this.melody[this.at]!, index, 'Raté ! Ce n’était pas ce cristal');
    if (isNew) this.melody.push(index);
    this.ring(this.friend, index);
    this.at++;
    this.clock = 0;
    this.longest = Math.max(this.longest, this.at);
    if (this.at < this.asked) return;
    this.effects.say(this.asked > 5 ? 'Bravo !' : 'Bien !', '#ffe873', 24, { x: this.friend.x, y: this.friend.y - 44 });
    this.pass('his');
  }

  private above(index: number): Point {
    const { x, y } = this.crystals[index]!;
    return { x, y: y - 34 };
  }

  /** Un cristal répond à l'une des deux voix. */
  private ring(singer: Singer, index: number, isWrong = false): void {
    const crystal = this.crystals[index]!;
    const color = isWrong ? '#8f86b0' : GLOWS[crystal.tint]!;
    const to = this.above(index);
    crystal.glow = isWrong ? 0.2 : 1;
    crystal.shake = 0.3;
    singer.singing = 0.45;
    this.calls.push({ from: { x: singer.x, y: singer.y - 22 }, to, color, age: 0 });
    this.rings.push({ at: { x: to.x, y: to.y + 14 }, color, age: 0 });
    this.effects.burst([color, '#ffffff', color], to, isWrong ? 5 : 12, 110);
    this.setup.play(isWrong ? 'drop' : 'bell', isWrong ? 1.6 : NOTES[Math.min(NOTES.length - 1, index + (this.crystals.length < 6 ? 1 : 0))]!, isWrong ? 0.7 : 0.75);
  }

  // ── Tours et manches ───────────────────────────────────────────────────────

  private pass(to: 'his' | 'mine'): void {
    this.phase = to;
    this.at = 0;
    this.clock = -BREATH;
    this.asked = this.melody.length + this.level.adds;
    if (to === 'his') this.slip = chance(this.risk) ? Math.floor(randomBetween(0.35, 1) * this.melody.length) : null;
  }

  /** Ses chances de se perdre : elles montent avec la longueur de l'air, et plus vite si l'air n'est pas monotone. */
  private get risk(): number {
    const { melody, level } = this;
    if (melody.length < 3) return 0;
    const twists = melody.filter((note, i) => i < 2 || note !== melody[i - 2]).length;
    const load = melody.length * 0.45 + twists * 0.55;
    return clamp(0.42 + (load - level.memory) * 0.2, 0, 0.92);
  }

  private lose(right: number, wrong: number | null, news: string): void {
    if (wrong !== null) this.ring(this.friend, wrong, true);
    this.endRound(false, right, news);
  }

  private endRound(isMine: boolean, right: number, news: string): void {
    if (isMine) this.wins.mine++;
    else this.wins.his++;
    this.news = news;
    this.missed = right;
    this.phase = 'between';
    this.clock = 0;
    this.effects.say(isMine ? 'Manche gagnée !' : 'Manche perdue', isMine ? '#ffe873' : '#ffd0c4', 28, { x: this.setup.stage.width / 2, y: this.setup.stage.height * 0.42 });
    this.setup.play(isMine ? 'evolve' : 'pet', 1.1, 0.5);
    if (Math.max(this.wins.mine, this.wins.his) < NEEDED) return;
    this.endedAt = this.time;
  }

  override update(dt: number): void {
    this.fade(dt);
    this.calls = this.calls.filter((call) => (call.age += dt) < 0.3);
    this.rings = this.rings.filter((ring) => (ring.age += dt) < 0.6);
    if (this.time < READY_TIME) return;
    this.clock += dt;
    if (this.endedAt !== null) {
      if (this.hasWon && chance(dt * 8)) {
        const crystal = pick(this.crystals)!;
        crystal.glow = 1;
        this.effects.burst(CONFETTI, { x: crystal.x, y: crystal.y - 30 }, 10, 120);
      }
      if (this.time > this.endedAt + PARTY) this.outcome = verdict(this.setup, this.hasWon, `${this.wins.mine} manche${this.wins.mine > 1 ? 's' : ''} à ${this.wins.his}, et jusqu’à ${this.longest} notes de mémoire.`);
      return;
    }
    if (this.phase === 'between') return this.pauseRound();
    if (this.phase === 'mine') {
      if (this.clock > this.level.patience) this.lose(this.melody[this.at] ?? 0, null, 'Trop long ! L’air s’est perdu dans la grotte');
      return;
    }
    this.singOn();
  }

  /** Il reprend l'air, note après note, puis y ajoute la sienne. */
  private singOn(): void {
    if (this.clock < this.level.beat) return;
    if (this.at >= this.asked) return this.pass('mine');
    this.clock = 0;
    const known = this.melody[this.at];
    if (known !== undefined && this.at === this.slip) {
      const wrong = pick(this.crystals.map((_, i) => i).filter((i) => i !== known))!;
      this.ring(this.champion, wrong, true);
      return this.endRound(true, known, `${this.champion.player.species.name} s’est trompé !`);
    }
    const note = known ?? pick(this.crystals.map((_, i) => i).filter((i) => i !== this.melody.at(-1)))!;
    if (known === undefined) this.melody.push(note);
    this.ring(this.champion, note);
    this.at++;
  }

  /** Le bon cristal brille un moment ; puis celui qui a perdu commence l'air suivant. */
  private pauseRound(): void {
    if (this.missed !== null && this.clock > 0.7 && this.clock < 2.1) this.crystals[this.missed]!.glow = 0.6 + Math.sin(this.clock * 14) * 0.4;
    if (this.clock < PAUSE) return;
    this.missed = null;
    this.melody = [];
    this.pass('his');
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected override get awaited(): Set<Crystal> {
    return new Set();
  }

  protected override get farewell(): string {
    return '';
  }

  protected override drawSinger(singer: Singer): void {
    super.drawSinger(singer, this.endedAt !== null && (singer === this.friend) === this.hasWon);
  }

  protected override drawVoices(): void {
    const { stage } = this.setup;
    // Au pied de chaque estrade, les manches gagnées.
    for (const singer of this.singers) drawStars(stage, singer === this.friend ? this.wins.mine : this.wins.his, NEEDED, { x: singer.x - 7, y: singer.y + 33 }, 1);
    for (const { from, to, color, age } of this.calls) for (let i = 0; i < 9; i++) {
      const share = clamp(age / 0.22 - i * 0.07, 0, 1);
      if (share > 0 && share < 1) stage.speck(i % 3 === 0 ? '#ffffff' : color, from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share + Math.sin(share * 14 + i) * 3, i < 3 ? 4 : 3);
    }
    for (const { at, color, age } of this.rings) for (let i = 0; i < 34; i++) {
      const [angle, r] = [(i / 34) * Math.PI * 2, 18 + age * 62];
      if (age < 0.4 || i % 2 === 0) stage.speck(color, at.x + Math.cos(angle) * r, at.y + Math.sin(angle) * r * 0.82, age < 0.25 ? 3 : 2);
    }
    if (this.endedAt !== null) return drawVerdict(stage, farewellOf(this.setup, this.hasWon), this.hasWon, this.time - this.endedAt, stage.height * 0.34);
    if (this.phase === 'mine') this.drawScore();
    if (this.chosen !== null && this.phase === 'mine') {
      const { x, y } = this.crystals[this.chosen]!;
      for (let i = 0; i < 24; i++) stage.speck('#fffdf5', x + Math.cos((i / 24) * Math.PI * 2) * 27, y - 20 + Math.sin((i / 24) * Math.PI * 2) * 27, 2);
    }
  }

  /** Au-dessus de notre ami : une perle par note, celles que l'on invente cerclées d'or, et le temps qu'il reste. */
  private drawScore(): void {
    const { stage } = this.setup;
    const { asked, at, melody, clock, level: { patience } } = this;
    const step = Math.min(16, (stage.width - 40) / asked);
    const wide = step * asked;
    const left = clamp(this.friend.x - wide / 2, 12, stage.width - 12 - wide);
    const y = Math.round(this.friend.y - stage.sizeOf(this.friend.player.species, this.friend.player.record.variant).height - 26);
    stage.fill('rgb(20 12 44 / 78%)', { x: left - 5, y: y - 9, width: wide + 10, height: 22 });
    for (let i = 0; i < asked; i++) {
      const x = Math.round(left + step * (i + 0.5));
      const isNew = i >= melody.length || i >= asked - this.level.adds;
      const color = i < at ? GLOWS[this.crystals[melody[i]!]!.tint]! : isNew ? '#ffe873' : '#8f86b0';
      const r = i === at ? 5 + (Math.sin(this.time * 9) > 0 ? 1 : 0) : 4;
      stage.fill(color, { x: x - r + 1, y: y - r, width: r * 2 - 1, height: r * 2 + 1 });
      stage.fill(color, { x: x - r, y: y - r + 1, width: r * 2 + 1, height: r * 2 - 1 });
      if (i >= at) stage.fill('#1b1334', { x: x - r + 2, y: y - r + 2, width: r * 2 - 3, height: r * 2 - 3 });
      if (i < at) stage.fill('#ffffff', { x: x - 1, y: y - 2, width: 1, height: 2 });
    }
    const share = clamp(1 - Math.max(0, clock) / patience, 0, 1);
    stage.fill('#3b2d63', { x: left, y: y + 8, width: wide, height: 2 });
    stage.fill(share < 0.3 ? '#ff8a70' : '#aee6ff', { x: left, y: y + 8, width: Math.round(wide * share), height: 2 });
  }
}
