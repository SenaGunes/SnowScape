import { WeatherSystem } from './engine/WeatherSystem';
import { ballSnowMass, SNOW_PER_RESERVE } from '../shared/snowMass';
import { GIFT_REWARDS } from '../shared/giftRewards';
import { placeSnowman, snowmanCircles } from './engine/snowmanGeometry';
import type { WinterTree } from './engine/TreeSnow';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_STATE,
  MAX_SNOW_RESERVE,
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

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const stateRef = useRef(state);
  stateRef.current = state;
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

  const treeGesture = useRef<{ tree: WinterTree; x: number; y: number; distance: number } | null>(null);
  const pointerRef = useRef({ x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 });
  const hoveredSnowmanRef = useRef<string | null>(null);
  const stackPreviewRef = useRef<StackPreview | null>(null);
  const dragSnowmanRef = useRef<DragSnowmanState | null>(null);
  const ignoreMouseRef = useRef<boolean>(true);
  const toastTimerRef = useRef<number | null>(null);
  const weatherRef = useRef(new WeatherSystem());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const scheduleSave = useCallback((nextState: SnowScapeState) => {
    void window.snowscape?.saveState(nextState);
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
      if (physics.getBalls().length >= 14) { showToast('Önce mevcut kar toplarından birini kullan.'); return; }
      if (cur.snowReserve < 3) {
        showToast('Yeterli kar birikmesini veya kar küreme araçlarını bekleyin');
        return;
      }

      const viewport = viewportRef.current;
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
    [scheduleSave, showToast]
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
      const width = viewportRef.current.width;
      const snowmen: SnowmanData[] = [];
      for (const snowman of loaded.snowmen) {
        snowmen.push(placeSnowman(snowman, snowmen, width) ?? { ...snowman, bottomOffset: 0 });
      }
      setState({ ...loaded, snowmen });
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
    if (runtime.paused || runtime.hidden) return;
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastTickTime = performance.now();

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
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
      const settings = curState.settings;
      const weather = weatherRef.current.update(dt, settings.weatherMode);
      const precipitation = settings.snowDensity / 100 * weather.accumulation;
      scene.update(dt, settings.windStrength);
      snow.update(dt, settings.snowDensity, settings.windStrength, settings.lowPowerMode, weather,
        settings.backgroundOpacity > 0 ? scene.lamps : []);
      const treeOverflow = scene.treeSnow.update(dt, precipitation * 100, snow);
      snowmenSys.setSnowfall(dt, precipitation);
      plows.setSnowfall(precipitation);
      let reserveMass = treeOverflow + scene.roofSnow.update(dt, precipitation, snow);
      const balls = physics.getBalls();
      const canMoveSnow = (x: number) => (
        !balls.some((ball) => Math.abs(x - ball.body.position.x) <= ball.radius + 5 &&
          ball.body.position.y + ball.radius >= snow.getSurfaceY(ball.body.position.x) - 8) &&
        !curState.snowmen.some((snowman) => Math.abs(x - snowman.xRatio * width) <=
          (snowman.radii[0] ?? 0) * snowman.scale + 6)
      );
      plows.update(dt, width, height, snow, particles, (collected) => { reserveMass += collected; }, canMoveSnow);
      if (reserveMass > 0) {
        setState((prev) => {
          const next = { ...prev, snowReserve: Math.min(MAX_SNOW_RESERVE, prev.snowReserve + reserveMass / SNOW_PER_RESERVE) };
          scheduleSave(next);
          return next;
        });
      }

      physics.syncSnowmen(curState.snowmen.map((snowman) => {
        const x = snowman.xRatio * width;
        return { id: snowman.id, circles: snowmanCircles(snowman, x, snow.getSurfaceY(x, height)) };
      }));
      physics.update(dt, snow, particles);
      snowmenSys.update(dt, curState.snowmen, pointerRef.current.x, pointerRef.current.y, width, height, snow);
      living.update(
        dt,
        curState.settings.livingWorldEnabled,
        width,
        height,
        scene.getChimneys(),
        snow,
        particles,
        curState.settings.backgroundOpacity > 0,
        precipitation,
        scene.treeSnow.trees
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
        theme,
        curState.settings.backgroundOpacity,
        curState.settings.customWallpaperOpacity
      );
      const sceneryOpacity = curState.settings.backgroundOpacity;
      snow.drawFlakes(ctx, theme, 0);
      living.drawRailTraffic(ctx, width, height, scene.sceneryAlpha(sceneryOpacity));
      scene.drawForeground(ctx, sceneryOpacity, theme, snow);
      snow.drawFlakes(ctx, theme, 1);
      if (curState.settings.lowPowerMode) snow.drawFlakes(ctx, theme, 2);
      snow.draw(ctx, width, height, theme);
      plows.draw(ctx, height, snow, theme, timeSec);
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
      living.draw(ctx, height, snow, theme);
      physics.draw(ctx, theme, stackPreviewRef.current, snow);
      particles.draw(ctx);
      if (!curState.settings.lowPowerMode) snow.drawFlakes(ctx, theme, 2);

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [runtime.hidden, runtime.paused, scheduleSave, viewport.height, viewport.width]);

  useEffect(() => {
    setState((prev) => {
      const snowmen: SnowmanData[] = [];
      for (const snowman of prev.snowmen) snowmen.push(placeSnowman(snowman, snowmen, viewport.width) ?? snowman);
      const moved = snowmen.some((snowman, index) => Math.abs(snowman.xRatio - prev.snowmen[index].xRatio) > 0.000001);
      return moved ? { ...prev, snowmen } : prev;
    });
  }, [viewport.width]);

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

      const inside = x >= 0 && y >= 0 && x < viewport.width && y < viewport.height;
      const el = inside ? document.elementFromPoint(x, y) : null;
      const overUi = Boolean(el && el.closest('.interactive-ui'));
      const isDraggingSomething = Boolean(physics.getDraggedBall() || dragSnowmanRef.current || treeGesture.current);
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
        isDraggingSomething || (inside && (overUi || overSnowman || overBall || overGift || overPlow || overSnowbank || sceneRef.current?.hitTree(x, y) || sceneRef.current?.hitRoof(x, y)))
      );
      const nextIgnore = !shouldCapture;
      if (nextIgnore !== ignoreMouseRef.current) {
        ignoreMouseRef.current = nextIgnore;
        api.setIgnoreMouseEvents(nextIgnore);
      }
    },
    [viewport.height, viewport.width]
  );

  // Windows may suppress DOM pointer events while the native window is click-through.
  useEffect(() => window.snowscape?.onOverlayCursor(syncClickThrough), [syncClickThrough]);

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

      const tree = treeGesture.current;
      if (tree) tree.distance = Math.max(tree.distance, Math.hypot(x - tree.x, y - tree.y));

      if (dragSnowmanRef.current) {
        const d = dragSnowmanRef.current;
        const dx = x - d.startX;
        const dy = y - d.startY;
        if (Math.hypot(dx, dy) > 6) d.moved = true;
        if (d.moved) {
          const nextRatio = Math.max(0.05, Math.min(0.95, d.origXRatio + dx / Math.max(1, viewport.width)));
          setState((prev) => ({
            ...prev,
            snowmen: prev.snowmen.map((s) =>
              s.id === d.id ? (placeSnowman({ ...s, xRatio: nextRatio }, prev.snowmen, viewport.width, s.xRatio * viewport.width) ?? s) : s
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
      const opened = gift && living.openGift(gift.id, stateRef.current.giftRewards, particles);
      if (opened) {
        soundRef.current?.playChime(740);
        showToast(opened.reward ? GIFT_REWARDS[opened.reward].label + ' koleksiyona eklendi · +15 kar' : 'Hediye açıldı · +15 kar');
        setState((prev) => {
          const reward = opened.reward;
          const next = {
            ...prev,
            giftRewards: reward && !prev.giftRewards.includes(reward) ? [...prev.giftRewards, reward] : prev.giftRewards,
            snowReserve: Math.min(MAX_SNOW_RESERVE, prev.snowReserve + 15)
          };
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

      const tree = sceneRef.current?.hitTree(x, y);
      if (tree) {
        treeGesture.current = { tree, x, y, distance: 0 };
        if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      const roof = sceneRef.current?.hitRoof(x, y);
      if (roof) {
        if (sceneRef.current?.roofSnow.release(roof)) soundRef.current?.playSnowPop();
        return;
      }

      // 5. Scoop a fresh snowball directly from the snowbank!
      const surfaceY = snow.getSurfaceY(x, viewport.height);
      if (y >= surfaceY - 16) {
        setSelectedSnowmanId(null);
        if (physics.getBalls().length >= 14) return;
        const mass = ballSnowMass(17);
        const reserve = stateRef.current.snowReserve;
        const scooped = snow.scoopSnow(x, 22, 6, 8, undefined, mass, Math.max(0, mass - reserve * SNOW_PER_RESERVE));
        const required = Math.max(0, mass - scooped) / SNOW_PER_RESERVE;
        if (required <= reserve + 1e-9) {
          if (required > 0) {
            setState((prev) => {
              const next = { ...prev, snowReserve: Math.max(0, prev.snowReserve - required) };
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

    const tree = treeGesture.current;
    treeGesture.current = null;
    if (tree && particles) {
      sceneRef.current?.treeSnow.shake(tree.tree, 0.34 + tree.distance / 82, particles);
      return;
    }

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
      const dragged = physics.getDraggedBall();
      const snow = snowRef.current;
      const preview = dragged && snow && snowmenSys
        ? findStackTarget(dragged, physics.getBalls(), stateRef.current.snowmen, (sm) =>
            snowmenSys.getBounds(sm, viewport.width, viewport.height, snow))
        : null;
      const released = physics.endDrag();
      stackPreviewRef.current = null;

      if (released && preview && snowmenSys && particles) {
        if (preview.targetType === 'ball') {
          const baseBall = physics.getBalls().find((b) => b.id === preview.targetId);
          if (baseBall) {
            const candidate = createSnowmanFromBalls(
              baseBall.radius,
              released.radius,
              preview.snapX,
              viewport.width
            );
            const newSm = placeSnowman({ ...candidate, snowMass: baseBall.mass + released.mass }, stateRef.current.snowmen, viewport.width);
            if (!newSm || Math.abs(newSm.xRatio - candidate.xRatio) * viewport.width > 28) {
              showToast('Kardan adam için biraz daha açık bir alan gerekli.');
              return;
            }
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
            showToast('Kardan adam oluşturuldu! Kişiselleştirmek için tıklayın');
          }
        } else if (preview.targetType === 'snowman') {
          const targetId = preview.targetId;
          const addedRadius = released.radius;
          const target = stateRef.current.snowmen.find((snowman) => snowman.id === targetId);
          if (!target) return;
          const upgraded = placeSnowman({ ...target, snowMass: (target.snowMass ?? target.radii.reduce((mass, radius) => mass + ballSnowMass(radius), 0)) + released.mass, radii: [...target.radii, Math.max(12, addedRadius / target.scale)] },
            stateRef.current.snowmen, viewport.width, target.xRatio * viewport.width);
          if (!upgraded) return;
          physics.removeBall(released.id);
          snowmenSys.triggerMerge(targetId);
          particles.emit('sparkle', preview.snapX, preview.snapY, 12, ['#FFFFFF', '#FFE8B0']);
          soundRef.current?.playChime(780);
          setState((prev) => {
            const next = {
              ...prev,
              snowmen: prev.snowmen.map((sm) =>
                sm.id === targetId && sm.radii.length < 3
                  ? upgraded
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
  }, [scheduleSave, showToast, viewport.height, viewport.width]);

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
            const updated = {
              ...sm,
              ...patch,
              customization: {
                ...sm.customization,
                ...(patch.customization ?? {})
              }
            };
            if (patch.scale === undefined) return updated;
            return placeSnowman(updated, prev.snowmen, viewport.width, sm.xRatio * viewport.width) ?? sm;
          })
        };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave, viewport.width]
  );

  const handleDeleteSnowman = useCallback(
    (id: string) => {
      const target = stateRef.current.snowmen.find((s) => s.id === id);
      if (!target) return;
      if (snowRef.current && particlesRef.current) {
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
          snowReserve: Math.min(MAX_SNOW_RESERVE, prev.snowReserve + (target.snowMass ?? target.radii.reduce((mass, radius) => mass + ballSnowMass(radius), 0)) / SNOW_PER_RESERVE)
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
          giftRewards={state.giftRewards}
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
