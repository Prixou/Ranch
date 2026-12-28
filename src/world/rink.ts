import { pmdDirectionFromVector } from '../assets/pmd';
import { chance, clamp, damp, distance, pick, randomBetween } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import type { DecorInstance } from './things';

/** La décoration où roulent les autos. */
export const RINK = 'fair_bumper';
/** Où peut aller le milieu d'une auto, depuis le pied de la piste, au centre. */
const AREA = { x: 70, top: -108, bottom: -43 } as const;
/** Vue de biais : ce qui va vers le fond paraît plus court. */
const FLAT = 0.72;
const RADIUS = 23;
/** Ce qui surélève le pilote, assis dans l'auto. */
const SEAT = 8;
const PACE = [50, 66] as const;
/** Virage le plus serré, en radians par seconde. */
const TURN = 2.3;
const JOLT = 0.26;
/** Les trois autos : leur couleur sur la planche, et qui les conduit. */
const CREW = [[0, 'pokemon_0025'], [3, 'pokemon_0183'], [5, 'pokemon_0175']] as const;

/** De combien tourner pour passer d'un cap à l'autre, par le plus court. */
const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export interface RinkCar extends Point {
  readonly color: number;
  readonly driver: Actor;
  readonly pace: number;
  /** Vitesse et cap, comme si l'on voyait la piste d'en haut. */
  vx: number;
  vy: number;
  angle: number;
  /** Ce que le dernier choc la fait encore pivoter. */
  spin: number;
  jolt: number;
  goal: Point;
  patience: number;
  prey: RinkCar | null;
}

/** La piste de la fête : trois autos s'y promènent, se cherchent et se cognent, sans jamais refaire le même tour. */
export class Rink {
  cars: RinkCar[] = [];
  private decor: DecorInstance | null = null;

  /** Pied de la piste ; `null` quand il n'y en a pas. */
  get at(): Point | null {
    return this.decor;
  }

  settle(decor: readonly DecorInstance[], invite: (speciesId: string) => Actor): void {
    this.decor = decor.find(({ def }) => def.id === RINK) ?? null;
    if (!this.decor) this.cars = [];
    else if (this.cars.length === 0) this.cars = CREW.map(([color, guest], i) => ({ color, driver: invite(guest), pace: randomBetween(...PACE), x: (i - 1) * 52, y: (i === 1 ? AREA.top + 12 : AREA.bottom - 14) / FLAT, vx: 0, vy: 0, angle: randomBetween(0, Math.PI * 2), spin: 0, jolt: 0, goal: this.spot(), patience: randomBetween(1, 3), prey: null }));
  }

  /** Position d'une auto dans le monde. */
  placeOf({ x, y }: RinkCar): Point {
    const { x: left, y: foot } = this.decor!;
    return { x: left + x, y: foot + y * FLAT };
  }

  private spot(): Point {
    return { x: randomBetween(-AREA.x + 8, AREA.x - 8), y: randomBetween(AREA.top + 6, AREA.bottom - 6) / FLAT };
  }

  update(dt: number): void {
    const { cars } = this;
    for (const car of cars) this.drive(car, dt);
    for (const [i, a] of cars.entries()) for (const b of cars.slice(i + 1)) this.bump(a, b);
    for (const car of cars) {
      const [x, y] = [clamp(car.x, -AREA.x, AREA.x), clamp(car.y, AREA.top / FLAT, AREA.bottom / FLAT)];
      // Le boudin rebondit mollement sur la barrière.
      if (x !== car.x) car.vx *= -0.35;
      if (y !== car.y) car.vy *= -0.35;
      Object.assign(car, { x, y });
      const { driver } = car;
      const at = this.placeOf(car);
      Object.assign(driver, { x: at.x - Math.cos(car.angle) * 3, y: at.y - Math.sin(car.angle) * 2, z: SEAT + this.liftOf(car) * 1.6, direction8: pmdDirectionFromVector(Math.cos(car.angle), Math.sin(car.angle)) });
      driver.poseTime += dt;
    }
  }

  private drive(car: RinkCar, dt: number): void {
    car.jolt = Math.max(0, car.jolt - dt);
    if ((car.patience -= dt) <= 0 || (!car.prey && distance(car, car.goal) < 22)) {
      // Tantôt elle flâne, tantôt elle en vise une autre.
      car.patience = randomBetween(1.8, 4);
      car.prey = chance(0.35) ? (pick(this.cars.filter((other) => other !== car)) ?? null) : null;
      car.goal = this.spot();
    }
    const goal = car.prey ?? car.goal;
    // Celles qu'elle ne vise pas, elle les contourne.
    for (const other of this.cars) {
      const gap = distance(car, other);
      if (other === car || other === car.prey || gap > 74) continue;
      const push = ((74 - gap) / 74) * 90 * dt;
      car.vx += ((car.x - other.x) / (gap || 1)) * push;
      car.vy += ((car.y - other.y) / (gap || 1)) * push;
    }
    const turn = turnBetween(car.angle, Math.atan2(goal.y - car.y, goal.x - car.x));
    car.spin *= Math.exp(-dt * 3.5);
    // On tourne le volant peu à peu, et l'on ralentit dans les virages serrés.
    car.angle += (clamp(turn * 2.4, -TURN, TURN) + car.spin) * dt;
    const pace = car.pace * (1 - 0.45 * clamp(Math.abs(turn) / 2, 0, 1)) * (car.jolt > 0 ? 0.3 : 1);
    car.vx = damp(car.vx, Math.cos(car.angle) * pace, 2.6, dt);
    car.vy = damp(car.vy, Math.sin(car.angle) * pace, 2.6, dt);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
  }

  private bump(a: RinkCar, b: RinkCar): void {
    const gap = distance(a, b) || 0.01;
    if (gap >= RADIUS * 2) return;
    const [nx, ny] = [(b.x - a.x) / gap, (b.y - a.y) / gap];
    const push = RADIUS - gap / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const shock = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (shock <= 0) return;
    const kick = shock * 0.75 + 6;
    for (const [car, way] of [[a, -1], [b, 1]] as const) {
      car.vx += nx * kick * way;
      car.vy += ny * kick * way;
      if (shock < 22 || car.jolt > 0) continue;
      // Touchée de travers, elle pivote ; puis elle repart ailleurs.
      car.jolt = JOLT;
      car.spin += clamp((Math.cos(car.angle) * ny - Math.sin(car.angle) * nx) * way * shock * 0.03, -2.4, 2.4);
      const other = car === a ? b : a;
      const [goal] = Array.from({ length: 4 }, () => this.spot()).sort((one, two) => distance(two, other) - distance(one, other));
      Object.assign(car, { prey: null, goal, patience: randomBetween(2.4, 4.5) });
    }
  }

  /** Sursaut d'une auto qui vient de cogner, en pixels. */
  liftOf({ jolt }: RinkCar): number {
    return Math.sin((jolt / JOLT) * Math.PI) * 3;
  }
}
