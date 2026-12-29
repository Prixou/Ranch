import { CHARACTER_INFO, gameOf, gamesIn, happinessText, newCreature, QUALITY_LABEL, READY_LEVEL } from '../centre/nature';
import type { BiomeDef, Character, CreatureRecord, Direction, MachineDef, Medal, MinigameId, PusherRecord, SpeciesDef, WildRecord } from '../core/types';
import { dressed } from '../data/biomes';
import { LURE_PRICE, type Game } from '../game';
import type { Takings } from '../centre/fair';
import { chance, pick } from '../core/math';
import { plural } from '../core/text';
import { startMinigame, type StageGameId } from '../minigames/catalogue';
import { HARD, medalFor, medalsOf, MEDAL_LABEL, MINIGAME_INFO, TIER_LABEL, tierOf, type Minigame, type Outcome } from '../minigames/minigame';
import { describeChase } from '../minigames/chase';
import { Stage } from '../minigames/stage';
import { WINS_NEEDED } from '../outing/outing';
import { FULL_TRUST } from '../world/visitors';
import { FAMILIAR_AFTER } from '../save/pokedex';
import type { Actor } from '../world/actor';
import { berries } from './basket';
import { describeLimit } from './creatures/mood';
import { coins, Gauge } from './coins';
import { button, h, setText } from './dom';
import { bills, featList, openShop, prizeCard } from './fair';
import { hearts } from './hearts';
import { sheetIcon, speciesPortrait } from './images';
import { illustratedPages } from './pages';
import { read } from './discoveries';
import { rarityBanner, rarityPortrait } from './rarity';

/** Chance qu'un Pokémon qui demande plusieurs victoires ait envie d'un autre jeu pour la partie suivante. */
const CHANGE_OF_MIND = 0.3;
/** Évite qu'une image lente ne fasse traverser un obstacle. */
const MAX_STEP = 1 / 60;
/** Les flèches, pour les jeux qui se servent des quatre. */
const ARROWS: Partial<Record<string, Direction>> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down' };
/** Difficultés proposées à l'essai : d'un Pokémon courant à un légendaire. */
const TRIAL_LEVELS = [1, 3, 5] as const;

interface Player {
  record: CreatureRecord;
  species: SpeciesDef;
}

/** Rencontre avec un Pokémon sauvage : on fait connaissance, on joue, et l'on devient amis. */
export class Playground {
  private readonly canvas = h('canvas', { class: 'play__canvas', attrs: { 'aria-label': 'Mini-jeu', tabindex: '-1' } });
  private readonly hint = h('p', { class: 'play__hint', attrs: { 'aria-live': 'polite' } });
  private readonly score = h('span', { class: 'play__score' });
  private readonly bar = h('div', { class: 'play__bar' }, this.score, this.hint, button('Arrêter', () => this.stop(), 'button button--small'));
  private readonly card = h('div', { class: 'play__card frame' });
  private readonly dialog = h('dialog', { class: 'play', attrs: { 'aria-label': 'Rencontre' } }, this.canvas, this.bar, this.card);
  /** Pendant un cache-cache, la carte reste visible et vivante : seuls un bandeau et un rideau la recouvrent. */
  private readonly searchHint = h('p', { class: 'play__hint', attrs: { 'aria-live': 'polite' } });
  private readonly searchScore = h('span', { class: 'play__score' });
  private readonly searchBar = h('div', { class: 'play__bar', hidden: true }, this.searchScore, this.searchHint, button('Arrêter', () => this.leave(), 'button button--small'));
  private readonly curtain = h('div', { class: 'play__curtain', hidden: true, attrs: { 'aria-hidden': 'true' } });
  /** Consigne en grand, au début de chaque étape du cache-cache. */
  private readonly shout = h('p', { class: 'play__shout', hidden: true, attrs: { role: 'status' } });
  private encounter: WildRecord | null = null;
  /** Celui qui tient l'attraction où l'on se trouve ; `null` pendant une rencontre. */
  private host: Actor | null = null;
  /** Essai lancé depuis l'inspecteur : des Pokémon de passage, et rien ne compte. */
  private trial: { biome: BiomeDef; wild: Player; friend: Player } | null = null;
  private minigame: Minigame | null = null;
  private stage: Stage | null = null;
  /** Flèches tenues, la dernière en premier. */
  private steering: (-1 | 1)[] = [];
  private gameId: MinigameId = 'hide';
  private difficulty = 1;
  /** Dernier ami choisi pour courir : proposé d'office la fois suivante. */
  private friendUid: string | null = null;

