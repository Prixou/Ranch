import { GameLoop } from './core/loop';
import { Game } from './game';
import { InputController } from './input/controller';
import { fitCanvasToScreen } from './ui/canvasSize';
import { Interface } from './ui/interface';
import { finishLoading, showFatalError, showProgress } from './ui/loading';

async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#ranch');
  const root = document.querySelector<HTMLElement>('#ui');
  if (!canvas || !root) throw new Error('index.html doit contenir #ranch et #ui');

  const game = await Game.load(canvas, showProgress);
  const input = new InputController(game);
  const ui = new Interface(game, input, root);
  fitCanvasToScreen(canvas, game.renderer);

  const loop = new GameLoop(
    (dt) => game.update(dt),
    (frameDt) => {
      input.update(frameDt);
      ui.update(frameDt);
      game.render();
    },
  );
  loop.start();
  game.startAutosave();
  finishLoading();

  // Pratique pour explorer le jeu depuis la console pendant le développement.
  if (import.meta.env.DEV) Object.assign(window, { ranch: game });
}

start().catch(showFatalError);
