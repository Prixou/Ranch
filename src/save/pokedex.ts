/** Carnet du joueur : les espèces déjà vues au ranch, et celles qu'il a accueillies au moins une fois. */
export class Pokedex {
  private seen = new Set<string>();
  private met = new Set<string>();

  hasSeen(speciesId: string): boolean {
    return this.seen.has(speciesId);
  }

  hasMet(speciesId: string): boolean {
    return this.met.has(speciesId);
  }

  get metCount(): number {
    return this.met.size;
  }

  get seenCount(): number {
    return this.seen.size;
  }

  see(speciesId: string): void {
    this.seen.add(speciesId);
  }

  /** Renvoie `true` si c'est une première rencontre. */
  meet(speciesId: string): boolean {
    const isNew = !this.met.has(speciesId);
    this.met.add(speciesId);
    this.seen.add(speciesId);
    return isNew;
  }

  replaceAll({ seen, met }: PokedexRecord): void {
    this.met = new Set(met);
    this.seen = new Set([...seen, ...met]);
  }

  snapshot(): PokedexRecord {
    return { seen: [...this.seen], met: [...this.met] };
  }
}

export interface PokedexRecord {
  seen: string[];
  met: string[];
}
