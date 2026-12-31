import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { pick } from '../core/math';
import type { AchievementDef, CapsuleKind, DecorDef, FairDef, FairRecord, FeatDef, GameContent, MachineDef, Medal, MinigameId, PusherRecord, WareDef } from '../core/types';
import type { Outcome } from '../minigames/minigame';

/** Ce qu'une machine vient de donner. */
export interface Prize {
  item: DecorDef;
  /** Déjà possédé : on reçoit ces festidollars à la place. */
  refund: number;
}

export interface Takings {
  /** Festidollars de la médaille, puis chaque exploit réussi. */
  medal: number;
  /** Au stand du jour, la médaille est payée deux fois. */
  isDouble: boolean;
  /** Ce que contenaient les capsules de la machine à pièces. */
  purse: number;
  feats: FeatDef[];
  prizes: Prize[];
  /** Grands succès qui viennent d'être atteints. */
  reached: AchievementDef[];
}

interface Links {
  content: () => GameContent;
  medals: () => Partial<Record<MinigameId, Medal>>;
  /** Range un objet gagné ou acheté parmi les décorations à poser. */
  store: (id: string) => void;
  isFree: () => boolean;
}

/** La bourse de la fête foraine : les festidollars, les tickets, les exploits, les grands succès et la boutique. */
export class Fair {
  money = 0;
  private plays = 0;
  private tokens: FairRecord['tokens'] = {};
  private marks: FairRecord['marks'] = {};
  private claimed = new Set<string>();
  private owned = new Set<string>();
  /** La machine à pièces, telle qu'on l'a laissée. */
  pusher: PusherRecord | null = null;

  constructor(
    private readonly links: Links,
    private readonly events: EventBus<GameEvents>,
  ) {}

  restore(saved: FairRecord | null): void {
    this.money = saved?.money ?? 0;
    this.plays = saved?.plays ?? 0;
    this.tokens = { ...saved?.tokens };
    this.marks = { ...saved?.marks };
    this.claimed = new Set(saved?.claimed);
    this.owned = new Set(saved?.owned);
    this.pusher = saved?.pusher ?? null;
  }

  snapshot(): FairRecord {
    const { money, plays, tokens, marks, claimed, owned, pusher } = this;
    return { money, plays, tokens, marks, claimed: [...claimed], owned: [...owned], pusher };
  }

  get def(): FairDef {
    return this.links.content().fair;
  }

  /** Une somme, avec le nom de la monnaie. */
  sum(value: number): string {
    const { one, many } = this.def.money;
    return `${value.toLocaleString('fr-FR')} ${value > 1 ? many : one}`;
  }

  earn(value: number): void {
    this.money += value;
    this.changed();
  }

  /** Renvoie `false` sans rien dépenser s'il en manque. */
  private spend(price: number): boolean {
    if (this.money < price) return false;
    this.money -= price;
    return true;
  }

  priceOf(price: number): number {
    return this.links.isFree() ? 0 : price;
  }

  // ── Tickets et seaux ───────────────────────────────────────────────────────

  machineOf(game: MinigameId): MachineDef | undefined {
    return this.def.machines[game];
  }

  /** Parties payées d'avance. */
  tokensOf(game: MinigameId): number {
    return this.tokens[game] ?? 0;
  }

  /** Tout ce que l'on a à jouer à la machine à pièces : le gobelet, et chaque seau acheté. */
  leftIn(game: MinigameId): number {
    return game === 'pusher' ? (this.pusher?.cup ?? 0) + this.tokensOf(game) * this.def.pusher.bucket : 0;
  }

  buyToken(game: MinigameId): boolean {
    const machine = this.machineOf(game);
    if (!machine || !this.spend(this.priceOf(machine.price))) return false;
    this.tokens[game] = this.tokensOf(game) + 1;
    this.changed();
    return true;
  }

  /** La partie commence : un ticket de moins, si ce jeu en demande. La machine à pièces, elle, prend tous les seaux d'un coup. */
  useToken(game: MinigameId): boolean {
    if (!this.machineOf(game)) return true;
    if (game === 'pusher') return this.pourBuckets();
    const left = this.tokensOf(game);
    if (left === 0) return false;
    this.tokens[game] = left - 1;
    this.changed();
    return true;
  }

  private pourBuckets(): boolean {
    const cup = this.leftIn('pusher');
    if (cup === 0) return false;
    this.pusher = { ...(this.pusher ?? { pieces: [], pot: 0, charge: 0, medals: [], won: [], purse: 0, poured: 0 }), cup };
    this.tokens.pusher = 0;
    this.changed();
    return true;
  }

  // ── Fin d'une partie ───────────────────────────────────────────────────────

