import { chance, clamp, damp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { CaveScene, Darkness, type Light } from './caveScene';
import { Effects } from './effects';
import { decorOf, drawSignal, judge, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';

const LAST = 56;
/** Par palier : vitesse de l'onde, cristaux qui l'attendent, si l'écho revient vers lui, et si des cristaux sont fêlés. */
const TIERS = [
  { speed: 92, notes: [2, 3], returns: false, cracked: 0 },
  { speed: 108, notes: [3, 4], returns: true, cracked: 0 },
  { speed: 122, notes: [3, 5], returns: true, cracked: 2 },
] as const;
/** Part des notes à toucher : « pile » compte double. */
const MEDAL_AT: readonly Scale[] = [
  [['gold', 80], ['silver', 52], ['bronze', 22]],
  [['gold', 106], ['silver', 78], ['bronze', 32]],
  [['gold', 100], ['silver', 82], ['bronze', 32]],
];
/** À deux, il y a plus de notes à prendre. */
const DUO_MEDAL_AT: readonly Scale[] = [
  [['gold', 96], ['silver', 66], ['bronze', 28]],
  [['gold', 108], ['silver', 82], ['bronze', 34]],
  [['gold', 106], ['silver', 80], ['bronze', 34]],
];
/** L'autre répond quand l'onde a fait cette part du chemin ; et l'écart entre deux notes, en secondes, pour avoir le temps d'aller de l'une à l'autre. */
const ANSWER_AT = 0.55;
const APART = 0.42;
/** Les couleurs de chaque voix : la traîne de l'onde, puis son bord. */
const VOICES = [['#8fb4ff', '#aee6ff', '#ffffff'], ['#e08a3c', '#ffc861', '#fff3b8']] as const;
const PARTY_TIME = 2.8;
/** Écart permis, en secondes, pour « Pile ! » puis pour « Bien ». */
const [SHARP, LOOSE] = [0.13, 0.27];
/** Longueur de la série à partir de laquelle chaque note vaut un point de plus, puis deux. */
const SERIES = [6, 14] as const;
/** L'onde s'aplatit au sol, comme tout ce que l'on voit d'un peu au-dessus. */
const SQUASH = 0.82;
export const NOTES = [0.75, 0.84, 0.94, 1.12, 1.26, 1.5, 1.68, 1.88, 2.25] as const;
export const GLOWS = ['#6fd0f2', '#b688f6', '#72dcae', '#f9cc58', '#f88cba'] as const;
const TINTS = GLOWS.length;
const DECORS = ['echo_crystal', 'echo_stand', 'cave_stalagmites', 'cave_stalagmite', 'cave_shrooms', 'cave_shroom_giant', 'cave_rock_small', 'cave_rock_big', 'cave_moss', 'cave_rose', 'cave_torch', 'cave_lilies'] as const;
type DecorId = (typeof DECORS)[number];

export interface Singer extends Point {
  player: Player;
  singing: number;
  voice: (typeof VOICES)[number];
}
export interface Crystal extends Point {
  tint: number;
  /** Éclat laissé par la dernière note, de 1 à 0. */
  glow: number;
  shake: number;
  isCracked: boolean;
}
interface Note {
  crystal: Crystal;
  isDone: boolean;
}
interface Wave {
  radius: number;
  /** Vers les parois, puis de retour. */
  way: 1 | -1;
  notes: Note[];
  edge: number;
  from: Singer;
}

/** Il chante ; l'onde de sa voix court sur le sol, et chaque cristal se touche à l'instant où elle le traverse. */
export class CrystalEcho implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  protected time = 0;
  protected points = 0;
  protected streak = 0;
  protected best = 0;
  protected hits = 0;
  protected asked = 0;
  protected rest = 0.3;
  /** Lumière de la grotte : elle monte avec la série. */
  protected shine = 0;
  protected endedAt: number | null = null;
  protected waves: Wave[] = [];
  protected readonly crystals: Crystal[] = [];
  protected centre!: Point;
  /** Celui qui chante, ou les deux qui se répondent. */
  protected readonly singers: Singer[];
  protected turn = 0;
  protected size = '';
  protected props: Prop[] = [];
  protected cave!: CaveScene;
  protected readonly dark = new Darkness('14 8 40');
  protected readonly tier: (typeof TIERS)[number];
  protected readonly scale: Scale;
  protected readonly effects: Effects;
  protected readonly decors: Record<DecorId, ItemDef | undefined>;

  constructor(protected readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = TIERS[tierOf(difficulty)];
    this.scale = (setup.mate ? DUO_MEDAL_AT : MEDAL_AT)[tierOf(difficulty)]!;
    this.singers = [setup.wild, ...(setup.mate ? [setup.mate] : [])].map((player, i) => ({ player, x: 0, y: 0, singing: 0, voice: VOICES[i]! }));
    this.effects = new Effects(stage, { gravity: 180, lift: 60, life: [0.4, 0.9], last: 0.8, above: 40, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as CrystalEcho['decors'];
    this.lay();
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Quelle acoustique !';
    if (this.hits === 0) return this.isDuo ? 'Deux ondes se croisent : touchez chaque cristal quand la sienne le traverse' : 'Touchez le cristal qui brille quand l’onde le traverse';
    if (this.tier.cracked > 0 && this.time < 16) return 'Ne touchez pas les cristaux ternes : ils sont fêlés';
    return this.bonus > 0 ? `Série de ${this.streak} : +${this.bonus} par note !` : this.tier.returns ? 'L’écho rebondit et revient vers lui' : 'Attendez que l’onde arrive dessus';
  }

  get award(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.points);
    const left = Math.max(0, Math.ceil(LAST - Math.max(0, this.time - READY_TIME)));
    return `${plural(this.points, 'point')} · ${left} s\n${goal ? goal.replace('points ', '') : 'Médaille d’or !'}`;
  }

  protected get isDuo(): boolean {
    return this.singers.length > 1;
  }

  // ── La salle ───────────────────────────────────────────────────────────────

  protected lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    const [top, bottom] = [height > 420 ? 128 : 112, height - 24];
    this.centre = { x: Math.round(width / 2), y: Math.round((top + bottom) / 2 + 6) };
    const { centre } = this;
    const [rx, ry] = [Math.min(width / 2 - 6, 262), (bottom - top) / 2 + 10];
    // À deux, ils se tiennent aux deux bouts de la salle, dans le sens où elle est la plus longue.
    const spread = this.isDuo ? (rx > ry ? { x: Math.min(104, rx * 0.42), y: 0 } : { x: 0, y: Math.min(96, ry * 0.42) }) : { x: 0, y: 0 };
    this.singers.forEach((one, i) => Object.assign(one, { x: Math.round(centre.x + (i === 0 ? -1 : 1) * spread.x), y: Math.round(centre.y + (i === 0 ? -1 : 1) * spread.y) }));
    const clear = this.isDuo ? 58 : 74;
    // La salle : une longue galerie, plus haute que large sur téléphone.
    const r = Math.min(rx, ry);
    this.cave = new CaveScene([{ ax: centre.x - Math.max(0, rx - r), ay: centre.y - Math.max(0, ry - r), bx: centre.x + Math.max(0, rx - r), by: centre.y + Math.max(0, ry - r), r: r + 4 }, { ax: centre.x, ay: centre.y, bx: centre.x, by: height + 60, r: 34 }]);
    this.waves = [];
    this.crystals.length = 0;
    const { wanted, cracked } = this;
    for (let tries = 0, space = wanted < 8 ? 104 : 62; tries < 3000 && this.crystals.length < wanted; tries++) {
      if (tries % 300 === 299) space -= 4;
      const at = { x: centre.x + randomBetween(-1, 1) * (rx - 26), y: centre.y + randomBetween(-1, 1) * (ry - 18) };
      const far = Math.min(...this.singers.map((one) => farFrom(one, at)));
      if (far < clear || at.y < top + 6 || at.y > bottom - 8 || at.x < 30 || at.x > width - 30 || this.cave.distance(at.x, at.y) > -14) continue;
      if (this.singers.some((one) => Math.abs(at.x - one.x) < 40 && at.y > one.y && farFrom(one, at) < clear + 22)) continue;
      if (this.crystals.some((one) => Math.hypot(one.x - at.x, (one.y - at.y) * 1.15) < space)) continue;
      this.crystals.push({ ...at, tint: 0, glow: 0, shake: 0, isCracked: this.crystals.length < cracked });
    }
    // Plus il est loin, plus sa note est haute.
    this.crystals.sort((a, b) => farFrom(centre, a) - farFrom(centre, b)).forEach((one, i) => (one.tint = i % TINTS));
    this.props = this.scatter(width, height);
  }

  /** Cristaux de la salle, et ceux d'entre eux qui sont fêlés. */
  protected get wanted(): number {
    return 8 + this.tier.cracked;
  }
  protected get cracked(): number {
    return this.tier.cracked;
  }

  protected scatter(width: number, height: number): Prop[] {
    const { cave, decors, crystals } = this;
    const list: Prop[] = [];
    const kinds: DecorId[] = width > 400 ? ['cave_shroom_giant', 'cave_stalagmites', 'cave_shrooms', 'cave_rock_big', 'cave_stalagmite', 'cave_rose', 'cave_moss', 'cave_rock_small'] : ['cave_shrooms', 'cave_stalagmite', 'cave_rose', 'cave_moss', 'cave_rock_small'];
    let n = 0;
    for (let tries = 0; tries < 1500 && n < (width > 400 ? 20 : 11); tries++) {
      const kind = kinds[n % kinds.length]!;
      const isBig = kind === 'cave_shroom_giant' || kind === 'cave_stalagmites' || kind === 'cave_rock_big';
      const at = { x: randomBetween(4, width - 4), y: randomBetween(80, height + 6) };
      const d = cave.distance(at.x, at.y);
      if (d > -4 || d < -24 || this.singers.some(({ x }) => Math.abs(at.x - x) < 44)) continue;
      if (crystals.some((one) => Math.hypot(one.x - at.x, one.y - at.y) < (isBig ? 104 : 48)) || list.some((one) => Math.hypot(one.x - at.x, one.y - at.y) < (isBig ? 70 : 38))) continue;
      list.push({ def: decors[kind], ...at });
      n++;
    }
    return [...list, ...this.singers.map(({ x, y }) => ({ def: decors.echo_stand, x, y: y + 24 }))].sort((a, b) => a.y - b.y);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point): void {
    const near = [...this.crystals].map((one) => ({ one, gap: Math.hypot(one.x - point.x, one.y - 20 - point.y) })).sort((a, b) => a.gap - b.gap)[0];
    if (near && near.gap < 44) this.touch(near.one);
  }
  /** Au clavier : la barre d'espace touche le cristal que l'onde atteint. */
  strike(): void {
    const due = this.waves.flatMap((wave) => wave.notes.filter(({ isDone }) => !isDone).map((note) => ({ note, gap: Math.abs(this.lateness(wave, note)) }))).sort((a, b) => a.gap - b.gap)[0];
    if (due && due.gap < LOOSE * 1.6) this.touch(due.note.crystal);
    else if (this.time > READY_TIME && this.endedAt === null) this.waste({ x: this.centre.x, y: this.centre.y - 40 });
  }

  /** Une note chantée quand rien ne passe casse la série. */
  protected waste(at: Point): void {
    if (this.streak >= SERIES[0]) this.effects.say('Série perdue', '#d9d2f0', 20, at);
    this.streak = 0;
    this.setup.play('pet', 1.4, 0.25);
  }
  protected get bonus(): number {
    return SERIES.filter((needed) => this.streak >= needed).length;
  }

  /** Secondes depuis le passage de l'onde ; négatif, elle arrive. */
  protected lateness({ radius, way, from }: Wave, { crystal }: Note): number {
    return ((radius - farFrom(from, crystal)) * way) / this.tier.speed;
  }

  protected touch(crystal: Crystal): void {
    if (this.time < READY_TIME || this.endedAt !== null) return;
    crystal.shake = 0.3;
    const at = { x: crystal.x, y: crystal.y - 30 };
    if (crystal.isCracked) {
      this.streak = 0;
      this.points = Math.max(0, this.points - 2);
      this.effects.say('Fêlé ! −2', '#ffd0c4', 24, at);
      this.effects.burst(['#bfb5de', '#74659e'], at, 14, 120);
      return this.setup.play('drop', 1.8, 0.8);
    }
    const found = this.waves.flatMap((wave) => wave.notes.filter((note) => note.crystal === crystal && !note.isDone).map((note) => ({ note, late: this.lateness(wave, note) }))).sort((a, b) => Math.abs(a.late) - Math.abs(b.late))[0];
    if (!found || found.late < -LOOSE * 1.9) return this.waste(at);
    found.note.isDone = true;
    const gap = Math.abs(found.late);
    if (gap > LOOSE) {
      this.streak = 0;
      this.effects.say(found.late < 0 ? 'Trop tôt' : 'Trop tard', '#d9d2f0', 20, at);
      return this.setup.play('pet', 0.9, 0.5);
    }
    const isSharp = gap < SHARP;
    this.hits++;
    this.streak++;
    this.best = Math.max(this.best, this.streak);
    const won = (isSharp ? 2 : 1) + this.bonus;
    this.points += won;
    crystal.glow = 1;
    this.effects.say(`${isSharp ? 'Pile !' : 'Bien'} +${won}`, isSharp ? '#ffe873' : '#ffffff', isSharp ? 26 : 20, at);
    this.effects.burst([GLOWS[crystal.tint]!, '#ffffff', GLOWS[crystal.tint]!], at, isSharp ? 18 : 9, 130);
    this.setup.play('bell', NOTES[Math.min(NOTES.length - 1, this.crystals.indexOf(crystal))]!, 0.75);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  /** Les lueurs et les voix s'éteignent peu à peu. */
  protected fade(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    for (const one of this.singers) one.singing = Math.max(0, one.singing - dt);
    this.shine = damp(this.shine, this.endedAt !== null ? 1 : clamp(this.streak / 14, 0, 1), 2.5, dt);
    for (const crystal of this.crystals) {
      crystal.glow = Math.max(0, crystal.glow - dt * 0.9);
      crystal.shake = Math.max(0, crystal.shake - dt);
    }
  }

  update(dt: number): void {
    this.fade(dt);
    if (this.time < READY_TIME) return;
    this.moveWaves(dt);
    if (this.endedAt !== null) {
      if (chance(dt * 7)) {
        const crystal = pick(this.crystals)!;
        crystal.glow = 1;
        this.effects.burst(CONFETTI, { x: crystal.x, y: crystal.y - 30 }, 10, 120);
      }
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    const left = LAST - (this.time - READY_TIME);
    const isAnswer = this.isDuo && this.waves.length === 1 && this.waves[0]!.from !== this.singers[this.turn] && this.waves[0]!.radius > this.waves[0]!.edge * ANSWER_AT;
    if ((this.waves.length === 0 || isAnswer) && left > 4) {
      this.rest -= dt;
      if (this.rest <= 0) this.sing();
    }
    if (left > 0 && (left > 4 || this.waves.length > 0)) return;
    this.endedAt = this.time;
    this.waves = [];
    this.setup.play(judge(this.scale, this.points).medal ? 'evolve' : 'pet', 1, 0.8);
  }

  protected sing(): void {
    const { tier } = this;
    const singer = this.singers[this.turn]!;
    this.turn = (this.turn + 1) % this.singers.length;
    const farOf = (crystal: Crystal): number => farFrom(singer, crystal);
    const edge = Math.max(...this.crystals.map(farOf)) + 26;
    // Les notes de l'autre voix, encore à venir : on ne demande jamais d'être à deux endroits à la fois.
    const due = this.waves.flatMap((wave) => this.passages(wave.from, wave.notes.map(({ crystal }) => crystal), wave));
    const [least, most] = tier.notes;
    // Il s'échauffe : la première onde n'attend que peu de cristaux.
    const many = this.asked === 0 ? least : Math.max(least, Math.round(randomBetween(least - 0.4, most + 0.4)) - (this.isDuo ? 1 : 0));
    const gap = tier.speed * 0.36;
    const picked: Crystal[] = [];
    for (const crystal of [...this.crystals].sort(() => Math.random() - 0.5)) {
      if (picked.length >= many || crystal.isCracked || picked.some((one) => Math.abs(farOf(one) - farOf(crystal)) <= gap)) continue;
      if (this.passages(singer, [crystal], { radius: 16, way: 1, edge }).every((at) => due.every((other) => Math.abs(other - at) > APART))) picked.push(crystal);
    }
    this.asked += picked.length;
    this.waves.push({ from: singer, radius: 16, way: 1, edge, notes: picked.map((crystal) => ({ crystal, isDone: false })) });
    singer.singing = 0.7;
    this.rest = randomBetween(0.35, 0.6);
    this.setup.play('bell', this.turn === 0 && this.isDuo ? 0.7 : 0.56, 0.45);
  }

  /** Dans combien de secondes l'onde traversera ces cristaux, à l'aller comme au retour. */
  protected passages(from: Point, crystals: readonly Crystal[], { radius, way, edge }: Pick<Wave, 'radius' | 'way' | 'edge'>): number[] {
    const { speed, returns } = this.tier;
    return crystals.flatMap((crystal) => {
      const far = farFrom(from, crystal);
      if (way === -1) return [(radius - far) / speed];
      return [(far - radius) / speed, ...(returns ? [(edge - radius + edge - far) / speed] : [])];
    });
  }

  protected moveWaves(dt: number): void {
    for (const wave of this.waves) {
      wave.radius += wave.way * this.tier.speed * dt;
      for (const note of wave.notes) {
        if (note.isDone || this.lateness(wave, note) <= LOOSE) continue;
        note.isDone = true;
        this.streak = 0;
        this.effects.say('Raté', '#d9d2f0', 18, { x: note.crystal.x, y: note.crystal.y - 30 });
      }
      if (wave.way === 1 && wave.radius > wave.edge && this.tier.returns && this.endedAt === null) {
        // L'écho : les mêmes cristaux, dans l'ordre inverse.
        wave.way = -1;
        for (const note of wave.notes) note.isDone = false;
        this.asked += wave.notes.length;
        this.setup.play('bell', 0.42, 0.35);
      }
    }
    this.waves = this.waves.filter(({ radius, way, edge }) => (way === 1 ? radius < edge + this.tier.speed * LOOSE : radius > 14));
  }

  protected finish(): void {
    const names = this.singers.map(({ player }) => player.record.nickname).join(' et ');
    const { medal, goal } = judge(this.scale, this.points);
    this.outcome = { medal, berries: Math.round(this.hits / 10), summary: `${names} ${this.isDuo ? 'ont' : 'a'} fait chanter les cristaux ${this.hits} fois, dont ${this.best} de suite : ${plural(this.points, 'point')}.${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** Les cristaux qui attendent d'être touchés. */
  protected get awaited(): Set<Crystal> {
    return new Set(this.waves.flatMap(({ notes }) => notes.filter(({ isDone }) => !isDone).map(({ crystal }) => crystal)));
  }
  /** Ce que la salle a de noir. */
  protected get depth(): number {
    return 0.62 - this.shine * 0.5;
  }
  /** Ce qui brille par-dessus le noir. */
  protected drawVoices(): void {
    for (const wave of this.waves) this.drawWave(wave);
  }
  /** Le mot de la fin. */
  protected get farewell(): string {
    return 'Terminé !';
  }

  draw(): void {
    const { stage } = this.setup;
    const { decors, props, singers, crystals, time } = this;
    stage.still(`echo ${this.size}`, (still) => {
      this.cave.draw(still, 0, 0);
      still.cast([...props, ...crystals.map(({ x, y }) => ({ def: decors.cave_stalagmite, x, y }))]);
      for (const { def, x, y } of props) if (def === decors.echo_stand) still.item(def, x, y);
    });
    const { awaited } = this;
    const things: { y: number; draw: () => void }[] = [
      ...props.filter(({ def }) => def !== decors.echo_stand).map(({ def, x, y }) => ({ y, draw: () => void stage.item(def, x, y) })),
      ...crystals.map((crystal) => ({ y: crystal.y, draw: () => this.drawCrystal(crystal, awaited.has(crystal)) })),
      ...singers.map((one) => ({ y: one.y, draw: () => this.drawSinger(one) })),
    ];
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    const lights: Light[] = [
      ...singers.map(({ x, y, singing }) => ({ x, y: y - 6, r: 58 + singing * 18 })),
      ...crystals.map((one) => ({ x: one.x, y: one.y - 20, r: Math.round(one.isCracked ? 16 : 24 + (awaited.has(one) ? 12 : 0) + one.glow * 34) })),
      ...props.filter(({ def }) => def === decors.cave_shrooms || def === decors.cave_shroom_giant || def === decors.cave_rose).map(({ x, y }) => ({ x, y: y - 14, r: 26 })),
    ];
    this.dark.draw(stage, lights, this.depth);
    this.drawVoices();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, time, stage.height * 0.36);
    if (this.endedAt !== null) stage.text(this.farewell, stage.width / 2, stage.height * 0.34, { size: 36, color: '#ffe873' });
  }

  protected drawWave({ radius, way, notes, from }: Wave): void {
    const { stage } = this.setup;
    const { tier } = this;
    for (const [offset, size, color] of [[-way * 13, 1, from.voice[0]], [-way * 7, 2, from.voice[1]], [0, 3, from.voice[2]]] as const) {
      const r = radius + offset;
      if (r < 8) continue;
      const count = Math.ceil((r * Math.PI * 2) / (size === 3 ? 3 : 7));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const [x, y] = [from.x + Math.cos(angle) * r, from.y + Math.sin(angle) * r * SQUASH];
        if (x > -4 && x < stage.width + 4 && y > 40 && y < stage.height + 4) stage.speck(color, x, y, size);
      }
    }
    // Un anneau se resserre sur le cristal attendu : au contact, c'est l'instant.
    for (const { crystal, isDone } of notes) {
      const left = ((farFrom(from, crystal) - radius) * way) / tier.speed;
      if (isDone || left > 1.1 || left < -LOOSE) continue;
      const ring = 25 + Math.max(0, left) * 34;
      const isNow = Math.abs(left) < SHARP;
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        stage.speck(isNow ? '#ffe873' : this.isDuo ? from.voice[1] : GLOWS[crystal.tint]!, crystal.x + Math.cos(angle) * ring, crystal.y - 20 + Math.sin(angle) * ring, isNow ? 4 : 3);
      }
    }
  }

  protected drawCrystal({ x, y, tint, glow, shake, isCracked }: Crystal, isAwaited: boolean): void {
    const { stage } = this.setup;
    const jolt = shake > 0 ? Math.round(Math.sin(shake * 60) * 2) : 0;
    const isLit = glow > 0.35 || (isAwaited && Math.sin(this.time * 9) > -0.2);
    stage.item(this.decors.echo_crystal, x + jolt, y + 9, { cell: isCracked ? TINTS : tint + (isLit ? TINTS + 1 : 0) });
    if (!isCracked) return;
    // Terne, et fendu.
    for (const [dx, dy] of [[-1, -38], [1, -35], [3, -32], [0, -29], [-2, -26], [1, -23], [3, -20], [1, -17]] as const) stage.speck('#1b1334', x + jolt + dx, y + dy, 2);
  }

  protected drawSinger({ x, y, singing, player }: Singer, isParty = this.endedAt !== null): void {
    const { stage } = this.setup;
    const { time } = this;
    const { species, record: { variant } } = player;
    stage.shadow(x, y - 1, 13);
    stage.creature({ species, variant, x, y: y + 2, z: isParty ? Math.abs(Math.sin(time * 7)) * 8 : singing > 0 ? Math.sin((singing / 0.7) * Math.PI) * 7 : 0, state: isParty || singing > 0 ? 'happy' : 'idle', facing: FACING.down, time });
    if (singing > 0) stage.emote('music', x + 14, y - stage.sizeOf(species, variant).height - 4);
  }
}

/** Distance au chanteur, sur un sol vu d'un peu au-dessus. */
const farFrom = (from: Point, { x, y }: Point): number => Math.hypot(x - from.x, (y - from.y) / SQUASH);
