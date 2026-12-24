import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { createUid, pick } from '../core/math';
import { MEDALS, type CentreRecord, type ConfidedRecord, type CreatureRecord, type Gauge, type LetterRecord, type Medal, type MinigameId, type Rarity, type RequestRecord, type SpeciesDef, type WildGroup } from '../core/types';
import { composeRequest, drawDonation, easeRequest, matchOf, maxStarsOf, reputationFor } from './families';
import { letterToWrite, nextLetterAt, postmanReturnsAt, writeLetter } from './letters';
import { levelOf } from './reputation';

/** Demandes affichées en même temps sur le tableau. */
const BOARD_SIZE = 3;
/** Au-delà, les lettres les plus anciennes déjà lues laissent leur place. */
const MAX_LETTERS = 80;
/** Pièces offertes avec une médaille d'or, selon la difficulté. */
const GOLD_REWARD = 15;
const LETTER_CHECK = 5;

export interface Adoption {
  request: RequestRecord;
  stars: number;
  donation: number;
  reputation: number;
  /** Niveau atteint grâce à elle, s'il change. */
  newLevel: number | null;
}

/** L'auberge, puis le centre d'adoption : l'argent, la réputation, les familles qui attendent et celles qui écrivent. */
export class Centre {
  money = 0;
  /** Avant la maison, on tient une auberge : ni réputation, ni courrier. */
  hasHouse = false;
  reputation = 0;
  requests: RequestRecord[] = [];
  album: ConfidedRecord[] = [];
  letters: LetterRecord[] = [];
  medals: Partial<Record<MinigameId, Medal>> = {};
  biomes: Record<string, WildGroup> = {};
  /** Saison en cours, que l’on verra sur les photos reçues. */
  season: string | null = null;
  private letterCheck = LETTER_CHECK;

  constructor(private readonly events: EventBus<GameEvents>) {}

  restore(saved: CentreRecord | null): void {
    const { money = 0, hasHouse = false, reputation = 0, requests = [], album = [], letters = [], medals = {}, biomes = {} } = saved ?? {};
    Object.assign(this, structuredClone({ money, hasHouse, reputation, requests, album, letters, medals, biomes }));
  }

  snapshot(): CentreRecord {
    const { money, hasHouse, reputation, requests, album, letters, medals, biomes } = this;
    return { money, hasHouse, reputation, requests, album, letters, medals, biomes };
  }

  get level(): number {
    return levelOf(this.reputation);
  }

  get unread(): number {
    return this.letters.filter(({ isRead }) => !isRead).length;
  }

  // ── Tableau ────────────────────────────────────────────────────────────────

  /** Complète le tableau avec des envies que le joueur peut satisfaire : `drawSpecies` tire une espèce accessible, `gauges` sont celles que l'on peut remplir. */
  fillBoard(drawSpecies: () => SpeciesDef | undefined, gauges: readonly Gauge[]): void {
    for (let attempt = 0; this.requests.length < BOARD_SIZE && attempt < 40; attempt++) {
      const species = drawSpecies();
      if (!species) break;
      const request = composeRequest(species, this.level, this.requests, gauges);
      // Trois familles, trois envies différentes : on ne se résigne à un doublon qu'après beaucoup d'essais.
      if (attempt < 30 && this.requests.some(({ wish }) => wish.value === request.wish.value)) continue;
      this.requests.push(request);
    }
    this.changed();
  }

  /** Ramène les demandes d'une partie enregistrée à ce que l'on peut satisfaire. */
  easeRequests(gauges: readonly Gauge[]): void {
    for (const request of this.requests) easeRequest(request, gauges);
  }

  dismiss(id: string): void {
    this.requests = this.requests.filter((request) => request.id !== id);
  }

  /** Confie un Pokémon ; `null` si la famille n'y retrouve rien de ce qu'elle cherchait. */
  confide(request: RequestRecord, record: CreatureRecord, species: SpeciesDef, rarity: Rarity): Adoption | null {
    const { stars } = matchOf(request, record, species);
    if (stars === 0 || !this.requests.includes(request)) return null;
    const donation = drawDonation(request.wealth, stars, rarity, record.variant);
    const reputation = this.hasHouse ? reputationFor(request.wealth, stars, rarity) : 0;
    const { level } = this;
    this.money += donation;
    this.reputation += reputation;
    const now = Date.now();
    this.album.push({
      uid: record.uid,
      speciesId: record.speciesId,
      nickname: record.nickname,
      variant: record.variant,
      character: record.character,
      family: request.family,
      look: request.look,
      wealth: request.wealth,
      stars,
      maxStars: maxStarsOf(request),
      donation,
      confidedAt: now,
      letters: 0,
      nextLetterAt: nextLetterAt(0, now),
    });
    this.dismiss(request.id);
    return { request, stars, donation, reputation, newLevel: this.level > level ? this.level : null };
  }

  // ── Argent et médailles ────────────────────────────────────────────────────

  /** Renvoie `false` sans rien dépenser s'il manque de l'argent. */
  spend(price: number): boolean {
    if (this.money < price) return false;
    this.money -= price;
    this.changed();
    return true;
  }

  /** Note une médaille ; l'or rapporte quelques pièces, renvoyées. */
  award(game: MinigameId, medal: Medal, difficulty: number): number {
    const best = this.medals[game];
    if (!best || MEDALS.indexOf(medal) > MEDALS.indexOf(best)) this.medals[game] = medal;
    const reward = medal === 'gold' ? GOLD_REWARD + (difficulty - 1) * 10 : 0;
    this.money += reward;
    this.changed();
    return reward;
  }

  // ── Lettres ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.letterCheck -= dt;
    if (this.letterCheck > 0) return;
    this.letterCheck = LETTER_CHECK;
    // Ceux qui sont partis de l'auberge écriront plus tard, une fois le centre ouvert.
    if (this.hasHouse) this.receiveLetter();
  }

  readAll(): void {
    if (this.unread === 0) return;
    for (const letter of this.letters) letter.isRead = true;
    this.changed();
  }

  /** Une lettre reste un événement : une à la fois, jamais deux le même jour, et rien tant que la précédente n'est pas lue. */
  private receiveLetter(): void {
    const now = Date.now();
    const last = this.letters.at(-1);
    if (this.unread > 0 || (last && now < postmanReturnsAt(last.sentAt))) return;
    const sender = pick(this.album.filter(({ nextLetterAt: due }) => due !== null && due <= now));
    if (!sender) return;
    sender.letters = letterToWrite(sender.letters, sender.confidedAt, now);
    const text = writeLetter(sender.letters, sender.character, sender.nickname, sender.family);
    sender.letters++;
    sender.nextLetterAt = nextLetterAt(sender.letters, now);
    this.letters.push({ id: createUid('l'), uid: sender.uid, text, season: this.season, sentAt: now, isRead: false });
    if (this.letters.length > MAX_LETTERS) this.letters.splice(Math.max(0, this.letters.findIndex(({ isRead }) => isRead)), 1);
    this.events.emit('toast', { message: `Une lettre de la famille ${sender.family}, avec une photo de ${sender.nickname} !`, tone: 'rare' });
    this.changed();
  }

  private changed(): void {
    this.events.emit('centreChanged', undefined);
  }
}
