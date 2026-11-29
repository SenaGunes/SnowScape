import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const VITE_PORT = 5173;
const VITE_URL = `http://localhost:${VITE_PORT}`;

function spawnProcess(command, args, extraEnv = {}) {
  const cleanEnv = { ...process.env, ...extraEnv };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  return spawn(command, args, {
    stdio: 'inherit',
    env: cleanEnv
  });
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Vite server timed out after ${timeoutMs}ms`));
          return;
        }
        setTimeout(check, 350);
      });
    };
    check();
  });
}

function spawnNodeScript(script, args) {
  return spawnProcess(process.execPath, [path.resolve(script), ...args]);
}

async function main() {
  console.log('[SnowScape] Electron TypeScript derleniyor...');
  const tsc = spawnNodeScript('node_modules/typescript/bin/tsc', ['-p', 'tsconfig.node.json']);
  await new Promise((resolve, reject) => {
    tsc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`tsc exited with ${code}`))));
  });
  const probe = spawnNodeScript('scripts/build-fullscreen.mjs', []);
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`fullscreen probe build exited with ${code}`))));
  });

  console.log('[SnowScape] Vite geliştirme sunucusu başlatılıyor...');
  const viteProc = spawnNodeScript('node_modules/vite/bin/vite.js', ['--port', String(VITE_PORT)]);

  let electronProc;
  const stopChildren = () => {
    if (viteProc.exitCode === null) viteProc.kill();
    if (electronProc && electronProc.exitCode === null) electronProc.kill();
  };
  process.once('SIGINT', stopChildren);
  process.once('SIGTERM', stopChildren);
  try {
    await waitForServer(VITE_URL);
    console.log('[SnowScape] Electron başlatılıyor...');
    const electronBinary = process.platform === 'win32'
      ? path.resolve('node_modules/electron/dist/electron.exe')
      : (await import('electron')).default;
    electronProc = spawnProcess(electronBinary, ['.', ...process.argv.slice(2)], { VITE_DEV_SERVER_URL: VITE_URL });
    await new Promise((resolve, reject) => {
      electronProc.once('error', reject);
      electronProc.once('exit', (code) => {
        if (code && code !== 0) reject(new Error(`Electron exited with ${code}`));
        else resolve();
      });
    });
  } finally {
    stopChildren();
  }
}

main().catch((err) => {
  console.error('[SnowScape] Başlatma hatası:', err);
  process.exit(1);
});

