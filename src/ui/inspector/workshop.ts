import type { SpeciesDef } from '../../core/types';
import { Diagnostics } from '../../data/diagnostics';
import { isObject, type JsonObject } from '../../data/reader';
import { reread } from '../../data/species';
import type { Game } from '../../game';

interface Draft {
  /** Bloc de creatures.json sur lequel les réglages ont commencé. */
  base: JsonObject;
  /** Le même bloc, réglages compris. */
  block: JsonObject;
  /** Dernier bloc copié par le joueur, sinon `base` : la différence avec `block` n'existe que dans l'inspecteur. */
  copied: JsonObject;
}

/**
 * Réglages en direct des espèces. Chaque modification est écrite dans une copie du bloc JSON, puis
 * relue par le même code que creatures.json : l'écran montre donc exactement ce que donnera le
 * bloc une fois collé dans le fichier.
 */
export class SpeciesWorkshop {
  private readonly drafts = new Map<string, Draft>();

  constructor(private readonly game: Game) {
    game.events.on('contentReloaded', () => this.resumeDrafts());
  }

  /** Bloc JSON à jour d'une espèce. */
  block(species: SpeciesDef): JsonObject {
    return this.drafts.get(species.id)?.block ?? species.raw;
  }

  isModified(species: SpeciesDef): boolean {
    const draft = this.drafts.get(species.id);
    return draft !== undefined && !isSame(draft.block, draft.base);
  }

  /** Chaque nombre est borné par le jeu au besoin : le bloc copié dit ce que montre l'écran. */
  change(species: SpeciesDef, changes: Partial<Pick<SpeciesDef, 'size' | 'hitboxRadius' | 'speed'>>): void {
    const draft = this.drafts.get(species.id) ?? { base: species.raw, block: structuredClone(species.raw), copied: species.raw };
    this.drafts.set(species.id, draft);
    Object.assign(draft.block, changes);
    const accepted = reread(species, draft.block, new Diagnostics());
    for (const key of Object.keys(changes) as (keyof typeof changes)[]) draft.block[key] = accepted[key];
    this.apply(species, draft.block);
  }

  /** Le bloc vient d'être copié : ses réglages sont désormais entre les mains du joueur. */
  markCopied(species: SpeciesDef): void {
    const draft = this.drafts.get(species.id);
    if (draft) draft.copied = structuredClone(draft.block);
  }

  reset(species: SpeciesDef): void {
    this.drafts.delete(species.id);
    this.apply(species, species.raw);
  }

  /**
   * Après « Recharger les assets », les réglages reprennent là où ils en étaient. Si le bloc du fichier a
   * changé entre-temps, c'est lui qui fait foi : seuls les réglages jamais copiés sont reportés dessus.
   */
  private resumeDrafts(): void {
    for (const [id, draft] of this.drafts) {
      const species = this.game.content.species.get(id);
      if (species && !isSame(species.raw, draft.base)) {
        const { raw } = species;
        Object.assign(draft, { base: raw, block: replay(draft.copied, draft.block, raw), copied: raw });
      }
      if (species && !isSame(draft.block, draft.base)) this.apply(species, draft.block);
      else this.drafts.delete(id);
    }
  }

  private apply(species: SpeciesDef, block: JsonObject): void {
    Object.assign(species, reread(species, block, new Diagnostics()), { raw: species.raw });
    this.game.sprites.rebuild(species);
    this.game.events.emit('speciesEdited', { speciesId: species.id });
  }
}

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Refait sur `target` les changements qui mènent de `before` à `after`, champ par champ. */
function replay(before: JsonObject, after: JsonObject, target: JsonObject): JsonObject {
  const result = structuredClone(target);
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const [from, to, current] = [before[key], after[key], result[key]];
    if (isSame(from, to)) continue;
    if (to === undefined) delete result[key];
    else result[key] = isObject(from) && isObject(to) && isObject(current) ? replay(from, to, current) : structuredClone(to);
  }
  return result;
}
