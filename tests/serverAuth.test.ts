import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { createServerApp, type CreateServerAppOptions } from '../server';

const MASTER_ADMIN_EMAIL = 'yashpatidar967@gmail.com';
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secretBase32: string, stepOffset = 0): string {
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return (binary % 1_000_000).toString().padStart(6, '0');
}

async function startTestServer(options: CreateServerAppOptions = {}) {
  const dataDir = options.dataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'wt-crm-auth-test-'));
  const instance = createServerApp({
    dataDir,
    firebaseWebApiKey: '',
    adminSetupToken: '',
    ...options,
  });

  const server: http.Server = await new Promise((resolve) => {
    const s = instance.app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(
    route: string,
    init: { method?: string; headers?: Record<string, string>; body?: unknown } = {}
  ) {
    const headers: Record<string, string> = { ...(init.headers || {}) };
    let bodyStr: string | undefined;
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      bodyStr = JSON.stringify(init.body);
    }
    const res = await fetch(`${baseUrl}${route}`, {
      method: init.method || 'GET',
      headers,
      body: bodyStr,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, data: json as any };
  }

  async function cleanup() {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  return { baseUrl, dataDir, authFile: path.join(dataDir, 'admin-auth.json'), request, cleanup, instance };
}

test('rejects unauthenticated requests on all protected auth routes', async () => {
  const ctx = await startTestServer({ adminSetupToken: 'bootstrap-secret-123' });
  try {
    const setupRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL, password: 'InitialPassword123!' },
    });
    assert.equal(setupRes.status, 401);

    const totpSetupRes = await ctx.request('/api/auth/totp/setup', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL },
    });
    assert.equal(totpSetupRes.status, 401);

    const totpEnableRes = await ctx.request('/api/auth/totp/enable', {
      method: 'POST',
      body: { code: '123456' },
    });
    assert.equal(totpEnableRes.status, 401);

    const totpDisableRes = await ctx.request('/api/auth/totp/disable', {
      method: 'POST',
      body: { code: '123456' },
    });
    assert.equal(totpDisableRes.status, 401);

    const changePwdRes = await ctx.request('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' },
    });
    assert.equal(changePwdRes.status, 401);
  } finally {
    await ctx.cleanup();
  }
});

test('POST /api/auth/login returns 403 when unconfigured and does not auto-initialize', async () => {
  const ctx = await startTestServer();
  try {
    const loginRes = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL, password: 'AttackerPassword123!' },
    });
    assert.equal(loginRes.status, 403);
    assert.equal(fs.existsSync(ctx.authFile), false);
  } finally {
    await ctx.cleanup();
  }
});

