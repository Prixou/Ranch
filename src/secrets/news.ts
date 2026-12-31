import { householdName } from '../centre/families';
import { pick } from '../core/math';
import type { Game } from '../game';

/** Millisecondes qu'un Pokémon doit encore rester dans son coin pour que cela vaille la peine d'y aller. */
const TIME_LEFT = 3 * 60_000;

/** Chaque lieu, avec ce qui précède : « en forêt », « à la plage ». */
const AT: Readonly<Record<string, string>> = { forest: 'en forêt', beach: 'à la plage', fair: 'à la fête foraine', mountain: 'en montagne', cave: 'dans la grotte', snow: 'dans la neige', volcano: 'au volcan' };
export const placed = (biome: string): string => AT[biome] ?? 'quelque part';

/** La marcheuse passe partout : elle a croisé un Pokémon rare. C'est toujours vrai, au moment où elle le dit. */
export function rareAround(game: Game): string {
  const now = Date.now();
  const rare = game.content.biomes.flatMap(({ id, species }) =>
    (game.centre.biomes[id]?.wild ?? []).flatMap(({ creature, leavesAt }) => {
      const kind = species.find((one) => one.id === creature.speciesId);
      return kind && kind.rarity !== 'common' && leavesAt > now + TIME_LEFT ? [{ id, name: game.content.species.get(kind.id)!.name, isRare: kind.rarity === 'rare' }] : [];
    }),
  );
  const found = pick(rare.filter(({ isRare }) => isRare)) ?? pick(rare);
  if (found) return `La marcheuse a croisé ${found.name}, un Pokémon ${found.isRare ? 'rare' : 'peu commun'}, ${placed(found.id)}. Il y est encore pour quelques minutes.`;
  // Rien de rare : elle montre du doigt un lieu où l'on n'est pas allé depuis longtemps.
  const open = game.content.biomes.filter((biome) => biome.species.length > 0 && game.levelOf(biome) > 0);
  const quiet = [...open].sort((a, b) => (game.centre.biomes[a.id]?.metAt ?? 0) - (game.centre.biomes[b.id]?.metAt ?? 0))[0];
  return `La marcheuse revient de loin. Elle n’a croisé personne de rare, mais elle montre un chemin : on n’est pas allé ${placed(quiet?.id ?? '')} depuis un moment.`;
}

/** Ce que la rédaction de la Gazette finit par avouer. */
export const CONFESSION = 'editor.confession';

/** L'encart du prochain numéro : les aveux de la rédaction, une fois qu'on l'a reconnue partout ; sinon, une piste qui n'est pas encore dans le carnet. */
export function leadOfTheDay({ carnet, centre: { pages } }: Game): string | null {
  const isPrinted = (id: string): boolean => pages.some(({ lead }) => lead === id);
  if (carnet.nextOf('editor') === CONFESSION && !isPrinted(CONFESSION)) return CONFESSION;
  return pick(carnet.leads().filter(({ id }) => id !== CONFESSION && !isPrinted(id)))?.id ?? null;
}

/** La page du jour du lecteur : où se promène ce que cherche une famille du tableau. */
export function wishOfTheDay(game: Game): string | null {
  const { biomes, species: all } = game.content;
  const open = biomes.map((biome) => ({ biome, level: game.levelOf(biome) })).filter(({ level }) => level > 0);
  const found = game.centre.requests.flatMap((request) =>
    open.flatMap(({ biome, level }) =>
      biome.species
        .filter((kind) => kind.level <= level && (request.wish.kind === 'type' ? all.get(kind.id)?.types.includes(request.wish.value) : kind.id === request.wish.value))
        .map((kind) => ({ family: householdName(request), place: biome.id, name: all.get(kind.id)?.name, rarity: kind.rarity })),
    ),
  );
  const lead = pick(found.filter(({ rarity }) => rarity !== 'rare')) ?? pick(found);
  return lead?.name ? `La page du jour : ${lead.name} vit ${placed(lead.place)}. C’est exactement ce que cherche ${lead.family}.` : null;
}
