import { COSY, happinessLimitOf } from '../centre/reputation';
import { MAX_STARS } from '../centre/families';
import type { Feature, WorksStep } from '../core/types';
import type { Game } from '../game';
import { amount } from './coins';
import type { Page } from './pages';

/** Ce qu'apporte chaque lieu quand il ouvre, puis chaque fois qu'il grandit : un titre et quelques phrases. */
const PLACES: Record<string, readonly (readonly [string, string] | null)[]> = {
  forest: [
    null,
    ['La forêt s’agrandit', 'Suivez le sentier vers l’est, jusqu’au grand arbre. De nouvelles espèces y vivent : plus il y en a, plus il est facile de combler une famille.'],
    ['Le bois ancien', 'À l’ouest de la forêt, le sentier s’enfonce sous la brume jusqu’à un autel oublié. Des espèces plus rares s’y cachent.'],
  ],
  beach: [
    ['La plage', 'Un nouveau lieu vous attend dans Explorer. On y rencontre d’autres types, surtout des Pokémon Eau, que les familles demandent souvent.'],
    ['Le ponton et les îlots', 'Un long ponton part de la plage et mène à trois îlots, avec de nouvelles espèces.'],
    ['Le récif', 'La mer s’est retirée à l’est de la plage : on marche entre les coraux, jusqu’à une crique derrière l’arche.'],
  ],
  fair: [
    ['La fête foraine', 'Venez y jouer avec un ami du ranch : il en ressort plus heureux, et vous gagnez des festidollars. Certains stands demandent quelques pièces. L’enfant d’à côté y passe ses après-midis !'],
    ['De nouveaux stands', 'Une allée de plus ouvre à la fête foraine. Autant d’occasions de gagner des festidollars, et de rendre vos amis heureux.'],
    ['L’allée des machines', 'La fête foraine est au complet ! Ses deux machines à lots cachent des décorations que l’on ne trouve nulle part ailleurs.'],
  ],
  mountain: [
    ['La montagne', 'Un nouveau lieu, tout en terrasses : prenez les escaliers pour passer d’un pré à l’autre. Des espèces de roche et d’altitude y vivent.'],
    ['Le col et la bergerie', 'La montagne s’étend à l’est, avec un troupeau de Wattouat et un éboulis plein de cristaux.'],
    ['Le sommet', 'Deux escaliers montent maintenant jusqu’à la neige éternelle : un lac gelé, un temple de glace et des espèces rares.'],
  ],
  cave: [
    ['La grotte', 'Un nouveau lieu, où il fait toujours sombre : laissez-vous guider par les champignons et les lanternes. Les espèces de l’ombre s’y plaisent.'],
    ['Le lac souterrain', 'Une caverne noyée s’ouvre à l’est de la grotte. On y rencontre des espèces venues de la préhistoire.'],
    ['La salle des cristaux', 'Tout au fond de la grotte, un cœur de cristal flotte entre les géodes. Des espèces rares veillent sur lui.'],
  ],
  snow: [
    ['La neige', 'Un nouveau lieu, où l’hiver ne finit jamais. Son village et ses bois abritent des espèces qui aiment le froid.'],
    ['La colline', 'La neige s’étend à l’est, le long d’une grande piste et de son télésiège. De nouvelles espèces y viennent.'],
    ['Le palais de glace', 'Au nord, la forêt laisse place à la banquise. Des espèces rares glissent autour du palais.'],
  ],
  volcano: [
    ['Le volcan', 'Un nouveau lieu, de cendre et de lave : un pont de pierre permet de la traverser. Les espèces de feu y sont chez elles.'],
    ['Les sources chaudes', 'À l’est du volcan, des bassins aux couleurs vives fument dans la cendre. De nouvelles espèces viennent s’y baigner.'],
    ['Le cratère', 'Au nord, un lac de lave bouillonne au pied de la montagne. Des espèces rares veillent sur l’autel.'],
  ],
};

/** Les nouveautés qui changent la vie au ranch. La pelle n'en est pas : elle n'apporte qu'un jeu des Pokémon curieux. */
const FEATURES: Partial<Record<Feature, readonly (readonly [string, string, string])[]>> = {
  decor: [
    ['shop', 'La boutique', 'Vos festidollars se dépensent à la boutique de la fête foraine : décorations pour le ranch, et meubles pour la maison.'],
    ['decor', 'Décorer le ranch', 'Un nouvel outil en bas de l’écran. Choisissez une décoration, posez-la où vous voulez ; on peut ensuite la déplacer, la tourner ou la ranger.'],
    ['play', 'Votre aire de jeux', 'Toboggans, balançoires, piscines, tas de paille : la boutique en vend, et c’est vous qui composez l’aire de jeux de vos Pokémon. Ils y vont tout seuls, et vous pouvez aussi les y poser.'],
  ],
  company: [
    ['company', 'Les liens', `Vos Pokémon se font des amis entre eux. Quand ils discutent, leur bonheur monte un peu, jusqu’à ${COSY}.`],
    ['bell', 'La cloche', 'Un nouvel outil en bas de l’écran. Choisissez la cloche, puis touchez l’herbe : tout le monde se réunit à cet endroit, prêt pour une photo.'],
  ],
  charm: [['charm', 'Le Charme Chroma', 'On vous l’offre : les Pokémon shiny sont deux fois plus fréquents. Un second est en vente : touchez votre niveau pour le trouver.']],
};

