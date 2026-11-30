import { WEATHER_MODES } from '../shared/weather';
import { PERFORMANCE_PROFILES, resolvePerformanceProfile } from '../shared/performance';
import { sanitizeGiftRewards } from '../shared/giftRewards';
import { sanitizeOrnaments } from '../shared/ornaments';
import { sanitizeSnowmanRewards, sanitizeWinterCollection } from '../shared/winterCollection';
import { MAX_SNOW_RESERVE } from '../shared/types';
import type { GuideStatus } from '../shared/onboarding';
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATE,
  SnowScapeSettings,
  SnowScapeState,
  SnowmanData
} from '../shared/types';

function clamp(n: number, min: number, max: number): number {
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
}

function sanitizeSettings(raw: Partial<SnowScapeSettings> | undefined): SnowScapeSettings {
  const s = raw ?? {};
  const performanceProfile = resolvePerformanceProfile(s);
  const validThemes = new Set([
    'pastel-morning',
    'powder-sunset',
    'lavender-night',
    'cozy-village',
    'minimal-forest'
  ]);

  return {
    theme: validThemes.has(String(s.theme)) ? (s.theme as SnowScapeSettings['theme']) : DEFAULT_SETTINGS.theme,
    weatherMode: s.weatherMode && WEATHER_MODES.includes(s.weatherMode) ? s.weatherMode : DEFAULT_SETTINGS.weatherMode,
    liveWeatherScene: s.liveWeatherScene === true,
    snowDensity: typeof s.snowDensity === 'number' ? clamp(s.snowDensity, 0, 100) : DEFAULT_SETTINGS.snowDensity,
    windStrength: typeof s.windStrength === 'number' ? clamp(s.windStrength, -50, 50) : DEFAULT_SETTINGS.windStrength,
    plowCount: typeof s.plowCount === 'number' ? clamp(Math.round(s.plowCount), 0, 3) : DEFAULT_SETTINGS.plowCount,
    targetFps: PERFORMANCE_PROFILES[performanceProfile].fps,
    performanceProfile,
    pauseOnFullscreen: s.pauseOnFullscreen === true,
    livingWorldEnabled:
      typeof s.livingWorldEnabled === 'boolean' ? s.livingWorldEnabled : DEFAULT_SETTINGS.livingWorldEnabled,
    soundEnabled: typeof s.soundEnabled === 'boolean' ? s.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    pointerSnowEnabled: s.pointerSnowEnabled === true,
    sweepSnowEnabled: s.sweepSnowEnabled === true,
    soundVolume: typeof s.soundVolume === 'number' ? clamp(s.soundVolume, 0, 1) : DEFAULT_SETTINGS.soundVolume,
    backgroundOpacity:
      typeof s.backgroundOpacity === 'number' ? clamp(s.backgroundOpacity, 0, 1) : DEFAULT_SETTINGS.backgroundOpacity,
    alwaysOnTop: typeof s.alwaysOnTop === 'boolean' ? s.alwaysOnTop : DEFAULT_SETTINGS.alwaysOnTop,
    autoStart: typeof s.autoStart === 'boolean' ? s.autoStart : DEFAULT_SETTINGS.autoStart,
    lowPowerMode: performanceProfile === 'low',
    customWallpaperUrl: typeof s.customWallpaperUrl === 'string' ? s.customWallpaperUrl : null,
    customWallpaperPath: typeof s.customWallpaperPath === 'string' ? s.customWallpaperPath : null,
    customWallpaperOpacity:
      typeof s.customWallpaperOpacity === 'number'
        ? clamp(s.customWallpaperOpacity, 0, 1)
        : DEFAULT_SETTINGS.customWallpaperOpacity
  };
}

