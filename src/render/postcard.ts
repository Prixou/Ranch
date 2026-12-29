import type { SpriteBank } from '../assets/bank';
import type { PhotoPlace } from '../centre/letters';
import { TAU, seededRandom } from '../core/math';
import type { DecorDef, GameContent, OldFriend, SpeciesDef, Wealth } from '../core/types';
import { PHOTO_SHADOWS, photoFile, photoShadowFile, type PhotoImage, type ShadedImage } from '../data/photos';
import { FACING, Stage, type CreaturePose, type Placement, type Prop } from '../minigames/stage';
import { FRIENDS, ROWS } from '../story/cast';
import { walkerCell } from './walkers';

export const PHOTO_WIDTH = 176;
export const PHOTO_HEIGHT = 124;
/** Ligne où l'herbe rejoint le ciel, dehors. */
const HORIZON = 58;
/** Pied du mur, dans une pièce, et hauteur de sa plinthe. */
const WALL = 72;
const PLINTH = 8;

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
/** Collines au loin, derrière la vitre : la crête, puis le pré. */
const HILLS: Record<string, readonly [string, string]> = { spring: ['#a4dc74', '#74bf55'], summer: ['#8fd062', '#5fae48'], autumn: ['#efb458', '#c98336'], winter: ['#ffffff', '#cfe2f3'] };

/** Un intérieur : son papier peint, son sol, son tapis, et ce qui est accroché au mur. */
interface Home {
  paper: string;
  floor: string;
  rug: string;
  picture: string;
}

/** Selon son train de vie, une famille n'a pas les mêmes murs que ses voisins. */
const STYLES: Record<Wealth, { papers: readonly string[]; floors: readonly string[]; rugs: readonly string[]; pictures: readonly string[] }> = {
  modest: { papers: ['wall_plain', 'wall_planks', 'wall_stripes'], floors: ['floor_wood', 'floor_light'], rugs: ['rug_leaf', 'home_rug'], pictures: ['home_picture', 'picture_woods'] },
  average: { papers: ['wall_leaf', 'wall_sky', 'wall_stripes'], floors: ['floor_light', 'floor_wood'], rugs: ['home_rug', 'rug_ball'], pictures: ['picture_sea', 'picture_ball'] },
  wealthy: { papers: ['wall_rose', 'wall_leaf', 'wall_sky'], floors: ['floor_herringbone', 'floor_light'], rugs: ['home_mat', 'rug_cloud'], pictures: ['wall_mirror', 'picture_sea'] },
  patron: { papers: ['wall_stars', 'wall_rose', 'wall_stripes'], floors: ['floor_herringbone', 'floor_carpet'], rugs: ['rug_star', 'home_mat'], pictures: ['wall_map', 'wall_mirror'] },
};
/** La maison de retraite de papi. */
const RETREAT: Home = { paper: 'wall_leaf', floor: 'floor_light', rug: 'rug_leaf', picture: 'picture_sea' };

/** L'intérieur d'une famille : le même sur toutes ses photos. */
export function homeOf(look: number, wealth: Wealth): Home {
  const { papers, floors, rugs, pictures } = STYLES[wealth];
  const own = (list: readonly string[], step: number): string => list[Math.floor(Math.abs(look) / step) % list.length]!;
  return { paper: own(papers, 1), floor: own(floors, 2), rug: own(rugs, 1), picture: own(pictures, 2) };
}

export interface Postcard {
  place: PhotoPlace;
  species: SpeciesDef;
  variant: boolean;
  season: string | null;
  /** Où vit cette famille ; sans elle, chez papi. */
  home?: Home;
  /** Les amis dont papi a déjà la photo au mur. */
  wall?: readonly OldFriend[];
  /** Rend chaque photo un peu différente. */
  seed: number;
}

/** Les quatre cadres de papi : leur milieu, leur bas, et l'image à l'intérieur, par rapport à ce point. */
const FRAMES = { first: 23, step: 43, y: 50, picture: { x: -13, y: -32, width: 27, height: 23 }, foot: -11 };

