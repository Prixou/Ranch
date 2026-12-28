import { mapScale } from '../assets/sheet';
import { chance, clamp, distance, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { CreatureRecord, DecorDef, Medal, Point, SoundId, SpeciesDef } from '../core/types';
import { tierOf, type Outcome } from '../minigames/minigame';
import { FACING } from '../minigames/stage';
import type { Camera } from '../render/camera';
import { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';
import { along, lengthOf, printAt, smooth, STRIDE, Trail, walk } from './trail';

/** Prises pour chaque médaille ; à la dernière, la partie est gagnée d'avance. */
const MEDAL_AT: Record<number, Medal> = { 1: 'bronze', 2: 'silver', 3: 'gold' };
const CATCHES = 3;
/** Temps où l'on ferme les yeux, joie d'une prise avant qu'il ne reparte, et retrouvailles de la fin. */
const EYES_SHUT = 1.6;
const JOY = 0.7;
const REVEAL = 1.6;
/** Largeur d'ombre à partir de laquelle un décor peut cacher quelqu'un. */
const MIN_SHADOW = 13;
/** Au-dessus de cette hauteur, on se cache dans le feuillage et non derrière le pied : à cette part de l'image. */
const TALL = 60;
const PERCH = 0.27;
/** Part de l'image qui doit être pleine là où il se tient : le tronc d'un cocotier ou le pied d'un parasol ne cachent personne. */
const MIN_COVER = 0.55;
/** Taille du corps qui sert à le mesurer, en pixels. */
const BODY = 24;
/** Ce qui dépasse de la cachette, en pixels. */
const PEEK = 10;
const FINGER = 6;
/** Part d'un décor qui doit rester visible pour que l'on s'y cache : derrière un sapin, un buisson serait introuvable. */
const MIN_VISIBLE = 0.4;
/** Finesse de ces mesures, en pixels. */
const GRAIN = 4;
/** Le rideau d'arbres qui ferme la carte, en pixels : rien à y fouiller. */
const BORDER = 48;
/** Et l'on ne se cache pas juste à côté : les cimes du bord couvriraient la cachette. */
const HIDEOUT_BORDER = 96;
/** Les traces s'arrêtent au moins à cette distance de lui, et au bord du cercle s'il est large ; une autre cachette, aussi proche, laisse un doute. */
const TRAIL_END = 58;
const DOUBT = 130;
/** Secondes perdues en fouillant une cachette vide. */
const MISTAKE_COST = 3;
/** Surpris, il bondit sur place avant de détaler, hors d'atteinte. La première fois, plus longtemps et il court moins vite : le temps de comprendre. */
const STARTLE = 0.35;
const FIRST_STARTLE = 0.7;
const FIRST_PACE = 0.8;
/** Sa course, en pixels par seconde, et ce qu'y ajoute chaque niveau de difficulté. */
const PACE = 112;
const PACE_PER_LEVEL = 15;
/** Chaque fuite réussie l'essouffle, jusqu'à la prochaine prise : on finit toujours par le rattraper. */
const TIRED = { share: 0.12, most: 3 };
/** Il court par à-coups, d'autant plus marqués qu'il est difficile. */
const JERK = { rate: 9, share: 0.06, perLevel: 0.055 };
/** Frôlé, il pique un sprint : taper au hasard ne sert à rien. Les courants, eux, ne s'en aperçoivent pas. */
const SPURT_LEVEL = 2;
const NEAR_MISS = 80;
const SPURT = { time: 0.4, pace: 1.3 };
/** À partir de ce niveau, il feinte : un demi-tour en pleine course. */
const FEINT_LEVEL = 3;
const FEINT_TIME = 0.4;
/** Une fois caché sous nos yeux, il se tient tranquille ce temps-là : à nous d'avoir regardé où il allait. */
const LIE_LOW = 2.5;
/** Durée des annonces en grand au milieu de l'écran. */
const SHOUT = 1.5;
/** Tolérance autour de lui pendant qu'il court, en pixels, et ce qu'en retire chaque niveau. */
const CATCH_REACH = 20;
const REACH_PER_LEVEL = 1.6;
/** Marge de l'écran au-delà de laquelle la vue le suit, de 0 à 0,5. */
const FOLLOW_MARGIN = 0.22;
/** Même marge, pour juger que l'on est arrivé près de la cachette : avant, rien ne la trahit. */
const ARRIVAL_MARGIN = 0.14;
/** La zone tracée au sol autour de sa cachette : son rayon à chaque palier, plus large quand c'est plus difficile, et le décalage de son centre. */
const LAIR = { radius: [74, 108, 144], off: 0.5 } as const;
const COMPASS = ['à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest', 'au nord', 'au nord-est'];

type Phase = 'hiding' | 'seeking' | 'fleeing' | 'caught' | 'over';

/** Cache-cache grandeur nature, sans temps mort : les traces du Pokémon mènent à sa première cachette, puis il court de l'une à l'autre. On l'attrape en pleine course, ou on le débusque de nouveau là où il vient d'entrer. */
export class Search {
  outcome: Outcome | null = null;
  phase: Phase = 'hiding';
  private phaseTime = 0;
  /** Secondes de jeu restantes. */
  private timeLeft: number;
  private caught = 0;
  private escapes = 0;
  /** Fuites de suite, depuis la dernière prise. */
  private missed = 0;
  /** Débusqué au moins une fois : il n'y a plus de piste à suivre, on l'a vu courir. */
  private isFlushed = false;
  /** Il repart juste après une prise : on le laisse atteindre sa cachette. */
  private isReleased = false;
  private mistakes = 0;
  private readonly hider: Actor;
  /** Tout ce que l'on peut fouiller, du premier plan vers le fond, et parmi eux ce qui est assez grand pour lui. */
  private readonly spots: readonly DecorInstance[];
  private readonly hideouts: readonly DecorInstance[];
  private hideout: DecorInstance | null = null;
  private trails: Trail[] = [];
  private readonly checked = new Set<DecorInstance>();
  private peek: { side: -1 | 1; age: number } | null = null;
  /** Sa course jusqu'à la cachette suivante. */
  private flight: { path: Point[]; length: number; done: number; steps: number; trail: Trail; feintAt: number } | null = null;
  private nextClue = 0;
  /** Ce qui reste de son sprint, et de son demi-tour. */
  private spurt = 0;
  private feint = 0;
  private news = '';
  private newsAge = 0;

  constructor(
    private readonly world: World,
    private readonly camera: Camera,
    private readonly record: CreatureRecord,
    private readonly species: SpeciesDef,
    private readonly difficulty: number,
    private readonly play: (sound: SoundId, pitch?: number, volume?: number) => void,
  ) {
    this.timeLeft = 60 - this.level * 4;
    this.hider = new Actor(record, species);
    const start = world.findActor(record.uid);
    if (start) Object.assign(this.hider, { x: start.x, y: start.y });
    const screens = world.decor.filter((decor) => decor.def.shadowRadius >= MIN_SHADOW && this.isReachable(decor)).sort((a, b) => b.y - a.y);
    const kinds = [...new Set(screens.map(({ def }) => def))].filter((def) => this.canHide(def));
    this.spots = screens.filter(({ def }) => kinds.includes(def));
    const height = world.headHeight(this.hider);
    const inner = this.spots.filter((spot) => world.terrain.isInside(spot, HIDEOUT_BORDER) && this.visibleShare(spot, screens) >= MIN_VISIBLE);
    const fitting = inner.filter((spot) => {
      const bounds = this.boundsOf(spot);
      return bounds.height > TALL || height <= bounds.height + 2;
    });
    this.hideouts = fitting.length > 3 ? fitting : inner.length > 3 ? inner : this.spots;
    world.removeActor(record.uid);
    this.hide();
    this.enter('hiding');
  }

  get hint(): string {
    const { nickname } = this.record;
    switch (this.phase) {
      case 'hiding':
        return `${nickname} va se cacher…`;
      case 'seeking':
        if (this.news) return this.news;
        if (this.isFlushed) return 'Touchez la cachette où il est entré !';
        return this.hideout && this.isInView(this.hideout, ARRIVAL_MARGIN) ? 'Il est dans ce cercle ! Guettez ce qui bouge' : 'Suivez ses traces !';
      case 'fleeing':
        return this.isReleased ? 'Il repart se cacher : ne le quittez pas des yeux !' : this.spurt > 0 ? 'Raté ! Il accélère' : 'Touchez-le avant qu’il ne se cache !';
      case 'caught':
        return 'Attrapé !';
      case 'over':
        return 'Il était là !';
    }
  }

  get score(): string {
    return `Prises ${this.caught}/${CATCHES}\n${Math.ceil(this.timeLeft)} s`;
  }

  /** Ce qu'il faut faire, annoncé en grand au début de chaque étape. */
  get shout(): string {
    if (this.phaseTime > SHOUT) return '';
    switch (this.phase) {
      case 'seeking':
        return this.isFlushed ? '' : 'Suivez ses traces !';
      case 'fleeing':
        return this.isReleased ? 'Regardez où il va !' : this.canGrab ? 'Touchez-le !' : 'Le voilà !';
      case 'caught':
        return `Attrapé ! ${this.caught}/${CATCHES}`;
      case 'over':
        return 'Temps écoulé !';
      case 'hiding':
        return '';
    }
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
    this.hider.animate(dt, 0);
    if (this.phase !== 'hiding') for (const trail of this.trails) trail.update(dt);
    if (this.phase === 'seeking' || this.phase === 'fleeing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) {
        this.runOut();
        return;
      }
    }
    switch (this.phase) {
      case 'hiding':
        if (this.phaseTime > EYES_SHUT) {
          this.enter('seeking');
          this.markLair();
        }
        break;
      case 'seeking':
        this.giveClues(dt);
        // Débusqué puis recaché : la zone revient quand il ne bouge plus.
        if (this.isFlushed && !this.world.lair && this.phaseTime > LIE_LOW * 0.6) this.markLair();
        if (this.world.lair) this.world.lair.age += dt;
        this.world.guide = this.nextStep();
        break;
      case 'fleeing':
        this.flee(dt);
        break;
      default:
        this.hider.z = Math.abs(Math.sin(this.phaseTime * 7)) * 7;
        if (this.phase === 'over' || this.caught >= CATCHES) {
          if (this.phaseTime > REVEAL) this.finish();
        } else if (this.phaseTime > JOY) this.release();
    }
  }

  /** Clic ou appui bref : fouille l'endroit touché ; toucher l'herbe ne coûte rien. */
  tap(point: Point): void {
    if (this.snatch(point)) return;
    const { hideout } = this;
    if (this.phase !== 'seeking' || !hideout) return;
    const spot = this.spotAt(point);
    // Le surprendre quand il dépasse compte aussi.
    if (spot === hideout || (this.peek && this.touchesHider(point))) {
      this.startle(hideout);
      return;
    }
    if (!spot || this.checked.has(spot)) return;
    this.checked.add(spot);
    spot.rustle = 0.4;
    this.mistakes++;
    this.timeLeft = Math.max(0, this.timeLeft - MISTAKE_COST);
    this.play('drop', 1.2, 0.7);
    this.world.say(`Personne… −${MISTAKE_COST} s`, spot, this.boundsOf(spot).height * 0.7);
  }

  /** L'attrape en pleine course, dès que le doigt se pose ; renvoie `false` s'il n'est pas là. */
  snatch(point: Point): boolean {
    if (!this.canGrab) return false;
    if (this.touchesHider(point)) {
      this.seize();
      return true;
    }
    if (this.level >= SPURT_LEVEL && this.spurt <= 0 && distance(point, this.hider) < NEAR_MISS) {
      this.spurt = SPURT.time;
      this.play('drop', 1.8, 0.4);
    }
    return false;
  }

  canCheck(point: Point): boolean {
    if (this.phase === 'fleeing') return this.canGrab && this.touchesHider(point);
    const spot = this.phase === 'seeking' ? this.spotAt(point) : null;
    return spot !== null && !this.checked.has(spot);
  }

  /** Il reprend sa vie dans le biome. */
  end(): void {
    const { world, hider, record } = this;
    world.hider = null;
    world.prints = [];
    world.lair = world.guide = null;
    world.isHunted = false;
    record.position = world.terrain.nearestWalkable(hider);
    if (!world.findActor(record.uid)) world.addActor(record);
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  private get level(): number {
    return Math.min(this.difficulty, 5);
  }

  /** Rayon de la zone où chercher. */
  private get lairRadius(): number {
    return LAIR.radius[tierOf(this.difficulty)];
  }

  private get isFirstFlight(): boolean {
    return this.caught + this.escapes === 0;
  }

  /** Le temps qu'il passe à sursauter ; il ne s'attrape qu'une fois lancé. */
  private get pause(): number {
    return this.isReleased ? 0 : this.isFirstFlight ? FIRST_STARTLE : STARTLE;
  }

  /** Vrai pendant sa course : c'est là, et là seulement, qu'on peut l'attraper. */
  private get canGrab(): boolean {
    return this.phase === 'fleeing' && !this.isReleased && this.phaseTime > this.pause;
  }

  private enter(phase: Phase): void {
    this.world.isHunted = false;
    this.world.lair = this.world.guide = null;
    this.phase = phase;
    this.phaseTime = 0;
    this.peek = null;
  }

  /** Il part d'où il est, et ses traces mènent à sa première cachette. */
  private hide(): void {
    const { hider, world, level } = this;
    const from = world.terrain.nearestWalkable(hider);
    // Sur un grand écran, il file plus loin : sinon la cachette serait visible dès le départ.
    const nearest = clamp(this.camera.visibleArea().width * 0.55, 190, 350);
    const near = this.hideouts.filter((spot) => distance(spot, from) > nearest && distance(spot, from) < nearest + 130 + level * 20);
    const doubtful = near.filter((spot) => this.spots.some((other) => other !== spot && distance(other, spot) < DOUBT));
    this.hideout = pick(doubtful) ?? pick(near) ?? pick(this.hideouts) ?? null;
    this.nextClue = 1;
    this.camera.glideTo(from);
    // Nulle part où se cacher : la partie s'arrête là, sans perdant.
    if (this.hideout) this.leaveTrail(from, this.hideout);
    else this.outcome = { medal: 'bronze', summary: 'Aucune cachette dans les parages' };
  }

  /** Temps écoulé : il se montre, là où il était. */
  private runOut(): void {
    const { hider, hideout, world } = this;
    if (this.phase === 'seeking' && hideout) {
      hideout.rustle = 0.4;
      Object.assign(hider, { x: hideout.x, y: hideout.y + 9 });
    }
    this.flight = null;
    this.enter('over');
    Object.assign(hider, { z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle', isSought: true });
    world.hider = hider;
    world.emote(hider, 'music');
    this.camera.glideTo(hider);
  }

  /** Débusqué : il sursaute, puis court vers une autre cachette. */
  private startle(hideout: DecorInstance): void {
    const { hider, world } = this;
    this.isFlushed = true;
    this.isReleased = false;
    hideout.rustle = 0.5;
    Object.assign(hider, { ...this.footOf(hideout), z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle', isSought: true });
    world.hider = hider;
    world.emote(hider, 'surprise');
    this.play('drop', 1.6, 0.8);
    // Nulle part où filer : il se laisse attraper.
    if (this.runAway()) this.enter('fleeing');
    else this.seize();
  }

  /** Après une prise, il file se cacher de nouveau : on le suit des yeux. */
  private release(): void {
    this.isReleased = true;
    this.hider.z = 0;
    if (this.runAway()) this.enter('fleeing');
    else this.finish();
  }

  /** Choisit une autre cachette et le chemin pour y aller ; `false` s'il n'y en a pas. */
  private runAway(): boolean {
    const { hideout, hider, world } = this;
    const from = world.terrain.nearestWalkable(hider);
    const routes = this.hideouts.flatMap((spot) => {
      if (spot === hideout || distance(spot, from) < 110 || distance(spot, from) > 420) return [];
      const path = walk(world.terrain, [from, this.footOf(spot)]);
      return path ? [{ spot, path, length: lengthOf(path) }] : [];
    });
    // De préférence une course que l'on voit en entier, ni trop courte ni trop longue.
    const route = pick(routes.sort((a, b) => Math.abs(a.length - 210) - Math.abs(b.length - 210)).slice(0, 3));
    if (!route) return false;
    const trail = new Trail();
    this.trails = [...this.trails.filter(({ isGone }) => !isGone), trail];
    this.hideout = route.spot;
    this.spurt = this.feint = 0;
    const feintAt = this.level >= FEINT_LEVEL && !this.isFirstFlight ? route.length * randomBetween(0.35, 0.6) : Infinity;
    this.flight = { path: route.path, length: route.length, done: 0, steps: 0, trail, feintAt };
    return true;
  }

  private flee(dt: number): void {
    const { hider, flight, world } = this;
    if (!flight) return;
    if (this.phaseTime < this.pause) {
      hider.z = Math.abs(Math.sin((this.phaseTime / STARTLE) * Math.PI)) * 14;
      return;
    }
    hider.z = 0;
    world.isHunted = !this.isReleased;
    this.spurt = Math.max(0, this.spurt - dt);
    this.feint = Math.max(0, this.feint - dt);
    if (!this.isReleased && flight.done > flight.feintAt) {
      flight.feintAt = Infinity;
      this.feint = FEINT_TIME;
    }
    const pace = (PACE + this.level * PACE_PER_LEVEL) * (this.isFirstFlight ? FIRST_PACE : 1) * (1 - Math.min(this.missed, TIRED.most) * TIRED.share) * (this.spurt > 0 ? SPURT.pace : 1) * (1 + Math.sin(this.phaseTime * JERK.rate) * (JERK.share + this.level * JERK.perLevel));
    const speed = this.feint > 0 ? -pace * 0.7 : pace;
    flight.done = Math.max(0, flight.done + speed * dt);
    const { x, y, angle } = along(flight.path, flight.done);
    Object.assign(hider, { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    hider.faceMovement();
    for (; flight.steps * STRIDE < flight.done; flight.steps++) {
      flight.trail.add(printAt(along(flight.path, flight.steps * STRIDE), angle, flight.steps), 1.5);
      this.syncPrints();
    }
    if (!this.isInView(hider, FOLLOW_MARGIN)) this.camera.glideTo(hider);
    if (flight.done < flight.length) return;
    // Le voilà caché, sous nos yeux : il suffit de l'y débusquer.
    if (!this.isReleased) {
      this.escapes++;
      this.missed++;
    }
    this.flight = null;
    if (this.hideout) this.hideout.rustle = 0.5;
    Object.assign(hider, { vx: 0, vy: 0, isSought: false });
    world.hider = null;
    this.checked.clear();
    this.nextClue = LIE_LOW;
    this.play('drop', 1.2, 0.7);
    this.enter('seeking');
  }

  private seize(): void {
    const { hider, world } = this;
    this.caught++;
    this.missed = 0;
    this.flight = null;
    this.enter('caught');
    Object.assign(hider, { vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'happy', isSought: true });
    this.play('pet', 1.3);
    world.emote(hider, 'heart', 3);
    this.camera.glideTo(hider);
  }

  private finish(): void {
    const { caught, escapes, mistakes } = this;
    this.outcome = { medal: MEDAL_AT[caught] ?? null, summary: `${plural(caught, 'prise')} sur ${CATCHES} · ${plural(escapes, 'fuite')} · ${plural(mistakes, 'erreur')}` };
  }

  // ── Traces ─────────────────────────────────────────────────────────────────

  /** Une piste qui serpente jusqu'aux abords de la cachette. Plus c'est difficile, plus elle s'efface vite. */
  private leaveTrail(from: Point, hideout: DecorInstance): void {
    const { terrain } = this.world;
    const { level } = this;
    const goal = this.footOf(hideout);
    const middle = { x: (from.x + goal.x) / 2, y: (from.y + goal.y) / 2 };
    const detour = terrain.randomWalkable(middle, 40, 110);
    const path = smooth((detour && walk(terrain, [from, detour, goal])) ?? walk(terrain, [from, goal]) ?? [from, goal]);
    const length = lengthOf(path) - Math.max(TRAIL_END, this.lairRadius * 0.8);
    const pace = 42 + level * 9;
    // Un grand bond coupe la piste : il faut la retrouver plus loin.
    const leap = level >= 2 ? { from: length * 0.45, to: length * 0.45 + 40 + level * 10 } : null;
    const main = new Trail();
    this.print(main, path, length, pace, leap);
    this.trails = [main];
    if (level >= 3) this.leaveFalseTrail(path, length, pace, hideout);
    this.syncPrints();
  }

  /** Une fausse piste quitte la vraie, puis s'arrête net au milieu de rien. */
  private leaveFalseTrail(path: readonly Point[], length: number, pace: number, hideout: DecorInstance): void {
    const { terrain } = this.world;
    const fork = along(path, length * 0.3);
    const start = terrain.nearestWalkable(fork);
    for (let attempt = 0; attempt < 12; attempt++) {
      const end = terrain.randomWalkable(start, 110, 170);
      const branch = end && distance(end, hideout) > 170 && Math.abs(turnBetween(fork.angle, Math.atan2(end.y - start.y, end.x - start.x))) > 0.7 ? walk(terrain, [start, end]) : null;
      if (!branch) continue;
      const trail = new Trail();
      this.print(trail, smooth(branch), lengthOf(branch), pace, null, length * 0.3);
      this.trails.push(trail);
      return;
    }
  }

  private print(trail: Trail, path: readonly Point[], length: number, pace: number, leap: { from: number; to: number } | null, already = 0): void {
    for (let i = 0; i * STRIDE < length; i++) {
      const reach = i * STRIDE;
      if (leap && reach > leap.from && reach < leap.to) continue;
      const step = along(path, reach);
      trail.add(printAt(step, step.angle, i), 5 + (already + reach) / pace);
    }
  }

  /** Un cercle autour de sa cachette, jamais centré dessus : on sait où chercher, pas laquelle. */
  private markLair(): void {
    const { hideout, lairRadius: radius } = this;
    if (!hideout) return;
    const [angle, off] = [randomBetween(0, Math.PI * 2), radius * LAIR.off * Math.random()];
    this.world.lair = { x: hideout.x + Math.cos(angle) * off, y: hideout.y - 8 + Math.sin(angle) * off * 0.8, radius, age: 0 };
  }

  /** La suite de la piste, si elle sort de l'écran ; près du but, le cercle lui-même. */
  private nextStep(): Point | null {
    const { lair } = this.world;
    if (!lair || this.isInView({ x: lair.x, y: lair.y + 20 }, 0.08)) return null;
    const prints = this.trails[0]?.prints ?? [];
    const last = prints.reduce((found, { x, y }, i) => (this.isInView({ x, y: y + 20 }, 0.1) ? i : found), -1);
    return last < 0 ? lair : (prints[last + 5] ?? lair);
  }

  private syncPrints(): void {
    this.world.prints = this.trails.flatMap(({ prints }) => prints);
  }

  /** Où il se tient quand il entre dans une cachette ou en sort. */
  private footOf({ x, y }: DecorInstance): Point {
    return this.world.terrain.nearestWalkable({ x, y: y + 8 });
  }

  private touchesHider({ x, y }: Point): boolean {
    const { hider, world } = this;
    const height = world.headHeight(hider);
    return distance({ x, y }, { x: hider.x, y: hider.y - hider.z - height / 2 }) < CATCH_REACH - this.level * REACH_PER_LEVEL + height / 4;
  }

  // ── Indices ────────────────────────────────────────────────────────────────

  private get peekLength(): number {
    return 1.4 - this.level * 0.12;
  }

  private giveClues(dt: number): void {
    const { hideout, level, world } = this;
    if (!hideout) return;
    if (this.peek) this.showPeek(this.peek, hideout, dt);
    this.nextClue -= dt;
    if (this.nextClue > 0) return;
    this.nextClue = randomBetween(1.4, 2.2) + level * 0.15;
    if (!this.isInView(hideout, ARRIVAL_MARGIN)) {
      // La piste s'est effacée : un bruit remet sur la voie.
      if (this.trails.every(({ isGone }) => isGone)) {
        this.play('drop', 1.9, 0.12);
        this.tell(`Ça bruisse ${headingTo(this.camera, hideout)}…`);
      }
      return;
    }
    // Le vent remue parfois un autre feuillage : seul ce qui dépasse ne trompe jamais.
    const decoy = chance(0.08 + level * 0.07) ? pick(this.spots.filter((spot) => spot !== hideout && !this.checked.has(spot) && this.isInView(spot))) : undefined;
    if (decoy) this.shake(decoy);
    else if (chance(0.5)) this.shake(hideout);
    else {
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
    const width = sheet.visibleArea.width * mapScale(this.species, sheet);
    const reach = Math.max(4, bounds.width / 2 - width / 2) + Math.sin((peek.age / this.peekLength) * Math.PI) * PEEK - 2;
    Object.assign(this.hider, {
      x: hideout.x + peek.side * reach,
      y: hideout.y - 1,
      z: perchOf(bounds.height),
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

  /** `margin` : bande du bord de l'écran qui ne compte pas, de 0 à 0,5. */
  private isInView({ x, y }: Point, margin = 0): boolean {
    const { x: left, y: top, width, height } = this.camera.visibleArea();
    const [u, v] = [(x - left) / width, (y - 20 - top) / height];
    return u > margin && u < 1 - margin && v > margin && v < 1 - margin;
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

  /** L'image est-elle assez pleine, à l'endroit où il se tiendrait, pour le masquer ? */
  private canHide(def: DecorDef): boolean {
    const { world } = this;
    const { height } = world.boundsOf(def, { x: 0, y: 0 });
    let [points, drawn] = [0, 0];
    for (let dx = (GRAIN - BODY) / 2; dx < BODY / 2; dx += GRAIN) {
      for (let dy = GRAIN / 2; dy < Math.min(BODY, height); dy += GRAIN) {
        points++;
        if (world.isDrawnAt(def, { x: 0, y: 0 }, { x: dx, y: -perchOf(height) - dy })) drawn++;
      }
    }
    return drawn >= points * MIN_COVER;
  }

  /** Part de son image, de 0 à 1, que les décors placés devant ne recouvrent pas. `screens` : tous ces décors, du premier plan vers le fond. */
  private visibleShare(spot: DecorInstance, screens: readonly DecorInstance[]): number {
    const { world } = this;
    const { x, y, width, height } = this.boundsOf(spot);
    const covers = screens.slice(0, screens.indexOf(spot)).filter((other) => {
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

/** Hauteur où l'on se cache dans un décor de cette taille. */
const perchOf = (height: number): number => (height > TALL ? height * PERCH : 0);

const headingTo = (from: Point, to: Point): string => COMPASS[(Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) + 8) % 8]!;

/** Écart entre deux directions, de -π à π. */
const turnBetween = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
