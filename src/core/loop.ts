/** Durée maximale simulée par image : au retour d'un onglet inactif, rien ne se téléporte. */
const MAX_FRAME_SECONDS = 0.1;
/** Pas de simulation maximal : les rebonds restent stables même à faible cadence. */
const MAX_STEP_SECONDS = 1 / 60;

/** Boucle principale : delta time borné, découpé en petits pas, puis un seul rendu par image. */
export class GameLoop {
  private last = 0;
  private handle = 0;
  private lastErrorAt = -Infinity;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: (frameDt: number) => void,
  ) {}

  start(): void {
    this.stop();
    this.last = performance.now();
    this.handle = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.handle);
  }

  private readonly tick = (now: number): void => {
    // Replanifier d'abord : une erreur ponctuelle ne fige pas le jeu.
    this.handle = requestAnimationFrame(this.tick);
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
  };
}
