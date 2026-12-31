import { CHARACTER_INFO, gameOf, gamesIn, happinessText, newCreature, QUALITY_LABEL, READY_LEVEL } from '../centre/nature';
import { isDuel, MEDALS } from '../core/types';
import type { BiomeDef, Character, CreatureRecord, Direction, MachineDef, Medal, MinigameId, PusherRecord, SpeciesDef, WildRecord } from '../core/types';
import { dressed } from '../data/biomes';
import { LURE_PRICE, type Game } from '../game';
import type { Takings } from '../centre/fair';
import { chance, pick } from '../core/math';
import { plural } from '../core/text';
import { startMinigame, type StageGameId } from '../minigames/catalogue';
import { HARD, medalFor, medalsOf, MEDAL_LABEL, MINIGAME_INFO, TIER_LABEL, tierOf, type Minigame, type Outcome, type Player } from '../minigames/minigame';
import { describeChase } from '../minigames/chase';
import { Stage } from '../minigames/stage';
import { WINS_NEEDED } from '../outing/outing';
import { FULL_TRUST } from '../world/visitors';
import { FAMILIAR_AFTER } from '../save/bestiary';
import { holds, spend, starLeft, starOf } from '../secrets/favours';
import { giveHand, helpsOf, WAGES } from '../secrets/locals';
import type { GameEvents } from '../core/gameEvents';
import type { Actor } from '../world/actor';
import { berries } from './basket';
import { describeLimit } from './creatures/mood';
import { coins, Gauge } from './coins';
import { conditions, cupCard, cupRow, metalOf } from './champion';
import { button, h, setText } from './dom';
import { bills, featList, openShop, prizeCard } from './fair';
import { hearts } from './hearts';
import { menuIcon } from './iconButton';
import { sheetIcon, speciesPortrait } from './images';
import { illustratedPages } from './pages';
import { friendPortrait } from './centre/family';
import { read } from './discoveries';
import { chapterOf, nameOn } from './notebook';
import { rarityBanner, rarityPortrait } from './rarity';

/** Chance qu'un animal qui demande plusieurs victoires ait envie d'un autre jeu pour la partie suivante. */
const CHANGE_OF_MIND = 0.3;
/** Évite qu'une image lente ne fasse traverser un obstacle. */
const MAX_STEP = 1 / 60;
/** Les flèches, pour les jeux qui se servent des quatre. */
const ARROWS: Partial<Record<string, Direction>> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down' };
/** Difficultés proposées à l'essai : d'un animal courant à un légendaire. */
const TRIAL_LEVELS = [1, 3, 5] as const;
/** Les trois trophées d'un champion, à ces trois difficultés. */
const METALS = ['Bronze', 'Argent', 'Or'] as const;
/** Ce qu'un chocolat chaud retire à la difficulté : un palier. */
const COMFORT = 2;
/** Difficulté du premier coup de main que l'on donne à quelqu'un, puis des suivants. */
const ERRAND = { first: 1, next: 3 } as const;

