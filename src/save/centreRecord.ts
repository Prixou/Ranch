import { createUid } from '../core/math';
import { askHappiness, targetFor } from '../centre/families';
import { nextLetterOn } from '../centre/letters';
import { levelOf } from '../centre/reputation';
import { CAPSULES, KNOWN, MEDALS, MINIGAMES, TEMPERAMENTS, WEALTHS, WISHES, CHARACTERS, type CapsuleKind, type CentreRecord, type CreatureRecord, type DecorRecord, type FairRecord, type HomeRecord, type Household, type LetterGift, type Medal, type MinigameId, type PageRecord, type PusherRecord } from '../core/types';
import { isObject, type JsonObject } from '../data/reader';

const MAX_AMOUNT = 1e9;
const MAX_DATE = 8.64e15;
/** Au-delà, ce n'est pas un jour du ranch : une lettre d'avant les journées, promise à une date réelle. */
const MAX_DAY = 1e6;

/** Aucune famille ne demande moins : en dessous, c'est une demande d'avant les exigences, relue à 1 par erreur. */
const LOWEST_TARGET = 40;

const oneOf = <Option extends string>(options: readonly Option[], value: unknown): Option => options.find((option) => option === value) ?? options[0]!;
const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value.slice(0, 600) : fallback);
const whole = (value: unknown, fallback = 0, max = MAX_AMOUNT): number => (typeof value === 'number' && Number.isFinite(value) ? Math.floor(Math.min(max, Math.max(0, value))) : fallback);
const amounts = (value: unknown): Record<string, number> => Object.fromEntries(Object.entries(isObject(value) ? value : {}).map(([key, count]) => [key, whole(count)]));
const scores = (value: unknown): Partial<Record<MinigameId, number>> => Object.fromEntries(MINIGAMES.flatMap((game) => (isObject(value) && typeof value[game] === 'number' ? [[game, whole(value[game])]] : [])));
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : []);
const objects = (value: unknown): JsonObject[] => (Array.isArray(value) ? value.filter(isObject) : []);

/** Relit le centre d'une sauvegarde, au jour du ranch `today` ; `null` pour une partie d'avant son ouverture. */
export function readCentre(value: unknown, today: number, readRecord: (entry: JsonObject) => CreatureRecord | null): CentreRecord | null {
  if (!isObject(value)) return null;
  const medals: Partial<Record<MinigameId, Medal>> = {};
  if (isObject(value.medals)) for (const game of MINIGAMES) if (MEDALS.includes(value.medals[game] as Medal)) medals[game] = value.medals[game] as Medal;
  return {
    money: whole(value.money),
    hasHouse: value.hasHouse === true,
    hasPrism: value.hasPrism === true,
    reputation: whole(value.reputation),
    requests: objects(value.requests).flatMap((entry) => {
      const wish = isObject(entry.wish) ? entry.wish : {};
      if (typeof wish.value !== 'string' || typeof entry.family !== 'string') return [];
      const wealth = oneOf(WEALTHS, entry.wealth);
      const target = whole(entry.target, 0, 100);
      const highest = targetFor(wealth, levelOf(whole(value.reputation)));
      return [
        {
          id: text(entry.id) || createUid('f'),
          family: text(entry.family),
          look: whole(entry.look),
          wealth,
          ...readWho(entry.who),
          wish: { kind: WISHES.find((kind) => kind === wish.kind) ?? 'trait', value: wish.value },
          // L'ancienne jauge de confiance est devenue le bonheur.
          target: target < LOWEST_TARGET ? highest : Math.min(target, highest),
          temperament: oneOf(TEMPERAMENTS, entry.temperament),
          message: askHappiness(text(entry.message)),
        },
      ];
    }),
    album: objects(value.album).flatMap((entry) => {
      if (typeof entry.uid !== 'string' || typeof entry.speciesId !== 'string') return [];
      return [
        {
          uid: entry.uid,
          speciesId: entry.speciesId,
          nickname: text(entry.nickname, 'Animal'),
          variant: entry.variant === true,
          character: oneOf(CHARACTERS, entry.character),
          family: text(entry.family, '?'),
          look: whole(entry.look),
          wealth: oneOf(WEALTHS, entry.wealth),
          ...readWho(entry.who),
          ...(typeof entry.partner === 'string' && { partner: entry.partner }),
          stars: whole(entry.stars, 1, 3),
          maxStars: entry.maxStars === 2 ? 2 : 3,
          donation: whole(entry.donation),
          confidedAt: whole(entry.confidedAt, Date.now(), MAX_DATE),
          ...(typeof entry.confidedOn === 'number' && { confidedOn: whole(entry.confidedOn, 1, MAX_DAY) }),
          ...(typeof entry.cameBackOn === 'number' && { cameBackOn: whole(entry.cameBackOn, 1, MAX_DAY) }),
          letters: whole(entry.letters, 0, 100),
          nextLetterAt: typeof entry.nextLetterAt !== 'number' ? null : entry.nextLetterAt > MAX_DAY ? nextLetterOn(whole(entry.letters, 0, 100), today) : whole(entry.nextLetterAt),
        },
      ];
    }),
    nextFamilyAt: typeof value.nextFamilyAt === 'number' ? whole(value.nextFamilyAt, 0, MAX_DATE) : null,
    keepsakes: texts(value.keepsakes),
    letters: objects(value.letters).flatMap((entry) =>
      typeof entry.uid === 'string' ? [{ id: text(entry.id) || createUid('l'), uid: entry.uid, text: text(entry.text), season: text(entry.season) || null, sentAt: whole(entry.sentAt, Date.now(), MAX_DATE), ...(typeof entry.day === 'number' && { day: whole(entry.day, 1, MAX_DAY) }), isRead: entry.isRead === true, gift: readGift(entry.gift), ...(typeof entry.page === 'number' && { page: whole(entry.page) }) }] : [],
    ),
    pages: objects(value.pages).map(readPage).filter((page) => page !== null),
    proof: readPage(value.proof),
    medals,
    records: scores(value.records),
    hardRecords: scores(value.hardRecords),
    fair: readFair(value.fair),
    home: readHome(value.home),
    biomes: Object.fromEntries(
      Object.entries(isObject(value.biomes) ? value.biomes : {}).flatMap(([id, group]) => {
        if (!isObject(group)) return [];
        const wild = objects(group.wild).flatMap((entry) => {
          const creature = isObject(entry.creature) ? readRecord(entry.creature) : null;
          const game = MINIGAMES.find((id) => id === entry.game);
          return creature ? [{ creature, ...(game && { game }), wins: whole(entry.wins, 0, 10), leavesAt: whole(entry.leavesAt, 0, MAX_DATE), ...(typeof entry.mate === 'string' && { mate: entry.mate }) }] : [];
        });
        return [[id, { wild, metAt: whole(group.metAt, 0, MAX_DATE), level: whole(group.level, 1, 10) }]];
      }),
    ),
  };
}

