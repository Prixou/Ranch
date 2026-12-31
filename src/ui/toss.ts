import { chance } from '../core/math';
import type { Game } from '../game';
import { MIAOUSS } from '../story/cast';
import { coins } from './coins';
import { button, h } from './dom';
import { speciesPortrait } from './images';

/** Dix pièces à gagner ou à perdre, une fois par jour. */
const [STAKE, DAILY, HEADS] = [10, 'toss', 'heads'] as const;
/** Sa pièce a deux têtes de chat : il ne s'en aperçoit qu'au bout d'autant de défaites. */
const CAUGHT = 3;
const COIN = 96;
/** Le vol de la pièce : secondes, tours, et hauteur en pixels. */
const FLIGHT = { seconds: 1.5, turns: 5, height: 84 } as const;
type Side = 'face' | 'pile';
/** Les deux faces sur la planche, et la tranche entre les deux. */
const FRAMES = { face: 0, edge: 1, pile: 2 } as const;

/** Pile ou face avec Miaouss. */
export function openToss(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { carnet, centre, sprites, content } = game;
  const def = content.items.decorations.get('toss_coin');
  const species = content.species.get(MIAOUSS);
  const isTrick = !carnet.has('meowth.coin');
  const canvas = h('canvas', { class: 'toss__coin', width: 32, height: 32, attrs: { 'aria-hidden': 'true' } });
  const paint = (frame: number): void => {
    const context = canvas.getContext('2d');
    if (!context || !def) return;
    const sheet = sprites.item(def);
    const area = sheet.frameRect(frame, 'down');
    Object.assign(canvas, { width: area.width, height: area.height });
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(sheet.image, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  };
  canvas.style.width = canvas.style.height = `${COIN}px`;
  const body = h('div', { class: 'fair__body toss' });
  const dialog = h('dialog', { class: 'dialog fair counter', attrs: { 'aria-label': 'Pile ou face' } }, body);
  let isFlying = false;

  const show = (message: string, ...actions: HTMLElement[]): void => {
    body.replaceChildren(
      h('div', { class: 'play__head' }, species && speciesPortrait(game, species, false, 72), h('div', {}, h('h2', {}, 'Pile ou face'), h('p', { class: 'fair__purse' }, 'En poche : ', coins(game, centre.money)))),
      h('div', { class: 'toss__sky' }, canvas),
      h('p', { class: 'toss__said', attrs: { role: 'status' } }, message),
      h('div', { class: 'dialog__actions' }, ...actions),
    );
  };
  const close = (label: string): HTMLButtonElement => button(label, () => dialog.close());

  const play = (choice: Side): void => {
    if (isFlying) return;
    isFlying = true;
    carnet.tick(DAILY);
    // Tant qu'il joue avec sa drôle de pièce, elle tombe toujours du côté de la tête.
    const side: Side = isTrick || chance(0.5) ? 'face' : 'pile';
    const isWon = side === choice;
    if (isWon) centre.earn(STAKE);
    else centre.spend(Math.min(STAKE, centre.money));
    game.save();
    game.audio.play('pickup', { pitch: 1.6 });
    show('La pièce tourne…');
    const start = performance.now();
    const turn = (now: number): void => {
      if (!dialog.open) return;
      const t = Math.min(1, (now - start) / 1000 / FLIGHT.seconds);
      const phase = Math.floor(t * FLIGHT.turns * 4) % 4;
      // Sa pièce à lui n'a pas de pile : qui regarde bien le voit.
      const back = isTrick ? FRAMES.face : FRAMES.pile;
      paint(t >= 1 ? FRAMES[side] : [FRAMES.face, FRAMES.edge, back, FRAMES.edge][phase]!);
      canvas.style.transform = `translateY(${-FLIGHT.height * 4 * t * (1 - t)}px)`;
      if (t < 1) return void requestAnimationFrame(turn);
      isFlying = false;
      game.audio.play(isWon ? 'evolve' : 'drop', { pitch: isWon ? 1.4 : 0.8 });
      const heads = isTrick && isWon ? carnet.tick(HEADS) : 0;
      const isCaught = heads >= CAUGHT;
      show(
        `${side === 'face' ? 'Face' : 'Pile'} ! ${isCaught ? 'Encore. Miaouss regarde sa pièce, puis nous, puis sa pièce.' : isWon ? 'Miaouss vous tend dix pièces, une par une.' : 'Miaouss range vos dix pièces, très content de lui.'}`,
        close('À demain'),
      );
      if (isCaught) carnet.find('meowth.coin');
    };
    requestAnimationFrame(turn);
  };

  paint(FRAMES.face);
  if (carnet.isDone(DAILY)) show('Miaouss a déjà rangé sa pièce. Une partie par jour, pas plus.', close('Fermer'));
  else if (centre.money < STAKE) show(`Il faut ${STAKE} pièces pour jouer. Miaouss a vérifié.`, close('Fermer'));
  else show('Dix pièces à gagner, dix pièces à perdre. Une partie par jour.', close('Plus tard'), button('Pile', () => play('pile')), button('Face', () => play('face'), 'button button--primary'));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
