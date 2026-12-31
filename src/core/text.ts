/** « la forêt, la plage et la neige ». */
export const enumerate = (words: readonly string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} et ${words.at(-1)}` : (words[0] ?? ''));

/** « La famille Rosier », en tête de phrase. */
export const capitalized = (text: string): string => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);

export const plural = (count: number, singular: string, many = `${singular}s`): string => `${count} ${count > 1 ? many : singular}`;

/** Une voyelle en tête, accent compris. Le h ne compte pas : ni Houle ni Hargne ne s'élident. */
const isOpen = (name: string): boolean => /^[aeiou]/i.test(name.normalize('NFD'));

/** « de Nuance », mais « d'Escale ». */
export const ofName = (name: string): string => (isOpen(name) ? `d’${name}` : `de ${name}`);

const PLACE_OF_NAME = /(?:\b(d|qu)e )?\{nom\}/g;

/** Met ce nom à la place de {nom}, en élidant « de » et « que » quand il le faut. */
export const withName = (text: string, name: string): string => text.replace(PLACE_OF_NAME, (_, stem?: string) => (stem ? `${stem}${isOpen(name) ? '’' : 'e '}${name}` : name));

/** Ce qui entoure {nom} dans une phrase, quel que soit le nom : c'est à cela qu'on la reconnaît une fois écrite. */
export const aroundName = (text: string): string[] => text.split(/(?:\b(?:de|que) )?\{nom\}/);
