import { HOMES, RARITIES, type SpeciesDef } from '../../core/types';
import { enumerate, plural } from '../../core/text';
import { HOME_INFO } from '../../data/homes';
import type { Game } from '../../game';
import { FAMILIAR_AFTER } from '../../save/bestiary';
import type { Moment } from '../../world/visitors';
import { button, h, setText } from '../dom';
import { speciesPortrait } from '../images';
import { RARITY_LABEL } from '../rarity';

const PORTRAIT_SIZE = 64;
const PAGE_SIZE = 48;
/** Prismes prévus dans le jeu. */
const MAX_PRISMS = 3;
const MOMENT_LABEL: Record<Moment, string> = { day: 'Vient surtout le jour', night: 'Vient surtout la nuit' };

const normalize = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const choices = (label: string, options: readonly (readonly [value: string, label: string])[]): HTMLSelectElement =>
  h('select', { class: 'field bestiary__select', attrs: { 'aria-label': label } }, ...options.map(([value, text]) => h('option', { value }, text)));

interface Owned {
  total: number;
  chroma: number;
}

/**
 * Le Bestiaire : tous les animaux du jeu, par nom, par numéro, par lieu ou par rareté, et sous leurs couleurs chromatiques.
 * Un animal jamais vu y reste une silhouette avec un indice ; dans le bac à sable, tous s'adoptent.
 */
export class BestiaryPage {
  private readonly search = h('input', {
    class: 'field bestiary__search',
    type: 'search',
    placeholder: 'Nom ou numéro',
    autocomplete: 'off',
    attrs: { 'aria-label': 'Chercher un animal' },
  });
  private readonly homeSelect = choices('Filtrer par lieu', [['', 'Tous les lieux'], ...HOMES.map((id) => [id, HOME_INFO[id].name] as const)]);
  private readonly raritySelect = choices('Filtrer par rareté', [['', 'Raretés'], ...RARITIES.map((id) => [id, RARITY_LABEL[id]] as const)]);
  private readonly statusSelect = choices('Filtrer par rencontre', [['', 'Tous'], ['met', 'Accueillis'], ['familiar', 'Bien connus'], ['seen', 'Vus'], ['unknown', 'À découvrir']]);
  private readonly chromaToggle = h('button', { type: 'button', class: 'choice bestiary__chroma-toggle', attrs: { 'aria-pressed': 'false' }, title: 'Voir les couleurs chromatiques' }, '✨ Chromatique');
  private readonly summary = h('p', { class: 'bestiary__summary' });
  readonly element = h(
    'div',
    { class: 'bestiary-filters' },
    h('div', { class: 'bestiary__row' }, this.search, this.chromaToggle),
    h('div', { class: 'bestiary__row bestiary__row--selects' }, this.homeSelect, this.raritySelect, this.statusSelect),
    this.summary,
  );
  readonly moreButton = button('', () => {
    this.limit += PAGE_SIZE;
    this.onChange();
  });

  private showsChroma = false;
  private limit = PAGE_SIZE;

  constructor(
    private readonly game: Game,
    private readonly onChange: () => void,
  ) {
    const restart = (): void => {
      this.limit = PAGE_SIZE;
      onChange();
    };
    this.search.addEventListener('input', restart);
    for (const select of [this.homeSelect, this.raritySelect, this.statusSelect]) select.addEventListener('change', restart);
    this.chromaToggle.addEventListener('click', () => {
      this.showsChroma = !this.showsChroma;
      this.chromaToggle.setAttribute('aria-pressed', String(this.showsChroma));
      onChange();
    });
  }

  renderList(grid: HTMLElement): number {
    const { bestiary, content, prisms, roster } = this.game;
    const owned = new Map<string, Owned>();
    for (const { speciesId, variant } of roster.all) {
      const { total, chroma } = owned.get(speciesId) ?? { total: 0, chroma: 0 };
      owned.set(speciesId, { total: total + 1, chroma: chroma + Number(variant) });
    }
    const found = this.filteredSpecies();
    const shown = found.slice(0, this.limit);
    grid.replaceChildren(...shown.map((species) => this.card(species, owned.get(species.id) ?? { total: 0, chroma: 0 })));
    const facts = [
      plural(found.length, 'résultat'),
      `accueillis : ${bestiary.metCount} sur ${content.species.size}`,
      `vus : ${bestiary.seenCount}`,
      `amis sauvages : ${bestiary.friendCount}`,
      prisms > 0 && `prismes : ${prisms} sur ${MAX_PRISMS}`,
      `✨ ${roster.all.filter(({ variant }) => variant).length}`,
    ];
    setText(this.summary, facts.filter(Boolean).join(' · '));
    const remaining = found.length - shown.length;
    this.moreButton.hidden = remaining <= 0;
    if (remaining > 0) setText(this.moreButton, `En afficher ${Math.min(PAGE_SIZE, remaining)} de plus (il en reste ${remaining})`);
    return found.length;
  }

