// Pour les jeux : la danse sur la plage, les anneaux du vol au-dessus des vagues, et le quai du wagonnet.
import { cover, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { tone } from './yard.mjs';
import { BLUE, CREAM, DARK, GOLD, grain, GREEN, IRON, OAK, post, RED, wood } from './gifts.mjs';
import { ball, box, carve, cone, cut, hoop, join, stick, turn } from './solid.mjs';

const CORAL = ramp('#7a1f36 #b83a4a #e8606a #ff8f85 #ffc0ac #ffe9dc');
const LILAC = ramp('#40216e #6c3fb0 #9a68dc #c39af4 #e4cbff #fbf2ff');
const PINK = ramp('#7a1f5a #b83a86 #e868ae #ff9acb #ffc8e2 #fff0f8');
const STAR = ramp('#8a4a12 #c97f1e #f0ae2c #ffd452 #ffee9a #fffbe0');
const VIEW = { plunge: 0.56, punch: 0.5 };
/** Haut, gauche, droite, bas : corail, bleu, or, vert. */
const SIDES = [CORAL, BLUE, STAR, GREEN];

// ── La danse ─────────────────────────────────────────────────────────────────
/** Une flèche posée à plat, tournée vers sa dalle : sa distance au trait, dans le plan (x, z). */
const arrow = (side) => (x, z) => {
  const [u, v] = [[x, z], [-z, x], [z, -x], [-x, -z]][side];
  const head = Math.max(Math.abs(u) * 0.78 + (-v - 8) * 0.62, v + 0.6);
  return Math.min(head, Math.max(Math.abs(u) - 2.7, Math.abs(v - 3.4) - 4.4));
};
/** Une dalle-tambour : une peau colorée tendue sur un cerclage de bois et de cordes ; enfoncée, elle s'éclaire. */
const pads = () => sheet(62, 48, 8, 1, (image, cell) => {
  const [side, isLit] = [cell % 4, cell > 3];
  const [colors, top] = [SIDES[side], isLit ? 5 : 10];
  const mark = arrow(side);
  image.blit(carve(62, 48, [
    { form: cone([0, 2.2, 0], 2.2, 24.4, 24.4), colors: DARK, base: 1.6, paint: (x, y, z) => wood(Math.atan2(z, x) * 14, y, 1) },
    { form: cone([0, top / 2 + 1, 0], top / 2, 23, 23), colors: OAK, base: 1.7, paint: (x, y, z) => { const a = ((Math.atan2(z, x) / TAU + 1) * 22) % 1; return Math.abs(a - 0.5) < 0.12 ? { colors: CREAM, by: -0.2 } : (a < 0.06 ? -0.9 : 0) + grain(x, y, z) * 0.4; } },
    { form: cone([0, top + 1.6, 0], 1.6, 23.6, 22.6), colors: GOLD, base: 1.8, seam: 0.8 },
    { form: cone([0, top + 2.2, 0], 1.8, 20.4, 19.8), colors, base: (isLit ? 2.6 : 1.2) - (side === 3 ? -0.9 : 0), seam: 0.8, paint: (x, y, z) => { const r = Math.hypot(x, z); return mark(x, z) < 0 ? '#fffdf5' : mark(x, z) < 1.3 ? -1 : (r > 17 ? 0.7 : 0) + (isLit ? Math.max(0, 1 - r / 20) * 0.9 : 0) - (x + z) * 0.012; } },
  ], { cx: 31, foot: 31, ...VIEW }));
});
/** Ce qui descend les couloirs : une note de musique par couleur, l'étoile, et le tambour de la ronde. */
const notes = () => sheet(30, 34, 6, 1, (image, cell) => {
  if (cell < 4) {
    const colors = SIDES[cell];
    const shine = (x, y, z, n) => 0.6 + (n[1] > 0.55 && n[0] < 0.2 ? 1 : 0);
    image.blit(carve(30, 34, [
      { form: (x, y, z) => ball([0, 0, 0], 5.8)((x + 4) * 0.84, (y - 6.4) * 1.08, z * 0.9), colors, base: cell === 3 ? 2 : 1.3, paint: shine },
      { form: join(stick([1.6, 7, 0], [1.6, 26, 0], 1.7), stick([1.6, 26, 0], [9, 21.5, 0], 2.6, 1.8), stick([9, 21.5, 0], [9.4, 16, 0], 1.7, 1)), colors, base: cell === 3 ? 2.2 : 1.6, paint: shine, seam: 0.4 },
    ], { cx: 14, foot: 31, ...VIEW }));
  } else if (cell === 4) {
    const star = (x, y, z) => { const a = Math.atan2(x, y - 14); const r = Math.hypot(x, y - 14); const fold = Math.abs(((a / TAU * 5 + 10.5) % 1) - 0.5) * 2; return Math.max((r - (5.6 + (1 - fold) ** 1.25 * 8)) * 0.6, Math.abs(z) - Math.max(0.6, 5 - r * 0.32)); };
    image.blit(carve(30, 34, [{ form: star, colors: STAR, base: 1.9, paint: (x, y) => (Math.hypot(Math.abs(x) - 2.6, y - 14.6) < 1.1 ? '#5a2a18' : 0.4) }], { cx: 15, foot: 28, ...VIEW }));
  } else image.blit(carve(30, 34, [
    { form: cone([0, 8, 0], 7, 9.4, 11), colors: RED, base: 2, paint: (x, y, z) => { const a = ((Math.atan2(z, x) / TAU + 1) * 8 + (y / 14) * ((Math.floor((Math.atan2(z, x) / TAU + 1) * 8) % 2) ? 1 : -1)) % 1; return Math.abs(a - 0.5) < 0.09 ? { colors: CREAM, by: 1.6 } : 0; } },
    { form: join(cone([0, 1.6, 0], 1.4, 10.6, 10.6), cone([0, 14.8, 0], 1.4, 12, 12)), colors: GOLD, base: 2.4, seam: 0.8 },
    { form: cone([0, 16, 0], 0.8, 10.6, 10.4), colors: CREAM, base: 2.4, seam: 0.6 },
  ], { cx: 15, foot: 26, ...VIEW }));
});
/** La piste : un plancher de bord de mer, quatre couloirs peints, une bordure de corde ; il se répète de haut en bas. */
const FLOOR = { width: 236, height: 64 };
const PLANKS = ramp('#5a3426 #8a5636 #b57c4c #d6a068 #ecc48c #fbe3b4');
const TINTS = [BLUE, GREEN, CORAL, STAR];
const floor = () => sheet(FLOOR.width, FLOOR.height, 1, 1, (image) => {
  cover(image, 0, 0, FLOOR.width, FLOOR.height, (x, y) => {
    const side = Math.min(x, FLOOR.width - 1 - x);
    if (side < 1) return '#3a1f28';
    if (side < 6) return tone(PLANKS, [1.2, 3.6, 3, 2.2, 1.2][side - 1] + (y % 32 < 1 ? -1 : 0) + (valueNoise(x, y / 7, 4) - 0.5) * 0.7);
    if (side < 7) return '#4a2a24';
    const [row, within] = [Math.floor(y / 8), y % 8];
    const joint = (x + row * 61) % 118;
    const lane = Math.floor((x - 8) / 55);
    const at = (x - 8) - lane * 55;
    if (within === 7) return PLANKS[1];
    if (joint === 0) return PLANKS[1];
    const knot = (joint === 3 || joint === 115) && within === 3;
    const shade = 2.7 + (within === 0 ? 0.8 : within === 6 ? -0.5 : 0) + (valueNoise(x / 13, row * 7.3 + within / 3, 9) - 0.5) * 1.5 + ((row * 37) % 5) * 0.1 - (side < 11 ? 0.8 : 0) - (knot ? 2 : 0);
    // La peinture des couloirs, usée par les danseurs.
    const isPaint = lane >= 0 && lane < 4 && at > 4 && at < 51;
    if (isPaint && valueNoise(x / 6, y / 2.4, 21) < 0.8) return mix(tone(TINTS[lane], shade * 0.62 + 0.75 + (at < 7 || at > 48 ? 1.2 : 0)), tone(PLANKS, shade), 0.4);
    return tone(PLANKS, shade);
  });
});

// ── Les anneaux du vol ───────────────────────────────────────────────────────
/** Du plus large au plus étroit : la bouée, le collier de coquillages, l'or, l'étoilé, et la porte d'arc-en-ciel. */
const HOOPS = [[24, 4], [19.5, 3.8], [14.6, 3.2], [18, 3.4], [25, 4.2]];
const round = (count, r, make) => join(...Array.from({ length: count }, (_, i) => make(Math.cos((i / count) * TAU) * r, Math.sin((i / count) * TAU) * r, i)));
const hoopParts = (kind) => {
  const [r, thick] = HOOPS[kind];
  const at = [0, 30, 0];
  const turnOf = (x, y) => (Math.atan2(y - 30, x) / TAU + 1) % 1;
  const ring = hoop(at, r, thick);
  if (kind === 0) return [
    { form: ring, colors: CORAL, base: 1.5, paint: (x, y) => ((turnOf(x, y) * 6) % 1 < 0.5 ? { colors: CREAM, by: 1.3 } : 0) },
    { form: round(6, r + thick * 0.8, (x, y) => ball([x, y + 30, 0], 1.7)), colors: GOLD, base: 2.8, seam: 0.8 },
  ];
  if (kind === 1) return [
    { form: ring, colors: BLUE, base: 2, paint: (x, y) => ((turnOf(x, y) * 20) % 1 < 0.2 ? -0.9 : 0.3) },
    { form: round(8, r, (x, y) => ball([x, y + 30, 3.4], 2.3)), colors: CREAM, base: 3.5, seam: 0.8 },
  ];
  if (kind === 2) return [
    { form: ring, colors: GOLD, base: 2.7, paint: (x, y) => ((turnOf(x, y) * 14) % 1 < 0.5 ? 0.5 : 0) },
    { form: round(4, r, (x, y) => ball([x, y + 30, 3], 2.7)), colors: CORAL, base: 1.6, seam: 0.9 },
  ];
  if (kind === 3) return [
    { form: ring, colors: LILAC, base: 1.5, paint: (x, y) => ((turnOf(x, y) * 5) % 1 < 0.5 ? { colors: PINK, by: 0 } : 0) },
    { form: round(5, r, (x, y) => join(ball([x, y + 30, 3.6], 2.6), ball([x + 2.6, y + 30, 3.6], 1.5), ball([x - 2.6, y + 30, 3.6], 1.5), ball([x, y + 32.8, 3.6], 1.5))), colors: STAR, base: 3.4, seam: 0.9 },
  ];
  return [
    { form: ring, colors: CREAM, base: 1.6, paint: (x, y) => ({ colors: [CORAL, STAR, GREEN, BLUE, LILAC, PINK][Math.floor(turnOf(x, y) * 12) % 6], by: [0, 0.2, 0.8, 0.6, 0, 0][Math.floor(turnOf(x, y) * 12) % 6] }) },
    { form: round(12, r + 3.4, (x, y) => ball([x, y + 30, 0], 1.6)), colors: STAR, base: 3.8, seam: 0.8 },
  ];
};
/** On passe entre les deux moitiés : celle du fond, puis celle de devant, sans trait à la coupe. */
const HOOP = 64;
const drawn = [];
const hoops = (isFront) => sheet(HOOP, HOOP, HOOPS.length, 1, (half, kind) => {
  const whole = (drawn[kind] ??= carve(HOOP, HOOP, hoopParts(kind), { cx: 32, foot: 57, ...VIEW }));
  cover(half, 0, isFront ? 32 : 0, HOOP, isFront ? HOOP : 32, (x, y) => (whole.opaque(x, y) ? whole.get(x, y) : null));
});
/** Une perle dans sa bulle : de quoi remplir le trajet entre deux anneaux. */
const pearl = () => carve(16, 16, [{ form: ball([0, 8, 0], 5), colors: ramp('#6a5a9a #a09ad0 #cfd4f2 #ecf2ff #ffffff #ffffff'), base: 1.4, paint: (x, y, z, n) => (n[1] > 0.5 ? 0.9 : n[0] > 0.4 ? { colors: PINK, by: 1.2 } : 0) }], { cx: 8, foot: 14, ...VIEW });

// ── Le wagonnet ──────────────────────────────────────────────────────────────
/** Le quai d'une gare de la mine : un plancher sur ses poteaux, derrière la voie ; il se répète. */
const QUAY = 128;
const quay = () => sheet(QUAY, 190, 1, 1, (image) => {
  image.blit(carve(QUAY, 190, [
    { form: join(...[-96, -32, 32, 96].flatMap((x) => [stick([x, -150, 18], [x, 0, 18], 4), stick([x - 3, -46, 18], [x - 26, -4, 18], 2), stick([x + 3, -46, 18], [x + 26, -4, 18], 2)])), colors: OAK, base: 1.5, paint: post },
    { form: box([0, -60, 18], [200, 2.4, 2.4], 0.6), colors: DARK, base: 1.7, paint: (x, y, z) => wood(x * 0.3, y, z) },
    { form: box([0, -4, 20], [200, 4, 3], 0.8), colors: OAK, base: 2.1, seam: 1.2, paint: (x, y, z) => wood(x * 0.3, y * 1.6, z) + (Math.abs((((x + 192) % 64) - 32)) < 1 ? -1.4 : 0) },
    { form: box([0, 1, 0], [200, 1.6, 24], 0.4), colors: OAK, base: 1.7, seam: 1, paint: (x, y, z) => { const plank = Math.floor((x + 256) / 8); return (((x + 256) % 8) < 0.9 ? -1.5 : 0) + ((plank * 37) % 5) * 0.16 + grain(z * 0.7, plank * 9, y, 3) * 0.7 + (Math.abs(Math.abs(z) - 18) < 0.8 && Math.abs(((x + 256) % 8) - 4.4) < 0.7 ? -1.6 : 0); } },
  ].map((part) => ({ ...part, form: (x, y, z) => part.form(x, y - 160, z), paint: part.paint && ((x, y, z, n) => part.paint(x, y - 160, z, n)) })), { cx: QUAY / 2, foot: 176, reach: 230, plunge: 0.42, punch: 0.5 }));
  // Les poteaux se perdent dans l'ombre, par un tramage.
  const dots = [0.06, 0.56, 0.81, 0.31];
  for (let y = 80; y < 190; y++) for (let x = 0; x < QUAY; x++) if (image.opaque(x, y) && (y - 90) / 90 > dots[(x % 2) + (y % 2) * 2]) image.data[(y * QUAY + x) * 4 + 3] = 0;
});
/** Une roue du wagonnet, six fois dans son tour : des rayons clairs et un rayon rouge, pour la voir rouler. */
const wheel = () => sheet(18, 18, 6, 1, (image, cell) => {
  const angle = -(cell / 6) * (TAU / 1);
  const spoke = (i) => { const a = angle + (i / 5) * TAU; return stick([0, 9, 1], [Math.cos(a) * 5.4, 9 + Math.sin(a) * 5.4, 1], 1.1); };
  image.blit(carve(18, 18, [
    { form: cut(turn(cone([0, 9, 0], 1.4, 5.6, 5.6), Math.PI / 2, [1, 2], [0, 9, 0]), ball([0, 60, 0], 1)), colors: DARK, base: 0.9 },
    { form: hoop([0, 9, 0], 6.2, 1.7), colors: IRON, base: 3 },
    { form: join(...[1, 2, 3, 4].map(spoke)), colors: IRON, base: 3.6, seam: 0.4 },
    { form: spoke(0), colors: RED, base: 3, seam: 0.4 },
    { form: ball([0, 9, 2], 2), colors: GOLD, base: 3.4, seam: 0.6 },
  ], { cx: 9, foot: 15.8, plunge: 0.06, punch: 0.5 }));
});

export const PARTY = { dance_pads: pads, dance_notes: notes, dance_floor: floor, hoops_back: () => hoops(false), hoops_front: () => hoops(true), sea_pearl: pearl, cart_quay: quay, cart_wheel: wheel };
