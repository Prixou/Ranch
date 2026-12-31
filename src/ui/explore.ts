import { winsOver } from '../centre/champions';
import { MEDALS, type BiomeDef, type Medal } from '../core/types';
import type { Game } from '../game';
import { askerOf } from '../secrets/locals';
import { levelOf } from '../house/house';
import { coins } from './coins';
import { read } from './discoveries';
import { h } from './dom';
import { offerExpansion } from './expansion';
import { offerHouse } from './house';
import { menuIcon } from './iconButton';
import { imageIcon, speciesPortrait } from './images';

interface Place {
  /** Son calque sur la carte : public/assets/ui/map_<id>.png, tirés d'un seul dessin par scripts/decors/atlas.mjs. */
  id: string;
  name: string;
  text: string;
  /** Niveau atteint par le lieu, s'il en a plusieurs. */
  level?: number;
  /** Combien de niveaux il a, quand on les montre en étoiles. */
  levels?: number;
  isOpen: boolean;
  /** Le plus beau trophée pris à son champion. */
  cup?: Medal;
  /** Quelqu'un y attend un coup de main aujourd'hui. */
  isCalling?: boolean;
  /** Ce que l'on achète en le touchant : la maison, ou le prochain terrain du ranch. */
  price?: number;
  /** Réputation qui l'ouvre, si c'est elle qui manque. */
  reputation: number | null;
  go(): void;
}

/** La maison : un lieu à part, que l'on ne voit pas du ranch. */
function home(game: Game): Place {
  const { house } = game.content.ranch;
  const { hasHouse } = game.centre;
  const isForSale = !hasHouse && game.isOpen(house);
  return { id: 'home', name: hasHouse ? levelOf(game.content, game.homeRecord.level).name : 'La maison', text: isForSale ? 'À acheter' : '', level: hasHouse ? game.homeRecord.level : undefined, isOpen: hasHouse || isForSale, price: isForSale ? game.priceOf(house) : undefined, reputation: house.reputation, go: () => (hasHouse ? game.enterHouse() : void offerHouse(game, () => chooseOuting(game))) };
}

function wild(game: Game, biome: BiomeDef): Place {
  const level = game.levelOf(biome);
  const around = biome.species.filter((kind) => kind.level <= level);
  const text =
    biome.species.length === 0 ? `${biome.attractions.filter((place) => place.level <= level).length} / ${biome.attractions.length} jeux`
    : `${around.filter(({ id }) => game.bestiary.hasMet(id)).length} / ${around.length} espèces`;
  return { id: biome.id, name: biome.name, text, level: level > 0 && biome.levels.length > 1 ? level : undefined, levels: biome.levels.length, isCalling: askerOf(game)?.place === biome.id, cup: biome.champion ? MEDALS[winsOver(game.centre.medals, biome.champion.game) - 1] : undefined, isOpen: level > 0, reputation: biome.levels[0]!.reputation, go: () => game.explore(biome) };
}

const viewUrl = (id: string): string => new URL(`${import.meta.env.BASE_URL}assets/ui/map_${id}.png`, document.baseURI).href;

/** Taille des calques, en pixels du dessin. */
const MAP = { width: 440, height: 400 };
/** Pour chaque lieu : où cliquer (bord gauche, haut, largeur, hauteur), le milieu de sa pancarte, et celui de son cadenas tant qu'il est fermé (en plein sur le lieu, sans mordre sur le voisin). Du fond vers l'avant. */
const SPOTS: Record<string, { area: readonly [number, number, number, number]; sign: readonly [number, number]; lock?: readonly [number, number] }> = {
  mountain: { area: [152, 4, 138, 148], sign: [240, 148], lock: [223, 92] },
  snow: { area: [12, 18, 138, 138], sign: [80, 152], lock: [92, 112] },
  volcano: { area: [292, 28, 136, 124], sign: [360, 146], lock: [356, 106] },
  forest: { area: [10, 158, 138, 108], sign: [76, 244] },
  cave: { area: [306, 154, 124, 112], sign: [378, 260], lock: [367, 200] },
  ranch: { area: [150, 154, 118, 122], sign: [192, 258] },
  home: { area: [268, 194, 36, 62], sign: [268, 190], lock: [280, 220] },
  beach: { area: [28, 268, 176, 118], sign: [116, 346] },
  fair: { area: [226, 262, 178, 122], sign: [306, 360] },
};
/** Sur un écran en hauteur, le titre passe au-dessus de la carte et le bouton en dessous ; sinon, dans les coins, sur le parchemin. */
const TALL_ROOM = 150;

/** La plus grande carte qui tienne à l'écran, chaque pixel du dessin restant bien carré s'il y perd peu. */
function mapWidth(): number {
  const isTall = window.innerHeight > window.innerWidth;
  const room = Math.min(window.innerWidth / MAP.width, (window.innerHeight - (isTall ? TALL_ROOM : 0)) / MAP.height);
  const whole = Math.floor(room * devicePixelRatio) / devicePixelRatio;
  return Math.floor(MAP.width * (whole > room * 0.8 ? whole : room));
}

/** Les animaux gravés dans la marge, comme sur les vieilles cartes : l'aigle des vents et la baleine. */
const ENGRAVED = ['autan', 'embrun'];
/** Quelques étoiles semées sur le papier, en pourcentages de l'écran. */
const STARS = [[17, 52], [4, 72], [16.5, 87], [84, 8], [95, 27], [84.5, 48], [95, 60], [84, 90]] as const;

const picture = (id: string, className: string): HTMLElement => h('img', { class: className, src: viewUrl(id), alt: '', draggable: false });
const share = (part: number, whole: number): string => `${(part / whole) * 100}%`;

