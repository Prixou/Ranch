import type { Adoption } from '../../centre/centre';
import { householdName, matchOf, MAX_STARS, reputationFor, CHROMA_BONUS, CHROMA_RENOWN, STAR_BONUS, type Leaver } from '../../centre/families';
import { CHARACTER_INFO, happinessText } from '../../centre/nature';
import { progressOf, thresholdOf } from '../../centre/reputation';
import { capitalized, enumerate, plural } from '../../core/text';
import type { CreatureRecord, RequestRecord, SpeciesDef } from '../../core/types';
import { HOME_INFO, isHome } from '../../data/homes';
import type { Game } from '../../game';
import { amount } from '../coins';
import { confirmDialog } from '../dialogs';
import { h } from '../dom';
import { speciesPortrait } from '../images';
import { renownBar } from '../renown';
import { familyPortrait } from './family';

export const stars = (count: number, total: number): HTMLElement =>
  h('span', { class: 'stars', attrs: { role: 'img', 'aria-label': `${plural(count, 'étoile')} sur ${total}` } }, '★'.repeat(count), h('span', { class: 'stars__empty' }, '★'.repeat(total - count)));

/** Ce que ce nombre d'étoiles fait du don. */
export const donationTimes = (count: number): string => `×${STAR_BONUS[count] === 0.5 ? '½' : (STAR_BONUS[count] ?? 0)}`;

/** Leurs noms, l'un puis l'autre. */
const namesOf = (leavers: readonly Leaver[]): string => enumerate(leavers.map(({ record }) => record.nickname));

/** Ce que leur départ ferait gagner en réputation. */
const renownOf = ({ wealth }: RequestRecord, leavers: readonly Leaver[]): number => leavers.reduce((sum, { record, rarity, stars }) => sum + reputationFor(wealth, stars, rarity, record.variant), 0);

/** Les étoiles de chacun ; le nom ne sert qu'à deux. */
const starsOf = (leavers: readonly Leaver[]): HTMLElement[] => leavers.map(({ record, stars: count }) => (leavers.length > 1 ? h('p', { class: 'farewell__stars' }, record.nickname, stars(count, MAX_STARS)) : stars(count, MAX_STARS)));

/** Ceux-là se disent avant : « un petit animal ». */
const BEFORE: readonly string[] = ['petit', 'grand'];

/** Ce que la famille aimerait le plus, en clair. */
export function wishOf(game: Game, { wish: { kind, value } }: RequestRecord): string {
  if (kind === 'chroma') return 'Un chromatique, n’importe lequel';
  if (kind === 'trait') return BEFORE.includes(value) ? `Un ${value} animal` : `Un animal ${value}`;
  if (kind === 'home') return `Un animal ${isHome(value) ? HOME_INFO[value].from : value}`;
  return game.content.species.get(value)?.name ?? value;
}

/** Ce que cet animal répond à cette envie, en un ou deux mots. */
function answerTo({ wish: { kind, value } }: RequestRecord, species: SpeciesDef): string {
  if (kind === 'trait' || kind === 'chroma') return value;
  return kind === 'home' ? HOME_INFO[species.home].name : species.name;
}

