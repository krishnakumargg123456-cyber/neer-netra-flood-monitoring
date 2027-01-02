/**
 * NeerNetra — Team CipherNova
 * Zero-dependency dual dev runner: launches Express API (:8787) + Vite dev server (:3000) together.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';

const procs = [];

function start(name, cmd, args, useShell = false) {
  const child = spawn(cmd, args, {
    stdio: 'inherit',
    shell: useShell,
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(child);
}

// Spawn Node directly without shell so paths with spaces (e.g. "C:\Program Files\nodejs\node.exe") never break
start('API', process.execPath, ['server/index.mjs']);
start('VITE', process.execPath, [path.join('node_modules', 'vite', 'bin', 'vite.js'), '--port=3000', '--host=0.0.0.0']);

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
