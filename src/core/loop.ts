/** Durée maximale simulée par image : au retour d'un onglet inactif, rien ne se téléporte. */
const MAX_FRAME_SECONDS = 0.1;
/** Pas de simulation maximal : les rebonds restent stables même à faible cadence. */
const MAX_STEP_SECONDS = 1 / 60;
/** Silence du navigateur, en millisecondes, au bout duquel le jeu avance de lui-même ; puis son rythme tant que cela dure. */
const PATIENCE_MS = 250;
const OWN_PACE_MS = 16;
/** Entre deux images, le navigateur doit pouvoir afficher et écouter le doigt. */
const MIN_REST_MS = 4;

/**
 * Boucle principale : delta time borné, découpé en petits pas, puis un seul rendu par image.
 *
 * Safari n'accorde qu'une image toutes les dix secondes à une page intégrée dans une autre quand il la croit hors de
 * l'écran, et il lui arrive de se tromper (dans l'application Claude, sur téléphone). Une minuterie prend alors le relais.
 */
export class GameLoop {
  private last = 0;
  private lastFrameAt = -Infinity;
  private lastErrorAt = -Infinity;
  /** Le navigateur ne donne plus d'images : le jeu suit son propre rythme. */
  private isAlone = false;
  private timer = 0;
  /** Une minuterie relancée par une minuterie finirait par ne sonner qu'une fois par seconde ; relancée par un message, non. */
  private readonly alarm = new MessageChannel();

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: (frameDt: number) => void,
  ) {}

  start(): void {
    this.last = performance.now();
    this.alarm.port1.onmessage = () => {
      // Page cachée : le jeu est en pause.
      this.isAlone = !document.hidden;
      if (this.isAlone) this.tick(performance.now());
      else this.setAlarm(PATIENCE_MS);
    };
    requestAnimationFrame(this.onFrame);
    this.setAlarm(PATIENCE_MS);
  }

  private readonly onFrame = (now: number): void => {
    // Replanifier d'abord : une erreur ponctuelle ne fige pas le jeu.
    requestAnimationFrame(this.onFrame);
    // Deux images de suite : le navigateur a repris son rythme.
    if (now - this.lastFrameAt < PATIENCE_MS) this.isAlone = false;
    this.lastFrameAt = now;
    this.tick(now);
  };

  private setAlarm(delay: number): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.alarm.port2.postMessage(null), delay);
  }

  private tick(now: number): void {
    const startedAt = performance.now();
    const frameDt = Math.min(Math.max((now - this.last) / 1000, 0), MAX_FRAME_SECONDS);
    this.last = now;
    try {
      for (let remaining = frameDt; remaining > 1e-6; remaining -= MAX_STEP_SECONDS) {
        this.update(Math.min(remaining, MAX_STEP_SECONDS));
      }
      this.render(frameDt);
    } catch (error) {
      if (now - this.lastErrorAt > 5000) {
        this.lastErrorAt = now;
        console.error('Erreur pendant une image du jeu (la boucle continue)', error);
      }
    }
    this.setAlarm(this.isAlone ? Math.max(MIN_REST_MS, OWN_PACE_MS - (performance.now() - startedAt)) : PATIENCE_MS);
  }
}
