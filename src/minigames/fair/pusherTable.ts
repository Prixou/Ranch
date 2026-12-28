import { chance, clamp, lerp, pick, randomBetween } from '../../core/math';
import { BARS, DEPTH, FIN, GUTTER, HALF, NARROW } from './pusherArt';

/** Pièce d'argent, pièce d'or, gemme, étoile, capsule, médaille, ticket d'or. */
export const [PLAIN, GOLDEN, GEM, STAR, POD, MEDAL, TICKET] = [0, 1, 2, 3, 4, 5, 6];
const RADIUS = [4.5, 4.5, 6.5, 11, 12, 9, 12];
/** Au-delà de cet écart de profondeur, deux pièces ne se touchent jamais. */
const SMALL = 13;
const [PASSES, CALM] = [6, 3];
/** Bombé du plateau : c'est lui qui règle combien de pièces tombent devant, 20 à 25 pour 100 jouées. */
const SLOPE = 0.019;
/** De combien deux pièces peuvent se rapprocher en une image. */
const MARGIN = 3;
/** Une pièce trop serrée grimpe sur ses voisines ; trois étages au plus. */
const SQUEEZE = 3.2;
const TOP_LEVEL = 2;
/** Vitesse à laquelle une pièce qui ne repose que sur une autre finit par glisser. */
const SLIP = 16;

/** À chaque poussée, les étages du dessus glissent sur ceux du dessous : cette part de la course, par étage. */
const GLIDE = 0.04;

/** Places de travail : plus de pièces que la machine n'en contiendra jamais. */
const ROOM = 1000;
const [X, Z, R] = [new Float64Array(ROOM), new Float64Array(ROOM), new Float64Array(ROOM)];
const [PLACE, TIGHT] = [new Int32Array(ROOM), new Int32Array(ROOM)];
const [LEFT, RIGHT] = [new Int32Array(ROOM * 12), new Int32Array(ROOM * 12)];
/** Allers-retours pour tasser une machine neuve, et images de chacun. */
const [SHAKES, TURN] = [2, 138];

export interface Piece {
  kind: number;
  /** Couleur de la gemme, sorte de capsule, numéro de médaille ; l'inclinaison d'une pièce. */
  sort: number;
  x: number;
  z: number;
  /** Étage : 0 sur la tablette, plus haut sur les autres. */
  level: number;
  /** Posée sur le poussoir. */
  isUp: boolean;
  /** Secondes avant de toucher le poussoir. */
  drop: number;
  /** Hauteur dessinée, qui rejoint son étage en douceur. */
  lift: number;
  /** Trajet de la dernière image : ce qui est posé dessus suit. */
  dx: number;
  dz: number;
  fromX: number;
  fromZ: number;
}

export const radiusOf = ({ kind }: Piece): number => RADIUS[kind]!;
const isBig = ({ kind }: Piece): boolean => kind > GEM;

export const newPiece = (kind: number, sort: number, x: number, z: number, isUp = false, drop = 0): Piece => ({ kind, sort, x, z, level: 0, isUp, drop, lift: 0, dx: 0, dz: 0, fromX: x, fromZ: z });

/** Un passage : chaque couple qui se touche s'écarte ; `tight` retient les pièces vraiment trop serrées. Seule et sans objet : c'est la boucle la plus chaude du jeu. */
function spread(pairs: number, x: Float64Array, z: Float64Array, r: Float64Array, place: Int32Array, left: Int32Array, right: Int32Array, tight: Int32Array | null): void {
  for (let k = 0; k < pairs; k++) {
    const a = left[k]!;
    const b = right[k]!;
    const reach = r[a]! + r[b]! - 0.6;
    const dx = x[b]! - x[a]!;
    const dz = z[b]! - z[a]!;
    const square = dx * dx + dz * dz;
    if (square >= reach * reach || square === 0) continue;
    const gap = Math.sqrt(square);
    const isHeavy = place[a]! % 10 === 9;
    const isMet = place[b]! % 10 === 9;
    if (tight !== null && reach - gap > SQUEEZE) tight[isHeavy ? b : a] = 1;
    const push = (reach - gap) / gap;
    // Un gros lot est lourd : il cède moins.
    const share = isHeavy === isMet ? 0.5 : isHeavy ? 0.36 : 0.64;
    x[a] = x[a]! - dx * push * share;
    z[a] = z[a]! - dz * push * share;
    x[b] = x[b]! + dx * push * (1 - share);
    z[b] = z[b]! + dz * push * (1 - share);
  }
}

