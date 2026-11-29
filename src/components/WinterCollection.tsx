import { useState } from 'react';
import { CATEGORIES, RARITIES, WINTER_REWARDS, rewardSlot, type WinterReward } from '../../shared/winterCollection';
import type { SnowScapeState } from '../../shared/types';

export function WinterCollection({ state, onEquip, onClose }: {
  state: SnowScapeState;
  onEquip: (item: WinterReward, snowmanId: string) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(0);
  const [character, setCharacter] = useState('');
  const target = state.snowmen.find((item) => item.id === character) ?? state.snowmen[0];
  const collection = state.winterCollection;
  const showVariants = WINTER_REWARDS.every((item) => item.variant || collection.unlocked.includes(item.id));
  const items = WINTER_REWARDS.filter((item) => item.category === category && (!item.variant || showVariants));
  return <section className="glass-panel interactive-ui ornament-panel winter-panel" aria-label="Kış koleksiyonu">
    <header className="panel-header">
      <h2 className="panel-title">Kış koleksiyonu · {collection.unlocked.length}/{WINTER_REWARDS.length}</h2>
      <button className="icon-close-btn" onClick={onClose} aria-label="Koleksiyonu kapat">×</button>
    </header>
    <nav className="winter-tabs" aria-label="Koleksiyon kategorileri">
      {CATEGORIES.map((label, index) => <button key={label} type="button" className="chip-btn"
        aria-pressed={index === category} onClick={() => setCategory(index)}>{label}</button>)}
    </nav>
    {category === 0 && (target ? <label className="winter-target">Kardan adam
      <select value={target.id} onChange={(event) => setCharacter(event.target.value)}>
        {state.snowmen.map((item, index) => <option key={item.id} value={item.id}>{item.customization.name || `Kardan adam ${index + 1}`}</option>)}
      </select>
    </label> : <p>Bu ödülleri kullanmak için bir kardan adam oluştur.</p>)}
    <div className="winter-items">
      {items.map((item) => {
        const unlocked = collection.unlocked.includes(item.id);
        const equipped = (category === 0 ? target?.customization.cosmetics?.[item.kind] :
          collection.active[rewardSlot(item)]) === item.id;
        return <button key={item.id} type="button" className="chip-btn winter-reward"
          data-reward={item.id} disabled={!unlocked || (category === 0 && !target)}
          aria-pressed={equipped} onClick={() => onEquip(item, target?.id ?? '')}>
          <i aria-hidden="true" style={{ background: item.color }} />
          <span>{item.label}<small>{RARITIES[item.tier]} · {equipped ? 'Kullanımda' : unlocked ? 'Kazanıldı' : 'Kilitli'}</small></span>
        </button>;
      })}
    </div>
  </section>;
}
