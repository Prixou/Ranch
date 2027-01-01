/**
 * Prend les images des pages « première fois » (src/ui/discoveries.ts), une par page, dans le vrai jeu :
 *   npm run dev -- --port 4310   puis   node scripts/capture-discoveries.mjs [des morceaux de nom : mail,wish…]
 * À relancer quand une visite ou un panneau change d'allure. Mêmes besoins que scripts/capture-tutorials.mjs.
 */
import { captureAll, centred, hideMenus, keep, openGame, SIZE } from './capture-page.mjs';

const FRIENDS = ['soufflin', 'rouquin', 'bambou', 'ploc', 'mitaine', 'pompon', 'refuge', 'flocon'];

/**
 * Les visites, jouées « pour voir ». `id` : laquelle ; `since` : à partir de quel moment on compte (le premier message, le « ! »,
 * la question posée…) ; `after` : secondes d'attente ensuite ; `tap` : ce que fait le joueur, à ce rythme ; `at` : où regarder, sinon la visite choisit.
 */
const VISITS = {
  // Le facteur passe dès le lendemain des premières planches : tout le reste est encore à l'abandon.
  mail: { id: 'postman', since: 'letter', after: 0.1, at: 'mailbox', works: { repairs: 1, grounds: 0 } },
  ball: { id: 'lostBall', since: 'toast', after: 2, at: 'ball', isGood: 'peeks' },
  worry: { id: 'pail', since: 'hint', after: 1.2, at: 'care', zoom: 4 },
  reporter: { id: 'reporter', since: 'brief', after: 2 },
  family: { id: 'family', since: 'toast', after: 6, at: 'family', isGood: 'meets' },
  undecided: { id: 'undecided', since: 'choice', after: 2.6, tap: 'present', at: 'choice' },
  hideaway: { id: 'hideaway', since: 'hint', after: 0.4, at: 'hideout', isGood: 'near', zoom: 2 },
  inseparable: { id: 'inseparable', since: 'toast', after: 0.35, at: 'pair', zoom: 4 },
  child: { id: 'neighbourAsks', since: 'toast', after: 0.7, at: 'people' },
  petals: { id: 'petals', since: 'toast', after: 3.1, tap: 'care', season: 'spring' },
  fireflies: { id: 'fireflies', since: 'toast', after: 7, season: 'summer', hour: 22 },
  leaves: { id: 'leaves', since: 'toast', after: 6, season: 'autumn' },
  snowpal: { id: 'snowpal', since: 'toast', after: 11, tap: 'care', season: 'winter' },
};

async function visit(name) {
  const { season = 'spring', hour, works = {}, ...plan } = VISITS[name];
  const page = await openGame();
  await hideMenus(page);
  await page.evaluate(prepare, { friends: FRIENDS, season, works });
  await page.waitForTimeout(1500);
  await page.evaluate(act, { ...plan, hour });
  await page.waitForTimeout(600);
  await keep(page, name);
}

/** Du monde au ranch, à la bonne saison. */
async function prepare({ friends, season, works }) {
  const { ranch } = window;
  Object.assign(ranch.agenda, works);
  Object.defineProperty(ranch, 'isWorksDue', { value: false });
  ranch.layOutRanch();
  ranch.centre.reputation = 2500;
  ranch.events.emit('centreChanged');
  ranch.world.sky.restore({ season, since: ranch.world.clock.day, weather: 'clear', remaining: 900, known: ['snow', 'rain'] }, ranch.world.clock.day);
  ranch.sprites.season = ranch.centre.season = season;
  ranch.world.rebuild();
  ranch.renderer.refresh(ranch.sprites);
  for (const id of friends) ranch.adopt(id, false);
  for (const actor of ranch.world.actors) actor.record.happiness = 60;
  // Les « ! » des attractions se mêleraient à celui de la visite.
  Object.defineProperty(ranch.world.wishes, 'games', { get: () => [], set: () => undefined });
  await Promise.all(['escale', 'loupiote', ...friends].map((id) => ranch.sprites.whenReady(ranch.content.species.get(id), false)));
}

