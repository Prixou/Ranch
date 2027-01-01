import { isAvailable } from '../../ai/brain';
import { distance } from '../../core/math';
import type { DiscoveryId, Point } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Care, World } from '../../world/world';
import type { Happening } from '../agenda';
import type { Live } from '../live';

/** Personne ne vient : au bout de ce temps, en secondes, le souci se règle tout seul. */
const PATIENCE = 100;
/** Bonheur gagné par un animal que l'on a aidé. */
const JOY = 3;
/** Le même souci ne revient pas avant autant de jours. */
const EVERY = 3;
/** Le « ! » se tient à cette hauteur au-dessus de la tête, et les humeurs s'envolent à côté. */
const ABOVE = 10;
const ASIDE = 12;

/** Un petit souci du soir, les jours où personne ne vient chercher son animal : il se règle en dix secondes, et rien de triste n'arrive si on l'oublie. */
export const worry = (id: string, hasSomeone: Happening['canHappen'], play: Happening['play'], { hours = [17, 23], when = () => true }: { hours?: Happening['hours']; when?: Happening['canHappen'] } = {}): Happening => ({
  id,
  slot: 'evening',
  hours,
  every: EVERY,
  hasSomeone,
  canHappen: (game) => when(game) && hasSomeone(game),
  play,
});

/** Les animaux du ranch éveillés que l'on peut déranger, les plus proches de ce que regarde le joueur d'abord. */
export const awake = ({ world, renderer: { camera } }: Game): Actor[] =>
  world.actors.filter((actor) => actor.isResident && isAvailable(actor) && actor.species.speed > 0).sort((a, b) => distance(a, camera) - distance(b, camera));

/** Ceux qui n'ont pas d'ailes : pour un oiseau, ni le toit ni les branches ne sont un souci. */
export const wingless = (game: Game): Actor[] => awake(game).filter(({ species }) => !species.canFly);

/** On y marche, et rien de ce qui est posé devant ne le cache ; `girth` : de quoi voir aussi ses flancs, à tant de pixels de chaque côté. */
export const isClear = (world: World, { x, y }: Point, girth = 0): boolean =>
  world.terrain.isWalkable(x, y) && !world.decor.some((decor) => decor.y > y && Math.abs(decor.x - x) < 130 && [4, 16].some((up) => (girth > 0 ? [-girth, 0, girth] : [0]).some((side) => world.isDrawnAt(decor.def, decor, { x: x + side, y: y - up }))));

/** La toute première fois, on montre l'endroit et on dit quoi faire ; ensuite, le « ! » suffit. `id` : la page illustrée qui l'explique mieux que ces quelques mots. */
export function explain(live: Live, spot: Point, text: string, id: DiscoveryId = 'worry'): void {
  // La page des petits soucis vaut pour tous : il reste à dire ce que veut celui-ci.
  const hasPage = live.teach(id, id === 'worry' ? text : undefined);
  if (!hasPage && !live.isFirst) return;
  live.point(spot);
  if (!hasPage) live.game.toast(text, 'rare');
}

/** Juste au-dessus de sa tête, où qu'il soit. */
export const overhead = (world: World, actor: Actor): Point => ({ x: actor.x, y: actor.y - actor.z - world.headHeight(actor) - ABOVE });

/** Ce qu'il a sur le cœur s'envole à côté de sa tête : le « ! » garde sa place au-dessus. */
export function mope(world: World, actor: Actor, kind: 'sulk' | 'tear', side: number): void {
  world.emoteAt({ x: actor.x + side * ASIDE, y: actor.y }, world.headHeight(actor) + actor.z - 6, kind);
}

/** Attend le joueur, en occupant le temps avec `fuss` ; faux si personne n'est venu, ou si l'un d'eux n'est plus au ranch. */
export function* untilHelped(live: Live, care: Care, isSolved: () => boolean, fuss: (dt: number) => void): Action<boolean> {
  const { world } = live;
  const { actors } = care;
  world.care = care;
  let isHelped = true;
  for (let waited = 0; !isSolved(); waited += live.dt) {
    if (!actors.every((actor) => live.has(actor)) || (waited > PATIENCE && !actors.some(({ isAloft }) => isAloft))) {
      isHelped = false;
      break;
    }
    for (const actor of actors) live.borrow(actor);
    fuss(live.dt);
    yield;
  }
  world.hint = world.care = null;
  return isHelped;
}

/** Attend qu'ils aient de nouveau les pattes par terre et rien d'autre à faire ; faux si l'un d'eux n'est plus là, ou s'il est trop occupé. */
export function* gather(live: Live, actors: readonly Actor[], patience = 8): Action<boolean> {
  for (let waited = 0; waited < patience; waited += live.dt) {
    if (!actors.every((actor) => live.has(actor))) return false;
    if (actors.map((actor) => live.borrow(actor)).every(Boolean)) return true;
    yield;
  }
  return false;
}

/** Il va mieux, et il nous dit merci ; `isDrowsy` : sans bouger, il dort presque. */
export function thank(live: Live, actor: Actor, isHelped: boolean, isDrowsy = false): void {
  const { world, isTrial } = live;
  world.emote(actor, 'heart', isHelped ? 4 : 1);
  world.playSound('pet', isDrowsy ? 0.7 : 1.1, isDrowsy ? 0.6 : 1);
  if (!isDrowsy) actor.hop(130);
  if (isHelped && !isTrial) world.nurture(actor, JOY);
}
