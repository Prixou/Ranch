import type { Game } from '../game';
import type { Actor } from '../world/actor';
import { h, setText, syncChildren } from './dom';
import { hearts, updateHearts } from './hearts';
import { speciesPortrait } from './images';

const PORTRAIT_SIZE = 40;

/** Sous l'enseigne : les visiteurs du moment. Un clic amène la vue sur eux et ouvre leur fiche. */
export class VisitorList {
  readonly element = h('div', { class: 'visitors', hidden: true, attrs: { role: 'group', 'aria-label': 'Visiteurs sauvages' } });
  private readonly cards = new Map<string, VisitorChip>();

  constructor(private readonly game: Game) {}

  update(): void {
    const { actors } = this.game.world.visitors;
    for (const uid of this.cards.keys()) if (!actors.some((actor) => actor.uid === uid)) this.cards.delete(uid);
    this.element.hidden = actors.length === 0;
    syncChildren(
      this.element,
      actors.map((actor) => {
        let card = this.cards.get(actor.uid);
        if (!card) this.cards.set(actor.uid, (card = new VisitorChip(this.game, actor)));
        card.update(actor);
        return card.element;
      }),
    );
  }
}

class VisitorChip {
  private readonly gauge = hearts(0);
  private readonly name = h('strong', { class: 'visitor__name' });
  readonly element: HTMLButtonElement;

  constructor(game: Game, { uid, record }: Actor) {
    this.element = h(
      'button',
      { type: 'button', class: `visitor${record.variant ? ' is-rare' : ''}`, title: 'Aller voir ce visiteur', on: { click: () => (game.locate(uid), game.select(uid)) } },
      speciesPortrait(game, game.speciesOf(record), record.variant, PORTRAIT_SIZE),
      h('span', { class: 'visitor__text' }, this.name, this.gauge),
    );
  }

  update({ record }: Actor): void {
    setText(this.name, `${record.nickname} sauvage`);
    updateHearts(this.gauge, record.friendship, 'Confiance');
  }
}
