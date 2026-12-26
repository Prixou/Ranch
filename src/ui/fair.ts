import { plural } from '../core/text';
import type { AchievementDef, DecorDef, MinigameId } from '../core/types';
import type { Prize } from '../centre/fair';
import type { Game } from '../game';
import { button, h } from './dom';
import { imageIcon, sheetIcon, speciesPortrait } from './images';

const ITEM_SIZE = 64;

/** Une somme en festidollars, précédée d'un billet. */
export function bills(game: Game, value: number, prefix = ''): HTMLElement {
  return h('span', { class: 'berries bills', attrs: { role: 'img', 'aria-label': game.fair.sum(value) } }, imageIcon(game.sprites.icon('bill'), 16), h('span', {}, prefix + value.toLocaleString('fr-FR')));
}

/** Ce que l'on a en poche, tenu à jour tant que la fenêtre est ouverte. */
function purse(game: Game): HTMLElement {
  return h('p', { class: 'fair__purse' }, 'En poche : ', bills(game, game.fair.money), ` ${game.fair.money > 1 ? game.fair.def.money.many : game.fair.def.money.one}`);
}

/** Fenêtre qui se redessine à chaque changement de la bourse. */
function fairDialog(game: Game, title: string, className: string, content: (dialog: HTMLDialogElement) => HTMLElement[]): void {
  if (document.querySelector('dialog[open]')) return;
  const dialog: HTMLDialogElement = h('dialog', { class: `dialog fair ${className}`, attrs: { 'aria-label': title } });
  const body = h('div', { class: 'fair__body' });
  const render = (): void => {
    const list = body.querySelector('.fair__list');
    const scroll = list?.scrollTop ?? 0;
    const focused = body.contains(document.activeElement) ? document.activeElement?.getAttribute('data-key') : null;
    body.replaceChildren(...content(dialog));
    body.querySelector('.fair__list')!.scrollTop = scroll;
    if (focused) body.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus();
  };
  const stop = [game.events.on('fairChanged', render), game.events.on('spritesReady', render)];
  dialog.addEventListener('redraw', render);
  dialog.addEventListener('close', () => {
    for (const off of stop) off();
    dialog.remove();
  });
  dialog.append(body, h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Fermer')));
  document.body.append(dialog);
  render();
  dialog.showModal();
}

// ── Boutique ─────────────────────────────────────────────────────────────────

type Shelf = 'tickets' | 'pretty' | 'useful' | 'house' | 'walls';
const SHELVES: Record<Shelf, { label: string; note: string }> = {
  pretty: { label: 'Jardin', note: 'Pour le plaisir des yeux, à poser au ranch avec l’outil Décorer.' },
  useful: { label: 'Pour eux', note: 'Vos Pokémon s’en servent, et en ressortent un peu plus heureux.' },
  house: { label: 'Maison', note: 'Pour l’intérieur de votre maison.' },
  walls: { label: 'Murs et sols', note: 'À choisir dans votre maison, autant de fois que vous voulez.' },
  tickets: { label: 'Tickets', note: 'Pour les deux machines du fond de la fête.' },
};

/** Ce qu'ils font des plantes ne suffit pas à en faire du mobilier. */
const PLANTS: ReadonlySet<string> = new Set(['sniff', 'hide', 'shelter']);
const shelfOf = ({ room, mount, use }: DecorDef): Shelf => (mount === 'wallpaper' || mount === 'floor' ? 'walls' : room === 'house' ? 'house' : !use || PLANTS.has(use.action) ? 'pretty' : 'useful');

let shelf: Shelf = 'pretty';

export function openShop(game: Game): void {
  const { fair } = game;
  const { decorations } = game.content.items;
  const keeper = game.content.species.get(game.outing?.biome.shop?.host ?? '');
  const goods = fair.def.shop.flatMap(({ item, price }) => {
    const def = decorations.get(item);
    return def ? [{ item, price, def }] : [];
  });
  const machines = (Object.keys(fair.def.machines) as MinigameId[]).filter((id) => game.attractions.some(({ attraction }) => attraction.game === id));
  const shelves = (Object.keys(SHELVES) as Shelf[]).filter((id) => (id === 'tickets' ? machines.length > 0 : goods.some(({ def }) => shelfOf(def) === id)));
  if (!shelves.includes(shelf)) shelf = shelves[0]!;
  const ware = (key: string, name: string, icon: HTMLElement, price: number, owned: string, isSold: boolean, buy: () => boolean): HTMLElement => {
    const cost = fair.priceOf(price);
    const card = h(
      'button',
      {
        type: 'button',
        class: `ware${cost > fair.money ? ' is-short' : ''}`,
        disabled: isSold,
        attrs: { 'data-key': key, 'aria-label': `${name}, ${isSold ? 'déjà à vous' : fair.sum(cost)}${owned && `, ${owned}`}` },
        on: {
          click: () => {
            if (!buy()) return void game.toast(`Il vous manque ${fair.sum(cost - fair.money)} : les jeux de la fête en rapportent.`);
            game.audio.play('pickup', { pitch: 1.3 });
            game.save();
          },
        },
      },
      icon,
      h('span', { class: 'ware__name' }, name),
      isSold ? h('span', { class: 'ware__owned' }, 'À vous') : bills(game, cost),
      !isSold && owned && h('span', { class: 'ware__owned' }, owned),
    );
    return card;
  };
  fairDialog(game, 'La boutique', 'shop', (dialog) => [
    h('div', { class: 'play__head' }, keeper && speciesPortrait(game, keeper, false, 64), h('div', {}, h('h2', {}, 'La boutique'), purse(game))),
    h('div', { class: 'choices', attrs: { role: 'group', 'aria-label': 'Rayons' } }, ...shelves.map((id) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(id === shelf), 'data-key': `rayon-${id}` }, on: { click: () => { shelf = id; dialog.dispatchEvent(new Event('redraw')); } } }, SHELVES[id].label))),
    h('p', { class: 'play__small' }, SHELVES[shelf].note + ((shelf === 'house' || shelf === 'walls') && !game.centre.hasHouse ? ' Achetez d’abord la maison ; ce que vous prenez ici vous y attendra.' : '')),
    h('div', { class: 'wares fair__list' }, ...(shelf === 'tickets'
      ? machines.map((id) => {
          const machine = fair.machineOf(id)!;
          return ware(id, machine.label, speciesPortrait(game, game.content.species.get(game.attractions.find(({ attraction }) => attraction.game === id)!.attraction.host)!, false, ITEM_SIZE), machine.price, plural(fair.tokensOf(id), 'd’avance', 'd’avance'), false, () => fair.buyToken(id));
        })
      : goods.filter(({ def }) => shelfOf(def) === shelf).map(({ item, price, def }) => {
          const stock = game.world.garden.stockOf(item);
          return ware(item, def.name, sheetIcon(game.sprites.item(def), ITEM_SIZE), price, stock > 0 ? `${stock} à poser` : '', fair.isSoldOut(def), () => fair.buy({ item, price }));
        }))),
  ]);
}

