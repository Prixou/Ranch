import { PEPITE, PORTRAITS } from '../story/cast';
import { isHamletOpen, isPlaceOpen, isRoadOpen, someone, type Chapter } from './chapter';

/** Les quatre as de Lucette, et la lettre de papi où chacun s'est glissé. */
export const ACES = { heart: 2, club: 4, diamond: 6, spade: 7 } as const;
export type Ace = keyof typeof ACES;

/** Nuits que l'Oberge doit avoir offertes pour gagner un étage, puis son écriteau. */
export const OBERGE = { plan: 3, sign: 7 } as const;
/** Nuits de voyageurs à l'auberge avant que les draps ne manquent. */
export const SHEETS = 10;

/** Les habitants des lieux : avant de nous rendre service, ils ont besoin d'aide. */
const HELP = 'Certains jours, un « ! » l’annonce sur la carte : un coup de main est le bienvenu, et il se paie.';

export const FOLK: readonly Chapter[] = [
  // ── Ceux du ranch ──────────────────────────────────────────────────────────
  someone(
    'postman',
    {
      title: 'Le facteur',
      name: 'Anselme',
      picture: { portrait: PORTRAITS.postman },
      use: 'Il porte vos cartes : la famille à qui vous écrivez repasse au ranch le lendemain.',
      where: 'Près du portail, le matin',
      isOpen: ({ agenda }) => agenda.repairs > 0,
    },
    {
      salute: { text: 'Avant d’ouvrir une boîte aux lettres, il la salue toujours, un doigt sur la casquette.', riddle: 'Chaque matin, il dit bonjour à quelqu’un qui ne répond jamais.', clue: 'Le matin, près du portail : touchez-le pendant sa tournée.', coins: 10 },
      bag: { text: 'Il regarde une deuxième fois au fond de son sac, comme s’il restait une lettre pour lui.', riddle: 'Il a tout distribué, et pourtant il cherche encore.', clue: 'Un autre matin, touchez-le de nouveau.', coins: 10 },
      envelope: { text: 'Escale garde une enveloppe vide sous l’aile. Le nom du facteur est dessus, écrit par le facteur.', riddle: 'Escale cache quelque chose sous son aile.', clue: 'Le matin, touchez Escale pendant qu’il attend.', coins: 15 },
      letter: { text: 'C’était sa toute première lettre. Il l’a lue debout, puis assis, puis encore debout. Il s’appelle Anselme : on n’avait jamais demandé. Depuis, il ne fait plus payer les timbres.', riddle: 'Il porte le courrier de tout le monde. Et le sien ?', clue: 'Ouvrez la boîte aux lettres, touchez « Écrire », et écrivez au facteur.', coins: 40 },
    },
  ),
  someone(
    'papi',
    {
      title: 'Papi et Nuance',
      picture: { portrait: PORTRAITS.papi },
      use: 'Ses lettres racontent l’auberge d’avant. Nuance, elle, a laissé des trésors un peu partout.',
      where: 'Sous terre, au ranch',
      isOpen: ({ agenda }) => agenda.repairs > 0,
    },
    {
      buttons: { text: 'Trois boutons, une cuillère et un bouchon. C’était le trésor de Nuance.', riddle: 'Au ranch, quelqu’un a creusé, puis rebouché avec soin.', clue: 'Au ranch, à l’ouest de la mare : un petit tas de terre. Touchez-le trois fois.', coins: 15 },
      slipper: { text: 'Une pantoufle, la gauche. Papi l’a cherchée pendant des années. Il a fini par ne plus porter que des chaussettes.', riddle: 'Papi n’a jamais retrouvé sa pantoufle. Nuance, si.', clue: 'Au ranch, à gauche de l’auberge, dans le coin de la clôture : un autre petit tas de terre.', coins: 15, needs: ({ centre }) => centre.level >= 3 },
      photo: { text: 'Une photo de papi, pliée en quatre, avec des traces de dents tout autour. Le plus beau trésor, il l’avait enterré le plus profond.', riddle: 'Le troisième trésor n’est pas comme les autres.', clue: 'Au sud du ranch, de l’autre côté de la clôture, au bord de la rivière : le dernier petit tas de terre.', coins: 30, needs: ({ centre }) => centre.level >= 5 },
    },
  ),
  someone(
    'lucette',
    {
      title: 'Lucette',
      picture: { portrait: PORTRAITS.lucette },
      use: 'Chacun de ses quatre as offre une partie à la fête foraine.',
      where: 'Dans les lettres de papi',
      isOpen: ({ agenda }) => agenda.papi >= 2,
    },
    {
      heart: { text: 'Un as de cœur est tombé de la lettre de papi. Il y a une trace de truffe dans le coin.', riddle: 'Papi écrit que Lucette triche aux cartes. Regardez bien ses lettres…', clue: 'Relisez la lettre que papi a envoyée pour le niveau 2.' },
      club: { text: 'Un as de trèfle, cette fois. Nuance a de la suite dans les idées.', riddle: 'Une carte est tombée d’une lettre. Il doit y en avoir d’autres.', clue: 'Relisez la lettre que papi a envoyée pour le niveau 4.', needs: ({ agenda }) => agenda.papi >= ACES.club },
      diamond: { text: 'L’as de carreau était collé au papier, avec un peu de pâte à crêpes.', riddle: 'Deux as sur quatre. Nuance n’a pas fini.', clue: 'Relisez la lettre que papi a envoyée pour le niveau 6.', needs: ({ agenda }) => agenda.papi >= ACES.diamond },
      spade: { text: 'L’as de pique. Voilà : Lucette n’a plus rien dans ses manches. Elle va devoir apprendre à jouer.', riddle: 'Il ne manque plus qu’un as.', clue: 'Relisez la lettre que papi a envoyée pour le niveau 7.', needs: ({ agenda }) => agenda.papi >= ACES.spade },
    },
  ),
  someone(
    'reporter',
    {
      title: 'La photographe',
      name: 'Violette',
      picture: { portrait: PORTRAITS.reporter },
      use: 'Elle paie vos photos, et son journal donne une piste à chaque numéro.',
      where: 'Au ranch, les jours où elle prépare sa Gazette',
      isOpen: ({ agenda }) => agenda.timesOf('reporter') > 0,
    },
    {
      absent: { text: 'Elle photographie tout le monde. Sur aucune photo, on ne la voit.', riddle: 'Il manque toujours quelqu’un sur ses photos.', clue: 'Quand elle vient au ranch pour son journal, touchez-la.', coins: 10 },
      smile: { text: 'Juste avant d’appuyer, elle sourit. Derrière l’appareil, personne ne le remarque.', riddle: 'Que fait-elle, cachée derrière son appareil ?', clue: 'À sa prochaine visite, touchez-la de nouveau.', coins: 10 },
      front: { text: 'Pour une fois, c’est elle que l’on a prise en photo. Elle ne savait plus quoi faire de ses mains. La photo est au mur de son bureau, signée « Violette ».', riddle: 'Et si, pour une fois, c’était elle, sur la photo ?', clue: 'À sa visite suivante, choisissez l’outil Photo et prenez-la, elle, bien au milieu.', coins: 40 },
    },
  ),
  // ── Le hameau ──────────────────────────────────────────────────────────────
  someone(
    'child',
    {
      title: 'L’enfant d’à côté',
      name: 'Sacha',
      picture: { portrait: PORTRAITS.neighbour },
      use: 'L’Oberge : allumez sa lanterne le soir, un tout petit client y dormira, et laissera une pièce ou deux.',
      useFrom: 'child.oberge',
      where: 'Au ranch, quelque part derrière la paille',
      isOpen: ({ agenda }) => agenda.repairs >= 2,
    },
    {
      oberge: { text: 'Derrière les bottes de paille, une boîte à chaussures avec une porte. Au-dessus, quelqu’un a écrit « OBERGE ».', riddle: 'L’enfant d’à côté prépare quelque chose, derrière la paille.', clue: 'Au ranch, tout au nord, à droite des bottes de paille.', coins: 10 },
      full: { text: 'Ce soir, l’Oberge affiche complet : une coccinelle y dort, les pattes en l’air.', riddle: 'Une auberge sans client, c’est triste. Surtout le soir.', clue: 'À la nuit tombée, touchez l’Oberge pour allumer sa petite lanterne, puis attendez.', coins: 10 },
      plan: { text: 'L’Oberge a un étage de plus. Le chantier n’a prévenu personne.', riddle: 'Une petite auberge, cela grandit aussi.', clue: `Allumez la lanterne de l’Oberge ${OBERGE.plan} soirs en tout, puis revenez voir.`, coins: 20 },
      sign: { text: 'Un nouvel écriteau : « Ici ossi, on adopte. » En bas, en tout petit : « Direksion : Sacha ».', riddle: 'Il ne manque plus qu’un écriteau.', clue: `Après ${OBERGE.sign} petits clients, l’enfant d’à côté sort ses feutres.`, coins: 50 },
    },
  ),
  someone(
    'merchant',
    {
      title: 'Le marchand',
      name: 'Basile',
      picture: { portrait: PORTRAITS.merchant },
      use: 'À son étal : une trouvaille par jour, et une rumeur qui met sur la piste d’un secret.',
      where: 'Au hameau, derrière son étal',
      isOpen: isHamletOpen,
    },
    {
      key: { text: 'Il vend de tout, sauf la vieille clé qu’il porte autour du cou.', riddle: 'Tout est à vendre, ou presque.', clue: 'Au hameau, dans la journée : touchez-le derrière son étal.', coins: 10 },
      window: { text: 'Avant de partir, il regarde longtemps les fenêtres de l’auberge. Surtout celle du fond.', riddle: 'Que regarde-t-il, avant de plier son étal ?', clue: 'Touchez-le en fin d’après-midi, après 16 h 30.', coins: 10 },
      bill: { text: 'Sous les pièces de sa boîte, une vieille note : « Une nuit d’orage, un lit, une soupe. Rien à payer. Bonne route ! » C’est l’écriture de papi.', riddle: 'Sa boîte à monnaie a un double fond.', clue: 'Achetez-lui sa trouvaille du jour, puis touchez-le de nouveau.', coins: 15 },
      debt: { text: 'La clé de la chambre du fond est rentrée, avec vingt ans de retard. Basile a payé sa nuit, et la soupe. Depuis, il nous fait un prix.', riddle: 'On ne garde pas une clé toute sa vie.', clue: 'Un autre jour, après 17 h, regardez devant la porte de l’auberge.', coins: 60 },
    },
  ),
  someone(
    'pepite',
    {
      title: 'Pépite',
      picture: { species: PEPITE },
      use: 'Pile ou face, une fois par jour : dix pièces à gagner, ou à perdre.',
      where: 'Au hameau, à côté de l’étal',
      isOpen: isHamletOpen,
    },
    {
      till: { text: 'Il compte la caisse du marchand. Il manque toujours une pièce, et il a toujours une joue plus ronde que l’autre.', riddle: 'Qui compte les pièces du marchand ?', clue: 'Au hameau, dans la journée : touchez Pépite, à côté de l’étal.', coins: 10 },
      coin: { text: 'Sa pièce a deux têtes de hamster. Il oublie seulement que c’est nous qui choisissons. Depuis, il en a pris une vraie.', riddle: 'Pile ou face… Elle tombe toujours du même côté.', clue: 'Jouez à pile ou face avec Pépite, et choisissez bien : trois victoires suffisent.', coins: 15 },
      balloon: { text: 'Un ballon à tête de raton laveur s’était posé derrière la haie. Pépite a caché toutes ses pièces dans ses joues, puis il a regardé ailleurs. Le ballon est reparti bredouille. Très loin, une étoile a brillé.', riddle: 'Certains soirs, quelqu’un s’intéresse de très près aux pièces de Pépite.', clue: 'Au hameau, certains jours entre 16 h 30 et 18 h : un ballon se pose à droite de l’étal.', coins: 30 },
    },
  ),
  someone(
    'granny',
    {
      title: 'La mamie d’à côté',
      name: 'Odette',
      picture: { portrait: PORTRAITS.granny },
      use: 'Arrosez son potager une fois par jour : au bout de trois, elle partage la récolte avec tout le ranch.',
      where: 'Au hameau, dans son potager',
      isOpen: isHamletOpen,
    },
    {
      talk: { text: 'Elle parle à ses courgettes. Elles n’en poussent que mieux.', riddle: 'À qui parle-t-elle, toute seule dans son potager ?', clue: 'Au hameau, le matin ou en fin d’après-midi : touchez-la pendant qu’elle jardine.', coins: 10 },
      salt: { text: 'Sur le rebord de sa fenêtre, une salière toujours pleine. Personne n’y touche.', riddle: 'Quelque chose attend sur le rebord de sa fenêtre.', clue: 'Au hameau, regardez bien la maison de l’enfant d’à côté, juste sous la fenêtre.', coins: 10 },
      crate: { text: 'Dans la réserve de l’auberge, onze paquets de sel, jamais ouverts.', riddle: 'Papi allait souvent lui emprunter du sel. Il devait en manquer…', clue: 'Au ranch, contre l’auberge, à côté du tas de bois : une caisse que personne n’a ouverte.', coins: 15 },
      pinch: { text: 'Papi n’a jamais manqué de sel. Il manquait d’une raison.', riddle: 'Et si l’on envoyait à papi une pincée de sel ?', clue: 'Ouvrez la boîte aux lettres, touchez « Écrire », et écrivez à papi.', coins: 15 },
      shaker: { text: 'Papi est revenu emprunter du sel. Cette fois, il est resté dîner. Elle s’appelle Odette.', riddle: 'Une salière pleine, cela finit toujours par servir.', clue: 'Un soir après la fête des retrouvailles, vers 19 h, devant sa porte.', coins: 60, needs: ({ agenda }) => agenda.timesOf('feast') > 0 },
    },
  ),
  someone(
    'launderer',
    {
      title: 'La lavandière',
      name: 'Blanche',
      picture: { portrait: PORTRAITS.launderer },
      use: 'Des draps propres : les voyageurs dont vous gardez l’animal paient un peu mieux.',
      useFrom: 'launderer.home',
      where: 'Au hameau, du côté de la chaumière vide',
      isOpen: isHamletOpen,
    },
    {
      pole: { text: 'Au hameau, deux poteaux et une corde à linge vide. Quelqu’un y a laissé une pince.', riddle: 'Au bout du hameau, une corde attend quelque chose.', clue: 'Au hameau, tout à droite : touchez la corde à linge vide.', coins: 10 },
      home: { text: 'Les voyageurs reviennent, les draps aussi. La cheminée de la chaumière fume de nouveau.', riddle: 'Plus de voyageurs, plus de draps à laver. Et si les voyageurs revenaient ?', clue: `Gardez des animaux à l’auberge pendant ${SHEETS} nuits en tout, puis allez voir la chaumière.`, coins: 40 },
      sock: { text: 'Une chaussette toute seule, pliée avec soin. Elle attend sa sœur depuis vingt ans.', riddle: 'Sur sa corde à linge, il manque toujours quelque chose.', clue: 'Au hameau, touchez la corde à linge de la lavandière.', coins: 10 },
      pair: { text: 'Rouquin dormait dedans : il aime les paires, et il lui en manquait la moitié, à lui aussi. Les deux chaussettes sont de nouveau sur la même corde, et Blanche en a tricoté une troisième, toute petite.', riddle: 'Au ranch, un terrier a l’air bien confortable.', clue: 'Au ranch, tout à l’est, au pied des arbres : un bout de laine rouge dépasse d’un trou.', coins: 50 },
    },
  ),
  // ── Sur la route ───────────────────────────────────────────────────────────
  someone(
    'walker',
    {
      title: 'La marcheuse',
      name: 'Jeanne',
      picture: { portrait: PORTRAITS.walker },
      use: 'Elle passe partout : elle sait dans quel lieu se promène un animal rare en ce moment.',
      where: 'Sur la route, un gros sac sur le dos',
      isOpen: isRoadOpen,
    },
    {
      left: { text: 'Elle fait le tour du monde à pied. Elle est partie par la gauche.', riddle: 'Où va-t-elle, avec un si gros sac ?', clue: 'Sur la route, dans la journée : touchez la marcheuse quand elle passe.', coins: 10 },
      right: { text: 'Elle revient par la droite. Elle a donc fait le tour du monde. Cela lui a pris deux jours.', riddle: 'Elle est partie par la gauche. Par où va-t-elle revenir ?', clue: 'Deux jours plus tard, guettez la marcheuse sur la route.', coins: 15 },
      stones: { text: 'Au pied du poteau, un petit tas de cailloux : un par tour du monde. Le premier est tout usé, et porte un prénom : Jeanne.', riddle: 'À chaque passage, elle se baisse un instant près du poteau.', clue: 'Au carrefour, touchez le petit tas de cailloux, au pied du poteau.', coins: 40 },
    },
  ),
  someone(
    'reader',
    {
      title: 'Le lecteur',
      name: 'Marcel',
      picture: { portrait: PORTRAITS.reader },
      use: 'La page du jour : il sait où vit l’animal que cherche une famille.',
      where: 'Sur la route, le nez dans un livre',
      isOpen: isRoadOpen,
    },
    {
      road: { text: 'Il marche en lisant. Il n’est jamais rentré dans personne. C’est inexplicable.', riddle: 'Il ne regarde jamais devant lui.', clue: 'Sur la route, dans la journée : touchez le lecteur quand il passe.', coins: 10 },
      page: { text: 'Toujours le même livre, et jamais la fin : il manque la dernière page.', riddle: 'Pourquoi lit-il toujours le même livre ?', clue: 'Un autre jour, touchez-le de nouveau sur la route.', coins: 10 },
      vane: { text: 'Une page était coincée dans la girouette de la tour. C’est la dernière.', riddle: 'Une page, c’est léger. Le vent l’a emportée quelque part, assez haut.', clue: 'Au hameau, tout en haut de la vieille tour : touchez la girouette.', coins: 15 },
      tower: { text: 'Il a lu la dernière page, puis il a levé les yeux. Il a trouvé la tour jolie. Marcel s’y est installé le soir même.', riddle: 'La page est retrouvée. Il ne reste qu’à la rendre.', clue: 'La prochaine fois qu’il passe sur la route, touchez-le pour lui rendre sa page.', coins: 50 },
    },
  ),
  someone(
    'dancer',
    {
      title: 'La dame à la canne',
      name: 'Madeleine',
      picture: { portrait: PORTRAITS.dancer },
      use: 'La danse : une fois par semaine, quand la radio joue au ranch, tout le monde danse et devient plus heureux.',
      useFrom: 'dancer.ball',
      where: 'Sur la route, une canne à la main',
      isOpen: isRoadOpen,
    },
    {
      beat: { text: 'Sa canne ne l’aide pas à marcher. Elle bat la mesure : un, deux, trois.', riddle: 'Elle n’a pas besoin de sa canne pour marcher. Alors, pour quoi ?', clue: 'Sur la route, dans la journée : touchez la dame à la canne.', coins: 10 },
      tune: { text: 'Elle fredonne en passant devant le portail. Toujours la même chanson, et toujours les trois premières notes.', riddle: 'Elle connaît le début de la chanson. Et la suite ?', clue: 'Un autre jour, touchez-la de nouveau sur la route.', coins: 10 },
      ball: { text: 'La radio s’est mise à jouer, et elle est venue danser. Tout le ranch a suivi. Elle s’appelle Madeleine. Autrefois, elle venait ici tous les samedis.', riddle: 'Il lui manque la musique. La radio de l’auberge, peut-être, si elle était dehors ?', clue: 'Posez la radio de l’auberge au ranch, avec l’outil Décorer, puis attendez que la dame à la canne passe sur la route.', coins: 60 },
    },
  ),
  someone(
    'captain',
    {
      title: 'Le vieux capitaine',
      name: 'Marius',
      picture: { portrait: PORTRAITS.captain },
      use: 'Sa lampe-tempête : allumée le soir au ranch, elle fait venir un voyageur le lendemain.',
      useFrom: 'captain.light',
      where: 'Avec Ploc, un ami de papi',
      isOpen: ({ agenda }) => agenda.timesOf('ploc') > 0,
    },
    {
      horizon: { text: 'Avant de dire bonjour, il regarde l’horizon. Même quand c’est une haie.', riddle: 'Il regarde toujours très loin.', clue: 'Sur la route, dans la journée : le capitaine repasse parfois avec Ploc.', coins: 10 },
      light: { text: 'Une nuit de gros temps, il a suivi la lumière de l’auberge en croyant que c’était un phare. Il était à douze kilomètres de la mer.', riddle: 'La lampe-tempête de l’auberge a sauvé un marin. Comment, si loin de la mer ?', clue: 'Posez la lampe-tempête de l’auberge au ranch, et touchez-la à la nuit tombée.', coins: 15 },
      horn: { text: 'Une corne de brume a répondu à la lampe. Marius est venu voir s’il s’était encore trompé de phare. Il est resté jusqu’au matin.', riddle: 'Une lumière dans la nuit, cela finit par attirer quelqu’un.', clue: 'Laissez la lampe-tempête allumée au ranch, et attendez le lendemain soir.', coins: 60 },
    },
  ),
  someone(
    'editor',
    {
      title: 'Le rédacteur en chef',
      picture: { image: 'level_reporter' },
      use: 'Une prime chaque fois qu’on le reconnaît. Il change de déguisement à chaque lieu.',
      where: 'La Gazette ne donne pas son adresse',
      isOpen: ({ agenda }) => agenda.timesOf('reporter') > 0,
    },
    {
      forest: { text: 'Une souche, en forêt, avec deux petits yeux et un bec tout plat. Elle est partie en courant.', riddle: 'En forêt, une souche n’a pas toute sa tête. Ou plutôt, si.', clue: 'En forêt, regardez bien les souches : l’une d’elles a un bec.', bills: 3 },
      beach: { text: 'Un seau de plage avec un bec. Il était plein, et il s’est vidé en partant.', riddle: 'À la plage, un seau a l’air content de lui.', clue: 'À la plage, regardez bien les seaux.', bills: 3, needs: isPlaceOpen('beach') },
      fair: { text: 'Un pot de fleurs, à la fête. Il se dandinait en musique, ce qui l’a trahi.', riddle: 'À la fête foraine, tout le monde s’amuse. Même les pots de fleurs.', clue: 'À la fête foraine, regardez bien les pots de fleurs.', bills: 3, needs: isPlaceOpen('fair') },
      mountain: { text: 'Une botte de paille avec un bec. Les moutons n’y ont vu que du feu.', riddle: 'En montagne, une botte de paille se croit maligne.', clue: 'En montagne, regardez bien les bottes de paille.', bills: 3, needs: isPlaceOpen('mountain') },
      cave: { text: 'Un champignon qui ne brillait pas. Il avait un bec, à la place.', riddle: 'Dans la grotte, un champignon ne brille pas comme les autres.', clue: 'Dans la grotte, regardez bien les champignons géants.', bills: 3, needs: isPlaceOpen('cave') },
      snow: { text: 'Un bonhomme de neige avec un bec à la place de la carotte. Il est devenu tout rouge, et il est reparti.', riddle: 'Dans la neige, un bonhomme n’a pas de carotte. Il a mieux.', clue: 'Dans la neige, regardez bien les bonshommes de neige.', bills: 3, needs: isPlaceOpen('snow') },
      volcano: { text: 'Une statue avec un bec. Les autres avaient l’air de lui en vouloir.', riddle: 'Au volcan, une statue ne garde pas son sérieux.', clue: 'Au volcan, regardez bien les statues.', bills: 3, needs: isPlaceOpen('volcano') },
      confession: { text: 'Dans la Gazette du jour : « La rédaction était déguisée. On l’a reconnue sept fois. Elle démissionne. » Puis, en page deux : « La rédaction a changé d’avis. » C’est Méli-Mélo, l’ornithorynque : un peu de tout, et tout lui va.', riddle: 'Sept déguisements, et toujours le même bec. Qui dirige ce journal ?', clue: 'Lisez le prochain numéro de la Gazette.', bills: 10, coins: 40 },
    },
  ),
  // ── Un habitant par lieu ───────────────────────────────────────────────────
  someone(
    'ranger',
    {
      title: 'La garde forestière',
      name: 'Sylvie',
      picture: { portrait: PORTRAITS.ranger },
      use: 'Elle vous mène à un animal que vous ne connaissez pas encore.',
      useFrom: 'ranger.tree',
      useBefore: HELP,
      where: 'En forêt',
      isOpen: isPlaceOpen('forest'),
    },
    {
      count: { text: 'Elle compte les arbres. Arrivée à la fin, elle fronce les sourcils, et recommence.', riddle: 'Que compte-t-elle, le doigt en l’air ?', clue: 'En forêt, touchez la garde forestière.', coins: 10 },
      extra: { text: 'Il y a un arbre de trop. Elle a recompté : il y a toujours un arbre de trop.', riddle: 'Son compte ne tombe jamais juste.', clue: 'En forêt, donnez un coup de main à la garde forestière le jour où un « ! » l’annonce sur la carte.', coins: 15 },
      tree: { text: 'L’arbre de trop a six pattes : c’est Ramure, un scarabée qui porte des bois de cerf. Sylvie l’a compté quand même. Son compte est juste, maintenant.', riddle: 'Un arbre qui change de place, cela existe ?', clue: 'En forêt, aidez-la une deuxième fois, puis cherchez l’arbre qui n’a pas de feuilles.', coins: 50 },
    },
  ),
  someone(
    'lifeguard',
    {
      title: 'Le maître-nageur',
      name: 'Octave',
      picture: { portrait: PORTRAITS.lifeguard },
      use: 'Un coup de sifflet, et ceux qui nageaient au loin reviennent au bord.',
      useFrom: 'lifeguard.swim',
      useBefore: HELP,
      where: 'À la plage',
      isOpen: isPlaceOpen('beach'),
    },
    {
      dry: { text: 'Vingt ans qu’il surveille la mer. Son maillot est parfaitement sec.', riddle: 'Il connaît la mer par cœur. Enfin, vue d’ici.', clue: 'À la plage, touchez le maître-nageur.', coins: 10 },
      ring: { text: 'Derrière sa chaise, une bouée à tête de canard. Elle est à sa taille.', riddle: 'Il cache quelque chose derrière sa grande chaise.', clue: 'À la plage, donnez-lui un coup de main, puis regardez derrière sa chaise.', coins: 15 },
      swim: { text: 'Le soir, quand la plage est vide, il entre dans l’eau avec sa bouée. Jusqu’aux genoux. Il s’appelle Octave, et demain, il ira jusqu’à la taille.', riddle: 'Que fait-il, le soir, une fois tout le monde parti ?', clue: 'Aidez-le une deuxième fois, puis revenez à la plage après 19 h.', coins: 50 },
    },
  ),
  someone(
    'showman',
    {
      title: 'Le forain',
      name: 'Firmin',
      picture: { portrait: PORTRAITS.showman },
      use: 'Le stand du jour : trois parties par jour y sont payées double.',
      where: 'À la fête foraine',
      isOpen: isPlaceOpen('fair'),
    },
    {
      wheel: { text: 'Il fait tourner la grande roue toute la journée. Il n’a jamais regardé en haut.', riddle: 'Il connaît tous les manèges, sauf un.', clue: 'À la fête foraine, touchez le forain.', bills: 2 },
      ticket: { text: 'Dans sa poche, un vieux ticket pour la grande roue. Jamais poinçonné.', riddle: 'Il garde quelque chose dans sa poche depuis des années.', clue: 'Jouez trois fois au stand du jour, puis touchez le forain.', bills: 3 },
      ride: { text: 'La roue s’est arrêtée avec quelqu’un tout en haut : lui. Firmin a le vertige, et il a adoré.', riddle: 'Un ticket, cela se poinçonne.', clue: 'Jouez encore trois fois au stand du jour, puis revenez voir la grande roue.', bills: 10 },
    },
  ),
  someone(
    'shepherd',
    {
      title: 'Le berger',
      name: 'Célestin',
      picture: { portrait: PORTRAITS.shepherd },
      use: 'Un air de flûte, et les animaux des alentours accourent pour l’écouter.',
      useFrom: 'shepherd.cloud',
      useBefore: HELP,
      where: 'En montagne',
      isOpen: isPlaceOpen('mountain'),
    },
    {
      twelve: { text: 'Il compte ses moutons pour ne pas s’endormir. Cela ne marche pas du tout.', riddle: 'Il ferme les yeux dès qu’il commence à compter.', clue: 'En montagne, touchez le berger.', coins: 10 },
      thirteen: { text: 'Douze moutons, et un treizième qu’il caresse sans jamais le toucher.', riddle: 'Combien a-t-il de moutons, au juste ?', clue: 'En montagne, donnez un coup de main au berger, puis touchez-le.', coins: 15 },
      cloud: { text: 'Le treizième est un nuage. Célestin le sait très bien. Il l’a appelé Treize, et il le compte chaque soir.', riddle: 'Le treizième ne laisse jamais de traces.', clue: 'Aidez le berger une deuxième fois, puis levez les yeux, juste au-dessus de lui.', coins: 50 },
    },
  ),
  someone(
    'miner',
    {
      title: 'Le mineur',
      name: 'Gaston',
      picture: { portrait: PORTRAITS.miner },
      use: 'Une géode par jour. Dedans, quelques pièces.',
      useFrom: 'miner.exit',
      useBefore: HELP,
      where: 'Dans la grotte',
      isOpen: isPlaceOpen('cave'),
    },
    {
      arrows: { text: 'Il cherche la sortie depuis mardi. Il suit des flèches à la craie.', riddle: 'Il a l’air de savoir où il va. Depuis longtemps.', clue: 'Dans la grotte, touchez le mineur.', coins: 10 },
      chalk: { text: 'Dans sa poche, un bout de craie. Les flèches, c’est lui qui les a tracées.', riddle: 'Qui a bien pu dessiner toutes ces flèches ?', clue: 'Dans la grotte, donnez un coup de main au mineur, puis touchez-le.', coins: 15 },
      exit: { text: 'Il a trouvé la sortie. Il a regardé dehors, il a dit qu’il faisait beau, et il est retourné creuser. Gaston n’était pas si perdu que ça.', riddle: 'Et s’il trouvait la sortie, que ferait-il ?', clue: 'Aidez le mineur une deuxième fois, puis cherchez-le près de l’entrée de la grotte.', coins: 50 },
    },
  ),
  someone(
    'cook',
    {
      title: 'La cuisinière',
      name: 'Marthe',
      picture: { portrait: PORTRAITS.cook },
      use: 'Un chocolat chaud par jour : la prochaine partie difficile l’est un peu moins.',
      useFrom: 'cook.recipe',
      useBefore: HELP,
      where: 'Dans la neige',
      isOpen: isPlaceOpen('snow'),
    },
    {
      soup: { text: 'Sa soupe sent exactement ce que papi raconte dans ses lettres.', riddle: 'Cette odeur rappelle quelque chose. Une lettre, peut-être ?', clue: 'Dans la neige, touchez la cuisinière.', coins: 10 },
      ladle: { text: 'Sur le manche de sa louche, un mot gravé, presque effacé : « Auberge ».', riddle: 'Sa louche est bien plus vieille que sa marmite.', clue: 'Dans la neige, donnez un coup de main à la cuisinière, puis touchez-la.', coins: 15 },
      recipe: { text: 'La fameuse soupe de papi, c’était la sienne. Marthe a cuisiné trente ans à l’auberge. Il ne manquait qu’une chose à sa recette, et papi faisait semblant d’en chercher : du sel.', riddle: 'Papi dit qu’il a oublié la recette de sa soupe. L’a-t-il jamais sue ?', clue: 'Aidez la cuisinière une deuxième fois, puis goûtez dans sa marmite.', coins: 50 },
    },
  ),
  someone(
    'smith',
    {
      title: 'Le forgeron',
      name: 'Ferdinand',
      picture: { portrait: PORTRAITS.smith },
      use: 'Un porte-bonheur par jour : la prochaine partie perdue avec un animal sauvage compte quand même.',
      useFrom: 'smith.lock',
      useBefore: HELP,
      where: 'Au volcan',
      isOpen: isPlaceOpen('volcano'),
    },
    {
      keys: { text: 'À sa ceinture, un trousseau de clés. Il les forge d’abord, il cherche les portes ensuite.', riddle: 'Il tinte à chaque pas.', clue: 'Au volcan, touchez le forgeron.', coins: 10 },
      stamp: { text: 'Sur chacune de ses clés, un petit marteau gravé. Le même que sur celles de l’auberge.', riddle: 'Ses clés ont toutes la même signature.', clue: 'Au volcan, donnez un coup de main au forgeron, puis touchez-le.', coins: 15 },
      lock: { text: 'La clé de la chambre du fond n’ouvre rien du tout : Ferdinand avait oublié de faire la serrure. En trente ans, personne n’a osé le lui dire.', riddle: 'Il a forgé toutes les clés de l’auberge. Et les serrures ?', clue: 'Aidez le forgeron une deuxième fois, puis regardez ce qui traîne sur son enclume.', coins: 50 },
    },
  ),
];