/** Un meuble ou un décor, par le milieu de sa base ; `side` : le côté qu'il nous montre. */
type Placed = readonly [name: string, x: number, y: number, side?: number];
const isPhotoOnly = (name: string): name is ShadedImage => (PHOTO_SHADOWS as readonly string[]).includes(name);

/** Où et comment pose le Pokémon. */
type Pose = Partial<CreaturePose> & { x: number; y: number };

/** Photo d'un Pokémon dans sa nouvelle vie : un vrai lieu, qui bouge un peu. */
export class PostcardPainter {
  private time = 0;
  private readonly stage: Stage;
  private readonly random: number[];
  private readonly home: Home;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly sprites: SpriteBank,
    private readonly content: GameContent,
    private readonly card: Postcard,
  ) {
    // Dans une pièce, la neige du dehors ne bleuit pas les ombres.
    this.stage = new Stage(canvas, sprites, content.ranch.tileFiles, content.ranch.land, OUTDOORS.has(card.place) ? card.season : null);
    this.random = Array.from({ length: 40 }, seededRandom(card.seed));
    this.home = card.home ?? RETREAT;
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
    if (kind === 'night') for (let i = 0; i < 18; i++) if (Math.sin(time * 2 + i * 2.4) > -0.7) stage.speck('#fff7d6', random[i]! * PHOTO_WIDTH, random[i + 14]! * height * 0.7, 1);
    if (kind === 'storm' && this.loop(5) < 0.05) stage.fill('rgb(255 255 240 / 75%)', { x: 0, y: 0, width: PHOTO_WIDTH, height });
    if (kind === 'day' || kind === 'morning') for (let i = 0; i < 4; i++) this.cloud(((random[i]! + i / 4 + time / 110) % 1) * (PHOTO_WIDTH + 60) - 30, 5 + random[i + 5]! * height * 0.4);
    if (kind === 'rain' || kind === 'storm') {
      for (let i = 0; i < 40; i++) stage.fill('rgb(215 232 250 / 70%)', { x: Math.round(random[i]! * PHOTO_WIDTH), y: Math.round(((random[(i + 9) % 40]! + time * 1.6) % 1) * height), width: 1, height: 5 });
    }
  }

  /** Un nuage rond, plus gris en dessous. */
  private cloud(x: number, y: number): void {
    for (const [dx, dy, wide, tall, color] of [[1, 4, 26, 4, '#d3e6f4'], [0, 2, 27, 4, '#ffffff'], [5, 0, 11, 3, '#ffffff'], [14, 1, 8, 2, '#ffffff']] as const) this.stage.fill(color, { x: Math.round(x) + dx, y: Math.round(y) + dy, width: wide, height: tall });
  }

  /** Une pièce, avec ce qui s'accroche à ses murs ; `window` : le milieu de sa fenêtre. */
  room({ sky, window, hung = [] }: { sky?: Sky; window?: number; hung?: readonly Placed[] }): void {
    const { stage, home } = this;
    stage.still('room', (scene) => {
      scene.pave(this.decor(home.paper), { x: 0, y: 0, width: PHOTO_WIDTH, height: WALL });
      scene.pave(this.decor(home.floor), { x: 0, y: WALL, width: PHOTO_WIDTH, height: PHOTO_HEIGHT - WALL });
      // Le haut du mur dans l'ombre, la plinthe, puis l'ombre du mur sur le plancher.
      for (const [color, y, height] of [['rgb(60 30 40 / 18%)', 0, 5], ['rgb(60 30 40 / 9%)', 5, 5], ['#5d3627', WALL - PLINTH - 1, PLINTH + 1], ['#c98a52', WALL - PLINTH, 2], ['#a96c40', WALL - PLINTH + 2, PLINTH - 4], ['rgb(50 25 50 / 30%)', WALL, 4], ['rgb(50 25 50 / 16%)', WALL + 4, 4]] as const) scene.fill(color, { x: 0, y, width: PHOTO_WIDTH, height });
      for (const [name, x, y] of hung) scene.item(this.decor(name), x, y);
    });
    if (window !== undefined && sky) {
      const pane = { x: window - 19, y: 15, width: 38, height: 35 };
      stage.within(pane, () => {
        this.sky(sky, 50);
        const [crest, field] = HILLS[this.card.season ?? 'summer'] ?? HILLS.summer!;
        for (let x = 0; x < pane.width; x++) {
          const top = 38 + Math.round(Math.sin((pane.x + x) / 6) * 2);
          stage.fill(crest, { x: pane.x + x, y: top, width: 1, height: 2 });
          stage.fill(field, { x: pane.x + x, y: top + 2, width: 1, height: 14 });
        }
      });
      this.prop('fenetre', window, 60);
    }
  }

  /** Une haie dépasse de la pelouse, dont les brins cachent son pied. */
  garden(sky: Sky): void {
    const { random } = this;
    this.sky(sky, HORIZON);
    for (let i = 0; i < 6; i++) this.hedge(i * 35 + random[i]! * 9, HORIZON + 14 + random[i + 8]! * 5);
    this.lawn(HORIZON);
  }

  /** Voile de lumière, à poser une fois le décor en place. */
  light(sky: Sky): void {
    if (LIGHTS[sky]) this.stage.fill(LIGHTS[sky]);
  }

  /** Halo d'une lampe allumée, par-dessus le voile du soir. */
  glow(x: number, y: number, radius = 34): void {
    for (const [size, color] of [[1, 'rgb(255 208 120 / 10%)'], [0.7, 'rgb(255 214 130 / 12%)'], [0.4, 'rgb(255 232 170 / 18%)']] as const) {
      const reach = Math.round(radius * size);
      for (let row = -reach; row < reach; row++) {
        const half = Math.round(Math.sqrt(reach * reach - (row + 0.5) ** 2));
        this.stage.fill(color, { x: x - half, y: y + row, width: half * 2, height: 1 });
      }
    }
  }

  // ── Éléments ───────────────────────────────────────────────────────────────

  private decor(id: string, side = 0): DecorDef | undefined {
    const def = this.content.items.decorations.get(id);
    return (side && def?.turns[side - 1]) || def;
  }

  prop(name: PhotoImage, x: number, y: number, placement?: Placement): void {
    this.stage.image(this.sprites.picture(photoFile(name)), x, y, placement);
  }

  /** Un tapis, sous tout le reste, juste devant la plinthe. */
  rug(x = PHOTO_WIDTH / 2, name = this.home.rug): void {
    const def = this.decor(name);
    if (def) this.stage.item(def, x, WALL + 4 + this.sprites.item(def).frameHeight);
  }

  /** Décors et meubles posés au sol, du fond vers l'avant : leurs ombres d'abord, toutes ensemble. */
  set(...things: readonly Placed[]): void {
    const { stage, sprites } = this;
    const props = things.map(([name, x, y, side]): Prop => (isPhotoOnly(name) ? { def: undefined, mask: sprites.picture(photoShadowFile(name)), x, y } : { def: this.decor(name, side), x, y }));
    stage.cast(props);
    things.forEach(([name, x, y], i) => (isPhotoOnly(name) ? this.prop(this.dressed(name), x, y) : stage.item(props[i]!.def, x, y)));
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
    for (let i = 0; i < 9; i++) this.hedge(((i / 9 + 1 - progress) % 1) * 320 - 60, 68 + ((i * 5) % 4));
    this.lawn(54, progress * 320);
  }

  /** La pelouse à partir de cette ligne, décalée de `left` pixels vers la gauche. */
  private lawn(top: number, left = 0): void {
    this.stage.carpet('ground', [{ x: 0, y: top, width: PHOTO_WIDTH, height: PHOTO_HEIGHT - top }], left);
    this.stage.fringe(top, left);
  }

  private hedge(x: number, y: number): void {
    this.stage.item(this.decor('bush'), x, y);
  }

  pokemon({ x, y, z = 0, ...pose }: Pose): void {
    const { species, variant } = this.card;
    if (!pose.clip) this.stage.shadow(x, y - 1, Math.max(6, Math.min(26, this.size.width * 0.4)) * (1 - Math.min(0.5, z / 40)));
    this.stage.creature({ species, variant, time: this.time, ...pose, x, y, z });
  }

  /** Quelqu'un, de la tête aux pieds. */
  person(row: number, x: number, y: number, facing: number, isWalking = false): void {
    const { cell, margin, isMirrored } = walkerCell({ row, direction8: facing, stride: this.time * 30, isWalking });
    this.stage.shadow(x, y - 1, 10);
    this.stage.figure(this.sprites.icon('walkers'), cell, x, y + margin, isMirrored);
  }

  emote(kind: 'heart' | 'zzz' | 'music' | 'surprise', x: number, y: number, tall = this.size.height): void {
    this.stage.emote(kind, Math.min(PHOTO_WIDTH - 9, x), Math.max(17, y - tall) - Math.round(this.sway(2) * 3));
  }

  get size(): { width: number; height: number } {
    return this.stage.sizeOf(this.card.species, this.card.variant);
  }

  /** Son portrait au mur, devant un coin de ciel ; (x, y) : le bas du cadre. */
  picture(x: number, y: number): void {
    const area = { x: x - 26, y: y - 55, width: 52, height: 48 };
    this.stage.within(area, () => {
      SKIES.day.forEach((color, i) => this.stage.fill(color, { ...area, y: area.y + i * 9, height: 10 }));
      this.stage.carpet('ground', [{ ...area, y: area.y + 34, height: 16 }]);
      this.stage.shadow(x, area.y + 41, 11);
      this.pokemon({ x, y: area.y + Math.max(42, this.size.height + 3), clip: area, time: 0 });
    });
    this.prop('cadre', x, y);
  }

  /** Les quatre amis de papi, au mur de sa chambre ; un cadre reste vide tant que la photo n'est pas arrivée. */
  friends(): void {
    (['marill', 'bulbizarre', 'pikachu', 'roucool'] as const).forEach((id, i) => {
      const [x, y] = [FRAMES.first + i * FRAMES.step, FRAMES.y];
      const species = this.card.wall?.includes(id) ? this.content.species.get(FRIENDS[id]) : undefined;
      this.prop(species ? `ami_${id}` : 'ami_vide', x, y);
      const { picture } = FRAMES;
      if (species) this.stage.creature({ species, variant: false, time: 0, x, y: y + FRAMES.foot, clip: { ...picture, x: x + picture.x, y: y + picture.y } });
    });
  }

  // ── Pièces de la maison ────────────────────────────────────────────────────

  salon(sky: Sky): void {
    this.room({ sky, window: 40, hung: [[this.home.picture, 104, 50]] });
    this.rug();
    this.set(['home_lamp', 160, 84]);
  }

  corridor(hung: readonly Placed[] = [['picture_woods', 110, 50]]): void {
    this.room({ hung });
    this.prop('porte', 32, WALL + 2);
    this.rug(96);
    this.set(['umbrella_stand', 66, 82], ['coat_rack', 162, 86]);
  }

  kitchen(sky: Sky): void {
    this.room({ sky, window: 36 });
    this.prop('confitures', 98, 44);
    this.set(['sink', 98, 88], ['stove', 150, 88]);
  }

  bedroom(sky: Sky): void {
    this.room({ sky, window: 40 });
    this.rug(84, 'rug_star');
    this.set(['wardrobe', 146, 86]);
  }
}

