import { placeOf } from '../../centre/letters';
import type { ConfidedRecord, LetterRecord } from '../../core/types';
import { unknownSpecies } from '../../data/species';
import type { Game } from '../../game';
import { PHOTO_HEIGHT, PHOTO_WIDTH, PostcardPainter } from '../../render/postcard';
import { h } from '../dom';

/** Images par seconde : assez pour vivre, sans fatiguer le téléphone. */
const RATE = 12;

interface Frame {
  canvas: HTMLCanvasElement;
  letter: LetterRecord | undefined;
  entry: ConfidedRecord;
  painter: PostcardPainter | null;
}

/** Photos affichées dans le panneau ; seules celles que l'on voit sont dessinées. */
export class Postcards {
  private frames: Frame[] = [];
  private drawnAt = 0;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly game: Game) {}

  clear(): void {
    this.frames = [];
  }

  /** Photo jointe à une lettre ; sans lettre, le Pokémon devant sa nouvelle maison. */
  create(entry: ConfidedRecord, letter?: LetterRecord): HTMLElement {
    const canvas = h('canvas', { width: PHOTO_WIDTH, height: PHOTO_HEIGHT, attrs: { role: 'img', 'aria-label': `Photo de ${entry.nickname}` } });
    this.frames.push({ canvas, letter, entry, painter: null });
    return h('figure', { class: 'snapshot' }, canvas);
  }

  update(): void {
    const now = performance.now();
    if (now - this.drawnAt < 1000 / RATE) return;
    this.drawnAt = now;
    for (const frame of this.frames) this.draw(frame, this.calm.matches ? 0 : now / 1000);
  }

  private draw(frame: Frame, time: number): void {
    const { canvas, letter, entry } = frame;
    const { top, bottom, width } = canvas.getBoundingClientRect();
    if (width === 0 || bottom < 0 || top > window.innerHeight) return;
    const { sprites, content } = this.game;
    frame.painter ??= new PostcardPainter(canvas, sprites, content, {
      place: letter ? placeOf(letter.text) : 'home',
      species: content.species.get(entry.speciesId) ?? unknownSpecies(entry.speciesId),
      variant: entry.variant,
      season: letter ? letter.season : null,
      seed: Math.floor((letter?.sentAt ?? entry.confidedAt) / 1000),
    });
    // Zoom entier, au moins aussi fin que l'écran : la feuille de style ajuste la taille affichée.
    frame.painter.draw(time, Math.max(1, Math.ceil((width * window.devicePixelRatio) / PHOTO_WIDTH)));
  }
}
