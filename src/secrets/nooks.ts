import { isHamletOpen, isPlaceOpen, somewhere, type Chapter } from './chapter';

/** Les petits secrets de chaque lieu. Rien ne les annonce : on les devine, on les croise, on les touche. */
export const NOOKS: readonly Chapter[] = [
  somewhere(
    'ranch',
    { title: 'Au ranch', picture: { image: 'level_secret' }, isOpen: ({ agenda }) => agenda.repairs > 0 },
    {
      clover: { text: 'Un trèfle à quatre feuilles. Il en pousse un par jour, jamais au même endroit.', riddle: 'Dans l’herbe, quelque chose porte bonheur.', clue: 'Au ranch, cherchez dans l’herbe : un trèfle y brille de temps en temps. Il change de place chaque jour.', coins: 10 },
      star: { text: 'Une étoile filante est tombée dans la mare. Enfin, son reflet.', riddle: 'La nuit, la mare est un petit bout de ciel.', clue: 'Au ranch, entre 22 h et 5 h, surveillez la mare, et touchez l’étoile avant qu’elle ne s’éteigne.', coins: 10, joy: 1 },
      owl: { text: 'Plumelune dort debout, sur une patte. Quand on la réveille, elle change de patte. Les soirs de pleine lune, ce n’est pas la peine : elle ne dort pas.', riddle: 'La Gazette parle d’un bruit sur le toit, la nuit.', clue: 'Au ranch, certaines nuits, levez les yeux vers le toit de l’auberge.', coins: 10 },
      ghost: { text: 'À minuit pile, une forme blanche fait le tour du ranch. On regarde ailleurs une seconde : elle est plus près. C’est Hantise, la chouette. Elle passait dire bonsoir.', riddle: 'À minuit, quelqu’un fait sa ronde.', clue: 'Au ranch, de minuit à une heure du matin, près du portail.', coins: 15 },
      splash: { text: 'Bouffi se gonfle, saute, et retombe. Rien ne se passe. Il y met pourtant tout son cœur.', riddle: 'Certains jours, un habitant de la mare s’entraîne très dur.', clue: 'Au ranch, certains matins, dans la mare : regardez-le faire trois fois.', coins: 10 },
      nap: { text: 'Roupille dormait là depuis ce matin. Au troisième coup, il s’est levé, il a regardé les fleurs, et il a repris où il en était.', riddle: 'La Gazette publie l’annonce de Roupille, qui cherche des voisins calmes.', clue: 'Certains après-midi, tout au sud du ranch, au bord du chemin. Il faut insister.', coins: 15 },
      lanterns: { text: 'Toutes les lanternes éteintes, on voit enfin les étoiles. Il y en a autant dans la mare que là-haut.', riddle: 'Les lanternes brillent si fort qu’on oublie de regarder le ciel.', clue: 'La nuit, touchez toutes les lanternes du ranch pour les éteindre, jusqu’à celle du carrefour.', coins: 10, joy: 1 },
      code: { text: 'Haut, haut, bas, bas, gauche, droite, gauche, droite. Tout le ranch a sauté de joie. Personne ne sait pourquoi.', riddle: 'Une très vieille formule : elle commence deux fois par le haut, et finit par la droite.', clue: 'Au clavier, avec les flèches : haut, haut, bas, bas, gauche, droite, gauche, droite. Au doigt, touchez dix fois de suite le panneau du ranch.', coins: 15, joy: 2 },
    },
  ),
  somewhere(
    'hamlet',
    { title: 'Au hameau', picture: { image: 'level_grounds_3' }, isOpen: isHamletOpen },
    {
      lodger: { text: 'Une petite lumière se promène la nuit dans la tour. C’est une Loupiote. Elle ne paie pas de loyer, mais elle éclaire l’escalier.', riddle: 'La nuit, quelqu’un se promène dans la tour avec une toute petite lumière.', clue: 'Au hameau, à la nuit tombée, cherchez la petite lumière qui se promène à la tour, et touchez-la.', coins: 10 },
      trough: { text: 'L’abreuvoir faisait des bulles. C’était Bulle, le capybara. L’eau lui plaît. Il n’a pas vu de raison d’en sortir.', riddle: 'L’abreuvoir fait des bulles.', clue: 'Au hameau, touchez l’abreuvoir quand l’eau remue.', coins: 10 },
      sign: { text: 'Une des flèches du poteau indique « Ailleurs ». Elle montre le ciel.', riddle: 'Au carrefour, toutes les flèches ne mènent pas quelque part.', clue: 'Au carrefour, touchez le poteau qui indique le chemin.', coins: 10 },
      zigzag: { text: 'Guingois est un dahu : il a deux pattes plus courtes que les autres. Sur le plat, il va en zigzag. Il met trois fois plus de temps, et il trouve trois fois plus de choses.', riddle: 'Le plus court chemin n’est pas toujours le plus amusant.', clue: 'Sur la route, guettez un animal qui ne sait pas marcher droit, et touchez-le.', coins: 15 },
    },
  ),
  somewhere(
    'home',
    { title: 'À la maison', picture: { image: 'level_house' }, isOpen: ({ centre }) => centre.hasHouse },
    {
      mouse: { text: 'L’ordinateur a une souris. Une vraie : c’est Grelot, et il range tout le monde par ordre alphabétique.', riddle: 'L’écran de l’ordinateur clignote quand personne ne le regarde.', clue: 'Dans la maison, touchez l’écran de l’ordinateur pendant qu’il clignote.', coins: 15 },
      plush: { text: 'Il y avait une peluche de trop. Celle-là a cligné des yeux, tous à la fois : c’est Plic, l’araignée.', riddle: 'Comptez vos peluches. Puis recomptez.', clue: 'Posez une peluche dans la maison, sortez, puis revenez le soir : une autre lui tient compagnie.', coins: 15 },
      rug: { text: 'Sous le tapis, une pièce, et beaucoup de poussière. Quelqu’un a balayé vite.', riddle: 'On range parfois la poussière là où personne ne regarde.', clue: 'Dans la maison, avec l’outil Décorer, déplacez un tapis.', coins: 15 },
    },
  ),
  somewhere(
    'forest',
    { title: 'En forêt', picture: { image: 'level_forest_2' }, isOpen: isPlaceOpen('forest') },
    {
      rush: { text: 'Il est passé par ici, il repassera par là : c’est Ficelle, le furet. Il ressort toujours plus loin qu’on ne l’attendait.', riddle: 'Quelqu’un traverse les hautes herbes, bien trop vite.', clue: 'En forêt, quand les hautes herbes remuent l’une après l’autre, touchez-en une aussitôt.', coins: 15 },
      branch: { text: 'Volute goûte les fruits du grand arbre, un par un. Les pépins sont pour les passants. Les deux derniers fruits sont cachés dans sa queue.', riddle: 'Dans un arbre, quelqu’un jette ses pépins sur les passants.', clue: 'En forêt, près du grand arbre : regardez d’où tombent les pépins.', coins: 10, needs: isPlaceOpen('forest', 2) },
      cuddly: { text: 'La nuit, Ronce dort avec une peluche d’Octobre. Il la range le matin, avant que quelqu’un passe.', riddle: 'Un champion a aussi le droit d’avoir un doudou.', clue: 'En forêt, à la nuit tombée, touchez la peluche du champion.', coins: 15, needs: isPlaceOpen('forest', 2) },
      choir: { text: 'Les champignons du bois ancien chantent, chacun sa note. Du plus grave au plus aigu, toute la forêt écoute.', riddle: 'Les champignons qui brillent ont chacun leur note. Dans l’ordre, cela ferait presque une chanson.', clue: 'Au fond de la forêt, touchez cinq champignons qui brillent, du plus grave au plus aigu : plus la voix est aiguë, plus la note monte haut.', coins: 20, joy: 1, needs: isPlaceOpen('forest', 3) },
    },
  ),
  somewhere(
    'beach',
    { title: 'À la plage', picture: { image: 'level_beach_1' }, isOpen: isPlaceOpen('beach') },
    {
      hat: { text: 'Sous le chapeau du magicien, il y avait bien un lapin. Un lapin de mer : c’est une limace. Personne n’a eu le cœur de le lui dire.', riddle: 'Un magicien a oublié son chapeau sur le sable. Il devait y avoir quelqu’un dedans.', clue: 'À la plage, à droite du ponton, un grand chapeau noir : soulevez-le.', coins: 15 },
      bottle: { text: 'Une bouteille, et un mot dedans : « Si vous lisez ceci, c’est que la mer travaille bien. »', riddle: 'La mer rapporte parfois du courrier.', clue: 'À la plage, au bord de l’eau : une bouteille s’échoue de temps en temps.', coins: 15 },
      castle: { text: 'Le château de sable est gardé : une tête dépasse, juste à côté, et elle cligne des yeux. C’est Rancune, la murène. Elle surveille qui marche où.', riddle: 'Un château a vraiment un gardien.', clue: 'À la plage, en fin de journée, touchez les châteaux de sable.', coins: 10 },
      salute: { text: 'La nuit, Cobalt fait signe aux bateaux, tout doucement. Le jour, à force de saluer, il a écrasé onze seaux. Il les a comptés lui-même.', riddle: 'Il y a beaucoup de seaux aplatis autour du champion.', clue: 'À la plage, à la nuit tombée, touchez un seau aplati, près du champion.', coins: 15, needs: isPlaceOpen('beach', 2) },
      fin: { text: 'Un aileron a longé la côte, puis il a continué sur le sable. C’est Houle : il nage même quand il n’y a plus d’eau. Personne n’a osé le lui dire.', riddle: 'Tout à droite de la carte, un aileron prend quelques libertés avec la mer.', clue: 'À la plage, tout à l’est, regardez longtemps le bord de l’eau.', coins: 15, needs: isPlaceOpen('beach', 2) },
      clam: { text: 'Le grand coquillage s’ouvre si l’on toque deux fois. Il voulait seulement savoir qui c’était.', riddle: 'Il suffit de toquer.', clue: 'Au large de la plage, sur le récif : toquez deux fois au grand coquillage.', coins: 15, needs: isPlaceOpen('beach', 3) },
    },
  ),
  somewhere(
    'fair',
    { title: 'À la fête foraine', picture: { image: 'level_fair_1' }, isOpen: isPlaceOpen('fair') },
    {
      digger: { text: 'Boussole a quitté son stand pour un pot de fleurs. Elle cherchait le nord. Ici, on ne lui tape pas dessus : on l’arrose.', riddle: 'La Gazette a rangé Boussole dans les objets trouvés. On l’a vue à la fête.', clue: 'À la fête foraine, un pot de fleurs a de la terre qui bouge.', bills: 2 },
      stripe: { text: 'Brocante prend la couleur du mur pour surveiller sa boutique. Mais il ne lâche jamais ses trésors : on ne voit plus qu’eux.', riddle: 'La boutique n’est jamais vraiment vide.', clue: 'À la fête foraine, quand Brocante a disparu, touchez ce qu’il en reste.', bills: 2 },
      backwards: { text: 'La grande roue sait aussi tourner à l’envers. Il suffisait d’insister.', riddle: 'La Gazette l’a remarqué : la grande roue tourne toujours dans le même sens.', clue: 'À la fête foraine, touchez trois fois la grande roue.', bills: 2 },
      balloon: { text: 'Un des ballons n’était pas un ballon. C’était Ombrelle, la méduse. Elle ne sait pas où elle va, et elle y est allée tout doucement.', riddle: 'Dans un bouquet de ballons, l’un d’eux regarde autour de lui.', clue: 'À la fête foraine, touchez les bouquets de ballons : l’un d’eux cache quelqu’un.', bills: 3 },
    },
  ),
  somewhere(
    'mountain',
    { title: 'En montagne', picture: { image: 'level_mountain_1' }, isOpen: isPlaceOpen('mountain') },
    {
      echo: { text: 'La montagne répond toujours à la cloche, une seconde plus tard. Ce n’est pas l’écho : c’est Écho.', riddle: 'L’écho de la cloche n’a pas tout à fait la même voix.', clue: 'En montagne, faites sonner trois fois la grande cloche.', coins: 15 },
      cairn: { text: 'On a ajouté une pierre au tas. La pierre du dessous a dit merci : c’était Gravier, le crapaud.', riddle: 'Un des tas de pierres a deux yeux.', clue: 'En montagne, touchez les petits tas de pierres : l’un d’eux bouge.', coins: 10 },
      stairs: { text: 'La nuit, Ibéryl descend les marches du refuge en les comptant. Il se perd toujours à onze.', riddle: 'Le champion a compté toutes les marches. Enfin, presque.', clue: 'En montagne, à la nuit tombée, touchez les traces de sabots, près du champion.', coins: 15, needs: isPlaceOpen('mountain', 2) },
      knock: { text: 'On a toqué à l’igloo. Quelqu’un a toqué à son tour, de l’intérieur. C’était Igloo. Le chiot, pas la maison.', riddle: 'Avant d’entrer dans un igloo, on toque.', clue: 'En haut de la montagne, toquez à l’igloo.', coins: 15, needs: isPlaceOpen('mountain', 3) },
    },
  ),
  somewhere(
    'cave',
    { title: 'Dans la grotte', picture: { image: 'level_cave_1' }, isOpen: isPlaceOpen('cave') },
    {
      torch: { text: 'Beaucoup de torches au mur, et une qui cligne des yeux. C’est Lueur. Il a peur du noir, alors il donne un coup de main.', riddle: 'Une des torches a une drôle de flamme.', clue: 'Dans la grotte, regardez les torches : l’une d’elles n’a pas de flamme, et brille quand même.', coins: 15 },
      cart: { text: 'Le wagonnet recule d’un cran chaque nuit. Insomnie n’arrive à dormir que là, et il rêve qu’il freine.', riddle: 'Le wagonnet ronfle.', clue: 'Dans la grotte, touchez le wagonnet arrêté sur les rails.', coins: 10 },
      sneeze: { text: 'Un des cristaux a éternué. C’est Agate, le tatou, roulé en boule. Il s’est excusé en brillant.', riddle: 'Un cristal, cela ne s’enrhume pas. Normalement.', clue: 'Au fond de la grotte, touchez les géodes, l’une après l’autre.', coins: 15, needs: isPlaceOpen('cave', 2) },
      lullaby: { text: 'La nuit, Écho chante si bas qu’on ne l’entend pas. Les autres, si : autour de lui, tout le monde dort à poings fermés.', riddle: 'La nuit, le champion chante. Tendez bien l’oreille. Non, encore mieux.', clue: 'Dans la grotte, à la nuit tombée, touchez ceux qui dorment près du champion.', coins: 15, needs: isPlaceOpen('cave', 2) },
      bone: { text: 'Relique vient s’asseoir devant le grand squelette quand il n’y a personne. Ils se sont peut-être connus. On lui a laissé la place.', riddle: 'Quelqu’un vient lui tenir compagnie.', clue: 'Tout au fond de la grotte, devant le grand squelette.', coins: 10, joy: 1, needs: isPlaceOpen('cave', 3) },
    },
  ),
  somewhere(
    'snow',
    { title: 'Dans la neige', picture: { image: 'level_snow_1' }, isOpen: isPlaceOpen('snow') },
    {
      snowman: { text: 'Le bonhomme de neige n’a pas bougé. Mais sa carotte n’est plus du même côté.', riddle: 'On jurerait que ce bonhomme de neige regardait ailleurs.', clue: 'Dans la neige, regardez un bonhomme de neige, éloignez-vous, puis revenez le toucher.', coins: 15 },
      hole: { text: 'Perce-Neige ressort toujours par le trou d’à côté. On voit d’abord la pointe, puis lui. C’est tout l’intérêt d’avoir plusieurs trous.', riddle: 'Il y a trop de trous dans la glace pour un seul pêcheur.', clue: 'Dans la neige, sur le lac gelé, touchez trois fois les trous dans la glace.', coins: 10 },
      cocoa: { text: 'Une tasse de chocolat se vide toute seule. À côté, Mitaine a des moustaches toutes brunes. Elle a gardé ses moufles.', riddle: 'Qui a bu dans cette tasse ?', clue: 'Dans la neige, près du chalet, touchez les tasses de chocolat.', coins: 10 },
      scarf: { text: 'La nuit, Jarl met un cache-nez bien trop court : il tient tout juste sur sa trompe. Celle qui l’a tricoté ne l’avait jamais vu en entier.', riddle: 'Même un mammouth peut avoir froid au nez.', clue: 'Dans la neige, à la nuit tombée, touchez le cache-nez du champion.', coins: 15, needs: isPlaceOpen('snow', 2) },
    },
  ),
  somewhere(
    'volcano',
    { title: 'Au volcan', picture: { image: 'level_volcano_1' }, isOpen: isPlaceOpen('volcano') },
    {
      ember: { text: 'Dans un des braseros, ce n’est pas un tison. Enfin si : c’est Tison, qui fait la sieste.', riddle: 'Une des braises ronfle.', clue: 'Au volcan, touchez les braseros : l’un d’eux se réveille.', coins: 15 },
      hat: { text: 'Un geyser fait danser un chapeau. Il l’a depuis des années, et il ne compte pas le rendre.', riddle: 'Quelqu’un a perdu son chapeau, et le vent n’y est pour rien.', clue: 'Au volcan, guettez les geysers : l’un d’eux a gardé un souvenir.', coins: 10 },
      idol: { text: 'Des statues gardent le chemin. L’une d’elles tourne sur elle-même dès qu’on a le dos tourné. C’est Mirage, le suricate : derrière une statue, on guette bien mieux.', riddle: 'Une des statues a le vertige.', clue: 'Au volcan, touchez les statues, l’une après l’autre.', coins: 15, needs: isPlaceOpen('volcano', 2) },
      candles: { text: 'La nuit, Panache souffle ses bougies d’anniversaire. Il a le souffle un peu chaud : à chaque fois, il les rallume.', riddle: 'Le champion fête quelque chose, tout seul, le soir.', clue: 'Au volcan, à la nuit tombée, touchez le gâteau du champion.', coins: 15, needs: isPlaceOpen('volcano', 2) },
    },
  ),
];
