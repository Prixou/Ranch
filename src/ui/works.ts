import type { Game } from '../game';
import { confirmDialog } from './dialogs';
import { h } from './dom';
import { sheetPicture } from './images';

/** Ce que l'on fera à chaque étape des travaux, et ce que l'on trouve là pour le moment. */
const PLANS: readonly (readonly [item: string, text: string])[] = [
  ['inn_old', 'Vos animaux sont assez nombreux pour vous aider : on rouvre la porte, et on redresse la boîte aux lettres.'],
  ['inn_started', 'Il est temps de refaire le toit : l’auberge pourra accueillir ses premiers clients.'],
  ['inn_almost', 'Encore un grand coup de peinture, et l’auberge sera prête.'],
  ['tree_fallen', 'L’enfant d’à côté et une famille viennent vous aider : on dégage la route, on répare son pont, puis la clôture et le portail.'],
  ['gate_old', 'L’enfant d’à côté et une famille viennent vous aider : on répare la clôture et le portail.'],
  ['lantern_old', 'Le facteur s’y met aussi : on dégage le chemin, on rallume les lanternes, puis on remet le hameau d’à côté à neuf.'],
  ['hamlet_tower_old', 'Deux familles viennent vous aider : on remet le hameau d’à côté à neuf.'],
  ['dock_old', 'Vos familles viennent vous aider : on nettoie la mare, on refait le ponton, puis on remet le jardin en fleurs. Ce sera le dernier chantier !'],
  ['planter_old', 'Vos familles viennent vous aider : on remet le jardin en fleurs. Ce sera le dernier chantier !'],
];
/** Un petit objet se montre deux fois plus grand. */
const SMALL = 110;

/** Un chantier est possible : rien ne commence sans l'accord du joueur. */
export async function offerWorks(game: Game): Promise<void> {
  const [item, text] = PLANS[game.worksDone]!;
  const def = game.content.items.decorations.get(item);
  const sheet = def && game.sprites.item(def);
  const isSmall = sheet && Math.max(sheet.frameRect(0, 'down').width, sheet.frameRect(0, 'down').height) <= SMALL;
  const agreed = await confirmDialog({
    title: 'Commencer les travaux ?',
    details: [sheet && h('div', { class: 'site' }, sheetPicture(sheet, isSmall ? 2 : 1)), h('p', {}, text), h('p', { class: 'site__note' }, 'Cela ne coûte rien, et rien ne presse : l’auberge vous attendra.')],
    confirmLabel: 'Commencer',
    cancelLabel: 'Plus tard',
  });
  if (agreed) game.agreeToWorks();
}
