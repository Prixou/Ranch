/**
 * Filme une partie de chaque mini-jeu pour l'écran « Comment jouer » :
 *   npm run dev -- --port 4310   puis   node scripts/record-demos.mjs [hide|race|berries|ball|treasure|surf|fishing|vine]
 * À relancer quand un mini-jeu change d'allure. Demande Playwright et ffmpeg.
 * Là où GitHub est bloqué : RANCH_PACKS=dossier des paquets de scripts/pack-sprites.py, et `--mode page` pour Vite.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_PAGE = process.env.RANCH_URL ?? 'http://localhost:4310/';
const [WIDTH, HEIGHT] = [220, 230];
const ZOOM = 2;
const FPS = 12.5;
const MAX_SECONDS = 18;
const GAMES = process.argv[2] ? [process.argv[2]] : ['hide', 'race', 'berries', 'ball', 'treasure', 'surf', 'fishing', 'vine'];

/** Qui joue : le sauvage, et l'ami qui court pour la poursuite. */
const WILD = { hide: 'pokemon_0133', race: 'pokemon_0133', berries: 'pokemon_0010', ball: 'pokemon_0133', treasure: 'pokemon_0054', surf: 'pokemon_0393', fishing: 'pokemon_0054', vine: 'pokemon_0010' };
const FRIEND = 'pokemon_0025';

/** Dans la page : le temps n'avance qu'à la demande, pour un film régulier. */
function holdTime() {
  const real = window.requestAnimationFrame.bind(window);
  let queue = [];
  let now = null;
  window.requestAnimationFrame = (callback) => (now === null ? real(callback) : queue.push(callback));
  window.step = (milliseconds) => {
    now ??= performance.now();
    now += milliseconds;
    const due = queue;
    queue = [];
    for (const callback of due) callback(now);
  };
}

/** Dans la page : prépare la partie. */
async function prepare({ id, friend }) {
  const { ranch } = window;
  ranch.changeSettings({ learnedGames: ['hide', 'race', 'berries', 'ball', 'treasure', 'surf', 'fishing', 'vine'], sandbox: true });
  ranch.adopt(friend, false);
  ranch.changeSettings({ sandbox: false });
  // Le niveau 2 apporte la balle, le grand arbre et ses lianes ; le niveau 3, la plage et la pelle.
  ranch.centre.reputation = { vine: 12, ball: 12, treasure: 40, surf: 40, fishing: 40 }[id] ?? 0;
  ranch.explore(ranch.content.biomes[['treasure', 'surf', 'fishing'].includes(id) ? 1 : 0]);
  const { outing } = ranch;
  const encounter = outing.wild[0];
  for (const { creature } of outing.wild.slice(1)) outing.leave(creature.uid);
  Object.assign(encounter.creature, { character: { race: 'fast', hide: 'shy', berries: 'greedy', ball: 'playful', treasure: 'curious', surf: 'fast', fishing: 'greedy', vine: 'playful' }[id], variant: false });
  const file = { race: 'chase', berries: 'berries', ball: 'ball', treasure: 'treasure', surf: 'surf', fishing: 'fishing', vine: 'vine' }[id];
  if (file) {
    const module = await import(`/src/minigames/${file}.ts`);
    const { prototype } = module.Chase ?? module.BerryCatch ?? module.BallRally ?? module.TreasureHunt ?? module.SurfRide ?? module.Fishing ?? module.VineSwing;
    const { update } = prototype;
    prototype.update = function (dt) {
      window.minigame = this;
      return update.call(this, dt);
    };
  }
  if (id === 'vine') ranch.events.emit('attractionChosen', { game: 'vine', friendUid: ranch.roster.all[0].uid });
  else ranch.events.emit('wildApproached', { uid: encounter.creature.uid });
}

