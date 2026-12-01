import { WeatherSystem } from './engine/WeatherSystem';
import { EMPTY_WEATHER, WEATHER_SIMULATION_MAX_AGE, liveSnowControls, type WeatherState } from '../shared/liveWeather';
import { PERFORMANCE_PROFILES, resolvePerformanceProfile } from '../shared/performance';
import { ballSnowMass, SNOW_PER_RESERVE, splitSnowCredit } from '../shared/snowMass';
import { GIFT_REWARDS } from '../shared/giftRewards';
import { ORNAMENT_COUNT, ORNAMENT_LABELS, placeOrnament, unlockOrnament } from '../shared/ornaments';
import { getWinterReward, RARITIES, rewardSlot, rollWinterReward, setSnowmanReward, type WinterReward } from '../shared/winterCollection';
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
import { OrnamentCollection } from './components/OrnamentCollection';
import { WinterCollection } from './components/WinterCollection';
import { drawOrnament } from './engine/ornamentArt';
import { GUIDE_STEPS, advanceGuide, type GuideStatus, type GuideStep } from '../shared/onboarding';
import { Onboarding, type GuideBounds } from './components/Onboarding';
import type { GiftBox } from './engine/GiftSystem';

interface DragSnowmanState {
  id: string;
  startX: number;
  startY: number;
  origXRatio: number;
  moved: boolean;
  trailX: number;
  trailTime: number;
}

const togglePause = () => void window.snowscape?.togglePause();
const toggleHide = () => void window.snowscape?.toggleHide();
const quitApp = () => void window.snowscape?.quitApp();
const practiceState = Symbol('practice state');
type LocalState = SnowScapeState & { [practiceState]?: true };
type GuideSession = {
  state: SnowScapeState; scene: SceneRenderer; snow: SnowEngine; particles: ParticleSystem;
  plows: PlowSystem; physics: PhysicsWorld; snowmen: SnowmanSystem; living: LivingWorld;
  viewport: { width: number; height: number }; time: number; frame: HTMLCanvasElement | null;
};

