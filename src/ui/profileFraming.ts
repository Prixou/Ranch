import type { Game } from '../game';
import type { Actor } from '../world/actor';

/** Au-delà de cette part de la largeur de l'écran, la fiche forme une bande qui en cache tout le bas. */
const BAND_WIDTH = 0.7;

/** En s'ouvrant, la fiche peut recouvrir la créature que l'on vient de caresser : la vue glisse alors pour la remettre en vue. */
export function keepProfileClear(game: Game, card: HTMLElement): void {
  const { camera, canvas } = game.renderer;

  const isUnder = (bounds: DOMRect, actor: Actor): boolean => {
    const density = canvas.width / Math.max(1, canvas.clientWidth);
    const { x, y } = camera.toScreen({ x: actor.x, y: actor.y - game.world.headHeight(actor) / 2 });
    return x / density > bounds.left && x / density < bounds.right && y / density > bounds.top && y / density < bounds.bottom;
  };

  // L'observateur se déclenche dès que la fiche apparaît, change de hauteur ou disparaît (elle mesure alors 0 × 0).
  new ResizeObserver(() => {
    const bounds = card.getBoundingClientRect();
    const isBand = bounds.width > canvas.clientWidth * BAND_WIDTH;
    const density = canvas.width / Math.max(1, canvas.clientWidth);
    camera.cover(isBand ? 0 : bounds.right * density, isBand ? canvas.height - bounds.top * density : 0);
    const actor = game.world.findActor(game.view.selectedUid);
    if (actor && isUnder(bounds, actor)) camera.glideTo(actor);
  }).observe(card);
}
