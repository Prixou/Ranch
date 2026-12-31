import { COSY, happinessLimitOf, levelOf } from '../centre/reputation';
import { MAX_STARS } from '../centre/families';
import type { Feature } from '../core/types';
import type { Game } from '../game';
import { ROOMS } from '../world/guests';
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
    ['La plage', 'Un nouveau lieu vous attend dans Explorer. On y rencontre les animaux du bord de mer, que les familles demandent souvent.'],
    ['Le ponton et les îlots', 'Un long ponton part de la plage et mène à trois îlots, avec de nouvelles espèces.'],
    ['Le récif', 'La mer s’est retirée à l’est de la plage : on marche entre les coraux, jusqu’à une crique derrière l’arche.'],
  ],
  fair: [
    ['La fête foraine', 'Venez y jouer avec un ami du ranch : il en ressort plus heureux, et vous gagnez des festidollars. Certains stands demandent quelques pièces. L’enfant d’à côté y passe ses après-midis !'],
    ['De nouveaux stands', 'Une allée de plus ouvre à la fête foraine. Autant d’occasions de gagner des festidollars, et de rendre vos amis heureux.'],
    ['L’allée des machines', 'La fête foraine est au complet ! Ses deux machines à lots cachent des décorations que l’on ne trouve nulle part ailleurs.'],
  ],
  mountain: [
    ['La montagne', 'Un nouveau lieu, tout en terrasses : prenez les escaliers pour passer d’un pré à l’autre. Les animaux qui aiment l’altitude y sont chez eux.'],
    ['Le col et la bergerie', 'La montagne s’étend à l’est, avec un troupeau de moutons et un éboulis plein de cristaux.'],
    ['Le sommet', 'Deux escaliers montent maintenant jusqu’à la neige éternelle : un lac gelé, un temple de glace et des espèces rares.'],
  ],
  cave: [
    ['La grotte', 'Un nouveau lieu, où il fait toujours sombre : laissez-vous guider par les champignons et les lanternes. Les espèces de l’ombre s’y plaisent.'],
    ['Le lac souterrain', 'Une caverne noyée s’ouvre à l’est de la grotte. Certains animaux n’y ont jamais vu le jour, et ils s’en portent très bien.'],
    ['La salle des cristaux', 'Tout au fond de la grotte, un cœur de cristal flotte entre les géodes. Des espèces rares veillent sur lui.'],
  ],
  snow: [
    ['La neige', 'Un nouveau lieu, où l’hiver ne finit jamais. Son village et ses bois abritent des espèces qui aiment le froid.'],
    ['La colline', 'La neige s’étend à l’est, le long d’une grande piste et de son télésiège. De nouvelles espèces y viennent.'],
    ['Le palais de glace', 'Au nord, la forêt laisse place à la banquise. Des espèces rares glissent autour du palais.'],
  ],
  volcano: [
    ['Le volcan', 'Un nouveau lieu, de cendre et de lave : un pont de pierre permet de la traverser. Les animaux qui n’ont jamais froid y sont chez eux.'],
    ['Les sources chaudes', 'À l’est du volcan, des bassins aux couleurs vives fument dans la cendre. De nouvelles espèces viennent s’y baigner.'],
    ['Le cratère', 'Au nord, un lac de lave bouillonne au pied de la montagne. Des espèces rares veillent sur l’autel.'],
  ],
};

