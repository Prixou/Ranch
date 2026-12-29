/**
 * Lignes de la planche des marcheurs, après celles des familles qui adoptent (scripts/families/distribution.py).
 * Une famille : deux personnes, sur deux lignes qui se suivent.
 */
export const ROWS = {
  elder: 48,
  retired: 49,
  packed: 50,
  postman: 51,
  /** Les familles des quatre amis de papi : Marill, Bulbizarre, Pikachu, Roucool. */
  marillHome: 52,
  bulbizarreHome: 54,
  pikachuHome: 56,
  roucoolHome: 58,
  /** L'enfant d'à côté. */
  neighbour: 60,
  reporter: 61,
  /** Elle joue aux cartes avec papi, et elle triche. */
  lucette: 62,
  /** Le hameau devant le ranch : le marchand et son étal, et qui jardine chez l'enfant d'à côté ; la dernière fait la lessive à la chaumière, quand elle sera habitée. */
  merchant: 63,
  gardener: 64,
  launderer: 65,
  /** Trois personnes qui ne font que passer sur la route. */
  strollers: 66,
} as const;

/** Leurs portraits, de gauche à droite sur la planche `friends.png`. */
export const PORTRAITS = { papi: 0, postman: 1, neighbour: 2, reporter: 3, lucette: 4 } as const;

/** Évoli est le Pokémon de cœur du grand-père : il ne le quitte jamais. */
export const FRIENDS = { evoli: 'pokemon_0133', pikachu: 'pokemon_0025', bulbizarre: 'pokemon_0001', marill: 'pokemon_0183', roucool: 'pokemon_0016' } as const;

/** Miaouss tient la caisse du marchand. */
export const MIAOUSS = 'pokemon_0052';

/** Cadoizo porte le sac du facteur. */
export const CADOIZO = 'pokemon_0225';
