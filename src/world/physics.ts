import type { Point } from '../core/types';
import type { Terrain } from './terrain';

/** Pesanteur, en pixels par seconde carrée. */
export const GRAVITY = 900;
/** Sous cette vitesse verticale, un objet qui touche le sol y reste. */
const REST_SPEED = 45;
/** Part de vitesse horizontale conservée à chaque contact avec le sol. */
const GROUND_GRIP = 0.72;

/** Objet soumis à la pesanteur : (x, y) est le point au sol, z la hauteur au-dessus. */
export interface Body extends Point {
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Lancé vers une cible sûre : survole les obstacles jusqu'à son premier contact avec le sol. */
  soaring: boolean;
}

/** Comportement d'un objet au contact du sol. */
export interface Material {
  /** Part de vitesse verticale rendue par un rebond, de 0 à 1. */
  bounce: number;
  /** Freinage au sol, par seconde. */
  friction: number;
  /** Vitesse horizontale gardée, au plus, en touchant la cible d'un lancer. */
  carry: number;
}

/** Donne à `body` la vitesse qui le fait retomber exactement sur `target` après `seconds`, à la hauteur `floor`. */
export function launchTowards(body: Body, target: Point, seconds: number, floor = 0): void {
  body.vx = (target.x - body.x) / seconds;
  body.vy = (target.y - body.y) / seconds;
  body.vz = GRAVITY * seconds * 0.5 - (body.z - floor) / seconds;
}

export type Contact = 'air' | 'bounce' | 'ground';

/** Avance un objet lancé : chute, rebond amorti, roulement puis arrêt. */
export function stepBody(body: Body, terrain: Terrain, dt: number, { bounce, friction, carry }: Material): Contact {
  slide(body, terrain, dt);
  body.vz -= GRAVITY * dt;
  body.z += body.vz * dt;
  if (body.z > 0) return 'air';

  body.z = 0;
  const impact = -body.vz;
  if (body.soaring) {
    body.soaring = false;
    const landing = terrain.nearestWalkable(body);
    body.x = landing.x;
    body.y = landing.y;
    // Arrivé à destination, il s'y arrête : sans cela, l'élan du lancer l'emporterait bien plus loin.
    const excess = Math.hypot(body.vx, body.vy) / carry;
    if (excess > 1) {
      body.vx /= excess;
      body.vy /= excess;
    }
  }
  if (impact > REST_SPEED) {
    body.vz = impact * bounce;
    body.vx *= GROUND_GRIP;
    body.vy *= GROUND_GRIP;
    return 'bounce';
  }
  body.vz = 0;
  const slowdown = Math.exp(-friction * dt);
  body.vx *= slowdown;
  body.vy *= slowdown;
  if (Math.hypot(body.vx, body.vy) < 5) {
    body.vx = 0;
    body.vy = 0;
  }
  return 'ground';
}

/** Déplacement horizontal ; chaque axe rebondit séparément contre les obstacles. */
function slide(body: Body, terrain: Terrain, dt: number): void {
  const x = body.x + body.vx * dt;
  const y = body.y + body.vy * dt;
  if (body.soaring) {
    body.x = x;
    body.y = y;
    return;
  }
  if (terrain.isWalkable(x, body.y)) body.x = x;
  else body.vx *= -0.7;
  if (terrain.isWalkable(body.x, y)) body.y = y;
  else body.vy *= -0.7;
}
