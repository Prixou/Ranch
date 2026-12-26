/**
 * Prend les vues des lieux de la fenêtre « Explorer » (public/assets/ui/place_<lieu>.webp), en plein jour et sans interface :
 *   npm run dev -- --port 4310   puis   node scripts/capture-places.mjs
 * À relancer quand un lieu change d'allure. Demande Playwright et ffmpeg ; RANCH_PACKS comme pour capture-tutorials.mjs.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
/** Une vue, en pixels de jeu ; elle est enregistrée à deux points par pixel. */
const VIEW = { width: 300, height: 180 };
const ZOOM = 2;
/** Où regarder, en pixels du monde. */
const PLACES = { home: { x: 176, y: 118 }, forest: { x: 780, y: 300 }, beach: { x: 1045, y: 860 }, fair: { x: 760, y: 325 }, mountain: { x: 992, y: 712 } };

/** Dans la page : de quoi rendre la maison accueillante. */
function furnish() {
  const { garden } = window.ranch.house.world;
  const [{ x: left, y: top, width }] = window.ranch.house.world.rooms.areas;
  const middle = left + width / 2;
  const wall = window.ranch.house.world.wall;
  const pieces = { home_fireplace: [0, 26], home_shelf: [-88, 14], home_plant: [118, 14], home_sofa: [-62, 92], home_table: [70, 78], home_lamp: [-120, 84], home_window: [-44, -26], home_clock: [52, -30], home_picture: [92, -28] };
  for (const [item, [x, y]] of Object.entries(pieces)) garden.place({ item, x: middle + x, y: top + wall + y });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: VIEW.width * ZOOM, height: VIEW.height * ZOOM } });
const packs = process.env.RANCH_PACKS;
if (packs)
  await page.route('**/packs/**', (route) => {
    const path = join(packs, basename(new URL(route.request().url()).pathname));
    return existsSync(path) ? route.fulfill({ path, contentType: 'application/json' }) : route.fulfill({ status: 404 });
  });
await page.goto(process.env.RANCH_URL ?? 'http://localhost:4310/');
await page.waitForFunction(() => window.ranch?.roster);
await page.getByText('Passer le tuto').click({ force: true });
await page.addStyleTag({ content: '.ui, dialog { visibility: hidden !important; }' });
await page.evaluate(() => {
  const { ranch } = window;
  ranch.centre.reputation = 99999;
  ranch.centre.money = 99999;
  ranch.changeSettings({ dayNight: false, weather: false });
  ranch.buyHouse();
  ranch.growHouse();
  ranch.changeSettings({ sandbox: true });
  for (const id of ['pokemon_0133', 'pokemon_0025']) ranch.adopt(id, false);
});
for (const [id, at] of Object.entries(PLACES)) {
  await page.evaluate((id) => (id === 'home' ? window.ranch.enterHouse() : window.ranch.explore(window.ranch.content.biomes.find((biome) => biome.id === id))), id);
  await page.waitForTimeout(1500);
  if (id === 'home') await page.evaluate(furnish);
  await page.evaluate(({ at, zoom }) => {
    const { camera } = window.ranch.scene.renderer;
    camera.zoomTo(zoom);
    camera.centerOn(at);
  }, { at, zoom: ZOOM });
  await page.waitForTimeout(700);
  const output = `public/assets/ui/place_${id}.webp`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', output], { input: await page.screenshot() });
  console.log(output);
  await page.evaluate((isHome) => (isHome ? window.ranch.leaveHouse() : window.ranch.goHome()), id === 'home');
  await page.waitForTimeout(300);
}
await browser.close();
