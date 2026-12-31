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
  /** Le hameau devant le ranch : le marchand et son étal, la mamie d'à côté dans son potager, et la lavandière de la chaumière. */
  merchant: 63,
  granny: 64,
  launderer: 65,
  /** Ceux qui passent sur la route : la marcheuse, le lecteur et la dame à la canne. */
  walker: 66,
  reader: 67,
  dancer: 68,
  /** Un habitant par lieu à explorer. */
  ranger: 69,
  lifeguard: 70,
  showman: 71,
  shepherd: 72,
  miner: 73,
  cook: 74,
  smith: 75,
} as const;

/** Leurs portraits, de gauche à droite sur la planche `friends.png`. */
export const PORTRAITS = {
  papi: 0, postman: 1, neighbour: 2, reporter: 3, lucette: 4,
  merchant: 5, granny: 6, launderer: 7, walker: 8, reader: 9, dancer: 10, captain: 11,
  ranger: 12, lifeguard: 13, showman: 14, shepherd: 15, miner: 16, cook: 17, smith: 18,
} as const;

/** Évoli est le Pokémon de cœur du grand-père : il ne le quitte jamais. */
export const FRIENDS = { evoli: 'pokemon_0133', pikachu: 'pokemon_0025', bulbizarre: 'pokemon_0001', marill: 'pokemon_0183', roucool: 'pokemon_0016' } as const;

/** Miaouss tient la caisse du marchand. */
export const MIAOUSS = 'pokemon_0052';

/** Cadoizo porte le sac du facteur. */
export const CADOIZO = 'pokemon_0225';
