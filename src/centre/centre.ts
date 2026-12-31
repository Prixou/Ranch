import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { createUid, lerp, randomBetween } from '../core/math';
import { MEDALS, type CentreRecord, type ConfidedRecord, type HomeId, type LetterRecord, type Medal, type MinigameId, type PageRecord, type RanchConfig, type RequestRecord, type SpeciesDef, type WildGroup } from '../core/types';
import { composeRequest, drawDonation, isPicky, MAX_STARS, reputationFor, type Leaver } from './families';
import { frameOf, isKept, writeArticle, writeBriefs, type Scoop } from './gazette';
import { drawGift, friendLetter, letterToWrite, nextLetterOn, pickSender, writeLetter } from './letters';
import { levelOf, MAX_LEVEL } from './reputation';

const MINUTE = 60_000;
/** Au-delà, les lettres les plus anciennes déjà lues laissent leur place. */
const MAX_LETTERS = 80;
/** Pièces offertes avec une médaille d'or, selon la difficulté. */
const GOLD_REWARD = 15;
/** Secondes entre deux coups d'œil à la route. */
const ROAD_CHECK = 5;
/** Le tableau est vide : la prochaine famille arrive au plus tard dans ce délai. */
const EMPTY_WAIT = 30_000;

interface Surroundings {
  rules: () => Pick<RanchConfig, 'families' | 'mail'>;
  /** Tire une espèce que le joueur peut trouver ; peu courante si `isPicky`. */
  drawSpecies: (isPicky: boolean) => SpeciesDef | undefined;
  /** Plusieurs lieux où vivent des animaux sont ouverts. */
  hasPlaces: () => boolean;
  homeOf: (speciesId: string) => HomeId | undefined;
  /** Jour du ranch. */
  today: () => number;
}

export interface Adoption {
  request: RequestRecord;
  /** Celui que l'on a choisi, et son inséparable s'il en a un. */
  leavers: readonly Leaver[];
  donation: number;
  reputation: number;
  /** Niveau atteint grâce à elle, s'il change. */
  newLevel: number | null;
}

/** L'auberge, puis le centre d'adoption : l'argent, la réputation, les familles qui attendent et celles qui écrivent. */
export class Centre {
  money = 0;
  /** Avant la maison, on tient une auberge ; ensuite, un centre d'adoption. */
  hasHouse = false;
  hasPrism = false;
  reputation = 0;
  requests: RequestRecord[] = [];
  album: ConfidedRecord[] = [];
  letters: LetterRecord[] = [];
  pages: PageRecord[] = [];
  proof: PageRecord | null = null;
  nextFamilyAt: number | null = null;
  keepsakes: string[] = [];
  medals: Partial<Record<MinigameId, Medal>> = {};
  records: Partial<Record<MinigameId, number>> = {};
  hardRecords: Partial<Record<MinigameId, number>> = {};
  biomes: Record<string, WildGroup> = {};
  /** Saison en cours, que l’on verra sur les photos reçues. */
  season: string | null = null;
  /** Familles arrivées depuis que le joueur a regardé le tableau. */
  newcomers = 0;
  private roadCheck = ROAD_CHECK;
  /** La dernière famille du tableau a été déclinée, et non comblée. */
  private wasDeclined = false;

  constructor(
    private readonly events: EventBus<GameEvents>,
    private readonly around: Surroundings,
  ) {}

  restore(saved: CentreRecord | null): void {
    const { money = 0, hasHouse = false, hasPrism = false, reputation = 0, requests = [], album = [], letters = [], pages = [], proof = null, nextFamilyAt = null, keepsakes = [], medals = {}, records = {}, hardRecords = {}, biomes = {} } = saved ?? {};
    Object.assign(this, structuredClone({ money, hasHouse, hasPrism, reputation, requests, album, letters, pages, proof, nextFamilyAt, keepsakes, medals, records, hardRecords, biomes }));
  }

