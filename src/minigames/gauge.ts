import type { Stage } from './stage';

/** Un tube de verre dans une monture de bois, qui se remplit : la jauge de tous les jeux. */
export function drawTube(stage: Stage, x: number, y: number, width: number, share: number, [body, light, shine]: readonly [string, string, string]): void {
  stage.fill('rgb(29 20 51 / 27%)', { x: x - 3, y: y + 1, width: width + 13, height: 14 });
  for (const [color, grow, tall] of [['#3a1f28', 7, 16], ['#8a4f2a', 6, 14], ['#c98a48', 6, 5], ['#f0c07a', 6, 1]] as const) stage.fill(color, { x: x - grow, y: y - (tall === 16 ? 5 : 4), width: width + grow * 2, height: tall });
  stage.fill('#241a33', { x: x - 1, y: y - 1, width: width + 2, height: 8 });
  stage.fill('#4d3f5c', { x, y, width, height: 6 });
  const fill = Math.round(width * Math.min(1, Math.max(0, share)));
  stage.fill(body, { x, y, width: fill, height: 6 });
  stage.fill(light, { x, y, width: fill, height: 3 });
  stage.fill(shine, { x, y: y + 1, width: Math.max(0, fill - 2), height: 1 });
  stage.fill('rgb(255 255 255 / 26%)', { x, y, width, height: 1 });
}