test('setup-password works once with ADMIN_SETUP_TOKEN, writes 0600 atomically, and locks with 403 thereafter', async () => {
  const ctx = await startTestServer({ adminSetupToken: 'super-secret-setup-token' });
  try {
    // Wrong setup token rejected with 403
    const badTokenRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { 'X-Admin-Setup-Token': 'wrong-token' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'MasterPassword123!' },
    });
    assert.equal(badTokenRes.status, 403);
    assert.equal(fs.existsSync(ctx.authFile), false);

    // Valid setup token succeeds
    const okRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { 'X-Admin-Setup-Token': 'super-secret-setup-token' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'MasterPassword123!' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.success, true);
    assert.ok(okRes.data.token);

    // Verify file permissions are 0600 and no temp files remain
    const stat = fs.statSync(ctx.authFile);
    assert.equal(stat.mode & 0o777, 0o600);
    const files = fs.readdirSync(ctx.dataDir);
    assert.equal(files.filter((f) => f.endsWith('.tmp')).length, 0);

    // Subsequent setup-password attempts are locked with 403 (even with setup token or valid session)
    const repeatWithToken = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { 'X-Admin-Setup-Token': 'super-secret-setup-token' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'OverwrittenPassword123!' },
    });
    assert.equal(repeatWithToken.status, 403);

    const repeatWithSession = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${okRes.data.token}` },
      body: { email: MASTER_ADMIN_EMAIL, password: 'OverwrittenPassword123!' },
    });
    assert.equal(repeatWithSession.status, 403);

    // Original password still works on login
    const loginRes = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL, password: 'MasterPassword123!' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.success, true);
  } finally {
    await ctx.cleanup();
  }
});

test('setup-password allows verified Firebase master admin and enforces TOTP if already enabled', async () => {
  const ctx = await startTestServer({
    verifyFirebaseIdToken: async (token) => {
      if (token === 'fb.master.token') {
        return { email: MASTER_ADMIN_EMAIL, uid: 'fb-uid-master', emailVerified: true };
      }
      if (token === 'fb.other.token') {
        return { email: 'intruder@example.com', uid: 'fb-uid-other', emailVerified: true };
      }
      return null;
    },
  });

  try {
    // Non-master Firebase user is rejected with 403 on protected routes
    const intruderTotp = await ctx.request('/api/auth/totp/setup', {
      method: 'POST',
      headers: { Authorization: 'Bearer fb.other.token' },
      body: { email: MASTER_ADMIN_EMAIL },
    });
    assert.equal(intruderTotp.status, 403);

    // Master Firebase user can enroll TOTP before password is set
    const totpSetup = await ctx.request('/api/auth/totp/setup', {
      method: 'POST',
      headers: { Authorization: 'Bearer fb.master.token' },
      body: { email: MASTER_ADMIN_EMAIL },
    });
    assert.equal(totpSetup.status, 200);
    assert.ok(totpSetup.data.manualKey);

    const code1 = generateTotpCode(totpSetup.data.manualKey, -1);
    const totpEnable = await ctx.request('/api/auth/totp/enable', {
      method: 'POST',
      headers: { Authorization: 'Bearer fb.master.token' },
      body: { code: code1 },
    });
    assert.equal(totpEnable.status, 200);
    assert.equal(totpEnable.data.enabled, true);

    // Now first-time setup-password must enforce TOTP (no session token returned directly)
    const setupRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { Authorization: 'Bearer fb.master.token' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'MasterPassword123!' },
    });
    assert.equal(setupRes.status, 200);
    assert.equal(setupRes.data.success, true);
    assert.equal(setupRes.data.requiresTotp, true);
    assert.equal(setupRes.data.token, undefined);
    assert.ok(setupRes.data.challengeToken);

    // Completing TOTP challenge mints a real session token
    const code2 = generateTotpCode(totpSetup.data.manualKey, 0);
    const verifyRes = await ctx.request('/api/auth/verify-totp', {
      method: 'POST',
      body: { challengeToken: setupRes.data.challengeToken, code: code2 },
    });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.data.token);

    // Authenticated admin can disable TOTP using a backup code
    const disableRes = await ctx.request('/api/auth/totp/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${verifyRes.data.token}` },
      body: { code: totpEnable.data.backupCodes[0] },
    });
    assert.equal(disableRes.status, 200);
    assert.equal(disableRes.data.enabled, false);
  } finally {
    await ctx.cleanup();
  }
});

