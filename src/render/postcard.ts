import type { SpriteBank } from '../assets/bank';
import type { PhotoPlace } from '../centre/letters';
import { TAU, seededRandom } from '../core/math';
import type { GameContent, SpeciesDef } from '../core/types';
import { PHOTO_SHADOWS, photoFile, photoShadowFile, type PhotoImage, type ShadedImage } from '../data/photos';
import { FACING, Stage, type CreaturePose, type Placement, type Prop } from '../minigames/stage';

export const PHOTO_WIDTH = 128;
export const PHOTO_HEIGHT = 90;
/** Ligne où l'herbe rejoint le ciel, dehors. */
const HORIZON = 42;

type Sky = 'day' | 'morning' | 'evening' | 'night' | 'rain' | 'storm';
/** Du haut vers le bas. */
const SKIES: Record<Sky, readonly string[]> = {
  day: ['#7cc7ee', '#97d6f3', '#b5e4f6', '#d6f1f8'],
  morning: ['#a5cdf0', '#c9d8ee', '#f6d9cf', '#ffe7bd'],
  evening: ['#6d6bb0', '#b277ac', '#ee9489', '#ffc987'],
  night: ['#232a5c', '#2d376f', '#3b4a86', '#4e629c'],
  rain: ['#7288a6', '#8297b3', '#93a8c0', '#a7bacd'],
  storm: ['#343c60', '#434c71', '#535d82', '#667194'],
};
/** Lumière posée sur la photo entière. */
const LIGHTS: Partial<Record<Sky, string>> = { evening: 'rgb(255 140 80 / 16%)', night: 'rgb(38 40 110 / 38%)', rain: 'rgb(70 90 130 / 16%)', storm: 'rgb(40 45 95 / 34%)' };

export interface Postcard {
  place: PhotoPlace;
  species: SpeciesDef;
  variant: boolean;
  season: string | null;
  /** Rend chaque photo un peu différente. */
  seed: number;
}

/** Décors du ranch que l'on retrouve dans les photos. */
type DecorName = 'tree' | 'pine' | 'planter' | 'gate' | 'lantern';
const isFurniture = (name: string): name is ShadedImage => (PHOTO_SHADOWS as readonly string[]).includes(name);

/** Où et comment pose le Pokémon. */
type Pose = Partial<CreaturePose> & { x: number; y: number };

/** Photo d'un Pokémon dans sa nouvelle vie : un vrai lieu, qui bouge un peu. */
export class PostcardPainter {
  private time = 0;
  private readonly stage: Stage;
  private readonly random: number[];

  constructor(
    canvas: HTMLCanvasElement,
    private readonly sprites: SpriteBank,
    private readonly content: GameContent,
    private readonly card: Postcard,
  ) {
    // Dans une pièce, la neige du dehors ne bleuit pas les ombres.
    this.stage = new Stage(canvas, sprites, content.ranch.tileFiles, content.ranch.land, INDOORS.has(card.place) ? null : card.season);
    this.random = Array.from({ length: 40 }, seededRandom(card.seed));
  }

  draw(time: number, zoom: number): void {
    this.time = time + this.random[0]! * 20;
    const current = this.sprites.season;
    // La photo garde la saison où elle a été prise.
    this.sprites.season = this.card.season;
    try {
      this.stage.resize(PHOTO_WIDTH * zoom, PHOTO_HEIGHT * zoom, zoom);
      SHOTS[this.card.place](this);
    } finally {
      this.sprites.season = current;
    }
  }

  /** Avancement d'un va-et-vient de `seconds` secondes, de 0 à 1 puis retour. */
  sway(seconds: number): number {
    return (1 - Math.cos((this.time / seconds) * TAU)) / 2;
  }

  /** Avancement d'une boucle de `seconds` secondes. */
  loop(seconds: number): number {
    return (this.time / seconds) % 1;
  }

  // ── Lieux ──────────────────────────────────────────────────────────────────

