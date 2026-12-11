import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function waitForHealth(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) {
        return await res.json();
      }
      lastError = new Error(`Unexpected status ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for /api/health on port ${port}: ${lastError?.message || lastError}`);
}

async function stopProcessGroup(child) {
  if (!child || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // already exited
    }
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        // already exited
      }
      resolve();
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function runServerAndCheckHealth({ command, args, env, expectedPort }) {
  const child = spawn(command, args, {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      ...env,
    },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  child.stderr?.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const earlyExit = new Promise((_, reject) => {
    child.once('exit', (code, signal) => {
      reject(new Error(`Server exited early (code=${code}, signal=${signal}): ${stderr}`));
    });
  });

  try {
    const health = await Promise.race([waitForHealth(expectedPort), earlyExit]);
    assert.equal(health.status, 'ok');
    assert.equal(health.port, expectedPort);
    return health;
  } finally {
    await stopProcessGroup(child);
  }
}

describe('server.js startup and port resolution', () => {
  before(() => {
    execFileSync('npm', ['run', 'build'], {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    });
    assert.ok(fs.existsSync(path.join(ROOT_DIR, 'server.js')), 'server.js should exist after build');
  });

  it('starts via npm start and binds to PORT=8080', async () => {
    await runServerAndCheckHealth({
      command: 'npm',
      args: ['start'],
      env: { PORT: '8080' },
      expectedPort: 8080,
    });
  });

  it('prefers --port CLI argument over process.env.PORT', async () => {
    await runServerAndCheckHealth({
      command: process.execPath,
      args: ['server.js', '--port', '4123'],
      env: { PORT: '8080' },
      expectedPort: 4123,
    });
  });

  it('falls back to port 3000 when PORT is non-numeric', async () => {
    await runServerAndCheckHealth({
      command: process.execPath,
      args: ['server.js'],
      env: { PORT: 'not-a-port' },
      expectedPort: 3000,
    });
  });

  it('falls back to port 3000 when PORT is out of range', async () => {
    await runServerAndCheckHealth({
      command: process.execPath,
      args: ['server.js'],
      env: { PORT: '70000' },
      expectedPort: 3000,
    });
  });
});
