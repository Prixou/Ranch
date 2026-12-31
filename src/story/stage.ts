import type { SpriteBank } from '../assets/bank';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import type { DecorPlacement, GameContent, GardenRecord, Point, RanchConfig } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import { placeDecor } from '../world/decor';
import { neglect } from '../world/expansion';
import type { DecorInstance } from '../world/things';
import { World } from '../world/world';
import { Acting, type Action } from './acting';

/** Ce qui se passe devant l'image : le rideau et le titre. Personne ne parle, tout se lit dans les gestes. */
export interface Theatre {
  curtain(isDown: boolean, seconds: number): void;
  title(): void;
  /** Un éclair blanc ; `isPhoto` : l'image devient ensuite une photo, avec son bord clair. */
  flash(isPhoto: boolean): void;
}

/** Ce que l'on veut voir au moins, en pixels du monde : la caméra se rapproche tant que cela tient. */
const VIEW = { width: 230, height: 270 };
/** Une saison s'efface en autant de secondes, et l'écran reste noir un instant entre deux scènes. */
const SEASON = 3;
const DARK = 0.5;
/** Une saison qui ne tourne pas : le temps ne change que quand le scénario le dit. */
const STILL = 1e6;

/** Un monde à part où se joue une scène en plein écran : rien de ce qui s'y passe ne touche à la partie. */
export class Stage extends Acting {
  readonly renderer: Renderer;
  hour = 9;
  /** Vrai quand le joueur a touché l'écran du titre. */
  isAnswered = false;
  private view: Point = { x: 0, y: 0 };
  /** La saison des images avant l'histoire : on la remet en partant. */
  private readonly dress: string | null;

  constructor(
    content: GameContent,
    private readonly sprites: SpriteBank,
    events: EventBus<GameEvents>,
    private readonly diagnostics: Diagnostics,
    canvas: HTMLCanvasElement,
    readonly theatre: Theatre,
    garden: GardenRecord | null = null,
  ) {
    const { ranch } = content;
    // Personne ne passe, rien ne pousse : seul le scénario fait entrer quelqu'un.
    const still = { visitors: { ...ranch.visitors, enabled: false }, eggs: { ...ranch.eggs, enabled: false }, gifts: { ...ranch.gifts, enabled: false } };
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    const dress = sprites.season;
    super(new World({ ...content, ranch: { ...ranch, ...still } }, sprites, bus, diagnostics), content);
    this.dress = dress;
    this.world.partings.isStaged = true;
    if (garden) {
      this.world.garden.restore(garden);
      this.world.rebuild();
    }
    this.setSky('spring', 'clear');
    this.renderer = new Renderer(canvas, this.world, sprites);
    this.resize(canvas.width, canvas.height);
  }

  /** Attend les images de ces animaux ; `true` : leur version chromatique. */
  async prepare(species: readonly (readonly [id: string, isChroma: boolean])[]): Promise<void> {
    await Promise.all(species.map(([id, isChroma]) => ({ def: this.content.species.get(id), isChroma })).map(({ def, isChroma }) => def && this.sprites.whenReady(def, isChroma)));
  }

  leave(): void {
    this.sprites.season = this.dress;
  }

  resize(width: number, height: number): void {
    const { renderer } = this;
    const { camera } = renderer;
    renderer.resize(width, height);
    camera.floor = height / 6;
    camera.zoomTo(Math.max(1, Math.min(Math.round(height / VIEW.height), Math.floor(width / VIEW.width))));
    this.aim();
  }

  update(dt: number): void {
    this.world.update(dt);
    this.advance(dt);
    this.world.clock.hour = this.hour;
    this.aim();
  }

  render(): void {
    this.renderer.draw(CLEAN_VIEW);
  }

  // ── Décor et ciel ──────────────────────────────────────────────────────────

  /** Change la saison et le temps ; l'ancienne image s'efface en fondu, avec tout ce que l'on déplace au même moment. */
  season(id: string, weather = 'clear', seconds = SEASON): void {
    this.setSky(id, weather);
    this.renderer.changeSeason(seconds);
  }

