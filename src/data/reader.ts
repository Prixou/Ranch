import { clamp } from '../core/math';
import type { Diagnostics } from './diagnostics';
import { suggestion } from './suggest';

export type JsonObject = Record<string, unknown>;

export const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface NumberLimits {
  min?: number;
  max?: number;
  integer?: boolean;
}

/**
 * Lecture tolérante d'un objet JSON : une valeur absente prend sa valeur par défaut en silence,
 * une valeur invalide aussi, mais avec un avertissement visible dans l'inspecteur.
 */
export class Reader {
  private readonly source: JsonObject;
  /** Clés que le jeu a demandées, présentes ou non. */
  private readonly known = new Set<string>();
  private readonly parts: Reader[] = [];
  private isRejected = false;

  constructor(
    value: unknown,
    readonly file: string,
    private readonly diagnostics: Diagnostics,
    private readonly path = '',
  ) {
    this.source = isObject(value) ? value : {};
    if (value !== undefined && !isObject(value)) this.warn('un objet { … } était attendu');
  }

  has(key: string): boolean {
    this.known.add(key);
    return this.source[key] !== undefined && this.source[key] !== null;
  }

  keys(): string[] {
    return Object.keys(this.source);
  }

  raw(key: string): unknown {
    this.known.add(key);
    return this.source[key];
  }

  number(key: string, fallback: number, limits: NumberLimits = {}): number {
    return this.optionalNumber(key, limits) ?? fallback;
  }

  optionalNumber(key: string, { min = -Infinity, max = Infinity, integer = false }: NumberLimits = {}): number | null {
    if (!this.has(key)) return null;
    const value = this.source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      this.warn(`« ${key} » doit être un nombre`);
      return null;
    }
    const accepted = clamp(integer ? Math.round(value) : value, min, max);
    if (accepted !== value) this.warn(`« ${key} » vaut ${value}, ramené à ${accepted}`);
    return accepted;
  }

  text(key: string, fallback: string): string {
    return this.optionalText(key) ?? fallback;
  }

  optionalText(key: string): string | null {
    if (!this.has(key)) return null;
    const value = this.source[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    this.warn(`« ${key} » doit être un texte non vide`);
    return null;
  }

  flag(key: string, fallback: boolean): boolean {
    if (!this.has(key)) return fallback;
    const value = this.source[key];
    if (typeof value === 'boolean') return value;
    this.warn(`« ${key} » doit valoir true ou false`);
    return fallback;
  }

  choice<Option extends string>(key: string, options: readonly Option[], fallback: Option): Option {
    if (!this.has(key)) return fallback;
    const value = this.source[key];
    if (options.includes(value as Option)) return value as Option;
    this.warn(`« ${key} » vaut ${JSON.stringify(value)} ; valeurs possibles : ${options.join(', ')}`);
    return fallback;
  }

  list(key: string): unknown[] {
    if (!this.has(key)) return [];
    const value = this.source[key];
    if (Array.isArray(value)) return value;
    this.warn(`« ${key} » doit être une liste [ … ]`);
    return [];
  }

  texts(key: string): string[] {
    return this.list(key).filter((value): value is string => typeof value === 'string' && value.trim() !== '');
  }

  child(key: string, value = this.raw(key)): Reader {
    return this.part(value ?? undefined, key);
  }

  children(key: string): Reader[] {
    return this.list(key).map((value, index) => this.part(value, `${key}[${index}]`));
  }

  warn(message: string): void {
    this.diagnostics.warn(this.file, this.path ? `${this.path} : ${message}` : message);
  }

  /** Renonce à ce bloc : inutile de commenter ses autres champs. */
  reject(message: string): void {
    this.warn(message);
    this.isRejected = true;
  }

  /**
   * À appeler une fois tout lu : signale les clés que le jeu n'a jamais demandées, sans doute mal
   * orthographiées, ici et dans les blocs imbriqués. Celles qui commencent par « _ » sont des notes.
   */
  reportUnknownKeys(): void {
    if (this.isRejected) return;
    for (const key of this.keys()) {
      if (this.known.has(key) || key.startsWith('_')) continue;
      this.warn(`« ${key} » est inconnu, donc ignoré${suggestion(key, this.known) || ` (champs possibles : ${[...this.known].join(', ')})`}`);
    }
    for (const part of this.parts) part.reportUnknownKeys();
  }

  private part(value: unknown, key: string): Reader {
    const part = new Reader(value, this.file, this.diagnostics, this.at(key));
    this.parts.push(part);
    return part;
  }

  private at(key: string): string {
    return this.path ? `${this.path}.${key}` : key;
  }
}