/** La balle ne vient pas d'un niveau, mais de l'enfant d'à côté. */
export const BALL_LESSON: Page = { image: 'level_toy', title: 'La balle', text: 'Un cadeau de l’enfant d’à côté ! De retour au ranch, choisissez-la en bas de l’écran, puis touchez l’herbe pour la lancer : vos Pokémon courent la chercher, et cela leur fait un peu de bien.' };

/** Ce que change chaque étape des travaux, une page par nouveauté ; `needed` : Pokémon à accueillir en tout avant la suivante, ou niveau à atteindre. */
const WORKS: readonly ((needed: number) => readonly (readonly [string, string, string])[])[] = [
  (needed) => [['inn_1', 'L’auberge reprend vie', `La porte s’ouvre à nouveau, et la boîte aux lettres tient debout : dès demain, le facteur passera tous les matins. Quand vous aurez accueilli ${needed} Pokémon en tout, ils referont le toit.`]],
  (needed) => [
    ['inn_2', 'Le toit est refait', `Il ne pleut plus dans la chambre d’amis, et les fenêtres s’allument le soir. Encore un coup de peinture : l’auberge sera prête quand vous aurez accueilli ${needed} Pokémon en tout.`],
    ['guest', 'Les clients de l’auberge', 'Un voyageur vous confie parfois son Pokémon jusqu’au lendemain. Une bulle montre ce qui lui ferait plaisir : portez-le au bon endroit ! La nuit, il dort à l’auberge, et on revient le chercher au matin : chaque envie comblée rapporte des pièces en plus.'],
  ],
  (needed) => [['inn_3', 'L’auberge est prête', `Comme au temps de papi, et même un peu plus belle : c’est vous et vos Pokémon qui l’avez remise debout. Il reste ses alentours. Chaque adoption la fait connaître : au niveau ${needed}, on viendra vous aider à réparer la clôture.`]],
  (needed) => [['grounds_1', 'La clôture et le portail', `L’enfant d’à côté et une famille sont venus vous aider, et le portail s’ouvre à nouveau. Prochain chantier au niveau ${needed} : le chemin et ses lanternes.`]],
  (needed) => [['grounds_2', 'Le chemin éclairé', `Le facteur s’y est mis aussi : plus une mauvaise herbe sur le chemin, et les lanternes s’allument chaque soir jusqu’à la porte de l’auberge. Prochain chantier au niveau ${needed} : la mare.`]],
  (needed) => [['grounds_3', 'La mare et son ponton', `Deux familles ont tiré les herbes hors de l’eau, et le ponton est comme neuf. Prochain chantier au niveau ${needed} : le jardin.`]],
  () => [['grounds_4', 'Le jardin en fleurs', 'Les arbres reverdissent, et tout est réparé. Vous aviez commencé avec quelques Pokémon ; aujourd’hui, il y a du monde partout. L’auberge abandonnée n’est plus qu’un souvenir.']],
];

export const worksLessons = ({ content }: Game, step: number): Page[] =>
  WORKS[step]!(aim(content.ranch.renovation.steps[step + 1])).map(([image, title, text]) => ({ image: `level_${image}`, title, text }));

const aim = (next: WorksStep | undefined): number => next?.level || next?.pokemon || 0;

/** Tout ce que l'on apprend à ce niveau, hors mini-jeux des Pokémon sauvages : une page par nouveauté. */
export function lessonsOf(game: Game, wanted: number): Page[] {
  const { ranch, biomes } = game.content;
  const lessons: Page[] = [];
  const teach = (level: number | null, image: string, title: string, text: string): void => {
    if (level === wanted) lessons.push({ image: `level_${image}`, title, text });
  };
  for (const { id, levels } of biomes) {
    for (const [i, { reputation }] of levels.entries()) {
      const place = PLACES[id]?.[i];
      if (place) teach(reputation, `${id}_${i + 1}`, ...place);
    }
  }
  for (const [feature, pages] of Object.entries(FEATURES)) for (const page of pages) teach(ranch.unlocks[feature as Feature], ...page);
  teach(ranch.house.reputation, 'home', 'La maison est à vendre', `Touchez-la sur la carte d’Explorer : elle coûte ${amount(ranch.house.cost)} pièces. Elle abrite un PC, qui garde autant de Pokémon que vous voulez, et ses pièces se meublent à votre goût.`);
  let seats = ranch.expansions.slice(0, game.world.garden.expansions).reduce((count, { activeCreatures }) => count - activeCreatures, ranch.limits.activeCreatures);
  for (const [i, { name, cost, reputation, activeCreatures }] of ranch.expansions.entries()) {
    seats += activeCreatures;
    teach(reputation, `ground_${i + 1}`, name, `Un terrain à acheter pour ${amount(cost)} pièces : touchez le ranch sur la carte d’Explorer. Vous passerez à ${seats} places pour vos Pokémon.`);
  }
  // Le bonheur n'a sa page qu'une fois : ensuite, une ligne sur la première page suffit.
  teach(2, 'joy', 'Un peu plus de bonheur', `Vos Pokémon peuvent atteindre ${happinessLimitOf(2)} de bonheur. Les caresses suffisent jusqu’à ${COSY} ; au-delà, partez jouer avec eux dans Explorer.`);
  teach(6, 'rare', 'Des visites rares', `Des familles aisées passent parfois. Elles demandent un Pokémon très heureux, mais leur don est bien plus grand. Visez les ${MAX_STARS} étoiles !`);
  teach(7, 'patron', 'Les mécènes', 'Les plus rares et les plus généreux de tous. Une seule de ces adoptions fait beaucoup parler de vous.');
  return lessons;
}
