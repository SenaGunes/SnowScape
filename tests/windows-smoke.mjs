import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const profile = await mkdtemp(join(tmpdir(), 'snowscape-qa-'));
const executable = process.argv[2] ? resolve(process.argv[2]) : resolve('node_modules/electron/dist/electron.exe');
const electronArgs = process.argv[2] ? [] : ['.'];
const port = Number(process.env.SNOWSCAPE_QA_PORT || 9341);
const inspectPowerPort = process.env.SNOWSCAPE_QA_POWER_EVENTS === '1' ? port + 100 : 0;
const endpoint = 'http://127.0.0.1:' + port + '/json/list';
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const allAnimals = env.SNOWSCAPE_QA_ALL_ANIMALS === '1';
const sceneCheck = env.SNOWSCAPE_QA_LIVING === '1';
const snowSoak = env.SNOWSCAPE_QA_SNOW_SOAK === '1';
const weatherSoak = env.SNOWSCAPE_QA_WEATHER_SOAK === '1';
const weatherCheck = weatherSoak || env.SNOWSCAPE_QA_WEATHER === '1';
const celebrationCheck = sceneCheck || env.SNOWSCAPE_QA_CELEBRATION === '1';
const panelCheck = celebrationCheck || env.SNOWSCAPE_QA_PANEL === '1';
const releaseCheck = env.SNOWSCAPE_QA_RELEASE === '1';
const guideCheck = env.SNOWSCAPE_QA_GUIDE;
const performanceLog = env.SNOWSCAPE_QA_PERFORMANCE_LOG;
const soakSeconds = Number(env.SNOWSCAPE_QA_SOAK_SECONDS || 0);
if (celebrationCheck || snowSoak) {
  assert.equal(process.argv[2], undefined, 'The scene checks need the Vite renderer and the local Electron executable');
  env.VITE_DEV_SERVER_URL = 'http://127.0.0.1:' + (snowSoak ? '5174' : '5173');
}
let child;
let vite;

async function launch() {
  const mainDebug = inspectPowerPort ? ['--inspect=127.0.0.1:' + inspectPowerPort] : [];
  child = spawn(executable, [...mainDebug, ...electronArgs, '--remote-debugging-port=' + port, '--user-data-dir=' + profile], {
    env, stdio: 'ignore'
  });
  for (let i = 0; i < 900; i++) {
    if (child.exitCode !== null) throw new Error('Electron exited during startup');
    const targets = await fetch(endpoint, { signal: AbortSignal.timeout(2500) }).then((response) => response.json()).catch(() => []);
    const target = targets.find((entry) => entry.type === 'page');
    if (target) return connect(target.webSocketDebuggerUrl);
    await delay(100);
  }
  throw new Error('SnowScape debug target did not appear');
}

async function connect(url, renderer = true) {
  const ws = new WebSocket(url);
  await once(ws, 'open');
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    const handler = pending.get(message.id);
    if (handler) {
      pending.delete(message.id);
      handler(message);
    }
  });
  function send(method, params = {}, timeoutMs = 8000) {
    const requestId = ++id;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(requestId);
        reject(new Error(method + ' timed out'));
      }, timeoutMs);
      pending.set(requestId, (message) => {
        clearTimeout(timeout);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
      });
      ws.send(JSON.stringify({ id: requestId, method, params }));
    });
  }
  if (renderer) await send('Runtime.enable');
  return {
    errors,
    send,
    close: () => ws.close(),
    async evaluate(expression, timeoutMs) {
      // Keep awaited renderer promises reachable while Chromium collects the hidden or busy window.
      const source = renderer ? `globalThis.qaEvaluation = eval(${JSON.stringify(expression)})` : expression;
      const result = await send('Runtime.evaluate', { expression: source, awaitPromise: true, returnByValue: true }, timeoutMs)
        .catch((error) => { throw new Error(`${error.message} during ${expression.slice(0, 180)}`, { cause: error }); });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    }
  };
}

async function browserProcesses() {
  const info = await fetch('http://127.0.0.1:' + port + '/json/version').then(response => response.json());
  const browser = await connect(info.webSocketDebuggerUrl, false);
  try {
    return (await browser.send('SystemInfo.getProcessInfo')).processInfo;
  } finally {
    browser.close();
  }
}

async function quit(client) {
  const pids = releaseCheck ? (await browserProcesses()).map(({ id }) => Number(id)) : [];
  await client.evaluate('setTimeout(() => window.snowscape.quitApp(), 50); true');
  let pageGone = false;
  for (let i = 0; i < 120; i++) {
    const targets = await fetch(endpoint, { signal: AbortSignal.timeout(500) }).then((response) => response.json()).catch(() => []);
    if (!targets.some((entry) => entry.type === 'page')) { pageGone = true; break; }
    await delay(100);
  }
  client.close();
  assert.equal(pageGone, true, 'Renderer should close after quit');
  if (child.exitCode === null) {
    const [code] = await Promise.race([once(child, 'exit'), delay(30000, [-1], { ref: false })]);
    assert.equal(code, 0, 'Launcher should exit within 30 seconds of closing the renderer');
  } else {
    assert.equal(child.exitCode, 0);
  }
  if (pids.length) {
    const stillAlive = () => pids.filter((pid) => {
      try { process.kill(pid, 0); return true; }
      catch (error) { return error.code !== 'ESRCH'; }
    });
    for (let attempt = 0; attempt < 25 && stillAlive().length; attempt++) await delay(100);
    assert.deepEqual(stillAlive(), [], 'No Electron process from the closed instance should remain');
  }
}

async function measure(client) {
  return client.evaluate(`new Promise((resolve) => {
    const ctx = document.querySelector('.snowscape-canvas').getContext('2d');
    const clear = ctx.clearRect;
    const times = [];
    const start = performance.now();
    ctx.clearRect = (...args) => { times.push(performance.now()); return clear.apply(ctx, args); };
    setTimeout(() => {
      ctx.clearRect = clear;
      const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
      resolve({ frames: times.length, fps: +(1000 * times.length / (performance.now() - start)).toFixed(1),
        meanIntervalMs: +(intervals.reduce((a, b) => a + b, 0) / Math.max(1, intervals.length)).toFixed(1),
        p95IntervalMs: +(intervals[Math.floor(intervals.length * 0.95)] || 0).toFixed(1) });
    }, 2200);
  })`, 25_000);
}

async function measureResources() {
  const endpointInfo = await fetch('http://127.0.0.1:' + port + '/json/version').then((result) => result.json());
  const browser = await connect(endpointInfo.webSocketDebuggerUrl, false);
  const { processInfo } = await browser.send('SystemInfo.getProcessInfo');
  browser.close();
  const pids = processInfo.map(({ id }) => Number(id)).filter(Number.isSafeInteger);
  assert.ok(pids.length >= 3);
  const run = promisify(execFile);
  const sampleCpu = run('powershell.exe', ['-NoProfile', '-Command',
    '$ids=@(' + pids.join(',') + '); $before=@{}; Get-Process -Id $ids | ForEach-Object { $before[$_.Id]=$_.CPU }; ' +
    '$clock=[Diagnostics.Stopwatch]::StartNew(); Start-Sleep -Seconds 5; ' +
    '$rows=@(Get-Process -Id $ids | ForEach-Object { @{id=$_.Id; cpu=[math]::Round(($_.CPU-$before[$_.Id])*100/$clock.Elapsed.TotalSeconds/[Environment]::ProcessorCount,2); ' +
    'memoryMiB=[math]::Round($_.WorkingSet64/1MB,1); privateMiB=[math]::Round($_.PrivateMemorySize64/1MB,1)} }); ConvertTo-Json -InputObject $rows -Compress']);
  const sampleGpu = run('typeperf.exe', ['\\GPU Engine(*)\\Utilization Percentage', '-sc', '5', '-si', '1'], { maxBuffer: 8 * 1024 * 1024 });
  const [cpu, gpu] = await Promise.allSettled([sampleCpu, sampleGpu]);
  if (cpu.status === 'rejected') throw cpu.reason;
  const processes = JSON.parse(cpu.value.stdout).map((row) => ({
    ...row, type: processInfo.find(({ id }) => Number(id) === row.id)?.type
  }));
  const summed = (key) => +processes.reduce((sum, row) => sum + row[key], 0).toFixed(1);
  const result = { cpu: summed('cpu'), memoryMiB: summed('memoryMiB'), privateMiB: summed('privateMiB'), processes };
  if (gpu.status === 'fulfilled') {
    const lines = gpu.value.stdout.split(/\r?\n/).filter((line) => line.startsWith('"'));
    const columns = lines[0]?.split('","') ?? [];
    const rows = lines.slice(1).map((line) => line.split('","').map((value) => Number(value.replaceAll('"', ''))));
    const engines = columns.map((name, index) => ({ name, values: rows.map((row) => row[index]).filter(Number.isFinite) }))
      .filter(({ name, values }) => values.length && pids.includes(Number(/pid_(\d+)_/i.exec(name)?.[1])));
    if (engines.length) {
      result.gpuMean = +Math.max(...engines.map(({ values }) => values.reduce((a, b) => a + b, 0) / values.length)).toFixed(1);
      result.gpuPeak = +Math.max(...engines.flatMap(({ values }) => values)).toFixed(1);
      result.gpuEngines = engines.map(({ name, values }) => ({
        type: /_engtype_([^)]*)/i.exec(name)?.[1] ?? 'unknown', pid: Number(/pid_(\d+)_/i.exec(name)?.[1]),
        mean: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
      })).filter(({ mean }) => mean >= 0.1).sort((a, b) => b.mean - a.mean);
    }
  }
  console.log('Windows resource sample:', JSON.stringify(result));
  return result;
}

async function performanceRun() {
  if (env.SNOWSCAPE_QA_STATIC_SCENE === '1') {
    await writeFile(join(profile, 'snowscape-state.json'), JSON.stringify({
      version: 1, settings: { plowCount: 0, livingWorldEnabled: false, weatherMode: 'flurries',
        snowDensity: 55, windStrength: 10, performanceProfile: 'balanced' }
    }));
  }
  const client = await launch();
  await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
  if (weatherCheck) await checkWeather(client);
  await client.evaluate("window.snowscape.setAlwaysOnTop(true)");
  await delay(4000);
  await client.send('Performance.enable');
  const started = Date.now();
  const cadence = Math.max(10, Number(env.SNOWSCAPE_QA_SAMPLE_SECONDS || 60));
  for (let second = 0; second <= soakSeconds; second += cadence) {
    await delay(Math.max(0, second * 1000 - (Date.now() - started)));
    await client.evaluate(`(() => {
      const context = document.querySelector('.snowscape-canvas').getContext('2d');
      const clear = context.clearRect;
      const times = [];
      const sample = window.qaFrameSample = { start: performance.now(), times, raf: 0, token: 0 };
      context.clearRect = function (...args) { times.push(performance.now()); return clear.apply(this, args); };
      const onFrame = () => { sample.raf++; sample.token = requestAnimationFrame(onFrame); };
      sample.token = requestAnimationFrame(onFrame);
      sample.stop = () => { context.clearRect = clear; cancelAnimationFrame(sample.token); };
    })()`);
    await delay(2200);
    const frames = await client.evaluate(`(() => {
      const sample = window.qaFrameSample;
      const elapsed = performance.now() - sample.start;
      sample.stop();
      delete window.qaFrameSample;
      const times = sample.times;
      const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a,b) => a-b);
      const rate = (count) => +(1000 * count / elapsed).toFixed(1);
      return { frames: times.length, fps: rate(times.length), rafFps: rate(sample.raf), sampleMs: +elapsed.toFixed(0),
        meanIntervalMs: +(intervals.reduce((sum, ms) => sum + ms, 0) / Math.max(1, intervals.length)).toFixed(1),
        p95IntervalMs: +(intervals[Math.floor(intervals.length * .95)] || 0).toFixed(1),
        visibility: document.visibilityState };
    })()`, 25_000);
    const resources = await measureResources();
    const metrics = (await client.send('Performance.getMetrics')).metrics;
    const weather = await client.evaluate('window.snowscape.getWeather()');
    const data = { second, ...frames, ...resources, forecastFetchedAt: weather.current?.fetchedAt ?? null,
      heapUsedMiB: +(metrics.find(({ name }) => name === 'JSHeapUsedSize').value / 2 ** 20).toFixed(2),
      nodes: metrics.find(({ name }) => name === 'Nodes').value };
    await appendFile(performanceLog, JSON.stringify(data) + '\n');
    console.log('Performance:', JSON.stringify(data));
  }
  await client.send('Profiler.enable');
  await client.send('Profiler.setSamplingInterval', { interval: 1000 });
  await client.send('Profiler.start');
  await delay(8000);
  const { profile: cpuProfile } = await client.send('Profiler.stop');
  await writeFile(performanceLog + '.cpuprofile', JSON.stringify(cpuProfile));
  assert.deepEqual(client.errors, []);
  await quit(client);
}

