import type { Game } from '../game';
import { h } from './dom';

/** Souvenirs du ranch familial et de l'arrivée de la mascotte : un de plus à chaque niveau du centre. */
const MEMORIES: readonly { title: string; tell: (name: string) => string }[] = [
  { title: 'Le ranch de famille', tell: () => 'Ce ranch est dans la famille depuis toujours. La grange a vieilli, les prés se sont vidés, et c’est à vous de le faire revivre.' },
  { title: 'Un éternuement', tell: () => 'Vous reveniez de la forêt, un panier de légumes au bras. Derrière un arbre, quelqu’un a éternué. Tout petit, tout doré.' },
  { title: 'La baie trop haute', tell: (name) => `${name} voulait une baie, tout en haut d’une branche. Il a grimpé, glissé, et il est retombé sur la tête. Vous l’avez cueillie pour lui.` },
  { title: 'Collé à votre jambe', tell: (name) => `Tout content, ${name} s’est blotti contre votre jambe. Une caresse, puis vous avez repris le chemin du ranch. Des petits pas vous suivaient.` },
  { title: 'Sur votre épaule', tell: (name) => `Un genou à terre, vous lui avez tendu les mains, et ${name} a grimpé sur votre épaule. Il n’en est jamais vraiment descendu. Le ranch avait retrouvé une famille.` },
];

/** Souvenir débloqué en atteignant ce niveau, s'il y en a un. */
export const hasMemoryAt = (level: number): boolean => level <= MEMORIES.length;

export function showMemories(game: Game, name: string): void {
  const { level } = game.centre;
  const dialog = h(
    'dialog',
    { class: 'dialog', attrs: { 'aria-labelledby': 'memories-title' } },
    h('h2', { id: 'memories-title' }, 'Souvenirs'),
    h(
      'ol',
      { class: 'steps memories' },
      ...MEMORIES.map(({ title, tell }, i) =>
        i < level ? h('li', {}, h('strong', {}, title), h('span', {}, tell(name))) : h('li', { class: 'is-locked' }, h('strong', {}, '…'), h('span', {}, `Au niveau ${i + 1} du centre`)),
      ),
    ),
    h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button button--primary' }, 'Fermer')),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
