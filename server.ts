import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface StoredAdminCredential {
  username: string;
  salt: string;
  hash: string;
}

// In-memory claimed admin credential hash (used only when ADMIN_PASSWORD env var is unset)
let claimedAdmin: StoredAdminCredential | null = null;

// Revoked token IDs (jti)
const revokedTokens = new Set<string>();

// Simple per-IP brute-force throttle for login/setup
const attemptTracker = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = attemptTracker.get(ip);
  if (!entry || now > entry.resetAt) {
    attemptTracker.set(ip, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function createSignedToken(username: string): string {
  const payload = {
    sub: username,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyBearerToken(authHeader?: string): { valid: boolean; username?: string; jti?: string } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };

  const [encodedPayload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!safeEqualString(sig, expectedSig)) return { valid: false };

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.jti || !payload.exp) return { valid: false };
    if (Date.now() > payload.exp) return { valid: false };
    if (revokedTokens.has(payload.jti)) return { valid: false };
    return { valid: true, username: payload.sub, jti: payload.jti };
  } catch {
    return { valid: false };
  }
}

function getEnvAdminConfig(): { username: string; password: string } | null {
  const envPass = process.env.ADMIN_PASSWORD;
  if (typeof envPass === 'string' && envPass.length > 0) {
    return {
      username: (process.env.ADMIN_USERNAME || 'herti').trim(),
      password: envPass,
    };
  }
  return null;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envCfg = getEnvAdminConfig();
    const configured = Boolean(envCfg || claimedAdmin);
    const usernameHint = envCfg?.username || claimedAdmin?.username || (process.env.ADMIN_USERNAME || 'herti').trim();
    const tokenCheck = verifyBearerToken(req.headers.authorization);
    res.json({
      configured,
      usernameHint,
      authenticated: tokenCheck.valid,
      username: tokenCheck.valid ? tokenCheck.username : undefined,
      source: envCfg ? 'env' : claimedAdmin ? 'claimed' : 'unconfigured',
    });
  });

  // One-time first-run admin credential claim when ADMIN_PASSWORD is not set in environment secrets
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' });
      return;
    }

    if (getEnvAdminConfig() || claimedAdmin) {
      res.status(403).json({ error: 'Akun admin sudah aktif. Silakan masuk melalui formulir login.' });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (rawUsername.length < 3 || rawUsername.length > 64) {
      res.status(400).json({ error: 'Username harus terdiri dari 3–64 karakter.' });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(rawPassword, salt);
    claimedAdmin = { username: rawUsername, salt, hash };

    const token = createSignedToken(rawUsername);
    res.status(201).json({
      token,
      username: rawUsername,
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.' });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !rawPassword) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    if (envCfg) {
      const userOk = safeEqualString(rawUsername.toLowerCase(), envCfg.username.toLowerCase());
      const passOk = safeEqualString(rawPassword, envCfg.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Username atau password admin salah.' });
        return;
      }
      const token = createSignedToken(envCfg.username);
      res.json({ token, username: envCfg.username });
      return;
    }

    if (!claimedAdmin) {
      res.status(409).json({ error: 'Password admin belum diaktifkan. Silakan atur password pertama kali.' });
      return;
    }

    const userOk = safeEqualString(rawUsername.toLowerCase(), claimedAdmin.username.toLowerCase());
    const derived = hashPassword(rawPassword, claimedAdmin.salt);
    const passOk = safeEqualString(derived, claimedAdmin.hash);

    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Username atau password admin salah.' });
      return;
    }

    const token = createSignedToken(claimedAdmin.username);
    res.json({ token, username: claimedAdmin.username });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const tokenCheck = verifyBearerToken(req.headers.authorization);
    if (tokenCheck.valid && tokenCheck.jti) {
      revokedTokens.add(tokenCheck.jti);
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const tokenCheck = verifyBearerToken(req.headers.authorization);
    if (!tokenCheck.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: tokenCheck.username });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AR_2 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
