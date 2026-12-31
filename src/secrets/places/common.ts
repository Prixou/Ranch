import { chance, distance, lerp, randomBetween } from '../../core/math';
import type { Point, Rect, SoundId } from '../../core/types';
import type { Action } from '../../story/acting';
import { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script, Thing } from '../backstage';
import { askerOf, LOCALS, type Local } from '../locals';
import { passing } from '../ranch';

/** Un endroit de la carte, en cases de son plan d'origine. */
export type Tile = readonly [number, number];

/** Le rédacteur en chef de la Gazette. */
export const EDITOR = 'melimelo';
/** Au-dessus de la tête de quelqu'un, en pixels. */
export const OVER = 46;
/** La nuit, les champions se croient seuls. */
const LATE = [21.5, 6] as const;

export const isLate = (stage: Backstage): boolean => stage.isTime(LATE);

/** Tous les décors de ce nom, de gauche à droite. */
export const every = ({ world }: Backstage, ...items: string[]): DecorInstance[] => world.decor.filter(({ def }) => items.includes(def.id)).sort((a, b) => a.x - b.x || a.y - b.y);

/** Le décor de ce nom le plus proche d'ici. */
export const nearest = (stage: Backstage, item: string, spot: Point): DecorInstance | undefined => every(stage, item).sort((a, b) => distance(a, spot) - distance(b, spot))[0];

/** L'un d'eux : demain, ce sera peut-être un autre. */
export const oneOf = <T>(stage: Backstage, list: readonly T[], salt: number): T | undefined => list[Math.floor(stage.luck(salt) * list.length)];

/** Un petit bruit, si l'on regarde par là : une scène qui se joue au loin ne s'entend pas. */
export function sound(stage: Backstage, at: Point, id: SoundId, pitch = 1, volume = 0.6): void {
  if (stage.isInView(at, 20)) stage.world.playSound(id, pitch, volume);
}

/** Ce coin est pris : les animaux du lieu le contournent. Une fois par carte, les scènes recommencent souvent. */
export function claim(stage: Backstage, key: string, area: Rect, star = ''): void {
  const { game, memory, world } = stage;
  if (memory.get(key) === world.terrain) return;
  memory.set(key, world.terrain);
  game.outing?.reserve(area, star);
}

/** Le champion du lieu, dès qu'il est sur son estrade. */
export function* champion(stage: Backstage): Action<Actor> {
  yield* stage.until(() => Boolean(stage.game.outing?.champion), 0.3);
  const who = stage.game.outing!.champion!;
  // Les scènes viennent peut-être de recommencer : il reprend la pose.
  Object.assign(who, { mood: 'idle', lean: 0 });
  return who;
}

/** Attend que l'on touche l'une de ces choses, n'importe laquelle. */
export function* touchedOne(stage: Backstage, things: readonly Thing[], whilst: () => boolean = () => true): Action<boolean> {
  let isTouched = false;
  for (const thing of things) {
    stage.aside(
      (function* (): Action {
        if (yield* stage.touched(thing, { whilst: () => !isTouched && whilst() })) isTouched = true;
      })(),
    );
  }
  while (!isTouched && whilst()) yield;
  return isTouched;
}

/** Ceux qui lui ressemblent, mais où il n'y a personne : un doigt les fait répondre un peu, et l'on sait que ce n'est pas là. */
export function lookalikes(stage: Backstage, things: readonly DecorInstance[], answer: (one: DecorInstance) => void, isEmpty: (one: DecorInstance) => boolean = () => true): void {
  for (const one of things) {
    stage.aside(
      (function* (): Action {
        for (;;) {
          yield* stage.until(() => isEmpty(one), 0.1);
          if (!(yield* stage.touched(one, { whilst: () => isEmpty(one) }))) continue;
          answer(one);
          yield* stage.wait(0.3);
        }
      })(),
    );
  }
}

/** Il se montre peu à peu, ou s'enfonce : dans un pot, un trou, un tas de feuilles. */
export function* rise(stage: Backstage, who: Actor, to: number, seconds = 0.35, whilst: () => boolean = () => true): Action {
  const { dip } = who;
  if (!dip) return;
  const from = dip.depth;
  for (let time = 0; time < seconds && whilst(); time += stage.dt) {
    who.dip = { ...dip, depth: lerp(from, to, time / seconds) };
    yield;
  }
  if (whilst()) who.dip = { ...dip, depth: to };
}

/** Une pause que l'on peut interrompre. */
export function* pause(stage: Backstage, seconds: number, whilst: () => boolean): Action {
  for (let time = 0; time < seconds && whilst(); time += stage.dt) yield;
}

