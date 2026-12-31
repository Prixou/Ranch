import type { SpriteBank } from '../assets/bank';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { shuffled } from '../core/math';
import type { Area, CreatureRecord, DecorDef, DecorRecord, Feature, GameContent, HomeRecord, Point, RanchConfig, Rect, Room } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { Renderer, type ViewState } from '../render/renderer';
import { RoomLayer } from '../render/room';
import { Actor } from '../world/actor';
import type { DayClock } from '../world/clock';
import type { DecorInstance } from '../world/things';
import { World } from '../world/world';

/** Au-delà de cette carrure, un animal ne passe pas la porte. */
const DOORWAY = 30;
/** Bord que l'on garde autour de la pièce en choisissant le zoom, en pixels du monde. */
const FRAME = 24;
/** On ne marche pas le nez contre les murs. */
const MARGIN = 8;
/** Les pièces d'avant que les sauvegardes ne notent leur plan. */
const FIRST_PLAN: readonly Room[] = ([['main', 0, 0, 14, 13], ['bedroom', 15, 0, 12, 10], ['kitchen', 15, 11, 12, 9], ['veranda', 28, 0, 11, 10], ['guest', 28, 11, 11, 9]] as const).map(([id, x, y, cols, rows]) => ({ id, x: x * 32, y: y * 32, width: cols * 32, height: rows * 32 }));
/** Où pousser un meuble gêné : de demi-case en demi-case, au plus près d'abord. */
const ASIDE = Array.from({ length: 17 * 17 }, (_, i) => [((i % 17) - 8) * 16, (Math.floor(i / 17) - 8) * 16] as const).sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d));
/** Épaisseur d'un mur entre deux pièces voisines. */
const THICKNESS = 32;
/** De quoi amener le mur du fond et la porte loin des boutons. */
const OVERSCROLL = 70;

/** L'intérieur de la maison : un petit monde à part, avec les meubles du joueur et quelques animaux du ranch. */
export class House {
  readonly world: World;
  readonly renderer: Renderer;

  constructor(
    private readonly home: HomeRecord,
    private readonly content: GameContent,
    private readonly sprites: SpriteBank,
    events: EventBus<GameEvents>,
    diagnostics: Diagnostics,
    canvas: HTMLCanvasElement,
    /** Heure du ranch : elle continue de passer. */
    private readonly clock: DayClock,
    /** Décorations en réserve, les mêmes qu'au ranch. */
    stock: Map<string, number>,
    /** Les animaux du ranch, parmi lesquels quelques-uns entrent se reposer. */
    residents: readonly CreatureRecord[],
    { ambience, unlocked, happinessLimit }: { ambience: boolean; unlocked: ReadonlySet<Feature>; happinessLimit: number },
  ) {
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    bus.on('happinessChanged', (change) => events.emit('happinessChanged', change));
    bus.on('friendshipChanged', (change) => events.emit('friendshipChanged', change));
    bus.on('decorTried', (trial) => events.emit('decorTried', trial));
    this.world = new World({ ...content, ranch: roomOf(content, home.level) }, sprites, bus, diagnostics, stock);
    this.world.ambience = ambience;
    this.world.unlocked = unlocked;
    this.world.happinessLimit = happinessLimit;
    this.world.sky.enabled = false;
    this.world.clock.hour = clock.hour;
    this.world.clock.day = clock.day;
    this.followRooms();
    const crowded = this.settle(stock);
    this.world.garden.arrange(home.decor);
    this.makeRoom(crowded);
    this.world.rebuild();
    this.renderer = new Renderer(canvas, this.world, sprites, (bank) => this.paintRoom(bank));
    const { camera } = this.renderer;
    const { width, height } = content.home.levels[0]!.rooms[0]!;
    const [main] = levelOf(content, home.level).rooms;
    camera.resize(canvas.width, canvas.height);
    camera.overscroll = OVERSCROLL;
    // La pièce des débuts tient à peu près à l'écran ; ce que l'on ajoute ensuite se parcourt, à la même échelle.
    camera.zoomTo(Math.max(camera.zoom - 1, Math.round(Math.min(canvas.width / (width + FRAME), canvas.height / (height + FRAME)))));
    camera.centerOn({ x: main!.x + main!.width / 2, y: main!.y + main!.height / 2 });
    this.invite(residents);
  }

