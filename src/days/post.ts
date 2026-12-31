import type { Reply } from '../centre/letters';
import type { ConfidedRecord } from '../core/types';
import type { Game } from '../game';
import { ACES } from '../secrets/folk';
import { familyRows } from '../world/partings';

/** Ce que l'on a posté : une carte par jour, à une famille, au facteur, ou à papi (src/ui/centre/cards.ts). Le tout se compte dans le carnet. */
export const CARD = 'card:';
export const [POSTMAN_CARD, SALT_CARD] = [`${CARD}postman`, `${CARD}papi`];
/** Les réponses arrivées, et les as de Lucette. */
export const REPLIED: Readonly<Record<Reply, string>> = { thanks: 'reply:postman', salt: 'reply:papi', aces: 'reply:lucette' };
/** Le matin où il a trouvé notre lettre. */
const POSTMAN_READ = 'read:postman';
/** Une carte qui n'a pas trouvé son jour s'oublie au bout de tant de jours. */
const WAIT = 5;

/** Elle peut repasser avec son Pokémon : il marche, et personne de la famille n'attend déjà au tableau. */
export function canReturn({ centre, content, world }: Game, { speciesId, partner, confidedOn = 0, ...family }: ConfidedRecord): boolean {
  const busy = new Set(centre.requests.flatMap(familyRows));
  return !partner && world.clock.day > confidedOn && (content.species.get(speciesId)?.speed ?? 0) > 0 && !familyRows(family).some((row) => busy.has(row));
}

/** Celle à qui l'on a écrit hier, ou un peu avant, et qui n'est pas encore repassée. */
export function invited(game: Game): ConfidedRecord | undefined {
  const { carnet, centre, world } = game;
  return centre.album.find((entry) => {
    const since = carnet.sinceLast(CARD + entry.uid);
    return since >= 1 && since <= WAIT && (entry.cameBackOn ?? -1) < world.clock.day - since + 1 && canReturn(game, entry);
  });
}

/** C'est arrivé il y a au moins tant de jours, et la suite n'est pas encore venue. */
const isDue = ({ carnet }: Game, before: string, next: string, days = 1): boolean => carnet.count(before) > 0 && carnet.sinceLast(before) >= days && carnet.count(next) === 0;

/** Ce matin, il y a une lettre pour lui dans la boîte. */
export const hasLetterForPostman = (game: Game): boolean => isDue(game, POSTMAN_CARD, POSTMAN_READ);
export const postmanReads = ({ carnet }: Game): number => carnet.tick(POSTMAN_READ);

/** Celui qui nous répond ce matin : le facteur au lendemain de sa lettre, papi le temps que le sel fasse le voyage, et Lucette une fois ses quatre as retrouvés. */
export function replyDue(game: Game): Reply | null {
  const { carnet } = game;
  if (isDue(game, POSTMAN_READ, REPLIED.thanks)) return 'thanks';
  if (isDue(game, SALT_CARD, REPLIED.salt, 2)) return 'salt';
  const aces = Object.keys(ACES).map((ace) => carnet.since(`lucette.${ace}`));
  return Math.min(...aces) >= 1 && aces.every((days) => Number.isFinite(days)) && carnet.count(REPLIED.aces) === 0 ? 'aces' : null;
}
