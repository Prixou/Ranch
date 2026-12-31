import { isFriend, retold } from '../centre/letters';
import { withName } from '../core/text';
import { parseJson } from '../data/json';
import { isObject, type JsonObject } from '../data/reader';
import { SAVE_FORMAT } from './saveFile';

/** L'ancienne version du jeu, où vivaient d'autres créatures : ses parties peuvent se reprendre ici. */
const FORMER_FORMAT = 'ranch-creatures';

/** L'animal qui ressemble le plus à chacune des créatures d'avant, connues par leur numéro. */
const CAST: Record<string, string> = {
  soufflin: '10 39 40 174 428 660', ambrin: '301 406 412 432 906 907', brumelou: '36 153 189 842 888 1011', ploc: '1 2 3 186 270 271', plumelune: '43 163 198 283 284 722',
  bourdine: '13 14 15 415 416 743', ardoise: '324 387 388 389 834 1024', lumignon: '219 616 617 683 705 754', lazuli: '183 259 419 501 502 503', clarine: '70 116 117 230 690 691',
  pompon: '54 102 222 293 985', nerine: '272 484 594 729 788 882', lichen: '27 297 298 307 504 674', iberyl: '436 673 870 995 1005 1021', nimbo: '25 247 372 411 462 639',
  borea: '152 614 759 891 1012', basalte: '28 437 551 553 768 989', echo: '41 42 169 527 714 715', ocre: '65 633 750 786 897 898', maille: '335 418 478 619 620 862',
  faience: '281 333 334 581 591 685', cendral: '142 145 146 277 662 663', menhir: '56 57 67 289 391 392', frimas: '378 698 699 713 881 883', protee: '89 110 574 575 803 848',
  bulle: '79 80 108 199 449 463', nuance: '48 133 470 495 700 798', once: '483 493 791 1002 1018', baron: '439 446 563 569 623 956', ribambelle: '394 684 868 869 874 875',
  enclume: '240 304 305 306 409 464', apis: '467 485 716 721 880 936', mirage: '343 505 734 735 774 946', boussole: '50 529 530 938 960 961', ecume: '62 134 147 537 657',
  cime: '135 196 414 443 447 566', neve: '471 496 666 873', tison: '136 155 636 813 814', geode: '197 408 410 452 472 528', plic: '167 168 751 752 917 918', aven: '477 491 681 800 809 901',
  phalene: '12 49 267 269 413 994', autan: '18 21 22 227 396 629', octobre: '239 538 560 701 988 1007', altesse: '203 476 539 796 884 992', brocante: '72 73 345 352 592 949',
  voltige: '226 233 426 456 458 618', calin: '173 176 206 287 288 775', flocon: '30 33 311 312 427 659', bouee: '83 393 580 816 912 913', pepite: '19 20 52 548 921 948',
  encre: '68 243 348 643 644 970', sieste: '179 180 525 672 831 832', larcin: '105 122 562 597 679 680', presage: '429 430 720 821 823 1025', mitaine: '300 431 509 613 677 863',
  jarl: '232 365 460 473 879', flamenca: '250 356 561 776 851 941', jade: '5 6 621 909 910 911', escale: '225 279 795 962 973 1006', varech: '158 159 160 384 817 818',
  refuge: '309 744 745 835 836 942', solstice: '570 584 671 947 996', ronin: '123 212 451 624 625 983', paillette: '360 482 605 789 790 969', souche: '264 598 859 900 958 1010',
  ronce: '103 154 217 275 772 1019', volute: '162 190 273 665 710 820', giboulee: '242 295 521 628 738 1016', ombrelle: '224 425 686 687 852 987', houle: '130 319 320 444 445 604',
  trompette: '82 111 231 805 933 984', relief: '76 149 405 534 689 807', pelote: '84 363 532 582 670', hargne: '215 434 435 461 552 903', panache: '244 257 668 727 959 1001',
  scorie: '218 588 632 736 737 953', filon: '23 24 95 208 497 844', lueur: '194 252 253 568 607 694', bogue: '100 332 492 650 651 747', lavande: '421 704 755 756 763 854',
  embrun: '131 202 321 358 382 489', estran: '55 245 658 845 977 1009', meche: '66 128 220 241 626 837', aiguille: '156 157 331 556 652 748', opale: '124 144 249 475 997 1017',
  toundra: '234 379 645 646 866', furie: '31 375 376 395 635 937', sirocco: '38 653 654 655 828 929', abysse: '223 369 603 781 902 904', agate: '112 481 703 856 857 990',
  samare: '193 328 329 330 469 841', truffe: '35 187 325 420 517 915', bouffi: '118 129 318 550 847 978', nacre: '138 139 346 593 793 853', crepuscule: '148 164 178 723 724 934',
  chardon: '32 78 207 236 523 1022', blizzard: '229 359 571 773 889', grelot: '137 572 702 777 877 924', rictus: '64 228 600 770 943 1020', etincelle: '251 479 741 742 767 940',
  gravier: '60 74 453 454 536 860', cortege: '540 541 542 543 544 545', loupiote: '69 170 191 313 314 596', toctoc: '45 47 474 830 840 957', lagune: '7 8 9 564 565 833',
  cobalt: '99 558 692 693 784 950', bambou: '327 440 459 533 559 675', guingois: '248 263 377 567 802 886', perceneige: '113 151 182 385 974', congere: '344 780 799 878 966',
  coulee: '126 609 782 787 935 1004', bourbe: '109 268 535 761 762', ficelle: '63 291 299 599 932 999', silex: '317 337 465 622 631 1023', copeau: '11 274 285 399 400 664',
  gommette: '165 166 595 824 825 826', cabriole: '184 490 945 963 964 993', tapage: '119 386 441 731 733 991', rebond: '106 115 237 308 448 766', strate: '107 640 647 785 839 896',
  avalanche: '209 238 280 506 676 971', banquise: '87 380 381 486 975 998', cocorico: '255 256 290 338 554 608', comete: '494 637 815 858 908 1000', froufrou: '195 260 336 602 758 980',
  minuit: '34 94 150 576 792 890', grenat: '16 276 519 661 732 846', mollo: '114 286 407 547 549 982', ricochet: '171 340 367 370 457 746', bariole: '121 577 578 822 855 931',
  rocaille: '181 466 612 641 894 895', grognon: '125 611 678 719 725 726', gresil: '351 433 585 682 871', reverence: '71 282 468 487 740 865', panique: '85 455 697 797 806 968',
  tignasse: '339 573 838 850', tetu: '51 374 442 601 801 861', dodu: '200 303 353 355 606 610', rallonge: '58 210 507 508 927 944', filigrane: '586 648 899 905 930 981',
  melimelo: '132 235 656 769 771', castagne: '98 140 141 347 557 783', roupille: '143 216 524 739 760 892', serenade: '246 717 718 887 914 939', edredon: '86 364 728 872',
  bourrasque: '17 397 398 520 627 630', oasis: '93 322 323 357 450 967', sursaut: '26 172 922 923 925 952', flair: '81 177 201 438 696 707', insomnie: '96 302 480 778 893 1015',
  pointille: '97 708 764 916 986 1013', virgule: '424 511 512 810 811 812', lambin: '44 61 294 366 730', rancune: '211 349 350 368 779 976', bajoue: '29 296 417 587 819 829',
  trogne: '371 373 526 642 979 1008', igloo: '361 531 615 876 926 972', vapeur: '513 514 515 516 555 765', ronron: '53 316 403 404 510 667', pagaille: '326 498 499 500 518 965',
  bille: '88 101 204 205 589 955', hantise: '92 354 579 808 864 885', rouquin: '37 46 161 265 546 827', ramure: '127 185 214 649 794 954', pantoufle: '90 91 213 422 423 706',
  rapine: '120 266 278 341 342 688', frange: '75 77 188 522 749 928', orage: '4 254 258 695 757 849', duvet: '583 590 669 712', paillasson: '221 362 709 867 1003',
  pioupiou: '175 192 315 390 843 951', patchwork: '59 261 262 310 711 1014', berceuse: '292 401 402 753 919 920', relique: '104 383 488 634 638 804',
};
const ANIMALS = new Map(Object.entries(CAST).flatMap(([animal, numbers]) => numbers.split(' ').map((number) => [Number(number), animal] as const)));

