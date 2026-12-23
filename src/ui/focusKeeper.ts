const FOCUSABLE = 'button, input, select, textarea, summary';

/**
 * Au clavier, un bouton qui disparaît (créature transférée, panneau refermé, liste redessinée) emporte le
 * focus avec lui, et la touche Tab repart du début de la page. Ici, le focus passe à son plus proche voisin.
 */
export class FocusKeeper {
  private last: HTMLElement | null = null;
  /** Conteneurs de `last`, du plus proche au plus large, avec sa place parmi leurs éléments focalisables. */
  private trail: { container: HTMLElement; rank: number }[] = [];
  private isWaiting = false;

  constructor(private readonly root: HTMLElement) {
    // Juste avant chaque action, car la liste autour du bouton a pu changer depuis qu'il a le focus.
    for (const event of ['focusin', 'keydown', 'click'] as const) root.addEventListener(event, () => this.remember(), { capture: true });
  }

  /** À appeler à chaque image, une fois l'interface à jour. */
  update(): void {
    const { last } = this;
    if (!last || document.activeElement !== document.body) return;
    if (isUsable(last)) {
      // Toute l'interface s'était effacée (photo) ; sinon, le joueur a volontairement cliqué ailleurs.
      if (this.isWaiting) last.focus();
      else this.last = null;
      this.isWaiting = false;
      return;
    }
    const heir = this.nearest();
    this.isWaiting = !heir;
    heir?.focus();
  }

  private remember(): void {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || !this.root.contains(element)) return;
    this.last = element;
    this.isWaiting = false;
    this.trail = [];
    for (let container = element.parentElement; container; container = container === this.root ? null : container.parentElement) {
      this.trail.push({ container, rank: [...container.querySelectorAll(FOCUSABLE)].indexOf(element) });
    }
  }

  private nearest(): HTMLElement | null {
    for (const { container, rank } of this.trail) {
      if (!container.isConnected) continue;
      const candidates = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const heir = candidates.slice(rank).find(isUsable) ?? candidates.slice(0, rank).reverse().find(isUsable);
      if (heir) return heir;
    }
    return null;
  }
}

function isUsable(element: HTMLElement): boolean {
  return element.isConnected && !element.matches(':disabled') && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}
