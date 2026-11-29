export const WEATHER_MODES = ['auto', 'light', 'flurries', 'windy', 'heavy'] as const;
export type WeatherMode = typeof WEATHER_MODES[number];

export const WEATHER_LABELS: Record<WeatherMode, string> = {
  auto: 'Otomatik', light: 'Hafif kar', flurries: 'Lapa lapa kar', windy: 'Rüzgârlı kar', heavy: 'Yoğun kar'
};