async function act({ id, since, after, tap, at, hour, isGood, zoom = 3 }) {
  const { ranch } = window;
  const { world, renderer: { camera } } = ranch;
  const { HAPPENINGS } = await import('/src/days/happenings.ts');
  const happening = HAPPENINGS.find((one) => one.id === id);
  world.clock.hour = hour ?? (happening ? Math.max(happening.hours[0], 9) : 12);
  let toasts = 0;
  ranch.events.on('toast', () => toasts++);
  // Le jeu ne dessine et n'avance plus que quand on le lui dit.
  const { render, update } = ranch;
  ranch.render = () => {};
  ranch.update = () => {};
  for (let i = 0; i < 60; i++) update.call(ranch, 1 / 60);
  camera.zoomTo(zoom);
  const { hour: noon } = world.clock;
  const begin = async () => {
    world.clock.hour = noon;
    world.partings.clear();
    if (id === 'hideaway') {
      camera.centerOn({ x: 420 + Math.random() * 500, y: 340 + Math.random() * 200 });
      await ranch.rehearse('hideaway');
    } else ranch.perform(happening, true);
    toasts = 0;
  };
  const { partings } = world;
  const signs = {
    toast: () => toasts > 0,
    hint: () => world.hint !== null,
    brief: () => world.brief !== null,
    choice: () => world.choice !== null,
    letter: () => partings.cast.props.some(({ def, opacity }) => /envelope|gazette/.test(def.id) && opacity > 0.9),
  };
  const good = {
    /** L'enfant saute, et la balle n'est pas loin. */
    peeks: () => partings.people[0]?.z > 4 && Math.abs(partings.people[0].x - world.toys[0].x) < 130,
    /** Bien en vue, il a retrouvé quelqu'un : un cœur s'envole entre eux. */
    meets: () => {
      const one = world.actors.find(({ family }) => family !== null);
      const isNear = ({ x, y }, distance) => Math.hypot(x - one.x, y - one.y) < distance;
      return Boolean(one) && !partings.people.some((who) => isNear(who, 60)) && world.actors.some((other) => other !== one && isNear(other, 60) && Math.abs(other.x - one.x) > 24) && world.emotes.some(({ kind, x, y }) => kind === 'heart' && isNear({ x, y }, 70));
    },
    /** On voit à la fois ceux qui cherchent et l'herbe où il se cache. */
    near: () => {
      const all = [...partings.people, world.hint ?? { x: Infinity, y: 0 }];
      const spread = (key) => Math.max(...all.map((one) => one[key])) - Math.min(...all.map((one) => one[key]));
      return all.length > 2 && spread('x') < 345 && spread('y') < 260;
    },
  };
  let from = null;
  let taps = 0;
  // Le hasard place chacun où il veut : on recommence tant que l'image n'est pas belle.
  let tries = isGood ? 25 : 1;
  await begin();
  for (let t = 0; t < 150; t += 1 / 60) {
    if (tries > 1 && from !== null && t - from > after + 6) {
      tries--;
      ranch.interrupt();
      [t, from, taps] = [0, null, 0];
      await begin();
    }
    update.call(ranch, 1 / 60);
    // Les images des personnages se chargent pendant la scène.
    if (Math.round(t * 60) % 30 === 0) await new Promise((resolve) => setTimeout(resolve, 4));
    if (from === null && signs[since]()) from = t;
    if (from === null) continue;
    if (tap && t - from > 0.9 + taps * 0.9) {
      taps++;
      const { choice, care } = world;
      if (tap === 'present' && taps === 1) choice?.present(choice.options[1]);
      if (tap === 'care') care?.tapped ? care.tapped(world.hint ?? { x: 0, y: 0 }) : care?.petted(care.actors[0]);
    }
    if (t - from >= after && (!isGood || good[isGood]())) break;
  }
  if (isGood && !good[isGood]()) throw new Error(`${id} : mal cadré`);
  if (from === null) throw new Error(`${id} : ce moment n'est jamais venu`);
  const middle = (all) => ({ x: all.reduce((sum, one) => sum + one.x, 0) / all.length, y: all.reduce((sum, one) => sum + one.y, 0) / all.length - 14 });
  const spots = {
    mailbox: () => ({ x: ranch.mailbox.x + 6, y: ranch.mailbox.y - 26 }),
    ball: () => ({ x: middle([world.toys[0], partings.people[0]]).x, y: middle([world.toys[0], partings.people[0]]).y - 4 }),
    care: () => middle(world.care.actors),
    choice: () => middle([...partings.people, ...world.choice.options.map(({ actor }) => actor)]),
    hideout: () => middle([middle(partings.people), { x: world.hint.x, y: world.hint.y + 44 }]),
    family: () => middle(world.actors.filter(({ family }) => family !== null)),
    people: () => middle(partings.people),
    pair: () => middle(world.actors.filter(({ mind }) => mind.state === 'pose' || mind.state === 'fret')),
  };
  if (at) camera.centerOn(spots[at]());
  ranch.render = render;
}

