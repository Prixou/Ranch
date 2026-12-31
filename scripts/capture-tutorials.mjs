/**
 * Prend les images du tutoriel des mini-jeux, une par page, pendant une vraie partie jouée toute seule :
 *   npm run dev -- --port 4310   puis   node scripts/capture-tutorials.mjs [un jeu : hide, race, guess…] [duo : sa page à deux inséparables]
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
  race: { code: 'chase/Chase', wild: 'pokemon_0133', character: 'fast', biome: 'forest', reputation: 0, seed: 5 },
  hide: { wild: 'pokemon_0133', character: 'shy', biome: 'forest', reputation: 0, seed: 11, at: { x: 1552, y: 254 } },
  berries: { code: 'berries/BerryCatch', wild: 'pokemon_0010', character: 'greedy', biome: 'forest', reputation: 0, seed: 3 },
  ball: { code: 'ball/BallRally', wild: 'pokemon_0133', character: 'playful', biome: 'forest', reputation: 12, seed: 4 },
  vine: { code: 'vine/VineSwing', wild: 'pokemon_0010', character: 'playful', biome: 'forest', reputation: 12, seed: 8 },
  rings: { code: 'rings/RingFlight', wild: 'pokemon_0098', character: 'cheerful', biome: 'beach', reputation: 110, seed: 9 },
  dance: { code: 'dance/SandDance', wild: 'pokemon_0054', character: 'cheerful', biome: 'beach', reputation: 110, seed: 12, isWide: true },
  smash: { code: 'smash/RockSmash', wild: 'pokemon_0074', character: 'fast', biome: 'mountain', reputation: 260, seed: 3 },
  climb: { code: 'climb/WallClimb', wild: 'pokemon_0231', character: 'shy', biome: 'mountain', reputation: 260, seed: 5 },
  bridge: { code: 'bridge/RopeBridge', wild: 'pokemon_0231', character: 'greedy', biome: 'mountain', reputation: 260, seed: 7 },
  slide: { code: 'slide/SnowSlide', wild: 'pokemon_0225', character: 'fast', biome: 'snow', reputation: 9000, seed: 4, isWide: true },
  cart: { code: 'cart/MineCart', wild: 'pokemon_0104', character: 'fast', biome: 'cave', reputation: 9000, seed: 2, isWide: true },
  fight: { code: 'fight/SnowballFight', wild: 'pokemon_0363', character: 'shy', biome: 'snow', reputation: 9000, seed: 5, isWide: true },
  herd: { code: 'herd/FlockDrive', wild: 'pokemon_0179', character: 'cheerful', biome: 'mountain', reputation: 900, seed: 9, isVast: true },
  surf: { code: 'surf/SurfRide', wild: 'pokemon_0393', character: 'fast', biome: 'beach', reputation: 40, seed: 5 },
  treasure: { code: 'treasure/TreasureHunt', wild: 'pokemon_0054', character: 'curious', biome: 'beach', reputation: 40, seed: 6, extra: 8 },
  skate: { code: 'skate/LakeSkate', wild: 'pokemon_0363', character: 'greedy', biome: 'snow', reputation: 9000, seed: 11, isWide: true },
  lamp: { code: 'lamp/LanternWalk', wild: 'pokemon_0050', character: 'shy', biome: 'cave', reputation: 9000, seed: 4, isWide: true },
  echo: { code: 'echo/CrystalEcho', wild: 'pokemon_0200', character: 'greedy', biome: 'cave', reputation: 9000, seed: 6, isWide: true },
  arm: { code: 'arm/HeadPush', wild: 'pokemon_0498', character: 'fast', biome: 'volcano', reputation: 9000, seed: 3, isWide: true },
  floor: { code: 'floor/LavaFloor', wild: 'pokemon_0004', character: 'shy', biome: 'volcano', reputation: 9000, seed: 8, isWide: true },
  bricks: { code: 'bricks/BlockBreaker', wild: 'pokemon_0155', character: 'greedy', biome: 'volcano', reputation: 9000, seed: 5, isWide: true },
  fishing: { code: 'fishing/Fishing', wild: 'pokemon_0054', character: 'greedy', biome: 'beach', reputation: 40, seed: 21 },
  // Les duels des champions : `won` est le trophée déjà gagné, qui fixe le palier.
  harvest: { code: 'champions/harvest/HarvestDuel', biome: 'forest', reputation: 9000, seed: 4, isWide: true },
  hunt: { code: 'champions/hunt/BuriedDuel', biome: 'beach', reputation: 9000, seed: 6, isWide: true },
  summit: { code: 'champions/summit/SummitDuel', biome: 'mountain', reputation: 9000, seed: 5, won: 'bronze', isWide: true },
  song: { code: 'champions/song/SongDuel', biome: 'cave', reputation: 9000, seed: 6, isWide: true },
  siege: { code: 'champions/siege/SiegeDuel', biome: 'snow', reputation: 9000, seed: 5, won: 'bronze', isWide: true },
  collapse: { code: 'champions/collapse/CollapseDuel', biome: 'volcano', reputation: 9000, seed: 8, won: 'silver', isWide: true },
  ...Object.fromEntries(Object.entries({ guess: ['GuessWho', 12], claw: ['PlushClaw', 3], whack: ['WhackMole', 5], bumper: ['BumperCars', 21], cans: ['CanKnock', 2], balloons: ['BalloonPop', 7], striker: ['HighStriker', 1], cups: ['CupShuffle', 4], pinball: ['PinballTable', 9], pusher: ['CoinPusher', 6], hoops: ['HoopShots', 3] }).map(([id, [name, seed]]) => [id, { code: `fair/${id}/${name}`, biome: 'fair', reputation: 1270, seed, isWide: true }])),
};
/** À deux inséparables : le second, et ce qui change par rapport à la partie seul. */
const PAIRS = {
  hide: { mate: 'pokemon_0043', at: { x: 1552, y: 254 }, isVast: true },
  ball: { mate: 'pokemon_0043' },
  bridge: { mate: 'pokemon_0074' },
  treasure: { mate: 'pokemon_0098' },
  fight: { mate: 'pokemon_0225', seed: 11 },
  echo: { mate: 'pokemon_0041' },
  bricks: { mate: 'pokemon_0218' },
};
/** Un stand de la fête, la Glissade ou le Wagonnet ont besoin de place : on le voit de plus loin, en 800 × 720 lui aussi. */
const STAND = { width: 268, height: 270, zoom: 3 };
/** Tout un pré, d'encore plus loin (`isVast`). */
const FIELD = { zoom: 2, width: 400, height: 390 };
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
async function prepare({ id, code, character, biome, reputation, at, seed, friend, zoom, mate, won }) {
  window.step(0);
  let last = seed;
  Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  const { ranch } = window;
  ranch.changeSettings({ learnedGames: [id], learnedDuos: [id], sandbox: true });
  ranch.knows = () => true;
  ranch.adopt(friend, false);
  ranch.changeSettings({ sandbox: false });
  // Ni travaux, ni balle à gagner : rien n'interrompt la partie.
  Object.assign(ranch.agenda, { repairs: 3, memories: 3, hasBall: true });
  ranch.centre.reputation = reputation;
  // De quoi payer la partie.
  ranch.centre.money = Math.max(ranch.centre.money, 1000);
  ranch.fair.money = Math.max(ranch.fair.money, 1000);
  // Les deux machines se jouent avec un ticket ou un seau, déjà en poche.
  if (['claw', 'pusher'].includes(id)) ranch.fair.buyToken(id);
  ranch.explore(ranch.content.biomes.find((other) => other.id === biome));
  const { outing } = ranch;
  const isDuel = code?.startsWith('champions/');
  if (isDuel) {
    ranch.centre.medals = { ...Object.fromEntries(ranch.content.biomes.find((other) => other.id === biome).games.map((game) => [game, 'gold'])), ...(won && { [id]: won }) };
    for (const { species } of [ranch.roster.all[0], outing.champion].map((one) => ({ species: ranch.content.species.get(one.speciesId ?? one.record.speciesId) }))) await ranch.sprites.whenReady(species, false);
  }
  const first = outing.wild.find(({ creature }) => !mate || creature.speciesId !== mate);
  const second = mate && outing.wild.find(({ creature }) => creature.speciesId === mate);
  if (second) Object.assign(first, { mate: second.creature.uid, game: id }) && Object.assign(second, { mate: first.creature.uid, game: id });
  for (const other of [...outing.wild]) if (other !== first && other !== second) {
    if (mate) delete other.mate;
    outing.leave(other.creature.uid);
  }
  for (const one of [first, second]) if (one) {
    Object.assign(one.creature, { character, variant: false });
    Object.assign(outing.world.findActor(one.creature.uid), at);
  }
  if (code) {
    const { Stage } = await import('/src/minigames/stage.ts');
    Stage.prototype.fit = function () {
      this.resize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, zoom);
    };
    const [, file, name] = code.match(/(.+)\/(.+)/);
    const { prototype } = (await import(`/src/minigames/${file}.ts`))[name];
    const { update } = prototype;
    prototype.update = function (dt) {
      window.minigame = this;
      return update.call(this, dt);
    };
  }
  if (isDuel) ranch.events.emit('wildApproached', { uid: outing.champion.uid });
  else if (['vine', 'rings', 'herd'].includes(id) || !first) ranch.events.emit('attractionChosen', { game: id, friendUid: ranch.roster.all[0].uid });
  else ranch.events.emit('wildApproached', { uid: first.creature.uid });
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
function play({ id, width, height, zoom, isDuo, only }) {
  const { ranch } = window;
  const game = id === 'hide' ? ranch.outing.search : window.minigame;
  if (!game) {
    window.step(40);
    return { page: 0, left: 1 };
  }
  const state = (window.state ??= { time: 0, x: width / 2, y: height - 40, wait: 0, taken: only ? [...Array(9).keys()].filter((page) => page !== only - 1) : [] });
  const SECONDS = 0.08;
  const middle = width / 2;
  const glide = (x, y, ease = 0.4) => {
    state.x += (x - state.x) * ease;
    state.y += (y - state.y) * ease;
  };
  const clampTo = (value, most) => Math.max(-most, Math.min(most, value));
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
      const [hider, other] = game.hiders;
      const { hideout, phase } = hider;
      if (isDuo) {
        // Les deux cercles sur la même image.
        if (hideout && other.hideout) camera.centerOn({ x: (hideout.x + other.hideout.x) / 2, y: (hideout.y + other.hideout.y) / 2 });
        state.near = (state.near ?? 0) + (game.phase === 'playing' ? SECONDS : 0);
        if (state.near > 1 && !state.hasPeeked) {
          state.hasPeeked = true;
          hider.peek = { side: 1, age: 0 };
        }
      } else if (phase === 'hidden' && hideout && game.phase === 'playing') {
        const goal = onScreen(hideout);
        const isNear = Math.abs(goal.x - middle) < 56 && Math.abs(goal.y - height / 2) < 50;
        if (hider.isFlushed) {
          if (hider.phaseTime > 0.8) hider.startle();
        } else if (!isNear && state.time > 1) {
          // La main fait glisser la carte le long des traces.
          const { prints } = hider.trails[0];
          state.trail = Math.min(prints.length - 1, (state.trail ?? 0) + 0.34);
          const step = onScreen(state.trail >= prints.length - 2 ? hideout : prints[Math.floor(state.trail)]);
          camera.pan((step.x - middle) * 0.16 * zoom, (step.y - height / 2) * 0.16 * zoom);
        } else if (isNear) {
          state.near = (state.near ?? 0) + SECONDS;
          if (state.near < 0.4) hider.nextClue = 9;
          else if (!state.hasPeeked) {
            state.hasPeeked = true;
            hider.peek = { side: 1, age: 0 };
          } else if (state.near > 1.9) hider.startle();
        }
      } else if (phase === 'fleeing' && hider.escapes > 0 && !hider.isReleased && hider.phaseTime > 1.1) game.snatch({ x: hider.actor.x, y: hider.actor.y - 14 });
      return () => {
        const { actor, trails } = hider;
        const at = onScreen(actor);
        const spot = onScreen(hider.hideout ?? actor);
        if (isDuo) return [hider.peek && hider.peek.age > 0.4 && { ...spot, isPressed: true }];
        const steps = trails[0]?.prints.map(onScreen).filter(({ x, y }) => x > 12 && x < width - 12 && y > 30 && y < height - 70) ?? [];
        return [
          hider.caught === 1 && hider.phase === 'caught' && hider.phaseTime > 0.3 && actor.z < 3,
          game.phase === 'playing' && hider.phase === 'hidden' && !hider.isFlushed && steps.length > 7 && { x: middle, y: height - 50, isPressed: true, arrows: [[middle - 24, height - 50, -1, 0], [middle + 24, height - 50, 1, 0]] },
          hider.peek && hider.peek.age > 0.4 && { ...spot, isPressed: true },
          hider.phase === 'fleeing' && hider.escapes === 0 && hider.phaseTime > 1.3 && { x: at.x + 9, y: at.y + 9, isPressed: true },
          hider.phase === 'hidden' && hider.isFlushed && hider.phaseTime > 0.1 && { x: spot.x, y: spot.y + 6, isPressed: true },
        ];
      };
    },

    race() {
      const { friend, wild } = game;
      if (!state.isShort) wild.d = friend.d + 120;
      state.isShort = true;
      if (!state.hasRolled && state.time > 5.5) state.hasRolled = game.launchBoulder();
      const inWay = (lane, from, to) => [...game.obstacles, ...game.boulders].some((other) => !other.isHit && other.lane === lane && other.d > friend.d + from && other.d < friend.d + to);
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
          !game.shout && game.boulders.some(({ d, lane }) => lane !== friend.lane && d > friend.d + 55 && d < friend.d + 105) && {},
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
          game.wave === 3 && fruits.slice(-7).filter(({ state: at, y }) => at === 'falling' && y > 50 && y < height - 40).length > 2 && {},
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
      const ahead = game.vines[game.held + 1];
      if (state.taken.length === 3 && ahead && !vine.web && game.phase === 'swinging') vine.web = { x: vine.x + (ahead.x - vine.x) / 2 + 4, y: (vine.y + ahead.y) / 2 + 40 };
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

    rings() {
      const next = game.rings.filter(({ state: at, d }) => at === 'ahead' && d > game.reach + 4).sort((a, b) => a.d - b.d)[0];
      if (next) glide(middle + game.ringX(next), height * 0.72, 0.5);
      game.move({ x: state.x, y: state.y });
      return () => {
        const seen = (kind) => game.rings.find((ring) => ring.kind === kind && ring.state === 'ahead' && game.screenY(ring.d) > 58 && game.screenY(ring.d) < game.y - 34);
        const at = { x: middle + game.x, y: game.y };
        const isQuiet = game.time > 2 && game.dazed <= 0;
        return [
          game.time > 1.4 && game.rings.some(({ state: at, age }) => at === 'taken' && age < 0.14) && (seen('coral') || seen('blue')),
          isQuiet && seen('coral') && { x: at.x + 4, y: at.y + 34, arrows: [[at.x - 34, at.y + 6, -1, 0], [at.x + 34, at.y + 6, 1, 0]] },
          isQuiet && seen('gold') && (seen('coral') || seen('blue')) && {},
          game.rush > 1 && game.rush < 3.6 && !game.shout && {},
          isQuiet && game.rush <= 0 && game.multiplier > 1 && game.hurdles.some(({ kind, d }) => kind === 'spire' && game.screenY(d) > 50 && game.screenY(d) < height * 0.6) && {},
        ];
      };
    },

    dance() {
      const next = game.notes.find(({ kind, result, beat }) => kind !== 'crab' && result === null && beat > game.now - 0.1);
      const spinning = game.roundel;
      // En facile, aucun Krabby ne vient : on en glisse un pour sa page.
      if (game.now > 20 && !state.hasCrab) {
        const later = game.notes.find(({ kind, result, beat }) => kind === 'step' && result === null && beat > game.now + 3);
        if (later) state.hasCrab = Boolean((later.kind = 'crab'));
      }
      if (spinning && Math.random() < 0.3) game.tap('up');
      if (next && !spinning) {
        const { x, y } = game.placeOf(next.side);
        glide(x, y + 8, 0.5);
        if (next.beat - game.now < 0.04) game.press({ x, y });
      }
      return () => {
        const near = game.notes.filter(({ beat, result }) => result === null && beat > game.now && beat < game.now + 3);
        return [
          game.now > 0.5 && near.length > 3 && game.hopAge > 0.2 && { x: state.x, y: state.y },
          game.combo > 8 && game.hopAge > 0.03 && game.hopAge < 0.1 && { x: state.x, y: state.y, isPressed: true },
          spinning && spinning.hits > 4 && spinning.hits < game.tier.drum && { x: state.x, y: state.y, isPressed: true },
          !spinning && near.some(({ kind, beat }) => kind === 'crab' && beat < game.now + 2) && near.some(({ kind }) => kind !== 'crab') && { x: state.x, y: state.y },
        ];
      };
    },

    smash() {
      // Des Voltorbe et des rochers fendus, même en facile : chaque page a son image.
      if (!state.isRich) game.tier = { ...game.tier, bomb: 0.2, slate: 0.2 };
      state.isRich = true;
      const coming = game.rocks.filter(({ state: at }) => at === 'coming').sort((a, b) => a.due - b.due);
      const next = coming.find(({ kind }) => kind !== 'bomb');
      if (next) {
        glide(game.laneX(next.lane) + 14, game.strikeY + 4, 0.5);
        if (next.due - game.time < 0.05) game.press({ x: game.laneX(next.lane), y: game.strikeY });
      }
      return () => {
        const wait = next ? next.due - game.time : 9;
        const y = (rock) => game.placeOf(rock).y;
        const bomb = coming.find((rock) => rock.kind === 'bomb' && y(rock) > height * 0.54 && y(rock) < height * 0.7);
        const isSeen = (kind) => coming.some((rock) => rock.kind === kind && y(rock) > height * 0.42 && y(rock) < height * 0.68);
        const isQuiet = game.time > 3 && game.stunned <= 0;
        return [
          isQuiet && coming.filter((rock) => y(rock) > height * 0.34).length >= 2 && game.sinceHit < 0.1,
          isQuiet && wait > 0.08 && wait < 0.3 && next.lane !== game.lane && { x: game.laneX(next.lane) + 10, y: game.strikeY + 10, isPressed: true },
          isQuiet && game.multiplier > 1 && game.sinceHit < 0.09,
          isQuiet && isSeen('geode') && {},
          isQuiet && bomb && game.sinceHit > 0.45 && { crosses: [[game.laneX(bomb.lane) + 22, y(bomb) - 14]] },
        ];
      };
    },

    climb() {
      const leads = (hold, depth) => depth === 0 || (game.rows[hold.row + 1] ?? []).some((up) => Math.abs(up.column - hold.column) <= 1 && leads(up, depth - 1));
      const ready = game.time > 1.35 && game.hopAge >= game.hopTime && game.dazed <= 0;
      const next = game.reach.filter((hold) => leads(hold, 4)).sort((a, b) => Number(b.kind === 'mushroom') - Number(a.kind === 'mushroom'))[0] ?? game.reach[0];
      const place = (hold) => game.onScreen(hold);
      if (state.taken.includes(3) && !game.tier.rocks) {
        game.tier = { ...game.tier, rocks: 1.6 };
        game.nextPebble = game.time + 0.2;
      }
      if (next) glide(place(next).x + 12, place(next).y + 14, 0.5);
      if (ready && state.wait <= 0 && next) {
        state.wait = 0.56;
        game.go(next.column - game.hold.column);
      }
      return () => {
        const isQuiet = ready && game.highest > 3;
        const trap = game.reach.find((hold) => !leads(hold, 2));
        const around = game.rows.slice(game.hold.row, game.hold.row + 3).flat();
        const pebble = game.pebbles.find(({ age }) => age > -0.6 && age < 0);
        return [
          isQuiet && game.hold.row > 8 && around.length > 4,
          isQuiet && game.reach.length > 1 && next.column !== game.hold.column && { x: place(next).x + (next.column - game.hold.column) * 14, y: place(next).y, isPressed: true },
          isQuiet && trap && game.reach.some((hold) => leads(hold, 4)) && { crosses: [[place(trap).x, place(trap).y + 8]] },
          isQuiet && around.some((hold) => hold.kind === 'mushroom' && place(hold).y > 60) && around.some(({ kind, hasBerry }) => kind === 'dirt' || hasBerry) && {},
          pebble && {},
        ];
      };
    },

    bridge() {
      // Une bourrasque arrive dès que les premières pages sont prises.
      if (state.taken.length === 3 && !game.gust) game.nextGust = 0;
      const hole = game.planks.find(({ d, gap }) => gap !== 0 && d > game.distance - (game.tail ?? 0) - 8 && d < game.distance + 120);
      const wind = game.gust && game.gust.age > 0.1 ? game.gust.way * 0.3 : 0;
      const push = Math.max(-1, Math.min(1, ((hole ? -hole.gap * 0.38 : 0) - game.lean) * 2.2 - game.drift * 0.55 - wind));
      glide(game.place.x + push * 72, height - 40, 0.8);
      game.move({ x: game.place.x + push * 72, y: state.y });
      return () => {
        const { x, y } = game.place;
        const isQuiet = game.time > 2.2 && !game.cling && game.spanAt(game.distance) === 0;
        const near = game.nextGap;
        return [
          isQuiet && near && near.d > game.distance + 60 && Math.abs(game.lean) < 0.3,
          isQuiet && !game.gust && Math.abs(game.lean) > 0.3 && { x: x - Math.sign(game.lean) * 44, y: height - 30, isPressed: true, arrows: [[x - Math.sign(game.lean) * 18, y - 44, -Math.sign(game.lean), 0]] },
          isQuiet && !game.gust && near && near.d < game.distance + 60 && near.d > game.distance + 30 && { crosses: [[middle + game.swing(near.d) + near.gap * 22, game.screenY(near.d + 14)]], arrows: [[x - near.gap * 4, y - 40, -near.gap, 0]] },
          game.gust && game.gust.age > -0.5 && game.gust.age < -0.1 && !game.cling && {},
          game.distance > game.startOf(1) - 62 && game.distance < game.startOf(1) - 40 && {},
        ];
      };
    },

    slide() {
      const gate = game.gates.find(({ state: at }) => at === 'ahead');
      let goal = gate ? gate.x : game.middleAt(game.distance);
      const near = game.things.find((one) => one.kind === 'hit' && !one.isDone && one.d > game.distance - 6 && one.d < game.distance + 110);
      const kicker = game.things.find((one) => one.kind === 'jump' && !one.isDone && one.d > game.distance && one.d < game.distance + 190);
      // Il goûte la poudreuse une fois les autres pages prises.
      const isAstray = state.taken.length === 4 && !state.taken.includes(4);
      if (near && Math.abs(near.x - goal) < 40) goal = near.x + (near.x > game.middleAt(near.d) ? -46 : 46);
      if (kicker) goal = kicker.x;
      if (isAstray) goal = game.middleAt(game.distance) + game.halfAt(game.distance) + 30;
      glide(game.screenX(goal), height - 60, 0.6);
      game.move({ x: game.screenX(goal), y: state.y });
      return () => {
        const { x, y } = game.place;
        const quiet = game.time > 2.2 && game.tumble === null;
        const next = game.gates.find(({ state: at }) => at === 'ahead');
        return [
          quiet && next && game.screenY(next.d) < height - 70 && game.rush >= 2 && {},
          quiet && game.z === 0 && Math.abs(game.vx) > 100 && { x: x + Math.sign(game.vx) * 46, y: height - 60, isPressed: true, arrows: [[x + Math.sign(game.vx) * 34, y, Math.sign(game.vx), 0]] },
          quiet && next && next.d - game.distance < 34 && next.d - game.distance > 18 && Math.abs(next.x - game.x) < 14 && game.rush >= 3 && { arrows: [[game.screenX(next.x), game.screenY(next.d) + 26, 0, 1]] },
          game.z > 26 && game.vz < 60 && {},
          quiet && isAstray && game.isOff && game.z === 0 && game.speed < 100 && { arrows: [[x - 34, y, -1, 0]] },
        ];
      };
    },

    cart() {
      const { rail } = game;
      if (state.up && game.time > state.up) {
        state.up = 0;
        game.release();
      }
      if (rail && !state.up && !game.rescue) {
        const spots = [
          ...(!rail.isRamp && rail.to < game.length ? [rail.to - 16] : []),
          ...game.hazards.filter(({ kind, x, isDone }) => kind === 'rubble' && !isDone && x > game.x).map(({ x }) => x - game.speed * 0.42),
          ...(rail.isHigh ? [] : game.rails.filter(({ isHigh, from }) => isHigh && from > game.x).map(({ from }) => from - 12)),
        ];
        if (spots.some((at) => at <= game.x && at > game.x - 10)) {
          game.press();
          state.up = game.time + 0.42;
        }
      }
      // La page de l'éboulis en dernier : s'il n'en vient pas, on en pose un devant.
      if (state.taken.length === 4 && !state.taken.includes(2) && rail && !rail.isHigh && !rail.isRamp && rail.to > game.x + 420 && !game.hazards.some(({ x }) => x > game.x && x < game.x + 420)) {
        game.hazards.push({ kind: 'rubble', x: game.x + 240, y: game.heightOn(rail, game.x + 240), isDone: false });
      }
      return () => {
        const { x, y } = game.place;
        const flying = !rail && game.hasJumped;
        const stone = game.hazards.find((one) => one.kind === 'rubble' && one.x > game.x && one.x < game.x + 130);
        const bats = game.hazards.filter((one) => one.kind === 'bat' && one.x > game.x - 30 && one.x < game.x + 150);
        return [
          game.time > 4 && rail && game.points > 5 && {},
          flying && game.vy < -60 && game.vy > -200 && { x: x + 40, y: height - 70, isPressed: true, arrows: [[x, y - 58, 0, -1]] },
          flying && stone && stone.x < game.x + 90 && {},
          rail && bats.length === 2 && {},
          rail?.isHigh && game.x > rail.from + 60 && {},
        ];
      };
    },

    fight() {
      const { spots, balls, hero } = game;
      const fort = game.fortOf(hero);
      const shown = spots.filter((spot) => spot.state === 'up' && spot.rise > 0.9 && Math.abs(spot.x - width / 2) < width * 0.36);
      const isAttacked = balls.some(({ at }) => at === hero);
      // La grosse boule attend que la page de l'abri soit prise.
      const wantsBig = state.taken.includes(2) && !state.taken.includes(3);
      if (game.held === null) {
        const spot = shown[0];
        if (spot && !isAttacked && (isDuo || state.taken.includes(0)) && game.time - hero.threwAt > 0.5) {
          const { x, y } = game.bodyOf(spot);
          game.press({ x, y });
          state.x = x + 4;
          state.y = y + 6;
        }
      } else if (isAttacked || game.held > (isDuo ? 1.6 : wantsBig ? 1.1 : 0.5)) game.release();
      return () => {
        const { held, aim } = game;
        const theirs = balls.find(({ at, age, flight }) => at !== null && age > flight * 0.55 && age < flight * 0.75);
        return [
          game.time > 2 && shown.length > 0 && {},
          held !== null && held > 0.3 && held < 0.6 && hero.rise === 1 && { x: aim.x + 5, y: aim.y + 6, isPressed: true },
          theirs && hero.rise === 0 && { arrows: [[fort.x + 30, fort.y - 16, 0, 1]] },
          game.isBig && hero.rise === 1 && { x: aim.x + 5, y: aim.y + 6, isPressed: true },
          game.streak >= 3 && spots.some(({ state: at, age }) => at === 'hit' && age > 0.15 && age < 0.4) && {},
        ];
      };
    },

    skate() {
      const { spot, berries, time } = game;
      // Il tourne autour de la grappe la plus proche.
      if (!state.goal || state.goal.until < time) {
        const near = (berry) => berries.filter((one) => Math.hypot(one.x - berry.x, one.y - berry.y) < 46);
        const [best] = berries.filter(({ x, y }) => game.isFree({ x, y }, 62)).sort((a, b) => near(b).length - near(a).length || a.x - b.x);
        const group = best ? near(best) : [];
        const mean = (key) => group.reduce((sum, one) => sum + one[key], 0) / group.length;
        if (best) state.goal = { x: mean('x'), y: mean('y') - 5, count: group.length, r: Math.max(24, ...group.map((one) => Math.hypot(one.x - mean('x'), one.y - mean('y')) + 18)), until: time + 5 };
      }
      const { goal } = state;
      if (goal) {
        const angle = Math.atan2(spot.y - goal.y, spot.x - goal.x) + 0.9;
        Object.assign(state, { x: goal.x + Math.cos(angle) * goal.r * 1.12, y: goal.y + Math.sin(angle) * goal.r * 1.12 });
        game.move(state);
      }
      return () => {
        const [well] = game.wells;
        const loop = game.loops.find(({ age }) => age < 0.12);
        return [
          game.trail.length > 12 && {},
          game.trail.length > 16 && { x: state.x, y: state.y + 6 },
          loop && goal && { x: spot.x + 6, y: spot.y + 12 },
          loop?.isRich && game.freed > 4 && {},
          game.trail.length > 8 && { crosses: [[well.x, well.y - 4]] },
        ];
      };
    },
    lamp() {
      const on = ({ x, y }) => game.onScreen({ x, y });
      const { spot, line, littles, exit, cave } = game;
      // Un chemin de case en case, comme on contournerait les parois.
      if (!state.path || state.path.until < game.time) {
        const lost = littles.filter(({ state: way }) => way === 'lost').sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y));
        const goal = line.length >= 3 || !lost.length ? { x: exit.x, y: exit.y + 26 } : lost[0];
        const cell = ({ x, y }) => [Math.round(x / 12), Math.round(y / 12)];
        const [end, start] = [cell(goal), cell(spot)];
        const from = new Map([[`${start}`, null]]);
        const queue = [start];
        let found = null;
        while (queue.length && !found) {
          const at = queue.shift();
          if (Math.abs(at[0] - end[0]) < 2 && Math.abs(at[1] - end[1]) < 2) found = at;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const next = [at[0] + dx, at[1] + dy];
            if (from.has(`${next}`) || Math.abs(next[0]) > 90 || Math.abs(next[1]) > 80 || cave.distance(next[0] * 12, next[1] * 12) > -9) continue;
            from.set(`${next}`, at);
            queue.push(next);
          }
        }
        const steps = [goal];
        for (; found; found = from.get(`${found}`)) steps.unshift({ x: found[0] * 12, y: found[1] * 12 });
        state.path = { steps, until: game.time + 0.5 };
      }
      const { steps } = state.path;
      while (steps.length > 1 && Math.hypot(steps[0].x - spot.x, steps[0].y - spot.y) < 24) steps.shift();
      const aim = on(steps[0]);
      Object.assign(state, aim);
      game.move(aim);
      return () => {
        const eyes = littles.find((one) => one.state === 'lost' && Math.hypot(one.x - spot.x, one.y - spot.y) > 92 && on(one).x > 24 && on(one).x < width - 24 && on(one).y > 60 && on(one).y < height - 44);
        const door = on(exit);
        const shroom = game.shrooms.map(on).find(({ x, y }) => x > 40 && x < width - 40 && y > 70 && y < height - 40);
        const isClear = game.time > 2.2;
        return [
          isClear && line.length > 1 && {},
          isClear && game.speed > 60 && { x: state.x + 4, y: state.y + 12 },
          isClear && eyes && { x: on(eyes).x + 5, y: on(eyes).y + 4 },
          line.length > 1 && door.y > 84 && door.y < height - 60 && { arrows: [[door.x, door.y - 8, 0, -1]] },
          isClear && shroom && { x: shroom.x, y: shroom.y - 8 },
        ];
      };
    },
    echo() {
      const { waves } = game;
      let hit = null;
      for (const wave of waves) for (const note of wave.notes) if (!note.isDone && game.lateness(wave, note) > -0.05) {
        hit = { x: note.crystal.x, y: note.crystal.y - 16 };
        game.press(hit);
        state.hits = (state.hits ?? 0) + 1;
      }
      if (hit) Object.assign(state, hit);
      return () => {
        const [wave] = waves;
        const soon = wave?.notes.find((note) => !note.isDone && game.lateness(wave, note) > -0.45);
        return [
          wave && wave.radius > 60 && {},
          wave && wave.radius > 34 && wave.radius < 60 && {},
          soon && { x: soon.crystal.x, y: soon.crystal.y - 12 },
          hit && { ...hit, isPressed: true },
          game.shine > 0.55 && wave && wave.radius > 60 && {},
        ];
      };
    },
    arm() {
      const { beat, contact } = game;
      const place = { x: middle, y: height - 40 };
      let isHit = false;
      if (state.taken.includes(2) && state.hasCharged && game.phase === 'fight' && !state.hasPuffed && game.lead > 0.25) {
        state.hasPuffed = true;
        Object.assign(game, { breath: 0, tired: 2 });
      }
      if (game.phase === 'fight' && beat && !beat.isDone) {
        if (!state.hasCharged && game.lead > 0.12) {
          state.hasCharged = true;
          Object.assign(beat, { kind: 'charge', age: 0.2 });
        }
        const late = beat.age - game.lengthOf(beat);
        if (beat.kind === 'charge') hold(beat.age > 0.35);
        else if (late > -0.09) {
          hold(true);
          isHit = true;
        } else hold(false);
      } else if (game.tired > 0) hold(!state.isHolding);
      else hold(false);
      return () => [
        beat?.kind === 'push' && game.lead > 0.05 && {},
        isHit && { ...place, x: contact.x + 26, y: contact.y + 14, isPressed: true },
        game.effects.shouts.some(({ text }) => text.startsWith('Coup de tête')) && {},
        game.tired > 0 && game.tired < 1.6 && state.isHolding && { ...place, isPressed: true },
        beat?.kind === 'charge' && beat.age > 0.7 && !beat.isDone && { x: contact.x + 26, y: contact.y + 14, isPressed: true },
        game.phase === 'leave' && game.hasWon && game.age > 0.25 && {},
      ];
    },
    floor() {
      const { on, columns } = game;
      const near = game.neighbours(on);
      let to = null;
      if (!game.from && game.time > 1.6 && game.time > (state.next ?? 0)) {
        const berry = columns.filter(({ fruit }) => fruit > 0).sort((a, b) => b.fruit * 40 - a.fruit * 40 + Math.hypot(a.x - on.x, a.y - on.y) - Math.hypot(b.x - on.x, b.y - on.y))[0] ?? on;
        [to] = near.filter((one) => one.state === 'firm').sort((a, b) => Math.hypot(a.x - berry.x, a.y - berry.y) - Math.hypot(b.x - berry.x, b.y - berry.y));
        if (to) {
          Object.assign(state, { x: to.x, y: to.y, next: game.time + 0.55 });
          game.press(to);
        }
      }
      const gold = columns.find(({ fruit }) => fruit === 3);
      if (!gold && game.time > 3) columns.filter((one) => one.state === 'firm' && !one.fruit && one !== on).slice(4, 5).forEach((one) => Object.assign(one, { fruit: 3, ripe: 0 }));
      return () => [
        game.points > 1 && {},
        to && { x: to.x, y: to.y, isPressed: true },
        columns.some((one) => one.state === 'under') && on.state === 'shaking' && on.age > 0.2 && { arrows: near.filter((one) => one.state === 'firm').slice(0, 3).map((one) => [one.x, one.y - 6, 0, 1]) },
        gold && gold.ripe > 0.4 && gold.ripe < 5 && gold.y < height - 60 && { x: gold.x + 2, y: gold.y - 2 },
        columns.filter((one) => one.state === 'under').length > 1 && { crosses: columns.filter((one) => one.state === 'under' && one.age > 0.3).map(({ x, y }) => [x, y + 8]) },
      ];
    },
    bricks() {
      const { balls, court, line } = game;
      const [ball] = balls.filter(({ vy }) => vy > 0).sort((a, b) => b.y - a.y);
      if (game.isReady && game.waiting > 0.5 && (isDuo || state.taken.includes(1)) && Math.abs(game.launching) > 0.35) game.launch();
      const [boon] = game.boons;
      if (game.broken > 4 && !boon && !state.taken.includes(5) && !state.hasBoon) {
        state.hasBoon = true;
        game.boons.push({ x: middle + 34, y: court.top + 120, kind: 1 });
      }
      if (game.broken > 9 && !game.lost && state.taken.includes(5)) {
        // Il en laisse filer une, pour la dernière page.
        balls.splice(1);
        if (ball) game.move({ x: ball.x < middle ? court.right : court.left, y: 0 });
      } else if (ball) {
        // Un peu de côté, pour varier les renvois.
        state.x += clampTo(ball.x + Math.sin(game.time) * 16 - state.x, 26);
        state.y = height - 20;
        game.move(state);
      }
      return () => {
        const has = (kind) => game.blocks.find((block) => block.kind === kind);
        const [idol, magma] = [has('idol'), has('magma')];
        return [
          game.broken > 2 && {},
          game.isReady && game.waiting > 0.4 && { x: game.spot + 26, y: line + 6, isPressed: true },
          ball && ball.y > line - 90 && { x: game.spot + 6, y: line + 8, arrows: [[game.spot - 44, line, -1, 0], [game.spot + 44, line, 1, 0]] },
          game.bump > 0 && { arrows: [[game.spot, line - 40, 0, -1], [game.spot + 40, line - 26, 1, 0], [game.spot - 40, line - 26, -1, 0]] },
          idol && { arrows: [idol, magma ?? has('basalt')].filter(Boolean).map(({ x, y }) => [x, y - 24, 0, 1]) },
          boon && boon.y > line - 90 && boon.y < line - 40 && { arrows: [[boon.x, boon.y + 26, 0, 1]] },
          balls.length === 0 && game.lost > 0 && game.serve < 0.7 && {},
        ];
      };
    },
    herd() {
      // Toujours derrière le plus éloigné de l'enclos ; un dormeur et Rocabot attendent leur page.
      const { fence, shepherd } = game;
      const out = game.flock.filter(({ state: at }) => at === 'out');
      const awake = out.filter(({ isAsleep }) => !isAsleep).sort((a, b) => Math.hypot(b.x, b.y - fence) - Math.hypot(a.x, a.y - fence));
      if (state.taken.length === 3 && !game.puppy) game.nextPuppy = 0;
      // La page du dormeur en dernier : s'il n'en reste pas, l'un d'eux s'assoupit.
      const isNapTime = state.taken.length === 5 && !state.taken.includes(3);
      if (isNapTime && awake.length === out.length && awake[0]) awake[0].isAsleep = true;
      const target = (isNapTime && out.find(({ isAsleep }) => isAsleep)) || (awake[0] ?? out[0]);
      if (target) {
        const far = Math.hypot(target.x, target.y - fence) || 1;
        const goal = target.isAsleep ? { x: target.x + 12, y: target.y + 10 } : { x: target.x + (target.x / far) * 38, y: target.y + ((target.y - fence) / far) * 38 };
        if (!target.isAsleep && shepherd.y < target.y) goal.x = target.x + (shepherd.x < target.x ? -58 : 58);
        glide(middle + goal.x, goal.y, 0.35);
        game.lead({ x: state.x - middle, y: state.y });
      }
      return () => {
        const quiet = game.time > 2.2 && game.pause <= 0 && !game.puppy;
        const lead = awake.find(({ x, y }) => Math.hypot(x - shepherd.x, y - shepherd.y) < 58);
        const sleeper = out.find(({ isAsleep }) => isAsleep);
        return [
          quiet && game.time > 4 && awake.length >= 3 && awake.every(({ y }) => y > fence + 50 && y < height - 40) && {},
          quiet && lead && shepherd.y > lead.y + 16 && lead.y > fence + 40 && { arrows: [[middle + lead.x, lead.y - 34, (-lead.x / Math.hypot(lead.x, lead.y - fence)) , -(lead.y - fence) / Math.hypot(lead.x, lead.y - fence)]] },
          game.group >= 3 && game.time - game.lastIn > 0.15 && game.time - game.lastIn < 0.6 && {},
          quiet && sleeper && Math.hypot(sleeper.x - shepherd.x, sleeper.y - shepherd.y) < 60 && {},
          game.puppy && game.puppy.wait < 0.6 && game.puppy.wait > 0 && {},
          quiet && awake.filter((sheep) => game.pasture.bridges.some((one) => Math.hypot(one.x - sheep.x, one.y - sheep.y) < 28)).length >= 2 && {},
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
      if (state.rank !== game.rank) Object.assign(goal, [isDuo ? { x: plot.width * 0.42, y: plot.height * 0.3 } : { x: 24, y: plot.height * 0.4 }, { y: plot.height * 0.7 }, { x: plot.width / 2, y: plot.height * 0.6 }][game.rank]);
      state.rank = game.rank;
      const wanted = [isDuo ? [64] : [150, 96, 56, 30, 3], [58, 3]][game.rank]?.[plot.holes.length] ?? 3;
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
        state.wait = plot.holes.length === 0 ? 0.9 : isDuo ? 4 : 1.55;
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

    guess() {
      const { riddle } = game;
      const at = (name) => {
        const { x, y } = game.signAt(riddle.names.indexOf(name));
        return { x: x + 80, y: y + 22, isPressed: true };
      };
      const friend = { x: game.friendAt.x + game.friendAt.width / 2, y: game.friendAt.y + 26 };
      if (riddle && game.chosen === null) {
        riddle.way = ['shadow', 'shadow', 'lamp'][game.asked] ?? 'shadow';
        if (game.asked === 3 && game.age > 0.5 && game.removed.size === 0) game.press(friend);
        else if (game.age > (game.asked === 2 ? 2.4 : 1.5)) game.press(at(riddle.species.name));
      }
      return () => {
        const isAsking = game.riddle && game.chosen === null;
        return [
          game.asked === 1 && game.chosen !== null && game.age > 0.3,
          isAsking && game.asked === 0 && game.age > 1 && at(game.riddle.species.name),
          isAsking && game.asked === 2 && game.age > 1.1,
          game.removed.size > 0 && game.chosen === null && { ...friend, isPressed: true },
        ];
      };
    },

    claw() {
      const { glass, lots } = game;
      // Une peluche en vue, un premier coup refermé trop tôt, puis un bon.
      if (!state.isSet) Object.assign(lots.reduce((a, b) => (b.y < a.y ? b : a)), { kind: 'plush', species: 'pokemon_0133' });
      state.isSet = true;
      if (game.phase === 'aim') {
        const goal = [...lots].sort((a, b) => a.y - b.y)[state.turn === 1 ? 1 : 0];
        glide(glass.x + goal.x, glass.y + 110, 0.3);
        game.move({ x: state.x, y: state.y });
        if (state.wait <= 0 && state.time > 2 && Math.abs(game.target - game.x) < 1 && Math.abs(game.swing) < 0.03) {
          game.strike();
          Object.assign(state, { turn: (state.turn ?? 0) + 1, wait: 1 });
        }
      } else if (game.phase === 'down') {
        const found = game.grab();
        if (found && (state.turn === 1 ? found.miss < 17 : found.miss < 5)) {
          game.strike();
          if (state.turn === 1) game.slipsAt = 0.35;
          else game.slipsAt = Infinity;
        }
      }
      return () => {
        const found = game.phase === 'down' && game.grab();
        return [
          game.phase === 'carry' && game.held && game.age > 0.2,
          game.phase === 'aim' && state.time > 1.6 && Math.abs(game.speed) > 40 && { x: state.x, y: state.y, isPressed: true, arrows: [[state.x - 26, state.y, -1, 0], [state.x + 26, state.y, 1, 0]] },
          found && found.miss < 8 && { x: glass.x + glass.width - 40, y: glass.y + 110, isPressed: true },
          state.turn === 1 && game.phase === 'up' && !game.held && game.age > 0.45,
          game.phase === 'aim' && state.time > 1 && Math.abs(game.speed) < 5,
        ];
      };
    },

    whack() {
      const spot = (mole) => ({ x: game.holeAt(mole.hole).x, y: game.holeAt(mole.hole).y - 18 });
      const ready = game.moles.find(({ kind, leftAt, age }) => kind !== 'friend' && leftAt === null && age > 0.4);
      if (ready && state.wait <= 0) {
        Object.assign(state, spot(ready), { wait: ready.kind === 'tough' ? 0.4 : 0.24 });
        game.press(spot(ready));
      }
      return () => {
        const out = game.moles.filter(({ leftAt, age }) => leftAt === null && age > 0.2);
        const guest = out.find(({ kind }) => kind === 'friend');
        const hit = game.blow?.isHit && game.blow.age > 0.05 && game.blow.age < 0.15;
        return [
          out.length > 1 && hit,
          game.combo > 0 && game.combo < 4 && hit && { x: state.x, y: state.y, isPressed: true },
          hit && out.some(({ kind, hits }) => kind === 'tough' && hits === 1),
          guest && !game.blow && { crosses: [[spot(guest).x, spot(guest).y - 32]] },
          game.combo === 5 && hit,
          game.parade.length > 0 && game.parade.length < 4 && out.length > 0,
        ];
      };
    },

    bumper() {
      const { me, cars } = game;
      const isTaken = (page) => state.taken.includes(page);
      const isHunted = isTaken(3) && isTaken(4) && !isTaken(5);
      const isFronting = isTaken(3) && !isTaken(4);
      const near = cars.slice(1).filter(({ mercy }) => mercy <= 0).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
      const prey = near[0] ?? me;
      const [ahead, across] = [Math.cos(prey.angle), Math.sin(prey.angle)];
      const [dx, dy] = [me.x - prey.x, me.y - prey.y];
      const facing = (dx * ahead + dy * across) / (Math.hypot(dx, dy) || 1);
      const side = dy * ahead - dx * across > 0 ? 1 : -1;
      const around = isFronting ? prey : facing < 0.1 ? prey : { x: prey.x - across * side * 60 - ahead * 40, y: prey.y + ahead * side * 60 - across * 40 };
      // Les autres le ramassent souvent avant : on en pose un devant lui.
      if (state.taken.length > 5 && me.turbo <= 0 && !isTaken(7)) game.bolt = { x: me.x + (me.x < middle ? 28 : -28), y: me.y };
      const goal = game.bolt && !isHunted && !isFronting ? game.bolt : around;
      // L'une des autres se met à le chasser.
      if (isHunted) Object.assign(near[0] ?? cars[1], { prey: me, patience: 1 }), (game.truce = 0);
      glide(goal.x, goal.y, 0.12);
      if (!isFronting && !isHunted && me.charge <= 0 && (isTaken(2) ? facing < 0 && Math.hypot(dx, dy) < 110 : game.time > 6 && Math.hypot(dx, dy) > 75 && Math.hypot(dx, dy) < 125)) game.press({ x: prey.x, y: prey.y });
      else game.move({ x: state.x, y: state.y });
      const says = (text) => game.effects.shouts.some((shout) => shout.text.startsWith(text)) && game.effects.shouts.length === 1;
      return () => [
        game.time > 5 && game.shake > 0.1 && says('Dans le dos !'),
        me.mercy <= 0 && game.time > 2 && me.dash <= 0 && game.effects.shouts.length === 0 && Math.hypot(me.vx, me.vy) > 90 && Math.hypot(state.x - me.x, state.y - me.y) > 50 && { x: state.x, y: state.y, isPressed: true },
        me.dash > 0.05 && me.dash < 0.27 && game.effects.shouts.length === 0 && { x: prey.x, y: prey.y, isPressed: true },
        game.shake > 0.02 && says('Dans le dos !'),
        says('De face'),
        cars.some((car) => game.isHunting(car) && Math.hypot(car.x - me.x, car.y - me.y) < 90) && game.effects.shouts.length === 0,
        me.mercy <= 0 && game.time > 12 && me.points > 4 && game.effects.shouts.length === 0,
        me.turbo > 0 && me.turbo < 2.7 && !game.effects.shouts.some((shout) => shout.text.startsWith('★')) && Math.hypot(me.vx, me.vy) > 90,
      ];
    },

    cans() {
      const low = game.cans.filter(({ row, isFalling }) => row === 0 && !isFalling);
      const { rest } = game;
      // Jamais à court de balles avant la dernière page.
      game.balls = Math.max(game.balls, 4);
      // Le strike se fait attendre : on lui laisse une petite pile.
      if (state.taken.length > 2 && !state.taken.includes(3) && !game.shot && game.fresh <= 0 && game.cans.length > 1) {
        game.cans.splice(0, Infinity, ...low.sort((a, b) => Math.abs(a.column) - Math.abs(b.column)).slice(0, 1));
        game.pile = 1;
      }
      const can = (game.pile === 1 ? game.cans[0] : null) ?? low.find(({ kind }) => kind === 6) ?? low.sort((a, b) => Math.abs(a.column) - Math.abs(b.column))[0];
      if (state.taken.length > 4) {
        if (game.sighted === null) game.strike();
      } else if (can && game.isOn && !game.shot && game.fresh <= 0) {
        if (!game.grip) {
          Object.assign(state, { x: rest.x, y: rest.y, held: 0 });
          game.press(rest);
        }
        const at = game.standing(can);
        const reach = (rest.y - 48) / 74;
        glide(rest.x - (at.x - rest.x) / (game.stage.width / 2 / 52), rest.y + (rest.y - at.y + 12) / reach, 0.35);
        game.move({ x: state.x, y: state.y });
        state.held += SECONDS;
        if (state.held > 1) game.release();
      }
      return () => {
        const isAiming = game.grip && state.held > 0.7;
        return [
          game.shot?.felled > 2 && game.shot.age > 0.5 && game.shot.age < 0.62,
          isAiming && game.shelf === 0 && { x: state.x, y: state.y, isPressed: true, arrows: [[state.x + 24, state.y - 8, 0, 1]] },
          isAiming && game.shelf === 1 && { x: state.x, y: state.y, isPressed: true },
          game.fresh > 0.2 && game.fresh < 0.55 && game.strikes > 0,
          game.shelf >= 2 && game.shot?.felled > 3 && game.shot.age > 0.5 && game.shot.age < 0.66,
          game.sighted !== null && game.time - game.sighted > 0.55,
        ];
      };
    },

    balloons() {
      const free = game.balloons.filter(({ kind, y }) => kind >= 0 && kind < 5 && y > 70 && y < game.lawn - 30);
      // D'abord un ballon ordinaire, ensuite ceux de la couleur demandée.
      const goal = free.find(({ kind }) => (kind === game.order.kind) === state.taken.includes(1));
      if (goal && state.wait <= 0) {
        Object.assign(state, { x: goal.x, y: goal.y, wait: 1 });
        game.press({ x: state.x, y: state.y });
      }
      return () => {
        const seen = (test) => game.balloons.find(({ kind, x, y }) => test(kind) && y > 70 && y < game.lawn - 24 && x > 30 && x < width - 30);
        const [prize, trap] = [seen((kind) => kind > 4), seen((kind) => kind < 0)];
        return [
          game.time > 6 && game.balloons.length > 10 && game.darts.length > 0,
          game.darts.at(-1)?.age > 0.2 && game.darts.at(-1).age < 0.26 && !state.taken.includes(1) && { x: state.x, y: state.y, isPressed: true },
          state.taken.includes(1) && game.order.age > 0.6 && game.balloons.length > 6 && { arrows: [[width / 2, game.beam + 60, 0, -1]] },
          prize && { arrows: [[prize.x, prize.y - 32, 0, 1]] },
          trap && { crosses: [[trap.x, trap.y - 32]] },
        ];
      };
    },

    striker() {
      game.friend.record.qualities.power = 5;
      if (game.phase === 'gauge' && game.age > 1.2 && game.gauge > 0.975) game.press();
      return () => [
        game.rung > 0.8 && game.rung < 1.1,
        game.phase === 'gauge' && game.gauge > 0.94 && { x: width - 60, y: height * 0.6, isPressed: true },
        game.phase === 'rise' && game.mark > 0.5 && game.mark < 0.9,
        game.phase === 'swing' && game.blow > 0,
      ];
    },

    cups() {
      const isWrong = game.round === 2 && game.lives === 3;
      const cup = isWrong ? (game.berry + 1) % 3 : game.berry;
      const at = game.cupAt(cup);
      if (game.phase === 'asking') {
        glide(at.x + 6, at.y - 18, 0.4);
        if (game.age > 1.1) game.press({ x: at.x, y: at.y - 20 });
      }
      return () => [
        game.phase === 'showing' && game.picked === game.berry && game.age > 0.35,
        game.phase === 'hiding' && game.age > 0.3 && game.lift(game.berry) > 36,
        game.phase === 'asking' && game.age > 0.9 && { x: state.x, y: state.y, isPressed: true },
        game.phase === 'showing' && game.picked !== game.berry && game.age > 0.6,
      ];
    },

    pinball() {
      const { ball } = game;
      const isDone = [0, 1, 2, 3, 4].every((page) => state.taken.includes(page));
      if (isDone) {
        Object.assign(game, { saver: 0, wasPlayed: true });
        game.guards.left.isReady = game.guards.right.isReady = false;
      }
      // Deux coups bien placés, pour montrer la rampe, puis le gardien.
      const staged = [3, 4].find((page) => !state.taken.includes(page));
      if (ball && [0, 1, 2].every((page) => state.taken.includes(page)) && staged && state.staged !== staged && ball.climb === null) {
        state.staged = staged;
        Object.assign(ball, [{ x: 172, y: 240, vx: 0, vy: -260 }, { x: 18, y: 300, vx: 0, vy: 60 }][staged - 3]);
      }
      const side = ball && ball.x < 107 ? 0 : 1;
      const isNear = ball && ball.vy > 0 && ball.y > 322 && ball.y < 380;
      if (isNear && !isDone && state.wait <= 0) {
        Object.assign(state, { x: side ? width - 40 : 40, y: height - 60, wait: 0.35 });
        game.press({ x: state.x, y: state.y });
      } else if (state.wait <= 0.1) game.release();
      return () => {
        const now = game.ball;
        return [
          now && now.y > 150 && now.y < 200 && game.points > 3,
          now && now.vy < -60 && now.y > 290 && now.y < 352 && (game.held.left || game.held.right) && { x: state.x, y: state.y, isPressed: true },
          game.rollers.some(({ away }) => away > 2.05),
          now && now.climb > 0.45,
          game.guards.left.leap > 0.35 && game.guards.left.leap < 0.55,
          isDone && (now ? now.y > 392 : game.wait > 0.5),
        ];
      };
    },

    pusher() {
      const { corner, stage, table, ring } = game;
      // Tout est mis en scène une fois : des lots près du bord, une médaille qui manque, des rouleaux qui s'alignent.
      if (!state.isReady) {
        Object.assign(state, { isReady: true, tapped: -9 });
        game.medals = new Set([0, 1, 3, 4, 6]);
        game.charge = 22;
        table.pieces = table.pieces.filter(({ kind }) => kind < 3);
        for (const lot of [[4, 1, -30, 124], [5, 5, 32, 112], [6, 0, 4, 90]]) table.place(...lot);
      }
      const spot = (x, z) => game.at(x, 40, z);
      if (game.isOn && state.wait <= 0 && Math.abs(game.aim - [-56, 0, 56][ring.at]) < 5) {
        game.press({ x: corner.x + 110, y: corner.y + 200 });
        game.release();
        Object.assign(state, { wait: 0.4, tapped: game.time });
      }
      if (state.taken.includes(1) && !state.isDropped) {
        state.isDropped = true;
        table.place(4, 0, 2, 175);
      }
      if (game.time > 5 && !state.isSpun && !game.spin) {
        state.isSpun = true;
        game.spin = { age: 0, result: [0, 0, 0] };
      }
      glide(corner.x + 113, corner.y + 316, 0.6);
      const capsule = table.pieces.find(({ kind, sort }) => kind === 4 && sort === 1);
      const medal = table.pieces.find(({ kind, sort }) => kind === 5 && sort === 5);
      const lit = spot([-56, 0, 56][ring.at], 8);
      const [pod, badge] = [capsule, medal].map((one) => one && spot(one.x, one.z));
      return () => [
        pod && game.poured > 0 && { arrows: [[pod.x, pod.y - 34, 0, 1]] },
        game.time - state.tapped < 0.12 && { x: state.x, y: state.y, isPressed: true },
        game.falling.some(({ isWon }) => isWon) && { arrows: [[spot(0, 170).x, spot(0, 170).y - 30, 0, 1]] },
        game.ring.glow > 0.3 && { arrows: [[lit.x, lit.y - 58, 0, 1]] },
        state.isSpun && !game.spin && game.rain.length > 2 && { arrows: [[corner.x + 113, corner.y + 82, 0, -1]] },
        badge && game.poured > 3 && { arrows: [[badge.x, badge.y - 34, 0, 1]] },
        game.poured > 5 && stage.width > 0,
      ];
    },

    hoops() {
      const { ball } = game;
      if (game.isOn && game.wait <= 0 && !game.grip && state.wait <= 0) {
        Object.assign(state, { x: ball.x, y: ball.y, held: 0 });
        game.press({ ...ball });
      } else if (game.grip) {
        state.held += 1;
        const hoop = game.hoopAt(game.time + 0.78);
        const lean = (hoop.x - ball.x + (game.made === 0 ? 26 : 0)) / (ball.y - hoop.y);
        Object.assign(state, { x: ball.x + lean * state.held * 24, y: ball.y - state.held * 24 });
        game.move({ x: state.x, y: state.y });
        if (state.held > 2) {
          game.release();
          state.wait = 0.75;
        }
      }
      return () => {
        const isIn = game.shots.some(({ age, result }) => result && result !== 'out' && age < 1);
        const hoop = game.hoopAt(game.time);
        return [
          isIn && game.made === 1,
          game.grip && state.held === 2 && { x: state.x, y: state.y, isPressed: true, arrows: [[state.x, state.y - 26, 0, -1]] },
          isIn && game.made === 2 && game.shots.some(({ age, result }) => result === 'swish' && age < 1),
          game.isGolden && game.wait <= 0 && {},
          game.isOnFire && game.shots.some(({ age }) => age > 0.3 && age < 0.5),
          game.made > 4 && !game.feint && Math.abs(hoop.x - middle) > 24 && { arrows: [[hoop.x - 44, hoop.y + 34, -1, 0], [hoop.x + 44, hoop.y + 34, 1, 0]] },
          game.feint && game.time < game.feint.start - 0.45 && game.time > game.feint.start - 0.7,
        ];
      };
    },
  };

  /** Les duels des champions. */
  Object.assign(players, {
    harvest() {
      const { fruits, his, basket } = game;
      const falling = fruits.filter(({ state: at, delay, y }) => (at === 'falling' || (at === 'hanging' && delay < 0.1)) && y < game.rim);
      const cones = falling.filter(({ berry, y }) => !berry && y > 90);
      // Une baie à lui prendre, sous son nez, dès que la page des paniers est prise.
      const wants = state.taken.includes(1) && !state.taken.includes(2) ? his.x - middle : state.x - middle;
      const next = falling.filter(({ berry }) => berry).sort((a, b) => b.y - a.y || Math.abs(a.x - wants) - Math.abs(b.x - wants))[0];
      let target = next ? middle + next.x : state.x;
      const cone = cones.find(({ x }) => Math.abs(middle + x - target) < 30);
      if (cone) target += target > middle + cone.x ? 34 : -34;
      glide(target, height - 18, 0.4);
      game.move({ x: state.x, y: state.y });
      // Une pomme de pin qu'il n'a pas vue venir.
      const trap = !state.taken.includes(3) && cones.find(({ x }) => Math.abs(middle + x - his.x) < 60 && Math.abs(middle + x - basket) > 40);
      if (trap) Object.assign(his, { goal: middle + trap.x, thought: 1 });
      return () => {
        const pair = fruits.filter(({ berry, state: at, y }) => berry && at === 'falling' && y > 60 && y < game.rim - 20);
        const prize = pair.find(({ x, y }) => y > 100 && Math.abs(middle + x - his.x) < 34 && Math.abs(middle + x - basket) < 34);
        const side = next && Math.sign(middle + next.x - basket);
        const isFree = game.pops.length === 0 && game.charge <= 0;
        return [
          game.caught > 4 && his.count > 3 && isFree && Math.abs(basket - his.x) > 60 && pair.length > 0,
          isFree && pair.length > 1 && Math.abs(basket - his.x) > 56 && Math.abs(middle + next.x - basket) > 8 && { x: basket, y: height - 16, arrows: [[basket + side * 32, height - 20, side, 0]] },
          isFree && prize && Math.abs(basket - his.x) < 40 && { x: basket, y: height - 16, arrows: [[middle + prize.x, prize.y - 26, 0, 1]] },
          his.dazed > 0.2 && his.dazed < 0.52 && {},
        ];
      };
    },

    hunt() {
      const { plot, left, mine, his } = game;
      const corner = game.cornerOf(plot);
      const [goal] = plot.treasures;
      if (state.rank !== game.rank) Object.assign(goal, game.rank === 0 && { x: plot.width * 0.66, y: plot.height * 0.6 });
      state.rank = game.rank;
      // Deux trésors partout : le grand coffre départage.
      if (game.rank === 0 && state.taken.includes(0) && mine.length === 0) {
        mine.push(1);
        his.push(2, 3);
        game.rank = 3;
      }
      const mark = `${game.rank}-${plot.holes.length}`;
      const count = plot.holes.length;
      if (state.mark !== mark && game.turn === 'mine') {
        state.mark = mark;
        const wanted = game.rank === 0 ? [110, 74, 40, 3][Math.floor(count / 2)] ?? 3 : 3;
        const wrong = (x, y) => Math.abs(Math.hypot(goal.x - x, goal.y - y) - wanted);
        let best = Infinity;
        for (let x = 16; x < plot.width - 16; x += 4) for (let y = 14; y < plot.height - 10; y += 4) {
          const isFree = plot.rocks.every((rock) => Math.hypot(rock.x - x, rock.y - y) > 26) && plot.holes.every((hole) => Math.hypot(hole.x - x, hole.y - y) > 26);
          if ((wanted < 5 || isFree) && wrong(x, y) < best) [best, state.dig] = [wrong(x, y), { x, y }];
        }
        state.wait = 2.2;
      }
      // Lui cherche encore : son coup de pince tombe un peu à côté.
      if (game.plan && game.rank === 0 && Math.hypot(game.plan.spot.x - goal.x, game.plan.spot.y - goal.y) < 34) game.plan.spot = { x: goal.x - 46 + count * 6, y: goal.y - 30 };
      const at = state.dig && { x: corner.x + state.dig.x - left, y: corner.y + state.dig.y };
      const isMine = game.phase === 'digging' && game.turn === 'mine' && state.mark === mark;
      const isFinal = plot.kind === 'chest';
      if (at && isMine && state.wait < 0.6) glide(at.x, at.y, 0.45);
      else glide(width - 24, height - 70, 0.3);
      game.move({ x: state.x, y: state.y });
      if (isMine && state.wait <= 0 && !isFinal) game.press(at);
      return () => {
        const { holes } = game.plot;
        const last = holes.at(-1);
        const isCalm = game.phase === 'digging' && game.pops.length === 0;
        return [
          game.phase === 'prize' && game.phaseTime > 0.4 && !game.isHisPrize && game.rank === 0,
          game.turn === 'his' && game.plan?.hit > 0.1 && holes.length > 0 && game.phase === 'digging' && {},
          isCalm && game.turn === 'mine' && holes.length > 3 && holes.length % 2 === 0 && last.age > 1 && { arrows: holes.slice(-2).map(({ x, y }) => [corner.x + x - left, corner.y + y - 44, 0, 1]) },
          game.phase === 'digging' && holes.some(({ prints, age }) => prints.length > 3 && age < 3),
          isFinal && game.phase === 'digging' && game.time - (state.finalAt ??= game.time) > 0.3,
        ];
      };
    },

    summit() {
      const { goat, tier } = game;
      const leads = (hold, depth) => depth === 0 || (game.rows[hold.row + 1] ?? []).some((up) => Math.abs(up.column - hold.column) <= 1 && leads(up, depth - 1));
      const ready = game.time > 1.35 && game.hopAge >= game.hopTime && game.dazed <= 0;
      const next = game.reach.filter((hold) => leads(hold, 4)).sort((a, b) => Number(b.hasBerry) - Number(a.hasBerry))[0] ?? game.reach[0];
      const place = (hold) => game.onScreen(hold);
      const ahead = goat.hold.row - game.hold.row;
      // Pour la page des pierres, on le laisse passer devant ; sinon, côte à côte.
      const lead = state.taken.includes(2) && !state.taken.includes(3) ? 4 : 1;
      if (ahead > lead) goat.wait = Math.max(goat.wait, 0.2);
      if (lead === 4 && ahead > 2 && game.pebbles.length === 0) game.nextPebble = Math.min(game.nextPebble, game.time + 0.3);
      if (next) glide(place(next).x + 12, place(next).y + 14, 0.5);
      if (ready && state.wait <= 0 && next && ahead >= (lead === 4 ? 3 : 0) && game.highest < tier.rows - 4) {
        state.wait = 0.5;
        game.go(next.column - game.hold.column);
      }
      return () => {
        const isQuiet = ready && game.highest > 3 && ahead < 5 && ahead > -3;
        const berry = game.reach.find((hold) => hold.hasBerry);
        const pebble = game.pebbles.find((one) => one.from !== undefined && !one.isSpent && game.pebbleY(one) > 76 && game.pebbleY(one) < 130);
        return [
          isQuiet && game.hold.row > 8 && Math.abs(goat.hold.column - game.hold.column) > 0 && ahead < 3,
          isQuiet && next.column !== game.hold.column && ahead < 3 && { x: place(next).x, y: place(next).y, isPressed: true },
          isQuiet && berry && { x: place(berry).x, y: place(berry).y + 4, isPressed: true },
          pebble && ahead > 2 && {},
        ];
      };
    },

    song() {
      const { crystals, melody } = game;
      // Il ne se trompe pas tant qu'il reste des images à prendre.
      if (state.taken.length < 4) game.slip = null;
      const isMine = game.phase === 'mine' && game.endedAt === null;
      if (isMine && state.wait <= 0 && game.clock > (state.taken.includes(4) || melody.length < 3 ? 0.2 : 2.6)) {
        const note = game.at < melody.length ? melody[game.at] : crystals.findIndex((_, i) => i !== melody.at(-1) && i !== melody.at(-2));
        Object.assign(state, { x: crystals[note].x, y: crystals[note].y - 20, wait: 0.5, pressed: game.time, isOwn: game.at >= melody.length });
        game.press({ x: state.x, y: state.y });
      }
      const isStruck = game.time - (state.pressed ?? -9) < 0.2;
      return () => {
        const isQuiet = game.effects.shouts.length === 0;
        return [
          melody.length > 2 && isMine && game.at > 0 && isStruck && isQuiet,
          game.phase === 'his' && game.at > 1 && game.calls.some(({ age }) => age > 0.05 && age < 0.15),
          isStruck && state.isOwn && melody.length > 2 && { x: state.x, y: state.y, isPressed: true },
          game.phase === 'his' && melody.length > 4 && game.at > 2 && game.calls.some(({ age }) => age > 0.05 && age < 0.15),
          isMine && melody.length > 2 && game.clock > 2.2 && isQuiet && { arrows: [[game.friend.x - 56, game.friend.y - 48, 1, 0]] },
        ];
      };
    },

    siege() {
      const { balls, hero, boss, roller } = game;
      const fort = game.fortOf(hero);
      const isOut = boss.mode === 'run';
      const isUp = boss.mode === 'peek' && game.home.rise > 0.9;
      const isAttacked = balls.some(({ at, age, flight }) => at === hero && age > flight * 0.3);
      const taken = (page) => state.taken.includes(page);
      if (taken(3) && !taken(4) && boss.mode === 'hide' && !roller) game.runTo(null);
      const ahead = isOut && { x: boss.x + (boss.to.x - boss.from.x) * 0.22, y: boss.y + (boss.to.y - boss.from.y) * 0.22 - 20 };
      const goal = roller && roller.age > 0.9 ? { x: roller.x, y: roller.y - 22 } : isUp ? game.bodyOf(game.home) : taken(2) && !taken(3) && ahead;
      const [bx, by] = [Math.max(16, Math.min(width - 30, goal ? goal.x : 0)), goal ? goal.y : 0];
      if (game.held === null) {
        if (goal && !isAttacked && game.time - hero.threwAt > 0.5) {
          game.press({ x: bx, y: by });
          Object.assign(state, { x: bx, y: by });
        }
      } else {
        if (goal) game.move({ x: bx, y: by });
        if (isAttacked || game.held > 0.55) game.release();
      }
      return () => {
        const { held, aim } = game;
        const theirs = balls.find(({ at, age, flight }) => at !== null && age > flight * 0.4 && age < flight * 0.75);
        const calm = game.effects.shouts.length === 0;
        const finger = { x: aim.x + 5, y: aim.y + 6, isPressed: true };
        return [
          isUp && game.time > 3 && calm && {},
          held > 0.3 && isUp && calm && finger,
          theirs && hero.rise < 0.1 && { arrows: [[fort.x + 30, fort.y - 16, 0, 1]] },
          held > 0.12 && isOut && boss.clock > 0.25 && finger,
          held > 0.1 && roller && roller.age > 1 && calm && finger,
        ];
      };
    },

    collapse() {
      const { me, foe, columns, tier } = game;
      const free = game.neighbours(me.on).filter((one) => game.isFree(one) && one !== foe.on && one.threat <= 0);
      const reach = (from, other) => game.reachOf(from, other, 6, me.on);
      const best = [...free].sort((a, b) => reach(b, foe.on) - reach(foe.on, b) - reach(a, foe.on) + reach(foe.on, a))[0];
      if (!me.from && game.fallen === null && game.clock > 1.5 && best && (me.on.age > tier.holds * 0.45 || me.on.threat > 0)) {
        Object.assign(state, { x: best.x, y: best.y, pressed: game.time });
        game.press(best);
      }
      // Le feu et la coulée, ensemble, pour la dernière page.
      const target = columns.find((one) => one.state === 'firm' && one.r !== me.on.r && one.r !== foe.on.r && Math.abs(one.x - middle) < 70 && one.y < height - 90);
      if (!state.taken.includes(4) && game.clock > 3 && !state.isLit && target) {
        state.isLit = true;
        Object.assign(target, { threat: 1.35, isFire: true });
        Object.assign(game, { nextFire: 9, nextSurge: 0 });
      }
      return () => {
        const under = columns.filter((one) => one.state === 'under');
        const isPlay = game.fallen === null && game.clock > 2 && game.effects.shouts.length === 0;
        const near = Math.hypot(me.on.x - foe.on.x, me.on.y - foe.on.y);
        const calm = columns.every(({ threat }) => threat <= 0);
        return [
          isPlay && under.length > 5 && near > 50,
          isPlay && calm && under.length > 1 && game.time - state.pressed < 0.12 && { x: state.x, y: state.y, isPressed: true },
          isPlay && calm && under.length > 3 && !me.from && free.length > 1 && { arrows: [...free].sort((a, b) => reach(b, foe.on) - reach(a, foe.on)).slice(0, 2).map(({ x, y }) => [x, y - 8, 0, 1]) },
          isPlay && under.length > 3 && near < 130 && !foe.from && foe.on.y < height - 60 && game.reachOf(foe.on, me.on, 3) < 8 && { crosses: under.filter(({ x, y }) => Math.hypot(x - foe.on.x, y - foe.on.y) < 60).slice(0, 4).map(({ x, y }) => [x, y + 6]) },
          game.fallen === null && columns.filter(({ threat }) => threat > 0.4).length > 2 && columns.some(({ threat, isFire }) => threat > 0.3 && threat < 0.95 && isFire) && {},
        ];
      };
    },
  });

  /** L'image « en duo » : le moment où l'on voit ce qui change à deux. */
  const pairs = {
    ball: () => game.phase === 'passing' && game.phaseTime > 0.2 && game.phaseTime < 0.4 && {},
    bridge: () => {
      const { x, y } = game.place;
      const hole = game.planks.find(({ d, gap }) => gap !== 0 && d > game.distance - game.tail + 4 && d < game.distance - 12);
      return !game.cling && hole && { x: x - hole.gap * 40, y: y + 40, isPressed: true };
    },
    treasure: () => {
      const { holes } = game.plot;
      return game.phase === 'digging' && [true, false].every((isSecond) => holes.at(-1)?.prints.filter((print) => print.isSecond === isSecond).length > 2) && holes.at(-1).age > 2.6 && {};
    },
    fight: () => game.held !== null && game.hero.rise === 1 && game.balls.some(({ at, age, flight }) => at && at !== game.hero && age > flight * 0.25) && { x: game.aim.x + 5, y: game.aim.y + 6, isPressed: true },
    echo: () => game.time > 4 && game.effects.shouts.length === 0 && game.waves.filter(({ radius }) => radius > 40).length > 1 && new Set(game.waves.map(({ from }) => from)).size > 1 && {},
    bricks: () => game.broken > 2 && game.balls.length === 2 && Math.abs(game.spots[0] - game.spots[1]) > 80 && { arrows: game.spots.flatMap((x) => [[x + (x < middle ? -34 : 34), game.line, x < middle ? -1 : 1, 0]]) },
  };

  state.time += SECONDS;
  state.wait -= SECONDS;
  const moments = players[id]();
  for (let i = 0; i < 2; i++) window.step(SECONDS * 500);
  const pages = isDuo && pairs[id] ? [pairs[id]()] : moments();
  // À la fête, jamais pendant le « Partez ! ».
  const isEarly = (game.isOn !== undefined || ['skate', 'lamp', 'echo', 'arm', 'floor', 'bricks', 'song', 'collapse'].includes(id)) && game.time < 2.3;
  const page = isEarly ? -1 : pages.findIndex((moment, i) => moment && !state.taken.includes(i));
  if (page >= 0) {
    state.taken.push(page);
    window.point(pages[page]);
  }
  return { page: page + 1, left: pages.filter((_, i) => !state.taken.includes(i)).length };
}

const browser = await chromium.launch();
const isDuo = process.argv[3] === 'duo';
await Promise.all((process.argv[2] ? [process.argv[2]] : Object.keys(GAMES)).map(async (id) => {
  const { wild, extra = 0, isWide = false, isVast = false, ...game } = { ...GAMES[id], ...(isDuo && PAIRS[id]) };
  const { zoom, ...size } = isVast ? FIELD : isWide ? STAND : { zoom: ZOOM, width: WIDTH + extra, height: BAR + HEIGHT };
  // GRAINE=7 : une autre suite de hasards, quand il manque une image ; PAGE=4 : cette image-là seulement.
  game.seed = Number(process.env.GRAINE) || game.seed;
  const scale = zoom / DENSITY;
  const page = await browser.newPage({ viewport: { width: size.width * scale, height: size.height * scale }, deviceScaleFactor: DENSITY });
  page.on('pageerror', (error) => console.log(id, error.message));
  page.setDefaultTimeout(20000);
  await page.addInitScript(holdTime);
  if (process.env.RANCH_PACKS) await page.route('**/packs/*.json*', (route) => route.fulfill({ path: join(process.env.RANCH_PACKS, basename(new URL(route.request().url()).pathname)), contentType: 'application/json' }));
  await page.route('**/data/biome_*.json*', async (route) => {
    const json = await (await route.fetch()).json();
    if (wild) json.species = [wild, ...(game.mate ? [game.mate] : [])].map((one) => ({ id: one, rarity: 'common' }));
    await route.fulfill({ json });
  });
  await page.goto(URL_PAGE);
  await page.waitForFunction(() => window.ranch?.roster);
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.getByText('Une lettre de papi').click();
  await page.getByText('Garder la lettre').click();
  await page.getByText('Passer le tuto').click();
  await page.waitForTimeout(1200);
  await page.evaluate(addHand, size);
  await page.evaluate(prepare, { id, friend: FRIEND, zoom, ...game });
  await page.addStyleTag({ content: '.toasts, .play__bar, .zoom { display: none !important; } .play__shout { animation: none !important; }' });
  await page.getByRole('button', { name: /^(Jouer|Défier)/ }).click();
  await page.waitForTimeout(800);
  for (let turn = 0, left = 1; left > 0; turn++) {
    if (turn > MAX_TURNS) {
      console.log(id, `: il manque ${left} image(s), prises :`, await page.evaluate(() => window.state?.taken));
      break;
    }
    const shot = await page.evaluate(play, { id, zoom, isDuo, only: Number(process.env.PAGE), ...size });
    left = shot.left;
    if (!shot.page) continue;
    const input = await page.screenshot({ clip: { x: 0, y: BAR * scale, width: (WIDTH * ZOOM) / DENSITY, height: (HEIGHT * ZOOM) / DENSITY } });
    const output = `public/assets/ui/tuto_${id}_${isDuo ? 'duo' : shot.page}.webp`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'pipe:0', '-c:v', 'libwebp', '-lossless', '1', '-quality', '100', '-compression_level', '6', output], { input });
    console.log(output);
  }
}));
await browser.close();
