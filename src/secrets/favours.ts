import type { MinigameId, Point, Rarity } from '../core/types';
import type { Game } from '../game';
import { distance } from '../core/math';
import { isClear } from '../days/worries/worry';
import { MINIGAME_INFO } from '../minigames/minigame';
import type { Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { arrangeFormation, assignSlots } from '../world/formation';
import type { Walker } from '../world/partings';
import type { World } from '../world/world';
import type { Backstage } from './backstage';
import type { LocalId } from './locals';

/** Ce que quelqu'un fait pour nous quand on le touche, une fois son histoire connue. */
type Favour = (stage: Backstage, who: Walker, isBusy: boolean) => Action;

// ── Ce que l'on garde sur soi ────────────────────────────────────────────────

/** Un chocolat chaud, qui adoucit une partie ; un porte-bonheur, qui en rattrape une. On n'en reçoit qu'un par jour, et il attend le bon moment. */
export type Token = 'cocoa' | 'charm';
const spent = (token: Token): string => `${token}:used`;

export const holds = ({ carnet }: Game, token: Token): boolean => carnet.count(token) > carnet.count(spent(token));

/** S'en sert, si l'on en a un. */
export function spend(game: Game, token: Token): boolean {
  if (!holds(game, token)) return false;
  game.carnet.tick(spent(token));
  return true;
}

/** Une surprise par jour, s'il ne nous en reste pas : il la tend, et un petit papier dit ce que c'est ; ensuite, un simple signe. */
const daily = (id: LocalId, key: string, colors: readonly string[], gift: (stage: Backstage) => string, isLeft: (game: Game) => boolean = () => false): Favour =>
  function* (stage, who, isBusy) {
    const { carnet, game, world } = stage;
    if (carnet.isDone(key) || isLeft(game)) return yield* stage.nod(who, isBusy);
    carnet.tick(key);
    yield* stage.jump(who);
    world.playSound('pickup', 1.2);
    world.spray({ x: who.x, y: who.y + 1 }, 22, colors, { count: 14, power: 80 });
    game.events.emit('told', { by: id, text: gift(stage) });
    yield* stage.wait(1);
  };

/** Dans la géode du jour : de quoi s'offrir une glace. */
const GEODE = { least: 8, more: 7 } as const;

// ── Le stand du jour ─────────────────────────────────────────────────────────

/** Tant de parties y sont payées double, chaque jour. */
export const STAR_PLAYS = 3;
const STAR = { today: 'star', ever: 'stars' } as const;

/** Un stand par jour, à la fête : jamais une machine, on n'y gagne pas de médaille. */
export function starOf(game: Game): MinigameId | null {
  const fair = game.content.biomes.find(({ id }) => id === 'fair');
  const level = fair ? game.levelOf(fair) : 0;
  const open = (fair?.attractions ?? []).filter((one) => one.level <= level && !game.fair.machineOf(one.game));
  // Chacun son tour : deux jours de suite, ce n'est jamais le même.
  return open[(game.world.clock.day * 5) % open.length]?.game ?? null;
}

export const starLeft = ({ carnet }: Game): number => Math.max(0, STAR_PLAYS - carnet.countToday(STAR.today));
/** Parties jouées au stand du jour, depuis toujours. */
export const starPlays = ({ carnet }: Game): number => carnet.count(STAR.ever);

/** Une partie de plus à ce stand : combien de fois sa médaille est payée. */
export function playStar(game: Game, played: MinigameId): number {
  if (starOf(game) !== played) return 1;
  game.carnet.tick(STAR.ever);
  if (starLeft(game) === 0) return 1;
  game.carnet.tickToday(STAR.today);
  return 2;
}

/** Ce que dit l'étoile, à côté du stand du jour. */
export function starText(game: Game, star: MinigameId): string {
  const left = starLeft(game);
  return `Le stand du jour : « ${MINIGAME_INFO[star].title} ». ${left > 0 ? `La médaille y est payée double, encore ${left} fois aujourd’hui.` : 'Vous l’avez déjà bien vidé : il en choisira un autre demain.'}`;
}

/** Il se tourne vers le stand du jour, et la vue y va. */
export function* pointAtStar(stage: Backstage, who: Walker): Action {
  const { game, world } = stage;
  const star = starOf(game);
  const stand = star && game.outing?.biome.attractions.find((one) => one.game === star);
  if (!stand) return yield* stage.nod(who);
  world.emoteAt(who, (who.z ?? 0) + 46, 'surprise');
  yield* stage.wait(0.3);
  yield* stage.swivel(who, stand, 0.3);
  game.events.emit('told', { by: 'showman', text: starText(game, star) });
  yield* stage.wait(0.5);
  stage.show(stand);
  yield* stage.wait(1.4);
}

// ── Appeler les Pokémon du lieu ──────────────────────────────────────────────

/** Combien accourent au plus, de combien de pixels à la ronde, et combien de secondes ils restent. */
const TUNE = { most: 10, from: 1000, stay: 14 } as const;
/** Où il tient sa flûte, devant sa bouche. */
const PIPE = { x: 6, z: 10 } as const;
const WHISTLE = { most: 12, stay: 14, gap: 44, depth: 0.6 } as const;

const canCome = (actor: Actor): boolean => actor.species.speed > 0 && !actor.isAloft && !actor.isTaken;

/** Le berger joue un air : ceux des alentours viennent l'écouter, en rond. */
const flute: Favour = function* (stage, who, isBusy) {
  const { world } = stage;
  const near = world.actors.filter((actor) => canCome(actor) && distance(actor, who) < TUNE.from).sort((a, b) => distance(a, who) - distance(b, who)).slice(0, TUNE.most);
  if (near.length === 0) return yield* stage.nod(who, isBusy);
  const { center, slots } = arrangeFormation('circle', { x: who.x + 14, y: who.y + 74 }, near.length, world.terrain);
  const pipe = stage.prop('shepherd_flute', { x: who.x + PIPE.x, y: who.y + 0.5, z: PIPE.z });
  const play = function* (tune: readonly number[], pace: number, volume: number): Action {
    for (const [i, pitch] of tune.entries()) {
      if (stage.isInView(who, 0)) world.playSound('pet', pitch, volume);
      if (i % 2 === 0) world.emoteAt(who, 44, 'music');
      pipe.z = PIPE.z + (i % 2);
      yield* stage.wait(pace);
    }
  };
  yield* play([0.8, 1, 1.2, 1.6, 1.2, 1.6], 0.24, 0.8);
  world.assemble(center, assignSlots(near, slots, center), TUNE.stay);
  stage.game.events.emit('told', { by: 'shepherd', text: `${near.length > 1 ? `${near.length} Pokémon ont` : 'Un Pokémon a'} entendu la flûte. Ils viennent l’écouter, tout près d’ici.` });
  // Il joue tant qu'on l'écoute.
  yield* play([1.2, 1, 1.2, 0.8, 1, 1.2, 1.6, 1.2, 1, 0.8, 1, 0.8], 0.95, 0.4);
  stage.drop(pipe);
};

/** Là où finit le sable, juste sous ce point ; ou, plus loin, là où l'eau a cette profondeur, de 0 à 1. */
export function waterline({ world: { terrain } }: Backstage, { x, y }: Point, depth = 0): number {
  let edge = y;
  while (terrain.depthAt(x, edge) <= depth && edge < y + 300) edge += 2;
  return edge;
}

/** Le maître-nageur siffle : ceux qui nageaient au loin reviennent devant sa chaise, le long de l'eau. */
const whistle: Favour = function* (stage, who, isBusy) {
  const { game, world } = stage;
  const { terrain } = world;
  const swimmers = world.actors.filter((actor) => canCome(actor) && world.canSwim(actor.species) && !terrain.isWalkable(actor.x, actor.y)).sort((a, b) => distance(a, who) - distance(b, who)).slice(0, WHISTLE.most);
  world.playSound('pet', 2.2, 1);
  world.emoteAt(who, 44, 'surprise');
  yield* stage.wait(0.5);
  if (swimmers.length === 0) {
    game.events.emit('told', { by: 'lifeguard', text: 'Un grand coup de sifflet, et personne ne revient : il n’y avait personne au large.' });
    return yield* stage.nod(who, isBusy);
  }
  const shore = (x: number): Point => ({ x, y: waterline(stage, { x, y: who.y }, WHISTLE.depth) });
  const slots = swimmers.map((_, i) => shore(who.x + (Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) + 0.5) * WHISTLE.gap));
  const center = shore(who.x);
  world.assemble(center, assignSlots(swimmers, slots, center), WHISTLE.stay);
  game.scene.renderer.camera.glideTo({ x: who.x, y: (who.y + center.y) / 2 + 20 });
  game.events.emit('told', { by: 'lifeguard', text: `Un grand coup de sifflet : ${swimmers.length > 1 ? `${swimmers.length} Pokémon reviennent` : 'un Pokémon revient'} au bord.` });
  yield* stage.wait(1.2);
};

