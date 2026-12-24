import type { SpriteBank } from '../assets/bank';
import type { PhotoPlace } from '../centre/letters';
import { TAU, seededRandom } from '../core/math';
import type { GameContent, SpeciesDef } from '../core/types';
import { photoFile, type PhotoImage } from '../data/photos';
import { FACING, Stage, type CreaturePose, type Placement } from '../minigames/stage';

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
    this.stage = new Stage(canvas, sprites, content.ranch.tileFiles);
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

  garden(sky: Sky): void {
    const { stage, random } = this;
    stage.ground();
    this.sky(sky, HORIZON);
    stage.fill('rgb(60 90 70 / 45%)', { x: 0, y: HORIZON - 1, width: PHOTO_WIDTH, height: 1 });
    for (let i = 0; i < 6; i++) this.decor('bush', i * 26 + random[i]! * 8, HORIZON + 4);
  }

  /** Voile de lumière, à poser une fois le décor en place. */
  light(sky: Sky): void {
    if (LIGHTS[sky]) this.stage.fill(LIGHTS[sky]);
  }

  // ── Éléments ───────────────────────────────────────────────────────────────

  prop(name: PhotoImage, x: number, y: number, placement?: Placement): void {
    this.stage.image(this.sprites.picture(photoFile(name)), x, y, placement);
  }

  /** Meuble posé au sol, avec son ombre. */
  furniture(name: PhotoImage, x: number, y: number): void {
    this.stage.shadow(x, y - 1, (this.sprites.picture(photoFile(name))?.width ?? 0) * 0.5);
    this.prop(name, x, y);
  }

  decor(id: string, x: number, y: number, placement?: Placement): void {
    const { decorations, foods, toys } = this.content.items;
    this.stage.item(decorations.get(id) ?? [...foods, ...toys].find((item) => item.id === id), x, y, placement);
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
    p.furniture('coussin', 64, 85);
    p.pokemon({ x: 64, y: 80 });
    p.light('night');
  },
  train(p) {
    p.sky('day', 60);
    // Collines, puis arbres, de plus en plus vite à mesure qu'on s'approche.
    for (let i = 0; i < 5; i++) p.decor('bush', ((i / 5 + 1 - p.loop(16)) % 1) * 190 - 30, 44, { scale: 2 });
    for (let i = 0; i < 3; i++) p.decor('tree', ((i / 3 + 1 - p.loop(5)) % 1) * 240 - 50, 58);
    p.prop('train', PHOTO_WIDTH / 2, PHOTO_HEIGHT);
    p.pokemon({ x: 64, y: 78 - Math.round(p.sway(0.7)), facing: FACING.right });
  },
  // ── La vie de tous les jours
  race(p) {
    p.garden('day');
    p.prop('maison', 98, 70);
    p.pokemon({ x: 12 + p.loop(3) * 104, y: 82, state: 'walk', facing: FACING.right });
  },
  street(p) {
    p.garden('morning');
    p.prop('maison_bleue', 36, 70);
    p.furniture('boite_lettres', 106, 74);
    p.pokemon({ x: 62 + p.sway(6) * 22, y: 83, state: 'walk', facing: p.loop(6) < 0.5 ? FACING.right : FACING.left });
  },
  curtain(p) {
    p.room('salon', 'day');
    p.furniture('canape', 70, 76);
    p.pokemon({ x: 82, y: 69 });
    p.emote('heart', 98, 70);
  },
  hideout(p) {
    p.room('chambre', 'day');
    const peek = Math.round(p.sway(5) * 7);
    p.pokemon({ x: 78, y: 70 - peek, clip: { x: 0, y: 0, width: PHOTO_WIDTH, height: 62 } });
    p.furniture('lit', 84, 82);
  },
  shelf(p) {
    p.room('cuisine', 'day');
    const jump = Math.abs(Math.sin(p.loop(1.4) * Math.PI));
    p.furniture('table', 76, 88);
    p.pokemon({ x: 76, y: 66, z: jump * 9, state: 'happy' });
  },
  snack(p) {
    p.room('cuisine', 'day');
    p.pokemon({ x: 66, y: 69 });
    p.furniture('table', 66, 90);
    for (const [i, x] of [41, 91].entries()) p.decor(i % 2 ? 'food_berry_blue' : 'food_berry', x, 68);
  },
  socks(p) {
    p.room('chambre', 'day');
    for (const [i, [x, y]] of ([[22, 72], [40, 84], [98, 70], [108, 84]] as const).entries()) p.prop(i % 2 ? 'chaussette' : 'chaussette_bleue', x, y);
    p.pokemon({ x: 66, y: 82, state: 'happy' });
    p.prop('chaussette', 88, 56 + Math.round(p.sway(1.2) * 16), { angle: p.sway(1.2) });
  },
  ball(p) {
    p.garden('day');
    p.decor('tree', 18, 64);
    const flight = p.loop(1.8);
    p.pokemon({ x: 54, y: 82, state: 'happy', facing: FACING.right });
    p.decor('toy_ball', 98, 82 - Math.round(Math.sin(flight * Math.PI) * 30), { angle: flight * TAU, pivot: 0.5 });
  },
  thunder(p) {
    p.room('salon', 'storm');
    p.furniture('coussin', 64, 85);
    p.pokemon({ x: 64, y: 80, state: 'sleep' });
    p.light('storm');
    p.emote('heart', 84, 78);
  },
  vacuum(p) {
    p.room('salon', 'day');
    p.pokemon({ x: 92, y: 80, facing: FACING.left });
    p.furniture('aspirateur', 38 + Math.round(p.sway(4) * 8), 82);
    p.emote('surprise', 106, 78);
  },
  morning(p) {
    p.garden('morning');
    p.decor('tree', 108, 66);
    p.decor('planter', 20, 72);
    p.pokemon({ x: 60, y: 80, state: 'happy' });
    p.light('morning');
    p.emote('music', 82, 78);
    p.emote('music', 38, 88);
  },
  neighbours(p) {
    p.garden('day');
    p.prop('maison_bleue', 92, 70);
    p.prop('maison', 16, 70);
    p.pokemon({ x: 56, y: 82, state: 'happy' });
    p.emote('heart', 76, 80);
  },
  drawers(p) {
    p.room('chambre', 'day');
    p.furniture('commode_ouverte', 94, 72);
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
    p.decor('tree', 112, 62);
    p.decor('gate', 50, 68);
    p.pokemon({ x: 74, y: 84, state: 'happy' });
  },
  nap(p) {
    p.room('salon', 'day');
    p.furniture('canape', 66, 76);
    p.pokemon({ x: 66, y: 68, state: 'sleep' });
    p.emote('zzz', 88, 68);
  },
  sofa(p) {
    p.room('salon', 'day');
    const push = Math.round(p.sway(4) * 10);
    p.furniture('canape', 78 + push, 80);
    p.pokemon({ x: 28 + push, y: 83, state: 'walk', facing: FACING.right });
  },
  watering(p) {
    p.garden('morning');
    for (const x of [16, 44, 112]) p.decor('planter', x, 64);
    p.pokemon({ x: 58, y: 83 });
    p.prop('arrosoir', 92, 83);
    p.prop('arrosoir', 24, 84);
  },
  evening(p) {
    p.garden('evening');
    p.prop('maison', 42, 70);
    p.decor('lantern', 112, 72);
    p.pokemon({ x: 80, y: 82, facing: p.loop(6) < 0.5 ? FACING.left : FACING.right });
    p.light('evening');
  },
  teddy(p) {
    p.room('chambre', 'night');
    p.pokemon({ x: 54, y: 82, state: 'sleep' });
    p.prop('doudou', 86, 84);
    p.light('night');
    p.emote('zzz', 72, 80);
  },
  // ── La dernière lettre
  home(p) {
    p.garden('day');
    p.prop('maison', 52, 70);
    p.decor('tree', 114, 66);
    p.pokemon({ x: 66, y: 82, state: 'happy' });
    p.emote('heart', 88, 80);
  },
  cake(p) {
    p.room('salon', 'evening');
    p.prop('guirlande', 64, 20);
    p.pokemon({ x: 26, y: 84, state: 'happy', facing: FACING.right });
    p.furniture('gateau', 82, 84);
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
