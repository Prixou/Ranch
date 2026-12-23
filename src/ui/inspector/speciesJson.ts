import { isObject, type JsonObject } from '../../data/reader';

/**
 * Met en forme un bloc d'espèce comme dans creatures.json (une ligne par champ et par animation).
 * La première ligne n'est pas indentée : il suffit de remplacer l'ancien bloc, de { à }.
 */
export function formatSpecies(block: JsonObject): string {
  const lines = Object.entries(block).map(([key, value]) => {
    if (!isObject(value) || Object.keys(value).length === 0) return `      ${JSON.stringify(key)}: ${inline(value)}`;
    const entries = Object.entries(value).map(([name, entry]) => `        ${JSON.stringify(name)}: ${inline(entry)}`);
    return `      ${JSON.stringify(key)}: {\n${entries.join(',\n')}\n      }`;
  });
  return `{\n${lines.join(',\n')}\n    }`;
}

function inline(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`;
  if (!isObject(value)) return JSON.stringify(value);
  const entries = Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${inline(entry)}`);
  return entries.length > 0 ? `{ ${entries.join(', ')} }` : '{}';
}
