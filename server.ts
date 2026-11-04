import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

import crypto from 'crypto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =========================================================================
// PERMANENT ADMINISTRATOR AUTHENTICATION STORAGE (PHASE 6)
// Independent of Firebase, persists across restarts, rebuilds and redeployments
// =========================================================================
const MASTER_ADMIN_EMAIL = 'yashpatidar967@gmail.com';
const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface AdminAuthConfig {
  adminEmail: string;
  salt: string;
  passwordHash: string;
  isConfigured: boolean;
  updatedAt: string;
}

function readAuthConfig(): AdminAuthConfig | null {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Error reading admin-auth.json:', err);
  }
  return null;
}

function writeAuthConfig(config: AdminAuthConfig): void {
  fs.writeFileSync(AUTH_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

// In-memory rate limiting and active session store
const failedLoginAttempts = new Map<string, { count: number; lockUntil: number }>();
const activeSessions = new Map<string, { email: string; createdAt: number; expiresAt: number }>();

async function startServer() {
  const app = express();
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

  // CORS middleware to support live production domains, custom domains, and localhost
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  // Diagnostic API healthcheck endpoint
  app.get(['/api/health', '/api/health/'], (_req, res) => {
    res.json({
      status: 'ok',
      service: 'WebTechnoz CRM Gemini & Auth Server',
      geminiConfigured: !!process.env.GEMINI_API_KEY,
      authConfigured: !!readAuthConfig()?.isConfigured,
      environment: process.env.NODE_ENV || 'development',
      port: PORT,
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
      adminEmail: MASTER_ADMIN_EMAIL,
    });
  });

  // Setup initial master password (one-time or recovery)
  app.post(['/api/auth/setup-password', '/api/auth/setup-password/'], (req, res) => {
    const { email, password } = req.body;
    if (!password || password.length < 8) {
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
    });

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
    activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: Date.now(), expiresAt });

    res.json({
      success: true,
      message: 'Permanent administrator password established securely.',
      token,
      user: { email: MASTER_ADMIN_EMAIL, role: 'admin' },
    });
  });

  // Administrator login with scrypt verification & rate limiting
  app.post(['/api/auth/login', '/api/auth/login/'], (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    // Check rate limit: 5 failed attempts locks for 15 minutes
    const rate = failedLoginAttempts.get(clientIp);
    if (rate && rate.lockUntil > now) {
      const waitMins = Math.ceil((rate.lockUntil - now) / 60000);
      res.status(429).json({ error: `Too many failed login attempts. Please wait ${waitMins} minute(s).` });
      return;
    }

    const { email, password } = req.body;
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const cleanEmail = (email || '').toLowerCase().trim();
    if (cleanEmail !== MASTER_ADMIN_EMAIL) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const config = readAuthConfig();
    if (!config || !config.isConfigured) {
      // Auto-initialize first password securely
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, salt);
      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: new Date().toISOString(),
      });
    }

    const currentConfig = readAuthConfig()!;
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

    // Reset rate limiter upon success
    failedLoginAttempts.delete(clientIp);

    // Create session token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7 days
    activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt });

    res.json({
      success: true,
      token,
      user: {
        email: MASTER_ADMIN_EMAIL,
        displayName: 'Master Administrator',
        role: 'admin',
      },
    });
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

  // Change administrator password
  app.post(['/api/auth/change-password', '/api/auth/change-password/'], (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const config = readAuthConfig();
    if (!config || !config.isConfigured) {
      res.status(400).json({ error: 'No administrator password has been configured yet.' });
      return;
    }

    const testHash = hashPassword(currentPassword, config.salt);
    let match = false;
    try {
      match = crypto.timingSafeEqual(Buffer.from(testHash, 'hex'), Buffer.from(config.passwordHash, 'hex'));
    } catch {
      match = false;
    }

    if (!match) {
      res.status(401).json({ error: 'Current password does not match.' });
      return;
    }

    const newSalt = crypto.randomBytes(16).toString('hex');
    const newHash = hashPassword(newPassword, newSalt);

    writeAuthConfig({
      adminEmail: MASTER_ADMIN_EMAIL,
      salt: newSalt,
      passwordHash: newHash,
      isConfigured: true,
      updatedAt: new Date().toISOString(),
    });

    res.json({ success: true, message: 'Password updated permanently.' });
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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
