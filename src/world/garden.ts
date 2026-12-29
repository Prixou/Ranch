import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import type { Area, DecorDef, DecorPlacement, DecorRecord, ExpansionDef, GardenRecord, ItemCatalog, Placement, Point, Rect } from '../core/types';
import { cellSpot, EASE, easeBeside, middleOf, TRIM } from './cells';
import { colliders } from './decor';
import { carry } from './expansion';
import { turned, type DecorInstance } from './things';
import type { World } from './world';

/** Un joueur qui n'a encore rien cueilli reçoit un conseil après ce délai, en secondes. */
const HINT_DELAY = 25;
/** Deux décorations ne se posent pas exactement au même endroit. */
const ELBOW_ROOM = 5;
/** Place que l'on garde devant une ouverture. */
const DOORSTEP = 26;
/** Et devant la porte de l'auberge, autour du seuil : qui arrive s'y arrête et y pose son bagage. */
const PORCH: Rect = { x: -46, y: -34, width: 100, height: 46 };
/** Les baies d'un même arbre mûrissent l'une après l'autre. */
const LAG_PER_SPOT = 0.08;
/** L'herbe qui se fauche et se sème. */
export const GRASS = 'tall_grass';
/** Portée d'un coup de faux ou d'une poignée de graines, en pixels du monde. */
export const BRUSH = { mow: 17, sow: 14 };
/** Écart entre deux touffes semées, et combien il peut y en avoir. */
const TUFT_GAP = 13;
const MAX_TUFTS = 1500;
/** Décalages essayés pour faire tenir un meuble que l'on tourne, du plus proche au plus loin. */
const NUDGES = [0, 8, 16, 24, 32].flatMap((far) => (far === 0 ? [[0, 0]] : [[0, far], [0, -far], [far, 0], [-far, 0], [far, far], [-far, far], [far, -far], [-far, -far]])) as [number, number][];
/** Un arbre ne se touche qu'autour de son tronc et de sa cime : ses coins sont vides. */
const TRUNK = { taller: 60, share: 0.55 };

