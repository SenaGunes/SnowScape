import { contextBridge, ipcRenderer } from 'electron';
import type {
  DisplayMetrics,
  SnowScapeState,
  SystemRuntimeState
} from '../shared/types';

export type TrayAction = 'open-settings' | 'spawn-snowball';

export interface SnowScapeBridge {
  loadState: () => Promise<SnowScapeState>;
  saveState: (state: SnowScapeState) => Promise<boolean>;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  pickCustomWallpaper: () => Promise<{ url: string; path: string } | null>;
  clearCustomWallpaper: () => Promise<boolean>;
  setAutoStart: (enabled: boolean) => Promise<boolean>;
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  getDisplayMetrics: () => Promise<DisplayMetrics>;
  getRuntimeState: () => Promise<SystemRuntimeState>;
  togglePause: () => Promise<SystemRuntimeState>;
  toggleHide: () => Promise<SystemRuntimeState>;
  quitApp: () => Promise<void>;
  onOverlayCursor: (callback: (x: number, y: number) => void) => () => void;
  onDisplayMetricsChanged: (callback: (metrics: DisplayMetrics) => void) => () => void;
  onRuntimeStateChanged: (callback: (state: SystemRuntimeState) => void) => () => void;
  onTrayAction: (callback: (action: TrayAction) => void) => () => void;
}

const bridge: SnowScapeBridge = {
  loadState: () => ipcRenderer.invoke('snowscape:load-state'),
  saveState: (state) => ipcRenderer.invoke('snowscape:save-state', state),
  setIgnoreMouseEvents: (ignore) => {
    ipcRenderer.send('snowscape:set-ignore-mouse', Boolean(ignore));
  },
  pickCustomWallpaper: () => ipcRenderer.invoke('snowscape:pick-wallpaper'),
  clearCustomWallpaper: () => ipcRenderer.invoke('snowscape:clear-wallpaper'),
  setAutoStart: (enabled) => ipcRenderer.invoke('snowscape:set-autostart', Boolean(enabled)),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('snowscape:set-always-on-top', Boolean(enabled)),
  getDisplayMetrics: () => ipcRenderer.invoke('snowscape:get-display-metrics'),
  getRuntimeState: () => ipcRenderer.invoke('snowscape:get-runtime-state'),
  togglePause: () => ipcRenderer.invoke('snowscape:toggle-pause'),
  toggleHide: () => ipcRenderer.invoke('snowscape:toggle-hide'),
  quitApp: () => ipcRenderer.invoke('snowscape:quit'),
  onOverlayCursor: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, x: number, y: number) => callback(x, y);
    ipcRenderer.on('snowscape:overlay-cursor', listener);
    return () => ipcRenderer.removeListener('snowscape:overlay-cursor', listener);
  },
  onDisplayMetricsChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, metrics: DisplayMetrics) => callback(metrics);
    ipcRenderer.on('snowscape:display-metrics-changed', listener);
    return () => ipcRenderer.removeListener('snowscape:display-metrics-changed', listener);
  },
  onRuntimeStateChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, state: SystemRuntimeState) => callback(state);
    ipcRenderer.on('snowscape:runtime-state-changed', listener);
    return () => ipcRenderer.removeListener('snowscape:runtime-state-changed', listener);
  },
  onTrayAction: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, action: TrayAction) => callback(action);
    ipcRenderer.on('snowscape:tray-action', listener);
    return () => ipcRenderer.removeListener('snowscape:tray-action', listener);
  }
};

contextBridge.exposeInMainWorld('snowscape', bridge);