  private filteredSpecies(): SpeciesDef[] {
    const { bestiary, content, settings } = this.game;
    const query = normalize(this.search.value.trim());
    const number = Number(/^(?:n°?\s*|#)?(\d+)$/.exec(query)?.[1] ?? NaN);
    const [home, rarity, status] = [this.homeSelect.value, this.raritySelect.value, this.statusSelect.value];
    const isIn = (id: string): boolean => {
      if (status === 'met') return bestiary.hasMet(id);
      if (status === 'familiar') return bestiary.isFamiliar(id);
      if (status === 'seen') return bestiary.hasSeen(id) && !bestiary.hasMet(id);
      return status !== 'unknown' || !bestiary.hasSeen(id);
    };
    // Chercher un nom ne doit pas trahir une silhouette.
    const answers = (species: SpeciesDef): boolean => species.number === number || ((settings.sandbox || bestiary.hasSeen(species.id)) && [species.name, species.category].some((text) => normalize(text).includes(query)));
    return [...content.species.values()].filter((species) => (!home || species.home === home) && (!rarity || species.rarity === rarity) && isIn(species.id) && (!query || answers(species)));
  }

  private card(species: SpeciesDef, owned: Owned): HTMLElement {
    const { game } = this;
    const { sandbox } = game.settings;
    const isMet = game.bestiary.hasMet(species.id);
    const isKnown = sandbox || game.bestiary.hasSeen(species.id);
    const isChroma = isKnown && this.showsChroma;
    return h(
      'li',
      { class: `adoption${isChroma ? ' is-chroma-preview' : ''}${isKnown ? '' : ' is-unknown'}` },
      speciesPortrait(game, species, isChroma, PORTRAIT_SIZE),
      h(
        'div',
        { class: 'adoption__text' },
        h('strong', { class: 'adoption__name' }, `${species.number}. ${isKnown ? species.name : '???'}`),
        h('span', { class: 'adoption__category' }, isKnown ? species.category : RARITY_LABEL[species.rarity]),
        h('p', {}, isMet || sandbox ? species.description : this.hint(species)),
      ),
      h('div', { class: 'adoption__footer' }, h('span', { class: 'adoption__facts' }, this.facts(species, owned, isMet, isKnown)), sandbox && this.adoptButtons(species)),
    );
  }

  private facts(species: SpeciesDef, { total, chroma }: Owned, isMet: boolean, isKnown: boolean): string {
    const { bestiary, settings } = this.game;
    if (!isKnown) return 'Pas encore rencontré';
    const presence = total > 0 ? `${total} chez vous${chroma > 0 ? ` · ✨ ${chroma}` : ''}` : isMet ? 'Déjà accueilli' : settings.sandbox ? 'Nouveau' : 'Vu, pas encore accueilli';
    const count = bestiary.friendsOf(species.id);
    const bond = count === 0 ? '' : bestiary.isFamiliar(species.id) ? ` · Bien connu (${plural(count, 'ami')})` : ` · Amis : ${count} sur ${FAMILIAR_AFTER}`;
    return `${presence}${bond} · ${odds(this.game.chromaOdds(species))}`;
  }

  /** Où et quand le guetter. */
  private hint(species: SpeciesDef): string {
    const { content, world } = this.game;
    const { visitors } = world;
    const { weathers, seasons } = world.sky.favoritesOf(species);
    const liked = [...weathers, ...seasons].map(({ name }) => name.toLowerCase());
    const tastes = liked.length > 0 ? ` Préfère : ${enumerate(liked)}.` : '';
    const wild = content.biomes.flatMap(({ species: kinds }) => kinds).find(({ id }) => id === species.id);
    if (wild) return `Vit ${HOME_INFO[species.home].at}${wild.isNocturnal ? ', et ne sort que la nuit' : ''}.${tastes}`;
    if (!content.ranch.visitors.enabled) return 'Vit dans un lieu encore inconnu.';
    return `${MOMENT_LABEL[visitors.momentOf(species)]}, ${visitors.comesByWater(species) ? 'par la mare' : 'de la forêt'}.${tastes}`;
  }

  private adoptButtons({ id, name }: SpeciesDef): HTMLElement {
    const plain = button('Adopter', () => this.game.adopt(id), 'button button--primary button--small');
    plain.setAttribute('aria-label', `Adopter : ${name}`);
    const chroma = button('✨ Chromatique', () => this.game.adopt(id, true), 'button button--chroma button--small');
    chroma.setAttribute('aria-label', `Adopter : ${name}, chromatique`);
    return h('div', { class: 'adoption__actions' }, chroma, plain);
  }
}

/** Ses chances d'être chromatique. */
function odds(chance: number): string {
  if (chance <= 0) return 'jamais chromatique';
  return chance > 0.5 ? `chromatique : ${Math.round(chance * 100)} %` : `chromatique : 1 sur ${Math.round(1 / chance)}`;
}
