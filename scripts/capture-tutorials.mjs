/**
 * Prend les images du tutoriel des mini-jeux, une par page, pendant une vraie partie jouée toute seule :
 *   npm run dev -- --port 4310   puis   node scripts/capture-tutorials.mjs [hide|race|berries|ball|treasure|surf|fishing|vine]
 * À relancer quand un mini-jeu change d'allure, ou quand ses pages changent (`rules`, dans src/minigames/minigame.ts). Demande Playwright et ffmpeg.
 * Là où GitHub est bloqué : RANCH_PACKS=dossier des paquets de scripts/pack-sprites.py, et `--mode page` pour Vite.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_PAGE = process.env.RANCH_URL ?? 'http://localhost:4310/';
/** Taille d'une image, en pixels de jeu ; ce que la barre du haut cacherait est coupé. */
const [WIDTH, HEIGHT, BAR] = [200, 180, 30];
/** Côté d'un pixel de jeu dans l'image, et part qui revient à la densité de l'écran : tout reste net sur un téléphone. */
const [ZOOM, DENSITY] = [4, 2];
const MAX_TURNS = 900;

/** Le sauvage de chaque partie, son caractère (qui choisit le jeu), le lieu et sa réputation, une suite de hasards qui donne de belles images, et parfois d'où il part (`at`) ou ce qu'il faut de large en plus (`extra`). */
const GAMES = {
  race: { code: 'chase/Chase', wild: 'pokemon_0133', character: 'fast', biome: 'forest', reputation: 0, seed: 1 },
  hide: { wild: 'pokemon_0133', character: 'shy', biome: 'forest', reputation: 0, seed: 11, at: { x: 1552, y: 254 } },
  berries: { code: 'berries/BerryCatch', wild: 'pokemon_0010', character: 'greedy', biome: 'forest', reputation: 0, seed: 3 },
  ball: { code: 'ball/BallRally', wild: 'pokemon_0133', character: 'playful', biome: 'forest', reputation: 12, seed: 4 },
  vine: { code: 'vine/VineSwing', wild: 'pokemon_0010', character: 'playful', biome: 'forest', reputation: 12, seed: 8 },
  surf: { code: 'surf/SurfRide', wild: 'pokemon_0393', character: 'fast', biome: 'beach', reputation: 40, seed: 5 },
  treasure: { code: 'treasure/TreasureHunt', wild: 'pokemon_0054', character: 'curious', biome: 'beach', reputation: 40, seed: 6, extra: 8 },
  fishing: { code: 'fishing/Fishing', wild: 'pokemon_0054', character: 'greedy', biome: 'beach', reputation: 40, seed: 21 },
};
/** L'ami du ranch, pour la poursuite et la liane. */
const FRIEND = 'pokemon_0025';

/** Dans la page, avant tout le reste : dès le premier `step`, le temps n'avance plus qu'à la demande. */
function holdTime() {
  const real = window.requestAnimationFrame.bind(window);
  let queue = [];
  let now = null;
  // La boucle du jeu avancerait d'elle-même si on la faisait attendre.
  window.MessageChannel = class {
    port1 = {};
    port2 = { postMessage() {} };
  };
  window.requestAnimationFrame = (callback) => (now === null ? real(callback) : queue.push(callback));
  window.step = (milliseconds) => {
    now ??= performance.now();
    now += milliseconds;
    const due = queue;
    queue = [];
    for (const callback of due) callback(now);
  };
}

