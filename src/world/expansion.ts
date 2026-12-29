import type { Area, DecorScatter, ExpansionDef, Point, RanchConfig, Rect, Terrace, SoilKind, WornGround } from '../core/types';

type Axis = 'x' | 'y';

/** Carte du ranch une fois ses `count` premiers agrandissements achetés. La configuration d'origine reste intacte. */
export function expandRanch(base: RanchConfig, count: number): RanchConfig {
  return base.expansions.slice(0, count).reduce(enlarge, base);
}

/** La carte, tant que ce coin est à l'abandon : ce qui est cassé remplace ce qui sera neuf, et les herbes ont tout envahi. */
export function neglect(ranch: RanchConfig, { worn, absent, seeds, wild }: WornGround): RanchConfig {
  // Ce qui s'abîme par semis ne touche pas ce que l'on a posé un à un.
  const sown = new Set(ranch.scatter.filter((area) => seeds.includes(area.seed)).map(({ item }) => item));
  const age = <Place extends { item: string }>(place: Place): Place => ({ ...place, item: (sown.has(place.item) ? undefined : worn.get(place.item)) ?? place.item });
  return {
    ...ranch,
    fences: ranch.fences.map(age),
    decor: [...ranch.decor.filter(({ item }) => !absent.has(item)).map(age), ...wild],
    scatter: ranch.scatter.map((area) => (seeds.includes(area.seed) ? { ...area, worn: worn.get(area.item) } : area)),
  };
}

/** Milieu de la bande de terrain ajoutée par un agrandissement, sur la carte `ranch` qui le contient. */
export function newLand({ insert }: ExpansionDef, { cols, rows, tileSize }: RanchConfig): Point {
  const middle = (insert.at + insert.count / 2) * tileSize;
  return insert.axis === 'x' ? { x: middle, y: (rows * tileSize) / 2 } : { x: (cols * tileSize) / 2, y: middle };
}

/** Où se retrouve un point une fois ces agrandissements insérés. */
export const carry = (point: Point, expansions: readonly ExpansionDef[], tileSize: number): Point =>
  expansions.reduce(({ x, y }, { insert: { axis, at, count } }) => ({ x: x + (axis === 'x' && x >= at * tileSize ? count * tileSize : 0), y: y + (axis === 'y' && y >= at * tileSize ? count * tileSize : 0) }), point);

function enlarge(ranch: RanchConfig, { insert, activeCreatures, tiles, decor, scatter, mist, grounds, shafts, decks, ponds, cliff, terraces, falls, summits, climb, isSnowy, trails }: ExpansionDef): RanchConfig {
  const at = Math.min(insert.at, insert.axis === 'x' ? ranch.cols - 1 : ranch.rows - 1);
  const stretched = stretch(ranch, insert.axis, at, insert.count);
  const wider = climb.length > 0 ? openPlateau(stretched, climb, insert.count * ranch.tileSize) : stretched;
  return {
    ...wider,
    tiles: wider.tiles.map((kind, index) => (ponds.some((pond) => holds(pond, index, wider)) ? 'water' : trails.some((trail) => crosses(trail, index, wider)) ? 'path' : (tiles && tileOfBand(tiles, insert.axis, at, insert.count, index, wider)) || kind)),
    decor: [...wider.decor, ...decor],
    scatter: [...wider.scatter, ...scatter],
    mist: [...wider.mist, ...mist],
    grounds: [...wider.grounds, ...grounds],
    shafts: [...wider.shafts, ...shafts],
    decks: [...wider.decks, ...decks],
    isSnowcapped: wider.isSnowcapped || isSnowy,
    cliff: [...wider.cliff, ...cliff].sort((a, b) => a.x - b.x),
    falls: [...wider.falls, ...falls],
    summits: [...wider.summits, ...summits],
    terraces: wider.terraces.map(({ ridge, stairs }, i) => ({ ridge: [...ridge, ...(terraces[i]?.ridge ?? [])].sort((a, b) => a.x - b.x), stairs: [...stairs, ...(terraces[i]?.stairs ?? [])] })),
    limits: { ...wider.limits, activeCreatures: wider.limits.activeCreatures + activeCreatures },
  };
}

/** L'ancienne falaise s'ouvre : elle devient le premier ressaut, l'enclos s'étend jusqu'en haut, et ce qui poussait à son bord s'efface. */
function openPlateau(ranch: RanchConfig, stairs: Terrace['stairs'], added: number): RanchConfig {
  const foot = Math.max(...ranch.cliff.map(({ y }) => y));
  return {
    ...ranch,
    cliff: [],
    summits: [],
    terraces: [{ ridge: ranch.cliff, stairs }, ...ranch.terraces],
    walkableZones: ranch.walkableZones.map((zone) => ({ ...zone, y: zone.y - added, height: zone.height + added })),
    scatter: ranch.scatter.filter((scatter) => spread(scatter, { x: scatter.x, y: scatter.y + scatter.height }).y > foot),
  };
}