  /** Compte ce que vaut une partie ; `null` pour un jeu d'ailleurs. */
  collect(game: MinigameId, { medal, feats: done = [], capsules = [], purse = 0, plush }: Outcome, times = 1): Takings | null {
    const list = this.def.feats[game] ?? [];
    if (list.length === 0 && !this.machineOf(game)) return null;
    const before = new Set(this.def.achievements.filter((one) => this.isReached(one)));
    this.plays++;
    for (const id of done) this.marks[`${game}.${id}`] = (this.marks[`${game}.${id}`] ?? 0) + 1;
    const feats = list.filter(({ id }) => done.includes(id));
    // Pas de médaille aux machines : seules les capsules de la machine à pièces contiennent de l'argent.
    const gain = this.machineOf(game) ? 0 : this.def.medals[medal ?? 'none'] * times;
    this.money += gain + purse + feats.reduce((sum, { bonus }) => sum + bonus, 0);
    const prizes = [...capsules.map((kind) => this.openCapsule(kind)), plush ? this.win(this.plushOf(plush)?.id ?? '') : null].filter((prize) => prize !== null);
    const reached = this.def.achievements.filter((one) => !before.has(one) && this.isReached(one));
    this.changed();
    return { medal: gain, isDouble: times > 1, purse, feats, prizes, reached };
  }

  /** Le plus souvent un objet que l'on n'a pas encore. */
  private openCapsule(kind: CapsuleKind): Prize | null {
    const capsules = this.def.capsules[kind];
    const fresh = capsules.filter((id) => !this.owned.has(id));
    const id = pick(fresh.length > 0 && Math.random() < 0.7 ? fresh : capsules);
    return id === undefined ? null : this.win(id);
  }

  /** Un objet gagné. On peut en poser plusieurs s'il se vend en boutique ; sinon, un double s'échange contre quelques festidollars. */
  win(id: string): Prize | null {
    const item = this.links.content().items.decorations.get(id);
    if (!item) return null;
    const refund = this.owned.has(id) && !this.def.shop.some((one) => one.item === id) ? this.def.refund : 0;
    if (refund > 0) this.money += refund;
    else this.keep(id);
    this.changed();
    return { item, refund };
  }

  /** La peluche de cette espèce, si elle existe. */
  private plushOf(speciesId: string): DecorDef | undefined {
    return this.plushes.find(({ plush }) => plush === speciesId);
  }

  private get plushes(): DecorDef[] {
    return [...this.links.content().items.decorations.values()].filter(({ plush }) => plush !== null);
  }

  /** Espèces dont la peluche manque encore. */
  get missingPlushes(): string[] {
    return this.plushes.filter(({ id }) => !this.owned.has(id)).map(({ plush }) => plush!);
  }

  has(id: string): boolean {
    return this.owned.has(id);
  }

  private keep(id: string): void {
    this.owned.add(id);
    this.links.store(id);
  }

  // ── Boutique ───────────────────────────────────────────────────────────────

  /** Papiers peints et sols servent autant qu'on veut, et un vieil objet de l'auberge est unique : inutile d'en racheter. */
  isSoldOut({ id, mount }: DecorDef): boolean {
    return this.owned.has(id) && (mount === 'wallpaper' || mount === 'floor' || this.def.shop.some(({ item, after }) => item === id && after !== null));
  }

  buy({ item, price }: Pick<WareDef, 'item' | 'price'>): boolean {
    const def = this.links.content().items.decorations.get(item);
    if (!def || this.isSoldOut(def) || !this.spend(this.priceOf(price))) return false;
    this.keep(item);
    this.changed();
    return true;
  }

  // ── Grands succès ──────────────────────────────────────────────────────────

  /** Où l'on en est, et ce qu'il faut. */
  progress({ mark, stat, count }: AchievementDef): { done: number; total: number } {
    if (mark !== null) return { done: Math.min(1, this.marks[mark] ?? 0), total: 1 };
    const { shop, capsules, feats } = this.def;
    const ownedAmong = (ids: readonly string[]): number => ids.filter((id) => this.owned.has(id)).length;
    const games = Object.keys(feats) as MinigameId[];
    const contests = games.filter((game) => !this.machineOf(game));
    const medals = this.links.medals();
    const [done, total] = {
      plays: [this.plays, count],
      golds: [contests.filter((game) => medals[game] === 'gold').length, contests.length],
      feats: [games.flatMap((game) => feats[game]!.filter(({ id }) => this.marks[`${game}.${id}`])).length, games.flatMap((game) => feats[game]!).length],
      plushes: [ownedAmong(this.plushes.map(({ id }) => id)), this.plushes.length],
      capsules: [ownedAmong(capsules.exclusive), capsules.exclusive.length],
      series: [ownedAmong(capsules.series), capsules.series.length],
      bought: [ownedAmong(shop.map(({ item }) => item)), count],
    }[stat] as [number, number];
    return { done: Math.min(done, total), total };
  }

  isReached(one: AchievementDef): boolean {
    const { done, total } = this.progress(one);
    return done >= total;
  }

  isClaimed({ id }: AchievementDef): boolean {
    return this.claimed.has(id);
  }

  /** Récompenses qui attendent dans la liste des succès. */
  get waiting(): number {
    return this.def.achievements.filter((one) => this.isReached(one) && !this.isClaimed(one)).length;
  }

  claim(one: AchievementDef): boolean {
    if (this.isClaimed(one) || !this.isReached(one)) return false;
    this.claimed.add(one.id);
    this.earn(one.reward);
    return true;
  }

  private changed(): void {
    this.events.emit('fairChanged', undefined);
  }
}
