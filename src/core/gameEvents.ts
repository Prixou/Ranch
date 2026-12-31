import type { Local } from '../secrets/locals';
import type { Actor } from '../world/actor';
import type { Guest } from '../world/guests';
import type { Egg, Parcel } from '../world/things';
import type { DecorDef, MinigameId, Point, Rect, SeasonDef, SoundId, SpeciesDef, WeatherDef } from './types';

export type ToastTone = 'info' | 'warning' | 'rare';

/** Événements diffusés entre la simulation, l'interface et la sauvegarde. */
export interface GameEvents {
  sound: { id: SoundId; pitch: number; volume: number };
  /** Une créature a été ajoutée, déplacée, renommée ou relâchée. */
  rosterChanged: undefined;
  /** La confiance d'un visiteur a changé. */
  friendshipChanged: { uid: string; before: number };
  /** Le bonheur d'une créature a changé. */
  happinessChanged: { uid: string; before: number };
  /** Argent, réputation, demandes, album ou lettres. */
  centreChanged: undefined;
  /** Festidollars, tickets, succès ou objets de la fête. */
  fairChanged: undefined;
  /** L'ordinateur de la maison vient d'être touché. */
  computerOpened: undefined;
  /** La boîte aux lettres du portail aussi. */
  mailboxOpened: undefined;
  /** L'auberge aussi, quand un chantier n'attend plus que l'accord du joueur. */
  worksOpened: undefined;
  /** L'étal du marchand, au hameau ; Pépite et sa pièce, juste à côté. */
  stallOpened: undefined;
  tossOpened: undefined;
  /** Quelqu'un qui vit ici a besoin d'un coup de main ; `mate` : son animal, qui jouera avec nous. */
  errandOffered: { local: Local; mate: Actor };
  /** On vient de remarquer un détail : il s'écrit dans le carnet. */
  noted: { id: string };
  /** Quelqu'un nous apprend quelque chose, sans que ce soit un secret ; `by` : sa page du carnet. */
  told: { by: string; text: string };
  /** Une famille entre au ranch chercher son animal. */
  familyComes: undefined;
  /** Le jour du départ, son animal s'est caché : elle l'attend là. */
  companionHides: { name: string; at: Point };
  /** Une famille se présente au tableau. */
  familyArrived: { family: string };
  /** Des images que l'on attendait viennent d'arriver. */
  spritesReady: undefined;
  /** Une adoption vient de faire parler du centre. */
  renownEarned: { points: number; donation: number };
  /** Un ami de papi et sa famille prennent la pose ; `area` : le cadre de la photo. */
  friendPosed: { name: string; area: Rect };
  /** On part explorer, ou l'on rentre au ranch. */
  sceneChanged: undefined;
  /** Le joueur s'approche d'un animal sauvage, dans un biome. */
  wildApproached: { uid: string };
  /** On se rend à une attraction avec un ami du ranch. */
  attractionChosen: { game: MinigameId; friendUid: string };
  creatureEvolved: { uid: string; from: SpeciesDef };
  /** Des baies sont mûres et le joueur n'en a encore jamais cueilli. */
  harvestReady: undefined;
  berriesHarvested: { count: number; isFirst: boolean };
  berriesChanged: undefined;
  /** Une créature vient de poser un paquet. */
  giftBrought: { parcel: Parcel };
  giftOpened: { parcel: Parcel; souvenir: DecorDef | undefined; berries: number; isNew: boolean };
  /** Une créature va essayer une décoration tout juste posée. */
  decorTried: { uid: string; def: DecorDef };
  seasonChanged: { season: SeasonDef };
  /** Le temps va changer ; `isFirst` : jamais vu dans cette partie. */
  weatherComing: { weather: WeatherDef; isFirst: boolean };
  /** Il a changé. */
  weatherChanged: { weather: WeatherDef };
  eggFound: { id: string };
  /** L'œuf vient de disparaître : à la partie d'accueillir le nouveau-né. */
  eggHatched: { egg: Egg };
  /** Un visiteur sauvage entre dans l'enclos. */
  visitorArrived: { uid: string; byWater: boolean; isReturning: boolean };
  /** Sa jauge de confiance vient de se remplir : on peut l'accueillir. */
  visitorTrusts: { uid: string };
  visitorLeft: { uid: string };
  /** Un animal en pension arrive ou repart, a une envie, ou vient d'être comblé. */
  guestChanged: { guest: Guest };
  /** Des pièces gagnées au ranch, à cet endroit, et parfois un peu de réputation. */
  coinsEarned: { amount: number; from: Point; praise?: number };
  selectionChanged: { uid: string | null };
  toolChanged: undefined;
  settingsChanged: undefined;
  /** Les registres et les images viennent d'être relus. */
  contentReloaded: undefined;
  /** L'inspecteur a modifié une espèce en direct. */
  speciesEdited: { speciesId: string };
  /** La densité de l'écran a changé : zoom du navigateur, ou fenêtre déplacée sur un autre écran. */
  densityChanged: undefined;
  /** L'enregistrement automatique s'est arrêté, ou refonctionne. */
  savingChanged: undefined;
  toast: { message: string; tone: ToastTone };
}
