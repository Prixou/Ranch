import type { DecorDef } from '../core/types';
import { pick } from '../core/math';
import type { Game } from '../game';
import { NOTES } from '../secrets/carnet';
import { FOLK } from '../secrets/folk';
import { friendPortrait } from './centre/family';
import { amount, coins } from './coins';
import { h } from './dom';
import { decorIcon, sheetIcon } from './images';
import { nameOn, pictureOf } from './notebook';

/** Ce qu'il vend une seule fois par jour, et ce que ses rumeurs coûtent. */
export const BOUGHT = 'bought';
const [SNACK, RUMOUR] = [{ key: 'snack', price: 40, joy: 2 }, { price: 10 }] as const;
/** Une trouvaille se paie en pièces : tant par festidollar qu'elle vaut à la boutique de la fête, qui n'est pas près d'être vidée. */
const RATE = 12;
const FINDS = { from: 12, to: 60 } as const;
/** Il nous fait un prix, une fois sa vieille dette payée. */
const DISCOUNT = 0.8;
const ITEM_SIZE = 64;

/** Un nombre qui ne change pas de la journée, propre à chaque objet. */
const draw = (id: string, day: number): number => {
  let value = day * 7919;
  for (const letter of id) value = (value * 31 + letter.charCodeAt(0)) % 1_000_003;
  return value;
};

/** La trouvaille du jour : un objet de la boutique que l'on n'a pas encore. */
export function findOfTheDay(game: Game): { def: DecorDef; price: number } | null {
  const { fair, centre, content, world, carnet } = game;
  if (!game.has('decor')) return null;
  const goods = fair.def.shop.flatMap(({ item, price, after }) => {
    const def = content.items.decorations.get(item);
    const isPaper = def?.mount === 'wallpaper' || def?.mount === 'floor';
    return def && after === null && !isPaper && price >= FINDS.from && price <= FINDS.to && !fair.has(item) && (def.room !== 'house' || centre.hasHouse) ? [{ def, price }] : [];
  });
  const { day } = world.clock;
  const find = goods.sort((a, b) => draw(a.def.id, day) - draw(b.def.id, day))[0];
  const rate = RATE * (carnet.has('merchant.debt') ? DISCOUNT : 1);
  return find ? { def: find.def, price: Math.round((find.price * rate) / 5) * 5 } : null;
}

/** L'étal du marchand : une trouvaille par jour, un goûter pour tout le ranch, et une rumeur ou deux. */
export function openStall(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { carnet, centre } = game;
  const merchant = FOLK.find(({ id }) => id === 'merchant')!;
  const dialog = h('dialog', { class: 'dialog fair counter stall', attrs: { 'aria-label': 'L’étal du marchand' } });
  const body = h('div', { class: 'fair__body' });
  let rumour: string | null = null;
  const isGood = carnet.has('merchant.debt');
  const priced = (price: number): number => (game.settings.sandbox ? 0 : isGood ? Math.round(price * DISCOUNT) : price);
  const pay = (price: number): boolean => {
    if (centre.spend(price)) return true;
    game.toast(`Il vous manque ${amount(price - centre.money)} pièces.`);
    return false;
  };
  const ware = (key: string, icon: HTMLElement, name: string, about: string, price: number, soldLabel: string | null, buy: () => void): HTMLElement =>
    h(
      'button',
      {
        type: 'button',
        class: `ware stall__ware${price > centre.money ? ' is-short' : ''}`,
        disabled: soldLabel !== null,
        attrs: { 'data-key': key, 'aria-label': `${name}, ${soldLabel ?? `${amount(price)} pièces`}` },
        on: {
          click: () => {
            if (!pay(price)) return;
            game.audio.play('pickup', { pitch: 1.3 });
            buy();
            game.save();
            render();
          },
        },
      },
      icon,
      h('span', { class: 'stall__words' }, h('span', { class: 'ware__name' }, name), h('span', { class: 'play__small' }, about)),
      soldLabel !== null ? h('span', { class: 'ware__owned' }, soldLabel) : coins(game, price),
    );
  const render = (): void => {
    const find = carnet.isDone(BOUGHT) ? null : findOfTheDay(game);
    const basket = game.content.items.decorations.get('picnic_basket');
    const paper = game.content.items.decorations.get('envelope');
    const [snack, tale] = [priced(SNACK.price), priced(RUMOUR.price)];
    const leads = carnet.leads(merchant);
    const about = rumour !== null ? NOTES.get(rumour) : undefined;
    body.replaceChildren(
      h('div', { class: 'play__head' }, friendPortrait(game, 'merchant', 'faces'), h('div', {}, h('h2', {}, `L’étal ${carnet.isComplete(merchant) ? `de ${nameOn(game, merchant)}` : 'du marchand'}`), h('p', { class: 'fair__purse' }, 'En poche : ', coins(game, centre.money)))),
      h(
        'div',
        { class: 'stall__wares fair__list' },
        game.has('decor') &&
          (find
            ? ware('find', decorIcon(game, find.def, ITEM_SIZE), find.def.name, find.def.room === 'house' ? 'La trouvaille du jour, pour la maison. Demain, il en aura une autre.' : 'La trouvaille du jour. Demain, il en aura une autre.', game.settings.sandbox ? 0 : find.price, null, () => {
                game.fair.win(find.def.id);
                carnet.tick(BOUGHT);
                game.toast(`${find.def.name} vous attend dans « Décorer ».`);
              })
            : h('p', { class: 'stall__empty' }, carnet.isDone(BOUGHT) ? 'La trouvaille du jour est chez vous. Demain, il en aura une autre.' : 'Vous avez déjà tout ce qu’il a trouvé.')),
        basket &&
          ware('snack', decorIcon(game, basket, ITEM_SIZE), 'Un goûter pour tout le ranch', 'Tout le monde en sera un peu plus heureux.', snack, carnet.isDone(SNACK.key) ? 'Servi aujourd’hui' : null, () => {
            carnet.tick(SNACK.key);
            // Avant l'outil Décorer, c'est la seule chose qu'il vend.
            if (!game.has('decor')) carnet.tick(BOUGHT);
            game.cheer(SNACK.joy);
            for (const actor of game.world.actors) game.world.emote(actor, 'heart', 2);
          }),
        paper &&
          ware('rumour', sheetIcon(game.sprites.item(paper), ITEM_SIZE), 'Une rumeur', leads.length > 0 ? 'Il a entendu quelque chose, et le dit tout bas.' : 'Il n’a plus rien à raconter : vous en savez plus que lui.', tale, leads.length > 0 ? null : 'Plus rien', () => {
            const lead = pick(leads);
            if (!lead) return;
            carnet.hear(lead.id);
            rumour = lead.id;
          }),
        about && h('div', { class: 'stall__rumour' }, pictureOf(game, about.chapter), h('div', {}, h('strong', {}, nameOn(game, about.chapter)), h('p', {}, about.note.clue), h('p', { class: 'play__small' }, 'C’est noté dans votre carnet.'))),
      ),
      h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Fermer')),
    );
    if (rumour !== null) body.querySelector('.stall__rumour')?.scrollIntoView({ block: 'nearest' });
  };
  const off = game.events.on('spritesReady', render);
  dialog.addEventListener('close', () => {
    off();
    dialog.remove();
  });
  dialog.append(body);
  document.body.append(dialog);
  render();
  dialog.showModal();
}
