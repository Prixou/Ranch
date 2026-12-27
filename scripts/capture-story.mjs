// Les quatre tableaux de l'histoire (src/ui/story.ts), mis en scène dans le vrai ranch : saison, heure, Pokémon et grand-père.
//
//     npm run dev -- --port 4310   (dans un autre terminal)
//     node scripts/capture-story.mjs [1-4]
//
// Se relance quand le ranch, l'auberge ou les marcheurs sont redessinés.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const URL_PAGE = process.env.RANCH_URL ?? 'http://localhost:4310/';
const OUT = join(import.meta.dirname, '../public/assets/ui');
const SIZE = { width: 800, height: 720 };
/** Lignes de la planche des marcheurs : le grand-père, puis à la retraite ; ensuite, une famille. */
const [ELDER, RETIRED] = [48, 49];
/** Directions : 0 vers nous, 2 à droite, 4 de dos, 6 à gauche. */
const SCENES = [
  { // L'auberge vivante, au printemps : la gamelle, et tout le monde autour.
    season: 'spring', hour: 10, weather: 'clear', center: [11.7, 9.1],
    people: [[13.8, 11, ELDER, 0]],
    friends: [['0025', 11.5, 10.9, 1], ['0133', 13.3, 12.1, 4], ['0001', 14.9, 11.5, 6], ['0010', 11.7, 12.2, 3], ['0183', 10.2, 12, 2], ['0016', 15.2, 10, 7], ['0037', 14.6, 12.6, 5]],
  },
  { // Les années plus tard : l'automne, la pluie, l'herbe partout, la gamelle rangée, et plus personne.
    season: 'autumn', hour: 18.6, weather: 'rain', center: [11.7, 9.1], isBare: true,
    people: [[11.1, 11.4, RETIRED, 0]], friends: [],
    wild: [[7.8, 11.6], [8.4, 12.4], [9.9, 12.6], [13, 11.7], [13.8, 12.5], [14.9, 11.6], [14.4, 10.6], [15.4, 10.4], [13.5, 10.3], [15.2, 12.7], [14.7, 9.2], [12.9, 9.6], [15.5, 8.6], [13.9, 8.2], [15, 7.3], [12.3, 12.7]],
  },
  { // Le départ, un soir d'été, au portail.
    season: 'summer', hour: 18, weather: 'clear', center: [18.1, 21.7],
    people: [[18.7, 22.2, RETIRED, 7]], friends: [['0133', 17.5, 21, 1], ['0016', 19.7, 20.9, 7], ['0025', 18.5, 20.4, 0]], isOpen: true, luggage: [18, 22.5],
  },
  { // Le rêve : une famille devant l'auberge, et son nouveau compagnon.
    season: 'spring', hour: 9, weather: 'clear', center: [11.7, 9.1],
    people: [[13.1, 12.1, 2, 2], [15.3, 12.1, 3, 6]], friends: [['0133', 14.2, 12.3, 0, 'happy'], ['0025', 10.8, 11.6, 1], ['0001', 14.9, 9.9, 7]], heart: 0,
  },
];

const browser = await chromium.launch();
const only = Number(process.argv[2]);
await Promise.all(SCENES.map(async (scene, i) => {
  if (only && only !== i + 1) return;
  const page = await browser.newPage({ viewport: SIZE });
  page.on('pageerror', (error) => console.log(i + 1, error.message));
  if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
  await page.goto(URL_PAGE);
  await page.waitForFunction(() => window.ranch?.roster, null, { timeout: 60000 });
  await page.addStyleTag({ content: '.is-aside { display: none !important; }' });
  await page.evaluate((scene) => {
    document.querySelectorAll('dialog[open]').forEach((one) => one.close());
    ranch.changeSettings({ sandbox: true, knowsStory: true });
    for (const [dex] of scene.friends) ranch.adopt(`pokemon_${dex}`, false);
    ranch.changeSettings({ sandbox: false });
   
  }, scene);
  await page.waitForTimeout(2500);
  await page.evaluate((scene) => {
    const { world, renderer } = ranch;
    const { content } = ranch;
    for (const one of document.body.querySelectorAll('body *')) if (one !== renderer.canvas && !one.contains(renderer.canvas)) one.classList.add('is-aside');
    for (let i = 0; i < 4 && world.sky.season.id !== scene.season; i++) world.sky.skipSeason();
    if (scene.isBare) world.decor = world.decor.filter(({ def }) => def.id !== 'bowl');
    const at = ([x, y]) => ({ x: x * 32, y: y * 32 });
    const add = (item, spot) => world.decor.push({ def: content.items.decorations.get(item), ...at(spot) });
    for (const [i, spot] of (scene.wild ?? []).entries()) add(i % 6 === 5 ? 'bush' : 'tall_grass', spot);
    if (scene.luggage) add('luggage', scene.luggage);
    const people = scene.people.map(([x, y, row, direction8]) => ({ ...at([x, y]), row, direction8, stride: 0, isWalking: false }));
    Object.defineProperty(world.partings, 'people', { get: () => people });
    world.partings.opacityAt = () => 1;
    const actors = [...world.actors];
    const hold = () => {
      world.clock.hour = scene.hour;
      const { sky } = world;
      sky.seasonId = scene.season;
      sky.weatherId = scene.weather;
      sky.upcoming = null;
      sky.strength = 1;
      sky.remaining = 99;
      sky.flash = 0;
      actors.forEach((actor, i) => {
        const [, x, y, direction8, mood = 'idle'] = scene.friends[i] ?? [];
        if (x) Object.assign(actor, at([x, y]), { z: 0, vx: 0, vy: 0, direction8, mood, wish: null, perch: null });
      });
      if (scene.isOpen) for (const one of world.decor) if (one.def.id === 'gate') one.def = content.items.decorations.get('gate_open');
      world.emotes?.splice?.(0, scene.heart === undefined ? 99 : 0);
      const { camera } = renderer;
      camera.zoom = 3;
      camera.centerOn(at(scene.center));
    };
    const update = world.update.bind(world);
    world.update = (dt) => { update(dt); hold(); };
    hold();
    if (scene.heart !== undefined) setTimeout(() => world.emote(actors[scene.heart], 'heart', 5), 3000);
  }, scene);
  await page.waitForTimeout(3700);
  const file = join(OUT, `story_${i + 1}.webp`);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, ...SIZE } });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-c:v', 'libwebp', '-quality', '88', '-compression_level', '6', file], { input: shot });
  console.log(file);
  await page.close();
}));
await browser.close();
