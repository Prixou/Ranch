import type { SpriteBank } from '../assets/bank';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { shuffled } from '../core/math';
import type { CreatureRecord, DecorDef, Feature, GameContent, HomeRecord, Point, RanchConfig, Rect } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { Renderer, type ViewState } from '../render/renderer';
import { RoomLayer } from '../render/room';
import { Actor } from '../world/actor';
import type { DayClock } from '../world/clock';
import type { DecorInstance } from '../world/things';
import { World } from '../world/world';

/** Au-delà de cette carrure, un Pokémon ne passe pas la porte. */
const DOORWAY = 30;
/** Bord que l'on garde autour de la pièce en choisissant le zoom, en pixels du monde. */
const FRAME = 24;
/** On ne marche pas le nez contre les murs. */
const MARGIN = 8;
/** De quoi amener le mur du fond et la porte loin des boutons. */
const OVERSCROLL = 70;

/** L'intérieur de la maison : un petit monde à part, avec les meubles du joueur et quelques Pokémon du ranch. */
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
    /** Pokémon du ranch, parmi lesquels quelques-uns entrent se reposer. */
    residents: readonly CreatureRecord[],
    { ambience, unlocked, happinessLimit }: { ambience: boolean; unlocked: ReadonlySet<Feature>; happinessLimit: number },
  ) {
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    bus.on('gaugesChanged', (change) => events.emit('gaugesChanged', change));
    bus.on('friendshipChanged', (change) => events.emit('friendshipChanged', change));
    bus.on('decorTried', (trial) => events.emit('decorTried', trial));
    this.world = new World({ ...content, ranch: roomOf(content, home.level) }, sprites, bus, diagnostics, stock);
    this.world.ambience = ambience;
    this.world.unlocked = unlocked;
    this.world.happinessLimit = happinessLimit;
    this.world.sky.enabled = false;
    this.world.clock.hour = clock.hour;
    this.world.clock.day = clock.day;
    this.settle(stock);
    this.world.garden.arrange(home.decor);
    this.world.rebuild();
    this.renderer = new Renderer(canvas, this.world, sprites, (bank) => this.paintRoom(bank));
    const { camera } = this.renderer;
    const { width, height } = content.home.levels[0]!.rooms[0]!;
    const [main] = levelOf(content, home.level).rooms;
    camera.resize(canvas.width, canvas.height);
    camera.overscroll = OVERSCROLL;
    // La pièce des débuts tient à peu près à l'écran ; ce que l'on ajoute ensuite se parcourt, à la même échelle.
    camera.zoomTo(Math.max(camera.zoom - 1, Math.round(Math.min(canvas.width / (width + FRAME), canvas.height / (height + FRAME)))));
    camera.centerOn({ x: main!.width / 2, y: main!.height / 2 });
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

  /** La porte ou le PC, si l'on touche l'un des deux. */
  fixtureAt(point: Point): 'door' | 'pc' | null {
    const { door, pc } = this.content.home;
    const at = ({ def, x, y, own }: DecorInstance): boolean => {
      const box = this.world.boundsOf(def, { x, y });
      return !own && point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
    };
    const found = this.world.decor.find(at)?.def.id;
    return found === undefined ? null : found === door ? 'door' : found === pc?.item ? 'pc' : null;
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

  /** Un meuble qui n'a plus sa place dans la pièce retourne en réserve. */
  private settle(stock: Map<string, number>): void {
    this.home.decor = this.home.decor.filter((piece) => {
      const def = this.world.defOf(piece);
      if (!def || this.world.garden.fitsRoom(def, piece)) return true;
      stock.set(piece.item, (stock.get(piece.item) ?? 0) + 1);
      return false;
    });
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

/** La maison, décrite comme une carte du jeu : un sol nu, sans saison, sans visiteurs. */
function roomOf({ ranch, home }: GameContent, level: number): RanchConfig {
  const { rooms, passages, decor } = levelOf({ home } as GameContent, level);
  const { tileSize, wall, pc, door } = home;
  const [main] = rooms as [Rect];
  const [cols, rows] = [Math.max(...rooms.map(({ x, width }) => x + width)) / tileSize, Math.max(...rooms.map(({ y, height }) => y + height)) / tileSize];
  return {
    ...ranch,
    cols,
    rows,
    tileSize,
    tiles: new Array(cols * rows).fill('ground'),
    shallows: 0,
    cliff: [],
    falls: [],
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
    obstacles: [],
    decor: [...(pc ? [pc] : []), { item: door, x: main.width / 2, y: main.height }],
    spawn: { x: main.width / 2, y: main.height - tileSize },
    view: { x: main.width / 2, y: main.height / 2 },
    limits: { ...ranch.limits, decor },
    visitors: { ...ranch.visitors, enabled: false },
    eggs: { ...ranch.eggs, enabled: false },
    gifts: { ...ranch.gifts, enabled: false },
  };
}