/** Tout ce qui repose dans la machine, et la façon dont cela se pousse, s'empile et tombe. */
export class PusherTable {
  pieces: Piece[] = [];

  /** Une machine neuve : un tapis de pièces, quelques étages, des lots semés partout. */
  fill(plate: number, turn: (at: number) => number): void {
    const spot = (from: number, to: number): [number, number] => { const z = randomBetween(from, to); return [randomBetween(-1, 1) * (this.limit(z, true) - 8), z]; };
    const lots: [number, number, number, number][] = [[POD, 1, 126, 138], [POD, 0, 100, 150], [POD, 0, 96, 140], [STAR, 0, 96, 140], [STAR, 0, 120, 150], [MEDAL, Math.floor(Math.random() * 8), 110, 150], [MEDAL, Math.floor(Math.random() * 8), 96, 140]];
    for (const [kind, sort, from, to] of lots) this.pieces.push(newPiece(kind, sort, ...spot(from, to)));
    for (let i = 0; i < 5; i++) this.pieces.push(newPiece(GEM, i % 3, ...spot(plate + 8, 160)));
    for (let i = 0; i < 360; i++) this.pieces.push(newPiece(i % 16 === 0 ? GOLDEN : PLAIN, i % 3, ...spot(plate + 6, 166)));
    for (let i = 0; i < 90; i++) this.pieces.push(newPiece(PLAIN, i % 3, randomBetween(-90, 90), randomBetween(6, 34), true));
    for (let i = 0; i < 90; i++) this.settle(plate, true, true);
    // Puis le dessus du tas, jeté par poignées.
    for (let i = 0; i < 180; i++) {
      const one = newPiece(i % 16 === 0 ? GOLDEN : PLAIN, i % 3, ...spot(plate + 8, 158));
      one.level = 1 + (chance(0.2) ? 1 : 0);
      this.pieces.push(one);
    }
    for (let i = 0; i < 50; i++) this.settle(plate, true, true);
    // Quelques allers-retours sans témoin : ce qui ne tenait pas est déjà tombé.
    let before = turn(0);
    for (let i = 1; i <= SHAKES * TURN; i++) {
      const now = turn((i / TURN) % 1);
      this.step(1 / 60, now, now - before, true);
      this.spill();
      before = now;
    }
    // Une machine neuve montre toujours ses lots : ceux qui viennent de tomber reviennent au milieu du tas.
    const isThere = (kind: number, sort: number): boolean => this.pieces.some((one) => one.kind === kind && (kind === MEDAL || one.sort === sort));
    for (const [kind, sort] of [[POD, 1], [POD, 0], [STAR, 0], [MEDAL, Math.floor(Math.random() * 8)]] as const) if (!isThere(kind, sort)) this.place(kind, sort, randomBetween(-40, 40), randomBetween(plate + 16, 112));
    for (let i = 0; i < 20; i++) this.settle(plate, true, true);
    for (const one of this.pieces) one.lift = one.level;
  }

  /** Pose un lot au milieu du tas, à la place des pièces qui s'y trouvent : coincé entre elles, il serait éjecté d'un coup. */
  place(kind: number, sort: number, x: number, z: number): void {
    const lot = newPiece(kind, sort, x, z);
    this.pieces = this.pieces.filter((one) => one.isUp || isBig(one) || Math.hypot(one.x - x, one.z - z) > radiusOf(one) + radiusOf(lot) - 2);
    this.pieces.push(lot);
  }

  count(kind: number): number {
    return this.pieces.filter((one) => one.kind === kind).length;
  }

  /** Demi-largeur libre à cette profondeur ; infinie devant les trous des côtés. */
  private limit(z: number, isWalled: boolean): number {
    if (z < BARS) return HALF;
    if (z < GUTTER) return lerp(HALF, NARROW, (z - BARS) / (GUTTER - BARS));
    return isWalled ? NARROW : Infinity;
  }

  /** L'étage où une pièce qui arrive trouve de la place. */
  land(one: Piece): void {
    if (isBig(one)) return;
    for (one.level = 0; one.level < TOP_LEVEL; one.level++) {
      const isFree = !this.pieces.some((other) => other !== one && other.drop <= 0 && other.isUp === one.isUp && other.level === one.level && radiusOf(one) + radiusOf(other) - Math.hypot(other.x - one.x, other.z - one.z) > SQUEEZE);
      if (isFree) return;
    }
  }

