import fs from 'node:fs';
import path from 'node:path';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  net,
  protocol,
  screen,
  session,
  Tray
} from 'electron';
import { pathToFileURL } from 'node:url';
import type { DisplayMetrics, SnowScapeState, SystemRuntimeState } from '../shared/types';
import { loadPersistedState, savePersistedState } from './storage';

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const ALLOWED_WALLPAPER_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'snowscape-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let lastIgnoreMouse = true;
let wallpaperDialogOpen = false;
let approvedWallpaperPath: string | null = null;
let runtimeState: SystemRuntimeState = {
  paused: false,
  hidden: false
};
let cachedState: SnowScapeState | null = null;
let saveTimer: NodeJS.Timeout | null = null;

function flushState(): void {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  if (cachedState && !savePersistedState(cachedState)) {
    console.error('SnowScape: yerel kayıt yazılamadı.');
  }
}

function resolveAssetPath(...segments: string[]): string {
  if (app.isPackaged) {
    const packedPath = path.join(process.resourcesPath, ...segments);
    if (fs.existsSync(packedPath)) return packedPath;
    return path.join(app.getAppPath(), ...segments);
  }
  return path.join(process.cwd(), ...segments);
}

function getPrimaryMetrics(): DisplayMetrics {
  const display = screen.getPrimaryDisplay();
  return {
    width: display.workArea.width,
    height: display.workArea.height,
    x: display.workArea.x,
    y: display.workArea.y,
    scaleFactor: display.scaleFactor
  };
}

function broadcastRuntimeState(): void {
  mainWindow?.webContents.send('snowscape:runtime-state-changed', runtimeState);
  refreshTrayMenu();
}

function syncWindowBounds(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const metrics = getPrimaryMetrics();
  mainWindow.setBounds({
    x: metrics.x,
    y: metrics.y,
    width: metrics.width,
    height: metrics.height
  });
  mainWindow.webContents.send('snowscape:display-metrics-changed', metrics);
}

function applyAlwaysOnTop(enabled: boolean): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setAlwaysOnTop(enabled, enabled ? 'floating' : 'normal');
}

function applyAutoStart(enabled: boolean): void {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({
    openAtLogin: enabled,
    openAsHidden: false
  });
}

function togglePause(): SystemRuntimeState {
  runtimeState = { ...runtimeState, paused: !runtimeState.paused };
  broadcastRuntimeState();
  return runtimeState;
}

