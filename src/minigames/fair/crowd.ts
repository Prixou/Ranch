import { chance, clamp, randomBetween, shuffled } from '../../core/math';
import type { ItemDef, Point } from '../../core/types';
import { walkerCell } from '../../render/walkers';
import type { Stage } from '../stage';

/** Quelqu'un venu voir jouer. */
interface Onlooker extends Point {
  /** Sa ligne sur la planche des marcheurs. */
  row: number;
  /** Côté du jeu, sur 8 directions ; il se tourne parfois vers son voisin. */
  gaze: number;
  chat: number;
  /** À partir de quel entrain il se met à sauter : certains s'emballent pour un rien. */
  calm: number;
  beat: number;
  /** Debout dans le pré, de notre côté de la clôture. */
  isNear: boolean;
}
/** Un manège ou un stand, plus loin dans l'allée. */
interface Ride extends Point {
  def: ItemDef;
}

/** Ils sont dessinés comme les Pokémon des stands : deux fois plus grands que le décor. */
const SCALE = 2;
/** Place que prend quelqu'un accoudé à la clôture. */
const ELBOW = 50;
/** Dans un trou de cette largeur, quelqu'un se glisse encore. */
const NARROW = 40;
/** La planche des marcheurs : les familles, deux par deux, et quelques flâneurs. */
const FAMILIES = 24;
const STROLLERS = [66, 67, 68] as const;
const FENCE = 32;
/** Une attraction par trou assez large, chacune une seule fois. */
const RIDES = ['fair_merry', 'fair_theatre', 'fair_wheel', 'fair_shop', 'fair_cups', 'fair_balloons', 'fair_hoops', 'fair_cans', 'fair_whack'] as const;
const ROOM = 104;

/** Le public de la fête : des familles derrière la clôture, des manèges dans leur dos. Plus le jeu va bien, plus il saute de joie. */
export class Crowd {
  private people: Onlooker[] = [];
  private rides: Ride[] = [];
  private fence: { def: ItemDef | undefined; xs: number[]; y: number } = { def: undefined, xs: [], y: 0 };
  /** L'entrain, de 0 à 2 ; il retombe vite. */
  private glee = 0;
  private time = 0;

  /** `own` : le stand où l'on joue, que l'on ne verra pas deux fois. */
  constructor(
    private readonly decor: (id: string) => ItemDef | undefined,
    private readonly own: string,
  ) {}

  /** Prend place derrière la clôture, dans les trous que le stand laisse libres ; et dans le pré, là où `near` le dit. */
  gather(stage: Stage, y: number, gaps: readonly (readonly [number, number])[], near: readonly Point[] = []): void {
    const rides = RIDES.filter((id) => id !== `fair_${this.own}`);
    const from = this.own.length + this.own.charCodeAt(0);
    this.people = [];
    this.rides = [];
    const covered: (readonly [number, number])[] = [];
    // Une famille après l'autre, sans jamais voir deux fois la même personne.
    const families = shuffled(Array.from({ length: FAMILIES }, (_, i) => i));
    const strollers = shuffled(STROLLERS);
    const join = (at: Point, row: number, isNear: boolean): void => {
      const side = stage.width / 2 - at.x;
      const ahead = isNear ? 2 : 1;
      this.people.push({ ...at, row, isNear, gaze: Math.abs(side) < 60 ? 0 : side > 0 ? ahead : 8 - ahead, chat: 0, calm: randomBetween(0.15, 1.1), beat: Math.random() * 6 });
    };
    for (const [i, [left, right]] of gaps.entries()) {
      const room = right - left;
      if (room < NARROW) continue;
      if (room >= ROOM) {
        const id = rides[(from + i * 2) % rides.length]!;
        const def = this.decor(id);
        if (!def) continue;
        const wide = stage.widthOf(def);
        // Contre le bord de l'écran, il peut dépasser ; jamais sur le stand.
        const x = left <= 0 ? Math.min((left + right) / 2, right - wide / 2 - 4) : right >= stage.width ? Math.max((left + right) / 2, left + wide / 2 + 4) : (left + right) / 2;
        this.rides.push({ def, x: Math.round(x), y: y - 16 });
        covered.push([x - wide / 2, x + wide / 2]);
      }
      const count = clamp(Math.floor(room / ELBOW), 1, 4);
      const pace = room / count;
      let family = families.pop() ?? 0;
      for (let n = 0; n < count; n++) {
        const x = Math.round(left + pace * (n + 0.5) + randomBetween(-5, 5));
        // Le troisième d'un groupe n'est pas de la famille : quelqu'un d'autre, ou une place vide.
        const row = count === 3 && n === 2 ? strollers.pop() : family * 2 + (n % 2);
        if (n % 2) family = families.pop() ?? 0;
        if (row === undefined) continue;
        join({ x, y: y - 12 }, row, false);
        covered.push([x - 34, x + 34]);
      }
    }
    near.forEach((at, i) => {
      const family = i % 2 ? families.at(-1)! : (families.pop(), families.at(-1)!);
      join(at, family * 2 + (i % 2), true);
    });
    // Seules les planches devant eux se redessinent : le reste de la clôture est déjà dans le décor.
    const xs: number[] = [];
    for (let x = (stage.width % FENCE) / 2; x < stage.width + FENCE; x += FENCE) if (covered.some(([a, b]) => x + FENCE / 2 > a && x - FENCE / 2 < b) && gaps.some(([a, b]) => x + FENCE / 2 > a && x - FENCE / 2 < b)) xs.push(x);
    this.fence = { def: this.decor('fence'), xs, y };
  }

  /** De quoi applaudir : plus c'est beau, plus ils sont nombreux à sauter. */
  cheer(joy: number): void {
    this.glee = Math.min(2, Math.max(this.glee, 0.35) + joy);
  }

  update(dt: number): void {
    this.time += dt;
    this.glee = Math.max(0, this.glee - dt * 0.8);
    for (const one of this.people) {
      if (one.chat > 0) one.chat -= dt;
      else if (chance(dt * 0.07)) one.chat = randomBetween(1, 2.4);
    }
  }

  draw(stage: Stage): void {
    const { time, fence } = this;
    for (const { def, x, y } of this.rides) stage.item(def, x, y, { cell: stage.sprites.item(def).frameAt(time) });
    const hail = (one: Onlooker): void => {
      const isGlad = this.glee > one.calm;
      // Il parle à son voisin, de l'autre côté ; dès qu'il se passe quelque chose, il regarde le jeu.
      const direction8 = one.chat > 0 && !isGlad ? (one.gaze === 0 ? 2 : 8 - one.gaze) : one.gaze;
      const { cell, margin, isMirrored } = walkerCell({ row: one.row, direction8, stride: 0, isWalking: false });
      const hop = isGlad ? Math.abs(Math.sin(time * 9 + one.beat)) * 9 : 0;
      if (one.isNear) stage.shadow(one.x, one.y, 20);
      stage.figure(stage.sprites.icon('walkers'), cell, one.x, one.y + margin * SCALE - hop, isMirrored, SCALE);
    };
    for (const one of this.people) if (!one.isNear) hail(one);
    for (const x of fence.xs) stage.item(fence.def, x, fence.y);
    for (const one of this.people) if (one.isNear) hail(one);
  }
}