const RANKS: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 1, rare: 2, legendary: 3 };

/** La garde forestière envoie Caninos vers quelqu'un que l'on n'a jamais rencontré, ou vers le plus rare des environs. */
const lead: Favour = function* (stage, who, isBusy) {
  const { game, local, world } = stage;
  const { outing } = game;
  const found = outing && world.actors.filter((actor) => outing.find(actor.uid) && !actor.isTaken).map((actor) => ({ actor, isNew: !game.pokedex.hasMet(actor.record.speciesId), rank: RANKS[outing.rarityOf(actor.record.speciesId)] + (actor.record.variant ? 9 : 0) }));
  const [first] = (found ?? []).sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.rank - a.rank || distance(a.actor, who) - distance(b.actor, who));
  if (!first || !local || local.who !== who || local.isAway) return yield* stage.nod(who, isBusy);
  const { actor, isNew } = first;
  yield* stage.swivel(who, actor, 0.3);
  world.emoteAt(who, 46, 'surprise');
  const spot = world.terrain.isWalkable(actor.x, actor.y) ? clearing(world, actor) : actor;
  stage.aside(fetch(stage, actor, { x: spot.x, y: spot.y }));
  yield* stage.wait(0.6);
  const { name } = actor.species;
  game.events.emit('told', { by: 'ranger', text: isNew ? `Caninos file tout droit vers ${name}. Vous ne vous êtes encore jamais rencontrés.` : `Vous connaissez tout le monde ici. Caninos file quand même vers ${name} : c’est le plus rare des environs.` });
  stage.game.scene.renderer.camera.glideTo(spot);
  yield* stage.wait(1.2);
};

