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
    return draft !== undefined && !isSameJson(draft.block, draft.base);
  }

  change(species: SpeciesDef, changes: Changes): void {
    this.edit(species, (block) => merge(block, changes));
  }

  changeAnimation(species: SpeciesDef, key: AnimKey, changes: Changes): void {
    this.edit(species, (block) => {
      const animations = isObject(block.animations) ? block.animations : {};
      const current = animations[key];
      // La forme courte "idle": "idle.png" devient un objet pour accueillir le réglage.
      animations[key] = isObject(current) ? current : { file: typeof current === 'string' ? current : `${key}.png` };
      merge(animations[key] as JsonObject, changes);
      block.animations = animations;
    });
  }

  reset(species: SpeciesDef): void {
    this.drafts.delete(species.id);
    this.apply(species, species.raw);
  }

  private edit(species: SpeciesDef, change: (block: JsonObject) => void): void {
    const draft = this.drafts.get(species.id) ?? { base: species.raw, block: structuredClone(species.raw) };
    this.drafts.set(species.id, draft);
    change(draft.block);
    this.apply(species, draft.block);
  }

  /**
   * Après « Recharger les assets », les réglages non recopiés sont repris là où ils en étaient ;
   * si le bloc du fichier a changé entre-temps, c'est lui qui fait foi.
   */
  private resumeDrafts(): void {
    for (const [id, draft] of this.drafts) {
      const species = this.game.content.species.get(id);
      if (species && isSameJson(species.raw, draft.base)) this.apply(species, draft.block);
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

const isSameJson = (a: JsonObject, b: JsonObject): boolean => JSON.stringify(a) === JSON.stringify(b);

function merge(target: JsonObject, changes: Changes): void {
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete target[key];
    else target[key] = value;
  }
}
