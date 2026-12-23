import { SOUND_IDS, type RanchConfig, type SoundId } from '../core/types';
import { clamp } from '../core/math';
import type { AssetLoader } from './loader';

/** Écart minimal entre deux déclenchements d'un même son, en secondes. */
const MIN_INTERVAL = 0.06;
const SAMPLE_RATE = 44_100;

/**
 * Sons facultatifs. Chargés en arrière-plan sans retarder le jeu ; un fichier absent, illisible
 * ou un navigateur muet n'a aucune conséquence.
 */
export class AudioManager {
  muted = false;
  private context: AudioContext | null = null;
  private buffers = new Map<SoundId, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundId, number>();

  async load(sounds: RanchConfig['sounds'], loader: AssetLoader): Promise<void> {
    const buffers = new Map<SoundId, AudioBuffer>();
    await Promise.all(
      SOUND_IDS.map(async (id) => {
        const path = sounds[id];
        const bytes = path ? await loader.bytes(path) : null;
        const buffer = bytes ? await decode(bytes) : null;
        if (buffer) buffers.set(id, buffer);
      }),
    );
    this.buffers = buffers;
  }

  /** Les navigateurs n'autorisent le son qu'après un premier geste : à appeler sur un clic ou une touche. */
  unlock(): void {
    try {
      this.context ??= new AudioContext();
    } catch {
      return;
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  /** `pitch` décale légèrement la hauteur ; une petite variation aléatoire évite l'effet mécanique. */
  play(id: SoundId, { volume = 1, pitch = 1 } = {}): void {
    const { context } = this;
    const buffer = this.buffers.get(id);
    if (this.muted || !buffer || !context) return;
    const now = context.currentTime;
    // Au tout premier geste, le contexte démarre à peine : le son partira dès qu'il sera prêt.
    if (context.state !== 'running' && now > 0) return;
    if (now - (this.lastPlayed.get(id) ?? -1) < MIN_INTERVAL) return;
    this.lastPlayed.set(id, now);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch * (0.95 + Math.random() * 0.1);
    const gain = context.createGain();
    gain.gain.value = clamp(volume, 0, 1) * 0.7;
    source.connect(gain).connect(context.destination);
    source.start();
  }
}

/** Décodage hors ligne : possible avant le premier geste du joueur, contrairement à la lecture. */
async function decode(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
  try {
    return await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes);
  } catch {
    return null;
  }
}
