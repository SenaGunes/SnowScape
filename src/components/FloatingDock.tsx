import React from 'react';
import type { SystemRuntimeState } from '../../shared/types';
import type { ThemePalette } from '../themes/themes';

interface FloatingDockProps {
  theme: ThemePalette;
  snowReserve: number;
  runtime: SystemRuntimeState;
  settingsOpen: boolean;
  onSpawnSnowball: () => void;
  onTogglePause: () => void;
  onToggleSettings: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  theme,
  snowReserve,
  runtime,
  settingsOpen,
  onSpawnSnowball,
  onTogglePause,
  onToggleSettings
}) => {
  return (
    <div
      className="interactive-ui glass-panel floating-dock"
      style={{
        background: theme.uiGlass,
        border: `1px solid ${theme.uiBorder}`,
        color: theme.uiText
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span
        className="snow-reserve-badge"
        style={{ background: theme.uiAccentSoft, color: theme.uiText }}
        title="Kar küreme araçlarının topladığı kullanılabilir kar"
      >
        ❄ {Math.floor(snowReserve)}
      </span>

      <button
        type="button"
        className="dock-btn"
        style={{ background: theme.uiAccent, color: '#FFFFFF' }}
        onClick={onSpawnSnowball}
        title="Toplanan kardan yeni kar topu oluştur"
      >
        + Kar Topu
      </button>

      <button
        type="button"
        className="dock-btn"
        style={{ background: theme.uiAccentSoft, color: theme.uiText }}
        onClick={onTogglePause}
        title={runtime.paused ? 'Devam Et' : 'Duraklat'}
      >
        {runtime.paused ? '▶' : '⏸'}
      </button>

      <button
        type="button"
        className="dock-btn"
        style={{
          background: settingsOpen ? theme.uiAccent : theme.uiAccentSoft,
          color: settingsOpen ? '#FFFFFF' : theme.uiText
        }}
        onClick={onToggleSettings}
        title="SnowScape Ayarları"
      >
        ⚙ Ayarlar
      </button>
    </div>
  );
};
