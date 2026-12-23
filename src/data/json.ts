/** Erreur de syntaxe JSON localisée et expliquée en français. */
export class JsonSyntaxError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
  ) {
    super(`ligne ${line}, colonne ${column} : ${message}`);
    this.name = 'JsonSyntaxError';
  }
}

/**
 * JSON.parse avec un diagnostic utile en cas d'erreur. Selon le navigateur, le message natif
 * n'indique pas toujours la ligne fautive ; or ces fichiers sont faits pour être édités à la main.
 */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw locateError(text) ?? error;
  }
}

function locateError(text: string): JsonSyntaxError | null {
  let position = 0;

  const fail = (message: string, at = position): never => {
    const before = text.slice(0, at).split('\n');
    throw new JsonSyntaxError(message, before.length, (before.at(-1)?.length ?? 0) + 1);
  };
  const skipSpaces = (): void => {
    while (/[ \t\r\n]/.test(text[position] ?? '')) position++;
    if (text.startsWith('//', position) || text.startsWith('/*', position)) fail('les commentaires ne sont pas autorisés en JSON');
  };
  const readString = (): void => {
    const start = position++;
    for (;;) {
      const character = text[position];
      if (character === undefined || character === '\n' || character === '\r') return fail('guillemet fermant manquant', start);
      if (character < ' ') fail(character === '\t' ? 'tabulation interdite dans un texte' : 'caractère invisible interdit dans un texte');
      if (character === '\\' && !/^\\(["\\/bfnrt]|u[\da-fA-F]{4})/.test(text.slice(position, position + 6))) fail('« \\ » isolé : écrivez « / » dans un chemin, ou doublez-le');
      position += character === '\\' ? 2 : 1;
      if (character === '"') return;
    }
  };
  const readList = (close: '}' | ']', readEntry: () => void): void => {
    position++;
    skipSpaces();
    if (text[position] === close) {
      position++;
      return;
    }
    for (;;) {
      readEntry();
      const afterValue = position;
      skipSpaces();
      if (text[position] === close) {
        position++;
        return;
      }
      if (text[position] !== ',') fail(position >= text.length ? `« ${close} » manquant en fin de fichier` : `virgule ou « ${close} » attendu`, afterValue);
      const comma = position++;
      skipSpaces();
      if (text[position] === close) fail(`virgule en trop avant « ${close} »`, comma);
    }
  };
  const readProperty = (): void => {
    if (text[position] !== '"') fail('nom de propriété entre guillemets doubles attendu');
    readString();
    skipSpaces();
    if (text[position] !== ':') fail('« : » attendu après le nom de propriété');
    position++;
    readValue();
  };
  const readValue = (): void => {
    skipSpaces();
    const character = text[position];
    if (character === '{') readList('}', readProperty);
    else if (character === '[') readList(']', readValue);
    else if (character === '"') readString();
    else {
      const word = /^[^\s,\]}:]+/.exec(text.slice(position, position + 40))?.[0] ?? '';
      if (!/^(true|false|null|-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?)$/.test(word)) {
        fail(word ? `valeur « ${word} » invalide` : 'valeur manquante');
      }
      position += word.length;
    }
  };

  try {
    readValue();
    skipSpaces();
    if (position < text.length) fail('contenu inattendu après la fin du document');
    return null;
  } catch (error) {
    return error instanceof JsonSyntaxError ? error : null;
  }
}
