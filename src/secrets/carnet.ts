import type { Point } from '../core/types';
import type { Game } from '../game';
import type { Chapter, Note } from './chapter';
import { FOLK } from './folk';
import { NOOKS } from './nooks';

/** Pages dont l'histoire n'est pas encore jouable : le carnet n'en dit rien. */
const SOON: ReadonlySet<string> = new Set(['editor', 'ranger', 'lifeguard', 'showman', 'shepherd', 'miner', 'cook', 'smith', 'forest', 'beach', 'fair', 'mountain', 'cave', 'snow', 'volcano']);
const [PEOPLE, PLACES] = [FOLK, NOOKS].map((chapters) => chapters.filter(({ id }) => !SOON.has(id))) as [Chapter[], Chapter[]];

/** Toutes les remarques, et la page où chacune s'écrit. */
export const NOTES: ReadonlyMap<string, { note: Note; chapter: Chapter }> = new Map([...PEOPLE, ...PLACES].flatMap((chapter) => chapter.notes.map((note) => [note.id, { note, chapter }] as const)));

/** Tout se range avec les événements du ranch (`agenda.seen`) : ce que l'on a remarqué, les rumeurs entendues, et de petits comptes. */
const FOUND = 'note:';
const HEARD = 'clue:';
const TALLY = 'tally:';

/** Le carnet : ce que le joueur a remarqué, et ce qu'il lui reste à deviner. */
export class Carnet {
  constructor(private readonly game: Game) {}

  private get today(): number {
    return this.game.world.clock.day;
  }

  has(id: string): boolean {
    return this.game.agenda.timesOf(FOUND + id) > 0;
  }

  /** Jours passés depuis ; l'infini si on ne l'a pas encore remarqué. */
  since(id: string): number {
    return this.game.agenda.since(FOUND + id, this.today);
  }

  /** Jour où on l'a remarqué. */
  dayOf(id: string): number {
    return this.today - this.since(id);
  }

  /** Un détail de plus s'écrit, avec son petit bonus ; vrai la première fois seulement. `at` : d'où viennent les pièces. */
  find(id: string, at?: Point): boolean {
    const { game } = this;
    const { note } = NOTES.get(id) ?? {};
    if (!note || this.has(id)) return false;
    const isFirst = !this.isStarted;
    game.agenda.note(FOUND + id, this.today);
    const { coins = 0, bills = 0, joy = 0 } = note;
    if (coins > 0) game.tip(coins, at);
    if (bills > 0) game.fair.earn(bills);
    if (joy > 0) game.cheer(joy);
    game.events.emit('noted', { id });
    if (isFirst) game.teach('carnet');
    game.save();
    return true;
  }

  /** Vrai dès la première page écrite : avant, on ne parle pas de carnet. */
  get isStarted(): boolean {
    return [...NOTES.keys()].some((id) => this.has(id));
  }

  /** Le marchand, ou la Gazette, nous a mis sur la piste. */
  hear(id: string): void {
    this.game.agenda.note(HEARD + id, this.today);
  }

  hasHeard(id: string): boolean {
    return this.game.agenda.timesOf(HEARD + id) > 0;
  }

  // ── Petits comptes ─────────────────────────────────────────────────────────

  /** Combien de fois c'est arrivé. */
  count(key: string): number {
    return this.game.agenda.timesOf(TALLY + key);
  }

  tick(key: string): number {
    this.game.agenda.note(TALLY + key, this.today);
    return this.count(key);
  }

  /** Combien de fois aujourd'hui, et une de plus : ce compte-là repart de zéro chaque matin. */
  countToday(key: string): number {
    return this.isDone(key) ? this.count(key) : 0;
  }

  tickToday(key: string): number {
    const times = this.countToday(key) + 1;
    this.game.agenda.seen[TALLY + key] = { day: this.today, times };
    return times;
  }

  /** Vrai si c'est déjà arrivé aujourd'hui. */
  isDone(key: string): boolean {
    return this.game.agenda.since(TALLY + key, this.today) <= 0;
  }

  /** Jours passés depuis la dernière fois ; l'infini si ce n'est jamais arrivé. */
  sinceLast(key: string): number {
    return this.game.agenda.since(TALLY + key, this.today);
  }

  // ── Pages ──────────────────────────────────────────────────────────────────

  /** Les pages que l'on peut déjà lire. */
  get folk(): Chapter[] {
    return PEOPLE.filter((chapter) => chapter.isOpen(this.game));
  }

  get nooks(): Chapter[] {
    return PLACES.filter((chapter) => chapter.isOpen(this.game));
  }

  found({ notes }: Chapter): Note[] {
    return notes.filter(({ id }) => this.has(id));
  }

  /** Où en est l'histoire de quelqu'un : la prochaine chose à remarquer, s'il en reste une. */
  nextOf(id: string): string | null {
    return FOLK.find((chapter) => chapter.id === id)?.notes.find((note) => !this.has(note.id))?.id ?? null;
  }

  isComplete(chapter: Chapter): boolean {
    return this.found(chapter).length === chapter.notes.length;
  }

  /** Ce que l'on peut deviner aujourd'hui : la suite d'une histoire, ou tout ce qu'un lieu cache encore. */
  riddles({ notes, isStory }: Chapter): Note[] {
    const missing = notes.filter(({ id }) => !this.has(id));
    return (isStory ? missing.slice(0, 1) : missing).filter(({ needs }) => needs?.(this.game) ?? true);
  }

  /** Une piste que l'on n'a pas encore : d'abord chez ceux que l'on connaît déjà. `teller` : qui la raconte, et qui ne dit rien de lui-même. */
  leads(teller?: Chapter): Note[] {
    const open = [...this.folk, ...this.nooks].filter((chapter) => chapter !== teller);
    const known = open.filter((chapter) => this.found(chapter).length > 0);
    const [near, far] = [known, open.filter((chapter) => !known.includes(chapter))].map((chapters) => chapters.flatMap((chapter) => this.riddles(chapter)).filter(({ id }) => !this.hasHeard(id)));
    return near!.length > 0 ? near! : far!;
  }

  /** Tout ce qui est écrit, et tout ce qui pourrait l'être. */
  get score(): { found: number; total: number } {
    return { found: [...NOTES.keys()].filter((id) => this.has(id)).length, total: NOTES.size };
  }
}
