import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until server is listening
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server did not become healthy at ${baseUrl} within ${timeoutMs}ms`);
}

test('static asset guardrails and authenticated signature endpoint', async (t) => {
  const distIndex = path.join(repoRoot, 'dist', 'index.html');
  const builtServer = path.join(repoRoot, 'server.js');
  assert.ok(fs.existsSync(distIndex), 'dist/index.html must exist (run npm run build first)');
  assert.ok(fs.existsSync(builtServer), 'server.js must exist (run npm run build first)');

  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-crm-test-'));
  const adminEmail = 'test-admin@webtechnoz.local';
  const adminPassword = 'TestAdminPassword!2026';
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(adminPassword, salt, 64).toString('hex');

  fs.writeFileSync(
    path.join(tempDataDir, 'admin-auth.json'),
    JSON.stringify(
      {
        adminEmail,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    ),
    'utf-8'
  );

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const child = spawn(process.execPath, [builtServer, '--port', String(port), '--host', '127.0.0.1'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      DATA_DIR: tempDataDir,
      ADMIN_EMAIL: adminEmail,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  });

  await waitForHealth(baseUrl);

  await t.test('unauthenticated HEAD requests to /assets/aistudio/* and blocked paths do not return 200 with non-HTML content', async () => {
    const blockedPaths = [
      '/assets/aistudio/SalarySlip_EMP-0003_2026-03_v1_0a772cc5.pdf',
      '/assets/aistudio/WT-REN-6014_WebTechnoz_page-0001_2a13017d.jpg',
      '/assets/aistudio/signature__1__9d1effa1.png',
      '/assets/aistudio/webtechnoz_proposal_generator_7199ada4.tsx',
      '/server-assets/authorized-signature.png',
      '/example.tsx',
      '/example.ts',
    ];

    for (const p of blockedPaths) {
      const res = await fetch(`${baseUrl}${p}`, { method: 'HEAD' });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      assert.equal(res.status, 404, `Expected 404 for HEAD ${p}, got ${res.status} (${ct})`);
    }
  });

  await t.test('GET /api/assets/signature rejects unauthenticated and invalid-token requests with 401', async () => {
    const unauthed = await fetch(`${baseUrl}/api/assets/signature`);
    assert.equal(unauthed.status, 401);

    const badToken = await fetch(`${baseUrl}/api/assets/signature`, {
      headers: { Authorization: 'Bearer invalid-token-value' },
    });
    assert.equal(badToken.status, 401);
  });

  await t.test('GET /api/assets/signature returns PNG with private no-store cache headers for authenticated admin', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    assert.equal(loginRes.status, 200, 'Expected test admin login to succeed');
    const loginData = await loginRes.json();
    assert.ok(loginData.token, 'Expected bearer token from login');

    const sigRes = await fetch(`${baseUrl}/api/assets/signature`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(sigRes.status, 200);
    assert.match(sigRes.headers.get('content-type') || '', /^image\/png/i);
    assert.equal(sigRes.headers.get('cache-control'), 'private, no-store');

    const buf = Buffer.from(await sigRes.arrayBuffer());
    assert.ok(buf.length > 100, 'Signature PNG should be non-empty');
    assert.deepEqual(buf.subarray(0, 4), Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'Response must be a valid PNG');
  });

  await t.test('public branding logo and existing public assets remain accessible', async () => {
    const publicAssets = [
      { path: '/branding/webtechnoz-logo.png', contentType: /^image\/png/i },
      { path: '/favicon.ico', contentType: /^image\//i },
      { path: '/favicon.svg', contentType: /^image\/svg\+xml/i },
      { path: '/logo.svg', contentType: /^image\/svg\+xml/i },
    ];

    for (const asset of publicAssets) {
      const res = await fetch(`${baseUrl}${asset.path}`, { method: 'HEAD' });
      assert.equal(res.status, 200, `Expected 200 for ${asset.path}`);
      assert.match(res.headers.get('content-type') || '', asset.contentType);
    }
  });
});
