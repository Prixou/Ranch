import { chance, clamp, pick, randomBetween, weighted } from '../core/math';
import { plural } from '../core/text';
import type { Character, FoodDef, ItemDef, Point, Scenery, SpeciesDef, TrailId } from '../core/types';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { drawTube } from './gauge';
import { FACING, type Prop } from './stage';

/** Chemin à parcourir par le sauvage avant d'être à l'abri (dans la forêt, par exemple). */
const TRACK_LENGTH = 3900;
const START_GAP = 150;
const LANES = [0, 1, 2] as const;
const LANE_WIDTH = 46;
const ROAD_WIDTH = LANE_WIDTH * LANES.length + 10;
const BASE_SPEED = 128;
/** Allure gagnée par point de Vitesse de l'ami au-dessus de 3. */
const SPEED_GIFT = 1.6;
const WILD_SPEED = 117;
/** Ce que chaque palier de difficulté ajoute à l'allure du sauvage ; au dernier, des pierres dévalent toujours le sentier. */
const WILD_GAIN = [0, 5, 9] as const;
const HARD_ROLLS = 4.6;
/** Temps pour rejoindre l'essentiel d'un nouveau couloir, en secondes. */
const LANE_TIME = 0.065;
const SAME_LANE = 20;
/** Longueur d'un bond, et ce qu'y ajoute chaque point de Saut au-dessus de 3. */
const REACH = 50;
const REACH_GIFT = 5;
/** Au-delà, un bond dans le vide ne trouble personne. */
const SCARE_RANGE = 110;
const NEAREST = 26;
/** Le sauvage se sait suivi de près sous cette distance, dans son couloir. */
const ALERT_RANGE = 82;
/** Trop loin devant, il ralentit pour narguer : on ne le perd jamais de vue bien longtemps. */
const TEASE_RANGE = 185;
const LEAP_TIME = 0.32;
/** Un bond parti un rien trop tôt compte encore, en secondes. */
const LEAP_GRACE = 0.16;
const LEAP_HEIGHT = 20;
/** Écart maximal avec le milieu du sentier, quand l'ami suit la souris. */
const ROAM = LANE_WIDTH + 6;
/** Allure de la pierre qui dévale vers nous, et vitesse à laquelle elle tourne : elle roule sans glisser. */
const BOULDER_SPEED = 74;
const BOULDER_RADIUS = 16;
const BOULDER_CELLS = 8;
/** Elle part de plus haut que l'écran, le temps qu'un signe annonce son couloir. */
const BOULDER_LEAD = 130;
const DUST = ['#e8d6b0', '#c9ae84', '#fff4d8'];
/** Baies : toujours seules, une rangée sur trois environ, jamais deux rangées de suite. */
const BERRY_SHARE = 0.45;
const BERRY_BOOST = 44;
const PARTY_TIME = 1.5;
/** Part du chemin parcourue par le sauvage quand on l'attrape. */
const GOLD_SHARE = 0.46;
const SILVER_SHARE = 0.75;
/** Glissement du doigt qui fait changer de couloir, en pixels de jeu. */
const SWIPE = 16;

const OBSTACLES = ['stone', 'log', 'bush', 'hay_bale', 'puddle'] as const;
type ObstacleKind = (typeof OBSTACLES)[number];

interface Trail {
  id: TrailId;
  types: readonly string[];
  /** Part de chaque obstacle, dans l'ordre d'OBSTACLES. */
  mix: readonly number[];
}

/** Le sauvage choisit un sentier à son goût. */
const TRAILS: readonly Trail[] = [
  { id: 'wet', types: ['Eau', 'Poison', 'Glace'], mix: [2, 2, 1, 0, 6] },
  { id: 'rocky', types: ['Roche', 'Sol', 'Acier', 'Combat'], mix: [7, 1, 1, 0, 1] },
  { id: 'wild', types: ['Plante', 'Insecte', 'Fée'], mix: [1, 4, 5, 0, 1] },
];
const PLAIN_TRAIL: Trail = { id: 'plain', types: [], mix: [2, 3, 1, 4, 2] };

