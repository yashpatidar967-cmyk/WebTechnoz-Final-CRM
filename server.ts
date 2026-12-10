import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

import crypto from 'crypto';
import QRCode from 'qrcode';
import { registerTaskManagerRoutes } from './serverTaskManager';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =========================================================================
// PERMANENT ADMINISTRATOR AUTHENTICATION STORAGE (PHASE 6)
// Independent of Firebase, persists across restarts, rebuilds and redeployments
// =========================================================================
const MASTER_ADMIN_EMAIL = 'yashpatidar967@gmail.com';
const DEFAULT_DATA_DIR = path.resolve(__dirname, '.data');

export class AuthConfigCorruptedError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'AuthConfigCorruptedError';
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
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

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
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

function hashBackupCode(code: string): string {
  const normalized = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto.createHash('sha256').update(`wt_backup:${normalized}`).digest('hex');
}

function generateBackupCodes(count = 8): { plainCodes: string[]; hashes: string[] } {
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
    plainCodes.push(formatted);
    hashes.push(hashBackupCode(formatted));
  }
  return { plainCodes, hashes };
}

function verifyTotpOrBackupCode(
  config: AdminAuthConfig,
  rawCode: string,
  writeAuthConfig: (nextConfig: AdminAuthConfig) => void
): { valid: boolean; usedBackupCode?: boolean; replayed?: boolean } {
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
    const candidateHash = hashBackupCode(trimmed);
    const matchIndex = hashes.findIndex((h) => {
      try {
        return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(candidateHash, 'hex'));
      } catch {
        return false;
      }
    });
    if (matchIndex !== -1) {
      config.totp.backupCodeHashes = hashes.filter((_, idx) => idx !== matchIndex);
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: true };
    }
  }

  return { valid: false };
}

function resolveDefaultFirebaseWebApiKey(): string {
  let firebaseWebApiKey = process.env.FIREBASE_WEB_API_KEY || '';
  if (!firebaseWebApiKey) {
    try {
      const fbConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
      if (fs.existsSync(fbConfigPath)) {
        const parsedFb = JSON.parse(fs.readFileSync(fbConfigPath, 'utf-8'));
        firebaseWebApiKey = parsedFb?.apiKey || '';
      }
    } catch {
      // ignore
    }
  }
  return firebaseWebApiKey;
}