async function checkFullscreen(client) {
  const foreground = spawn('powershell.exe', ['-NoProfile', '-Command', `
Add-Type -AssemblyName System.Windows.Forms
$form = New-Object Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.StartPosition = 'Manual'
$form.Bounds = [Windows.Forms.Screen]::PrimaryScreen.Bounds
$form.TopMost = $true
$form.Add_Shown({ $form.Activate(); Write-Output 'shown' })
$form.ShowDialog() | Out-Null
`], { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await waitForRenderer(client, '(async()=> (await window.snowscape.getRuntimeState()).systemPaused === true)()');
    assert.equal((await measure(client)).frames, 0);
    console.log('Fullscreen foreground pauses renderer and hides overlay');
  } finally {
    if (foreground.exitCode === null) foreground.kill();
  }
  await waitForRenderer(client, '(async()=> (await window.snowscape.getRuntimeState()).systemPaused === false)()');
  assert.ok((await measure(client)).frames > 25);
}

async function checkPowerEvents(client) {
  const targets = await fetch('http://127.0.0.1:' + inspectPowerPort + '/json/list').then(response => response.json());
  const main = await connect(targets[0].webSocketDebuggerUrl, false);
  const emit = (event) => main.evaluate(`process.getBuiltinModule('module').createRequire(process.cwd() + '/package.json')
    ('electron').powerMonitor.emit('${event}')`);
  try {
    await emit('suspend');
    await waitForRenderer(client, '(async()=> (await window.snowscape.getRuntimeState()).systemPaused === true)()');
    assert.equal((await measure(client)).frames, 0);
    await emit('resume');
    await waitForRenderer(client, '(async()=> (await window.snowscape.getRuntimeState()).systemPaused === false)()');
    assert.ok((await measure(client)).frames > 25);
    console.log('Electron power events: simulated suspend halted frames; resume restored the overlay.');
  } finally { main.close(); }
}

async function checkNativePointer(client, metrics, withGuide = false) {
  assert.equal(metrics.scaleFactor, 1);
  const dock = await client.evaluate("document.querySelector('[title=\"SnowScape Ayarları\"]').getBoundingClientRect().toJSON()");
  const guideButton = withGuide
    ? await client.evaluate("document.querySelector('.guide-actions .guide-primary').getBoundingClientRect().toJSON()")
    : dock;
  await client.evaluate('window.snowscape.setAlwaysOnTop(true)');
  const command = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class SnowPointerProbe {
  [StructLayout(LayoutKind.Sequential)] public struct Point { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out Point p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point p);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
}
'@
function PointerTarget([int]$x,[int]$y) {
  $null = [SnowPointerProbe]::SetCursorPos($x,$y)
  Start-Sleep -Milliseconds 350
  $point = New-Object 'SnowPointerProbe+Point'
  $null = [SnowPointerProbe]::GetCursorPos([ref]$point)
  [uint32]$process = 0
  $null = [SnowPointerProbe]::GetWindowThreadProcessId([SnowPointerProbe]::WindowFromPoint($point),[ref]$process)
  Get-Process -Id $process | Select-Object -ExpandProperty ProcessName
}
$old = New-Object 'SnowPointerProbe+Point'
$null = [SnowPointerProbe]::GetCursorPos([ref]$old)
try {
  $sky = PointerTarget SKY_X SKY_Y
  $dock = PointerTarget DOCK_X DOCK_Y
  $guide = PointerTarget GUIDE_X GUIDE_Y
  $tray = [SnowPointerProbe]::FindWindow('Shell_TrayWnd',$null)
  $rect = New-Object 'SnowPointerProbe+Rect'
  $null = [SnowPointerProbe]::GetWindowRect($tray,[ref]$rect)
  $taskbar = PointerTarget ([int](($rect.L+$rect.R)/2)) ([int](($rect.T+$rect.B)/2))
  @{sky=$sky;dock=$dock;taskbar=$taskbar;guide=$guide} | ConvertTo-Json -Compress
} finally { $null = [SnowPointerProbe]::SetCursorPos($old.X,$old.Y) }
`.replace('SKY_X', String(Math.round(metrics.x + metrics.width * .58)))
    .replace('SKY_Y', String(Math.round(metrics.y + metrics.height * .22)))
    .replace('DOCK_X', String(Math.round(metrics.x + dock.x + dock.width / 2)))
    .replace('DOCK_Y', String(Math.round(metrics.y + dock.y + dock.height / 2)))
    .replace('GUIDE_X', String(Math.round(metrics.x + guideButton.x + guideButton.width / 2)))
    .replace('GUIDE_Y', String(Math.round(metrics.y + guideButton.y + guideButton.height / 2)));
  try {
    const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-Command', command]);
    const hits = JSON.parse(stdout);
    assert.ok(hits.sky && hits.sky.toLowerCase() !== 'snowscape', JSON.stringify(hits));
    assert.equal(hits.dock?.toLowerCase(), 'snowscape', JSON.stringify(hits));
    assert.equal(hits.taskbar?.toLowerCase(), 'explorer', JSON.stringify(hits));
    if (withGuide) assert.equal(hits.guide?.toLowerCase(), 'snowscape', JSON.stringify(hits));
    console.log('Native Windows targets:', JSON.stringify(hits));
  } finally {
    await client.evaluate('window.snowscape.setAlwaysOnTop(false)');
  }
}

async function checkWallpaper(client) {
  const pixels = await client.evaluate(`(async () => {
    const [{ SceneRenderer }, { THEMES }] = await Promise.all([
      import('/src/engine/SceneRenderer.ts'), import('/src/themes/themes.ts')
    ]);
    const scene = new SceneRenderer();
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const theme = THEMES['pastel-morning'];
    const sample = () => [...ctx.getImageData(240, 185, 1, 1).data];
    const draw = (opacity, wallpaperOpacity) => {
      ctx.clearRect(0, 0, 480, 320);
      scene.draw(ctx, 480, 320, theme, opacity, wallpaperOpacity);
      return sample();
    };
    const noBackdrop = draw(0, 1);
    const subtleVeil = draw(.72, 1);
    const source = document.createElement('canvas');
    source.width = source.height = 2;
    const paint = source.getContext('2d');
    paint.fillStyle = '#597696';
    paint.fillRect(0, 0, 2, 2);
    scene.setCustomWallpaper(source.toDataURL());
    await new Promise((resolve) => setTimeout(resolve, 200));
    const customOnly = draw(.72, 1);
    scene.setCustomWallpaper(null);
    const restoredVeil = draw(.72, 1);
    return { noBackdrop, subtleVeil, customOnly, restoredVeil };
  })()`);
  assert.equal(pixels.noBackdrop[3], 0);
  assert.ok(pixels.subtleVeil[3] > 0 && pixels.subtleVeil[3] < 24);
  assert.deepEqual(pixels.customOnly, [89, 118, 150, 255]);
  assert.deepEqual(pixels.restoredVeil, pixels.subtleVeil);
  console.log('Wallpaper and veil:', JSON.stringify(pixels));
}

async function checkRoof(client) {
  const trace = await client.evaluate(`(async () => {
    const { RoofSnow } = await import('/src/engine/RoofSnow.ts');
    const update = RoofSnow.prototype.update;
    let model, terrain;
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    RoofSnow.prototype.update = function (dt, precipitation, snow) {
      model = this;
      terrain = snow;
      return update.call(this, dt, precipitation, snow);
    };
    try {
      await sleep(200);
      const roof = model.roofs.find((item) => Math.abs(item.x / innerWidth - .173) < .004);
      const target = roof.x + roof.width * .62;
      const depth = terrain.getHeightAt(target);
      const before = roof.mass;
      document.querySelector('.snowscape-root').dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: roof.x, clientY: roof.y - roof.height * .83
      }));
      const after = roof.mass;
      const moving = model.slides.length === 1;
      await sleep(1100);
      return { depth, next: terrain.getHeightAt(target), before, after, moving, landed: model.slides.length === 0 };
    } finally {
      RoofSnow.prototype.update = update;
    }
  })()`);
  assert.ok(trace.moving && trace.landed && trace.after < trace.before && trace.next > trace.depth);
  console.log('Roof interaction:', JSON.stringify(trace));
}

async function checkTree(client) {
  const result = await client.evaluate(`(async () => {
    const { TreeSnow } = await import('/src/engine/TreeSnow.ts');
    const { PhysicsWorld } = await import('/src/engine/PhysicsWorld.ts');
    const tick = TreeSnow.prototype.update;
    const spawn = PhysicsWorld.prototype.spawnBall;
    let meadow;
    let spawned = false;
    const root = document.querySelector('.snowscape-root');
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    TreeSnow.prototype.update = function (...args) {
      const tree = this.trees.find((item) => item.layer === 'front' &&
        item.x > innerWidth * .31 && item.x < innerWidth * .38 &&
        this.hit(item.x, item.y - 23 * item.scale) === item);
      if (tree) meadow = { snow: args[2], tree };
      return tick.apply(this, args);
    };
    PhysicsWorld.prototype.spawnBall = function (...args) {
      spawned = true;
      return spawn.apply(this, args);
    };
    const gesture = (type, x, y) => root.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }));
    try {
      await wait(180);
      const { tree, snow } = meadow;
      const x = tree.x;
      const y = tree.y - 23 * tree.scale;
      const before = snow.getHeightAt(x);
      const branchBefore = tree.snow;
      gesture('pointerdown', x, y);
      gesture('pointermove', x + 30, y);
      gesture('pointerup', x + 30, y);
      const branchAfter = tree.snow;
      await wait(800);
      const after = snow.getHeightAt(x);
      gesture('pointerdown', x, snow.getSurfaceY(x, innerHeight) + 2);
      gesture('pointerup', x, snow.getSurfaceY(x, innerHeight) + 2);
      return { before, after, branchBefore, branchAfter, spawned };
    } finally {
      TreeSnow.prototype.update = tick;
      PhysicsWorld.prototype.spawnBall = spawn;
    }
  })()`);
  assert.ok(result.branchAfter < result.branchBefore && result.after > result.before && result.spawned);
  console.log('Tree interaction:', JSON.stringify(result));
}

async function checkScene(client) {
  const variants = await client.evaluate(`(async () => {
    const [{ PlowSystem }, { SnowEngine }, { THEMES }, { getWinterReward }] = await Promise.all([
      import('/src/engine/PlowSystem.ts'), import('/src/engine/SnowEngine.ts'),
      import('/src/themes/themes.ts'), import('/shared/winterCollection.ts')
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    const snow = new SnowEngine(180, 92);
    const theme = Object.values(THEMES)[0];
    const plows = new PlowSystem();
    const signature = (id, cabin) => {
      ctx.clearRect(0, 0, 180, 100);
      plows.drawVehicle(ctx, { id, x: 90, dir: 1, facing: 1, laneOffset: 0, mode: 'clear',
        carriedSnow: 450, wheelAngle: 1.2, flash: 0, bladeTravel: 1 }, snow, 92, theme, 2,
        getWinterReward('paint'), getWinterReward(cabin));
      const pixels = ctx.getImageData(0, 15, 180, 30).data;
      return Array.from(pixels.filter((_, index) => index % 4 === 3), alpha => alpha > 170 ? 1 : 0).join('');
    };
    return [
      new Set([signature(0), signature(1), signature(2)]).size,
      signature(0, 'cabin') !== signature(0, 'cabin-dusk')
    ];
  })()`);
  assert.deepEqual(variants, [3, true]);
  console.log('Distinct plow silhouettes with shared paint:', JSON.stringify(variants));
  await client.evaluate(`(async () => {
    const [{ PlowSystem }, { LivingWorld }, { SceneRenderer }] = await Promise.all([
      import('/src/engine/PlowSystem.ts'), import('/src/engine/LivingWorld.ts'), import('/src/engine/SceneRenderer.ts')
    ]);
    const update = PlowSystem.prototype.update;
    const trace = window.sceneTrace = {
      transitions: [], animals: [], train: false, sleigh: false, gift: false,
      giftPhases: [], heightRange: [Infinity, -Infinity], sleighExit: false, bird: false, village: []
    };
    const drawScene = SceneRenderer.prototype.draw;
    SceneRenderer.prototype.draw = function (...args) {
      const result = drawScene.apply(this, args);
      window.qaOrnamentSlots = this.plazaOrnamentSlots;
      const snapshot = this.getVillageSnapshot();
      const signature = JSON.stringify(snapshot);
      if (!trace.village.some((item) => JSON.stringify(item) === signature)) trace.village.push(snapshot);
      return result;
    };
    const updateLiving = LivingWorld.prototype.update;
    let livingFixtureStarted = false;
    LivingWorld.prototype.update = function (...args) {
      if (!livingFixtureStarted) {
        livingFixtureStarted = true;
        this.sleigh = null;
        this.sleighCooldown = 3;
        this.gifts.clear();
      }
      window.qaSnow = args[5];
      window.qaSound = args[10];
      const before = this.sleigh;
      const result = updateLiving.apply(this, args);
      if (!before && this.sleigh) this.sleigh.giftCount = 2; // deterministic integration fixture
      if (before && !this.sleigh) trace.sleighExit = true;
      if (this.sleigh) {
        trace.sleighX = this.sleigh.x;
        const y = this.sleigh.y + this.flightLift(this.sleigh.phase);
        trace.heightRange[0] = Math.min(trace.heightRange[0], y);
        trace.heightRange[1] = Math.max(trace.heightRange[1], y);
      }
      const landed = this.gifts.boxes.find((box) => box.phase === 'landed');
      trace.landed = landed ? { x: landed.x, y: landed.y } : null;
      for (const box of this.gifts.boxes) {
        if (!trace.giftPhases.includes(box.phase)) trace.giftPhases.push(box.phase);
      }
      return result;
    };
    let ticks = 0;
    let previous = '';
    PlowSystem.prototype.update = function (...args) {
      const [, width, height, snow] = args;
      ticks++;
      if (ticks === 20) {
        trace.idle = this.getPlows().length === 0;
        const makeDrift = (from, to, amount) => {
          for (let x = width * from; x < width * to; x += 9) snow.addSnowAt(x, 12, amount);
        };
        makeDrift(0.13, 0.26, 9);
        makeDrift(0.835, 0.949, 33);
        trace.pileBefore = snow.getHeightAt(width - 52);
        trace.depthBefore = snow.getHeightAt(width * 0.89);
        trace.upperAlpha = document.querySelector('.snowscape-canvas').getContext('2d')
          .getImageData(Math.round(width * 0.5), Math.round(height * 0.33), 1, 1).data[3];
      }
      const before = this.getPlows()[0];
      update.apply(this, args);
      const vehicle = this.getPlows()[0];
      const key = vehicle ? vehicle.id + ':' + vehicle.mode : 'idle';
      if (ticks > 20 && key !== previous) {
        trace.transitions.push({
          key, x: vehicle?.x, targetStart: vehicle?.zone.start, width,
          lastX: before?.x
        });
        previous = key;
      }
      if (vehicle?.id === 0 && vehicle.mode === 'exit' && trace.depthAfter === undefined) {
        trace.pileAfter = snow.getHeightAt(width - 52);
        trace.depthAfter = snow.getHeightAt(width * 0.89);
      }
    };
    if (${allAnimals}) {
      const updateWildlife = LivingWorld.prototype.update;
      let preparedExit = false;
      LivingWorld.prototype.update = function (...args) {
        if (!preparedExit && trace.animals.length === 2 && this.critters.length === 2) {
          const animal = this.critters[0];
          animal.x = animal.dir === 1 ? args[2] + 43 : -43;
          preparedExit = true;
        }
        return updateWildlife.apply(this, args);
      };
    }
    for (const [method, key] of [['drawSleigh', 'sleigh'], ['drawGift', 'gift'], ['drawRailTraffic', 'train'], ['drawCritter', 'animals']]) {
      const original = LivingWorld.prototype[method];
      LivingWorld.prototype[method] = function (...args) {
        if (key === 'animals') {
          if (args[1].x >= 0 && args[1].x <= innerWidth && !trace.animals.includes(args[1].kind)) {
            trace.animals.push(args[1].kind);
          }
        } else if (key !== 'train' || this.train) {
          trace[key] = true;
        }
        return original.apply(this, args);
      };
    }
    const drawBird = LivingWorld.prototype.drawBird;
    LivingWorld.prototype.drawBird = function (...args) {
      trace.bird = true;
      return drawBird.apply(this, args);
    };
    return true;
  })()`);
  let trace;
  let sceneCaptured = false;
  let plowMeasured = false;
  let sleighCaptured = false;
  const animalCount = allAnimals ? 3 : 2;
  for (let i = 0; i < (allAnimals ? 240 : 132); i++) {
    await delay(500);
    trace = await client.evaluate('window.sceneTrace');
    const keys = trace.transitions.map(({ key }) => key);
    if (!plowMeasured && keys.at(-1) === '0:clear') {
      console.log('Active plow performance:', JSON.stringify(await measure(client)));
      plowMeasured = true;
    }
    if (!sleighCaptured && !trace.sleighExit && trace.sleighX > 600 && trace.sleighX < 1230 && env.SNOWSCAPE_QA_SLEIGH_SCREENSHOT) {
      const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(env.SNOWSCAPE_QA_SLEIGH_SCREENSHOT, Buffer.from(data, 'base64'));
      sleighCaptured = true;
    }
    if (!sceneCaptured && keys.includes('0:clear') && process.env.SNOWSCAPE_QA_SCENE_SCREENSHOT) {
      await client.evaluate(`(() => {
        document.documentElement.style.background = '#A79BC2';
        document.body.style.background = '#A79BC2';
      })()`);
      const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(process.env.SNOWSCAPE_QA_SCENE_SCREENSHOT, Buffer.from(data, 'base64'));
      sceneCaptured = true;
    }
    const previousExit = keys.indexOf('1:exit');
    if (previousExit >= 0 && keys[previousExit + 1] === 'idle' &&
        trace.gift && trace.train && trace.sleighExit && trace.landed && trace.animals.length >= animalCount) break;
  }
  const first = trace.transitions.findIndex(({ key }) => key === '0:approach');
  const firstMission = trace.transitions.slice(first, first + 6);
  assert.deepEqual(firstMission.map(({ key }) => key), ['0:approach', '0:clear', '0:deliver', '0:exit', 'idle', '1:approach']);
  assert.ok(firstMission[0].x > firstMission[0].width, JSON.stringify(firstMission));
  assert.ok(firstMission[0].targetStart > firstMission[0].width * 0.7);
  assert.ok(firstMission[4].lastX > firstMission[0].width);
  assert.ok(trace.idle && trace.depthAfter < trace.depthBefore && trace.pileAfter > trace.pileBefore);
  assert.ok(trace.upperAlpha < 16);
  assert.ok(trace.train && trace.sleigh && trace.gift && trace.animals.length >= animalCount);
  assert.ok(trace.bird && trace.village.some(({ houses, ornamentSlots, ornamentsInstalled }) =>
    houses === 8 && ornamentSlots === 12 && ornamentsInstalled === 0));
  assert.ok(new Set(trace.village.map(({ litWindows }) => litWindows)).size > 1);
  const secondEntry = trace.transitions.find(({ key }) => key === '1:approach');
  const secondExit = trace.transitions.findIndex(({ key }) => key === '1:exit');
  const secondDeparture = trace.transitions[secondExit + 1];
  assert.ok(secondEntry && secondExit >= 0 && secondDeparture?.key === 'idle' &&
    ((secondEntry.x < 0 && secondDeparture.lastX < 0) ||
      (secondEntry.x > secondEntry.width && secondDeparture.lastX > secondEntry.width)), JSON.stringify(trace.transitions));
  assert.ok(trace.sleighExit && trace.heightRange[1] - trace.heightRange[0] > 10);
  assert.deepEqual(trace.giftPhases.slice(0, 3), ['fall', 'bounce', 'landed']);
  const opened = await client.evaluate(`(async () => {
    const { landed } = window.sceneTrace;
    const root = document.querySelector('.snowscape-root');
    const before = await window.snowscape.loadState();
    const gesture = () => root.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: landed.x, clientY: landed.y
    }));
    gesture();
    gesture();
    await new Promise((resolve) => setTimeout(resolve, 260));
    const after = await window.snowscape.loadState();
    return {
      inventory: after.giftRewards,
      ornaments: after.ornaments,
      gained: after.snowReserve - before.snowReserve,
      opening: window.sceneTrace.giftPhases.includes('opening')
    };
  })()`);
  assert.equal(opened.inventory.length, 1);
  assert.ok(Math.abs(opened.gained - 15) < 1e-8, JSON.stringify(opened));
  assert.equal(opened.opening, true);
  assert.deepEqual(opened.ornaments.unlocked, [0]);
  assert.ok(Math.abs(trace.landed.x / trace.transitions[0].width - .515) < .07);
  await client.evaluate("document.querySelector('.ornament-toggle').click()");
  await waitForRenderer(client, "Boolean(document.querySelector('.ornament-grid button'))");
  await client.evaluate("document.querySelector('.ornament-grid button').click()");
  const slot = await client.evaluate('window.qaOrnamentSlots[0]');
  const pointer = { x: slot.x, y: slot.y, button: 'left', clickCount: 1 };
  await client.send('Input.dispatchMouseEvent', { ...pointer, type: 'mousePressed' });
  await client.send('Input.dispatchMouseEvent', { ...pointer, type: 'mouseReleased' });
  await waitForRenderer(client, "(async()=> (await window.snowscape.loadState()).ornaments.placed[0] === 0)()");
  await waitForRenderer(client, 'Boolean(window.sceneTrace.landed)');
  await client.evaluate(`(() => {
    const { x, y } = window.sceneTrace.landed;
    document.querySelector('.snowscape-root').dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: x, clientY: y
    }));
  })()`);
  await waitForRenderer(client, 'document.querySelectorAll(".ornament-grid button").length === 2');
  const card = await client.evaluate(`(() => {
    const rect = document.querySelectorAll('.ornament-grid button')[1].getBoundingClientRect();
    return {x: rect.x + rect.width / 2, y: rect.y + rect.height / 2};
  })()`);
  const secondSlot = await client.evaluate('window.qaOrnamentSlots[1]');
  await client.evaluate(`(() => {
    window.qaDragEvents = [];
    for (const kind of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture']) {
      document.addEventListener(kind, (event) => window.qaDragEvents.push({
        kind, x: event.clientX, y: event.clientY, target: event.target.tagName
      }), { capture: true });
    }
  })()`);
  await client.send('Input.dispatchMouseEvent', { ...card, type: 'mouseMoved' });
  await client.send('Input.dispatchMouseEvent', { ...card, button: 'left', buttons: 1, clickCount: 1, type: 'mousePressed' });
  await waitForRenderer(client, "document.querySelectorAll('.ornament-grid button')[1].getAttribute('aria-pressed') === 'true'");
  await client.send('Input.dispatchMouseEvent', { x: secondSlot.x, y: secondSlot.y, buttons: 1, type: 'mouseMoved' });
  await client.send('Input.dispatchMouseEvent', { x: secondSlot.x, y: secondSlot.y, button: 'left', clickCount: 1, type: 'mouseReleased' });
  try {
    await waitForRenderer(client, "(async()=> (await window.snowscape.loadState()).ornaments.placed[1] === 1)()");
  } catch (error) {
    console.error('Ornament drag events:', JSON.stringify(await client.evaluate('window.qaDragEvents.slice(-12)')));
    throw error;
  }
  await client.evaluate("document.querySelector('.ornament-panel header button').click()");
  const responsive = [];
  for (const [width, height] of [[1366, 768], [1600, 900], [2560, 1440]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await delay(250);
    responsive.push(await client.evaluate(`(() => {
      const canvas = document.querySelector('.snowscape-canvas');
      return { width: innerWidth, height: innerHeight, canvasWidth: canvas.width, canvasHeight: canvas.height };
    })()`));
  }
  await client.send('Emulation.clearDeviceMetricsOverride');
  await client.evaluate(`window.dispatchEvent(new Event('resize'))`);
  await delay(500);
  assert.deepEqual(responsive.map(({ width, height }) => [width, height]), [[1366,768],[1600,900],[2560,1440]]);
  assert.ok(responsive.every(({ width, height, canvasWidth, canvasHeight }) =>
    canvasWidth >= width && canvasHeight >= height));
  console.log('Electron scene:', JSON.stringify(trace));
  console.log('Live gift:', JSON.stringify(opened));
  console.log('Live ornament placements:', JSON.stringify(await client.evaluate('(async()=> (await window.snowscape.loadState()).ornaments.placed.slice(0,2))()')));
  console.log('Responsive scene:', JSON.stringify(responsive));
}

async function waitForRenderer(client, condition, attempts = 140) {
  for (let i = 0; i < attempts; i++) {
    if (await client.evaluate(condition)) return;
    await delay(125);
  }
  throw new Error('Renderer did not reach expected state: ' + condition);
}

async function checkOptionalEffects(client) {
  const choose = (title) => client.evaluate(`[...document.querySelectorAll('.settings-categories button')]
    .find((button) => button.textContent.trim() === ${JSON.stringify(title)}).click()`);
  const toggle = (text) => client.evaluate(`[...document.querySelectorAll('.settings-drawer label')]
    .find((label) => label.textContent.includes(${JSON.stringify(text)})).querySelector('input').click()`);
  await client.evaluate('document.querySelector(\'[title="SnowScape Ayarları"]\').click()');
  await waitForRenderer(client, "Boolean(document.querySelector('.settings-drawer'))");
  await choose('Kar ve Fizik');
  await toggle('Fare ile kar');
  await toggle('Kar süpürme');
  await choose('Ses');
  assert.equal(await client.evaluate('window.qaSound.ctx === null'), true);
  const audioButton = await client.evaluate(`(() => {
    const rect = [...document.querySelectorAll('.settings-drawer label')]
      .find((label) => label.textContent.includes('Ortam Sesleri')).getBoundingClientRect();
    return { x: Math.round(rect.x + 12), y: Math.round(rect.y + rect.height / 2) };
  })()`);
  await client.send('Input.dispatchMouseEvent', { ...audioButton, type: 'mousePressed', button: 'left', clickCount: 1 });
  await client.send('Input.dispatchMouseEvent', { ...audioButton, type: 'mouseReleased', button: 'left', clickCount: 1 });
  await waitForRenderer(client, 'window.qaSound.ctx?.state === "running"');
  await client.evaluate('window.snowscape.togglePause()');
  await waitForRenderer(client, 'window.qaSound.ctx?.state === "suspended"');
  await client.evaluate('window.snowscape.togglePause()');
  await waitForRenderer(client, 'window.qaSound.ctx?.state === "running"');
  await toggle('Ortam Sesleri');
  await waitForRenderer(client, 'window.qaSound.ctx?.state === "suspended"');
  await client.evaluate('document.querySelector(\'[title="SnowScape Ayarları"]\').click()');
  const sweep = await client.evaluate(`(() => {
    const root = document.querySelector('.snowscape-root');
    const snow = window.qaSnow;
    const x = innerWidth * .65;
    const before = snow.getSnowMass();
    const balls = [];
    const tick = snow.sweepSnow;
    snow.sweepSnow = function (...args) { const moved = tick.apply(this, args); balls.push(moved); return moved; };
    const fire = (kind, at, buttons) => root.dispatchEvent(new PointerEvent(kind, {
      bubbles: true, button: 0, buttons, shiftKey: true, clientX: at, clientY: snow.getSurfaceY(at) + 5
    }));
    fire('pointerdown', x, 1); fire('pointermove', x + 18, 1); fire('pointerup', x + 18, 0);
    snow.sweepSnow = tick;
    return { moved: balls[0], massDifference: snow.getSnowMass() - before };
  })()`);
  assert.ok(sweep.moved > 0 && Math.abs(sweep.massDifference) < 1e-8);
  console.log('Optional audio context and ground sweep:', JSON.stringify(sweep));
}

const snowman = {
  id: 'existing-v1-snowman', xRatio: 0.42, bottomOffset: 0, scale: 1,
  radii: [28, 20], createdAt: 1640000000000,
  customization: { name: 'Kırağı', hat: 'beanie', face: 'happy', outfit: 'sweater', outfitColor: '#9FC6B3', accessory: 'cocoa' }
};

async function checkNaturalSnow() {
  await writeFile(join(profile, 'snowscape-state.json'), JSON.stringify({
    version: 1, snowReserve: 25, snowmen: [],
    settings: { plowCount: 0, snowDensity: 70, windStrength: 32, weatherMode: 'heavy', performanceProfile: 'balanced', alwaysOnTop: true }
  }));
  const client = await launch();
  await waitForRenderer(client, 'Boolean(document.querySelector(".snowscape-canvas")?.width)');
  await client.evaluate(`(async () => {
    const [{ SnowEngine }, { PlowSystem }] = await Promise.all([
      import('/src/engine/SnowEngine.ts'), import('/src/engine/PlowSystem.ts')
    ]);
    const observation = window.snowSoak = { seconds: 0, peakVehicles: 0 };
    const advanceSnow = SnowEngine.prototype.update;
    SnowEngine.prototype.update = function (dt, ...args) {
      if (!observation.snow) observation.snow = this;
      observation.seconds += dt;
      advanceSnow.call(this, dt, ...args);
    };
    const advancePlows = PlowSystem.prototype.update;
    let last;
    PlowSystem.prototype.update = function (...args) {
      advancePlows.apply(this, args);
      const [, width, , snow] = args;
      const current = this.getPlows()[0];
      observation.peakVehicles = Math.max(observation.peakVehicles, this.getPlows().length);
      if (!last && current && !observation.first) {
        const { start, end } = current.zone;
        const pileX = current.returnSide === 1 ? 52 : width - 52;
        observation.first = { start, end, pileX, width, depth: snow.averageDepth(start, end, () => true), pile: snow.getHeightAt(pileX) };
      }
      if (last && !current && !observation.finished) {
        const { start, end, pileX } = observation.first;
        observation.finished = { depth: snow.averageDepth(start, end, () => true), pile: snow.getHeightAt(pileX), x: last.x };
      }
      last = current;
    };
  })()`);
  await waitForRenderer(client, 'Boolean(window.snowSoak.snow)');
  const sample = () => client.evaluate(`(() => {
    const { snow, seconds, peakVehicles } = window.snowSoak;
    const depths = Array.from({ length: 120 }, (_, i) => snow.getHeightAt(i * innerWidth / 119));
    const counter = Number(document.querySelector('[data-ground-snow]')?.dataset.groundSnow);
    return { seconds, peakVehicles, mass: snow.getUsableSnowMass(), min: Math.min(...depths), max: Math.max(...depths), counter };
  })()`);
  const first = await sample();
  console.log('Natural accumulation started:', JSON.stringify(first));
  let sampleNow = first;
  const started = Date.now();
  while (sampleNow.seconds - first.seconds < 900 || Date.now() - started < 900_000) {
    assert.ok(Date.now() - started < 1_500_000, 'The visible simulation did not complete 900 seconds');
    await delay(Math.max(2000, Math.min(60_000, (900 - sampleNow.seconds + first.seconds) * 1000)));
    sampleNow = await sample();
    console.log('Natural accumulation:', JSON.stringify(sampleNow));
  }
  assert.equal(sampleNow.peakVehicles, 0);
  assert.ok(sampleNow.mass > first.mass * 1.4 && sampleNow.max > sampleNow.min + 10 && sampleNow.max <= 78);
  if (env.SNOWSCAPE_QA_DRIFTS_SCREENSHOT) {
    await client.evaluate("document.documentElement.style.background = '#b6b4ce'");
    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(env.SNOWSCAPE_QA_DRIFTS_SCREENSHOT, Buffer.from(data, 'base64'));
  }
  await client.evaluate("document.querySelector('.dock-weather-trigger').click()");
  await waitForRenderer(client, `Math.abs(Number(document.querySelector('[data-ground-snow]')?.dataset.groundSnow) - ${Math.floor(sampleNow.mass / 10)}) <= 1`);
  await waitForRenderer(client, 'Boolean(document.querySelector("section:not([hidden]) input[aria-label=\\"Kar küreme aracı sayısı\\"]"))');
  await client.evaluate(`(() => {
    const setSlider = (name, value) => {
      const control = document.querySelector('input[aria-label="' + name + '"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(control, value);
      control.dispatchEvent(new Event('input', { bubbles: true }));
      control.dispatchEvent(new Event('change', { bubbles: true }));
    };
    setSlider('Kar yoğunluğu', '0');
    setSlider('Kar küreme aracı sayısı', '1');
  })()`);
  await waitForRenderer(client, '(async()=> (await window.snowscape.loadState()).settings.plowCount === 1)()');
  await waitForRenderer(client, 'Boolean(window.snowSoak.finished)', 400);
  const mission = await client.evaluate('({ initial: window.snowSoak.first, finished: window.snowSoak.finished })');
  assert.ok(mission.finished.depth < mission.initial.depth - 1 && mission.finished.pile > mission.initial.pile);
  assert.ok(mission.finished.x < 0 || mission.finished.x > mission.initial.width);
  assert.deepEqual(client.errors, []);
  await quit(client);
  console.log('Natural drift cleared after 15 minutes:', JSON.stringify(mission));
}

async function checkWeather(client) {
  assert.match(await client.evaluate("document.querySelector('.dock-weather-trigger').textContent"), /— °C/);
  assert.equal(await client.evaluate('(async()=> (await window.snowscape.loadState()).settings.liveWeatherScene)()'), false);
  await client.evaluate("document.querySelector('.dock-weather-trigger').click()");
  await waitForRenderer(client, "Boolean(document.querySelector('.weather-search'))");
  if (env.SNOWSCAPE_QA_WEATHER_CONSENT === '1') await checkLocationCancellation(client);
  await client.evaluate(`(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const [label,value] of [['Şehir','İstanbul'],['İlçe','Kadıköy']]) {
      const field = document.querySelector('.weather-search input[aria-label="' + label + '"]');
      set.call(field, value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await waitForRenderer(client, "Boolean(document.querySelector('.weather-search button:not(:disabled)'))");
  await client.evaluate("document.querySelector('.weather-search button').click()");
  await waitForRenderer(client, "Boolean(document.querySelector('.weather-results button'))", 200);
  const matching = await client.evaluate(`(() => {
    const results = [...document.querySelectorAll('.weather-results button')];
    const match = results.find(item => /kadıköy/i.test(item.textContent));
    if (!match) return false;
    match.click();
    return true;
  })()`);
  assert.ok(matching, 'Manual district search should return Kadıköy');
  await waitForRenderer(client, "(async()=> (await window.snowscape.getWeather()).status === 'current')()", 220);
  const data = await client.evaluate('window.snowscape.getWeather()');
  assert.ok(data.current && Number.isFinite(data.current.temperature) && data.place.source === 'manual');
  assert.match(data.place.district, /kadıköy/i);
  assert.doesNotMatch(await client.evaluate("document.querySelector('.dock-weather-trigger').textContent"), /—/);
  assert.equal(await client.evaluate('(async()=> (await window.snowscape.loadState()).settings.liveWeatherScene)()'), false);
  await client.evaluate("document.querySelectorAll('.weather-mode-buttons button')[1].click()");
  await waitForRenderer(client, '(async()=> (await window.snowscape.loadState()).settings.liveWeatherScene === true)()');
  if (sceneCheck) {
    await client.evaluate(`(async () => {
      const { SnowEngine } = await import('/src/engine/SnowEngine.ts');
      const update = SnowEngine.prototype.update;
      SnowEngine.prototype.update = function(dt, density, wind, ...rest) {
        window.qaWeatherSnow = { density, wind };
        return update.call(this, dt, density, wind, ...rest);
      };
    })()`);
    if (data.current.snowfall === 0 && ![71,73,75,77,85,86].includes(data.current.code)) {
      await waitForRenderer(client, 'window.qaWeatherSnow?.density === 0', 270);
      console.log('Live scene under a non-snow forecast stops new snowfall.');
    }
  }
  await client.evaluate('window.snowscape.setWeatherOnline(false)');
  await waitForRenderer(client, "(async()=> (await window.snowscape.getWeather()).status === 'stale')()");
  assert.equal((await client.evaluate('window.snowscape.getWeather()')).current.fetchedAt, data.current.fetchedAt);
  assert.match(await client.evaluate("document.querySelector('.dock-weather-info').textContent"), /güncel olmayabilir/);
  await client.evaluate("window.snowscape.setWeatherOnline(true); document.querySelector('.weather-mode-buttons button').click()");
  await waitForRenderer(client, "(async()=> (await window.snowscape.getWeather()).status === 'current')()");
  await client.evaluate("document.querySelector('.settings-drawer .icon-close-btn').click()");
  if (env.SNOWSCAPE_QA_WEATHER_SCREENSHOT) {
    await client.evaluate("document.documentElement.style.background = '#a79bc2'; document.querySelector('.dock-weather-trigger').focus()");
    await delay(250);
    const { data: png } = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(env.SNOWSCAPE_QA_WEATHER_SCREENSHOT, Buffer.from(png, 'base64'));
    await client.evaluate("document.documentElement.style.background = ''; document.querySelector('.dock-weather-trigger').blur()");
  }
  console.log('Live forecast, district selection, scene mode and offline cache:', JSON.stringify(data));
  return data;
}

async function checkLocationCancellation(client) {
  const info = await fetch('http://127.0.0.1:' + port + '/json/version').then(response => response.json());
  const browser = await connect(info.webSocketDebuggerUrl, false);
  const { processInfo } = await browser.send('SystemInfo.getProcessInfo');
  browser.close();
  const owner = Number(processInfo.find(item => item.type === 'browser')?.id);
  assert.ok(Number.isSafeInteger(owner) && owner > 0);
  const close = promisify(execFile)('powershell.exe', ['-NoProfile', '-Command', `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class LocationConsentProbe {
    private delegate bool Callback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Callback callback, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out int process);
    [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
    public static bool Cancel(int owner) {
        bool closed = false;
        EnumWindows((window, data) => {
            int process;
            GetWindowThreadProcessId(window, out process);
            if (process != owner) return true;
            var title = new StringBuilder(260);
            GetWindowText(window, title, title.Capacity);
            if (!title.ToString().Contains("SnowScape konum izni")) return true;
            closed = PostMessage(window, 16, IntPtr.Zero, IntPtr.Zero);
            return !closed;
        }, IntPtr.Zero);
        return closed;
    }
}
'@
for ($i=0; $i -lt 70; $i++) {
  if ([LocationConsentProbe]::Cancel(${owner})) { exit 0 }
  Start-Sleep -Milliseconds 170
}
exit 1
`], { windowsHide: true });
  const [result] = await Promise.all([client.evaluate('window.snowscape.locateWeather()', 22_000), close]);
  assert.equal(result, 'denied');
  assert.equal((await client.evaluate('window.snowscape.getWeather()')).place, null);
  console.log('Windows location consent dialog canceled; no location selected.');
}

async function checkWeatherSoak() {
  const client = await launch();
  await waitForRenderer(client, "Boolean(document.querySelector('.dock-weather-trigger'))");
  const weather = await checkWeather(client);
  await client.evaluate('window.snowscape.setAlwaysOnTop(true)');
  await delay(2000);
  const start = { ...(await measureResources()), ...(await measure(client)) };
  const seconds = Math.max(1200, soakSeconds);
  const started = Date.now();
  for (let checkpoint = 300; checkpoint < seconds; checkpoint += 300) {
    await delay(Math.max(0, checkpoint * 1000 - (Date.now() - started)));
    const status = await client.evaluate('window.snowscape.getWeather()');
    console.log('Weather soak checkpoint:', JSON.stringify({ seconds: checkpoint, status: status.status, fetchedAt: status.current?.fetchedAt }));
  }
  await delay(Math.max(0, seconds * 1000 - (Date.now() - started)));
  const end = { ...(await measureResources()), ...(await measure(client)) };
  const latest = await client.evaluate('window.snowscape.getWeather()');
  assert.ok(latest.current.fetchedAt > weather.current.fetchedAt, '15 minute refresh should have published a newer forecast');
  assert.ok(end.frames > 25, 'Visible simulation should keep drawing throughout the test');
  assert.deepEqual(client.errors, []);
  await quit(client);
  const restarted = await launch();
  await waitForRenderer(restarted, "(async()=> (await window.snowscape.getWeather()).status === 'current')()");
  assert.deepEqual((await restarted.evaluate('window.snowscape.getWeather()')).place, weather.place);
  await quit(restarted);
  console.log('Weather soak finished:', JSON.stringify({ seconds: Math.floor((Date.now() - started) / 1000), start, end,
    fetchedAtBefore: weather.current.fetchedAt, fetchedAtAfter: latest.current.fetchedAt }));
}

try {
  if (!guideCheck) await writeFile(join(profile, 'onboarding.json'), '{"version":1,"status":"completed","completed":true}');
  if (celebrationCheck || snowSoak) {
    const args = snowSoak
      ? ['--input-type=module', '-e', "import {createServer} from 'vite'; await (await createServer({server:{host:'127.0.0.1',port:5174,watch:{ignored:()=>true},hmr:false}})).listen()"]
      : ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--strictPort'];
    vite = spawn(process.execPath, args, { env, stdio: 'inherit' });
    for (let i = 0; i < 150; i++) {
      if (vite.exitCode !== null) throw new Error('Vite stopped before the scene check');
      const ready = await fetch(env.VITE_DEV_SERVER_URL).then((r) => r.ok).catch(() => false);
      if (ready) break;
      if (i === 149) throw new Error('Vite was not ready for the scene check');
      await delay(100);
    }
  }
  if (guideCheck) await checkGuide(guideCheck);
  else if (performanceLog) await performanceRun();
  else if (snowSoak) await checkNaturalSnow();
  else if (weatherSoak) await checkWeatherSoak();
  else await runSmoke();
} finally {
  if (child?.exitCode === null) {
    const exit = once(child, 'exit');
    child.kill();
    await exit;
  }
  if (vite?.exitCode === null) {
    const exit = once(vite, 'exit');
    vite.kill();
    await exit;
  }
  try {
    await rm(profile, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 });
  } catch (error) {
    if (error.code !== 'EBUSY') throw error;
    console.error('Temporary test profile is still locked:', profile);
    process.exitCode ||= 1;
  }
}

async function checkGuide(mode) {
  if (mode === 'legacy') {
    await writeFile(join(profile, 'snowscape-state.json'), JSON.stringify({
      version: 1, settings: { backgroundOpacity: .35, plowCount: 1 }, snowReserve: 57,
      snowmen: [snowman], ornaments: { unlocked: [0], placed: [0] },
      winterCollection: { unlocked: ['lamp'], active: { village: 'lamp' } }
    }));
  }
  const marker = () => readFile(join(profile, 'onboarding.json'), 'utf8').then(JSON.parse);
  let client = await launch();
  const hasGuide = "Boolean(document.querySelector('.guide-card'))";
  const step = async (name) => {
    await waitForRenderer(client, `document.querySelector('.guide-card')?.dataset.guideStep === '${name}'`);
    console.log('Guide step:', name);
  };
  const noGuide = async () => {
    await waitForRenderer(client, "Boolean(document.querySelector('.floating-dock'))");
    await delay(420);
    assert.equal(await client.evaluate(hasGuide), false);
  };
  const click = async (selector) => {
    await waitForRenderer(client, `Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    await client.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const clickLabel = async (selector, label) => client.evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})]
    .find(el => el.textContent.trim() === ${JSON.stringify(label)}).click()`);
  const ringCenter = async () => {
    await waitForRenderer(client, "Boolean(document.querySelector('.guide-highlight:not([hidden])')?.style.width)");
    return client.evaluate(`(() => {
      const ring = document.querySelector('.guide-highlight');
      const { x, y, width, height } = ring.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    })()`);
  };
  const pointer = async (type, point, button = 'left', buttons = type === 'mousePressed' ? 1 : 0) =>
    client.send('Input.dispatchMouseEvent', { type, ...point, button, buttons, clickCount: 1 });
  const clickRing = async (button = 'left', aimDelay = 0) => {
    const point = await ringCenter();
    await pointer('mouseMoved', point, 'none', 0);
    if (aimDelay) await delay(aimDelay);
    await pointer('mousePressed', point, button, button === 'right' ? 2 : 1);
    await pointer('mouseReleased', point, button);
  };
  const openFromHelp = async () => {
    await click('.settings-toggle');
    await clickLabel('.settings-categories button', 'Sistem');
    await click('.settings-guide button');
    await step('create');
  };
  const changePlows = async (value) => {
    await client.evaluate(`(() => {
      const input = document.querySelector('.plow-count input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '${value}');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  };
  if (mode === 'legacy') {
    await noGuide();
    const saved = await client.evaluate('window.snowscape.loadState()');
    assert.equal(saved.snowReserve, 57);
    assert.deepEqual(saved.snowmen, [snowman]);
    await client.evaluate('window.snowscape.togglePause()');
    await waitForRenderer(client, "document.querySelector('.pause-toggle').getAttribute('aria-pressed') === 'true'");
    const frozenCanvas = `(() => {
      const reduced = document.createElement('canvas');
      reduced.width = 48; reduced.height = 24;
      reduced.getContext('2d').drawImage(document.querySelector('.snowscape-canvas'),0,0,reduced.width,reduced.height);
      return reduced.toDataURL();
    })()`;
    const beforeBitmap = await client.evaluate(frozenCanvas);
    await openFromHelp();
    await click('.spawn-ball');
    await step('grow');
    await click('.guide-close');
    await noGuide();
    assert.deepEqual(await client.evaluate('window.snowscape.loadState()'), saved);
    assert.equal((await client.evaluate('window.snowscape.getRuntimeState()')).paused, true);
    assert.equal(await client.evaluate(frozenCanvas), beforeBitmap);
    assert.equal((await marker()).status, 'closed');
    await quit(client);
    return;
  }

  await step('welcome');
  assert.equal(await client.evaluate("document.querySelector('.guide-card h2').textContent"), "SnowScape'e hoş geldin!");
  await waitForRenderer(client, "document.querySelector('.guide-logo').naturalWidth > 0");
  assert.equal((await marker()).status, 'seen');
  if (mode === 'native') {
    await clickLabel('.guide-actions button', 'Kış dünyasını keşfet');
    await step('create');
    await checkNativePointer(client, await client.evaluate('window.snowscape.getDisplayMetrics()'), true);
    await click('.guide-close');
    await quit(client);
    return;
  }
  const initial = await client.evaluate('window.snowscape.loadState()');
  if (mode === 'skip') {
    await clickLabel('.guide-actions button', 'Şimdilik atla');
    await noGuide();
    assert.equal((await marker()).status, 'skipped');
    await quit(client);
    client = await launch();
    await noGuide();
    await openFromHelp();
    await click('.guide-close');
    await quit(client);
    return;
  }

  for (const [width, height, scale] of [[320,360,1], [1366,768,1], [1536,864,1.25], [3840,2160,1]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    await waitForRenderer(client, `innerWidth === ${width}`);
    assert.equal(await client.evaluate(`(() => {
      const { left, top, right, bottom } = document.querySelector('.guide-card').getBoundingClientRect();
      return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    })()`), true);
  }
  await client.send('Emulation.clearDeviceMetricsOverride');
  await delay(450);
  await clickLabel('.guide-actions button', 'Kış dünyasını keşfet');
  await step('create');
  assert.equal(await client.evaluate("getComputedStyle(document.querySelector('.guide-highlight')).pointerEvents"), 'none');
  await click('.spawn-ball');
  await step('grow');
  let origin = await ringCenter();
  await pointer('mouseMoved', origin, 'none', 0);
  await pointer('mousePressed', origin);
  const moved = { x: origin.x + 60, y: origin.y + 4 };
  await pointer('mouseMoved', moved, 'none', 1);
  await pointer('mouseReleased', moved);
  await step('delete');
  await clickRing('right', 65);
  await click('.ball-menu button');
  await step('stack');
  await waitForRenderer(client, `(() => {
    const ring = document.querySelector('.guide-highlight:not([hidden])')?.getBoundingClientRect();
    return ring && Math.abs(ring.x + ring.width / 2 - innerWidth * .61) < 20;
  })()`);
  origin = await ringCenter();
  const width = await client.evaluate('innerWidth');
  await pointer('mouseMoved', origin, 'none', 0);
  await pointer('mousePressed', origin);
  await pointer('mouseMoved', { x: origin.x, y: origin.y - 100 }, 'none', 1);
  for (let index = 1; index <= 12; index++) {
    await pointer('mouseMoved', { x: origin.x + (width * .4 - origin.x) * index / 12, y: origin.y - 100 }, 'none', 1);
    await delay(20);
  }
  const top = { x: width * .4, y: origin.y - 50 };
  await pointer('mouseMoved', top, 'none', 1);
  await delay(70);
  await pointer('mouseReleased', top);
  await step('outfit');
  await clickLabel('.customizer-tabs button', 'Kıyafet');
  await click('[aria-label="Kıyafet"] button:nth-child(2)');
  await step('color');
  await clickLabel('.customizer-tabs button', 'Renk ve desen');
  await click('[title="Renk seç"]');
  await step('accessory');
  await clickLabel('.customizer-tabs button', 'Aksesuar');
  await click('[aria-label="Aksesuar"] button:nth-child(2)');
  await step('settings');
  await click('.settings-toggle');
  await step('plow-on');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 360, deviceScaleFactor: 1, mobile: false });
  await waitForRenderer(client, "innerWidth === 320");
  assert.equal(await client.evaluate(`(() => {
    const card = document.querySelector('.guide-card').getBoundingClientRect();
    const panel = document.querySelector('.settings-drawer').getBoundingClientRect();
    return card.bottom <= panel.top && panel.bottom <= innerHeight;
  })()`), true);
  await client.send('Emulation.clearDeviceMetricsOverride');
  await delay(350);
  await changePlows(1);
  await step('plow-off');
  await changePlows(0);
  await step('tree');
  await clickRing();
  await step('roof');
  await clickRing();
  await step('gift');
  await clickRing();
  await step('ornament');
  await click('.ornament-toggle');
  await click('.ornament-grid button:not(:disabled)');
  await waitForRenderer(client, "parseFloat(document.querySelector('.guide-highlight').style.width) === 22");
  await clickRing();
  await step('collection');
  await click('.winter-toggle');
  await click('.winter-tabs button:nth-child(2)');
  await click('[data-reward="lamp"]:not(:disabled)');
  await step('weather');
  await click('.dock-weather-trigger');
  await click('.weather-locate');
  await waitForRenderer(client, "document.querySelector('.weather-controls [role=status]')?.textContent.includes('rehberden sonra')");
  assert.equal((await client.evaluate('window.snowscape.getWeather()')).place, null);
  await clickLabel('.weather-mode-buttons button', 'Canlı Hava Durumu');
  await step('profile');
  await clickLabel('[aria-label="Performans profili"] button', 'Düşük');
  await step('pause');
  await click('.pause-toggle');
  await step('resume');
  assert.equal((await client.evaluate('window.snowscape.getRuntimeState()')).paused, false);
  assert.equal((await measure(client)).frames, 0);
  await click('.pause-toggle');
  await noGuide();
  assert.equal((await marker()).status, 'completed');
  assert.equal((await marker()).completed, true);
  assert.deepEqual(await client.evaluate('window.snowscape.loadState()'), initial);
  assert.ok((await measure(client)).frames > 25);
  await quit(client);
  client = await launch();
  await noGuide();
  await openFromHelp();
  await clickLabel('.guide-actions button', 'İleri');
  await step('grow');
  await clickLabel('.guide-actions button', 'Geri');
  await step('create');
  await clickLabel('.guide-actions button', 'Adımı atla');
  await step('grow');
  await click('.guide-close');
  await noGuide();
  assert.equal((await marker()).status, 'closed');
  assert.equal((await marker()).completed, true);
  assert.deepEqual(client.errors, []);
  await quit(client);
}

async function runSmoke() {
  let client = await launch();
  await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
  await delay(300);
  if (weatherCheck) await checkWeather(client);
  const metrics = await client.evaluate('window.snowscape.getDisplayMetrics()');
  assert.ok(metrics.width > 0 && metrics.height > 0);
  const view = await client.evaluate('[innerWidth, innerHeight, devicePixelRatio]');
  assert.deepEqual(view.slice(0, 2), [metrics.width, metrics.height]);
  let measured60 = await measure(client);
  if (measured60.frames < 25) {
    // A new transparent window can be occluded by other Windows apps.
    // Bring only the temporary test window forward before retrying.
    await client.evaluate('window.snowscape.setAlwaysOnTop(true)');
    await delay(500);
    measured60 = await measure(client);
    await client.evaluate('window.snowscape.setAlwaysOnTop(false)');
  }
  assert.ok(measured60.frames >= 25,
    'Active scene should draw continuously: ' + JSON.stringify({ measured60, errors: client.errors }));
  if (env.SNOWSCAPE_QA_STEADY === '1') {
    await client.evaluate('window.snowscape.setAlwaysOnTop(true)');
    await delay(1500);
    for (let sample = 0; sample < 2; sample++) {
      console.log('Steady visible scene:', JSON.stringify(await measure(client)));
    }
  }
  if (env.SNOWSCAPE_QA_RESOURCES === '1') await measureResources();
  if (env.SNOWSCAPE_QA_NATIVE === '1') await checkNativePointer(client, metrics);
  if (inspectPowerPort) await checkPowerEvents(client);

  if (sceneCheck) {
    await checkWallpaper(client);
    await checkTree(client);
    await checkRoof(client);
    await checkScene(client);
    await checkOptionalEffects(client);
    console.log('Scene follow-up performance:', JSON.stringify(await measure(client)));
    assert.deepEqual(client.errors, []);
  }

  await client.evaluate(`if (!document.querySelector('.settings-drawer')) document.querySelector('[title="SnowScape Ayarları"]').click()`);
  await waitForRenderer(client, "document.querySelectorAll('.settings-categories button').length === 5");
  assert.deepEqual(await client.evaluate(`[...document.querySelectorAll('.settings-categories button')]
    .map((button) => button.textContent.trim())`), ['Görünüm', 'Kar ve Fizik', 'Çevre ve Canlı Dünya', 'Ses', 'Sistem']);
  for (const category of ['Kar ve Fizik', 'Çevre ve Canlı Dünya', 'Ses', 'Sistem']) {
    await client.evaluate(`[...document.querySelectorAll('.settings-categories button')]
      .find(b => b.textContent.trim() === ${JSON.stringify(category)}).click()`);
    await waitForRenderer(client, `document.querySelector('.settings-drawer section:not([hidden])')
      ?.getAttribute('aria-label') === ${JSON.stringify(category)}`);
  }
  const selectProfile = (label) => client.evaluate(`[...document.querySelectorAll('.settings-drawer button')]
    .find(b => b.textContent.trim() === ${JSON.stringify(label)}).click(); true`);
  const modernProfiles = await client.evaluate("Boolean(document.querySelector('[aria-label=\"Performans profili\"]'))");
  if (releaseCheck) {
    assert.equal(modernProfiles, true);
    await client.evaluate('window.snowscape.setAlwaysOnTop(true)');
    for (const [label, id] of [['Düşük','low'], ['Dengeli','balanced'], ['Yüksek','high']]) {
      await selectProfile(label);
      await waitForRenderer(client, `(async()=> {
        const settings = (await window.snowscape.loadState()).settings;
        return settings.performanceProfile === '${id}' && settings.targetFps === ${id === 'low' ? 30 : 60};
      })()`);
      await delay(1200);
      const results = [];
      for (let sample = 0; sample < 3; sample++) results.push(await measure(client));
      console.log('Profile ' + id + ':', JSON.stringify(results));
      assert.ok(results.every(({ fps }) => fps >= 24 && fps <= (id === 'low' ? 33 : 65)),
        'Profile should render at an active frame rate within the configured cap');
    }
    await client.evaluate("[...document.querySelectorAll('label')].find(el => el.textContent.includes('Tam ekranda')).querySelector('input').click()");
    await waitForRenderer(client, '(async()=> (await window.snowscape.loadState()).settings.pauseOnFullscreen === true)()');
    await checkFullscreen(client);
    await client.evaluate("[...document.querySelectorAll('label')].find(el => el.textContent.includes('Tam ekranda')).querySelector('input').click()");
    await selectProfile('Dengeli');
    for (const [width, height, scale] of [[1366,768,1], [1600,900,1], [1920,1080,1], [2560,1440,1], [3840,2160,1], [1536,864,1.25], [1280,720,1.5]]) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
      await waitForRenderer(client, `document.querySelector('.snowscape-canvas').width === ${Math.floor(width * scale)}`);
      assert.equal(await client.evaluate(`['.floating-dock','.settings-drawer','.dock-weather-info'].every(selector => {
        const {left, right, top, bottom} = document.querySelector(selector).getBoundingClientRect();
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
      })`), true);
      console.log('Viewport:', width, height, scale);
    }
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.evaluate("window.dispatchEvent(new Event('resize'))");
    const duplicate = spawn(executable, [...electronArgs, '--user-data-dir=' + profile], { env, stdio: 'ignore' });
    const [duplicateCode] = await Promise.race([once(duplicate, 'exit'), delay(45000, [-1], { ref: false })]);
    if (duplicateCode === -1) duplicate.kill();
    assert.equal(duplicateCode, 0);
    console.log('Second instance handed off to the original process');
    if (soakSeconds > 0) {
      const start = await measureResources();
      await delay(soakSeconds * 1000);
      const end = await measureResources();
      console.log('Soak:', JSON.stringify({ seconds: soakSeconds, start, end, frames: await measure(client) }));
    }
  }
  await selectProfile(modernProfiles ? 'Düşük' : '30 FPS');
  await client.evaluate(`(async () => {
    const categories = [...document.querySelectorAll('.settings-categories button')];
    categories.find((button) => button.textContent.trim() === 'Kar ve Fizik').click();
    await new Promise((resolve) => setTimeout(resolve, 70));
    const mode = document.querySelector('select');
    mode.value = 'windy';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitForRenderer(client, "(async()=> (await window.snowscape.loadState()).settings.weatherMode === 'windy')()");
  const measured30 = await measure(client);
  await client.evaluate('window.snowscape.togglePause()');
  const paused = await measure(client);
  assert.equal(paused.frames, 0);
  await client.evaluate('window.snowscape.togglePause()');
  assert.equal((await client.evaluate('window.snowscape.toggleHide()')).hidden, true);
  assert.equal((await measure(client)).frames, 0);
  assert.equal((await client.evaluate('window.snowscape.toggleHide()')).hidden, false);
  const active = await client.evaluate('window.snowscape.loadState()');
  const giftRewards = sceneCheck ? active.giftRewards : ['lantern'];
  assert.equal(giftRewards.length, sceneCheck ? 2 : 1);
  const updated = { ...active, snowmen: [snowman], snowReserve: 43, giftRewards };
  const savedOrnaments = { unlocked: updated.ornaments.unlocked,
    placed: Array.from({ length: 12 }, (_, i) => updated.ornaments.placed[i] ?? null) };
  await client.evaluate(`(async () => {
    await window.snowscape.saveState(${JSON.stringify(updated)});
    setTimeout(() => window.snowscape.quitApp(), 25);
    return true;
  })()`);
  for (let i = 0; i < 120; i++) {
    const targets = await fetch(endpoint, { signal: AbortSignal.timeout(500) }).then((response) => response.json()).catch(() => []);
    if (!targets.some((entry) => entry.type === 'page')) break;
    await delay(100);
  }
  if (child.exitCode === null) {
    const [exitCode] = await Promise.race([once(child, 'exit'), delay(30000, [-1], { ref: false })]);
    assert.equal(exitCode, 0);
  } else assert.equal(child.exitCode, 0);
  client.close();
  const persisted = JSON.parse(await readFile(join(profile, 'snowscape-state.json'), 'utf8'));
  assert.deepEqual(persisted.snowmen, [snowman]);
  assert.equal(persisted.version, 1);
  assert.deepEqual(persisted.giftRewards, giftRewards);
  assert.deepEqual(persisted.ornaments, savedOrnaments);

  client = await launch();
  await waitForRenderer(client, "(async()=> Boolean(document.querySelector('.snowscape-root')) && (await window.snowscape.loadState()).snowReserve === 43)()");
  await delay(250);
  const restored = await client.evaluate('window.snowscape.loadState()');
  assert.equal(restored.snowReserve, 43);
  assert.equal(restored.settings.targetFps, 30);
  assert.equal(restored.settings.weatherMode, 'windy');
  assert.deepEqual(restored.snowmen, [snowman]);
  assert.deepEqual(restored.giftRewards, giftRewards);
  assert.deepEqual(restored.ornaments, savedOrnaments);

  const previews = await client.evaluate(`(async () => {
    const x = innerWidth * 0.42;
    for (let y = innerHeight - 42; y > innerHeight - 98 && !document.querySelector('.customizer-popover'); y -= 5) {
      const root = document.querySelector('.snowscape-root');
      root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: x, clientY: y }));
      root.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: x, clientY: y }));
      await new Promise(r => setTimeout(r, 15));
    }
    const tabs = [...document.querySelectorAll('.customizer-tabs button')];
    let count = 0, drawn = true;
    for (const tab of tabs) {
      tab.click();
      await new Promise(r => setTimeout(r, 100));
      const canvases = [...document.querySelectorAll('.character-preview')];
      count += canvases.length;
      drawn &&= canvases.every(c =>
        c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((value, index) => index % 4 === 3 && value > 0));
    }
    tabs[0].click();
    return { count, drawn };
  })()`);
  assert.deepEqual(previews, { count: sceneCheck ? 22 : 21, drawn: true });
  if (sceneCheck) {
    const fits = await client.evaluate(`(async () => {
      const [{ SnowmanSystem }, { THEMES }] = await Promise.all([
        import('/src/engine/SnowmanRenderer.ts'), import('/src/themes/themes.ts')
      ]);
      const renderer = new SnowmanSystem();
      const example = (await window.snowscape.loadState()).snowmen[0];
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 72;
      const ctx = canvas.getContext('2d');
      const results = [];
      for (const radii of [[32, 20], [48, 37, 23]]) for (const scale of [.7, 1.45]) {
        for (const outfit of ['scarf','sweater','coat','tuxedo']) {
          ctx.clearRect(0, 0, 72, 72);
          renderer.drawPreview(ctx, { ...example, radii, scale, customization: {
            ...example.customization, outfit, hat: 'tophat', accessory: 'broom'
          } }, Object.values(THEMES)[0]);
          const data = ctx.getImageData(0, 0, 72, 72).data;
          const inside = data.some((alpha, index) => index % 4 === 3 && alpha > 200);
          const border = data.some((alpha, index) => {
            if (index % 4 !== 3 || alpha < 60) return false;
            const pixel = Math.floor(index / 4);
            return pixel < 72 || pixel >= 72 * 71 || pixel % 72 === 0 || pixel % 72 === 71;
          });
          results.push({ tiers: radii.length, scale, outfit, fits: inside && !border });
        }
      }
      return results;
    })()`);
    assert.ok(fits.every(row => row.fits), JSON.stringify(fits.filter(row => !row.fits)));
    console.log('Apparel previews with two and three tiers:', fits.length);
  }
  if (env.SNOWSCAPE_QA_CUSTOMIZER_SCREENSHOT) {
    await client.evaluate("document.documentElement.style.background = '#a79bc2'");
    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(env.SNOWSCAPE_QA_CUSTOMIZER_SCREENSHOT, Buffer.from(data, 'base64'));
  }
  if (sceneCheck) {
    const hat = await client.evaluate(`(async () => {
      const { SnowmanSystem } = await import('/src/engine/SnowmanRenderer.ts');
      const { SnowEngine } = await import('/src/engine/SnowEngine.ts');
      const originalBounds = SnowmanSystem.prototype.getBounds;
      const originalReceive = SnowEngine.prototype.receiveSnow;
      let target, added = 0;
      SnowEngine.prototype.receiveSnow = function (...args) { added += args[2]; return originalReceive.apply(this, args); };
      SnowmanSystem.prototype.getBounds = function (snowman, ...args) {
        const bounds = originalBounds.call(this, snowman, ...args);
        if (!target) {
          target = bounds;
          this.getAnim(snowman.id).hatSnow = .75;
        }
        return bounds;
      };
      try {
        const root = document.querySelector('.snowscape-root');
        root.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 }));
        if (!target) throw new Error('Snowman hit testing did not return bounds');
        for (const kind of ['pointerdown','pointerup']) {
          root.dispatchEvent(new PointerEvent(kind, {
            bubbles: true, button: 0, clientX: target.centerX, clientY: target.headCenterY - target.headRadius * 1.4
          }));
        }
        return { added };
      } finally {
        SnowmanSystem.prototype.getBounds = originalBounds;
        SnowEngine.prototype.receiveSnow = originalReceive;
      }
    })()`);
    assert.ok(hat.added > 0, JSON.stringify(hat));
    console.log('Live snowman hat transfer:', JSON.stringify(hat));
    const trail = await client.evaluate(`(async () => {
      const { SnowmanSystem } = await import('/src/engine/SnowmanRenderer.ts');
      const { ParticleSystem } = await import('/src/engine/ParticleSystem.ts');
      const bounds = SnowmanSystem.prototype.getBounds;
      const emit = ParticleSystem.prototype.emitSnowmanTrail;
      let target, emitted = 0;
      const root = document.querySelector('.snowscape-root');
      const fire = (kind,x,y) => root.dispatchEvent(new PointerEvent(kind, { bubbles: true, button: 0, clientX: x, clientY: y }));
      SnowmanSystem.prototype.getBounds = function (...args) { return (target = bounds.apply(this,args)); };
      ParticleSystem.prototype.emitSnowmanTrail = function (...args) {
        emitted++;
        return emit.apply(this,args);
      };
      try {
        fire('pointermove',10,10);
        const {centerX, headCenterY} = target;
        fire('pointerdown',centerX,headCenterY);
        fire('pointermove',centerX+70,headCenterY);
        for (let i=0; i<40 && emitted === 0; i++) await new Promise(r=>setTimeout(r,50));
        await new Promise(r=>setTimeout(r,180));
        const during = emitted;
        await new Promise(r=>setTimeout(r,250));
        const parked = emitted;
        fire('pointermove',centerX,headCenterY);
        fire('pointerup',centerX,headCenterY);
        return {during, parked};
      } finally {
        SnowmanSystem.prototype.getBounds = bounds;
        ParticleSystem.prototype.emitSnowmanTrail = emit;
      }
    })()`, 24_000);
    assert.ok(trail.during > 0 && trail.parked === trail.during, JSON.stringify(trail));
    console.log('Live snowman trail:', JSON.stringify(trail));
    const wildlife = await client.evaluate(`(async () => {
      const { LivingWorld } = await import('/src/engine/LivingWorld.ts');
      const world = new LivingWorld();
      const canvas = document.createElement('canvas');
      canvas.width = 88; canvas.height = 84;
      const ctx = canvas.getContext('2d');
      const changed = (draw) => {
        ctx.clearRect(0,0,88,84);
        draw(false);
        const a = ctx.getImageData(0,0,88,84).data;
        ctx.clearRect(0,0,88,84);
        draw(true);
        const b = ctx.getImageData(0,0,88,84).data;
        return a.some((pixel,i)=> i % 4 === 3 && pixel > 180) && a.some((pixel,i)=>pixel!==b[i]);
      };
      return Object.fromEntries(['penguin','bunny','deer','fawn','fox','cat','bird'].map((kind)=>[kind,
        changed((rest) => {
          if (kind === 'bird') world.drawBird(ctx, { x: 44, y: 36, dir: 1, flight: rest ? 1 : .5, rest: 2, age: rest ? .05 : 1.2 });
          else world.drawCritter(ctx, { kind, x: 44, dir: 1, phase: 1.1, gait: rest ? 0 : 1, age: rest ? .05 : 1.2 },
            78, { getSurfaceY: () => 68 });
        })
      ]));
    })()`);
    assert.ok(Object.values(wildlife).every(Boolean), JSON.stringify(wildlife));
    console.log('Chromium wildlife pose checks:', JSON.stringify(wildlife));
  }
  if (panelCheck) {
    for (const [width, height] of [[640, 360], [1366, 768], [2560, 1440]]) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await client.evaluate("window.dispatchEvent(new Event('resize'))");
      await delay(250);
      const panel = await client.evaluate(`(() => {
        const panel = document.querySelector('.customizer-popover');
        const bounds = panel.getBoundingClientRect();
        return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom,
          viewport: [innerWidth, innerHeight], overflow: getComputedStyle(panel).overflowY,
          scroll: panel.scrollHeight > panel.clientHeight,
          aboveDock: bounds.bottom <= document.querySelector('.floating-dock').getBoundingClientRect().top };
      })()`);
      assert.deepEqual(panel.viewport, [width, height]);
      assert.ok(panel.left >= 0 && panel.top >= 0 && panel.right <= width && panel.bottom <= height &&
        panel.overflow === 'auto' && panel.aboveDock && (height > 360 || panel.scroll), JSON.stringify(panel));
      console.log('Customizer fit:', JSON.stringify(panel));
    }
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.evaluate("window.dispatchEvent(new Event('resize'))");
  }
  const rewardUI = { 'frost-cap': ['hat', 'Kırağı Beresi'], 'winter-scarf': ['outfit', 'Buz Mavisi Atkı'], lantern: ['accessory', 'Kış Feneri'], 'pine-sprig': ['accessory', 'Çam Dalı'] };
  const [field, label] = rewardUI[giftRewards[0]];
  const group = field === 'hat' ? 0 : field === 'outfit' ? 1 : 3;
  await client.evaluate(`document.querySelectorAll('.customizer-tabs button')[${group}].click()`);
  await waitForRenderer(client, `[...document.querySelectorAll('.customizer-popover .chip-btn')].some(b => b.textContent.trim() === ${JSON.stringify(label)})`);
  await client.evaluate(`[...document.querySelectorAll('.customizer-popover .chip-btn')].find((button) => button.textContent.trim() === ${JSON.stringify(label)}).click(); true`);
  await delay(200);
  assert.equal((await client.evaluate('window.snowscape.loadState()')).snowmen[0].customization[field], giftRewards[0]);
  await client.evaluate("document.querySelector('.customizer-tabs button').click()");
  await waitForRenderer(client, "Boolean(document.querySelector('[aria-label=\"Yüz İfadesi\"]'))");
  await client.evaluate(`(() => {
    const choice = [...document.querySelectorAll('.customizer-popover .chip-btn')].find((button) =>
      button.textContent.trim() === 'Uykulu');
    choice.click();
    return true;
  })()`);
  await waitForRenderer(client, `[...document.querySelectorAll('.customizer-popover .chip-btn')].some((button) =>
    button.textContent.trim() === 'Uykulu' && button.getAttribute('aria-pressed') === 'true')`);
  assert.equal((await client.evaluate('window.snowscape.loadState()')).snowmen[0].customization.face, 'sleepy');
  if (celebrationCheck) await client.evaluate(`(async () => {
    const { PhysicsWorld } = await import('/src/engine/PhysicsWorld.ts');
    const spawn = PhysicsWorld.prototype.spawnBall;
    PhysicsWorld.prototype.spawnBall = function (...args) {
      window.qaPhysics = this;
      window.qaBall = spawn.apply(this,args);
      return window.qaBall;
    };
  })()`);
  await client.evaluate("document.querySelector('.spawn-ball').click(); true");
  await waitForRenderer(client, "(async()=> (await window.snowscape.loadState()).snowReserve === 40)()");
  assert.equal((await client.evaluate('window.snowscape.loadState()')).snowReserve, 40);
  if (celebrationCheck) {
    await client.evaluate(`(() => {
      const { x, y } = window.qaBall.body.position;
      document.querySelector('.snowscape-root').dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y
      }));
    })()`);
    await waitForRenderer(client, "Boolean(document.querySelector('.ball-menu'))");
    await client.evaluate("document.querySelector('.ball-menu .chip-btn').click()");
    await waitForRenderer(client, "window.qaPhysics.getBalls().length === 0 && !document.querySelector('.ball-menu')");
    assert.equal(await client.evaluate("(async()=> (await window.snowscape.loadState()).snowmen.length)()"), 1);
    console.log('Live loose ball deletion: physics body removed; saved snowman retained');
    await client.evaluate(`(async () => {
      const saved = await window.snowscape.loadState();
      const unlocked = Array.from({ length: 12 }, (_, index) => index);
      return window.snowscape.saveState({ ...saved, ornaments: { unlocked, placed: [...unlocked.slice(0, 11), null] },
        winterCollection: { unlocked: ['glasses','lamp','fox','paint','crystal'], active: {} } });
    })()`);
    await client.send('Page.reload');
    await delay(1700);
    await waitForRenderer(client, "Boolean(document.querySelector('.ornament-toggle'))");
    await client.evaluate(`(async () => {
      const { SceneRenderer } = await import('/src/engine/SceneRenderer.ts');
      const { ParticleSystem } = await import('/src/engine/ParticleSystem.ts');
      const draw = SceneRenderer.prototype.drawForeground;
      SceneRenderer.prototype.drawForeground = function (...args) {
        window.finalSlot = this.plazaOrnamentSlots[11];
        const result = draw.apply(this, args);
        window.finishedTree = this.getVillageSnapshot().ornamentsInstalled;
        return result;
      };
      window.celebrationSparkles = 0;
      const emit = ParticleSystem.prototype.emit;
      ParticleSystem.prototype.emit = function (kind, x, y, count, ...args) {
        if (kind === 'sparkle') window.celebrationSparkles += count;
        return emit.call(this, kind, x, y, count, ...args);
      };
      document.querySelector('.ornament-toggle').click();
    })()`);
    await waitForRenderer(client, "Boolean(window.finalSlot && document.querySelector('.ornament-grid button:not(:disabled)'))");
    await client.evaluate("document.querySelector('.ornament-grid button:not(:disabled)').click()");
    const last = await client.evaluate('window.finalSlot');
    await client.send('Input.dispatchMouseEvent', { x: last.x, y: last.y, type: 'mousePressed', button: 'left', clickCount: 1 });
    await client.send('Input.dispatchMouseEvent', { x: last.x, y: last.y, type: 'mouseReleased', button: 'left', clickCount: 1 });
    await waitForRenderer(client, "window.finishedTree === 12 && window.celebrationSparkles >= 24");
    console.log('Live celebration: 12 placed ornaments, 24 sparkle particles');
    await client.evaluate(`(async () => {
      const { LivingWorld } = await import('/src/engine/LivingWorld.ts');
      const { PlowSystem } = await import('/src/engine/PlowSystem.ts');
      const { SceneRenderer } = await import('/src/engine/SceneRenderer.ts');
      const update = LivingWorld.prototype.update;
      LivingWorld.prototype.update = function (...args) {
        const result = update.apply(this,args);
        window.qaSelectedEffects ??= {};
        if (this.critters.some((animal) => animal.kind === 'fox' && animal.color)) window.qaSelectedEffects.fox = true;
        if (!window.qaRewardGift) {
          this.gifts.drop(innerWidth * .57, innerHeight - 72, 0);
          window.qaRewardGift = this.gifts.boxes.at(-1);
        }
        if (args[11]?.kind === 'fox' && !window.qaRewardDrift) {
          window.qaRewardDrift = true;
          for (let x = innerWidth * .84; x < innerWidth * .94; x += 8) args[5].addSnowAt(x, 12, 18);
        }
        return result;
      };
      const draw = PlowSystem.prototype.draw;
      PlowSystem.prototype.draw = function (...args) {
        if (args[5]?.kind === 'paint' && this.getPlows().length) window.qaSelectedEffects.paint = true;
        return draw.apply(this,args);
      };
      const village = SceneRenderer.prototype.drawForeground;
      SceneRenderer.prototype.drawForeground = function (...args) {
        if (args[6]?.kind === 'lamp') window.qaSelectedEffects.lamp = true;
        if (args[7]?.kind === 'crystal') window.qaSelectedEffects.crystal = true;
        return village.apply(this,args);
      };
    })()`);
    await waitForRenderer(client, "window.qaRewardGift?.phase === 'landed'");
    await client.evaluate(`(() => {
      const {x,y} = window.qaRewardGift;
      document.querySelector('.snowscape-root').dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: x, clientY: y
      }));
    })()`);
    await waitForRenderer(client, "(async()=> (await window.snowscape.loadState()).winterCollection.unlocked.length === 6)()");
    const reward = await client.evaluate('window.qaRewardGift.reveal');
    assert.ok(reward && reward.length > 0);
    await client.evaluate("document.querySelector('.winter-toggle').click()");
    for (const [index, item] of ['glasses','lamp','fox','paint','crystal'].entries()) {
      await waitForRenderer(client, "document.querySelectorAll('.winter-tabs button').length === 5");
      await client.evaluate(`document.querySelectorAll('.winter-tabs button')[${index}].click()`);
      await waitForRenderer(client, `Boolean(document.querySelector('[data-reward="${item}"]:not(:disabled)'))`);
      await client.evaluate(`document.querySelector('[data-reward="${item}"]').click()`);
      await waitForRenderer(client, `document.querySelector('[data-reward="${item}"]').getAttribute('aria-pressed') === 'true'`);
    }
    const active = await client.evaluate('(async()=> window.snowscape.loadState())()');
    assert.deepEqual(active.winterCollection.active, { village: 'lamp', animal: 'fox', paint: 'paint', tree: 'crystal' });
    assert.equal(active.snowmen[0].customization.cosmetics.glasses, 'glasses');
    await waitForRenderer(client, "['fox','paint','lamp','crystal'].every((id)=>window.qaSelectedEffects[id])");
    console.log('Live collection: reward', reward, 'and five slots equipped');
    const collectionPreviews = await client.evaluate(`(async () => {
      const tabs = [...document.querySelectorAll('.winter-panel .winter-tabs button')];
      const totals = [];
      for (const tab of tabs) {
        tab.click();
        await new Promise(r => setTimeout(r, 100));
        const cards = [...document.querySelectorAll('.winter-reward')];
        const drawn = cards.every(card => {
          const c = card.querySelector('canvas');
          return c && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((n,i) => i % 4 === 3 && n > 0);
        });
        totals.push([cards.length, drawn, cards.some(card => card.disabled)]);
      }
      tabs[0].click();
      return totals;
    })()`);
    assert.deepEqual(collectionPreviews, [[7,true,true],[7,true,true],[5,true,true],[3,true,true],[6,true,true]]);
    console.log('Collection previews by category:', JSON.stringify(collectionPreviews));
    for (const [width, height] of [[320, 360],[1366,768],[2560,1440]]) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await delay(220);
      assert.equal(await client.evaluate(`['.floating-dock','.winter-panel'].every((selector) => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
      })`), true, width + 'x' + height);
    }
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.evaluate("window.dispatchEvent(new Event('resize'))");
    await delay(300);
    await client.send('Page.reload');
    await delay(1250);
    const loaded = await client.evaluate('(async()=> window.snowscape.loadState())()');
    assert.deepEqual(loaded.winterCollection, active.winterCollection);
    assert.equal(loaded.snowmen[0].customization.cosmetics.glasses, 'glasses');
    await client.evaluate("document.querySelector('.winter-toggle').click()");
    if (env.SNOWSCAPE_QA_SCREENSHOT) {
      await client.evaluate("document.documentElement.style.background = '#a79bc2'");
      await delay(350);
    }
  }
  if (process.env.SNOWSCAPE_QA_SCREENSHOT) {
    if (env.SNOWSCAPE_QA_PACKED_COLLECTION === '1') {
      await client.evaluate(`(async () => {
        const snapshot = await window.snowscape.loadState();
        await window.snowscape.saveState({ ...snapshot, snowmen: [{
          ...snapshot.snowmen[0], customization: { ...snapshot.snowmen[0].customization, cosmetics: { glasses: 'glasses' } }
        }], ornaments: { unlocked: Array.from({length:12},(_,i)=>i), placed: Array.from({length:12},(_,i)=>i) },
        winterCollection: { unlocked: ['glasses','lamp','fox','paint','crystal','birdhouse'],
          active: {village:'lamp', animal:'fox', paint:'paint', tree:'crystal'} } });
      })()`);
      await client.send('Page.reload');
      await waitForRenderer(client, "Boolean(document.querySelector('.winter-toggle'))");
      await client.evaluate("document.documentElement.style.background = '#a79bc2'; document.querySelector('.winter-toggle').click()");
      await waitForRenderer(client, 'document.querySelector(".winter-progress progress")?.value === 6');
      await delay(400);
    }
    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(process.env.SNOWSCAPE_QA_SCREENSHOT, Buffer.from(data, 'base64'));
  }
  assert.deepEqual(client.errors, []);
  await quit(client);
  if (releaseCheck) {
    const savedFile = join(profile, 'snowscape-state.json');
    const backupFile = savedFile + '.bak';
    const snapshot = await readFile(savedFile, 'utf8');
    client = await launch();
    await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
    await client.evaluate(`window.snowscape.saveState(${JSON.stringify({ ...JSON.parse(snapshot), snowReserve: 61 })})`);
    await quit(client);
    assert.equal(await readFile(backupFile, 'utf8'), snapshot);
    await writeFile(savedFile, '{"settings":');
    client = await launch();
    await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
    const recovered = await client.evaluate('window.snowscape.loadState()');
    assert.deepEqual(recovered.snowmen, JSON.parse(snapshot).snowmen);
    assert.deepEqual(recovered.winterCollection, JSON.parse(snapshot).winterCollection);
    await client.evaluate(`window.snowscape.saveState(${JSON.stringify(recovered)})`);
    await quit(client);
    assert.ok((await readdir(profile)).some(name => name.startsWith('snowscape-state.json.corrupt-')));
    client = await launch();
    await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
    await client.evaluate(`window.snowscape.saveState(${JSON.stringify({ ...recovered, snowReserve: 68 })})`);
    await delay(450);
    const previousMain = Number((await browserProcesses()).find(({ type }) => type === 'browser')?.id);
    assert.ok(Number.isSafeInteger(previousMain) && previousMain > 0);
    // For Portable, the spawned NSIS launcher and the Electron main have different PIDs.
    assert.equal(process.kill(previousMain, 'SIGKILL'), true);
    client.close();
    let oldEndpointGone = false;
    for (let i = 0; i < 100; i++) {
      const info = await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(500) })
        .then(response => response.json()).catch(() => null);
      if (!info?.webSocketDebuggerUrl) { oldEndpointGone = true; break; }
      await delay(100);
    }
    assert.equal(oldEndpointGone, true, 'Forced Electron exit should close the old debug endpoint');
    client = await launch();
    await waitForRenderer(client, "Boolean(document.querySelector('.snowscape-canvas'))");
    const restartedMain = Number((await browserProcesses()).find(({ type }) => type === 'browser')?.id);
    assert.ok(Number.isSafeInteger(restartedMain) && restartedMain > 0);
    assert.notEqual(restartedMain, previousMain, 'Recovery must be observed in a new Electron main process');
    assert.equal(await client.evaluate('(async()=> (await window.snowscape.loadState()).snowReserve)()'), 68);
    await quit(client);
    console.log('Corrupt primary recovered from backup and preserved; abrupt exit retained the last flushed state');
  }
  console.log(JSON.stringify({ metrics, devicePixelRatio: view[2], measured60, measured30, paused,
    restoredSnowman: restored.snowmen[0].id, previews }, null, 2));
}
