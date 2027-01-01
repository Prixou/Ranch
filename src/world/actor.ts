import type { AnimState, CreatureRecord, Direction, MinigameId, Point, SpeciesDef } from '../core/types';
import { steer } from '../assets/directions';
import { WINGSPREAD } from '../data/species';
import type { Leisure } from '../ai/leisure';
import type { StateId } from '../ai/states';
import type { Body } from './physics';
import type { Filling } from './things';
import type { Visit } from './visitors';

/** Raideur et amortissement du ressort d'écrasement (effet « gelée » à l'atterrissage). */
const SQUASH_STIFFNESS = 260;
const SQUASH_DAMPING = 15;
const TILT_STIFFNESS = 90;
const TILT_DAMPING = 7;
/** Toutes les demi-secondes, une créature qui n'a presque pas avancé malgré ses efforts se met à se faufiler. */
const PROGRESS_WINDOW = 0.5;
const EXPECTED_PROGRESS = 0.3;
const SQUEEZE_DURATION = 0.8;
/** Au-delà de cette vitesse au sol, une chute est un vrai bond et non plus une simple dépose. */
const LEAP_SPEED = 12;

/** Mémoire de la machine à états d'une créature. */
export interface Mind {
  state: StateId;
  /** Secondes passées dans l'état courant. */
  time: number;
  /** Durée prévue de l'état, quand elle a un sens. */
  duration: number;
  /** Compte à rebours libre, à l'usage de l'état courant. */
  timer: number;
  path: Point[];
  /** Plus petite distance atteinte vers l'étape en cours, pour détecter un blocage. */
  closest: number;
  stuckFor: number;
  /** Objet ou créature visé(e). */
  targetId: string | null;
  /** Point de chute (dépose), ou position du curseur (créature portée). */
  slot: Point | null;
  /** Installée pour l'état courant : seul un écart net la remet en marche. */
  isSettled: boolean;
  /** Ce qu'une scène lui fait faire, en quelques mots. */
  errand: string | null;
  socialCooldown: number;
  playCooldown: number;
  leisureCooldown: number;
}

/** Créature présente dans l'enclos : ses données sauvegardées plus tout ce qui est éphémère. */
export class Actor implements Body {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  soaring = false;
  /** Renseigné tant que la créature est un visiteur sauvage. */
  visit: Visit | null = null;
  /** En pension pour la journée : quelqu'un reviendra le chercher ce soir. */
  isGuest = false;
  /** Déjà adopté, il repasse nous voir : avec qui, au milieu d'une phrase. */
  family: string | null = null;
  /** Attraction dont elle a envie, ou qu'elle tient : un point d'exclamation la signale. */
  wish: MinigameId | null = null;
  /** Décoration dont elle profite, ou vers laquelle elle se dirige. */
  leisure: Leisure | null = null;
  /** Hauteur à laquelle elle est installée sur une décoration ; `null` = au sol. */
  perch: number | null = null;
  /** Il entre dans une maison, ou il en sort ; absent : comme tout le monde, il ne s'efface qu'au loin sur le chemin. */
  opacity: number | undefined = undefined;
  /** De combien il s'enfonce dans l'objet où il joue, et dans quoi. */
  dip: { depth: number; into: Filling } | null = null;
  /** Il penche avec ce qui le porte, en radians. */
  lean = 0;
  /** On le suit des yeux : ce qui passe devant lui devient translucide. */
  isSought = false;
  /** Éclat blanc qui recouvre la créature, de 0 à 1 ; il s'éteint de lui-même. */
  glow = 0;
  /** Vitesse demandée par le comportement, remise à zéro à chaque pas. */
  wantX = 0;
  wantY = 0;
  /** Quelqu'un le serre de trop près : de combien il s'écarte, en pixels par seconde. */
  yieldX = 0;
  yieldY = 0;
  /** Depuis le dernier bilan : point de départ, secondes écoulées et distance que la créature voulait parcourir. */
  private readonly effort = { x: 0, y: 0, time: 0, wanted: 0 };
  /** Secondes pendant lesquelles elle peut encore se glisser entre celles qui lui barraient la route. */
  private squeezeFor = 0;

  direction: Direction = 'down';
  /** Orientation sur 8 directions : la ligne de sa planche (voir assets/directions.ts). */
  direction8 = 0;
  /** Dernier côté regardé : 1 vers la droite, -1 vers la gauche. */
  facing: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  /** Animation voulue à l'arrêt ; la marche la remplace dès que la créature avance. */
  mood: AnimState = 'idle';
  pose: AnimState = 'idle';
  poseTime = Math.random() * 3;
  /** Distance parcourue : elle espace les traces de pas. */
  stride = 0;

  /** Décalage de ses petits rythmes, de 0 à 1 : tout le monde ne bouge pas en cadence. */
  readonly phase = Math.random();

  /** Écrasement (> 0) ou étirement (< 0) élastique. */
  squash = 0;
  private squashSpeed = 0;
  /** Inclinaison en radians (créature suspendue). */
  tilt = 0;
  private tiltSpeed = 0;

