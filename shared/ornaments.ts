export const ORNAMENT_KINDS = ['ball', 'ribbon', 'lights', 'bell', 'cane', 'star'] as const;
export const ORNAMENT_LABELS = ['Renkli top', 'Kurdele', 'Işık zinciri', 'Çan', 'Şeker bastonu', 'Yıldız'];
export const ORNAMENT_COUNT = ORNAMENT_KINDS.length * 2;

export interface OrnamentCollection {
  unlocked: number[];
  placed: (number | null)[];
}

export function sanitizeOrnaments(raw: Partial<OrnamentCollection> | undefined): OrnamentCollection {
  const unlocked = Array.isArray(raw?.unlocked)
    ? Array.from(new Set(raw.unlocked.filter((id) => Number.isInteger(id) && id >= 0 && id < ORNAMENT_COUNT)))
    : [];
  const used = new Set<number>();
  const placed = Array.from({ length: ORNAMENT_COUNT }, (_, slot) => {
    const id = Array.isArray(raw?.placed) ? raw.placed[slot] : null;
    if (id == null || !unlocked.includes(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
  return { unlocked, placed };
}

export function unlockOrnament(collection: OrnamentCollection): number | undefined {
  for (let id = 0; id < ORNAMENT_COUNT; id++) {
    if (!collection.unlocked.includes(id)) return id;
  }
}

export function placeOrnament(collection: OrnamentCollection, id: number, slot: number): OrnamentCollection {
  if (!Number.isInteger(slot) || slot < 0 || slot >= ORNAMENT_COUNT ||
      collection.placed[slot] != null || !collection.unlocked.includes(id) || collection.placed.includes(id)) return collection;
  const placed = Array.from({ length: ORNAMENT_COUNT }, (_, index) => collection.placed[index] ?? null);
  placed[slot] = id;
  return { ...collection, placed };
}
