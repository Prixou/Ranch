import type { ProceduralMotion } from '../assets/bank';
import type { Actor } from '../world/actor';

export interface Deformation {
  scaleX: number;
  scaleY: number;
  /** Hauteur ajoutée, en pixels du monde. */
  lift: number;
  /** Inclinaison, en radians. */
  lean: number;
}

/** Distance parcourue entre deux pas, relative au gabarit de la créature. */
const STEP_LENGTH = 1.65;

/** Graine stable par individu (entre 0 et 1) pour désynchroniser les respirations et mimiques. */
function actorSeed(uid: string): number {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

/** Courbe de respiration naturelle : inspiration un peu plus vive, expiration douce et posée. */
function breathWave(phase: number): number {
  const s = Math.sin(phase);
  // Accentue légèrement le creux et adoucit la crête pour un souffle organique.
  return s * (1 - 0.18 * s);
}

/** Animation calculée plus vivante et naturelle pour les sprites fixes (Pokémon pixel-art). */
export function proceduralDeformation(motion: ProceduralMotion | null, actor: Actor): Deformation {
  const time = actor.poseTime;
  const seed = actorSeed(actor.uid);
  const phaseOffset = seed * Math.PI * 2;
  // Les grands Pokémon respirent plus lentement que les petits.
  const sizeTempo = Math.min(1.22, Math.max(0.76, 12.5 / Math.max(8, actor.species.hitboxRadius)));

  switch (motion) {
    case 'breathe': {
      // Respiration asymétrique avec léger balancement naturel et petits coups d'œil curieux.
      const pace = (2.1 + seed * 0.55) * sizeTempo;
      const breath = breathWave(time * pace + phaseOffset) * 0.036;
      const sway = Math.sin(time * (pace * 0.5) + phaseOffset * 1.3) * 0.018;

      // Petite mimique curieuse périodique (bascule rapide + léger rebond d'attention).
      const curiosityCycle = (time * 0.28 + seed * 3.7) % 1;
      let tilt = 0;
      let lift = 0;
      if (curiosityCycle > 0.84) {
        const u = (curiosityCycle - 0.84) / 0.16;
        const arc = Math.sin(u * Math.PI);
        tilt = Math.sin(u * Math.PI * 2) * 0.055 * (seed < 0.5 ? 1 : -1);
        lift = arc * 1.6;
      }

      // Conservation approximative du volume (étirement vertical → léger affinement horizontal).
      const scaleY = 1 + breath;
      const scaleX = 1 / Math.sqrt(scaleY);
      return { scaleX, scaleY, lift, lean: sway + tilt };
    }

    case 'bounce': {
      // Marche rythmée : alternance gauche/droite, écrasement à la pose du pied et envol élastique.
      const step = actor.stride / (actor.species.hitboxRadius * STEP_LENGTH);
      const raw = Math.abs(Math.sin(Math.PI * step));
      // Courbe plus rebondissante : quitte vite le sol, redescend souplement.
      const hop = Math.pow(raw, 0.72);
      const strideSwing = Math.sin(Math.PI * step);

      // Contact : léger écrasement amorti quand le pied touche l'herbe.
      const contactSquash = Math.max(0, 1 - raw * 4.5) * 0.095;
      const airStretch = Math.max(0, hop - 0.35) * 0.09;
      const scaleY = 1 + airStretch - contactSquash;
      const scaleX = 1 / Math.sqrt(scaleY);

      // Amplitude de bond proportionnelle au gabarit (plus léger pour les petits, plus posé pour les grands).
      const hopScale = Math.min(0.46, Math.max(0.24, 0.38 * sizeTempo));
      const lift = hop * actor.species.hitboxRadius * hopScale;

      // Dandinage naturel de gauche à droite synchronisé aux pas.
      const lean = strideSwing * 0.075;
      return { scaleX, scaleY, lift, lean };
    }

    case 'doze': {
      // Sommeil paisible : respiration profonde et lente, posture doucement tassée et penchée.
      const sleepPace = (1.15 + seed * 0.3) * sizeTempo;
      const wave = (breathWave(time * sleepPace + phaseOffset) + 1) * 0.5;
      // Pause apaisante en fin d'expiration.
      const deepBreath = Math.pow(wave, 1.35);
      const scaleY = 0.92 + deepBreath * 0.055;
      const scaleX = 1.055 - deepBreath * 0.032;
      const lean = 0.055 + (deepBreath - 0.5) * 0.025;
      return { scaleX, scaleY, lift: 0, lean };
    }

    case 'joy': {
      // Petits sauts de joie naturels avec atterrissage souple et frétillement joyeux.
      const hopSpeed = 7.4 * sizeTempo;
      const raw = Math.abs(Math.sin(time * hopSpeed));
      const hop = Math.pow(raw, 0.68);
      const contact = Math.max(0, 1 - raw * 4) * 0.11;
      const stretch = hop * 0.11;
      const scaleY = 1 + stretch - contact;
      const scaleX = 1 / Math.sqrt(scaleY);
      const lift = hop * Math.max(4.5, actor.species.hitboxRadius * 0.42);
      const lean = Math.sin(time * hopSpeed) * 0.095;
      return { scaleX, scaleY, lift, lean };
    }

    default:
      return { scaleX: 1, scaleY: 1, lift: 0, lean: 0 };
  }
}
