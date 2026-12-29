import { clamp } from '../../core/math';
import { plural } from '../../core/text';
import type { ItemDef, Medal, Point, Rect } from '../../core/types';
import { Effects } from '../effects';
import { decorOf, drawFinale, drawSignal, FINALE, judge, medalFor, nextMedal, READY_TIME, type Minigame, type MinigameSetup, MINIGAME_INFO, type Outcome, type Player } from '../minigame';
import { type CreaturePose, FACING, type Placement, type Prop, type Sight, type Stage } from '../stage';
import { Crowd } from './crowd';
import { HOSTS, type StandId } from './info';

/** Durée du salut final. */
const PARTY_TIME = 1.8;
/** Hauteur que cache la barre du jeu, en haut. */
export const TOP = 38;
export const GOLD = ['#ffe873', '#fffdf5', '#ffba52'] as const;
const SPARKLE = 0.16;

/** Ce que la clôture laisse voir du public : des trous, de gauche à droite. */
type Gaps = readonly (readonly [number, number])[];
type Pose = Partial<Omit<CreaturePose, 'species' | 'variant' | 'x' | 'y' | 'time'>>;

/** Ce que partagent les stands de la fête foraine : le départ, le temps qui reste, les points, le salut final, et de quoi planter le décor. */
export abstract class Stand implements Minigame {
  readonly showsCursor = true;
  /** Assez de recul pour voir tout le stand, même sur un grand écran. */
  readonly sight: Sight = { width: 226, height: 340 };
  outcome: Outcome | null = null;
  points = 0;
  /** Exploits de la partie, dans l'ordre. */
  private readonly feats = new Set<string>();
  protected time = 0;
  private endedAt: number | null = null;
  protected readonly crowd: Crowd;
  protected readonly stage: Stage;
  protected readonly effects: Effects;
  protected readonly host: Player;
  protected readonly friend: Player;
  protected readonly play: MinigameSetup['play'];

  /** `left` : secondes de jeu ; infini quand la partie se compte autrement. */
  constructor(
    protected readonly setup: MinigameSetup,
    private readonly id: StandId,
    protected left = Infinity,
  ) {
    this.stage = setup.stage;
    this.play = setup.play;
    this.host = { record: setup.wild.record, species: this.species(HOSTS[id]) ?? setup.wild.species };
    this.friend = setup.friend ?? setup.wild;
    this.crowd = new Crowd((name) => setup.content.items.decorations.get(name), id);
    this.effects = new Effects(setup.stage, { gravity: 320, lift: 40, life: [0.35, 0.8], last: 0.95, above: 12, rise: 26, ceiling: TOP + 12 });
  }

  /** Ce que l'on fait en ce moment, dit au joueur. */
  protected abstract get advice(): string;
  /** Fait avancer la partie ; `isOn` : le jeu est lancé et n'est pas fini. */
  protected abstract tick(dt: number, isOn: boolean): void;
  protected abstract paint(): void;
  abstract press(point: Point, isTouch?: boolean): void;

  get hint(): string {
    return this.endedAt === null ? this.advice : 'Terminé !';
  }

  get score(): string {
    return this.tally(`${Math.ceil(Math.max(0, this.left))} s`);
  }

  /** Les points, ce qui reste à jouer, et la médaille que l'on vise. */
  protected tally(left: string): string {
    return `${plural(this.points, 'point')} · ${left}\n${nextMedal(this.id, this.points)}`;
  }

  /** Ce qui s'annonce au bouquet final. */
  protected get bouquet(): string {
    return 'Derniers instants !';
  }
  protected get isRush(): boolean {
    return this.isOn && this.left < FINALE;
  }

  get isOn(): boolean {
    return this.time >= READY_TIME && this.endedAt === null;
  }

  update(dt: number): void {
    this.time += dt;
    this.effects.update(dt);
    this.crowd.update(dt);
    if (this.isOn && (this.left -= dt * this.pace) <= 0) this.end();
    this.tick(dt, this.isOn);
    if (this.endedAt !== null && this.time - this.endedAt > PARTY_TIME) this.finish();
  }

  /** Vitesse du chronomètre : 0 le suspend. */
  protected get pace(): number {
    return 1;
  }

