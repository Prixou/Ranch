import type { Game } from '../game';

/** Le temps de découvrir la forêt avant que le premier ami ne vienne proposer un jeu. */
const DISCOVERY_MS = 1600;

/** Première sortie : un Pokémon vous attend en forêt et propose la cueillette de baies. */
export function startTutorial(game: Game): void {
  const uid = game.startTutorial();
  const { outing } = game;
  if (uid === null) return;
  window.setTimeout(() => {
    if (game.outing === outing) game.events.emit('wildApproached', { uid });
  }, DISCOVERY_MS);
}
