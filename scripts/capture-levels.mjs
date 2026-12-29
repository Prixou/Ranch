/**
 * Prend les images des pages « Niveau gagné » (src/ui/lessons.ts), une par nouveauté, dans le vrai jeu :
 *   npm run dev -- --port 4310   puis   node scripts/capture-levels.mjs [des morceaux de nom : beach,home…]
 * À relancer quand un lieu ou un panneau change d'allure. Mêmes besoins que scripts/capture-tutorials.mjs.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_PAGE = process.env.RANCH_URL ?? 'http://localhost:4310/';
/** Une image fait 800 × 720 : 400 × 360 à l'écran, à la densité 2. */
const SIZE = { width: 400, height: 360 };

/** Le coin de chaque lieu qui vient de s'ouvrir, en pixels de sa carte. */
const PLACES = {
  forest: [null, [3107, 540], [540, 420]],
  beach: [[850, 740], [1300, 1500], [2430, 1470]],
  fair: [[737, 350], [1079, 930], [1010, 1190]],
  mountain: [[1057, 1425], [2379, 1425], [1346, 470]],
  cave: [[320, 1690], [2226, 1560], [1344, 420]],
  snow: [[536, 1467], [2330, 1250], [1339, 290]],
  volcano: [[985, 1190], [2110, 1840], [1330, 400]],
};
/** Une aire de jeux composée par le joueur : ce qu'il a acheté, et où il l'a posé. */
const TOYS = [['pool_blue', 746, 419], ['straw_pile', 594, 422], ['tyre_swing', 739, 294], ['slide_red', 621, 301]];
const FRIENDS = ['0025', '0001', '0133', '0007', '0004', '0183'].map((number) => `pokemon_${number}`);

/** Les scènes au ranch : ce qu'il faut préparer dans la page. */
const RANCH = {
  ...Object.fromEntries(['toy', 'joy', 'company', 'bell', 'charm'].map((name) => [name, { at: [690, 350] }])),
  ...Object.fromEntries([1, 2, 3].map((grounds) => [`ground_${grounds}`, { grounds }])),
  // L'auberge après chaque étape des travaux.
  ...Object.fromEntries([1, 2, 3].map((repairs) => [`inn_${repairs}`, { at: [302, 218], zoom: 3, repairs }])),
  guest: { at: [304, 292], repairs: 2 },
  play: { at: [684, 326], zoom: 3 },
};

const browser = await chromium.launch();

async function openGame(viewport = SIZE) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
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
    Object.assign(ranch.agenda, { repairs: 3, memories: 3, hasBall: true });
    ranch.agenda.note('mail', 1);
    ranch.layOutRanch();
    ranch.world.clock.hour = 11;
  });
  return page;
}

const hideMenus = (page) => page.addStyleTag({ content: '#ui { visibility: hidden !important; }' });

async function keep(page, name, clip = { x: 0, y: 0, ...SIZE }) {
  const input = await page.screenshot({ clip });
  const output = `public/assets/ui/level_${name}.webp`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-vf', 'scale=800:720:flags=neighbor', '-c:v', 'libwebp', '-lossless', '1', '-quality', '100', '-compression_level', '6', output], { input });
  console.log(output);
}

async function place(name, page) {
  const [id, level] = name.split('_');
  await page.evaluate(([id, reputation]) => {
    const { ranch } = window;
    ranch.centre.reputation = reputation;
    ranch.events.emit('centreChanged');
    ranch.explore(ranch.content.biomes.find((biome) => biome.id === id));
  }, [id, 2500]);
  await page.waitForTimeout(1500);
  await page.evaluate(([x, y]) => {
    const { camera } = window.ranch.scene.renderer;
    camera.zoomTo(2);
    camera.centerOn({ x, y });
    // Quelques habitants dans l'image.
    const { world } = window.ranch.outing;
    world.actors.slice(0, 4).forEach((actor, i) => {
      const spot = world.terrain.nearestWalkable({ x: x + [-110, 90, -50, 130][i], y: y + [80, 95, 125, 40][i] });
      if (Math.hypot(spot.x - x, spot.y - y) < 190) Object.assign(actor, { x: spot.x, y: spot.y, vx: 0, vy: 0 });
    });
  }, PLACES[id][level - 1]);
  await page.waitForTimeout(1200);
  await keep(page, name);
  await page.evaluate(() => window.ranch.goHome());
}

