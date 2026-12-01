import { existsSync, mkdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const input = resolve('scripts/fullscreen-probe.cs');
const output = resolve('dist-electron/fullscreen-probe.exe');
if (process.platform === 'win32' && (!existsSync(output) || statSync(input).mtimeMs > statSync(output).mtimeMs)) {
  mkdirSync('dist-electron', { recursive: true });
  const compiler = join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  const result = spawnSync(compiler, [
    '/nologo', '/optimize+', '/platform:x64', '/target:exe',
    '/out:' + output, input
  ], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
