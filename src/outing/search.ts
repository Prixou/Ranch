import { chance, distance, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { CreatureRecord, Point, SoundId, SpeciesDef } from '../core/types';
import type { Outcome } from '../minigames/minigame';
import { FACING } from '../minigames/stage';
import type { Camera } from '../render/camera';
import { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';

const ROUNDS = 3;
/** Temps où l'on ferme les yeux, puis où l'on se retrouve. */
const EYES_SHUT = 2.4;
const REVEAL = 2.2;
/** Largeur d'ombre à partir de laquelle un décor peut cacher quelqu'un. */
const MIN_SHADOW = 13;
/** Au-dessus de cette hauteur, on se cache dans le feuillage et non derrière le pied. */
const TALL = 60;
/** Ce qui dépasse de la cachette, en pixels. */
const PEEK = 10;
const FINGER = 6;
/** Part d'un décor qui doit rester visible pour que l'on s'y cache : derrière un sapin, un buisson serait introuvable. */
const MIN_VISIBLE = 0.4;
/** Finesse de cette mesure, en pixels. */
const GRAIN = 4;
/** Le rideau d'arbres qui ferme la carte, en pixels : rien à y fouiller. */
const BORDER = 48;
/** Et l'on ne se cache pas juste à côté : les cimes du bord couvriraient la cachette. */
const HIDEOUT_BORDER = 96;
/** Distance à la cachette, en pixels du monde, et ce que l'on en dit. */
const WARMTH: readonly [number, string][] = [[120, 'Brûlant !'], [250, 'Chaud !'], [430, 'Tiède…'], [Infinity, 'Froid…']];
const COMPASS = ['à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest', 'au nord', 'au nord-est'];

type Phase = 'hiding' | 'seeking' | 'found' | 'missed';

/** Cache-cache grandeur nature : le Pokémon se cache quelque part dans son biome, et l'on parcourt la carte pour le trouver. */
export class Search {
  outcome: Outcome | null = null;
  phase: Phase = 'hiding';
  private phaseTime = 0;
  private round = 1;
  private found = 0;
  private mistakes = 0;
  private triesLeft = 0;
  private readonly hider: Actor;
  /** Tout ce que l'on peut fouiller, du premier plan vers le fond, et parmi eux ce qui est assez grand pour lui. */
  private readonly spots: readonly DecorInstance[];
  private readonly hideouts: readonly DecorInstance[];
  private hideout: DecorInstance | null = null;
  private readonly checked = new Set<DecorInstance>();
  private peek: { side: -1 | 1; age: number } | null = null;
  private nextClue = 0;
  private news = '';
  private newsAge = 0;
  private readonly tries: number;
  private readonly patience: number;

  constructor(
    private readonly world: World,
    private readonly camera: Camera,
    private readonly record: CreatureRecord,
    private readonly species: SpeciesDef,
    private readonly difficulty: number,
    private readonly play: (sound: SoundId, pitch?: number, volume?: number) => void,
  ) {
    this.tries = difficulty <= 2 ? 6 : difficulty === 3 ? 5 : 4;
    this.patience = 60 - Math.min(difficulty, 5) * 4;
    this.hider = new Actor(record, species);
    const start = world.findActor(record.uid);
    if (start) Object.assign(this.hider, { x: start.x, y: start.y });
    this.spots = world.decor.filter((decor) => decor.def.shadowRadius >= MIN_SHADOW && this.isReachable(decor)).sort((a, b) => b.y - a.y);
    const height = world.headHeight(this.hider);
    const inner = this.spots.filter((spot) => world.terrain.isInside(spot, HIDEOUT_BORDER) && this.visibleShare(spot) >= MIN_VISIBLE);
    const fitting = inner.filter((spot) => {
      const bounds = this.boundsOf(spot);
      return bounds.height > TALL || height <= bounds.height + 2;
    });
    this.hideouts = fitting.length > ROUNDS ? fitting : inner.length > ROUNDS ? inner : this.spots;
    world.removeActor(record.uid);
    this.hide();
  }

  get hint(): string {
    const { nickname } = this.record;
    switch (this.phase) {
      case 'hiding':
        return `${nickname} va se cacher…`;
      case 'seeking':
        return this.news || `Où est ${nickname} ?`;
      case 'found':
        return 'Trouvé !';
      case 'missed':
        return 'Il était là !';
    }
  }

  get score(): string {
    const left = Math.max(0, Math.ceil(this.patience - this.phaseTime));
    return `${this.round}/${ROUNDS}${this.phase === 'seeking' ? ` · ${left} s` : ''}\n${plural(this.triesLeft, 'essai')}`;
  }

  /** Compte à rebours, tant que les yeux sont fermés. */
  get countdown(): number | null {
    return this.phase === 'hiding' ? Math.max(1, Math.ceil((1 - this.phaseTime / EYES_SHUT) * 3)) : null;
  }

  update(dt: number): void {
    if (this.outcome) return;
    this.phaseTime += dt;
    this.newsAge += dt;
    if (this.newsAge > 2.6) this.news = '';
    this.hider.animate(dt, 0);
    if (this.phase === 'hiding' && this.phaseTime > EYES_SHUT) this.open();
    else if (this.phase === 'seeking') this.giveClues(dt);
    else if (this.phase === 'found' || this.phase === 'missed') {
      if (this.phase === 'missed') this.hider.z = Math.abs(Math.sin(this.phaseTime * 7)) * 7;
      if (this.phaseTime > REVEAL) this.nextRound();
    }
  }

  /** Fouille l'endroit touché ; toucher l'herbe ne coûte rien. */
  tap(point: Point): void {
    const { hideout } = this;
    if (this.phase !== 'seeking' || !hideout) return;
    const spot = this.spotAt(point);
    // Le surprendre quand il dépasse compte aussi.
    if (spot === hideout || (this.peek && distance(point, { x: this.hider.x, y: this.hider.y - this.hider.z - 10 }) < 22)) {
      this.found++;
      this.play('pet', 1.3);
      this.reveal('found');
      return;
    }
    if (!spot || this.checked.has(spot)) return;
    this.checked.add(spot);
    spot.rustle = 0.4;
    this.mistakes++;
    this.triesLeft--;
    this.play('drop', 1.2, 0.7);
    this.world.say(WARMTH.find(([reach]) => distance(spot, hideout) < reach)![1], spot, this.boundsOf(spot).height * 0.7);
    if (this.triesLeft === 0) this.reveal('missed');
  }

  canCheck(point: Point): boolean {
    const spot = this.phase === 'seeking' ? this.spotAt(point) : null;
    return spot !== null && !this.checked.has(spot);
  }

  /** Il sort de sa cachette et reprend sa vie dans le biome. */
  end(): void {
    const { world, hider, record } = this;
    world.hider = null;
    record.position = world.terrain.nearestWalkable(hider);
    if (!world.findActor(record.uid)) world.addActor(record);
  }

  // ── Manches ────────────────────────────────────────────────────────────────

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
    this.peek = null;
  }

  /** Choisit une cachette, d'autant plus loin de la précédente que le jeu est difficile. */
  private hide(): void {
    const from = { x: this.hider.x, y: this.hider.y };
    const reach = 260 + this.difficulty * 110;
    const others = this.hideouts.filter((spot) => spot !== this.hideout);
    this.hideout = pick(others.filter((spot) => distance(spot, from) > 130 && distance(spot, from) < reach)) ?? pick(others) ?? null;
    this.world.hider = null;
    this.checked.clear();
    this.triesLeft = this.tries;
    this.nextClue = 2;
    this.news = this.hideout && this.difficulty <= 2 ? `Il a filé ${headingTo(from, this.hideout)}…` : '';
    this.enter('hiding');
    // Nulle part où se cacher : la partie s'arrête là, sans perdant.
    if (!this.hideout) this.outcome = { medal: 'bronze', summary: 'Aucune cachette dans les parages' };
  }

  private open(): void {
    this.newsAge = 0;
    this.enter('seeking');
  }

  private reveal(phase: 'found' | 'missed'): void {
    const { hider, hideout, world } = this;
    if (!hideout) return;
    this.enter(phase);
    hideout.rustle = 0.4;
    Object.assign(hider, { x: hideout.x, y: hideout.y + 9, z: 0, direction: 'down', direction8: FACING.down, mood: phase === 'found' ? 'happy' : 'idle' });
    world.hider = hider;
    world.emote(hider, phase === 'found' ? 'heart' : 'music', phase === 'found' ? 3 : 1);
    this.camera.glideTo(hideout);
  }

  private nextRound(): void {
    if (this.round < ROUNDS) {
      this.round++;
      this.hide();
      return;
    }
    const { found, mistakes } = this;
    const medal = found === ROUNDS && mistakes <= 3 ? 'gold' : found === ROUNDS ? 'silver' : found === 2 ? 'bronze' : null;
    this.outcome = { medal, summary: `Trouvé ${found} fois sur ${ROUNDS} · ${plural(mistakes, 'erreur')}` };
  }

  // ── Indices ────────────────────────────────────────────────────────────────

  private get peekLength(): number {
    return 1.5 - Math.min(this.difficulty, 5) * 0.13;
  }

  private giveClues(dt: number): void {
    const { hideout, difficulty, world } = this;
    if (!hideout) return;
    if (this.phaseTime > this.patience) {
      this.reveal('missed');
      return;
    }
    if (this.peek) this.showPeek(this.peek, hideout, dt);
    this.nextClue -= dt;
    if (this.nextClue > 0) return;
    this.nextClue = randomBetween(2.4, 3.4) + difficulty * 0.2;
    // Le vent remue parfois un autre feuillage : seul ce qui dépasse ne trompe jamais.
    if (chance(0.08 + difficulty * 0.08)) {
      const decoy = pick(this.spots.filter((spot) => spot !== hideout && !this.checked.has(spot) && this.isInView(spot)));
      if (decoy) this.shake(decoy);
      return;
    }
    if (!this.isInView(hideout)) {
      this.play('drop', 1.9, 0.12);
      if (difficulty <= 3) this.tell(`Ça bruisse ${headingTo(this.camera, hideout)}…`);
    } else if (chance(0.5)) {
      this.shake(hideout);
    } else {
      this.peek = { side: chance(0.5) ? 1 : -1, age: 0 };
      this.showPeek(this.peek, hideout, 0);
      world.hider = this.hider;
    }
  }

  private shake(spot: DecorInstance): void {
    spot.rustle = 0.6;
    this.play('drop', 1.9, 0.3);
  }

  /** Il sort le bout du museau sur le côté, puis se ravise. */
  private showPeek(peek: { side: -1 | 1; age: number }, hideout: DecorInstance, dt: number): void {
    peek.age += dt;
    if (peek.age > this.peekLength) {
      this.peek = null;
      this.world.hider = null;
      return;
    }
    const bounds = this.boundsOf(hideout);
    const { sheet } = this.world.poseOf(this.hider);
    const width = sheet.visibleArea.width * (sheet.isPmd ? 1 : this.species.scale);
    const reach = Math.max(4, bounds.width / 2 - width / 2) + Math.sin((peek.age / this.peekLength) * Math.PI) * PEEK - 2;
    Object.assign(this.hider, {
      x: hideout.x + peek.side * reach,
      y: hideout.y - 1,
      z: bounds.height > TALL ? bounds.height * 0.27 : 0,
      facing: peek.side,
      direction: peek.side > 0 ? 'right' : 'left',
      direction8: peek.side > 0 ? FACING.right : FACING.left,
      mood: 'idle',
    });
  }

  private tell(news: string): void {
    this.news = news;
    this.newsAge = 0;
  }

  // ── Lieux ──────────────────────────────────────────────────────────────────

  private boundsOf({ def, x, y }: DecorInstance): { x: number; y: number; width: number; height: number } {
    return this.world.boundsOf(def, { x, y });
  }

  /** Seulement dans la partie où l'on se promène : les arbres du bord ne cachent personne. */
  private isReachable({ x, y }: Point): boolean {
    const { terrain } = this.world;
    return terrain.isInside({ x, y }, BORDER) && distance(terrain.nearestWalkable({ x, y: y + 6 }), { x, y }) < 24;
  }

  private isInView({ x, y }: Point): boolean {
    const view = this.camera.visibleArea();
    return x > view.x && x < view.x + view.width && y - 20 > view.y && y - 20 < view.y + view.height;
  }

  /** Ce que montre l'image à cet endroit, ou tout près. Le vide autour d'un sapin ne cache pas le buisson d'à côté. */
  private spotAt(point: Point): DecorInstance | null {
    const touched = this.drawnAt(point);
    if (touched) return touched;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const near = this.drawnAt({ x: point.x + Math.cos(angle) * FINGER, y: point.y + Math.sin(angle) * FINGER });
      if (near) return near;
    }
    return null;
  }

  private drawnAt(point: Point): DecorInstance | null {
    return this.spots.find((spot) => this.world.isDrawnAt(spot.def, spot, point)) ?? null;
  }

  /** Part de son image, de 0 à 1, que les décors placés devant ne recouvrent pas. */
  private visibleShare(spot: DecorInstance): number {
    const { world } = this;
    const { x, y, width, height } = this.boundsOf(spot);
    const covers = this.spots.slice(0, this.spots.indexOf(spot)).filter((other) => {
      const box = this.boundsOf(other);
      return box.x < x + width && box.x + box.width > x && box.y < y + height && box.y + box.height > y;
    });
    if (covers.length === 0) return 1;
    let [drawn, visible] = [0, 0];
    for (let dx = GRAIN / 2; dx < width; dx += GRAIN) {
      for (let dy = GRAIN / 2; dy < height; dy += GRAIN) {
        const point = { x: x + dx, y: y + dy };
        if (!world.isDrawnAt(spot.def, spot, point)) continue;
        drawn++;
        if (!covers.some((other) => world.isDrawnAt(other.def, other, point))) visible++;
      }
    }
    return visible / Math.max(1, drawn);
  }
}

const headingTo = (from: Point, to: Point): string => COMPASS[(Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) + 8) % 8]!;
