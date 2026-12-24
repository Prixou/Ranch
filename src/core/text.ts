/** « Eau, Électrik et Insecte ». */
export const enumerate = (words: readonly string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} et ${words.at(-1)}` : (words[0] ?? ''));

export const plural = (count: number, singular: string, many = `${singular}s`): string => `${count} ${count > 1 ? many : singular}`;
