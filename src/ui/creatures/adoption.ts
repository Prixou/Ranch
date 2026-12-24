import type { Rarity, SpeciesDef } from '../../core/types';
import { enumerate, plural } from '../../core/text';
import type { Game } from '../../game';
import { FAMILIAR_AFTER } from '../../save/pokedex';
import type { Moment } from '../../world/visitors';
import { button, h, setText } from '../dom';
import { speciesPortrait } from '../images';

const PORTRAIT_SIZE = 64;
const PAGE_SIZE = 48;
/** Charmes Chroma prévus dans le jeu. */
const MAX_CHARMS = 3;
const MOMENT_LABEL: Record<Moment, string> = { day: 'Vient surtout le jour', night: 'Vient surtout la nuit', any: 'Vient à toute heure' };
const RARITY_LABEL: Record<Rarity, string> = { common: 'Courant', uncommon: 'Peu courant', rare: 'Rare', legendary: 'Légendaire' };

const normalize = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Onglet Pokédex / Adoption : permet de parcourir les 1025 Pokémon par nom, numéro,
 * génération ou type et d'afficher leur version Shiny. En partie normale, une espèce jamais vue reste
 * une silhouette avec un indice ; dans le bac à sable, toutes s'adoptent (chance normale ou Shiny garanti).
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
  private readonly statusSelect = h(
    'select',
    { class: 'field pokedex__select', attrs: { 'aria-label': 'Filtrer par rencontre' } },
    h('option', { value: '' }, 'Tous'),
    h('option', { value: 'met' }, 'Accueillis'),
    h('option', { value: 'familiar' }, 'Bien connus'),
    h('option', { value: 'seen' }, 'Vus'),
    h('option', { value: 'unknown' }, 'À découvrir'),
  );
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
    h('div', { class: 'pokedex__row pokedex__row--selects' }, this.genSelect, this.typeSelect, this.statusSelect),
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
    this.statusSelect.addEventListener('change', () => {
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
    let totalShinyOwned = 0;
    for (const record of game.roster.all) {
      const entry = ownedCounts.get(record.speciesId) ?? { total: 0, shiny: 0 };
      entry.total++;
      if (record.variant) {
        entry.shiny++;
        totalShinyOwned++;
      }
      ownedCounts.set(record.speciesId, entry);
    }

    const filtered = this.filteredSpecies();
    const shown = filtered.slice(0, this.limit);
    grid.replaceChildren(...shown.map((species) => this.card(species, ownedCounts.get(species.id) ?? { total: 0, shiny: 0 })));

    const totalDex = game.content.species.size;
    setText(
      this.summary,
      `${filtered.length} résultat${filtered.length > 1 ? 's' : ''} · accueillis : ${game.pokedex.metCount}/${totalDex} · vus : ${game.pokedex.seenCount} · amis sauvages : ${game.pokedex.friendCount}${game.charms > 0 ? ` · Charme Chroma : ${game.charms}/${MAX_CHARMS}` : ''} · ✨ ${totalShinyOwned}`,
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
    const status = this.statusSelect.value;

    const list: SpeciesDef[] = [];
    for (const species of this.game.content.species.values()) {
      if (gen !== null && species.gen !== gen) continue;
      if (type && !species.types.includes(type) && species.category !== type) continue;
      const { pokedex, settings } = this.game;
      if (status === 'met' && !pokedex.hasMet(species.id)) continue;
      if (status === 'familiar' && !pokedex.isFamiliar(species.id)) continue;
      if (status === 'seen' && (pokedex.hasMet(species.id) || !pokedex.hasSeen(species.id))) continue;
      if (status === 'unknown' && pokedex.hasSeen(species.id)) continue;
      if (query) {
        // Chercher un nom ne doit pas trahir une silhouette.
        const matchesName = (settings.sandbox || pokedex.hasSeen(species.id)) && normalize(species.name).includes(query);
        const matchesDex = species.dex !== null && numQuery !== '' && /^\d+$/.test(numQuery) && String(species.dex).includes(numQuery);
        if (!matchesName && !matchesDex) continue;
      }
      list.push(species);
    }
    return list;
  }

  private card(species: SpeciesDef, owned: { total: number; shiny: number }): HTMLElement {
    const { game } = this;
    const { sandbox } = game.settings;
    const isMet = game.pokedex.hasMet(species.id);
    const isKnown = sandbox || game.pokedex.hasSeen(species.id);
    const dexPrefix = species.dex !== null ? `#${String(species.dex).padStart(4, '0')} ` : '';
    const types = species.types.length > 0 ? species.types.join(' / ') : species.category;
    const showsShiny = isKnown && this.previewShiny;
    return h(
      'li',
      { class: `adoption${showsShiny ? ' is-shiny-preview' : ''}${isKnown ? '' : ' is-unknown'}` },
      speciesPortrait(game, species, showsShiny, PORTRAIT_SIZE),
      h(
        'div',
        { class: 'adoption__text' },
        h('strong', { class: 'adoption__name' }, `${dexPrefix}${isKnown ? species.name : '???'}`),
        h('span', { class: 'adoption__category' }, isKnown ? types : RARITY_LABEL[species.rarity]),
        h('p', {}, isMet || sandbox ? `${species.description}${species.gen ? ` · Gén. ${species.gen}` : ''}` : this.hint(species)),
      ),
      h(
        'div',
        { class: 'adoption__footer' },
        h('span', { class: 'adoption__facts' }, this.facts(species, owned, isMet, isKnown)),
        sandbox && this.adoptButtons(species),
      ),
    );
  }

  private facts(species: SpeciesDef, { total, shiny }: { total: number; shiny: number }, isMet: boolean, isKnown: boolean): string {
    const { sandbox } = this.game.settings;
    if (!isKnown) return 'Pas encore rencontré';
    const shinyText = shiny > 0 ? ` · ✨ ${shiny}` : '';
    const presence = total > 0 ? `${total} au ranch${shinyText}` : isMet ? 'Déjà accueilli' : sandbox ? 'Nouveau' : 'Vu, pas encore accueilli';
    const { pokedex } = this.game;
    const count = pokedex.friendsOf(species.id);
    const bond = count === 0 ? '' : pokedex.isFamiliar(species.id) ? ` · Bien connu (${plural(count, 'ami')})` : ` · Amis : ${count}/${FAMILIAR_AFTER}`;
    return `${presence}${bond} · ${rarity(this.game.shinyOdds(species))}`;
  }

  /** Où et quand guetter l'espèce. */
  private hint(species: SpeciesDef): string {
    const { content, pokedex, world } = this.game;
    const { visitors } = world;
    const { weathers, seasons } = world.sky.favoritesOf(species);
    const liked = [...weathers, ...seasons].map(({ name }) => name.toLowerCase());
    const tastes = liked.length > 0 ? ` Préfère : ${enumerate(liked)}.` : '';
    const biome = content.biomes.find(({ species: kinds }) => kinds.some(({ id }) => id === species.id));
    const parent = species.evolvesFrom === null ? undefined : content.species.get(species.evolvesFrom);
    const family = parent && pokedex.hasSeen(parent.id) ? ` Évolution de ${parent.name}.` : '';
    if (biome) return `Lieu : ${biome.name}${biome.species.find(({ id }) => id === species.id)?.isNocturnal ? ', la nuit seulement' : ''}.${tastes}${family}`;
    if (!content.ranch.visitors.enabled) return family.trim() || 'Vit dans un lieu encore inconnu.';
    return `${MOMENT_LABEL[visitors.momentOf(species)]}, ${visitors.comesByWater(species) ? 'par la mare' : 'de la forêt'}.${tastes}${family}`;
  }

  private adoptButtons(species: SpeciesDef): HTMLElement {
    const adoptNormal = button('Adopter', () => this.game.adopt(species.id), 'button button--primary button--small');
    adoptNormal.setAttribute('aria-label', `Adopter : ${species.name}`);
    const adoptShiny = button('✨ Shiny', () => this.game.adopt(species.id, true), 'button button--shiny button--small');
    adoptShiny.setAttribute('aria-label', `Adopter ${species.name} Shiny`);
    adoptShiny.title = `Faire venir ${species.name} en version Shiny`;
    return h('div', { class: 'adoption__actions' }, adoptShiny, adoptNormal);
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
      h('option', { value: '' }, 'Gén.'),
      ...[...gens].sort((a, b) => a - b).map((g) => h('option', { value: String(g) }, `Gén. ${g}`)),
    );
    this.typeSelect.replaceChildren(
      h('option', { value: '' }, 'Types'),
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
