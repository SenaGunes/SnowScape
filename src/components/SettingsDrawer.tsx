import { WEATHER_LABELS, WEATHER_MODES, type WeatherMode } from '../../shared/weather';
import { PERFORMANCE_PROFILES, resolvePerformanceProfile } from '../../shared/performance';
import React from 'react';
import type { SnowScapeSettings, SystemRuntimeState, ThemeId } from '../../shared/types';
import { THEMES, type ThemePalette } from '../themes/themes';
import type { WeatherState } from '../../shared/liveWeather';
import { WeatherControls } from './LiveWeather';

interface SettingsDrawerProps {
  settings: SnowScapeSettings;
  weather: WeatherState;
  reserve: number;
  ground: number;
  initialCategory?: typeof CATEGORIES[number];
  runtime: SystemRuntimeState;
  theme: ThemePalette;
  onChange: (patch: Partial<SnowScapeSettings>) => void;
  onPickWallpaper: () => void;
  onClearWallpaper: () => void;
  onTogglePause: () => void;
  onToggleHide: () => void;
  onQuit: () => void;
  onClose: () => void;
  practicing: boolean;
  onStartGuide: () => void;
}

const CATEGORIES = ['Görünüm', 'Kar ve Fizik', 'Çevre ve Canlı Dünya', 'Ses', 'Sistem'] as const;

