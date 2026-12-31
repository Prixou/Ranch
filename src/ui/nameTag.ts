import { CHARACTER_INFO } from '../centre/nature';
import { clamp } from '../core/math';
import type { Game } from '../game';
import type { InputController } from '../input/controller';
import { MINIGAME_INFO } from '../minigames/minigame';
import { describeActivity, describeFancy, describeWish } from './creatures/mood';
import { h, setText } from './dom';
import { hearts, updateHearts } from './hearts';

/** Écart avec le bord de l'écran, en pixels CSS. */
const MARGIN = 6;

/** Étiquette qui suit la créature survolée, sous ses pieds pour ne pas cacher ses émotes : surnom, bonheur ou confiance, et activité. */
export class NameTag {
  private readonly name = h('strong', { class: 'name-tag__name' });
  private readonly gauge = hearts(0);
  private readonly activity = h('span', { class: 'name-tag__activity' });
  readonly element = h('div', { class: 'name-tag', hidden: true }, this.name, this.gauge, this.activity);

  constructor(
    private readonly game: Game,
    private readonly input: InputController,
  ) {}

  update(): void {
    const { view, outing } = this.game;
    const { world, renderer } = this.game.scene;
    // L'inspecteur écrit déjà le nom du fichier au-dessus de chaque créature.
    const actor = view.inspector ? undefined : world.findActor(this.input.hoveredUid);
    this.element.hidden = !actor;
    if (!actor) return;
    const isWild = actor.visit !== null || outing !== null;
    // Celui qui tient une attraction n'est pas à apprivoiser.
    const attraction = outing?.attractionOf(actor.uid) ?? null;
    const isStroller = outing !== null && !attraction && !outing.find(actor.uid);
    const fancy = world.guests.of(actor.uid)?.shown;
    this.element.classList.toggle('is-rare', actor.record.variant);
    setText(this.name, `${actor.record.variant ? '✨ ' : ''}${actor.record.nickname}${isWild && !attraction && !isStroller ? ' sauvage' : ''}`);
    setText(this.activity, attraction ? `attraction : ${MINIGAME_INFO[attraction].title.toLocaleLowerCase('fr')}` : isStroller ? (outing.shopkeeper === actor ? 'tient la boutique' : 'se promène à la fête') : actor.family !== null ? `de passage avec ${actor.family}` : fancy ? describeFancy(this.game, fancy).want : outing ? `${CHARACTER_INFO[actor.record.character].label}, ${describeActivity(actor)}` : actor.wish ? describeWish(actor.wish) : describeActivity(actor));
    this.gauge.hidden = attraction !== null || isStroller || actor.isGuest || actor.family !== null;
    if (isWild) updateHearts(this.gauge, actor.record.friendship, 'Confiance');
    else updateHearts(this.gauge, actor.record.happiness);

    const { camera, canvas } = renderer;
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    const below = camera.toScreen({ x: actor.x, y: actor.y + actor.species.shadowRadius * 0.4 + 4 });
    const x = clamp(below.x / ratio - width / 2, MARGIN, canvas.clientWidth - width - MARGIN);
    const y = clamp(below.y / ratio, MARGIN, canvas.clientHeight - height - MARGIN);
    this.element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}