  /** Une image : le poussoir a avancé de `shift`, et tout ce qu'il touche suit. */
  step(dt: number, plate: number, shift: number, isWalled: boolean): void {
    const { pieces } = this;
    for (const one of pieces) {
      one.fromX = one.x;
      one.fromZ = one.z;
      if (one.isUp && one.drop <= 0) one.z += shift;
    }
    this.carry(dt);
    if (shift > 0) for (const one of pieces) if (one.level > 0 && !one.isUp && one.drop <= 0) one.z += shift * GLIDE * one.level;
    // Quand le poussoir recule, presque rien ne bouge : moins de passages suffisent.
    this.settle(plate, isWalled, false, shift > 0 ? PASSES : CALM);
    // Le plateau est bombé : en avançant, les pièces glissent vers les côtés ; les gros lots, trop lourds, vont tout droit.
    if (!isWalled) for (const one of pieces) if (!one.isUp && one.drop <= 0 && one.z > one.fromZ && !isBig(one)) one.x += one.x * SLOPE * (one.z - one.fromZ);
    for (const one of pieces) {
      one.dx = one.x - one.fromX;
      one.dz = one.z - one.fromZ;
      one.lift += clamp(one.level - one.lift, -dt * 14, dt * 14);
    }
  }

  /** Ce qui repose sur d'autres pièces voyage avec elles ; sans appui, il descend d'un étage. */
  private carry(dt: number): void {
    const { pieces } = this;
    pieces.sort((a, b) => a.z - b.z);
    const big = pieces.filter((one) => isBig(one) && one.drop <= 0);
    for (let i = 0; i < pieces.length; i++) {
      const one = pieces[i]!;
      if (one.level === 0 || one.drop > 0) continue;
      let count = 0;
      let dx = 0;
      let dz = 0;
      let awayX = 0;
      let awayZ = 0;
      const rest = (other: Piece): void => {
        const x = one.x - other.x;
        const z = one.z - other.z;
        const reach = (radiusOf(one) + radiusOf(other)) * 0.86;
        if (other.isUp !== one.isUp || x * x + z * z > reach * reach) return;
        const gap = Math.sqrt(x * x + z * z) || 1;
        count++;
        dx += other.dx;
        dz += other.dz;
        awayX += x / gap;
        awayZ += z / gap;
      };
      const isUnder = (other: Piece): boolean => other.level === one.level - 1 && other.drop <= 0 && !isBig(other);
      for (let j = i - 1; j >= 0 && one.z - pieces[j]!.z < SMALL; j--) if (isUnder(pieces[j]!)) rest(pieces[j]!);
      for (let j = i + 1; j < pieces.length && pieces[j]!.z - one.z < SMALL; j++) if (isUnder(pieces[j]!)) rest(pieces[j]!);
      for (const other of big) rest(other);
      if (count === 0) {
        one.level--;
        continue;
      }
      if (!one.isUp) {
        one.x += dx / count;
        one.z += dz / count;
      }
      if (count > 1) continue;
      one.x += awayX * SLIP * dt;
      one.z += awayZ * SLIP * dt;
    }
  }

  /** Les pièces d'un même étage se repoussent, sans élan : seul le poussoir les fait avancer. */
  private settle(plate: number, isWalled: boolean, isSetup: boolean, passes = PASSES): void {
    // Rangées du fond vers le bord : chacune ne regarde que ses proches. Les places passent par des tableaux de nombres, bien plus rapides.
    const pieces = this.pieces.sort((a, b) => a.z - b.z).filter(({ drop }) => drop <= 0);
    const count = Math.min(pieces.length, ROOM);
    for (let i = 0; i < count; i++) {
      const one = pieces[i]!;
      X[i] = one.x;
      Z[i] = one.z;
      R[i] = RADIUS[one.kind]!;
      // Sur le poussoir ou non, puis l'étage ; un gros lot les occupe tous.
      PLACE[i] = (one.isUp ? 10 : 0) + (isBig(one) ? 9 : one.level);
    }
    const pairs = this.pairUp(count);
    TIGHT.fill(0);
    for (let pass = 0; pass < passes; pass++) {
      spread(pairs, X, Z, R, PLACE, LEFT, RIGHT, pass === passes - 1 ? TIGHT : null);
      for (let i = 0; i < count; i++) {
        const r = R[i]!;
        const isUp = PLACE[i]! >= 10;
        Z[i] = Math.max(Z[i]!, isUp ? r : plate + r);
        if (isSetup) Z[i] = Math.min(Z[i]!, DEPTH - 3);
        const z = Z[i]!;
        const side = (isUp ? HALF : this.limit(z, isWalled || isSetup)) - r;
        if (X[i]! > side) X[i] = side;
        else if (X[i]! < -side) X[i] = -side;
        if (isUp || z < FIN.from) continue;
        const at = X[i]! < 0 ? -FIN.x : FIN.x;
        const gap = X[i]! - at;
        const room = r + FIN.thick - (PLACE[i]! % 10 === 9 ? 4 : 1);
        if (Math.abs(gap) < room) X[i] = at + (gap < 0 ? -room : room);
      }
    }
    for (let i = 0; i < count; i++) {
      const one = pieces[i]!;
      one.x = X[i]!;
      one.z = Z[i]!;
      // Trop serrée, elle finit par grimper.
      if (TIGHT[i] && !isBig(one) && one.level < TOP_LEVEL && chance(0.25)) one.level++;
      if (!one.isUp || one.z <= plate) continue;
      one.isUp = false;
      one.z = plate + R[i]! * 0.7;
      this.land(one);
    }
  }

