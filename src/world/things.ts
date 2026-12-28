import { createUid } from '../core/math';
import type { DecorDef, DecorRecord, EmoteKind, FoodDef, ItemDef, Point, ToyDef } from '../core/types';
import type { Body } from './physics';

/** Nombre de bouchées pour terminer une nourriture. */
export const FOOD_BITES = 3;

class Thing implements Body {
  readonly id: string;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  soaring = false;

  constructor(
    prefix: string,
    public x: number,
    public y: number,
  ) {
    this.id = createUid(prefix);
  }

  get isResting(): boolean {
    return this.z <= 0 && this.vz === 0 && this.vx === 0 && this.vy === 0;
  }
}

export class Food extends Thing {
  bitesLeft = FOOD_BITES;
  /** Créature qui a réservé cette nourriture. */
  eaterUid: string | null = null;
  /** Secondes passées au sol sans que personne ne vienne. */
  waiting = 0;

  constructor(
    public def: FoodDef,
    from: Point,
  ) {
    super('food', from.x, from.y);
  }
}

export class Toy extends Thing {
  isHeld = false;
  /** Le jouet de quelqu'un d'autre : il ne suit que la scène en cours, et ne compte pas parmi les nôtres. */
  isBorrowed = false;
  /** Ce qui arrive quand le joueur le relance avec cet élan ; vrai si son propriétaire le récupère. */
  giveBack: ((velocity: Point) => boolean) | null = null;
  /** Secondes depuis la dernière impulsion : un jouet oublié n'attire plus personne. */
  idleFor = 0;
  /** Rotation affichée quand il roule, en radians. */
  angle = 0;

  constructor(
    public def: ToyDef,
    from: Point,
  ) {
    super('toy', from.x, from.y);
  }
}

export class Egg extends Thing {
  speciesId = '';
  variant = false;
  parents: string[] = [];
  /** De 0 (tout juste trouvé) à 1 (il éclot). */
  warmth = 0;
  hatchingFor = 0;
  shakeFor = 0;
  nextShake = 3;
  lastPetAt = -Infinity;

  constructor(
    public def: ItemDef,
    at: Point,
  ) {
    super('egg', at.x, at.y);
  }

  get isHatching(): boolean {
    return this.warmth >= 1;
  }

  /** Balancement affiché, en radians. */
  get angle(): number {
    return this.shakeFor > 0 ? Math.sin(this.shakeFor * 30) * (this.isHatching ? 0.32 : 0.2) : 0;
  }
}

export class Parcel extends Thing {
  giverUid = '';
  /** Nom de la créature au moment du cadeau : elle a pu partir ou changer de nom depuis. */
  giverName = '';
  /** Créature qui le porte sur la tête ; `null` une fois posé. */
  carrierUid: string | null = null;
  berries = 0;
  /** Décoration offerte. */
  souvenir: string | null = null;
  nextFidget = 3;

  constructor(
    public def: ItemDef,
    at: Point,
  ) {
    super('gift', at.x, at.y);
  }
}

/** Brin d'herbe coupée ; `tint` choisit sa couleur. */
export interface Clipping extends Point {
  z: number;
  vx: number;
  vz: number;
  age: number;
  life: number;
  tint: number;
}

/** Émote flottante (cœur, Zzz, note). */
export interface Emote {
  kind: EmoteKind;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  /** Vitesses, en pixels par seconde. */
  rise: number;
  drift: number;
  phase: number;
  /** Objet qui s'envole à la place d'une émote. */
  item?: ItemDef;
  /** Mots affichés à la place d'une émote. */
  text?: string;
}

/** L'objet vu du côté où il est tourné. */
export const turned = (def: DecorDef, turn = 0): DecorDef => (turn > 0 && def.turns[turn - 1]) || def;

export interface DecorInstance extends Point {
  def: DecorDef;
  /** Fiche de la décoration, si c'est le joueur qui l'a posée. */
  own?: DecorRecord;
  /** Poussé tout seul, avec ses semblables, plutôt que posé là exprès. */
  isWild?: boolean;
  /** Touffe semée par le joueur. */
  seed?: Point;
  /** Maturité de chaque baie, de 0 à 1. */
  growth?: number[];
  /** Temps restant du frémissement de son feuillage, en secondes. */
  rustle?: number;
}
