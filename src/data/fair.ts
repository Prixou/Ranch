import { CAPSULES, FAIR_STATS, MEDALS, MINIGAMES, OLD_FRIEND_IDS, type FairDef, type ItemCatalog, type MinigameId } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';
import { suggestion } from './suggest';

export const FAIR_FILE = 'data/fair.json';

const PRICE = { min: 0, max: 1e6, integer: true };

/** Lit fair.json : la monnaie de la fête, ce qui en rapporte et ce qu'elle achète. */
export function readFair(json: unknown, diagnostics: Diagnostics): FairDef {
  const root = new Reader(json, FAIR_FILE, diagnostics);
  const money = root.child('money');
  const gains = root.child('medals');
  const machines = root.child('machines');
  const feats = root.child('feats');
  const claw = root.child('claw');
  const capsules = root.child('capsules');
  const pusher = root.child('pusher');
  const perGame = <Value>(reader: Reader, read: (id: MinigameId) => Value): Partial<Record<MinigameId, Value>> => Object.fromEntries(MINIGAMES.filter((id) => reader.has(id)).map((id) => [id, read(id)]));
  const gain = (key: 'none' | (typeof MEDALS)[number], fallback: number): number => gains.number(key, fallback, PRICE);
  const def: FairDef = {
    money: { one: money.text('one', 'festidollar'), many: money.text('many', 'festidollars') },
    medals: { none: gain('none', 1), bronze: gain('bronze', 2), silver: gain('silver', 5), gold: gain('gold', 10) },
    entry: root.number('entry', 30, PRICE),
    machines: perGame(machines, (id) => {
      const machine = machines.child(id);
      const name = machine.text('name', 'ticket');
      return { name, many: machine.text('many', `${name}s`), label: machine.text('label', name), price: machine.number('price', 10, PRICE) };
    }),
    feats: perGame(feats, (id) => feats.children(id).map((feat) => ({ id: feat.text('id', ''), name: feat.text('name', ''), bonus: feat.number('bonus', 1, PRICE) }))),
    achievements: root.children('achievements').map((one) => ({
      id: one.text('id', ''),
      name: one.text('name', ''),
      text: one.text('text', ''),
      game: one.has('game') ? one.choice('game', MINIGAMES, 'hoops') : null,
      mark: one.optionalText('mark'),
      stat: one.choice('stat', FAIR_STATS, 'plays'),
      count: one.number('count', 1, PRICE),
      reward: one.number('reward', 50, PRICE),
    })),
    shop: root.children('shop').map((one) => ({ item: one.text('item', ''), price: one.number('price', 10, PRICE), after: one.has('after') ? one.choice('after', OLD_FRIEND_IDS, 'marill') : null })),
    aisles: root.children('aisles').map((aisle) => ({
      id: aisle.text('id', ''),
      name: aisle.text('name', ''),
      icon: aisle.text('icon', ''),
      shelves: aisle.children('shelves').map((shelf) => ({ name: shelf.text('name', ''), note: shelf.text('note', ''), items: shelf.texts('items'), isTickets: shelf.flag('tickets', false) })),
    })),
    claw: {
      items: claw.number('items', 10, { min: 1, max: 14, integer: true }),
      tries: claw.number('tries', 3, { min: 1, max: 9, integer: true }),
      prizes: claw.number('prizes', 3, { min: 1, max: 9, integer: true }),
      plush: claw.number('plush', 0.35, { min: 0, max: 1 }),
      golden: claw.number('golden', 0.04, { min: 0, max: 1 }),
    },
    capsules: { exclusive: capsules.texts('exclusive'), small: capsules.texts('small'), golden: capsules.texts('golden'), series: capsules.texts('series') },
    pusher: {
      pods: [pusher.number('blue', 5, PRICE), pusher.number('red', 10, PRICE), pusher.number('golden', 25, PRICE)],
      ticket: pusher.number('ticket', 0.14, { min: 0, max: 1 }),
      bucket: pusher.number('bucket', 50, { min: 1, max: 999, integer: true }),
    },
    refund: root.number('refund', 5, PRICE),
  };
  root.reportUnknownKeys();
  return def;
}

/** Signale les objets de la boutique ou des capsules absents de items.json. */
export function checkFair({ shop, aisles, capsules }: FairDef, { decorations }: ItemCatalog, diagnostics: Diagnostics): void {
  for (const id of [...shop.map(({ item }) => item), ...CAPSULES.flatMap((kind) => capsules[kind])]) if (!decorations.has(id)) diagnostics.warn(FAIR_FILE, `aucune décoration « ${id} » dans items.json${suggestion(id, decorations.keys())}`);
  const shown = new Set(aisles.flatMap(({ shelves }) => shelves.flatMap(({ items }) => items)));
  for (const { item } of shop) if (!shown.has(item)) diagnostics.warn(FAIR_FILE, `« ${item} » est en vente mais n'est sur aucune étagère`);
  for (const id of shown) if (!shop.some(({ item }) => item === id)) diagnostics.warn(FAIR_FILE, `« ${id} » est sur une étagère mais n'a pas de prix`);
}
