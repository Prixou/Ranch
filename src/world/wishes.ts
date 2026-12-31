import { pick, randomBetween } from '../core/math';
import type { MinigameId } from '../core/types';
import type { Actor } from './actor';
import type { World } from './world';

/** Secondes passées au ranch avant la première envie, puis entre deux envies. */
const FIRST_PAUSE = 12;
const PAUSE: readonly [number, number] = [60, 150];
/** Une envie laissée de côté finit par passer. */
const PATIENCE = 300;

/** De temps en temps, un animal du ranch a envie d'une attraction : un point d'exclamation le signale. */
export class Wishes {
  /** Attractions déjà ouvertes : personne ne réclame les autres. */
  games: readonly MinigameId[] = [];
  private wisher: Actor | null = null;
  private countdown = FIRST_PAUSE;

  constructor(private readonly world: World) {}

  reset(): void {
    this.wisher = null;
    this.countdown = FIRST_PAUSE;
  }

  update(dt: number): void {
    this.countdown -= dt;
    const { wisher, world } = this;
    if (wisher) {
      // Il a pu partir chez les voisins ou dans une famille, avoir joué, ou se lasser.
      if (wisher.wish && this.countdown > 0 && world.actors.includes(wisher)) return;
      wisher.wish = null;
      this.wisher = null;
      this.countdown = randomBetween(...PAUSE);
    }
    if (this.countdown > 0) return;
    const game = pick(this.games);
    const willing = world.actors.filter(({ isResident, mood, isAloft, record, isTaken }) => isResident && !isAloft && !isTaken && mood !== 'sleep' && record.happiness < world.happinessLimit);
    const actor = game && pick(willing);
    this.countdown = actor ? PATIENCE : FIRST_PAUSE;
    if (!actor) return;
    actor.wish = game;
    this.wisher = actor;
    world.playSound('pet', 1.3, 0.5);
  }
}