/** Ce qui se voit sans visite, au ranch, en promenade ou à la maison. */
const VIEWS = {
  /** Un « ! », et celui qui voudrait bien y aller. */
  async wish(page) {
    await page.evaluate(prepare, { friends: FRIENDS, season: 'spring' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const { ranch } = window;
      const { world, renderer: { camera } } = ranch;
      const spots = [[0, 14], [-62, -18], [60, 22]];
      world.actors.forEach((actor, i) => Object.assign(actor, world.terrain.nearestWalkable({ x: 690 + (spots[i]?.[0] ?? 900), y: 350 + (spots[i]?.[1] ?? 900) }), { vx: 0, vy: 0, mood: 'idle' }));
      for (let i = 0; i < 8; i++) world.update(1 / 30);
      world.update = () => {};
      const [actor] = world.actors;
      actor.wish = 'vines';
      actor.face({ x: actor.x, y: actor.y + 40 });
      world.emotes = [];
      camera.zoomTo(4);
      camera.centerOn({ x: actor.x, y: actor.y - 18 });
    });
  },
  /** La mamie d'à côté, dans son potager : trois petits points, elle a quelque chose à nous montrer. */
  async carnet(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      const { world, renderer: { camera } } = ranch;
      ranch.centre.reputation = 2500;
      world.clock.hour = 9;
      const { ROWS } = await import('/src/story/cast.ts');
      const her = () => world.roadside.people.find(({ row }) => row === ROWS.granny);
      for (let i = 0; i < 1500 && !(i > 240 && her()?.hasMore && !her().isWalking); i++) ranch.update(1 / 60);
      // Le troisième point vient d'apparaître dans sa bulle, et elle nous a vus.
      while (Math.floor(world.time * 2.6) % 8 !== 4) world.update(1 / 60);
      her().direction8 = 1;
      ranch.update = () => {};
      camera.zoomTo(4);
      camera.centerOn({ x: her().x + 10, y: her().y - 30 });
    });
  },
  /** Au bord de la mare, un petit tas de terre qui brille. */
  async secret(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      const { world, renderer: { camera } } = ranch;
      ranch.centre.reputation = 2500;
      ranch.world.clock.hour = 11;
      const mound = () => world.decor.find(({ def }) => def.id === 'nuance_mound');
      for (let i = 0; i < 600 && !mound(); i++) ranch.update(1 / 60);
      const { x, y } = mound();
      // Quelqu'un l'a senti avant nous.
      const species = ranch.content.species.get('truffe');
      await ranch.sprites.whenReady(species, false);
      ranch.adopt(species.id, false);
      const [actor] = world.actors;
      Object.assign(actor, { x: x - 34, y: y + 2, z: 0, vx: 0, vy: 0 });
      for (let i = 0; i < 6; i++) world.update(1 / 60);
      world.emotes = [];
      actor.face({ x: x + 40, y: y + 2 });
      world.emote(actor, 'surprise');
      world.spray({ x, y }, 10, ['#fff6c8', '#ffe07a', '#ffffff'], { count: 12, power: 46, spread: 12 });
      for (let i = 0; i < 16; i++) world.update(1 / 60);
      Object.assign(actor, { x: x - 34, y: y + 2 });
      actor.face({ x: x + 40, y: y + 2 });
      ranch.update = () => {};
      camera.zoomTo(4);
      camera.centerOn({ x: x + 4, y: y - 18 });
    });
  },
  /** L'auberge abandonnée, son « ! », et les deux premiers animaux prêts à s'y mettre. */
  async works(page) {
    await page.evaluate(async (friends) => {
      const { ranch } = window;
      const { world, renderer: { camera } } = ranch;
      Object.assign(ranch.agenda, { repairs: 0, memories: 0, grounds: 0 });
      ranch.layOutRanch();
      await Promise.all(friends.map((id) => ranch.sprites.whenReady(ranch.content.species.get(id), false)));
      for (const id of friends) ranch.adopt(id, false);
      const { x, y } = ranch.inn;
      world.actors.forEach((actor, i) => Object.assign(actor, { x: x - 52 + i * 104, y: y + 26, vx: 0, vy: 0 }));
      for (const actor of world.actors) actor.mind.state = 'idle';
      for (let i = 0; i < 4; i++) world.update(1 / 30);
      for (const actor of world.actors) actor.face({ x, y: actor.y - 30 });
      world.emotes = [];
      world.update = () => {};
      camera.zoomTo(1.5);
      camera.centerOn({ x, y: y - 92 });
    }, FRIENDS.slice(0, 2));
  },
  /** Un chromatique, en forêt, au milieu des autres. */
  async chroma(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      ranch.explore(ranch.content.biomes.find(({ id }) => id === 'forest'));
      const { world } = ranch.outing;
      for (const { uid } of [...world.actors]) world.removeActor(uid);
      const species = ranch.content.species.get('ambrin');
      await Promise.all([ranch.sprites.whenReady(species, true), ranch.sprites.whenReady(species, false)]);
      const spot = world.terrain.nearestWalkable({ x: 1200, y: 700 });
      const { newCreature } = await import('/src/centre/nature.ts');
      const add = (uid, variant, dx, dy) => world.addActor({ ...newCreature({ uid, speciesId: species.id, nickname: species.name, variant }) }, world.terrain.nearestWalkable({ x: spot.x + dx, y: spot.y + dy }));
      const star = add('s1', true, 0, 10);
      add('s2', false, -52, -14);
      add('s3', false, 50, -10);
      for (let i = 0; i < 20; i++) world.update(1 / 30);
      for (const one of world.actors) one.face({ x: one.x + 40, y: one.y + 12 });
      star.hop(110);
      world.emote(star, 'music', 3);
      for (let i = 0; i < 6; i++) world.update(1 / 30);
      world.update = () => {};
      const { camera } = ranch.outing.renderer;
      camera.zoomTo(4);
      camera.centerOn({ x: star.x, y: star.y - 14 });
    });
  },
  /** Deux inséparables, en forêt : un cœur s'envole entre eux. */
  async duo(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      ranch.explore(ranch.content.biomes.find(({ id }) => id === 'forest'));
      const { outing } = ranch;
      const { world } = outing;
      const [first, second, ...others] = outing.wild;
      for (const { creature } of others) world.removeActor(creature.uid);
      const place = world.terrain.nearestWalkable({ x: 1200, y: 700 });
      const pair = await Promise.all([[first, 'truffe', -17], [second, 'bogue', 17]].map(async ([one, id, dx]) => {
        const species = ranch.content.species.get(id);
        await ranch.sprites.whenReady(species, false);
        Object.assign(one.creature, { speciesId: id, nickname: species.name, variant: false });
        world.removeActor(one.creature.uid);
        return world.addActor(one.creature, { x: place.x + dx, y: place.y });
      }));
      Object.assign(first, { mate: second.creature.uid });
      Object.assign(second, { mate: first.creature.uid });
      for (let i = 0; i < 20; i++) world.update(1 / 30);
      world.emotes = [];
      pair.forEach((actor, i) => {
        Object.assign(actor, { x: place.x - 17 + i * 34, y: place.y, vx: 0, vy: 0 });
        actor.mind.state = 'idle';
      });
      outing.showTenderness();
      for (let i = 0; i < 12; i++) world.update(1 / 30);
      world.update = () => {};
      const { camera } = outing.renderer;
      camera.zoomTo(5);
      camera.centerOn({ x: place.x, y: place.y - 18 });
    });
  },
  /** Le champion de la forêt, sur sa souche, qui attend qu'on le défie. */
  async champion(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      ranch.centre.reputation = 2500;
      const forest = ranch.content.biomes.find(({ id }) => id === 'forest');
      ranch.centre.medals = Object.fromEntries(forest.games.map((id) => [id, 'gold']));
      await ranch.sprites.whenReady(ranch.content.species.get('ronce'), false);
      ranch.explore(forest);
      const { outing } = ranch;
      for (const { creature } of outing.wild) outing.world.removeActor(creature.uid);
      for (let i = 0; i < 40; i++) ranch.update(1 / 60);
      ranch.update = () => {};
      const { champion, renderer: { camera } } = outing;
      camera.zoomTo(4);
      camera.centerOn({ x: champion.x, y: champion.y - 44 });
    });
  },
  /** La garde forestière et Rallonge, un jour où il leur faut quelqu'un. */
  async helper(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      const { askerOf } = await import('/src/secrets/locals.ts');
      ranch.centre.reputation = 2500;
      ranch.agenda.seen['note:ranger.count'] = { day: 1, times: 1 };
      while (askerOf(ranch)?.id !== 'ranger') ranch.world.clock.day++;
      ranch.explore(ranch.content.biomes.find(({ id }) => id === 'forest'));
      const { outing } = ranch;
      while (outing.world.wings.people.length === 0) await new Promise((done) => setTimeout(done, 100));
      for (let i = 0; i < 90; i++) ranch.update(1 / 60);
      const [her] = outing.world.wings.people;
      for (const { creature } of outing.wild) outing.world.removeActor(creature.uid);
      ranch.update(1 / 60);
      ranch.update = () => {};
      const { camera } = outing.renderer;
      camera.zoomTo(4);
      camera.centerOn({ x: her.x + 14, y: her.y - 26 });
    });
  },
  /** Le berger joue de la flûte, et tout le monde l'écoute. */
  async helper_2(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      ranch.centre.reputation = 2500;
      for (const id of ['twelve', 'thirteen', 'cloud']) ranch.agenda.seen[`note:shepherd.${id}`] = { day: 1, times: 1 };
      const mountain = ranch.content.biomes.find(({ id }) => id === 'mountain');
      ranch.explore(mountain);
      const { outing } = ranch;
      const { world } = outing;
      await Promise.all(world.actors.map((actor) => ranch.sprites.whenReady(actor.species, false)));
      while (world.wings.people.length === 0) await new Promise((done) => setTimeout(done, 100));
      for (let i = 0; i < 90; i++) ranch.update(1 / 60);
      const [him] = world.wings.people;
      ranch.backstage.touch({ x: him.x, y: him.y - 20 });
      for (let i = 0; i < 120; i++) ranch.update(1 / 60);
      // Tout le monde est là, et presque tous ont les pattes au sol.
      const isReady = () => {
        const guests = [...(world.bellCall?.places ?? [])];
        const here = guests.filter(([actor, place]) => Math.hypot(actor.x - place.x, actor.y - place.y) < 14);
        return here.length >= guests.length - 1 && here.filter(([actor]) => actor.isAloft).length <= 2;
      };
      for (let i = 0; i < 700 && !isReady(); i++) ranch.update(1 / 60);
      world.emotes = [];
      for (const [dx, up] of [[-2, 46], [10, 58]]) world.emoteAt({ x: him.x + dx, y: him.y }, up, 'music');
      for (let i = 0; i < 12; i++) world.update(1 / 60);
      ranch.update = () => {};
      const { camera } = outing.renderer;
      camera.zoomTo(3);
      camera.centerOn({ x: him.x + 14, y: him.y + 30 });
    });
  },
  /** L'ami de papi en forêt : son goûter a roulé partout. */
  async friends(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      const { OLD_FRIENDS } = await import('/src/days/friends/index.ts');
      const friend = OLD_FRIENDS.find(({ id }) => id === 'lazuli');
      await ranch.sprites.whenReady(ranch.content.species.get('lazuli'), false);
      ranch.explore(ranch.content.biomes.find(({ id }) => id === friend.place), friend);
      const { outing } = ranch;
      outing.renderer.camera.zoomTo(3);
      outing.reunion.present();
      for (let i = 0; i < 260; i++) ranch.update(1 / 60);
      ranch.update = () => {};
    });
  },
  /** La maison, un peu meublée. */
  async house(page) {
    await page.evaluate(settle, FRIENDS);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const { ranch } = window;
      const { world, renderer: { camera } } = ranch.house;
      const room = world.rooms.areas[0];
      camera.zoomTo(3);
      camera.centerOn({ x: room.x + room.width / 2, y: room.y + room.height / 2 - 6 });
      for (let i = 0; i < 90; i++) world.update(1 / 30);
      world.emotes = [];
      world.update = () => {};
    });
  },
};

