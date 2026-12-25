import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

import crypto from 'crypto';
import QRCode from 'qrcode';
import {
  initializeApp as initializeAdminApp,
  getApps as getAdminApps,
  cert,
  applicationDefault,
  type App as FirebaseAdminApp,
} from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { registerTaskManagerRoutes } from './serverTaskManager';
import {
  BASE_CHAT_SYSTEM_INSTRUCTION,
  createAuthenticateRequest,
  createCorsMiddleware,
  createUserRateLimiter,
  ServerSessionRecord,
  validateAndBuildChatRequest,
} from './serverSecurity';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =========================================================================
// PERMANENT ADMINISTRATOR AUTHENTICATION STORAGE (PHASE 6)
// Independent of Firebase, persists across restarts, rebuilds and redeployments
// =========================================================================
const MASTER_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'yashpatidar967@gmail.com').toLowerCase().trim();
const ADMIN_BACKUP_PEPPER = process.env.ADMIN_BACKUP_PEPPER || 'wt_backup:';
const MIN_PASSWORD_LENGTH = 12;
const ALLOWED_ORIGINS_LIST = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '.data');
const AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const SIGNATURE_ASSET_PATH = path.resolve(__dirname, 'server-assets', 'authorized-signature.png');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// =========================================================================
// FIREBASE ADMIN SDK (Server-Side Custom Token Minting & Security Audit)
// Credentials are loaded ONLY from server environment variables / ADC.
// =========================================================================
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || 'midyear-yew-dxjsq';
let firestoreDatabaseId = 'ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0';
try {
  const fbConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(fbConfigPath)) {
    const parsedFb = JSON.parse(fs.readFileSync(fbConfigPath, 'utf-8'));
    if (!process.env.FIREBASE_PROJECT_ID && parsedFb?.projectId) {
      firebaseProjectId = parsedFb.projectId;
    }
    if (parsedFb?.firestoreDatabaseId) {
      firestoreDatabaseId = parsedFb.firestoreDatabaseId;
    }
  }
} catch {
  // Keep permanent defaults
}

let firebaseAdminApp: FirebaseAdminApp | null = null;
let firebaseAdminInitAttempted = false;

function getFirebaseAdminApp(): FirebaseAdminApp | null {
  if (firebaseAdminApp) return firebaseAdminApp;
  if (firebaseAdminInitAttempted) return null;
  firebaseAdminInitAttempted = true;

  try {
    const existingApps = getAdminApps();
    if (existingApps.length > 0) {
      firebaseAdminApp = existingApps[0];
      return firebaseAdminApp;
    }

    const serviceAccountJsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (serviceAccountJsonEnv) {
      const rawJson = serviceAccountJsonEnv.startsWith('{')
        ? serviceAccountJsonEnv
        : Buffer.from(serviceAccountJsonEnv, 'base64').toString('utf-8');
      const serviceAccount = JSON.parse(rawJson);
      firebaseAdminApp = initializeAdminApp({
        credential: cert(serviceAccount),
        projectId: serviceAccount.project_id || firebaseProjectId,
      });
      return firebaseAdminApp;
    }

    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (clientEmail && privateKey) {
      firebaseAdminApp = initializeAdminApp({
        credential: cert({
          projectId: firebaseProjectId,
          clientEmail,
          privateKey,
        }),
        projectId: firebaseProjectId,
      });
      return firebaseAdminApp;
    }

    if (
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.K_SERVICE ||
      process.env.GOOGLE_CLOUD_PROJECT
    ) {
      firebaseAdminApp = initializeAdminApp({
        credential: applicationDefault(),
        projectId: firebaseProjectId,
      });
      return firebaseAdminApp;
    }

    console.warn(
      '[Firebase Admin] No server credentials configured (set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS). Custom token minting is unavailable.'
    );
  } catch (err) {
    console.error('[Firebase Admin] Failed to initialize Firebase Admin SDK:', err);
  }
  return null;
}

async function mintAdminFirebaseCustomToken(email: string): Promise<string | null> {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (cleanEmail !== MASTER_ADMIN_EMAIL) {
    return null;
  }
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return null;
  }
  try {
    return await getAdminAuth(adminApp).createCustomToken(MASTER_ADMIN_UID, {
      admin: true,
      email: MASTER_ADMIN_EMAIL,
      email_verified: true,
    });
  } catch (err) {
    console.error('[Firebase Admin] Failed to mint Firebase Custom Token:', err);
    return null;
  }
}