export function createServerApp(options: CreateServerAppOptions = {}) {
  const app = express();
  const dataDir = options.dataDir ? path.resolve(options.dataDir) : DEFAULT_DATA_DIR;
  const { readAuthConfig, writeAuthConfig } = createAuthConfigStore(dataDir);
  const firebaseWebApiKey =
    options.firebaseWebApiKey !== undefined ? options.firebaseWebApiKey : resolveDefaultFirebaseWebApiKey();

  // In-memory rate limiting, pending MFA challenges, active session store, and Firebase token cache
  const failedLoginAttempts = new Map<string, { count: number; lockUntil: number }>();
  const pendingMfaChallenges = new Map<string, { email: string; createdAt: number; expiresAt: number; attempts: number }>();
  const activeSessions = new Map<string, { email: string; createdAt: number; expiresAt: number }>();
  const firebaseAdminTokenCache = new Map<string, { email: string; uid: string; expiresAt: number }>();

  const verifyFirebaseToken: FirebaseIdTokenVerifier =
    options.verifyFirebaseIdToken ||
    (async (token: string) => {
      if (!firebaseWebApiKey || token.split('.').length !== 3) {
        return null;
      }
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const cached = firebaseAdminTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        return { email: cached.email, uid: cached.uid, emailVerified: true };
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

  // CORS middleware to support live production domains, custom domains, and localhost
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/tasks')) {
      const origin = req.headers.origin;
      if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Admin-Setup-Token');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  // Diagnostic API healthcheck endpoint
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
      status: authConfigError ? 'degraded' : 'ok',
      service: 'WebTechnoz CRM Gemini & Auth Server',
      geminiConfigured: !!process.env.GEMINI_API_KEY,
      authConfigured,
      authConfigError,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    });
  });

  // =========================================================================
  // AUTHENTICATION API ROUTES (PHASE 6)
  // =========================================================================
  app.get(['/api/auth/status', '/api/auth/status/'], (_req, res, next) => {
    try {
      const config = readAuthConfig();
      res.json({
        configured: !!config?.isConfigured,
        adminEmail: MASTER_ADMIN_EMAIL,
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Setup initial master password (one-time only; requires admin session or ADMIN_SETUP_TOKEN)
  app.post(['/api/auth/setup-password', '/api/auth/setup-password/'], async (req, res, next) => {
    try {
      const existing = readAuthConfig();
      if (existing?.isConfigured) {
        res.status(403).json({
          error: 'Administrator password is already configured. Use /api/auth/change-password to update it.',
        });
        return;
      }

      // Authorize first-time setup via authenticated admin session OR explicit ADMIN_SETUP_TOKEN
      const { identity, forbidden } = await resolveAdminSession(req);
      const expectedSetupToken = (
        options.adminSetupToken !== undefined ? options.adminSetupToken : (process.env.ADMIN_SETUP_TOKEN || '')
      ).trim();
      const headerSetupToken = typeof req.headers['x-admin-setup-token'] === 'string'
        ? req.headers['x-admin-setup-token'].trim()
        : '';
      const bodySetupToken = typeof req.body?.setupToken === 'string' ? req.body.setupToken.trim() : '';
      const providedSetupToken = headerSetupToken || bodySetupToken;
      const hasValidSetupToken =
        expectedSetupToken.length > 0 &&
        providedSetupToken.length > 0 &&
        constantTimeEquals(providedSetupToken, expectedSetupToken);

      if (!identity && !hasValidSetupToken) {
        if (forbidden || providedSetupToken.length > 0) {
          res.status(403).json({
            error: 'Invalid setup credentials. An authenticated master administrator or valid ADMIN_SETUP_TOKEN is required.',
          });
          return;
        }
        res.status(401).json({
          error: 'Initial password setup requires an authenticated master administrator session or ADMIN_SETUP_TOKEN.',
        });
        return;
      }

      const { email, password } = req.body || {};
      if (!password || typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      const cleanEmail = (email || MASTER_ADMIN_EMAIL).toLowerCase().trim();
      if (cleanEmail !== MASTER_ADMIN_EMAIL) {
        res.status(403).json({ error: `Access denied. Administrator email is locked to ${MASTER_ADMIN_EMAIL}.` });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, salt);

      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
        totp: existing?.totp,
      });

      const now = Date.now();
      // ENFORCE TOTP 2FA: If Authenticator App 2FA is already enabled, withhold session token until verified
      if (existing?.totp?.enabled && existing.totp.secret) {
        const challengeToken = crypto.randomBytes(32).toString('hex');
        pendingMfaChallenges.set(challengeToken, {
          email: MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt: now + 5 * 60 * 1000,
          attempts: 0,
        });
        res.json({
          success: true,
          requiresTotp: true,
          challengeToken,
          email: MASTER_ADMIN_EMAIL,
          message: 'Permanent administrator password established. Complete Authenticator App verification to start a session.',
        });
        return;
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7 days
      activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt });

      res.json({
        success: true,
        requiresTotp: false,
        message: 'Permanent administrator password established securely.',
        token,
        user: { email: MASTER_ADMIN_EMAIL, role: 'admin' },
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Administrator login with scrypt verification & rate limiting
  app.post(['/api/auth/login', '/api/auth/login/'], (req, res, next) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();

      // Check rate limit: 5 failed attempts locks for 15 minutes
      const rate = failedLoginAttempts.get(clientIp);
      if (rate && rate.lockUntil > now) {
        const waitMins = Math.ceil((rate.lockUntil - now) / 60000);
        res.status(429).json({ error: `Too many failed login attempts. Please wait ${waitMins} minute(s).` });
        return;
      }

      const { email, password } = req.body || {};
      if (!password) {
        res.status(400).json({ error: 'Password is required.' });
        return;
      }

      const cleanEmail = (email || '').toLowerCase().trim();
      if (cleanEmail !== MASTER_ADMIN_EMAIL) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      const currentConfig = readAuthConfig();
      if (!currentConfig || !currentConfig.isConfigured || !currentConfig.salt || !currentConfig.passwordHash) {
        res.status(403).json({
          error: 'Administrator password is not configured yet. Complete initial setup before signing in.',
        });
        return;
      }

      const testHash = hashPassword(password, currentConfig.salt);

      let match = false;
      try {
        const a = Buffer.from(testHash, 'hex');
        const b = Buffer.from(currentConfig.passwordHash, 'hex');
        match = a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        match = false;
      }

      if (!match) {
        const currentAttempts = (rate?.count || 0) + 1;
        const lockUntil = currentAttempts >= 5 ? now + 15 * 60 * 1000 : 0;
        failedLoginAttempts.set(clientIp, { count: currentAttempts, lockUntil });
        res.status(401).json({ error: 'Incorrect administrator password.' });
        return;
      }

      // Reset rate limiter upon password success
      failedLoginAttempts.delete(clientIp);

      // ENFORCE TOTP 2FA: If Authenticator App 2FA is enabled, withhold session token until verified
      if (currentConfig.totp?.enabled && currentConfig.totp.secret) {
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
      const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7 days
      activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt });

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
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // =========================================================================
  // TOTP AUTHENTICATOR APP 2FA ROUTES (RFC 6238)
  // =========================================================================

  // Public TOTP status (never exposes secrets)
  app.get(['/api/auth/totp/status', '/api/auth/totp/status/'], (_req, res, next) => {
    try {
      const config = readAuthConfig();
      res.json({
        enabled: !!(config?.totp?.enabled && config?.totp?.secret),
        enrolledAt: config?.totp?.enrolledAt || null,
        remainingBackupCodes: config?.totp?.backupCodeHashes?.length || 0,
        issuer: TOTP_ISSUER,
        accountEmail: MASTER_ADMIN_EMAIL,
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Step 2 of Server Login: Verify 6-digit Authenticator App code or Backup Code
  app.post(['/api/auth/verify-totp', '/api/auth/verify-totp/'], (req, res, next) => {
    try {
      const { challengeToken, code } = req.body || {};
      if (!challengeToken || !code) {
        res.status(400).json({ error: 'Verification challenge and 6-digit authenticator code are required.' });
        return;
      }

      const challenge = pendingMfaChallenges.get(challengeToken);
      const now = Date.now();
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

      const check = verifyTotpOrBackupCode(config, String(code), writeAuthConfig);
      if (!check.valid) {
        challenge.attempts += 1;
        pendingMfaChallenges.set(challengeToken, challenge);
        res.status(401).json({
          error: check.replayed
            ? 'This 6-digit code was already used. Please wait for the next code in your Authenticator App.'
            : 'Invalid authenticator code. Please check your Authenticator App and try again.',
        });
        return;
      }

      pendingMfaChallenges.delete(challengeToken);
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
      activeSessions.set(token, { email: challenge.email, createdAt: now, expiresAt });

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
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Direct TOTP Verification (for Firebase/Google Sign-In 2FA gate & Settings live code test)
  app.post(['/api/auth/verify-totp-direct', '/api/auth/verify-totp-direct/'], (req, res, next) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const rate = failedLoginAttempts.get(`totp:${clientIp}`);
      if (rate && rate.lockUntil > now) {
        const waitMins = Math.ceil((rate.lockUntil - now) / 60000);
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

      const check = verifyTotpOrBackupCode(config, String(code), writeAuthConfig);
      if (!check.valid) {
        const nextCount = (rate?.count || 0) + 1;
        failedLoginAttempts.set(`totp:${clientIp}`, {
          count: nextCount,
          lockUntil: nextCount >= 5 ? now + 15 * 60 * 1000 : 0,
        });
        res.status(401).json({
          error: check.replayed
            ? 'This 6-digit code was already used. Please wait for the next 30-second code.'
            : 'Invalid 6-digit code or backup code. Please check your Authenticator App.',
        });
        return;
      }

      failedLoginAttempts.delete(`totp:${clientIp}`);
      const latestConfig = readAuthConfig();
      res.json({
        success: true,
        verified: true,
        usedBackupCode: !!check.usedBackupCode,
        remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0,
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Begin TOTP Authenticator Enrollment: Generates 160-bit secret + local PNG QR Code Data URL
  app.post(['/api/auth/totp/setup', '/api/auth/totp/setup/'], requireAdminSession, async (req, res) => {
    try {
      const accountEmail = (req.body?.email || MASTER_ADMIN_EMAIL).toLowerCase().trim();
      const pendingSecret = generateTotpSecret();
      const existing = readAuthConfig();

      const nextConfig: AdminAuthConfig = existing
        ? {
            ...existing,
            totp: {
              ...(existing.totp || { enabled: false }),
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

  // Complete TOTP Enrollment: Verifies first live 6-digit code & issues 8 one-time Backup Codes
  app.post(['/api/auth/totp/enable', '/api/auth/totp/enable/'], requireAdminSession, (req, res, next) => {
    try {
      const { code } = req.body || {};
      if (!code) {
        res.status(400).json({ error: 'Please enter the 6-digit code displayed in your Authenticator App.' });
        return;
      }

      const config = readAuthConfig();
      const pendingSecret = config?.totp?.pendingSecret;
      if (!config || !pendingSecret) {
        res.status(400).json({ error: 'No pending Authenticator setup found. Please generate a new QR code first.' });
        return;
      }

      const check = verifyTotpToken(pendingSecret, String(code));
      if (!check.valid) {
        res.status(400).json({
          error: 'Code did not match. Verify that your phone time is synced automatically and try the latest 6-digit code.',
        });
        return;
      }

      const { plainCodes, hashes } = generateBackupCodes(8);
      const enrolledAt = new Date().toISOString();

      config.totp = {
        enabled: true,
        secret: pendingSecret,
        backupCodeHashes: hashes,
        enrolledAt,
        lastUsedCounter: check.counter,
      };
      writeAuthConfig(config);

      res.json({
        success: true,
        enabled: true,
        enrolledAt,
        backupCodes: plainCodes,
        remainingBackupCodes: hashes.length,
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Disable TOTP 2FA: Strictly requires an admin session + valid current 6-digit TOTP code or Backup Code
  app.post(['/api/auth/totp/disable', '/api/auth/totp/disable/'], requireAdminSession, (req, res, next) => {
    try {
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

      const check = verifyTotpOrBackupCode(config, String(code), writeAuthConfig);
      if (!check.valid) {
        res.status(401).json({
          error: check.replayed
            ? 'Code already used. Please wait for the next 6-digit code.'
            : 'Invalid code. You must enter a valid Authenticator code or backup code to disable 2FA.',
        });
        return;
      }

      const freshConfig = readAuthConfig()!;
      freshConfig.totp = { enabled: false };
      writeAuthConfig(freshConfig);

      res.json({
        success: true,
        enabled: false,
        message: 'Authenticator App 2FA has been disabled.',
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
    }
  });

  // Verify active session
  app.get(['/api/auth/session', '/api/auth/session/'], (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ authenticated: false });
      return;
    }

    const token = authHeader.substring(7);
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) activeSessions.delete(token);
      res.status(401).json({ authenticated: false });
      return;
    }

    res.json({
      authenticated: true,
      user: {
        email: session.email,
        displayName: 'Master Administrator',
        role: 'admin',
      },
    });
  });

  // Change administrator password (requires admin session, rate-limited, revokes all prior sessions)
  app.post(['/api/auth/change-password', '/api/auth/change-password/'], requireAdminSession, (req, res, next) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const rateKey = `change-password:${clientIp}`;
      const now = Date.now();

      const rate = failedLoginAttempts.get(rateKey);
      if (rate && rate.lockUntil > now) {
        const waitMins = Math.ceil((rate.lockUntil - now) / 60000);
        res.status(429).json({
          error: `Too many failed password verification attempts. Please wait ${waitMins} minute(s).`,
        });
        return;
      }

      const { currentPassword, newPassword } = req.body || {};
      if (!currentPassword || !newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }

      const config = readAuthConfig();
      if (!config || !config.isConfigured) {
        res.status(400).json({ error: 'No administrator password has been configured yet.' });
        return;
      }

      const testHash = hashPassword(String(currentPassword), config.salt);
      let match = false;
      try {
        const a = Buffer.from(testHash, 'hex');
        const b = Buffer.from(config.passwordHash, 'hex');
        match = a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        match = false;
      }

      if (!match) {
        const currentAttempts = (rate?.count || 0) + 1;
        const lockUntil = currentAttempts >= 5 ? now + 15 * 60 * 1000 : 0;
        failedLoginAttempts.set(rateKey, { count: currentAttempts, lockUntil });
        res.status(401).json({ error: 'Current password does not match.' });
        return;
      }

      failedLoginAttempts.delete(rateKey);

      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = hashPassword(newPassword, newSalt);

      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt: newSalt,
        passwordHash: newHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
        totp: config.totp,
      });

      // Revoke all existing sessions and issue a fresh rotated session token for the current caller
      activeSessions.clear();
      const newToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
      activeSessions.set(newToken, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt });

      res.json({
        success: true,
        message: 'Password updated permanently.',
        token: newToken,
      });
    } catch (err) {
      if (!handleAuthConfigError(res, err)) next(err);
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
    activeSessions,
    firebaseApiKey: firebaseWebApiKey,
  });

  // Diagnostic GET for chat endpoint
  app.get(['/api/chat', '/api/chat/'], (_req, res) => {
    res.json({
      status: 'ok',
      message: 'WebTechnoz Gemini Chat API is running. Submit POST requests to communicate with the assistant.',
      geminiConfigured: !!process.env.GEMINI_API_KEY,
    });
  });


  // Initialize Gemini client with User-Agent header for aistudio-build telemetry
  const geminiApiKey = process.env.GEMINI_API_KEY || '';
  const ai = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

  // Chat endpoint proxying Gemini 3.8 Flash (with 3.1 Flash Lite fallback)
  app.post(['/api/chat', '/api/chat/'], async (req, res) => {
    try {
      const { messages, crmContext } = req.body;

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      if (!ai || !geminiApiKey) {
        res.status(500).json({
          error: 'Gemini API key is not configured in the server environment.',
        });
        return;
      }

      // Detailed system instruction tailored to WebTechnoz CRM
      let systemInstruction = `You are the intelligent AI CRM Assistant for "WebTechnoz" (founded by Yash Patidar).
WebTechnoz is a premier digital agency specializing in Web Development, High-Performance Cloud Hosting (AWS, DigitalOcean, Hostinger), Domain Registration & DNS Management, SEO & Digital Marketing, UI/UX Design, and Annual Maintenance Contracts (AMC).
Invoicing & Billing: WebTechnoz operates under Section 2(47) of CGST Act (tax-exempt turnover threshold), issuing clean, compliant tax-free invoices with INR (₹) or USD ($) currency. Payments are accepted via UPI, IMPS/NEFT Bank Transfer, and Cheque.

Your capabilities:
1. Answer questions regarding CRM data: clients, renewal schedules, overdue services, invoices, payments, and prospect pipeline.
2. Draft professional, polite client communications: renewal reminders, WhatsApp messages, invoice follow-ups, proposal intros, and onboarding emails.
3. Provide strategic agency advice: client retention, recurring revenue expansion (hosting/AMC upselling), proposal pricing, and client onboarding best practices.
4. Help users navigate the CRM features (e.g., Invoices, Reminders calendar, Prospects Kanban, Profit & Loss).

Formatting instructions:
- Be concise, professional, friendly, and actionable.
- Format currency amounts with ₹ (Indian Rupee) or appropriate symbols.
- Use clean Markdown with clear headings and bullet points.
- If drafting a WhatsApp or email message, provide ready-to-copy text with placeholders if needed.`;

      if (crmContext) {
        systemInstruction += `\n\n### Current Live CRM Context & Snapshot:\n${JSON.stringify(crmContext, null, 2)}`;
      }

      // Convert messages to @google/genai format
      const contents = messages.map((m: { role: 'user' | 'model' | 'assistant'; text: string }) => ({
        role: m.role === 'assistant' ? 'model' : m.role,
        parts: [{ text: m.text }],
      }));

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
      console.error('Error generating chat response:', err);
      res.status(500).json({
        error: err.message || 'An error occurred while generating response.',
      });
    }
  });

  // Fail-closed error handler for corrupted auth configuration
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof AuthConfigCorruptedError) {
      res.status(503).json({
        error: 'Authentication configuration is corrupted or unreadable. Manual recovery is required.',
      });
      return;
    }
    next(err);
  });

  return { app, activeSessions, failedLoginAttempts, pendingMfaChallenges };
}

async function startServer() {
  const { app } = createServerApp();

  // Parse CLI args (e.g. --port 3000 --host 0.0.0.0) or environment variables (Hostinger/PaaS)
  const portArgIndex = process.argv.indexOf('--port');
  const portFromArg = portArgIndex !== -1 && process.argv[portArgIndex + 1]
    ? parseInt(process.argv[portArgIndex + 1], 10)
    : null;

  const hostArgIndex = process.argv.indexOf('--host');
  const HOST = hostArgIndex !== -1 && process.argv[hostArgIndex + 1]
    ? process.argv[hostArgIndex + 1]
    : (process.env.HOST || '0.0.0.0');

  // Support CLI arguments (--port 3000), falling back to process.env.PORT (excluding container 8080 port) or 3000
  const PORT = portFromArg || (process.env.PORT && process.env.PORT !== '8080' ? parseInt(process.env.PORT, 10) : 3000);

  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.resolve(distPath, 'index.html'));
  const isProduction = process.env.NODE_ENV === 'production';

  // In production (when dist exists and NODE_ENV is production), serve dist static files; in development, mount Vite middleware
  if (isProduction && hasDist) {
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

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