const continuesPractice: Partial<Record<GuideStep, GuideStep>> = {
  create: 'grow', grow: 'delete', stack: 'outfit', outfit: 'color', color: 'accessory',
  'plow-on': 'plow-off', tree: 'roof', roof: 'gift', gift: 'ornament', collection: 'weather', pause: 'resume'
};

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [state, setState] = useState<SnowScapeState>(DEFAULT_STATE);
  const [groundSnow, setGroundSnow] = useState(0);
  const [liveWeather, setLiveWeather] = useState<WeatherState>(EMPTY_WEATHER);
  const [weatherEntry, setWeatherEntry] = useState(false);
  const [runtime, setRuntime] = useState<SystemRuntimeState>({ paused: false, hidden: false });
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const [guide, setGuide] = useState<GuideStep | 'welcome' | null>(null);
  const [practicePaused, setPracticePaused] = useState(false);
  const practicing = guide !== null && guide !== 'welcome';
  const viewRuntime = practicing ? { ...runtime, paused: practicePaused } : runtime;
  const stopped = viewRuntime.paused || runtime.hidden || runtime.systemPaused === true;
  const guideStep = useRef<GuideStep | null>(null);
  const guideSession = useRef<GuideSession | null>(null);
  const guideGift = useRef<GiftBox | undefined>(undefined);
  const guideGrew = useRef(false);
  const [selectedSnowmanId, setSelectedSnowmanId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [ballMenu, setBallMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const ballMenuRef = useRef<string | null>(null);
  ballMenuRef.current = ballMenu?.id ?? null;
  const [selectedOrnament, setSelectedOrnament] = useState<number | null>(null);
  const ornamentRef = useRef<number | null>(null);
  const ornamentDrag = useRef<{ id: number; x: number; y: number } | null>(null);
  ornamentRef.current = selectedOrnament !== null && !state.ornaments.placed.includes(selectedOrnament) ? selectedOrnament : null;
  const [toast, setToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const stateRef = useRef(state);
  stateRef.current = state;
  const liveWeatherRef = useRef<{ current: WeatherState['current']; input: ReturnType<typeof liveSnowControls> | null }>({ current: null, input: null });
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
  const [weatherSystem] = useState(() => new WeatherSystem());
  const practiceWeather = useRef<WeatherSystem | null>(null);
  const sceneTime = useRef(0);
  const snowPointer = useRef<{ x: number; y: number } | null>(null);
  const sweepRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const scheduleSave = useCallback((nextState: SnowScapeState) => {
    if (!(nextState as LocalState)[practiceState] && !guideSession.current) void window.snowscape?.saveState(nextState);
  }, []);

  const clearGuideInteraction = useCallback(() => {
    treeGesture.current = null;
    dragSnowmanRef.current = null;
    ornamentDrag.current = null;
    stackPreviewRef.current = null;
    sweepRef.current = null;
    snowPointer.current = null;
    guideGrew.current = false;
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast(null);
    setBallMenu(null);
    setSelectedOrnament(null);
    setSettingsOpen(false);
    setCollectionOpen(false);
    setRewardsOpen(false);
    setWeatherEntry(false);
    setSelectedSnowmanId(null);
  }, []);

  const finishGuide = useCallback((status: GuideStatus) => {
    const session = guideSession.current;
    guideStep.current = null;
    guideGift.current = undefined;
    guideSession.current = null;
    practiceWeather.current = null;
    setPracticePaused(false);
    setGuide(null);
    void window.snowscape?.saveGuideStatus(status);
    if (!session) return;
    clearGuideInteraction();
    const { width, height } = viewportRef.current;
    if (session.viewport.width !== width || session.viewport.height !== height) {
      session.snow.resize(width, height);
      session.physics.resize(width, height);
    }
    sceneRef.current = session.scene;
    snowRef.current = session.snow;
    particlesRef.current = session.particles;
    plowsRef.current = session.plows;
    physicsRef.current = session.physics;
    snowmenSysRef.current = session.snowmen;
    livingRef.current = session.living;
    sceneTime.current = session.time;
    stateRef.current = session.state;
    setState(session.state);
    const canvas = canvasRef.current;
    const runtime = runtimeRef.current;
    if (canvas && session.frame && (runtime.paused || runtime.systemPaused)) {
      const context = canvas.getContext('2d');
      context?.resetTransform();
      context?.clearRect(0, 0, canvas.width, canvas.height);
      context?.drawImage(session.frame, 0, 0, canvas.width, canvas.height);
    }
  }, [clearGuideInteraction]);

  const showGuideStep = useCallback((step: GuideStep, keep = false) => {
    const viewport = viewportRef.current;
    const { width, height } = viewport;
    const scene = sceneRef.current, snow = snowRef.current, particles = particlesRef.current;
    const plows = plowsRef.current, physics = physicsRef.current, snowmen = snowmenSysRef.current, living = livingRef.current;
    if (!scene || !snow || !particles || !plows || !physics || !snowmen || !living) return;
    if (!guideSession.current) {
      physics.endDrag(false);
      const canvas = canvasRef.current;
      const frame = canvas && document.createElement('canvas');
      if (frame && canvas) {
        frame.width = canvas.width;
        frame.height = canvas.height;
        frame.getContext('2d')?.drawImage(canvas, 0, 0);
      }
      guideSession.current = { state: stateRef.current, scene, snow, particles, plows, physics, snowmen, living, viewport,
        time: sceneTime.current, frame };
    }
    guideStep.current = step;
    setGuide(step);
    setPracticePaused(step === 'resume');
    if (!keep) {
      clearGuideInteraction();
      sceneTime.current = 0;
      sceneRef.current = new SceneRenderer();
      snowRef.current = new SnowEngine(width, height);
      particlesRef.current = new ParticleSystem();
      plowsRef.current = new PlowSystem();
      physicsRef.current = new PhysicsWorld(width, height);
      snowmenSysRef.current = new SnowmanSystem();
      livingRef.current = new LivingWorld();
      practiceWeather.current = new WeatherSystem();
      guideGift.current = undefined;
      const base = guideSession.current.state.settings;
      const draft: LocalState = {
        ...DEFAULT_STATE, [practiceState]: true, settings: {
          ...base, liveWeatherScene: false, pointerSnowEnabled: false, plowCount: step === 'plow-off' ? 1 : 0,
          livingWorldEnabled: step === 'gift' || step === 'ornament',
          backgroundOpacity: Math.max(.45, base.backgroundOpacity)
        }
      };
      const createBall = (ratio: number, radius: number) => {
        const x = width * ratio;
        const floor = snowRef.current!.getSurfaceY(x);
        physicsRef.current!.spawnBall(x, floor - radius, radius);
      };
      if (step === 'grow' || step === 'delete') createBall(.42, 20);
      if (step === 'stack') {
        createBall(.40, 28);
        createBall(.61, 17);
      }
      if (step === 'plow-on' || step === 'plow-off') {
        for (let x = width * .74; x < width * .90; x += 8) snowRef.current.addSnowAt(x, 12, 25);
      }
      if (step === 'outfit' || step === 'color' || step === 'accessory') {
        const example = createSnowmanFromBalls(29, 20, width * .42, width);
        draft.snowmen = [example];
        setSelectedSnowmanId(example.id);
      }
      if (step === 'ornament') draft.ornaments = { unlocked: [0], placed: [] };
      if (step === 'collection') draft.winterCollection = { unlocked: ['lamp'], active: {} };
      if (step === 'gift') {
        const x = width * .515;
        guideGift.current = livingRef.current.placePracticeGift(x, snowRef.current.getSurfaceY(x) - 10);
      }
      stateRef.current = draft;
      setState(draft);
    } else if (step === 'gift') {
      const x = width * .515;
      guideGift.current = living.placePracticeGift(x, snow.getSurfaceY(x) - 10);
      setState((prev) => ({ ...prev, settings: { ...prev.settings, livingWorldEnabled: true } }));
    }
    if (step === 'plow-on' || step === 'plow-off' || step === 'profile') setSettingsOpen(true);
  }, [clearGuideInteraction]);

  const completeGuideAction = useCallback((action: GuideStep) => {
    const current = guideStep.current;
    if (!current) return;
    const next = advanceGuide(current, action);
    if (next === 'completed') finishGuide('completed');
    else if (next) showGuideStep(next, continuesPractice[current] === next);
  }, [finishGuide, showGuideStep]);

  const navigateGuide = useCallback((direction: -1 | 1) => {
    const current = guideStep.current;
    if (!current) return;
    const next = GUIDE_STEPS[GUIDE_STEPS.indexOf(current) + direction];
    if (next) showGuideStep(next);
    else if (direction === 1) finishGuide('completed');
  }, [finishGuide, showGuideStep]);

  const startGuide = useCallback(() => showGuideStep(GUIDE_STEPS[0]), [showGuideStep]);
  const skipWelcome = useCallback(() => finishGuide('skipped'), [finishGuide]);
  const closeGuide = useCallback(() => finishGuide('closed'), [finishGuide]);
  const quitFromSettings = useCallback(() => {
    if (guideSession.current) finishGuide('closed');
    quitApp();
  }, [finishGuide]);

  const installOrnament = useCallback((id: number, x: number, y: number): boolean => {
    const scene = sceneRef.current;
    if (!scene || stopped) return false;
    const previous = stateRef.current;
    const slot = scene.hitOrnamentSlot(x, y, previous.ornaments.placed);
    const ornaments = placeOrnament(previous.ornaments, id, slot);
    if (ornaments === previous.ornaments) return false;
    const next = { ...previous, ornaments };
    stateRef.current = next;
    setState((current) => ({ ...current, ornaments }));
    scheduleSave(next);
    setSelectedOrnament(null);
    soundRef.current?.playChime(880);
    const point = scene.plazaOrnamentSlots[slot];
    particlesRef.current?.emit('sparkle', point.x, point.y, 3, ['#FFE7A8', '#FFF6D9']);
    if (ornaments.placed.every((item) => item !== null)) {
      for (const point of scene.plazaOrnamentSlots) {
        particlesRef.current?.emit('sparkle', point.x, point.y, 2, ['#FFE7A8', '#FFF6D9']);
      }
      showToast('Meydan ağacı ışıldıyor!');
    }
    completeGuideAction('ornament');
    return true;
  }, [completeGuideAction, stopped, scheduleSave, showToast]);

  const equipReward = useCallback((item: WinterReward, snowmanId: string) => {
    if (!stateRef.current.winterCollection.unlocked.includes(item.id)) return;
    setState((prev) => {
      if (!prev.winterCollection.unlocked.includes(item.id)) return prev;
      const toggle = (selections: Record<string, string>, slot: string) => {
        const next = { ...selections };
        if (next[slot] === item.id) delete next[slot];
        else next[slot] = item.id;
        return next;
      };
      const next = item.category === 0 ? {
        ...prev, snowmen: prev.snowmen.map((sm) => sm.id === snowmanId ? {
          ...sm, customization: { ...sm.customization, cosmetics: setSnowmanReward(
            sm.customization.cosmetics, item, sm.customization.cosmetics?.[item.kind] !== item.id
          ) }
        } : sm)
      } : {
        ...prev, winterCollection: { ...prev.winterCollection, active: toggle(prev.winterCollection.active, rewardSlot(item)) }
      };
      scheduleSave(next);
      return next;
    });
    completeGuideAction('collection');
  }, [completeGuideAction, scheduleSave]);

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
      if (!guideSession.current && typeof patch.alwaysOnTop === 'boolean') {
        void window.snowscape?.setAlwaysOnTop(patch.alwaysOnTop);
      }
      if (!guideSession.current && typeof patch.autoStart === 'boolean') {
        void window.snowscape?.setAutoStart(patch.autoStart);
      }
      if (typeof patch.plowCount === 'number') completeGuideAction(patch.plowCount > 0 ? 'plow-on' : 'plow-off');
      if (typeof patch.liveWeatherScene === 'boolean') completeGuideAction('weather');
      if (patch.performanceProfile) completeGuideAction('profile');
    },
    [completeGuideAction, scheduleSave]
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
      const guidedSpawn = guideStep.current === 'create';
      const spawnX = x ?? viewport.width * (guidedSpawn ? .42 : .35 + Math.random() * .3);
      const spawnY = y ?? Math.max(80, snow.getSurfaceY(spawnX, viewport.height) - 90);
      const next = { ...cur, snowReserve: cur.snowReserve - 3 };
      stateRef.current = next;
      setState(next);
      scheduleSave(next);
      physics.spawnBall(spawnX, guidedSpawn ? snow.getSurfaceY(spawnX) - 20 : spawnY,
        20, guidedSpawn ? 0 : (Math.random() - 0.5) * 2.5, 0);
      soundRef.current?.playSnowPop();
      completeGuideAction('create');
    },
    [completeGuideAction, scheduleSave, showToast]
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
    let mounted = true;

    void api.loadState().then((loaded) => {
      if (!mounted) return;
      const width = viewportRef.current.width;
      const snowmen: SnowmanData[] = [];
      for (const snowman of loaded.snowmen) {
        snowmen.push(placeSnowman(snowman, snowmen, width) ?? { ...snowman, bottomOffset: 0 });
      }
      setState({ ...loaded, snowmen });
      sceneRef.current?.setCustomWallpaper(loaded.settings.customWallpaperUrl);
      void api.shouldOfferGuide().then((offer) => {
        if (!mounted || !offer || guideSession.current) return;
        setGuide('welcome');
        void api.saveGuideStatus('seen');
      }).catch(() => {});
    });
    void api.getRuntimeState().then((value) => { if (mounted) setRuntime(value); });

    function resize(width: number, height: number) {
      if (viewportRef.current.width === width && viewportRef.current.height === height) return;
      viewportRef.current = { width, height };
      setViewport(viewportRef.current);
      snowRef.current?.resize(width, height);
      physicsRef.current?.resize(width, height);
    }
    const unsubDisplay = api.onDisplayMetricsChanged((metrics) => resize(metrics.width, metrics.height));
    const unsubRuntime = api.onRuntimeStateChanged(setRuntime);
    const unsubTray = api.onTrayAction((action) => {
      if (action === 'open-settings') {
        setSettingsOpen(true);
      } else if (action === 'spawn-snowball') {
        spawnSnowballFromReserve();
      }
    });

    const handleResize = () => resize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', handleResize);

    return () => {
      mounted = false;
      unsubDisplay();
      unsubRuntime();
      unsubTray();
      window.removeEventListener('resize', handleResize);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      soundRef.current?.dispose();
    };
  }, [spawnSnowballFromReserve]);

  // Keep sound, wallpaper, and plow count synced with settings
  useEffect(() => {
    const api = window.snowscape;
    if (!api?.getWeather) return;
    let mounted = true;
    let receivedUpdate = false;
    const receive = (value: WeatherState | undefined) => {
      if (!mounted || !value) return;
      liveWeatherRef.current = { current: value.current, input: value.current ? liveSnowControls(value.current) : null };
      setLiveWeather(value);
    };
    const unsubscribe = api.onWeatherChanged((value) => { receivedUpdate = true; receive(value); });
    void api.getWeather().then((value) => { if (!receivedUpdate) receive(value); }).catch(() => {});
    const network = () => api.setWeatherOnline(navigator.onLine);
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    network();
    return () => {
      mounted = false;
      unsubscribe();
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
    };
  }, []);

  useEffect(() => {
    if (settingsOpen) setGroundSnow(Math.floor((snowRef.current?.getUsableSnowMass() ?? 0) / SNOW_PER_RESERVE));
  }, [settingsOpen]);

  useEffect(() => {
    const s = state.settings;
    sceneRef.current?.setCustomWallpaper(s.customWallpaperUrl);
    plowsRef.current?.syncCount(s.plowCount, viewport.width);
    soundRef.current?.configure(s.soundEnabled && !stopped, s.soundVolume, s.windStrength);
  }, [state.settings, stopped, viewport.width]);

  // Main render & simulation loop with 30/60 FPS cap
  useEffect(() => {
    if (stopped) {
      snowPointer.current = null;
      sweepRef.current = null;
      treeGesture.current = null;
      ornamentDrag.current = null;
      stackPreviewRef.current = null;
      physicsRef.current?.endDrag(false);
      if (dragSnowmanRef.current?.moved) scheduleSave(stateRef.current);
      dragSnowmanRef.current = null;
      return;
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastTickTime = performance.now();
    let nextGroundSample = 0;

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      const curState = stateRef.current;
      const profileId = resolvePerformanceProfile(curState.settings);
      const profile = PERFORMANCE_PROFILES[profileId];
      const targetInterval = 1000 / profile.fps;
      if (now - lastFrameTime < targetInterval - 1) return;
      lastFrameTime += targetInterval;
      if (now - lastFrameTime >= targetInterval) lastFrameTime = now;

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTickTime) / 1000));
      lastTickTime = now;

      const scene = sceneRef.current;
      const snow = snowRef.current;
      const particles = particlesRef.current;
      const plows = plowsRef.current;
      const physics = physicsRef.current;
      const snowmenSys = snowmenSysRef.current;
      const living = livingRef.current;
      if (!scene || !snow || !particles || !plows || !physics || !snowmenSys || !living) return;

      const low = profileId === 'low';
      const width = viewport.width;
      const height = viewport.height;
      const dpr = Math.min(window.devicePixelRatio || 1, profile.pixelRatio, Math.sqrt(8_400_000 / Math.max(1, width * height)));
      const pixelW = Math.floor(width * dpr);
      const pixelH = Math.floor(height * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      const theme = THEMES[curState.settings.theme];

      // Update simulation systems
      const settings = curState.settings;
      const live = liveWeatherRef.current;
      const current = settings.liveWeatherScene && live.current && Date.now() - live.current.fetchedAt < WEATHER_SIMULATION_MAX_AGE
        ? live.input : null;
      const activeWeather = practiceWeather.current ?? weatherSystem;
      const { density, wind } = activeWeather.controls(dt, current?.density ?? settings.snowDensity,
        current?.wind ?? settings.windStrength, current !== null);
      const weather = activeWeather.update(dt, current?.mode ?? settings.weatherMode);
      const precipitation = density / 100 * weather.accumulation;
      scene.update(dt, wind);
      const pointer = pointerRef.current;
      const previousPointer = snowPointer.current;
      snowPointer.current = settings.pointerSnowEnabled ? pointer : null;
      const dx = previousPointer ? pointer.x - previousPointer.x : 0;
      const dy = previousPointer ? pointer.y - previousPointer.y : 0;
      const wake = settings.pointerSnowEnabled && dx * dx + dy * dy >= 1 && dx * dx + dy * dy < 130 ** 2
        ? { ...pointer, dx, dy } : undefined;
      snow.update(dt, density, wind, low, weather,
        settings.backgroundOpacity > 0 ? scene.lamps : [], wake, profile.flakes);
      particles.setBudget(profile.particles);
      const treeOverflow = scene.treeSnow.update(dt, precipitation * 100, snow);
      snowmenSys.setSnowfall(dt, precipitation);
      plows.setSnowfall(precipitation);
      let reserveMass = treeOverflow + scene.roofSnow.update(dt, precipitation, snow);
      const balls = physics.getBalls();
      let obstacles: { left: number; right: number }[] | undefined;
      const canMoveSnow = (x: number) => {
        if (!obstacles) {
          obstacles = curState.snowmen.map((snowman) => {
            const center = snowman.xRatio * width, reach = (snowman.radii[0] ?? 0) * snowman.scale + 6;
            return { left: center - reach, right: center + reach };
          });
          for (const { body, radius } of balls) {
            const point = body.position;
            if (point.y + radius >= snow.getSurfaceY(point.x) - 8) {
              obstacles.push({ left: point.x - radius - 5, right: point.x + radius + 5 });
            }
          }
        }
        return !obstacles.some(({ left, right }) => x >= left && x <= right);
      };
      plows.update(dt, width, height, snow, particles, (collected) => { reserveMass += collected; }, canMoveSnow);
      if (reserveMass > 0) {
        const { balance, overflow } = splitSnowCredit(curState.snowReserve, reserveMass, MAX_SNOW_RESERVE);
        if (overflow > 0) snow.receiveSnow(width / 2, 30, overflow);
        if (balance !== curState.snowReserve) {
          const credited = balance - curState.snowReserve;
          setState((prev) => {
            const next = { ...prev, snowReserve: Math.min(MAX_SNOW_RESERVE, prev.snowReserve + credited) };
            scheduleSave(next);
            return next;
          });
        }
      }

      if (balls.length) physics.syncSnowmen(curState.snowmen.map((snowman) => {
        const x = snowman.xRatio * width;
        return { id: snowman.id, circles: snowmanCircles(snowman, x, snow.getSurfaceY(x, height)) };
      }));
      physics.update(dt, snow, particles);
      snowmenSys.update(dt, curState.snowmen, pointerRef.current.x, pointerRef.current.y, width, height, snow);
      const draggedSnowman = dragSnowmanRef.current;
      if (draggedSnowman?.moved && now - draggedSnowman.trailTime >= 65) {
        const character = curState.snowmen.find((item) => item.id === draggedSnowman.id);
        if (character) {
          const x = character.xRatio * width;
          const distance = x - draggedSnowman.trailX;
          if (Math.abs(distance) >= 9) {
            const direction = Math.sign(distance);
            const edge = x - direction * character.radii[0] * character.scale * .78;
            particles.emitSnowmanTrail(edge, snow.getSurfaceY(x) - 9, direction, low);
            draggedSnowman.trailX = x;
            draggedSnowman.trailTime = now;
          }
        }
      }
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
        scene.treeSnow.trees,
        soundRef.current ?? undefined,
        getWinterReward(curState.winterCollection.active.animal),
        low ? 44 : profileId === 'high' ? 90 : 72
      );
      if (settings.soundEnabled && settings.soundVolume > 0) {
        const rolling = balls.some(({ body, radius }) => Math.abs(body.velocity.x) > .6 &&
          body.position.y + radius >= snow.getSurfaceY(body.position.x) - 5);
        soundRef.current?.updateActivity(rolling, plows.getPlows().some((plow) => plow.mode === 'clear'), dt, wind);
      }
      particles.update(dt, wind);
      if (settingsOpenRef.current && now >= nextGroundSample) {
        nextGroundSample = now + 900;
        setGroundSnow(Math.floor(snow.getUsableSnowMass() / SNOW_PER_RESERVE));
      }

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

      const timeSec = sceneTime.current += dt;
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
      const active = curState.winterCollection.active;
      scene.drawForeground(ctx, sceneryOpacity, theme, snow, curState.ornaments.placed, ornamentRef.current !== null,
        getWinterReward(active.village), getWinterReward(active.tree));
      snow.drawFlakes(ctx, theme, 1);
      if (low) snow.drawFlakes(ctx, theme, 2, false);
      snow.draw(ctx, width, height, theme, timeSec);
      plows.draw(ctx, height, snow, theme, timeSec, getWinterReward(active.paint), getWinterReward(active.cabin), getWinterReward(active.trim));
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
      physics.draw(ctx, theme, stackPreviewRef.current, snow, ballMenuRef.current);
      particles.draw(ctx);
      if (!low) snow.drawFlakes(ctx, theme, 2, profileId === 'high');
      if (ornamentDrag.current) {
        const { id, x, y } = ornamentDrag.current;
        drawOrnament(ctx, id, x, y - 11, 1.6);
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stopped, scheduleSave, viewport.height, viewport.width, weatherSystem]);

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
      if (inside) pointerRef.current = { x, y };
      else snowPointer.current = null;
      const el = inside ? document.elementFromPoint(x, y) : null;
      const overUi = Boolean(el && el.closest('.interactive-ui'));
      const isDraggingSomething = Boolean(physics.getDraggedBall() || dragSnowmanRef.current || treeGesture.current);
      if (!inside || stopped || overUi) {
        hoveredSnowmanRef.current = null;
        const nextIgnore = !overUi && !isDraggingSomething;
        if (nextIgnore !== ignoreMouseRef.current) {
          ignoreMouseRef.current = nextIgnore;
          api.setIgnoreMouseEvents(nextIgnore);
        }
        return;
      }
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
      const overOrnamentSlot = ornamentRef.current !== null &&
        (sceneRef.current?.hitOrnamentSlot(x, y, stateRef.current.ornaments.placed) ?? -1) >= 0;

      const shouldCapture = Boolean(
        isDraggingSomething || ornamentDrag.current || sweepRef.current !== null || (inside && (overUi || overSnowman || overBall || overGift || overPlow || overSnowbank || overOrnamentSlot || sceneRef.current?.hitTree(x, y) || sceneRef.current?.hitRoof(x, y)))
      );
      const nextIgnore = !shouldCapture;
      if (nextIgnore !== ignoreMouseRef.current) {
        ignoreMouseRef.current = nextIgnore;
        api.setIgnoreMouseEvents(nextIgnore);
      }
    },
    [stopped, viewport.height, viewport.width]
  );

  // Windows may suppress DOM pointer events while the native window is click-through.
  useEffect(() => window.snowscape?.onOverlayCursor(syncClickThrough), [syncClickThrough]);
  useEffect(() => {
    const { x, y } = pointerRef.current;
    syncClickThrough(x, y);
  }, [guide, syncClickThrough]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const x = e.clientX;
      const y = e.clientY;
      pointerRef.current = { x, y };
      if (ornamentDrag.current && (e.buttons & 1)) {
        ornamentDrag.current = { id: ornamentDrag.current.id, x, y };
      }

      const physics = physicsRef.current;
      const snow = snowRef.current;
      const particles = particlesRef.current;
      if (stopped) return;
      if (sweepRef.current !== null && snow) {
        if ((e.buttons & 1) === 0) sweepRef.current = null;
        else if (Math.abs(x - sweepRef.current) >= 3 && Math.abs(y - snow.getSurfaceY(x, viewport.height)) < 30) {
          const moved = snow.sweepSnow(sweepRef.current, x);
          sweepRef.current = x;
          if (moved > 0) particles?.emit('snow-puff', x, y - 2, 1, ['#F3F7FB']);
        } else if (Math.abs(y - snow.getSurfaceY(x, viewport.height)) >= 30) {
          sweepRef.current = x;
        }
      }
      if (physics && snow && particles && physics.getDraggedBall()) {
        const practiceBall = guideStep.current === 'grow' ? physics.getDraggedBall() : null;
        const mass = practiceBall?.mass ?? 0;
        physics.moveDrag(x, y, snow, particles);
        if (practiceBall && practiceBall.mass > mass) guideGrew.current = true;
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
    [stopped, syncClickThrough, viewport.height, viewport.width]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || stopped) return;
      if ((e.target as HTMLElement).closest('.interactive-ui')) return;
      if (ballMenuRef.current) setBallMenu(null);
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
        const prev = stateRef.current;
        const ornament = unlockOrnament(prev.ornaments);
        const complete = prev.ornaments.placed.filter((id) => id !== null).length === ORNAMENT_COUNT;
        const collectible = complete ? rollWinterReward(prev.winterCollection.unlocked) : undefined;
        const snowBonus = collectible ? 5 : 15;
        soundRef.current?.playChime(740);
        const rewards = [opened.reward ? GIFT_REWARDS[opened.reward].label : '',
          ornament === undefined ? '' : ORNAMENT_LABELS[ornament % ORNAMENT_LABELS.length],
          collectible ? collectible.label + ' · ' + RARITIES[collectible.tier] : ''].filter(Boolean);
        if (gift) {
          gift.ornament = ornament;
          gift.reveal = collectible?.label ?? rewards[0];
        }
        showToast((rewards.join(' · ') || 'Hediye açıldı') + ` · +${snowBonus} kar`);
        const credit = splitSnowCredit(prev.snowReserve, snowBonus * SNOW_PER_RESERVE, MAX_SNOW_RESERVE);
        if (credit.overflow > 0) snow.receiveSnow(x, 23, credit.overflow);
        const next = {
          ...prev,
          ornaments: ornament === undefined ? prev.ornaments : { ...prev.ornaments, unlocked: [...prev.ornaments.unlocked, ornament] },
          winterCollection: collectible ? { ...prev.winterCollection, unlocked: [...prev.winterCollection.unlocked, collectible.id] } : prev.winterCollection,
          giftRewards: opened.reward ? [...prev.giftRewards, opened.reward] : prev.giftRewards,
          snowReserve: credit.balance
        };
        stateRef.current = next;
        setState(next);
        scheduleSave(next);
        completeGuideAction('gift');
        return;
      }

      if (ornamentRef.current !== null && installOrnament(ornamentRef.current, x, y)) return;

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
          moved: false,
          trailX: sm.xRatio * viewport.width,
          trailTime: 0
        };
        if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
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
        if (sceneRef.current?.roofSnow.release(roof)) {
          soundRef.current?.playSnowFall();
          completeGuideAction('roof');
        }
        return;
      }

      // 5. Scoop a fresh snowball directly from the snowbank!
      const surfaceY = snow.getSurfaceY(x, viewport.height);
      if (y >= surfaceY - 16) {
        if (e.shiftKey && stateRef.current.settings.sweepSnowEnabled) {
          sweepRef.current = x;
          if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        setSelectedSnowmanId(null);
        if (physics.getBalls().length >= 14) return;
        const mass = ballSnowMass(17);
        const previous = stateRef.current;
        const reserve = previous.snowReserve;
        const scooped = snow.scoopSnow(x, 22, 6, 8, undefined, mass, Math.max(0, mass - reserve * SNOW_PER_RESERVE));
        const required = Math.max(0, mass - scooped) / SNOW_PER_RESERVE;
        if (required <= reserve + 1e-9) {
          if (required > 0) {
            const next = { ...previous, snowReserve: Math.max(0, reserve - required) };
            stateRef.current = next;
            setState(next);
            scheduleSave(next);
          }
          const newBall = physics.spawnBall(x, Math.min(y, surfaceY - 16), 17);
          physics.startDrag(newBall, x, y);
          particles.emit('snow-puff', x, surfaceY - 4, 5, ['#FFFFFF']);
          soundRef.current?.playSnowPop();
          completeGuideAction('create');
        }
      } else {
        setSelectedSnowmanId(null);
      }
    },
    [completeGuideAction, installOrnament, stopped, scheduleSave, showToast, viewport.height, viewport.width]
  );

  const handlePointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const decoration = ornamentDrag.current;
    ornamentDrag.current = null;
    if (decoration) {
      if (event.type === 'pointerup') installOrnament(decoration.id, event.clientX, event.clientY);
      syncClickThrough(event.clientX, event.clientY);
      return;
    }
    sweepRef.current = null;
    const physics = physicsRef.current;
    const snowmenSys = snowmenSysRef.current;
    const particles = particlesRef.current;

    const tree = treeGesture.current;
    treeGesture.current = null;
    if (tree && particles && !stopped) {
      const before = tree.tree.snow;
      sceneRef.current?.treeSnow.shake(tree.tree, 0.34 + tree.distance / 82, particles);
      if (tree.tree.snow < before) {
        soundRef.current?.playSnowFall(true);
        if (event.type === 'pointerup') completeGuideAction('tree');
      }
      return;
    }

    if (dragSnowmanRef.current) {
      const d = dragSnowmanRef.current;
      dragSnowmanRef.current = null;
      if (!d.moved) {
        const current = stateRef.current;
        const snow = snowRef.current;
        const snowman = current.snowmen.find((item) => item.id === d.id);
        if (current.settings.pointerSnowEnabled && snow && snowman && snowmenSys && !stopped) {
          const bounds = snowmenSys.getBounds(snowman, viewport.width, viewport.height, snow);
          const mass = snowmenSys.releaseHatSnow(snowman, d.startX, d.startY, bounds);
          if (mass > 0) {
            snow.receiveSnow(bounds.centerX + bounds.headRadius, 18, mass);
            particles?.emit('snow-puff', bounds.centerX, d.startY, 8, ['#FFFDF9', '#E5EDF5']);
            soundRef.current?.playSnowFall();
            return;
          }
        }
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
      // The next lesson uses this same ball as a right-click target.
      const released = physics.endDrag(!guideGrew.current);
      stackPreviewRef.current = null;
      if (guideGrew.current) {
        guideGrew.current = false;
        if (event.type === 'pointerup') completeGuideAction('grow');
      }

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
            completeGuideAction('stack');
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
  }, [completeGuideAction, installOrnament, stopped, scheduleSave, showToast, syncClickThrough, viewport.height, viewport.width]);

  const handleUpdateSnowman = useCallback(
    (
      id: string,
      patch: Omit<Partial<SnowmanData>, 'customization'> & { customization?: Partial<SnowmanCustomization> }
    ) => {
      const previous = guideStep.current ? stateRef.current.snowmen.find((sm) => sm.id === id)?.customization : undefined;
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
      if (previous && patch.customization) {
        const changes = patch.customization;
        if (changes.outfit && changes.outfit !== previous.outfit) completeGuideAction('outfit');
        if ((changes.outfitColor && changes.outfitColor !== previous.outfitColor) ||
            (changes.buttonColor && changes.buttonColor !== previous.buttonColor) ||
            (changes.accessoryColor && changes.accessoryColor !== previous.accessoryColor)) completeGuideAction('color');
        if (changes.accessory && changes.accessory !== previous.accessory) completeGuideAction('accessory');
      }
    },
    [completeGuideAction, scheduleSave, viewport.width]
  );

  const handleDeleteSnowman = useCallback(
    (id: string) => {
      const { snowmen, snowReserve } = stateRef.current;
      const target = snowmen.find((s) => s.id === id);
      if (!target) return;
      const mass = target.snowMass ?? target.radii.reduce((total, radius) => total + ballSnowMass(radius), 0);
      const credit = splitSnowCredit(snowReserve, mass, MAX_SNOW_RESERVE);
      const x = target.xRatio * viewport.width;
      if (credit.overflow > 0) snowRef.current?.receiveSnow(x, 23, credit.overflow);
      if (snowRef.current && particlesRef.current) {
        const y = snowRef.current.getSurfaceY(x, viewport.height) - 24;
        particlesRef.current.emit('snow-puff', x, y, 16, ['#FFFFFF', '#E6F2FC']);
        soundRef.current?.playSnowPop();
      }
      setSelectedSnowmanId(null);
      setState((prev) => {
        const next = {
          ...prev,
          snowmen: prev.snowmen.filter((s) => s.id !== id),
          snowReserve: credit.balance
        };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave, viewport.height, viewport.width]
  );

  const handlePickWallpaper = useCallback(async () => {
    if (guideSession.current) return;
    const picked = await window.snowscape?.pickCustomWallpaper();
    if (!picked || guideSession.current) return;
    updateSettings({
      customWallpaperPath: picked.path,
      customWallpaperUrl: picked.url
    });
    showToast('Özel arka plan görseli uygulandı');
  }, [showToast, updateSettings]);

  const handleClearWallpaper = useCallback(async () => {
    if (guideSession.current) return;
    await window.snowscape?.clearCustomWallpaper();
    updateSettings({
      customWallpaperPath: null,
      customWallpaperUrl: null
    });
  }, [updateSettings]);

  const toggleTree = useCallback(() => {
    setCollectionOpen((open) => !open); setRewardsOpen(false); setSettingsOpen(false); setSelectedOrnament(null);
  }, []);
  const toggleRewards = useCallback(() => {
    setRewardsOpen((open) => !open); setCollectionOpen(false); setSettingsOpen(false); setSelectedOrnament(null);
  }, []);
  const toggleSettings = useCallback(() => {
    setWeatherEntry(false);
    setSettingsOpen((open) => !open); setCollectionOpen(false); setRewardsOpen(false); setSelectedOrnament(null);
    completeGuideAction('settings');
  }, [completeGuideAction]);
  const openWeatherSettings = useCallback(() => {
    setWeatherEntry(true);
    setSettingsOpen(true); setCollectionOpen(false); setRewardsOpen(false); setSelectedOrnament(null);
  }, []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const spawnFromDock = useCallback(() => { if (!stopped) spawnSnowballFromReserve(); }, [stopped, spawnSnowballFromReserve]);

  const toggleScenePause = useCallback(() => {
    if (!guideSession.current) { togglePause(); return; }
    setPracticePaused(!practicePaused);
    completeGuideAction(practicePaused ? 'resume' : 'pause');
  }, [completeGuideAction, practicePaused]);

  const getGuideTarget = useCallback((step: GuideStep): GuideBounds | undefined => {
    const element = (...selectors: string[]) => {
      for (const selector of selectors) {
        const node = document.querySelector<HTMLElement>(selector);
        if (!node || !node.getClientRects().length) continue;
        const { x, y, width, height } = node.getBoundingClientRect();
        const panel = node.closest('.settings-drawer, .ornament-panel, .customizer-popover')?.getBoundingClientRect();
        const left = Math.max(3, x - 5, panel?.left ?? 0), top = Math.max(3, y - 4, panel?.top ?? 0);
        const right = Math.min(window.innerWidth - 3, x + width + 5, panel?.right ?? Infinity);
        const bottom = Math.min(window.innerHeight - 3, y + height + 4, panel?.bottom ?? Infinity);
        if (right - left > 6 && bottom - top > 6) return { x: left, y: top, width: right - left, height: bottom - top };
      }
    };
    const circle = (x: number, y: number, radius: number) =>
      ({ x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 });
    switch (step) {
      case 'create': return element('.spawn-ball');
      case 'grow': case 'delete': case 'stack': {
        const menu = step === 'delete' && element('.ball-menu button');
        if (menu) return menu;
        const balls = physicsRef.current?.getBalls();
        const ball = balls?.[step === 'stack' ? 1 : 0];
        return ball ? circle(ball.body.position.x, ball.body.position.y, ball.radius + 8) : element('.spawn-ball');
      }
      case 'outfit': return element('.customizer-popover [aria-label="Kıyafet"]', '.customizer-tabs button:nth-child(2)');
      case 'color': return element('.customizer-popover [title="Renk seç"]', '.customizer-tabs button:nth-child(3)');
      case 'accessory': return element('.customizer-popover [aria-label="Aksesuar"]', '.customizer-tabs button:nth-child(4)');
      case 'settings': return element('.settings-toggle');
      case 'plow-on': case 'plow-off': return element('.plow-count input', '.settings-toggle');
      case 'tree': {
        const scene = sceneRef.current;
        const width = viewportRef.current.width;
        const candidate = scene?.treeSnow.trees.find((tree) => tree.layer === 'middle' && tree.x > width * .30 && tree.x < width * .45);
        return candidate ? circle(candidate.x, candidate.y - candidate.scale * 28, 13) : undefined;
      }
      case 'roof': {
        const scene = sceneRef.current;
        const roof = scene?.roofSnow.roofs.find((item) => item.x > window.innerWidth * .1 &&
          !scene.hitTree(item.x, item.y - item.height * .4));
        return roof ? circle(roof.x, roof.y - roof.height * .4, 13) : undefined;
      }
      case 'gift': return guideGift.current && circle(guideGift.current.x, guideGift.current.y, guideGift.current.size + 8);
      case 'ornament': {
        const point = ornamentRef.current !== null && sceneRef.current?.plazaOrnamentSlots[0];
        return point ? circle(point.x, point.y, 11) : element('.ornament-grid button:not(:disabled)', '.ornament-toggle');
      }
      case 'collection': return element('[data-reward="lamp"]:not(:disabled)', '.winter-tabs button:nth-child(2)', '.winter-toggle');
      case 'weather': return element('.weather-mode-buttons', '.dock-weather-trigger');
      case 'profile': return element('[aria-label="Performans profili"]', '.settings-toggle');
      case 'pause': case 'resume': return element('.pause-toggle');
    }
  }, []);

  const theme = THEMES[state.settings.theme];
  const selectedSnowman = state.snowmen.find((s) => s.id === selectedSnowmanId) ?? null;
  const selectedBounds =
    selectedSnowman && snowmenSysRef.current && snowRef.current
      ? snowmenSysRef.current.getBounds(selectedSnowman, viewport.width, viewport.height, snowRef.current)
      : null;

  return (
    <div
      className="snowscape-root"
      data-guide-active={practicing || undefined}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(event) => {
        if ((event.target as HTMLElement).closest('.interactive-ui')) return;
        const ball = physicsRef.current?.hitTestBall(event.clientX, event.clientY);
        if (!ball || ball.isDragging) return;
        event.preventDefault();
        setBallMenu({ id: ball.id, x: event.clientX, y: event.clientY });
      }}
    >
      <canvas ref={canvasRef} className="snowscape-canvas" />

      {ballMenu && <div className="interactive-ui glass-panel ball-menu" style={{
        left: Math.max(8, Math.min(viewport.width - 174, ballMenu.x - 75)),
        top: Math.max(8, Math.min(viewport.height - 55, ballMenu.y - 48))
      }}>
        <button className="chip-btn" onClick={() => {
          const physics = physicsRef.current;
          const ball = physics?.getBalls().find((item) => item.id === ballMenu.id);
          if (ball && !ball.isDragging) {
            physics?.removeBall(ball.id);
            stackPreviewRef.current = null;
            snowRef.current?.receiveSnow(ball.body.position.x, 23, ball.mass);
            completeGuideAction('delete');
          }
          setBallMenu(null);
        }}>Kar topunu sil</button>
        <button className="icon-close-btn" aria-label="İptal" onClick={() => setBallMenu(null)}>×</button>
      </div>}
      {rewardsOpen && <WinterCollection state={state} theme={theme} onEquip={equipReward} onClose={() => setRewardsOpen(false)} />}
      {collectionOpen && <OrnamentCollection collection={state.ornaments} selected={ornamentRef.current}
        onSelect={setSelectedOrnament}
        onDrag={(item) => {
          ornamentDrag.current = item;
          if (item) syncClickThrough(item.x, item.y);
        }}
        onClose={() => { setCollectionOpen(false); setSelectedOrnament(null); }} />}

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
          winterRewards={state.winterCollection.unlocked}
          onEquipReward={(item) => equipReward(item, selectedSnowman.id)}
          anchorX={selectedBounds.centerX}
          anchorY={selectedBounds.headCenterY}
          anchorRadius={selectedBounds.maxRadius}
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
          key={guide === 'plow-on' || guide === 'plow-off' ? 'guide-plow' : guide === 'profile' ? 'guide-profile' : weatherEntry ? 'weather' : 'settings'}
          settings={state.settings}
          weather={liveWeather}
          reserve={state.snowReserve}
          ground={groundSnow}
          initialCategory={guide === 'profile' ? 'Sistem' : weatherEntry || guide === 'plow-on' || guide === 'plow-off' ? 'Kar ve Fizik' : undefined}
          runtime={viewRuntime}
          practicing={practicing}
          onStartGuide={startGuide}
          theme={theme}
          onChange={updateSettings}
          onPickWallpaper={handlePickWallpaper}
          onClearWallpaper={handleClearWallpaper}
          onTogglePause={toggleScenePause}
          onToggleHide={toggleHide}
          onQuit={quitFromSettings}
          onClose={closeSettings}
        />
      )}

      <FloatingDock
        theme={theme}
        weather={liveWeather}
        onOpenWeather={openWeatherSettings}
        runtime={viewRuntime}
        settingsOpen={settingsOpen}
        treeOpen={collectionOpen}
        rewardsOpen={rewardsOpen}
        onToggleTree={toggleTree}
        onToggleRewards={toggleRewards}
        onSpawnSnowball={spawnFromDock}
        onTogglePause={toggleScenePause}
        onToggleSettings={toggleSettings}
      />
      {guide && <Onboarding step={guide} theme={theme} getTarget={getGuideTarget} onStart={startGuide}
        onSkip={skipWelcome} onClose={closeGuide} onNavigate={navigateGuide} />}
    </div>
  );
};