interface Style {
  label: string;
  /** Allure selon le chemin parcouru, de 0 à 1. */
  pace: (progress: number) => number;
  /** Multiplie son temps de réaction. */
  nerve: number;
  /** Chance de changer encore de couloir juste après une esquive. */
  feint: number;
  /** Secondes entre deux pierres qui dévalent le sentier. */
  rolls: number | null;
}

const STYLES: Partial<Record<Character, Style>> = {
  fast: { label: 'il part comme une flèche, puis s’essouffle', pace: (progress) => 1.1 - progress * 0.32, nerve: 1, feint: 0, rolls: null },
  strong: { label: 'il fait dévaler de grosses pierres vers vous', pace: () => 0.98, nerve: 1.15, feint: 0, rolls: 3.6 },
  playful: { label: 'il esquive, puis esquive encore', pace: () => 0.99, nerve: 0.9, feint: 0.6, rolls: null },
};
const STEADY: Style = { label: 'il garde une allure régulière', pace: () => 1, nerve: 1, feint: 0, rolls: null };

const trailOf = ({ types }: SpeciesDef): Trail => TRAILS.find((trail) => types.some((type) => trail.types.includes(type))) ?? PLAIN_TRAIL;

/** Ce que ce sauvage-là réserve à son poursuivant. */
export const describeChase = (species: SpeciesDef, character: Character, { trails }: Scenery): string => `${trails[trailOf(species).id]} : ${(STYLES[character] ?? STEADY).label}.`;

interface Obstacle {
  kind: ObstacleKind;
  def: ItemDef | undefined;
  lane: number;
  /** Position le long du sentier. */
  d: number;
  isHit: boolean;
}

/** Une grosse pierre ronde qui descend un couloir et balaie ce qui s'y trouve. */
interface Boulder {
  lane: number;
  d: number;
  isHit: boolean;
}

interface Chip {
  color: string;
  x: number;
  d: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
}

interface Treat {
  def: FoodDef | undefined;
  lane: number;
  d: number;
}

interface Runner {
  d: number;
  lane: number;
  /** Écart avec le milieu du sentier. */
  x: number;
  boost: number;
  stumble: number;
}

const laneX = (lane: number): number => (lane - 1) * LANE_WIDTH;
const runner = (d: number): Runner => ({ d, lane: 1, x: 0, boost: 0, stumble: 0 });

