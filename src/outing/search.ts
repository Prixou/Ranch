import { distance } from '../core/math';
import { plural } from '../core/text';
import type { CreatureRecord, Medal, Point, SoundId, SpeciesDef } from '../core/types';
import { tierOf, type Outcome } from '../minigames/minigame';
import type { Camera } from '../render/camera';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';
import { ARRIVAL_MARGIN, Hider } from './hider';
import { Hideouts } from './hideouts';

/** Une partie : prises de chacun, et prises en tout pour chaque médaille ; à la dernière, elle est gagnée d'avance. */
interface Rules {
  each: number;
  medals: Record<number, Medal>;
  /** Secondes de jeu, et ce qu'en retire chaque niveau de difficulté. */
  time: number;
}
const ALONE: Rules = { each: 3, medals: { 1: 'bronze', 2: 'silver', 3: 'gold' }, time: 60 };
/** À deux, il faut avoir attrapé l'un et l'autre pour gagner. */
const DUO: Rules = { each: 2, medals: { 2: 'bronze', 3: 'silver', 4: 'gold' }, time: 85 };
const TIME_PER_LEVEL = 4;
/** Temps où l'on ferme les yeux, et retrouvailles de la fin. */
const EYES_SHUT = 1.6;
const REVEAL = 1.6;
/** Secondes perdues en fouillant une cachette vide. */
const MISTAKE_COST = 3;
/** Durée des annonces en grand au milieu de l'écran. */
const SHOUT = 1.5;
/** La zone tracée au sol autour de sa cachette : son rayon à chaque palier, plus large quand c'est plus difficile. */
const LAIR_RADIUS = [74, 108, 144] as const;
const COMPASS = ['à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest', 'au nord', 'au nord-est'];

type Phase = 'hiding' | 'playing' | 'over';

/** Cache-cache grandeur nature, sans temps mort, avec un Pokémon ou deux inséparables : on suit leurs traces, puis on les attrape en pleine course, ou on les débusque de nouveau là où ils viennent d'entrer. */
export class Search {
  outcome: Outcome | null = null;
  phase: Phase = 'hiding';
  readonly level: number;
  readonly places: Hideouts;
  readonly hiders: readonly Hider[];
  private readonly rules: Rules;
  private phaseTime = 0;
  /** Secondes de jeu restantes. */
  private timeLeft: number;
  private mistakes = 0;
  private readonly checked = new Set<DecorInstance>();
  /** Celui que l'on suit des yeux : le dernier débusqué ou attrapé. */
  private lead: Hider;
  private news = '';
  private newsAge = 0;

  constructor(
    readonly world: World,
    readonly camera: Camera,
    players: readonly { record: CreatureRecord; species: SpeciesDef }[],
    private readonly difficulty: number,
    readonly play: (sound: SoundId, pitch?: number, volume?: number) => void,
  ) {
    this.level = Math.min(difficulty, 5);
    this.rules = players.length > 1 ? DUO : ALONE;
    this.timeLeft = this.rules.time - this.level * TIME_PER_LEVEL;
    this.places = new Hideouts(world);
    this.hiders = players.map(({ record, species }) => new Hider(this, record, species));
    this.lead = this.hiders[0]!;
    for (const { record } of this.hiders) world.removeActor(record.uid);
    this.camera.glideTo(world.terrain.nearestWalkable(this.lead.actor));
    // Nulle part où se cacher : la partie s'arrête là, sans perdant.
    const isReady = this.hiders.map((hider, i) => hider.hide(this.hiders[i - 1]?.hideout ?? null)).every(Boolean);
    if (!isReady) this.outcome = { medal: 'bronze', summary: 'Aucune cachette dans les parages' };
    this.sync();
  }

  get goalEach(): number {
    return this.rules.each;
  }

  /** Rayon de la zone où chercher. */
  get lairRadius(): number {
    return LAIR_RADIUS[tierOf(this.difficulty)];
  }

