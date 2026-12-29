import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { damp, lerp, randomBetween, weighted } from '../core/math';
import type { Climate, ParticleDef, RanchConfig, SeasonDef, SkyRecord, SoundId, SpeciesDef, WeatherDef } from '../core/types';
import type { World } from './world';

/** Temps que met une averse à s'installer ou à se dissiper, en secondes. */
const FADE = 6;
/** Au-delà de cette force, le temps se fait sentir : on s'abrite, les baies poussent. */
const FELT = 0.4;
/** Le premier changement arrive plus tôt, pour découvrir la mécanique. */
const FIRST_SPELL = [50, 90] as const;
const BOLT_EVERY = [9, 20] as const;
/** Le tonnerre suit l'éclair. */
const THUNDER_DELAY = [0.5, 1.6] as const;
const FLASH_FADE = 1.6;
/** Attrait du temps, puis de la saison, pour les espèces qui les aiment. */
const FAVORITE_WEATHER = 5;
const FAVORITE_SEASON = 2;

/** Particules à dessiner, et avec quelle force (de 0 à 1). */
export interface SkyLayer {
  particles: ParticleDef;
  strength: number;
}

/** Le ciel du ranch : la saison, qui suit les jours, et le temps, qui change toutes les quelques minutes. */
export class Sky {
  /** Réglage du joueur : désactivé, il fait toujours beau et le ranch garde son aspect de base. */
  enabled = true;
  /** Au ranch, il fait toujours beau : le temps continue de tourner derrière, pour les promenades. */
  isCalm = false;
  /** Force du temps qu'il fait, de 0 à 1. */
  strength = 1;
  /** Lueur du dernier éclair, de 1 à 0. */
  flash = 0;
  /** Temps déjà rencontrés dans cette partie. */
  private readonly known = new Set<string>();
  /** Ciel propre au lieu ; celui du ranch continue de tourner derrière. */
  private climate: Climate | null = null;
  private seasonId = '';
  /** Jour où la saison a commencé. */
  private since = 1;
  private weatherId = '';
  private upcoming: WeatherDef | null = null;
  private remaining = randomBetween(...FIRST_SPELL);
  private boltIn = randomBetween(...BOLT_EVERY);
  private thunderIn = Infinity;
  private driftLevel = 0;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    private config: Pick<RanchConfig, 'seasons' | 'weather'>,
  ) {}

  configure(config: Pick<RanchConfig, 'seasons' | 'weather'>, climate: Climate | null = null): void {
    this.config = config;
    this.climate = climate;
  }

  restore(saved: SkyRecord | null, day: number): void {
    this.seasonId = saved?.season ?? '';
    this.since = Math.min(day, saved?.since ?? day);
    this.weatherId = saved?.weather ?? '';
    this.remaining = saved?.remaining ?? randomBetween(...FIRST_SPELL);
    this.upcoming = null;
    this.strength = 1;
    this.flash = 0;
    this.thunderIn = Infinity;
    this.driftLevel = 0;
    this.known.clear();
    for (const id of saved?.known ?? []) this.known.add(id);
  }

  /** Le temps qu'il fait tient encore au moins autant de secondes. */
  hold(seconds: number): void {
    if (!this.upcoming) this.remaining = Math.max(this.remaining, seconds);
  }

  snapshot(): SkyRecord {
    return { season: this.seasonId, since: this.since, weather: this.upcoming?.id ?? this.weatherId, remaining: Math.max(1, Math.round(this.remaining)), known: [...this.known] };
  }

  /** Saison du lieu ; `null` : il garde ses images de base. */
  get season(): SeasonDef | null {
    const { climate } = this;
    if (!climate) return this.calendar;
    return this.config.seasons.list.find(({ id }) => id === climate.season) ?? null;
  }

  /** Saison du ranch, celle qui suit les jours ; `null` : sans saisons. */
  private get calendar(): SeasonDef | null {
    const { enabled, list } = this.config.seasons;
    return this.enabled && enabled ? (list.find(({ id }) => id === this.seasonId) ?? list[0] ?? null) : null;
  }

  /** Temps du lieu : ni pluie ni soleil sous la roche, et l'averse tombe en neige là où l'hiver ne finit pas. */
  get weather(): WeatherDef | null {
    const { climate, forecast } = this;
    if (this.isCalm) return forecast && (this.config.weather.list[0] ?? null);
    if (!climate || !forecast) return forecast;
    if (!climate.hasWeather) return null;
    const odds = this.season?.weather;
    return !odds || (odds[forecast.id] ?? 0) > 0 ? forecast : (this.config.weather.list.find(({ isCold }) => isCold) ?? forecast);
  }

  /** Temps du ranch. */
  private get forecast(): WeatherDef | null {
    const { enabled, list } = this.config.weather;
    return this.enabled && enabled ? (list.find(({ id }) => id === this.weatherId) ?? list[0] ?? null) : null;
  }

  /** Les nappes de la brume, pour les coins où elle ne se lève jamais. */
  get mist(): ParticleDef | null {
    return this.config.weather.list.find(({ id }) => id === 'fog')?.particles ?? null;
  }

  /** Numéro du jour dans la saison, à partir de 1. */
  get dayOfSeason(): number {
    return Math.max(1, this.world.clock.day - this.since + 1);
  }

  get isWet(): boolean {
    return this.isFelt && this.weather!.isWet;
  }

  get isCold(): boolean {
    return this.isFelt && this.weather!.isCold;
  }

  /** Vitesse à laquelle poussent les baies. */
  get growth(): number {
    return this.isFelt ? this.weather!.growth : 1;
  }

  /** Lumière du lieu, quand elle ne suit pas l'heure. */
  get still(): [number, number, number] | null {
    return this.climate?.tint ?? null;
  }

  /** Teinte du ciel, à multiplier avec celle de l'heure. */
  get tint(): [number, number, number] {
    const { weather, strength } = this;
    return weather ? (weather.tint.map((channel) => lerp(255, channel, strength)) as [number, number, number]) : [255, 255, 255];
  }

  get sound(): { id: SoundId | null; volume: number } {
    return { id: this.weather?.sound ?? null, volume: this.strength };
  }

  get layers(): SkyLayer[] {
    const { season, weather, strength, driftLevel } = this;
    const layers: SkyLayer[] = [];
    if (this.climate?.drift) layers.push({ particles: this.climate.drift, strength: 1 });
    if (season?.drift && driftLevel > 0.01) layers.push({ particles: season.drift, strength: driftLevel });
    const falling = weather?.isWindy ? (season?.gust ?? weather.particles) : weather?.particles;
    if (falling && strength > 0) layers.push({ particles: falling, strength });
    return layers;
  }

  /** Vrai si cette espèce est dans son élément par le temps qu'il fait. */
  suits(species: SpeciesDef): boolean {
    return this.isFelt && species.types.some((type) => this.weather!.types.includes(type));
  }

  /** Combien le temps et la saison donnent envie à cette espèce de passer au ranch. */
  appeal(species: SpeciesDef): number {
    const isInSeason = species.types.some((type) => this.season?.types.includes(type));
    return (this.suits(species) ? FAVORITE_WEATHER : 1) * (isInSeason ? FAVORITE_SEASON : 1);
  }

  /** Temps et saisons que cette espèce préfère. */
  favoritesOf(species: SpeciesDef): { weathers: WeatherDef[]; seasons: SeasonDef[] } {
    const { seasons, weather } = this.config;
    const isLiked = ({ types }: { types: string[] }): boolean => types.some((type) => species.types.includes(type));
    if (!this.enabled) return { weathers: [], seasons: [] };
    return { weathers: weather.enabled ? weather.list.filter(isLiked) : [], seasons: seasons.enabled ? seasons.list.filter(isLiked) : [] };
  }

  update(dt: number): void {
    this.followSeason();
    this.followWeather(dt);
    const { season } = this;
    const isTime = season?.drift && !this.isWet && (season.drift.when === 'any' || (season.drift.when === 'night') === this.world.isNightTime);
    this.driftLevel = damp(this.driftLevel, isTime ? 1 : 0, 0.5, dt);
  }

  /** Passe à la saison ou au temps suivant de la liste : réservé au bac à sable. */
  skipSeason(): void {
    const next = after(this.config.seasons.list, this.calendar);
    if (next) this.beginSeason(next);
  }

  skipWeather(): void {
    const next = after(this.config.weather.list, this.upcoming ?? this.forecast);
    if (next) this.announce(next);
  }

  private get isFelt(): boolean {
    return this.weather !== null && this.strength > FELT;
  }

  private followSeason(): void {
    const season = this.calendar;
    if (!season) {
      // En pause, la saison ne vieillit pas.
      this.since = Math.max(this.since, this.world.clock.day - this.config.seasons.days + 1);
      return;
    }
    this.seasonId = season.id;
    if (this.dayOfSeason <= this.config.seasons.days) return;
    const next = after(this.config.seasons.list, season);
    if (next) this.beginSeason(next);
  }

  private beginSeason(season: SeasonDef): void {
    this.seasonId = season.id;
    this.since = this.world.clock.day;
    this.driftLevel = 0;
    this.events.emit('seasonChanged', { season });
  }

  private followWeather(dt: number): void {
    const weather = this.forecast;
    this.flash = Math.max(0, this.flash - dt * FLASH_FADE);
    if (!weather) return;
    this.weatherId = weather.id;
    if (this.upcoming) {
      this.strength -= dt / FADE;
      if (this.strength > 0) return;
      this.weatherId = this.upcoming.id;
      this.upcoming = null;
      this.strength = 0;
      if (!this.isCalm) this.events.emit('weatherChanged', { weather: this.forecast! });
      return;
    }
    this.strength = Math.min(1, this.strength + dt / FADE);
    if (weather.hasLightning && this.weather === weather) this.storm(dt);
    this.remaining -= dt;
    if (this.remaining > 0) return;
    const odds = this.calendar?.weather;
    const next = weighted(this.config.weather.list.filter(({ id }) => id !== weather.id), ({ id }) => (odds ? (odds[id] ?? 0) : 1));
    if (next) this.announce(next);
    else this.remaining = randomBetween(...this.config.weather.everySeconds);
  }

  private announce(weather: WeatherDef): void {
    this.remaining = randomBetween(...this.config.weather.everySeconds);
    this.upcoming = weather;
    if (this.isCalm) return;
    const isFirst = !this.known.has(weather.id);
    this.known.add(weather.id);
    this.events.emit('weatherComing', { weather, isFirst });
  }

  private storm(dt: number): void {
    this.boltIn -= dt;
    if (this.boltIn <= 0 && this.strength === 1) {
      this.boltIn = randomBetween(...BOLT_EVERY);
      this.thunderIn = randomBetween(...THUNDER_DELAY);
      this.flash = 1;
    }
    this.thunderIn -= dt;
    if (this.thunderIn > 0) return;
    this.thunderIn = Infinity;
    this.world.thunder();
  }
}

/** Élément suivant d'une liste qui tourne en rond ; `undefined` s'il n'y en a pas d'autre. */
function after<Item extends { id: string }>(list: readonly Item[], current: Item | null): Item | undefined {
  const index = list.findIndex(({ id }) => id === current?.id);
  return list.length > 1 ? list[(index + 1) % list.length] : undefined;
}