/** Les nouveautés qui changent la vie au ranch. La pelle n'en est pas : elle n'apporte qu'un jeu des animaux curieux. */
const FEATURES: Partial<Record<Feature, readonly (readonly [string, string, string])[]>> = {
  decor: [
    ['shop', 'La boutique', 'Vos festidollars se dépensent à la boutique de la fête foraine : décorations pour le ranch, et meubles pour la maison.'],
    ['decor', 'Décorer le ranch', 'Un nouvel outil en bas de l’écran. Choisissez une décoration et posez-la où vous voulez, librement ou case par case ; on peut ensuite la déplacer, la tourner ou la ranger.'],
    ['play', 'Votre aire de jeux', 'Toboggans, balançoires, piscines, tas de paille : la boutique en vend, et c’est vous qui composez l’aire de jeux de vos animaux. Ils y vont tout seuls, et vous pouvez aussi les y poser.'],
  ],
  company: [
    ['company', 'Les liens', `Vos animaux se font des amis entre eux. Quand ils discutent, leur bonheur monte un peu, jusqu’à ${COSY}.`],
    ['bell', 'La cloche', 'Un nouvel outil en bas de l’écran. Choisissez la cloche, puis touchez l’herbe : tout le monde se réunit à cet endroit, prêt pour une photo.'],
  ],
  prism: [['prism', 'Le prisme', 'On vous l’offre : les animaux chromatiques, aux couleurs rares, sont deux fois plus fréquents. Un second est en vente : touchez votre niveau pour le trouver.']],
};

/** La balle ne vient pas d'un niveau, mais de l'enfant d'à côté. */
export const BALL_LESSON: Page = { image: 'level_toy', title: 'La balle', text: 'Un cadeau de l’enfant d’à côté ! De retour au ranch, choisissez-la en bas de l’écran, puis touchez l’herbe pour la lancer : vos animaux courent la chercher, et cela leur fait un peu de bien.' };

/** Ce que change chaque étape des travaux, une page par nouveauté, dans l'ordre des étapes ; `next` : quand viendra le chantier suivant. */
const WORKS: readonly ((next: string) => readonly (readonly [string, string, string])[])[] = [
  (next) => [['inn_1', 'L’auberge reprend vie', `La porte s’ouvre à nouveau, et la boîte aux lettres tient debout : dès demain, le facteur passera tous les matins. ${next}`]],
  (next) => [
    ['inn_2', 'Le toit est refait', `Il ne pleut plus dans la chambre d’amis, et les fenêtres s’allument le soir. ${next}`],
    ['guest', 'Les clients de l’auberge', 'Un voyageur vous confie parfois son animal jusqu’au lendemain. Il compte sur vous pour s’occuper : sa bulle montre ce qui lui ferait plaisir, portez-le au bon endroit ! Chaque envie comblée rapporte des pièces, et fait un peu parler de l’auberge. Plus le ranch aura de jeux, mieux il s’amusera sans vous.'],
  ],
  (next) => [['inn_3', 'L’auberge est prête', `Comme au temps de papi, et même un peu plus belle : c’est vous et vos animaux qui l’avez remise debout. Il reste à faire revenir les gens. ${next}`]],
  (next) => [['grounds_1', 'La route et son pont', `L’arbre tombé a donné ses planches au pont : on peut de nouveau venir jusqu’à vous. Des promeneurs et des animaux sauvages passent devant le ranch, et deux voyageurs peuvent s’arrêter ensemble à l’auberge. ${next}`]],
  (next) => [['grounds_2', 'La clôture et le portail', `L’enfant d’à côté et une famille sont venus vous aider : la clôture est droite, et le portail s’ouvre à nouveau. ${next}`]],
  (next) => [['grounds_3', 'Le chemin éclairé', `Le facteur s’y est mis aussi : plus une mauvaise herbe sur le chemin, et les lanternes s’allument chaque soir jusqu’à la porte de l’auberge. ${next}`]],
  (next) => [['grounds_4', 'Le hameau comme neuf', `Les deux maisons fermées ont retrouvé leurs couleurs. Personne n’y habite pour le moment, mais un marchand installe déjà son étal au bord de la route chaque matin. ${next}`]],
  (next) => [['grounds_5', 'La mare et son ponton', `Deux familles ont tiré les herbes hors de l’eau, et le ponton est comme neuf. ${next}`]],
  () => [['grounds_6', 'Le jardin en fleurs', 'Les arbres reverdissent, et tout est réparé : l’auberge abandonnée n’est plus qu’un souvenir. À vous maintenant de la faire connaître partout.']],
];
/** Ce que l'on fera à chaque étape, dit en quelques mots. */
const COMING = ['rouvrir la porte', 'refaire le toit', 'un coup de peinture partout', 'la route, son pont et la clôture', 'la clôture', 'le chemin, ses lanternes et le hameau d’à côté', 'le hameau d’à côté', 'la mare et le jardin', 'le jardin'] as const;