/** Une trace du nom que chacune portait sans surnom, trois signes par numéro : celle-là prend le nom de l'animal, les autres gardent leur surnom. */
const NAMES = `
q8527dup1vln2hzajvl3vclu7ne8lloacjnzqgmyl67a3gm2fmjgacj08d9nq6cy71vjbv8mou2725fyshfy6lq51z1gd6ls52do5gcccthgejdkj8ubuo0tyh8vim9icz5s9y48wcm2ykoqkgpy84w8r7nodg9qh5rzlr3jj09qs2wgt1h9
jbti7x5rrpw7zttd10b4xpqngsbt4g5bl66kcyy9ejr0kvbrq3iir9z4r3h5r3wcksjmjdosq1ymdxqga7eerk0k4i9w86mhpa0ds2cadwofiha7ly07wh8uafeo71w5v67xwvchfjgfmkai8fqa8ug34qau0ynhoxgsp102doq4gjldcf80
juex7wd3i040vu20cyym5ez980coq51gc1ncpg8yao0hi0dme61izorm1r0rdseua5qyrsvs4jjdc1xc17zsokqk8k4ig6enc2gvsg2lm0at9ukcbo05cm6ohvuusbku7j7xpjoge5m1fumr8ypii3gwf1u8ll2mhfbuhaa6fx7tshcei7rp
xx08r6yia2sghmlycexop7fm7phwjnz7qp8qbjn7tb491tq1ld14n06sc4jj6ujazxsfx5hmww4byr2v6cxfusifyqle0dbi346l0q3kyagsj2a877f7iaq1913qxi4qy7y4jbiq8r126xjbx5glf9mvp2n5789skqgwob179204n3ki3mzn
k6brv0d5qurs2i1pnp7nnackma7ed4zt5vvzsvzdqnwzg4bcfljpuha1yjmdq6dqezr4rrwep9ul1igxkjkj0va75z4fmpyc8urn6hp739th88v3ihlhxif44lzs8k6dp9idisp1cksd0k4zp6aaov7tnk3arngri4diwsybapfxfwqxy4a7
slzqfy9apo5olcct7525gcgcfhssn6l2tewlb0zg8udai81fjq9jov0tpc92e19yvis4on5mouzzs4yeet60fcaby39akhfurtfr57xd79yl424dqmii9qndkav4xyjrogao25cd8upc6ssr93sg4nw9zhwahmebt01v8u5sb7l9gx02096v
3hh4eu79d1jh95ivk15j7dux9e52ht7z7ubveyegmx3ah9v6fmp7ryhhrltvm5xtnkpe3hpdjn3xt7xu95fo8aoatjb7xrw12qwjau36a5hyxcpj2mormlu2v8kdhrbz9ywe8bmc2p9uurzughe4hs0qe1jdj27gw6rozvoald111n3805u0
ii1h2bvyvqge2or6odpbel37ttw6log129yjly9zq8mlm2cyftzr05zwhrlswl7nhordr673hve20jw0qz2is0wwrzskuivauom8bzr7g5qwuw6soqgr5lk347nnw31eoyc4p5e80awyg4cecr559goqh8jd0l481yxqwatalnqqrl5qh6q2
dmzhfpx0x167f8oywrduoovirgcifnjz1iamcbcardnn4vdzgh5yftfyu6r0kcbxfl4swre2ew3r7lqytiqreoo5qkeyxrk9a20w76jq982xk6q3740lay8ehja34c5sf9obswekwh7pxi73xumxjt418kflpbk773rzkla93191jim41pmc
76tenbv6rhnnqtnmu6dop4k82uyzncv7lj4np0f1m6d5b1zwo03nxkiljfu8mvzhxwexwhvqkjhswqxg87s4l8v542q5dnx3mgoqaeqou5700raizuulntq5o658bhq7nappppkfp6nlyenoqdiruq75zidxdleo7gv0oay6h2ib649s7my2
es1ywzlpfhftwwvhbpo223jho82bn1bz4u231loobmc2pf78hlbazt1b2p1aij95n9f2pxdmhk7kfwmi0q7l3akpm11hbpqx09qxmzzspri5kl573b1vjkoev4tud4f2cxuf1kpvfeyar3vi7jzur54hz0kttv1r84cl2cxwp850uebddv4f
quht1w08cmuakckp5auoq5nj65eszmttx8z4byqzvx9ypvb335xhnjbpu9tuwmimhunxnxogizo3baepwqrsna3nv8gd2pjdizw3s9j6ihm1ql8rsn38eix728h0nwpkjnp9bm1lhuj5jodawb015slr01z2hkrwurkv3dc7xp0m0jn2es36
r5w9af51iyjq79zv7bt1pw66x0vvco2xul6op7aoc58wfzytz9vw8vy2pihgmymuii818mbpsg19bae9hhfnisn40ab84r2jhhjkd18e9wb4apl2jxcp3lga7ibg3p0uribzznzifea113lneg4rprrz4zbruhmw55cs90n6b4otximxynp5
ay3hrjdg5cll0dl6wpf5q268kw53xoolvi3c9woccudcvowe9em3q8267764bi58zbdv5vnr2pieyourhiusi8qtl0q7e0vxw9te5e4okubywryeu6iu1ho996oy6n2u5kc4nt3pw6wojoy7y5pkp59t8g8cn1vn0e58sk48mdgrqkmnzvoy
5d14zkiw22k4n0tgg4q9bgl2xw4pe515yng8el8s9qcylwe19kul0issme4hjekpx17qmxithio1yg2vk7r2oxsr5mb2a6gha8dq1sbxmv6ir1etmqp14vyovvqcp7cm91smuj0dg2h7hgkhcry40yvr562oac29fk7pb850t8c4dqlol2sw
25l5be3l2dwibwdqx6hzkscjxr9surqp869wvrm9mh0uv663v9863157gvuxzzfny9ihzpnzcuaimbl1s7wz1qz6odiizyvrsolwsvp9y941t8pzd8obbbscjxpdvftiln855kwqvgs582aa06c4cwzp306dr4n82ck1ipj7l0yj7lhowpew
vrm8lgevteb07wow953h0gz88lh7zpd9etnlwsvuu4ai4cq3nqzc8bej2zaccaknysn538ettujs1lp4rm4xgwj4kgz5p54v573llst36xopttjerctrhj2xzews394a6vq70md5aa6b82ssk59z7gf57lz2u88i2bfbg4h2iuboqa2t1fa7
0mb52tm13ykz96d
`.replaceAll('\n', '');