  readonly mind: Mind = {
    state: 'idle',
    time: 0,
    duration: 1,
    timer: 0,
    path: [],
    closest: Infinity,
    stuckFor: 0,
    targetId: null,
    slot: null,
    isSettled: false,
    errand: null,
    socialCooldown: 4 + Math.random() * 12,
    playCooldown: 0,
    leisureCooldown: 4 + Math.random() * 20,
  };

  constructor(
    readonly record: CreatureRecord,
    public species: SpeciesDef,
  ) {}

  get uid(): string {
    return this.record.uid;
  }

  /** Il vit au ranch : ni sauvage, ni en pension, ni de passage. */
  get isResident(): boolean {
    return this.visit === null && !this.isGuest && this.family === null;
  }

  get isGrounded(): boolean {
    return this.z <= (this.perch ?? 0) && this.vz <= 0;
  }

  /** Dans la main du joueur, ou en train de retomber. */
  get isAloft(): boolean {
    return this.mind.state === 'held' || this.mind.state === 'falling';
  }

  /** Assez haut pour ouvrir ses ailes, s'il en a ; dans la main du joueur, il reste tranquille. */
  private get isAirborne(): boolean {
    return this.species.canFly && this.mind.state !== 'held' && this.z - (this.perch ?? 0) > WINGSPREAD;
  }

  /** Il joue son rôle dans une petite scène du ranch : le reste attendra. */
  get isTaken(): boolean {
    return this.mind.state === 'fret' || this.mind.state === 'pose';
  }

  /**
   * Rang dans le tri en profondeur. Dans la main du joueur, ou quand elle bondit d'un toit ou de l'eau vers la
   * rive, rien ne la cache ; lâchée sur place, elle tombe déjà au bon endroit, derrière un arbre s'il le faut.
   */
  get depth(): number {
    const isLeaping = this.mind.state === 'falling' && this.speed > LEAP_SPEED;
    return this.mind.state === 'held' || isLeaping ? Infinity : this.y;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  get isSqueezing(): boolean {
    return this.squeezeFor > 0;
  }

  /** Compare le chemin parcouru à celui que la créature voulait faire : si une autre la bloque, elle se faufile. */
  trackProgress(dt: number): void {
    const { effort } = this;
    this.squeezeFor -= dt;
    effort.time += dt;
    effort.wanted += Math.hypot(this.wantX, this.wantY) * dt;
    if (effort.time < PROGRESS_WINDOW) return;
    const progress = Math.hypot(this.x - effort.x, this.y - effort.y);
    if (effort.wanted > 6 && progress < effort.wanted * EXPECTED_PROGRESS) this.squeezeFor = SQUEEZE_DURATION;
    Object.assign(effort, { x: this.x, y: this.y, time: 0, wanted: 0 });
  }

  /** Impulsion verticale ; sans effet si la créature est déjà en l'air. */
  hop(strength: number): void {
    if (!this.isGrounded) return;
    this.vz = strength;
    this.squashSpeed -= strength * 0.02;
  }

  /** Secousse du ressort : positive pour écraser, négative pour étirer. */
  jolt(amount: number): void {
    this.squashSpeed += amount;
  }

  face(point: Point): void {
    const dx = point.x - this.x;
    const dy = point.y - this.y;
    if (Math.abs(dx) > 1) this.facing = dx > 0 ? 1 : -1;
    if (Math.hypot(dx, dy) > 1) this.direction8 = steer(this.direction8, dx, dy);
    this.direction = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }

  /** Met à jour l'orientation d'après la vitesse, avec une marge pour ne pas hésiter en diagonale. */
  faceMovement(): void {
    const ax = Math.abs(this.vx);
    const ay = Math.abs(this.vy);
    if (ax > 3) this.facing = this.vx > 0 ? 1 : -1;
    this.direction8 = steer(this.direction8, this.vx, this.vy);
    if (ax > ay * 1.15) this.direction = this.vx > 0 ? 'right' : 'left';
    else if (ay > ax * 1.15) this.direction = this.vy > 0 ? 'down' : 'up';
  }

  animate(dt: number, targetTilt: number): void {
    const moving = !this.isAloft && this.speed > 5;
    const pose = this.mood === 'fly' || (this.mood === 'idle' && this.isAirborne) ? 'fly' : moving ? 'walk' : this.mood;
    if (pose !== this.pose) {
      this.pose = pose;
      this.poseTime = 0;
    }
    // La cadence des pattes suit la vitesse réelle, pour éviter l'effet « patinoire ».
    const rate = moving && this.species.speed > 0 ? Math.min(2.4, Math.max(0.6, this.speed / this.species.speed)) : 1;
    this.poseTime += dt * rate;
    this.stride += this.speed * dt;

    this.squashSpeed += (-SQUASH_STIFFNESS * this.squash - SQUASH_DAMPING * this.squashSpeed) * dt;
    this.squash = Math.min(0.45, Math.max(-0.35, this.squash + this.squashSpeed * dt));
    this.tiltSpeed += (TILT_STIFFNESS * (targetTilt - this.tilt) - TILT_DAMPING * this.tiltSpeed) * dt;
    this.tilt += this.tiltSpeed * dt;
  }
}