/** Quelqu'un que l'on connaît, et non une famille de passage. */
function readWho(value: unknown): Pick<Household, 'who'> {
  const who = KNOWN.find((one) => one === value);
  return who ? { who } : {};
}

function readGift(value: unknown): LetterGift | null {
  if (!isObject(value)) return null;
  if (value.kind === 'decor' && typeof value.item === 'string') return { kind: 'decor', item: value.item };
  return value.kind === 'coins' ? { kind: 'coins', amount: whole(value.amount) } : null;
}

function readPage(value: unknown): PageRecord | null {
  if (!isObject(value) || typeof value.photo !== 'string' || !value.photo.startsWith('data:image/')) return null;
  const { photo, focus: seen } = value;
  const focus = isObject(seen) ? seen : {};
  return {
    issue: whole(value.issue, 1),
    day: whole(value.day, 1, MAX_DAY),
    season: text(value.season) || null,
    photo,
    focus: { x: whole(focus.x), y: whole(focus.y), width: whole(focus.width), height: whole(focus.height) },
    isOurs: value.isOurs === true,
    headline: text(value.headline),
    story: text(value.story),
    briefs: texts(value.briefs),
    ...(typeof value.lead === 'string' ? { lead: value.lead } : {}),
  };
}

function readFair(value: unknown): FairRecord | null {
  if (!isObject(value)) return null;
  return { money: whole(value.money), plays: whole(value.plays), tokens: amounts(value.tokens), marks: amounts(value.marks), claimed: texts(value.claimed), owned: texts(value.owned), pusher: readPusher(value.pusher) };
}

/** Une machine abîmée se remplit à neuf, sans perdre ce qu'on y avait gagné. */
function readPusher(value: unknown): PusherRecord | null {
  if (!isObject(value)) return null;
  const pieces = Array.isArray(value.pieces) && value.pieces.length % 4 === 0 && value.pieces.length <= 4000 && value.pieces.every((one) => Number.isInteger(one) && Math.abs(one as number) < 1e4) ? (value.pieces as number[]) : [];
  const medals = Array.isArray(value.medals) ? value.medals.filter((one): one is number => Number.isInteger(one) && (one as number) >= 0 && (one as number) < 8) : [];
  return { pieces, cup: whole(value.cup, 0, 1e6), pot: typeof value.pot === 'number' && value.pot > 0 ? Math.min(999, value.pot) : 0, charge: whole(value.charge, 0, 99), medals: [...new Set(medals)], won: texts(value.won).filter((kind): kind is CapsuleKind => (CAPSULES as readonly string[]).includes(kind)), purse: whole(value.purse, 0, 1e6), poured: whole(value.poured) };
}

function readHome(value: unknown): HomeRecord | null {
  if (!isObject(value)) return null;
  const rooms = objects(value.rooms).map((room) => ({ id: text(room.id), x: whole(room.x), y: whole(room.y), width: whole(room.width), height: whole(room.height) }));
  return { level: whole(value.level, 1, 10) || 1, wall: text(value.wall) || null, floor: text(value.floor) || null, ...(rooms.length > 0 && { rooms }), decor: readDecor(value.decor) };
}

/** Décorations posées par le joueur, au ranch ou dans la maison. */
export function readDecor(value: unknown): DecorRecord[] {
  return objects(value).flatMap(({ item, x, y, turn }) => (typeof item === 'string' && Number.isFinite(x) && Number.isFinite(y) ? [{ item, x: x as number, y: y as number, ...(whole(turn, 0, 3) > 0 && { turn: whole(turn, 0, 3) }) }] : []));
}
