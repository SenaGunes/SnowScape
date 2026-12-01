import { memo, useState, type FormEvent } from 'react';
import {
  weatherPresentation, type WeatherPlace, type WeatherState
} from '../../shared/liveWeather';

const temperature = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
const directions = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

function PlaceName({ place }: { place: WeatherPlace }) {
  return <>{[place.city, place.district].filter(Boolean).join(' · ')}</>;
}

function WeatherIcon({ icon }: { icon: ReturnType<typeof weatherPresentation>['icon'] }) {
  const cloud = <path d="M5 12.5h9.2a3 3 0 0 0 .1-6 4.4 4.4 0 0 0-8.4 1A2.6 2.6 0 0 0 5 12.5Z" />;
  return <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.35"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icon === 'sun' && <><circle cx="10" cy="10" r="3.5" /><path d="M10 2v2m0 12v2M2 10h2m12 0h2M4.4 4.4l1.4 1.4m8.4 8.4 1.4 1.4m0-11.2-1.4 1.4m-8.4 8.4-1.4 1.4" /></>}
    {icon === 'night' && <path d="M16 12A7 7 0 0 1 8 4a6.6 6.6 0 1 0 8 8Zm-3-7V3m-1 1h2m4 4V6m-1 1h2" />}
    {(icon === 'cloud' || icon === 'rain' || icon === 'fog') && cloud}
    {icon === 'rain' && <path d="m6 15-1 2m5-2-1 2m5-2-1 2" />}
    {icon === 'fog' && <path d="M3 15h14M5 17.5h9" />}
    {icon === 'snow' && <path d="M10 2v16M3 6l14 8M3 14l14-8M8 4l2 2 2-2M8 16l2-2 2 2" />}
    {icon === 'unavailable' && <path d="M8 3v8.5a3 3 0 1 0 4 0V3a2 2 0 0 0-4 0Zm2 5v6" />}
  </svg>;
}

export const WeatherIndicator = memo(function WeatherIndicator({ state, onOpen }: {
  state: WeatherState; onOpen: () => void;
}) {
  const { current, place, status } = state;
  const { icon, label } = weatherPresentation(current);
  const stale = status === 'stale';
  const text = current ? `${Math.round(current.temperature)} °C` : '— °C';
  return <div className="dock-weather">
    <button type="button" className="dock-weather-trigger" onClick={onOpen}
      aria-label={`Hava durumu ${text}${stale ? ', eski veri' : ''}. Ayarları aç`} aria-describedby="dock-weather-info">
      <WeatherIcon icon={icon} /> <span>{text}</span>{stale && <span className="weather-stale-dot" aria-hidden="true" />}
    </button>
    <div id="dock-weather-info" className="glass-panel dock-weather-info" role="tooltip">
      <strong>{place ? <PlaceName place={place} /> : 'Dış ortam sıcaklığı'}</strong>
      {current ? <>
        <dl>
          <dt>Sıcaklık</dt><dd>{temperature.format(current.temperature)} °C</dd>
          <dt>Hissedilen</dt><dd>{temperature.format(current.apparent)} °C</dd>
          <dt>Hava</dt><dd>{label}</dd>
          <dt>Yağış</dt><dd>{temperature.format(current.precipitation)} mm</dd>
          <dt>Rüzgâr</dt><dd>{temperature.format(current.windSpeed)} km/sa · {directions[Math.round(current.windDirection / 45) % 8]}</dd>
          <dt>Son güncelleme</dt><dd>{clock.format(current.fetchedAt)}</dd>
        </dl>
        {stale && <div className="weather-status">Son bilinen veri · güncel olmayabilir</div>}
      </> : <div className="weather-status">{status === 'loading' ? 'Hava durumu yükleniyor…'
        : place ? 'Şu anda veri alınamıyor.' : 'Hava durumunu görmek için bir konum seçin.'}</div>}
      <small>Hava verisi Open-Meteo · Konum verisi GeoNames</small>
    </div>
  </div>;
});