/** Dans la page : joue une image, et renvoie ce que l'on voit avec le pointeur, ou `null` à la fin. */
function film({ id, width, height, zoom, milliseconds }) {
  const { ranch } = window;
  const state = (window.film ??= { time: 0, x: width / 2, y: height - 40, tap: 9, wait: 0, end: 0, trail: 0 });
  const seconds = milliseconds / 1000;
  state.time += seconds;
  state.tap += seconds;
  state.wait -= seconds;
  const glide = (x, y, ease = 0.4) => {
    state.x += (x - state.x) * ease;
    state.y += (y - state.y) * ease;
  };
  const touch = () => (state.tap = 0);
  let isDone = false;

  if (id === 'hide') {
    const { outing } = ranch;
    const { search, renderer } = outing;
    if (!search) return null;
    const { camera } = renderer;
    const onScreen = (point) => {
      const { x, y } = camera.toScreen(point);
      return { x: x / zoom, y: y / zoom };
    };
    if (search.phase === 'hiding') return 'skip';
    if (search.phase === 'seeking') {
      const { hideout } = search;
      const goal = onScreen({ x: hideout.x, y: hideout.y - 14 });
      if (search.isFlushed) {
        glide(goal.x, goal.y, 0.35);
        if (search.phaseTime > 0.8) {
          touch();
          search.startle(hideout);
        }
      }
      const isNear = Math.abs(goal.x - width / 2) < 62 && Math.abs(goal.y - height / 2) < 62;
      if (search.isFlushed) state.isHolding = false;
      else if (!isNear && state.time > 1) {
        // La main fait glisser la carte le long des traces.
        const { prints } = search.trails[0];
        state.trail = Math.min(prints.length - 1, state.trail + 0.34);
        const step = onScreen(state.trail >= prints.length - 2 ? { x: hideout.x, y: hideout.y - 14 } : prints[Math.floor(state.trail)]);
        const [dx, dy] = [(step.x - width / 2) * 0.16, (step.y - height / 2) * 0.16];
        camera.pan(dx * zoom, dy * zoom);
        state.isHolding = true;
        state.x = Math.max(30, Math.min(width - 30, state.x - dx));
        state.y = Math.max(60, Math.min(height - 24, state.y - dy));
        if (Math.hypot(state.x - width / 2, state.y - height * 0.6) > 85) Object.assign(state, { x: width / 2, y: height * 0.6 });
      } else if (isNear) {
        state.isHolding = false;
        state.near = (state.near ?? 0) + seconds;
        if (state.near < 0.4) search.nextClue = 9;
        else if (!state.hasPeeked) {
          state.hasPeeked = true;
          search.peek = { side: 1, age: 0 };
          outing.world.hider = search.hider;
        } else if (state.near > 1) {
          glide(goal.x, goal.y);
          if (state.near > 1.9) {
            touch();
            search.tap(camera.toWorld({ x: goal.x * zoom, y: goal.y * zoom }));
            if (search.phase === 'seeking') search.startle(hideout);
          }
        }
      }
    } else if (search.phase === 'fleeing') {
      const { hider } = search;
      const at = onScreen({ x: hider.x, y: hider.y - 14 });
      // Première fuite : trop tard. À la suivante, on l'attrape.
      const isLate = search.escapes === 0;
      glide(at.x, at.y, isLate ? 0.12 : 0.4);
      if (!isLate && !search.isReleased && search.phaseTime > 1.1) {
        Object.assign(state, at);
        touch();
        search.snatch({ x: hider.x, y: hider.y - 14 });
      }
    } else isDone = search.caught === 2 && search.phaseTime > 0.6;
  } else {
    const game = window.minigame;
    if (!game) return 'skip';
    const middle = width / 2;
    if (id === 'vine') {
      glide(middle + 34, height - 46, 0.2);
      // Trois parfaits, un grand élan, puis il lâche trop tard : Saquedeneu le rattrape.
      const { swing } = game;
      const isClumsy = game.best >= 5 && game.hasRescuer;
      const isTime = isClumsy ? swing.spin > 0 && swing.angle > 1 : game.isGoodTime && game.isPerfectTime;
      if (isTime && state.wait <= 0 && game.phase === 'swinging') {
        touch();
        state.wait = 0.3;
        game.press();
      }
      isDone = game.best >= 10 && game.phase === 'swinging' && game.phaseTime > 0.9;
    } else if (id === 'ball') {
      const { x, y } = game.contact;
      const left = game.flight - game.phaseTime;
      // La cinquième balle est touchée trop tard : on voit ce que cela coûte.
      const isLate = game.returns === 4 && game.balls === 3;
      if (game.phase === 'coming') glide(x, y, isLate ? 0.05 : 0.32);
      game.move({ x: state.x, y: state.y });
      if (game.phase === 'coming' && !isLate && state.wait <= 0 && left < (game.returns % 3 === 1 ? 0.12 : 0.05)) {
        Object.assign(state, { x, y, wait: 0.4 });
        touch();
        game.press({ x, y });
      }
      isDone = state.time > 14 && game.phase === 'going' && game.phaseTime > 0.3;
    } else if (id === 'surf') {
      glide(middle + 30, height - 30, 0.2);
      const hold = (isHeld) => {
        if (isHeld === state.isHolding) return;
        state.isHolding = isHeld;
        if (isHeld) touch();
        if (isHeld) game.press();
        else game.release();
      };
      if (game.phase === 'flying') {
        // Une vrille quand il reste assez de temps en l'air.
        const left = (-game.vy + Math.sqrt(Math.max(0, game.vy ** 2 + 660 * (game.crestAt(game.x) - game.y)))) / 330;
        const tilt = ((game.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        hold(game.spun < 0.3 ? left > 0.75 : tilt > 0.9 && tilt / 11 < left);
      } else if (game.phase === 'riding') {
        const ahead = game.things.filter(({ d }) => game.screenX(d) > game.x - 8 && game.screenX(d) < game.x + 170).sort((a, b) => a.d - b.d);
        const rock = ahead.find(({ kind }) => kind === 'rock');
        const star = ahead.find(({ kind }) => kind === 'star');
        const level = rock && (!star || star.d > rock.d - 30) ? (rock.level > 0.5 ? 0.15 : 0.9) : (star?.level ?? 0.55);
        hold(game.y + game.vy * 0.2 > (level < 0 ? -999 : game.faceY(level)));
      } else hold(false);
      isDone = state.time > 15 && game.phase === 'riding';
    } else if (id === 'fishing') {
      const hold = (isHeld) => {
        if (isHeld && !state.isHolding) {
          touch();
          game.press({ x: state.x, y: state.y });
        } else if (!isHeld) game.release();
        state.isHolding = isHeld;
      };
      if (game.phase === 'idle') {
        const fish = game.fishes.filter((one) => one.mode === 'roam' && one.x > 40 && one.x < width - 60 && one.y > 66).sort((a, b) => b.kind.points - a.kind.points)[0];
        if (fish) {
          const spot = { x: fish.x + Math.cos(fish.heading) * 30, y: fish.y + Math.sin(fish.heading) * 30 };
          glide(spot.x, spot.y, 0.22);
          game.move({ x: state.x, y: state.y });
          if (game.phaseTime > 1.4 && Math.hypot(spot.x - state.x, spot.y - state.y) < 12) {
            hold(true);
            hold(false);
          }
        }
      } else if (game.phase === 'bite') {
        if (game.phaseTime > 0.3) hold(true);
      } else if (game.phase === 'reeling') {
        glide(middle + 64, height - 60, 0.15);
        // Chaque prise se débat au moins une fois : c'est le geste à montrer.
        if (state.prize !== game.caught.length) {
          state.prize = game.caught.length;
          game.calm = 0.9;
        }
        hold(!game.isFighting && game.tension < (state.isHolding ? 0.72 : 0.4));
      } else hold(false);
      isDone = game.caught.length === 2 && game.phase === 'shown' && game.phaseTime > 1.1;
    } else if (id === 'treasure') {
      // Un premier trou au hasard, puis de plus en plus près ; la deuxième parcelle est réussie en deux coups.
      const { plot, left } = game;
      const corner = game.cornerOf(plot);
      const goal = plot.treasures[0];
      const wanted = [[150, 96, 56, 3], [58, 3]][game.rank]?.[plot.holes.length] ?? 3;
      const last = plot.holes.at(-1) ?? { x: 0, y: plot.height / 2 };
      if (state.hole !== `${game.rank}-${plot.holes.length}`) {
        state.hole = `${game.rank}-${plot.holes.length}`;
        let best = Infinity;
        for (let x = 16; x < plot.width - 16; x += 4) for (let y = 14; y < plot.height - 10; y += 4) {
          const isFree = plot.rocks.every((rock) => Math.hypot(rock.x - x, rock.y - y) > 26) && plot.holes.every((hole) => Math.hypot(hole.x - x, hole.y - y) > 26);
          const cost = Math.abs(Math.hypot(goal.x - x, goal.y - y) - wanted) + Math.hypot(last.x - x, last.y - y) * 0.15;
          if (wanted > 5 && !isFree) continue;
          if (cost < best) [best, state.dig] = [cost, { x, y }];
        }
        state.wait = plot.holes.length === 0 ? 0.9 : 1.55;
      }
      const at = { x: corner.x + state.dig.x - left, y: corner.y + state.dig.y };
      if (game.phase === 'digging' && state.wait < 0.7) glide(at.x, at.y, 0.34);
      game.move({ x: state.x, y: state.y });
      if (game.phase === 'digging' && state.wait <= 0) {
        Object.assign(state, at);
        touch();
        game.press(at);
      }
      isDone = game.rank === 2 && game.phaseTime > 1.1;
    } else if (id === 'berries') {
      const next = game.fruits.filter(({ berry, state: at, delay }) => berry && at !== 'gone' && at !== 'bouncing' && delay <= 0).sort((a, b) => b.y - a.y)[0];
      const cone = game.fruits.find(({ berry, state: at, delay, y }) => !berry && at !== 'gone' && delay <= 0 && y > 90);
      let target = next ? middle + next.x : state.x;
      if (cone && Math.abs(middle + cone.x - target) < 26) target += target > middle + cone.x ? 26 : -26;
      glide(target, height - 18, 0.34);
      game.move({ x: state.x, y: state.y });
      isDone = state.time > 10;
    } else {
      const { friend, wild } = game;
      if (!state.isShort) {
        state.isShort = true;
        wild.d = friend.d + 120;
      }
      const blocked = [0, 1, 2].map((lane) => game.obstacles.some((other) => !other.isHit && other.lane === lane && other.d > friend.d - 5 && other.d < friend.d + 100));
      let lane = game.gap < 130 ? wild.lane : friend.lane;
      if (blocked[lane]) lane = [0, 1, 2].filter((other) => !blocked[other]).sort((a, b) => Math.abs(a - friend.lane) - Math.abs(b - friend.lane))[0] ?? friend.lane;
      glide(middle + (lane - 1) * 46, height - 34, 0.4);
      game.move({ x: state.x, y: state.y });
      if (state.time > 6 && game.isAligned && game.gap <= game.reach && state.wait <= 0 && game.endedAt === null) {
        touch();
        state.wait = 0.6;
        game.press({ x: state.x, y: state.y });
      }
      if (game.endedAt !== null) state.end += seconds;
      isDone = state.end > 1.2 || game.outcome !== null;
    }
  }
  window.step(milliseconds / 2);
  window.step(milliseconds / 2);

  drawPointer(state, zoom);
  return { isDone };
}

/** Dans la page : la flèche de la souris, par-dessus tout, jaune et cerclée quand elle appuie. */
function pointer() {
  const canvas = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight, popover: 'manual' });
  canvas.style.cssText = 'position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;background:none;pointer-events:none';
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  const arrow = ['#', '##', '#o#', '#oo#', '#ooo#', '#oooo#', '#ooooo#', '#oooooo#', '#ooooooo#', '#oooo####', '#o##oo#', '##  #oo#', '#   #oo#', '     ##'];
  window.drawPointer = (state, zoom) => {
    // Rouvrir la couche la garde au-dessus d'une fenêtre ouverte entre-temps.
    if (canvas.matches(':popover-open')) canvas.hidePopover();
    canvas.showPopover();
    context.clearRect(0, 0, canvas.width, canvas.height);
    const [x, y] = [Math.round(state.x * zoom), Math.round(state.y * zoom)];
    if (state.tap < 0.45) {
      for (const [color, width] of [['#2b1b36', 10], ['#ffe873', 5]]) {
        Object.assign(context, { strokeStyle: color, lineWidth: width });
        context.beginPath();
        context.arc(x, y, 14 + state.tap * 60, 0, Math.PI * 2);
        context.stroke();
      }
    }
    const isPressed = state.isHolding || state.tap < 0.16;
    arrow.forEach((row, j) => [...row].forEach((pixel, i) => {
      if (pixel === ' ') return;
      context.fillStyle = pixel === '#' ? '#2b1b36' : isPressed ? '#ffe873' : '#fffdf5';
      context.fillRect(x + i * 3, y + j * 3, 3, 3);
    }));
  };
}