/** Quelqu'un de caché : ce que l'on touche pour le trouver, ce qui dépasse, et tous les combien il passe la tête. */
interface Hideout {
  readonly things: readonly Thing[];
  readonly hidden: number;
  readonly shown: number;
  readonly every: readonly [number, number];
  /** Il a déjà la tête dehors : il ne la rentre que dans un moment. */
  readonly isUp?: boolean;
  whilst?: () => boolean;
  /** Ce qu'il fait, le temps que l'on aperçoit sa tête. */
  onPeep?: () => void;
}

/** Il passe la tête de temps en temps ; vrai dès qu'on le touche, lui ou ce qui le cache. */
export function* peep(stage: Backstage, who: Actor, { things, hidden, shown, every: [least, most], isUp = false, whilst = () => true, onPeep }: Hideout): Action<boolean> {
  let isWaiting = true;
  const isGoing = (): boolean => isWaiting && whilst();
  stage.aside(
    (function* (): Action {
      if (isUp) {
        yield* pause(stage, 1.6, isGoing);
        yield* rise(stage, who, hidden, 0.35, isGoing);
      }
      while (isGoing()) {
        yield* pause(stage, randomBetween(least, most), isGoing);
        yield* rise(stage, who, shown, 0.35, isGoing);
        yield* pause(stage, 0.35, isGoing);
        if (isGoing()) onPeep?.();
        yield* pause(stage, 0.8, isGoing);
        yield* rise(stage, who, hidden, 0.35, isGoing);
      }
    })(),
  );
  const isTouched = yield* touchedOne(stage, things, whilst);
  isWaiting = false;
  return isTouched;
}

/** Il flotte là, tant que `isGoing` le dit. */
export function* hover(stage: Backstage, who: Actor, { x, y, z }: Point & { z: number }, isGoing: () => boolean): Action {
  while (isGoing()) {
    Object.assign(who, { x, y, z: z + Math.sin(stage.time * 1.5) * 1.6, vz: 0 });
    yield;
  }
}

/** Il file hors de vue, par le plus court ; si on le suit des yeux jusqu'au bout, un petit nuage le remplace. */
export function* escape(stage: Backstage, who: Actor, speed = 150): Action {
  const { game, world } = stage;
  const { x, y, width, height } = game.scene.renderer.camera.visibleArea();
  const exits = Array.from({ length: 16 }, (_, i): Point => {
    const angle = (i / 16) * Math.PI * 2;
    return world.terrain.nearestWalkable({ x: x + width / 2 + Math.cos(angle) * (width / 2 + 90), y: y + height / 2 + Math.sin(angle) * (height / 2 + 90) });
  });
  const [exit] = exits.filter((spot) => !stage.isInView(spot, 30)).sort((a, b) => distance(a, who) - distance(b, who));
  if (exit) yield* stage.walk(who, speed, [exit]);
  if (!exit || !(yield* stage.unseen(who, 6, 30))) {
    who.hop(150);
    yield* stage.wait(0.25);
    vanish(stage, who);
  }
  stage.dismiss(who);
}

/** Un petit nuage, à la place de quelqu'un ou de quelque chose. */
export function vanish(stage: Backstage, { x, y, z = 0 }: Point & { z?: number }): void {
  for (const dx of [-9, 0, 9]) stage.puff({ x: x + dx, y: y + 2, z: z + 4 }, 0.6, Math.abs(dx) / 150);
  stage.world.playSound('pickup', 0.7, 0.6);
}

/** Il dort, tant que `isGoing` le dit. */
export function* snore(stage: Backstage, who: Actor, isGoing: () => boolean, every = 2.4): Action {
  while (isGoing()) {
    stage.world.emote(who, 'zzz');
    yield* stage.wait(every);
  }
}

// ── Celui, ou celle, qui vit ici ─────────────────────────────────────────────

/** Ce qu'il fait de ses journées, sans fin. */
type Routine = (stage: Backstage, who: Walker, mate: Actor) => Action;

/** Quelqu'un vit ici : son coin reste libre, son animal ne le quitte pas. `room` : ce qu'il occupe, autour de ses pieds. */
export const resident = (routine: Routine, room?: Rect): Script =>
  function* (stage) {
    const { game } = stage;
    const { outing } = game;
    const def = outing?.biome.resident;
    const local = LOCALS.find(({ place }) => place === outing?.biome.id);
    if (!outing || !def || !local || game.tutorial) return;
    const { x, y, side } = def;
    const { x: left, y: top, width, height } = room ?? { x: Math.min(0, side) - 16, y: -12, width: Math.abs(side) + 32, height: 20 };
    claim(stage, 'home', { x: x + left, y: y + top, width, height }, def.host);
    const mate = yield* passing(stage, def.host, { x: x + side, y });
    if (!mate) return;
    // Ils arrivent ensemble, en même temps que le lieu.
    const who = stage.person(local.row, { x, y });
    mate.face({ x: mate.x, y: mate.y + 60 });
    stage.aside(stage.fade(who, 0, 1, 0.3));
    stage.aside(stage.fade(mate, 0, 1, 0.3));
    stage.local = { who, mate };
    stage.aside(beckon(stage, who, local));
    stage.aside(attend(stage, who, mate, local));
    yield* routine(stage, who, mate);
  };