function toggleHide(): SystemRuntimeState {
  runtimeState = { ...runtimeState, hidden: !runtimeState.hidden };
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (runtimeState.hidden) {
      mainWindow.hide();
    } else {
      mainWindow.showInactive();
      syncWindowBounds();
    }
  }
  broadcastRuntimeState();
  return runtimeState;
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const settings = cachedState?.settings;
  const menu = Menu.buildFromTemplate([
    { label: 'SnowScape — Kış Masaüstü Dünyası', enabled: false },
    { type: 'separator' },
    {
      label: runtimeState.paused ? 'Devam Et' : 'Duraklat',
      click: () => togglePause()
    },
    {
      label: runtimeState.hidden ? 'Masaüstünde Göster' : 'Gizle',
      click: () => toggleHide()
    },
    {
      label: 'Ayarları Aç',
      click: () => {
        if (runtimeState.hidden) toggleHide();
        mainWindow?.webContents.send('snowscape:tray-action', 'open-settings');
      }
    },
    {
      label: 'Yeni Kar Topu Bırak',
      click: () => {
        if (runtimeState.hidden) toggleHide();
        if (runtimeState.paused) togglePause();
        mainWindow?.webContents.send('snowscape:tray-action', 'spawn-snowball');
      }
    },
    { type: 'separator' },
    {
      label: 'Her Zaman Üstte',
      type: 'checkbox',
      checked: Boolean(settings?.alwaysOnTop),
      click: (item) => {
        applyAlwaysOnTop(item.checked);
        if (cachedState) {
          cachedState.settings.alwaysOnTop = item.checked;
          savePersistedState(cachedState);
        }
        mainWindow?.webContents.send('snowscape:tray-action', 'open-settings');
      }
    },
    {
      label: 'Windows Başlangıcında Çalıştır',
      type: 'checkbox',
      checked: Boolean(settings?.autoStart),
      click: (item) => {
        applyAutoStart(item.checked);
        if (cachedState) {
          cachedState.settings.autoStart = item.checked;
          savePersistedState(cachedState);
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: () => {
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function createTray(): void {
  const iconPath = resolveAssetPath('build', 'icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('SnowScape — İnteraktif Kış Dünyası');
  tray.on('click', () => {
    if (runtimeState.hidden) {
      toggleHide();
    } else {
      mainWindow?.webContents.send('snowscape:tray-action', 'open-settings');
    }
  });
  refreshTrayMenu();
}

function createOverlayWindow(): void {
  const metrics = getPrimaryMetrics();
  mainWindow = new BrowserWindow({
    x: metrics.x,
    y: metrics.y,
    width: metrics.width,
    height: metrics.height,
    transparent: true,
    frame: false,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: isDev
    }
  });

  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  lastIgnoreMouse = true;

  if (cachedState?.settings.alwaysOnTop) {
    applyAlwaysOnTop(true);
  }

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) return;
    if (targetUrl.startsWith('file://')) return;
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    if (!runtimeState.hidden) {
      mainWindow?.showInactive();
    }
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  const overlay = mainWindow;
  const cursorTimer = setInterval(() => {
    if (wallpaperDialogOpen || overlay.isDestroyed() || !overlay.isVisible()) return;
    const cursor = screen.getCursorScreenPoint();
    const bounds = overlay.getBounds();
    overlay.webContents.send('snowscape:overlay-cursor', cursor.x - bounds.x, cursor.y - bounds.y);
  }, 50);
  mainWindow.on('closed', () => {
    clearInterval(cursorTimer);
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('snowscape:load-state', () => {
    cachedState ??= loadPersistedState();
    approvedWallpaperPath = cachedState.settings.customWallpaperPath;
    refreshTrayMenu();
    return cachedState;
  });

  ipcMain.handle('snowscape:save-state', (_event, nextState: SnowScapeState) => {
    cachedState = nextState;
    approvedWallpaperPath = nextState.settings.customWallpaperPath;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushState, 250);
    refreshTrayMenu();
    return true;
  });

  ipcMain.on('snowscape:set-ignore-mouse', (_event, ignore: boolean) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const nextIgnore = Boolean(ignore);
    if (nextIgnore === lastIgnoreMouse) return;
    lastIgnoreMouse = nextIgnore;
    if (wallpaperDialogOpen) return;
    if (nextIgnore) {
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      mainWindow.setIgnoreMouseEvents(false);
    }
  });

  ipcMain.handle('snowscape:pick-wallpaper', async () => {
    const overlay = mainWindow;
    if (!overlay || wallpaperDialogOpen) return null;
    wallpaperDialogOpen = true;
    overlay.setIgnoreMouseEvents(false);
    let result;
    try {
      result = await dialog.showOpenDialog(overlay, {
        title: 'Özel Arka Plan Görseli Seç',
        properties: ['openFile'],
        filters: [{ name: 'Görseller', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
      });
    } finally {
      wallpaperDialogOpen = false;
      if (!overlay.isDestroyed() && lastIgnoreMouse) overlay.setIgnoreMouseEvents(true, { forward: true });
    }
    if (result.canceled || result.filePaths.length === 0) return null;
    const selected = path.resolve(result.filePaths[0]);
    const ext = path.extname(selected).toLowerCase();
    if (!ALLOWED_WALLPAPER_EXTS.has(ext)) return null;
    approvedWallpaperPath = selected;
    const cacheBuster = Date.now();
    return {
      path: selected,
      url: `snowscape-media://wallpaper/image${ext}?v=${cacheBuster}`
    };
  });

  ipcMain.handle('snowscape:clear-wallpaper', () => {
    approvedWallpaperPath = null;
    return true;
  });

  ipcMain.handle('snowscape:set-autostart', (_event, enabled: boolean) => {
    applyAutoStart(Boolean(enabled));
    return true;
  });

  ipcMain.handle('snowscape:set-always-on-top', (_event, enabled: boolean) => {
    applyAlwaysOnTop(Boolean(enabled));
    return true;
  });

  ipcMain.handle('snowscape:get-display-metrics', () => getPrimaryMetrics());
  ipcMain.handle('snowscape:get-runtime-state', () => runtimeState);
  ipcMain.handle('snowscape:toggle-pause', () => togglePause());
  ipcMain.handle('snowscape:toggle-hide', () => toggleHide());
  ipcMain.handle('snowscape:quit', () => app.quit());
}

const gotSingleInstance = app.requestSingleInstanceLock();
if (!gotSingleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (runtimeState.hidden) toggleHide();
    mainWindow?.webContents.send('snowscape:tray-action', 'open-settings');
  });

  app.whenReady().then(() => {
    cachedState ??= loadPersistedState();
    approvedWallpaperPath = cachedState.settings.customWallpaperPath;

    if (!isDev) {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: snowscape-media:; font-src 'self' data:;"
            ]
          }
        });
      });
    }

    protocol.handle('snowscape-media', (request) => {
      if (!approvedWallpaperPath || !fs.existsSync(approvedWallpaperPath)) {
        return new Response('Not found', { status: 404 });
      }
      const reqUrl = new URL(request.url);
      if (reqUrl.hostname !== 'wallpaper') {
        return new Response('Forbidden', { status: 403 });
      }
      return net.fetch(pathToFileURL(approvedWallpaperPath).toString());
    });

    registerIpcHandlers();
    createOverlayWindow();
    createTray();

    screen.on('display-metrics-changed', syncWindowBounds);
    screen.on('display-added', syncWindowBounds);
    screen.on('display-removed', syncWindowBounds);
  });

  app.on('before-quit', flushState);

  app.on('window-all-closed', () => {
    // Keep app controlled by explicit Quit in tray or HUD
    app.quit();
  });
}