const browser = await chromium.launch();
await Promise.all(GAMES.map(async (id) => {
  const page = await browser.newPage({ viewport: { width: WIDTH * ZOOM, height: HEIGHT * ZOOM } });
  page.on('pageerror', (error) => console.log(id, error.message));
  await page.addInitScript(holdTime);
  await page.addInitScript(`{ let seed = ${{ hide: 11, race: 5, berries: 3, ball: 4, treasure: 6, surf: 5, fishing: 21, vine: 8 }[id]}; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }`);
  if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
  await page.route('**/data/biome_*.json*', async (route) => {
    const json = await (await route.fetch()).json();
    json.species = [{ id: WILD[id], rarity: 'common' }];
    await route.fulfill({ json });
  });
  await page.goto(URL_PAGE);
  await page.waitForFunction(() => window.ranch?.roster);
  await page.getByText('Passer le tuto').click();
  await page.waitForTimeout(1200);
  await page.evaluate(pointer);
  await page.evaluate(prepare, { id, friend: FRIEND });
  // Les messages du ranch s'effacent avant de tourner.
  await page.addStyleTag({ content: '.toasts { display: none !important; }' });
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.waitForTimeout(500);
  if (id === 'hide') await page.evaluate((zoom) => window.ranch.outing.renderer.camera.zoomTo(zoom), ZOOM);
  const folder = mkdtempSync(join(tmpdir(), `demo-${id}-`));
  let count = 0;
  for (let turn = 0; count < MAX_SECONDS * FPS && turn < 2000; turn++) {
    const shot = await page.evaluate(film, { id, width: WIDTH, height: HEIGHT, zoom: ZOOM, milliseconds: 1000 / FPS });
    if (shot === null) break;
    if (shot === 'skip') {
      await page.waitForTimeout(30);
      continue;
    }
    await page.screenshot({ path: join(folder, `${String(count++).padStart(4, '0')}.png`) });
    if (shot.isDone) break;
  }
  const output = `public/assets/ui/demo_${id}.webp`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(folder, '%04d.png'), '-c:v', 'libwebp_anim', '-quality', '45', '-compression_level', '6', '-loop', '0', output]);
  rmSync(folder, { recursive: true });
  console.log(id, `${(count / FPS).toFixed(1)} s`, output);
}));
await browser.close();