test('change-password rate-limits wrong currentPassword attempts, revokes old sessions, and rotates token', async () => {
  const ctx = await startTestServer({ adminSetupToken: 'init-secret' });
  try {
    const setupRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { 'X-Admin-Setup-Token': 'init-secret' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'OriginalPassword1!' },
    });
    assert.equal(setupRes.status, 200);
    const session1 = setupRes.data.token as string;

    // Create a second concurrent session via login
    const loginRes = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL, password: 'OriginalPassword1!' },
    });
    assert.equal(loginRes.status, 200);
    const session2 = loginRes.data.token as string;

    // Succeeds on password change, revokes both old sessions, and issues a rotated token
    const changeRes = await ctx.request('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session1}` },
      body: { currentPassword: 'OriginalPassword1!', newPassword: 'RotatedPassword2!' },
    });
    assert.equal(changeRes.status, 200);
    assert.equal(changeRes.data.success, true);
    const rotatedToken = changeRes.data.token as string;
    assert.ok(rotatedToken);
    assert.notEqual(rotatedToken, session1);
    assert.notEqual(rotatedToken, session2);

    // Both previous sessions are revoked
    const check1 = await ctx.request('/api/auth/session', {
      headers: { Authorization: `Bearer ${session1}` },
    });
    assert.equal(check1.status, 401);

    const check2 = await ctx.request('/api/auth/session', {
      headers: { Authorization: `Bearer ${session2}` },
    });
    assert.equal(check2.status, 401);

    // New rotated token is active
    const checkRotated = await ctx.request('/api/auth/session', {
      headers: { Authorization: `Bearer ${rotatedToken}` },
    });
    assert.equal(checkRotated.status, 200);
    assert.equal(checkRotated.data.authenticated, true);

    // 5 failed currentPassword attempts trigger 429 rate-limit lockout on the 6th
    for (let i = 0; i < 5; i++) {
      const failRes = await ctx.request('/api/auth/change-password', {
        method: 'POST',
        headers: { Authorization: `Bearer ${rotatedToken}` },
        body: { currentPassword: 'WrongPassword!', newPassword: 'AnotherPassword3!' },
      });
      assert.equal(failRes.status, 401);
    }

    const lockedRes = await ctx.request('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rotatedToken}` },
      body: { currentPassword: 'RotatedPassword2!', newPassword: 'AnotherPassword3!' },
    });
    assert.equal(lockedRes.status, 429);
  } finally {
    await ctx.cleanup();
  }
});

test('corrupted admin-auth.json fails closed with HTTP 503 without overwriting file', async () => {
  const ctx = await startTestServer({ adminSetupToken: 'init-secret' });
  try {
    // Seed an active session so we can also test authenticated routes against corrupted config
    const seededToken = 'seeded-admin-session-token';
    ctx.instance.activeSessions.set(seededToken, {
      email: MASTER_ADMIN_EMAIL,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });

    const corruptedPayload = '{ "adminEmail": "yashpatidar967@gmail.com", CORRUPTED_JSON';
    fs.writeFileSync(ctx.authFile, corruptedPayload, 'utf-8');

    const statusRes = await ctx.request('/api/auth/status');
    assert.equal(statusRes.status, 503);

    const totpStatusRes = await ctx.request('/api/auth/totp/status');
    assert.equal(totpStatusRes.status, 503);

    const loginRes = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: MASTER_ADMIN_EMAIL, password: 'SomePassword123!' },
    });
    assert.equal(loginRes.status, 503);

    const setupRes = await ctx.request('/api/auth/setup-password', {
      method: 'POST',
      headers: { 'X-Admin-Setup-Token': 'init-secret' },
      body: { email: MASTER_ADMIN_EMAIL, password: 'NewPassword123!' },
    });
    assert.equal(setupRes.status, 503);

    const totpSetupRes = await ctx.request('/api/auth/totp/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${seededToken}` },
      body: { email: MASTER_ADMIN_EMAIL },
    });
    assert.equal(totpSetupRes.status, 503);

    const changePwdRes = await ctx.request('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${seededToken}` },
      body: { currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' },
    });
    assert.equal(changePwdRes.status, 503);

    // Health endpoint reports degraded instead of crashing
    const healthRes = await ctx.request('/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.data.status, 'degraded');
    assert.equal(healthRes.data.authConfigError, true);

    // Corrupted file on disk must remain untouched (never overwritten)
    assert.equal(fs.readFileSync(ctx.authFile, 'utf-8'), corruptedPayload);
  } finally {
    await ctx.cleanup();
  }
});
