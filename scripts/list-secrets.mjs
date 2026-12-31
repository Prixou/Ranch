// Écrit docs/SECRETS.md : tout ce que l'on peut remarquer, avec l'endroit où regarder. À relancer quand on ajoute un secret.
//   node scripts/list-secrets.mjs
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { FOLK } = await server.ssrLoadModule('/src/secrets/folk.ts');
const { NOOKS } = await server.ssrLoadModule('/src/secrets/nooks.ts');
await server.close();

const bonusOf = ({ coins, bills, joy }) => [coins && `${coins} pièces`, bills && `${bills} festidollars`, joy && 'tout le ranch est plus heureux'].filter(Boolean).join(', ') || '—';
const cell = (text) => text.replaceAll('|', '\\|');
const table = (notes) => ['| Ce que l’on remarque | Où et quand | Bonus |', '| --- | --- | --- |', ...notes.map((note) => `| ${cell(note.text)} | ${cell(note.clue)} | ${bonusOf(note)} |`)];
const all = [...FOLK, ...NOOKS].flatMap(({ notes }) => notes);
const total = (key) => all.reduce((sum, note) => sum + (note[key] ?? 0), 0);

const lines = [
  '# Tous les secrets',
  '',
  '> **Attention, tout est dévoilé ici.** Cette page est écrite par `node scripts/list-secrets.mjs` ; les textes se changent dans `src/secrets/folk.ts` et `src/secrets/nooks.ts`.',
  '',
  `${all.length} remarques en tout : ${FOLK.flatMap(({ notes }) => notes).length} chez les gens, ${NOOKS.flatMap(({ notes }) => notes).length} petits secrets. Ensemble, ${total('coins')} pièces et ${total('bills')} festidollars.`,
  '',
  '## Les gens d’ici',
  '',
  'Les histoires se suivent dans l’ordre. Le prénom ne s’apprend qu’à la fin.',
  ...FOLK.flatMap(({ title, name, use, notes }) => ['', `### ${title}${name ? ` (${name})` : ''}`, '', ...(use ? [`À quoi cela sert : ${use}`, ''] : []), ...table(notes)]),
  '',
  '## Les petits secrets',
  ...NOOKS.flatMap(({ title, notes }) => ['', `### ${title}`, '', ...table(notes)]),
  '',
];
await writeFile(new URL('../docs/SECRETS.md', import.meta.url), lines.join('\n'));
console.log(`docs/SECRETS.md : ${all.length} remarques`);
