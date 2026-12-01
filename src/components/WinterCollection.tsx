import { memo, useEffect, useRef, useState } from 'react';
import { CATEGORIES, RARITIES, WINTER_REWARDS, rewardSlot, setSnowmanReward, type WinterReward } from '../../shared/winterCollection';
import { ORNAMENT_KINDS } from '../../shared/ornaments';
import type { SnowScapeState, SnowmanData } from '../../shared/types';
import type { ThemePalette } from '../themes/themes';
import { LivingWorld } from '../engine/LivingWorld';
import { PlowSystem } from '../engine/PlowSystem';
import { SceneRenderer } from '../engine/SceneRenderer';
import { SnowmanSystem } from '../engine/SnowmanRenderer';
import { drawOrnament } from '../engine/ornamentArt';

const sample: SnowmanData = {
  id: 'collection-preview', xRatio: .5, bottomOffset: 0, scale: 1, radii: [28, 20], createdAt: 0,
  customization: { name: '', hat: 'none', face: 'classic', outfit: 'none', outfitColor: '#97B6B9', accessory: 'none' }
};
let animals: LivingWorld | undefined;
let plows: PlowSystem | undefined;
let village: SceneRenderer | undefined;
const snowmen = new SnowmanSystem();

const RewardPreview = memo(function RewardPreview({ item, theme, target }: {
  item: WinterReward; theme: ThemePalette; target?: SnowmanData;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 72, 72);
    if (item.category === 0) {
      const base = target ?? sample;
      snowmen.drawPreview(ctx, { ...base, customization: {
        ...base.customization, cosmetics: setSnowmanReward(base.customization.cosmetics, item, true)
      } }, theme);
    } else if (item.category === 1) {
      (village ??= new SceneRenderer()).drawRewardPreview(ctx, item, theme);
    } else if (item.category === 2) {
      (animals ??= new LivingWorld()).drawRewardPreview(ctx, item);
    } else if (item.category === 3) {
      (plows ??= new PlowSystem()).drawRewardPreview(ctx, item, theme);
    } else {
      const index = ORNAMENT_KINDS.findIndex((kind) => kind === item.kind);
      drawOrnament(ctx, Math.max(0, index), 36, 36, 3.6, item);
    }
  }, [item, theme, target]);
  return <canvas width={144} height={144} ref={canvas} className="winter-reward-preview" aria-hidden="true" />;
});

export function WinterCollection({ state, theme, onEquip, onClose }: {
  state: SnowScapeState;
  theme: ThemePalette;
  onEquip: (item: WinterReward, snowmanId: string) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(0);
  const [character, setCharacter] = useState('');
  const target = state.snowmen.find((item) => item.id === character) ?? state.snowmen[0];
  const collection = state.winterCollection;
  const unlockedIds = new Set(collection.unlocked);
  const showVariants = WINTER_REWARDS.every((item) => item.variant || unlockedIds.has(item.id));
  const items = WINTER_REWARDS.filter((item) => item.category === category && (!item.variant || showVariants));
  const categoryCount = items.filter((item) => unlockedIds.has(item.id)).length;
  return <section className="glass-panel interactive-ui ornament-panel winter-panel" aria-label="Kış koleksiyonu">
    <header className="panel-header">
      <h2 className="panel-title">Kış koleksiyonu</h2>
      <button className="icon-close-btn" onClick={onClose} aria-label="Koleksiyonu kapat">×</button>
    </header>
    <div className="winter-progress">
      <progress aria-label="Koleksiyon ilerlemesi" value={collection.unlocked.length} max={WINTER_REWARDS.length} />
      <span>{collection.unlocked.length}/{WINTER_REWARDS.length}</span>
    </div>
    <nav className="winter-tabs" aria-label="Koleksiyon kategorileri">
      {CATEGORIES.map((label, index) => <button key={label} type="button" className="chip-btn"
        aria-pressed={index === category} onClick={() => setCategory(index)}>{label}</button>)}
    </nav>
    <div className="winter-category-count">{categoryCount}/{items.length} kazanıldı
      {!showVariants && <span title="İlk seri tamamlanınca açılır"> · İkinci palet kilitli</span>}
    </div>
    {category === 0 && (target ? <label className="winter-target">Kardan adam
      <select value={target.id} onChange={(event) => setCharacter(event.target.value)}>
        {state.snowmen.map((item, index) => <option key={item.id} value={item.id}>{item.customization.name || `Kardan adam ${index + 1}`}</option>)}
      </select>
    </label> : <p>Bu ödülleri kullanmak için bir kardan adam oluştur.</p>)}
    <div className="winter-items">
      {items.map((item) => {
        const unlocked = unlockedIds.has(item.id);
        const equipped = (category === 0 ? target?.customization.cosmetics?.[item.kind] :
          collection.active[rewardSlot(item)]) === item.id;
        return <button key={item.id} type="button" className="chip-btn winter-reward"
          data-reward={item.id} data-unlocked={unlocked} disabled={!unlocked || (category === 0 && !target)}
          aria-pressed={equipped} onClick={() => onEquip(item, target?.id ?? '')}>
          <RewardPreview item={item} theme={theme} target={category === 0 ? target : undefined} />
          <span>{item.label}<small><b className={`winter-tier winter-tier-${item.tier}`}>{RARITIES[item.tier]}</b>
            {equipped ? 'Kullanımda' : unlocked ? 'Kazanıldı' : 'Kilitli'}</small></span>
        </button>;
      })}
    </div>
  </section>;
}
