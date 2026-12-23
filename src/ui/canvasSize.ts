import type { Game } from '../game';

/**
 * Garde le canvas à la taille exacte de l'écran en pixels physiques. `devicePixelContentBoxSize`
 * donne la valeur juste même avec une mise à l'échelle fractionnaire (125 % sous Windows), là où
 * largeur × devicePixelRatio peut se tromper d'un pixel et rendre l'image floue.
 */
export function fitCanvasToScreen(game: Game): void {
  const { canvas } = game.renderer;
  const apply = (entry?: ResizeObserverEntry): void => {
    const exact = entry?.devicePixelContentBoxSize?.[0];
    const bounds = canvas.getBoundingClientRect();
    const width = physicalSize(bounds.width, exact?.inlineSize);
    const height = physicalSize(bounds.height, exact?.blockSize);
    if (width === 0 || height === 0) return;
    game.renderer.resize(width, height);
    // Changer la taille d'un canvas l'efface : sans ce dessin immédiat, le ranch virerait au noir tant qu'on étire la fenêtre.
    game.render();
  };
  const observer = new ResizeObserver(([entry]) => apply(entry));
  try {
    observer.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    // Navigateur sans cette option (Safari) : on se contente de la taille CSS.
    observer.observe(canvas);
  }
  apply();
  watchDensity(() => {
    apply();
    game.events.emit('densityChanged', undefined);
  });
}

/** Le zoom du navigateur change la densité sans forcément changer le nombre de pixels du canvas. */
function watchDensity(onChange: () => void): void {
  const react = (): void => {
    onChange();
    watchDensity(onChange);
  };
  matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', react, { once: true });
}

/**
 * Taille annoncée par le navigateur si elle est plausible. Quand les outils de développement simulent
 * un téléphone, ils ignorent la densité simulée : le calcul direct est alors le bon.
 */
function physicalSize(cssSize: number, exact?: number): number {
  const estimate = cssSize * window.devicePixelRatio;
  return exact !== undefined && Math.abs(exact - estimate) < 2 ? exact : Math.round(estimate);
}
