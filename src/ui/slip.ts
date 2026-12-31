import { plural } from '../core/text';
import type { Game } from '../game';
import { NOTES } from '../secrets/carnet';
import type { Chapter } from '../secrets/chapter';
import { h } from './dom';
import { bills } from './fair';
import { imageIcon } from './images';
import { chapterOf, nameOn, pictureOf } from './notebook';

/** Secondes pendant lesquelles un petit papier reste là : le temps de le lire. */
const STAY = { base: 4, letter: 0.05, most: 14 } as const;
const PAUSE = 0.5;

interface Slip {
  chapter: Chapter;
  text: string;
  bonus: (Node | string)[];
}

/** Le petit papier : ce que l'on vient de remarquer, ou d'apprendre. Il n'arrête rien, et le toucher ouvre le carnet à cette page. */
export class SlipTray {
  private readonly queue: Slip[] = [];
  private shown: HTMLElement | null = null;
  private left = 0;
  readonly element = h('div', { class: 'slips', attrs: { role: 'status', 'aria-live': 'polite' } });

  constructor(
    private readonly game: Game,
    private readonly read: (id: string) => void,
  ) {
    game.events.on('noted', ({ id }) => {
      const { note, chapter } = NOTES.get(id) ?? {};
      if (!note || !chapter) return;
      const { coins = 0, bills: notes = 0, joy = 0 } = note;
      const bonus = [
        ...(coins > 0 ? [h('span', { class: 'slip__gain' }, imageIcon(game.sprites.icon('coin'), 16), `+${plural(coins, 'pièce')}`)] : []),
        ...(notes > 0 ? [h('span', { class: 'slip__gain' }, bills(game, notes, '+'))] : []),
        ...(joy > 0 ? [h('span', { class: 'slip__gain' }, 'Tout le ranch est plus heureux')] : []),
      ];
      this.queue.push({ chapter, text: note.text, bonus });
    });
    game.events.on('told', ({ by, text }) => {
      const chapter = chapterOf(by);
      if (chapter) this.queue.push({ chapter, text, bonus: [] });
    });
  }

  update(dt: number): void {
    // Rien ne se perd derrière une fenêtre ou un mini-jeu : le papier attend.
    const isHidden = this.game.isCovered || document.querySelector('dialog[open]') !== null;
    if (isHidden) return;
    this.left -= dt;
    if (this.left > 0) return;
    if (this.shown) {
      const leaving = this.shown;
      leaving.classList.add('is-leaving');
      setTimeout(() => leaving.remove(), 300);
      this.shown = null;
      this.left = PAUSE;
      return;
    }
    const next = this.queue.shift();
    if (next) this.show(next);
  }

  private show({ chapter, text, bonus }: Slip): void {
    const { game } = this;
    this.shown = h(
      'button',
      { type: 'button', class: 'slip', title: 'Ouvrir le carnet à cette page', on: { click: () => ((this.left = 0), this.read(chapter.id)) } },
      pictureOf(game, chapter),
      h('span', { class: 'slip__words' }, h('strong', {}, nameOn(game, chapter)), h('span', {}, text), bonus.length > 0 && h('span', { class: 'slip__bonus' }, ...bonus)),
    );
    this.element.append(this.shown);
    this.left = Math.min(STAY.most, STAY.base + text.length * STAY.letter);
  }
}