/** Dans la page : prépare la partie, toujours la même. */
async function prepare({ id, code, character, biome, reputation, at, seed, friend, zoom }) {
  window.step(0);
  let last = seed;
  Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  const { ranch } = window;
  ranch.changeSettings({ learnedGames: [id], sandbox: true });
  ranch.adopt(friend, false);
  ranch.changeSettings({ sandbox: false });
  ranch.centre.reputation = reputation;
  ranch.explore(ranch.content.biomes.find((other) => other.id === biome));
  const { outing } = ranch;
  const [{ creature }, ...others] = outing.wild;
  for (const other of others) outing.leave(other.creature.uid);
  Object.assign(creature, { character, variant: false });
  Object.assign(outing.world.findActor(creature.uid), at);
  if (code) {
    const { Stage } = await import('/src/minigames/stage.ts');
    Stage.prototype.fit = function () {
      this.resize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, zoom);
    };
    const [file, name] = code.split('/');
    const { prototype } = (await import(`/src/minigames/${file}.ts`))[name];
    const { update } = prototype;
    prototype.update = function (dt) {
      window.minigame = this;
      return update.call(this, dt);
    };
  }
  if (id === 'vine') ranch.events.emit('attractionChosen', { game: id, friendUid: ranch.roster.all[0].uid });
  else ranch.events.emit('wildApproached', { uid: creature.uid });
}

/** Dans la page : la petite main du jeu, par-dessus tout, cerclée quand elle appuie ; des flèches là où l'on glisse, et une croix sur ce que l'on évite. */
async function addHand({ width, height }) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height, popover: 'manual' });
  canvas.style.cssText = 'position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;background:none;pointer-events:none;image-rendering:pixelated';
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  const sprite = Object.assign(new Image(), { src: 'assets/items/play_hand.png' });
  await sprite.decode();
  const [EDGE, LIGHT] = ['#2b1b36', '#ffe873'];
  const dot = (color, x, y) => {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), 1, 1);
  };
  const ring = (x, y, radius) => {
    for (let i = -radius - 3; i <= radius + 3; i++) for (let j = -radius - 3; j <= radius + 3; j++) {
      const away = Math.abs(Math.hypot(i, j) - radius);
      if (away < 2.3) dot(away < 1.2 ? LIGHT : EDGE, x + i, y + j);
    }
  };
  const arrow = ([x, y, dx, dy]) => {
    for (const [color, edge] of [[EDGE, 1], [LIGHT, 0]]) for (let i = -edge; i <= 7 + edge; i++) for (let j = -7 - edge; j <= 7 + edge; j++) {
      if (Math.abs(j) + i <= 7 + edge) dot(color, x + dx * i + dy * j, y + dy * i + dx * j);
    }
  };
  const cross = ([x, y]) => {
    for (const [color, edge] of [[EDGE, 1], ['#ff6b6b', 0]]) for (let i = -6; i <= 6; i++) for (const side of [-1, 1]) {
      for (let j = -1 - edge; j <= 1 + edge; j++) for (let k = -edge; k <= edge; k++) dot(color, x + i + j, y + i * side + k);
    }
  };
  window.point = ({ x, y, isPressed, arrows = [], crosses = [] }) => {
    // Rouvrir la couche la garde au-dessus d'une fenêtre ouverte entre-temps.
    if (canvas.matches(':popover-open')) canvas.hidePopover();
    canvas.showPopover();
    context.clearRect(0, 0, width, height);
    if (isPressed) ring(x, y, 11);
    arrows.forEach(arrow);
    crosses.forEach(cross);
    if (x !== undefined) context.drawImage(sprite, Math.round(x) - 12, Math.round(y) - 1, 32, 32);
  };
}

