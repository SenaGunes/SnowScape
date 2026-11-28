import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const VITE_PORT = 5173;
const VITE_URL = `http://localhost:${VITE_PORT}`;

function spawnNodeScript(scriptRelPath, args = [], extraEnv = {}) {
  const absScript = path.join(process.cwd(), scriptRelPath);
  const cleanEnv = { ...process.env, ...extraEnv };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  return spawn(process.execPath, [absScript, ...args], {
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

async function main() {
  console.log('[SnowScape] Electron TypeScript derleniyor...');
  const tsc = spawnNodeScript('node_modules/typescript/bin/tsc', ['-p', 'tsconfig.node.json']);
  await new Promise((resolve, reject) => {
    tsc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`tsc exited with ${code}`))));
  });

  console.log('[SnowScape] Vite geliştirme sunucusu başlatılıyor...');
  const viteProc = spawnNodeScript('node_modules/vite/bin/vite.js', ['--port', String(VITE_PORT)]);

  await waitForServer(VITE_URL);
  console.log('[SnowScape] Electron başlatılıyor...');

  const electronProc = spawnNodeScript('node_modules/electron/cli.js', ['.'], {
    VITE_DEV_SERVER_URL: VITE_URL
  });

  const cleanup = () => {
    if (!viteProc.killed) viteProc.kill();
    if (!electronProc.killed) electronProc.kill();
    process.exit(0);
  };

  electronProc.on('exit', cleanup);
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

main().catch((err) => {
  console.error('[SnowScape] Başlatma hatası:', err);
  process.exit(1);
});