async function ranch(name) {
  const { at, grounds = 0, zoom = at ? 4 : 2, repairs = 3 } = RANCH[name];
  const page = await openGame();
  await hideMenus(page);
  // Assez peu de monde pour que l'étape suivante des travaux ne commence pas.
  const friends = repairs === 1 ? FRIENDS.slice(0, 4) : FRIENDS;
  await page.evaluate(([name, friends, grounds, repairs, toys]) => {
    const { ranch } = window;
    Object.assign(ranch.agenda, { repairs, memories: repairs });
    if (repairs < 3) ranch.layOutRanch();
    ranch.centre.reputation = 2500;
    ranch.centre.money = 1e6;
    ranch.events.emit('centreChanged');
    for (let i = 0; i < grounds; i++) ranch.expand();
    window.land = { ...ranch.renderer.camera.destination };
    for (const id of friends) ranch.adopt(id, false);
    if (name === 'charm') ranch.adopt('pokemon_0133', true);
    if (name === 'play') {
      ranch.world.garden.arrange(toys.map(([item, x, y]) => ({ item, x, y })));
      ranch.world.rebuild();
    }
  }, [name, friends, grounds, repairs, TOYS]);
  if (name === 'guest') await page.evaluate(stay);
  await page.waitForTimeout(1500);
  await page.evaluate(([name, at, zoom, toys]) => {
    const { ranch } = window;
    const { world, renderer: { camera } } = ranch;
    // Un nouveau terrain : là où la vue glissait d'elle-même.
    const { x, y } = at ? { x: at[0], y: at[1] } : window.land;
    camera.zoomTo(zoom);
    camera.centerOn({ x, y });
    const spots = { toy: [[-34, 26], [-62, -4], [52, 36]], joy: [[0, 16], [-46, -14], [48, -10]], company: [[-15, 12], [15, 12], [-58, -28], [56, -30]], charm: [[0, 12], [-52, -12], [50, -14]], bell: [[-70, -30], [70, -30], [-60, 45], [60, 45], [0, -55], [0, 55]], inn: [[-24, 114], [24, 113], [-62, 104], [60, 103]], guest: [[72, 72], [40, 50]], play: [[-24, 14], [900, 900], [900, 900], [900, 900], [900, 900], [14, 62]] }[name.split('_')[0]] ?? [[-60, 50], [50, 70], [-110, -10], [110, 10], [0, 100], [90, -50]];
    let updates = 8;
    world.emotes = [];
    const cast = name === 'charm' ? [...world.actors].reverse() : world.actors;
    cast.forEach((actor, i) => {
      const [dx, dy] = spots[i] ?? [900, 900];
      Object.assign(actor, world.terrain.nearestWalkable({ x: x + dx, y: y + dy }), { vx: 0, vy: 0, mood: 'idle' });
    });
    if (name === 'bell') {
      ranch.ringBell({ x, y });
      for (let i = 0; i < 130; i++) world.update(1 / 30);
      for (const actor of cast) world.emote(actor, 'music', 1);
    }
    if (name === 'toy') {
      const [first] = cast;
      const ball = world.takeToy([...ranch.content.items.toys.values()][0], { x: first.x + 50, y: first.y - 12 });
      Object.assign(ball, { z: 22 });
      for (const actor of cast) actor.face(ball);
      first.hop(80);
    }
    if (name === 'joy') cast.slice(0, 3).forEach((actor, i) => (actor.hop(i ? 50 : 100), world.emote(actor, 'heart', i ? 1 : 4)));
    if (name === 'company') cast.slice(0, 2).forEach((actor, i) => (actor.face(cast[1 - i]), world.emote(actor, i ? 'heart' : 'music', 2)));
    if (name === 'charm') (cast[0].hop(90), world.emote(cast[0], 'music', 3));
    if (name === 'guest') {
      const { guests, partings } = world;
      const { actor } = guests;
      Object.assign(actor, { x: x - 14, y: y + 54, vx: 0, vy: 0 });
      Object.assign(guests.stay, { fancy: { kind: 'place', item: 'bowl' } });
      guests.since = world.time - 1;
      const person = { row: guests.stay.owner, x: x - 52, y: y + 46, direction8: 1, stride: 0, isWalking: false };
      partings.cast.people.push(person);
      actor.face({ x: actor.x, y: actor.y + 40 });
    }
    if (name === 'play') {
      const players = cast.slice(1, 1 + toys.length);
      for (const [i, [item]] of toys.entries()) {
        const actor = players[i];
        const decor = world.decor.find(({ def }) => def.id === item);
        world.lift(actor);
        Object.assign(actor, { x: decor.x - 6, y: decor.y + 4, z: 26 });
        world.carry(actor, actor);
        world.release(actor);
      }
      // Le bon moment : l'un glisse, l'un jaillit de la paille, l'autre se balance bien haut.
      const [, straw, swing, slide] = players;
      for (let frame = 0; frame < 40; frame++) world.update(1 / 30);
      Object.assign(slide.leisure, { phase: 'glide', since: 0.45 });
      Object.assign(straw.leisure, { phase: 'air', since: 0.13 });
      Object.assign(straw, { z: straw.leisure.height + 13, vz: 40 });
      Object.assign(swing.leisure.decor, { pose: 0.8, pace: 0 });
      world.emotes = [];
      const [first, , , , , last] = cast;
      Object.assign(first, { x: x - 4, y: y + 22, vx: 0, vy: 0 });
      Object.assign(last, { x: x + 14, y: y + 78, vx: 0, vy: 0 });
      first.face(slide);
      last.face(players[0]);
      first.hop(60);
      world.emote(straw, 'music', 2);
      updates = 2;
    }
    if (name.startsWith('inn')) cast.slice(0, 4).forEach((actor, i) => (actor.face({ x: actor.x, y: actor.y + 40 }), i % 2 && (actor.hop(70), world.emote(actor, 'heart', 1))));
    for (let i = 0; i < updates; i++) world.update(1 / 30);
    // On retient le temps : la photo attend parfois un peu.
    world.update = () => {};
  }, [name, at, zoom, TOYS]);
  await page.waitForTimeout(500);
  await keep(page, name);
  await page.close();
}

