import { CHARACTER_INFO, QUALITY_LABEL } from '../centre/nature';
import type { CreatureRecord, Medal, MinigameId, Rarity, SpeciesDef, WildRecord } from '../core/types';
import { LURE_PRICE, type Game } from '../game';
import { plural } from '../core/text';
import { startMinigame } from '../minigames/catalogue';
import { MEDAL_LABEL, MINIGAME_INFO, type Minigame, type Outcome } from '../minigames/minigame';
import { describeChase } from '../minigames/chase';
import { Stage } from '../minigames/stage';
import { FULL_TRUST, WINS_NEEDED } from '../outing/outing';
import { FAMILIAR_AFTER } from '../save/pokedex';
import { berries } from './basket';
import { button, h, setText } from './dom';
import { hearts } from './hearts';
import { sheetIcon, speciesPortrait } from './images';

const RARITY_LABEL: Record<Rarity, string> = { common: 'courant', uncommon: 'peu courant', rare: 'rare', legendary: 'légendaire' };
/** Évite qu'une image lente ne fasse traverser un obstacle. */
const MAX_STEP = 1 / 60;

/** Rencontre avec un Pokémon sauvage : on fait connaissance, on joue, et l'on devient amis. */
export class Playground {
  private readonly canvas = h('canvas', { class: 'play__canvas', attrs: { 'aria-label': 'Mini-jeu', tabindex: '-1' } });
  private readonly hint = h('p', { class: 'play__hint', attrs: { 'aria-live': 'polite' } });
  private readonly score = h('span', { class: 'play__score' });
  private readonly bar = h('div', { class: 'play__bar' }, this.score, this.hint, button('Arrêter', () => this.dialog.close(), 'button button--small'));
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
  private minigame: Minigame | null = null;
  private stage: Stage | null = null;
  /** Flèches tenues, la dernière en premier. */
  private steering: (-1 | 1)[] = [];
  private gameId: MinigameId = 'hide';
  private difficulty = 1;
  /** Dernier ami choisi pour courir : proposé d'office la fois suivante. */
  private friendUid: string | null = null;