/** La carte du monde : on y choisit où aller se promener. Un lieu encore fermé s'y devine, sans nom et sans bouton. */
export function chooseOuting(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  // Le premier « ! » de la carte : on l'explique avant de la déplier.
  if (askerOf(game) && !game.knows('helper'))
    return read(game, 'helper', () => {
      game.learn('helper');
      chooseOuting(game);
    });
  const { biomes } = game.content;
  const { nextExpansion: land } = game;
  const canGrow = land !== null && land !== undefined && game.isOpen(land);
  const ranch: Place = { id: 'ranch', name: 'Le ranch', text: canGrow ? 'Agrandir' : 'Vous êtes ici', isOpen: true, price: canGrow ? game.priceOf(land) : undefined, reputation: null, go: () => (canGrow ? void offerExpansion(game) : undefined) };
  const places = [ranch, home(game), ...biomes.map((biome) => wild(game, biome))];
  const draw = ({ id, name, text, level, levels, isOpen, cup, isCalling, price, reputation, go }: Place): HTMLElement => {
    const { area: [x, y, width, height], sign, lock = sign } = SPOTS[id]!;
    const [signX, signY] = isOpen ? sign : lock;
    const style = `left:${share(x, MAP.width)};top:${share(y, MAP.height)};width:${share(width, MAP.width)};height:${share(height, MAP.height)}`;
    const at = { style: `left:${share(signX - x, width)};top:${share(signY - y, height)}` };
    const rank = level === undefined ? null
      : levels === undefined ? h('span', {}, `Niv. ${level}`)
      : h('span', { class: 'land__stars', attrs: { role: 'img', 'aria-label': `Niveau ${level} sur ${levels}` } }, ...Array.from({ length: levels }, (_, i) => picture(i < level ? 'star' : 'star_off', 'land__star')));
    const spot = isOpen
      ? h('button', { type: 'button', class: 'land__spot', attrs: { style }, on: { click: () => (dialog.close(), go()) } },
          h('span', { class: 'land__sign', attrs: at }, id === 'ranch' && picture('pin', 'land__pin'), h('strong', {}, name), rank, isCalling && h('span', { class: 'land__call', attrs: { role: 'img', 'aria-label': 'Quelqu’un y attend un coup de main' } }, imageIcon(game.sprites.emote('surprise'), 40)), cup && h('span', { class: 'land__cup', attrs: { role: 'img', 'aria-label': 'Champion battu' } }, menuIcon(game, cup, 32)), text && h('span', { class: level === undefined ? '' : 'land__more' }, text), price !== undefined && h('span', { class: 'land__price' }, coins(game, price))))
      : h('span', { class: 'land__spot', attrs: { style } }, h('span', { class: 'land__sign', attrs: at }, menuIcon(game, 'locked', 48), reputation !== null && h('span', { class: 'land__need' }, `Niveau ${reputation}`)));
    const mist = !isOpen && id !== 'home' && h('span', { class: 'land__mist', attrs: { style, 'aria-hidden': 'true' } }, picture('cloud_1', ''), picture('cloud_2', ''), picture('cloud_1', ''));
    return h('li', { class: `land land--${id}${isOpen ? '' : ' is-locked'}` }, h('img', { class: 'land__view', src: viewUrl(id), alt: isOpen ? '' : 'Lieu encore inconnu', draggable: false }), mist, spot);
  };
  const map = h(
    'div',
    { class: 'atlas' },
    picture('sea', 'land__view'),
    h('ul', { class: 'atlas__lands' }, ...Object.keys(SPOTS).flatMap((id) => places.filter((place) => place.id === id)).map(draw)),
  );
  // Sous la terre et sous le bord brûlé : la boussole, l'eau des côtes et les nuages.
  const under = h('div', { class: 'atlas', attrs: { 'aria-hidden': 'true' } }, picture('rose', 'atlas__rose'), picture('wash', 'atlas__wash'), ...['cloud_1', 'cloud_2'].map((id, i) => picture(id, `atlas__cloud atlas__cloud--${i + 1}`)));
  // Ce qui est gravé dans le papier, autour de la terre.
  const engraved = h(
    'div',
    { class: 'atlas__engraved', attrs: { 'aria-hidden': 'true' } },
    ...[1, 2, 3, 4].map((corner) => picture('scroll', `atlas__scroll atlas__scroll--${corner}`)),
    ...ENGRAVED.map((id) => { const species = game.content.species.get(id); return species && h('span', { class: `atlas__beast atlas__beast--${id}` }, speciesPortrait(game, species, false, 96)); }),
    picture('sun', 'atlas__sun'),
    picture('moon', 'atlas__moon'),
    ...STARS.map(([x, y]) => h('img', { class: 'atlas__star', src: viewUrl('star'), alt: '', draggable: false, attrs: { style: `left:${x}%;top:${y}%` } })),
  );
  const fit = (): void => dialog.style.setProperty('--map', `${mapWidth()}px`);
  const dialog = h(
    'dialog',
    { class: 'dialog dialog--atlas', attrs: { 'aria-labelledby': 'explore-title' } },
    under,
    engraved,
    h('span', { class: 'atlas__frame', attrs: { style: `border-image-source:url("${viewUrl('frame')}")` } }),
    h('h2', { id: 'explore-title' }, 'Où allons-nous ?'),
    map,
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Rester au ranch')),
  );
  dialog.style.backgroundImage = `radial-gradient(ellipse at center, rgb(120 78 36 / 0%) 45%, rgb(120 78 36 / 34%) 100%), url("${viewUrl('paper')}")`;
  fit();
  window.addEventListener('resize', fit);
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', fit);
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
}