function sanitizeSnowmen(raw: unknown, unlocked: readonly string[]): SnowmanData[] {
  if (!Array.isArray(raw)) return [];
  const result: SnowmanData[] = [];
  for (const item of raw.slice(0, 24)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<SnowmanData>;
    if (typeof obj.id !== 'string' || !Array.isArray(obj.radii) || obj.radii.length < 2) continue;
    const radii = obj.radii.slice(0, 3).map((r) => clamp(Number(r) || 24, 12, 62));
    const c = (obj.customization ?? {}) as Partial<SnowmanData['customization']>;
    result.push({
      id: obj.id,
      xRatio: clamp(Number(obj.xRatio) || 0.5, 0.04, 0.96),
      bottomOffset: clamp(Number(obj.bottomOffset) || 0, 0, 140),
      scale: clamp(Number(obj.scale) || 1, 0.7, 1.45),
      radii,
      ...(typeof obj.snowMass === 'number' && Number.isFinite(obj.snowMass) && obj.snowMass > 0 ? { snowMass: obj.snowMass } : {}),
      customization: {
        name: typeof c.name === 'string' ? c.name.slice(0, 24) : '',
        hat: c.hat ?? 'none',
        face: c.face ?? 'classic',
        outfit: c.outfit ?? 'none',
        outfitColor: typeof c.outfitColor === 'string' ? c.outfitColor : '#E8B4C8',
        accessory: c.accessory ?? 'none',
        ...(c.cosmetics ? { cosmetics: sanitizeSnowmanRewards(c.cosmetics, unlocked) } : {}),
        ...(c.buttonColor && /^#[0-9a-f]{6}$/i.test(c.buttonColor) ? { buttonColor: c.buttonColor } : {}),
        ...(c.accessoryColor && /^#[0-9a-f]{6}$/i.test(c.accessoryColor) ? { accessoryColor: c.accessoryColor } : {})
      },
      createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now()
    });
  }
  return result;
}

export function getStateFilePath(): string {
  return path.join(app.getPath('userData'), 'snowscape-state.json');
}

export function shouldOfferGuide(): boolean {
  const dir = app.getPath('userData');
  return !['onboarding.json', 'onboarding.json.tmp', 'snowscape-state.json', 'snowscape-state.json.bak', 'snowscape-state.json.tmp',
    'live-weather.json', 'Preferences'].some((file) => fs.existsSync(path.join(dir, file)));
}

function readSnapshot(filePath: string): { raw: string; state: SnowScapeState } | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SnowScapeState>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (parsed.version !== undefined && parsed.version !== 1) ||
        (!parsed.settings && !Array.isArray(parsed.snowmen) && !parsed.winterCollection && !parsed.ornaments)) return null;
    const settings = sanitizeSettings(parsed.settings);
    const winterCollection = sanitizeWinterCollection(parsed.winterCollection);
    if (settings.customWallpaperPath && !fs.existsSync(settings.customWallpaperPath)) {
      settings.customWallpaperPath = null;
      settings.customWallpaperUrl = null;
    }
    return { raw, state: {
      version: 1,
      settings,
      snowmen: sanitizeSnowmen(parsed.snowmen, winterCollection.unlocked),
      winterCollection,
      giftRewards: sanitizeGiftRewards(parsed.giftRewards),
      ornaments: sanitizeOrnaments(parsed.ornaments),
      snowReserve: typeof parsed.snowReserve === 'number' ? clamp(parsed.snowReserve, 0, MAX_SNOW_RESERVE) : DEFAULT_STATE.snowReserve
    }};
  } catch {
    return null;
  }
}

export function loadPersistedState(): SnowScapeState {
  const filePath = getStateFilePath();
  return (readSnapshot(filePath) ?? readSnapshot(`${filePath}.bak`) ?? readSnapshot(`${filePath}.tmp`))?.state ??
    structuredClone(DEFAULT_STATE);
}

function atomicWrite(filePath: string, contents: string): void {
  const tmpPath = `${filePath}.tmp`;
  const handle = fs.openSync(tmpPath, 'w');
  try {
    fs.writeFileSync(handle, contents, 'utf-8');
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
  fs.renameSync(tmpPath, filePath);
}

export function saveGuideStatus(status: GuideStatus): boolean {
  try {
    const dir = app.getPath('userData');
    const file = path.join(dir, 'onboarding.json');
    let completed = status === 'completed';
    if (!completed) {
      try {
        const previous = JSON.parse(fs.readFileSync(file, 'utf-8')) as { status?: GuideStatus; completed?: boolean };
        completed = previous.completed === true || previous.status === 'completed';
      } catch { /* The marker does not affect the game save. */ }
    }
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(file, JSON.stringify({ version: 1, status, completed }));
    return true;
  } catch {
    return false;
  }
}

export function savePersistedState(state: SnowScapeState): boolean {
  const filePath = getStateFilePath();
  const dir = path.dirname(filePath);
  const backupPath = `${filePath}.bak`;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const winterCollection = sanitizeWinterCollection(state.winterCollection);
    const sanitized: SnowScapeState = {
      version: 1,
      settings: sanitizeSettings(state.settings),
      snowmen: sanitizeSnowmen(state.snowmen, winterCollection.unlocked),
      winterCollection,
      giftRewards: sanitizeGiftRewards(state.giftRewards),
      ornaments: sanitizeOrnaments(state.ornaments),
      snowReserve: clamp(Number(state.snowReserve) || 0, 0, MAX_SNOW_RESERVE)
    };
    const raw = JSON.stringify(sanitized, null, 2);
    const primary = readSnapshot(filePath);
    if (primary?.raw === raw) return true;
    if (primary) {
      atomicWrite(backupPath, primary.raw);
    } else {
      if (fs.existsSync(filePath)) fs.copyFileSync(filePath, `${filePath}.corrupt-${Date.now()}`, fs.constants.COPYFILE_EXCL);
      if (!readSnapshot(backupPath)) {
        if (fs.existsSync(backupPath)) fs.copyFileSync(backupPath, `${backupPath}.corrupt-${Date.now()}`, fs.constants.COPYFILE_EXCL);
        atomicWrite(backupPath, readSnapshot(`${filePath}.tmp`)?.raw ?? raw);
      }
    }
    atomicWrite(filePath, raw);
    return true;
  } catch {
    return false;
  }
}