  snapshot(): Omit<CentreRecord, 'fair' | 'home'> {
    const { money, hasHouse, hasPrism, reputation, requests, album, letters, pages, proof, nextFamilyAt, keepsakes, medals, records, hardRecords, biomes } = this;
    return { money, hasHouse, hasPrism, reputation, requests, album, letters, pages, proof, nextFamilyAt, keepsakes, medals, records, hardRecords, biomes };
  }

  get level(): number {
    return levelOf(this.reputation);
  }

  get unread(): number {
    return this.letters.filter(({ isRead }) => !isRead).length;
  }

  // ── Tableau ────────────────────────────────────────────────────────────────

  /** Familles de passage au tableau ; ceux que l'on connaît ne prennent la place de personne. */
  private get seated(): number {
    return this.requests.filter(({ who }) => !who).length;
  }

  /** Places libres au tableau. */
  get vacancies(): number {
    return Math.max(0, this.around.rules().families.board - this.seated);
  }

  /** Quelqu'un que l'on connaît voudrait adopter à son tour. */
  invite(request: RequestRecord): void {
    this.requests.unshift(request);
    this.newcomers++;
    this.changed();
  }

  /** Fait entrer les familles arrivées entre-temps. La toute première fois, elles attendent déjà. */
  welcomeFamilies(): void {
    const now = Date.now();
    const longest = Math.max(...this.around.rules().families.minutes) * 1.25 * MINUTE;
    // L'horloge de l'appareil a pu reculer.
    if (this.nextFamilyAt !== null) this.nextFamilyAt = Math.min(this.nextFamilyAt, now + longest);
    const isOpening = this.seated === 0 && this.album.length === 0 && this.nextFamilyAt === null;
    if (!isOpening) this.hurry();
    let newcomer: RequestRecord | null = null;
    while (this.vacancies > 0 && (isOpening || now >= (this.nextFamilyAt ??= now + this.familyDelay()))) {
      const request = this.compose(this.wasDeclined && this.seated === 0);
      if (!request) break;
      this.wasDeclined = false;
      this.requests.push(request);
      newcomer = request;
      if (this.nextFamilyAt !== null) this.nextFamilyAt += this.familyDelay();
    }
    if (this.vacancies === 0) this.nextFamilyAt = null;
    if (!newcomer) return;
    this.changed();
    if (!isOpening) this.newcomers++;
    if (!isOpening) this.events.emit('familyArrived', { family: newcomer.family });
  }

  /** Plus personne au tableau : la prochaine famille presse le pas. */
  private hurry(): void {
    if (this.seated === 0) this.nextFamilyAt = Math.min(this.nextFamilyAt ?? Infinity, Date.now() + EMPTY_WAIT);
  }

  /** Plus le centre est connu, plus les familles se succèdent. */
  private familyDelay(): number {
    return lerp(...this.around.rules().families.minutes, (this.level - 1) / (MAX_LEVEL - 1)) * randomBetween(0.75, 1.25) * MINUTE;
  }

  /** `isOrdinary` : jamais une famille rare, sinon il suffirait de décliner en boucle pour en trouver une. */
  private compose(isOrdinary = false): RequestRecord | null {
    let request: RequestRecord | null = null;
    // Trois familles, trois envies différentes : on ne se résigne à un doublon qu'après beaucoup d'essais.
    for (let attempt = 0; attempt < 30; attempt++) {
      const next = composeRequest(this.around, this.level, this.requests);
      if (!next) break;
      if (isOrdinary && isPicky(next.wealth)) continue;
      request = next;
      if (!this.requests.some(({ wish }) => wish.value === request!.wish.value)) break;
    }
    return request;
  }

  /** Une famille s'en va, seule ou avec un ami : sa place reste vide jusqu'à l'arrivée de la suivante. */
  dismiss(id: string, isDeclined = true): void {
    this.requests = this.requests.filter((request) => request.id !== id);
    this.nextFamilyAt ??= Date.now() + this.familyDelay();
    this.wasDeclined = isDeclined;
    this.hurry();
    this.changed();
  }

