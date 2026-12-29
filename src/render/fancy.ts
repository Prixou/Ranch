import type { SpriteBank } from '../assets/bank';
import type { ImageSource } from '../assets/pixels';
import type { SpriteSheet } from '../assets/sheet';
import type { Fancy, Point, Rect } from '../core/types';
import type { World } from '../world/world';
import type { Camera } from './camera';
import { HEAD } from './walkers';

/** La bulle d'ui/wish.png : sa pointe, au-dessus d'une tête, et la place qu'une image y trouve. */
const TIP = { x: 20.5, y: 42 } as const;
const ROOM = { x: 7, y: 2, width: 33, height: 25 } as const;
/** Pour deux ou trois images, celle d'ui/wish_wide.png est plus large d'autant ; et l'écart entre elles. */
const WIDER = 30;
const GAP = 3;
/** Un petit dessin y paraît un peu plus grand que nature, jamais davantage. */
const CLOSER = 1.5;
/** Secondes qu'elle met à gonfler. */
const POP = 0.25;

interface Picture {
  image: ImageSource;
  source: Rect;
}

/** Ce dont a envie un Pokémon en pension ou quelqu'un de passage, et ce que voudrait voir la photographe, en images au-dessus de leur tête. */
export function drawFancies(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, world: World, isCalm: boolean): void {
  const { brief } = world;
  for (const { fancy, actor, since } of world.guests.all) if (fancy && actor) drawBubble(context, camera, bank, world, [fancy], { x: actor.x, y: actor.y - actor.z - world.headHeight(actor) - 1 }, since, isCalm);
  for (const { x, y, wants } of world.partings.people) if (wants) drawBubble(context, camera, bank, world, wants.picture, { x, y: y - HEAD }, wants.since, isCalm);
  if (brief) drawBubble(context, camera, bank, world, brief.picture, { x: brief.author.x, y: brief.author.y - HEAD }, brief.since, isCalm);
}

function drawBubble(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, world: World, fancies: readonly Fancy[], head: Point, since: number, isCalm: boolean): void {
  const pictures = fancies.map((fancy) => pictureOf(world, bank, fancy)).filter((picture) => picture !== null);
  const isWide = fancies.length > 1;
  const bubble = bank.icon(isWide ? 'wish_wide' : 'wish');
  if (!bubble || pictures.length === 0) return;
  const { zoom } = camera;
  const wider = isWide ? WIDER : 0;
  const share = (ROOM.width + wider - GAP * (pictures.length - 1)) / pictures.length;
  const age = Math.min(1, (world.time - since) / POP);
  // Elle dépasse un rien sa taille, puis s'y pose.
  const growth = isCalm || age >= 1 ? 1 : 1 + Math.sin(age * Math.PI) * 0.12 - (1 - age) ** 2 * 0.7;
  const sway = isCalm ? 0 : Math.round(Math.sin(world.time * 2.4) * 1.4);
  const tip = camera.toScreen(head);
  context.save();
  context.translate(Math.round(tip.x), Math.round(tip.y) + sway);
  context.scale(growth, growth);
  context.translate(Math.round((-TIP.x - wider / 2) * zoom), Math.round(-TIP.y * zoom));
  context.drawImage(bubble.bitmap, 0, 0, bubble.width * zoom, bubble.height * zoom);
  context.imageSmoothingQuality = 'high';
  for (const [i, { image, source }] of pictures.entries()) {
    const fit = Math.min((share * zoom) / source.width, (ROOM.height * zoom) / source.height);
    // Agrandi, un dessin garde ses pixels nets ; réduit, il se fond.
    const scale = fit < 1 ? fit : Math.floor(Math.min(fit, zoom * CLOSER));
    const [width, height] = [Math.round(source.width * scale), Math.round(source.height * scale)];
    const middle = ROOM.x + share / 2 + i * (share + GAP);
    context.imageSmoothingEnabled = scale < 1;
    context.drawImage(image, source.x, source.y, source.width, source.height, Math.round(middle * zoom - width / 2), Math.round((ROOM.y + ROOM.height / 2) * zoom - height / 2), width, height);
  }
  context.restore();
}

function pictureOf(world: World, bank: SpriteBank, fancy: Fancy): Picture | null {
  if (fancy.kind === 'pet') {
    const hand = bank.icon('hand');
    return hand && { image: hand.bitmap, source: { x: 0, y: 0, width: hand.width, height: hand.height } };
  }
  if (fancy.kind === 'friend') {
    const friend = world.findActor(fancy.uid);
    return friend ? front(bank.animation(friend.species, 'idle', friend.record.variant).sheet) : null;
  }
  const def = fancy.kind === 'ball' ? world.ballDef : world.decorDef(fancy.item);
  return def ? front(bank.item(def)) : null;
}

/** Le dessin vu de face, sans le vide autour. */
function front(sheet: SpriteSheet): Picture {
  const frame = sheet.frameRect(0, 'down');
  const { x, y, width, height } = sheet.visibleArea;
  return { image: sheet.image, source: { x: frame.x + x, y: frame.y + y, width, height } };
}
