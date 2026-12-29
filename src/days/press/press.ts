import { framing, type Scoop } from '../../centre/gazette';
import type { Rect } from '../../core/types';
import type { Game } from '../../game';
import { snap } from '../../render/snap';
import type { Actor } from '../../world/actor';
import { awake } from '../worries/worry';
import { frameAround } from './ideas';

/** Demi-largeur d'un cœur, en pixels du monde. */
const HEART = 8;

/** Envoie à l'imprimerie une photo d'eux et de ce avec quoi ils jouent (`props`) ; `view` : ce que le joueur a vu, dont elle ne sort pas. Sans elle, c'est la photographe qui l'a prise. */
export function publish(game: Game, kind: Scoop['kind'], cast: readonly Actor[], { view, props = [] }: { view?: Rect; props?: readonly Rect[] } = {}): void {
  const { world, renderer, centre } = game;
  if (cast.length === 0) return;
  const { cast: stage } = world.partings;
  const { emotes } = world;
  const focus = frameAround(world, cast, props);
  const { width, height } = world.terrain;
  const area = framing(focus, view ?? { x: 0, y: 0, width, height }, cast.length === 1);
  const before = { ...stage };
  // Elle n'est jamais sur ses propres photos, et les cœurs n'y cachent aucun museau.
  Object.assign(stage, { people: [], props: [] });
  world.emotes = emotes.filter(({ x, y, z }) => y - z < focus.y || Math.abs(x - focus.x - focus.width / 2) > focus.width / 2 + HEART);
  const photo = snap(renderer, area, 1).toDataURL('image/webp', 1);
  Object.assign(stage, before);
  world.emotes = emotes;
  const seen = { x: Math.round(focus.x - area.x), y: Math.round(focus.y - area.y), width: Math.ceil(focus.width), height: Math.ceil(focus.height) };
  centre.print({ kind, names: cast.map(({ record }) => record.nickname) }, { photo, focus: seen, isOurs: view !== undefined });
  game.save();
}

/** Personne n'a pris de photo pour elle : elle repart avec la sienne. */
export function publishHers(game: Game, cast: readonly Actor[] = []): void {
  if (game.centre.proof) return;
  const someone = cast.length > 0 ? cast : [awake(game)[0] ?? game.world.actors.find(({ isResident }) => isResident)].filter((one) => one !== undefined);
  publish(game, 'own', someone.slice(0, 1));
}