/** Tous les pensionnaires, les mieux assortis d'abord ; la famille repart avec celui qu'on lui confie. */
export function chooseCompanion(game: Game, request: RequestRecord): Promise<void> {
  return new Promise((resolve) => {
    const candidates = game.roster
      .in('active')
      .map((record) => ({ record, species: game.speciesOf(record), match: matchOf(request, record, game.speciesOf(record)), leavers: game.leaversFor(request, record) }))
      .sort((a, b) => b.match.stars - a.match.stars || Number(b.match.wish) - Number(a.match.wish));
    const tick = (isMet: boolean, label: string): HTMLElement => h('span', { class: `tick${isMet ? ' is-met' : ''}` }, `${isMet ? '★' : '☆'} ${label}`);
    const dialog = h(
      'dialog',
      { class: 'dialog companions', attrs: { 'aria-labelledby': 'companions-title' } },
      h('h2', { id: 'companions-title' }, `Pour ${householdName(request)}`),
      h('p', { class: 'dialog__details' }, candidates.length > 0 ? 'Une étoile suffit, n’importe laquelle. Plus il y en a, plus le don est grand.' : 'Le ranch est vide : allez d’abord explorer.'),
      h(
        'ul',
        { class: 'companions__list' },
        ...candidates.map(({ record, species, match, leavers }) =>
          h(
            'li',
            {},
            h(
              'button',
              { type: 'button', class: 'companion', disabled: leavers.some(({ stars: count }) => count === 0), on: { click: () => (dialog.close(), void confide(game, request, record)) } },
              speciesPortrait(game, species, record.variant, 56),
              h(
                'span',
                { class: 'companion__text' },
                h('strong', {}, `${record.variant ? '✨ ' : ''}${record.nickname}`),
                leavers.length > 1 && h('span', { class: 'companion__bond' }, `♥ Part avec ${leavers[1]!.record.nickname}`),
                h('span', { class: 'companion__ticks' }, tick(match.wish, answerTo(request, species)), tick(match.character, CHARACTER_INFO[record.character].label), tick(match.happiness, `${happinessText(record.happiness)}/${request.target}`)),
              ),
              h('span', { class: 'companion__worth' }, stars(match.stars, MAX_STARS), ...(leavers.every(({ stars: count }) => count > 0) ? [h('span', {}, `Don ${leavers.map(({ stars: count }) => donationTimes(count)).join(' et ')}`), h('span', {}, `Réputation +${renownOf(request, leavers)}`)] : [])),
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

/** Demande une dernière fois, puis fait ses adieux ; son inséparable part avec lui. Vrai si l'on a dit oui. */
export async function confide(game: Game, request: RequestRecord, record: CreatureRecord): Promise<boolean> {
  const leavers = game.leaversFor(request, record);
  const names = namesOf(leavers);
  const isPair = leavers.length > 1;
  const chroma = leavers.find((leaver) => leaver.record.variant);
  const last = leavers.filter(({ species }) => game.roster.all.filter(({ speciesId }) => speciesId === species.id).length === 1);
  const agreed = await confirmDialog({
    title: `Confier ${names} ?`,
    details: [
      ...starsOf(leavers),
      h('p', {}, `${isPair ? 'Ces deux inséparables partiront ensemble,' : `${names} partira`} pour toujours${isPair ? ',' : ''} avec ${householdName(request)}.${game.hasMailbox ? ` Des lettres vous donneront de ${isPair ? 'leurs' : 'ses'} nouvelles.` : ''}`),
      chroma && h('p', { class: 'farewell__chroma' }, `✨ ${isPair ? chroma.record.nickname : 'Il'} est chromatique : ${isPair ? 'pour lui, ' : ''}le don sera ${CHROMA_BONUS} fois plus grand, et votre réputation grandira ${CHROMA_RENOWN} fois plus.`),
      last.length > 0 && h('p', {}, last.length > 1 ? `C’est votre seul ${last[0]!.species.name} et votre seul ${last[1]!.species.name}. Leurs espèces restent au Bestiaire, et vous pourrez en rencontrer d’autres.` : `C’est votre seul ${last[0]!.species.name}. Son espèce reste au Bestiaire, et vous pourrez en rencontrer d’autres.`),
    ],
    confirmLabel: 'Confier',
    cancelLabel: isPair ? 'Les garder' : 'Le garder',
  });
  if (!agreed) return false;
  const adoption = game.confide(request.id, record.uid);
  if (adoption) celebrate(game, adoption);
  return adoption !== null;
}

function celebrate(game: Game, { request, leavers, donation, reputation, newLevel }: Adoption): void {
  const points = game.centre.reputation;
  // Un niveau gagné se fête après les au revoir : ici, on voit seulement la barre se remplir jusqu'au bout.
  const shown = newLevel === null ? points : thresholdOf(newLevel)! - 0.01;
  const { level, gained, needed } = progressOf(shown);
  const dialog = h(
    'dialog',
    { class: 'dialog farewell', attrs: { 'aria-labelledby': 'farewell-title' } },
    h('h2', { id: 'farewell-title' }, leavers.length > 1 ? 'Ensemble pour toujours !' : 'Une belle adoption !'),
    h('div', { class: 'farewell__pair' }, familyPortrait(game, request, 'pair'), h('span', { class: 'farewell__heart', attrs: { 'aria-hidden': 'true' } }, '♥'), h('div', { class: 'farewell__friends' }, ...leavers.map(({ record, species }) => speciesPortrait(game, species, record.variant, 96)))),
    ...starsOf(leavers),
    h('p', {}, `${request.who ? 'Sa famille' : capitalized(householdName(request))} donne ${amount(donation)} pièces ${game.centre.hasHouse ? 'au centre' : 'à l’auberge'}.`),
    leavers.some(({ record }) => record.variant) && h('p', { class: 'farewell__chroma' }, `✨ Un chromatique : le don est ${CHROMA_BONUS} fois plus grand !`),
...(reputation > 0
      ? [
          h('p', { class: 'farewell__reputation' }, `Réputation : +${plural(reputation, 'point')}`),
          h('div', { class: 'farewell__renown' }, h('strong', {}, `Niveau ${level}`), renownBar(shown, points - reputation), h('span', {}, needed === null ? 'Maximum' : `${Math.round(gained)} / ${needed}`)),
        ]
      : []),
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button button--primary' }, `Au revoir, ${namesOf(leavers)} !`)),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (newLevel === null) game.sendFamily();
  });
  document.body.append(dialog);
  dialog.showModal();
}