  get hint(): string {
    const { lead, isDuo } = this;
    if (this.phase === 'hiding') return isDuo ? 'Ils vont se cacher…' : `${lead.record.nickname} va se cacher…`;
    if (this.phase === 'over') return isDuo ? 'Ils étaient là !' : 'Il était là !';
    if (lead.phase === 'caught') return this.isWon ? 'Tous attrapés !' : lead.isDone ? 'Attrapé ! Il reste l’autre…' : 'Attrapé !';
    if (lead.phase === 'fleeing') return lead.isReleased ? 'Il repart se cacher : ne le quittez pas des yeux !' : lead.isSprinting ? 'Raté ! Il accélère' : 'Touchez-le avant qu’il ne se cache !';
    if (this.news) return this.news;
    const near = this.hidden.filter(({ hideout }) => hideout && this.isInView(hideout, ARRIVAL_MARGIN));
    if (near.length > 0) return near.some(({ isFlushed }) => isFlushed) ? 'Touchez la cachette où il est entré !' : 'Il est dans ce cercle ! Guettez ce qui bouge';
    return this.hidden.some(({ isFlushed }) => !isFlushed) ? (isDuo ? 'Suivez leurs traces !' : 'Suivez ses traces !') : 'Touchez la cachette où il est entré !';
  }

  get score(): string {
    return `Prises ${this.caught}/${this.goal}\n${Math.ceil(this.timeLeft)} s`;
  }

  /** Ce qu'il faut faire, annoncé en grand au début de chaque étape. */
  get shout(): string {
    const { lead, phase } = this;
    if (phase === 'over') return this.phaseTime > SHOUT ? '' : 'Temps écoulé !';
    if (phase === 'hiding' || lead.phaseTime > SHOUT) return '';
    if (lead.phase === 'caught') return `Attrapé ! ${this.caught}/${this.goal}`;
    if (lead.phase === 'fleeing') return lead.isReleased ? 'Regardez où il va !' : lead.canGrab ? 'Touchez-le !' : 'Le voilà !';
    return this.phaseTime > SHOUT ? '' : this.isDuo ? 'Suivez leurs traces !' : 'Suivez ses traces !';
  }

  /** Compte à rebours, tant que les yeux sont fermés. */
  get countdown(): number | null {
    return this.phase === 'hiding' ? Math.max(1, Math.ceil((1 - this.phaseTime / EYES_SHUT) * 3)) : null;
  }

  update(dt: number): void {
    if (this.outcome) return;
    this.phaseTime += dt;
    this.newsAge += dt;
    if (this.newsAge > 2.2) this.news = '';
    if (this.phase === 'hiding') {
      if (this.phaseTime < EYES_SHUT) return;
      this.phase = 'playing';
      this.phaseTime = 0;
      for (const hider of this.hiders) hider.markLair();
    }
    // Une prise se fête, montre arrêtée.
    if (this.phase === 'playing' && this.lead.phase !== 'caught') this.timeLeft = Math.max(0, this.timeLeft - dt);
    for (const hider of this.hiders) hider.update(dt);
    if (this.phase === 'playing' && this.timeLeft === 0) this.runOut();
    if (this.phase === 'over' ? this.phaseTime > REVEAL : this.isWon && this.lead.phaseTime > REVEAL) this.finish();
    // Celui qui a été pris autant de fois qu'il faut attend là, tout content : on cherche l'autre.
    const next = this.hiders.find(({ phase }) => phase === 'hidden');
    if (this.lead.isDone && this.lead.phaseTime > SHOUT && next) this.lead = next;
    this.sync();
  }

  /** Clic ou appui bref : fouille l'endroit touché ; toucher l'herbe ne coûte rien. */
  tap(point: Point): void {
    if (this.snatch(point) || this.phase !== 'playing') return;
    const spot = this.places.spotAt(point);
    const found = this.hiders.find((hider) => hider.isFoundAt(point, spot));
    if (found) {
      found.startle();
      return;
    }
    if (this.hidden.length === 0 || !spot || this.checked.has(spot)) return;
    this.checked.add(spot);
    spot.rustle = 0.4;
    this.mistakes++;
    this.timeLeft = Math.max(0, this.timeLeft - MISTAKE_COST);
    this.play('drop', 1.2, 0.7);
    this.world.say(`Personne… −${MISTAKE_COST} s`, spot, this.places.boundsOf(spot).height * 0.7);
  }

  /** L'attrape en pleine course, dès que le doigt se pose ; renvoie `false` s'il n'est pas là. */
  snatch(point: Point): boolean {
    const hider = this.hiders.find((one) => one.canGrab && one.touches(point));
    if (hider) hider.seize();
    else for (const one of this.hiders) one.brush(point);
    return hider !== undefined;
  }

  canCheck(point: Point): boolean {
    if (this.hiders.some((one) => one.canGrab && one.touches(point))) return true;
    const spot = this.phase === 'playing' && this.hidden.length > 0 ? this.places.spotAt(point) : null;
    return spot !== null && !this.checked.has(spot);
  }

