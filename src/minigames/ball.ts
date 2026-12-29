import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Medal, Point } from '../core/types';
import { Effects } from './effects';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Placement, type Prop } from './stage';

/** Échanges à tenir, et balles en jeu : perdre la dernière met fin à la partie. */
const GOAL = 30;
const BALLS = 3;
/** Écart toléré avec l'instant idéal, en secondes : avant, après, et pour un coup parfait. Il se resserre à chaque cran de difficulté. */
const EARLY = 0.27;
const LATE = 0.24;
const LENIENCY = [1, 0.8, 0.64] as const;
const PERFECT = 0.065;
/** Un doigt touche toujours un rien trop tard : l'instant idéal est décalé d'autant. */
const LAG = 0.015;
/** Distance à laquelle on touche encore la balle. */
const REACH = 46;
/** Après un coup dans le vide, la main se replace. */
const RECOVERY = 0.3;
/** Durée d'une balle qui vient vers nous, puis qui repart, au début d'une série et une fois lancée. */
const COMING = [1.2, 0.76] as const;
const GOING = [0.85, 0.52] as const;
/** Coups renvoyés d'affilée pour atteindre la pleine allure, et part de l'élan gardée après une balle perdue. */
const WARM_UP = 16;
const COOL_DOWN = 0.35;
/** Allure de la balle, par palier de difficulté. */
const HASTE = [1, 1.16, 1.34] as const;
const SERVE_TIME = 0.6;
const LOST_TIME = 1.15;
const PARTY_TIME = 1.6;
/** Hauteur de la balle quand on la touche, et quand il la frappe. */
const CONTACT_HEIGHT = 32;
const TOSS_HEIGHT = 20;
/** Demi-largeur du terrain de notre côté ; le sien, plus loin, paraît plus étroit. */
const SPREAD = 92;
const FAR_SHARE = 0.74;
/** Plus petite et plus grande image de la balle (rayons 5 à 18), et côté d'une case. */
const SIZES = [5, 18] as const;
const CELL = 40;
/** Sur les premières balles, le jeu dit quand toucher. */
const COACHED = 3;
const SWING_TIME = 0.2;
/** À deux, chacun garde sa moitié du terrain, et ils se font des passes : leur durée, et leur fréquence à chaque palier. */
const HALF = 0.56;
const PASS_TIME = 0.5;
const PASS_ODDS = [0.4, 0.55, 0.7] as const;
/** Ils commencent à se passer la balle au bout de tant de renvois. */
const PASS_FROM = 3;

const SPARKS = ['#ffe873', '#fffdf5', '#ffba52'];

interface Shot {
  label: string;
  /** Temps qu'il prend avant de frapper. */
  hold: number;
  /** Multiplie la durée du trajet. */
  pace: number;
  height: number;
  /** Écart de sa course avec la ligne droite. */
  bend: number;
  trail: string | null;
}

const PLAIN: Shot = { label: '', hold: 0, pace: 1, height: 26, bend: 0, trail: null };
const HIGH: Shot = { label: 'Haute !', hold: 0, pace: 1.4, height: 96, bend: 0, trail: null };
const FAST: Shot = { label: 'Rapide !', hold: 0.45, pace: 0.66, height: 6, bend: 0, trail: '#ffba52' };
const CURVED: Shot = { label: 'Tournante !', hold: 0, pace: 1.1, height: 34, bend: 54, trail: '#a5eee0' };
const FEINT: Shot = { label: 'Feinte !', hold: 0.55, pace: 0.86, height: 22, bend: 0, trail: null };

/** `ready` : « Prêt ? » ; `holding` : il a la balle ; `passing` : il la passe à l'autre ; `coming` et `going` : elle vole ; `lost` : elle nous a échappé. */
type Phase = 'ready' | 'holding' | 'passing' | 'coming' | 'going' | 'lost' | 'over';

/** Quelqu'un en face : ses places dans la largeur du terrain, de -1 à 1, d'où il part et où il va. */
interface Partner {
  player: Player;
  size: { width: number; height: number };
  from: number;
  to: number;
  /** Secondes depuis son dernier coup. */
  hop: number;
}