/** Chez soi, avec quelques meubles et des animaux. */
async function settle(friends) {
  const { ranch } = window;
  ranch.centre.reputation = 2500;
  ranch.centre.hasHouse = true;
  ranch.layOutRanch();
  ranch.events.emit('centreChanged');
  for (const id of friends) ranch.adopt(id, false);
  ranch.enterHouse();
  const { world } = ranch.house;
  const room = world.rooms.areas[0];
  for (const [item, x, y] of [['home_sofa', 0.32, 0.42], ['home_plant', 0.08, 0.36], ['home_shelf', 0.78, 0.3], ['table_round', 0.5, 0.68], ['armchair_red', 0.24, 0.72], ['armchair_green', 0.76, 0.72]]) {
    if (!ranch.content.items.decorations.get(item)) continue;
    world.garden.receiveSouvenir(item);
    world.garden.place({ item, x: Math.round(room.x + room.width * x), y: Math.round(room.y + room.height * y) });
  }
}

async function view(name) {
  const page = await openGame();
  await hideMenus(page);
  await VIEWS[name](page);
  await page.waitForTimeout(600);
  await keep(page, name);
}

/** Les quatre saisons du même coin de ranch, en quatre bandes. */
async function seasons(name) {
  const strips = [];
  for (const [i, season] of ['spring', 'summer', 'autumn', 'winter'].entries()) {
    const page = await openGame();
    await hideMenus(page);
    await page.evaluate(prepare, { friends: [], season });
    await page.evaluate(() => {
      const { camera } = window.ranch.renderer;
      camera.zoomTo(2);
      camera.centerOn({ x: 990, y: 250 });
    });
    await page.waitForTimeout(1200);
    strips.push(await page.screenshot({ clip: { x: i * 100, y: 0, width: 100, height: SIZE.height } }));
    await page.close();
  }
  const page = await openGame();
  await page.evaluate((images) => {
    document.body.replaceChildren(...images.map((image, i) => Object.assign(document.createElement('img'), { src: `data:image/png;base64,${image}`, style: `position:fixed;top:0;left:${i * 100}px;width:100px;height:360px;box-sizing:border-box;image-rendering:pixelated;${i > 0 ? 'border-left:2px solid #6b4423' : ''}` })));
  }, strips.map((strip) => strip.toString('base64')));
  await page.waitForTimeout(300);
  await keep(page, name);
}