  draw(): void {
    const { stage, effects, time, endedAt } = this;
    this.paint();
    effects.drawSpecks();
    effects.drawShouts();
    drawSignal(stage, time, stage.height * 0.45);
    if (this.isRush) drawFinale(stage, this.left, this.bouquet, stage.height * 0.45);
    if (endedAt === null) return;
    const age = time - endedAt;
    stage.text('Terminé !', stage.width / 2, stage.height * 0.45, { size: 44 + Math.max(0, 0.15 - age) * 120, color: '#ffe873' });
  }

  protected end(): void {
    if (this.endedAt !== null) return;
    this.endedAt = this.time;
    this.left = Math.max(0, this.left);
    this.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    this.crowd.cheer(this.medal ? 2 : 0.5);
  }

  /** Une médaille au classement se gagne à la fin : d'ici là, tout peut changer. */
  get award(): Medal | null {
    return MINIGAME_INFO[this.id].attraction?.isRanked ? null : this.medal;
  }

  protected get medal(): Medal | null {
    return medalFor(this.id, this.points);
  }

  /** Les points de l'or : de quoi juger si un coup mérite qu'on applaudisse. */
  private get worthy(): number {
    const { medalAt, isRanked } = MINIGAME_INFO[this.id].attraction ?? {};
    return isRanked ? 20 : (medalAt?.gold ?? 20);
  }

  /** Ce que dit la carte de fin ; un stand peut raconter autre chose. */
  protected get summary(): string {
    const { unit = 'point', medalAt } = MINIGAME_INFO[this.id].attraction ?? {};
    const { goal } = medalAt ? judge([['gold', medalAt.gold], ['silver', medalAt.silver], ['bronze', medalAt.bronze]], this.points) : { goal: null };
    return `${plural(this.points, unit)} !${goal ? ` Prochain but : ${unit === 'point' ? goal : goal.replace('points', `${unit}s`)}.` : ' On ne peut pas rêver mieux.'}`;
  }

  protected finish(): void {
    this.review();
    this.outcome = { medal: this.medal, points: this.points, summary: this.summary, feats: [...this.feats], ...this.prizes };
  }

  /** Exploits qui ne se jugent qu'une fois la partie finie. */
  protected review(): void {}

  /** Ce qu'une machine donne à la place des points. */
  protected get prizes(): Pick<Outcome, 'plush' | 'capsules' | 'purse'> {
    return {};
  }

  /** Un exploit : il ne compte qu'une fois par partie, et s'annonce en haut de l'écran. */
  protected achieve(id: string): void {
    if (this.feats.has(id)) return;
    this.feats.add(id);
    const feat = this.setup.content.fair.feats[this.id]?.find((one) => one.id === id);
    if (this.outcome || this.endedAt !== null || !feat) return;
    this.effects.say(`★ ${feat.name}`, '#ffc4df', 17, { x: this.stage.width / 2, y: TOP + 34 });
    this.play('bell', 1.7, 0.35);
  }

  /** Gagne ou perd des points, et le dit là où ça se passe. */
  protected win(points: number, at: Point, label = ''): void {
    const held = this.medal;
    this.points = Math.max(0, this.points + points);
    if (points > 0) this.crowd.cheer(this.medal !== held ? 1.6 : clamp((points / this.worthy) * 5, 0.08, 0.6));
    const text = `${points > 0 ? '+' : '−'}${Math.abs(points)}`;
    this.effects.say(label ? `${label} ${text}` : text, points > 0 ? '#ffe873' : '#ffb3a6', points > 4 ? 22 : 17, at);
  }

  // ── De quoi dessiner ───────────────────────────────────────────────────────

  protected species(id: string): Player['species'] | undefined {
    return this.setup.content.species.get(id);
  }

  protected def(id: string): ItemDef | undefined {
    return decorOf(this.setup.content, `play_${id}`);
  }

  /** Une image du stand, par le milieu de sa base. */
  protected prop(id: string, x: number, y: number, placement: Placement & { sink?: number; cell?: number } = {}, stage = this.stage): Rect {
    return stage.item(this.def(id), x, y, placement);
  }

  protected creature({ species, record }: Player, x: number, y: number, pose: Pose = {}): void {
    this.stage.creature({ species, variant: record.variant, x, y, time: this.time, scale: 2, facing: FACING.down, ...pose });
  }

