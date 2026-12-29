/** Ce que l'on ne voit que sur les photos des lettres ; le reste vient des décorations du jeu. */
export const PHOTO_IMAGES = [
  'fenetre', 'cadre', 'porte', 'confitures', 'train',
  'commode_ouverte', 'table', 'gateau', 'aspirateur', 'chaussette', 'chaussette_bleue', 'cle', 'cartes', 'chariot', 'crepes', 'trou',
  'maison', 'maison_autumn', 'maison_winter', 'maison_bleue', 'maison_bleue_autumn', 'maison_bleue_winter',
  'lechouille',
  // Au mur de la chambre de papi : un cadre par ami, vide tant qu'il n'a pas reçu sa photo.
  'ami_vide', 'ami_marill', 'ami_bulbizarre', 'ami_pikachu', 'ami_roucool',
] as const;
export type PhotoImage = (typeof PHOTO_IMAGES)[number];

export const photoFile = (name: PhotoImage): string => `photos/${name}.png`;

/** Ce qui se pose par terre a son ombre à lui, centrée sur le milieu de sa base. */
export const PHOTO_SHADOWS = ['commode_ouverte', 'table', 'gateau', 'aspirateur', 'chaussette', 'chaussette_bleue', 'cle', 'cartes', 'chariot', 'crepes', 'trou', 'maison', 'maison_bleue'] as const satisfies readonly PhotoImage[];
export type ShadedImage = (typeof PHOTO_SHADOWS)[number];

export const photoShadowFile = (name: ShadedImage): string => `photos/ombres/${name}.png`;
