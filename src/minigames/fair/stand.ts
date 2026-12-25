import { plural } from '../../core/text';
import type { ItemDef, Point, Rect } from '../../core/types';
import { Effects } from '../effects';
import { decorOf, drawSignal, judge, medalFor, READY_TIME, type Minigame, type MinigameSetup, MINIGAME_INFO, type Outcome, type Player } from '../minigame';
import { type CreaturePose, FACING, type Placement, type Prop, type Stage } from '../stage';
import { HOSTS, type StandId } from './info';

/** Durée du salut final. */
const PARTY_TIME = 1.8;
/** Hauteur que cache la barre du jeu, en haut. */
export const TOP = 38;
export const GOLD = ['#ffe873', '#fffdf5', '#ffba52'] as const;
const SPARKLE = 0.16;

/** Couleurs des tentures : leur case dans play_awning, play_drape, play_swag et play_counter. */
export const TINT = { coral: 0, teal: 1, violet: 2, orange: 3, green: 4, pink: 5, blue: 6, yellow: 7, navy: 8 } as const;
type Tint = keyof typeof TINT;

type Pose = Partial<Omit<CreaturePose, 'species' | 'variant' | 'x' | 'y' | 'time'>>;

/** Ce que partagent les stands de la fête foraine : le départ, le temps qui reste, les points, le salut final, et de quoi tendre un stand. */
export abstract class Stand implements Minigame {
  readonly showsCursor = true;
  outcome: Outcome | null = null;
  points = 0;
  protected time = 0;
  private endedAt: number | null = null;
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
    return `${plural(this.points, 'point')}\n${Math.ceil(Math.max(0, this.left))} s`;
  }

  get isOn(): boolean {
    return this.time >= READY_TIME && this.endedAt === null;
  }

  update(dt: number): void {
    this.time += dt;
    this.effects.update(dt);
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
    if (endedAt === null) return;
    const age = time - endedAt;
    stage.text('Terminé !', stage.width / 2, stage.height * 0.45, { size: 44 + Math.max(0, 0.15 - age) * 120, color: '#ffe873' });
  }

  protected end(): void {
    if (this.endedAt !== null) return;
    this.endedAt = this.time;
    this.left = Math.max(0, this.left);
    this.play(medalFor(this.id, this.points) ? 'evolve' : 'pet', 1, 0.8);
  }

  /** Ce que dit la carte de fin ; un stand peut raconter autre chose. */
  protected get summary(): string {
    const { unit = 'point', medalAt } = MINIGAME_INFO[this.id].attraction ?? {};
    const { goal } = medalAt ? judge([['gold', medalAt.gold], ['silver', medalAt.silver], ['bronze', medalAt.bronze]], this.points) : { goal: null };
    return `${plural(this.points, unit)} !${goal ? ` Prochain but : ${unit === 'point' ? goal : goal.replace('points', `${unit}s`)}.` : ' On ne peut pas rêver mieux.'}`;
  }

  private finish(): void {
    this.outcome = { medal: medalFor(this.id, this.points), points: this.points, summary: this.summary };
  }

  /** Gagne ou perd des points, et le dit là où ça se passe. */
  protected win(points: number, at: Point, label = ''): void {
    const before = this.points;
    this.points = Math.max(0, before + points);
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

  /** La fête au loin : ciel en dégradé, collines, manège et grande roue voilés par la distance. */
  protected fairground(stage: Stage, ground: number, sky: readonly string[], haze: string): void {
    const { width } = stage;
    sky.forEach((color, i) => stage.fill(color, { x: 0, y: (ground * i) / sky.length, width, height: ground / sky.length + 1 }));
    for (const [color, rise, step, shift] of [['#8fc7c4', 46, 120, 0], ['#79bb8e', 26, 90, 50]] as const) {
      const hills = new Path2D();
      for (let x = shift - step; x < width + step; x += step) hills.ellipse(x, ground + 4, step * 0.72, rise, 0, Math.PI, 0);
      stage.fill(color, hills);
    }
    const { decorations } = this.setup.content.items;
    stage.item(decorations.get('fair_merry'), width * 0.2, ground + 6);
    stage.item(decorations.get('fair_wheel'), width * 0.82, ground + 8);
    stage.fill(haze, { x: 0, y: 0, width, height: ground });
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
    for (let i = 0; i * 38 < width + 38; i++) props.push(this.decor('bush', i * 38 + ((i * 17) % 11), edge - 6 + ((i * 5) % 7)));
    return props;
  }

  protected cloth(stage: Stage, id: 'awning' | 'drape' | 'swag' | 'counter', tint: Tint, area: Rect): void {
    stage.pave(this.def(id), area, TINT[tint]);
  }

  /** Ampoules qui clignotent une sur deux. */
  protected bulbs(points: readonly Point[]): void {
    const beat = Math.floor(this.time * 2.4);
    points.forEach(({ x, y }, i) => this.prop('bulb', x, y + 5, { cell: (i + beat) % 2 }));
  }

  /** Rangée d'ampoules bien réparties. */
  protected garland(x0: number, x1: number, y: number, step = 26): void {
    const count = Math.max(2, Math.round((x1 - x0) / step));
    this.bulbs(Array.from({ length: count + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / count, y })));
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