/** Les travaux de chaque niveau, puis la dernière chambre, pour la liste des niveaux. */
export function worksAt({ content }: Game): { level: number; label: string }[] {
  const around = new Set(content.ranch.renovation.steps.filter(({ points }) => points > 0).map(({ points }) => levelOf(points)));
  return [{ level: 1, label: 'La rénovation de l’auberge' }, ...[...around].map((level) => ({ level, label: 'La fin des travaux : la route, la clôture, le hameau et la mare' })), { level: ROOMS.level, label: 'Trois animaux en pension à la fois' }];
}

export const worksLessons = (game: Game, step: number): Page[] => WORKS[step]!(nextWorks(game, step + 1)).map(([image, title, text]) => ({ image: `level_${image}`, title, text }));

/** Quand viendra ce chantier-là ; rien s'il est déjà fait. */
function nextWorks({ content, centre, worksDone, welcomed }: Game, step: number): string {
  const next = content.ranch.renovation.steps[step];
  if (!next || worksDone > step) return '';
  const level = levelOf(next.points);
  if (level > centre.level) return `Prochain chantier au niveau ${level} : ${COMING[step]}.`;
  if (next.points > centre.reputation) return `La suite après quelques adoptions : ${COMING[step]}.`;
  return next.animals > welcomed ? `La suite quand vous aurez accueilli ${next.animals} animaux en tout : ${COMING[step]}.` : `Et la suite, c’est quand vous voulez : ${COMING[step]} !`;
}

/** Tout ce que l'on apprend à ce niveau, hors mini-jeux des animaux sauvages : une page par nouveauté. */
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
  teach(ranch.house.reputation, 'home', 'La maison est à vendre', `Touchez-la sur la carte d’Explorer : elle coûte ${amount(ranch.house.cost)} pièces. Son ordinateur trouve à vos animaux une place chez les voisins quand le ranch est plein, et ses pièces se meublent à votre goût.`);
  let seats = ranch.expansions.slice(0, game.world.garden.expansions).reduce((count, { activeCreatures }) => count - activeCreatures, ranch.limits.activeCreatures);
  for (const [i, { name, cost, reputation, activeCreatures }] of ranch.expansions.entries()) {
    seats += activeCreatures;
    teach(reputation, `ground_${i + 1}`, name, `Un terrain à acheter pour ${amount(cost)} pièces : touchez le ranch sur la carte d’Explorer. Vous passerez à ${seats} places pour vos animaux.`);
  }
  // Le bonheur n'a sa page qu'une fois : ensuite, une ligne sur la première page suffit.
  teach(2, 'joy', 'Un peu plus de bonheur', `Vos animaux peuvent atteindre ${happinessLimitOf(2)} de bonheur. Les caresses suffisent jusqu’à ${COSY} ; au-delà, partez jouer avec eux dans Explorer.`);
  teach(ROOMS.level, 'guests', 'Trois en pension', 'On parle de l’auberge jusqu’au bout de la route : elle peut maintenant garder jusqu’à trois animaux à la fois.');
  teach(6, 'rare', 'Des visites rares', `Des familles aisées passent parfois. Elles demandent un animal très heureux, mais leur don est bien plus grand. Visez les ${MAX_STARS} étoiles !`);
  teach(7, 'patron', 'Les mécènes', 'Les plus rares et les plus généreux de tous. Une seule de ces adoptions fait beaucoup parler de vous.');
  return lessons;
}
