import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const isWin = process.platform === 'win32';
const backendOnly = process.argv.includes('--backend-only');

const venvPython = isWin
  ? path.join(root, 'backend', '.venv', 'Scripts', 'python.exe')
  : path.join(root, 'backend', '.venv', 'bin', 'python');
const pythonBin = existsSync(venvPython) ? venvPython : isWin ? 'python' : 'python3';

const children = [];
let shuttingDown = false;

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
  proc.on('error', (err) => {
    console.error(`[${name}] failed to start: ${err.message}`);
  });
  proc.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`[${name}] exited with code ${code ?? 0}`);
    }
  });

  children.push(proc);
  return proc;
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const proc of children) {
    if (proc.killed || !proc.pid) continue;
    if (isWin) {
      spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGINT');
    }
  }
  setTimeout(() => process.exit(0), 250);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (backendOnly) {
  console.log('Starting codeVstudio CRM backend on http://localhost:8000 ...');
} else {
  console.log('Starting codeVstudio CRM (backend on http://localhost:8000, frontend on http://localhost:5173)...');
}

start(
  'backend',
  pythonBin,
  ['-m', 'uvicorn', 'main:app', '--reload', '--port', '8000'],
  path.join(root, 'backend'),
);

if (!backendOnly) {
  start(
    'frontend',
    isWin ? 'npm.cmd' : 'npm',
    ['run', 'dev:frontend'],
    root,
  );
}