  constructor(private readonly game: Game) {
    game.events.on('wildApproached', ({ uid }) => this.meet(uid));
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
      if (this.stage) this.minigame?.move?.(this.stage.locate(event.clientX, event.clientY));
    });
    for (const type of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(type, () => this.minigame?.release?.());
    const steer = (event: KeyboardEvent, isDown: boolean): void => {
      const direction = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : 0;
      if (direction !== 0 && this.minigame) {
        // Relâcher une flèche rend la main à l'autre si elle est encore tenue.
        this.steering = [...(isDown ? [direction] : []), ...this.steering.filter((other) => other !== direction)] as (-1 | 1)[];
        this.minigame.steer?.(this.steering[0] ?? 0);
      }
      else if (isDown && !event.repeat && ['Space', 'ArrowUp'].includes(event.code) && this.minigame && this.stage) this.minigame.press({ x: this.stage.width / 2, y: this.stage.height / 2 });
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
    // Pendant le jeu, c'est le Pokémon ou le panier qui tient lieu de pointeur.
    this.canvas.classList.toggle('is-playing', minigame !== null && !minigame.outcome);
    if (!minigame || !stage) return;
    stage.fit();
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
    outing.isPaused = true;
    const { creature } = encounter;
    game.pokedex.see(creature.speciesId);
    this.gameId = this.gameFor(creature);
    this.difficulty = outing.difficultyOf(encounter);
    this.showIntro();
    this.dialog.showModal();
    this.focusMain();
  }

  /** Sans ami au ranch, impossible de courir : le sauvage propose autre chose, toujours la même chose. */
  private gameFor({ character, uid }: CreatureRecord): MinigameId {
    const { game } = CHARACTER_INFO[character];
    if (!MINIGAME_INFO[game].needsFriend || this.game.roster.in('active').length > 0) return game;
    return uid.charCodeAt(uid.length - 1) % 2 === 0 ? 'hide' : 'berries';
  }

  private showIntro(): void {
    const { game, encounter, gameId } = this;
    if (!encounter || !game.outing) return;
    const { creature } = encounter;
    const species = game.speciesOf(creature);
    const { title, goal, needsFriend } = MINIGAME_INFO[gameId];
    const rarity = game.outing.rarityOf(creature.speciesId);
    const needed = WINS_NEEDED[rarity];
    const runners = game.roster.in('active');
    if (!runners.some(({ uid }) => uid === this.friendUid)) this.friendUid = [...runners].sort((a, b) => b.qualities.speed - a.qualities.speed)[0]?.uid ?? null;
    const canPlay = !needsFriend || this.friendUid !== null;
    const best = game.centre.medals[gameId];
    const play = button('Jouer', () => (game.settings.learnedGames.includes(gameId) ? void this.start() : this.explain(() => void this.start())), 'button button--primary');
    const isFull = !game.canWelcome;
    play.disabled = !canPlay || isFull;
    this.showCard(
      h('div', { class: 'play__head' }, speciesPortrait(game, species, creature.variant, 96), h('div', {}, h('h2', {}, `${creature.variant ? '✨ ' : ''}${species.name}`), h('p', {}, `${capital(CHARACTER_INFO[creature.character].label)}, ${RARITY_LABEL[rarity]}`), hearts(creature.friendship), h('p', { class: 'play__small' }, needed === 1 ? 'Une victoire suffit pour devenir amis.' : `${needed} victoires pour devenir amis.`))),
      h('h3', {}, `Il propose : ${title.toLocaleLowerCase('fr')}`),
      h('p', {}, `${goal} `, button('Comment jouer ?', () => this.explain(() => this.showIntro()), 'button button--quiet button--small')),
      needsFriend && h('p', { class: 'play__small' }, describeChase(species, creature.character)),
      needsFriend && this.friendPicker(runners),
      gameId !== CHARACTER_INFO[creature.character].game && h('p', { class: 'play__small' }, 'Il aurait aimé être poursuivi : revenez avec un ami au ranch.'),
      best && h('p', { class: 'play__small' }, `Votre record : ${MEDAL_LABEL[best].toLocaleLowerCase('fr')}`),
      this.acquaintance(species),
      isFull && h('p', { class: 'play__warning' }, `Votre ranch est complet (${game.activeLimit} places). Confiez d’abord un Pokémon à une famille, dans Adoptions, puis revenez le voir.`),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), game.canLure(encounter) && this.lureButton(encounter), play),
    );
  }

  /** Explication d'un mini-jeu, avec une partie filmée ; elle s'impose avant la toute première. */
  private explain(next: () => void): void {
    const { game, gameId } = this;
    const { title, goal, rules } = MINIGAME_INFO[gameId];
    const understood = (): void => {
      const { learnedGames } = game.settings;
      if (!learnedGames.includes(gameId)) game.changeSettings({ learnedGames: [...learnedGames, gameId] });
      next();
    };
    const film = h('img', { class: 'play__film', src: new URL(`${import.meta.env.BASE_URL}assets/ui/demo_${gameId}.webp`, document.baseURI).href, alt: `Exemple d’une partie de ${title.toLocaleLowerCase('fr')}` });
    // Sans le film, le texte suffit.
    film.addEventListener('error', () => film.remove());
    this.showCard(
      h('h2', {}, `${title} : comment jouer`),
      h('p', {}, h('strong', {}, goal)),
      h('ol', { class: 'play__rules' }, ...rules.map((rule) => h('li', {}, rule))),
      film,
      h('div', { class: 'dialog__actions' }, button('Compris !', understood, 'button button--primary')),
    );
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
      h('span', { class: 'acquaintance__pips', attrs: { role: 'img', 'aria-label': `${plural(count, 'ami')} de cette espèce` } }, ...Array.from({ length: FAMILIAR_AFTER }, (_, i) => h('span', { class: i < count ? 'is-on' : '' }))),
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

  /** Choix de l'ami du ranch qui courra. */
  private friendPicker(runners: readonly CreatureRecord[]): HTMLElement {
    const { game } = this;
    if (runners.length === 0) return h('p', { class: 'play__warning' }, 'Il faut un ami au ranch pour courir. Jouez d’abord avec un Pokémon d’un autre caractère.');
    const list = h('div', { class: 'runners', attrs: { role: 'group', 'aria-label': 'Qui courra pour vous ?' } });
    const render = (): void =>
      list.replaceChildren(
        ...runners.map((record) =>
          h(
            'button',
            {
              type: 'button',
              class: 'choice runner',
              title: `${QUALITY_LABEL.speed} ${record.qualities.speed} sur 5, ${QUALITY_LABEL.jump} ${record.qualities.jump} sur 5`,
              attrs: { 'aria-pressed': String(record.uid === this.friendUid) },
              on: {
                click: () => {
                  this.friendUid = record.uid;
                  render();
                },
              },
            },
            speciesPortrait(game, game.speciesOf(record), record.variant, 40),
            h('span', {}, record.nickname, h('small', {}, `Vitesse ${record.qualities.speed} · Saut ${record.qualities.jump}`)),
          ),
        ),
      );
    render();
    return h('div', {}, h('p', { class: 'play__small' }, 'Qui courra pour vous ?'), list);
  }

  // ── Pendant ────────────────────────────────────────────────────────────────

  private async start(): Promise<void> {
    const { game, encounter } = this;
    if (!encounter || !game.outing) return;
    const { creature } = encounter;
    const wild = { record: creature, species: game.speciesOf(creature) };
    const runner = MINIGAME_INFO[this.gameId].needsFriend ? game.roster.find(this.friendUid) : undefined;
    const friend = runner ? { record: runner, species: game.speciesOf(runner) } : null;
    this.showCard(h('p', {}, 'On se prépare…'));
    await Promise.all([wild, friend].map((player) => player && game.sprites.whenReady(player.species, player.record.variant)));
    // La fenêtre a pu être fermée entre-temps.
    if (this.encounter !== encounter || !this.dialog.open) return;
    if (this.gameId === 'hide') {
      game.outing.isPaused = false;
      game.outing.startSearch(encounter, this.difficulty);
      this.dialog.close();
      return;
    }
    this.steering = [];
    this.card.hidden = true;
    this.bar.hidden = this.canvas.hidden = false;
    this.stage = new Stage(this.canvas, game.sprites, game.outing.biome.place.tileFiles);
    this.stage.fit();
    this.minigame = startMinigame(this.gameId, { stage: this.stage, content: game.content, wild, friend, difficulty: this.difficulty, play: (id, pitch = 1, volume = 1) => game.audio.play(id, { pitch, volume }) });
    // Le clavier doit répondre tout de suite, sans bouton sous la barre d'espace.
    this.canvas.focus();
  }

  // ── Après ──────────────────────────────────────────────────────────────────

  private finish({ medal, summary, berries: picked = 0 }: Outcome): void {
    const { game, encounter } = this;
    this.minigame = null;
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
    this.showCard(
      this.medal(medal),
      h('p', {}, summary),
      speciesPortrait(game, species, creature.variant, 96),
      hearts(creature.friendship),
      h('p', {}, medal ? `${species.name} s’est bien amusé, et veut déjà rejouer.` : `Pas grave ! ${species.name} vous aime quand même un peu plus.`),
      loot,
      reward > 0 && h('p', { class: 'play__small' }, `+${reward} pièces pour la médaille d’or`),
      h('div', { class: 'dialog__actions' }, button('Plus tard', () => this.dialog.close()), button(medal ? 'Continuer' : 'Réessayer', () => this.showIntro(), 'button button--primary')),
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
    this.card.querySelector<HTMLElement>('.button--primary:not(:disabled)')?.focus();
  }

  private leave(): void {
    this.minigame = null;
    this.stage = null;
    this.encounter = null;
    this.game.outing?.endSearch();
    if (this.game.outing) this.game.outing.isPaused = false;
  }
}

const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