/** Poursuite vue de dessus : on change de couloir pour éviter les obstacles, puis on bondit sur le sauvage. */
export class Chase implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private readonly friend = runner(0);
  private readonly wild = runner(START_GAP);
  private obstacles: Obstacle[] = [];
  private treats: Treat[] = [];
  private boulders: Boulder[] = [];
  private chips: Chip[] = [];
  private readonly friendSpeed: number;
  private readonly wildSpeed: number;
  private readonly reach: number;
  private readonly nerve: number;
  private readonly style: Style;
  private readonly canFly: boolean;
  private alarm = 0;
  private strollIn = 2;
  private rollIn: number;
  private hits = 0;
  /** Bond en cours, et s'il a atteint son but. */
  private leap: { age: number; from: Point & { z: number }; isCatch: boolean } | null = null;
  private endedAt: number | null = null;
  private shout: { text: string; age: number; color: string } | null = null;
  private steering = 0;
  /** Où la souris veut l'ami, en écart avec le milieu du sentier ; `null` au doigt et au clavier. */
  private aim: number | null = null;
  /** Départ du geste en cours, et s'il a déjà fait changer de couloir. */
  private held: { x: number; hasSwiped: boolean } | null = null;

  constructor(private readonly setup: MinigameSetup) {
    const { friend, wild } = setup;
    const difficulty = clamp(setup.difficulty, 1, 6);
    const { speed, jump } = friend?.record.qualities ?? { speed: 3, jump: 3 };
    const style = STYLES[wild.record.character] ?? STEADY;
    this.style = { ...style, rolls: style.rolls ?? (tierOf(difficulty) === 2 ? HARD_ROLLS : null) };
    this.friendSpeed = BASE_SPEED + (speed - 3) * SPEED_GIFT;
    this.wildSpeed = WILD_SPEED + WILD_GAIN[tierOf(difficulty)]!;
    this.reach = REACH + (jump - 3) * REACH_GIFT;
    this.nerve = Math.max(0.27, 0.5 - difficulty * 0.045) * this.style.nerve;
    this.rollIn = this.style.rolls ?? Infinity;
    this.canFly = friend?.species.types.includes('Vol') ?? false;
    this.layOut(trailOf(wild.species).mix, difficulty);
  }

  /** Rangées d'obstacles : il reste toujours au moins un couloir libre, et le temps de le rejoindre. */
  private layOut(mix: readonly number[], difficulty: number): void {
    const tier = tierOf(difficulty);
    const spacing = [168, 148, 130][tier]!;
    const { foods } = this.setup.content.items;
    let hadBerry = false;
    for (let d = 330; d < TRACK_LENGTH - 60; d += spacing + randomBetween(-16, 26)) {
      const lanes = [...LANES].sort(() => Math.random() - 0.5);
      const count = chance([0.15, 0.42, 0.66][tier]!) ? 2 : 1;
      for (const lane of lanes.slice(0, count)) this.obstacles.push(this.obstacle(this.drawKind(mix), lane, d));
      // Elle attend juste derrière un obstacle : il faut le contourner puis se rabattre pour l'avoir.
      hadBerry = !hadBerry && chance(BERRY_SHARE);
      if (hadBerry) this.treats.push({ def: pick(foods), lane: lanes[0]!, d: d + spacing * randomBetween(0.36, 0.6) });
    }
  }

  private drawKind(mix: readonly number[]): ObstacleKind {
    return weighted(OBSTACLES, (kind) => mix[OBSTACLES.indexOf(kind)] ?? 0) ?? 'stone';
  }

  private obstacle(kind: ObstacleKind, lane: number, d: number): Obstacle {
    return { kind, def: decorOf(this.setup.content, kind), lane, d, isHit: false };
  }

  // ── Consignes ──────────────────────────────────────────────────────────────

  get hint(): string {
    if (this.endedAt !== null) return this.leap?.isCatch ? 'Attrapé !' : 'Il s’est échappé !';
    if (this.gap > this.reach) return 'Évitez les obstacles et rattrapez-le';
    return this.isAligned ? 'Bondissez !' : 'Passez dans son couloir';
  }

  get score(): string {
    // « la forêt » → « Forêt à 120 m »
    const name = this.setup.scenery.refuge.split(' ').at(-1)!;
    return `${name.charAt(0).toLocaleUpperCase('fr')}${name.slice(1)} à ${Math.max(0, Math.ceil((TRACK_LENGTH - this.wild.d) / 32))} m`;
  }

  private get gap(): number {
    return this.wild.d - this.friend.d;
  }

  private get isAligned(): boolean {
    return Math.abs(this.wild.x - this.friend.x) < SAME_LANE;
  }

  // ── Gestes ─────────────────────────────────────────────────────────────────

  /** Au doigt, on attend de savoir s'il glisse ou s'il touche ; à la souris, le bond part aussitôt. */
  press({ x }: Point, isTouch = false): void {
    if (isTouch) this.held = { x, hasSwiped: false };
    else this.pounce();
  }

  /** Doigt posé : chaque glissement change de couloir. Souris : l'ami la suit sans à-coup, même entre deux couloirs. */
  move({ x }: Point): void {
    const { held } = this;
    if (!held) {
      this.aim = clamp(x - this.setup.stage.width / 2, -ROAM, ROAM);
      this.friend.lane = clamp(Math.round(this.aim / LANE_WIDTH) + 1, 0, 2);
      return;
    }
    const slide = x - held.x;
    if (Math.abs(slide) < SWIPE) return;
    this.shift(Math.sign(slide));
    this.held = { x, hasSwiped: true };
  }

  release(): void {
    if (this.held && !this.held.hasSwiped) this.pounce();
    this.held = null;
  }

  steer(direction: -1 | 0 | 1): void {
    if (direction !== 0 && direction !== this.steering) this.shift(direction);
    this.steering = direction;
  }

  private shift(direction: number): void {
    this.aim = null;
    this.friend.lane = clamp(this.friend.lane + direction, 0, 2);
  }

  private pounce(): void {
    const { friend } = this;
    if (this.time < READY_TIME || this.endedAt !== null || this.leap || friend.stumble > 0) return;
    this.leap = { age: 0, from: { x: friend.x, y: friend.d, z: 0 }, isCatch: false };
    this.setup.play('pickup', 1.2, 0.6);
    if (this.canCatch) this.grab();
  }

  private get canCatch(): boolean {
    return this.isAligned && this.gap <= this.reach;
  }

  private grab(): void {
    const { friend } = this;
    this.leap = { age: 0, from: { x: friend.x, y: friend.d, z: this.leapHeight }, isCatch: true };
    this.endedAt = this.time;
    this.setup.play('bell', 1.2, 0.7);
    this.say('Attrapé !', '#ffe873');
  }

  private get leapHeight(): number {
    if (!this.leap) return 0;
    const progress = Math.min(1, this.leap.age / LEAP_TIME);
    return this.leap.from.z * (1 - progress) + Math.sin(progress * Math.PI) * LEAP_HEIGHT;
  }

  private miss(): void {
    this.leap = null;
    if (this.gap >= SCARE_RANGE) return;
    this.wild.boost = 70;
    this.say('Raté !', '#ffd0c8');
  }

  // ── Course ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    if (this.shout) this.shout.age += dt;
    if (this.time < READY_TIME || this.outcome) return;
    if (this.leap) {
      this.leap.age += dt;
      if (!this.leap.isCatch && this.leap.age < LEAP_GRACE && this.canCatch) this.grab();
      else if (!this.leap.isCatch && this.leap.age > LEAP_TIME) this.miss();
    }
    if (this.endedAt !== null) {
      if (!this.leap?.isCatch) this.wild.d += this.wildSpeed * dt;
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.runWild(dt);
    this.runFriend(dt);
    this.moveBoulders(dt);
    if (this.wild.d >= TRACK_LENGTH) this.endedAt = this.time;
  }

  private advance(body: Runner, speed: number, dt: number, target = laneX(body.lane)): void {
    body.stumble = Math.max(0, body.stumble - dt);
    body.boost *= Math.exp(-dt / 0.6);
    body.d += (body.stumble > 0 ? speed * 0.4 : speed + body.boost) * dt;
    body.x += (target - body.x) * (1 - Math.exp(-dt / LANE_TIME));
  }

  private runFriend(dt: number): void {
    const { friend } = this;
    this.advance(friend, this.friendSpeed, dt, this.aim ?? undefined);
    friend.d = Math.min(friend.d, this.wild.d - NEAREST);
    for (const obstacle of this.obstacles) {
      if (obstacle.isHit || Math.abs(obstacle.d - friend.d) > 9 || Math.abs(laneX(obstacle.lane) - friend.x) > 23) continue;
      const isPuddle = obstacle.kind === 'puddle';
      if (isPuddle && this.canFly) continue;
      obstacle.isHit = true;
      this.hits++;
      Object.assign(friend, { stumble: isPuddle ? 0.5 : 0.7, boost: 0 });
      this.say(isPuddle ? 'Splash !' : 'Oups !', '#ffd0c8');
      this.setup.play('drop', isPuddle ? 1.4 : 0.9);
    }
    this.treats = this.treats.filter(({ lane, d }) => {
      if (Math.abs(d - friend.d) > 11 || Math.abs(laneX(lane) - friend.x) > 23) return true;
      friend.boost = Math.max(friend.boost, BERRY_BOOST);
      this.say('Vite !', '#ffe873');
      this.setup.play('eat', 1.3, 0.7);
      return false;
    });
  }

  /** Le sauvage évite toujours les obstacles ; c'est son temps de réaction qui permet de l'attraper. */
  private runWild(dt: number): void {
    const { wild, style, gap } = this;
    const tease = gap > TEASE_RANGE ? 0.8 : 1;
    this.advance(wild, this.wildSpeed * style.pace(wild.d / TRACK_LENGTH) * tease, dt);

    if (this.isBlocked(wild.lane, 64)) this.dodge(true);
    const isThreatened = this.isAligned && gap < ALERT_RANGE;
    this.alarm = isThreatened ? this.alarm + dt : 0;
    if (this.alarm > this.nerve && this.dodge(false)) this.alarm = chance(style.feint) ? this.nerve * 0.5 : 0;

    this.strollIn -= dt;
    if (this.strollIn <= 0) {
      this.strollIn = randomBetween(1.8, 3.6);
      if (!isThreatened) this.dodge(false);
    }
    this.rollIn -= dt;
    if (this.rollIn <= 0 && style.rolls !== null) this.rollIn = this.launchBoulder() ? style.rolls * randomBetween(0.8, 1.2) : 0.3;
  }

  // ── Pierres qui roulent ────────────────────────────────────────────────────

  /** Jusqu'où l'on voit devant l'ami. */
  private get view(): number {
    return this.setup.stage.height - 52;
  }

  /** Lance une pierre du haut de l'écran, si l'on peut l'éviter là où elle croisera l'ami. */
  private launchBoulder(): boolean {
    const { friend, wild } = this;
    const from = friend.d + this.view + BOULDER_LEAD;
    if (from > TRACK_LENGTH || this.boulders.length > 0) return false;
    const meeting = friend.d + ((from - friend.d) * this.friendSpeed) / (this.friendSpeed + BOULDER_SPEED);
    const near = this.obstacles.filter(({ d }) => Math.abs(d - meeting) < 95);
    // Un autre couloir reste libre tout du long, à côté du sien.
    const fair = LANES.filter((lane) => LANES.some((other) => other !== lane && near.every((obstacle) => obstacle.lane !== other)));
    // De préférence celui de l'ami : c'est là qu'il faut réagir. Jamais celui du sauvage s'il y a le choix.
    const lane = fair.includes(friend.lane as 0) && friend.lane !== wild.lane && chance(0.6) ? friend.lane : pick(fair.filter((one) => one !== wild.lane)) ?? pick(fair);
    if (lane === undefined) return false;
    this.boulders.push({ lane, d: from, isHit: false });
    this.setup.play('drop', 0.5, 0.8);
    return true;
  }

  private moveBoulders(dt: number): void {
    const { friend } = this;
    for (const boulder of this.boulders) {
      boulder.d -= BOULDER_SPEED * dt;
      if (chance(dt * 14)) this.chip(boulder, 1);
      // Rien ne l'arrête : elle ouvre le passage derrière elle.
      this.obstacles = this.obstacles.filter((obstacle) => {
        if (obstacle.kind === 'puddle' || obstacle.lane !== boulder.lane || Math.abs(obstacle.d - boulder.d) > 14) return true;
        this.chip(boulder, 9);
        this.setup.play('drop', 0.8, 0.5);
        return false;
      });
      this.treats = this.treats.filter(({ lane, d }) => lane !== boulder.lane || Math.abs(d - boulder.d) > 14);
      if (boulder.isHit || Math.abs(boulder.d - friend.d) > 14 || Math.abs(laneX(boulder.lane) - friend.x) > 26) continue;
      boulder.isHit = true;
      this.hits++;
      Object.assign(friend, { stumble: 0.9, boost: 0 });
      this.chip(boulder, 9);
      this.say('Boum !', '#ffd0c8');
      this.setup.play('drop', 0.6);
    }
    this.boulders = this.boulders.filter(({ d }) => d > friend.d - 100);
    for (const chip of this.chips) {
      chip.age += dt;
      chip.vz -= 260 * dt;
      chip.x += chip.vx * dt;
      chip.z = Math.max(0, chip.z + chip.vz * dt);
    }
    this.chips = this.chips.filter(({ age }) => age < 0.45);
  }

  private chip({ lane, d }: Boulder, count: number): void {
    for (let i = 0; i < count; i++) this.chips.push({ color: pick(DUST)!, x: laneX(lane) + randomBetween(-12, 12), d: d + randomBetween(-4, 8), z: 2, vx: randomBetween(-45, 45), vz: randomBetween(40, count > 1 ? 120 : 70), age: 0 });
  }

  private isBlocked(lane: number, ahead: number): boolean {
    const isAhead = (one: { lane: number; d: number }, reach: number): boolean => one.lane === lane && one.d > this.wild.d - 14 && one.d < this.wild.d + reach;
    return this.obstacles.some((obstacle) => isAhead(obstacle, ahead)) || this.boulders.some((boulder) => isAhead(boulder, ahead * 1.6));
  }

  /** Rejoint un couloir libre, le plus proche d'abord. Renvoie `false` s'il est coincé. */
  private dodge(isForced: boolean): boolean {
    const { wild, friend } = this;
    const free = LANES.filter((lane) => lane !== wild.lane && !this.isBlocked(lane, isForced ? 64 : 84));
    const near = free.filter((lane) => Math.abs(lane - wild.lane) === 1);
    // Un voisin occupé ne se traverse pas : on ne passe d'un bord à l'autre que si le milieu est dégagé.
    const choices = near.length > 0 ? near : this.isBlocked(1, 20) ? [] : free;
    const away = choices.filter((lane) => lane !== friend.lane);
    const lane = pick(away.length > 0 ? away : choices);
    if (lane === undefined) return false;
    wild.lane = lane;
    return true;
  }

  private say(text: string, color: string): void {
    this.shout = { text, color, age: 0 };
  }

  private finish(): void {
    const share = this.wild.d / TRACK_LENGTH;
    if (!this.leap?.isCatch) {
      this.outcome = { medal: null, summary: `Il a atteint ${this.setup.scenery.refuge} avant vous.` };
      return;
    }
    const seconds = Math.round(this.endedAt! - READY_TIME);
    const care = this.hits === 0 ? 'sans rien heurter' : plural(this.hits, 'obstacle heurté', 'obstacles heurtés');
    this.outcome = { medal: share < GOLD_SHARE ? 'gold' : share < SILVER_SHARE ? 'silver' : 'bronze', summary: `Attrapé en ${seconds} secondes, ${care}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, wild, friend, content } = this.setup;
    const middle = stage.width / 2;
    const foot = stage.height - 52;
    const camera = this.friend.d;
    const toY = (d: number): number => foot - (d - camera);
    const isVisible = (d: number): boolean => toY(d) > -20 && toY(d) < stage.height + 130;

    stage.ground(0, camera);
    stage.road(middle, ROAD_WIDTH, camera);
    for (const side of [-0.5, 0.5]) for (let d = Math.floor((camera - 80) / 26) * 26; toY(d) > 0; d += 26) stage.fill('rgb(120 82 60 / 22%)', { x: Math.round(middle + side * LANE_WIDTH) - 1, y: toY(d), width: 2, height: 11 });

    // Tout ce qui tient debout se dessine du fond vers l'avant, une fois les ombres posées.
    const layers: { y: number; paint: () => void }[] = [];
    const stand = (y: number, paint: () => void): void => void layers.push({ y, paint });
    const props = this.plantTrees(camera, toY, middle);
    for (const { def, lane, d } of this.treats) if (isVisible(d)) stand(toY(d), () => {
      stage.shadow(middle + laneX(lane), toY(d), 6);
      stage.item(def, middle + laneX(lane), toY(d) - 2 - Math.abs(Math.sin(this.time * 4 + d)) * 4);
    });
    for (const { kind, def, lane, d, isHit } of this.obstacles) if (isVisible(d)) {
      const [x, y] = [middle + laneX(lane), toY(d) + 5];
      // Une flaque reste à plat, sous les pattes.
      if (kind === 'puddle') stage.item(def, x, y + 3, { scale: 0.92 });
      else props.push({ def, x, y, angle: isHit ? 0.22 : 0 });
    }
    stage.cast(props);
    for (const { def, x, y, angle, cell } of props) stand(y, () => stage.item(def, x, y, { angle, cell }));
    const stone = decorOf(content, 'race_boulder');
    for (const { lane, d } of this.boulders) if (isVisible(d)) {
      const [x, y] = [middle + laneX(lane), toY(d) + 8];
      const cell = (((Math.floor((-d / (BOULDER_RADIUS * Math.PI * 2)) * BOULDER_CELLS) % BOULDER_CELLS) + BOULDER_CELLS) % BOULDER_CELLS);
      stage.shadow(x + 3, y - 1, 18);
      stand(y, () => stage.item(stone, x, y + 3, { cell }));
    }
    for (const { color, x, d, z, age } of this.chips) if (isVisible(d)) stand(toY(d) + 10, () => stage.speck(color, middle + x, toY(d) + 6 - z, age < 0.2 ? 3 : 2));
    this.drawWild(stand, toY, middle, wild);
    if (friend) this.drawFriend(stand, toY, middle, friend);
    layers.sort((a, b) => a.y - b.y).forEach(({ paint }) => paint());

    if (this.shout && this.shout.age < 0.8) stage.text(this.shout.text, middle + this.friend.x, foot - (this.leap?.isCatch ? 100 : 56) - this.shout.age * 18, { size: 20, color: this.shout.color, alpha: 1 - this.shout.age ** 2 });
    // Une pierre arrive : son couloir est annoncé avant qu'on ne la voie.
    for (const { lane, d } of this.boulders) if (toY(d) < 0) {
      const beat = Math.abs(Math.sin(this.time * 9));
      const x = middle + laneX(lane);
      for (let i = 0; i < 4; i++) stage.fill(`rgb(255 92 60 / ${Math.round((46 - i * 11) * (0.5 + beat * 0.5))}%)`, { x: Math.round(x - LANE_WIDTH / 2) + 2, y: i * 16, width: LANE_WIDTH - 4, height: 16 });
      stage.text('!', x, 38 + beat * 5, { size: 40, color: '#fff3d6' });
    }
    if (this.endedAt === null && toY(this.wild.d) < 40) stage.text('▲', middle + this.wild.x, 30, { size: 16, color: '#ff93a5' });
    drawSignal(stage, this.time, stage.height * 0.4);
    this.drawProgress(decorOf(content, 'pine'));
  }

  private plantTrees(camera: number, toY: (d: number) => number, middle: number): Prop[] {
    const { stage, content } = this.setup;
    const [tree, pine, bush] = ['tree', 'pine', 'bush'].map((id) => decorOf(content, id));
    const props: Prop[] = [];
    const put = (def: ItemDef | undefined, x: number, d: number, cell = 0): void => {
      if (x > -90 && x < stage.width + 60) props.push({ def, x, y: toY(d), cell });
    };
    // Chacun recule de sa demi-largeur : rien ne dépasse sur le sentier.
    const clearOf = (def: ItemDef | undefined): number => stage.widthOf(def) / 2 + 5;
    const first = Math.floor((camera - 190) / 48);
    for (let i = first; toY(i * 48) > -10; i++) {
      for (const side of [-1, 1]) {
        const seed = Math.abs((i * 73 + side * 31) % 97);
        for (let column = 0; column * 58 < middle; column++) {
          const def = (seed + column) % 3 === 0 ? tree : pine;
          const reach = Math.max(42, clearOf(def));
          put(def, middle + side * (ROAD_WIDTH / 2 + reach + column * 58 + ((seed * 7 + column * 13) % 18)), i * 48 + ((seed * 5 + column * 23) % 30));
        }
        if (seed % 4 === 0) put(bush, middle + side * (ROAD_WIDTH / 2 + clearOf(bush)), i * 48 + 20, seed % 8);
      }
    }
    // Au bout du sentier, les arbres se resserrent : au-delà, le sauvage est à l'abri.
    for (let row = 0; row < 4; row++) for (let k = -2; k <= 2; k++) put((row + k) % 2 === 0 ? pine : tree, middle + k * 38 + (row % 2) * 19, TRACK_LENGTH + 46 + row * 34);
    return props;
  }

  private drawWild(stand: (y: number, paint: () => void) => void, toY: (d: number) => number, middle: number, { species, record }: MinigameSetup['wild']): void {
    const { stage } = this.setup;
    const [x, y] = [middle + this.wild.x, toY(this.wild.d)];
    const isCaught = this.leap?.isCatch ?? false;
    const isParty = isCaught && this.leap!.age > LEAP_TIME;
    const isRunning = this.time >= READY_TIME && !isCaught;
    const alpha = clamp((TRACK_LENGTH + 70 - this.wild.d) / 40, 0, 1);
    stand(y, () => {
      if (alpha === 1) stage.shadow(x, y, 12);
      // Avant le signal, il se retourne pour vous narguer.
      stage.creature({ species, variant: record.variant, x, y, alpha, state: isParty ? 'happy' : isRunning ? 'walk' : 'idle', facing: isRunning ? FACING.up : FACING.down, time: this.time * (isRunning ? 1.9 : 1) });
      if (isParty) stage.emote('heart', x, y - 40);
      // Le moment de bondir se lit sur lui, sans quitter la course des yeux.
      else if (this.canCatch && this.endedAt === null) stage.text('▼', x, y - 42 - Math.abs(Math.sin(this.time * 9)) * 4, { size: 20, color: '#ffe873' });
      else if (this.alarm > 0) stage.emote('surprise', x, y - 38);
    });
  }

  private drawFriend(stand: (y: number, paint: () => void) => void, toY: (d: number) => number, middle: number, { species, record }: MinigameSetup['wild']): void {
    const { stage, wild } = this.setup;
    const { friend, leap } = this;
    const progress = leap ? Math.min(1, leap.age / LEAP_TIME) : 0;
    // Un bond réussi l'amène à côté du sauvage, sans le recouvrir.
    const beside = this.wild.x > 0 ? -1 : 1;
    const landing = { x: this.wild.x + beside * Math.max(26, (stage.sizeOf(species, record.variant).width + stage.sizeOf(wild.species, wild.record.variant).width) / 2), y: this.wild.d - 2 };
    const at = leap?.isCatch ? { x: leap.from.x + (landing.x - leap.from.x) * progress, y: leap.from.y + (landing.y - leap.from.y) * progress } : { x: friend.x, y: friend.d };
    const [x, y] = [middle + at.x, toY(at.y)];
    const isParty = leap?.isCatch === true && progress === 1;
    const isRunning = this.time >= READY_TIME && !isParty && this.endedAt === null;
    stand(y + 0.5, () => {
      stage.shadow(x, y, 12);
      stage.creature({ species, variant: record.variant, x, y, z: this.leapHeight, state: isParty ? 'happy' : isRunning || leap ? 'walk' : 'idle', facing: isParty ? FACING.down : FACING.up, time: this.time * (isRunning ? 1.9 : 1) });
      if (friend.stumble > 0) stage.emote('surprise', x, y - 38);
    });
  }

  /** En bas de l'écran : ce qui sépare encore le sauvage de son abri, et vous de lui. */
  private drawProgress(goal: ItemDef | undefined): void {
    const { stage, wild, friend } = this.setup;
    const width = Math.min(230, stage.width - 76);
    const [left, y] = [Math.round((stage.width - width) / 2) - 6, stage.height - 17];
    const at = (d: number): number => left + clamp(d / TRACK_LENGTH, 0, 1) * width;
    drawTube(stage, left, y, width, clamp(this.friend.d / TRACK_LENGTH, 0, 1), ['#c07a35', '#e0a352', '#ffd98c']);
    stage.item(goal, left + width + 8, y + 9, { scale: 0.5 });
    // Les deux coureurs, en petit, sur le bord de la monture.
    const isRunning = this.time >= READY_TIME && this.endedAt === null;
    for (const [body, player] of [[this.wild, wild], [this.friend, friend]] as const) {
      if (player) stage.creature({ species: player.species, variant: player.record.variant, x: at(body.d), y: y + 1, scale: 0.75, state: isRunning ? 'walk' : 'idle', facing: FACING.right, time: this.time * 1.6 });
    }
  }
}
