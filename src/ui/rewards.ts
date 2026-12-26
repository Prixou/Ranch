import { clamp } from '../core/math';
import type { Game } from '../game';
import { h } from './dom';
import { imageIcon } from './images';
import { menuIcon } from './iconButton';
import type { Nameplate } from './nameplate';
import type { RenownBadge } from './renown';

/** Millisecondes entre deux départs, puis pour tout le vol. */
const PAUSE = 55;
const FLIGHT = 950;
const COIN = 32;

/** Après une adoption, les pièces filent en tournant vers le porte-monnaie, et des étoiles vers la réputation. */
export class Rewards {
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private due: { points: number; donation: number } | null = null;

  constructor(
    private readonly game: Game,
    private readonly renown: RenownBadge,
    private readonly nameplate: Nameplate,
  ) {
    game.events.on('renownEarned', ({ points, donation }) => {
      renown.hold(points);
      nameplate.hold(donation);
      this.due = { points: points + (this.due?.points ?? 0), donation: donation + (this.due?.donation ?? 0) };
    });
  }

  /** L'envol attend que l'on ait dit au revoir : les fenêtres cachent le porte-monnaie. */
  update(): void {
    if (!this.due || document.querySelector('dialog[open]')) return;
    const { points, donation } = this.due;
    this.due = null;
    const { game, nameplate, renown } = this;
    const pieces = clamp(Math.round(6 + donation / 60), 6, 24);
    this.fly(pieces, this.inSight(nameplate.target, '.coins'), 'reward__coin', () => imageIcon(game.sprites.icon('coin'), COIN), (index) => {
      // La dernière apporte tout ce qui reste.
      nameplate.receive(index === pieces - 1 ? donation : Math.floor(donation / pieces));
      if (index % 2 === 0) game.audio.play('pickup', { pitch: 1.5 + index * 0.03, volume: 0.25 });
    });
    this.fly(clamp(points, 1, 9), this.inSight(renown.target, '.renown__star'), 'reward__star', () => menuIcon(game, 'level', 28), (index) => index === 0 && renown.receive());
  }

  /** Au téléphone, le panneau des adoptions recouvre l'écriteau : on vise alors ce qu'il en montre lui-même. */
  private inSight(target: Element | null, inPanel: string): Element | null {
    const panel = document.querySelector('.centre:not([hidden])');
    const stand = panel?.querySelector(inPanel);
    if (!panel || !stand || !target) return target;
    const { x, y, width, height } = target.getBoundingClientRect();
    const cover = panel.getBoundingClientRect();
    const isCovered = width === 0 || (x + width / 2 > cover.left && x + width / 2 < cover.right && y + height / 2 > cover.top && y + height / 2 < cover.bottom);
    return isCovered ? stand : target;
  }

  /** Une gerbe part du milieu de l'écran, puis chacun file vers `target`. */
  private fly(count: number, target: Element | null, className: string, draw: () => HTMLElement, land: (index: number) => void): void {
    const goal = target?.getBoundingClientRect();
    const from = { x: innerWidth / 2, y: innerHeight / 2 };
    for (let index = 0; index < count; index++) {
      if (this.calm.matches || !goal || goal.width === 0) {
        land(index);
        continue;
      }
      const piece = h('div', { class: `reward ${className}`, attrs: { 'aria-hidden': 'true' } }, draw());
      document.body.append(piece);
      const angle = Math.random() * Math.PI * 2;
      const spread = 40 + Math.random() * 70;
      const at = (x: number, y: number, scale: number): string => `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%) scale(${scale})`;
      const burst = at(from.x + Math.cos(angle) * spread, from.y + Math.sin(angle) * spread * 0.7, 1);
      const flight = piece.animate(
        [
          { transform: at(from.x, from.y, 0.4), opacity: 0, easing: 'cubic-bezier(0.1, 0.8, 0.4, 1)' },
          { transform: burst, opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
          { transform: at(goal.x + goal.width / 2, goal.y + goal.height / 2, 0.8), opacity: 1 },
        ],
        { duration: FLIGHT, delay: index * PAUSE, fill: 'both' },
      );
      flight.onfinish = () => {
        piece.remove();
        land(index);
      };
    }
  }
}