  /** Confie un animal, ou deux inséparables ; `null` si la famille n'y retrouve rien de ce qu'elle cherchait. */
  confide(request: RequestRecord, leavers: readonly Leaver[]): Adoption | null {
    if (leavers.some(({ stars }) => stars === 0) || !this.requests.includes(request)) return null;
    const { level } = this;
    const today = this.around.today();
    let [donation, reputation] = [0, 0];
    for (const [i, { record, rarity, stars }] of leavers.entries()) {
      const gift = drawDonation(request.wealth, stars, rarity, record.variant);
      donation += gift;
      reputation += reputationFor(request.wealth, stars, rarity, record.variant);
      const partner = leavers.find((other) => other.record !== record)?.record.uid;
      this.album.push({
        uid: record.uid,
        speciesId: record.speciesId,
        nickname: record.nickname,
        variant: record.variant,
        character: record.character,
        family: request.family,
        look: request.look,
        wealth: request.wealth,
        ...(request.who && { who: request.who }),
        ...(partner && { partner }),
        stars,
        maxStars: MAX_STARS,
        donation: gift,
        confidedAt: Date.now(),
        confidedOn: today,
        letters: 0,
        // Une seule famille, un seul courrier.
        nextLetterAt: i === 0 ? nextLetterOn(0, today) : null,
      });
    }
    this.money += donation;
    this.reputation += reputation;
    this.dismiss(request.id, false);
    this.events.emit('renownEarned', { points: reputation, donation });
    return { request, leavers, donation, reputation, newLevel: this.level > level ? this.level : null };
  }

  // ── Argent et médailles ────────────────────────────────────────────────────

  /** Renvoie `false` sans rien dépenser s'il manque de l'argent. */
  spend(price: number): boolean {
    if (this.money < price) return false;
    this.money -= price;
    this.changed();
    return true;
  }

  /** `praise` : ce qu'il s'en dit autour, en points de réputation. */
  earn(amount: number, praise = 0): void {
    this.money += amount;
    this.reputation += praise;
    this.changed();
  }

  /** Note une médaille ; l'or rapporte quelques pièces, renvoyées. */
  award(game: MinigameId, medal: Medal, difficulty: number): number {
    this.keepMedal(game, medal);
    const reward = medal === 'gold' ? GOLD_REWARD + (difficulty - 1) * 10 : 0;
    this.money += reward;
    this.changed();
    return reward;
  }

  /** Note une partie d'attraction, que l'on peut rejouer autant qu'on veut : ni pièces ni réputation. Vrai si le record tombe. */
  score(game: MinigameId, medal: Medal | null, points: number, isHard = false): boolean {
    if (medal) this.keepMedal(game, medal);
    const records = isHard ? this.hardRecords : this.records;
    const isRecord = points > (records[game] ?? 0);
    if (isRecord) records[game] = points;
    return isRecord;
  }

  private keepMedal(game: MinigameId, medal: Medal): void {
    const best = this.medals[game];
    if (!best || MEDALS.indexOf(medal) > MEDALS.indexOf(best)) this.medals[game] = medal;
  }