/** Rencontre avec un animal sauvage : on fait connaissance, on joue, et l'on devient amis. */
export class Playground {
  private readonly canvas = h('canvas', { class: 'play__canvas', attrs: { 'aria-label': 'Mini-jeu', tabindex: '-1' } });
  private readonly hint = h('p', { class: 'play__hint', attrs: { 'aria-live': 'polite' } });
  private readonly score = h('span', { class: 'play__score' });
  /** La médaille que valent déjà ses points : elle se gagne sous nos yeux, pas à la dernière seconde. */
  private readonly award = h('span', { class: 'play__award' });
  private held: Medal | null = null;
  private readonly bar = h('div', { class: 'play__bar' }, h('div', { class: 'play__tally' }, this.award, this.score), this.hint, button('Arrêter', () => this.stop(), 'button button--small'));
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
  /** L'inséparable de celui que l'on a abordé : ils jouent tous les deux. */
  private mate: WildRecord | null = null;
  /** Celui qui tient l'attraction où l'on se trouve ; `null` pendant une rencontre. */
  private host: Actor | null = null;
  /** Le coup de main que l'on est en train de donner. */
  private errand: GameEvents['errandOffered'] | null = null;
  /** Essai lancé depuis l'inspecteur : des animaux de passage, et rien ne compte. */
  private trial: { biome: BiomeDef; wild: Player; mate: Player; isDuo: boolean; friend: Player } | null = null;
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
    game.events.on('errandOffered', (errand) => this.lend(errand));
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
    // Souvent, c'est l'animal ou le panier qui tient lieu de pointeur.
    this.game.isCovered = minigame !== null && stage !== null && !this.canvas.hidden;
    this.canvas.classList.toggle('hides-cursor', minigame !== null && !minigame.outcome && !minigame.showsCursor);
    if (!minigame || !stage) return;
    stage.fit(minigame.sight);
    for (let left = Math.min(dt, 0.1); left > 0 && !minigame.outcome; left -= MAX_STEP) minigame.update(Math.min(left, MAX_STEP));
    minigame.draw();
    setText(this.hint, minigame.hint);
    setText(this.score, minigame.score);
    this.showAward(minigame.award ?? null);
    if (minigame.outcome) this.finish(minigame.outcome);
  }

  private showAward(medal: Medal | null): void {
    if (medal === this.held) return;
    const isBetter = MEDALS.indexOf(medal!) > MEDALS.indexOf(this.held!);
    this.held = medal;
    this.award.replaceChildren(...(medal ? [menuIcon(this.game, medal, 40)] : []));
    if (!isBetter) return;
    this.award.animate([{ transform: 'translate(46px, 92px) scale(3.2) rotate(-14deg)', opacity: 0 }, { transform: 'translate(46px, 92px) scale(3) rotate(6deg)', opacity: 1, offset: 0.22 }, { transform: 'translate(46px, 92px) scale(3)', opacity: 1, offset: 0.62 }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1100, easing: 'ease-in-out' });
    this.game.audio.play('fanfare', { volume: 0.45, pitch: 1 + MEDALS.indexOf(medal!) * 0.12 });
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
    const found = outing?.find(uid);
    if (!outing || !found || this.dialog.open || outing.search) return;
    const [encounter, mate = null] = outing.pairOf(found) as [WildRecord, WildRecord?];
    this.encounter = encounter;
    this.mate = mate;
    this.host = null;
    outing.isPaused = true;
    const { creature } = encounter;
    for (const { creature } of this.party) game.bestiary.see(creature.speciesId);
    this.gameId = this.gameFor(encounter);
    this.difficulty = this.softened(outing.difficultyOf(encounter));
    this.showIntro();
    const begin = (): void => {
      this.dialog.showModal();
      this.focusMain();
    };
    // Un animal chromatique, ou un animal qu'une seule victoire ne suffit pas à convaincre : on l'explique d'abord, une fois pour toutes.
    const news = ([mate && 'duo', this.party.some(({ creature }) => creature.variant) && 'chroma', WINS_NEEDED[outing.rarityOf(creature.speciesId)] > 1 && 'rarity'] as const).find((id) => id && !game.knows(id));
    if (!news) begin();
    else
      read(game, news, () => {
        game.learn(news);
        begin();
      });
  }

  /** Un chocolat chaud dans le ventre, on joue un palier en dessous. */
  private softened(difficulty: number): number {
    return holds(this.game, 'cocoa') ? Math.max(1, difficulty - COMFORT) : difficulty;
  }

  /** Vrai si le chocolat chaud va servir à cette partie-là. */
  private get isComforted(): boolean {
    const { encounter, game } = this;
    return encounter !== null && game.outing !== null && this.difficulty < game.outing.difficultyOf(encounter);
  }

  /** Ceux avec qui l'on fait connaissance : un sauvage, ou deux inséparables. */
  private get party(): WildRecord[] {
    return [this.encounter, this.mate].filter((one) => one !== null);
  }

  /** Sans ami au ranch, impossible de courir : les fonceurs proposent autre chose, toujours la même chose. */
  private gameFor({ creature: { character, uid }, game: wished }: WildRecord): MinigameId {
    const { game } = this;
    if (wished && this.playable().includes(wished)) return wished;
    const { games, extras } = game.outing!.biome;
    const has = game.has.bind(game);
    // À deux, le jeu du lieu et la balle se partagent les rencontres, toujours le même pour les mêmes inséparables.
    if (this.mate) {
      const duos = this.playable();
      return duos[uid.charCodeAt(uid.length - 1) % duos.length] ?? games[0]!;
    }
    if (game.roster.in('active').length > 0) return gameOf(character, { games, extras }, has);
    // Un uid pair ou impair partage les fonceurs entre les deux autres jeux.
    const rest = uid.charCodeAt(uid.length - 1) % 2 === 0 ? games : [...games].reverse();
    return gameOf(character, { games: MINIGAME_INFO[gameOf(character, { games, extras }, has)].friend ? rest : games, extras }, has, (id) => !MINIGAME_INFO[id].friend);
  }

  /** Les jeux possibles ici, maintenant. */
  private playable(): MinigameId[] {
    return gamesIn(this.game.outing!.biome, this.game.has.bind(this.game), (id) => this.canPlay(id));
  }

  /** Sans ami au ranch, pas de course ; et deux inséparables jouent à deux. */
  private canPlay(id: MinigameId): boolean {
    const { friend, duo } = MINIGAME_INFO[id];
    return (!friend || this.game.roster.in('active').length > 0) && (!this.mate || duo !== undefined);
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
    const { game, encounter, mate, gameId, party } = this;
    if (!encounter || !game.outing) return;
    const { creature } = encounter;
    const species = game.speciesOf(creature);
    const { title, goal, friend, tiers, duo } = MINIGAME_INFO[gameId];
    const tier = tierOf(this.difficulty);
    const rarity = game.outing.rarityOf(creature.speciesId);
    const needed = WINS_NEEDED[rarity];
    const canPlay = !friend || this.proposeFriend();
    const best = game.centre.medals[gameId];
    const play = this.playButton(() => this.showIntro());
    const isFull = !game.canWelcome(party.length);
    play.disabled = !canPlay || isFull;
    this.showCard(
      rarityBanner(game, rarity),
      h('div', { class: `play__head${mate ? ' play__head--duo' : ''}` }, ...party.map(({ creature: one }) => rarityPortrait(game, game.speciesOf(one), one, rarity)), h('div', {}, h('h2', {}, `${party.some(({ creature: one }) => one.variant) ? '✨ ' : ''}${this.namesOf(party.map((one) => one.creature))}`), h('p', {}, mate ? 'Inséparables : ils viendront ensemble.' : `Caractère ${CHARACTER_INFO[creature.character].label}`), hearts(creature.friendship), h('p', { class: 'play__small' }, needed === 1 ? 'Une victoire suffit pour devenir amis.' : `${encounter.wins > 0 ? 'Encore ' : ''}${plural(Math.max(1, needed - encounter.wins), 'victoire')} pour devenir amis.`))),
      h('h3', {}, `${mate ? 'Ils proposent' : 'Il propose'} : ${title.toLocaleLowerCase('fr')}${mate ? ', en duo' : ''}`),
      h('p', {}, `${(mate && duo) || goal} `, this.helpButton(() => this.showIntro())),
      tiers && h('p', { class: 'play__small' }, h('strong', {}, TIER_LABEL[tier]), ` : ${tiers[tier]}`),
      this.isComforted && h('p', { class: 'play__change' }, 'Votre chocolat chaud vous donne du courage : un palier plus facile, pour cette partie.'),
      friend && h('p', { class: 'play__small' }, describeChase(species, creature.character, game.outing.biome.scenery)),
      friend && this.friendPicker(),
      !mate && !encounter.game && gameId !== this.favoriteOf(creature.character) && h('p', { class: 'play__small' }, 'Il aurait aimé être poursuivi : revenez avec un ami au ranch.'),
      best && h('p', { class: 'play__small' }, `Votre record : ${MEDAL_LABEL[best].toLocaleLowerCase('fr')}`),
      mate ? game.canLure(encounter) && h('p', { class: 'play__small' }, `Vous les connaissez bien tous les deux : ${plural(LURE_PRICE * 2, 'baie')} suffisent, sans jouer.`) : this.acquaintance(species),
      isFull && h('p', { class: 'play__warning' }, mate ? `Il leur faut deux places au ranch (${game.activeLimit} en tout). Confiez d’abord un animal à une famille, dans Adoptions, puis revenez les voir.` : `Votre ranch est complet (${game.activeLimit} places). Confiez d’abord un animal à une famille, dans Adoptions, puis revenez le voir.`),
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

  private playButton(back: () => void, label = 'Jouer'): HTMLButtonElement {
    const start = (): void => void this.start();
    return button(label, () => {
      const { learnedGames, learnedDuos } = this.game.settings;
      if (!learnedGames.includes(this.gameId)) this.explain(back, start);
      // On connaît déjà le jeu : seule la règle à deux est nouvelle.
      else if (this.isDuo && !learnedDuos.includes(this.gameId)) this.explain(back, start, true);
      else start();
    }, 'button button--primary');
  }

  private get isDuo(): boolean {
    return this.trial ? this.trial.isDuo : this.mate !== null;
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
    this.encounter = this.mate = null;
    this.gameId = id;
    outing.isPaused = true;
    game.bestiary.see(host.record.speciesId);
    // Un champion propose d'office le prochain trophée à gagner.
    this.difficulty = game.champion && isDuel(id) ? TRIAL_LEVELS[Math.min(game.champion.wins, MEDALS.length - 1)]! : 1;
    this.showStall();
    const begin = (): void => {
      this.dialog.showModal();
      this.focusMain();
    };
    if (!isDuel(id) || game.knows('champion')) return begin();
    read(game, 'champion', () => {
      game.learn('champion');
      begin();
    });
  }

  /** La carte de celui que l'on est venu voir : un champion, ou celui qui tient une attraction. */
  private showStall(): void {
    if (isDuel(this.gameId)) this.showChampion();
    else this.showBooth();
  }

  private showChampion(): void {
    const { game, host, gameId } = this;
    const { champion } = game;
    const habitat = game.outing?.biome;
    if (!host || !champion || !habitat) return;
    const { def, isReady, wins } = champion;
    const { title, goal, tiers } = MINIGAME_INFO[gameId];
    const tier = tierOf(this.difficulty);
    const head = h('div', { class: 'play__head' }, speciesPortrait(game, host.species, false, 96), h('div', {}, h('h2', {}, host.species.name), h('p', {}, def.title), cupRow(game, habitat, wins)));
    if (!isReady)
      return this.showCard(
        head,
        h('h3', {}, 'Il attend un adversaire à sa taille'),
        h('p', {}, `Gagnez l’or dans les ${habitat.games.length} jeux d’ici, et il acceptera votre défi.`),
        conditions(game, habitat.games),
        h('p', { class: 'play__small' }, 'Les animaux du lieu vous proposent ces jeux : plus vous jouez bien, plus la médaille est belle.'),
        h('div', { class: 'dialog__actions' }, button('Je reviendrai !', () => this.dialog.close(), 'button button--primary')),
      );
    const play = this.playButton(() => this.showChampion(), 'Défier');
    play.disabled = !this.proposeFriend();
    this.showCard(
      head,
      h('h3', {}, `Son défi : ${title.toLocaleLowerCase('fr')}`),
      h('p', {}, `${goal} `, this.helpButton(() => this.showChampion())),
      wins > 0 && this.choices('Trophée', MEDALS.slice(0, wins + 1).map((_, i) => ({ label: METALS[i]!, isChosen: i === tier, choose: () => { this.difficulty = TRIAL_LEVELS[i]!; this.showChampion(); } }))),
      h('p', { class: 'play__small' }, tiers![tier]),
      h('p', { class: 'play__small' }, tier < wins ? 'Ce trophée est déjà à vous : il rejoue pour le plaisir.' : `À gagner : son trophée ${metalOf(tier)}, à poser où vous voulez.`),
      this.friendPicker(),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), play),
    );
  }

  /** Après un duel : le trophée s'il est gagné pour la première fois, ou la revanche. */
  private finishDuel(outcome: Outcome): void {
    const { game, host } = this;
    const friend = game.roster.find(this.friendUid);
    if (!friend || !host) return this.dialog.close();
    const { medal, summary } = outcome;
    const { cup, happiness, isHappier } = game.settleDuel(friend.uid, outcome);
    const wins = game.champion?.wins ?? 0;
    const { name } = host.species;
    const isMore = cup !== null && wins < MEDALS.length;
    if (isMore) this.difficulty = TRIAL_LEVELS[wins]!;
    game.audio.play(medal ? 'fanfare' : 'pet', { volume: 0.7 });
    this.showCard(
      h('h2', {}, medal ? 'Victoire !' : 'Pas cette fois !'),
      h('p', {}, summary),
      cup ? cupCard(game, cup) : speciesPortrait(game, medal ? game.speciesOf(friend) : host.species, medal ? friend.variant : false, 96),
      cup && h('h3', {}, cup.name),
      cup && h('p', {}, game.has('decor') ? 'Il est à vous ! Posez-le au ranch ou dans la maison, avec l’outil Décorer.' : `Il est à vous ! Il vous attend au ranch : vous pourrez le poser dès le niveau ${game.content.ranch.unlocks.decor}, avec l’outil Décorer.`),
      happiness > 0 ? h('p', { class: 'play__small' }, `${friend.nickname} est plus heureux : +${happiness}.`) : isHappier && h('p', { class: 'play__small' }, `${friend.nickname} est un peu plus heureux.`),
      isMore ? h('p', { class: 'play__change' }, `${name} en redemande : son trophée ${metalOf(wins)} vous attend !`) : cup ? h('p', { class: 'play__change' }, `Trois victoires : ${name} vous tire son chapeau !`) : !medal && h('p', {}, `${name} vous attend pour la revanche.`),
      h('div', { class: 'dialog__actions' }, button('Terminé', () => this.dialog.close()), button(isMore ? 'Continuer' : medal ? 'Rejouer' : 'Revanche !', () => this.showChampion(), 'button button--primary')),
    );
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
      starOf(game) === gameId && h('p', { class: 'fair__purse' }, h('strong', {}, starLeft(game) > 0 ? `★ Stand du jour : la médaille est payée double, encore ${plural(starLeft(game), 'partie')}.` : '★ Stand du jour : vous avez joué toutes les parties payées double. À demain !')),
      game.playsAce(gameId) && h('p', { class: 'fair__purse' }, h('strong', {}, 'Un as de Lucette paie cette partie.')),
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

  // ── Coups de main ──────────────────────────────────────────────────────────

  /** Quelqu'un du lieu a besoin de nous : son animal nous attend déjà. */
  private lend(errand: GameEvents['errandOffered']): void {
    const { game } = this;
    const { outing } = game;
    const { local, mate } = errand;
    if (!outing || !local.errand || this.dialog.open || outing.search) return;
    this.errand = errand;
    this.encounter = this.mate = this.host = null;
    this.gameId = local.errand.game;
    // La première fois, tout doucement ; ensuite, on nous fait confiance.
    this.difficulty = helpsOf(game, local.id) === 0 ? ERRAND.first : ERRAND.next;
    outing.isPaused = true;
    game.bestiary.see(mate.record.speciesId);
    this.showErrand();
    this.dialog.showModal();
    this.focusMain();
  }

  /** Son portrait, et son nom si l'on connaît toute son histoire. */
  private errandHead(title: string): HTMLElement {
    const { local } = this.errand!;
    return h('div', { class: 'play__head' }, friendPortrait(this.game, local.id, 'pair'), h('div', {}, h('h2', {}, title), h('p', {}, nameOn(this.game, chapterOf(local.id)!))));
  }

  private showErrand(): void {
    const { game, errand, gameId } = this;
    const job = errand?.local.errand;
    if (!errand || !job) return;
    const { title, goal, tiers } = MINIGAME_INFO[gameId];
    const tier = tierOf(this.difficulty);
    this.showCard(
      this.errandHead('Un coup de main ?'),
      h('p', {}, job.asks[helpsOf(game, errand.local.id) % job.asks.length]!),
      h('h3', {}, `${title}, avec ${errand.mate.species.name}`),
      h('p', {}, `${goal} `, this.helpButton(() => this.showErrand())),
      tiers && h('p', { class: 'play__small' }, h('strong', {}, TIER_LABEL[tier]), ` : ${tiers[tier]}`),
      h('p', { class: 'wages' }, ...MEDALS.map((medal) => h('span', { attrs: { title: MEDAL_LABEL[medal] } }, menuIcon(game, medal, 32), coins(game, WAGES[medal])))),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), this.playButton(() => this.showErrand(), 'Aider')),
    );
  }

  /** Un service rendu ne se rend qu'une fois ; raté, on recommence autant que l'on veut. */
  private finishErrand({ medal, summary, berries: picked = 0, points = 0 }: Outcome): void {
    const { game, errand, gameId } = this;
    const job = errand?.local.errand;
    if (!errand || !job) return this.dialog.close();
    const { local, mate } = errand;
    const { name, id } = mate.species;
    if (picked > 0) game.world.garden.receiveBerries(picked);
    const loot = picked > 0 && game.usesBerries && h('p', { class: 'play__small' }, `Il y en avait même trop : +${plural(picked, 'baie')} au panier du ranch`);
    game.audio.play(medal ? 'fanfare' : 'pet', { volume: 0.7 });
    if (!medal)
      return this.showCard(
        this.medal(null),
        h('p', {}, summary),
        speciesPortrait(game, mate.species, false, 96),
        h('p', {}, `${name} ne vous en veut pas du tout, et il est prêt à recommencer.`),
        loot,
        h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), button('Réessayer', () => this.showErrand(), 'button button--primary')),
      );
    const thanks = job.thanks[helpsOf(game, local.id) % job.thanks.length]!;
    const { champion } = game;
    giveHand(game, local.id);
    game.bestiary.see(id);
    // C'est une vraie partie de ce jeu : la médaille compte.
    game.centre.score(gameId, medal, points, this.difficulty > 1);
    game.centre.earn(WAGES[medal]);
    const call = champion && !champion.isReady && game.champion?.isReady && h('p', { class: 'play__change' }, `L’or dans tous les jeux d’ici ! ${game.outing?.champion?.species.name} accepte votre défi.`);
    game.callChampion();
    this.showCard(
      this.medal(medal),
      h('p', {}, summary),
      this.errandHead('Merci !'),
      h('p', {}, thanks),
      h('p', { class: 'wages' }, h('strong', {}, 'Pour vous : '), coins(game, WAGES[medal])),
      loot,
      call,
      h('div', { class: 'dialog__actions' }, button('Avec plaisir !', () => this.dialog.close(), 'button button--primary')),
    );
    game.save();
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
    return this.game.content.biomes.filter(({ games, extras, attractions, champion }) => [...games, ...[...extras, ...attractions, ...(champion ? [champion] : [])].map(({ game }) => game)].includes(id));
  }

  /** L'essai se passe dans ce lieu, avec ceux qui y vivent. */
  private settle(biome: BiomeDef): void {
    this.trial = { biome, wild: this.passerBy(biome), mate: this.passerBy(biome), isDuo: this.trial?.isDuo ?? false, friend: this.passerBy(biome) };
    this.showTrial();
  }

  /** Un animal de ce lieu, le temps d'un essai. */
  private passerBy(biome: BiomeDef): Player {
    const { species: all } = this.game.content;
    const species = pick([...biome.species.map(({ id }) => id), ...biome.guests].flatMap((id) => all.get(id) ?? [])) ?? [...all.values()][0]!;
    return { species, record: newCreature({ uid: 'essai', speciesId: species.id, nickname: species.name }) };
  }

  /** Le champion que l'on affronte à ce jeu-là, dans ce lieu. */
  private rivalIn({ champion }: Pick<BiomeDef, 'champion'>): Player | undefined {
    const { game, gameId } = this;
    const species = champion?.game === gameId && game.content.species.get(champion.host);
    return species ? { species, record: newCreature({ uid: 'champion', speciesId: species.id, nickname: species.name }) } : undefined;
  }

  private choices(label: string, options: readonly { label: string; isChosen: boolean; choose: () => void }[]): HTMLElement {
    return h('div', { class: 'choices', attrs: { role: 'group', 'aria-label': label } }, ...options.map((option) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(option.isChosen) }, on: { click: option.choose } }, option.label)));
  }

  private showTrial(): void {
    const { game, trial, gameId } = this;
    if (!trial) return;
    const { title, goal, tiers, duo } = MINIGAME_INFO[gameId];
    if (!duo) trial.isDuo = false;
    const levels = TIER_LABEL.map((label, i) => ({ label, isChosen: i === tierOf(this.difficulty), choose: () => { this.difficulty = TRIAL_LEVELS[i]!; this.showTrial(); } }));
    const places = this.homesOf(gameId).map((biome) => ({ label: biome.name, isChosen: biome === trial.biome, choose: () => this.settle(biome) }));
    this.showCard(
      h('div', { class: 'play__head' }, speciesPortrait(game, (this.rivalIn(trial.biome) ?? trial.wild).species, false, 96), h('div', {}, h('h2', {}, title), h('p', {}, isDuel(gameId) ? `Un essai : ${trial.friend.species.name} contre ${this.rivalIn(trial.biome)?.species.name}.` : `Un essai avec ${trial.wild.species.name}${trial.isDuo ? ` et ${trial.mate.species.name}` : ''}.`), h('p', { class: 'play__small' }, 'Rien ne compte : votre partie ne change pas.'))),
      h('p', {}, `${(trial.isDuo && duo) || goal} `, this.helpButton(() => this.showTrial())),
      places.length > 1 && this.choices('Lieu', places),
      tiers && this.choices('Difficulté', levels),
      tiers && h('p', { class: 'play__small' }, tiers[tierOf(this.difficulty)]),
      duo && this.choices('Avec', ['Un animal', 'Deux inséparables'].map((label, i) => ({ label, isChosen: trial.isDuo === (i === 1), choose: () => { trial.isDuo = i === 1; this.showTrial(); } }))),
      h('div', { class: 'dialog__actions' }, button('Fermer', () => this.dialog.close()), this.playButton(() => this.showTrial())),
    );
  }

  private finishTrial({ medal, summary }: Outcome): void {
    this.game.audio.play(medal ? 'fanfare' : 'pet', { volume: 0.7 });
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
    game.audio.play(hasWon ? 'fanfare' : 'pet', { volume: 0.7 });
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
  private takings({ medal, isDouble, purse, feats, prizes, reached }: Takings): HTMLElement {
    const { game } = this;
    const total = medal + purse + feats.reduce((sum, { bonus }) => sum + bonus, 0);
    const line = (name: string, value: number): HTMLElement => h('li', {}, h('span', {}, name), bills(game, value, '+'));
    return h(
      'div',
      { class: 'exploits takings' },
      h('ul', {}, medal > 0 && line(isDouble ? 'La partie, payée double' : 'La partie', medal), purse > 0 && line('Les capsules', purse), ...feats.map(({ name, bonus }) => line(`★ ${name}`, bonus)), total > 0 && h('li', { class: 'takings__total' }, h('strong', {}, 'Gagné'), bills(game, total, '+'))),
      ...prizes.map((prize) => prizeCard(game, prize)),
      ...reached.map(({ name }) => h('p', { class: 'takings__reached' }, `Grand succès : ${name} ! Récompense à prendre dans « Succès ».`)),
    );
  }

  /** Le tutoriel d'un mini-jeu, une image par page ; il s'impose avant la toute première partie, et avant la première à deux. */
  private explain(back: () => void, next = back, isOnlyDuo = false): void {
    const { game, gameId, isDuo } = this;
    const { title, goal, rules, duo } = MINIGAME_INFO[gameId];
    const understood = (): void => {
      const { learnedGames, learnedDuos } = game.settings;
      const withThis = (all: readonly MinigameId[]): readonly MinigameId[] => (all.includes(gameId) ? all : [...all, gameId]);
      game.changeSettings({ learnedGames: withThis(learnedGames), learnedDuos: isDuo ? withThis(learnedDuos) : learnedDuos });
      next();
    };
    const solo = isOnlyDuo ? [] : [['Le but', goal] as const, ...rules].map(([name, text], i) => ({ image: `tuto_${gameId}_${i + 1}`, title: name, text }));
    const pages = [...solo, ...(isDuo && duo ? [{ image: `tuto_${gameId}_duo`, title: 'En duo', text: duo }] : [])];
    this.showCard(h('h2', { class: 'guide__title' }, title), ...illustratedPages(pages, { leaveLabel: 'Retour', leave: back, finishLabel: 'Compris !', finish: understood }));
  }

  /** Ce que l'on sait de l'espèce : autant de points que d'amis, jusqu'à la connaître assez pour ne plus jouer. */
  private acquaintance({ id, name }: SpeciesDef): HTMLElement {
    const { bestiary, world } = this.game;
    const count = bestiary.friendsOf(id);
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
    const { length } = this.party;
    const lure = button(length > 1 ? 'Tendre deux baies' : 'Tendre une baie', () => this.lure(encounter), 'button button--berry');
    lure.prepend(berries(game, LURE_PRICE * length));
    lure.disabled = game.world.garden.berries < LURE_PRICE * length || !game.canWelcome(length);
    return lure;
  }

  private lure(encounter: WildRecord): void {
    const { game } = this;
    const friends = game.lureWild(encounter);
    if (friends.length === 0) return;
    this.encounter = this.mate = null;
    game.audio.play('eat', { volume: 0.8 });
    const [food] = game.content.items.foods;
    this.showCard(
      h('h2', {}, friends.length > 1 ? 'Ils vous font confiance' : 'Il vous fait confiance'),
      h('div', { class: 'lure' }, food && h('span', { class: 'lure__berry', attrs: { 'aria-hidden': 'true' } }, sheetIcon(game.sprites.item(food), 48)), ...this.portraits(friends, 120)),
      ...this.welcome(friends),
      h('div', { class: 'dialog__actions' }, button('Super !', () => this.dialog.close(), 'button button--primary')),
    );
  }

  /** C'est un ami, ou deux : où ils vous attendent. */
  private welcome(friends: readonly CreatureRecord[]): HTMLElement[] {
    const names = this.namesOf(friends);
    const isHome = friends.every(({ location }) => location === 'active');
    if (friends.length > 1) return [h('h3', {}, `${names} sont vos amis !`), h('p', {}, isHome ? 'Ils filent au ranch, côte à côte, où ils vous attendront.' : 'Le ranch est complet : ils vous attendent chez les voisins.')];
    return [h('h3', {}, `${names} est votre ami !`), h('p', {}, isHome ? 'Il file au ranch, où il vous attendra.' : 'Le ranch est complet : il vous attend chez les voisins.')];
  }

  private namesOf(all: readonly CreatureRecord[]): string {
    const [first, second] = all.map((record) => this.game.speciesOf(record).name);
    return !second ? first! : first === second ? `Deux ${first}` : `${first} et ${second}`;
  }

  /** Leurs portraits, côte à côte s'ils sont deux. */
  private portraits(all: readonly CreatureRecord[], side: number): HTMLElement[] {
    const each = all.length > 1 ? Math.round(side * 0.8) : side;
    const pictures = all.map((record) => speciesPortrait(this.game, this.game.speciesOf(record), record.variant, each));
    return pictures.length > 1 ? [h('div', { class: 'play__both' }, ...pictures)] : pictures;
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
    const { game, encounter, mate: partner, host, trial, errand } = this;
    const creature = trial?.wild.record ?? encounter?.creature ?? errand?.mate.record ?? host?.record;
    const biome = trial?.biome ?? game.outing?.biome;
    if (!creature || !biome) return;
    const { scenery, place } = biome;
    const rival = this.rivalIn(biome);
    // Pour un coup de main, l'animal de celui que l'on aide se débrouille très bien tout seul.
    const runner = MINIGAME_INFO[this.gameId].friend && !errand ? (trial?.friend.record ?? game.roster.find(this.friendUid)) : undefined;
    const friend: Player | null = runner ? { record: runner, species: game.speciesOf(runner) } : null;
    // Contre un champion, c'est l'ami du ranch qui joue pour nous.
    const wild: Player = rival && friend ? friend : { record: creature, species: game.speciesOf(creature) };
    const mate: Player | null = trial ? (trial.isDuo ? trial.mate : null) : partner && { record: partner.creature, species: game.speciesOf(partner.creature) };
    this.showCard(h('p', {}, 'On se prépare…'));
    const { cast = [], chromaCast = [] } = MINIGAME_INFO[this.gameId];
    const extras = [cast, chromaCast].flatMap((ids, i) => ids.flatMap((id) => game.content.species.get(id) ?? []).map((species) => game.sprites.whenReady(species, i === 1)));
    await Promise.all([...[wild, mate, friend, rival].map((player) => player && game.sprites.whenReady(player.species, player.record.variant)), ...extras]);
    // La fenêtre a pu être fermée entre-temps.
    if (this.encounter !== encounter || this.host !== host || this.trial !== trial || this.errand !== errand || !this.dialog.open) return;
    if (this.isComforted) spend(game, 'cocoa');
    if (this.gameId === 'hide') {
      if (!encounter || !game.outing) return;
      game.outing.isPaused = false;
      game.outing.startSearch(this.party, this.difficulty);
      this.dialog.close();
      return;
    }
    // On ne paie qu'ici : une image qui manque ne coûte rien.
    if (host && !game.payEntry(this.gameId)) return this.showStall();
    this.steering = [];
    this.showAward(null);
    this.card.hidden = true;
    this.bar.hidden = this.canvas.hidden = false;
    this.stage = new Stage(this.canvas, game.sprites, scenery.tileFiles, place.land);
    this.stage.fit();
    this.minigame = startMinigame(this.gameId, { stage: this.stage, content: dressed(game.content, scenery), scenery, wild, mate, rival, friend, missing: game.fair.missingPlushes, known: game.bestiary.snapshot().seen, ...(trial ? {} : { pusher: game.fair.pusher, keepPusher: (record: PusherRecord) => void (game.fair.pusher = record) }), difficulty: this.difficulty, play: (id, pitch = 1, volume = 1) => game.audio.play(id, { pitch, volume }) });
    // Le clavier doit répondre tout de suite, sans bouton sous la barre d'espace.
    this.canvas.focus();
  }

  // ── Après ──────────────────────────────────────────────────────────────────

  private finish(outcome: Outcome): void {
    const { game, encounter, mate } = this;
    const { summary, berries: picked = 0 } = outcome;
    this.minigame = null;
    if (this.trial) return this.finishTrial(outcome);
    if (this.errand) return this.finishErrand(outcome);
    if (this.host) return isDuel(this.gameId) ? this.finishDuel(outcome) : this.finishAttraction(outcome);
    if (!encounter || !game.outing) return;
    // Le porte-bonheur du forgeron : cette partie perdue compte comme une victoire, sans médaille au tableau.
    const isLucky = !outcome.medal && spend(game, 'charm');
    const medal = outcome.medal ?? (isLucky ? 'bronze' : null);
    const { creature } = encounter;
    const creatures = this.party.map((one) => one.creature);
    const names = this.namesOf(creatures);
    const wasReady = game.champion?.isReady ?? true;
    game.outing.reward(encounter, medal);
    const reward = outcome.medal ? game.centre.award(this.gameId, outcome.medal, this.difficulty) : 0;
    const title = isLucky ? h('h2', {}, 'Presque… et pourtant !') : this.medal(medal);
    const luck = isLucky && h('p', { class: 'play__change' }, 'Le porte-bonheur du forgeron a tinté : cette partie compte quand même !');
    // La dernière médaille d'or qui manquait : le champion du lieu accepte le défi.
    const call = !wasReady && game.champion?.isReady && h('p', { class: 'play__change' }, `L’or dans tous les jeux d’ici ! ${game.outing.champion?.species.name} accepte votre défi.`);
    game.callChampion();
    if (picked > 0) game.world.garden.receiveBerries(picked);
    const loot = picked > 0 && game.usesBerries && h('p', { class: 'play__small' }, `+${plural(picked, 'baie')} au panier du ranch`);
    const isFriend = creature.friendship >= FULL_TRUST;
    game.audio.play(medal ? 'fanfare' : 'pet', { volume: 0.7 });
    if (isFriend) {
      // L'amitié est acquise dès maintenant : fermer la fenêtre ne doit pas la faire perdre.
      const friends = game.befriendWild(encounter);
      this.encounter = this.mate = null;
      this.showCard(
        title,
        h('p', {}, summary),
        luck,
        ...this.portraits(friends, 120),
        ...this.welcome(friends),
        loot,
        reward > 0 && h('p', { class: 'play__small' }, `+${reward} pièces pour la médaille d’or`),
        call,
        h('div', { class: 'dialog__actions' }, button(game.tutorial === 'home' ? 'Rentrer au ranch' : 'Super !', () => this.dialog.close(), 'button button--primary')),
      );
      return;
    }
    this.difficulty = this.softened(game.outing.difficultyOf(encounter));
    const hasChanged = this.changeMind(encounter);
    this.showCard(
      title,
      h('p', {}, summary),
      luck,
      ...this.portraits(creatures, 96),
      hearts(creature.friendship),
      h('p', {}, mate ? (medal ? `${names} se sont bien amusés, et veulent déjà rejouer.` : `Pas grave ! ${names} vous aiment quand même un peu plus.`) : medal ? `${names} s’est bien amusé, et veut déjà rejouer.` : `Pas grave ! ${names} vous aime quand même un peu plus.`),
      hasChanged && h('p', { class: 'play__change' }, `${mate ? 'Ils ont' : 'Il a'} envie de changer de jeu : ${MINIGAME_INFO[this.gameId].title.toLocaleLowerCase('fr')} !`),
      loot,
      reward > 0 && h('p', { class: 'play__small' }, `+${reward} pièces pour la médaille d’or`),
      call,
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), button(medal || hasChanged ? 'Continuer' : 'Réessayer', () => this.showIntro(), 'button button--primary')),
    );
    game.save();
  }

  private medal(medal: Medal | null): HTMLElement {
    return medal ? h('h2', { class: 'medal' }, menuIcon(this.game, medal, 56), MEDAL_LABEL[medal]) : h('h2', {}, 'Presque !');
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
    this.encounter = this.mate = null;
    this.host = null;
    this.trial = null;
    this.errand = null;
    this.game.outing?.endSearch();
    if (this.game.outing) this.game.outing.isPaused = false;
  }
}