function recordServerSecurityAudit(
  eventType: string,
  email: string,
  status: 'success' | 'warning' | 'failure',
  details: string,
  req?: express.Request
): void {
  const id = `sec_srv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const timestamp = new Date().toISOString();
  const ip = req?.ip || req?.socket?.remoteAddress || 'unknown';
  const userAgent = (req?.headers?.['user-agent'] as string) || 'Unknown Client';
  const auditRecord = {
    id,
    eventType,
    email: email || 'unknown',
    timestamp,
    status,
    details,
    ip,
    userAgent,
  };

  console.warn(`[Server Security Audit] ${eventType} (${status}) email=${auditRecord.email} ip=${ip} details=${details}`);

  try {
    fs.appendFileSync(AUDIT_LOG_FILE, JSON.stringify(auditRecord) + '\n', 'utf-8');
  } catch {
    // Non-blocking file log fallback
  }

  // Persist to Cloud Firestore securityAuditLogs via Admin SDK (named database only, non-blocking)
  if (process.env.FIREBASE_ADMIN_SKIP_FIRESTORE_AUDIT !== 'true') {
    const adminApp = getFirebaseAdminApp();
    if (adminApp) {
      try {
        const adminDb = getAdminFirestore(adminApp, firestoreDatabaseId);
        void adminDb
          .collection('securityAuditLogs')
          .doc(id)
          .set({
            id: auditRecord.id,
            eventType: auditRecord.eventType,
            email: auditRecord.email,
            timestamp: auditRecord.timestamp,
            status: auditRecord.status,
            details: `${auditRecord.details} (IP: ${ip})`,
            userAgent: auditRecord.userAgent,
          })
          .catch(() => {
            // Never block auth responses on Firestore audit writes
          });
      } catch {
        // Non-blocking
      }
    }
  }
}

interface TotpConfig {
  enabled: boolean;
  secret?: string;
  pendingSecret?: string;
  backupCodeHashes?: string[];
  enrolledAt?: string;
  lastUsedCounter?: number;
}

interface AdminAuthConfig {
  adminEmail: string;
  salt: string;
  passwordHash: string;
  isConfigured: boolean;
  updatedAt: string;
  totp?: TotpConfig;
}

interface AdminAuthIdentity {
  email: string;
  mode: 'server' | 'firebase';
  uid: string;
}

interface AdminAuthedRequest extends express.Request {
  adminAuth?: AdminAuthIdentity;
}

export type FirebaseIdTokenVerifier = (
  token: string
) => Promise<{ email: string; uid: string; emailVerified?: boolean } | null>;

export interface CreateServerAppOptions {
  dataDir?: string;
  firebaseWebApiKey?: string;
  adminSetupToken?: string;
  verifyFirebaseIdToken?: FirebaseIdTokenVerifier;
}

function createAuthConfigStore(dataDir: string) {
  const authFile = path.resolve(dataDir, 'admin-auth.json');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  }

  function readAuthConfig(): AdminAuthConfig | null {
    let raw: string;
    try {
      raw = fs.readFileSync(authFile, 'utf-8');
    } catch (err: any) {
      if (err && err.code === 'ENOENT') {
        return null;
      }
      console.error(`CRITICAL: Failed to read ${authFile}; failing closed without overwriting:`, err);
      throw new AuthConfigCorruptedError('Authentication configuration file is unreadable.', err);
    }

    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Parsed admin-auth.json is not a valid JSON object.');
      }
      return parsed as AdminAuthConfig;
    } catch (err) {
      console.error(`CRITICAL: Corrupted JSON in ${authFile}; failing closed without overwriting:`, err);
      throw new AuthConfigCorruptedError('Authentication configuration file is corrupted.', err);
    }
  }

  function writeAuthConfig(config: AdminAuthConfig): void {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
    const tempPath = `${authFile}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      fs.writeFileSync(tempPath, JSON.stringify(config, null, 2), { encoding: 'utf-8', mode: 0o600 });
      fs.chmodSync(tempPath, 0o600);
      fs.renameSync(tempPath, authFile);
    } catch (err) {
      try {
        if (fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }
      } catch {
        // best-effort temp file cleanup
      }
      throw err;
    }
  }

  return { authFile, readAuthConfig, writeAuthConfig };
}

function scryptAsync(password: string | Buffer, salt: string | Buffer, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const derived = await scryptAsync(password, salt, 64);
  return derived.toString('hex');
}

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// =========================================================================
// RFC 6238 TOTP AUTHENTICATOR ENGINE (Google Authenticator / Authy / MS Auth)
// =========================================================================
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_ISSUER = 'WebTechnoz CRM';
const TOTP_STEP_SECONDS = 30;

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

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

function generateTotpSecret(): string {
  // 20 bytes = 160 bits (RFC 4226 recommended key length)
  return base32Encode(crypto.randomBytes(20));
}

function computeTotpAtCounter(secretBase32: string, counter: number): string {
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
  const otp = binary % 1_000_000;
  return otp.toString().padStart(6, '0');
}

function verifyTotpToken(
  secretBase32: string,
  rawCode: string,
  lastUsedCounter?: number
): { valid: boolean; counter?: number; replayed?: boolean } {
  const cleanCode = (rawCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false };
  }
  const currentCounter = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS);
  const codeBuf = Buffer.from(cleanCode, 'utf8');

  // Allow ±1 time step (±30s) for minor clock drift
  for (let delta = -1; delta <= 1; delta++) {
    const testCounter = currentCounter + delta;
    const expected = computeTotpAtCounter(secretBase32, testCounter);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (codeBuf.length === expectedBuf.length && crypto.timingSafeEqual(codeBuf, expectedBuf)) {
      if (typeof lastUsedCounter === 'number' && testCounter <= lastUsedCounter) {
        return { valid: false, replayed: true };
      }
      return { valid: true, counter: testCounter };
    }
  }
  return { valid: false };
}

async function hashBackupCode(code: string, saltHex?: string): Promise<string> {
  const normalized = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (saltHex) {
    const derived = (await scryptAsync(`${ADMIN_BACKUP_PEPPER}${normalized}`, saltHex, 32)).toString('hex');
    return `scrypt$${saltHex}$${derived}`;
  }
  return crypto.createHash('sha256').update(`${ADMIN_BACKUP_PEPPER}${normalized}`).digest('hex');
}

