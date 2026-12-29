import { chance, distance } from '../core/math';
import type { Actor } from '../world/actor';
import type { Food } from '../world/things';
import { FULL_TRUST } from '../world/visitors';
import type { World } from '../world/world';
import { biteReach } from './behaviours/eat';
import { APART } from './behaviours/wander';
import { isAvailable, switchState } from './brain';
import { startChat } from './chat';
import { findLeisure, pieceOf, reserve, wantsShelter } from './leisure';

const INTERVAL = 0.35;
const FOOD_WAKE_UP_DELAY = 1.6;
const SMELL_RADIUS = 900;
/** Une nourriture lancée à cette distance d'un visiteur lui est laissée un moment, même s'il est encore occupé. */
const GIFT_RADIUS = 130;
const GIFT_PATIENCE = 8;
const PLAY_RADIUS = 420;
const PLAYERS_PER_TOY = 3;
/** Un jouet immobile depuis plus longtemps n'intéresse plus personne. */
const TOY_BOREDOM = 5;
const MEETING_GAP = 14;
/** Chance, à chaque passage, qu'une créature aille s'occuper d'un œuf laissé seul. */
const BROOD_CHANCE = 0.05;
const BROOD_HAPPINESS = 40;
/** Chance, à chaque passage, qu'une créature disponible aille profiter d'une décoration. */
const LEISURE_CHANCE = 0.06;
/** Quand il pleut, on se décide vite ; et par son temps préféré, on saute de joie de temps en temps. */
const SHELTER_CHANCE = 0.2;
const DELIGHT_CHANCE = 0.02;
const LEISURE_RETRY = 12;
/** Une nouveauté attend un instant qu'on vienne l'essayer, puis perd son attrait. */
const NOVELTY_DELAY = 1.5;
const NOVELTY_LIFE = 90;
const NOVELTY_RADIUS = 520;
/** Seul sur une bascule, on s'ennuie : un copain finit par monter de l'autre côté. */
const PARTNER_CHANCE = 0.2;
const PARTNER_RADIUS = 460;
const PARTNER_TIME = 20;

/**
 * Metteur en scène : propose régulièrement des activités aux créatures disponibles.
 * Centraliser ces choix évite que tout le monde se rue sur la même baie.
 */
export class Director {
  private countdown = 0;

  update(world: World, dt: number): void {
    this.countdown -= dt;
    if (this.countdown > 0) return;
    this.countdown = INTERVAL;
    this.serveFood(world);
    this.invitePlayers(world);
    this.introduceFriends(world);
    this.keepTogether(world);
    this.appointBrooders(world);
    this.showNovelties(world);
    this.fillSeesaws(world);
    this.offerLeisure(world);
  }

  /** Attribue chaque nourriture libre à la créature la plus motivée : proche et gourmande. */
  private serveFood(world: World): void {
    for (const food of world.foods) {
      // En plein vol, elle est encore loin de l'endroit visé : on attend de savoir qui est le plus près.
      if (food.eaterUid !== null || food.soaring) continue;
      food.waiting += INTERVAL;
      const visitors = world.visitors.actors.filter(({ visit, record }) => !visit?.isLeaving && record.friendship < FULL_TRUST);
      const honored = mostMotivated(world, visitors.filter((actor) => distance(actor, food) < GIFT_RADIUS), food);
      if (honored && !isAvailable(honored) && food.waiting < GIFT_PATIENCE) continue;
      const awake = world.actors.filter(isAvailable);
      let guest = honored && isAvailable(honored) ? honored : mostMotivated(world, awake, food);
      if (!guest && food.waiting > FOOD_WAKE_UP_DELAY) {
        // Tout le monde dort ou s'amuse : l'odeur finit par réveiller quelqu'un.
        guest = mostMotivated(world, world.actors.filter((actor) => actor.mind.state === 'sleep'), food);
      }
      if (!guest) {
        // Même confortablement installée, une gourmande finit par se lever.
        const lounger = food.waiting > FOOD_WAKE_UP_DELAY ? mostMotivated(world, world.actors.filter(({ mind, leisure }) => leisure !== null && mind.isSettled), food) : null;
        if (lounger?.leisure) lounger.leisure.isOver = true;
        continue;
      }
      food.eaterUid = guest.uid;
      food.waiting = 0;
      switchState(guest, world, 'eat', { targetId: food.id });
    }
  }

  private invitePlayers(world: World): void {
    for (const toy of world.toys) {
      if (toy.idleFor > TOY_BOREDOM) continue;
      let players = world.actors.filter((actor) => actor.mind.state === 'play' && actor.mind.targetId === toy.id).length;
      // On attend une photo de la balle : le plus proche y va tout de suite.
      const isAwaited = players === 0 && world.brief?.picture[0]?.kind === 'ball';
      const [nearest] = isAwaited ? world.actors.filter((actor) => !actor.visit && isAvailable(actor)).sort((a, b) => distance(a, toy) - distance(b, toy)) : [];
      const eager = world.actors.find((actor) => world.guests.wantsBall(actor)) ?? nearest;
      for (const actor of eager ? [eager, ...world.actors] : world.actors) {
        if (players >= PLAYERS_PER_TOY && actor !== eager) break;
        if (!isAvailable(actor) || distance(actor, toy) > PLAY_RADIUS || (actor !== eager && (actor.mind.playCooldown > 0 || !chance(0.5)))) continue;
        switchState(actor, world, 'play', { targetId: toy.id });
        players++;
      }
    }
  }

