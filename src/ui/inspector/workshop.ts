import { ANIM_KEYS, type AnimKey, type SpeciesDef } from '../../core/types';
import { Diagnostics } from '../../data/diagnostics';
import { isObject, type JsonObject } from '../../data/reader';
import { readSpecies } from '../../data/species';
import type { Game } from '../../game';

interface Draft {
  /** Bloc de creatures.json sur lequel les réglages ont commencé. */
  base: JsonObject;
  /** Le même bloc, réglages compris. */
  block: JsonObject;
  /** Dernier bloc copié par le joueur, sinon `base` : la différence avec `block` n'existe que dans l'inspecteur. */
  copied: JsonObject;
}

/** Valeurs à écrire dans un bloc ; `null` retire le champ (retour à la valeur automatique). */
export type Changes = Record<string, unknown>;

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

  change(species: SpeciesDef, changes: Changes): void {
    this.edit(species, (block) => {
      merge(block, changes);
      keepAccepted(block, changes, readSpecies(block, new Diagnostics()));
    });
  }

  changeAnimation(species: SpeciesDef, key: AnimKey, changes: Changes): void {
    this.edit(species, (block) => {
      const animations = isObject(block.animations) ? block.animations : {};
      const current = animations[key];
      // La forme courte "idle": "idle.png" devient un objet pour accueillir le réglage.
      animations[key] = isObject(current) ? current : { file: typeof current === 'string' ? current : `${key}.png` };
      merge(animations[key] as JsonObject, changes);
      block.animations = animations;
      keepAccepted(animations[key] as JsonObject, changes, readSpecies(block, new Diagnostics()).animations[key]);
    });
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

  private edit(species: SpeciesDef, change: (block: JsonObject) => void): void {
    const draft = this.drafts.get(species.id) ?? { base: species.raw, block: structuredClone(species.raw), copied: species.raw };
    this.drafts.set(species.id, draft);
    change(draft.block);
    this.apply(species, draft.block);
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
    const { raw } = species;
    const edited = readSpecies(block, new Diagnostics());
    if (slicing(edited) === slicing(species)) {
      // Même découpage : on garde les planches, qui lisent fps et rowOrder en direct.
      for (const key of ANIM_KEYS) Object.assign(species.animations[key] ?? {}, edited.animations[key]);
      Object.assign(species, edited, { raw, animations: species.animations });
    } else {
      Object.assign(species, edited, { raw });
      this.game.sprites.buildSpecies(species);
    }
    this.game.events.emit('speciesEdited', { speciesId: species.id });
  }
}

/** Empreinte de tout ce qui oblige à redécouper les images. */
const slicing = ({ animations }: SpeciesDef): string =>
  JSON.stringify(ANIM_KEYS.map((key) => {
    const def = animations[key];
    return def && [def.file, def.mode, def.frameWidth, def.frameHeight, def.frameCount];
  }));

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

/** Remplace chaque nombre qui vient d'être saisi par celui que le jeu a retenu, borné au besoin : le bloc copié dit ce que montre l'écran. */
function keepAccepted(target: JsonObject, changes: Changes, accepted: object | undefined): void {
  for (const [key, value] of Object.entries(accepted ?? {})) {
    if (typeof changes[key] === 'number' && typeof value === 'number') target[key] = value;
  }
}

function merge(target: JsonObject, changes: Changes): void {
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete target[key];
    else target[key] = value;
  }
}
