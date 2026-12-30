import { MEDALS } from '../../core/types';
import type { Point } from '../../core/types';
import { CONFETTI } from '../alps';
import { tierOf, type MinigameSetup, type Outcome, type Player } from '../minigame';
import type { Stage } from '../stage';

/** Le temps de voir qui l'emporte, avant de quitter la partie. */
export const PARTY = 2.6;

/** Le champion que l'on défie. */
export const rivalOf = ({ rival, wild }: MinigameSetup): Player => rival ?? wild;

/** Une victoire vaut la médaille du palier ; une défaite, rien. */
export function verdict(setup: MinigameSetup, hasWon: boolean, detail: string): Outcome {
  const { name } = rivalOf(setup).species;
  return { medal: hasWon ? MEDALS[tierOf(setup.difficulty)] : null, summary: hasWon ? `${name} s’incline : ${detail}` : `${name} garde son titre : ${detail}` };
}

/** Le mot de la fin, en grand, dès que tout est joué. */
export const farewellOf = (setup: MinigameSetup, hasWon: boolean): string => (hasWon ? 'Victoire !' : `${rivalOf(setup).species.name} gagne !`);

export function drawVerdict(stage: Stage, words: string, hasWon: boolean, age: number, y: number): void {
  const size = Math.min(44, (stage.width - 24) / (words.length * 0.5));
  stage.text(words, stage.width / 2, y, { size: size * (1 + Math.max(0, 0.16 - age) * 4), color: hasWon ? '#ffe873' : '#fffdf5' });
}

/** Une manche gagnée est une étoile pleine. */
export function drawStars(stage: Stage, won: number, needed: number, { x, y }: Point, side: -1 | 1): void {
  for (let i = 0; i < needed; i++) {
    const [left, isWon] = [Math.round(x + side * i * 15), i < won];
    for (const [color, dx, dy] of [['#2a1b3d', 0, 1], ['#2a1b3d', 1, 0], ['#2a1b3d', -1, 0], ['#2a1b3d', 0, -1], [isWon ? '#ffd35c' : '#6d5f86', 0, 0]] as const) {
      stage.fill(color, { x: left + dx - 1, y: y + dy - 5, width: 3, height: 10 });
      stage.fill(color, { x: left + dx - 5, y: y + dy - 2, width: 11, height: 3 });
      stage.fill(color, { x: left + dx - 3, y: y + dy - 1, width: 7, height: 4 });
    }
    if (isWon) stage.fill('#fff3b8', { x: left - 1, y: y - 4, width: 1, height: 5 });
  }
}

export { CONFETTI };
