import type { WeatherMode } from './weather';
import type { GiftReward } from './giftRewards';
import type { OrnamentCollection } from './ornaments';
import type { WinterCollection } from './winterCollection';
import type { PerformanceProfile } from './performance';

export const MAX_SNOW_RESERVE = 99_999;

export type ThemeId =
  | 'pastel-morning'
  | 'powder-sunset'
  | 'lavender-night'
  | 'cozy-village'
  | 'minimal-forest';

export type HatType = 'none' | 'beanie' | 'santa' | 'tophat' | 'frost-cap';
export type FaceExpression = 'happy' | 'sleepy' | 'surprised' | 'classic';
export type OutfitType = 'none' | 'scarf' | 'sweater' | 'coat' | 'bowtie' | 'tuxedo' | 'winter-scarf';
export type AccessoryType = 'none' | 'broom' | 'mittens' | 'cocoa' | 'flower' | 'gift' | 'lantern' | 'pine-sprig';

export interface SnowmanCustomization {
  name: string;
  hat: HatType;
  face: FaceExpression;
  outfit: OutfitType;
  outfitColor: string;
  accessory: AccessoryType;
  cosmetics?: Record<string, string>;
  buttonColor?: string;
  accessoryColor?: string;
}

export interface SnowmanData {
  id: string;
  xRatio: number; // Normalized 0..1 across screen width
  snowMass?: number;
  bottomOffset: number; // Offset from bottom ground baseline in px
  scale: number; // 0.7 .. 1.45
  radii: number[]; // [bottom, middle?, head]
  customization: SnowmanCustomization;
  createdAt: number;
}

export interface SnowScapeSettings {
  theme: ThemeId;
  weatherMode: WeatherMode;
  liveWeatherScene?: boolean;
  snowDensity: number; // 0 .. 100
  windStrength: number; // -50 .. 50
  plowCount: number; // 0 .. 3
  targetFps: 30 | 60;
  performanceProfile?: PerformanceProfile;
  pauseOnFullscreen?: boolean;
  livingWorldEnabled: boolean;
  soundEnabled: boolean;
  pointerSnowEnabled: boolean;
  sweepSnowEnabled: boolean;
  soundVolume: number; // 0 .. 1
  backgroundOpacity: number; // 0 .. 1 (0 = pure transparent desktop overlay, 1 = full scenic backdrop)
  alwaysOnTop: boolean;
  autoStart: boolean;
  lowPowerMode: boolean;
  customWallpaperUrl: string | null; // safe snowscape-media:// or data url
  customWallpaperPath: string | null;
  customWallpaperOpacity: number; // 0 .. 1
}

export interface SnowScapeState {
  version: number;
  settings: SnowScapeSettings;
  snowmen: SnowmanData[];
  snowReserve: number;
  giftRewards: GiftReward[];
  ornaments: OrnamentCollection;
  winterCollection: WinterCollection;
}

export interface DisplayMetrics {
  width: number;
  height: number;
  x: number;
  y: number;
  scaleFactor: number;
}

export interface SystemRuntimeState {
  paused: boolean;
  hidden: boolean;
  systemPaused?: boolean;
}

export const DEFAULT_SETTINGS: SnowScapeSettings = {
  theme: 'pastel-morning',
  weatherMode: 'auto',
  liveWeatherScene: false,
  snowDensity: 55,
  windStrength: 10,
  plowCount: 2,
  targetFps: 60,
  livingWorldEnabled: true,
  soundEnabled: false,
  pointerSnowEnabled: false,
  sweepSnowEnabled: false,
  soundVolume: 0.35,
  backgroundOpacity: 0.72,
  alwaysOnTop: false,
  autoStart: false,
  lowPowerMode: false,
  customWallpaperUrl: null,
  customWallpaperPath: null,
  customWallpaperOpacity: 0.55
};

export const DEFAULT_STATE: SnowScapeState = {
  version: 1,
  settings: DEFAULT_SETTINGS,
  snowmen: [],
  snowReserve: 25,
  giftRewards: [],
  ornaments: { unlocked: [], placed: [] },
  winterCollection: { unlocked: [], active: {} }
};
