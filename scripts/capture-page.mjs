/**
 * Ce que partagent les scripts qui prennent les images des pages illustrées dans le vrai jeu :
 * capture-levels.mjs (niveaux et travaux) et capture-discoveries.mjs (ce que l'on découvre).
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_PAGE = process.env.RANCH_URL ?? 'http://localhost:4310/';
/** Une image fait 800 × 720 : 400 × 360 à l'écran, à la densité 2. */
export const SIZE = { width: 400, height: 360 };

const browser = await chromium.launch();
/** Les pages ouvertes pour l'image en cours. */
const opened = new AsyncLocalStorage();

export async function openGame(viewport = SIZE) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  opened.getStore().push(page);
  // À plusieurs, le jeu met parfois longtemps à s'ouvrir.
  page.setDefaultTimeout(90000);
  await page.goto(URL_PAGE);
  await page.waitForFunction(() => window.ranch?.roster);
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.getByText('Une lettre de papi').click();
  await page.getByText('Garder la lettre').click();
  await page.getByText('Passer le tuto').click();
  await page.addStyleTag({ content: '.toasts { display: none !important; }' });
  await page.evaluate(() => {
    const { ranch } = window;
    ranch.changeSettings({ taughtLevel: 10, knowsStory: true });
    // Tout est déjà arrivé : rien ne vient déranger la photo.
    Object.assign(ranch.agenda, { repairs: 3, memories: 3, grounds: 6, hasBall: true });
    ranch.agenda.note('mail', 1);
    ranch.knows = () => true;
    ranch.layOutRanch();
    ranch.world.clock.hour = 11;
  });
  return page;
}

export const hideMenus = (page) => page.addStyleTag({ content: '#ui { visibility: hidden !important; }' });

export async function keep(page, name, clip = { x: 0, y: 0, ...SIZE }) {
  const input = await page.screenshot({ clip });
  const output = `public/assets/ui/level_${name}.webp`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-vf', 'scale=800:720:flags=neighbor', '-c:v', 'libwebp', '-lossless', '1', '-quality', '100', '-compression_level', '6', output], { input });
  console.log(output);
}

/** Le cadre d'une image, autour du milieu de cet élément. */
export const centred = ({ x, y, width, height }, dx = 0, dy = 0) => ({ x: Math.max(0, Math.round(x + width / 2 + dx - SIZE.width / 2)), y: Math.max(0, Math.round(y + height / 2 + dy - SIZE.height / 2)), ...SIZE });

/** Prend les images dont le nom contient un des morceaux demandés, trois à la fois : au-delà, elles se font attendre. */
export async function captureAll(names, take) {
  const wanted = (process.argv[2] ?? '').split(',');
  const queue = names.filter((name) => wanted.some((part) => name.includes(part)));
  const next = async (name) => {
    await take(name).catch((error) => console.log(name, error.message.slice(0, 300)));
    for (const page of opened.getStore()) await page.close();
  };
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) await opened.run([], next, name);
    }),
  );
  await browser.close();
}
