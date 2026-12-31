import type { HomeId } from '../core/types';

/** Comment on parle de chaque lieu où vivent des animaux : son nom seul, puis au milieu d'une phrase. */
export const HOME_INFO: Record<HomeId, { name: string; from: string; at: string }> = {
  forest: { name: 'Forêt', from: 'de la forêt', at: 'dans la forêt' },
  beach: { name: 'Plage', from: 'de la plage', at: 'à la plage' },
  mountain: { name: 'Montagne', from: 'de la montagne', at: 'à la montagne' },
  cave: { name: 'Grotte', from: 'de la grotte', at: 'dans la grotte' },
  snow: { name: 'Neige', from: 'de la neige', at: 'dans la neige' },
  volcano: { name: 'Volcan', from: 'du volcan', at: 'sur le volcan' },
};

export const isHome = (value: string): value is HomeId => value in HOME_INFO;