  update(dt: number): void {
    this.renderer.camera.update(dt);
    this.world.update(dt);
    this.clock.hour = this.world.clock.hour;
    this.clock.day = this.world.clock.day;
  }

  render(view: ViewState): void {
    this.renderer.draw(view);
  }

  /** La porte ou l'ordinateur, si l'on touche l'un des deux. */
  fixtureAt(point: Point): 'door' | 'computer' | null {
    const { door, computer } = this.content.home;
    const at = ({ def, x, y, own }: DecorInstance): boolean => {
      const box = this.world.boundsOf(def, { x, y });
      return !own && point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
    };
    const found = this.world.decor.find(at)?.def.id;
    return found === undefined ? null : found === door ? 'door' : found === computer?.item ? 'computer' : null;
  }

  /** Change le papier peint ou le sol. */
  paper({ id, mount }: DecorDef): void {
    if (mount === 'wallpaper') this.home.wall = id;
    else if (mount === 'floor') this.home.floor = id;
    this.renderer.refresh(this.sprites);
  }

  /** Celui qui n'est plus au ranch ne reste pas ici non plus. */
  sync(active: readonly CreatureRecord[]): void {
    for (const { uid } of [...this.world.actors]) if (!active.some((record) => record.uid === uid)) this.world.removeActor(uid);
  }

  /** Note où sont les meubles. */
  record(): void {
    this.home.decor = this.world.garden.snapshot().decor.map((piece) => ({ ...piece }));
  }

  /** Le plan a changé : chaque meuble suit sa pièce ; celui dont la pièce n'existe pas (encore) se retrouve dehors. */
  private followRooms(): void {
    const { home } = this;
    const { rooms } = levelOf(this.content, home.level);
    const before = home.rooms ?? FIRST_PLAN;
    home.decor = home.decor.map((piece) => {
      const from = before.find(({ x, y, width, height }) => piece.x >= x && piece.x <= x + width && piece.y >= y && piece.y <= y + height);
      const to = rooms.find(({ id }) => id === from?.id);
      return from && to ? { ...piece, x: piece.x + to.x - from.x, y: piece.y + to.y - from.y } : { ...piece, x: -1, y: -1 };
    });
    home.rooms = rooms.map((room) => ({ ...room }));
  }

  /** Met en réserve les meubles qui n'ont plus leur place là où ils sont, et dit lesquels. */
  private settle(stock: Map<string, number>): DecorRecord[] {
    const crowded: DecorRecord[] = [];
    this.home.decor = this.home.decor.filter((piece) => {
      const def = this.world.defOf(piece);
      if (!def || this.world.garden.fitsRoom(def, piece)) return true;
      stock.set(piece.item, (stock.get(piece.item) ?? 0) + 1);
      if (piece.x >= 0) crowded.push(piece);
      return false;
    });
    return crowded;
  }

  /** Une ouverture percée là où était un meuble ? Il se décale un peu, s'il y a de la place. */
  private makeRoom(crowded: readonly DecorRecord[]): void {
    const { garden } = this.world;
    for (const piece of crowded) {
      const def = this.world.defOf(piece);
      const spot = def && ASIDE.map(([dx, dy]) => garden.align(def, { x: piece.x + dx, y: piece.y + dy })).find((at) => garden.canPlace(def, at));
      if (spot) garden.place({ ...piece, ...spot });
    }
  }

  private invite(residents: readonly CreatureRecord[]): void {
    const { terrain, actors } = this.world;
    const { wall } = this.content.home;
    const { residents: places, rooms } = levelOf(this.content, this.home.level);
    for (const record of shuffled(residents)) {
      const species = this.content.species.get(record.speciesId);
      if (actors.length >= places) return;
      if (!species || species.hitboxRadius > DOORWAY) continue;
      // Chacun son tour, ils se répartissent dans les pièces.
      const { x, y, width, height } = rooms[actors.length % rooms.length]!;
      const middle = { x: x + width / 2, y: y + (height + wall) / 2 };
      const spot = terrain.randomWalkable(middle, 10, Math.min(width, height - wall) / 2) ?? terrain.nearestWalkable(middle);
      const actor = Object.assign(new Actor(record, species), spot);
      actor.direction = 'down';
      actors.push(actor);
    }
  }

