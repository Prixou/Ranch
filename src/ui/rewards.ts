import { clamp } from '../core/math';
import type { Point } from '../core/types';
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

/** Après une adoption, les pièces filent en tournant vers le porte-monnaie, et des étoiles vers la réputation. Ce que donne un voyageur part de lui. */
export class Rewards {
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private due: { points: number; donation: number } | null = null;
  private paid: { amount: number; from: Point; praise?: number }[] = [];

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
    game.events.on('coinsEarned', (coins) => {
      nameplate.hold(coins.amount);
      if (coins.praise) renown.hold(coins.praise);
      this.paid.push(coins);
    });
  }

  /** L'envol attend que l'on ait dit au revoir : les fenêtres cachent le porte-monnaie. */
  update(): void {
    if (!(this.due || this.paid.length > 0) || document.querySelector('dialog[open]')) return;
    for (const { amount, from, praise } of this.paid) {
      this.pay(amount, this.onScreen(from));
      if (praise) this.praise(praise, this.onScreen(from));
    }
    this.paid = [];
    if (!this.due) return;
    const { points, donation } = this.due;
    this.due = null;
    this.pay(donation);
    this.praise(points);
  }

  private praise(points: number, from?: Point): void {
    const { game, renown } = this;
    this.fly(clamp(points, 1, 9), renown.target, 'reward__star', () => menuIcon(game, 'level', 28), (index) => index === 0 && renown.receive(), from);
  }

  private pay(amount: number, from?: Point): void {
    const { game, nameplate } = this;
    const pieces = clamp(Math.round(6 + amount / 60), 6, 24);
    this.fly(pieces, this.inSight(nameplate.target), 'reward__coin', () => imageIcon(game.sprites.icon('coin'), COIN), (index) => {
      // La dernière apporte tout ce qui reste.
      nameplate.receive(index === pieces - 1 ? amount - Math.floor(amount / pieces) * (pieces - 1) : Math.floor(amount / pieces));
      if (index % 2 === 0) game.audio.play('pickup', { pitch: 1.5 + index * 0.03, volume: 0.25 });
    }, from);
  }

  /** Un endroit du ranch, en pixels de la page ; au bord de l'écran s'il est hors de vue. */
  private onScreen(place: Point): Point {
    const { camera, canvas } = this.game.scene.renderer;
    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    const { x, y } = camera.toScreen(place);
    return { x: clamp(x / ratio, 0, innerWidth), y: clamp(y / ratio, 0, innerHeight) };
  }

  /** Au téléphone, le panneau des adoptions recouvre le porte-monnaie : on vise alors le sien. */
  private inSight(target: Element | null): Element | null {
    const panel = document.querySelector('.centre:not([hidden])');
    const stand = panel?.querySelector('.coins');
    if (!panel || !stand || !target) return target;
    const { x, y, width, height } = target.getBoundingClientRect();
    const cover = panel.getBoundingClientRect();
    const isCovered = width === 0 || (x + width / 2 > cover.left && x + width / 2 < cover.right && y + height / 2 > cover.top && y + height / 2 < cover.bottom);
    return isCovered ? stand : target;
  }

  /** Une gerbe part du milieu de l'écran, ou de `from`, puis chacun file vers `target`. */
  private fly(count: number, target: Element | null, className: string, draw: () => HTMLElement, land: (index: number) => void, from: Point = { x: innerWidth / 2, y: innerHeight / 2 }): void {
    const goal = target?.getBoundingClientRect();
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