async function verifyStoredBackupHash(storedHash: string, candidateCode: string): Promise<boolean> {
  try {
    if (storedHash.startsWith('scrypt$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 3) return false;
      const expected = await hashBackupCode(candidateCode, parts[1]);
      const a = Buffer.from(storedHash, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }
    // Legacy SHA-256 hash comparison
    const legacyHash = await hashBackupCode(candidateCode);
    const a = Buffer.from(storedHash, 'hex');
    const b = Buffer.from(legacyHash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

async function generateBackupCodes(count = 8): Promise<{ plainCodes: string[]; hashes: string[] }> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const plainCodes: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j++) {
      raw += chars[bytes[j] % chars.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    const saltHex = crypto.randomBytes(16).toString('hex');
    plainCodes.push(formatted);
    hashes.push(await hashBackupCode(formatted, saltHex));
  }
  return { plainCodes, hashes };
}

async function verifyTotpOrBackupCode(
  config: AdminAuthConfig,
  rawCode: string
): Promise<{ valid: boolean; usedBackupCode?: boolean; replayed?: boolean }> {
  if (!config.totp?.enabled || !config.totp.secret) {
    return { valid: false };
  }
  const trimmed = (rawCode || '').trim();
  const digitsOnly = trimmed.replace(/\s+/g, '');

  // 1. Check 6-digit TOTP code
  if (/^\d{6}$/.test(digitsOnly)) {
    const result = verifyTotpToken(config.totp.secret, digitsOnly, config.totp.lastUsedCounter);
    if (result.valid && typeof result.counter === 'number') {
      config.totp.lastUsedCounter = result.counter;
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: false };
    }
    if (result.replayed) {
      return { valid: false, replayed: true };
    }
    return { valid: false };
  }

  // 2. Check 8-character one-time backup recovery code
  const hashes = config.totp.backupCodeHashes || [];
  if (hashes.length > 0) {
    let matchIndex = -1;
    for (let i = 0; i < hashes.length; i++) {
      if (await verifyStoredBackupHash(hashes[i], trimmed)) {
        matchIndex = i;
        break;
      }
    }
    if (matchIndex !== -1) {
      config.totp.backupCodeHashes = hashes.filter((_, idx) => idx !== matchIndex);
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: true };
    }
  }

  return { valid: false };
}

function isTotpEnabled(config: AdminAuthConfig | null): boolean {
  return !!(config?.totp?.enabled && config?.totp?.secret);
}

// In-memory rate limiting, pending MFA challenges, and active session store
const AUTH_MAX_FAILED_ATTEMPTS = 5;
const AUTH_LOCKOUT_MS = 15 * 60 * 1000;
const AUTH_ATTEMPT_TTL_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGIN_ENTRIES = 1000;

interface FailedAttemptEntry {
  count: number;
  lockUntil: number;
  expiresAt: number;
}

const failedLoginAttempts = new Map<string, FailedAttemptEntry>();

function parseTrustProxySetting(raw: string | undefined): boolean | number | string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === 'false' || lower === '0' || lower === 'off' || lower === 'no') return false;
  if (lower === 'true' || lower === 'on' || lower === 'yes') return true;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  return trimmed;
}

function getActiveFailedAttempt(key: string, now: number): FailedAttemptEntry | undefined {
  const entry = failedLoginAttempts.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    failedLoginAttempts.delete(key);
    return undefined;
  }
  return entry;
}

function evictFailedLoginAttempts(now: number): void {
  // 1. Remove expired entries first
  for (const [k, entry] of failedLoginAttempts.entries()) {
    if (entry.expiresAt <= now) {
      failedLoginAttempts.delete(k);
    }
  }
  if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) return;

  // 2. Evict oldest IP-scoped entries first so IP flooding cannot evict active account lockouts
  for (const k of failedLoginAttempts.keys()) {
    if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) break;
    if (!k.includes(':acct:')) {
      failedLoginAttempts.delete(k);
    }
  }

  // 3. Fallback cap enforcement if still at or above limit
  for (const k of failedLoginAttempts.keys()) {
    if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) break;
    failedLoginAttempts.delete(k);
  }
}

function incrementFailedAttempt(key: string, now: number): void {
  const existing = getActiveFailedAttempt(key, now);
  if (!existing && failedLoginAttempts.size >= MAX_FAILED_LOGIN_ENTRIES) {
    evictFailedLoginAttempts(now);
  }
  const nextCount = (existing?.count || 0) + 1;
  const lockUntil = nextCount >= AUTH_MAX_FAILED_ATTEMPTS ? now + AUTH_LOCKOUT_MS : 0;
  const expiresAt = lockUntil > 0 ? lockUntil : now + AUTH_ATTEMPT_TTL_MS;
  if (failedLoginAttempts.has(key)) {
    failedLoginAttempts.delete(key);
  }
  failedLoginAttempts.set(key, { count: nextCount, lockUntil, expiresAt });
}

function getAuthLockoutKeys(scope: string, clientIp: string): { ipKey: string; accountKey: string } {
  return {
    ipKey: `${scope}:ip:${clientIp}`,
    accountKey: `${scope}:acct:${MASTER_ADMIN_EMAIL}`,
  };
}

function getAuthLockoutRemainingMs(scope: string, clientIp: string, now: number): number {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  const ipEntry = getActiveFailedAttempt(ipKey, now);
  const accountEntry = getActiveFailedAttempt(accountKey, now);
  const ipRemaining = ipEntry && ipEntry.lockUntil > now ? ipEntry.lockUntil - now : 0;
  const accountRemaining = accountEntry && accountEntry.lockUntil > now ? accountEntry.lockUntil - now : 0;
  return Math.max(ipRemaining, accountRemaining);
}

function recordAuthFailure(scope: string, clientIp: string, now: number): void {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  incrementFailedAttempt(ipKey, now);
  incrementFailedAttempt(accountKey, now);
}

function clearAuthFailures(scope: string, clientIp: string): void {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  failedLoginAttempts.delete(ipKey);
  failedLoginAttempts.delete(accountKey);
}
const chatRateLimits = new Map<string, { count: number; resetAt: number }>();
const pendingMfaChallenges = new Map<string, { email: string; createdAt: number; expiresAt: number; attempts: number }>();
const activeSessions = new Map<string, { email: string; createdAt: number; expiresAt: number; mfaVerified: boolean }>();
const adminFirebaseTokenCache = new Map<string, { email: string; uid: string; expiresAt: number }>();

function clearAllSessions(exceptToken?: string): void {
  for (const token of Array.from(activeSessions.keys())) {
    if (token !== exceptToken) {
      activeSessions.delete(token);
    }
  }
  adminFirebaseTokenCache.clear();
}

function getFirebaseWebApiKey(): string {
  if (process.env.FIREBASE_WEB_API_KEY) return process.env.FIREBASE_WEB_API_KEY;
  try {
    const fbConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(fbConfigPath)) {
      const parsedFb = JSON.parse(fs.readFileSync(fbConfigPath, 'utf-8'));
      return parsedFb?.apiKey || '';
    }
  } catch {
    // ignore
  }
  return '';
}

function checkSlidingRateLimit(
  store: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  store.set(key, entry);
  return true;
}

