import type { Game } from '../game';
import { h, setText } from './dom';

/** Enseigne du ranch : son nom, le jour et l'heure. */
export class Nameplate {
  private readonly name = h('strong', { class: 'nameplate__name' });
  private readonly time = h('span', { class: 'nameplate__time' });
  readonly element = h('header', { class: 'nameplate' }, this.name, this.time);

  constructor(private readonly game: Game) {}

  update(): void {
    const { content, world } = this.game;
    setText(this.name, content.ranch.name);
    setText(this.time, `Jour ${world.clock.day} · ${world.ambience ? world.clock.label : 'plein jour'}`);
  }
}