/** À combien de pixels l'un de l'autre ils se retrouvent, et combien de secondes le nouveau reste là : le temps d'aller le voir. */
const CHAT = { apart: 34, stay: 10 } as const;

/** Un endroit dégagé tout près de là, où aucun arbre ne les cachera. */
function clearing(world: World, { x, y }: Point): Point {
  for (let reach = 0; reach <= 280; reach += 40) {
    for (let i = 0; i < (reach > 0 ? 8 : 1); i++) {
      const angle = ((i + reach / 80) / 8) * Math.PI * 2;
      const spot = { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach * 0.7 };
      if ([-CHAT.apart, 0, CHAT.apart].every((side) => isClear(world, { x: spot.x + side, y: spot.y }))) return spot;
    }
  }
  return { x, y };
}

/** Il court jusqu'à lui, l'accueille au grand jour, puis rentre tranquillement. */
function* fetch(stage: Backstage, target: Actor, spot: Point): Action {
  const { local, world } = stage;
  if (!local) return;
  const { mate } = local;
  const home = { x: mate.x, y: mate.y };
  local.isAway = true;
  world.emote(mate, 'surprise');
  yield* stage.wait(0.35);
  const beside = world.terrain.nearestWalkable({ x: spot.x + (mate.x < spot.x ? -CHAT.apart : CHAT.apart), y: spot.y + 2 });
  world.assemble(beside, new Map([[target, spot]]), CHAT.stay + distance(mate, beside) / 190);
  yield* stage.walk(mate, 190, [beside]);
  mate.face(target);
  for (let i = 0; i < 4; i++) {
    mate.hop(110);
    world.emote(mate, i % 2 === 0 ? 'heart' : 'music');
    yield* stage.wait(1.1);
  }
  yield* stage.wait(4);
  yield* stage.walk(mate, 90, [home]);
  mate.face({ x: mate.x, y: mate.y + 60 });
  local.isAway = false;
}

export const FAVOURS: Readonly<Record<LocalId, Favour>> = {
  ranger: lead,
  lifeguard: whistle,
  showman: pointAtStar,
  shepherd: flute,
  miner: daily('miner', 'geode', ['#c9a2ff', '#8fe6ff', '#ffffff'], (stage) => {
    const sum = GEODE.least + Math.floor(stage.luck(31) * GEODE.more);
    stage.game.centre.earn(sum);
    return `Il fend une géode d’un petit coup sec. Dedans : ${sum} pièces. Il vous les donne. Lui, il cherchait la sortie.`;
  }),
  cook: daily('cook', 'cocoa', ['#fff6e0', '#e8c08a', '#ffffff'], () => 'Un chocolat chaud, rien que pour vous. Il vous donnera du courage : la prochaine partie difficile le sera un peu moins.', (game) => holds(game, 'cocoa')),
  smith: daily('smith', 'charm', ['#ffd257', '#ff9a3c', '#fff3c4'], () => 'Un petit marteau en porte-bonheur, encore tiède. La prochaine partie perdue avec un Pokémon sauvage comptera quand même.', (game) => holds(game, 'charm')),
};
