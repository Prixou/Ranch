/**
 * Prend la photo jointe à la lettre du grand-père : lui, Nuance et tous les autres, devant l'auberge.
 *
 *     npx vite --mode page --port 4310        puis        node scripts/capture-letter.mjs
 *
 * RANCH_URL : une autre adresse ; RANCH_PACKS : un dossier où lire les images des Pokémon.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ZOOM = 3;
const VIEW = { width: 256, height: 180 };
const FILE = new URL('../public/assets/ui/letter_photo.webp', import.meta.url);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: VIEW.width * ZOOM, height: VIEW.height * ZOOM } });
if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
await page.goto(process.env.RANCH_URL ?? 'http://localhost:4310/');
await page.waitForFunction(() => window.ranch?.story?.script);
const image = await page.evaluate((zoom) => {
  const stage = window.ranch.story;
  const at = (x, y) => ({ x: x * 32, y: y * 32 });
  const advance = stage.update.bind(stage);
  stage.update = () => {};
  stage.play((function* () {})());
  stage.cut('spring', 11, at(9.4, 9.3));
  stage.person(48, at(9.4, 10.95));
  const place = (dex, x, y, mood = 'idle') => Object.assign(stage.friend(`pokemon_${dex}`, at(x, y), at(x, y + 3)), { mood });
  place('0133', 10.2, 11.25, 'happy');
  place('0025', 8.55, 11.3);
  place('0183', 11.05, 10.95);
  place('0001', 7.7, 10.95);
  place('0016', 9.4, 11.75);
  for (let i = 0; i < 90; i++) advance(1 / 60);
  const { camera } = stage.renderer;
  camera.floor = 0;
  camera.zoomTo(zoom);
  camera.centerOn(at(9.4, 9.3));
  stage.render();
  return document.querySelector('canvas').toDataURL('image/webp', 0.92);
}, ZOOM);
writeFileSync(FILE, Buffer.from(image.split(',')[1], 'base64'));
await browser.close();