/** Tout ce qui a changé de nom de code. */
const RENAMED = new Map(
  Object.entries({
    // Les objets
    home_pc: 'home_computer', giant_poke: 'marble_red', giant_great: 'marble_blue', giant_ultra: 'marble_gold', giant_master: 'marble_violet', giant_premier: 'marble_white', rug_ball: 'rug_paw', picture_ball: 'picture_paw',
    wall_pokeball: 'wall_paws', prize_koban: 'prize_coin', plush_0025: 'plush_soufflin', plush_0133: 'plush_nuance', plush_0039: 'plush_bambou', plush_0175: 'plush_pompon', plush_0054: 'plush_bouee', plush_0183: 'plush_flocon',
    plush_0216: 'plush_octobre', plush_0151: 'plush_borea',
    // Les amis de papi, les remarques du carnet, un exploit, une page d'explication
    marill: 'lazuli', bulbizarre: 'ploc', pikachu: 'nimbo', roucool: 'grenat',
    'meowth.till': 'pepite.till', 'meowth.coin': 'pepite.coin', 'meowth.balloon': 'pepite.balloon', 'home.porygon': 'home.mouse', 'forest.ninjask': 'forest.rush', 'forest.aipom': 'forest.branch', 'forest.bear': 'forest.cuddly',
    'beach.truck': 'beach.hat', 'beach.glitch': 'beach.fin', 'beach.crab': 'beach.salute', 'whack.trio': 'whack.tough', shiny: 'chroma', hasCharm: 'hasPrism',
    // Les toutes premières créatures du jeu
    blob_vert: 'ploc', renard_pixel: 'nuance', lapin_nuage: 'flocon', chouette_prune: 'plumelune', poussin_soleil: 'pioupiou', axolotl_rose: 'froufrou',
  }),
);