  sky(kind: Sky, height = PHOTO_HEIGHT): void {
    const { stage, random, time } = this;
    const colors = SKIES[kind];
    colors.forEach((color, i) => stage.fill(color, { x: 0, y: Math.floor((i * height) / colors.length), width: PHOTO_WIDTH, height: Math.ceil(height / colors.length) + 1 }));
    if (kind === 'night') for (let i = 0; i < 14; i++) if (Math.sin(time * 2 + i * 2.4) > -0.7) stage.speck('#fff7d6', random[i]! * PHOTO_WIDTH, random[i + 14]! * height * 0.7, 1);
    if (kind === 'storm' && this.loop(5) < 0.05) stage.fill('rgb(255 255 240 / 75%)', { x: 0, y: 0, width: PHOTO_WIDTH, height });
    if (kind === 'day' || kind === 'morning') {
      for (let i = 0; i < 3; i++) {
        const x = ((random[i]! + i / 3 + time / 90) % 1) * (PHOTO_WIDTH + 40) - 20;
        const y = 4 + random[i + 5]! * height * 0.3;
        stage.fill('#fffdf5', { x: Math.round(x), y: Math.round(y) + 2, width: 18, height: 3 });
        stage.fill('#fffdf5', { x: Math.round(x) + 4, y: Math.round(y), width: 9, height: 2 });
      }
    }
    if (kind === 'rain' || kind === 'storm') {
      for (let i = 0; i < 30; i++) stage.fill('rgb(215 232 250 / 70%)', { x: Math.round(random[i]! * PHOTO_WIDTH), y: Math.round(((random[(i + 9) % 40]! + time * 1.6) % 1) * height), width: 1, height: 4 });
    }
  }

  room(name: 'salon' | 'couloir' | 'cuisine' | 'chambre', sky: Sky): void {
    this.sky(sky, 48);
    this.prop(name, PHOTO_WIDTH / 2, PHOTO_HEIGHT);
  }

  /** Une haie dépasse de la pelouse, dont les brins cachent son pied. */
  garden(sky: Sky): void {
    const { random } = this;
    this.sky(sky, HORIZON);
    for (let i = 0; i < 6; i++) this.hedge(i * 26 + random[i]! * 8, HORIZON + 14 + random[i + 8]! * 5);
    this.lawn(HORIZON);
  }

  /** Voile de lumière, à poser une fois le décor en place. */
  light(sky: Sky): void {
    if (LIGHTS[sky]) this.stage.fill(LIGHTS[sky]);
  }

  // ── Éléments ───────────────────────────────────────────────────────────────

  prop(name: PhotoImage, x: number, y: number, placement?: Placement): void {
    this.stage.image(this.sprites.picture(photoFile(name)), x, y, placement);
  }

  /** Décors et meubles posés au sol, du fond vers l'avant : leurs ombres d'abord, toutes ensemble. */
  set(...things: readonly (readonly [name: ShadedImage | DecorName, x: number, y: number])[]): void {
    const { stage, sprites, content } = this;
    const props = things.map(([name, x, y]): Prop => (isFurniture(name) ? { def: undefined, mask: sprites.picture(photoShadowFile(name)), x, y } : { def: content.items.decorations.get(name), x, y }));
    stage.cast(props);
    things.forEach(([name, x, y], i) => (isFurniture(name) ? this.prop(this.dressed(name), x, y) : stage.item(props[i]!.def, x, y)));
  }

  /** Une maison suit la saison. */
  private dressed(name: ShadedImage): PhotoImage {
    const { season } = this.card;
    return (name === 'maison' || name === 'maison_bleue') && (season === 'autumn' || season === 'winter') ? `${name}_${season}` : name;
  }

  /** Baie, jouet : ce qui se tient ou se lance. */
  thing(id: string, x: number, y: number, placement?: Placement): void {
    const { foods, toys } = this.content.items;
    this.stage.item([...foods, ...toys].find((item) => item.id === id), x, y, placement);
  }

  /** Le paysage par la fenêtre du train : une haie qui file au bord d'un pré. */
  meadow(progress: number): void {
    for (let i = 0; i < 9; i++) this.hedge(((i / 9 + 1 - progress) % 1) * 234 - 40, 60 + ((i * 5) % 4));
    this.lawn(44, progress * 234);
  }

  /** La pelouse à partir de cette ligne, décalée de `left` pixels vers la gauche. */
  private lawn(top: number, left = 0): void {
    const shape = new Path2D();
    shape.rect(0, top, PHOTO_WIDTH, PHOTO_HEIGHT - top);
    this.stage.carpet('ground', shape, left);
    this.stage.fringe(top, left);
  }

  private hedge(x: number, y: number): void {
    this.stage.item(this.content.items.decorations.get('bush'), x, y);
  }

