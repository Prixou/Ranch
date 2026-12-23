export type Severity = 'error' | 'warning';

export interface Diagnostic {
  severity: Severity;
  /** Fichier concerné, relatif à public/assets/. */
  source: string;
  message: string;
}

/**
 * Journal des soucis d'assets (fichier absent, valeur invalide…). Rien n'est bloquant :
 * le jeu applique une solution de repli et l'inspecteur F2 affiche la liste.
 */
export class Diagnostics {
  private readonly entries = new Map<string, Diagnostic>();

  error(source: string, message: string): void {
    this.add({ severity: 'error', source, message });
  }

  warn(source: string, message: string): void {
    this.add({ severity: 'warning', source, message });
  }

  /** Oublie les entrées dont la source commence par `prefix` (avant une nouvelle vérification). */
  forget(prefix: string): void {
    for (const [key, entry] of this.entries) if (entry.source.startsWith(prefix)) this.entries.delete(key);
  }

  get list(): Diagnostic[] {
    return [...this.entries.values()].sort((a, b) => a.severity.localeCompare(b.severity) || a.source.localeCompare(b.source));
  }

  private add(entry: Diagnostic): void {
    this.entries.set(`${entry.source}|${entry.message}`, entry);
  }
}
