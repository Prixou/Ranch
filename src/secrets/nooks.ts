import { isHamletOpen, isPlaceOpen, somewhere, type Chapter } from './chapter';

/** Les petits secrets de chaque lieu. Rien ne les annonce : on les devine, on les croise, on les touche. */
export const NOOKS: readonly Chapter[] = [
  somewhere(
    'ranch',
    { title: 'Au ranch', picture: { image: 'level_secret' }, isOpen: ({ agenda }) => agenda.repairs > 0 },
    {
      clover: { text: 'Un trèfle à quatre feuilles. Il en pousse un par jour, jamais au même endroit.', riddle: 'Dans l’herbe, quelque chose porte bonheur.', clue: 'Au ranch, cherchez dans l’herbe : un trèfle y brille de temps en temps. Il change de place chaque jour.', coins: 10 },
      star: { text: 'Une étoile filante est tombée dans la mare. Enfin, son reflet.', riddle: 'La nuit, la mare est un petit bout de ciel.', clue: 'Au ranch, entre 22 h et 5 h, surveillez la mare, et touchez l’étoile avant qu’elle ne s’éteigne.', coins: 10, joy: 1 },
      owl: { text: 'Hoothoot dort debout, sur une patte. Quand on le réveille, il change de patte.', riddle: 'La Gazette parle d’un bruit sur le toit, la nuit.', clue: 'Au ranch, certaines nuits, levez les yeux vers le toit de l’auberge.', coins: 10 },
      ghost: { text: 'À minuit pile, Fantominus fait le tour du ranch. Il vérifie que toutes les portes sont bien ouvertes.', riddle: 'À minuit, quelqu’un fait sa ronde.', clue: 'Au ranch, de minuit à une heure du matin, près du portail.', coins: 15 },
      splash: { text: 'Magicarpe utilise Trempette. Rien ne se passe. Il y met pourtant tout son cœur.', riddle: 'Certains jours, un habitant de la mare s’entraîne très dur.', clue: 'Au ranch, certains matins, dans la mare : regardez-le faire trois fois.', coins: 10 },
      nap: { text: 'Ronflex dormait là depuis ce matin. Au troisième coup, il s’est retourné. On va dire que c’est un début.', riddle: 'La Gazette publie l’annonce d’un Ronflex qui cherche des voisins calmes.', clue: 'Certains après-midi, tout au sud du ranch, au bord du chemin. Il faut insister.', coins: 15 },
      lanterns: { text: 'Toutes les lanternes éteintes, on voit enfin les étoiles. Il y en a autant dans la mare que là-haut.', riddle: 'Les lanternes brillent si fort qu’on oublie de regarder le ciel.', clue: 'La nuit, touchez toutes les lanternes du ranch pour les éteindre, jusqu’à celle du carrefour.', coins: 10, joy: 1 },
      code: { text: 'Haut, haut, bas, bas, gauche, droite, gauche, droite. Tout le ranch a sauté de joie. Personne ne sait pourquoi.', riddle: 'Une très vieille formule : elle commence deux fois par le haut, et finit par la droite.', clue: 'Au clavier, avec les flèches : haut, haut, bas, bas, gauche, droite, gauche, droite. Au doigt, touchez dix fois de suite le panneau du ranch.', coins: 15, joy: 2 },
    },
  ),
  somewhere(
    'hamlet',
    { title: 'Au hameau', picture: { image: 'level_grounds_3' }, isOpen: isHamletOpen },
    {
      lodger: { text: 'La tour est vide, et pourtant une petite lumière s’y promène la nuit. C’est un Muciole. Il ne paie pas de loyer.', riddle: 'La nuit, la tour vide n’est pas tout à fait vide.', clue: 'Au hameau, à la nuit tombée, touchez la fenêtre éclairée de la tour.', coins: 10, needs: ({ carnet }) => !carnet.has('reader.tower') },
      trough: { text: 'Un Ptitard a pris l’abreuvoir pour la mer. Il en a déjà fait trois fois le tour.', riddle: 'L’abreuvoir fait des bulles.', clue: 'Au hameau, touchez l’abreuvoir quand l’eau remue.', coins: 10 },
      sign: { text: 'Une des flèches du poteau indique « Ailleurs ». Elle montre le ciel.', riddle: 'Au carrefour, toutes les flèches ne mènent pas quelque part.', clue: 'Au carrefour, touchez le poteau qui indique le chemin.', coins: 10 },
      zigzag: { text: 'Zigzaton traverse la route en zigzag. Il met trois fois plus de temps, et il trouve trois fois plus de choses.', riddle: 'Le plus court chemin n’est pas toujours le plus amusant.', clue: 'Sur la route, guettez un Pokémon qui ne sait pas marcher droit, et touchez-le.', coins: 15 },
    },
  ),
  somewhere(
    'home',
    { title: 'À la maison', picture: { image: 'level_house' }, isOpen: ({ centre }) => centre.hasHouse },
    {
      porygon: { text: 'Quelqu’un range le PC pendant la nuit. C’est un Porygon, et il classe tout le monde par ordre alphabétique.', riddle: 'L’écran du PC clignote quand personne ne le regarde.', clue: 'Dans la maison, touchez l’écran du PC pendant qu’il clignote.', coins: 15 },
      plush: { text: 'Il y avait une peluche de trop. Celle-là a cligné des yeux : c’est Mimiqui.', riddle: 'Comptez vos peluches. Puis recomptez.', clue: 'Posez une peluche dans la maison, sortez, puis revenez le soir : une autre lui tient compagnie.', coins: 15 },
      rug: { text: 'Sous le tapis, une pièce, et beaucoup de poussière. Quelqu’un a balayé vite.', riddle: 'On range parfois la poussière là où personne ne regarde.', clue: 'Dans la maison, avec l’outil Décorer, déplacez un tapis.', coins: 15 },
    },
  ),
  somewhere(
    'forest',
    { title: 'En forêt', picture: { image: 'level_forest_2' }, isOpen: isPlaceOpen('forest') },
    {
      ninjask: { text: 'L’herbe a bougé, puis celle d’à côté, puis une autre. On n’a rien vu. C’est à cela que l’on reconnaît un Ninjask.', riddle: 'Quelqu’un traverse les hautes herbes, bien trop vite.', clue: 'En forêt, quand les hautes herbes remuent l’une après l’autre, touchez-en une aussitôt.', coins: 15 },
      aipom: { text: 'Capumain tient un fruit avec la main de sa queue. Il en cache deux autres derrière son dos.', riddle: 'Dans un arbre, quelqu’un jette ses pépins sur les passants.', clue: 'En forêt, près du grand arbre : regardez d’où tombent les pépins.', coins: 10, needs: isPlaceOpen('forest', 2) },
      bear: { text: 'La nuit, Ursaring dort avec une peluche de Teddiursa. Il la range le matin, avant que quelqu’un passe.', riddle: 'Un champion a aussi le droit d’avoir un doudou.', clue: 'En forêt, à la nuit tombée, touchez la peluche du champion.', coins: 15, needs: isPlaceOpen('forest', 2) },
      choir: { text: 'Les champignons du bois ancien chantent, chacun sa note. Du plus grave au plus aigu, toute la forêt écoute.', riddle: 'Les champignons qui brillent ont chacun leur note. Dans l’ordre, cela ferait presque une chanson.', clue: 'Au fond de la forêt, touchez cinq champignons qui brillent, du plus grave au plus aigu : plus la voix est aiguë, plus la note monte haut.', coins: 20, joy: 1, needs: isPlaceOpen('forest', 3) },
    },
  ),
  somewhere(
    'beach',
    { title: 'À la plage', picture: { image: 'level_beach_1' }, isOpen: isPlaceOpen('beach') },
    {
      truck: { text: 'Un petit camion en bois, garé près du quai. On l’a poussé : dessous, il n’y a rien. Vraiment rien.', riddle: 'Il paraît qu’il y a quelque chose sous le camion.', clue: 'À la plage, à droite du ponton, un petit camion en bois : poussez-le.', coins: 15 },
      bottle: { text: 'Une bouteille, et un mot dedans : « Si vous lisez ceci, c’est que la mer travaille bien. »', riddle: 'La mer rapporte parfois du courrier.', clue: 'À la plage, au bord de l’eau : une bouteille s’échoue de temps en temps.', coins: 15 },
      castle: { text: 'Le château de sable a une fenêtre de plus que ce matin. Et elle cligne. C’est un Bacabouh.', riddle: 'Un château a vraiment quelqu’un dedans.', clue: 'À la plage, en fin de journée, touchez les châteaux de sable.', coins: 10 },
      crab: { text: 'La nuit, Krabboss fait signe aux bateaux, tout doucement. Le jour, à force de saluer, il a écrasé onze seaux.', riddle: 'Il y a beaucoup de seaux aplatis autour du champion.', clue: 'À la plage, à la nuit tombée, touchez un seau aplati, près du champion.', coins: 15, needs: isPlaceOpen('beach', 2) },
      glitch: { text: 'Un petit carré de pixels a longé la côte, puis a disparu. Le sixième objet du sac… non, rien.', riddle: 'Tout à droite de la carte, la côte n’est pas tout à fait normale.', clue: 'À la plage, tout à l’est, regardez longtemps le bord de l’eau.', coins: 6, needs: isPlaceOpen('beach', 2) },
      clam: { text: 'Le grand coquillage s’ouvre si l’on toque deux fois. Il voulait seulement savoir qui c’était.', riddle: 'Il suffit de toquer.', clue: 'Au large de la plage, sur le récif : toquez deux fois au grand coquillage.', coins: 15, needs: isPlaceOpen('beach', 3) },
    },
  ),
  somewhere(
    'fair',
    { title: 'À la fête foraine', picture: { image: 'level_fair_1' }, isOpen: isPlaceOpen('fair') },
    {
      digger: { text: 'Taupiqueur a quitté son stand pour un pot de fleurs. Ici, on ne lui tape pas dessus : on l’arrose.', riddle: 'La Gazette cherche le propriétaire d’un Taupiqueur trouvé à la fête.', clue: 'À la fête foraine, un pot de fleurs a de la terre qui bouge.', bills: 2 },
      stripe: { text: 'Kecleon surveille sa boutique en se rendant invisible. Il oublie toujours son zigzag.', riddle: 'La boutique n’est jamais vraiment vide.', clue: 'À la fête foraine, quand Kecleon a disparu, touchez ce qu’il en reste.', bills: 2 },
      backwards: { text: 'La grande roue sait aussi tourner à l’envers. Il suffisait d’insister.', riddle: 'La Gazette l’a remarqué : la grande roue tourne toujours dans le même sens.', clue: 'À la fête foraine, touchez trois fois la grande roue.', bills: 2 },
      balloon: { text: 'Un des ballons n’était pas un ballon. C’était un Baudrive, et il est parti avec les autres.', riddle: 'Dans un bouquet de ballons, l’un d’eux regarde autour de lui.', clue: 'À la fête foraine, touchez les bouquets de ballons : l’un d’eux cache quelqu’un.', bills: 3 },
    },
  ),
  somewhere(
    'mountain',
    { title: 'En montagne', picture: { image: 'level_mountain_1' }, isOpen: isPlaceOpen('mountain') },
    {
      echo: { text: 'La montagne répond toujours à la cloche, une seconde plus tard. Ce n’est pas l’écho : c’est un Éoko.', riddle: 'L’écho de la cloche n’a pas tout à fait la même voix.', clue: 'En montagne, faites sonner trois fois la grande cloche.', coins: 15 },
      cairn: { text: 'On a ajouté une pierre au tas. La pierre du dessous a dit merci : c’était un Racaillou.', riddle: 'Un des tas de pierres a deux yeux.', clue: 'En montagne, touchez les petits tas de pierres : l’un d’eux bouge.', coins: 10 },
      stairs: { text: 'La nuit, Chevroum descend les marches du refuge en les comptant. Il se perd toujours à onze.', riddle: 'Le champion a compté toutes les marches. Enfin, presque.', clue: 'En montagne, à la nuit tombée, touchez les traces de sabots, près du champion.', coins: 15, needs: isPlaceOpen('mountain', 2) },
      knock: { text: 'On a toqué à l’igloo. Quelqu’un a toqué à son tour, de l’intérieur. C’était un Stalgamin très poli.', riddle: 'Avant d’entrer dans un igloo, on toque.', clue: 'En haut de la montagne, toquez à l’igloo.', coins: 15, needs: isPlaceOpen('mountain', 3) },
    },
  ),
  somewhere(
    'cave',
    { title: 'Dans la grotte', picture: { image: 'level_cave_1' }, isOpen: isPlaceOpen('cave') },
    {
      torch: { text: 'Beaucoup de torches au mur, et une qui cligne des yeux. C’est un Funécire. Il fait très bien son travail.', riddle: 'Une des torches a une drôle de flamme.', clue: 'Dans la grotte, regardez les torches : la flamme de l’une d’elles est violette.', coins: 15 },
      cart: { text: 'Le wagonnet recule d’un cran chaque nuit. Un Ténéfix y dort, et il rêve qu’il freine.', riddle: 'Le wagonnet ronfle.', clue: 'Dans la grotte, touchez le wagonnet arrêté sur les rails.', coins: 10 },
      sneeze: { text: 'Un des cristaux a éternué. C’est un Strassie, et il s’est excusé en brillant.', riddle: 'Un cristal, cela ne s’enrhume pas. Normalement.', clue: 'Au fond de la grotte, touchez les géodes, l’une après l’autre.', coins: 15, needs: isPlaceOpen('cave', 2) },
      lullaby: { text: 'La nuit, Bruyverne chante si bas qu’on ne l’entend pas. Les Nosferapti, si : ils dorment à poings fermés.', riddle: 'La nuit, le champion chante. Tendez bien l’oreille. Non, encore mieux.', clue: 'Dans la grotte, à la nuit tombée, touchez les Nosferapti endormis près du champion.', coins: 15, needs: isPlaceOpen('cave', 2) },
      bone: { text: 'Osselait vient s’asseoir devant le grand squelette quand il n’y a personne. On lui a laissé la place.', riddle: 'Quelqu’un vient lui tenir compagnie.', clue: 'Tout au fond de la grotte, devant le grand squelette.', coins: 10, joy: 1, needs: isPlaceOpen('cave', 3) },
    },
  ),
  somewhere(
    'snow',
    { title: 'Dans la neige', picture: { image: 'level_snow_1' }, isOpen: isPlaceOpen('snow') },
    {
      snowman: { text: 'Le bonhomme de neige n’a pas bougé. Mais sa carotte n’est plus du même côté.', riddle: 'On jurerait que ce bonhomme de neige regardait ailleurs.', clue: 'Dans la neige, regardez un bonhomme de neige, éloignez-vous, puis revenez le toucher.', coins: 15 },
      hole: { text: 'Obalie ressort toujours par le trou d’à côté. C’est tout l’intérêt d’en avoir plusieurs.', riddle: 'Il y a trop de trous dans la glace pour un seul pêcheur.', clue: 'Dans la neige, sur le lac gelé, touchez trois fois les trous dans la glace.', coins: 10 },
      cocoa: { text: 'Une tasse de chocolat se vide toute seule. À côté, Polarhume a une moustache brune.', riddle: 'Qui a bu dans cette tasse ?', clue: 'Dans la neige, près du chalet, touchez les tasses de chocolat.', coins: 10 },
      scarf: { text: 'La nuit, Blizzaroi met une écharpe bien trop petite. Celle qui l’a tricotée ne l’avait jamais vu en entier.', riddle: 'Même un géant de neige peut avoir froid au cou.', clue: 'Dans la neige, à la nuit tombée, touchez l’écharpe du champion.', coins: 15, needs: isPlaceOpen('snow', 2) },
    },
  ),
  somewhere(
    'volcano',
    { title: 'Au volcan', picture: { image: 'level_volcano_1' }, isOpen: isPlaceOpen('volcano') },
    {
      ember: { text: 'Dans un des braseros, ce n’est pas de la braise. C’est un Limagma qui fait la sieste.', riddle: 'Une des braises ronfle.', clue: 'Au volcan, touchez les braseros : l’un d’eux se réveille.', coins: 15 },
      hat: { text: 'Un geyser fait danser un chapeau. Il l’a depuis des années, et il ne compte pas le rendre.', riddle: 'Quelqu’un a perdu son chapeau, et le vent n’y est pour rien.', clue: 'Au volcan, guettez les geysers : l’un d’eux a gardé un souvenir.', coins: 10 },
      idol: { text: 'Des statues gardent le chemin. L’une d’elles s’ennuie : elle tourne sur elle-même dès qu’on a le dos tourné. C’est un Balbuto.', riddle: 'Une des statues a le vertige.', clue: 'Au volcan, touchez les statues, l’une après l’autre.', coins: 15, needs: isPlaceOpen('volcano', 2) },
      candles: { text: 'La nuit, Braségali souffle ses bougies d’anniversaire. À chaque souffle, il les rallume.', riddle: 'Le champion fête quelque chose, tout seul, le soir.', clue: 'Au volcan, à la nuit tombée, touchez le gâteau du champion.', coins: 15, needs: isPlaceOpen('volcano', 2) },
    },
  ),
];
