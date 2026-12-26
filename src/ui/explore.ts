import type { BiomeDef } from '../core/types';
import type { Game } from '../game';
import { levelOf } from '../house/house';
import { amount } from './coins';
import { h } from './dom';
import { menuIcon } from './iconButton';

interface Place {
  /** Son calque sur la carte : public/assets/ui/map_<id>.png, dessinés par scripts/decors/atlas.mjs. */
  id: string;
  name: string;
  text: string;
  /** Niveau atteint par le lieu, s'il en a plusieurs. */
  level?: number;
  isOpen: boolean;
  /** Réputation qui l'ouvre, si c'est elle qui manque. */
  reputation: number | null;
  go(): void;
}

/** La maison : un lieu à part, que l'on ne voit pas du ranch. */
function home(game: Game): Place {
  const { house } = game.content.ranch;
  const { hasHouse } = game.centre;
  return { id: 'home', name: hasHouse ? levelOf(game.content, game.homeRecord.level).name : 'La maison', text: hasHouse ? '' : `À acheter ${amount(game.priceOf(house))} pièces, dans Adoptions`, level: hasHouse ? game.homeRecord.level : undefined, isOpen: hasHouse, reputation: game.isOpen(house) ? null : house.reputation, go: () => game.enterHouse() };
}

function wild(game: Game, biome: BiomeDef): Place {
  const level = game.levelOf(biome);
  const around = biome.species.filter((kind) => kind.level <= level);
  const text =
    biome.species.length === 0 ? `${biome.attractions.filter((place) => place.level <= level).length} / ${biome.attractions.length} jeux`
    : `${around.filter(({ id }) => game.pokedex.hasMet(id)).length} / ${around.length} espèces`;
  return { id: biome.id, name: biome.name, text, level: level > 0 && biome.levels.length > 1 ? level : undefined, isOpen: level > 0, reputation: biome.levels[0]!.reputation, go: () => game.explore(biome) };
}

const viewUrl = (id: string): string => new URL(`${import.meta.env.BASE_URL}assets/ui/map_${id}.png`, document.baseURI).href;

/** Taille des calques, en pixels du dessin. */
const MAP = { width: 320, height: 300 };
/** Où cliquer pour chaque lieu : bord gauche, haut, largeur et hauteur sur la carte. Du fond vers l'avant. */
const SPOTS: Record<string, readonly [number, number, number, number]> = {
  snow: [8, 24, 104, 86], mountain: [114, 12, 94, 90], volcano: [212, 10, 104, 104], forest: [4, 114, 104, 82], cave: [214, 122, 102, 74],
  ranch: [110, 116, 62, 82], home: [174, 122, 38, 54], beach: [28, 202, 124, 88], fair: [160, 196, 116, 86],
};
/** Ce que la fenêtre prend autour de la carte, en pixels ; sur un écran bas, le titre et le bouton passent à côté. */
const AROUND = { x: 36, y: 152 };
const BESIDE = { x: 260, y: 36 };
const LOW_SCREEN = '(max-height: 520px) and (orientation: landscape)';

/** La plus grande carte qui tienne à l'écran, chaque pixel du dessin restant bien carré s'il y perd peu. */
function mapWidth(): number {
  const around = matchMedia(LOW_SCREEN).matches ? BESIDE : AROUND;
  const room = Math.min((window.innerWidth - around.x) / MAP.width, (window.innerHeight - around.y) / MAP.height);
  const whole = Math.floor(room * devicePixelRatio) / devicePixelRatio;
  return Math.floor(MAP.width * (whole > room * 0.8 ? whole : room));
}

/** La carte du monde : on y choisit où aller se promener. Un lieu encore fermé s'y devine, sans nom et sans bouton. */
export function chooseOuting(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { biomes } = game.content;
  const ranch: Place = { id: 'ranch', name: 'Le ranch', text: 'Vous êtes ici', isOpen: true, reputation: null, go: () => undefined };
  const places = [ranch, home(game), ...biomes.map((biome) => wild(game, biome))];
  const land = ({ id, name, text, level, isOpen, reputation, go }: Place): HTMLElement => {
    const [x, y, width, height] = SPOTS[id]!;
    const style = `left:${(x / MAP.width) * 100}%;top:${(y / MAP.height) * 100}%;width:${(width / MAP.width) * 100}%;height:${(height / MAP.height) * 100}%`;
    const label = h('span', { class: 'land__label' }, h('strong', {}, name), level !== undefined && h('span', {}, `Niv. ${level}`), text && h('span', { class: level === undefined ? '' : 'land__more' }, text));
    const spot = isOpen
      ? h('button', { type: 'button', class: 'land__spot', attrs: { style }, on: { click: () => (dialog.close(), go()) } }, label)
      : h('span', { class: 'land__spot', attrs: { style } }, menuIcon(game, 'locked', 44), reputation !== null && h('span', { class: 'land__need' }, `Niveau ${reputation}`));
    return h('li', { class: `land land--${id}${isOpen ? '' : ' is-locked'}` }, h('img', { src: viewUrl(id), alt: isOpen ? '' : 'Lieu encore inconnu', draggable: false }), spot);
  };
  const map = h(
    'ul',
    { class: 'atlas' },
    ...Object.keys(SPOTS).flatMap((id) => places.filter((place) => place.id === id)).map(land),
  );
  const fit = (): void => dialog.style.setProperty('--map', `${mapWidth()}px`);
  const dialog = h(
    'dialog',
    { class: 'dialog dialog--atlas', attrs: { 'aria-labelledby': 'explore-title' } },
    h('h2', { id: 'explore-title' }, 'Où allons-nous ?'),
    map,
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Rester au ranch')),
  );
  map.style.backgroundImage = `url("${viewUrl('sea')}")`;
  fit();
  window.addEventListener('resize', fit);
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', fit);
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
}
