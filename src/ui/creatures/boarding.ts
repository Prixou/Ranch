import type { Game } from '../../game';
import type { Fancy } from '../../core/types';
import { FANCIES } from '../../world/guests';
import { h, setText } from '../dom';
import { fancyIcon } from '../images';
import { describeFancy } from './mood';

const PICTURE = 44;

/** Dans la fiche d'un Pokémon en pension : ce dont il a envie, comment le lui offrir, et ce que rapportera son séjour. */
export class Boarding {
  private readonly picture = h('span', { class: 'boarding__picture' });
  private readonly want = h('strong');
  private readonly how = h('span');
  private readonly tally = h('p', { class: 'boarding__tally' });
  readonly element = h('div', { class: 'boarding', hidden: true }, h('div', { class: 'profile__wish' }, this.picture, h('p', {}, this.want, this.how)), this.tally);
  private shown: Fancy | null = null;

  constructor(private readonly game: Game) {}

  update(): void {
    const guest = this.game.world.guests.of(this.game.view.selectedUid);
    if (!guest) return;
    const { stay } = guest;
    const { fancy, granted, alone } = stay;
    const { want, how } = guest.isBusy ? { want: 'Il s’amuse tout seul.', how: 'Les jeux du ranch l’occupent très bien.' } : fancy ? describeFancy(this.game, fancy) : granted.length < FANCIES ? { want: 'Il découvre le ranch.', how: 'Une envie lui viendra bientôt.' } : { want: 'Le voilà comblé !', how: 'Il attend son voyageur.' };
    setText(this.want, want);
    setText(this.how, how);
    setText(this.tally, `Envies comblées : ${granted.length} sur ${FANCIES}${alone > 0 ? `, dont ${alone} tout seul` : ''} · ${this.game.billOf(stay)} pièces à son départ`);
    const { shown } = guest;
    if (shown === this.shown) return;
    this.shown = shown;
    this.picture.hidden = !shown;
    this.picture.replaceChildren(...(shown ? [fancyIcon(this.game, shown, PICTURE)] : []));
  }
}
