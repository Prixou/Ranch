import { chance, clamp, damp, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { ash, ASH, drawEmbers, paintVolcano } from './lavaScene';
import { decorOf, drawSignal, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

/** Manière de chaque adversaire : le premier est franc, le deuxième charge, le troisième frappe deux fois de suite. */
const MANNERS = [{ charges: 0.4, doubles: 0, says: 'pousse tout droit' }, { charges: 1.7, doubles: 0.12, says: 'adore charger' }, { charges: 0.8, doubles: 0.5, says: 'pousse deux fois de suite' }] as const;
/** Durée du second anneau d'une double poussée, et coups parfaits de suite pour un grand coup de tête. */
const [SECOND, CHAIN] = [0.62, 3];
/** Par palier : poussée des trois adversaires, durée d'un anneau, part de feintes, et part de charges. */
const TIERS = [
  { push: [0.05, 0.065, 0.08], beat: 1.15, feints: 0, charges: 0.18 },
  { push: [0.065, 0.085, 0.105], beat: 1.05, feints: 0.22, charges: 0.24 },
  { push: [0.07, 0.09, 0.112], beat: 0.92, feints: 0.32, charges: 0.28 },
] as const;
const MEDAL_AT: Scale = [['gold', 3], ['silver', 2], ['bronze', 1]];
const PARTY_TIME = 2.6;
/** Écart permis autour du bon moment, et chemin gagné. */
const [SHARP, LOOSE] = [0.11, 0.25];
const [STRONG, SOFT, BRACED, SHOVED] = [0.19, 0.11, 0.14, 0.24];
const ROUND = 26;
const TIRED = 2;
const [FAR, NEAR] = [66, 23];
const [ENTER, LEAVE] = [1.3, 1.7];
const DECORS = ['volc_brazier', 'volc_gate', 'volc_organ', 'volc_organ_small', 'volc_rock_big', 'volc_rock_small', 'volc_idol', 'volc_vent', 'volc_lamp', 'volc_blaze', 'volc_tree', 'volc_obsidian', 'floor_flame'] as const;
type DecorId = (typeof DECORS)[number];

/** Un anneau qui se referme : on pousse quand il touche le point de contact. */
interface Beat {
  age: number;
  kind: 'push' | 'charge';
  /** Il hésite en route, puis repart. */
  isFeint: boolean;
  /** Un second anneau suit aussitôt, ou c'est lui. */
  isDouble: boolean;
  isSecond: boolean;
  isDone: boolean;
}

/** Tête contre tête dans le cercle : une poussée au bon moment vaut mieux que dix à côté. */
export class HeadPush implements Minigame {
  outcome: Outcome | null = null;
  readonly sight = { width: 230, height: 330 };
  private time = 0;
  /** De −1, il sort du cercle, à 1, c'est l'autre. */
  private lead = 0;
  private shown = 0;
  private breath = 1;
  private tired = 0;
  private round = 0;
  private wins = 0;
  private phase: 'enter' | 'fight' | 'leave' = 'enter';
  private age = 0;
  private hasWon = false;
  private beat: Beat | null = null;
  private rest = 0.4;
  private isHeld = false;
  private jolt = 0;
  private flash = 0;
  private sharp = 0;
  private chain = 0;
  private endedAt: number | null = null;
  private size = '';
  private centre: Point = { x: 0, y: 0 };
  private span = 80;
  private ground: HTMLCanvasElement | null = null;
  private props: Prop[] = [];
  private readonly rivals: (SpeciesDef | undefined)[];
  private readonly crowd: (SpeciesDef | undefined)[];
  private readonly tier: (typeof TIERS)[number];
  private readonly effects: Effects;
  private readonly decors: Record<DecorId, ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = TIERS[tierOf(difficulty)];
    this.effects = new Effects(stage, { gravity: 260, lift: 40, life: [0.3, 0.8], last: 1, above: 44, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as HeadPush['decors'];
    const cast = MINIGAME_INFO.arm.cast!.map((id) => content.species.get(id));
    this.rivals = cast.slice(0, 3);
    this.crowd = cast.slice(3);
    this.lay();
  }

  get hint(): string {
    if (this.endedAt !== null) return this.wins === 3 ? 'Imbattable !' : 'Beau combat !';
    if (this.phase === 'enter') return `${this.rivals[this.round]?.name ?? 'Un costaud'} ${MANNERS[this.round]!.says} !`;
    if (this.phase === 'leave') return this.hasWon ? 'Hors du cercle !' : 'Poussé dehors… au suivant !';
    if (this.tired > 0) return 'À bout de souffle ! Tapotez vite pour récupérer';
    if (this.beat?.kind === 'charge') return 'Il charge : restez appuyé !';
    if (this.beat?.isDouble) return 'Deux anneaux de suite : appuyez deux fois !';
    if (this.chain > 0) return this.chain === CHAIN - 1 ? 'Encore un parfait : le grand coup de tête !' : 'Parfait ! Trois de suite font un grand coup de tête';
    return 'Appuyez quand l’anneau touche les têtes';
  }

  get award(): Medal | null {
    return judge(MEDAL_AT, this.wins).medal;
  }

  get score(): string {
    const { goal } = judge(MEDAL_AT, this.wins);
    return `${plural(this.wins, 'victoire')} · ${Math.min(3, this.round + 1)}/3\n${goal ? goal.replace(/points? /, '') : 'Médaille d’or !'}`;
  }

  // ── L'arène ────────────────────────────────────────────────────────────────

  private lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    this.ground = null;
    this.centre = { x: Math.round(width / 2), y: Math.round(height > 420 ? height * 0.56 : height * 0.62) };
    this.span = Math.min(92, width / 2 - 46);
    const { decors, centre: { x, y }, span } = this;
    const prop = (id: DecorId, px: number, py: number): Prop => ({ def: decors[id], x: Math.round(px), y: Math.round(py) });
    const [rx, ry] = [span + 34, (span + 34) * 0.62];
    const list = [prop('volc_brazier', x - rx * 0.86, y - ry * 0.98), prop('volc_brazier', x + rx * 0.86, y - ry * 0.98), prop('volc_gate', x, y - ry - 26), prop('volc_lamp', x - rx * 0.86, y + ry + 14), prop('volc_lamp', x + rx * 0.86, y + ry + 14)];
    if (width > 400) list.push(prop('volc_organ', x - rx - 76, y - ry * 0.6), prop('volc_organ_small', x + rx + 52, y - ry - 6), prop('volc_idol', x + rx + 96, y - ry * 0.3), prop('volc_rock_big', x - rx - 58, y + ry + 26), prop('volc_tree', x + rx + 70, y + ry + 22), prop('volc_blaze', x - rx - 24, y + ry * 0.6), prop('volc_blaze', x + rx + 40, y + ry * 0.62), prop('volc_vent', x - rx - 108, y + ry * 0.5), prop('volc_obsidian', x + rx + 118, y + ry * 0.7), prop('volc_organ_small', x - rx - 128, y - ry * 0.2));
    else list.push(prop('volc_organ_small', 20, y - ry - 44), prop('volc_organ_small', width - 18, y - ry - 50), prop('volc_rock_big', 24, y + ry + 74), prop('volc_blaze', width - 30, y + ry + 60), prop('volc_rock_small', width * 0.55, y + ry + 84));
    this.props = list.sort((a, b) => a.y - b.y);
  }

  private land(x: number, y: number): number {
    const { centre, span } = this;
    const { width, height } = this.setup.stage;
    // Un plateau, entouré par la lave aux coins de l'écran.
    const wide = Math.min(width * 0.62, span + 190);
    const tall = height > 420 ? height * 0.36 : height * 0.5;
    const [u, v] = [Math.abs(x - centre.x) / wide, Math.abs(y - centre.y) / tall];
    return (1 - (u ** 3 + v ** 3) ** (1 / 3)) * Math.min(wide, tall) - (height > 420 ? 0 : -8);
  }

  private paint(): HTMLCanvasElement {
    const { stage } = this.setup;
    const { centre, span } = this;
    const [rx, ry] = [span + 26, (span + 26) * 0.62];
    return paintVolcano({
      width: Math.ceil(stage.width) + 1,
      height: Math.ceil(stage.height) + 1,
      land: (x, y) => this.land(x, y),
      marks: (x, y) => {
        // Le cercle : une corde tressée, une terre claire et ratissée, un trait au milieu.
        const [dx, dy] = [x - centre.x, y - centre.y];
        const far = Math.hypot(dx / rx, dy / ry);
        if (far > 1.12) return null;
        const px = (far - 1) * ry;
        if (px > 4) return px < 7 ? ASH[0]! : null;
        const turn = Math.atan2(dy / ry, dx / rx);
        if (px > -2.6) {
          const strand = ((((turn * rx) / 7 + px * 0.22) % 1) + 1) % 1;
          return px > 2.6 ? [92, 52, 40] : strand < 0.18 ? [140, 86, 50] : px < 0 ? [250, 226, 160] : [222, 176, 104];
        }
        if (px > -4.4) return [120, 88, 78];
        if (Math.abs(dx) < 1.2 && Math.abs(dy) < 16) return [246, 232, 214];
        const base = ash(x + 900, y + 300);
        const ripple = Math.abs(((far * 9 + Math.sin(turn * 3) * 0.12) % 1) - 0.5) < 0.09 ? -14 : 0;
        return [clamp(base[0] * 0.55 + 118 + ripple, 0, 255), clamp(base[1] * 0.55 + 92 + ripple, 0, 255), clamp(base[2] * 0.55 + 76 + ripple, 0, 255)];
      },
    });
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(): void {
    this.isHeld = true;
    if (this.phase !== 'fight' || this.time < READY_TIME) return;
    if (this.tired > 0) {
      this.tired = Math.max(0, this.tired - 0.22);
      this.jolt = 0.12;
      if (this.tired === 0) this.breath = 0.6;
      return this.setup.play('pet', 1.2, 0.3);
    }
    const { beat } = this;
    if (beat?.kind === 'charge' && !beat.isDone) return;
    const late = beat && !beat.isDone ? beat.age - this.lengthOf(beat) : -9;
    if (beat && Math.abs(late) < LOOSE) {
      beat.isDone = true;
      const isSharp = Math.abs(late) < SHARP;
      this.chain = isSharp ? this.chain + 1 : 0;
      const isGreat = this.chain >= CHAIN;
      if (isGreat) this.chain = 0;
      this.lead += (isSharp ? STRONG : SOFT) * (isGreat ? 1.9 : beat.isDouble || beat.isSecond ? 0.72 : 1);
      this.breath = Math.min(1, this.breath + (isSharp ? 0.12 : 0.04));
      if (isSharp) this.sharp++;
      this.jolt = 0.25;
      this.flash = 0.25;
      this.effects.say(isGreat ? 'Coup de tête !' : isSharp ? 'Hisse !' : 'Bien', isGreat ? '#ff9a5c' : isSharp ? '#ffe873' : '#fffdf5', isGreat ? 36 : isSharp ? 30 : 22, this.contact);
      this.effects.burst(isSharp ? ['#ffe873', '#ffffff', '#ff9a2e'] : ['#ffffff', '#d8c8bd'], this.contact, isSharp ? 20 : 10, 170);
      return this.setup.play('pickup', isSharp ? 1.2 : 0.9, 0.8);
    }
    // À côté du rythme, il s'essouffle ; et un anneau ne laisse qu'un essai.
    if (beat && !beat.isDone && late > -0.75) beat.isDone = true;
    this.chain = 0;
    this.breath -= 0.2;
    this.jolt = 0.1;
    this.setup.play('pet', 0.8, 0.4);
    if (this.breath > 0) return;
    this.breath = 0;
    this.tired = TIRED;
    this.beat = null;
    this.effects.say('Essoufflé !', '#ffd0c4', 24, this.contact);
  }
  release(): void {
    this.isHeld = false;
  }

  private get contact(): Point {
    return { x: this.centre.x + this.shown * this.span, y: this.centre.y - 14 };
  }

  /** Durée d'un anneau, hésitation comprise ; tout s'accélère un peu d'un adversaire à l'autre. */
  private lengthOf({ isFeint, kind, isSecond }: Beat): number {
    if (isSecond) return SECOND;
    return this.tier.beat * (1 - this.round * 0.06) * (kind === 'charge' ? 1.15 : 1) + (isFeint ? 0.5 : 0);
  }
  /** Chemin parcouru par l'anneau, de 0 à 1. */
  private closing(beat: Beat): number {
    const plain = this.lengthOf(beat) - (beat.isFeint ? 0.5 : 0);
    if (!beat.isFeint) return beat.age / plain;
    const stop = plain * 0.55;
    return (beat.age < stop ? beat.age : Math.max(stop, beat.age - 0.5)) / plain;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    this.jolt = Math.max(0, this.jolt - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.shown = damp(this.shown, clamp(this.lead, -1.02, 1.02), 9, dt);
    if (this.time < READY_TIME) return;
    this.age += dt;
    if (this.endedAt !== null) {
      if (this.wins > 0 && chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    if (this.phase === 'enter') {
      if (this.age > ENTER) this.begin('fight');
    } else if (this.phase === 'fight') this.fight(dt);
    else if (this.age > LEAVE) this.next();
  }

  private begin(phase: HeadPush['phase']): void {
    this.phase = phase;
    this.age = 0;
    if (phase === 'fight') [this.beat, this.rest] = [null, 0.35];
  }

  private fight(dt: number): void {
    const { tier } = this;
    this.tired = Math.max(0, this.tired - dt);
    if (this.tired === 0) this.breath = Math.min(1, Math.max(this.breath, 0.35) + dt * 0.13);
    this.lead -= tier.push[this.round]! * (this.tired > 0 ? 2 : 1) * dt;
    if (chance(dt * 9)) for (const side of [-1, 1]) this.effects.add({ color: side > 0 ? '#c4b5a9' : '#92807d', x: this.contact.x + side * 24, y: this.centre.y, vx: side * randomBetween(10, 40), vy: -randomBetween(20, 50), life: 0.4 });
    if (this.beat) this.advance(this.beat, dt);
    else if (this.tired === 0 && (this.rest -= dt) <= 0) {
      const manner = MANNERS[this.round]!;
      const isCharge = this.age > 2.5 && chance(tier.charges * manner.charges);
      const isDouble = !isCharge && chance(manner.doubles);
      this.beat = { age: 0, kind: isCharge ? 'charge' : 'push', isFeint: !isCharge && !isDouble && chance(tier.feints), isDouble, isSecond: false, isDone: false };
      if (isCharge) this.setup.play('thunder', 1.8, 0.3);
    }
    if (this.age > ROUND) this.lead = this.lead >= 0 ? 1 : -1;
    if (Math.abs(this.lead) < 1) return;
    this.hasWon = this.lead > 0;
    this.lead = Math.sign(this.lead);
    if (this.hasWon) this.wins++;
    this.beat = null;
    this.chain = 0;
    this.tired = 0;
    this.effects.burst(['#c4b5a9', '#92807d', '#ffffff'], { x: this.centre.x + this.lead * this.span, y: this.centre.y }, 30, 190);
    this.effects.say(this.hasWon ? 'Sorti !' : 'Aïe !', this.hasWon ? '#ffe873' : '#ffd0c4', 34, this.contact);
    this.setup.play(this.hasWon ? 'hatch' : 'drop', this.hasWon ? 1 : 0.6, 0.9);
    this.begin('leave');
  }

  private advance(beat: Beat, dt: number): void {
    beat.age += dt;
    const late = beat.age - this.lengthOf(beat);
    if (beat.kind === 'charge' && !beat.isDone && late >= 0) {
      beat.isDone = true;
      this.jolt = 0.3;
      this.lead += this.isHeld ? BRACED : -SHOVED;
      if (this.isHeld) this.breath = Math.min(1, this.breath + 0.25);
      this.effects.say(this.isHeld ? 'Il a tenu bon !' : 'Bousculé !', this.isHeld ? '#ffe873' : '#ffd0c4', 26, this.contact);
      this.effects.burst(['#ffffff', '#fba23c', '#c4b5a9'], this.contact, 24, 190);
      this.setup.play('drop', this.isHeld ? 1.2 : 0.7, 0.9);
    }
    if (late < (beat.isDone ? 0 : LOOSE)) return;
    if (!beat.isDone) this.chain = 0;
    if (beat.isDouble) {
      this.beat = { age: Math.max(0, late), kind: 'push', isFeint: false, isDouble: false, isSecond: true, isDone: false };
      return;
    }
    this.beat = null;
    this.rest = randomBetween(0.12, 0.42);
  }

  private next(): void {
    this.round++;
    this.breath = 1;
    if (this.round < 3) {
      this.lead = this.shown = 0;
      return this.begin('enter');
    }
    this.endedAt = this.time;
    this.setup.play(this.wins > 0 ? 'fanfare' : 'pet', 1, 0.8);
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, goal } = judge(MEDAL_AT, this.wins);
    this.outcome = { medal, berries: this.wins * 2, summary: `${nickname} a sorti ${plural(this.wins, 'adversaire')} du cercle, avec ${plural(this.sharp, 'poussée parfaite', 'poussées parfaites')}.${goal && this.wins < 3 ? ` Encore une victoire pour ${goal.split(' pour ')[1]}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { time, props, centre, decors } = this;
    this.ground ??= this.paint();
    const { ground } = this;
    stage.still(`arm ${this.size}`, (still) => {
      still.slice(ground, { x: 0, y: 0, width: ground.width, height: ground.height }, 0, 0);
      still.cast(props);
    });
    drawEmbers(stage, time, (x, y) => this.land(x, y) < -18, 16);
    const things: { y: number; draw: () => void }[] = [
      ...props.map(({ def, x, y }) => ({ y, draw: () => void stage.item(def, x, y, { cell: def === decors.volc_brazier || def === decors.volc_vent ? Math.floor(time * 8) % 6 : 0 }) })),
      ...this.crowd.map((species, i) => this.watcher(species, i)),
      { y: centre.y, draw: () => this.drawPair() },
    ];
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    if (this.beat) this.drawBeat(this.beat);
    this.drawBreath();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, time, stage.height * 0.36);
    if (this.endedAt !== null) stage.text(this.wins === 3 ? 'Champion !' : 'Terminé !', stage.width / 2, stage.height * 0.34, { size: 36, color: '#ffe873' });
  }

  /** Le public, assis autour du cercle, sursaute à chaque belle poussée. */
  private watcher(species: SpeciesDef | undefined, i: number): { y: number; draw: () => void } {
    const { stage } = this.setup;
    const { centre, span, time } = this;
    const angle = [-2.7, -1.98, -1.16, -0.44, 0.38, 2.76][i]!;
    const [x, y] = [centre.x + Math.cos(angle) * (span + 44), centre.y + Math.sin(angle) * (span + 44) * 0.7];
    const isGlad = this.flash > 0 || this.phase === 'leave' || this.endedAt !== null;
    return {
      y,
      draw: () => {
        if (!species || x < 12 || x > stage.width - 12) return;
        stage.shadow(x, y - 1, 10);
        stage.creature({ species, variant: false, x, y, z: isGlad ? Math.abs(Math.sin(time * 9 + i)) * 7 : 0, state: isGlad ? 'happy' : 'idle', facing: (Math.round(Math.atan2(centre.x - x, centre.y - y) / (Math.PI / 4)) + 8) % 8, time: time + i * 0.7 });
      },
    };
  }

  private drawPair(): void {
    const { stage, wild } = this.setup;
    const { centre, span, shown, phase, age, time, tired, hasWon } = this;
    const rival = this.rivals[Math.min(2, this.round)];
    const { species, record: { variant } } = wild;
    const x = centre.x + shown * span;
    const { y } = centre;
    // De profil, les deux museaux se touchent.
    const half = stage.sizeOf(species).length / 2 - 2;
    const other = rival ? stage.sizeOf(rival).length / 2 - 2 : 14;
    const shake = phase === 'fight' ? Math.round(Math.sin(time * 38)) : 0;
    const thrust = this.jolt > 0 ? Math.round(Math.sin((this.jolt / 0.25) * Math.PI) * 4) : 0;
    const isParty = this.endedAt !== null;
    // Le perdant roule hors du cercle ; le suivant arrive par la droite.
    const fly = phase === 'leave' ? Math.min(1, age / 0.9) : 0;
    const enter = phase === 'enter' ? 1 - clamp(age / (ENTER - 0.25), 0, 1) : 0;
    const mine = { x: x - half + thrust - (phase === 'leave' && !hasWon ? fly * 46 : 0) - enter * 16, z: phase === 'leave' && !hasWon ? Math.sin(fly * Math.PI) * 26 : isParty || (phase === 'leave' && hasWon) ? Math.abs(Math.sin(time * 8)) * 9 : 0 };
    const theirs = { x: x + other + shake + (phase === 'leave' && hasWon ? fly * 52 : 0) + enter * (stage.width / 2 + 30), z: phase === 'leave' && hasWon ? Math.sin(fly * Math.PI) * 30 : 0 };
    stage.shadow(mine.x, y - 1, 13);
    if (rival && !isParty) {
      const isCharging = this.beat?.kind === 'charge' && !this.beat.isDone;
      stage.shadow(theirs.x, y - 1, 13);
      stage.creature({ species: rival, variant: false, x: theirs.x, y, z: theirs.z, state: phase === 'fight' || phase === 'enter' ? 'walk' : 'idle', facing: FACING.left, time: time * (isCharging ? 3 : 1.3), angle: phase === 'leave' && hasWon ? fly * Math.PI * 2 : phase === 'fight' ? -0.08 : 0 });
      if (isCharging) stage.emote('surprise', theirs.x, y - stage.sizeOf(rival).height - 4);
    }
    stage.creature({ species, variant, x: mine.x + (phase === 'fight' ? -shake : 0), y, z: mine.z, state: isParty || (phase === 'leave' && hasWon) ? 'happy' : tired > 0 ? 'idle' : 'walk', facing: isParty ? FACING.down : FACING.right, time: time * 1.3, angle: phase === 'leave' && !hasWon ? -fly * Math.PI * 2 : phase === 'fight' ? 0.08 : 0 });
    // Des gouttes quand il souffle.
    if (tired > 0) for (let i = 0; i < 3; i++) stage.speck('#8fd4ff', mine.x - 10 - ((time * 26 + i * 7) % 18), y - 26 - ((time * 20 + i * 9) % 14), 3);
  }

  private drawBeat(beat: Beat): void {
    const { stage } = this.setup;
    const { contact } = this;
    const isCharge = beat.kind === 'charge';
    const late = beat.age - this.lengthOf(beat);
    const isNow = !isCharge && Math.abs(late) < SHARP;
    const color = isCharge ? '#ff5a3c' : isNow ? '#ffe873' : '#ffffff';
    if (beat.isDone) return;
    const r = Math.max(NEAR - 4, FAR + (NEAR - FAR) * this.closing(beat));
    // La cible, fixe, et l'anneau qui vient s'y poser.
    for (const [radius, paint, size, count] of [[NEAR, '#3a1c24', 5, 34], [NEAR, isCharge ? '#ffb0a0' : '#ffe873', 3, 34], [r, '#3a1c24', 6, 60], [r, color, 4, 60]] as const) for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      stage.speck(paint, contact.x + Math.cos(angle) * radius, contact.y + Math.sin(angle) * radius, size);
    }
    if (isCharge) stage.text(this.isHeld ? 'Tenez !' : 'Restez appuyé !', stage.width / 2, this.centre.y + 38, { size: 24, color: this.isHeld ? '#ffe873' : '#ffb0a0' });
  }

  /** Son souffle, sous le cercle, et le chemin qui reste. */
  private drawBreath(): void {
    const { stage } = this.setup;
    if (this.phase !== 'fight') return;
    const [wide, x, y] = [96, Math.round(stage.width / 2 - 48), Math.round(Math.min(this.centre.y + (this.span + 26) * 0.62 + 24, stage.height - 30))];
    stage.fill('#2a161c', { x: x - 3, y: y - 3, width: wide + 6, height: 12 });
    stage.fill('#5a3a40', { x: x - 1, y: y - 1, width: wide + 2, height: 8 });
    const isLow = this.tired > 0 || this.breath < 0.35;
    const full = this.tired > 0 ? 1 - this.tired / TIRED : this.breath;
    stage.fill(isLow ? '#ff7a5c' : '#7fd8f0', { x, y, width: Math.round(wide * full), height: 6 });
    stage.fill('rgb(255 255 255 / 55%)', { x, y, width: Math.round(wide * full), height: 2 });
    stage.text('Souffle', stage.width / 2, y + 18, { size: 16 });
  }
}
