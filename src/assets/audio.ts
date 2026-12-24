import { SOUND_IDS, type RanchConfig, type SoundId } from '../core/types';
import { clamp } from '../core/math';
import type { AssetLoader } from './loader';

/** Écart minimal entre deux déclenchements d'un même son, en secondes. */
const MIN_INTERVAL = 0.06;
const SAMPLE_RATE = 44_100;
const AMBIENCE_VOLUME = 0.45;

/**
 * Sons facultatifs. Chargés en arrière-plan sans retarder le jeu ; un fichier absent, illisible
 * ou un navigateur muet n'a aucune conséquence.
 */
export class AudioManager {
  muted = false;
  private context: AudioContext | null = null;
  private buffers = new Map<SoundId, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundId, number>();

  private loop: { id: SoundId; buffer: AudioBuffer; source: AudioBufferSourceNode; gain: GainNode; level: number } | null = null;

  constructor() {
    // Onglet caché : le jeu est en pause, la pluie aussi.
    document.addEventListener('visibilitychange', () => {
      if (!this.context || !this.loop) return;
      (document.hidden ? this.context.suspend() : this.context.resume()).catch(() => {});
    });
  }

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

  /** Son de fond joué en boucle (pluie, vent) ; à appeler à chaque image avec le volume voulu. */
  ambience(id: SoundId | null, volume: number): void {
    const { context } = this;
    const buffer = id === null ? undefined : this.buffers.get(id);
    if (this.loop && this.loop.buffer !== buffer) {
      this.loop.source.stop();
      this.loop.gain.disconnect();
      this.loop = null;
    }
    if (!id || !buffer || context?.state !== 'running') return;
    const level = this.muted ? 0 : clamp(volume, 0, 1) * AMBIENCE_VOLUME;
    if (!this.loop) {
      if (level === 0) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(context.destination);
      source.start();
      this.loop = { id, buffer, source, gain, level: 0 };
    }
    if (Math.abs(level - this.loop.level) < 0.005 && (level > 0 || this.loop.level === 0)) return;
    this.loop.level = level;
    this.loop.gain.gain.setTargetAtTime(level, context.currentTime, 0.2);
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