function isOriginAllowed(origin: string | undefined, req: express.Request): boolean {
  if (!origin) return true; // same-origin or server-to-server
  if (ALLOWED_ORIGINS_LIST.includes(origin)) return true;
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const requestHost = forwardedHost || String(req.headers.host || '').trim();
    if (requestHost && parsedOrigin.host === requestHost) return true;
  } catch {
    return false;
  }
  return false;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', parseTrustProxySetting(process.env.TRUST_PROXY));

  const firebaseWebApiKey = getFirebaseWebApiKey();

  // Verify Bearer token against either Server Vault activeSessions OR Firebase Auth ID Token
  async function verifyAdminBearerToken(
    req: express.Request
  ): Promise<{ email: string; uid: string; mode: 'server' | 'firebase'; token: string; mfaVerified: boolean } | null> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) return null;

    // 1. Server Vault session store
    const session = activeSessions.get(token);
    if (session) {
      if (session.expiresAt < Date.now()) {
        activeSessions.delete(token);
      } else if (session.email.toLowerCase().trim() === MASTER_ADMIN_EMAIL) {
        return {
          email: MASTER_ADMIN_EMAIL,
          uid: 'master-admin',
          mode: 'server',
          token,
          mfaVerified: !!session.mfaVerified,
        };
      }
    }

    // 2. Firebase Auth ID token verification (must be verified email matching authorized admin)
    // Raw Firebase ID tokens are single-factor until exchanged via /api/auth/verify-totp-direct
    if (firebaseWebApiKey && token.split('.').length === 3) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const cached = adminFirebaseTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        return { email: cached.email, uid: cached.uid, mode: 'firebase', token, mfaVerified: false };
      }
      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
          }
        );
        if (lookupRes.ok) {
          const data = (await lookupRes.json()) as any;
          const fbUser = data?.users?.[0];
          const email = String(fbUser?.email || '').toLowerCase().trim();
          const uid = String(fbUser?.localId || '');
          if (email && uid && fbUser?.emailVerified === true && email === MASTER_ADMIN_EMAIL) {
            adminFirebaseTokenCache.set(tokenHash, {
              email,
              uid,
              expiresAt: Date.now() + 30 * 1000, // 30s cache for prompt revocation
            });
            return { email, uid, mode: 'firebase', token, mfaVerified: false };
          }
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  // Verify admin identity without requiring TOTP completion (used for MFA challenge/verification endpoints)
  async function requireAdminIdentity(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ): Promise<void> {
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    (req as any).verifiedAdmin = verified;
    next();
  }

  // Verify admin identity AND enforce server-side TOTP MFA completion whenever TOTP is enabled
  async function requireAdminAuth(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ): Promise<void> {
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (isTotpEnabled(readAuthConfig()) && !verified.mfaVerified) {
      res.status(403).json({
        error: 'Two-factor authentication (TOTP) verification is required.',
        code: 'MFA_REQUIRED',
      });
      return;
    }
    (req as any).verifiedAdmin = verified;
    next();
  }

  // Parse CLI args (e.g. --port 3000 --host 0.0.0.0) or environment variables (Hostinger/PaaS)
  const portArgIndex = process.argv.indexOf('--port');
  const rawPortArg =
    portArgIndex !== -1
      ? process.argv[portArgIndex + 1]
      : process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
  const portFromArg = parseValidPort(rawPortArg);

      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
          }
        );

        if (lookupRes.ok) {
          const data = (await lookupRes.json()) as any;
          const fbUser = data?.users?.[0];
          if (fbUser?.email && fbUser?.localId && fbUser?.emailVerified !== false) {
            const email = String(fbUser.email).toLowerCase().trim();
            const uid = String(fbUser.localId);
            firebaseAdminTokenCache.set(tokenHash, {
              email,
              uid,
              expiresAt: Date.now() + 2 * 60 * 1000, // 2-minute cache
            });
            return { email, uid, emailVerified: true };
          }
        }
      } catch (err) {
        console.warn('[AdminAuth] Firebase ID token verification note:', err);
      }

      return null;
    });

  async function resolveAdminSession(
    req: express.Request
  ): Promise<{ identity: AdminAuthIdentity | null; forbidden?: boolean }> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { identity: null };
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) {
      return { identity: null };
    }

    // 1. Check Server Vault session store
    const serverSession = activeSessions.get(token);
    if (serverSession) {
      if (serverSession.expiresAt <= Date.now()) {
        activeSessions.delete(token);
      } else {
        const email = serverSession.email.toLowerCase().trim();
        if (email !== MASTER_ADMIN_EMAIL) {
          return { identity: null, forbidden: true };
        }
        return {
          identity: {
            email,
            uid: 'master-admin',
            mode: 'server',
          },
        };
      }
    }

    // 2. Check Firebase ID Token for MASTER_ADMIN_EMAIL
    const fbUser = await verifyFirebaseToken(token);
    if (fbUser && fbUser.email && fbUser.uid && fbUser.emailVerified !== false) {
      const email = fbUser.email.toLowerCase().trim();
      if (email !== MASTER_ADMIN_EMAIL) {
        return { identity: null, forbidden: true };
      }
      return {
        identity: {
          email,
          uid: fbUser.uid,
          mode: 'firebase',
        },
      };
    }

    return { identity: null };
  }

  async function requireAdminSession(
    req: AdminAuthedRequest,
    res: express.Response,
    next: express.NextFunction
  ): Promise<void> {
    try {
      const { identity, forbidden } = await resolveAdminSession(req);
      if (forbidden) {
        res.status(403).json({ error: `Administrator access is restricted to ${MASTER_ADMIN_EMAIL}.` });
        return;
      }
      if (!identity) {
        res.status(401).json({ error: 'Administrator authentication required. Please sign in again.' });
        return;
      }
      req.adminAuth = identity;
      next();
    } catch (err) {
      next(err);
    }
  }

  function handleAuthConfigError(res: express.Response, err: unknown): boolean {
    if (err instanceof AuthConfigCorruptedError) {
      res.status(503).json({
        error: 'Authentication configuration is corrupted or unreadable. Manual recovery is required.',
      });
      return true;
    }
    return false;
  }

  // HTTP security headers (compatible with Firebase, Google APIs, Fonts, and AI Studio preview iframe)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
    if (isHttps && process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    if (!req.path.startsWith('/api')) {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com https://www.google.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com wss://*.firebaseio.com",
          "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
          "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.run.app",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Strict CORS allowlist (never wildcard * on API endpoints)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin, req, ALLOWED_ORIGINS_LIST)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (origin && req.path.startsWith('/api')) {
      if (req.method === 'OPTIONS') {
        res.sendStatus(403);
        return;
      }
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Admin-Setup-Token');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Scoped JSON payload limits (larger limit only for task attachment uploads)
  app.use('/api/tasks', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '256kb' }));

  // Minimal public healthcheck endpoint (no internal config disclosure)
  app.get(['/api/health', '/api/health/'], (_req, res) => {
    let authConfigured = false;
    let authConfigError = false;
    try {
      authConfigured = !!readAuthConfig()?.isConfigured;
    } catch (err) {
      if (err instanceof AuthConfigCorruptedError) {
        authConfigError = true;
      } else {
        throw err;
      }
    }
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  // =========================================================================
  // AUTHENTICATION API ROUTES (PHASE 6)
  // =========================================================================
  app.get(['/api/auth/status', '/api/auth/status/'], (_req, res) => {
    const config = readAuthConfig();
    res.json({
      configured: !!config?.isConfigured,
    });
  });

  // One-time initial master password bootstrap (locked permanently once configured)
  app.post(['/api/auth/setup-password', '/api/auth/setup-password/'], async (req, res) => {
    const existing = readAuthConfig();
    if (existing?.isConfigured) {
      res.status(403).json({
        error: 'Administrator password is already configured. Please sign in and use Change Password.',
      });
      return;
    }

    // Require verified Firebase admin identity for initial bootstrap once Firebase Auth is live
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({
        error: 'Please sign in with your verified administrator Google/Firebase account before setting a vault password.',
      });
      return;
    }
    if (isTotpEnabled(existing) && !verified.mfaVerified) {
      res.status(403).json({
        error: 'Two-factor authentication (TOTP) verification is required.',
        code: 'MFA_REQUIRED',
      });
      return;
    }

    const { password } = req.body || {};
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }

    try {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = await hashPassword(password, salt);

      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
        totp: existing?.totp,
      });

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
      clearAllSessions();
      activeSessions.set(token, {
        email: MASTER_ADMIN_EMAIL,
        createdAt: Date.now(),
        expiresAt,
        mfaVerified: verified.mfaVerified,
      });

      res.json({
        success: true,
        message: 'Administrator password configured securely.',
        token,
        user: { email: MASTER_ADMIN_EMAIL, role: 'admin' },
      });
    } catch (err) {
      console.error('Setup password failed:', err);
      res.status(500).json({ error: 'Failed to configure administrator password.' });
    }
  });

  // Administrator login with scrypt verification & rate limiting (never auto-initializes password)
  app.post(['/api/auth/login', '/api/auth/login/'], async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();

      // Check IP and account-level rate limit: 5 failed attempts locks for 15 minutes
      const lockRemainingMs = getAuthLockoutRemainingMs('login', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many failed login attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { email, password } = req.body || {};
      if (typeof password !== 'string' || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.isConfigured || !config.salt || !config.passwordHash) {
        res.status(403).json({
          error: 'Server vault password is not configured. Please sign in with Google or Firebase Auth.',
        });
        return;
      }

      const cleanEmail = (typeof email === 'string' ? email : '').toLowerCase().trim();
      const testHash = await hashPassword(password, config.salt);

      let passwordMatch = false;
      try {
        const a = Buffer.from(testHash, 'hex');
        const b = Buffer.from(config.passwordHash, 'hex');
        passwordMatch = a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        passwordMatch = false;
      }

      if (cleanEmail !== MASTER_ADMIN_EMAIL || !passwordMatch) {
        recordAuthFailure('login', clientIp, now);
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      // Reset IP and account rate limiters upon password success
      clearAuthFailures('login', clientIp);

      // ENFORCE TOTP 2FA: If Authenticator App 2FA is enabled, withhold session token until verified
      if (config.totp?.enabled && config.totp.secret) {
        const challengeToken = crypto.randomBytes(32).toString('hex');
        pendingMfaChallenges.set(challengeToken, {
          email: MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt: now + 5 * 60 * 1000, // 5 minute challenge window
          attempts: 0,
        });
        res.json({
          success: false,
          requiresTotp: true,
          challengeToken,
          email: MASTER_ADMIN_EMAIL,
          message: 'Password verified. Enter the 6-digit code from your Authenticator App.',
        });
        return;
      }

      // Create session token (only when TOTP is not enrolled yet)
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours
      activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt, mfaVerified: false });

      res.json({
        success: true,
        requiresTotp: false,
        token,
        user: {
          email: MASTER_ADMIN_EMAIL,
          displayName: 'Master Administrator',
          role: 'admin',
        },
      });
    } catch (err) {
      console.error('Login verification failed:', err);
      res.status(500).json({ error: 'Authentication failed due to a server error.' });
    }
  });

  // =========================================================================
  // TOTP AUTHENTICATOR APP 2FA ROUTES (RFC 6238)
  // =========================================================================

  // Public TOTP status (returns only enabled flag publicly; full details require admin auth)
  app.get(['/api/auth/totp/status', '/api/auth/totp/status/'], async (req, res) => {
    const config = readAuthConfig();
    const enabled = !!(config?.totp?.enabled && config?.totp?.secret);
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.json({ enabled, issuer: TOTP_ISSUER });
      return;
    }
    res.json({
      enabled,
      enrolledAt: config?.totp?.enrolledAt || null,
      remainingBackupCodes: config?.totp?.backupCodeHashes?.length || 0,
      issuer: TOTP_ISSUER,
      accountEmail: MASTER_ADMIN_EMAIL,
    });
  });

  // Step 2 of Server Login: Verify 6-digit Authenticator App code or Backup Code
  app.post(['/api/auth/verify-totp', '/api/auth/verify-totp/'], async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('totp-login', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { challengeToken, code } = req.body || {};
      if (!challengeToken || !code) {
        res.status(400).json({ error: 'Verification challenge and 6-digit authenticator code are required.' });
        return;
      }

      const challenge = pendingMfaChallenges.get(challengeToken);
      if (!challenge || challenge.expiresAt < now) {
        if (challenge) pendingMfaChallenges.delete(challengeToken);
        res.status(401).json({ error: 'Verification session expired. Please sign in with your password again.' });
        return;
      }

      if (challenge.attempts >= 5) {
        pendingMfaChallenges.delete(challengeToken);
        res.status(429).json({ error: 'Too many invalid authenticator attempts. Please sign in again.' });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: 'Authenticator 2FA is not currently enabled.' });
        return;
      }

      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        challenge.attempts += 1;
        pendingMfaChallenges.set(challengeToken, challenge);
        recordAuthFailure('totp-login', clientIp, now);
        res.status(401).json({
          error: check.replayed
            ? 'This 6-digit code was already used. Please wait for the next code in your Authenticator App.'
            : 'Invalid authenticator code. Please check your Authenticator App and try again.',
        });
        return;
      }

      clearAuthFailures('totp-login', clientIp);
      pendingMfaChallenges.delete(challengeToken);
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours
      activeSessions.set(token, { email: challenge.email, createdAt: now, expiresAt, mfaVerified: true });

      const latestConfig = readAuthConfig();
      res.json({
        success: true,
        token,
        usedBackupCode: !!check.usedBackupCode,
        remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0,
        user: {
          email: challenge.email,
          displayName: 'Master Administrator',
          role: 'admin',
        },
      });
    } catch (err) {
      console.error('TOTP verification failed:', err);
      res.status(500).json({ error: 'Authenticator verification failed due to a server error.' });
    }
  });

  // Direct TOTP Verification (accessible to authenticated Firebase/server admin identity prior to MFA completion)
  // Exchanges verified identity + TOTP/backup code for an MFA-verified Server Vault session token
  app.post(['/api/auth/verify-totp-direct', '/api/auth/verify-totp-direct/'], requireAdminIdentity, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('totp', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { code } = req.body || {};
      if (!code) {
        res.status(400).json({ error: 'Please enter the 6-digit code from your Authenticator App.' });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: 'Authenticator 2FA is not currently enabled.' });
        return;
      }

      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        recordAuthFailure('totp', clientIp, now);
        res.status(401).json({
          error: check.replayed
            ? 'This 6-digit code was already used. Please wait for the next 30-second code.'
            : 'Invalid 6-digit code or backup code. Please check your Authenticator App.',
        });
        return;
      }

      clearAuthFailures('totp', clientIp);

      const verifiedAdmin = (req as any).verifiedAdmin as {
        email: string;
        uid: string;
        mode: 'server' | 'firebase';
        token: string;
        mfaVerified: boolean;
      };

      let sessionToken: string;
      const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours
      if (verifiedAdmin?.mode === 'server' && activeSessions.has(verifiedAdmin.token)) {
        sessionToken = verifiedAdmin.token;
        const existingSession = activeSessions.get(sessionToken)!;
        activeSessions.set(sessionToken, {
          ...existingSession,
          expiresAt,
          mfaVerified: true,
        });
      } else {
        sessionToken = crypto.randomBytes(32).toString('hex');
        activeSessions.set(sessionToken, {
          email: verifiedAdmin?.email || MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt,
          mfaVerified: true,
        });
      }

      const latestConfig = readAuthConfig();
      res.json({
        success: true,
        verified: true,
        token: sessionToken,
        usedBackupCode: !!check.usedBackupCode,
        remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0,
      });
    } catch (err) {
      console.error('Direct TOTP verification failed:', err);
      res.status(500).json({ error: 'Authenticator verification failed due to a server error.' });
    }
  });

  // Begin TOTP Authenticator Enrollment: Requires authenticated admin session (+ currentCode if already enabled)
  app.post(['/api/auth/totp/setup', '/api/auth/totp/setup/'], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('totp-setup', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const accountEmail = MASTER_ADMIN_EMAIL;
      const existing = readAuthConfig();

      if (isTotpEnabled(existing)) {
        const { currentCode } = req.body || {};
        if (!currentCode || typeof currentCode !== 'string' || !currentCode.trim()) {
          res.status(403).json({
            error: 'Authenticator 2FA is already enabled. Provide your current 6-digit authenticator code or a backup code to rotate 2FA.',
          });
          return;
        }
        const check = await verifyTotpOrBackupCode(existing!, currentCode);
        if (!check.valid) {
          recordAuthFailure('totp-setup', clientIp, now);
          res.status(401).json({
            error: check.replayed
              ? 'This 6-digit code was already used. Please wait for the next 6-digit code.'
              : 'Invalid current authenticator code or backup code.',
          });
          return;
        }
        clearAuthFailures('totp-setup', clientIp);
      }

      const freshExisting = readAuthConfig();
      const pendingSecret = generateTotpSecret();

      const nextConfig: AdminAuthConfig = freshExisting
        ? {
            ...freshExisting,
            totp: {
              ...(freshExisting.totp || { enabled: false }),
              pendingSecret,
            },
          }
        : {
            adminEmail: MASTER_ADMIN_EMAIL,
            salt: '',
            passwordHash: '',
            isConfigured: false,
            updatedAt: new Date().toISOString(),
            totp: {
              enabled: false,
              pendingSecret,
            },
          };

      writeAuthConfig(nextConfig);

      const label = encodeURIComponent(`${TOTP_ISSUER}:${accountEmail}`);
      const issuerParam = encodeURIComponent(TOTP_ISSUER);
      const otpauthUri = `otpauth://totp/${label}?secret=${pendingSecret}&issuer=${issuerParam}&algorithm=SHA1&digits=6&period=${TOTP_STEP_SECONDS}`;

      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0F172A',
          light: '#FFFFFF',
        },
      });

      const formattedKey = pendingSecret.match(/.{1,4}/g)?.join(' ') || pendingSecret;

      res.json({
        success: true,
        qrCodeDataUrl,
        manualKey: pendingSecret,
        formattedKey,
        otpauthUri,
        issuer: TOTP_ISSUER,
        accountEmail,
      });
    } catch (err: any) {
      if (handleAuthConfigError(res, err)) return;
      console.error('TOTP setup generation failed:', err);
      res.status(500).json({ error: 'Failed to generate Authenticator QR code.' });
    }
  });

  // Complete TOTP Enrollment: Requires authenticated admin session & live 6-digit verification (+ currentCode if already enabled)
  app.post(['/api/auth/totp/enable', '/api/auth/totp/enable/'], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('totp-enable', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { code, currentCode } = req.body || {};
      const config = readAuthConfig();
      const alreadyEnabled = isTotpEnabled(config);

      if (alreadyEnabled && (!currentCode || typeof currentCode !== 'string' || !currentCode.trim())) {
        res.status(403).json({
          error: 'Authenticator 2FA is already enabled. Provide your current 6-digit authenticator code or a backup code to replace it.',
        });
        return;
      }

      if (!code) {
        res.status(400).json({ error: 'Please enter the 6-digit code displayed in your Authenticator App.' });
        return;
      }

      const pendingSecret = config?.totp?.pendingSecret;
      if (!config || !pendingSecret) {
        res.status(400).json({ error: 'No pending Authenticator setup found. Please generate a new QR code first.' });
        return;
      }

      const check = verifyTotpToken(pendingSecret, String(code));
      if (!check.valid) {
        recordAuthFailure('totp-enable', clientIp, now);
        res.status(400).json({
          error: 'Code did not match. Verify that your phone time is synced automatically and try the latest 6-digit code.',
        });
        return;
      }

      if (alreadyEnabled) {
        const currentCheck = await verifyTotpOrBackupCode(config, String(currentCode));
        if (!currentCheck.valid) {
          recordAuthFailure('totp-enable', clientIp, now);
          res.status(401).json({
            error: currentCheck.replayed
              ? 'This current 6-digit code was already used. Please wait for the next 6-digit code or use a backup code.'
              : 'Invalid current authenticator code or backup code.',
          });
          return;
        }
      }

      clearAuthFailures('totp-enable', clientIp);

      const freshConfig = readAuthConfig() || config;
      const { plainCodes, hashes } = await generateBackupCodes(8);
      const enrolledAt = new Date().toISOString();

      freshConfig.totp = {
        enabled: true,
        secret: pendingSecret,
        backupCodeHashes: hashes,
        enrolledAt,
        lastUsedCounter: check.counter,
      };
      writeAuthConfig(freshConfig);

      const verifiedAdmin = (req as any).verifiedAdmin as {
        email: string;
        uid: string;
        mode: 'server' | 'firebase';
        token: string;
        mfaVerified: boolean;
      };

      let sessionToken: string;
      const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours
      if (verifiedAdmin?.mode === 'server' && activeSessions.has(verifiedAdmin.token)) {
        sessionToken = verifiedAdmin.token;
        const existingSession = activeSessions.get(sessionToken)!;
        activeSessions.set(sessionToken, {
          ...existingSession,
          expiresAt,
          mfaVerified: true,
        });
      } else {
        sessionToken = crypto.randomBytes(32).toString('hex');
        activeSessions.set(sessionToken, {
          email: verifiedAdmin?.email || MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt,
          mfaVerified: true,
        });
      }

      clearAllSessions(sessionToken);

      res.json({
        success: true,
        enabled: true,
        token: sessionToken,
        enrolledAt,
        backupCodes: plainCodes,
        remainingBackupCodes: hashes.length,
      });
    } catch (err) {
      console.error('TOTP enable failed:', err);
      res.status(500).json({ error: 'Failed to enable Authenticator App 2FA.' });
    }
  });

  // Disable TOTP 2FA: Requires authenticated admin session + valid current 6-digit TOTP or Backup Code
  app.post(['/api/auth/totp/disable', '/api/auth/totp/disable/'], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('totp-disable', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { code } = req.body || {};
      if (!code) {
        res.status(400).json({ error: 'Enter a valid 6-digit Authenticator code or Backup Code to disable 2FA.' });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: 'Authenticator 2FA is already disabled.' });
        return;
      }

      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        recordAuthFailure('totp-disable', clientIp, now);
        res.status(401).json({
          error: check.replayed
            ? 'Code already used. Please wait for the next 6-digit code.'
            : 'Invalid code. You must enter a valid Authenticator code or backup code to disable 2FA.',
        });
        return;
      }
      clearAuthFailures('totp-disable', clientIp);

      const freshConfig = readAuthConfig()!;
      freshConfig.totp = { enabled: false };
      writeAuthConfig(freshConfig);
      clearAllSessions();

      res.json({
        success: true,
        enabled: false,
        message: 'Authenticator App 2FA has been disabled.',
      });
    } catch (err) {
      console.error('TOTP disable failed:', err);
      res.status(500).json({ error: 'Failed to disable Authenticator App 2FA.' });
    }
  });

  // Verify active session and mint a fresh Firebase Custom Token for client re-authentication
  app.get(['/api/auth/session', '/api/auth/session/'], async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ authenticated: false });
      return;
    }

    const token = authHeader.substring(7);
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now() || session.email.toLowerCase().trim() !== MASTER_ADMIN_EMAIL) {
      if (session) activeSessions.delete(token);
      res.status(401).json({ authenticated: false });
      return;
    }

    const firebaseCustomToken = await mintAdminFirebaseCustomToken(session.email);

    res.json({
      authenticated: true,
      firebaseCustomToken,
      user: {
        uid: MASTER_ADMIN_UID,
        email: session.email,
        displayName: 'Master Administrator',
        role: 'admin',
      },
    });
  });

  // Change administrator password (requires authenticated admin session + rate limiting + revokes old sessions)
  app.post(['/api/auth/change-password', '/api/auth/change-password/'], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs('chpw', clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 60000);
        res.status(429).json({ error: `Too many password attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { currentPassword, newPassword } = req.body || {};
      if (
        typeof currentPassword !== 'string' ||
        typeof newPassword !== 'string' ||
        !currentPassword ||
        newPassword.length < MIN_PASSWORD_LENGTH
      ) {
        res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.isConfigured) {
        res.status(400).json({ error: 'No administrator password has been configured yet.' });
        return;
      }

      const testHash = await hashPassword(currentPassword, config.salt);
      let match = false;
      try {
        const a = Buffer.from(testHash, 'hex');
        const b = Buffer.from(config.passwordHash, 'hex');
        match = a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        match = false;
      }

      if (!match) {
        recordAuthFailure('chpw', clientIp, now);
        res.status(401).json({ error: 'Current password does not match.' });
        return;
      }

      clearAuthFailures('chpw', clientIp);
      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = await hashPassword(newPassword, newSalt);

      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt: newSalt,
        passwordHash: newHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
        totp: config.totp,
      });

      clearAllSessions();

      res.json({ success: true, message: 'Password updated permanently. Please sign in again on other devices.' });
    } catch (err) {
      console.error('Change password failed:', err);
      res.status(500).json({ error: 'Failed to update password due to a server error.' });
    }
  });

  // Logout session
  app.post(['/api/auth/logout', '/api/auth/logout/'], (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      activeSessions.delete(token);
    }
    res.json({ success: true });
  });

  // =========================================================================
  // STANDALONE TASK MANAGER API & SCHEDULED REMINDER ENGINE
  // =========================================================================
  registerTaskManagerRoutes(app, {
    dataDir,
    activeSessions: sessions,
    firebaseApiKey: firebaseWebApiKey,
    adminEmail: MASTER_ADMIN_EMAIL,
    isTotpEnforced: () => isTotpEnabled(readAuthConfig()),
  });

  // Minimal chat route status check
  app.get(['/api/chat', '/api/chat/'], requireAdminAuth, (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: !!process.env.GEMINI_API_KEY,
    });
  });

  // Initialize Gemini client with User-Agent header for aistudio-build telemetry
  const geminiApiKey = options.geminiApiKey !== undefined ? options.geminiApiKey : (process.env.GEMINI_API_KEY || '');
  const ai =
    options.geminiClient !== undefined
      ? options.geminiClient
      : geminiApiKey
        ? new GoogleGenAI({
            apiKey: geminiApiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          })
        : null;

  // Chat endpoint proxying Gemini (strictly authenticated & rate limited)
  app.post(['/api/chat', '/api/chat/'], requireAdminAuth, async (req, res) => {
    try {
      const verified = (req as any).verifiedAdmin as { email: string };
      const rateKey = `chat:${verified?.email || req.ip || 'unknown'}`;
      if (!checkSlidingRateLimit(chatRateLimits, rateKey, 30, 60 * 1000)) {
        res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before sending more messages.' });
        return;
      }

      const { messages, crmContext } = req.body || {};

      if (!messages || !Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
        res.status(400).json({ error: 'A valid messages array (1-40 messages) is required.' });
        return;
      }

      if (crmContext && JSON.stringify(crmContext).length > 120_000) {
        res.status(413).json({ error: 'CRM context payload exceeds allowed size.' });
        return;
      }

      if (!ai || !geminiApiKey) {
        res.status(503).json({
          error: 'Assistant service is currently unavailable.',
        });
        return;
      }

      const systemInstruction = BASE_CHAT_SYSTEM_INSTRUCTION;
      const { contents } = validation;

      const callWithTimeout = (promise: Promise<any>, ms: number) => {
        return Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error('Model response timeout')), ms)),
        ]);
      };

      // Attempt with gemini-3.8-flash (with 5s window before fallback to fast gemini-3.1-flash-lite)
      let response;
      try {
        response = await callWithTimeout(
          ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          }),
          5000
        );
      } catch (primaryErr: any) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });
        } catch (secondaryErr: any) {
          console.warn('Secondary model busy, using gemini-flash-latest:', secondaryErr?.message || secondaryErr);
          response = await ai.models.generateContent({
            model: 'gemini-flash-latest',
            contents,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });
        }
      }

      const reply = response.text || "I'm sorry, I couldn't generate a response. Please try again.";
      res.json({ reply });
    } catch (err: any) {
      console.error('Error generating chat response:', err?.message || err);
      res.status(500).json({
        error: 'Unable to generate a response right now. Please try again shortly.',
      });
    }
  });

  // Authenticated private signature asset (never served via public static directory)
  app.get(['/api/assets/signature', '/api/assets/signature/'], requireAdminAuth, (_req, res) => {
    if (!fs.existsSync(SIGNATURE_ASSET_PATH)) {
      res.status(404).json({ error: 'Authorized signature asset not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Pragma', 'no-cache');
    res.type('image/png');
    res.sendFile(SIGNATURE_ASSET_PATH);
  });

  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.resolve(distPath, 'index.html'));
  const isProduction = process.env.NODE_ENV === 'production';

  const BLOCKED_STATIC_PATH_PATTERNS = [
    /^\/assets\/aistudio(\/|$)/i,
    /^\/server-assets(\/|$)/i,
    /\.(?:tsx?|map)$/i,
  ];

  // In production (when dist exists and NODE_ENV is production), serve dist static files; in development, mount Vite middleware
  if (isProduction && hasDist) {
    app.use((req, res, next) => {
      if (BLOCKED_STATIC_PATH_PATTERNS.some((pattern) => pattern.test(req.path))) {
        res.status(404).end();
        return;
      }
      next();
    });
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      // Do not rewrite unmatched /api routes to HTML
      if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: `API route ${req.method} ${req.path} not found.` });
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`WebTechnoz CRM server running at http://${HOST}:${PORT} [Env: ${process.env.NODE_ENV || 'development'}]`);
  });

  server.on('error', (err: any) => {
    console.error('Server listen error:', err);
  });
}

const isDirectExecution =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