  private introduceFriends(world: World): void {
    const strollers = world.actors.filter((actor) => isAvailable(actor) && actor.mind.socialCooldown <= 0);
    for (let i = 0; i < strollers.length; i++) {
      for (let j = i + 1; j < strollers.length; j++) {
        const a = strollers[i]!;
        const b = strollers[j]!;
        if (!isAvailable(a) || !isAvailable(b)) continue;
        if (distance(a, b) > a.species.hitboxRadius + b.species.hitboxRadius + MEETING_GAP) continue;
        if (chance(0.6) && !world.guests.isMissing(a, b) && world.terrain.isLineFree(a, b)) startChat(world, a, b);
      }
    }
  }

  /** L'un des deux inséparables se met en route : l'autre lui emboîte le pas. */
  private keepTogether(world: World): void {
    for (const actor of world.actors) {
      if (actor.mind.state !== 'idle' || actor.species.speed === 0) continue;
      const goal = world.partnerOf(actor)?.mind;
      if (goal?.state === 'wander' && distance(actor, goal.path.at(-1) ?? actor) > APART) switchState(actor, world, 'wander');
    }
  }

  /** Un œuf seul trouve une gardienne : un de ses parents d'abord, sinon une bonne amie du ranch. */
  private appointBrooders(world: World): void {
    for (const egg of world.nursery.eggs) {
      if (egg.isHatching || !chance(BROOD_CHANCE) || world.nursery.broodersOf(egg).length > 0) continue;
      const free = world.actors.filter((actor) => isAvailable(actor) && actor.isResident && actor.species.speed > 0);
      const keeper = free.find(({ uid }) => egg.parents.includes(uid)) ?? free.find(({ record }) => record.happiness >= BROOD_HAPPINESS);
      if (keeper) switchState(keeper, world, 'brood', { targetId: egg.id });
    }
  }

  /** Une décoration tout juste posée éveille la curiosité : quelqu'un vient l'essayer. */
  private showNovelties(world: World): void {
    const { novelties } = world.garden;
    for (const [record, placedAt] of novelties) {
      const age = world.time - placedAt;
      const decor = world.decor.find(({ own }) => own === record);
      if (age < NOVELTY_DELAY || !decor) continue;
      if (age > NOVELTY_LIFE || !decor.def.use) {
        novelties.delete(record);
        continue;
      }
      const tester = world.actors.filter((actor) => canRelax(actor) && !world.guests.isLongingFor(actor, decor.def.id) && distance(actor, decor) < NOVELTY_RADIUS).sort((a, b) => distance(a, decor) - distance(b, decor))[0];
      const leisure = tester && reserve(world, tester, decor);
      if (!tester || !leisure) continue;
      novelties.delete(record);
      tester.leisure = leisure;
      switchState(tester, world, 'enjoy');
      world.announceTrial(tester, decor.def);
    }
  }

  private fillSeesaws(world: World): void {
    for (const { mind, leisure } of world.actors) {
      if (leisure?.action !== 'seesaw' || !mind.isSettled || leisure.isOver || !chance(PARTNER_CHANCE)) continue;
      const decor = pieceOf(world, leisure);
      const isPaired = world.actors.filter((other) => other.leisure?.decor.x === leisure.decor.x && other.leisure.decor.y === leisure.decor.y).length > 1;
      if (!decor || isPaired) continue;
      for (const friend of world.actors.filter((actor) => canRelax(actor) && !world.guests.isLongingFor(actor, decor.def.id) && distance(actor, decor) < PARTNER_RADIUS).sort((a, b) => distance(a, decor) - distance(b, decor))) {
        friend.leisure = reserve(world, friend, decor);
        if (!friend.leisure) continue;
        switchState(friend, world, 'enjoy');
        // Ils ont le temps d'en profiter à deux.
        mind.duration = Math.max(mind.duration, mind.time + PARTNER_TIME);
        break;
      }
    }
  }

  private offerLeisure(world: World): void {
    for (const actor of world.actors) {
      if (canRelax(actor) && world.sky.suits(actor.species) && chance(DELIGHT_CHANCE)) {
        world.emote(actor, 'music');
        switchState(actor, world, 'happy');
        continue;
      }
      if (!canRelax(actor) || actor.mind.leisureCooldown > 0 || !chance(wantsShelter(world, actor) ? SHELTER_CHANCE : LEISURE_CHANCE)) continue;
      actor.leisure = findLeisure(world, actor);
      if (actor.leisure) switchState(actor, world, 'enjoy');
      else actor.mind.leisureCooldown = LEISURE_RETRY;
    }
  }

}

export const canRelax = (actor: Actor): boolean => isAvailable(actor) && !actor.visit && !actor.evolvesInto && actor.species.speed > 0;

function mostMotivated(world: World, actors: readonly Actor[], food: Food): Actor | null {
  let best: Actor | null = null;
  let bestScore = Infinity;
  for (const actor of actors) {
    if (!world.canTreat(actor)) continue;
    const gap = distance(actor, food);
    // Une espèce immobile (« speed » : 0) ne mange que ce qui tombe à ses pieds.
    if (gap > (actor.species.speed > 0 ? SMELL_RADIUS : biteReach(actor))) continue;
    const greed = 0.8 + (actor.species.favoriteFood === food.def.id ? 0.5 : 0);
    const score = (gap + 30) / greed;
    if (score < bestScore) {
      bestScore = score;
      best = actor;
    }
  }
  return best;
}
