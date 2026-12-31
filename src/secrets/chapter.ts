import type { Game } from '../game';

/** Un détail que l'on peut remarquer. Toujours une observation : personne ne parle. */
export interface Note {
  readonly id: string;
  /** Ce que l'on a vu. */
  readonly text: string;
  /** Tant qu'on ne l'a pas vu, le carnet n'en montre que ceci. */
  readonly riddle: string;
  /** Où et quand regarder : une rumeur que vend le marchand, ou une piste de la Gazette. */
  readonly clue: string;
  /** Un petit bonus, la première fois : des pièces, des festidollars, ou un peu de bonheur pour tout le ranch. */
  readonly coins?: number;
  readonly bills?: number;
  readonly joy?: number;
  /** Ce qu'il faut avoir vécu avant ; sans cela, on ne met personne sur la piste. */
  readonly needs?: (game: Game) => boolean;
}

/** Une page du carnet : quelqu'un, ou un lieu. */
export interface Chapter {
  readonly id: string;
  readonly title: string;
  /** Son portrait sur la planche, une espèce, ou l'image d'un lieu (assets/ui/<image>.webp). */
  readonly picture: { readonly portrait: number } | { readonly species: string } | { readonly image: string };
  /** L'histoire de quelqu'un se suit dans l'ordre ; dans un lieu, chaque secret se trouve à son heure. */
  readonly isStory: boolean;
  /** Son prénom : on ne l'apprend qu'à la fin. */
  readonly name?: string;
  /** Ce que cette personne fait pour nous ; à partir d'une certaine remarque seulement (`useFrom`), et ce que l'on peut en dire avant (`useBefore`). */
  readonly use?: string;
  readonly useFrom?: string;
  readonly useBefore?: string;
  /** Où la croiser, tant qu'on n'a encore rien remarqué chez elle. */
  readonly where: string;
  readonly isOpen: (game: Game) => boolean;
  readonly notes: readonly Note[];
}

type Draft = Omit<Note, 'id'>;
type Page = Omit<Chapter, 'id' | 'isStory' | 'notes'>;

const write = (id: string, isStory: boolean, page: Page, notes: Readonly<Record<string, Draft>>): Chapter => ({ id, isStory, ...page, notes: Object.entries(notes).map(([key, note]) => ({ ...note, id: `${id}.${key}` })) });

export const someone = (id: string, page: Page, notes: Readonly<Record<string, Draft>>): Chapter => write(id, true, page, notes);
export const somewhere = (id: string, page: Omit<Page, 'where'>, notes: Readonly<Record<string, Draft>>): Chapter => write(id, false, { ...page, where: '' }, notes);

/** La route devant le ranch est rouverte, puis le hameau est remis à neuf. */
export const isRoadOpen = ({ agenda }: Game): boolean => agenda.grounds >= 1;
export const isHamletOpen = ({ agenda }: Game): boolean => agenda.grounds >= 4;

/** Ce lieu est ouvert, à ce niveau au moins. */
export const isPlaceOpen = (place: string, level = 1) => (game: Game): boolean => {
  const biome = game.content.biomes.find(({ id }) => id === place);
  return biome !== undefined && game.levelOf(biome) >= level;
};
