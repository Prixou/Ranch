import { MAX_STARS } from '../centre/families';
import type { Game } from '../game';
import type { Choice, Option } from '../world/world';
import { confide, stars } from './centre/confide';
import { button, h, setText } from './dom';
import { speciesPortrait } from './images';

const PORTRAIT_SIZE = 56;
/** Ce que ses étoiles disent d'un Pokémon : une, deux, trois. */
const LIKES = ['lui plaît un peu.', 'lui plaît beaucoup.', ': c’est le coup de foudre !'] as const;

interface Card {
  option: Option;
  element: HTMLButtonElement;
  verdict: HTMLElement;
}

/** Au-dessus des outils : une famille hésite entre trois Pokémon ; on les lui présente, puis on choisit. */
export class ChoiceCard {
  private readonly title = h('p', { class: 'hesitation__title', attrs: { 'aria-live': 'polite' } });
  private readonly list = h('div', { class: 'hesitation__options', attrs: { role: 'group', 'aria-label': 'Les trois Pokémon' } });
  private readonly agree = button('Confier', () => this.confide(), 'button button--primary button--small');
  readonly element = h('section', { class: 'hesitation', hidden: true, attrs: { 'aria-label': 'Une famille hésite' } }, this.title, this.list, h('div', { class: 'hesitation__actions' }, button('Une autre fois', () => this.shown?.close(), 'button button--quiet button--small'), this.agree));
  private shown: Choice | null = null;
  private cards: readonly Card[] = [];

  constructor(private readonly game: Game) {}

  update(): void {
    const { game, element } = this;
    const choice = game.outing || game.house || game.isEditing ? null : game.world.choice;
    element.hidden = choice === null;
    if (!choice) return;
    const { options, picked, request } = choice;
    if (choice !== this.shown || options.length !== this.cards.length) {
      this.shown = choice;
      this.cards = options.map((option) => this.card(option));
      this.list.replaceChildren(...this.cards.map((card) => card.element));
    }
    for (const { option, element: card, verdict } of this.cards) {
      card.setAttribute('aria-pressed', String(option === picked));
      if (option.isKnown && verdict.childElementCount === 0) verdict.replaceChildren(stars(option.stars, MAX_STARS));
    }
    const name = picked?.actor.record.nickname;
    const verdict = picked?.isKnown ? `${name} ${LIKES[picked.stars - 1] ?? LIKES[0]}` : null;
    setText(this.title, verdict ?? (picked ? `La famille ${request.family} regarde ${name}…` : `La famille ${request.family} hésite entre trois Pokémon. Touchez-les pour les présenter.`));
    this.agree.disabled = !picked?.isKnown;
    setText(this.agree, name ? `Confier ${name}` : 'Confier');
  }

  private card(option: Option): Card {
    const { record, species } = option.actor;
    const verdict = h('span', { class: 'hesitation__verdict' }, 'Présenter');
    const element = h('button', { type: 'button', class: 'hesitation__option', on: { click: () => this.present(option) } }, speciesPortrait(this.game, species, record.variant, PORTRAIT_SIZE), h('strong', {}, record.nickname), verdict);
    return { option, element, verdict };
  }

  /** On regarde là-bas, si la vue s'en était éloignée. */
  private present(option: Option): void {
    const { shown, game } = this;
    shown?.present(option);
    if (shown) game.renderer.camera.glideTo(shown.view);
  }

  private confide(): void {
    const { shown, game } = this;
    const option = shown?.picked;
    if (!shown || !option) return;
    if (!shown.isTrial) return void confide(game, shown.request, option.actor.record);
    game.toast(`Dans une vraie visite, ${option.actor.record.nickname} serait parti avec la famille ${shown.request.family}.`);
    shown.close(true);
  }
}
