import { seededRandom } from '../../core/math';
import type { Wealth } from '../../core/types';
import { h } from '../dom';

const SIZE = 24;
const SKINS = ['#ffe0c2', '#f6c79f', '#dca077', '#b67a52', '#8a5a3c', '#6b432e'];
const HAIRS = ['#3b2742', '#5a3226', '#8f5a3a', '#c98a3e', '#e8b75a', '#b5443a', '#8d8b98', '#e9e4e0'];
const CLOTHES: Record<Wealth, readonly string[]> = {
  modest: ['#7b9a6d', '#8a7a9c', '#a37d5c'],
  average: ['#4f8fb5', '#c2605a', '#d9a441'],
  wealthy: ['#6a4c9c', '#2f7d68', '#a8325a'],
  patron: ['#2f2a4a', '#5a1f3a', '#1f4a5c'],
};
const GOLD = '#f7c456';
const INK = '#3b2742';

/** Portrait d'une famille en pixels, toujours le même pour une même graine. La tenue laisse deviner ses moyens. */
export function familyPortrait(look: number, wealth: Wealth, size: number): HTMLCanvasElement {
  const canvas = h('canvas', { class: 'family__portrait', width: SIZE, height: SIZE, attrs: { 'aria-hidden': 'true' } });
  canvas.style.width = canvas.style.height = `${size}px`;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const random = seededRandom(look);
  const choose = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const box = (color: string, x: number, y: number, width: number, height: number): void => {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  };
  box(choose(['#cfe3c0', '#f3dfb6', '#d3dff0', '#f3d3cc']), 0, 0, SIZE, SIZE);

  const [skin, hair, coat] = [choose(SKINS), choose(HAIRS), choose(CLOTHES[wealth])];
  const style = Math.floor(random() * 4);
  // Épaules, cou, puis tête.
  box(INK, 3, 19, 18, 5);
  box(coat, 4, 20, 16, 4);
  box(skin, 10, 17, 4, 3);
  box(INK, 6, 6, 12, 12);
  box(skin, 7, 7, 10, 10);
  // Coiffure : courte, longue, au carré ou frisée.
  box(hair, 6, 4, 12, 4);
  box(hair, 7, 3, 10, 1);
  if (style === 1) for (const x of [4, 17]) box(hair, x, 6, 3, 13);
  if (style === 2) for (const x of [5, 17]) box(hair, x, 6, 2, 8);
  if (style === 3) for (const [x, y] of [[4, 4], [17, 4], [5, 2], [15, 2], [10, 1]] as const) box(hair, x, y, 4, 4);
  if (style === 0) box(hair, 7, 8, 3, 1);
  // Regard et sourire.
  for (const x of [9, 14]) box(INK, x, 11, 1, 2);
  for (const x of [8, 15]) box('rgb(226 96 96 / 45%)', x, 13, 2, 1);
  box('#a3483f', 11, 15, 2, 1);
  if (random() < 0.3) for (const x of [8, 13]) (box(INK, x, 10, 3, 1), box(INK, x, 13, 3, 1));

  if (wealth === 'modest' && random() < 0.6) {
    box('#d9b25c', 3, 4, 18, 2);
    box('#e8c877', 7, 1, 10, 3);
  } else if (wealth === 'wealthy') {
    box(GOLD, 9, 20, 6, 1);
    box('#fffdf5', 11, 21, 2, 1);
  } else if (wealth === 'patron') {
    box('#2a1f33', 4, 4, 16, 2);
    box('#2a1f33', 7, 0, 10, 4);
    box(GOLD, 7, 3, 10, 1);
    box('#c2385a', 10, 20, 4, 2);
  }
  return canvas;
}