/** Insère `count` rangées de cases en `at` : ce qui est au-delà se décale, ce qui est à cheval s'allonge. */
function stretch(ranch: RanchConfig, axis: Axis, at: number, count: number): RanchConfig {
  const { tileSize } = ranch;
  const edge = at * tileSize;
  const extra = count * tileSize;
  const shift = (value: number): number => (value >= edge ? value + extra : value);
  const move = <Place extends Point>(place: Place): Place => ({ ...place, [axis]: shift(place[axis]) });
  const size = axis === 'x' ? 'width' : 'height';
  const area = (zone: Area): Area => ({ ...move(zone), [size]: zone[size] + (zone[axis] < edge && zone[axis] + zone[size] > edge ? extra : 0) });
  return {
    ...ranch,
    cols: ranch.cols + (axis === 'x' ? count : 0),
    rows: ranch.rows + (axis === 'y' ? count : 0),
    tiles: insertTiles(ranch, axis, at, count),
    walkableZones: ranch.walkableZones.map(area),
    obstacles: ranch.obstacles.map(area),
    cliff: ranch.cliff.map(move),
    summits: ranch.summits.map((ridge) => ridge.map(move)),
    falls: axis === 'x' ? ranch.falls.map((fall) => ({ ...fall, left: shift(fall.left), right: shift(fall.right) })) : ranch.falls.map((fall) => ({ ...fall, top: shift(fall.top), bottom: shift(fall.bottom) })),
    terraces: ranch.terraces.map(({ ridge, stairs }) => ({ ridge: ridge.map(move), stairs: axis === 'x' ? stairs.map((stair) => ({ ...stair, left: shift(stair.left), right: shift(stair.right) })) : stairs })),
    decor: ranch.decor.map(move),
    fences: ranch.fences.map((row) => ({ ...row, from: move(row.from), to: move(row.to) })),
    scatter: ranch.scatter.flatMap((scatter) => stretchScatter(scatter, axis, edge, extra)),
    mist: ranch.mist.map((zone) => ({ ...zone, ...move(zone) })),
    grounds: ranch.grounds.map(move),
    shafts: ranch.shafts.map(move),
    daylight: ranch.daylight && axis === 'y' ? { from: shift(ranch.daylight.from), to: shift(ranch.daylight.to) } : ranch.daylight,
    decks: ranch.decks.map((deck) => ({ ...deck, ...move(deck) })),
    spawn: move(ranch.spawn),
    view: move(ranch.view),
  };
}

/** Sol dessiné pour la bande ajoutée ; `undefined` en dehors d'elle. */
function tileOfBand(tiles: readonly SoilKind[], axis: Axis, at: number, count: number, index: number, { cols }: RanchConfig): SoilKind | undefined {
  const [col, row] = [index % cols, Math.floor(index / cols)];
  const depth = (axis === 'x' ? col : row) - at;
  if (depth < 0 || depth >= count) return undefined;
  return axis === 'x' ? tiles[row * count + depth] : tiles[depth * cols + col];
}

function insertTiles({ tiles, cols, rows }: RanchConfig, axis: Axis, at: number, count: number): SoilKind[] {
  const lines = Array.from({ length: rows }, (_, row) => tiles.slice(row * cols, (row + 1) * cols));
  if (axis === 'y') return [...lines.slice(0, at), ...Array.from({ length: count }, () => lines[at]!), ...lines.slice(at)].flat();
  return lines.flatMap((line) => [...line.slice(0, at), ...Array.from({ length: count }, () => line[at]!), ...line.slice(at)]);
}

/** Un semis à cheval garde ses objets d'origine, de part et d'autre ; un second semis remplit la bande ajoutée. */
function stretchScatter(scatter: DecorScatter, axis: Axis, at: number, size: number): DecorScatter[] {
  const { x, y, width, height, gaps } = scatter;
  const from = spread(scatter, { x, y });
  const to = spread(scatter, { x: x + width, y: y + height });
  const widened = { ...scatter, gaps: [...gaps, { axis, at, size }] };
  if (from[axis] >= at || to[axis] <= at) return [widened];
  const strip: Rect = { ...from, width: to.x - from.x, height: to.y - from.y, [axis]: at, [axis === 'x' ? 'width' : 'height']: size };
  return [widened, { ...scatter, ...strip, gaps: [], seed: scatter.seed * 31 + at }];
}

/** Où se retrouve un point d'un semis, une fois les agrandissements insérés. */
export function spread({ gaps }: Pick<DecorScatter, 'gaps'>, point: Point): Point {
  const moved = { x: point.x, y: point.y };
  for (const { axis, at, size } of gaps) if (moved[axis] >= at) moved[axis] += size;
  return moved;
}

function holds(pond: Rect, index: number, { cols, tileSize }: RanchConfig): boolean {
  const u = (((index % cols) + 0.5) * tileSize - pond.x - pond.width / 2) / (pond.width / 2);
  const v = ((Math.floor(index / cols) + 0.5) * tileSize - pond.y - pond.height / 2) / (pond.height / 2);
  return u * u + v * v <= 1;
}

function crosses(trail: Rect, index: number, { cols, tileSize }: RanchConfig): boolean {
  const [x, y] = [((index % cols) + 0.5) * tileSize, (Math.floor(index / cols) + 0.5) * tileSize];
  return x > trail.x && x < trail.x + trail.width && y > trail.y && y < trail.y + trail.height;
}
