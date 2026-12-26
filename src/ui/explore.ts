import { MILESTONES } from '../centre/reputation';
import type { BiomeDef } from '../core/types';
import type { Game } from '../game';
import { levelOf } from '../house/house';
import { amount } from './coins';
import { h } from './dom';
import { menuIcon } from './iconButton';

/** Lieux annoncés, qui n'existent pas encore dans cette version. */
const TO_COME = ['La montagne', 'La grotte et le Pokéathlon', 'La neige et les concours de beauté', 'Le volcan et les quêtes légendaires'];

interface Place {
  /** Vue du lieu : public/assets/ui/place_<id>.webp, prises par scripts/capture-places.mjs. */
  id: string;
  name: string;
  text: string;
  /** Niveau atteint par le lieu, s'il en a plusieurs. */
  level?: number;
  isOpen: boolean;
  go(): void;
}

/** La maison : un lieu à part, que l'on ne voit pas du ranch. */
function home(game: Game): Place {
  const { house } = game.content.ranch;
  const { hasHouse } = game.centre;
  const text = hasHouse ? 'Vos meubles, votre PC, et quelques Pokémon' : game.isOpen(house) ? `À acheter ${amount(game.priceOf(house))} pièces, dans Adoptions` : `Réputation de niveau ${house.reputation}`;
  return { id: 'home', name: hasHouse ? levelOf(game.content, game.homeRecord.level).name : 'La maison', text, level: hasHouse ? game.homeRecord.level : undefined, isOpen: hasHouse, go: () => game.enterHouse() };
}

function wild(game: Game, biome: BiomeDef): Place {
  const level = game.levelOf(biome);
  const around = biome.species.filter((kind) => kind.level <= level);
  const text =
    level === 0 ? `Réputation de niveau ${biome.levels[0]!.reputation}`
    : biome.species.length === 0 ? `${biome.attractions.filter((place) => place.level <= level).length} jeux ouverts sur ${biome.attractions.length}`
    : `${around.filter(({ id }) => game.pokedex.hasMet(id)).length} / ${around.length} espèces accueillies`;
  return { id: biome.id, name: biome.name, text, level: level > 0 && biome.levels.length > 1 ? level : undefined, isOpen: level > 0, go: () => game.explore(biome) };
}

const viewUrl = (id: string): string => new URL(`${import.meta.env.BASE_URL}assets/ui/place_${id}.webp`, document.baseURI).href;

/** Choix du lieu où aller se promener. */
export function chooseOuting(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { biomes } = game.content;
  const card = ({ id, name, text, level, isOpen, go }: Place): HTMLElement =>
    h(
      'li',
      {},
      h(
        'button',
        { type: 'button', class: 'place', disabled: !isOpen, on: { click: () => (dialog.close(), go()) } },
        h('span', { class: 'place__view' }, h('img', { src: viewUrl(id), alt: '', draggable: false }), !isOpen && menuIcon(game, 'locked'), level !== undefined && h('span', { class: 'place__level' }, `Niveau ${level}`)),
        h('strong', {}, name),
        h('span', { class: 'place__text' }, text),
      ),
    );
  const soon = MILESTONES.filter(({ label }) => TO_COME.includes(label));
  const dialog = h(
    'dialog',
    { class: 'dialog dialog--places', attrs: { 'aria-labelledby': 'explore-title' } },
    h('h2', { id: 'explore-title' }, 'Où allons-nous ?'),
    h('ul', { class: 'places' }, card(home(game)), ...biomes.map((biome) => card(wild(game, biome)))),
    biomes.length === 0 && h('p', {}, 'Aucun lieu à explorer : les fichiers des biomes sont illisibles.'),
    soon.length > 0 && h('h3', { class: 'places__title' }, 'Bientôt dans le jeu'),
    soon.length > 0 && h('ul', { class: 'places__soon' }, ...soon.map(({ level, label }) => h('li', {}, h('strong', {}, label.split(' et ')[0]!), `niveau ${level}`))),
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Rester au ranch')),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
