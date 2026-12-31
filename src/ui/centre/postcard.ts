import { ofName } from '../../core/text';
import { placeOf } from '../../centre/letters';
import type { ConfidedRecord, LetterRecord } from '../../core/types';
import { unknownSpecies } from '../../data/species';
import type { Game } from '../../game';
import { PHOTO_HEIGHT, PHOTO_WIDTH, PostcardPainter, homeOf } from '../../render/postcard';
import { h } from '../dom';

/** Images par seconde : assez pour vivre, sans fatiguer le téléphone. */
const RATE = 12;

/** L'animal de la photo, et la famille chez qui il vit ; sans elle, il est chez papi. */
export type Subject = Pick<ConfidedRecord, 'speciesId' | 'nickname' | 'variant'> & Partial<Pick<ConfidedRecord, 'look' | 'wealth' | 'confidedAt'>>;

interface Frame {
  canvas: HTMLCanvasElement;
  letter: LetterRecord | undefined;
  subject: Subject;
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

  /** Photo jointe à une lettre ; sans lettre, l'animal devant sa nouvelle maison. */
  create(subject: Subject, letter?: LetterRecord): HTMLElement {
    const canvas = h('canvas', { width: PHOTO_WIDTH, height: PHOTO_HEIGHT, attrs: { role: 'img', 'aria-label': `Photo ${ofName(subject.nickname)}` } });
    this.frames.push({ canvas, letter, subject, painter: null });
    return h('figure', { class: 'snapshot' }, canvas);
  }

  update(): void {
    const now = performance.now();
    if (now - this.drawnAt < 1000 / RATE) return;
    this.drawnAt = now;
    for (const frame of this.frames) this.draw(frame, this.calm.matches ? 0 : now / 1000);
  }

  private draw(frame: Frame, time: number): void {
    const { canvas, letter, subject } = frame;
    const { top, bottom, width } = canvas.getBoundingClientRect();
    if (width === 0 || bottom < 0 || top > window.innerHeight) return;
    const { sprites, content } = this.game;
    const { speciesId, variant, look, wealth, confidedAt = 0 } = subject;
    frame.painter ??= new PostcardPainter(canvas, sprites, content, {
      place: letter ? placeOf(letter.text) : 'home',
      species: content.species.get(speciesId) ?? unknownSpecies(speciesId),
      variant,
      season: letter ? letter.season : null,
      ...(look !== undefined && wealth && { home: homeOf(look, wealth) }),
      ...(letter?.day && { wall: this.game.wallOn(letter.day) }),
      seed: Math.floor((letter?.sentAt ?? confidedAt) / 1000),
    });
    // Zoom entier, au moins aussi fin que l'écran : la feuille de style ajuste la taille affichée.
    frame.painter.draw(time, Math.max(1, Math.ceil((width * window.devicePixelRatio) / PHOTO_WIDTH - 0.02)));
  }
}
