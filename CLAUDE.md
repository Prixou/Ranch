# La Clairière

Un jeu en pixel art, pour un usage personnel : une vieille auberge qui devient un centre d'adoption pour les 175 animaux du Bestiaire de la Clairière. Vite, TypeScript, Canvas 2D. Le joueur parle français : on lui répond en français, et tous les textes du jeu sont en français, simples et sans genre imposé.

- **À lire avant de dessiner ou de créer quoi que ce soit : [docs/DA.md](docs/DA.md).** La charte vaut pour chaque demande, même quand elle ne parle que de règles : tout nouvel objet est sculpté en volume dès le premier essai, et ce qui est encore plat autour est refait au passage.
- Le plan du jeu et les décisions prises : [docs/PLAN.md](docs/PLAN.md) ; ce qui est caché, et où : [docs/SECRETS.md](docs/SECRETS.md).
- **Deux versions en ligne** : ce dépôt est la version animaux. La version Pokémon (commit `6691a14`, sa propre page) est terminée : on n'y touche plus. Rien de Pokémon n'entre ici : ni nom, ni image, ni type, ni évolution.

## Règles constantes

- Chaque carte a sa propre structure ; trois niveaux par lieu ; au moins trois jeux propres à chaque lieu.
- Chaque mini-jeu : un but clair, un tutoriel en pages avec une image par page (`scripts/capture-tutorials.mjs`), trois paliers qui changent vraiment la partie, agréable à la souris (curseur visible) comme à un doigt.
- La réputation vient des adoptions ; seuls les clients de l'auberge en donnent aussi un peu (un point pour deux envies comblées). La fête se paie en pièces du jeu, jamais en argent réel.
- Rien n'est offert au joueur : objets, meubles et jeux s'achètent ou se gagnent, et c'est lui qui les pose. Les seules exceptions, qu'il a demandées, sont dans le plan (« Le début de la partie »).
- Une idée mise de côté se garde dans le plan ; on ne supprime pas ce qui n'est que caché.

## Vérifier

`npx tsc --noEmit`, puis regarder le résultat à la vraie taille, sur PC et sur téléphone, y compris un petit (320 × 500) et un couché (740 × 330) : tout doit rester accessible.
