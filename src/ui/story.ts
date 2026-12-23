import { AssetLoader } from '../assets/loader';
import type { SoundId } from '../core/types';
import type { Game } from '../game';
import { button, h } from './dom';

interface Panel {
  /** Ce que montre la case, pour qui ne la voit pas : l'histoire, elle, n'a pas un mot. */
  alt: string;
  isWide?: boolean;
  isShaken?: boolean;
  sound?: { id: SoundId; pitch: number };
}

/** Deux planches de cinq cases, numérotées dans l'ordre dans public/assets/story/. */
const PAGES: readonly (readonly Panel[])[] = [
  [
    { alt: 'Vous traversez la forêt, un panier de légumes à la main.', isWide: true },
    { alt: 'Un petit éternuement, derrière un arbre.', isShaken: true, sound: { id: 'pickup', pitch: 1.9 } },
    { alt: 'Un petit Chenipan tout doré regarde une baie, tout en haut d’une branche.' },
    { alt: 'Il grimpe au tronc de toutes ses forces.', sound: { id: 'pickup', pitch: 0.8 } },
    { alt: 'Il tombe, la tête la première.', isShaken: true, sound: { id: 'drop', pitch: 0.7 } },
  ],
  [
    { alt: 'Votre main lui tend la baie.', sound: { id: 'pickup', pitch: 1.2 } },
    { alt: 'Tout content, il se colle à votre jambe et reçoit une caresse.', sound: { id: 'pet', pitch: 1.2 } },
    { alt: 'Vous repartez. Il vous suit.' },
    { alt: 'Vous vous agenouillez et lui tendez les mains.', sound: { id: 'pet', pitch: 1 } },
    { alt: 'Chenipan sur l’épaule, vous rentrez au ranch dans la lumière du soir.', isWide: true, sound: { id: 'evolve', pitch: 1 } },
  ],
];
const PANEL = { width: 128, wide: 264, height: 120, gap: 8 };
/** Rythme de lecture ; un toucher fait venir la case suivante tout de suite. */
const PANEL_TIME_MS = 1900;

/** Raconte la rencontre avec Chenipan. Rend la main à la fin, ou dès que le joueur la passe. */
export async function tellStory(game: Game): Promise<void> {
  const loader = new AssetLoader();
  const images = await Promise.all(PAGES.flat().map((_, i) => loader.image(`story/${String(i + 1).padStart(2, '0')}.png`)));
  // Une planche trouée ne se comprendrait plus : mieux vaut commencer sans elle.
  if (images.some((image) => !image)) return;

  let number = 0;
  const pages = PAGES.map((panels) =>
    panels.map((panel) => {
      const { bitmap, width, height } = images[number++]!;
      const canvas = h('canvas', { class: 'story__panel', width, height, attrs: { role: 'img', 'aria-label': panel.alt } });
      canvas.classList.toggle('is-wide', panel.isWide ?? false);
      canvas.classList.toggle('is-shaken', panel.isShaken ?? false);
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
      return { panel, canvas };
    }),
  );
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let page = 0;
  let shown = 0;
  let timer = 0;

  const sheet = h('div', { class: 'story__page' });
  const next = button('Suite', () => advance(), 'button button--primary');
  const skip = button('Passer', () => dialog.close(), 'button button--quiet');
  const dialog = h('dialog', { class: 'story', attrs: { 'aria-label': 'La rencontre avec Chenipan' } }, sheet, h('div', { class: 'story__actions' }, skip, next));

  const reveal = (): void => {
    const current = pages[page]?.[shown];
    if (!current) return;
    shown++;
    current.canvas.classList.add('is-shown');
    current.canvas.removeAttribute('aria-hidden');
    if (current.panel.sound) game.audio.play(current.panel.sound.id, { pitch: current.panel.sound.pitch, volume: 0.6 });
    window.clearTimeout(timer);
    if (shown < pages[page]!.length) timer = window.setTimeout(reveal, PANEL_TIME_MS);
    else next.textContent = page < pages.length - 1 ? 'Tourner la page' : 'Rentrer au ranch';
  };
  const openPage = (): void => {
    shown = 0;
    next.textContent = 'Suite';
    for (const { canvas } of pages[page]!) canvas.setAttribute('aria-hidden', 'true');
    sheet.replaceChildren(...pages[page]!.map(({ canvas }) => canvas));
    reveal();
    if (isStill) while (shown < pages[page]!.length) reveal();
  };
  const advance = (): void => {
    if (shown < pages[page]!.length) reveal();
    else if (++page < pages.length) openPage();
    else dialog.close();
  };

  /** Trois cases de front, ou deux sur un écran en hauteur, agrandies d'un nombre entier de pixels de l'écran. */
  const fit = (): void => {
    const { width, wide, height, gap } = PANEL;
    const room = { width: window.innerWidth - 32, height: window.innerHeight - 96 };
    const scaleFor = (columns: number, rows: number): number => Math.min(room.width / (columns * width + (columns - 1) * gap), room.height / (rows * height + (rows - 1) * gap));
    const [row, stack] = [scaleFor(3, 2), scaleFor(2, 3)];
    const best = Math.max(row, stack);
    const density = window.devicePixelRatio;
    const scale = Math.max(1, Math.floor(best * density)) / density;
    sheet.style.setProperty('--columns', row >= stack ? '3' : '2');
    sheet.style.setProperty('--panel', `${width * scale}px`);
    sheet.style.setProperty('--gap', `${gap * scale}px`);
    for (const { panel, canvas } of pages.flat()) {
      canvas.style.width = `${(panel.isWide ? wide : width) * scale}px`;
      canvas.style.height = `${height * scale}px`;
    }
  };

  sheet.addEventListener('click', advance);
  window.addEventListener('resize', fit);
  fit();
  openPage();
  document.body.append(dialog);
  dialog.showModal();
  next.focus();
  await new Promise<void>((resolve) => dialog.addEventListener('close', () => resolve(), { once: true }));
  window.clearTimeout(timer);
  window.removeEventListener('resize', fit);
  dialog.remove();
}
