import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  EMPTY_WEATHER, WEATHER_REFRESH_MS, sanitizeWeatherPlace, sanitizeCurrentWeather,
  type WeatherPlace, type WeatherState
} from '../shared/liveWeather';

const forecast = 'https://api.open-meteo.com/v1/forecast';
const geocoding = 'https://geocoding-api.open-meteo.com/v1/search';
const variables = 'temperature_2m,apparent_temperature,weather_code,is_day,precipitation,snowfall,wind_speed_10m,wind_direction_10m';
const retryDelay = 60_000;
type FetchWeather = (input: string, init: RequestInit) => Promise<Response>;
type PlaceRow = Omit<WeatherPlace, 'source'> & { name: string };

function fold(name: string): string {
  return name.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ı', 'i').trim();
}

export class WeatherService {
  private state: WeatherState = EMPTY_WEATHER;
  private visible = false;
  private online = true;
  private timer?: ReturnType<typeof setTimeout>;
  private request?: AbortController;
  private nextDue = 0;
  private triedAgain = false;
  private lastSearch = -Infinity;
  private lastSelection = -Infinity;

  constructor(private readonly cache: string, private readonly index: string,
    private readonly changed: (state: WeatherState) => void, private readonly fetcher: FetchWeather = fetch) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cache, 'utf8')) as Partial<WeatherState>;
      const place = sanitizeWeatherPlace(parsed.place);
      if (!place) return;
      const current = sanitizeCurrentWeather(parsed.current);
      this.nextDue = current ? current.fetchedAt + WEATHER_REFRESH_MS : 0;
      this.state = { place, current, status: current ? (Date.now() < this.nextDue ? 'current' : 'stale') : 'unavailable' };
    } catch { /* A missing or damaged weather cache is optional. */ }
  }

  public snapshot(): WeatherState { return this.state; }

  public setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (!visible) this.cancelRefresh();
    else this.scheduleRefresh();
  }

  public setOnline(online: boolean): void {
    if (online === this.online) return;
    this.online = online;
    if (!online) {
      this.cancelRefresh();
      this.publish({ ...this.state, status: this.state.current ? 'stale' : this.state.place ? 'unavailable' : 'unconfigured' });
    } else {
      if (this.state.current && Date.now() - this.state.current.fetchedAt < WEATHER_REFRESH_MS) {
        this.publish({ ...this.state, status: 'current' });
      }
      this.scheduleRefresh();
    }
  }

  public select(raw: unknown): boolean {
    const place = raw === null ? null : sanitizeWeatherPlace(raw);
    if (!place && raw !== null) return false;
    if (place && Date.now() - this.lastSelection < 2_000) return false;
    this.lastSelection = Date.now();
    this.cancelRefresh();
    this.nextDue = 0;
    this.triedAgain = false;
    this.publish(place ? { place, current: null, status: this.online ? 'loading' : 'unavailable' } : EMPTY_WEATHER);
    this.persist();
    this.scheduleRefresh();
    return true;
  }

  private publish(state: WeatherState): void {
    this.state = state;
    this.changed(state);
  }

  private persist(): void {
    try {
      fs.mkdirSync(path.dirname(this.cache), { recursive: true });
      const tmp = this.cache + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ place: this.state.place, current: this.state.current }), { encoding: 'utf8', flush: true });
      fs.renameSync(tmp, this.cache);
    } catch { /* Weather must remain usable without a writable cache. */ }
  }

  private cancelRefresh(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.request?.abort();
    this.request = undefined;
  }

  private scheduleRefresh(): void {
    if (!this.visible || !this.online || !this.state.place || this.request || this.timer) return;
    const wait = this.nextDue - Date.now();
    if (wait <= 0) void this.refresh();
    else this.timer = setTimeout(() => { this.timer = undefined; this.scheduleRefresh(); }, wait);
  }

  private async json(url: string, signal?: AbortSignal) {
    const timeout = AbortSignal.timeout(8_000);
    const response = await this.fetcher(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout, redirect: 'error' });
    if (!response.ok) throw new Error('Weather response unavailable');
    return response.json() as Promise<Record<string, unknown>>;
  }

  private async refresh(): Promise<void> {
    const place = this.state.place;
    if (!place) return;
    const request = this.request = new AbortController();
    this.nextDue = Date.now() + retryDelay;
    if (!this.state.current && this.state.status !== 'loading') this.publish({ place, current: null, status: 'loading' });
    const query = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), current: variables,
      timezone: 'UTC', temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm' });
    try {
      const result = await this.json(forecast + '?' + query, request.signal);
      if (this.request !== request) return;
      const c = result.current as Record<string, unknown> | undefined;
      const current = sanitizeCurrentWeather(c && {
        temperature: c.temperature_2m, apparent: c.apparent_temperature, code: c.weather_code,
        isDay: c.is_day === 1 ? true : c.is_day === 0 ? false : null,
        precipitation: c.precipitation, snowfall: c.snowfall, windSpeed: c.wind_speed_10m,
        windDirection: c.wind_direction_10m, fetchedAt: Date.now()
      });
      if (!current) throw new Error('Weather response incomplete');
      this.triedAgain = false;
      this.nextDue = current.fetchedAt + WEATHER_REFRESH_MS;
      this.publish({ place, current, status: 'current' });
      this.persist();
    } catch {
      if (this.request !== request) return;
      this.nextDue = Date.now() + (this.triedAgain ? WEATHER_REFRESH_MS : retryDelay);
      this.triedAgain = !this.triedAgain;
      this.publish({ ...this.state, status: this.state.current ? 'stale' : 'unavailable' });
    } finally {
      if (this.request === request) {
        this.request = undefined;
        this.scheduleRefresh();
      }
    }
  }

  private *places(): Generator<PlaceRow> {
    try {
      const data = gunzipSync(fs.readFileSync(this.index));
      for (let start = 0; start < data.length;) {
        const newline = data.indexOf(10, start);
        const end = newline < 0 ? data.length : newline;
        const row = data.toString('utf8', start, end);
        start = end + 1;
        const [latitude, longitude, country, city, district, name] = row.split('\t');
        yield { latitude: Number(latitude), longitude: Number(longitude), city, district, country, name };
      }
    } catch { /* Manual Open-Meteo search is still available. */ }
  }

  public fromCoordinates(latitude: number, longitude: number, city = '', district = '', country = ''): WeatherPlace | null {
    const cosine = Math.cos(latitude * Math.PI / 180);
    let nearest: PlaceRow | undefined;
    let best = Infinity;
    if (!city || !district) for (const row of this.places()) {
      const dy = row.latitude - latitude;
      if (dy * dy >= best) continue;
      const dx = ((row.longitude - longitude + 540) % 360 - 180) * cosine;
      const distance = dx * dx + dy * dy;
      if (distance < best) { best = distance; nearest = row; }
    }
    return sanitizeWeatherPlace({ latitude, longitude, city: city || (best < .8 ? nearest?.city : '') || 'Otomatik konum',
      district: district || (best < .8 ? nearest?.district : '') || '', country: country || nearest?.country || '', source: 'windows' });
  }

  public async search(cityInput: unknown, districtInput: unknown): Promise<WeatherPlace[]> {
    const cityQuery = typeof cityInput === 'string' ? cityInput.trim().slice(0, 80) : '';
    const districtQuery = typeof districtInput === 'string' ? districtInput.trim().slice(0, 80) : '';
    const query = districtQuery || cityQuery;
    if (query.length < 2 || Date.now() - this.lastSearch < 1500) return [];
    this.lastSearch = Date.now();
    const city = fold(cityQuery), district = fold(districtQuery);
    const exact: WeatherPlace[] = [];
    const remote: WeatherPlace[] = [];
    if (this.online) {
      try {
        const params = new URLSearchParams({ name: query, count: '40', language: 'tr', format: 'json' });
        const answer = await this.json(geocoding + '?' + params);
        if (Array.isArray(answer.results)) for (const row of answer.results) {
          if (!row || typeof row.name !== 'string') continue;
          const fitsCity = [row.admin1, row.admin2, row.name].some((label) => typeof label === 'string' && fold(label).includes(city));
          if (district && !fitsCity) continue;
          const cityName = row.country_code === 'TR' ? row.admin1 || row.name : district ? cityQuery || row.admin1 || row.name : row.name;
          const detail = row.country_code === 'TR' || district ? row.name : row.admin2;
          const place = sanitizeWeatherPlace({ latitude: row.latitude, longitude: row.longitude,
            city: cityName, district: detail !== cityName ? detail : '',
            country: row.country_code || row.country, source: 'manual' });
          if (place) remote.push(place);
        }
      } catch { /* The bundled index also provides offline suggestions. */ }
    }
    if (district || remote.length === 0) {
      const nearby: WeatherPlace[] = [];
      for (const row of this.places()) {
        if (exact.length >= 10) break;
        if (!fold(row.city).includes(city) || (district && !fold(row.district).includes(district) && fold(row.name) !== district)) continue;
        const place = sanitizeWeatherPlace({ ...row, source: 'manual' });
        if (!place) continue;
        const matches = !district || fold(row.district).includes(district) ? exact : nearby;
        if (matches.length < 10 && !matches.some((other) => other.city === place.city && other.district === place.district &&
          other.country === place.country)) matches.push(place);
        if (district && fold(row.city) === city && fold(row.district) === district &&
          fold(row.name) === district && row.country === 'TR') break;
      }
      if (!exact.length) exact.push(...nearby);
    }
    return [...exact, ...remote].filter((place, index, all) =>
      all.findIndex((other) => place.latitude === other.latitude && place.longitude === other.longitude) === index).slice(0, 12);
  }
}
