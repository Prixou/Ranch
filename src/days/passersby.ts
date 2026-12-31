import { steer } from '../assets/pmd';
import { distance, pick, randomBetween } from '../core/math';
import type { Point, SpeciesDef } from '../core/types';
import type { Game } from '../game';
import { Acting, type Action } from '../story/acting';
import { TOURS } from '../secrets/hamlet';
import { FRIENDS, MIAOUSS, ROWS } from '../story/cast';
import type { Actor } from '../world/actor';
import { lengthOf, pointAt, trot } from '../world/duo';
import { familyRows, type Cast, type Walker } from '../world/partings';
import type { DecorInstance } from '../world/things';
import { cross } from './stroll';

/** La route, à partir du pied du poteau : on tient sa droite, un sens de chaque côté ; à l'ouest, elle descend un peu. */
const LANE = { toLeft: 27, toRight: 48, dip: 32, from: 110, to: 210, off: 44 } as const;
/** Le carrefour : personne ne s'y engage tant que quelqu'un vient au ranch ou en repart, du moins pas plus longtemps que ça, en secondes. */
const CROSSROADS = { half: 44, stop: 30, above: 150, patience: 8 } as const;
/** Allures, en pixels par seconde. */
const PACE = { walk: 52, trot: 66, run: 150 } as const;
/** Secondes entre deux passages : tant qu'il n'y a que la route, puis une fois le hameau remis à neuf. */
const REST = { road: [26, 55], hamlet: [14, 34] } as const;
/** Les heures où l'on marche sur la route, et où un Pokémon sauvage la traverse. */
const DAYTIME = { people: [7, 20], wild: [5.5, 22] } as const;
/** Les espèces que l'on peut croiser aujourd'hui ; ni trop grandes, ni aquatiques. */
const POOL = { count: 6, size: 1.1 } as const;
/** Une fois sur combien : c'est un Pokémon sauvage ; quelqu'un s'arrête voir l'étal ; il vient avec son Pokémon. */
const ODDS = { wild: { road: 0.5, hamlet: 0.35 }, browse: 0.7, pet: 0.65, pair: 0.5 } as const;
/** Les tours du monde de la marcheuse : jours entre deux passages, et ce qu'elle laisse à chaque fois, à cet endroit devant le poteau. */
const TOUR = { days: 2, stop: 15, pause: 0.5 } as const;
/** Le marchand : ses heures, sa place derrière l'étal, sur un petit marchepied, et celle de Miaouss, à côté. */
const SHOP = { hours: [8.5, 18], post: { x: 0, y: -10 }, corner: { x: -64, y: -13 }, cat: { x: -61, y: 9 }, client: 6, stool: 10, room: 70 } as const;
/** Secondes qu'il faut pour poser ses affaires, avant de ressortir. */
const SETTLING = 5;
/** Miaouss le suit à cette distance. */
const BEHIND = 26;
/** Il manque plus de tant d'heures depuis tout à l'heure : on était ailleurs, et chacun est déjà à sa place. */
const GAP = 0.4;

type Hours = readonly [number, number];

/** Quelqu'un du hameau : sa maison, sa porte, ses heures dehors, et où il s'occupe, à partir de ce dont il s'occupe. */
interface Resident {
  row: number;
  house: string;
  door: Point;
  hours: readonly Hours[];
  work: readonly { item: string; way: readonly Point[]; spots: readonly Point[] }[];
  isWatering?: boolean;
  /** Un livre à la main : il reste face à nous. */
  isReading?: boolean;
}

