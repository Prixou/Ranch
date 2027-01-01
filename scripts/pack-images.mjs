/**
 * Dernière étape de « npm run build:page » : les images du jeu voyagent en quelques paquets, dans
 * packs/, car l'hébergeur limite le nombre de fichiers (512 pour une page). Le décor en fait un
 * seul, lu au démarrage ; chaque tutoriel a le sien, et les robes chromatiques sont réunies par
 * première lettre : ceux-là ne s'ouvrent qu'au besoin.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join('dist-page', 'assets');

/** Le paquet où ranger une image ; `null` si elle garde son fichier. Le même tri se fait dans src/assets/packs.ts. */
function packOf(file) {
  // L'icône de l'onglet se lit sans le jeu, et les calques de la carte d'Explorer sont de simples images de la page.
  if (file === 'ui/emote_heart.png' || file.startsWith('ui/map_')) return null;
  const tutorial = /^ui\/(tuto_[a-z]+)_/.exec(file);
  if (tutorial) return tutorial[1];
  const chroma = /^animals\/(?!portraits)([a-z])[a-z]*_chroma\./.exec(file);
  if (chroma) return `chroma_${chroma[1]}`;
  return file.endsWith('.png') ? 'decor' : null;
}

const files = readdirSync(root, { recursive: true }).map((file) => file.replaceAll('\\', '/')).sort();
const packs = Map.groupBy(files.filter(packOf), packOf);

mkdirSync('dist-page/packs', { recursive: true });
for (const [name, images] of packs) {
  writeFileSync(join('dist-page/packs', `${name}.json`), JSON.stringify(Object.fromEntries(images.map((file) => [file, readFileSync(join(root, file)).toString('base64')]))));
  for (const file of images) rmSync(join(root, file));
}
const count = readdirSync('dist-page', { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length;
console.log(`${[...packs.values()].flat().length} images réunies en ${packs.size} paquets : ${count} fichiers à servir`);
