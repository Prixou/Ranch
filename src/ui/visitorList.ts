import type { Game } from '../game';
import type { Actor } from '../world/actor';
import type { Egg, Parcel } from '../world/things';
import { h, setText, syncChildren } from './dom';
import { hearts, updateHearts } from './hearts';
import { sheetIcon, speciesPortrait } from './images';

const PORTRAIT_SIZE = 40;

interface Chip {
  readonly element: HTMLElement;
  update(): void;
}

/** Sous l'enseigne : les visiteurs, les œufs et les cadeaux du moment. Un clic amène la vue sur eux. */
export class VisitorList {
  readonly element = h('div', { class: 'visitors', hidden: true, attrs: { role: 'group', 'aria-label': 'Visiteurs, œufs et cadeaux' } });
  private readonly cards = new Map<string, Chip>();

  constructor(private readonly game: Game) {
    // Les images ont pu changer : les vignettes sont recréées.
    for (const event of ['contentReloaded', 'densityChanged'] as const) game.events.on(event, () => this.cards.clear());
  }

  update(): void {
    const { game } = this;
    const { visitors, nursery, gifts } = game.world;
    const chips = [
      ...visitors.actors.map((actor) => this.chip(actor.uid, () => new VisitorChip(game, actor))),
      ...nursery.eggs.map((egg) => this.chip(egg.id, () => new EggChip(game, egg))),
      ...gifts.parcels.filter(({ carrierUid }) => !carrierUid).map((parcel) => this.chip(parcel.id, () => new ParcelChip(game, parcel))),
    ];
    for (const [id, card] of this.cards) if (!chips.includes(card)) this.cards.delete(id);
    for (const card of chips) card.update();
    this.element.hidden = chips.length === 0;
    syncChildren(this.element, chips.map(({ element }) => element));
  }

  private chip(id: string, create: () => Chip): Chip {
    let card = this.cards.get(id);
    if (!card) this.cards.set(id, (card = create()));
    return card;
  }
}

class VisitorChip {
  private readonly gauge = hearts(0);
  private readonly name = h('strong', { class: 'visitor__name' });
  readonly element: HTMLButtonElement;

  constructor(
    game: Game,
    private readonly actor: Actor,
  ) {
    const { uid, record } = actor;
    this.element = h(
      'button',
      { type: 'button', class: `visitor${record.variant ? ' is-rare' : ''}`, title: 'Aller voir ce visiteur', on: { click: () => (game.locate(uid), game.select(uid)) } },
      speciesPortrait(game, game.speciesOf(record), record.variant, PORTRAIT_SIZE),
      h('span', { class: 'visitor__text' }, this.name, this.gauge),
    );
  }

  update(): void {
    const { record } = this.actor;
    setText(this.name, `${record.nickname} sauvage`);
    updateHearts(this.gauge, record.friendship, 'Confiance');
  }
}

class EggChip {
  private readonly bar = h('span', { class: 'warmth', attrs: { role: 'progressbar', 'aria-label': 'Incubation', 'aria-valuemin': '0', 'aria-valuemax': '100' } });
  private readonly name = h('strong', { class: 'visitor__name' });
  readonly element: HTMLButtonElement;

  constructor(
    game: Game,
    private readonly egg: Egg,
  ) {
    this.element = h(
      'button',
      { type: 'button', class: 'visitor', title: 'Aller voir cet œuf', on: { click: () => game.renderer.camera.glideTo(egg) } },
      sheetIcon(game.sprites.item(egg.def), PORTRAIT_SIZE),
      h('span', { class: 'visitor__text' }, this.name, this.bar),
    );
  }

  update(): void {
    const { warmth } = this.egg;
    setText(this.name, warmth >= 1 ? 'Il éclot !' : warmth > 0.75 ? 'Presque éclos' : 'Œuf mystérieux');
    const percent = String(Math.floor(warmth * 100));
    if (this.bar.getAttribute('aria-valuenow') === percent) return;
    this.bar.setAttribute('aria-valuenow', percent);
    this.bar.style.setProperty('--fill', `${percent}%`);
  }
}

class ParcelChip implements Chip {
  readonly element: HTMLButtonElement;

  constructor(game: Game, parcel: Parcel) {
    this.element = h(
      'button',
      { type: 'button', class: 'visitor', title: 'Aller voir ce cadeau', on: { click: () => game.renderer.camera.glideTo(parcel) } },
      sheetIcon(game.sprites.item(parcel.def), PORTRAIT_SIZE),
      h('span', { class: 'visitor__text' }, h('strong', { class: 'visitor__name' }, 'Un cadeau'), h('span', { class: 'visitor__from' }, `de ${parcel.giverName}`)),
    );
  }

  update(): void {}
}
