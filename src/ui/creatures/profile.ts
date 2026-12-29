import { CHARACTER_INFO, happinessText, QUALITY_LABEL, READY_LEVEL } from '../../centre/nature';
import { enumerate } from '../../core/text';
import { QUALITIES, type CreatureRecord } from '../../core/types';
import { Gauge } from '../coins';
import type { Game } from '../../game';
import { FULL_TRUST, PETTABLE_TRUST } from '../../world/visitors';
import { NICKNAME_MAX_LENGTH } from '../../save/saveFile';
import { confirmDialog } from '../dialogs';
import { button, h, longDate, setText } from '../dom';
import { hearts, updateHearts } from '../hearts';
import { sheetIcon, speciesPortrait } from '../images';
import { Boarding } from './boarding';
import { chooseEvolution } from './evolution';
import { describeActivity, describeEvolution, describeLimit, describeNeed, describeTrust, describeWish } from './mood';

const PORTRAIT_SIZE = 80;
const FOOD_ICON_SIZE = 32;
/** Au-delà, le surnom s'écrit plus petit pour rester entier dans la fiche. */
const LONG_NICKNAME = 18;

/** Fiche de la créature sélectionnée : surnom, bonheur, goûts et actions. */
export class ProfileCard {
  private readonly portrait = h('div', { class: 'profile__portrait' });
  private readonly wild = h('strong', { class: 'profile__name' });
  private readonly nickname = h('input', {
    class: 'profile__name',
    type: 'text',
    maxLength: NICKNAME_MAX_LENGTH,
    autocomplete: 'off',
    spellcheck: false,
    attrs: { 'aria-label': 'Surnom' },
    title: 'Cliquer pour renommer',
  });
  private readonly species = h('p', { class: 'profile__species' });
  private readonly rare = h('span', { class: 'badge badge--rare' }, '✨ Shiny');
  private readonly gauge = hearts(0);
  /** Visiteur : comment gagner sa confiance ; de passage : chez qui il vit ; pensionnaire : quand il évoluera, ou pourquoi son bonheur ne monte plus. À côté de la photo, pour rester visible sur un téléphone. */
  private readonly advice = h('p', { class: 'profile__advice' });
  /** Son inséparable, avec qui il partira. */
  private readonly bond = h('p', { class: 'profile__bond', hidden: true });
  private readonly activity = h('strong');
  private readonly need = h('span');
  private readonly mood = h('p', { class: 'profile__mood' }, this.activity, this.need);
  /** Attraction dont il a envie, et comment y aller. */
  private readonly wishText = h('strong');
  private readonly wish = h('div', { class: 'profile__wish', hidden: true }, this.wishText, button('Allons-y !', () => this.grantWish(), 'button button--primary button--small'));
  /** Ce qui remplace tout le reste pour un Pokémon en pension. */
  private readonly boarding: Boarding;
  private readonly happiness = new Gauge();
  private readonly readiness = h('div', { class: 'profile__gauges' }, this.happiness.element);
  private readonly nature = h('p', { class: 'profile__nature' });
  private readonly description = h('p', { class: 'profile__description' });
  private readonly favorite = h('p', { class: 'profile__favorite' });
  private readonly since = h('p', { class: 'profile__since' });
  private readonly welcomeButton = button('Accueillir', () => this.welcome(), 'button button--primary');
  private readonly evolveButton = button('Faire évoluer', () => void this.evolve(), 'button button--primary');
  private readonly petButton = button('Caresser', () => this.pet());
  private readonly moveButton = button('', () => this.move());
  private readonly releaseButton = button('Relâcher…', () => void this.part(), 'button button--quiet');
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.boarding = new Boarding(game);
    this.nickname.addEventListener('change', () => this.rename());
    this.nickname.addEventListener('input', () => this.fitNickname());
    this.nickname.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.record) this.showNickname(this.record.nickname);
      if (event.key === 'Enter' || event.key === 'Escape') this.nickname.blur();
    });
    this.element = h(
      'section',
      { class: 'profile frame', hidden: true, attrs: { 'aria-label': 'Fiche de la créature' } },
      button('×', () => this.game.select(null), 'button button--close'),
      this.nickname,
      this.wild,
      h('div', { class: 'profile__head' }, this.portrait, h('div', { class: 'profile__identity' }, this.species, this.gauge, this.rare, this.advice)),
      this.wish,
      this.boarding.element,
      this.bond,
      this.mood,
      this.readiness,
      this.nature,
      this.description,
      this.favorite,
      this.since,
      h('div', { class: 'profile__actions' }, this.welcomeButton, this.evolveButton, this.petButton, this.moveButton, this.releaseButton),
    );
    this.element.firstElementChild?.setAttribute('aria-label', 'Fermer la fiche');

    const { events } = game;
    events.on('selectionChanged', () => this.render());
    events.on('rosterChanged', () => this.render());
    events.on('contentReloaded', () => this.render());
    events.on('densityChanged', () => this.render());
    events.on('speciesEdited', () => this.renderPortrait());
    events.on('friendshipChanged', ({ uid }) => {
      if (this.record?.uid === uid) this.renderTrust();
    });
    events.on('happinessChanged', ({ uid }) => {
      if (this.record?.uid === uid) this.renderTrust();
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  update(): void {
    const { record } = this;
    if (!record) return;
    const actor = this.game.world.findActor(record.uid);
    this.wish.hidden = !actor?.wish;
    if (actor?.wish) setText(this.wishText, `${record.nickname} ${describeWish(actor.wish)} !`);
    if (actor?.isGuest) this.boarding.update();
    else if (!actor?.visit) {
      setText(this.activity, describeActivity(actor));
      setText(this.need, describeNeed(this.game, record));
      this.evolveButton.disabled = !!actor?.evolvesInto;
    } else {
      setText(this.advice, describeTrust(actor));
      this.welcomeButton.disabled = record.friendship < FULL_TRUST || actor.visit.isLeaving;
      this.releaseButton.disabled = actor.visit.isLeaving;
    }
  }

  private get record(): CreatureRecord | undefined {
    return this.game.recordOf(this.game.view.selectedUid);
  }

  /** Vrai pour un visiteur sauvage, que l'on ne peut ni renommer ni ranger. */
  private get isWild(): boolean {
    return this.game.world.findActor(this.game.view.selectedUid)?.visit != null;
  }

  /** En pension : ce Pokémon a déjà quelqu'un, qui revient ce soir. */
  private get isGuest(): boolean {
    return this.game.world.findActor(this.game.view.selectedUid)?.isGuest === true;
  }

  /** Déjà adopté, il est de passage : le nom de sa famille. */
  private get family(): string | null {
    return this.game.world.findActor(this.game.view.selectedUid)?.family ?? null;
  }

  private render(): void {
    const { game, record } = this;
    this.element.hidden = !record;
    if (!record) return;
    const { isWild, isGuest, family } = this;
    const isOurs = !isWild && !isGuest && family === null;
    const species = game.speciesOf(record);
    this.nickname.hidden = !isOurs;
    this.wild.hidden = isOurs;
    const name = isWild ? `${record.nickname} sauvage` : record.nickname;
    setText(this.wild, name);
    this.wild.classList.toggle('is-long', name.length > LONG_NICKNAME);
    // Ne pas écraser un surnom en cours de saisie.
    if (document.activeElement !== this.nickname) this.showNickname(record.nickname);
    const labelTypes = species.types.length > 0 ? species.types.join(' / ') : species.category;
    const dexLabel = species.dex !== null ? `#${String(species.dex).padStart(4, '0')} · ` : '';
    setText(this.species, `${dexLabel}${species.name} · ${labelTypes}`);
    this.rare.hidden = !record.variant;
    this.portrait.classList.toggle('is-shiny', record.variant);
    setText(this.description, species.description);
    this.description.hidden = !isOurs || species.description === '';
    this.mood.hidden = this.since.hidden = this.readiness.hidden = this.nature.hidden = !isOurs;
    this.boarding.element.hidden = !isGuest;
    const partner = isOurs ? game.partnerOf(record.uid) : undefined;
    this.bond.hidden = !partner;
    if (partner) setText(this.bond, `♥ Inséparable de ${partner.nickname} : la famille de l’un adoptera l’autre aussi.`);
    if (isGuest) this.boarding.update();
    setText(this.nature, `Caractère ${CHARACTER_INFO[record.character].label} · ${species.traits.length > 0 ? `${enumerate(species.traits)} · ` : ''}${QUALITIES.map((name) => `${QUALITY_LABEL[name]} ${record.qualities[name]}`).join(', ')}`);
    this.renderPortrait();
    this.renderFavorite(isGuest ? null : species.favoriteFood);
    setText(this.since, `Au ranch depuis le ${longDate(new Date(record.adoptedAt))}`);
    this.welcomeButton.hidden = !isWild;
    this.moveButton.hidden = !isOurs || (record.location === 'active' && !this.game.has('pc'));
    this.releaseButton.hidden = isGuest || family !== null;
    this.releaseButton.disabled = false;
    setText(this.releaseButton, isWild ? 'Laisser repartir' : 'Relâcher…');
    this.renderTrust();
    setText(this.moveButton, record.location === 'active' ? 'Envoyer au PC' : 'Faire venir au ranch');
  }

  /** Ce qui rassure les familles. */
  private renderHappiness(): void {
    const { record } = this;
    if (!record) return;
    this.happiness.set(happinessText(record.happiness), record.happiness, record.happiness >= READY_LEVEL);
  }

  private renderTrust(): void {
    const { record, isWild, isGuest, family } = this;
    if (!record) return;
    if (isGuest || family !== null) {
      this.gauge.hidden = this.evolveButton.hidden = true;
      this.petButton.hidden = this.advice.hidden = false;
      setText(this.advice, isGuest ? 'En pension à l’auberge : son voyageur revient le lendemain matin.' : `De passage avec ${family} : ils repartent dans quelques minutes.`);
      return;
    }
    this.renderHappiness();
    // Au ranch, le bonheur a déjà sa jauge.
    this.gauge.hidden = !isWild;
    if (isWild) updateHearts(this.gauge, record.friendship, 'Confiance');
    this.petButton.hidden = record.location !== 'active' || (isWild && record.friendship < PETTABLE_TRUST);
    const evolution = isWild ? '' : describeEvolution(this.game, record);
    const advice = evolution || describeLimit(this.game, record);
    if (!isWild) setText(this.advice, advice);
    this.advice.hidden = !isWild && advice === '';
    this.evolveButton.hidden = evolution === '' || record.location !== 'active' || record.happiness < this.game.evolutionHappiness(record.speciesId);
  }

  private renderPortrait(): void {
    const { game, record } = this;
    if (record) this.portrait.replaceChildren(speciesPortrait(game, game.speciesOf(record), record.variant, PORTRAIT_SIZE));
  }

  private renderFavorite(foodId: string | null): void {
    const food = this.game.content.items.foods.find(({ id }) => id === foodId);
    this.favorite.hidden = !food;
    if (food) this.favorite.replaceChildren(sheetIcon(this.game.sprites.item(food), FOOD_ICON_SIZE), `Raffole de : ${food.name.toLocaleLowerCase('fr')}`);
  }

  private rename(): void {
    const { record } = this;
    if (!record) return;
    this.game.rename(record.uid, this.nickname.value);
    // Le surnom a pu être nettoyé, ou refusé s'il était vide.
    this.showNickname(record.nickname);
  }

  private showNickname(nickname: string): void {
    this.nickname.value = nickname;
    this.fitNickname();
  }

  private fitNickname(): void {
    this.nickname.classList.toggle('is-long', this.nickname.value.length > LONG_NICKNAME);
  }

  private grantWish(): void {
    const actor = this.game.world.findActor(this.game.view.selectedUid);
    if (actor?.wish) this.game.visitAttraction(actor.wish, actor.uid);
  }

  private pet(): void {
    const actor = this.game.world.findActor(this.game.view.selectedUid);
    if (actor) this.game.world.pet(actor);
  }

  private move(): void {
    const { record } = this;
    if (record) this.game.transfer(record.uid, record.location === 'active' ? 'reserve' : 'active');
  }

  private welcome(): void {
    const { record } = this;
    if (record) this.game.welcome(record.uid);
  }

  private async evolve(): Promise<void> {
    const { game, record } = this;
    if (!record) return;
    const into = await chooseEvolution(game, record, game.evolutionsOf(record.speciesId));
    if (into) await game.evolve(record.uid, into);
  }

  /** Un visiteur repart librement ; un pensionnaire, seulement après confirmation. */
  private async part(): Promise<void> {
    const actor = this.game.world.findActor(this.game.view.selectedUid);
    if (actor?.visit) this.game.world.visitors.dismiss(actor);
    else await this.release();
  }

  private async release(): Promise<void> {
    const { record } = this;
    if (!record) return;
    const partner = this.game.partnerOf(record.uid);
    const confirmed = await confirmDialog({
      title: `Relâcher ${record.nickname} ?`,
      details: [
        h('p', {}, `${record.nickname} quittera définitivement le ranch. ${this.game.has('pc') ? 'Pour faire de la place sans lui dire adieu, envoyez-le plutôt au PC.' : 'Pour faire de la place, vous pouvez aussi le confier à une famille, qui vous donnera de ses nouvelles.'}`),
        partner && h('p', {}, `${partner.nickname}, son inséparable, restera au ranch.`),
      ],
      confirmLabel: 'Relâcher',
      cancelLabel: 'Garder',
    });
    if (confirmed) this.game.release(record.uid);
  }
}
