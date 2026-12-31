import { lerp, seededRandom } from '../core/math';
import type { DaysRecord } from '../core/types';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import type { Live } from './live';

/** Trois moments par jour, et une seule petite chose à chacun : de quoi ne pas s'ennuyer, sans jamais submerger le joueur. */
export type Slot = 'morning' | 'midday' | 'evening';

/** Une petite chose qui arrive au ranch, au milieu des animaux. */
export interface Happening {
  readonly id: string;
  readonly slot: Slot;
  /** De quelle heure à quelle heure ; elle commence dans la première partie, à un moment différent chaque jour. */
  readonly hours: readonly [from: number, to: number];
  /** Son heure du jour, quand on la connaît d'avance. */
  opensAt?(game: Game): number;
  /** Jours entre deux fois, au moins. */
  readonly every?: number;
  /** Une visite que l'on attend : elle passe avant les autres, et n'a pas besoin que le ranch soit calme depuis longtemps. */
  readonly isRoutine?: boolean;
  /** La suite d'un séjour à l'auberge : elle vient à son heure, sans prendre la place de rien. */
  readonly isAside?: boolean;
  /** L'occasion ne dure que quelques jours : elle passe devant ce qui peut attendre. */
  readonly isBrief?: boolean;
  /** On l'a fait venir : elle passe devant les autres dès aujourd'hui, sans attendre son tour. */
  isCalled?(game: Game): boolean;
  /** Ce que font les animaux qui la jouent ; absent : ils ont un petit souci. */
  readonly pastime?: string;
  canHappen(game: Game): boolean;
  /** Il y a au ranch quelqu'un pour la jouer, quels que soient le jour et l'heure ; absent : elle vient avec les siens. */
  hasSomeone?(game: Game): boolean;
  play(live: Live): Action;
  /** Ce qui reste à faire si l'on part avant la fin. */
  settle?(game: Game): void;
}

const SLOTS: readonly Slot[] = ['morning', 'midday', 'evening'];
/** Part de ses heures pendant laquelle une chose peut commencer. */
const ONSET = 0.45;
/** Plus long que toute attente : ce qui n'est encore jamais arrivé vient d'abord. */
const NEVER = 1e6;

export const NEW_DAYS: DaysRecord = { repairs: 0, grounds: 0, memories: 0, hasBall: false, papi: 1, duos: [], trace: null, photo: null, seen: {}, learned: [] };

/** Le fil des jours : ce qui est déjà arrivé au ranch, et ce qui peut arriver maintenant. */
export class Agenda implements DaysRecord {
  repairs = 0;
  grounds = 0;
  memories = 0;
  hasBall = false;
  papi = 1;
  duos: DaysRecord['duos'] = [];
  trace: DaysRecord['trace'] = null;
  photo: DaysRecord['photo'] = null;
  seen: DaysRecord['seen'] = {};
  learned: DaysRecord['learned'] = [];

  restore(saved: DaysRecord & { grounds: number }): void {
    Object.assign(this, structuredClone(saved));
  }

  snapshot(): DaysRecord {
    const { repairs, grounds, memories, hasBall, papi, duos, trace, photo, seen, learned } = this;
    return { repairs, grounds, memories, hasBall, papi, duos, trace, photo, seen, learned };
  }

  note(id: string, day: number): void {
    this.seen[id] = { day, times: this.timesOf(id) + 1 };
  }

  timesOf(id: string): number {
    return this.seen[id]?.times ?? 0;
  }

  /** Jours passés depuis la dernière fois ; `Infinity` si ce n'est jamais arrivé. */
  since(id: string, today: number): number {
    return today - (this.seen[id]?.day ?? -Infinity);
  }

  /** Ce qui doit arriver maintenant ; un moment déjà pris reste tranquille jusqu'au suivant. */
  next(game: Game, happenings: readonly Happening[]): Happening | undefined {
    const { hour, day } = game.world.clock;
    const sequel = happenings.find(({ isAside, hours: [from, to], canHappen }) => isAside && hour >= from && hour < to && canHappen(game));
    if (sequel) return sequel;
    for (const slot of SLOTS) {
      const own = happenings.filter((happening) => happening.slot === slot && !happening.isAside);
      if (own.some(({ id }) => this.since(id, day) === 0)) continue;
      const [first] = own
        .filter(({ id, hours, every = 1, isCalled }) => hour < hours[1] && this.since(id, day) >= (isCalled?.(game) ? 1 : every))
        .filter((happening) => happening.canHappen(game))
        .sort((a, b) => this.priority(b, game) - this.priority(a, game));
      if (first && hour >= (first.opensAt?.(game) ?? startOf(first.id, day, first.hours))) return first;
    }
    return undefined;
  }

  /** Une visite attendue passe avant tout, puis ce qui n'aura bientôt plus lieu ; sinon, ce que l'on n'a pas vu depuis le plus longtemps. */
  private priority({ id, every = 1, isRoutine, isBrief, isCalled }: Happening, game: Game): number {
    return isRoutine ? NEVER * 2 : isBrief ? NEVER * 1.5 : isCalled?.(game) ? NEVER * 1.2 : Math.min(NEVER, this.since(id, game.world.clock.day) / every);
  }
}

/** L'heure tirée pour ce jour-là : toujours la même si l'on recharge la partie. */
function startOf(id: string, day: number, [from, to]: Happening['hours']): number {
  const seed = [...id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), day * 7919) % 2147483647;
  return lerp(from, from + (to - from) * ONSET, seededRandom(seed)());
}