  constructor(private readonly game: Game) {
    game.events.on('wildApproached', ({ uid }) => {
      const attraction = game.outing?.attractionOf(uid);
      if (attraction) this.visit(attraction);
      else if (game.outing?.shopkeeper?.uid === uid) openShop(game);
      else if (game.outing?.find(uid)) this.meet(uid);
      else game.outing?.greet(uid);
    });
    game.events.on('attractionChosen', ({ game: id, friendUid }) => {
      const host = game.outing?.hostOf(id);
      if (host) game.outing?.renderer.camera.centerOn(host);
      this.friendUid = friendUid;
      this.visit(id);
    });
    this.dialog.addEventListener('cancel', (event) => {
      if (!this.minigame?.quit) return;
      event.preventDefault();
      this.stop();
    });
    this.dialog.addEventListener('close', () => {
      if (!game.outing?.search) this.leave();
      if (game.tutorial === 'home') game.goHome();
    });
    game.events.on('sceneChanged', () => {
      if (!game.outing) this.leave();
    });
    this.canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.canvas.setPointerCapture(event.pointerId);
      if (this.stage) this.minigame?.press(this.stage.locate(event.clientX, event.clientY), event.pointerType === 'touch');
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (this.stage) this.minigame?.move?.(this.stage.locate(event.clientX, event.clientY), event.pointerType === 'touch');
    });
    for (const type of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(type, (event) => this.minigame?.release?.(this.stage?.locate(event.clientX, event.clientY)));
    const steer = (event: KeyboardEvent, isDown: boolean): void => {
      const direction = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : 0;
      const arrow = ARROWS[event.code];
      if (arrow && this.minigame?.tap) {
        if (isDown && !event.repeat) this.minigame.tap(arrow);
      } else if (direction !== 0 && this.minigame) {
        // Relâcher une flèche rend la main à l'autre si elle est encore tenue.
        this.steering = [...(isDown ? [direction] : []), ...this.steering.filter((other) => other !== direction)] as (-1 | 1)[];
        this.minigame.steer?.(this.steering[0] ?? 0);
      }
      else if (isDown && !event.repeat && ['Space', 'ArrowUp'].includes(event.code) && this.minigame && this.stage) {
        if (this.minigame.strike) this.minigame.strike();
        else this.minigame.press({ x: this.stage.width / 2, y: this.stage.height / 2 });
      }
      // Certains jeux se tiennent appuyés : relever la touche vaut lever le doigt.
      else if (!isDown && ['Space', 'ArrowUp'].includes(event.code) && this.minigame) this.minigame.release?.();
      else return;
      event.preventDefault();
    };
    this.dialog.addEventListener('keydown', (event) => steer(event, true));
    this.dialog.addEventListener('keyup', (event) => steer(event, false));
    document.body.append(this.shout, this.curtain, this.searchBar, this.dialog);
  }

  update(dt: number): void {
    this.followSearch();
    const { minigame, stage } = this;
    // Souvent, c'est le Pokémon ou le panier qui tient lieu de pointeur.
    this.game.isCovered = minigame !== null && stage !== null && !this.canvas.hidden;
    this.canvas.classList.toggle('hides-cursor', minigame !== null && !minigame.outcome && !minigame.showsCursor);
    if (!minigame || !stage) return;
    stage.fit(minigame.sight);
    for (let left = Math.min(dt, 0.1); left > 0 && !minigame.outcome; left -= MAX_STEP) minigame.update(Math.min(left, MAX_STEP));
    minigame.draw();
    setText(this.hint, minigame.hint);
    setText(this.score, minigame.score);
    if (minigame.outcome) this.finish(minigame.outcome);
  }

  private followSearch(): void {
    const { outing } = this.game;
    const search = outing?.search;
    const countdown = search?.countdown ?? null;
    this.searchBar.hidden = !search;
    this.curtain.hidden = countdown === null;
    const shout = search?.shout ?? '';
    this.shout.hidden = shout === '';
    if (!outing || !search) return;
    if (shout) setText(this.shout, shout);
    setText(this.searchHint, search.hint);
    setText(this.searchScore, search.score);
    if (countdown !== null) setText(this.curtain, String(countdown));
    if (!search.outcome) return;
    outing.endSearch();
    outing.isPaused = true;
    this.searchBar.hidden = this.curtain.hidden = this.shout.hidden = true;
    this.finish(search.outcome);
    this.dialog.showModal();
    this.focusMain();
  }

  // ── Avant ──────────────────────────────────────────────────────────────────

  private meet(uid: string): void {
    const { game } = this;
    const { outing } = game;
    const encounter = outing?.find(uid);
    if (!outing || !encounter || this.dialog.open || outing.search) return;
    this.encounter = encounter;
    this.host = null;
    outing.isPaused = true;
    const { creature } = encounter;
    game.pokedex.see(creature.speciesId);
    this.gameId = this.gameFor(encounter);
    this.difficulty = outing.difficultyOf(encounter);
    this.showIntro();
    const begin = (): void => {
      this.dialog.showModal();
      this.focusMain();
    };
    // Un shiny, ou un Pokémon qu'une seule victoire ne suffit pas à convaincre : on l'explique d'abord, une fois pour toutes.
    const news = ([creature.variant && 'shiny', WINS_NEEDED[outing.rarityOf(creature.speciesId)] > 1 && 'rarity'] as const).find((id) => id && !game.knows(id));
    if (!news) begin();
    else
      read(game, news, () => {
        game.learn(news);
        begin();
      });
  }

  /** Sans ami au ranch, impossible de courir : les fonceurs proposent autre chose, toujours la même chose. */
  private gameFor({ creature: { character, uid }, game: wished }: WildRecord): MinigameId {
    const { game } = this;
    if (wished && this.playable().includes(wished)) return wished;
    const { games, extras } = game.outing!.biome;
    const has = game.has.bind(game);
    if (game.roster.in('active').length > 0) return gameOf(character, { games, extras }, has);
    // Un uid pair ou impair partage les fonceurs entre les deux autres jeux.
    const rest = uid.charCodeAt(uid.length - 1) % 2 === 0 ? games : [...games].reverse();
    return gameOf(character, { games: MINIGAME_INFO[gameOf(character, { games, extras }, has)].friend ? rest : games, extras }, has, (id) => !MINIGAME_INFO[id].friend);
  }

  /** Les jeux possibles ici, maintenant ; sans ami au ranch, pas de course. */
  private playable(): MinigameId[] {
    const { game } = this;
    const hasFriend = game.roster.in('active').length > 0;
    return gamesIn(game.outing!.biome, game.has.bind(game), (id) => hasFriend || !MINIGAME_INFO[id].friend);
  }

  /** Entre deux parties, il a parfois envie d'autre chose. Vrai s'il change de jeu. */
  private changeMind(encounter: WildRecord): boolean {
    const others = this.playable().filter((id) => id !== this.gameId);
    if (WINS_NEEDED[this.game.outing!.rarityOf(encounter.creature.speciesId)] === 1 || others.length === 0 || !chance(CHANGE_OF_MIND)) return false;
    this.gameId = encounter.game = pick(others)!;
    return true;
  }

  /** Le jeu qu'il proposerait avec un ami au ranch. */
  private favoriteOf(character: Character): MinigameId {
    return gameOf(character, this.game.outing!.biome, this.game.has.bind(this.game));
  }

  private showIntro(): void {
    const { game, encounter, gameId } = this;
    if (!encounter || !game.outing) return;
    const { creature } = encounter;
    const species = game.speciesOf(creature);
    const { title, goal, friend, tiers } = MINIGAME_INFO[gameId];
    const tier = tierOf(this.difficulty);
    const rarity = game.outing.rarityOf(creature.speciesId);
    const needed = WINS_NEEDED[rarity];
    const canPlay = !friend || this.proposeFriend();
    const best = game.centre.medals[gameId];
    const play = this.playButton(() => this.showIntro());
    const isFull = !game.canWelcome;
    play.disabled = !canPlay || isFull;
    this.showCard(
      rarityBanner(game, rarity),
      h('div', { class: 'play__head' }, rarityPortrait(game, species, creature, rarity), h('div', {}, h('h2', {}, `${creature.variant ? '✨ ' : ''}${species.name}`), h('p', {}, `Caractère ${CHARACTER_INFO[creature.character].label}`), hearts(creature.friendship), h('p', { class: 'play__small' }, needed === 1 ? 'Une victoire suffit pour devenir amis.' : `${encounter.wins > 0 ? 'Encore ' : ''}${plural(Math.max(1, needed - encounter.wins), 'victoire')} pour devenir amis.`))),
      h('h3', {}, `Il propose : ${title.toLocaleLowerCase('fr')}`),
      h('p', {}, `${goal} `, this.helpButton(() => this.showIntro())),
      tiers && h('p', { class: 'play__small' }, h('strong', {}, TIER_LABEL[tier]), ` : ${tiers[tier]}`),
      friend && h('p', { class: 'play__small' }, describeChase(species, creature.character, game.outing.biome.scenery)),
      friend && this.friendPicker(),
      !encounter.game && gameId !== this.favoriteOf(creature.character) && h('p', { class: 'play__small' }, 'Il aurait aimé être poursuivi : revenez avec un ami au ranch.'),
      best && h('p', { class: 'play__small' }, `Votre record : ${MEDAL_LABEL[best].toLocaleLowerCase('fr')}`),
      this.acquaintance(species),
      isFull && h('p', { class: 'play__warning' }, `Votre ranch est complet (${game.activeLimit} places). Confiez d’abord un Pokémon à une famille, dans Adoptions, puis revenez le voir.`),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), game.canLure(encounter) && this.lureButton(encounter), play),
    );
  }

  /** Choisit d'office un ami pour jouer, le plus doué ou, à la fête, le moins heureux, si celui de la dernière fois n'est plus là ; faux si le ranch est vide. */
  private proposeFriend(): boolean {
    const { game, gameId } = this;
    const friends = game.roster.in('active');
    if (!friends.some(({ uid }) => uid === this.friendUid)) {
      const quality = MINIGAME_INFO[gameId].friend?.qualities[0];
      const appeal = (record: CreatureRecord): number => (quality ? record.qualities[quality] : 5 - record.happiness / 20) + (this.isKeen(record) ? 10 : 0);
      this.friendUid = [...friends].sort((a, b) => appeal(b) - appeal(a))[0]?.uid ?? null;
    }
    return this.friendUid !== null;
  }

  /** Vrai s'il a justement envie de ce jeu-là. */
  private isKeen({ uid }: CreatureRecord): boolean {
    return this.game.world.findActor(uid)?.wish === this.gameId;
  }

  private playButton(back: () => void): HTMLButtonElement {
    const start = (): void => void this.start();
    return button('Jouer', () => (this.game.settings.learnedGames.includes(this.gameId) ? start() : this.explain(back, start)), 'button button--primary');
  }

  private helpButton(back: () => void): HTMLButtonElement {
    return button('Comment jouer ?', () => this.explain(back), 'button button--quiet button--small');
  }

  // ── Attractions ────────────────────────────────────────────────────────────

  private visit(id: MinigameId): void {
    const { game } = this;
    const { outing } = game;
    const host = outing?.hostOf(id);
    if (!outing || !host || this.dialog.open || outing.search) return;
    this.host = host;
    this.encounter = null;
    this.gameId = id;
    this.difficulty = 1;
    outing.isPaused = true;
    game.pokedex.see(host.record.speciesId);
    this.showBooth();
    this.dialog.showModal();
    this.focusMain();
  }

  private showBooth(): void {
    const { game, host, gameId } = this;
    const { title, goal, attraction } = MINIGAME_INFO[gameId];
    if (!host || !attraction) return;
    const { unit, isRanked, hard } = attraction;
    const canBeHard = hard !== undefined && game.outing!.biome.level >= HARD.from;
    const isHard = canBeHard && this.difficulty > 1;
    const record = game.centre[isHard ? 'hardRecords' : 'records'][gameId];
    const medal = isRanked ? game.centre.medals[gameId] : medalFor(gameId, record ?? 0, this.difficulty);
    const medalAt = medalsOf(gameId, isHard ? this.difficulty : 1);
    const { fair } = game;
    const machine = fair.machineOf(gameId);
    const tokens = fair.tokensOf(gameId);
    const hasFriend = this.proposeFriend();
    const left = fair.leftIn(gameId);
    const isPusher = gameId === 'pusher';
    const play = machine && tokens === 0 && left === 0 ? this.tokenButton(machine) : this.playButton(() => this.showBooth());
    if (left > 0 && fair.pusher) play.textContent = 'Reprendre';
    const entry = game.entryOf(gameId);
    const missing = entry - game.centre.money;
    if (entry > 0) play.append(coins(game, entry));
    if (!hasFriend || missing > 0) play.disabled = true;
    this.showCard(
      h('div', { class: 'play__head' }, speciesPortrait(game, host.species, false, 96), h('div', {}, h('h2', {}, title), h('p', {}, `${host.species.name} vous attend.`), h('p', { class: 'play__small' }, 'L’ami qui joue en ressort plus heureux.'))),
      h('p', {}, `${goal} `, this.helpButton(() => this.showBooth())),
      canBeHard && this.choices('Difficulté', ['Normal', 'Difficile'].map((label, i) => ({ label, isChosen: isHard === (i === 1), choose: () => { this.difficulty = i === 1 ? HARD.difficulty : 1; this.showBooth(); } }))),
      isHard && h('p', { class: 'play__small' }, `${hard} Votre ami en ressort encore plus heureux.`),
      this.friendPicker(),
      h('p', { class: 'play__small' }, !medalAt ? 'Ici, on gagne des lots : ni points, ni classement, ni chronomètre.' : isRanked ? 'Or : 1re place · Argent : 2e · Bronze : 3e' : `Bronze : ${plural(medalAt.bronze, unit)} · Argent : ${medalAt.silver} · Or : ${medalAt.gold}`),
      featList(game, gameId),
      entry > 0 && h('p', { class: 'fair__purse' }, 'La partie se paie en pièces · en poche : ', coins(game, game.centre.money)),
      missing > 0 && h('p', { class: 'play__warning' }, `Il vous manque ${plural(missing, 'pièce')} : les familles en donnent à chaque adoption.`),
      left > 0 && h('p', {}, h('strong', {}, `${plural(left, 'pièce')} à jouer${tokens > 0 ? `, ${tokens > 1 ? `vos ${tokens} seaux compris` : 'votre seau compris'}` : ', et votre machine comme vous l’avez laissée'}.`)),
      machine && h('p', { class: 'fair__purse' }, isPusher ? `Un seau : ${fair.def.pusher.bucket} pièces · en poche : ` : `${plural(tokens, machine.name, machine.many)} · en poche : `, bills(game, fair.money)),
      machine && tokens === 0 && left === 0 && fair.priceOf(machine.price) > fair.money && h('p', { class: 'play__warning' }, `Il vous manque ${fair.sum(fair.priceOf(machine.price) - fair.money)} : gagnez-en aux autres stands.`),
      medalAt && record !== undefined && h('p', { class: 'play__small' }, `Votre record : ${plural(record, unit)}${medal ? `, ${MEDAL_LABEL[medal].toLocaleLowerCase('fr')}` : ''}`),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), isPusher && machine && left > 0 && this.tokenButton(machine, 'button'), play),
    );
  }

  /** Après une partie : on rejoue ; à la machine à pièces, on rachète un seau dès que le gobelet est vide. */
  private againButton(): HTMLButtonElement {
    const { fair } = this.game;
    const machine = this.gameId === 'pusher' ? fair.machineOf('pusher') : undefined;
    const isLeft = fair.leftIn(this.gameId) > 0;
    return machine && !isLeft ? this.tokenButton(machine) : button(isLeft ? 'Reprendre' : 'Rejouer', () => this.showBooth(), 'button button--primary');
  }

  /** Sans ticket, on ne joue pas : on en achète un ici même. */
  private tokenButton({ name, price }: MachineDef, look = 'button button--primary'): HTMLButtonElement {
    const { game, gameId } = this;
    const { fair } = game;
    const buy = button(`Acheter un ${name}`, () => {
      if (!fair.buyToken(gameId)) return;
      game.audio.play('pickup', { pitch: 1.3 });
      this.showBooth();
    }, look);
    buy.append(bills(game, fair.priceOf(price)));
    buy.disabled = fair.priceOf(price) > fair.money;
    return buy;
  }

  // ── Essai ──────────────────────────────────────────────────────────────────

  /** Joue à un mini-jeu depuis le ranch, sans rencontre ni récompense : la partie n'en garde aucune trace. */
  try(id: StageGameId): void {
    if (this.game.outing || this.dialog.open) return;
    this.gameId = id;
    this.difficulty = 1;
    const { biomes } = this.game.content;
    const biome = this.homesOf(id)[0] ?? biomes[0];
    if (!biome) return;
    this.settle(biome);
    this.dialog.showModal();
    this.focusMain();
  }

  /** Les lieux où l'on joue à ce jeu. */
  private homesOf(id: MinigameId): BiomeDef[] {
    return this.game.content.biomes.filter(({ games, extras, attractions }) => [...games, ...[...extras, ...attractions].map(({ game }) => game)].includes(id));
  }

  /** L'essai se passe dans ce lieu, avec ceux qui y vivent. */
  private settle(biome: BiomeDef): void {
    this.trial = { biome, wild: this.passerBy(biome), friend: this.passerBy(biome) };
    this.showTrial();
  }

  /** Un Pokémon de ce lieu, le temps d'un essai. */
  private passerBy(biome: BiomeDef): Player {
    const { species: all } = this.game.content;
    const species = pick([...biome.species.map(({ id }) => id), ...biome.guests].flatMap((id) => all.get(id) ?? [])) ?? [...all.values()][0]!;
    return { species, record: newCreature({ uid: 'essai', speciesId: species.id, nickname: species.name }) };
  }

  private choices(label: string, options: readonly { label: string; isChosen: boolean; choose: () => void }[]): HTMLElement {
    return h('div', { class: 'choices', attrs: { role: 'group', 'aria-label': label } }, ...options.map((option) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(option.isChosen) }, on: { click: option.choose } }, option.label)));
  }

  private showTrial(): void {
    const { game, trial, gameId } = this;
    if (!trial) return;
    const { title, goal, tiers } = MINIGAME_INFO[gameId];
    const levels = TIER_LABEL.map((label, i) => ({ label, isChosen: i === tierOf(this.difficulty), choose: () => { this.difficulty = TRIAL_LEVELS[i]!; this.showTrial(); } }));
    const places = this.homesOf(gameId).map((biome) => ({ label: biome.name, isChosen: biome === trial.biome, choose: () => this.settle(biome) }));
    this.showCard(
      h('div', { class: 'play__head' }, speciesPortrait(game, trial.wild.species, false, 96), h('div', {}, h('h2', {}, title), h('p', {}, `Un essai avec ${trial.wild.species.name}.`), h('p', { class: 'play__small' }, 'Rien ne compte : votre partie ne change pas.'))),
      h('p', {}, `${goal} `, this.helpButton(() => this.showTrial())),
      places.length > 1 && this.choices('Lieu', places),
      tiers && this.choices('Difficulté', levels),
      tiers && h('p', { class: 'play__small' }, tiers[tierOf(this.difficulty)]),
      h('div', { class: 'dialog__actions' }, button('Fermer', () => this.dialog.close()), this.playButton(() => this.showTrial())),
    );
  }

  private finishTrial({ medal, summary }: Outcome): void {
    this.game.audio.play(medal ? 'evolve' : 'pet', { volume: 0.7 });
    this.showCard(
      this.medal(medal),
      h('p', {}, summary),
      h('p', { class: 'play__small' }, 'C’était un essai : votre partie n’a pas changé.'),
      h('div', { class: 'dialog__actions' }, button('Terminé', () => this.dialog.close()), button('Rejouer', () => this.showTrial(), 'button button--primary')),
    );
  }

  private finishAttraction(outcome: Outcome): void {
    const { medal, summary } = outcome;
    const { game, gameId } = this;
    const friend = game.roster.find(this.friendUid);
    if (!friend) return this.dialog.close();
    const { happiness, isHappier, hadWish, isRecord, takings } = game.enjoyAttraction(gameId, friend.uid, outcome, this.difficulty > 1);
    const hasWon = medal !== null || (takings?.prizes.length ?? 0) > 0;
    const gauge = new Gauge();
    gauge.set(happinessText(friend.happiness), friend.happiness, friend.happiness >= READY_LEVEL);
    game.audio.play(hasWon ? 'evolve' : 'pet', { volume: 0.7 });
    this.showCard(
      medal === null && hasWon ? h('h2', {}, 'Gagné !') : game.fair.leftIn(gameId) > 0 ? h('h2', {}, 'À tout à l’heure !') : gameId === 'pusher' ? h('h2', {}, 'Le gobelet est vide') : this.medal(medal),
      h('p', {}, summary),
      isRecord && h('p', {}, h('strong', {}, 'Nouveau record !')),
      takings && (hasWon || takings.feats.length + takings.reached.length + takings.medal > 0) && this.takings(takings),
      speciesPortrait(game, game.speciesOf(friend), friend.variant, takings ? 72 : 120),
      h('p', {}, happiness > 0 ? `${friend.nickname} est plus heureux : +${happiness}${hadWish ? ', deux fois plus car il en avait envie !' : '.'}` : isHappier ? `${friend.nickname} est un peu plus heureux.` : describeLimit(game, friend) || `${friend.nickname} est déjà comblé.`),
      h('div', { class: 'profile__gauges' }, gauge.element),
      h('div', { class: 'dialog__actions' }, button('Terminé', () => this.dialog.close()), this.againButton()),
    );
  }

  /** Ce que la partie rapporte : la médaille, chaque exploit, et ce que contenaient les capsules. */
  private takings({ medal, purse, feats, prizes, reached }: Takings): HTMLElement {
    const { game } = this;
    const total = medal + purse + feats.reduce((sum, { bonus }) => sum + bonus, 0);
    const line = (name: string, value: number): HTMLElement => h('li', {}, h('span', {}, name), bills(game, value, '+'));
    return h(
      'div',
      { class: 'exploits takings' },
      h('ul', {}, medal > 0 && line('La partie', medal), purse > 0 && line('Les capsules', purse), ...feats.map(({ name, bonus }) => line(`★ ${name}`, bonus)), total > 0 && h('li', { class: 'takings__total' }, h('strong', {}, 'Gagné'), bills(game, total, '+'))),
      ...prizes.map((prize) => prizeCard(game, prize)),
      ...reached.map(({ name }) => h('p', { class: 'takings__reached' }, `Grand succès : ${name} ! Récompense à prendre dans « Succès ».`)),
    );
  }

  /** Le tutoriel d'un mini-jeu, une image par page ; il s'impose avant la toute première partie. */
  private explain(back: () => void, next = back): void {
    const { game, gameId } = this;
    const { title, goal, rules } = MINIGAME_INFO[gameId];
    const understood = (): void => {
      const { learnedGames } = game.settings;
      if (!learnedGames.includes(gameId)) game.changeSettings({ learnedGames: [...learnedGames, gameId] });
      next();
    };
    const pages = [['Le but', goal] as const, ...rules].map(([name, text], i) => ({ image: `tuto_${gameId}_${i + 1}`, title: name, text }));
    this.showCard(h('h2', { class: 'guide__title' }, title), ...illustratedPages(pages, { leaveLabel: 'Retour', leave: back, finishLabel: 'Compris !', finish: understood }));
  }

  /** Ce que l'on sait de l'espèce : autant de points que d'amis, jusqu'à la connaître assez pour ne plus jouer. */
  private acquaintance({ id, name }: SpeciesDef): HTMLElement {
    const { pokedex, world } = this.game;
    const count = pokedex.friendsOf(id);
    const left = FAMILIAR_AFTER - count;
    const news =
      left > 0
        ? `Encore ${plural(left, 'ami')} de cette espèce, et une baie suffira pour les suivants.`
        : world.garden.berries < LURE_PRICE
          ? `Vous connaissez bien ${name} : une baie suffirait, mais votre panier est vide.`
          : `Vous connaissez bien ${name} : une baie suffit, sans jouer.`;
    return h(
      'div',
      { class: `acquaintance${left > 0 ? '' : ' is-familiar'}` },
      h('span', { class: 'pips', attrs: { role: 'img', 'aria-label': `${plural(count, 'ami')} de cette espèce` } }, ...Array.from({ length: FAMILIAR_AFTER }, (_, i) => h('span', { class: i < count ? 'is-on' : '' }))),
      h('p', {}, news),
    );
  }

  private lureButton(encounter: WildRecord): HTMLElement {
    const { game } = this;
    const lure = button('Tendre une baie', () => this.lure(encounter), 'button button--berry');
    lure.prepend(berries(game, LURE_PRICE));
    lure.disabled = game.world.garden.berries < LURE_PRICE || !game.canWelcome;
    return lure;
  }

  private lure(encounter: WildRecord): void {
    const { game } = this;
    const { creature } = encounter;
    const species = game.speciesOf(creature);
    const record = game.lureWild(encounter);
    if (!record) return;
    this.encounter = null;
    game.audio.play('eat', { volume: 0.8 });
    const [food] = game.content.items.foods;
    this.showCard(
      h('h2', {}, 'Il vous fait confiance'),
      h('div', { class: 'lure' }, food && h('span', { class: 'lure__berry', attrs: { 'aria-hidden': 'true' } }, sheetIcon(game.sprites.item(food), 48)), speciesPortrait(game, species, creature.variant, 120)),
      ...this.welcome(species, record),
      h('div', { class: 'dialog__actions' }, button('Super !', () => this.dialog.close(), 'button button--primary')),
    );
  }

  /** C'est un ami : où il vous attend. */
  private welcome({ name }: SpeciesDef, { location }: CreatureRecord): HTMLElement[] {
    return [h('h3', {}, `${name} est votre ami !`), h('p', {}, location === 'active' ? 'Il file au ranch, où il vous attendra.' : 'Le ranch est complet : il vous attend au PC.')];
  }

  /** Choix de l'ami du ranch qui jouera. */
  private friendPicker(): HTMLElement {
    const { game, gameId } = this;
    const { friend, attraction } = MINIGAME_INFO[gameId];
    const runners = game.roster.in('active');
    if (!friend) return h('div');
    if (runners.length === 0) return h('p', { class: 'play__warning' }, friend.missing);
    const list = h('div', { class: 'runners', attrs: { role: 'group', 'aria-label': friend.question } });
    const render = (): void =>
      list.replaceChildren(
        ...runners.map((record) =>
          h(
            'button',
            {
              type: 'button',
              class: 'choice runner',
              title: friend.qualities.length === 0 ? record.nickname : friend.qualities.map((name) => `${QUALITY_LABEL[name]} ${record.qualities[name]} sur 5`).join(', '),
              attrs: { 'aria-pressed': String(record.uid === this.friendUid) },
              on: {
                click: () => {
                  this.friendUid = record.uid;
                  render();
                },
              },
            },
            speciesPortrait(game, game.speciesOf(record), record.variant, 40),
            h(
              'span',
              {},
              `${record.nickname}${this.isKeen(record) ? ' !' : ''}`,
              friend.qualities.length > 0 && h('small', {}, friend.qualities.map((name) => `${QUALITY_LABEL[name]} ${record.qualities[name]}`).join(' · ')),
              attraction && h('small', {}, this.isKeen(record) ? 'En a très envie' : happinessText(record.happiness)),
            ),
          ),
        ),
      );
    render();
    return h('div', {}, h('p', { class: 'play__small' }, friend.question), list);
  }

  // ── Pendant ────────────────────────────────────────────────────────────────

  private async start(): Promise<void> {
    const { game, encounter, host, trial } = this;
    const creature = trial?.wild.record ?? encounter?.creature ?? host?.record;
    const biome = trial?.biome ?? game.outing?.biome;
    if (!creature || !biome) return;
    const { scenery, place } = biome;
    const wild: Player = { record: creature, species: game.speciesOf(creature) };
    const runner = MINIGAME_INFO[this.gameId].friend ? (trial?.friend.record ?? game.roster.find(this.friendUid)) : undefined;
    const friend: Player | null = runner ? { record: runner, species: game.speciesOf(runner) } : null;
    this.showCard(h('p', {}, 'On se prépare…'));
    const { cast = [], shinyCast = [] } = MINIGAME_INFO[this.gameId];
    const extras = [cast, shinyCast].flatMap((ids, i) => ids.flatMap((id) => game.content.species.get(id) ?? []).map((species) => game.sprites.whenReady(species, i === 1)));
    await Promise.all([...[wild, friend].map((player) => player && game.sprites.whenReady(player.species, player.record.variant)), ...extras]);
    // La fenêtre a pu être fermée entre-temps.
    if (this.encounter !== encounter || this.host !== host || this.trial !== trial || !this.dialog.open) return;
    if (this.gameId === 'hide') {
      if (!encounter || !game.outing) return;
      game.outing.isPaused = false;
      game.outing.startSearch(encounter, this.difficulty);
      this.dialog.close();
      return;
    }
    // On ne paie qu'ici : une image qui manque ne coûte rien.
    if (host && !game.payEntry(this.gameId)) return this.showBooth();
    this.steering = [];
    this.card.hidden = true;
    this.bar.hidden = this.canvas.hidden = false;
    this.stage = new Stage(this.canvas, game.sprites, scenery.tileFiles, place.land);
    this.stage.fit();
    this.minigame = startMinigame(this.gameId, { stage: this.stage, content: dressed(game.content, scenery), scenery, wild, friend, missing: game.fair.missingPlushes, ...(trial ? {} : { pusher: game.fair.pusher, keepPusher: (record: PusherRecord) => void (game.fair.pusher = record) }), difficulty: this.difficulty, play: (id, pitch = 1, volume = 1) => game.audio.play(id, { pitch, volume }) });
    // Le clavier doit répondre tout de suite, sans bouton sous la barre d'espace.
    this.canvas.focus();
  }

  // ── Après ──────────────────────────────────────────────────────────────────

  private finish(outcome: Outcome): void {
    const { game, encounter } = this;
    const { medal, summary, berries: picked = 0 } = outcome;
    this.minigame = null;
    if (this.trial) return this.finishTrial(outcome);
    if (this.host) return this.finishAttraction(outcome);
    if (!encounter || !game.outing) return;
    const { creature } = encounter;
    const species = game.speciesOf(creature);
    game.outing.reward(encounter, medal);
    const reward = medal ? game.centre.award(this.gameId, medal, this.difficulty) : 0;
    if (picked > 0) game.world.garden.receiveBerries(picked);
    const loot = picked > 0 && game.usesBerries && h('p', { class: 'play__small' }, `+${plural(picked, 'baie')} au panier du ranch`);
    const isFriend = creature.friendship >= FULL_TRUST;
    game.audio.play(medal ? 'evolve' : 'pet', { volume: 0.7 });
    if (isFriend) {
      // L'amitié est acquise dès maintenant : fermer la fenêtre ne doit pas la faire perdre.
      const record = game.befriendWild(encounter);
      this.encounter = null;
      this.showCard(
        this.medal(medal),
        h('p', {}, summary),
        speciesPortrait(game, species, creature.variant, 120),
        ...this.welcome(species, record),
        loot,
        reward > 0 && h('p', { class: 'play__small' }, `+${reward} pièces pour la médaille d’or`),
        h('div', { class: 'dialog__actions' }, button(game.tutorial === 'home' ? 'Rentrer au ranch' : 'Super !', () => this.dialog.close(), 'button button--primary')),
      );
      return;
    }
    this.difficulty = game.outing.difficultyOf(encounter);
    const hasChanged = this.changeMind(encounter);
    this.showCard(
      this.medal(medal),
      h('p', {}, summary),
      speciesPortrait(game, species, creature.variant, 96),
      hearts(creature.friendship),
      h('p', {}, medal ? `${species.name} s’est bien amusé, et veut déjà rejouer.` : `Pas grave ! ${species.name} vous aime quand même un peu plus.`),
      hasChanged && h('p', { class: 'play__change' }, `Il a envie de changer de jeu : ${MINIGAME_INFO[this.gameId].title.toLocaleLowerCase('fr')} !`),
      loot,
      reward > 0 && h('p', { class: 'play__small' }, `+${reward} pièces pour la médaille d’or`),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), button(medal || hasChanged ? 'Continuer' : 'Réessayer', () => this.showIntro(), 'button button--primary')),
    );
    game.save();
  }

  private medal(medal: Medal | null): HTMLElement {
    return medal ? h('h2', { class: `medal medal--${medal}` }, h('span', { attrs: { 'aria-hidden': 'true' } }), MEDAL_LABEL[medal]) : h('h2', {}, 'Presque !');
  }

  private showCard(...content: Parameters<typeof h>[2][]): void {
    this.bar.hidden = this.canvas.hidden = true;
    this.card.hidden = false;
    this.card.replaceChildren(...content.filter((child): child is Node | string => Boolean(child)));
    this.focusMain();
  }

  /** Entrée doit suffire pour continuer. */
  private focusMain(): void {
    this.card.querySelector<HTMLElement>('.button--primary:not(:disabled)')?.focus({ preventScroll: true });
    // Sur un petit écran, la carte se lit depuis le début.
    this.dialog.scrollTop = 0;
  }

  /** « Arrêter » : un jeu qui garde son état remet d'abord ce qu'il doit. */
  private stop(): void {
    const outcome = this.minigame?.quit?.();
    this.game.save();
    if (outcome) this.finish(outcome);
    else this.dialog.close();
  }

  private leave(): void {
    this.minigame = null;
    this.stage = null;
    this.encounter = null;
    this.host = null;
    this.trial = null;
    this.game.outing?.endSearch();
    if (this.game.outing) this.game.outing.isPaused = false;
  }
}