/** Ce que laisse la fête des retrouvailles. Sa photo montre les créatures d'avant : la fête aura lieu une seconde fois. */
const FEAST = { frame: 'feast_photo', seen: ['feast', 'feast:papi', 'feast:later', 'papi:frames'] } as const;

const numberOf = (id: string): number => Number(/^[a-z]+_(\d{4})$/.exec(id)?.[1] ?? 0);
const renamed = (id: string): string => RENAMED.get(id) ?? ANIMALS.get(numberOf(id)) ?? id;
const listOf = (value: unknown): JsonObject[] => (Array.isArray(value) ? value.filter(isObject) : []);
const partOf = (value: unknown): JsonObject => (isObject(value) ? value : {});

function traceOf(name: string): string {
  let sum = 7;
  for (const letter of name) sum = (sum * 31 + letter.codePointAt(0)!) % 46656;
  return sum.toString(36).padStart(3, '0');
}

/** Réécrit une partie de l'ancienne version pour celle-ci ; tout autre texte revient tel quel. `nameOf` : le nom d'un animal. */
export function fromFormer(text: string, nameOf: (speciesId: string) => string): string {
  const former = parseJson(text);
  if (!isObject(former) || former.format !== FORMER_FORMAT) return text;
  const taken = new Set<string>();
  /** Ceux qui ont changé de nom : les lettres qui parlent d'eux changent aussi. */
  const names = new Map<unknown, { before: string; now: string }>();

  /** Sans surnom, il porte le nom de l'animal, avec un numéro si un autre le porte déjà. */
  const christen = ({ uid, speciesId, nickname }: JsonObject): string => {
    const [before, id] = [String(nickname), String(speciesId)];
    const at = (numberOf(id) - 1) * 3;
    let now = before;
    if (at >= 0 && NAMES.slice(at, at + 3) === traceOf(before.replace(/ \d+$/, ''))) {
      const name = nameOf(renamed(id));
      now = name;
      for (let number = 2; taken.has(now); number++) now = `${name} ${number}`;
      names.set(uid, { before, now });
    }
    taken.add(now);
    return now;
  };
  const adapt = (value: unknown): unknown => {
    if (typeof value === 'string') return value.split(':').map(renamed).join(':');
    if (Array.isArray(value)) return value.map(adapt);
    if (!isObject(value)) return value;
    const entries = Object.entries(value).map(([key, one]) => [adapt(key), adapt(one)]);
    return { ...Object.fromEntries(entries), ...(typeof value.speciesId === 'string' && typeof value.nickname === 'string' && { nickname: christen(value) }) };
  };

  const save = adapt(former) as JsonObject;
  const [centre, days, garden] = [partOf(save.centre), partOf(save.days), partOf(save.garden)];
  const isKept = ({ item }: JsonObject): boolean => item !== FEAST.frame;
  if (save.centre) {
    // Une envie d'avant qui n'existe plus se contente d'une allure.
    for (const { wish } of listOf(centre.requests)) if (isObject(wish) && !(wish.kind === 'species' || (wish.kind === 'trait' && wish.value !== 'jaune'))) Object.assign(wish, { kind: 'trait', value: 'mignon' });
    centre.letters = listOf(centre.letters).flatMap((letter) => {
      const words = String(letter.text);
      if (letter.page !== undefined || !isKept(partOf(letter.gift))) return [];
      const name = names.get(letter.uid);
      const told = isFriend(String(letter.uid)) ? retold(words) : name ? withName(words.replaceAll(name.before, '{nom}'), name.now) : words;
      return told === null ? [] : [{ ...letter, text: told }];
    });
    // Le journal recommence au premier numéro : ses photos montraient les créatures d'avant.
    Object.assign(centre, { pages: [], proof: null });
    const home = partOf(centre.home);
    home.decor = listOf(home.decor).filter(isKept);
    // Dans la nature, on repart à la rencontre des animaux ; seul reste le niveau de chaque lieu.
    for (const group of Object.values(partOf(centre.biomes))) if (isObject(group)) Object.assign(group, { wild: [], metAt: 0 });
  }
  garden.decor = listOf(garden.decor).filter(isKept);
  delete partOf(garden.souvenirs)[FEAST.frame];
  days.photo = null;
  for (const key of FEAST.seen) delete partOf(days.seen)[key];
  // Le Bestiaire compte ceux que l'on a, ou que l'on a confiés (voir Game.restore) : tous les autres restent à découvrir.
  const { pokedex: _, visitors: __, acquaintances: ___, ...rest } = save;
  return JSON.stringify({ ...rest, format: SAVE_FORMAT });
}
