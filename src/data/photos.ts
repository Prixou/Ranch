/** Images des photos envoyées par les familles : cinq pièces de 128 × 90, et de quoi les meubler. */
export const PHOTO_IMAGES = [
  'salon', 'couloir', 'cuisine', 'chambre', 'train',
  'canape', 'lit', 'commode', 'commode_ouverte', 'table', 'gateau', 'maison', 'maison_bleue', 'boite_lettres', 'arrosoir', 'aspirateur',
  'chaussette', 'chaussette_bleue', 'doudou', 'cle', 'guirlande', 'coussin',
] as const;
export type PhotoImage = (typeof PHOTO_IMAGES)[number];

export const photoFile = (name: PhotoImage): string => `photos/${name}.png`;