const THEME_LIST: ThemePalette[] = Object.values(THEMES);

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  settings,
  weather,
  reserve,
  ground,
  initialCategory,
  runtime,
  theme,
  onChange,
  onPickWallpaper,
  onClearWallpaper,
  onTogglePause,
  onToggleHide,
  onQuit,
  onClose,
  practicing,
  onStartGuide
}) => {
  const [category, setCategory] = React.useState<(typeof CATEGORIES)[number]>(initialCategory ?? CATEGORIES[0]);
  return (
    <div
      className="interactive-ui glass-panel settings-drawer"
      style={{
        background: theme.uiGlass,
        border: `1px solid ${theme.uiBorder}`,
        color: theme.uiText
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="panel-header">
        <h3 className="panel-title">SnowScape Ayarları</h3>
        <button
          type="button"
          className="icon-close-btn"
          style={{ background: theme.uiAccentSoft, color: theme.uiText }}
          onClick={onClose}
          title="Kapat"
        >
          ✕
        </button>
      </div>

      <nav className="settings-categories" aria-label="Ayar kategorileri">
        {CATEGORIES.map((item) => (
          <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>
            {item}
          </button>
        ))}
      </nav>

      <section hidden={category !== 'Görünüm'} aria-label="Görünüm">
        <div className="section-label" style={{ color: theme.uiMuted }}>
          Kış Temaları
        </div>
        <div className="theme-grid">
          {THEME_LIST.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className="theme-card"
                style={{
                  background: active ? theme.uiAccentSoft : 'rgba(255,255,255,0.48)',
                  borderColor: active ? theme.uiAccent : theme.uiBorder,
                  color: theme.uiText
                }}
                onClick={() => onChange({ theme: t.id as ThemeId })}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{t.name}</div>
                  <div style={{ fontSize: 11, color: theme.uiMuted }}>{t.description}</div>
                </div>
                <div className="theme-dots">
                  <span className="theme-dot" style={{ background: t.skyTop }} />
                  <span className="theme-dot" style={{ background: t.midHill }} />
                  <span className="theme-dot" style={{ background: t.uiAccent }} />
                </div>
              </button>
            );
          })}
        </div>

        <div className="section-label" style={{ color: theme.uiMuted }}>
          Masaüstü ve Arka Plan
        </div>
        <div className="slider-row">
          <div className="slider-head">
            <span>Arka Plan Opaklığı (0% = Saf Şeffaf Masaüstü)</span>
            <span>{Math.round(settings.backgroundOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            className="slider-input"
            min={0}
            max={1}
            step={0.05}
            aria-label="Sahne opaklığı"
            value={settings.backgroundOpacity}
            onChange={(e) => onChange({ backgroundOpacity: Number(e.target.value) })}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <button
            type="button"
            className="chip-btn"
            style={{ flex: 1, background: theme.uiAccentSoft, color: theme.uiText, borderColor: theme.uiBorder }}
            onClick={onPickWallpaper}
          >
            Özel Duvar Kâğıdı Seç
          </button>
          {settings.customWallpaperUrl && (
            <button
              type="button"
              className="chip-btn"
              style={{ background: '#F7D7DF', color: '#7D4252', borderColor: '#E8B7C4' }}
              onClick={onClearWallpaper}
            >
              Kaldır
            </button>
          )}
        </div>

        {settings.customWallpaperUrl && (
          <div className="slider-row">
            <div className="slider-head">
              <span>Özel Duvar Kâğıdı Görünürlüğü</span>
              <span>{Math.round(settings.customWallpaperOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              className="slider-input"
              min={0.1}
              max={1}
              step={0.05}
              aria-label="Özel görsel opaklığı"
              value={settings.customWallpaperOpacity}
              onChange={(e) => onChange({ customWallpaperOpacity: Number(e.target.value) })}
            />
          </div>
        )}

      </section>
      <section hidden={category !== 'Kar ve Fizik'} aria-label="Kar ve Fizik">
        {category === 'Kar ve Fizik' && <WeatherControls state={weather} liveScene={settings.liveWeatherScene === true}
          reserve={reserve} ground={ground} practicing={practicing}
          onMode={(liveWeatherScene) => onChange({ liveWeatherScene })} />}
        <label className="toggle-row">
          <span>Yağış modu</span>
          <select className="text-input" style={{ width: 'auto' }} value={settings.weatherMode}
            onChange={(event) => onChange({ weatherMode: event.target.value as WeatherMode })}>
            {WEATHER_MODES.map((mode) => <option key={mode} value={mode}>{WEATHER_LABELS[mode]}</option>)}
          </select>
        </label>
        <div className="slider-row">
          <div className="slider-head">
            <span>Kar Yoğunluğu</span>
            <span>{settings.snowDensity}%</span>
          </div>
          <input
            type="range"
            className="slider-input"
            min={0}
            max={100}
            step={5}
            aria-label="Kar yoğunluğu"
            value={settings.snowDensity}
            onChange={(e) => onChange({ snowDensity: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-head">
            <span>Rüzgâr</span>
            <span>{settings.windStrength > 0 ? `+${settings.windStrength}` : settings.windStrength}</span>
          </div>
          <input
            type="range"
            className="slider-input"
            min={-50}
            max={50}
            step={2}
            aria-label="Rüzgâr"
            value={settings.windStrength}
            onChange={(e) => onChange({ windStrength: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row plow-count">
          <div className="slider-head">
            <span>Kar Küreme Aracı</span>
            <span>{settings.plowCount} adet</span>
          </div>
          <input
            type="range"
            className="slider-input"
            min={0}
            max={3}
            step={1}
            aria-label="Kar küreme aracı sayısı"
            value={settings.plowCount}
            onChange={(e) => onChange({ plowCount: Number(e.target.value) })}
          />
        </div>
        <label className="toggle-row">
          <span>Fare ile kar taneleri ve şapka karı</span>
          <input type="checkbox" checked={settings.pointerSnowEnabled}
            onChange={(e) => onChange({ pointerSnowEnabled: e.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>Kar süpürme (Shift + sürükle)</span>
          <input type="checkbox" checked={settings.sweepSnowEnabled}
            onChange={(e) => onChange({ sweepSnowEnabled: e.target.checked })} />
        </label>

      </section>
      <section hidden={category !== 'Çevre ve Canlı Dünya'} aria-label="Çevre ve Canlı Dünya">
        <label className="toggle-row">
          <span>Canlı Kış Dünyası (Kızak, Tren, Hayvanlar)</span>
          <input
            type="checkbox"
            checked={settings.livingWorldEnabled}
            onChange={(e) => onChange({ livingWorldEnabled: e.target.checked })}
          />
        </label>

      </section>
      <section hidden={category !== 'Ses'} aria-label="Ses">
        <label className="toggle-row">
          <span>Ortam Sesleri</span>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => onChange({ soundEnabled: e.target.checked })}
          />
        </label>
        {settings.soundEnabled && (
          <div className="slider-row">
            <div className="slider-head">
              <span>Ses Seviyesi</span>
              <span>{Math.round(settings.soundVolume * 100)}%</span>
            </div>
            <input
              type="range"
              className="slider-input"
              min={0.05}
              max={1}
              step={0.05}
              aria-label="Ses seviyesi"
              value={settings.soundVolume}
              onChange={(e) => onChange({ soundVolume: Number(e.target.value) })}
            />
          </div>
        )}

      </section>
      <section hidden={category !== 'Sistem'} aria-label="Sistem">
        <div className="toggle-row performance-row">
          <span>Performans</span>
          <div role="group" aria-label="Performans profili">
            {([['low', 'Düşük'], ['balanced', 'Dengeli'], ['high', 'Yüksek']] as const).map(([profile, label]) => (
              <button
                key={profile}
                type="button"
                className="chip-btn"
                aria-pressed={resolvePerformanceProfile(settings) === profile}
                style={{
                  background: resolvePerformanceProfile(settings) === profile ? theme.uiAccent : theme.uiAccentSoft,
                  color: resolvePerformanceProfile(settings) === profile ? '#FFFFFF' : theme.uiText,
                  borderColor: theme.uiBorder
                }}
                onClick={() => onChange({ performanceProfile: profile, targetFps: PERFORMANCE_PROFILES[profile].fps, lowPowerMode: profile === 'low' })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row">
          <span>Tam ekranda otomatik duraklat</span>
          <input
            type="checkbox"
            checked={settings.pauseOnFullscreen === true}
            onChange={(e) => onChange({ pauseOnFullscreen: e.target.checked })}
          />
        </label>


        <label className="toggle-row">
          <span>Her Zaman Üstte</span>
          <input
            type="checkbox"
            checked={settings.alwaysOnTop}
            onChange={(e) => onChange({ alwaysOnTop: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Windows Başlangıcında Çalıştır</span>
          <input
            type="checkbox"
            checked={settings.autoStart}
            onChange={(e) => onChange({ autoStart: e.target.checked })}
          />
        </label>

        {category === 'Sistem' && <section className="settings-guide" aria-label="Yardım ve Kullanım Rehberi">
          <h4 className="section-label">Yardım ve Kullanım Rehberi</h4>
          <button type="button" className="chip-btn" onClick={onStartGuide}>Rehberi yeniden başlat</button>
        </section>}

        <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
          <button
            type="button"
            className="chip-btn"
            style={{ flex: 1, background: theme.uiAccentSoft, color: theme.uiText, borderColor: theme.uiBorder }}
            onClick={onTogglePause}
          >
            {runtime.paused ? 'Devam Et' : 'Duraklat'}
          </button>
          <button
            type="button"
            className="chip-btn"
            style={{ flex: 1, background: theme.uiAccentSoft, color: theme.uiText, borderColor: theme.uiBorder }}
            onClick={onToggleHide}
          >
            Gizle
          </button>
          <button
            type="button"
            className="chip-btn"
            style={{ background: '#F7D7DF', color: '#7D4252', borderColor: '#E8B7C4' }}
            onClick={onQuit}
          >
            Çıkış
          </button>
        </div>
      </section>
    </div>
  );
};
