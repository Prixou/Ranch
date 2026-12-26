import { MILESTONES } from '../centre/reputation';
import type { BiomeDef } from '../core/types';
import type { Game } from '../game';
import { levelOf } from '../house/house';
import { MINIGAME_INFO } from '../minigames/minigame';
import { amount } from './coins';
import { h } from './dom';

/** Lieux annoncés, qui n'existent pas encore dans cette version. */
const TO_COME = ['La montagne', 'La grotte et le Pokéathlon', 'La neige et les concours de beauté', 'Le volcan et les quêtes légendaires'];

/** La maison : un lieu à part, que l'on ne voit pas du ranch. */
function home(game: Game, close: () => void): HTMLElement {
  const { house } = game.content.ranch;
  const { hasHouse } = game.centre;
  const text = hasHouse ? 'Vos meubles, votre PC, et quelques Pokémon du ranch' : game.isOpen(house) ? `À acheter ${amount(game.priceOf(house))} pièces, dans Adoptions` : `Réputation de niveau ${house.reputation}`;
  return h('li', {}, h('button', { type: 'button', class: 'biome', disabled: !hasHouse, on: { click: () => (close(), game.enterHouse()) } }, h('strong', {}, hasHouse ? levelOf(game.content, game.homeRecord.level).name : 'La maison'), h('span', {}, text)));
}

/** Choix du biome où aller se promener. */
export function chooseOuting(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { biomes } = game.content;
  const describe = (biome: BiomeDef): string => {
    const level = game.levelOf(biome);
    if (level === 0) return `Réputation de niveau ${biome.levels[0]!.reputation}`;
    if (biome.species.length === 0) return `${biome.attractions.filter((place) => place.level <= level).length} jeux ouverts sur ${biome.attractions.length}`;
    const around = biome.species.filter((kind) => kind.level <= level);
    return `${around.filter(({ id }) => game.pokedex.hasMet(id)).length} espèces accueillies sur ${around.length}, ${around.filter(({ id }) => game.pokedex.isFamiliar(id)).length} bien connues`;
  };
  const games = (biome: BiomeDef): string => game.attractions.filter((place) => place.biome === biome).map(({ attraction }) => MINIGAME_INFO[attraction.game].title.toLocaleLowerCase('fr')).join(', ');
  const dialog = h(
    'dialog',
    { class: 'dialog', attrs: { 'aria-labelledby': 'explore-title' } },
    h('h2', { id: 'explore-title' }, 'Où allons-nous ?'),
    h(
      'ul',
      { class: 'biomes' },
      home(game, () => dialog.close()),
      ...biomes.map((biome) =>
        h(
          'li',
          {},
          h(
            'button',
            { type: 'button', class: 'biome', disabled: game.levelOf(biome) === 0, on: { click: () => (dialog.close(), game.explore(biome)) } },
            h('strong', {}, `${biome.name}${biome.levels.length > 1 && game.levelOf(biome) > 0 ? ` · niveau ${game.levelOf(biome)}` : ''}`),
            h('span', {}, describe(biome)),
            games(biome) !== '' && biome.species.length > 0 && h('span', {}, `Attraction : ${games(biome)}`),
          ),
        ),
      ),
      biomes.length === 0 && h('li', {}, 'Aucun lieu à explorer : les fichiers des biomes sont illisibles.'),
      ...MILESTONES.filter(({ label }) => TO_COME.includes(label)).map(({ level, label }) => h('li', { class: 'biome is-locked' }, h('strong', {}, label.split(' et ')[0]!), h('span', {}, `Niveau ${level}, bientôt dans le jeu`))),
    ),
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Rester au ranch')),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
