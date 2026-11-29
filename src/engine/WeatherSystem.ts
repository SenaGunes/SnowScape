import type { WeatherMode } from '../../shared/weather.ts';

const MODES = ['light', 'flurries', 'windy', 'heavy'] as const;
const PROFILES = {
  light: { count: .52, size: .78, speed: .71, wind: .45, accumulation: .46 },
  flurries: { count: .92, size: 1.36, speed: .80, wind: .62, accumulation: 1.05 },
  windy: { count: .92, size: .91, speed: 1.03, wind: 2.15, accumulation: 1.08 },
  heavy: { count: 1.46, size: 1.08, speed: 1.30, wind: 1.20, accumulation: 2.20 }
};

export class WeatherSystem {
  private profile = { ...PROFILES.flurries };
  private autoIndex = 1;
  private remaining = 65;

  public update(dt: number, mode: WeatherMode) {
    if (mode === 'auto') {
      this.remaining -= dt;
      if (this.remaining <= 0) {
        this.autoIndex = (this.autoIndex + 1 + Math.floor(Math.random() * 3)) % MODES.length;
        this.remaining = 65 + Math.random() * 40;
      }
    }
    const target = PROFILES[mode === 'auto' ? MODES[this.autoIndex] : mode];
    const blend = 1 - Math.exp(-dt / 5);
    for (const key of ['count', 'size', 'speed', 'wind', 'accumulation'] as const) {
      this.profile[key] += (target[key] - this.profile[key]) * blend;
    }
    return this.profile;
  }
}
