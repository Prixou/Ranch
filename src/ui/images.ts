import type { Portrait } from '../assets/bank';
import type { LoadedImage } from '../assets/loader';
import { showRemoteSprite } from '../assets/remoteSprites';
import type { SpriteSheet } from '../assets/sheet';
import type { DecorDef, Fancy, SpeciesDef } from '../core/types';
import type { Game } from '../game';
import { pokemonSpriteUrl } from '../data/species';
import { h } from './dom';

/**
 * Vignettes de l'interface, dessinées dans de petits canvas à la densité réelle de l'écran :
 * le dessin est agrandi d'un nombre entier de fois, comme dans le ranch.
 */
function drawThumbnail(canvas: HTMLCanvasElement, { image, area }: Portrait, size: number): void {
  const side = Math.round(size * window.devicePixelRatio);
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d');
  if (!context) return;
  const largest = Math.max(area.width, area.height, 1);
  const fit = side / largest;
  const whole = Math.floor(fit);
  // Agrandi, un dessin garde ses pixels nets ; réduit, il se fond, sinon des lignes entières disparaissent.
  // Un objet plus grand que sa vignette se fond aussi quand un nombre entier le laisserait tout petit.
  const isBlended = whole < 1 || (largest > size && fit / whole > 1.25);
  const scale = isBlended ? fit : whole;
  const width = Math.max(1, Math.round(area.width * scale));
  const height = Math.max(1, Math.round(area.height * scale));
  const left = Math.round((side - width) / 2);
  const top = Math.round((side - height) / 2);
  context.imageSmoothingEnabled = isBlended;
  context.imageSmoothingQuality = 'high';
  if (isBlended) context.drawImage(cutOut({ image, area }, Math.ceil(fit)), left, top, width, height);
  else context.drawImage(image, area.x, area.y, area.width, area.height, left, top, width, height);
}

/** Une seule vue de la planche, à pixels nets : fondue ensuite, elle ne prend rien à la vue d'à côté. */
function cutOut({ image, area }: Portrait, scale: number): HTMLCanvasElement {
  const canvas = h('canvas', { width: area.width * scale, height: area.height * scale });
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function thumbnail(source: Portrait | null, size: number, className: string): HTMLCanvasElement {
  const canvas = h('canvas', { class: className, attrs: { 'aria-hidden': 'true' } });
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  if (source) drawThumbnail(canvas, source, size);
  return canvas;
}

export function speciesPortrait(game: Game, species: SpeciesDef, variant: boolean, size: number): HTMLElement {
  if (species.dex !== null) {
    const img = h('img', {
      class: 'portrait__img',
      attrs: {
        alt: '',
        loading: 'lazy',
        decoding: 'async',
        draggable: 'false',
        'aria-hidden': 'true',
      },
    });
    showRemoteSprite(img, pokemonSpriteUrl(species.dex, variant, false));
    const wrap = h('span', { class: 'portrait portrait--pokemon', attrs: { 'aria-hidden': 'true' } }, img);
    wrap.style.width = `${size}px`;
    wrap.style.height = `${size}px`;
    return wrap;
  }
  return thumbnail(game.sprites.portrait(species, variant), size, 'portrait');
}

/** Décoration ; un arbre fruitier montre sa baie dans un coin, car tous ont le même feuillage. */
export function decorIcon({ sprites, content }: Game, def: DecorDef, size: number): HTMLCanvasElement {
  const canvas = sheetIcon(sprites.item(def), size);
  const fruit = def.harvest && content.items.foods.find(({ id }) => id === def.harvest!.item);
  const context = fruit && canvas.getContext('2d');
  if (!context) return canvas;
  const sheet = sprites.item(fruit);
  const area = sheet.frameRect(0, 'down');
  const scale = Math.max(1, Math.round((canvas.width * 0.5) / Math.max(area.width, area.height)));
  context.drawImage(sheet.image, area.x, area.y, area.width, area.height, canvas.width - area.width * scale, canvas.height - area.height * scale, area.width * scale, area.height * scale);
  return canvas;
}

/** Un dessin entier, agrandi d'un nombre entier de fois. */
export function sheetPicture(sheet: SpriteSheet, scale: number, frame = 0): HTMLCanvasElement {
  const area = sheet.frameRect(frame, 'down');
  const canvas = h('canvas', { class: 'picture', width: area.width, height: area.height, attrs: { 'aria-hidden': 'true' } });
  canvas.style.width = `${area.width * scale}px`;
  canvas.getContext('2d')?.drawImage(sheet.image, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  return canvas;
}

/** Ce dont un Pokémon en pension a envie. */
export function fancyIcon(game: Game, fancy: Fancy, size: number): HTMLElement {
  if (fancy.kind === 'pet') return imageIcon(game.sprites.icon('hand'), size);
  if (fancy.kind === 'friend') {
    const friend = game.recordOf(fancy.uid);
    return friend ? speciesPortrait(game, game.speciesOf(friend), friend.variant, size) : h('span');
  }
  const def = fancy.kind === 'ball' ? game.world.ballDef : game.world.decorDef(fancy.item);
  return def ? sheetIcon(game.sprites.item(def), size) : h('span');
}

export function sheetIcon(sheet: SpriteSheet, size: number): HTMLCanvasElement {
  return thumbnail({ image: sheet.image, area: sheet.frameRect(0, 'down') }, size, 'icon');
}

export function imageIcon(image: LoadedImage | null, size: number): HTMLCanvasElement {
  return thumbnail(image && { image: image.bitmap, area: { x: 0, y: 0, width: image.width, height: image.height } }, size, 'icon');
}
