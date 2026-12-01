import type { ThemeId } from '../../shared/types';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  description: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  celestialColor: string;
  celestialGlow: string;
  isNight: boolean;
  farHill: string;
  midHill: string;
  nearHill: string;
  snowFill: string;
  snowHighlight: string;
  snowShadow: string;
  pineDark: string;
  pineLight: string;
  cottageWood: string;
  cottageRoof: string;
  windowGlow: string;
  mistColor: string;
  inkStroke: string;
  flakeTint: string;
  uiGlass: string;
  uiBorder: string;
  uiText: string;
  uiMuted: string;
  uiAccent: string;
  uiAccentSoft: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  'pastel-morning': {
    id: 'pastel-morning',
    name: 'Pastel Kış Sabahı',
    description: 'Buz mavisi, krem ve yumuşak lavanta sabah ışığı',
    skyTop: '#CFE6F7',
    skyMid: '#E6EEF8',
    skyBottom: '#FBF4F0',
    celestialColor: '#FFF8E2',
    celestialGlow: 'rgba(255, 245, 210, 0.45)',
    isNight: false,
    farHill: '#D9E5F4',
    midHill: '#E6E9F6',
    nearHill: '#F4F1F8',
    snowFill: '#FFFDF9',
    snowHighlight: '#FFFFFF',
    snowShadow: '#DCE7F4',
    pineDark: '#92B6BE',
    pineLight: '#B2CED3',
    cottageWood: '#D7B9A5',
    cottageRoof: '#FCF9F4',
    windowGlow: '#FFE39D',
    mistColor: 'rgba(255, 252, 248, 0.35)',
    inkStroke: '#7B87A1',
    flakeTint: '#FFFFFF',
    uiGlass: 'rgba(252, 250, 255, 0.80)',
    uiBorder: 'rgba(182, 200, 224, 0.55)',
    uiText: '#444D63',
    uiMuted: '#7B859D',
    uiAccent: '#7FAFD4',
    uiAccentSoft: '#E3F0FA'
  },
  'powder-sunset': {
    id: 'powder-sunset',
    name: 'Pudra Pembesi Gün Batımı',
    description: 'Pudra pembesi, şeftali krem ve lila gün batımı',
    skyTop: '#DFCFE8',
    skyMid: '#F5D6E3',
    skyBottom: '#FCE8DB',
    celestialColor: '#FFE8D1',
    celestialGlow: 'rgba(255, 212, 192, 0.50)',
    isNight: false,
    farHill: '#E2D0E6',
    midHill: '#EEDAE8',
    nearHill: '#F9ECEF',
    snowFill: '#FFF9F7',
    snowHighlight: '#FFFFFF',
    snowShadow: '#ECD8E4',
    pineDark: '#9899B2',
    pineLight: '#B7B5CB',
    cottageWood: '#D3AE9F',
    cottageRoof: '#FFF8F4',
    windowGlow: '#FFD993',
    mistColor: 'rgba(255, 238, 244, 0.36)',
    inkStroke: '#7A6B85',
    flakeTint: '#FFF8FB',
    uiGlass: 'rgba(255, 248, 251, 0.82)',
    uiBorder: 'rgba(222, 185, 204, 0.55)',
    uiText: '#51445C',
    uiMuted: '#887693',
    uiAccent: '#D896B2',
    uiAccentSoft: '#FAE9F0'
  },
  'lavender-night': {
    id: 'lavender-night',
    name: 'Lavanta Kış Gecesi',
    description: 'Sakin lavanta alacakaranlığı ve sıcak fener ışıkları',
    skyTop: '#9D9BC7',
    skyMid: '#BCB7DD',
    skyBottom: '#DED5EC',
    celestialColor: '#FFF7DF',
    celestialGlow: 'rgba(255, 245, 205, 0.42)',
    isNight: true,
    farHill: '#B8B4D8',
    midHill: '#CCC6E5',
    nearHill: '#E2DCF2',
    snowFill: '#F8F5FC',
    snowHighlight: '#FFFFFF',
    snowShadow: '#CBC5E4',
    pineDark: '#7B82A8',
    pineLight: '#9BA2C4',
    cottageWood: '#B9A3AE',
    cottageRoof: '#F6F2FB',
    windowGlow: '#FFE699',
    mistColor: 'rgba(232, 226, 248, 0.30)',
    inkStroke: '#595C7E',
    flakeTint: '#FAF8FF',
    uiGlass: 'rgba(246, 243, 255, 0.84)',
    uiBorder: 'rgba(176, 170, 214, 0.55)',
    uiText: '#3E415E',
    uiMuted: '#6D7194',
    uiAccent: '#9B92D0',
    uiAccentSoft: '#ECE9FA'
  },
  'cozy-village': {
    id: 'cozy-village',
    name: 'Sıcak Noel Köyü',
    description: 'Krem karlar, adaçayı çamları ve sıcak kulübe ışıkları',
    skyTop: '#C8DFEE',
    skyMid: '#E3ECF2',
    skyBottom: '#F9EFE2',
    celestialColor: '#FFF6D6',
    celestialGlow: 'rgba(255, 232, 180, 0.45)',
    isNight: false,
    farHill: '#D4E1E8',
    midHill: '#E5EAEB',
    nearHill: '#F5EFE7',
    snowFill: '#FFFDF7',
    snowHighlight: '#FFFFFF',
    snowShadow: '#E3DDD4',
    pineDark: '#87A99A',
    pineLight: '#A8C4B6',
    cottageWood: '#CCA78D',
    cottageRoof: '#FFFDF8',
    windowGlow: '#FFD57E',
    mistColor: 'rgba(255, 249, 238, 0.34)',
    inkStroke: '#6D6875',
    flakeTint: '#FFFDF9',
    uiGlass: 'rgba(255, 251, 245, 0.84)',
    uiBorder: 'rgba(205, 190, 175, 0.55)',
    uiText: '#4C4752',
    uiMuted: '#7F7887',
    uiAccent: '#D88D9B',
    uiAccentSoft: '#FBECEE'
  },
  'minimal-forest': {
    id: 'minimal-forest',
    name: 'Minimalist Karlı Orman',
    description: 'Sade sis grisi, buz beyazı ve yumuşak çam silüetleri',
    skyTop: '#D4E0E9',
    skyMid: '#E6EDF3',
    skyBottom: '#F6F8FA',
    celestialColor: '#FFFFFF',
    celestialGlow: 'rgba(255, 255, 255, 0.40)',
    isNight: false,
    farHill: '#DAE3EC',
    midHill: '#E7EDF3',
    nearHill: '#F3F6F9',
    snowFill: '#FDFEFE',
    snowHighlight: '#FFFFFF',
    snowShadow: '#DCE4EC',
    pineDark: '#96AEAF',
    pineLight: '#B4C7C8',
    cottageWood: '#C9BBB3',
    cottageRoof: '#FCFCFD',
    windowGlow: '#FFE6AC',
    mistColor: 'rgba(248, 251, 255, 0.38)',
    inkStroke: '#687683',
    flakeTint: '#FFFFFF',
    uiGlass: 'rgba(250, 252, 255, 0.82)',
    uiBorder: 'rgba(184, 198, 212, 0.55)',
    uiText: '#424E5B',
    uiMuted: '#778594',
    uiAccent: '#86AAB8',
    uiAccentSoft: '#E6F0F4'
  }
};

export const OUTFIT_PALETTE = [
  '#E8A8BE', // Pudra pembe
  '#9EC3E6', // Pastel buz mavisi
  '#B7ACE0', // Yumuşak lavanta
  '#9FC6B3', // Adaçayı yeşili
  '#F2C59B', // Sıcak karamel krem
  '#D39187', '#ACC5CC', '#C6A889', '#867AA6',
  '#7D849E'  // Klasik gece grisi
];
