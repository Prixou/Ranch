/**
 * Dernière étape de « npm run build:page » : les centaines de petites images du jeu voyagent
 * dans un seul fichier, packs/decor.json, car l'hébergeur limite le nombre de fichiers.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** L'icône de l'onglet se lit sans le jeu : elle garde son fichier. */
const TAB_ICON = 'ui/emote_heart.png';
/** Les calques de la carte d'Explorer sont de simples images de la page. */
const isLoose = (file) => file === TAB_ICON || file.startsWith('ui/map_');
const root = join('dist-page', 'assets');
const files = readdirSync(root, { recursive: true }).map((file) => file.replaceAll('\\', '/')).filter((file) => file.endsWith('.png') && !isLoose(file)).sort();

mkdirSync('dist-page/packs', { recursive: true });
writeFileSync('dist-page/packs/decor.json', JSON.stringify(Object.fromEntries(files.map((file) => [file, readFileSync(join(root, file)).toString('base64')]))));
for (const file of files) rmSync(join(root, file));
console.log(`${files.length} images réunies dans packs/decor.json`);
