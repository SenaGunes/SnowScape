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
        title={`Elde ${Math.floor(snowReserve)} birim kar var. Bir kar topu 3 birim kullanır.`}
      >
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8M8 4l2 2 2-2M8 16l2-2 2 2" />
        </svg> {Math.floor(snowReserve)}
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
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d={runtime.paused ? 'M6 3.5 16 10 6 16.5Z' : 'M5 4h3v12H5zm7 0h3v12h-3z'} />
        </svg>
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
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14M7 3v4m6 1v4m-5 1v4" />
        </svg> Ayarlar
      </button>
    </div>
  );
};
