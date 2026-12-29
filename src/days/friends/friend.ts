import type { OldFriend, Point, Rect } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { World } from '../../world/world';
import type { Agenda } from '../agenda';
import type { Reunion } from './reunion';

/** Un vieil ami de papi, retrouvé dans un lieu avec sa famille : on leur donne un coup de main, puis papi reçoit leur photo. */
export interface Friend {
  readonly id: OldFriend;
  readonly name: string;
  /** Le lieu, et le niveau à partir duquel on les y croise. */
  readonly place: string;
  readonly level: number;
  /** Le décor près duquel ils s'installent : toute la scène se place par rapport à son pied. */
  readonly anchor: string;
  /** Le coin qu'ils occupent : personne d'autre n'y passe. */
  readonly room: Rect;
  /** Ce que la vue montre d'abord. */
  readonly view: Point;
  /** Ce qui leur arrive, et ce que l'on peut faire. */
  readonly call: string;
  /** Il faut que l'heure, la saison ou la partie s'y prêtent. `world` : le lieu où l'on vient d'arriver. */
  canCome(world: World, game: Game): boolean;
  play(reunion: Reunion): Action;
}

/** Papi a répondu à la photo de cet ami, ou nous a écrit après la fête. */
export const replyOf = (id: OldFriend | 'feast'): string => `${id}:papi`;

/** Il fait jour et beau : on est dehors. */
export function isOutdoorsy({ clock, sky }: World, [from, to]: readonly [number, number] = [7, 18.5]): boolean {
  return clock.hour >= from && clock.hour < to && !sky.isWet && !sky.isCold;
}

export const isWinter = ({ sky }: World): boolean => sky.season?.id === 'winter';

/** Cet ami a déjà été aidé. */
export const isHelped = (agenda: Agenda, { id }: Pick<Friend, 'id'>): boolean => agenda.timesOf(id) > 0;
