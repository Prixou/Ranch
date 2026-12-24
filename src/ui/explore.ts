import { MILESTONES } from '../centre/reputation';
import type { Game } from '../game';
import { h } from './dom';

/** Lieux annoncés, qui n'existent pas encore dans cette version. */
const TO_COME = ['La plage', 'La montagne', 'La grotte et le Pokéathlon', 'La neige et les concours de beauté', 'Le volcan et les quêtes légendaires'];

/** Choix du biome où aller se promener. */
export function chooseOuting(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { biomes } = game.content;
  const met = (ids: readonly { id: string }[]): number => ids.filter(({ id }) => game.pokedex.hasMet(id)).length;
  const dialog = h(
    'dialog',
    { class: 'dialog', attrs: { 'aria-labelledby': 'explore-title' } },
    h('h2', { id: 'explore-title' }, 'Où allons-nous ?'),
    h(
      'ul',
      { class: 'biomes' },
      ...biomes.map((biome) =>
        h(
          'li',
          {},
          h(
            'button',
            { type: 'button', class: 'biome', disabled: !game.isOpen(biome), on: { click: () => (dialog.close(), game.explore(biome)) } },
            h('strong', {}, biome.name),
            h('span', {}, game.isOpen(biome) ? `${met(biome.species)} espèces accueillies sur ${biome.species.length}, ${biome.species.filter(({ id }) => game.pokedex.isFamiliar(id)).length} bien connues` : `Réputation de niveau ${biome.reputation}`),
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