interface Ball extends Point {
  /** Hauteur au-dessus du sol. */
  z: number;
}

/** Échange de balles : il frappe, un cercle se referme là où elle arrive, et l'on touche la balle au bon moment. */
export class BallRally implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private phase: Phase = 'ready';
  private phaseTime = 0;
  private points = 0;
  private balls = BALLS;
  private streak = 0;
  /** Balles renvoyées depuis le début. */
  private returns = 0;
  private shot: Shot = PLAIN;
  private holdTime = SERVE_TIME;
  private flight = COMING[0] as number;
  private bend = 0;
  /** Un seul en face, ou deux inséparables ; et celui qui a la balle, ou vers qui elle va. */
  private readonly partners: Partner[];
  private holder: Partner;
  /** Où arrive la balle de notre côté, et d'où on l'a renvoyée. */
  private target = 0;
  private struckAt = 0;
  private ball: Ball = { x: 0, y: 0, z: 0 };
  private fall = { vx: 0, vy: 0, vz: 0 };
  private spin = 0;
  private hand: Point | null = null;
  /** Où la souris veut la main ; `null` : elle attend d'elle-même au bon endroit. */
  private aim: Point | null = null;
  /** Au doigt, pas de main : c'est le doigt qui touche la balle. */
  private isTouch = matchMedia('(pointer: coarse)').matches;
  private swing = 9;
  private rest = 0;
  private readonly effects: Effects;

  constructor(private readonly setup: MinigameSetup) {
    this.effects = new Effects(setup.stage, { gravity: 240, lift: 30, life: [0.25, 0.5], last: 0.7, above: 20, rise: 26 });
    const players = setup.mate ? [setup.wild, setup.mate] : [setup.wild];
    this.partners = players.map((player, i) => {
      const home = players.length > 1 ? (i === 0 ? -HALF : HALF) : 0;
      return { player, size: setup.stage.sizeOf(player.species, player.record.variant), from: home, to: home, hop: 9 };
    });
    this.holder = this.partners[0]!;
    this.moveBall(0);
  }

  get hint(): string {
    if (this.phase === 'over') return this.balls > 0 ? 'Quel échange !' : 'Terminé !';
    if (this.phase === 'lost') return `Perdue ! Encore ${plural(this.balls, 'balle')}`;
    if (this.phase === 'passing') return 'Une passe ! Regardez qui va tirer';
    return this.returns < COACHED ? 'Touchez-la quand le cercle se referme' : 'Pile au bon moment, ça compte double';
  }

  get score(): string {
    return `Échanges ${Math.min(GOAL, this.points)} / ${GOAL}\n${this.balls > 0 ? plural(this.balls, 'balle') : 'Plus de balle'}`;
  }

  // ── Terrain ────────────────────────────────────────────────────────────────

  private get farY(): number {
    return Math.round(Math.max(88, this.setup.stage.height * 0.35));
  }

  private get nearY(): number {
    return Math.round(this.setup.stage.height * 0.82);
  }

  /** Demi-largeur du terrain à cette profondeur, de 0 (chez lui) à 1 (chez nous). */
  private reachAt(depth: number): number {
    return Math.min(this.setup.stage.width / 2 - 34, SPREAD) * lerp(FAR_SHARE, 1, depth);
  }

  private place(side: number, depth: number): number {
    return this.setup.stage.width / 2 + side * this.reachAt(depth);
  }

  /** Là où la balle se touche, à l'écran. */
  private get contact(): Point {
    return { x: this.place(this.target, 1), y: this.nearY - CONTACT_HEIGHT };
  }

  private xOf({ from, to }: Partner): number {
    if (this.phase !== 'going') return this.place(to, 0);
    const progress = clamp(this.phaseTime / (this.flight * 0.72), 0, 1);
    return this.place(lerp(from, to, progress * (2 - progress)), 0);
  }

  private get isDuo(): boolean {
    return this.partners.length > 1;
  }

  private get other(): Partner {
    return this.partners.find((one) => one !== this.holder) ?? this.holder;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
    this.hand = { ...point };
    this.hit(point);
  }

  move(point: Point, isTouch = false): void {
    this.isTouch = isTouch;
    this.aim = isTouch ? null : point;
  }

  strike(): void {
    this.isTouch = false;
    this.aim = null;
    this.hand = { ...this.contact };
    this.hit(this.contact);
  }

  private hit(point: Point): void {
    if (this.rest > 0 || this.phase === 'ready' || this.phase === 'over') return;
    this.swing = 0;
    if (this.phase !== 'coming') return;
    const { contact } = this;
    const gap = this.phaseTime - this.flight - LAG;
    const isNear = Math.hypot(point.x - contact.x, point.y - contact.y) < REACH;
    if (gap < -EARLY * this.leniency || !isNear) {
      this.rest = RECOVERY;
      this.effects.say(isNear ? 'Trop tôt !' : 'À côté !', '#ffd0c4', 20, point);
      this.setup.play('pickup', 0.7, 0.4);
      return;
    }
    this.sendBack(Math.abs(gap) <= PERFECT);
  }

  // ── Échange ────────────────────────────────────────────────────────────────

  /** De 0 à 1 : l'échange s'emballe à mesure qu'il dure. */
  private get heat(): number {
    return Math.min(1, this.streak / WARM_UP);
  }

  private get leniency(): number {
    return LENIENCY[tierOf(this.setup.difficulty)];
  }

  private get haste(): number {
    return HASTE[tierOf(this.setup.difficulty)];
  }

  private sendBack(isPerfect: boolean): void {
    this.returns++;
    this.streak++;
    this.points += isPerfect ? 2 : 1;
    const { contact } = this;
    this.effects.say(isPerfect ? 'Parfait ! +2' : '+1', isPerfect ? '#ffe873' : '#fffdf5', isPerfect ? 26 : 20, contact);
    this.effects.burst(SPARKS, contact, isPerfect ? 16 : 6, isPerfect ? 130 : 80);
    this.setup.play('drop', isPerfect ? 1.7 : 1.4, 0.8);
    this.setup.play('pickup', 0.9 + Math.min(this.streak, 16) * 0.04, isPerfect ? 0.8 : 0.4);
    this.receive();
    this.struckAt = this.target;
    this.flight = lerp(GOING[0], GOING[1], this.heat) / this.haste;
    this.enter('going');
  }

  /** Vers qui repart la balle, et où il court l'attendre ; à deux, l'un la reçoit et l'autre se replace. */
  private receive(): void {
    for (const one of this.partners) one.from = one.to;
    if (!this.isDuo) {
      this.holder.to = this.elsewhere(this.holder.to, 0.35);
      return;
    }
    this.holder = pick(this.partners)!;
    const side = (one: Partner): number => (one === this.partners[0] ? -1 : 1);
    this.holder.to = side(this.holder) * randomBetween(0.3, 0.95);
    this.other.to = side(this.other) * HALF;
  }

  /** Un autre endroit du terrain, assez loin du précédent pour que l'on ait à bouger. */
  private elsewhere(from: number, gap: number, limit = 1): number {
    const far = Array.from({ length: 12 }, () => randomBetween(-limit, limit)).find((side) => Math.abs(side - from) > gap);
    return far ?? -from;
  }

  /** Il tient la balle, le temps de choisir son coup. */
  private holdBall(isServe = true): void {
    this.shot = isServe ? PLAIN : this.chooseShot();
    this.holdTime = isServe ? SERVE_TIME : this.shot.hold;
    // Une feinte se tait jusqu'au dernier moment ; une balle rapide prévient.
    if (this.shot === FAST) this.announce();
    this.enter('holding');
  }

  /** Il la passe à son inséparable, qui tirera à sa place. */
  private pass(): void {
    this.holder.hop = 0;
    this.holder = this.other;
    this.enter('passing');
    this.setup.play('drop', 1.8, 0.5);
  }

  private chooseShot(): Shot {
    const tier = tierOf(this.setup.difficulty);
    // Facile : les coups se dévoilent un à un ; difficile : tous dès le premier retour.
    const known = [this.returns >= [3, 2, 0][tier]! && HIGH, this.returns >= [6, 4, 0][tier]! && FAST, this.returns >= [11, 3, 0][tier]! && CURVED, this.returns >= [Infinity, 14, 1][tier]! && FEINT].filter((shot): shot is Shot => shot !== false);
    return known.length > 0 && chance([0.4, 0.55, 0.78][tier]!) ? pick(known)! : PLAIN;
  }

  private announce(): void {
    if (this.shot.label) this.effects.say(this.shot.label, '#ffe873', 18, { x: this.xOf(this.holder), y: this.farY - this.holder.size.height - 22 });
  }

  private launch(): void {
    const { shot } = this;
    if (shot !== FAST) this.announce();
    this.flight = (lerp(COMING[0], COMING[1], this.heat) * shot.pace) / this.haste;
    this.target = this.elsewhere(this.target, 0.3, this.returns < COACHED ? 0.55 : 1);
    this.bend = shot.bend * (this.target > 0 ? -1 : 1);
    this.holder.hop = 0;
    this.enter('coming');
    this.setup.play('drop', shot === FAST ? 1.1 : 1.5, 0.7);
  }

  private lose(): void {
    this.balls--;
    this.streak = Math.floor(this.streak * COOL_DOWN);
    this.enter('lost');
    this.fall = { vx: randomBetween(-26, 26), vy: 90, vz: -120 };
    this.effects.say(this.balls > 0 ? 'Oups !' : 'Perdue !', '#ffd0c4', 26, { x: this.ball.x, y: this.ball.y - this.ball.z - 14 });
    this.setup.play('pet', 0.6, 0.6);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  // ── Mouvement ──────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    for (const one of this.partners) one.hop += dt;
    this.swing += dt;
    this.rest = Math.max(0, this.rest - dt);
    this.spin += dt * (this.phase === 'holding' || this.phase === 'ready' ? 0 : this.phase === 'going' ? -7 : this.phase === 'passing' ? (this.holder === this.partners[0] ? -9 : 9) : 5);
    this.effects.update(dt);

    if (this.phase === 'ready' && this.time >= READY_TIME) this.holdBall();
    else if (this.phase === 'holding' && this.phaseTime >= this.holdTime) this.launch();
    else if (this.phase === 'coming' && this.phaseTime > this.flight + LATE * this.leniency + LAG) this.lose();
    else if (this.phase === 'going' && this.phaseTime >= this.flight) {
      if (this.points >= GOAL) this.celebrate();
      else if (this.isDuo && this.returns >= PASS_FROM && chance(PASS_ODDS[tierOf(this.setup.difficulty)])) this.pass();
      else this.holdBall(false);
    } else if (this.phase === 'passing' && this.phaseTime >= PASS_TIME / this.haste) {
      // Au plus difficile, il la rend parfois : on ne sait qu'au dernier moment qui tirera.
      if (this.setup.difficulty >= 4 && chance(0.3)) this.pass();
      else this.holdBall(false);
    } else if (this.phase === 'lost' && this.phaseTime > LOST_TIME) {
      if (this.balls > 0) this.holdBall();
      else this.enter('over');
    } else if (this.phase === 'over' && this.phaseTime > PARTY_TIME) this.finish();
    this.moveBall(dt);
    this.moveHand(dt);
  }

  private moveBall(dt: number): void {
    const { ball, shot } = this;
    const { farY, nearY } = this;
    const depth = this.phaseTime / this.flight;
    if (this.phase === 'coming') {
      const across = Math.min(depth, 1);
      ball.x = lerp(this.place(this.holder.to, 0), this.place(this.target, 1), depth) + this.bend * Math.sin(across * Math.PI);
      ball.y = lerp(farY, nearY, depth);
      ball.z = Math.max(0, lerp(TOSS_HEIGHT, CONTACT_HEIGHT, depth) + 4 * shot.height * depth * (1 - depth));
      if (shot.trail && chance(0.8)) this.effects.add({ color: shot.trail, x: ball.x + randomBetween(-4, 4), y: ball.y - ball.z + randomBetween(-4, 4), vx: 0, vy: 0, life: 0.28 });
    } else if (this.phase === 'going') {
      ball.x = lerp(this.place(this.struckAt, 1), this.place(this.holder.to, 0), depth);
      ball.y = lerp(nearY, farY, depth);
      ball.z = lerp(CONTACT_HEIGHT, TOSS_HEIGHT, depth) + 4 * 34 * depth * (1 - depth);
    } else if (this.phase === 'passing') {
      const across = clamp((this.phaseTime / PASS_TIME) * this.haste, 0, 1);
      ball.x = lerp(this.xOf(this.other), this.xOf(this.holder), across);
      ball.y = farY + 1;
      ball.z = TOSS_HEIGHT + 4 * 26 * across * (1 - across);
    } else if (this.phase === 'lost') {
      const { fall } = this;
      fall.vz -= 520 * dt;
      ball.x += fall.vx * dt;
      ball.y += fall.vy * dt;
      ball.z += fall.vz * dt;
      if (ball.z < 0) {
        if (fall.vz < -60) this.effects.burst(this.setup.scenery.dust, ball, 5, 50);
        ball.z = 0;
        fall.vz *= -0.55;
      }
    } else Object.assign(ball, { x: this.xOf(this.holder), y: farY + 1, z: this.heldHeight });
  }

  /** Il tient la balle au-dessus de sa tête pour servir ou frapper fort, sinon à hauteur de museau. */
  private get heldHeight(): number {
    if (this.holdTime === 0) return TOSS_HEIGHT;
    const lift = this.phase === 'holding' && this.shot === PLAIN ? Math.sin(clamp(this.phaseTime / this.holdTime, 0, 1) * Math.PI) * 16 : 0;
    return this.holder.size.height * 0.8 + lift + this.liftOf(this.holder);
  }

  /** Hauteur de son saut. */
  private liftOf(partner: Partner): number {
    const isHolding = this.phase === 'holding' && partner === this.holder;
    if (isHolding && this.shot === FAST) return Math.sin(clamp(this.phaseTime / this.holdTime, 0, 1) * Math.PI) * 26;
    // Il fait mine de frapper, puis frappe vraiment.
    if (isHolding && this.shot === FEINT) return Math.sin(clamp(this.phaseTime / 0.24, 0, 1) * Math.PI) * 9;
    return partner.hop < 0.24 ? Math.sin((partner.hop / 0.24) * Math.PI) * 9 : 0;
  }

  private moveHand(dt: number): void {
    const { stage } = this.setup;
    const home = this.phase === 'coming' ? this.contact : { x: stage.width / 2, y: this.nearY - CONTACT_HEIGHT };
    const goal = this.aim ?? home;
    const from = this.hand ?? home;
    const speed = this.aim ? 30 : 9;
    this.hand = { x: damp(from.x, goal.x, speed, dt), y: damp(from.y, goal.y, speed, dt) };
  }

  // ── Fin ────────────────────────────────────────────────────────────────────

  private celebrate(): void {
    this.enter('over');
    for (const one of this.partners) this.effects.burst(SPARKS, { x: this.xOf(one), y: this.farY - 20 }, 24 / this.partners.length, 150);
    this.setup.play('evolve', 1, 0.7);
  }

  private finish(): void {
    const name = this.partners.map(({ player }) => player.species.name).join(' et ');
    const lost = BALLS - this.balls;
    // Une balle perdue ne coûte rien ; aller à mi-chemin suffit pour le bronze.
    const medal: Medal | null = lost < BALLS - 1 ? 'gold' : lost < BALLS ? 'silver' : this.points >= GOAL / 2 ? 'bronze' : null;
    const summary = lost < BALLS ? `${GOAL} échanges avec ${name}, ${lost === 0 ? 'sans perdre une seule balle\u00a0!' : `pour ${plural(lost, 'balle')} perdue${lost > 1 ? 's' : ''}.`}` : `Vous avez tenu ${plural(this.points, 'échange')} sur ${GOAL}.`;
    this.outcome = { medal, summary };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { farY, nearY, ball } = this;
    const net = Math.round(lerp(farY, nearY, 0.46));
    this.drawField(farY, nearY, net + 6);
    for (const one of this.partners) this.drawPartner(one);
    const isInPlay = this.phase !== 'over' || this.balls === 0;
    if (isInPlay) stage.shadow(ball.x, ball.y, 4 + this.depthOf(ball) * 6);
    if (isInPlay && ball.y < net) this.drawBall();
    stage.item(decorOf(this.setup.content, 'play_net'), stage.width / 2, net + 6);
    if (this.phase === 'coming') this.drawRing();
    this.drawHand();
    if (isInPlay && ball.y >= net) this.drawBall();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    if (this.phase === 'coming' && this.returns < COACHED && this.balls === BALLS && Math.abs(this.phaseTime - this.flight) < 0.12) stage.text('Touchez !', this.contact.x, this.contact.y - 34, { size: 26, color: '#ffe873' });
    drawSignal(stage, this.time, net + 34);
    if (this.phase === 'over') stage.text(this.balls > 0 ? 'Gagné !' : 'Terminé !', stage.width / 2, net + 40, { size: 40, color: '#ffe873' });
  }

  private depthOf({ y }: Ball): number {
    return clamp((y - this.farY) / (this.nearY - this.farY), 0, 1.4);
  }

  /** Une pelouse tracée à la craie au milieu des arbres. */
  private drawField(farY: number, nearY: number, net: number): void {
    const { stage, content } = this.setup;
    const { width } = stage;
    const [pine, tree, bush, flowers, log] = ['pine', 'tree', 'bush', 'mushrooms', 'log'].map((id) => decorOf(content, id));
    stage.ground();
    const back: Prop[] = [];
    for (let y = ((farY - 40) % 26) - 26; y <= farY - 40; y += 26) for (let i = -1; i * 46 < width + 46; i++) back.push({ def: pine, x: i * 46 + ((i * 29 + y * 7) % 17) + (Math.round(y / 26) % 2) * 23, y: y + ((i * 13) % 7) });
    for (let i = 0; i * 34 < width + 34; i++) back.push({ def: bush, x: i * 34 + ((i * 17) % 9), y: farY - 30 + ((i * 5) % 6), cell: (i * 5) % 8 });
    this.drawChalk(farY - 8, nearY + 12);
    // De chaque côté, sur les écrans larges, le bois continue.
    const edge = SPREAD + 44;
    const sides: Prop[] = [];
    for (const side of [-1, 1]) for (let i = 0; edge + i * 58 < width / 2 + 40; i++) {
      sides.push(
        { def: i % 2 === 0 ? tree : pine, x: width / 2 + side * (edge + 22 + i * 58), y: farY + 22 + ((i * 31) % 40) },
        { def: i % 2 === 0 ? bush : log, x: width / 2 + side * (edge + i * 62), y: farY + 66 + ((i * 23) % 30), cell: i % 2 === 0 ? (i + side + 4) % 8 : 0 },
        { def: i % 2 === 0 ? flowers : tree, x: width / 2 + side * (edge + 34 + i * 60), y: nearY - 6 + ((i * 19) % 26) },
      );
    }
    const props = [...back, ...sides.sort((a, b) => a.y - b.y)];
    stage.cast([...props, { def: decorOf(content, 'play_net'), x: width / 2, y: net }]);
    for (const { def, x, y, cell } of props) stage.item(def, x, y, { cell });
  }

  private drawChalk(top: number, bottom: number): void {
    const { stage } = this.setup;
    const middle = stage.width / 2;
    const half = (y: number): number => Math.min(middle - 6, SPREAD + 16) * lerp(FAR_SHARE + 0.04, 1, (y - top) / (bottom - top));
    const chalk = 'rgb(255 253 245 / 62%)';
    for (const y of [top, bottom]) stage.fill(chalk, { x: Math.round(middle - half(y)), y, width: Math.round(half(y) * 2), height: 2 });
    for (let y = top + 2; y < bottom; y++) for (const side of [-1, 1]) if ((y * 7) % 23 > 1) stage.fill(chalk, { x: Math.round(middle + side * half(y)) - 1, y, width: 2, height: 1 });
  }

  private drawPartner(partner: Partner): void {
    const { stage } = this.setup;
    const { player, size, from, to } = partner;
    const { record, species } = player;
    const { farY } = this;
    const x = this.xOf(partner);
    const lift = this.liftOf(partner);
    const isRunning = this.phase === 'going' && this.phaseTime < this.flight * 0.72 && Math.abs(to - from) > 0.1;
    const isHappy = this.phase === 'over' && this.balls > 0;
    // Pendant une passe, ils se regardent.
    const isFacing = isRunning || this.phase === 'passing';
    const isRightward = isRunning ? to > from : partner === this.partners[0];
    const facing = isFacing ? (isRightward ? FACING.right : FACING.left) : FACING.down;
    stage.shadow(x, farY, Math.max(8, size.width * 0.42 - lift * 0.12));
    stage.creature({ species, variant: record.variant, x, y: farY, z: lift, state: isRunning ? 'walk' : isHappy ? 'happy' : 'idle', facing, time: this.time * (isRunning ? 2.4 : 1) });
    if (this.phase === 'holding' && this.shot === FAST && partner === this.holder) stage.emote('surprise', x + size.width / 2 + 6, farY - size.height - lift + 6);
    if (this.phase === 'over' && this.balls > 0) stage.emote('heart', x, farY - size.height - 14 - lift);
  }

  private drawBall(): void {
    const { ball } = this;
    const radius = clamp(lerp(SIZES[0] + 1, 14, this.depthOf(ball)) + Math.max(0, ball.z - 40) * 0.03, ...SIZES);
    const placement: Placement = { angle: this.spin, pivot: 0.5 };
    this.setup.stage.item(decorOf(this.setup.content, 'play_ball'), ball.x, ball.y - ball.z + CELL / 2, { ...placement, cell: Math.round(radius) - SIZES[0] });
  }

  /** Le cercle qui se referme ; il devient doré quand il est temps de toucher. */
  private drawRing(): void {
    const { x, y } = this.contact;
    const left = this.flight + LAG - this.phaseTime;
    const isTime = left < EARLY * this.leniency && left > -LATE * this.leniency;
    this.circle(x, y, 18, isTime ? '#ffe873' : '#fffdf5', 2);
    if (left > 0) this.circle(x, y, 18 + left * 62, isTime ? '#ffe873' : '#fffdf5', 3);
  }

  private circle(x: number, y: number, radius: number, color: string, size: number): void {
    const { stage } = this.setup;
    const count = Math.ceil((radius * Math.PI * 2) / 2.2);
    const dots = Array.from({ length: count }, (_, i): Point => ({ x: Math.round(x + Math.cos((i / count) * Math.PI * 2) * radius), y: Math.round(y + Math.sin((i / count) * Math.PI * 2) * radius) }));
    for (const dot of dots) stage.speck('#3b2742', dot.x, dot.y, size + 2);
    for (const dot of dots) stage.speck(color, dot.x, dot.y, size);
  }

  /** Votre main : elle attend juste sous la balle, et monte d'un coup quand on touche. */
  private drawHand(): void {
    if (!this.hand || this.isTouch) return;
    const { stage, content } = this.setup;
    const swing = this.swing < SWING_TIME ? Math.sin((this.swing / SWING_TIME) * Math.PI) : 0;
    const lean = clamp((this.hand.x - stage.width / 2) / 260, -0.35, 0.35);
    stage.item(decorOf(content, 'play_hand'), this.hand.x, this.hand.y + 50 - swing * 26, { angle: lean - swing * 0.12, pivot: 0, scale: 1 });
  }
}
