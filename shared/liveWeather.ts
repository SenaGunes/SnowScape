export const WEATHER_REFRESH_MS = 15 * 60_000;
export const WEATHER_SIMULATION_MAX_AGE = 60 * 60_000;

export interface WeatherPlace {
  latitude: number;
  longitude: number;
  city: string;
  district: string;
  country: string;
  source: 'manual' | 'windows';
}

export interface CurrentWeather {
  temperature: number;
  apparent: number;
  code: number;
  isDay: boolean;
  precipitation: number;
  snowfall: number;
  windSpeed: number;
  windDirection: number;
  fetchedAt: number;
}

export interface WeatherState {
  place: WeatherPlace | null;
  current: CurrentWeather | null;
  status: 'unconfigured' | 'loading' | 'current' | 'stale' | 'unavailable';
}

export const EMPTY_WEATHER: WeatherState = { place: null, current: null, status: 'unconfigured' };

export function sanitizeWeatherPlace(value: unknown): WeatherPlace | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<WeatherPlace>;
  if (typeof raw.latitude !== 'number' || !Number.isFinite(raw.latitude) || Math.abs(raw.latitude) > 90 ||
      typeof raw.longitude !== 'number' || !Number.isFinite(raw.longitude) || Math.abs(raw.longitude) > 180 ||
      typeof raw.city !== 'string' || !raw.city.trim()) return null;
  return {
    latitude: Number(raw.latitude.toFixed(2)), longitude: Number(raw.longitude.toFixed(2)),
    city: raw.city.trim().slice(0, 80),
    district: typeof raw.district === 'string' ? raw.district.trim().slice(0, 80) : '',
    country: typeof raw.country === 'string' ? raw.country.trim().slice(0, 80) : '',
    source: raw.source === 'windows' ? 'windows' : 'manual'
  };
}

export function sanitizeCurrentWeather(value: unknown): CurrentWeather | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<CurrentWeather>;
  const numberIn = (n: unknown, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  if (!numberIn(raw.temperature, -100, 80) || !numberIn(raw.apparent, -130, 100) ||
      !numberIn(raw.code, 0, 99) || !Number.isInteger(raw.code) || typeof raw.isDay !== 'boolean' ||
      !numberIn(raw.precipitation, 0, 500) || !numberIn(raw.snowfall, 0, 500) ||
      !numberIn(raw.windSpeed, 0, 500) || !numberIn(raw.windDirection, 0, 360) ||
      !numberIn(raw.fetchedAt, 1, Date.now() + 60_000)) return null;
  return raw as CurrentWeather;
}

const snowCodes = new Set([71, 73, 75, 77, 85, 86]);

export function weatherPresentation(weather: CurrentWeather | null) {
  const code = weather?.code ?? -1;
  if (snowCodes.has(code)) return { icon: 'snow', label: code === 75 || code === 86 ? 'Yoğun kar' : 'Kar yağışlı' } as const;
  if (code === 45 || code === 48) return { icon: 'fog', label: 'Sisli' } as const;
  if (code >= 51) return { icon: 'rain', label: code >= 95 ? 'Gök gürültülü sağanak' : 'Yağmurlu' } as const;
  if (code === 0 || code === 1) return weather?.isDay
    ? { icon: 'sun', label: 'Güneşli' } as const : { icon: 'night', label: 'Açık gece' } as const;
  if (code === 2 || code === 3) return { icon: 'cloud', label: code === 2 ? 'Parçalı bulutlu' : 'Bulutlu' } as const;
  return { icon: 'unavailable', label: 'Hava durumu verisi yok' } as const;
}

export function liveSnowControls(weather: CurrentWeather) {
  const snowy = weather.snowfall > 0 || snowCodes.has(weather.code);
  const heavy = weather.code === 75 || weather.code === 86 || weather.snowfall >= .65;
  const light = weather.code === 71 || weather.code === 77 || weather.snowfall < .12;
  const density = snowy ? Math.min(100, Math.max(heavy ? 60 : light ? 18 : 34, 18 + weather.snowfall * 78)) : 0;
  const across = -Math.sin(weather.windDirection * Math.PI / 180) * weather.windSpeed * 1.25;
  return { density, wind: Math.max(-50, Math.min(50, across)), mode: heavy ? 'heavy' : weather.windSpeed >= 22 ? 'windy'
    : light ? 'light' : 'flurries' } as const;
}
