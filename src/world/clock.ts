import { lerp } from '../core/math';
import type { DayNightConfig, Tint } from '../core/types';

const AFTERNOON = 14;

/** Horloge du ranch : fait défiler les heures et donne la teinte de l'ambiance. */
export class DayClock {
  constructor(
    private config: DayNightConfig,
    /** Heure décimale, de 0 à 24. */
    public hour: number = config.startHour,
    public day = 1,
  ) {}

  /** Pour revoir une scène, le temps file : la lumière et l'horloge suivent cette heure-là, et rien d'autre ne change. */
  shown: { hour: number; day: number } | null = null;

  configure(config: DayNightConfig): void {
    this.config = config;
  }

  advance(dt: number): void {
    this.hour += (dt * 24) / this.config.dayLengthSeconds;
    while (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
  }

  /** Demi-journée en cours : ce qui se compte « par jour » repart le matin, puis à deux heures de l'après-midi. */
  get halfDay(): number {
    return this.day * 2 + Number(this.hour >= AFTERNOON);
  }

  get isNight(): boolean {
    const { nightFrom, nightTo } = this.config;
    return nightFrom > nightTo ? this.hour >= nightFrom || this.hour < nightTo : this.hour >= nightFrom && this.hour < nightTo;
  }

  /** « 14:20 », arrondi à dix minutes pour un affichage calme. */
  get label(): string {
    const minutes = Math.floor((this.shown ?? this).hour * 6) * 10;
    return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  /** Couleur à multiplier sur l'image (blanc = plein jour), interpolée entre les deux repères voisins. `seasonal` : lumière propre à la saison. */
  tint(seasonal: readonly Tint[] = []): [number, number, number] {
    const tints = seasonal.length > 0 ? seasonal : this.config.tints;
    const last = tints.at(-1);
    if (!last) return [255, 255, 255];
    const { hour } = this.shown ?? this;
    const nextIndex = tints.findIndex((tint) => tint.hour > hour);
    const next = tints[nextIndex === -1 ? 0 : nextIndex] ?? last;
    const previous = tints[nextIndex === -1 ? tints.length - 1 : nextIndex - 1] ?? last;
    // Entre le dernier repère du soir et le premier du matin, on passe par minuit.
    const span = (next.hour - previous.hour + 24) % 24 || 24;
    const t = ((hour - previous.hour + 24) % 24) / span;
    return [0, 1, 2].map((i) => Math.round(lerp(previous.color[i]!, next.color[i]!, t))) as [number, number, number];
  }
}