const PANELS = {
  /** Le tableau des familles. */
  async board(page) {
    await page.evaluate(prepare, { friends: FRIENDS.slice(0, 3), season: 'spring' });
    await page.getByRole('button', { name: /^Adoptions/ }).click();
    await page.waitForTimeout(600);
    return centred(await page.locator('.request').first().boundingBox());
  },
  /** La fiche d'un animal que l'on vient de caresser. */
  async care(page) {
    await page.evaluate(prepare, { friends: FRIENDS.slice(0, 1), season: 'spring' });
    await page.evaluate(() => {
      const { ranch } = window;
      const [actor] = ranch.world.actors;
      Object.assign(actor, { x: 700, y: 400 });
      ranch.select(actor.uid);
    });
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Caresser' }).click();
    await page.waitForTimeout(500);
    return centred(await page.locator('.profile').boundingBox(), 0, 52);
  },
  /** Un animal peu commun, en forêt : il faudra gagner deux fois. */
  async uncommon(page) {
    await page.evaluate(async () => {
      const { ranch } = window;
      const forest = ranch.content.biomes.find(({ id }) => id === 'forest');
      const kind = forest.species.find(({ rarity, level }) => rarity === 'uncommon' && level === 1) ?? forest.species.find(({ rarity }) => rarity === 'uncommon');
      await ranch.sprites.whenReady(ranch.content.species.get(kind.id), false);
      ranch.explore(forest);
      const uid = ranch.outing.awaitPlayer(kind);
      ranch.events.emit('wildApproached', { uid });
    });
    await page.waitForTimeout(900);
    return centred(await page.locator('.play__head').boundingBox(), 0, 40);
  },
  /** L'album, avec trois photos. */
  async album(page) {
    await page.evaluate(prepare, { friends: FRIENDS, season: 'spring' });
    for (const [x, y, hour] of [[560, 560, 8], [330, 250, 10], [690, 360, 13], [930, 330, 19]]) {
      await page.evaluate(([x, y, hour]) => {
        const { world, renderer: { camera } } = window.ranch;
        world.clock.hour = hour;
        world.actors.forEach((actor, i) => Object.assign(actor, world.terrain.nearestWalkable({ x: x + [-40, 30, -80, 75, 0][i % 5], y: y + [40, 55, 70, 30, 85][i % 5] })));
        camera.zoomTo(3);
        camera.centerOn({ x, y });
      }, [x, y, hour]);
      await page.waitForTimeout(500);
      await page.getByRole('button', { name: 'Photo', exact: true }).click();
      await page.waitForTimeout(1500);
    }
    await page.setViewportSize({ width: 520, height: 760 });
    await page.getByRole('button', { name: 'Photos' }).click();
    await page.waitForTimeout(900);
    const { y } = await page.locator('.album__photo').first().boundingBox();
    return { x: 60, y: Math.round(y - 24), ...SIZE };
  },
  /** Ceux qui logent chez les voisins, dans l'ordinateur. */
  async computer(page) {
    await page.evaluate(settle, FRIENDS);
    await page.evaluate(() => {
      const { ranch } = window;
      ranch.leaveHouse();
      for (const { uid } of ranch.roster.all.slice(2)) ranch.transfer(uid, 'reserve');
    });
    await page.getByRole('button', { name: /^Animaux/ }).first().click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /^Voisins/ }).click();
    await page.waitForTimeout(700);
    const { x, y, width } = await page.locator('.creatures:not(.centre)').boundingBox();
    return { x: Math.round(x + width / 2 - SIZE.width / 2), y: Math.round(y), ...SIZE };
  },
};

async function panel(name) {
  const page = await openGame({ width: 1000, height: 760 });
  await page.addStyleTag({ content: '.renown__gain, .print { display: none !important; }' });
  await keep(page, name, await PANELS[name](page));
}

await captureAll([...Object.keys(VISITS), ...Object.keys(VIEWS), ...Object.keys(PANELS), 'season'], (name) => (name in VISITS ? visit(name) : name in VIEWS ? view(name) : name in PANELS ? panel(name) : seasons(name)));
