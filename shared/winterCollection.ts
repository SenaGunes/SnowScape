export const CATEGORIES = ['Kardan adam', 'Köy', 'Hayvanlar', 'Araçlar', 'Ağaç'] as const;
export const RARITIES = ['Yaygın', 'Nadir', 'Epik', 'Efsanevi'] as const;
export const REWARD_WEIGHTS = [45, 30, 20, 5] as const;

const designs = [
  ['hat','Polar şapka',0,0], ['scarf','Dokuma atkı',0,0], ['earmuffs','Kulaklık',0,1],
  ['glasses','Yuvarlak gözlük',0,1], ['bow','Kadife papyon',0,0], ['face','Neşeli yüz',0,2], ['pattern','Kış deseni',0,2],
  ['bench','Ahşap bank',1,0], ['lamp','Meydan feneri',1,1], ['fence','Bahçe çiti',1,0],
  ['birdhouse','Kuş evi',1,1], ['feeder','Yemlik',1,0], ['garden','Kış bahçesi',1,2], ['lighting','Meydan ışıkları',1,3],
  ['penguin','Penguen',2,0], ['rabbit','Tavşan',2,0], ['fox','Tilki',2,2], ['fawn','Yavru geyik',2,3], ['bird','Kış kuşu',2,1],
  ['paint','Pastel araç boyası',3,0], ['cabin','Panoramik kabin',3,2], ['trim','Pirinç kaplama',3,3],
  ['crystal','Kristal süs',4,3], ['star','Kış yıldızı',4,2], ['bell','İşlemeli çan',4,1], ['ribbon','İpek kurdele',4,0],
  ['lights','Işık zinciri',4,2], ['ball','Renkli top',4,0]
] as const;

export interface WinterReward {
  id: string;
  kind: typeof designs[number][0];
  label: string;
  category: number;
  tier: number;
  variant: boolean;
  color: string;
}
export const WINTER_REWARDS: WinterReward[] = [false, true].flatMap((variant) =>
  designs.map(([kind, label, category, tier], index) => ({
    id: variant ? kind + '-dusk' : kind, kind, label: variant ? label + ' · Alacakaranlık' : label,
    category, tier, variant, color: (variant ? ['#A89CC5','#B993AD','#8BA8BD','#B69A80'] :
      ['#CC9396','#82AC9D','#D3AD79','#8BABBD'])[index % 4]
  })));
const rewardsById = new Map(WINTER_REWARDS.map((item) => [item.id, item]));
export const getWinterReward = (id?: string | null) => id ? rewardsById.get(id) : undefined;
export const rewardSlot = (item: WinterReward): string =>
  item.category === 2 ? 'animal' : item.category === 1 ? 'village' : item.category === 4 ? 'tree' : item.kind;

export function setSnowmanReward(cosmetics: Record<string, string> | undefined, item: WinterReward, equipped: boolean) {
  const result = { ...cosmetics };
  if (!equipped) delete result[item.kind];
  else {
    result[item.kind] = item.id;
    if (item.kind === 'bow') delete result.scarf;
    if (item.kind === 'scarf') delete result.bow;
  }
  return result;
}

export interface WinterCollection { unlocked: string[]; active: Record<string, string> }

export function sanitizeWinterCollection(raw: Partial<WinterCollection> | undefined): WinterCollection {
  const unlocked = Array.isArray(raw?.unlocked) ? [...new Set(raw.unlocked.filter((id) => rewardsById.has(id)))] : [];
  const active: Record<string, string> = {};
  for (const [slot, id] of Object.entries(raw?.active ?? {})) {
    const item = getWinterReward(id);
    if (item && item.category !== 0 && unlocked.includes(id) && rewardSlot(item) === slot) active[slot] = id;
  }
  return { unlocked, active };
}

export function sanitizeSnowmanRewards(raw: Record<string, string> | undefined, unlocked: readonly string[]): Record<string, string> {
  const equipped: Record<string, string> = {};
  for (const [slot, id] of Object.entries(raw ?? {})) {
    const item = getWinterReward(id);
    if (item?.category === 0 && item.kind === slot && unlocked.includes(id)) equipped[slot] = id;
  }
  return equipped;
}

/** Weights apply to available tiers. The second palette unlocks once all original designs are collected. */
export function rollWinterReward(unlocked: readonly string[], random = Math.random): WinterReward | undefined {
  const obtained = new Set(unlocked);
  const missing = WINTER_REWARDS.filter((item) => !obtained.has(item.id));
  const variants = !missing.some((item) => !item.variant);
  const tiers = RARITIES.map((_, tier) => missing.filter((item) => item.variant === variants && item.tier === tier));
  const total = tiers.reduce((sum, tier, index) => sum + (tier.length ? REWARD_WEIGHTS[index] : 0), 0);
  if (!total) return;
  let roll = random() * total;
  for (const [index, tier] of tiers.entries()) {
    if (!tier.length) continue;
    roll -= REWARD_WEIGHTS[index];
    if (roll < 0) return tier[Math.floor(random() * tier.length)];
  }
}