export function WeatherControls({ state, liveScene, reserve, ground, practicing, onMode }: {
  state: WeatherState; liveScene: boolean; reserve: number; ground: number; practicing: boolean; onMode: (live: boolean) => void;
}) {
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [results, setResults] = useState<WeatherPlace[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const api = window.snowscape;

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!api || busy || city.trim().length < 2 || (district.trim() && district.trim().length < 2)) return;
    if (practicing) { setNotice('Şehir ve ilçe aramasını rehberden sonra kullanabilirsin.'); return; }
    setBusy(true);
    setNotice('');
    try {
      const matches = await api.searchWeatherPlaces(city, district);
      setResults(matches);
      if (!matches.length) setNotice('Konum bulunamadı. Şehir ve ilçe adını kontrol edip yeniden deneyin.');
    } catch { setNotice('Konum araması şu anda kullanılamıyor.'); }
    finally { setBusy(false); }
  }

  async function locate() {
    if (!api || busy) return;
    if (practicing) { setNotice('Windows konumu için izni rehberden sonra verebilirsin.'); return; }
    setBusy(true);
    setNotice('');
    try {
      const result = await api.locateWeather();
      if (result === 'selected') setResults([]);
      else setNotice(result === 'denied' ? 'Konum izni verilmedi. Şehir ve ilçeyi elle seçebilirsiniz.'
        : 'Windows konumu alınamadı. Konum ayarlarını kontrol edin veya elle seçim yapın.');
    } catch { setNotice('Windows konumu alınamadı.'); }
    finally { setBusy(false); }
  }

  async function select(place: WeatherPlace | null) {
    if (!api || busy) return;
    if (practicing) { setNotice('Konum tercihlerini rehberden sonra değiştirebilirsin.'); return; }
    try {
      if (!await api.selectWeatherPlace(place)) { setNotice('Konumu değiştirmek için bir an bekleyin.'); return; }
      setResults([]);
      setNotice('');
    } catch { setNotice('Konum kaydedilemedi.'); }
  }

  return <div className="weather-controls">
    <div className="weather-snow-count" aria-label="Kar miktarı">
      <span data-snow-reserve={Math.floor(reserve)}>Rezerv <strong>{Math.floor(reserve)}</strong></span>
      <span data-ground-snow={ground}>Zemin <strong>{ground}</strong></span>
    </div>
    <div className="section-label">Hava durumu</div>
    <div className="weather-mode-buttons" role="group" aria-label="Sahne hava durumu modu">
      <button type="button" className="chip-btn" aria-pressed={!liveScene} onClick={() => onMode(false)}>Klasik Kış</button>
      <button type="button" className="chip-btn" aria-pressed={liveScene} onClick={() => onMode(true)}>Canlı Hava Durumu</button>
    </div>
    {liveScene && (!state.current || Date.now() - state.current.fetchedAt >= 60 * 60_000) &&
      <p className="weather-status">Güncel veri gelene kadar klasik kar ayarları kullanılıyor.</p>}
    {state.place && <div className="weather-selected">
      <span><PlaceName place={state.place} />{state.status === 'stale' ? ' · Eski veri' : ''}</span>
      <button type="button" className="chip-btn" onClick={() => void select(null)} disabled={busy}>Konumu sil</button>
    </div>}
    <button type="button" className="chip-btn weather-locate" onClick={() => void locate()} disabled={busy}>Windows konumunu kullan</button>
    <form className="weather-search" onSubmit={search}>
      <input className="text-input" aria-label="Şehir" placeholder="Şehir" value={city} maxLength={80} onChange={e => setCity(e.target.value)} />
      <input className="text-input" aria-label="İlçe" placeholder="İlçe (isteğe bağlı)" value={district} maxLength={80} onChange={e => setDistrict(e.target.value)} />
      <button className="chip-btn" type="submit" disabled={busy || city.trim().length < 2}>Ara</button>
    </form>
    {results.length > 0 && <ul className="weather-results">{results.map((place, index) => <li key={`${place.latitude}:${place.longitude}:${index}`}>
      <button type="button" className="chip-btn" onClick={() => void select(place)}>
        <PlaceName place={place} />{place.country && <small> · {place.country}</small>}
      </button>
    </li>)}</ul>}
    {notice && <p className="weather-status" role="status">{notice}</p>}
    <div className="weather-credits">Hava <button type="button" onClick={() => void api?.openWeatherCredit('weather')}>Open-Meteo</button>
      {' · Konum '}<button type="button" onClick={() => void api?.openWeatherCredit('places')}>GeoNames</button>
    </div>
  </div>;
}
