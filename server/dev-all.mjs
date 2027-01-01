/**
 * NeerNetra — Team CipherNova
 * Zero-dependency dual dev runner: launches Express API (:8787) + Vite dev server (:3000) together.
 */
import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const procs = [];

function start(name, cmd, args) {
  const child = spawn(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(child);
}

start('API', process.execPath, ['server/index.mjs']);
start('VITE', isWin ? 'npm.cmd' : 'npm', ['run', 'dev']);

function shutdown() {
  for (const p of procs) {
    try {
      p.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
