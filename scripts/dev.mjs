import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const isWin = process.platform === 'win32';
const venvPython = isWin
  ? path.join(root, 'backend', '.venv', 'Scripts', 'python.exe')
  : path.join(root, 'backend', '.venv', 'bin', 'python');
const pythonBin = existsSync(venvPython) ? venvPython : 'python';

const children = [];

function start(name, cmd, args, cwd, extraEnv = {}) {
  const proc = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...extraEnv },
    shell: isWin && cmd.endsWith('.cmd'),
    stdio: 'pipe',
  });

  proc.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.log(`[${name}] ${line}`);
    }
  });
  proc.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.error(`[${name}] ${line}`);
    }
  });
  proc.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code ?? 0}`);
  });

  children.push(proc);
  return proc;
}

function shutdown() {
  for (const proc of children) {
    if (!proc.killed) {
      proc.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('Starting codeVstudio CRM (backend on :8000, frontend on :5173)...');
start(
  'backend',
  pythonBin,
  ['-m', 'uvicorn', 'main:app', '--reload', '--port', '8000'],
  path.join(root, 'backend'),
);
start(
  'frontend',
  isWin ? 'npm.cmd' : 'npm',
  ['run', 'dev'],
  root,
);
