import type { AnimState, CreatureRecord, Direction, Point, SpeciesDef } from '../core/types';
import type { StateId } from '../ai/states';
import type { Body } from './physics';

/** Raideur et amortissement du ressort d'écrasement (effet « gelée » à l'atterrissage). */
const SQUASH_STIFFNESS = 260;
const SQUASH_DAMPING = 15;
const TILT_STIFFNESS = 90;
const TILT_DAMPING = 7;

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
  /** Place à rejoindre (cloche) ou point de chute (dépose). */
  slot: Point | null;
  socialCooldown: number;
  playCooldown: number;
  hungerSignal: number;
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
  /** Vitesse demandée par le comportement, remise à zéro à chaque pas. */
  wantX = 0;
  wantY = 0;

  direction: Direction = 'down';
  /** Dernier côté regardé : 1 vers la droite, -1 vers la gauche. */
  facing: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  /** Animation voulue à l'arrêt ; la marche la remplace dès que la créature avance. */
  mood: AnimState = 'idle';
  pose: AnimState = 'idle';
  poseTime = Math.random() * 3;
  /** Distance parcourue : cadence le rebond de marche procédural. */
  stride = 0;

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
    socialCooldown: 4 + Math.random() * 12,
    playCooldown: 0,
    hungerSignal: 5 + Math.random() * 10,
  };

  constructor(
    readonly record: CreatureRecord,
    public species: SpeciesDef,
  ) {}

  get uid(): string {
    return this.record.uid;
  }

  get isGrounded(): boolean {
    return this.z <= 0 && this.vz <= 0;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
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
    this.direction = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }

  /** Met à jour l'orientation d'après la vitesse, avec une marge pour ne pas hésiter en diagonale. */
  faceMovement(): void {
    const ax = Math.abs(this.vx);
    const ay = Math.abs(this.vy);
    if (ax > 3) this.facing = this.vx > 0 ? 1 : -1;
    if (ax > ay * 1.15) this.direction = this.vx > 0 ? 'right' : 'left';
    else if (ay > ax * 1.15) this.direction = this.vy > 0 ? 'down' : 'up';
  }

  animate(dt: number, targetTilt: number): void {
    const moving = this.mind.state !== 'held' && this.mind.state !== 'falling' && this.speed > 5;
    const pose = moving ? 'walk' : this.mood;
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