  private paintRoom(bank: SpriteBank): RoomLayer {
    const { items, home } = this.content;
    const image = (id: string | null, original: string) => {
      const def = items.decorations.get(id ?? original) ?? items.decorations.get(original);
      return def ? bank.item(def).image : null;
    };
    return new RoomLayer({ ...levelOf(this.content, this.home.level), wall: home.wall }, image(this.home.wall, home.wallpaper), image(this.home.floor, home.floor));
  }
}

export const levelOf = ({ home }: GameContent, level: number) => home.levels[Math.min(level, home.levels.length) - 1]!;

/** Les murs de côté, coupés aux ouvertures, et les montants de celles-ci : on garde ses distances, sans gêner les meubles que l'on pousse contre. */
function wallsOf(rooms: readonly Rect[], passages: readonly Rect[]): Area[] {
  const wall = (x: number, y: number, right: number, bottom: number): Area => ({ shape: 'rect', x, y, width: right - x, height: bottom - y });
  const isSide = ({ width, height }: Rect): boolean => height > width && width <= THICKNESS;
  const sides = rooms.flatMap(({ x, y, width, height }) =>
    [x, x + width].flatMap((edge) => {
      const gaps = passages.filter((passage) => isSide(passage) && (passage.x === edge || passage.x + passage.width === edge) && passage.y >= y && passage.y < y + height).sort((a, b) => a.y - b.y);
      const tops = [y, ...gaps.map((gap) => gap.y + gap.height)];
      return tops.map((top, i) => wall(edge - MARGIN, top, edge + MARGIN, gaps[i]?.y ?? y + height));
    }),
  );
  const jambs = passages.flatMap((passage) => {
    const { x, y, width, height } = passage;
    const [right, foot] = [x + width, y + height];
    return isSide(passage) ? [wall(x, y - MARGIN, right, y), wall(x, foot, right, foot + MARGIN)] : [wall(x - MARGIN, y, x, foot), wall(right, y, right + MARGIN, foot)];
  });
  return [...sides, ...jambs];
}

/** La maison, décrite comme une carte du jeu : un sol nu, sans saison, sans visiteurs. */
function roomOf({ ranch, home }: GameContent, level: number): RanchConfig {
  const { rooms, passages, decor } = levelOf({ home } as GameContent, level);
  const { tileSize, wall, computer, door } = home;
  const [main] = rooms as [Room];
  const [middle, foot] = [main.x + main.width / 2, main.y + main.height];
  const [cols, rows] = [Math.max(...rooms.map(({ x, width }) => x + width)) / tileSize, Math.max(...rooms.map(({ y, height }) => y + height)) / tileSize];
  return {
    ...ranch,
    cols,
    rows,
    tileSize,
    tiles: new Array(cols * rows).fill('ground'),
    shallows: 0,
    isFrozen: false,
    cliff: [],
    falls: [],
    summits: [],
    isSnowcapped: false,
    terraces: [],
    fences: [],
    scatter: [],
    mist: [],
    decks: [],
    expansions: [],
    indoorWall: wall,
    rooms: { areas: rooms, passages },
    walkableZones: [
      ...rooms.map(({ x, y, width, height }) => ({ shape: 'rect' as const, x: x + MARGIN, y: y + wall, width: width - MARGIN * 2, height: height - wall })),
      ...passages.map(({ x, y, width, height }) => ({ shape: 'rect' as const, x: x - MARGIN, y: y - MARGIN / 2, width: width + MARGIN * 2, height: height + MARGIN })),
    ],
    obstacles: wallsOf(rooms, passages),
    decor: [...(computer ? [{ ...computer, x: main.x + computer.x, y: main.y + computer.y }] : []), { item: door, x: middle, y: foot }],
    spawn: { x: middle, y: foot - tileSize },
    view: { x: middle, y: main.y + main.height / 2 },
    limits: { ...ranch.limits, decor },
    visitors: { ...ranch.visitors, enabled: false },
    eggs: { ...ranch.eggs, enabled: false },
    gifts: { ...ranch.gifts, enabled: false },
  };
}