/** Ce que le joueur cultive et installe : le panier de baies, les arbres qui en portent et les décorations posées. */
export class Garden {
  berries = 0;
  /** Baies cueillies depuis le début de la partie. */
  harvested = 0;
  /** Nombre d'agrandissements achetés. */
  expansions = 0;
  private records: DecorRecord[] = [];
  /** Décor d'origine qui n'est plus à sa place, par clé. */
  private cleared = new Map<string, DecorPlacement>();
  private sown: Point[] = [];
  /** Le terrain vient de s'agrandir : on oublie ce qui n'y correspond plus. */
  private isShifted = false;
  /** Décoration en main : elle compte toujours parmi `records`, mais n'est plus au sol. */
  private lifted: DecorRecord | null = null;
  /** Maturité de chaque baie, de 0 à 1, par arbre. */
  private readonly growth = new Map<string, number[]>();
  /** Temps passé loin du ranch, que les arbres rattrapent au retour. */
  private absence = 0;
  /** Décorations tout juste posées, que personne n'a encore essayées, avec l'heure de leur pose. */
  readonly novelties = new Map<DecorRecord, number>();
  private hintIn = HINT_DELAY;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    /** Décorations reçues au moins une fois, avec le nombre d'exemplaires rangés ; le ranch et la maison ont la même réserve. */
    readonly souvenirs = new Map<string, number>(),
  ) {}

  get count(): number {
    return this.records.length;
  }

  /** Remplace tout le jardin ; le monde doit ensuite être reconstruit. */
  restore(saved: GardenRecord | null, absence = 0): void {
    this.berries = saved?.berries ?? 0;
    this.harvested = saved?.harvested ?? 0;
    this.expansions = saved?.expansions ?? 0;
    this.records = (saved?.decor ?? []).map((record) => ({ ...record }));
    this.cleared = new Map((saved?.cleared ?? []).map((place) => [keyOf(place.item, place), { ...place }]));
    this.sown = (saved?.sown ?? []).map((point) => ({ ...point }));
    this.isShifted = false;
    this.lifted = null;
    this.novelties.clear();
    this.absence = absence;
    this.hintIn = HINT_DELAY;
    this.souvenirs.clear();
    for (const [id, count] of Object.entries(saved?.souvenirs ?? {})) this.souvenirs.set(id, count);
    this.growth.clear();
    for (const [key, ripeness] of Object.entries(saved?.trees ?? {})) this.growth.set(key, [...ripeness]);
  }

  /** Installe ces décorations sans toucher à la réserve ; le monde doit ensuite être reconstruit. */
  arrange(records: readonly DecorRecord[]): void {
    this.records = records.map((record) => ({ ...record }));
  }

  snapshot(): GardenRecord {
    const trees = [...this.growth].map(([key, ripeness]) => [key, ripeness.map((value) => Math.round(value * 1000) / 1000)]);
    return { berries: this.berries, harvested: this.harvested, expansions: this.expansions, decor: this.records, cleared: [...this.cleared.values()], sown: this.sown, trees: Object.fromEntries(trees), souvenirs: Object.fromEntries(this.souvenirs) };
  }

  /** Le décor de la carte, sans ce que le joueur en a retiré et avec ce qu'il a posé ; les arbres retrouvent leurs baies. */
  furnish(natural: readonly DecorInstance[], items: ItemCatalog): DecorInstance[] {
    const gone = new Set<string>();
    const decor = natural.filter(({ def, x, y }) => {
      const key = keyOf(def.id, { x, y });
      if (!this.cleared.has(key)) return true;
      gone.add(key);
      return false;
    });
    if (this.isShifted) for (const key of [...this.cleared.keys()]) if (!gone.has(key)) this.cleared.delete(key);
    this.isShifted = false;
    const grass = items.decorations.get(GRASS);
    if (grass) for (const seed of this.sown) decor.push({ def: grass, x: seed.x, y: seed.y, isWild: true, seed });
    for (const record of this.records) {
      const def = record === this.lifted ? undefined : items.decorations.get(record.item);
      if (def) decor.push({ def: turned(def, record.turn), x: record.x, y: record.y, own: record });
    }
    for (const instance of decor) this.awaken(instance);
    this.grow(decor, this.absence);
    this.absence = 0;
    return decor;
  }

  /** `growing` : temps ressenti par les arbres, plus long sous la pluie. */
  update(dt: number, growing = dt): void {
    this.grow(this.world.decor, growing);
    if (this.harvested > 0 || this.hintIn <= 0) return;
    this.hintIn -= dt;
    if (this.hintIn <= 0 && this.world.decor.some(isRipe)) this.events.emit('harvestReady', undefined);
  }

  /** Rattrape le temps passé loin du ranch. */
  catchUp(seconds: number): void {
    this.grow(this.world.decor, seconds);
  }

  // ── Récolte ────────────────────────────────────────────────────────────────

  /** Arbre portant des baies mûres sous un point du monde. */
  treeAt(point: Point): DecorInstance | null {
    return this.topmost(point, isRipe);
  }

  /** Cueille les baies mûres de l'arbre visé ; renvoie leur nombre. */
  harvestAt(point: Point): number {
    const tree = this.treeAt(point);
    if (!tree?.growth || !tree.def.harvest) return 0;
    const bounds = this.world.boundsOf(tree.def, tree);
    let picked = 0;
    tree.def.harvest.spots.forEach((spot, i) => {
      if (tree.growth![i]! < 1) return;
      tree.growth![i] = 0;
      const ground = { x: bounds.x + spot.x * tree.def.scale, y: tree.y };
      this.world.fly(this.world.foodDef(tree.def.harvest!.item), ground, tree.y - bounds.y - spot.y * tree.def.scale, picked++);
    });
    this.berries += picked;
    this.harvested += picked;
    this.world.playSound('pickup', 1.4);
    this.events.emit('berriesHarvested', { count: picked, isFirst: this.harvested === picked });
    this.events.emit('berriesChanged', undefined);
    return picked;
  }

  // ── Cadeaux ────────────────────────────────────────────────────────────────

  receiveBerries(count: number): void {
    this.berries += count;
    this.events.emit('berriesChanged', undefined);
  }

  receiveSouvenir(id: string): void {
    this.souvenirs.set(id, this.stockOf(id) + 1);
    this.events.emit('berriesChanged', undefined);
  }

  /** Exemplaires d'un souvenir prêts à être posés. */
  stockOf(id: string): number {
    return this.souvenirs.get(id) ?? 0;
  }

  // ── Décoration ─────────────────────────────────────────────────────────────

  /** Décoration du joueur sous un point du monde ; la plus proche de l'écran l'emporte. */
  ownAt(point: Point): DecorInstance | null {
    return this.topmost(point, ({ own }) => own !== undefined);
  }

  /** Ce que l'on peut prendre sous ce point : une décoration du joueur, ou un décor d'origine. L'herbe, elle, se fauche. */
  pieceAt(point: Point): DecorInstance | null {
    return this.topmost(point, (instance) => instance.own !== undefined || (this.isNatural(instance) && instance.def.id !== GRASS));
  }

  private isNatural({ own, def }: DecorInstance): boolean {
    return !own && !def.isFixed && this.world.wall === 0;
  }

  /** Un décor d'origine devient une décoration du joueur, là où il est. */
  adopt(instance: DecorInstance): DecorRecord {
    if (instance.own) return instance.own;
    const record: DecorRecord = { item: instance.def.id, x: instance.x, y: instance.y };
    this.cleared.set(keyOf(record.item, record), { ...record });
    this.records.push(record);
    instance.own = record;
    return record;
  }

  /** Vrai si le ranch n'est plus comme au premier jour. */
  get isAltered(): boolean {
    return this.cleared.size > 0 || this.sown.length > 0;
  }

  /** Remet tout le décor d'origine à sa place ; ce qui en avait été rangé ou déplacé y retourne. Le monde doit ensuite être reconstruit. */
  recover(): void {
    for (const { item, x, y } of this.cleared.values()) {
      if (item === GRASS) continue;
      if (this.stockOf(item) > 0) this.souvenirs.set(item, this.stockOf(item) - 1);
      else {
        const moved = this.records.filter((record) => record.item === item).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
        this.records = this.records.filter((record) => record !== moved);
      }
    }
    this.cleared.clear();
    this.sown = [];
  }

  /** Le terrain s'agrandit : ce qui en avait été retiré se décale avec lui. */
  follow(expansion: ExpansionDef, tileSize: number): void {
    const places = [...this.cleared.values()];
    // Au bord de la coupe, une touffe a pu suivre l'un ou l'autre côté : on garde les deux, et le terrain tranche.
    const near = ({ x, y }: Point): boolean => Math.abs((expansion.insert.axis === 'x' ? x : y) - expansion.insert.at * tileSize) < tileSize * 4;
    const { axis, count } = expansion.insert;
    const moved = places.flatMap((place) => {
      const shifted = { ...place, [axis]: place[axis] + count * tileSize };
      return near(place) ? [place, shifted] : [{ ...place, ...carry(place, [expansion], tileSize) }];
    });
    this.cleared = new Map(moved.map((place) => [keyOf(place.item, place), place]));
    this.isShifted = true;
  }

  // ── Herbe ──────────────────────────────────────────────────────────────────

  /** Fauche les touffes autour d'un point ; renvoie leur nombre. */
  mow(at: Point): number {
    const { world } = this;
    const cut = new Set(world.decor.filter(({ def, x, y }) => def.id === GRASS && Math.hypot(x - at.x, (y - 6 - at.y) * 1.2) < BRUSH.mow));
    if (cut.size === 0) return 0;
    for (const { x, y, seed } of cut) {
      if (!seed) this.cleared.set(keyOf(GRASS, { x, y }), { item: GRASS, x, y });
      world.clip({ x, y });
    }
    const seeds = new Set([...cut].map(({ seed }) => seed));
    this.sown = this.sown.filter((seed) => !seeds.has(seed));
    world.decor = world.decor.filter((instance) => !cut.has(instance));
    return cut.size;
  }

  /** Sème de l'herbe autour d'un point, là où il y a la place ; renvoie le nombre de touffes. */
  sow(at: Point): number {
    const { world } = this;
    const def = world.decorDef(GRASS);
    if (!def || this.sown.length >= MAX_TUFTS) return 0;
    const [zones, tufts] = [colliders(world.decor), world.decor.filter((decor) => decor.def.id === GRASS)];
    let count = 0;
    for (let i = 0; i < 6; i++) {
      const [angle, reach] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * BRUSH.sow];
      const seed = { x: Math.round(at.x + Math.cos(angle) * reach), y: Math.round(at.y + 6 + Math.sin(angle) * reach) };
      const isTight = tufts.some(({ x, y }) => Math.hypot(x - seed.x, (y - seed.y) * 1.3) < TUFT_GAP);
      if (isTight || !world.terrain.isLand(seed.x, seed.y) || world.terrain.coverage('path', seed.x, seed.y) > 0.4 || zones.some((zone) => overlaps(zone, { x: seed.x - 5, y: seed.y - 2, width: 10, height: 4 }))) continue;
      const tuft: DecorInstance = { def, x: seed.x, y: seed.y, isWild: true, seed, rustle: 0.35 };
      this.sown.push(seed);
      tufts.push(tuft);
      world.decor.push(tuft);
      count++;
    }
    return count;
  }

  /** Aligne le pied d'un objet : sur sa propre grille s'il en a une, ou au milieu des cases qu'il occupe. */
  align(def: DecorDef, at: Point, placement: Placement = 'free'): Point {
    if (placement === 'cells') return cellSpot(this.world, def, middleOf(this.world, def, at));
    const step = Math.max(1, def.grid);
    return { x: Math.round(at.x / step) * step, y: Math.round(at.y / step) * step };
  }

  /** Où poser cet objet quand on montre ce point : son pied y va, ou bien il se place dans cette case. */
  aim(def: DecorDef, at: Point, placement: Placement = 'free'): Point {
    return placement === 'cells' ? cellSpot(this.world, def, at) : this.align(def, at);
  }

  /** Vrai si l'on peut poser cet objet ici : sur la terre ferme de l'enclos, sans empiéter sur un autre. Case par case, on peut se serrer un peu : deux voisins se touchent. */
  canPlace(def: DecorDef, at: Point, placement: Placement = 'free'): boolean {
    const { terrain, decor, wall, spawn } = this.world;
    const isCelled = placement === 'cells';
    if (wall > 0 && !this.fitsRoom(def, at, isCelled ? EASE.before : 0)) return false;
    if (def.mount === 'wall') return true;
    const reach = Math.max(0, (def.collider?.width ?? 0) / 2 - (isCelled ? EASE.wall : 0));
    const isAfloat = AFLOAT.has(def.id);
    if (isAfloat ? terrain.coverage('water', at.x, at.y) < (def.isFlat ? 0.7 : 0.1) : ![at.x - reach, at.x, at.x + reach].every((x) => terrain.isLand(x, at.y))) return false;
    // Case par case, un pot se pose au milieu d'une dalle.
    if (decor.some((other) => Math.hypot(other.x - at.x, other.y - at.y) < ELBOW_ROOM && !(isCelled && other.def.isFlat !== def.isFlat))) return false;
    const [solid] = colliders([{ def, ...at }]);
    const footprint = solid && (isCelled ? shrunk(solid, easeBeside(solid.width), EASE.before) : solid);
    if (footprint && wall === 0 && overlaps({ ...PORCH, shape: 'rect', x: spawn.x + PORCH.x, y: spawn.y + PORCH.y }, footprint)) return false;
    return !colliders(decor).some((zone) => (footprint ? overlaps(zone, footprint) : overlaps(zone, { ...at, width: 0, height: 0 })));
  }

  /** Dans la maison : les tableaux tiennent sur le mur sans se chevaucher, le reste sur le plancher, et l'on passe toujours d'une pièce à l'autre. */
  fitsRoom(def: DecorDef, at: Point, ease = 0): boolean {
    const { rooms, decor, wall } = this.world;
    const room = rooms?.areas.find(({ x, y, width, height }) => at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height);
    if (!rooms || !room) return false;
    const box = this.world.boundsOf(def, at);
    const isWide = def.mount === 'wall' || def.isFlat;
    if (isWide && (box.x < room.x || box.x + box.width > room.x + room.width)) return false;
    const [solid] = colliders([{ def, ...at }]);
    const taken = def.mount === 'wall' ? box : solid;
    if (taken && rooms.passages.some(({ x, y, width, height }) => overlaps({ shape: 'rect', x: x - DOORSTEP, y: y - DOORSTEP / 2, width: width + DOORSTEP * 2, height: height + DOORSTEP }, taken))) return false;
    if (def.mount === 'wall') return box.y >= room.y + TRIM.top && at.y <= room.y + wall - TRIM.bottom && !decor.some((other) => other.def.mount === 'wall' && overlaps({ shape: 'rect', ...this.world.boundsOf(other.def, other) }, shrunk(box, ease, ease)));
    return at.y - (def.isFlat ? box.height : (def.collider?.height ?? 0)) >= room.y + wall;
  }

  place(record: DecorRecord): void {
    this.records.push(record);
    this.souvenirs.set(record.item, Math.max(0, this.stockOf(record.item) - 1));
    this.novelties.set(record, this.world.time);
    // Un arbre fraîchement planté commence sans aucune baie.
    this.growth.delete(keyOf(record.item, record));
    this.install(record, 0);
  }

  /** Retire une décoration, qui retourne en réserve. */
  remove(record: DecorRecord): void {
    this.souvenirs.set(record.item, this.stockOf(record.item) + 1);
    this.novelties.delete(record);
    this.records = this.records.filter((other) => other !== record);
    this.growth.delete(keyOf(record.item, record));
    this.uninstall(record);
  }

  /** Prend une décoration en main pour la déplacer ; `putDown` la repose. */
  lift(record: DecorRecord): void {
    this.lifted = record;
    this.uninstall(record);
  }

  putDown(at: Point): void {
    const { lifted: record } = this;
    if (!record) return;
    this.lifted = null;
    const before = keyOf(record.item, record);
    const ripeness = this.growth.get(before);
    this.growth.delete(before);
    record.x = at.x;
    record.y = at.y;
    if (ripeness) this.growth.set(keyOf(record.item, record), ripeness);
    this.install(record, 0);
  }

  /** Tourne une décoration d'un quart de tour, sur place ou juste à côté ; faux si rien ne tient ici. */
  turn(record: DecorRecord, placement: Placement = 'free'): boolean {
    const base = this.world.decorDef(record.item);
    const before = this.world.defOf(record);
    if (!base || !before) return false;
    const { x, y, turn: from = 0 } = record;
    const count = base.turns.length + 1;
    this.lift(record);
    for (let step = 1; step < count; step++) {
      const turn = (from + step) % count;
      const def = turned(base, turn);
      // Il pivote autour de son milieu, pas de son pied.
      const middle = { x, y: y + ((def.collider?.height ?? 0) - (before.collider?.height ?? 0)) / 2 };
      const spot = NUDGES.map(([dx, dy]) => this.align(def, { x: middle.x + dx, y: middle.y + dy }, placement)).find((at) => this.canPlace(def, at, placement));
      if (!spot) continue;
      record.turn = turn;
      this.putDown(spot);
      return true;
    }
    this.putDown({ x, y });
    return false;
  }

  private install(record: DecorRecord, ripeness: number): void {
    const def = this.world.defOf(record);
    if (!def) return;
    const instance: DecorInstance = { def, x: record.x, y: record.y, own: record };
    this.awaken(instance, ripeness);
    this.world.decor.push(instance);
    // Un objet que l'on traverse ne change rien aux chemins.
    if (def.collider) this.world.rebuild();
  }

  private uninstall(record: DecorRecord): void {
    const { world } = this;
    const instance = world.decor.find(({ own }) => own === record);
    world.decor = world.decor.filter((other) => other !== instance);
    if (instance?.def.collider) world.rebuild();
  }

  /** Relie un arbre à la maturité de ses baies ; un arbre jamais vu en est couvert. */
  private awaken(instance: DecorInstance, ripeness = 1): void {
    const { harvest } = instance.def;
    if (!harvest) return;
    const key = keyOf(instance.def.id, instance);
    const known = this.growth.get(key) ?? [];
    instance.growth = harvest.spots.map((_, i) => known[i] ?? ripeness);
    this.growth.set(key, instance.growth);
  }

  private grow(decor: readonly DecorInstance[], seconds: number): void {
    for (const { def, growth } of decor) {
      if (!growth || !def.harvest) continue;
      for (let i = 0; i < growth.length; i++) growth[i] = Math.min(1, growth[i]! + (seconds / def.harvest.growSeconds) * Math.max(0.3, 1 - i * LAG_PER_SPOT));
    }
  }

  private topmost(point: Point, accept: (instance: DecorInstance) => boolean): DecorInstance | null {
    let found: DecorInstance | null = null;
    for (const instance of this.world.decor) {
      if (!accept(instance) || (found && !isAbove(instance, found))) continue;
      const { x: left, y, width: full, height } = this.world.boundsOf(instance.def, instance);
      const width = instance.own || height < TRUNK.taller ? full : full * TRUNK.share;
      const x = left + (full - width) / 2;
      if (point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height) found = instance;
    }
    return found;
  }
}

/** Ce qui pousse dans l'eau, ou au bord. */
const AFLOAT: ReadonlySet<string> = new Set(['lily_pad', 'reeds']);

const keyOf = (item: string, { x, y }: Point): string => `${item}@${Math.round(x)},${Math.round(y)}`;

/** Un tapis passe toujours sous ce qu'on y pose. */
const isAbove = (one: DecorInstance, other: DecorInstance): boolean => (one.def.isFlat === other.def.isFlat ? one.y > other.y : other.def.isFlat);

const isRipe = ({ growth }: DecorInstance): boolean => growth?.some((value) => value >= 1) ?? false;

/** Le même, un peu rentré de tous les côtés. */
const shrunk = ({ x, y, width, height }: Rect, beside: number, before: number): Rect => {
  const [dx, dy] = [Math.min(beside, width / 2 - 0.5), Math.min(before, height / 2 - 0.5)];
  return { x: x + dx, y: y + dy, width: width - dx * 2, height: height - dy * 2 };
};

const overlaps = (zone: Area, other: Rect): boolean =>
  other.x < zone.x + zone.width && other.x + other.width > zone.x && other.y < zone.y + zone.height && other.y + other.height > zone.y;
