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

interface SnowmanCustomizerProps {
  snowman: SnowmanData;
  anchorX: number;
  anchorY: number;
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

export const SnowmanCustomizer: React.FC<SnowmanCustomizerProps> = ({
  snowman,
  anchorX,
  anchorY,
  screenWidth,
  screenHeight,
  theme,
  onUpdate,
  onDelete,
  onClose
}) => {
  const panelW = 308;
  const panelH = 440;
  const left = Math.max(14, Math.min(screenWidth - panelW - 14, anchorX + 58 > screenWidth - panelW ? anchorX - panelW - 58 : anchorX + 58));
  const top = Math.max(14, Math.min(screenHeight - panelH - 18, anchorY - panelH * 0.65));

  const c = snowman.customization;

  const chipStyle = (active: boolean): React.CSSProperties => ({
    background: active ? theme.uiAccent : theme.uiAccentSoft,
    color: active ? '#FFFFFF' : theme.uiText,
    borderColor: active ? theme.uiAccent : theme.uiBorder
  });

  return (
    <div
      className="interactive-ui glass-panel customizer-popover"
      style={{
        left,
        top,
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

      <div className="section-label" style={{ color: theme.uiMuted }}>
        Şapka
      </div>
      <div className="chip-grid">
        {HAT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.hat === opt.value)}
            onClick={() => onUpdate(snowman.id, { customization: { hat: opt.value } })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="section-label" style={{ color: theme.uiMuted }}>
        Yüz İfadesi
      </div>
      <div className="chip-grid">
        {FACE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.face === opt.value)}
            onClick={() => onUpdate(snowman.id, { customization: { face: opt.value } })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="section-label" style={{ color: theme.uiMuted }}>
        Kıyafet ve Renk
      </div>
      <div className="chip-grid">
        {OUTFIT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.outfit === opt.value)}
            onClick={() => onUpdate(snowman.id, { customization: { outfit: opt.value } })}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="swatch-row">
        {OUTFIT_PALETTE.map((hex) => (
          <button
            key={hex}
            type="button"
            className={`swatch-btn ${c.outfitColor === hex ? 'active' : ''}`}
            style={{ backgroundColor: hex }}
            onClick={() => onUpdate(snowman.id, { customization: { outfitColor: hex } })}
            title="Renk seç"
          />
        ))}
      </div>

      <div className="section-label" style={{ color: theme.uiMuted }}>
        Aksesuar
      </div>
      <div className="chip-grid">
        {ACCESSORY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="chip-btn"
            style={chipStyle(c.accessory === opt.value)}
            onClick={() => onUpdate(snowman.id, { customization: { accessory: opt.value } })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="slider-row" style={{ marginTop: 12 }}>
        <div className="slider-head">
          <span>Boyut</span>
          <span>{Math.round(snowman.scale * 100)}%</span>
        </div>
        <input
          type="range"
          className="slider-input"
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
