import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_STATE,
  type SnowScapeSettings,
  type SnowScapeState,
  type SnowmanCustomization,
  type SnowmanData,
  type SystemRuntimeState
} from '../shared/types';
import { THEMES } from './themes/themes';
import { SceneRenderer } from './engine/SceneRenderer';
import { SnowEngine } from './engine/SnowEngine';
import { ParticleSystem } from './engine/ParticleSystem';
import { PlowSystem } from './engine/PlowSystem';
import { PhysicsWorld, type StackPreview } from './engine/PhysicsWorld';
import { SnowmanSystem } from './engine/SnowmanRenderer';
import { LivingWorld } from './engine/LivingWorld';
import { SoundEngine } from './engine/SoundEngine';
import { createSnowmanFromBalls, findStackTarget } from './engine/stacking';
import { FloatingDock } from './components/FloatingDock';
import { SnowmanCustomizer } from './components/SnowmanCustomizer';
import { SettingsDrawer } from './components/SettingsDrawer';

interface DragSnowmanState {
  id: string;
  startX: number;
  startY: number;
  origXRatio: number;
  origBottomOffset: number;
  moved: boolean;
}

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [state, setState] = useState<SnowScapeState>(DEFAULT_STATE);
  const [runtime, setRuntime] = useState<SystemRuntimeState>({ paused: false, hidden: false });
  const [selectedSnowmanId, setSelectedSnowmanId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });

  const stateRef = useRef(state);
  stateRef.current = state;
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const selectedIdRef = useRef(selectedSnowmanId);
  selectedIdRef.current = selectedSnowmanId;
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;

  const sceneRef = useRef<SceneRenderer | null>(null);
  const snowRef = useRef<SnowEngine | null>(null);
  const particlesRef = useRef<ParticleSystem | null>(null);
  const plowsRef = useRef<PlowSystem | null>(null);
  const physicsRef = useRef<PhysicsWorld | null>(null);
  const snowmenSysRef = useRef<SnowmanSystem | null>(null);
  const livingRef = useRef<LivingWorld | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const pointerRef = useRef({ x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 });
  const hoveredSnowmanRef = useRef<string | null>(null);
  const stackPreviewRef = useRef<StackPreview | null>(null);
  const dragSnowmanRef = useRef<DragSnowmanState | null>(null);
  const ignoreMouseRef = useRef<boolean>(true);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const reserveAccumRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const scheduleSave = useCallback((nextState: SnowScapeState) => {
    if (!window.snowscape) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void window.snowscape?.saveState(nextState);
    }, 400);
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<SnowScapeSettings>) => {
      setState((prev) => {
        const next: SnowScapeState = {
          ...prev,
          settings: { ...prev.settings, ...patch }
        };
        scheduleSave(next);
        return next;
      });
      if (typeof patch.alwaysOnTop === 'boolean') {
        void window.snowscape?.setAlwaysOnTop(patch.alwaysOnTop);
      }
      if (typeof patch.autoStart === 'boolean') {
        void window.snowscape?.setAutoStart(patch.autoStart);
      }
    },
    [scheduleSave]
  );

  const spawnSnowballFromReserve = useCallback(
    (x?: number, y?: number) => {
      const physics = physicsRef.current;
      const snow = snowRef.current;
      if (!physics || !snow) return;

      const cur = stateRef.current;
      if (cur.snowReserve < 3) {
        showToast('Yeterli kar birikmesini veya kar küreme araçlarını bekleyin ❄');
        return;
      }

      const spawnX = x ?? viewport.width * (0.35 + Math.random() * 0.3);
      const spawnY = y ?? Math.max(80, snow.getSurfaceY(spawnX, viewport.height) - 90);
      physics.spawnBall(spawnX, spawnY, 20, (Math.random() - 0.5) * 2.5, 0);
      soundRef.current?.playSnowPop();
      setState((prev) => {
        const next = { ...prev, snowReserve: Math.max(0, prev.snowReserve - 3) };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave, showToast, viewport.height, viewport.width]
  );

  // Initialize simulation engines once
  if (!sceneRef.current) sceneRef.current = new SceneRenderer();
  if (!snowRef.current) snowRef.current = new SnowEngine(window.innerWidth, window.innerHeight);
  if (!particlesRef.current) particlesRef.current = new ParticleSystem();
  if (!plowsRef.current) plowsRef.current = new PlowSystem();
  if (!physicsRef.current) physicsRef.current = new PhysicsWorld(window.innerWidth, window.innerHeight);
  if (!snowmenSysRef.current) snowmenSysRef.current = new SnowmanSystem();
  if (!livingRef.current) livingRef.current = new LivingWorld();
  if (!soundRef.current) soundRef.current = new SoundEngine();

  // Load persisted state & hook Electron IPC listeners
  useEffect(() => {
    const api = window.snowscape;
    if (!api) return;

    void api.loadState().then((loaded) => {
      setState(loaded);
      sceneRef.current?.setCustomWallpaper(loaded.settings.customWallpaperUrl);
    });
    void api.getRuntimeState().then(setRuntime);

    const unsubDisplay = api.onDisplayMetricsChanged((metrics) => {
      setViewport({ width: metrics.width, height: metrics.height });
      snowRef.current?.resize(metrics.width, metrics.height);
      physicsRef.current?.resize(metrics.width, metrics.height);
    });
    const unsubRuntime = api.onRuntimeStateChanged(setRuntime);
    const unsubTray = api.onTrayAction((action) => {
      if (action === 'open-settings') {
        setSettingsOpen(true);
      } else if (action === 'spawn-snowball') {
        spawnSnowballFromReserve();
      }
    });

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ width: w, height: h });
      snowRef.current?.resize(w, h);
      physicsRef.current?.resize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      unsubDisplay();
      unsubRuntime();
      unsubTray();
      window.removeEventListener('resize', handleResize);
      soundRef.current?.dispose();
    };
  }, [spawnSnowballFromReserve]);

  // Keep sound, wallpaper, and plow count synced with settings
  useEffect(() => {
    const s = state.settings;
    sceneRef.current?.setCustomWallpaper(s.customWallpaperUrl);
    plowsRef.current?.syncCount(s.plowCount, viewport.width);
    soundRef.current?.configure(s.soundEnabled && !runtime.paused && !runtime.hidden, s.soundVolume, s.windStrength);
  }, [state.settings, runtime.paused, runtime.hidden, viewport.width]);

  // Main render & simulation loop with 30/60 FPS cap
  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastTickTime = performance.now();

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      const { paused, hidden } = runtimeRef.current;
      if (paused || hidden) {
        lastFrameTime = now;
        lastTickTime = now;
        return;
      }

      const curState = stateRef.current;
      const targetInterval = 1000 / curState.settings.targetFps;
      if (now - lastFrameTime < targetInterval - 1) return;
      lastFrameTime = now;

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTickTime) / 1000));
      lastTickTime = now;

      const canvas = canvasRef.current;
      const scene = sceneRef.current;
      const snow = snowRef.current;
      const particles = particlesRef.current;
      const plows = plowsRef.current;
      const physics = physicsRef.current;
      const snowmenSys = snowmenSysRef.current;
      const living = livingRef.current;
      if (!canvas || !scene || !snow || !particles || !plows || !physics || !snowmenSys || !living) return;

      const dpr = curState.settings.lowPowerMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const width = viewport.width;
      const height = viewport.height;
      const pixelW = Math.floor(width * dpr);
      const pixelH = Math.floor(height * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const theme = THEMES[curState.settings.theme];

      // Update simulation systems
      snow.update(dt, curState.settings.snowDensity, curState.settings.windStrength, curState.settings.lowPowerMode);
      plows.update(dt, width, height, snow, particles, (collected) => {
        reserveAccumRef.current += collected;
        if (reserveAccumRef.current >= 2) {
          const add = Math.floor(reserveAccumRef.current);
          reserveAccumRef.current -= add;
          setState((prev) => {
            const next = { ...prev, snowReserve: Math.min(999, prev.snowReserve + add) };
            scheduleSave(next);
            return next;
          });
        }
      });

      physics.update(dt, snow, particles);
      snowmenSys.update(dt, curState.snowmen, pointerRef.current.x, pointerRef.current.y, width, height, snow);
      living.update(
        dt,
        curState.settings.livingWorldEnabled,
        width,
        height,
        scene.getChimneys(),
        snow,
        particles
      );
      particles.update(dt, curState.settings.windStrength);

      const dragged = physics.getDraggedBall();
      stackPreviewRef.current = dragged
        ? findStackTarget(dragged, physics.getBalls(), curState.snowmen, (sm) =>
            snowmenSys.getBounds(sm, width, height, snow)
          )
        : null;

      // Render frame
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const timeSec = now / 1000;
      scene.draw(
        ctx,
        width,
        height,
        timeSec,
        theme,
        curState.settings.backgroundOpacity,
        curState.settings.customWallpaperOpacity,
        curState.settings.lowPowerMode
      );
      snow.draw(ctx, width, height, theme);
      snowmenSys.drawAll(
        ctx,
        curState.snowmen,
        selectedIdRef.current,
        hoveredSnowmanRef.current,
        width,
        height,
        snow,
        theme,
        timeSec
      );
      plows.draw(ctx, height, snow, theme, timeSec);
      living.draw(ctx, height, snow, theme, timeSec);
      physics.draw(ctx, theme, stackPreviewRef.current);
      particles.draw(ctx);

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [scheduleSave, viewport.height, viewport.width]);

  // Hit-testing & dynamic Windows desktop click-through synchronization
  const syncClickThrough = useCallback(
    (x: number, y: number) => {
      const api = window.snowscape;
      if (!api) return;

      const physics = physicsRef.current;
      const snowmenSys = snowmenSysRef.current;
      const snow = snowRef.current;
      const living = livingRef.current;
      const plows = plowsRef.current;
      if (!physics || !snowmenSys || !snow || !living || !plows) return;

      const el = document.elementFromPoint(x, y);
      const overUi = Boolean(el && el.closest('.interactive-ui'));
      const isDraggingSomething = Boolean(physics.getDraggedBall() || dragSnowmanRef.current);
      const overSnowman = snowmenSys.hitTest(
        x,
        y,
        stateRef.current.snowmen,
        viewport.width,
        viewport.height,
        snow
      );
      hoveredSnowmanRef.current = overSnowman?.id ?? null;

      const overBall = physics.hitTestBall(x, y);
      const overGift = living.hitTestGift(x, y);
      const overPlow = plows.hitTest(x, y, viewport.height, snow);
      const surfaceY = snow.getSurfaceY(x, viewport.height);
      const overSnowbank = y >= surfaceY - 16;

      const shouldCapture = Boolean(
        overUi || isDraggingSomething || overSnowman || overBall || overGift || overPlow || overSnowbank
      );
      const nextIgnore = !shouldCapture;
      if (nextIgnore !== ignoreMouseRef.current) {
        ignoreMouseRef.current = nextIgnore;
        api.setIgnoreMouseEvents(nextIgnore);
      }
    },
    [viewport.height, viewport.width]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const x = e.clientX;
      const y = e.clientY;
      pointerRef.current = { x, y };

      const physics = physicsRef.current;
      const snow = snowRef.current;
      const particles = particlesRef.current;
      if (physics && snow && particles && physics.getDraggedBall()) {
        physics.moveDrag(x, y, snow, particles);
      }

      if (dragSnowmanRef.current) {
        const d = dragSnowmanRef.current;
        const dx = x - d.startX;
        const dy = y - d.startY;
        if (Math.hypot(dx, dy) > 6) d.moved = true;
        if (d.moved) {
          const nextRatio = Math.max(0.05, Math.min(0.95, d.origXRatio + dx / Math.max(1, viewport.width)));
          const nextOffset = Math.max(0, Math.min(90, d.origBottomOffset - dy));
          setState((prev) => ({
            ...prev,
            snowmen: prev.snowmen.map((s) =>
              s.id === d.id ? { ...s, xRatio: nextRatio, bottomOffset: nextOffset } : s
            )
          }));
        }
      }

      syncClickThrough(x, y);
    },
    [syncClickThrough, viewport.width]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const x = e.clientX;
      const y = e.clientY;
      pointerRef.current = { x, y };

      const physics = physicsRef.current;
      const snowmenSys = snowmenSysRef.current;
      const snow = snowRef.current;
      const living = livingRef.current;
      const plows = plowsRef.current;
      const particles = particlesRef.current;
      if (!physics || !snowmenSys || !snow || !living || !plows || !particles) return;

      // 1. Check gift box first
      const gift = living.hitTestGift(x, y);
      if (gift && living.openGift(gift.id, particles)) {
        soundRef.current?.playChime(740);
        showToast('Hediye açıldı! +15 kar eklendi 🎁');
        setState((prev) => {
          const next = { ...prev, snowReserve: Math.min(999, prev.snowReserve + 15) };
          scheduleSave(next);
          return next;
        });
        return;
      }

      // 2. Check loose snowball
      const ball = physics.hitTestBall(x, y);
      if (ball) {
        physics.startDrag(ball, x, y);
        setSelectedSnowmanId(null);
        return;
      }

      // 3. Check existing snowman
      const sm = snowmenSys.hitTest(x, y, stateRef.current.snowmen, viewport.width, viewport.height, snow);
      if (sm) {
        dragSnowmanRef.current = {
          id: sm.id,
          startX: x,
          startY: y,
          origXRatio: sm.xRatio,
          origBottomOffset: sm.bottomOffset,
          moved: false
        };
        return;
      }

      // 4. Check snowplow
      const plow = plows.hitTest(x, y, viewport.height, snow);
      if (plow) {
        plows.nudgePlow(plow);
        soundRef.current?.playSnowPop();
        return;
      }

      // 5. Scoop a fresh snowball directly from the snowbank!
      const surfaceY = snow.getSurfaceY(x, viewport.height);
      if (y >= surfaceY - 16) {
        setSelectedSnowmanId(null);
        const scooped = snow.scoopSnow(x, 22, 6);
        const hasReserve = stateRef.current.snowReserve >= 2;
        if (scooped > 1.2 || hasReserve) {
          if (scooped <= 1.2 && hasReserve) {
            setState((prev) => {
              const next = { ...prev, snowReserve: Math.max(0, prev.snowReserve - 2) };
              scheduleSave(next);
              return next;
            });
          }
          const newBall = physics.spawnBall(x, Math.min(y, surfaceY - 16), 17);
          physics.startDrag(newBall, x, y);
          particles.emit('snow-puff', x, surfaceY - 4, 5, ['#FFFFFF']);
          soundRef.current?.playSnowPop();
        }
      } else {
        setSelectedSnowmanId(null);
      }
    },
    [scheduleSave, showToast, viewport.height, viewport.width]
  );

  const handlePointerUp = useCallback(() => {
    const physics = physicsRef.current;
    const snowmenSys = snowmenSysRef.current;
    const particles = particlesRef.current;

    if (dragSnowmanRef.current) {
      const d = dragSnowmanRef.current;
      dragSnowmanRef.current = null;
      if (!d.moved) {
        setSelectedSnowmanId((prev) => (prev === d.id ? null : d.id));
        snowmenSys?.triggerClick(d.id);
        soundRef.current?.playChime(580);
      } else {
        scheduleSave(stateRef.current);
      }
    }

    if (physics && physics.getDraggedBall()) {
      const preview = stackPreviewRef.current;
      const released = physics.endDrag();
      stackPreviewRef.current = null;

      if (released && preview && snowmenSys && particles) {
        if (preview.targetType === 'ball') {
          const baseBall = physics.getBalls().find((b) => b.id === preview.targetId);
          if (baseBall) {
            const newSm = createSnowmanFromBalls(
              baseBall.radius,
              released.radius,
              preview.snapX,
              viewport.width
            );
            physics.removeBall(baseBall.id);
            physics.removeBall(released.id);
            snowmenSys.triggerMerge(newSm.id);
            particles.emit('sparkle', preview.snapX, preview.snapY, 10, ['#FFFFFF', '#FFE8B0']);
            particles.emit('snow-puff', preview.snapX, preview.snapY + 18, 8, ['#FFFFFF']);
            soundRef.current?.playChime(660);
            setState((prev) => {
              const next = { ...prev, snowmen: [...prev.snowmen, newSm] };
              scheduleSave(next);
              return next;
            });
            setSelectedSnowmanId(newSm.id);
            showToast('Kardan adam oluşturuldu! Kişiselleştirmek için tıklayın ⛄');
          }
        } else if (preview.targetType === 'snowman') {
          const targetId = preview.targetId;
          const addedRadius = released.radius;
          physics.removeBall(released.id);
          snowmenSys.triggerMerge(targetId);
          particles.emit('sparkle', preview.snapX, preview.snapY, 12, ['#FFFFFF', '#FFE8B0']);
          soundRef.current?.playChime(780);
          setState((prev) => {
            const next = {
              ...prev,
              snowmen: prev.snowmen.map((sm) =>
                sm.id === targetId && sm.radii.length < 3
                  ? { ...sm, radii: [...sm.radii, Math.max(13, addedRadius / sm.scale)] }
                  : sm
              )
            };
            scheduleSave(next);
            return next;
          });
          showToast('3. kar topu eklendi! ✨');
        }
      }
    }
  }, [scheduleSave, showToast, viewport.width]);

  const handleUpdateSnowman = useCallback(
    (
      id: string,
      patch: Omit<Partial<SnowmanData>, 'customization'> & { customization?: Partial<SnowmanCustomization> }
    ) => {
      setState((prev) => {
        const next: SnowScapeState = {
          ...prev,
          snowmen: prev.snowmen.map((sm) => {
            if (sm.id !== id) return sm;
            return {
              ...sm,
              ...patch,
              customization: {
                ...sm.customization,
                ...(patch.customization ?? {})
              }
            };
          })
        };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const handleDeleteSnowman = useCallback(
    (id: string) => {
      const target = stateRef.current.snowmen.find((s) => s.id === id);
      if (target && snowRef.current && particlesRef.current) {
        const x = target.xRatio * viewport.width;
        const y = snowRef.current.getSurfaceY(x, viewport.height) - 24;
        particlesRef.current.emit('snow-puff', x, y, 16, ['#FFFFFF', '#E6F2FC']);
        soundRef.current?.playSnowPop();
      }
      setSelectedSnowmanId(null);
      setState((prev) => {
        const next = {
          ...prev,
          snowmen: prev.snowmen.filter((s) => s.id !== id),
          snowReserve: Math.min(999, prev.snowReserve + 8)
        };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave, viewport.height, viewport.width]
  );

  const handlePickWallpaper = useCallback(async () => {
    const picked = await window.snowscape?.pickCustomWallpaper();
    if (!picked) return;
    updateSettings({
      customWallpaperPath: picked.path,
      customWallpaperUrl: picked.url
    });
    showToast('Özel arka plan görseli uygulandı');
  }, [showToast, updateSettings]);

  const handleClearWallpaper = useCallback(async () => {
    await window.snowscape?.clearCustomWallpaper();
    updateSettings({
      customWallpaperPath: null,
      customWallpaperUrl: null
    });
  }, [updateSettings]);

  const theme = THEMES[state.settings.theme];
  const selectedSnowman = state.snowmen.find((s) => s.id === selectedSnowmanId) ?? null;
  const selectedBounds =
    selectedSnowman && snowmenSysRef.current && snowRef.current
      ? snowmenSysRef.current.getBounds(selectedSnowman, viewport.width, viewport.height, snowRef.current)
      : null;

  return (
    <div
      className="snowscape-root"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <canvas ref={canvasRef} className="snowscape-canvas" />

      {toast && (
        <div
          className="glass-panel toast-banner"
          style={{
            background: theme.uiGlass,
            border: `1px solid ${theme.uiBorder}`,
            color: theme.uiText
          }}
        >
          {toast}
        </div>
      )}

      {selectedSnowman && selectedBounds && (
        <SnowmanCustomizer
          snowman={selectedSnowman}
          anchorX={selectedBounds.centerX}
          anchorY={selectedBounds.headCenterY}
          screenWidth={viewport.width}
          screenHeight={viewport.height}
          theme={theme}
          onUpdate={handleUpdateSnowman}
          onDelete={handleDeleteSnowman}
          onClose={() => setSelectedSnowmanId(null)}
        />
      )}

      {settingsOpen && (
        <SettingsDrawer
          settings={state.settings}
          runtime={runtime}
          theme={theme}
          onChange={updateSettings}
          onPickWallpaper={handlePickWallpaper}
          onClearWallpaper={handleClearWallpaper}
          onTogglePause={() => void window.snowscape?.togglePause()}
          onToggleHide={() => void window.snowscape?.toggleHide()}
          onQuit={() => void window.snowscape?.quitApp()}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <FloatingDock
        theme={theme}
        snowReserve={state.snowReserve}
        runtime={runtime}
        settingsOpen={settingsOpen}
        onSpawnSnowball={() => spawnSnowballFromReserve()}
        onTogglePause={() => void window.snowscape?.togglePause()}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
      />
    </div>
  );
};
