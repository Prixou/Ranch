import { widthOf } from '../ai/leisure';
import { clamp, distance } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Il ne se cache ni à deux pas, ni à l'autre bout du ranch. */
const RANGE = { least: 100, most: 460 } as const;
/** Part de lui que l'objet doit cacher, au moins ; un gros Pokémon dépasse, et c'est drôle. */
const COVER = { least: 0.34, enough: 0.8 } as const;
/** Finesse de cette mesure, en pixels. */
const GRAIN = 4;
/** On ne garde que les meilleures cachettes, puis on tire au sort. */
const CHOICE = 4;

/** Un objet du ranch, et le chemin qui mène derrière. */
export interface Hideout {
  decor: DecorInstance;
  way: readonly Point[];
}

/** Où ce Pokémon peut se cacher, en partant de là ; `null` s'il n'y a rien à sa taille dans les parages. */
export function findHideout(world: World, actor: Actor, from: Point): Hideout | null {
  const { terrain } = world;
  const places = world.decor.flatMap((decor) => {
    const { def, x, y } = decor;
    const far = distance(decor, from);
    if (def.isFlat || far < RANGE.least || far > RANGE.most || !terrain.isLand(x, y)) return [];
    const foot = { x, y: y - (def.collider?.height ?? 4) - 3 };
    // Personne n'y joue, et l'on tient debout derrière.
    if (!terrain.isWalkable(foot.x, foot.y) || world.actors.some(({ leisure }) => leisure?.decor.x === x && leisure.decor.y === y)) return [];
    const cover = coverOf(world, actor, decor, foot);
    return cover < COVER.least ? [] : [{ decor, foot, worth: Math.min(cover, COVER.enough) + Math.random() * 0.1 }];
  });
  for (const { decor, foot } of shuffle(places.sort((a, b) => b.worth - a.worth).slice(0, CHOICE))) {
    const path = terrain.findPath(from, foot);
    if (path) return { decor, way: [{ x: from.x, y: from.y }, ...path, foot] };
  }
  return null;
}

/** Part de lui, de 0 à 1, que l'image de cet objet recouvre quand il se tient là. */
function coverOf(world: World, actor: Actor, decor: DecorInstance, foot: Point): number {
  const half = clamp(widthOf(world, actor) * 0.4, 8, 60);
  const height = Math.max(12, world.headHeight(actor) * 0.9);
  let [points, covered] = [0, 0];
  for (let dx = -half; dx <= half; dx += GRAIN) {
    for (let up = 2; up < height; up += GRAIN) {
      points++;
      if (world.isDrawnAt(decor.def, decor, { x: foot.x + dx, y: foot.y - up })) covered++;
    }
  }
  return covered / points;
}

const shuffle = <Item>(items: readonly Item[]): Item[] => items.map((item) => ({ item, rank: Math.random() })).sort((a, b) => a.rank - b.rank).map(({ item }) => item);