const RESIDENTS: readonly Resident[] = [
  { row: ROWS.granny, house: 'hamlet_child', door: { x: -30, y: -5 }, hours: [[7.5, 11.5], [15, 19]], isWatering: true, work: [{ item: 'veg_patch', way: [{ x: 62, y: 22 }], spots: [{ x: 12, y: 9 }, { x: -14, y: 9 }, { x: -38, y: 9 }] }] },
  // La chaumière est vide pour le moment : tant qu'elle n'est pas habitée, personne n'en sort.
  {
    row: ROWS.launderer,
    house: 'hamlet_thatch',
    door: { x: 19, y: -5 },
    hours: [[8.5, 12.5], [14, 18]],
    work: [
      { item: 'village_trough', way: [{ x: -44, y: 14 }], spots: [{ x: -12, y: 11 }, { x: 12, y: 11 }] },
      { item: 'hamlet_washing', way: [{ x: -56, y: 32 }], spots: [{ x: -34, y: 10 }, { x: 26, y: 10 }] },
    ],
  },
  // La tour aussi : le lecteur s'y installe, et lit devant sa porte.
  { row: ROWS.reader, house: 'hamlet_tower', door: { x: 19, y: -5 }, hours: [[9, 12.5], [14, 19.5]], isReading: true, work: [{ item: 'hamlet_tower', way: [], spots: [{ x: 46, y: 15 }, { x: -38, y: 16 }, { x: 4, y: 19 }] }] },
];

/** Quelqu'un d'un petit groupe : à quelle distance derrière le premier, et de quel côté. */
interface Member {
  who: Walker | Actor;
  lag: number;
  aside: number;
}

/**
 * La vie devant le ranch : on passe sur la route une fois l'arbre dégagé, puis, au hameau remis à neuf, un marchand tient son étal. Personne
 * n'entre ni ne demande quoi que ce soit ; ce que chacun a à montrer quand on le touche est dans src/secrets.
 */
export class Passersby extends Acting {
  /** Pour quel ranch, et quel hameau, ils sont là. */
  private stage: unknown[] = [];
  private hour = 0;
  /** Les espèces du jour. */
  private pool: readonly SpeciesDef[] = [];
  private day = -1;
  /** Quelqu'un vient d'emménager sous nos yeux : au prochain réveil du hameau, il est encore derrière sa porte. */
  newcomer: number | null = null;
  /** Un seul petit groupe à la fois dans chaque sens. */
  private readonly lanes = new Set<boolean>();

  constructor(private readonly game: Game) {
    super(game.world, game.content);
  }

  protected override get cast(): Cast {
    return this.world.roadside;
  }

  update(dt: number): void {
    const { clock, terrain } = this.world;
    const stage = [terrain, this.find('signpost') !== undefined, this.find('market_stall', 'market_stall_open') !== undefined, this.world.roadside];
    const skipped = (clock.hour - this.hour + 24) % 24;
    if (stage.some((one, i) => one !== this.stage[i]) || skipped > GAP) {
      this.stage = stage;
      this.start(stage[1] === true, stage[2] === true);
    }
    this.hour = clock.hour;
    this.advance(dt);
  }

