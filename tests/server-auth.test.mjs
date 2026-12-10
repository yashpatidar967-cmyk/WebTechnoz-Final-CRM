import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ADMIN_EMAIL = 'yashpatidar967@gmail.com';
const PORT = 3456;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function base32Decode(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = alphabet.indexOf(cleaned[i]);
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

function generateTotpCode(secretBase32, counterOffset = 0) {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30) + counterOffset;
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return (binary % 1_000_000).toString().padStart(6, '0');
}

function decodeJwtPayload(jwt) {
  const parts = jwt.split('.');
  assert.equal(parts.length, 3, 'Expected a 3-part JWT custom token');
  const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
  return JSON.parse(payloadJson);
}

function assertValidAdminCustomToken(token) {
  assert.equal(typeof token, 'string', 'Expected firebaseCustomToken to be a string');
  const payload = decodeJwtPayload(token);
  assert.equal(payload.uid, 'master-admin');
  assert.deepEqual(payload.claims, {
    admin: true,
    email: ADMIN_EMAIL,
    email_verified: true,
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not become ready at ${url} within ${timeoutMs}ms`);
}

let serverProc;
let tmpDataDir;

test.before(async () => {
  tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-crm-auth-test-'));

  // Generate an ephemeral RSA keypair so firebase-admin signs real RS256 Custom Tokens locally
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });

  const syntheticServiceAccount = {
    type: 'service_account',
    project_id: 'midyear-yew-dxjsq',
    private_key_id: 'test-key-id',
    private_key: privateKey,
    client_email: 'firebase-adminsdk-test@midyear-yew-dxjsq.iam.gserviceaccount.com',
    client_id: '1234567890',
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
  };

  serverProc = spawn(process.execPath, ['server.js', '--port', String(PORT), '--host', '127.0.0.1'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      CRM_DATA_DIR: tmpDataDir,
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(syntheticServiceAccount),
      FIREBASE_ADMIN_SKIP_FIRESTORE_AUDIT: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const health = await waitForServer(BASE_URL);
  assert.equal(health.status, 'ok');
  assert.equal(health.firebaseAdminConfigured, true);
});

test.after(() => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
  }
  if (tmpDataDir && fs.existsSync(tmpDataDir)) {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});

test('Server Vault auth endpoints mint Firebase Custom Tokens and log failed attempts server-side', async () => {
  // 1. Setup password mints a Firebase Custom Token with admin claims
  const setupRes = await fetch(`${BASE_URL}/api/auth/setup-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: 'TestAdminPassword!2026' }),
  });
  assert.equal(setupRes.status, 200);
  const setupData = await setupRes.json();
  assert.equal(setupData.success, true);
  assert.ok(setupData.token);
  assertValidAdminCustomToken(setupData.firebaseCustomToken);

  // 2. Unauthorized email on setup-password is rejected and logged server-side
  const badSetupRes = await fetch(`${BASE_URL}/api/auth/setup-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'attacker@example.com', password: 'TestAdminPassword!2026' }),
  });
  assert.equal(badSetupRes.status, 403);

  // 3. Wrong password on login is rejected and logged server-side
  const badLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: 'WrongPassword!' }),
  });
  assert.equal(badLoginRes.status, 401);

  // 4. Valid login (without TOTP) mints a Firebase Custom Token
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: 'TestAdminPassword!2026' }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.success, true);
  assert.equal(loginData.requiresTotp, false);
  assertValidAdminCustomToken(loginData.firebaseCustomToken);

  // 5. /api/auth/session validates Bearer token and mints a fresh Firebase Custom Token
  const sessionRes = await fetch(`${BASE_URL}/api/auth/session`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(sessionRes.status, 200);
  const sessionData = await sessionRes.json();
  assert.equal(sessionData.authenticated, true);
  assertValidAdminCustomToken(sessionData.firebaseCustomToken);

  // 6. Enroll TOTP 2FA and verify login withholds custom token until TOTP passes
  const totpSetupRes = await fetch(`${BASE_URL}/api/auth/totp/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL }),
  });
  assert.equal(totpSetupRes.status, 200);
  const totpSetupData = await totpSetupRes.json();
  assert.ok(totpSetupData.manualKey);

  // Use counterOffset -1 for enrollment so counterOffset 0 is fresh for login verification
  const enrollCode = generateTotpCode(totpSetupData.manualKey, -1);
  const totpEnableRes = await fetch(`${BASE_URL}/api/auth/totp/enable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: enrollCode }),
  });
  assert.equal(totpEnableRes.status, 200);

  const mfaLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: 'TestAdminPassword!2026' }),
  });
  assert.equal(mfaLoginRes.status, 200);
  const mfaLoginData = await mfaLoginRes.json();
  assert.equal(mfaLoginData.requiresTotp, true);
  assert.equal(mfaLoginData.firebaseCustomToken, undefined, 'Must not mint custom token before TOTP verification');
  assert.ok(mfaLoginData.challengeToken);

  // Invalid TOTP code fails and logs server-side
  const badTotpRes = await fetch(`${BASE_URL}/api/auth/verify-totp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeToken: mfaLoginData.challengeToken, code: '000000' }),
  });
  assert.equal(badTotpRes.status, 401);

  // Valid TOTP code succeeds and mints Firebase Custom Token
  const validTotpCode = generateTotpCode(totpSetupData.manualKey, 0);
  const verifyTotpRes = await fetch(`${BASE_URL}/api/auth/verify-totp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeToken: mfaLoginData.challengeToken, code: validTotpCode }),
  });
  assert.equal(verifyTotpRes.status, 200);
  const verifyTotpData = await verifyTotpRes.json();
  assert.equal(verifyTotpData.success, true);
  assert.ok(verifyTotpData.token);
  assertValidAdminCustomToken(verifyTotpData.firebaseCustomToken);

  // 7. Logout revokes the server session token
  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${verifyTotpData.token}` },
  });
  assert.equal(logoutRes.status, 200);

  const postLogoutSessionRes = await fetch(`${BASE_URL}/api/auth/session`, {
    headers: { Authorization: `Bearer ${verifyTotpData.token}` },
  });
  assert.equal(postLogoutSessionRes.status, 401);

  // 8. Verify server-side security audit log recorded the failed login and MFA attempts
  const auditLogPath = path.join(tmpDataDir, 'security-audit.log');
  assert.ok(fs.existsSync(auditLogPath), 'Expected server security-audit.log to be written');
  const auditLines = fs
    .readFileSync(auditLogPath, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.ok(
    auditLines.some((e) => e.eventType === 'unauthorized_access_attempt' && e.status === 'failure'),
    'Expected failed login audit event'
  );
  assert.ok(
    auditLines.some((e) => e.eventType === 'mfa_failed' && e.status === 'failure'),
    'Expected failed MFA audit event'
  );
});