  // ── Lettres ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.roadCheck -= dt;
    if (this.roadCheck > 0) return;
    this.roadCheck = ROAD_CHECK;
    this.welcomeFamilies();
  }

  /** Ouvre une lettre, et rend celle qu'on vient d'ouvrir pour la première fois. */
  open(id: string): LetterRecord | null {
    const letter = this.letters.find((one) => one.id === id);
    if (!letter || letter.isRead) return null;
    letter.isRead = true;
    if (letter.gift?.kind === 'coins') this.money += letter.gift.amount;
    this.changed();
    return letter;
  }

  get isBoxFull(): boolean {
    return this.unread >= this.around.rules().mail.box;
  }

  /** Familles dont c'est le tour d'écrire ; les autres jours, le facteur n'a rien pour nous. */
  private get writers(): ConfidedRecord[] {
    const today = this.around.today();
    return this.album.filter(({ nextLetterAt: due }) => due !== null && due <= today);
  }

  /** Vrai si le facteur a une lettre à déposer ce matin. */
  get hasPost(): boolean {
    return !this.isBoxFull && this.writers.length > 0;
  }

  // ── Le journal ─────────────────────────────────────────────────────────────

  /** La photo part à l'imprimerie : elle fera la une de demain. */
  print(scoop: Scoop, shot: Pick<PageRecord, 'photo' | 'focus' | 'isOurs'>): void {
    const { pages } = this;
    this.proof = { issue: (pages.at(-1)?.issue ?? 0) + 1, day: this.around.today(), season: this.season, ...shot, ...writeArticle(scoop, pages), briefs: [] };
  }

  /** Le journal imprimé hier est dans le sac du facteur. */
  get hasPaper(): boolean {
    return this.proof !== null && this.proof.day < this.around.today();
  }

  /** Il arrive avec le courrier, et sa une encadrée est dedans ; `residents` : combien d'animaux vivent au ranch ; `lead` : de quoi parle son encart. */
  deliverPaper(residents: number, lead: string | null = null): void {
    const { proof, album } = this;
    if (!proof || this.isBoxFull) return;
    const day = this.around.today();
    const page = { ...proof, day, briefs: writeBriefs({ pages: this.pages, album, residents, today: day }), ...(lead === null ? {} : { lead }) };
    this.proof = null;
    this.pages = [...this.pages, page].filter((one) => isKept(one, page));
    this.letters = this.letters.filter(({ page: issue }) => issue === undefined || this.pages.some((one) => one.issue === issue));
    this.receive({ uid: 'gazette', text: page.headline, page: page.issue, gift: { kind: 'decor', item: frameOf(page) } });
  }

  /** Dépose la lettre du matin, une seule : un mot du facteur, une lettre de papi, sinon des nouvelles d'un animal confié. */
  deliver(from: Parameters<typeof friendLetter>[0] | null, isWallFull = false): void {
    if (this.isBoxFull) return;
    const letter = (from !== null && friendLetter(from, isWallFull)) || this.writeNews();
    if (!letter) return;
    this.receive(letter);
  }

  private receive(letter: Pick<LetterRecord, 'uid' | 'text'> & Partial<LetterRecord>): void {
    this.letters.push({ id: createUid('l'), gift: null, ...letter, season: this.season, sentAt: Date.now(), day: this.around.today(), isRead: false });
    if (this.letters.length > MAX_LETTERS) this.letters.splice(Math.max(0, this.letters.findIndex(({ isRead }) => isRead)), 1);
    this.changed();
  }

  private writeNews(): Pick<LetterRecord, 'uid' | 'text' | 'gift'> | null {
    const sender = pickSender(this.writers);
    if (!sender) return null;
    const { uid, nickname, family, who, partner, character, speciesId, stars, confidedOn = -Infinity } = sender;
    const today = this.around.today();
    const gift = drawGift(this.around.rules().mail, stars, this.keepsakes);
    if (gift?.kind === 'decor') this.keepsakes.push(gift.item);
    const sent = letterToWrite(sender.letters, today - confidedOn);
    const text = writeLetter({ sent, character, home: this.around.homeOf(speciesId), nickname, family, who, hasGift: gift !== null, partner: this.album.find((entry) => entry.uid === partner)?.nickname, place: this.hasHouse ? 'au centre' : 'à l’auberge', known: this.letters.map((letter) => letter.text) });
    sender.letters = sent + 1;
    sender.nextLetterAt = nextLetterOn(sender.letters, today);
    return { uid, text, gift };
  }

  private changed(): void {
    this.events.emit('centreChanged', undefined);
  }
}
