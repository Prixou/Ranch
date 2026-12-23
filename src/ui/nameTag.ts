import { BEHAVIOURS } from '../ai/brain';
import type { Game } from '../game';
import type { InputController } from '../input/controller';
import { h, setText } from './dom';
import { hearts, updateHearts } from './hearts';

/** Étiquette qui suit la créature survolée : surnom, amitié et activité du moment. */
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
    const { world, renderer, view } = this.game;
    // L'inspecteur écrit déjà le nom du fichier au-dessus de chaque créature.
    const actor = view.inspector ? undefined : world.findActor(this.input.hoveredUid);
    this.element.hidden = !actor;
    if (!actor) return;
    this.element.classList.toggle('is-rare', actor.record.variant);
    setText(this.name, actor.record.nickname);
    setText(this.activity, BEHAVIOURS[actor.mind.state].label);
    updateHearts(this.gauge, actor.record.friendship);

    const head = renderer.camera.toScreen({ x: actor.x, y: actor.y - actor.z - world.headHeight(actor) - 5 });
    const ratio = renderer.canvas.width / Math.max(1, renderer.canvas.clientWidth);
    this.element.style.transform = `translate(-50%, -100%) translate(${Math.round(head.x / ratio)}px, ${Math.round(head.y / ratio)}px)`;
  }
}