  /** Hôte et ami qui regardent : ils sautent de joie à la fin, ou dès que `isHappy`. */
  protected watch(player: Player, x: number, y: number, isHappy = false, pose: Pose = {}): void {
    const { stage } = this;
    const { width } = stage.sizeOf(player.species, player.record.variant);
    stage.shadow(x, y, width * (pose.scale ?? 2) * 0.42);
    const state = isHappy || this.endedAt !== null ? 'happy' : 'idle';
    this.creature(player, x, y, { state, ...pose });
  }

  /** Un décor de la carte, prêt à poser. */
  protected decor(id: string, x: number, y: number, cell = 0): Prop {
    return { def: this.setup.content.items.decorations.get(id), x, y, cell };
  }

  /** Le bois qui borde la fête : des rangées d'arbres jusqu'à `edge`, puis des buissons au pied. */
  protected grove(edge: number): Prop[] {
    const { width } = this.stage;
    const props: Prop[] = [];
    for (let y = ((edge - 20) % 30) - 30; y <= edge - 20; y += 30) for (let i = -1; i * 58 < width + 58; i++) props.push(this.decor((i + Math.round(y / 30)) % 3 === 0 ? 'pine' : 'tree', i * 58 + ((i * 29 + y * 7) % 17) + (Math.round(y / 30) % 2) * 29, y + ((i * 13) % 7), Math.abs(i) % 4));
    for (let i = 0; i * 38 < width + 38; i++) props.push(this.decor('bush', i * 38 + ((i * 17) % 11), edge - 6 + ((i * 5) % 7), (i * 5) % 8));
    return props;
  }

  /** Le décor immobile du stand, puis la fête qui continue derrière la clôture. */
  protected backdrop(key: string, paint: (still: Stage) => void): void {
    this.stage.still(key, paint);
    this.crowd.draw(this.stage);
  }

  /** Un pré à la lisière du bois, fermé par une clôture à hauteur de `edge` ; le public s'accoude dans les trous que laisse le stand. */
  protected meadow(still: Stage, edge: number, extras: readonly Prop[] = [], gaps: Gaps = [], near: readonly Point[] = []): void {
    this.crowd.gather(still, edge, gaps, near);
    const props = this.grove(edge - 10);
    for (let x = (still.width % 32) / 2; x < still.width + 32; x += 32) props.push(this.decor('fence', x, edge));
    still.ground();
    still.dress([...props, ...extras]);
  }

  /** Portique de rondins : deux poteaux plantés à `foot`, une poutre à `top`. */
  protected gantry(still: Stage, left: number, right: number, top: number, foot: number): void {
    for (const x of [left, right]) {
      still.shadow(x + 6, foot, 13);
      still.pave(this.def('post'), { x: Math.round(x) - 8, y: top + 6, width: 16, height: foot - top - 6 });
      still.fill('#3a1f28', { x: Math.round(x) - 8, y: foot, width: 16, height: 1 });
    }
    still.pave(this.def('beam'), { x: Math.round(left) - 16, y: top, width: Math.round(right - left) + 32, height: 14 });
  }

  /** Fanions pendus à une poutre, entre deux abscisses. */
  protected pennants(still: Stage, left: number, right: number, y: number): void {
    const width = Math.floor((right - left) / 24) * 24;
    still.pave(this.def('pennant'), { x: Math.round((left + right - width) / 2), y, width, height: 18 });
  }

  /** Ampoules qui clignotent une sur deux. */
  protected bulbs(points: readonly Point[]): void {
    const beat = Math.floor(this.time * 2.4);
    points.forEach(({ x, y }, i) => this.prop('bulb', x, y + 5, { cell: (i + beat) % 2 }));
  }

  /** Reflets qui scintillent sur ce qui est doré. */
  protected glitter({ x, y, width, height }: Rect, seed = 0): void {
    const beat = Math.floor(this.time / SPARKLE);
    for (let i = 0; i < 3; i++) {
      const luck = Math.abs(Math.sin((beat + i * 7 + seed) * 12.9898) * 43758.5453) % 1;
      const other = Math.abs(Math.sin((beat + i * 13 + seed) * 78.233) * 12543.123) % 1;
      this.stage.speck(GOLD[i % 2]!, x + luck * width, y + other * height, 2 + (i % 2));
    }
  }
}

export const isIn = ({ x, y }: Point, area: Rect, margin = 0): boolean => x > area.x - margin && x < area.x + area.width + margin && y > area.y - margin && y < area.y + area.height + margin;
