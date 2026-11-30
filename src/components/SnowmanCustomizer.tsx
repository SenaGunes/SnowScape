import { GIFT_REWARDS, type GiftReward } from '../../shared/giftRewards';
import { WINTER_REWARDS, setSnowmanReward, type WinterReward } from '../../shared/winterCollection';
import React from 'react';
import type {
  AccessoryType,
  FaceExpression,
  HatType,
  OutfitType,
  SnowmanCustomization,
  SnowmanData
} from '../../shared/types';
import { OUTFIT_PALETTE, type ThemePalette } from '../themes/themes';

import { SnowmanSystem } from '../engine/SnowmanRenderer';

const previewRenderer = new SnowmanSystem();

export function CharacterPreview({ snowman, theme }: Pick<SnowmanCustomizerProps, 'snowman' | 'theme'>) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 72, 72);
    previewRenderer.drawPreview(ctx, snowman, theme);
  }, [snowman, theme]);

  return <canvas ref={canvas} width={144} height={144} className="character-preview" aria-hidden="true" />;
}

interface SnowmanCustomizerProps {
  snowman: SnowmanData;
  giftRewards: readonly GiftReward[];
  winterRewards: readonly string[];
  onEquipReward: (item: WinterReward) => void;
  anchorX: number;
  anchorY: number;
  anchorRadius: number;
  screenWidth: number;
  screenHeight: number;
  theme: ThemePalette;
  onUpdate: (
    id: string,
    patch: Omit<Partial<SnowmanData>, 'customization'> & { customization?: Partial<SnowmanCustomization> }
  ) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const HAT_OPTIONS: { value: HatType; label: string }[] = [
  { value: 'none', label: 'Yok' },
  { value: 'beanie', label: 'Bere' },
  { value: 'santa', label: 'Noel Baba' },
  { value: 'tophat', label: 'Silindir' }
];

const FACE_OPTIONS: { value: FaceExpression; label: string }[] = [
  { value: 'classic', label: 'Klasik' },
  { value: 'happy', label: 'Mutlu' },
  { value: 'sleepy', label: 'Uykulu' },
  { value: 'surprised', label: 'Şaşkın' }
];

const OUTFIT_OPTIONS: { value: OutfitType; label: string }[] = [
  { value: 'none', label: 'Yok' },
  { value: 'scarf', label: 'Atkı' },
  { value: 'sweater', label: 'Kazak' },
  { value: 'coat', label: 'Mont' },
  { value: 'bowtie', label: 'Papyon' },
  { value: 'tuxedo', label: 'Smokin' }
];

const ACCESSORY_OPTIONS: { value: AccessoryType; label: string }[] = [
  { value: 'none', label: 'Yok' },
  { value: 'broom', label: 'Süpürge' },
  { value: 'mittens', label: 'Eldiven' },
  { value: 'cocoa', label: 'Kakao' },
  { value: 'flower', label: 'Çiçek' },
  { value: 'gift', label: 'Hediye' }
];

const GROUPS = ['Yüz ve şapka', 'Kıyafet', 'Renk ve desen', 'Aksesuar'] as const;
const REWARD_GROUP: Partial<Record<WinterReward['kind'], number>> = {
  hat: 0, face: 0, bow: 1, scarf: 1, pattern: 2, earmuffs: 3, glasses: 3
};

export const SnowmanCustomizer: React.FC<SnowmanCustomizerProps> = ({
  snowman,
  giftRewards,
  winterRewards,
  onEquipReward,
  anchorX,
  anchorY,
  anchorRadius,
  screenWidth,
  screenHeight,
  theme,
  onUpdate,
  onDelete,
  onClose
}) => {
  const [group, setGroup] = React.useState(0);
  const panelW = Math.min(308, screenWidth - 24);
  const panelH = Math.max(1, Math.min(490, screenHeight - 82));
  const gap = anchorRadius + 14;
  const rightRoom = screenWidth - 12 - anchorX - gap;
  const leftRoom = anchorX - gap - 12;
  const side = rightRoom >= panelW && rightRoom >= leftRoom ? 'right' : leftRoom >= panelW ? 'left' : 'above';
  const preferredX = side === 'right' ? anchorX + gap : side === 'left' ? anchorX - gap - panelW : anchorX - panelW / 2;
  const left = Math.max(12, Math.min(screenWidth - panelW - 12, preferredX));
  const preferredY = side === 'above' ? anchorY - gap - panelH : anchorY - panelH * .55;
  const top = Math.max(12, Math.min(screenHeight - panelH - 70, preferredY));

  const c = snowman.customization;
  const base = (patch: Partial<SnowmanCustomization>, slots: string[]) => {
    if (!c.cosmetics || !slots.some((slot) => c.cosmetics?.[slot])) return patch;
    const cosmetics = { ...c.cosmetics };
    for (const slot of slots) delete cosmetics[slot];
    return { ...patch, cosmetics };
  };
  const hats = [...HAT_OPTIONS];
  const outfits = [...OUTFIT_OPTIONS];
  const accessories = [...ACCESSORY_OPTIONS];
  const styles = WINTER_REWARDS.filter((item) => REWARD_GROUP[item.kind] === group && winterRewards.includes(item.id));
  for (const reward of giftRewards) {
    const label = GIFT_REWARDS[reward].label;
    if (reward === 'frost-cap') hats.push({ value: reward, label });
    else if (reward === 'winter-scarf') outfits.push({ value: reward, label });
    else accessories.push({ value: reward, label });
  }

  const chipStyle = (active: boolean): React.CSSProperties => ({
    background: active ? theme.uiAccent : theme.uiAccentSoft,
    color: active ? '#FFFFFF' : theme.uiText,
    borderColor: active ? theme.uiAccent : theme.uiBorder
  });

  return (
    <div
      className="interactive-ui glass-panel customizer-popover"
      data-placement={side}
      style={{
        width: panelW,
        left,
        top,
        maxHeight: panelH,
        background: theme.uiGlass,
        border: `1px solid ${theme.uiBorder}`,
        color: theme.uiText
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="panel-header">
        <h3 className="panel-title">Kardan Adamı Kişiselleştir</h3>
        <button
          type="button"
          className="icon-close-btn"
          style={{ background: theme.uiAccentSoft, color: theme.uiText }}
          onClick={onClose}
          title="Kapat"
        >
          ✕
        </button>
      </div>

      <input
        type="text"
        className="text-input"
        aria-label="Kardan adamın ismi"
        placeholder="İsim ver (ör. Pamuk)..."
        maxLength={24}
        value={c.name}
        style={{
          background: 'rgba(255,255,255,0.72)',
          border: `1px solid ${theme.uiBorder}`,
          color: theme.uiText
        }}
        onChange={(e) => onUpdate(snowman.id, { customization: { name: e.target.value } })}
      />

      <nav className="winter-tabs customizer-tabs" aria-label="Kişiselleştirme kategorileri">
        {GROUPS.map((label, index) => <button key={label} type="button" className="chip-btn"
          aria-pressed={index === group} onClick={() => setGroup(index)}>{label}</button>)}
      </nav>
      {group === 0 && <>
      <div className="section-label" style={{ color: theme.uiMuted }}>
        Şapka
      </div>
      <div className="character-grid" role="group" aria-label="Şapka">
        {hats.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.hat === opt.value)}
            aria-pressed={c.hat === opt.value}
            onClick={() => onUpdate(snowman.id, { customization: base({ hat: opt.value }, ['hat']) })}
          >
            <CharacterPreview snowman={{ ...snowman, customization: { ...c, ...base({ hat: opt.value }, ['hat']) } }} theme={theme} />
            {opt.label}
          </button>
        ))}
      </div>

      <div className="section-label" style={{ color: theme.uiMuted }}>
        Yüz İfadesi
      </div>
      <div className="character-grid" role="group" aria-label="Yüz İfadesi">
        {FACE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.face === opt.value)}
            aria-pressed={c.face === opt.value}
            onClick={() => onUpdate(snowman.id, { customization: base({ face: opt.value }, ['face']) })}
          >
            <CharacterPreview snowman={{ ...snowman, customization: { ...c, ...base({ face: opt.value }, ['face']) } }} theme={theme} />
            {opt.label}
          </button>
        ))}
      </div>

      </>}
      {group === 1 && <>
      <div className="section-label" style={{ color: theme.uiMuted }}>
        Kıyafet
      </div>
      <div className="character-grid" role="group" aria-label="Kıyafet">
        {outfits.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.outfit === opt.value)}
            aria-pressed={c.outfit === opt.value}
            onClick={() => onUpdate(snowman.id, { customization: base({ outfit: opt.value }, ['bow','scarf']) })}
          >
            <CharacterPreview snowman={{ ...snowman, customization: { ...c, ...base({ outfit: opt.value }, ['bow','scarf']) } }} theme={theme} />
            {opt.label}
          </button>
        ))}
      </div>

      </>}
      {group === 2 && <>
      <div className="winter-color-row">
        <label>Kıyafet rengi <input type="color" value={c.outfitColor}
          onChange={(e) => onUpdate(snowman.id, { customization: { outfitColor: e.target.value } })} /></label>
        <label>Düğme rengi <input type="color" value={c.buttonColor ?? '#6B6378'}
          onChange={(e) => onUpdate(snowman.id, { customization: { buttonColor: e.target.value } })} /></label>
        <label>Aksesuar rengi <input type="color" value={c.accessoryColor ?? c.outfitColor}
          onChange={(e) => onUpdate(snowman.id, { customization: { accessoryColor: e.target.value } })} /></label>
      </div>
      <div className="swatch-row">
        {OUTFIT_PALETTE.map((hex) => (
          <button
            key={hex}
            type="button"
            className={`swatch-btn ${c.outfitColor === hex ? 'active' : ''}`}
            style={{ backgroundColor: hex }}
            onClick={() => onUpdate(snowman.id, { customization: { outfitColor: hex } })}
            aria-label={`Kıyafet rengi ${hex}`}
            aria-pressed={c.outfitColor === hex}
            title="Renk seç"
          />
        ))}
      </div>

      </>}
      {group === 3 && <>
      <div className="section-label" style={{ color: theme.uiMuted }}>
        Aksesuar
      </div>
      <div className="character-grid" role="group" aria-label="Aksesuar">
        {accessories.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.accessory === opt.value)}
            aria-pressed={c.accessory === opt.value}
            onClick={() => onUpdate(snowman.id, { customization: { accessory: opt.value } })}
          >
            <CharacterPreview snowman={{ ...snowman, customization: { ...c, accessory: opt.value } }} theme={theme} />
            {opt.label}
          </button>
        ))}
      </div>
      </>}

      {styles.length > 0 && <>
        <div className="section-label">Koleksiyon stilleri</div>
        <div className="character-grid">
          {styles.map((item) =>
            <button type="button" key={item.id} className="chip-btn" aria-pressed={c.cosmetics?.[item.kind] === item.id}
              onClick={() => onEquipReward(item)}>
              <CharacterPreview snowman={{ ...snowman, customization: {
                ...c, cosmetics: setSnowmanReward(c.cosmetics, item, true)
              } }} theme={theme} />
              {item.label}
            </button>)}
        </div>
      </>}
      <div className="slider-row" style={{ marginTop: 12 }}>
        <div className="slider-head">
          <span>Boyut</span>
          <span>{Math.round(snowman.scale * 100)}%</span>
        </div>
        <input
          type="range"
          className="slider-input"
          aria-label="Kardan adam boyutu"
          min={0.7}
          max={1.45}
          step={0.05}
          value={snowman.scale}
          onChange={(e) => onUpdate(snowman.id, { scale: Number(e.target.value) })}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
        <span style={{ fontSize: 11.5, color: theme.uiMuted }}>Taşımak için sürükleyin</span>
        <button
          type="button"
          className="chip-btn"
          style={{ background: '#F7D7DF', color: '#7D4252', borderColor: '#E8B7C4' }}
          onClick={() => onDelete(snowman.id)}
        >
          Kardan Adamı Sil
        </button>
      </div>
    </div>
  );
};