// ── Grands succès ────────────────────────────────────────────────────────────

export function openAchievements(game: Game): void {
  const { fair } = game;
  const row = (one: AchievementDef): HTMLElement => {
    const { done, total } = fair.progress(one);
    const isClaimed = fair.isClaimed(one);
    const isReady = done >= total && !isClaimed;
    const claim = button('Récupérer', () => {
      if (!fair.claim(one)) return;
      game.audio.play('evolve', { volume: 0.7 });
      game.save();
    }, 'button button--primary button--small');
    claim.prepend(bills(game, one.reward));
    claim.dataset.key = one.id;
    return h(
      'li',
      { class: `feat${isReady ? ' is-ready' : isClaimed ? ' is-claimed' : ''}` },
      h('span', { class: 'feat__star', attrs: { 'aria-hidden': 'true' } }, done >= total ? '★' : '☆'),
      h('div', {}, h('strong', {}, one.name), h('p', { class: 'play__small' }, one.text), total > 1 && !isClaimed && h('p', { class: 'play__small' }, `${done} sur ${total}`)),
      isClaimed ? h('span', { class: 'ware__owned' }, 'Récupéré') : isReady ? claim : bills(game, one.reward),
    );
  };
  const rank = (one: AchievementDef): number => (fair.isClaimed(one) ? 2 : fair.isReached(one) ? 0 : 1);
  fairDialog(game, 'Les grands succès', 'feats', () => [
    h('div', {}, h('h2', {}, 'Les grands succès'), purse(game)),
    h('p', { class: 'play__small' }, 'Très difficiles, et récompensés une seule fois. Les petits exploits, eux, rapportent un bonus à chaque partie.'),
    h('ul', { class: 'fair__list feats__list' }, ...[...fair.def.achievements].sort((a, b) => rank(a) - rank(b)).map(row)),
  ]);
}

// ── Cartes des stands ────────────────────────────────────────────────────────

/** Les exploits d'un stand et leur bonus, avec ceux que l'on a déjà réussis. */
export function featList(game: Game, id: MinigameId): HTMLElement | null {
  const feats = game.fair.def.feats[id];
  if (!feats) return null;
  return h('div', { class: 'exploits' }, h('p', { class: 'play__small' }, h('strong', {}, 'Exploits'), ', à chaque partie :'), h('ul', {}, ...feats.map(({ name, bonus }) => h('li', {}, h('span', {}, `★ ${name}`), bills(game, bonus, '+')))));
}

/** Un objet gagné, ou ce qu'il vaut si on l'avait déjà. */
export function prizeCard(game: Game, { item, refund }: Prize): HTMLElement {
  return h('div', { class: 'prize' }, sheetIcon(game.sprites.item(item), ITEM_SIZE), h('div', {}, h('strong', {}, item.name), refund > 0 ? h('p', { class: 'play__small' }, 'Déjà à vous, échangée contre ', bills(game, refund, '+')) : h('p', { class: 'play__small' }, 'À vous ! À poser avec l’outil Décorer.')));
}