  private find(...items: string[]): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => items.includes(def.id));
  }

  /** Chacun prend la place qu'il a à cette heure-ci. */
  private start(isOpen: boolean, isSettled: boolean): void {
    this.empty();
    this.lanes.clear();
    this.reset();
    if (isSettled) {
      this.aside(this.keepShop());
      for (const resident of RESIDENTS) this.aside(this.live(resident, resident.row === this.newcomer));
      this.newcomer = null;
    }
    if (isOpen) this.play(this.traffic(isSettled));
  }

  private isTime(...hours: readonly Hours[]): boolean {
    const { hour } = this.world.clock;
    return hours.some(([from, to]) => hour >= from && hour < to);
  }

  // ── La route ───────────────────────────────────────────────────────────────

  private *traffic(isSettled: boolean): Action {
    const place = isSettled ? 'hamlet' : 'road';
    yield* this.wait(randomBetween(3, 10));
    for (;;) {
      const isToRight = this.lanes.size > 0 ? !this.lanes.has(true) : Math.random() < 0.5;
      const isWild = Math.random() < ODDS.wild[place];
      if (!this.lanes.has(isToRight) && this.isTime(DAYTIME[isWild ? 'wild' : 'people'])) this.aside(isWild ? this.wander(isToRight) : this.stroll(isToRight, isSettled));
      const [least, most] = REST[place];
      yield* this.wait(randomBetween(least, most));
    }
  }

  /** Le trajet d'un bout à l'autre de la carte, dans ce sens. */
  private route(isToRight: boolean): Point[] {
    const { width } = this.world.terrain;
    const y = (this.find('signpost')?.y ?? 0) + (isToRight ? LANE.toRight : LANE.toLeft);
    const way = [{ x: -LANE.off, y: y + LANE.dip }, { x: LANE.from, y: y + LANE.dip }, { x: LANE.to, y }, { x: width + LANE.off, y }];
    return isToRight ? way : way.reverse();
  }

  /** Des gens qui se promènent, souvent avec un Pokémon ; ils s'arrêtent parfois devant l'étal. */
  private *stroll(isToRight: boolean, isSettled: boolean): Action {
    this.lanes.add(isToRight);
    const route = this.route(isToRight);
    const [start] = route as [Point];
    const rows = this.someone(isToRight);
    const isCaptain = rows.includes(ROWS.bulbizarreHome);
    const isOnTour = rows.includes(ROWS.walker);
    const pet = isCaptain || Math.random() < ODDS.pet ? yield* this.summon({ speciesId: isCaptain ? FRIENDS.bulbizarre : this.today().id, variant: false }) : undefined;
    const people = rows.map((row) => this.person(row, start, isToRight ? 2 : 6));
    const group: Member[] = people.map((who, i) => ({ who, lag: i * 17, aside: i * -7 }));
    if (pet) group.push({ who: this.friend(pet.id, start), lag: 32 + (people.length - 1) * 16, aside: -2 });
    const stall = isSettled ? this.find('market_stall', 'market_stall_open') : undefined;
    const pole = this.find('signpost');
    const stop = isOnTour && pole ? route[0]!.x - pole.x - TOUR.stop : stall && !isToRight && Math.random() < ODDS.browse ? route[0]!.x - stall.x - SHOP.client : undefined;
    yield* this.travel(group, route, PACE.walk, stop, () => (isOnTour ? this.leavePebble(people[0]!) : this.browse(people)));
    this.lanes.delete(isToRight);
  }

  /** Une personne de passage, ou une famille qui n'attend personne au tableau ; jamais deux fois la même en même temps. */
  private someone(isToRight: boolean): number[] {
    const { centre, world } = this.game;
    const busy = new Set([...world.partings.people, ...world.wings.people, ...this.cast.people].map(({ row }) => row).concat(centre.requests.flatMap(familyRows)));
    const pairs = Array.from({ length: ROWS.elder / 2 }, (_, i) => [i * 2, i * 2 + 1]);
    const isFree = (rows: number[]): boolean => !rows.some((row) => busy.has(row));
    const alone = this.loners(isToRight).filter(isFree);
    return (Math.random() < ODDS.pair ? pick(pairs.filter(isFree)) : pick(alone)) ?? pick(pairs.filter(isFree)) ?? [0, 1];
  }

  /** Ceux que l'on finit par connaître : la marcheuse part toujours par la gauche, le lecteur passe tant qu'il n'habite pas ici, et le vieux capitaine revient avec Bulbizarre. */
  private loners(isToRight: boolean): number[][] {
    const { carnet, agenda } = this.game;
    const isAway = carnet.has('walker.left') && !carnet.has('walker.right') ? carnet.since('walker.left') < TOUR.days : carnet.has('walker.right') && !carnet.isDone(TOURS) && carnet.sinceLast(TOURS) < TOUR.days;
    return [
      ...(isToRight || isAway ? [] : [[ROWS.walker]]),
      ...(carnet.has('reader.tower') ? [] : [[ROWS.reader]]),
      [ROWS.dancer],
      ...(agenda.timesOf('bulbizarre') > 0 ? [[ROWS.bulbizarreHome]] : []),
    ];
  }

  /** Elle ajoute un caillou au pied du poteau : un par tour du monde. */
  private *leavePebble(walker: Walker): Action {
    const { carnet } = this.game;
    const pole = this.find('signpost');
    if (!pole || carnet.isDone(TOURS)) return;
    yield* this.turn(walker, 4, 0.3);
    yield* this.wait(TOUR.pause);
    const pebble = this.prop('pebbles', { x: walker.x - 8, y: walker.y - 2, z: 14 }, { frame: 0 });
    const from = { x: pebble.x, y: pebble.y };
    yield* this.during(0.5, (t) => Object.assign(pebble, { x: from.x + (pole.x + 19 - from.x) * t, y: from.y + (pole.y + 6 - from.y) * t, z: 14 * (1 - t) + 26 * t * (1 - t) }));
    this.drop(pebble);
    this.world.playSound('drop', 1.8, 0.3);
    carnet.tick(TOURS);
    yield* this.wait(TOUR.pause);
  }

  /** On se tourne vers l'étal, le marchand salue, et l'on repart. */
  private *browse(people: readonly Walker[]): Action {
    if (!this.find('market_stall_open')) return;
    yield* this.wait(0.2);
    for (const person of people) this.aside(this.turn(person, 4, 0.24));
    const merchant = this.cast.people.find(({ row }) => row === ROWS.merchant);
    const cat = this.friends.find(({ record }) => record.speciesId === MIAOUSS);
    yield* this.wait(0.8);
    if (merchant) this.world.emoteAt(merchant, 44, 'music');
    yield* this.wait(1.2);
    if (cat) {
      cat.hop(110);
      this.world.emote(cat, 'heart', 2);
    }
    yield* this.wait(randomBetween(1, 2.5));
  }

  /** Un ou plusieurs Pokémon sauvages traversent, s'arrêtent un instant pour regarder autour d'eux, puis filent. */
  private *wander(isToRight: boolean): Action {
    this.lanes.add(isToRight);
    const route = this.route(isToRight);
    const species = yield* this.summon({ speciesId: this.today().id, variant: false });
    if (species) {
      const count = Math.random() < 0.45 ? 1 : Math.random() < 0.6 ? 2 : 3;
      const group = Array.from({ length: count }, (_, i): Member => ({ who: this.friend(species.id, route[0]!), lag: i * 27, aside: i % 2 === 0 ? 0 : -9 }));
      yield* this.travel(group, route, PACE.trot, lengthOf(route) * randomBetween(0.2, 0.8), () => this.lookAround(group.map(({ who }) => who as Actor)));
    }
    this.lanes.delete(isToRight);
  }

  private *lookAround(actors: readonly Actor[]): Action {
    for (const actor of actors) this.look(actor, { x: actor.x + randomBetween(-30, 30), y: actor.y + (Math.random() < 0.5 ? 20 : -30) });
    yield* this.wait(randomBetween(0.6, 1.4));
    pick(actors)?.hop(120);
    yield* this.wait(randomBetween(0.5, 1.2));
  }

  /** Les mêmes toute la journée : on finit par les reconnaître. */
  private today(): SpeciesDef {
    const { day } = this.world.clock;
    if (day !== this.day) {
      const { species } = this.content;
      const wild = [...species.values()].filter(({ id, isShelved, rarity, speed, size = 1, types }) => !isShelved && rarity === 'common' && speed > 0 && size < POOL.size && !types.includes('Eau') && id !== MIAOUSS);
      this.pool = Array.from({ length: POOL.count }, () => pick(wild)!);
      this.day = day;
    }
    return pick(this.pool)!;
  }

  /** Tout le monde d'un bout à l'autre du trajet, puis plus personne ; à `stop`, on s'arrête pour `act`. */
  private *travel(group: readonly Member[], route: readonly Point[], pace: number, stop = Infinity, act?: () => Action): Action {
    const last = Math.max(...group.map(({ lag }) => lag));
    const end = lengthOf(route) + last;
    let [at, waited, isDone] = [0, 0, false];
    while (at < end) {
      const isGreeting = group.some(({ who }) => 'row' in who && who.isGreeting);
      const isHeld = isGreeting || (waited < CROSSROADS.patience && this.isHeld(route, at));
      waited = isHeld && !isGreeting ? waited + this.dt : 0;
      if (!isDone && at >= stop) {
        isDone = true;
        this.settle(group);
        yield* act?.() ?? [];
      }
      if (!isHeld) at += pace * this.dt;
      for (const { who, lag, aside } of group) this.step(who, pointAt(route, at - lag), aside, isHeld);
      yield;
    }
    for (const { who } of group) this.dismiss(who);
  }

  private step(who: Walker | Actor, { x, y }: Point, aside: number, isHeld: boolean): void {
    const goal = { x, y: y + aside };
    if (!('row' in who)) return trot(who, goal, PACE.run, this.dt);
    const [dx, dy] = [goal.x - who.x, goal.y - who.y];
    const move = Math.hypot(dx, dy);
    if (isHeld || move < 0.01) return void Object.assign(who, { isWalking: false, stride: 0 });
    Object.assign(who, { ...goal, isWalking: true, stride: who.stride + move, direction8: steer(who.direction8, dx, dy) });
  }

  private settle(group: readonly Member[]): void {
    for (const { who } of group) Object.assign(who, 'row' in who ? { isWalking: false, stride: 0 } : { vx: 0, vy: 0 });
  }

  /** Il arrive au carrefour, et quelqu'un y passe pour venir au ranch ou en repartir. */
  private isHeld(route: readonly Point[], at: number): boolean {
    const { partings } = this.world;
    const { x } = partings.road;
    const here = pointAt(route, at);
    const left = Math.abs(here.x - x) - CROSSROADS.half;
    if (left < 0 || left > CROSSROADS.stop || Math.abs(pointAt(route, at + 4).x - x) > Math.abs(here.x - x)) return false;
    return [...partings.people, ...partings.actors].some((who) => Math.abs(who.x - x) < CROSSROADS.half * 2 && who.y > here.y - CROSSROADS.above);
  }

  // ── Le hameau ──────────────────────────────────────────────────────────────

  /** Le marchand arrive le matin avec Miaouss, tient son étal toute la journée, puis le couvre et s'en va. */
  private *keepShop(): Action {
    const stall = this.find('market_stall', 'market_stall_open');
    if (!stall) return;
    const spot = ({ x, y }: Point): Point => ({ x: stall.x + x, y: stall.y + y });
    const open = (isOpen: boolean): void => void (stall.def = this.world.decorDef(isOpen ? 'market_stall_open' : 'market_stall') ?? stall.def);
    const isOpen = (): boolean => this.isTime(SHOP.hours);
    let isHere = isOpen();
    open(isHere);
    yield* this.summon({ speciesId: MIAOUSS, variant: false });
    for (;;) {
      while (!isHere && !isOpen()) yield* this.wait(1);
      const route = this.route(true);
      const merchant = this.person(ROWS.merchant, isHere ? spot(SHOP.post) : route[0]!, isHere ? 0 : 2);
      if (isHere) merchant.z = SHOP.stool;
      const cat = this.friend(MIAOUSS, isHere ? spot(SHOP.cat) : route[0]!);
      const turning = spot(SHOP.corner);
      if (!isHere) {
        while (this.lanes.has(true)) yield* this.wait(1);
        this.lanes.add(true);
        const way = [...route.slice(0, -1), { x: turning.x, y: route.at(-1)!.y }];
        let isTogether = true;
        this.aside(this.follow(cat, merchant, BEHIND, PACE.run, () => isTogether));
        yield* this.walk(merchant, PACE.walk, way, true);
        yield* this.giveWay(turning, merchant, cat);
        yield* this.walk(merchant, PACE.walk, [turning], true);
        this.lanes.delete(true);
        isTogether = false;
        yield* this.together(this.walk(cat, PACE.walk, [spot(SHOP.cat)], true), this.walk(merchant, PACE.walk, [spot(SHOP.post)], true));
        yield* this.during(0.25, (t) => (merchant.z = SHOP.stool * t));
        yield* this.turn(merchant, 0, 0.4);
        yield* this.shake(stall, () => open(true));
      }
      this.look(cat, { x: cat.x, y: cat.y + 20 });
      while (isOpen()) {
        yield* this.wait(randomBetween(3, 8));
        yield* this.turn(merchant, pick([0, 0, 1, 7])!, 0.3);
        if (Math.random() < 0.2) cat.hop(90);
      }
      yield* this.turn(merchant, 0, 0.3);
      yield* this.shake(stall, () => open(false));
      isHere = false;
      while (this.lanes.has(true)) yield* this.wait(1);
      this.lanes.add(true);
      const lane = this.route(true).at(-1)!;
      let isTogether = true;
      yield* this.during(0.25, (t) => (merchant.z = SHOP.stool * (1 - t)));
      yield* this.walk(merchant, PACE.walk, [turning], true);
      yield* this.giveWay(turning, merchant, cat);
      this.aside(this.follow(cat, merchant, BEHIND, PACE.run, () => isTogether));
      yield* this.walk(merchant, PACE.walk, [{ x: turning.x, y: lane.y }, { x: lane.x + BEHIND, y: lane.y }], true);
      isTogether = false;
      this.dismiss(merchant);
      this.dismiss(cat);
      this.lanes.delete(true);
    }
  }

  /** Avant de couper la route, on laisse passer ceux qui arrivent là. */
  private *giveWay({ x }: Point, ...own: readonly (Walker | Actor)[]): Action {
    const isBusy = (): boolean => [...this.cast.people, ...this.friends].some((who) => !own.includes(who) && who.y > (this.find('signpost')?.y ?? 0) && Math.abs(who.x - x) < SHOP.room);
    for (let t = 0; t < CROSSROADS.patience && isBusy(); t += this.dt) yield;
  }

  /** On tire ou on remet la toile de l'étal, dans un peu de poussière. */
  private *shake(stall: DecorInstance, act: () => void): Action {
    for (const [dx, z, delay] of [[-32, 8, 0], [0, 12, 0.06], [32, 8, 0.12], [-16, 20, 0.1], [17, 20, 0.16]] as const) this.puff({ x: stall.x + dx, y: stall.y + 2, z }, 0.9, delay);
    yield* this.wait(0.34);
    act();
    yield* this.wait(0.7);
  }

  /** Quelqu'un du hameau sort de chez lui, s'occupe, et rentre. */
  private *live({ row, house, door, hours, work, isWatering = false, isReading = false }: Resident, isNew: boolean): Action {
    const home = this.find(house);
    const places = work.flatMap(({ item, way, spots }) => {
      const thing = this.find(item);
      const at = ({ x, y }: Point): Point => ({ x: thing!.x + x, y: thing!.y + y });
      return thing ? [{ x: thing.x, way: way.map(at), spots: spots.map(at) }] : [];
    });
    if (!home || places.length === 0) return;
    const [inside, step] = [{ x: home.x + door.x, y: home.y + door.y }, { x: home.x + door.x, y: home.y + 13 }];
    const isOut = (): boolean => this.isTime(...hours);
    let isHere = isOut() && !isNew;
    if (isNew) yield* this.wait(SETTLING);
    for (;;) {
      while (!isOut()) yield* this.wait(1);
      const person = this.person(row, isHere ? places[0]!.spots[0]! : inside, isHere && !isReading ? 4 : 0);
      if (!isHere) {
        person.opacity = 0;
        this.aside(cross(this, person, 0, 1));
        yield* this.walk(person, PACE.walk, [step], true);
      }
      isHere = false;
      let trail: readonly Point[] = [];
      for (let i = 0; isOut(); i++) {
        const { x, way, spots } = places[i % places.length]!;
        if (places.length > 1 || i === 0) yield* this.walk(person, PACE.walk, distance(person, spots[0]!) < 4 ? [] : [...trail, ...way], true);
        trail = [...way].reverse();
        for (const spot of i % 2 === 0 || places.length > 1 ? spots : [...spots].reverse()) {
          if (!isOut()) break;
          yield* this.walk(person, PACE.walk * 0.8, [spot], true);
          yield* this.turn(person, isReading ? 0 : 4, 0.3);
          yield* isReading ? this.wait(randomBetween(14, 30)) : isWatering ? this.pour(person, person.x < x ? 1 : -1) : this.wait(randomBetween(5, 10));
          // De temps en temps, on lève la tête pour voir qui passe.
          if (!isReading && Math.random() < 0.5) {
            yield* this.turn(person, pick([0, 1, 7])!, 0.4);
            yield* this.wait(randomBetween(1.5, 3.5));
          }
        }
      }
      yield* this.walk(person, PACE.walk, [...trail, step, inside], true);
      yield* cross(this, person, 1, 0);
      this.dismiss(person);
    }
  }

  private *pour(person: Walker, side: number): Action {
    let isPouring = true;
    const watering = this.water(person, side, () => isPouring);
    let left = randomBetween(3, 6);
    for (;;) {
      const step = watering.next();
      if (step.done) return this.drop(step.value);
      left -= this.dt;
      isPouring = left > 0;
      yield;
    }
  }
}