const OUTDOORS: ReadonlySet<PhotoPlace> = new Set(['train', 'race', 'street', 'ball', 'morning', 'neighbours', 'gate', 'watering', 'evening', 'home', 'tulips', 'leaving', 'letterbox']);

/** Ce que montre chaque photo : le sol des pièces va de 72 à 124, le jardin commence à 58. */
const SHOTS: Record<PhotoPlace, (photo: PostcardPainter) => void> = {
  // ── Premiers jours
  hall(p) {
    p.corridor();
    p.pokemon({ x: 96, y: 110, state: 'sleep' });
    p.light('evening');
    p.emote('zzz', 118, 108);
  },
  cushion(p) {
    p.salon('night');
    p.set(['cushion_violet', 84, 116]);
    p.pokemon({ x: 84, y: 107 });
    p.light('night');
    p.glow(160, 28);
  },
  train(p) {
    p.sky('day', 70);
    // La haie au loin, puis des arbres, de plus en plus vite à mesure qu'on s'approche.
    p.meadow(p.loop(14));
    for (let i = 0; i < 2; i++) p.set(['pine', ((i / 2 + 1 - p.loop(5)) % 1) * 380 - 90, 78]);
    p.prop('train', PHOTO_WIDTH / 2, PHOTO_HEIGHT);
    p.pokemon({ x: 84, y: 111 - Math.round(p.sway(0.7)), facing: FACING.right });
  },
  // ── La vie de tous les jours
  race(p) {
    p.garden('day');
    p.set(['maison', 122, 104]);
    p.pokemon({ x: 16 + p.loop(3) * 144, y: 116, state: 'walk', facing: FACING.right });
  },
  street(p) {
    p.garden('morning');
    p.set(['maison_bleue', 54, 102], ['mailbox', 146, 98]);
    p.pokemon({ x: 82 + p.sway(6) * 32, y: 116, state: 'walk', facing: p.loop(6) < 0.5 ? FACING.right : FACING.left });
  },
  curtain(p) {
    p.salon('day');
    p.set(['home_sofa', 98, 106]);
    p.pokemon({ x: 118, y: 90 });
    p.emote('heart', 138, 90);
  },
  hideout(p) {
    p.bedroom('day');
    // Sa tête dépasse du lit, puis se cache.
    p.pokemon({ x: 86, y: 62 + Math.round(p.size.height * (0.72 - p.sway(5) * 0.47)), clip: { x: 0, y: 0, width: PHOTO_WIDTH, height: 84 } });
    p.set(['home_bed', 86, 120, 1]);
  },
  shelf(p) {
    p.kitchen('day');
    const jump = Math.abs(Math.sin(p.loop(1.4) * Math.PI));
    p.set(['table', 98, 122]);
    p.pokemon({ x: 98, y: 95, z: jump * 9, state: 'happy' });
  },
  snack(p) {
    p.kitchen('day');
    p.pokemon({ x: 88, y: 96 });
    p.set(['table', 88, 126]);
    p.thing('food_berry', 64, 103);
    p.thing('food_berry_blue', 112, 103);
  },
  socks(p) {
    p.bedroom('day');
    p.set(['chaussette_bleue', 30, 96], ['chaussette', 146, 100], ['chaussette', 52, 118], ['chaussette_bleue', 150, 120]);
    p.pokemon({ x: 90, y: 112, state: 'happy' });
    p.prop('chaussette', 122, 78 + Math.round(p.sway(1.2) * 18), { angle: p.sway(1.2) });
  },
  ball(p) {
    p.garden('day');
    p.set(['tree', 24, 86]);
    const flight = p.loop(1.8);
    p.pokemon({ x: 74, y: 112, state: 'happy', facing: FACING.right });
    p.thing('toy_ball', 134, 112 - Math.round(Math.sin(flight * Math.PI) * 38), { angle: flight * TAU, pivot: 0.5 });
  },
  thunder(p) {
    p.salon('storm');
    p.set(['cushion_red', 84, 116]);
    p.pokemon({ x: 84, y: 107, state: 'sleep' });
    p.light('storm');
    p.glow(160, 28);
    p.emote('heart', 108, 106);
  },
  vacuum(p) {
    p.salon('day');
    p.pokemon({ x: 128, y: 108, facing: FACING.left });
    p.set(['aspirateur', 52 + Math.round(p.sway(4) * 12), 114]);
    p.emote('surprise', 146, 106);
  },
  morning(p) {
    p.garden('morning');
    p.set(['tree', 150, 88], ['planter', 28, 98]);
    p.pokemon({ x: 84, y: 110, state: 'happy' });
    p.light('morning');
    p.emote('music', 112, 108);
    p.emote('music', 56, 118);
  },
  neighbours(p) {
    p.garden('day');
    p.set(['maison', 18, 102], ['maison_bleue', 154, 102]);
    p.pokemon({ x: 86, y: 114, state: 'happy' });
    p.emote('heart', 110, 110);
  },
  drawers(p) {
    p.room({ sky: 'day', window: 40 });
    p.rug(84, 'rug_star');
    p.set(['commode_ouverte', 124, 104], ['chaussette_bleue', 38, 104], ['cle', 104, 120]);
    p.pokemon({ x: 74, y: 112, facing: FACING.right });
  },
  rain(p) {
    p.salon('rain');
    p.pokemon({ x: 40, y: 94, facing: FACING.up });
    p.light('rain');
    p.glow(160, 28);
  },
  gate(p) {
    p.garden('day');
    p.set(['tree', 164, 84], ['gate', 62, 96]);
    p.pokemon({ x: 104, y: 114, state: 'happy' });
  },
  nap(p) {
    p.salon('day');
    p.set(['home_sofa', 92, 108]);
    p.pokemon({ x: 92, y: 92, state: 'sleep' });
    p.emote('zzz', 116, 90);
  },
  sofa(p) {
    p.salon('day');
    const push = Math.round(p.sway(4) * 12);
    p.set(['home_sofa', 108 + push, 108]);
    p.pokemon({ x: 36 + push, y: 114, state: 'walk', facing: FACING.right });
  },
  watering(p) {
    p.garden('morning');
    p.set(['bed_tulips', 30, 88], ['planter', 78, 88], ['bed_tulips', 146, 88], ['watering_can', 130, 114]);
    p.pokemon({ x: 82, y: 114 });
  },
  evening(p) {
    p.garden('evening');
    p.set(['maison', 58, 102], ['lantern', 138, 98]);
    p.pokemon({ x: 112, y: 116, facing: p.loop(6) < 0.5 ? FACING.left : FACING.right });
    p.light('evening');
    p.glow(159, 60, 26);
  },
  teddy(p) {
    p.bedroom('night');
    p.pokemon({ x: 74, y: 112, state: 'sleep' });
    p.set(['plush_0216', 112, 114]);
    p.light('night');
    p.emote('zzz', 96, 110);
  },
  // ── La dernière lettre
  home(p) {
    p.garden('day');
    p.set(['tree', 154, 86], ['maison', 62, 102]);
    p.pokemon({ x: 88, y: 116, state: 'happy' });
    p.emote('heart', 114, 110);
  },
  cake(p) {
    p.room({ sky: 'evening', window: 36, hung: [['wall_pennants', 118, 34]] });
    p.rug();
    p.pokemon({ x: 40, y: 112, state: 'happy', facing: FACING.right });
    p.set(['table', 116, 118]);
    p.set(['gateau', 116, 96]);
  },
  portrait(p) {
    p.corridor([]);
    // Le Pokémon pose dans le cadre du mur, et devant.
    p.picture(99, 65);
    p.pokemon({ x: 99, y: 112 });
  },
  // ── Chez papi : le Pokémon de ces photos est Évoli
  cards(p) {
    p.room({ sky: 'day', window: 88, hung: [['picture_sea', 30, 48], ['home_clock', 150, 52]] });
    p.person(ROWS.retired, 48, 102, FACING.right);
    p.person(ROWS.lucette, 130, 102, FACING.left);
    p.set(['cartes', 89, 114]);
    // Lucette triche, et il la fixe.
    p.pokemon({ x: 146, y: 120, facing: 5 });
  },
  trolley(p) {
    p.room({ hung: [['picture_woods', 96, 46], ['sconce_red', 60, 44], ['sconce_red', 132, 44]] });
    p.prop('porte', 26, WALL + 2);
    p.prop('porte', 162, WALL + 2);
    const step = Math.round(p.sway(9) * 14);
    p.set(['chariot', 104 + step, 108]);
    p.pokemon({ x: 52 + step, y: 114, state: 'walk', facing: FACING.right });
  },
  funfair(p) {
    p.room({ sky: 'evening', window: 46, hung: [['home_picture', 112, 48]] });
    p.rug();
    p.person(ROWS.retired, 46, 94, FACING.up);
    p.set(['home_basket', 122, 114]);
    p.pokemon({ x: 122, y: 100, state: 'sleep' });
    p.light('evening');
    p.emote('music', 82, 44, 0);
    p.emote('zzz', 146, 100);
  },
  tulips(p) {
    p.garden('day');
    p.set(['tree', 160, 82], ['bed_tulips', 34, 90], ['bed_tulips', 126, 90]);
    p.person(ROWS.retired, 82, 94, FACING.down);
    // Officiellement, personne n'a rien vu.
    p.set(['trou', 60, 114]);
    p.pokemon({ x: 108, y: 114, facing: FACING.right });
  },
  pancakes(p) {
    p.room({ sky: 'day', window: 36, hung: [['home_clock', 140, 52]] });
    p.prop('confitures', 102, 44);
    p.person(ROWS.retired, 88, 92, FACING.down);
    p.set(['table', 88, 124]);
    p.set(['crepes', 106, 104]);
    p.pokemon({ x: 142, y: 116, facing: 6 });
    p.emote('heart', 160, 112);
  },
  napping(p) {
    p.room({ hung: [['wall_pennants', 72, 36]] });
    p.rug(74);
    p.set(['home_pc', 152, 88], ['home_basket', 74, 112]);
    p.pokemon({ x: 74, y: 98, state: 'sleep' });
    p.person(ROWS.retired, 120, 110, 7);
    p.emote('zzz', 98, 98);
  },
  armchair(p) {
    p.room({ sky: 'evening', window: 132 });
    p.rug();
    p.set(['home_lamp', 24, 86], ['gift_armchair', 74, 108]);
    p.pokemon({ x: 74, y: 86 });
    p.person(ROWS.retired, 116, 110, 7);
    p.light('evening');
    p.glow(24, 30);
    p.emote('heart', 94, 86);
  },
  waiting(p) {
    p.room({ sky: 'evening', window: 76, hung: [['picture_sea', 142, 48]] });
    p.rug(76);
    p.pokemon({ x: 64, y: 98, facing: FACING.up });
    p.person(ROWS.retired, 96, 100, FACING.up);
    p.light('evening');
  },
  leaving(p) {
    p.garden('morning');
    p.set(['tree', 158, 84], ['maison_bleue', 50, 100]);
    p.person(ROWS.packed, 92, 114, FACING.down);
    p.pokemon({ x: 122, y: 116 });
    p.light('morning');
    p.emote('heart', 140, 112);
  },
  /** Papi et Évoli regardent le mur : un ami de plus. */
  wall(p) {
    p.room({});
    p.rug(88);
    p.friends();
    p.person(ROWS.retired, 72, 112, FACING.up);
    p.pokemon({ x: 104, y: 112, facing: FACING.up });
    p.emote('heart', 124, 112);
  },
  /** La vraie photo de la fête est dans la lettre ; sans elle, son mur, où elle a trouvé place. */
  feast(p) {
    SHOTS.wall(p);
  },
  /** Le facteur, devant la boîte réparée, et son Cadoizo. */
  letterbox(p) {
    p.garden('morning');
    p.set(['tree', 20, 86], ['mailbox', 118, 98]);
    p.person(ROWS.postman, 84, 110, FACING.down);
    p.pokemon({ x: 48, y: 114 });
    p.light('morning');
  },
};