/** Un voyageur vient de nous laisser son Pokémon. */
async function stay() {
  const { ranch } = window;
  const species = ranch.content.species.get('pokemon_0058');
  await ranch.sprites.whenReady(species, false);
  const creature = { ...structuredClone(ranch.roster.all[0]), uid: 'g_photo', speciesId: species.id, nickname: species.name, variant: false };
  ranch.world.guests.next = { creature, owner: 14, day: 1, until: 19, fee: 40, tip: 20, fancy: null, granted: [] };
  ranch.openStay();
}

const PANELS = {
  /** La carte d'Explorer, là où l'on achète la maison et les terrains. */
  async home(page) {
    await page.evaluate(() => {
      window.ranch.centre.reputation = 60;
      window.ranch.events.emit('centreChanged');
    });
    await page.getByRole('button', { name: 'Explorer' }).click();
    await page.waitForTimeout(900);
    return centred(await page.locator('.land--home .land__sign').boundingBox(), 0, 30);
  },
  async shop(page) {
    await page.evaluate(() => {
      const { ranch } = window;
      ranch.centre.reputation = 2500;
      ranch.events.emit('centreChanged');
      ranch.fair.money = 480;
      ranch.explore(ranch.content.biomes.find(({ id }) => id === 'fair'));
    });
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Boutique' }).click();
    await page.waitForTimeout(900);
    const { x, y } = await page.locator('.ware').first().boundingBox();
    return { x: Math.round(x - 14), y: Math.round(y - 74), ...SIZE };
  },
  async decor(page) {
    await page.evaluate(() => {
      const { ranch } = window;
      ranch.centre.reputation = 2500;
      ranch.events.emit('centreChanged');
      for (const id of ['yard_fountain', 'bench', 'parasol', 'yard_trampoline', 'planter', 'bed_tulips', 'yard_statue', 'lantern', 'hay_bale']) if (ranch.content.items.decorations.get(id)) ranch.world.garden.receiveSouvenir(id);
      ranch.chooseTool('decor');
    });
    await page.waitForTimeout(1200);
    const { x, y, width } = await page.locator('.editor__sheet').boundingBox();
    return { x: Math.round(x + width / 2 - SIZE.width / 2), y: Math.round(y - 20), ...SIZE };
  },
  rare: (page) => request(page, 'wealthy', 2),
  patron: (page) => request(page, 'patron', 3),
};

const centred = ({ x, y, width, height }, dx = 0, dy = 0) => ({ x: Math.max(0, Math.round(x + width / 2 + dx - SIZE.width / 2)), y: Math.max(0, Math.round(y + height / 2 + dy - SIZE.height / 2)), ...SIZE });

/** Une famille rare, telle qu'on la voit au tableau. */
async function request(page, wealth, look) {
  await page.evaluate(([wealth, look]) => {
    const { centre, events } = window.ranch;
    centre.reputation = 900;
    centre.requests.length = 1;
    Object.assign(centre.requests[0], { wealth, look, target: wealth === 'patron' ? 95 : 90, message: wealth === 'patron' ? 'J’admire votre travail, et je tiens à le soutenir.' : 'La véranda est prête, avec ses coussins brodés.' });
    events.emit('centreChanged');
  }, [wealth, look]);
  await page.getByRole('button', { name: /^Adoptions/ }).click();
  await page.waitForTimeout(700);
  // L'étiquette « Visite rare » en haut, les étoiles en bas.
  const { x, y, width } = await page.locator('.request').first().boundingBox();
  return { x: Math.round(x + width / 2 - SIZE.width / 2), y: Math.round(y - 6), ...SIZE };
}

async function panel(name) {
  const page = await openGame({ width: 1000, height: 760 });
  await page.addStyleTag({ content: '.renown__gain { display: none; }' });
  await keep(page, name, await PANELS[name](page));
  await page.close();
}

const names = [...Object.entries(PLACES).flatMap(([id, spots]) => spots.flatMap((spot, i) => (spot ? [`${id}_${i + 1}`] : []))), ...Object.keys(RANCH), ...Object.keys(PANELS)].filter((name) => (process.argv[2] ?? '').split(',').some((part) => name.includes(part)));
// Quatre à la fois : au-delà, les images se font attendre.
const queue = [...names];
await Promise.all(Array.from({ length: 4 }, async () => {
  let page = null;
  for (let name = queue.shift(); name; name = queue.shift()) {
    try {
      if (name in RANCH) await ranch(name);
      else if (name in PANELS) await panel(name);
      else {
        if (!page) await hideMenus((page = await openGame()));
        await place(name, page);
      }
    } catch (error) {
      console.log(name, error.message.slice(0, 300));
    }
  }
}));
await browser.close();
