import React from 'react';
import type { SystemRuntimeState } from '../../shared/types';
import type { ThemePalette } from '../themes/themes';

interface FloatingDockProps {
  theme: ThemePalette;
  snowReserve: number;
  groundSnow: number;
  runtime: SystemRuntimeState;
  settingsOpen: boolean;
  treeOpen: boolean;
  rewardsOpen: boolean;
  onToggleTree: () => void;
  onToggleRewards: () => void;
  onSpawnSnowball: () => void;
  onTogglePause: () => void;
  onToggleSettings: () => void;
}

export const FloatingDock = React.memo(function FloatingDock({
  theme,
  snowReserve,
  groundSnow,
  runtime,
  settingsOpen,
  treeOpen, rewardsOpen, onToggleTree, onToggleRewards,
  onSpawnSnowball,
  onTogglePause,
  onToggleSettings
}: FloatingDockProps) {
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
        title={`Rezervde ${snowReserve} birim, zeminde toplanabilir ${groundSnow} birim kar var. Düğme rezervden 3 birim kullanır.`}
      >
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8M8 4l2 2 2-2M8 16l2-2 2 2" />
        </svg> {snowReserve}
      </span>
      <span className="ground-snow-badge" title="Zeminde toplanabilir kar" aria-label={`Zeminde ${groundSnow} birim kar`}>
        Zemin <strong>{groundSnow}</strong>
      </span>

      <button
        type="button" className="dock-btn ornament-toggle" title="Ağaç süsleri" aria-label="Ağaç süsleri"
        aria-expanded={treeOpen} onClick={onToggleTree}
        style={{ background: treeOpen ? theme.uiAccent : theme.uiAccentSoft, color: treeOpen ? '#fff' : theme.uiText }}>
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M10 2 5 8h2l-4 5h14l-4-5h2L10 2Zm0 11v5" />
        </svg>
      </button>
      <button
        type="button" className="dock-btn winter-toggle" title="Kış koleksiyonu" aria-label="Kış koleksiyonu"
        aria-expanded={rewardsOpen} onClick={onToggleRewards}
        style={{ background: rewardsOpen ? theme.uiAccent : theme.uiAccentSoft, color: rewardsOpen ? '#fff' : theme.uiText }}>
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M3 7h14v10H3zM2 5h16v3H2zM10 5v12M10 5C4 6 5 1 8 2l2 3Zm0 0c6 1 5-4 2-3l-2 3Z" />
        </svg>
      </button>
      <button
        type="button"
        className="dock-btn spawn-ball"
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
        aria-label={runtime.paused ? 'Devam Et' : 'Duraklat'}
        aria-pressed={runtime.paused}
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
        aria-label="SnowScape Ayarları"
        aria-expanded={settingsOpen}
      >
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14M7 3v4m6 1v4m-5 1v4" />
        </svg>
      </button>
    </div>
  );
});