/** Il a besoin de nous aujourd'hui : un « ! » le dit, là où il est. */
function* beckon(stage: Backstage, who: Walker, local: Local): Action {
  const { game, world } = stage;
  let isCalling = false;
  for (let rest = 0; ; rest -= stage.dt) {
    if (rest <= 0) [isCalling, rest] = [askerOf(game) === local, 0.5];
    world.notices = isCalling && !who.isGreeting && !who.hasMore ? [{ x: who.x, y: who.y - (who.z ?? 0) - OVER }] : [];
    yield;
  }
}

/** Ces jours-là, toucher son animal revient à lui parler. */
function* attend(stage: Backstage, who: Walker, mate: Actor, local: Local): Action {
  const isWaiting = (): boolean => askerOf(stage.game) === local && !stage.local?.isAway;
  for (;;) {
    yield* stage.until(isWaiting);
    if (yield* stage.touched(mate, { isPlain: true, whilst: isWaiting })) stage.hail(who);
    yield* stage.wait(0.3);
  }
}

/** Son animal ne tient pas en place : il le regarde, il nous regarde, il saute. */
export function* amuse(stage: Backstage, mate: Actor, who: Point, isFree: () => boolean = () => true): Action {
  for (;;) {
    yield* stage.wait(randomBetween(2.4, 5.5));
    if (stage.local?.isAway || !isFree()) continue;
    const mood = Math.random();
    if (mood < 0.35) mate.face(who);
    else if (mood < 0.65) mate.face({ x: mate.x + randomBetween(-50, 50), y: mate.y + 60 });
    else {
      mate.hop(100);
      if (chance(0.4)) stage.world.emote(mate, chance(0.6) ? 'music' : 'heart');
    }
  }
}

// ── Le rédacteur en chef de la Gazette ───────────────────────────────────────

/** Ses yeux et son bec, qui dépassent de son déguisement : de combien ils sont à côté de ses pieds, et à quelle hauteur. */
interface Bill {
  readonly x: number;
  readonly z: number;
  /** Sur une pierre sombre, il luit. */
  readonly isHot?: boolean;
}

/** Un objet du lieu, avec un bec tout plat : Méli-Mélo. Une fois reconnu, il s'en va, et n'y revient plus. */
export const disguise = (id: string, item: string, spots: readonly Tile[], bill: Bill): Script =>
  function* (stage) {
    const { carnet, game, world } = stage;
    if (game.tutorial || carnet.has(id) || game.agenda.timesOf('reporter') === 0) return;
    const species = yield* stage.summon({ speciesId: EDITOR, variant: false });
    const tile = oneOf(stage, spots, 61);
    if (!species || !tile) return;
    const spot = stage.spot(...tile);
    const def = world.decorDef(item);
    if (!def) return;
    claim(stage, `editor ${tile.join()}`, { x: spot.x - 18, y: spot.y - 8, width: 36, height: 12 });
    const thing = stage.put(item, spot);
    const calm = bill.isHot ? 2 : 0;
    const face = stage.prop('mime_face', { x: spot.x + bill.x, y: spot.y + 0.4, z: bill.z }, { frame: calm });
    let isHere = true;
    // Il cligne des yeux.
    stage.aside(
      (function* (): Action {
        while (isHere) {
          yield* stage.wait(randomBetween(2, 4.5));
          face.frame = calm + 1;
          yield* stage.wait(0.13);
          face.frame = calm;
        }
      })(),
    );
    yield* stage.touched(thing);
    isHere = false;
    face.frame = calm;
    world.playSound('boing', 1.2, 0.7);
    carnet.find(id, { x: spot.x, y: spot.y - 20 });
    // Il s'en va d'un air dégagé, toujours déguisé ; puis il laisse tomber.
    const body = stage.prop(def, thing, { shadow: 15 });
    stage.take(thing);
    const way = stage.isInView({ x: spot.x + 130, y: spot.y }, 0) ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const from = body.x;
      yield* stage.during(0.32, (t) => {
        body.x = from + way * 22 * t;
        body.z = 13 * 4 * t * (1 - t);
        Object.assign(face, { x: body.x + bill.x, z: body.z + bill.z });
      });
      world.playSound('drop', 1.3, 0.4);
      yield* stage.wait(0.08);
    }
    vanish(stage, { x: body.x, y: body.y, z: 6 });
    yield* stage.wait(0.12);
    stage.drop(body);
    stage.drop(face);
    const editor = stage.friend(EDITOR, { x: body.x, y: body.y });
    editor.face({ x: editor.x, y: editor.y + 60 });
    editor.hop(130);
    world.emote(editor, 'music', 2);
    yield* stage.wait(0.9);
    yield* escape(stage, editor, 135);
  };
