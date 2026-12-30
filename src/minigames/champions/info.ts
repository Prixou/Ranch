import type { DuelId } from '../../core/types';
import type { MinigameInfo } from '../minigame';

type Notice = Omit<MinigameInfo, 'friend' | 'attraction' | 'duo'>;

/** Dans un duel, c'est toujours un ami du ranch qui joue pour nous. */
const duel = (notice: Notice): MinigameInfo => ({ ...notice, friend: { question: 'Qui relèvera le défi ?', missing: 'Il faut un ami au ranch pour relever ce défi : venez avec lui !', qualities: [] } });

export const DUEL_INFO: Record<DuelId, MinigameInfo> = {
  harvest: duel({
    title: 'La grande cueillette',
    goal: 'Ayez plus de baies que lui au bout de trois manches.',
    rules: [
      ['Chacun son panier', 'Le vôtre suit la souris ou le doigt. Les fruits tombent par deux : vous ne pourrez pas tout prendre, lui non plus.'],
      ['Au plus proche !', 'Sous la même baie, c’est le panier le mieux placé qui l’attrape. Passez devant lui pour la lui prendre.'],
      ['Gare aux pommes de pin', 'Chacune fait perdre une baie, à vous comme à lui. Laissez-les-lui !'],
    ],
    tiers: ['Il va doucement, et ne se méfie pas des pommes de pin.', 'Il se presse, et une brise dévie les fruits.', 'Il est vif, le vent souffle, et les fruits tombent par trois.'],
  }),
  hunt: duel({
    title: 'À qui le trésor ?',
    goal: 'Déterrez trois trésors avant lui.',
    rules: [
      ['Chacun son tour', 'Vous creusez, puis c’est à lui. Le fanion dit si l’on est loin ou tout près du trésor.'],
      ['Tout se voit', 'Ses fanions vous aident autant que les vôtres : comparez-les avant de creuser.'],
      ['Votre ami a du flair', 'Il ne flaire que vos trous. Suivez ses pas : lui, il n’a pas cet avantage !'],
      ['Le grand coffre', 'À deux trésors partout, le dernier départage. Celui qui le trouve gagne le duel.'],
    ],
    tiers: ['Il creuse souvent au hasard.', 'Il se souvient des derniers fanions, et la mer en efface parfois.', 'Il n’oublie rien et vise juste, entre les rochers et les vagues.'],
  }),
  summit: duel({
    title: 'La course au sommet',
    goal: 'Arrivez en haut avant lui.',
    rules: [
      ['Grimpez', 'Touchez la prise suivante, ou les flèches du clavier. Regardez plus haut pour éviter les culs-de-sac.'],
      ['Un coup de fouet', 'Une baie sur un détour vous lance deux prises plus haut. Un champignon, trois !'],
      ['Gare aux pierres', 'S’il est au-dessus, il en fait rouler. La poussière montre où elles vont passer : changez de colonne.'],
    ],
    tiers: ['Il prend son temps et souffle à chaque corniche.', 'Il va plus vite, et fait rouler des pierres.', 'Il ne s’arrête presque plus, et la brume cache la paroi.'],
  }),
  song: duel({
    title: 'Le chant des cristaux',
    goal: 'Retenez l’air plus longtemps que lui. Il faut gagner deux manches.',
    rules: [
      ['Écoutez', 'Il fait chanter des cristaux, l’un après l’autre. Retenez lesquels, et dans quel ordre.'],
      ['Répétez, puis inventez', 'Touchez les mêmes cristaux, puis ajoutez une note de votre choix : les perles d’or sont les vôtres.'],
      ['Embrouillez-le', 'À lui de tout reprendre, et d’ajouter la sienne. Plus votre air est compliqué, plus il risque de se tromper !'],
      ['Ne traînez pas', 'La barre bleue montre le temps qu’il vous reste pour chaque note.'],
    ],
    tiers: ['Quatre cristaux, et il chante doucement.', 'Cinq cristaux, dans le noir, et il chante plus vite.', 'Six cristaux, un air très vif, et deux notes de plus à chaque tour.'],
  }),
  siege: duel({
    title: 'L’assaut des remparts',
    goal: 'Touchez-le jusqu’à ce qu’il se rende, avant la fin du temps. Vous avez trois cœurs.',
    rules: [
      ['Visez, lâchez', 'Tenez appuyé pour viser, puis relâchez. Tenez plus longtemps : la grosse boule compte double.'],
      ['Baissez-vous !', 'Il se dresse, lève sa boule, et lance. Dès que vous relâchez, vous voilà à l’abri.'],
      ['Il change de cachette', 'Il court d’un rempart à l’autre : visez un peu devant lui.'],
      ['La boule géante', 'Il en roule parfois une énorme. Touchez-la deux fois, ou d’une grosse boule, avant qu’elle n’arrive.'],
    ],
    tiers: ['Il lance une boule à la fois, et reste longtemps debout.', 'Il lance par deux, fait semblant, et roule des boules géantes.', 'Il lance par trois, en plein blizzard, et ne tient pas en place.'],
  }),
  collapse: duel({
    title: 'Le dernier debout',
    goal: 'Restez debout plus longtemps que lui. Il faut gagner deux manches.',
    rules: [
      ['Tout s’enfonce', 'Touchez une colonne voisine pour y sauter. Chacune coule peu après, et ne remonte plus.'],
      ['Gardez de la place', 'Allez vers les endroits où il reste beaucoup de colonnes, et ne vous enfermez pas.'],
      ['Coupez-lui la route', 'Passez devant lui : les colonnes qui coulent derrière vous le bloquent.'],
      ['Le volcan s’en mêle', 'Un cercle rouge annonce une boule de feu ; une rangée qui rougeoie va couler d’un coup.'],
    ],
    tiers: ['Les colonnes tiennent un moment, et il saute sans trop réfléchir.', 'Elles coulent plus vite, il anticipe, et des boules de feu tombent.', 'Il cherche à vous enfermer, et des rangées entières s’effondrent.'],
  }),
};
