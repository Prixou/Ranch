import { chance, clamp, distance, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { CreatureRecord, Point, SoundId, SpeciesDef } from '../core/types';
import type { Outcome } from '../minigames/minigame';
import { FACING } from '../minigames/stage';
import type { Camera } from '../render/camera';
import { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';
import { along, lengthOf, printAt, smooth, STRIDE, Trail, walk } from './trail';

/** Il faut l'attraper deux fois. */
const CATCHES = 2;
/** Temps où l'on ferme les yeux, et celui des retrouvailles. */
const EYES_SHUT = 1.6;
const REVEAL = 1.6;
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
/** Les traces s'arrêtent à cette distance de lui ; une autre cachette, aussi proche, laisse un doute. */
const TRAIL_END = 58;
const DOUBT = 130;
/** Secondes perdues en fouillant une cachette vide. */
const MISTAKE_COST = 3;
/** Surpris, il bondit sur place avant de détaler. La première fois, il hésite plus longtemps et court moins vite : le temps de comprendre. */
const STARTLE = 0.35;
const FIRST_STARTLE = 1;
const FIRST_PACE = 0.75;
/** On ne l'attrape pas d'un double-clic sur sa cachette. */
const SAFE = 0.35;
/** Durée des annonces en grand au milieu de l'écran. */
const SHOUT = 1.5;
/** Tolérance autour de lui pendant qu'il court, en pixels. */
const CATCH_REACH = 20;
/** Marge de l'écran au-delà de laquelle la vue le suit, de 0 à 0,5. */
const FOLLOW_MARGIN = 0.22;
/** Même marge, pour juger que l'on est arrivé près de la cachette : avant, rien ne la trahit. */
const ARRIVAL_MARGIN = 0.14;
const COMPASS = ['à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest', 'au nord', 'au nord-est'];

type Phase = 'hiding' | 'seeking' | 'fleeing' | 'caught' | 'over';

/** Cache-cache grandeur nature : on suit les traces du Pokémon dans son biome, on le débusque, puis on l'attrape avant qu'il ne se cache ailleurs. */
export class Search {
  outcome: Outcome | null = null;
  phase: Phase = 'hiding';
  private phaseTime = 0;
  /** Secondes de recherche restantes : seule la recherche les consomme. */
  private timeLeft: number;
  private caught = 0;
  private escapes = 0;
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
  private flight: { path: Point[]; length: number; done: number; steps: number; trail: Trail } | null = null;
  private nextClue = 0;
  private hasEscaped = false;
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
    this.timeLeft = 60 - this.level * 3;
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
        return this.hideout && this.isInView(this.hideout, ARRIVAL_MARGIN) ? 'Tout près ! Guettez ce qui bouge' : 'Suivez ses traces !';
      case 'fleeing':
        return 'Touchez-le avant qu’il ne se cache !';
      case 'caught':
        return 'Attrapé !';
      case 'over':
        return 'Il était là !';
    }
  }

  get score(): string {
    return `Attrapé ${this.caught}/${CATCHES}\n${Math.ceil(this.timeLeft)} s`;
  }

  /** Ce qu'il faut faire, annoncé en grand au début de chaque étape. */
  get shout(): string {
    if (this.phaseTime > SHOUT) return '';
    switch (this.phase) {
      case 'seeking':
        return this.hasEscaped ? 'Échappé ! Suivez ses traces' : 'Suivez ses traces !';
      case 'fleeing':
        return 'Il s’enfuit ! Touchez-le !';
      case 'caught':
        return this.caught < CATCHES ? 'Attrapé ! Encore une fois' : 'Attrapé !';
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
    switch (this.phase) {
      case 'hiding':
        if (this.phaseTime > EYES_SHUT) this.enter('seeking');
        break;
      case 'seeking':
        this.seek(dt);
        break;
      case 'fleeing':
        this.flee(dt);
        break;
      default:
        this.hider.z = Math.abs(Math.sin(this.phaseTime * 7)) * 7;
        if (this.phaseTime > REVEAL) this.proceed();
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
    if (this.phase !== 'fleeing' || this.phaseTime < SAFE || !this.touchesHider(point)) return false;
    this.seize();
    return true;
  }

  canCheck(point: Point): boolean {
    if (this.phase === 'fleeing') return this.touchesHider(point);
    const spot = this.phase === 'seeking' ? this.spotAt(point) : null;
    return spot !== null && !this.checked.has(spot);
  }

  /** Il reprend sa vie dans le biome. */
  end(): void {
    const { world, hider, record } = this;
    world.hider = null;
    world.prints = [];
    world.isHunted = false;
    record.position = world.terrain.nearestWalkable(hider);
    if (!world.findActor(record.uid)) world.addActor(record);
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  private get level(): number {
    return Math.min(this.difficulty, 5);
  }

  private enter(phase: Phase): void {
    this.world.isHunted = phase === 'fleeing';
    this.phase = phase;
    this.phaseTime = 0;
    this.peek = null;
  }

  /** Il part d'où il est, et ses traces mènent à une nouvelle cachette. */
  private hide(): void {
    const { hider, world, level } = this;
    const from = world.terrain.nearestWalkable(hider);
    const others = this.hideouts.filter((spot) => spot !== this.hideout);
    // Sur un grand écran, il file plus loin : sinon la cachette serait visible dès le départ.
    const nearest = clamp(this.camera.visibleArea().width * 0.55, 190, 350);
    const near = others.filter((spot) => distance(spot, from) > nearest && distance(spot, from) < nearest + 130 + level * 20);
    const doubtful = near.filter((spot) => this.spots.some((other) => other !== spot && distance(other, spot) < DOUBT));
    this.hideout = pick(doubtful) ?? pick(near) ?? pick(others) ?? null;
    world.hider = null;
    this.hasEscaped = false;
    hider.isInFront = false;
    this.checked.clear();
    this.nextClue = 1;
    this.news = '';
    this.camera.glideTo(from);
    // Nulle part où se cacher : la partie s'arrête là, sans perdant.
    if (this.hideout) this.leaveTrail(from, this.hideout);
    else this.outcome = { medal: 'bronze', summary: 'Aucune cachette dans les parages' };
  }

  private seek(dt: number): void {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft > 0) {
      this.giveClues(dt);
      return;
    }
    const { hider, hideout, world } = this;
    if (!hideout) return;
    this.enter('over');
    hideout.rustle = 0.4;
    Object.assign(hider, { x: hideout.x, y: hideout.y + 9, z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle' });
    world.hider = hider;
    world.emote(hider, 'music');
    this.camera.glideTo(hideout);
  }

  /** Débusqué : il sursaute, puis court vers une autre cachette. */
  private startle(hideout: DecorInstance): void {
    const { hider, world } = this;
    const from = this.footOf(hideout);
    const routes = this.hideouts.flatMap((spot) => {
      if (spot === hideout || distance(spot, hideout) < 110 || distance(spot, hideout) > 420) return [];
      const path = walk(world.terrain, [from, this.footOf(spot)]);
      return path ? [{ spot, path, length: lengthOf(path) }] : [];
    });
    // De préférence une course que l'on voit en entier, ni trop courte ni trop longue.
    const best = routes.sort((a, b) => Math.abs(a.length - 210) - Math.abs(b.length - 210)).slice(0, 3);
    const route = pick(best);
    this.enter('fleeing');
    hideout.rustle = 0.5;
    Object.assign(hider, { ...from, z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle', isInFront: true });
    world.hider = hider;
    world.emote(hider, 'surprise');
    this.play('drop', 1.6, 0.8);
    // Nulle part où filer : il se laisse attraper.
    if (!route) {
      this.seize();
      return;
    }
    const trail = new Trail();
    this.trails.push(trail);
    this.hideout = route.spot;
    this.flight = { path: route.path, length: route.length, done: 0, steps: 0, trail };
  }

  private flee(dt: number): void {
    const { hider, flight, world } = this;
    if (!flight) return;
    const isFirst = this.caught + this.escapes === 0;
    if (this.phaseTime < (isFirst ? FIRST_STARTLE : STARTLE)) {
      hider.z = Math.abs(Math.sin((this.phaseTime / STARTLE) * Math.PI)) * 14;
      return;
    }
    hider.z = 0;
    const speed = (92 + this.level * 13) * (isFirst ? FIRST_PACE : 1);
    flight.done += speed * dt;
    const { x, y, angle } = along(flight.path, flight.done);
    Object.assign(hider, { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    hider.faceMovement();
    for (; flight.steps * STRIDE < flight.done; flight.steps++) {
      flight.trail.add(printAt(along(flight.path, flight.steps * STRIDE), angle, flight.steps), 1.5);
      this.syncPrints();
    }
    if (!this.isInView(hider, FOLLOW_MARGIN)) this.camera.glideTo(hider);
    if (flight.done < flight.length) return;
    // Il traverse la cachette et file plus loin : la piste repart de là.
    this.escapes++;
    this.flight = null;
    if (this.hideout) this.hideout.rustle = 0.5;
    Object.assign(hider, { vx: 0, vy: 0 });
    world.hider = null;
    this.play('drop', 1.2, 0.7);
    this.hide();
    this.hasEscaped = true;
    this.enter('seeking');
  }

  private seize(): void {
    const { hider, world } = this;
    this.caught++;
    this.flight = null;
    this.enter('caught');
    // Même attrapé derrière un sapin, on veut le voir.
    Object.assign(hider, { vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'happy', isInFront: true });
    this.play('pet', 1.3);
    world.emote(hider, 'heart', 3);
    this.camera.glideTo(hider);
  }

  private proceed(): void {
    if (this.phase === 'caught' && this.caught < CATCHES) {
      this.hider.z = 0;
      this.hide();
      this.enter('hiding');
      return;
    }
    const { caught, escapes, mistakes } = this;
    const medal = caught < CATCHES ? (caught > 0 ? 'bronze' : null) : escapes + mistakes <= 1 ? 'gold' : 'silver';
    this.outcome = { medal, summary: `Attrapé ${caught} fois sur ${CATCHES} · ${plural(escapes, 'fuite')} · ${plural(mistakes, 'erreur')}` };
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
    const length = lengthOf(path) - TRAIL_END;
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
    return distance({ x, y }, { x: hider.x, y: hider.y - hider.z - height / 2 }) < CATCH_REACH + height / 3;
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

/** Écart entre deux directions, de -π à π. */
const turnBetween = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
