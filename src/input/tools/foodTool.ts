import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { ToolPreview } from '../../render/renderer';
import type { PointerPoint, Tool } from './tool';

/** Nourriture : chaque clic lance l'aliment choisi vers le point visé. */
export class FoodTool implements Tool {
  readonly isCarrying = false;

  constructor(private readonly game: Game) {}

  click(point: PointerPoint): void {
    this.use(point.world);
  }

  use(at: Point): void {
    const { food, world, renderer } = this.game;
    if (!food) {
      this.game.toast('Aucune nourriture dans items.json.', 'warning');
      return;
    }
    if (world.actors.length > 0 && !world.actors.some((actor) => world.canTreat(actor))) {
      this.game.toast('Tout le monde a eu assez de gourmandises pour aujourd’hui.');
      return;
    }
    // Elle part de la main du joueur, juste sous le bord inférieur de la vue.
    const view = renderer.camera.visibleArea();
    world.throwFood(food, { x: view.x + view.width / 2, y: view.y + view.height + 10 }, at);
  }

  preview(point: PointerPoint): ToolPreview | null {
    const { food, sprites } = this.game;
    return food ? { image: sprites.item(food), item: food, ground: point.world } : null;
  }

  cursor(): string {
    return 'crosshair';
  }
}
