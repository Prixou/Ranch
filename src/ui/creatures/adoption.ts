import type { SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { button, h, plural, setText } from '../dom';
import { speciesPortrait } from '../images';

const PORTRAIT_SIZE = 64;
const PAGE_SIZE = 48;

const normalize = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Onglet Pokédex / Adoption : permet de parcourir les 1025 Pokémon par nom, numéro,
 * génération ou type, d'afficher leur version Shiny et de les adopter (chance normale ou Shiny garanti).
 */
export class PokedexAdoption {
  private readonly search = h('input', {
    class: 'field pokedex__search',
    type: 'search',
    placeholder: 'Nom ou #0025…',
    autocomplete: 'off',
    attrs: { 'aria-label': 'Chercher un Pokémon' },
  });
  private readonly genSelect = h('select', { class: 'field pokedex__select', attrs: { 'aria-label': 'Filtrer par génération' } });
  private readonly typeSelect = h('select', { class: 'field pokedex__select', attrs: { 'aria-label': 'Filtrer par type' } });
  private readonly shinyToggle = h(
    'button',
    {
      type: 'button',
      class: 'choice pokedex__shiny-toggle',
      attrs: { 'aria-pressed': 'false' },
      title: 'Afficher les sprites Shiny dans le Pokédex',
    },
    '✨ Shiny',
  );
  private readonly summary = h('p', { class: 'pokedex__summary' });
  readonly element = h(
    'div',
    { class: 'pokedex-filters' },
    h('div', { class: 'pokedex__row' }, this.search, this.shinyToggle),
    h('div', { class: 'pokedex__row pokedex__row--selects' }, this.genSelect, this.typeSelect),
    this.summary,
  );
  readonly moreButton = button('', () => {
    this.limit += PAGE_SIZE;
    this.onChange();
  });

  private previewShiny = false;
  private limit = PAGE_SIZE;
  private lastSignature = '';

  constructor(
    private readonly game: Game,
    private readonly onChange: () => void,
  ) {
    this.search.addEventListener('input', () => {
      this.limit = PAGE_SIZE;
      onChange();
    });
    this.genSelect.addEventListener('change', () => {
      this.limit = PAGE_SIZE;
      onChange();
    });
    this.typeSelect.addEventListener('change', () => {
      this.limit = PAGE_SIZE;
      onChange();
    });
    this.shinyToggle.addEventListener('click', () => {
      this.previewShiny = !this.previewShiny;
      this.shinyToggle.setAttribute('aria-pressed', String(this.previewShiny));
      onChange();
    });
    this.rebuildDropdowns();
  }

  refreshOptions(): void {
    const signature = String(this.game.content.species.size);
    if (signature !== this.lastSignature) this.rebuildDropdowns();
  }

  renderList(grid: HTMLElement): number {
    this.refreshOptions();
    const { game } = this;
    const ownedCounts = new Map<string, { total: number; shiny: number }>();
    let totalSpeciesOwned = 0;
    let totalShinyOwned = 0;
    for (const record of game.roster.all) {
      const entry = ownedCounts.get(record.speciesId) ?? { total: 0, shiny: 0 };
      if (entry.total === 0) totalSpeciesOwned++;
      entry.total++;
      if (record.variant) {
        entry.shiny++;
        totalShinyOwned++;
      }
      ownedCounts.set(record.speciesId, entry);
    }

    const filtered = this.filteredSpecies();
    const shown = filtered.slice(0, this.limit);
    grid.replaceChildren(...shown.map((species) => this.adoptionCard(species, ownedCounts.get(species.id) ?? { total: 0, shiny: 0 })));

    const totalDex = game.content.species.size;
    setText(
      this.summary,
      `${filtered.length} résultat${filtered.length > 1 ? 's' : ''} · Pokédex : ${totalSpeciesOwned}/${totalDex} · ✨ ${totalShinyOwned} shiny`,
    );

    const remaining = filtered.length - shown.length;
    this.moreButton.hidden = remaining <= 0;
    if (remaining > 0) {
      setText(this.moreButton, `Afficher ${Math.min(PAGE_SIZE, remaining)} Pokémon de plus (${remaining} restants)`);
    }
    return filtered.length;
  }

  private filteredSpecies(): SpeciesDef[] {
    const rawQuery = this.search.value.trim();
    const query = normalize(rawQuery);
    const numQuery = rawQuery.replace(/^#/, '').replace(/^0+/, '');
    const gen = this.genSelect.value ? Number(this.genSelect.value) : null;
    const type = this.typeSelect.value;

    const list: SpeciesDef[] = [];
    for (const species of this.game.content.species.values()) {
      if (gen !== null && species.gen !== gen) continue;
      if (type && !species.types.includes(type) && species.category !== type) continue;
      if (query) {
        const matchesName = normalize(species.name).includes(query);
        const matchesDex = species.dex !== null && numQuery !== '' && /^\d+$/.test(numQuery) && String(species.dex).includes(numQuery);
        if (!matchesName && !matchesDex) continue;
      }
      list.push(species);
    }
    return list;
  }

  private adoptionCard(species: SpeciesDef, owned: { total: number; shiny: number }): HTMLElement {
    const shinyText = owned.shiny > 0 ? ` · ✨ ${owned.shiny}` : '';
    const ownedText = owned.total > 0 ? `${plural(owned.total, 'au ranch', 'au ranch')}${shinyText}` : 'Nouveau';
    const odds = rarity(species.variantChance);
    const dexPrefix = species.dex !== null ? `#${String(species.dex).padStart(4, '0')} ` : '';
    const categoryLabel = species.types.length > 0 ? species.types.join(' / ') : species.category;

    const adoptNormal = button('Adopter', () => this.game.adopt(species.id), 'button button--primary button--small');
    adoptNormal.setAttribute('aria-label', `Adopter : ${species.name}`);
    const adoptShiny = button('✨ Shiny', () => this.game.adopt(species.id, true), 'button button--shiny button--small');
    adoptShiny.setAttribute('aria-label', `Adopter ${species.name} Shiny`);
    adoptShiny.title = `Faire venir ${species.name} en version Shiny`;

    return h(
      'li',
      { class: `adoption${this.previewShiny ? ' is-shiny-preview' : ''}` },
      speciesPortrait(this.game, species, this.previewShiny, PORTRAIT_SIZE),
      h(
        'div',
        { class: 'adoption__text' },
        h('strong', { class: 'adoption__name' }, `${dexPrefix}${species.name}`),
        h('span', { class: 'adoption__category' }, categoryLabel),
        h('p', {}, `${species.description}${species.gen ? ` · Gén. ${species.gen}` : ''}`),
      ),
      h(
        'div',
        { class: 'adoption__footer' },
        h('span', { class: 'adoption__facts' }, `${ownedText} · ${odds}`),
        h('div', { class: 'adoption__actions' }, adoptShiny, adoptNormal),
      ),
    );
  }

  private rebuildDropdowns(): void {
    const gens = new Set<number>();
    const types = new Set<string>();
    for (const species of this.game.content.species.values()) {
      if (species.gen !== null) gens.add(species.gen);
      for (const t of species.types) types.add(t);
    }
    const prevGen = this.genSelect.value;
    const prevType = this.typeSelect.value;
    this.genSelect.replaceChildren(
      h('option', { value: '' }, 'Toutes gén.'),
      ...[...gens].sort((a, b) => a - b).map((g) => h('option', { value: String(g) }, `Gén. ${g}`)),
    );
    this.typeSelect.replaceChildren(
      h('option', { value: '' }, 'Tous types'),
      ...[...types].sort((a, b) => a.localeCompare(b, 'fr')).map((t) => h('option', { value: t }, t)),
    );
    this.genSelect.value = prevGen;
    this.typeSelect.value = prevType;
    this.lastSignature = String(this.game.content.species.size);
  }
}

function rarity(chance: number): string {
  if (chance <= 0) return 'pas de shiny';
  if (chance > 0.5) return `shiny : ${Math.round(chance * 100)} %`;
  return `shiny : 1/${Math.round(1 / chance)}`;
}
