import type { CreatureRecord, SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { h } from '../dom';

const ALL_SPECIES = '';

/** Ignore la casse et les accents : « meringue » trouve « Méringue ». */
const normalize = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Recherche par surnom, filtre par espèce et par variante rare. */
export class CreatureFilters {
  private readonly search = h('input', {
    class: 'field filters__search',
    type: 'search',
    placeholder: 'Surnom',
    autocomplete: 'off',
    attrs: { 'aria-label': 'Chercher un surnom' },
  });
  private readonly species = h('select', { class: 'field filters__species', attrs: { 'aria-label': 'Filtrer par espèce' } });
  private readonly rare = h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': 'false' }, title: 'N’afficher que les variantes rares' }, 'Rares');
  readonly element = h('div', { class: 'filters' }, this.search, this.species, this.rare);
  private rareOnly = false;

  constructor(
    private readonly game: Game,
    private readonly onChange: () => void,
  ) {
    this.search.addEventListener('input', onChange);
    this.species.addEventListener('change', onChange);
    this.rare.addEventListener('click', () => this.setRareOnly(!this.rareOnly));
  }

  get isActive(): boolean {
    return this.search.value.trim() !== '' || this.species.value !== ALL_SPECIES || this.rareOnly;
  }

  accepts(record: CreatureRecord): boolean {
    if (this.rareOnly && !record.variant) return false;
    if (this.species.value !== ALL_SPECIES && record.speciesId !== this.species.value) return false;
    return normalize(record.nickname).includes(normalize(this.search.value.trim()));
  }

  clear(): void {
    this.search.value = '';
    this.species.value = ALL_SPECIES;
    this.setRareOnly(false);
  }

  /** Liste les espèces, rangées par catégorie, avec le nombre de créatures concernées. */
  refresh(records: readonly CreatureRecord[]): void {
    const counts = new Map<string, number>();
    for (const { speciesId } of records) counts.set(speciesId, (counts.get(speciesId) ?? 0) + 1);

    const categories = new Map<string, SpeciesDef[]>();
    const absent = records.filter(({ speciesId }) => !this.game.content.species.has(speciesId)).map((record) => this.game.speciesOf(record));
    for (const species of new Map([...this.game.content.species.values(), ...absent].map((def) => [def.id, def])).values()) {
      categories.set(species.category, [...(categories.get(species.category) ?? []), species]);
    }

    const chosen = this.species.value;
    this.species.replaceChildren(
      h('option', { value: ALL_SPECIES }, 'Toutes les espèces'),
      ...[...categories].map(([label, list]) =>
        h('optgroup', { label }, ...list.map(({ id, name }) => h('option', { value: id }, `${name} (${counts.get(id) ?? 0})`))),
      ),
    );
    this.species.value = chosen;
    if (this.species.selectedIndex === -1) this.species.value = ALL_SPECIES;
  }

  private setRareOnly(rareOnly: boolean): void {
    this.rareOnly = rareOnly;
    this.rare.setAttribute('aria-pressed', String(rareOnly));
    this.onChange();
  }
}
