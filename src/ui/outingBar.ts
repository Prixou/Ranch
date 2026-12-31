import type { MinigameId } from '../core/types';
import { plural } from '../core/text';
import type { Game } from '../game';
import { MINIGAME_INFO } from '../minigames/minigame';
import { h, setText } from './dom';
import { bills, openAchievements, openShop } from './fair';
import { iconButton, menuIcon } from './iconButton';
import { speciesPortrait } from './images';

/** Au-delà, les attractions tiennent dans une liste plutôt qu'en autant de boutons. */
const FEW = 3;

/** Pendant une promenade : où l'on est, l'heure qu'il est, et le chemin du retour. */
export class OutingBar {
  private readonly place = h('strong', { class: 'outing__place' });
  private readonly time = h('span', { class: 'outing__time' });
  /** Un bouton par attraction du lieu, pour ne pas avoir à la chercher. */
  private readonly attractions = h('div', { class: 'outing__games' });
  /** Succès qui attendent leur récompense. */
  private readonly waiting = h('span', { class: 'pick__badge' });
  private readonly money = h('span', { class: 'outing__money', hidden: true });
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.element = h(
      'header',
      { class: 'outing', hidden: true },
      h('div', { class: 'outing__sign' }, this.place, this.time, this.money),
      this.attractions,
      iconButton(menuIcon(game, 'home'), 'Ranch', () => game.goHome(), { name: 'Rentrer au ranch' }),
    );
    game.events.on('fairChanged', () => this.renderPurse());
    game.events.on('sceneChanged', () => {
      this.element.hidden = game.outing === null;
      const isTrial = game.outing?.isTrial ?? false;
      const { attractions: all = [], species = [], name = '' } = game.outing?.biome ?? {};
      // Pour revoir une rencontre, on ne joue à rien d'autre.
      const attractions = isTrial ? [] : all;
      const { champion = null } = isTrial ? {} : (game.outing?.biome ?? {});
      this.attractions.replaceChildren(...(attractions.length > FEW ? [iconButton(menuIcon(game, 'stands'), 'Stands', () => this.chooseStand())] : attractions.map(({ game: id }) => this.attractionButton(id))), ...(champion ? [this.attractionButton(champion.game, 'Champion')] : []), ...(game.outing?.shopkeeper && !isTrial ? [iconButton(menuIcon(game, 'shop'), 'Boutique', () => openShop(game)), iconButton(menuIcon(game, 'feats'), 'Succès', () => openAchievements(game), { badge: this.waiting })] : []));
      this.renderPurse();
      if (game.outing && !isTrial) game.toast(species.length > 0 ? `${name} : touchez un animal pour jouer avec lui.` : `${name} : touchez un stand pour y jouer.`);
    });
  }

  /** L'animal qui tient l'attraction lui sert d'icône ; un seul mot dessous (« Troupeau »), pour tenir sur un petit écran. */
  private attractionButton(id: MinigameId, label = MINIGAME_INFO[id].title.split(' ')[0]!): HTMLButtonElement {
    const host = this.game.outing?.hostOf(id);
    return iconButton(host ? speciesPortrait(this.game, host.species, false, 56) : menuIcon(this.game, 'stands'), label, () => this.goTo(id));
  }

  private renderPurse(): void {
    const { game } = this;
    this.money.hidden = !game.outing?.shopkeeper;
    this.money.replaceChildren(bills(game, game.fair.money));
    this.waiting.hidden = game.fair.waiting === 0;
    setText(this.waiting, String(game.fair.waiting));
  }

  /** Montre l'attraction ; si elle est déjà sous nos yeux, on y joue. */
  private goTo(id: MinigameId): void {
    const { outing, events } = this.game;
    const host = outing?.hostOf(id);
    if (!outing || !host) return;
    const { x, y, width, height } = outing.renderer.camera.visibleArea();
    if (Math.abs(host.x - x - width / 2) < width * 0.3 && Math.abs(host.y - y - height / 2) < height * 0.3) events.emit('wildApproached', { uid: host.uid });
    else outing.renderer.camera.glideTo(host);
  }

  /** La liste des stands ouverts : en choisir un y mène, prêt à jouer. */
  private chooseStand(): void {
    const { game } = this;
    const { outing } = game;
    if (!outing || document.querySelector('dialog[open]')) return;
    const go = (id: MinigameId): void => {
      const host = outing.hostOf(id);
      dialog.close();
      if (!host) return;
      outing.renderer.camera.centerOn(host);
      game.events.emit('wildApproached', { uid: host.uid });
    };
    const dialog = h(
      'dialog',
      { class: 'dialog', attrs: { 'aria-labelledby': 'stands-title' } },
      h('h2', { id: 'stands-title' }, 'À quel stand jouer ?'),
      h('ul', { class: 'biomes' }, ...outing.biome.attractions.map(({ game: id }) => {
        const { title, attraction } = MINIGAME_INFO[id];
        const record = game.centre.records[id];
        return h('li', {}, h('button', { type: 'button', class: 'biome stand', on: { click: () => go(id) } }, speciesPortrait(game, outing.hostOf(id)!.species, false, 40), h('strong', {}, title), h('span', {}, !attraction!.medalAt ? 'Des lots à gagner' : record === undefined ? 'Pas encore essayé' : `Record : ${plural(record, attraction!.unit)}`)));
      })),
      h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button' }, 'Retour')),
    );
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  update(): void {
    const { outing } = this.game;
    // Pendant un cache-cache, le haut de l'écran est au jeu.
    this.element.hidden = !outing || outing.search !== null;
    if (!outing) return;
    const { clock, actors, sky } = outing.world;
    const { weather } = sky;
    // Le beau temps va sans dire ; tout autre temps prend la place du reste, pour tenir sur un téléphone.
    const rest = weather && (weather.particles || weather.isWindy) ? weather.name.toLocaleLowerCase('fr') : `${clock.isNight ? 'nuit' : 'jour'} · ${outing.biome.species.length > 0 ? plural(actors.length, 'animal', 'animaux') : plural(outing.biome.attractions.length, 'stand')}`;
    setText(this.place, outing.biome.name);
    setText(this.time, `${clock.label} · ${rest}`);
  }
}