  /** Ils reprennent leur vie dans le biome. */
  end(): void {
    const { world, hiders } = this;
    world.hiders = world.hunted = world.prints = world.lairs = [];
    world.guide = null;
    for (const { record, actor } of hiders) {
      record.position = world.terrain.nearestWalkable(actor);
      if (!world.findActor(record.uid)) world.addActor(record);
    }
  }

  // ── Pour ceux qui se cachent ───────────────────────────────────────────────

  follow(hider: Hider): void {
    this.lead = hider;
  }

  isLead(hider: Hider): boolean {
    return this.lead === hider;
  }

  /** Quelqu'un est déjà caché là. */
  isTaken(spot: DecorInstance): boolean {
    return this.hiders.some(({ hideout }) => hideout === spot);
  }

  /** Il a changé de cachette : tout est à fouiller de nouveau. */
  hasMoved(): void {
    this.checked.clear();
  }

  /** Les cachettes en vue où il n'est pas, et que l'on n'a pas encore fouillées. */
  others(hideout: DecorInstance): DecorInstance[] {
    return this.places.spots.filter((spot) => spot !== hideout && !this.isTaken(spot) && !this.checked.has(spot) && this.isInView(spot));
  }

  /** Un bruit au loin : de quel côté le chercher. */
  callFrom(hideout: DecorInstance): void {
    this.play('drop', 1.9, 0.12);
    this.news = `Ça bruisse ${headingTo(this.camera, hideout)}…`;
    this.newsAge = 0;
  }

  /** `margin` : bande du bord de l'écran qui ne compte pas, de 0 à 0,5. */
  isInView({ x, y }: Point, margin = 0): boolean {
    const { x: left, y: top, width, height } = this.camera.visibleArea();
    const [u, v] = [(x - left) / width, (y - 20 - top) / height];
    return u > margin && u < 1 - margin && v > margin && v < 1 - margin;
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  private get isDuo(): boolean {
    return this.hiders.length > 1;
  }

  private get hidden(): Hider[] {
    return this.hiders.filter(({ phase }) => phase === 'hidden');
  }

  private get caught(): number {
    return this.hiders.reduce((sum, { caught }) => sum + caught, 0);
  }

  private get goal(): number {
    return this.goalEach * this.hiders.length;
  }

  private get isWon(): boolean {
    return this.hiders.every(({ isDone }) => isDone);
  }

  /** Temps écoulé : ils se montrent, là où ils étaient. */
  private runOut(): void {
    this.phase = 'over';
    this.phaseTime = 0;
    for (const hider of this.hiders) if (hider.phase !== 'caught') hider.show();
    this.camera.glideTo((this.hiders.find(({ phase }) => phase === 'over') ?? this.lead).actor);
  }

  private finish(): void {
    const { caught, mistakes, rules, hiders } = this;
    const escapes = hiders.reduce((sum, one) => sum + one.escapes, 0);
    const missing = this.isDuo ? hiders.find((one) => one.caught === 0) : undefined;
    const medal = missing ? null : (rules.medals[caught] ?? null);
    this.outcome = { medal, summary: `${plural(caught, 'prise')} sur ${this.goal} · ${plural(escapes, 'fuite')} · ${plural(mistakes, 'erreur')}${missing && caught > 0 ? `. Il fallait aussi attraper ${missing.record.nickname}.` : ''}` };
  }

  /** Ce que le monde montre d'eux. */
  private sync(): void {
    const { world, hiders } = this;
    const isPlaying = this.phase === 'playing';
    world.hiders = hiders.filter(({ isShown }) => isShown && this.phase !== 'hiding').map(({ actor }) => actor);
    world.hunted = isPlaying ? hiders.filter(({ canGrab }) => canGrab).map(({ actor }) => actor) : [];
    world.prints = hiders.flatMap(({ prints }) => prints);
    world.lairs = isPlaying ? hiders.flatMap(({ lair }) => lair ?? []) : [];
    world.guide = isPlaying ? this.guide : null;
  }

  /** Vers la piste la plus proche ; rien si l'un d'eux est déjà en vue, ou si l'on en suit un des yeux. */
  private get guide(): Point | null {
    const { hidden, lead } = this;
    if (hidden.length === 0 || (lead.phase !== 'hidden' && lead.phase !== 'caught')) return null;
    const steps = hidden.map(({ nextStep, lair }) => (lair ? nextStep : undefined));
    if (steps.some((step) => step === null)) return null;
    return steps.filter((step) => step !== undefined).sort((a, b) => distance(a!, this.camera) - distance(b!, this.camera))[0] ?? null;
  }
}

const headingTo = (from: Point, to: Point): string => COMPASS[(Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) + 8) % 8]!;