/** Dans la page : joue une image, et renvoie la page du tutoriel qu'elle illustre, s'il en manque une. */
function play({ id, width, height, zoom }) {
  const { ranch } = window;
  const game = id === 'hide' ? ranch.outing.search : window.minigame;
  if (!game) {
    window.step(40);
    return { page: 0, left: 1 };
  }
  const state = (window.state ??= { time: 0, x: width / 2, y: height - 40, wait: 0, taken: [] });
  const SECONDS = 0.08;
  const middle = width / 2;
  const glide = (x, y, ease = 0.4) => {
    state.x += (x - state.x) * ease;
    state.y += (y - state.y) * ease;
  };
  const hold = (isHeld) => {
    if (isHeld && !state.isHolding) game.press({ x: state.x, y: state.y });
    else if (!isHeld) game.release();
    state.isHolding = isHeld;
  };

  /** Chacun joue, puis dit ce que montre l'image : une condition par page, dans l'ordre, ou l'endroit où poser la main. */
  const players = {
    hide() {
      const { camera } = ranch.outing.renderer;
      const onScreen = ({ x, y }) => {
        const at = camera.toScreen({ x, y: y - 14 });
        return { x: at.x / zoom, y: at.y / zoom };
      };
      camera.zoomTo(zoom);
      const { hideout, hider, phase } = game;
      if (phase === 'seeking' && hideout) {
        const goal = onScreen(hideout);
        const isNear = Math.abs(goal.x - middle) < 56 && Math.abs(goal.y - height / 2) < 50;
        if (game.isFlushed) {
          if (game.phaseTime > 0.8) game.startle(hideout);
        } else if (!isNear && state.time > 1) {
          // La main fait glisser la carte le long des traces.
          const { prints } = game.trails[0];
          state.trail = Math.min(prints.length - 1, (state.trail ?? 0) + 0.34);
          const step = onScreen(state.trail >= prints.length - 2 ? hideout : prints[Math.floor(state.trail)]);
          camera.pan((step.x - middle) * 0.16 * zoom, (step.y - height / 2) * 0.16 * zoom);
        } else if (isNear) {
          state.near = (state.near ?? 0) + SECONDS;
          if (state.near < 0.4) game.nextClue = 9;
          else if (!state.hasPeeked) {
            state.hasPeeked = true;
            game.peek = { side: 1, age: 0 };
            ranch.outing.world.hider = hider;
          } else if (state.near > 1.9) game.startle(hideout);
        }
      } else if (phase === 'fleeing' && game.escapes > 0 && !game.isReleased && game.phaseTime > 1.1) game.snatch({ x: hider.x, y: hider.y - 14 });
      return () => {
        const at = onScreen(hider);
        const spot = onScreen(game.hideout ?? hider);
        const steps = game.trails[0]?.prints.map(onScreen).filter(({ x, y }) => x > 12 && x < width - 12 && y > 30 && y < height - 70) ?? [];
        return [
          game.caught === 1 && game.phase === 'caught' && game.phaseTime > 0.3 && hider.z < 3,
          game.phase === 'seeking' && !game.isFlushed && steps.length > 9 && { x: middle, y: height - 50, isPressed: true, arrows: [[middle - 24, height - 50, -1, 0], [middle + 24, height - 50, 1, 0]] },
          game.peek && game.peek.age > 0.4 && { ...spot, isPressed: true },
          game.phase === 'fleeing' && game.escapes === 0 && game.phaseTime > 1.3 && { x: at.x + 9, y: at.y + 9, isPressed: true },
          game.phase === 'seeking' && game.isFlushed && game.phaseTime > 0.1 && { x: spot.x, y: spot.y + 6, isPressed: true },
        ];
      };
    },

    race() {
      const { friend, wild } = game;
      if (!state.isShort) wild.d = friend.d + 120;
      state.isShort = true;
      const inWay = (lane, from, to) => game.obstacles.some((other) => !other.isHit && other.lane === lane && other.d > friend.d + from && other.d < friend.d + to);
      const blocked = [0, 1, 2].map((lane) => inWay(lane, -5, 100));
      let lane = game.gap < 130 ? wild.lane : friend.lane;
      if (blocked[lane]) lane = [0, 1, 2].filter((other) => !blocked[other]).sort((a, b) => Math.abs(a - friend.lane) - Math.abs(b - friend.lane))[0] ?? friend.lane;
      glide(middle + (lane - 1) * 46, height - 34);
      game.move({ x: state.x, y: state.y });
      if (state.time > 8 && game.isAligned && game.gap <= game.reach && game.endedAt === null) game.press({ x: state.x, y: state.y });
      return () => {
        const foot = height - 52;
        const x = middle + friend.x;
        const treat = game.treats.some(({ d }) => d > friend.d + 25 && d < friend.d + 110);
        const trap = game.obstacles.find(({ isHit, d }) => !isHit && d > friend.d + 10 && d < friend.d + 90);
        return [
          !game.shout && game.gap < 72 && game.gap > 52,
          !game.shout && friend.lane === 1 && wild.lane !== 1 && game.gap < 112 && !inWay(1, -20, 60) && { x, y: foot + 12, arrows: [[x - 24, foot + 4, -1, 0], [x + 24, foot + 4, 1, 0]] },
          !game.shout && treat && trap && { crosses: [[middle + (trap.lane - 1) * 46, foot - trap.d + friend.d - 14]] },
          state.time > 8 && game.isAligned && game.gap <= game.reach && game.endedAt === null && { x: x + (friend.lane === 2 ? -46 : 46), y: foot - 30, isPressed: true },
        ];
      };
    },

    berries() {
      const live = game.fruits.filter(({ state: at, delay }) => at !== 'gone' && at !== 'bouncing' && delay <= 0);
      const next = live.filter(({ berry }) => berry).sort((a, b) => b.y - a.y)[0];
      const cone = live.find(({ berry, y }) => !berry && y > 90);
      let target = next ? middle + next.x : state.x;
      if (cone && Math.abs(middle + cone.x - target) < 34) target += target > middle + cone.x ? 34 : -34;
      glide(target, height - 18, 0.34);
      game.move({ x: state.x, y: state.y });
      return () => {
        const { basket, fruits } = game;
        const ripe = fruits.find(({ berry, state: at, age, x, y }) => berry && at === 'hanging' && age > 0.2 && y > 46 && Math.abs(middle + x - basket) > 24);
        const trap = fruits.find(({ berry, state: at, y, x }) => !berry && at === 'falling' && y > height - 75 && y < height - 45 && Math.abs(middle + x - basket) > 26);
        const side = ripe && Math.sign(middle + ripe.x - basket);
        return [
          game.pile.length >= 7 && game.cheer > 0.3,
          ripe && game.pops.length === 0 && { x: basket, y: height - 16, arrows: [[basket + side * 30, height - 20, side, 0], [middle + ripe.x, ripe.y + 8, 0, 1]] },
          trap && game.pops.length === 0 && { crosses: [[middle + trap.x + 16, trap.y - 6]] },
        ];
      };
    },

    ball() {
      const { x, y } = game.contact;
      const left = game.flight - game.phaseTime;
      // La cinquième balle est touchée trop tard : on voit ce que cela coûte.
      const isLate = game.returns === 4 && game.balls === 3;
      if (game.phase === 'coming') glide(x, y, isLate ? 0.05 : 0.32);
      game.move({ x: state.x, y: state.y });
      if (game.phase === 'coming' && !isLate && state.wait <= 0 && left < (game.returns % 3 === 1 ? 0.12 : 0.05)) {
        Object.assign(state, { x, y, wait: 0.4 });
        game.press({ x, y });
      }
      return () => {
        const { ball, phaseTime: time } = game;
        return [
          game.phase === 'coming' && game.returns === 0 && time > game.flight * 0.35,
          game.phase === 'coming' && game.returns === 2 && game.flight - time < 0.16,
          game.phase === 'going' && game.returns === 1 && time > 0.15,
          game.phase === 'coming' && game.shot.height > 90 && time > game.flight * 0.5 && ball.y - ball.z > 48,
          game.phase === 'lost' && time > 0.2,
        ];
      };
    },

    vine() {
      const { swing, spot } = game;
      const vine = game.vines[game.held];
      // Une liane usée juste avant une toile : les deux pièges sur la même image.
      if (vine.web && vine.kind === 'plain') vine.kind = 'worn';
      // Le premier lâcher est bon sans être parfait.
      if (game.phase === 'swinging' && state.wait <= 0 && game.isGoodTime && game.isPerfectTime !== (game.best === 0)) {
        state.wait = 0.3;
        game.press();
      }
      return () => {
        const { web, kind } = game.vines[game.held];
        const isClose = spot && swing.spin > 0 && spot.angle - swing.angle > 0.12 && spot.angle - swing.angle < 0.34;
        return [
          game.phase === 'flying' && !game.shout && game.phaseTime > 0.16,
          game.phase === 'swinging' && !game.shout && game.time > 2.2 && isClose && { x: middle + 34, y: height - 66, isPressed: true },
          game.phase === 'riding' && game.ride === 'rush' && game.phaseTime > 0.2,
          game.phase === 'swinging' && !game.shout && web !== null && kind === 'worn' && game.spot !== null && game.hand.x - game.view > 40,
        ];
      };
    },

    surf() {
      state.isShort ??= Boolean((game.ride = 11));
      glide(middle + 40, height - 34, 0.2);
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
      return () => {
        const seen = (kind) => game.things.filter((thing) => thing.kind === kind && game.screenX(thing.d) > game.x + 20 && game.screenX(thing.d) < width - 14);
        const [leaper] = seen('leaper');
        const isQuiet = game.banner > 2;
        return [
          isQuiet && game.phase === 'riding' && seen('star').length >= 3,
          isQuiet && game.phase === 'riding' && state.isHolding && game.vy < -60 && !game.things.some(({ kind, d }) => kind === 'rock' && game.screenX(d) < game.x + 20) && { x: state.x, y: state.y, isPressed: true, arrows: [[game.x + 4, game.y - 44, 0, -1]] },
          isQuiet && game.phase === 'flying' && game.spun > 1.8 && game.spun < 4.4 && { x: state.x, y: state.y, isPressed: true },
          isQuiet && leaper?.leap > 0.8 && leaper.leap < 1.6 && { crosses: [[game.placeOf(leaper).x, game.placeOf(leaper).y - 16]] },
        ];
      };
    },

    fishing() {
      if (game.phase === 'idle') {
        const [fish] = game.fishes.filter((one) => one.mode === 'roam').sort((a, b) => Math.hypot(a.x - middle, a.y - 100) - Math.hypot(b.x - middle, b.y - 100));
        if (fish) {
          const spot = { x: fish.x + Math.cos(fish.heading) * 30, y: fish.y + Math.sin(fish.heading) * 30 };
          glide(spot.x, spot.y, 0.22);
          game.move({ x: state.x, y: state.y });
          state.isReady = game.phaseTime > 1.4 && Math.hypot(spot.x - state.x, spot.y - state.y) < 12;
          if (state.isReady && state.taken.includes(1)) {
            hold(true);
            hold(false);
          }
        }
      } else if (game.phase === 'bite') hold(game.phaseTime > 0.3);
      else if (game.phase === 'reeling') {
        // Chaque prise se débat au moins une fois : c'est le geste à montrer.
        if (state.prize !== game.caught.length) game.calm = 0.9;
        state.prize = game.caught.length;
        hold(!game.isFighting && game.tension < (state.isHolding ? 0.72 : 0.4));
      } else hold(false);
      return () => {
        // La main se pose de l'autre côté du ponton, sans rien cacher.
        const aside = { x: game.float.x > middle ? 46 : width - 46, y: height - 78 };
        return [
          game.phase === 'shown' && game.phaseTime > 0.4,
          game.phase === 'idle' && state.isReady && { x: state.x, y: state.y },
          game.phase === 'bite' && game.phaseTime > 0.15 && { ...aside, isPressed: true },
          game.phase === 'reeling' && !game.isFighting && !game.isRestless && state.isHolding && game.phaseTime > 0.4 && { ...aside, isPressed: true },
          game.phase === 'reeling' && game.isFighting && game.phaseTime > 0.8 && aside,
        ];
      };
    },

    treasure() {
      // De plus en plus près du premier trésor ; le suivant, trouvé en deux coups malgré la vague ; le dernier, au milieu.
      const { plot, left } = game;
      const corner = game.cornerOf(plot);
      const [goal] = plot.treasures;
      if (state.rank !== game.rank) Object.assign(goal, [{ x: 24, y: plot.height * 0.4 }, { y: plot.height * 0.7 }, { x: plot.width / 2, y: plot.height * 0.6 }][game.rank]);
      state.rank = game.rank;
      const wanted = [[150, 96, 56, 30, 3], [58, 3]][game.rank]?.[plot.holes.length] ?? 3;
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
      const isWaiting = game.rank === 1 && plot.strokes === 1 && !state.taken.includes(4);
      if (game.phase === 'digging' && state.wait < 0.5 && !isWaiting) glide(at.x, at.y, 0.45);
      else glide(width - 24, height - 60, 0.3);
      game.move({ x: state.x, y: state.y });
      if (game.phase === 'digging' && state.wait <= 0 && !isWaiting) game.press(at);
      return () => {
        const { holes } = game.plot;
        const isShown = game.phase === 'prize' && game.phaseTime > 0.4;
        return [
          isShown && game.rank === 2,
          new Set(holes.map(({ clue }) => clue)).size === 4 && holes.at(-1).age > 1.1,
          game.phase === 'digging' && holes.at(-1)?.prints.length >= 4,
          isShown && game.rank === 1,
          game.flood > 0.5 && game.flood < 0.8,
        ];
      };
    },
  };

  state.time += SECONDS;
  state.wait -= SECONDS;
  const moments = players[id]();
  for (let i = 0; i < 2; i++) window.step(SECONDS * 500);
  const pages = moments();
  const page = pages.findIndex((moment, i) => moment && !state.taken.includes(i));
  if (page >= 0) {
    state.taken.push(page);
    window.point(pages[page]);
  }
  return { page: page + 1, left: pages.length - state.taken.length };
}

