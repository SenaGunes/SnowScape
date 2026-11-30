import type { WeatherMode } from '../../shared/weather.ts';

const MODES = ['light', 'flurries', 'windy', 'heavy'] as const;
const PROFILES = {
  light: { count: .38, size: .68, speed: .62, wind: .42, accumulation: .42 },
  flurries: { count: .88, size: 1.48, speed: .76, wind: .58, accumulation: 1.00 },
  windy: { count: .91, size: .89, speed: 1.03, wind: 2.28, accumulation: 1.08 },
  heavy: { count: 1.63, size: 1.08, speed: 1.25, wind: 1.13, accumulation: 2.34 }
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
