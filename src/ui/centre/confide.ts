import type { Adoption } from '../../centre/centre';
import { matchOf, MAX_STARS, reputationFor, SHINY_BONUS, SHINY_RENOWN, STAR_BONUS } from '../../centre/families';
import { CHARACTER_INFO, happinessText } from '../../centre/nature';
import { progressOf } from '../../centre/reputation';
import { plural } from '../../core/text';
import type { CreatureRecord, RequestRecord, SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { amount } from '../coins';
import { confirmDialog } from '../dialogs';
import { h } from '../dom';
import { speciesPortrait } from '../images';
import { milestonesOf, renownBar } from '../renown';
import { familyPortrait } from './family';

export const stars = (count: number, total: number): HTMLElement =>
  h('span', { class: 'stars', attrs: { role: 'img', 'aria-label': `${plural(count, 'étoile')} sur ${total}` } }, '★'.repeat(count), h('span', { class: 'stars__empty' }, '★'.repeat(total - count)));

/** Ce que ce nombre d'étoiles fait du don. */
export const donationTimes = (count: number): string => `×${STAR_BONUS[count] === 0.5 ? '½' : (STAR_BONUS[count] ?? 0)}`;

/** Ce que la famille aimerait le plus, en clair. */
export function wishOf(game: Game, { wish: { kind, value } }: RequestRecord): string {
  if (kind === 'shiny') return 'Un shiny, n’importe lequel';
  if (kind === 'trait') return `Un Pokémon ${value}`;
  return kind === 'type' ? `Le type ${value}` : (game.content.species.get(value)?.name ?? value);
}

/** Ce que ce Pokémon répond à cette envie, en un ou deux mots. */
function answerTo({ wish: { kind, value } }: RequestRecord, species: SpeciesDef): string {
  if (kind === 'trait' || kind === 'shiny') return value;
  return kind === 'type' ? species.types.join(' / ') : species.name;
}

/** Tous les pensionnaires, les mieux assortis d'abord ; la famille repart avec celui qu'on lui confie. */
export function chooseCompanion(game: Game, request: RequestRecord): Promise<void> {
  return new Promise((resolve) => {
    const candidates = game.roster
      .in('active')
      .map((record) => ({ record, species: game.speciesOf(record), match: matchOf(request, record, game.speciesOf(record)) }))
      .filter(({ species }) => game.rarityOf(species) !== 'legendary')
      .sort((a, b) => b.match.stars - a.match.stars || Number(b.match.wish) - Number(a.match.wish));
    const tick = (isMet: boolean, label: string): HTMLElement => h('span', { class: `tick${isMet ? ' is-met' : ''}` }, `${isMet ? '★' : '☆'} ${label}`);
    const dialog = h(
      'dialog',
      { class: 'dialog companions', attrs: { 'aria-labelledby': 'companions-title' } },
      h('h2', { id: 'companions-title' }, `Pour la famille ${request.family}`),
      h('p', { class: 'dialog__details' }, candidates.length > 0 ? 'Une étoile suffit, n’importe laquelle. Plus il y en a, plus le don est grand.' : 'Le ranch est vide : allez d’abord explorer.'),
      h(
        'ul',
        { class: 'companions__list' },
        ...candidates.map(({ record, species, match }) =>
          h(
            'li',
            {},
            h(
              'button',
              { type: 'button', class: 'companion', disabled: match.stars === 0, on: { click: () => (dialog.close(), void confirm(game, request, record, match.stars)) } },
              speciesPortrait(game, species, record.variant, 56),
              h(
                'span',
                { class: 'companion__text' },
                h('strong', {}, `${record.variant ? '✨ ' : ''}${record.nickname}`),
                h('span', { class: 'companion__ticks' }, tick(match.wish, answerTo(request, species)), tick(match.character, CHARACTER_INFO[record.character].label), tick(match.happiness, `${happinessText(record.happiness)}/${request.target}`)),
              ),
              h('span', { class: 'companion__worth' }, stars(match.stars, MAX_STARS), match.stars > 0 && h('span', {}, `Don ${donationTimes(match.stars)}`), match.stars > 0 && h('span', {}, `Réputation +${reputationFor(request.wealth, match.stars, game.rarityOf(species), record.variant)}`)),
            ),
          ),
        ),
      ),
      h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Fermer')),
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function confirm(game: Game, request: RequestRecord, record: CreatureRecord, count: number): Promise<void> {
  const species = game.speciesOf(record);
  const isLast = game.roster.all.filter(({ speciesId }) => speciesId === record.speciesId).length === 1;
  const agreed = await confirmDialog({
    title: `Confier ${record.nickname} ?`,
    details: [
      stars(count, MAX_STARS),
      h('p', {}, `${record.nickname} partira pour toujours avec la famille ${request.family}.${game.centre.hasHouse ? ' Elle vous écrira pour donner des nouvelles.' : ''}`),
      record.variant && h('p', { class: 'farewell__shiny' }, `✨ Il est shiny : la famille donnera ${SHINY_BONUS} fois plus, et votre réputation grandira ${SHINY_RENOWN} fois plus.`),
      isLast && h('p', {}, `C’est votre seul ${species.name}. Son espèce reste au Pokédex, et vous pourrez en rencontrer d’autres.`),
    ],
    confirmLabel: 'Confier',
    cancelLabel: 'Le garder',
  });
  if (!agreed) return;
  const adoption = game.confide(request.id, record.uid);
  if (adoption) celebrate(game, record, adoption);
}

function celebrate(game: Game, record: CreatureRecord, { request, stars: count, donation, reputation, newLevel }: Adoption): void {
  const points = game.centre.reputation;
  const { level, gained, needed } = progressOf(points);
  const brought = newLevel ? milestonesOf(game).filter((milestone) => milestone.level === newLevel && milestone.isReady).map(({ label }) => label) : [];
  const dialog = h(
    'dialog',
    { class: 'dialog farewell', attrs: { 'aria-labelledby': 'farewell-title' } },
    h('h2', { id: 'farewell-title' }, 'Une belle adoption !'),
    h('div', { class: 'farewell__pair' }, familyPortrait(game, request.look, request.wealth), h('span', { class: 'farewell__heart', attrs: { 'aria-hidden': 'true' } }, '♥'), speciesPortrait(game, game.speciesOf(record), record.variant, 96)),
    stars(count, MAX_STARS),
    h('p', {}, `La famille ${request.family} donne ${amount(donation)} pièces ${game.centre.hasHouse ? 'au centre' : 'à l’auberge'}.`),
    record.variant && h('p', { class: 'farewell__shiny' }, `✨ Don de shiny : ${SHINY_BONUS} fois plus !`),
...(reputation > 0
      ? [
          h('p', { class: 'farewell__reputation' }, `Réputation : +${plural(reputation, 'point')}`),
          h('div', { class: 'farewell__renown' }, h('strong', {}, `Niveau ${level}`), renownBar(points, points - reputation), h('span', {}, needed === null ? 'Maximum' : `${gained} / ${needed}`)),
        ]
      : []),
    newLevel !== null && h('p', { class: 'farewell__level' }, `${game.centre.hasHouse ? 'Le centre' : 'L’auberge'} passe au niveau ${newLevel} !${brought.length > 0 ? ` ${brought.join(' · ')}` : ''}`),
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button button--primary' }, `Au revoir, ${record.nickname} !`)),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    game.sendFamily();
  });
  document.body.append(dialog);
  dialog.showModal();
}
