/** Images des photos envoyées par les familles : cinq pièces de 128 × 90, et de quoi les meubler. */
export const PHOTO_IMAGES = [
  'salon', 'couloir', 'cuisine', 'chambre', 'train',
  'canape', 'lit', 'commode', 'commode_ouverte', 'table', 'gateau', 'boite_lettres', 'arrosoir', 'aspirateur',
  'maison', 'maison_autumn', 'maison_winter', 'maison_bleue', 'maison_bleue_autumn', 'maison_bleue_winter',
  'chaussette', 'chaussette_bleue', 'doudou', 'cle', 'guirlande', 'coussin',
] as const;
export type PhotoImage = (typeof PHOTO_IMAGES)[number];

export const photoFile = (name: PhotoImage): string => `photos/${name}.png`;

/** Ce qui se pose au sol a son ombre à lui, centrée sur le milieu de sa base. */
export const PHOTO_SHADOWS = ['canape', 'lit', 'commode', 'commode_ouverte', 'table', 'gateau', 'maison', 'maison_bleue', 'boite_lettres', 'arrosoir', 'aspirateur', 'doudou', 'coussin'] as const satisfies readonly PhotoImage[];
export type ShadedImage = (typeof PHOTO_SHADOWS)[number];

export const photoShadowFile = (name: ShadedImage): string => `photos/ombres/${name}.png`;