  pokemon({ x, y, z = 0, ...pose }: Pose): void {
    const { species, variant } = this.card;
    if (!pose.clip) this.stage.shadow(x, y - 1, Math.max(6, Math.min(26, this.size.width * 0.4)) * (1 - Math.min(0.5, z / 40)));
    this.stage.creature({ species, variant, time: this.time, ...pose, x, y, z });
  }

  emote(kind: 'heart' | 'zzz' | 'music' | 'surprise', x: number, y: number): void {
    this.stage.emote(kind, Math.min(PHOTO_WIDTH - 9, x), Math.max(17, y - this.size.height) - Math.round(this.sway(2) * 3));
  }

  get size(): { width: number; height: number } {
    return this.stage.sizeOf(this.card.species, this.card.variant);
  }
}

const INDOORS: ReadonlySet<PhotoPlace> = new Set(['hall', 'cushion', 'curtain', 'hideout', 'shelf', 'snack', 'socks', 'thunder', 'vacuum', 'drawers', 'rain', 'nap', 'sofa', 'teddy', 'cake', 'portrait']);

/** Ce que montre chaque photo : le sol des pièces va de 56 à 90, le jardin commence à 42. */
const SHOTS: Record<PhotoPlace, (photo: PostcardPainter) => void> = {
  // ── Premiers jours
  hall(p) {
    p.room('couloir', 'evening');
    p.pokemon({ x: 66, y: 81, state: 'sleep' });
    p.light('evening');
    p.emote('zzz', 84, 80);
  },
  cushion(p) {
    p.room('salon', 'night');
    p.set(['coussin', 64, 85]);
    p.pokemon({ x: 64, y: 80 });
    p.light('night');
  },
  train(p) {
    p.sky('day', 60);
    // La haie au loin, puis des arbres, de plus en plus vite à mesure qu'on s'approche.
    p.meadow(p.loop(12));
    for (let i = 0; i < 2; i++) p.set(['pine', ((i / 2 + 1 - p.loop(5)) % 1) * 300 - 70, 74]);
    p.prop('train', PHOTO_WIDTH / 2, PHOTO_HEIGHT);
    p.pokemon({ x: 64, y: 78 - Math.round(p.sway(0.7)), facing: FACING.right });
  },
  // ── La vie de tous les jours
  race(p) {
    p.garden('day');
    p.set(['maison', 92, 78]);
    p.pokemon({ x: 12 + p.loop(3) * 104, y: 85, state: 'walk', facing: FACING.right });
  },
  street(p) {
    p.garden('morning');
    p.set(['maison_bleue', 40, 78], ['boite_lettres', 108, 76]);
    p.pokemon({ x: 62 + p.sway(6) * 22, y: 86, state: 'walk', facing: p.loop(6) < 0.5 ? FACING.right : FACING.left });
  },
  curtain(p) {
    p.room('salon', 'day');
    p.set(['canape', 70, 76]);
    p.pokemon({ x: 82, y: 69 });
    p.emote('heart', 98, 70);
  },
  hideout(p) {
    p.room('chambre', 'day');
    const peek = Math.round(p.sway(5) * 7);
    p.pokemon({ x: 78, y: 70 - peek, clip: { x: 0, y: 0, width: PHOTO_WIDTH, height: 62 } });
    p.set(['lit', 84, 82]);
  },
  shelf(p) {
    p.room('cuisine', 'day');
    const jump = Math.abs(Math.sin(p.loop(1.4) * Math.PI));
    p.set(['table', 76, 88]);
    p.pokemon({ x: 76, y: 66, z: jump * 9, state: 'happy' });
  },
  snack(p) {
    p.room('cuisine', 'day');
    p.pokemon({ x: 66, y: 69 });
    p.set(['table', 66, 90]);
    for (const [i, x] of [41, 91].entries()) p.thing(i % 2 ? 'food_berry_blue' : 'food_berry', x, 68);
  },
  socks(p) {
    p.room('chambre', 'day');
    for (const [i, [x, y]] of ([[22, 72], [40, 84], [98, 70], [108, 84]] as const).entries()) p.prop(i % 2 ? 'chaussette' : 'chaussette_bleue', x, y);
    p.pokemon({ x: 66, y: 82, state: 'happy' });
    p.prop('chaussette', 88, 56 + Math.round(p.sway(1.2) * 16), { angle: p.sway(1.2) });
  },
  ball(p) {
    p.garden('day');
    p.set(['tree', 18, 64]);
    const flight = p.loop(1.8);
    p.pokemon({ x: 54, y: 82, state: 'happy', facing: FACING.right });
    p.thing('toy_ball', 98, 82 - Math.round(Math.sin(flight * Math.PI) * 30), { angle: flight * TAU, pivot: 0.5 });
  },
  thunder(p) {
    p.room('salon', 'storm');
    p.set(['coussin', 64, 85]);
    p.pokemon({ x: 64, y: 80, state: 'sleep' });
    p.light('storm');
    p.emote('heart', 84, 78);
  },
  vacuum(p) {
    p.room('salon', 'day');
    p.pokemon({ x: 92, y: 80, facing: FACING.left });
    p.set(['aspirateur', 38 + Math.round(p.sway(4) * 8), 82]);
    p.emote('surprise', 106, 78);
  },
  morning(p) {
    p.garden('morning');
    p.set(['tree', 108, 66], ['planter', 20, 72]);
    p.pokemon({ x: 60, y: 80, state: 'happy' });
    p.light('morning');
    p.emote('music', 82, 78);
    p.emote('music', 38, 88);
  },
  neighbours(p) {
    p.garden('day');
    p.set(['maison', 8, 77], ['maison_bleue', 108, 77]);
    p.pokemon({ x: 58, y: 84, state: 'happy' });
    p.emote('heart', 76, 80);
  },
  drawers(p) {
    p.room('chambre', 'day');
    p.set(['commode_ouverte', 94, 72]);
    p.prop('chaussette', 24, 76);
    p.pokemon({ x: 52, y: 82, facing: FACING.right });
    p.prop('cle', 76, 86);
  },
  rain(p) {
    p.room('salon', 'rain');
    p.pokemon({ x: 39, y: 73, facing: FACING.up });
    p.light('rain');
  },
  gate(p) {
    p.garden('day');
    p.set(['tree', 118, 62], ['gate', 48, 70]);
    p.pokemon({ x: 74, y: 84, state: 'happy' });
  },
  nap(p) {
    p.room('salon', 'day');
    p.set(['canape', 66, 76]);
    p.pokemon({ x: 66, y: 68, state: 'sleep' });
    p.emote('zzz', 88, 68);
  },
  sofa(p) {
    p.room('salon', 'day');
    const push = Math.round(p.sway(4) * 10);
    p.set(['canape', 78 + push, 80]);
    p.pokemon({ x: 28 + push, y: 83, state: 'walk', facing: FACING.right });
  },
  watering(p) {
    p.garden('morning');
    p.set(['planter', 16, 64], ['planter', 44, 64], ['planter', 112, 64]);
    p.pokemon({ x: 58, y: 83 });
    p.set(['arrosoir', 92, 83], ['arrosoir', 24, 84]);
  },
  evening(p) {
    p.garden('evening');
    p.set(['maison', 42, 78], ['lantern', 108, 76]);
    p.pokemon({ x: 80, y: 85, facing: p.loop(6) < 0.5 ? FACING.left : FACING.right });
    p.light('evening');
  },
  teddy(p) {
    p.room('chambre', 'night');
    p.pokemon({ x: 54, y: 82, state: 'sleep' });
    p.set(['doudou', 86, 84]);
    p.light('night');
    p.emote('zzz', 72, 80);
  },
  // ── La dernière lettre
  home(p) {
    p.garden('day');
    p.set(['tree', 116, 62], ['maison', 48, 78]);
    p.pokemon({ x: 66, y: 85, state: 'happy' });
    p.emote('heart', 88, 80);
  },
  cake(p) {
    p.room('salon', 'evening');
    p.prop('guirlande', 64, 20);
    p.pokemon({ x: 26, y: 84, state: 'happy', facing: FACING.right });
    p.set(['gateau', 82, 84]);
  },
  portrait(p) {
    // Le Pokémon pose dans le cadre du mur, et devant.
    p.sky('day', 48);
    const frame = { x: 50, y: 9, width: 30, height: 30 };
    p.pokemon({ x: 65, y: 9 + Math.max(28, p.size.height + 3), clip: frame, time: 0 });
    p.prop('couloir', PHOTO_WIDTH / 2, PHOTO_HEIGHT);
    p.pokemon({ x: 66, y: 83 });
  },
};
