import { chance, distance, randomBetween } from '../core/math';
import type { Actor } from '../world/actor';
import type { Food } from '../world/things';
import { FULL_TRUST } from '../world/visitors';
import type { World } from '../world/world';
import { biteReach } from './behaviours/eat';
import { isAvailable, switchState } from './brain';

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
const BROOD_FRIENDSHIP = 40;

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
    this.appointBrooders(world);
  }

  /** Attribue chaque nourriture libre à la créature la plus motivée : proche, affamée, gourmande. */
  private serveFood(world: World): void {
    for (const food of world.foods) {
      // En plein vol, elle est encore loin de l'endroit visé : on attend de savoir qui est le plus près.
      if (food.eaterUid !== null || food.soaring) continue;
      food.waiting += INTERVAL;
      const visitors = world.visitors.actors.filter(({ visit, record }) => !visit?.isLeaving && record.friendship < FULL_TRUST);
      const honored = mostMotivated(visitors.filter((actor) => distance(actor, food) < GIFT_RADIUS), food);
      if (honored && !isAvailable(honored) && food.waiting < GIFT_PATIENCE) continue;
      const awake = world.actors.filter(isAvailable);
      let guest = honored && isAvailable(honored) ? honored : mostMotivated(awake, food);
      if (!guest && food.waiting > FOOD_WAKE_UP_DELAY) {
        // Tout le monde dort ou s'amuse : l'odeur finit par réveiller quelqu'un.
        guest = mostMotivated(world.actors.filter((actor) => actor.mind.state === 'sleep'), food);
      }
      if (!guest) continue;
      food.eaterUid = guest.uid;
      food.waiting = 0;
      switchState(guest, world, 'eat', { targetId: food.id });
    }
  }

  private invitePlayers(world: World): void {
    for (const toy of world.toys) {
      if (toy.idleFor > TOY_BOREDOM) continue;
      let players = world.actors.filter((actor) => actor.mind.state === 'play' && actor.mind.targetId === toy.id).length;
      for (const actor of world.actors) {
        if (players >= PLAYERS_PER_TOY) break;
        if (!isAvailable(actor) || actor.mind.playCooldown > 0 || distance(actor, toy) > PLAY_RADIUS || !chance(0.5)) continue;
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
        if (chance(0.6) && world.terrain.isLineFree(a, b)) this.startChat(world, a, b);
      }
    }
  }

  /** Un œuf seul trouve une gardienne : un de ses parents d'abord, sinon une bonne amie du ranch. */
  private appointBrooders(world: World): void {
    for (const egg of world.nursery.eggs) {
      if (egg.isHatching || !chance(BROOD_CHANCE) || world.nursery.broodersOf(egg).length > 0) continue;
      const free = world.actors.filter((actor) => isAvailable(actor) && !actor.visit && actor.species.speed > 0);
      const keeper = free.find(({ uid }) => egg.parents.includes(uid)) ?? free.find(({ record }) => record.friendship >= BROOD_FRIENDSHIP);
      if (keeper) switchState(keeper, world, 'brood', { targetId: egg.id });
    }
  }

  private startChat(world: World, a: Actor, b: Actor): void {
    switchState(a, world, 'socialize', { targetId: b.uid });
    switchState(b, world, 'socialize', { targetId: a.uid });
    a.mind.duration = b.mind.duration = randomBetween(3, 5);
    // Répliques alternées.
    a.mind.timer = 0.25;
    b.mind.timer = 0.8;
  }
}

function mostMotivated(actors: readonly Actor[], food: Food): Actor | null {
  let best: Actor | null = null;
  let bestScore = Infinity;
  for (const actor of actors) {
    const gap = distance(actor, food);
    // Une espèce immobile (« speed » : 0) ne mange que ce qui tombe à ses pieds.
    if (gap > (actor.species.speed > 0 ? SMELL_RADIUS : biteReach(actor))) continue;
    const greed = 0.4 + actor.record.hunger + (actor.species.favoriteFood === food.def.id ? 0.5 : 0);
    const score = (gap + 30) / greed;
    if (score < bestScore) {
      bestScore = score;
      best = actor;
    }
  }
  return best;
}
