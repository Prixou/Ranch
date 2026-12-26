import type { SpeciesDef } from '../core/types';

type Registry = ReadonlyMap<string, SpeciesDef>;

/** Espèces vers lesquelles celle-ci peut évoluer : celles qui la citent dans « evolvesFrom », sauf les espèces mises de côté. */
export function evolutionsOf(registry: Registry, speciesId: string): SpeciesDef[] {
  return [...registry.values()].filter((species) => species.evolvesFrom === speciesId && species.id !== speciesId && !species.isShelved);
}

/** De l'espèce à son plus lointain ancêtre connu ; une boucle dans creatures.json s'arrête d'elle-même. */
export function ancestry(registry: Registry, speciesId: string): SpeciesDef[] {
  const line: SpeciesDef[] = [];
  for (let species = registry.get(speciesId); species && !line.includes(species); ) {
    line.push(species);
    species = species.evolvesFrom === null ? undefined : registry.get(species.evolvesFrom);
  }
  return line;
}