  /** L'image d'avant s'efface peu à peu sur ce que `act` change. */
  fade(seconds: number, act: () => void): void {
    act();
    this.renderer.changeSeason(seconds);
  }

  /** Nouvelle scène, rideau baissé : plus personne, une autre saison, un autre endroit, et rien ne reste de l'image d'avant. */
  cut(season: string, hour: number, view: Point, weather = 'clear'): void {
    this.empty();
    this.world.glimmers.clear();
    Object.assign(this.world, { emotes: [], toys: [], foods: [] });
    this.setSky(season, weather);
    this.renderer.refresh(this.sprites);
    this.hour = hour;
    this.show(view);
  }

  /** Le décor de cette carte, prêt à remplacer celui que l'on voit : `world.decor = …` le montre aussitôt. */
  furnish(ranch: RanchConfig): DecorInstance[] {
    return this.world.garden.furnish(placeDecor({ ...this.content, ranch }, this.sprites, this.world.terrain, this.diagnostics), this.content.items);
  }

  /** Le décor du temps de papi où ces coins-là sont à l'abandon, par leur rang ; `isRuined` : l'auberge aussi, comme le joueur la trouve. */
  forsake(grounds: readonly number[], isRuined = false): DecorInstance[] {
    const { ranch } = this.content;
    const { renovation, house } = ranch;
    const inn: readonly DecorPlacement[] = isRuined ? renovation.looks[0]! : house.before;
    const worn = grounds.map((rank) => renovation.grounds[rank]!).reduce(neglect, { ...ranch, decor: ranch.decor.filter((place) => !house.before.includes(place)) });
    return this.furnish({ ...worn, decor: [...worn.decor, ...inn] });
  }

  grow(item: string, spots: readonly Point[]): void {
    const def = this.world.decorDef(item);
    if (def) this.world.decor = [...this.world.decor, ...spots.map((spot): DecorInstance => ({ def, ...spot }))];
  }

  remove(item: string): void {
    this.world.decor = this.world.decor.filter(({ def }) => def.id !== item);
  }

  /** Change un objet en un autre, à la même place ; un objet neuf, pour que son ombre change avec lui. */
  swap(item: string, by: string): void {
    const def = this.world.decorDef(by);
    if (def) this.world.decor = this.world.decor.map((decor) => (decor.def.id === item ? { ...decor, def } : decor));
  }

  gate(isOpen: boolean): void {
    const [from, to] = isOpen ? ['gate', 'gate_open'] : ['gate_open', 'gate'];
    if (!this.world.decor.some(({ def }) => def.id === from)) return;
    this.swap(from!, to!);
    this.world.playSound('drop', isOpen ? 0.8 : 0.65);
  }

  *time(hour: number, seconds: number): Action {
    const from = this.hour;
    yield* this.during(seconds, (t) => (this.hour = from + (hour - from) * t));
  }

  // ── Rideau et caméra ───────────────────────────────────────────────────────

  *curtain(isDown: boolean, seconds = 0.9): Action {
    this.theatre.curtain(isDown, seconds);
    yield* this.wait(isDown ? seconds + DARK : seconds);
  }

  show(point: Point): void {
    this.view = { x: point.x, y: point.y };
  }

  /** Promène la caméra jusqu'à ce point, en douceur. */
  *pan(to: Point, seconds: number): Action {
    const from = { ...this.view };
    yield* this.during(seconds, (t) => this.show({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
  }

  /** La caméra suit ce point, avec un peu de retard. */
  *track(target: () => Point, isGoing: () => boolean): Action {
    while (isGoing()) {
      const { x, y } = target();
      const pull = Math.min(1, this.dt * 3.5);
      this.show({ x: this.view.x + (x - this.view.x) * pull, y: this.view.y + (y - this.view.y) * pull });
      yield;
    }
  }

  private setSky(season: string, weather: string): void {
    const { world, content } = this;
    world.sky.configure(content.ranch, { season, hasWeather: true, tint: null, drift: null });
    world.sky.restore({ season, since: 1, weather, remaining: STILL, known: [] }, 1);
    this.sprites.season = season;
  }

  private aim(): void {
    const { camera } = this.renderer;
    camera.centerOn(this.view);
  }
}
