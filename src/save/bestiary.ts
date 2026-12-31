/** Amis sauvages d'une même espèce au bout desquels on la connaît assez pour s'en passer de mini-jeu. */
export const FAMILIAR_AFTER = 5;

/** Carnet du joueur : les espèces déjà vues, celles qu'il a accueillies, et combien il en a apprivoisé dans la nature. */
export class Bestiary {
  private seen = new Set<string>();
  private met = new Set<string>();
  private befriended = new Map<string, number>();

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

  /** Nombre d'animaux sauvages de cette espèce devenus amis. */
  friendsOf(speciesId: string): number {
    return this.befriended.get(speciesId) ?? 0;
  }

  get friendCount(): number {
    return [...this.befriended.values()].reduce((sum, count) => sum + count, 0);
  }

  /** Assez d'amis de cette espèce pour savoir comment l'approcher. */
  isFamiliar(speciesId: string): boolean {
    return this.friendsOf(speciesId) >= FAMILIAR_AFTER;
  }

  /** Vrai si l'on connaît bien au moins une espèce. */
  get hasFamiliar(): boolean {
    return [...this.befriended.keys()].some((id) => this.isFamiliar(id));
  }

  /** Compte un ami de plus ; renvoie `true` si l'espèce devient bien connue. */
  befriend(speciesId: string): boolean {
    const count = this.friendsOf(speciesId) + 1;
    this.befriended.set(speciesId, count);
    return count === FAMILIAR_AFTER;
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

  replaceAll({ seen, met, befriended }: BestiaryRecord): void {
    this.met = new Set(met);
    this.seen = new Set([...seen, ...met]);
    this.befriended = new Map(Object.entries(befriended ?? {}));
  }

  snapshot(): BestiaryRecord {
    return { seen: [...this.seen], met: [...this.met], befriended: Object.fromEntries(this.befriended) };
  }
}

export interface BestiaryRecord {
  seen: string[];
  met: string[];
  /** Amis sauvages par espèce ; `null` dans une sauvegarde d'avant ce décompte. */
  befriended: Record<string, number> | null;
}