const browser = await chromium.launch();
await Promise.all((process.argv[2] ? [process.argv[2]] : Object.keys(GAMES)).map(async (id) => {
  const { wild, extra = 0, ...game } = GAMES[id];
  const size = { width: WIDTH + extra, height: BAR + HEIGHT };
  const scale = ZOOM / DENSITY;
  const page = await browser.newPage({ viewport: { width: size.width * scale, height: size.height * scale }, deviceScaleFactor: DENSITY });
  page.on('pageerror', (error) => console.log(id, error.message));
  await page.addInitScript(holdTime);
  if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
  await page.route('**/data/biome_*.json*', async (route) => {
    const json = await (await route.fetch()).json();
    json.species = [{ id: wild, rarity: 'common' }];
    await route.fulfill({ json });
  });
  await page.goto(URL_PAGE);
  await page.waitForFunction(() => window.ranch?.roster);
  await page.getByText('Passer le tuto').click();
  await page.waitForTimeout(1200);
  await page.evaluate(addHand, size);
  await page.evaluate(prepare, { id, friend: FRIEND, zoom: ZOOM, ...game });
  await page.addStyleTag({ content: '.toasts, .play__bar, .zoom { display: none !important; } .play__shout { animation: none !important; }' });
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.waitForTimeout(800);
  for (let turn = 0, left = 1; left > 0; turn++) {
    if (turn > MAX_TURNS) {
      console.log(id, `: il manque ${left} image(s)`);
      break;
    }
    const shot = await page.evaluate(play, { id, zoom: ZOOM, ...size });
    left = shot.left;
    if (!shot.page) continue;
    const input = await page.screenshot({ clip: { x: 0, y: BAR * scale, width: WIDTH * scale, height: HEIGHT * scale } });
    const output = `public/assets/ui/tuto_${id}_${shot.page}.webp`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-c:v', 'libwebp', '-lossless', '1', '-quality', '100', '-compression_level', '6', output], { input });
    console.log(output);
  }
}));
await browser.close();