  /** Les couples assez proches pour se toucher, relevés une fois pour tous les passages ; renvoie leur nombre. */
  private pairUp(count: number): number {
    let pairs = 0;
    const add = (i: number, j: number): void => {
      if (pairs === LEFT.length) return;
      LEFT[pairs] = i;
      RIGHT[pairs++] = j;
    };
    for (let i = 0; i < count; i++) {
      const x = X[i]!;
      const z = Z[i]!;
      const place = PLACE[i]!;
      const near = R[i]! + MARGIN;
      const isHeavy = place % 10 === 9;
      // Les gros lots, peu nombreux, regardent partout ; les pièces, seulement leurs voisines du même étage.
      for (let j = isHeavy ? 0 : i + 1; j < count && (isHeavy || Z[j]! - z < SMALL + MARGIN); j++) {
        const reach = near + R[j]!;
        const other = PLACE[j]!;
        if (Math.abs(Z[j]! - z) > reach || Math.abs(X[j]! - x) > reach) continue;
        if (isHeavy ? i === j || other >= 10 !== place >= 10 || (other === place && j < i) : other !== place) continue;
        add(i, j);
      }
    }
    return pairs;
  }

  /** Ce qui vient de tomber, retiré de la machine ; `isWon` : devant. */
  spill(): { piece: Piece; isWon: boolean }[] {
    const fallen: { piece: Piece; isWon: boolean }[] = [];
    this.pieces = this.pieces.filter((piece) => {
      if (piece.drop > 0 || piece.isUp) return true;
      const isLost = piece.z > GUTTER && Math.abs(piece.x) > NARROW + 1;
      const isWon = !isLost && piece.z > DEPTH + 1;
      if (isWon || isLost) fallen.push({ piece, isWon });
      return !isWon && !isLost;
    });
    return fallen;
  }

  snapshot(): number[] {
    return this.pieces.flatMap(({ kind, sort, x, z, level, isUp }) => [kind * 10 + sort, Math.round(x * 10), Math.round(z * 10), level + (isUp ? 4 : 0)]);
  }

  restore(pieces: readonly number[]): void {
    this.pieces = [];
    for (let i = 0; i + 3 < pieces.length; i += 4) {
      const [code, x, z, place] = pieces.slice(i, i + 4) as [number, number, number, number];
      const kind = Math.floor(code / 10);
      if (kind < 0 || kind >= RADIUS.length) continue;
      const one = newPiece(kind, code % 10, x / 10, z / 10, place >= 4);
      one.level = one.lift = clamp(place % 4, 0, TOP_LEVEL);
      this.pieces.push(one);
    }
  }
}

/** Le lot qui manque le plus dans la machine. */
export const TARGETS: readonly (readonly [number, number])[] = [[GOLDEN, 9], [GEM, 4], [STAR, 2], [POD, 4], [MEDAL, 1]];
export function mostMissing(table: PusherTable): number {
  const wants = TARGETS.map(([kind, goal]) => [kind, 1 - table.count(kind) / goal] as const).filter(([, lack]) => lack > 0);
  return wants.length > 0 ? pick(wants.flatMap(([kind, lack]) => Array<number>(Math.ceil(lack * 4)).fill(kind)))! : GOLDEN;
}
