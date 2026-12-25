import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isOriginAllowed, normalizeOrigin, parseAllowedOrigins } from '../serverCors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to allocate ephemeral port')));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function httpRequest(
  port: number,
  options: {
    method?: string;
    path?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method: options.method || 'GET',
        path: options.path || '/api/auth/status',
        headers: options.headers || {},
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body,
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function startBuiltServer(
  envOverrides: Record<string, string> = {}
): Promise<{ port: number; proc: ChildProcess; stop: () => Promise<void> }> {
  const port = await getFreePort();
  const proc = spawn(process.execPath, [path.join(REPO_ROOT, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      ALLOWED_ORIGINS: '',
      PUBLIC_ORIGIN: '',
      ...envOverrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  proc.stderr?.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`server.js exited prematurely with code ${proc.exitCode}: ${stderr}`);
    }
    try {
      const res = await httpRequest(port, { path: '/api/health' });
      if (res.statusCode === 200) {
        return {
          port,
          proc,
          stop: () =>
            new Promise((resolve) => {
              if (proc.exitCode !== null) {
                resolve();
                return;
              }
              proc.once('exit', () => resolve());
              proc.kill('SIGTERM');
            }),
        };
      }
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  proc.kill('SIGKILL');
  throw new Error(`Timed out waiting for server.js on port ${port}: ${stderr}`);
}

describe('normalizeOrigin and parseAllowedOrigins', () => {
  it('normalizes valid http and https origins and rejects invalid schemes or paths', () => {
    assert.equal(normalizeOrigin('https://CRM.Example.com:443/'), 'https://crm.example.com');
    assert.equal(normalizeOrigin('http://localhost:3000'), 'http://localhost:3000');
    assert.equal(normalizeOrigin('http://example.com:80'), 'http://example.com');
    assert.equal(normalizeOrigin('javascript:alert(1)'), null);
    assert.equal(normalizeOrigin('file:///etc/passwd'), null);
    assert.equal(normalizeOrigin('https://example.com/api'), null);
    assert.equal(normalizeOrigin('https://user:pass@example.com'), null);
    assert.equal(normalizeOrigin('*'), null);
    assert.equal(normalizeOrigin(''), null);
  });

  it('combines and deduplicates ALLOWED_ORIGINS and PUBLIC_ORIGIN', () => {
    const origins = parseAllowedOrigins(
      'https://app.example.com/, http://localhost:5173, invalid-origin, *',
      'https://app.example.com:443'
    );
    assert.deepEqual(origins, ['https://app.example.com', 'http://localhost:5173']);
  });
});

describe('isOriginAllowed unit tests', () => {
  it('allows requests with no Origin header', () => {
    assert.equal(
      isOriginAllowed(undefined, { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false }, []),
      true
    );
  });

  it('rejects untrusted Origin even when X-Forwarded-Host matches Origin host', () => {
    assert.equal(
      isOriginAllowed(
        'https://untrusted.example',
        {
          headers: {
            host: '127.0.0.1:3000',
            'x-forwarded-host': 'untrusted.example',
          },
          protocol: 'https',
          secure: true,
        },
        []
      ),
      false
    );
  });

  it('rejects scheme-mismatched http Origin on HTTPS requests', () => {
    assert.equal(
      isOriginAllowed(
        'http://127.0.0.1:3000',
        {
          headers: { host: '127.0.0.1:3000' },
          protocol: 'https',
          secure: true,
        },
        []
      ),
      false
    );
  });

  it('rejects scheme-mismatched https Origin on HTTP requests', () => {
    assert.equal(
      isOriginAllowed(
        'https://127.0.0.1:3000',
        {
          headers: { host: '127.0.0.1:3000' },
          protocol: 'http',
          secure: false,
        },
        []
      ),
      false
    );
  });

  it('rejects non-http(s) and non-canonical Origin values', () => {
    const req = { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false };
    assert.equal(isOriginAllowed('null', req, []), false);
    assert.equal(isOriginAllowed('javascript://127.0.0.1:3000', req, []), false);
    assert.equal(isOriginAllowed('ftp://127.0.0.1:3000', req, []), false);
    assert.equal(isOriginAllowed('http://127.0.0.1:3000/', req, []), false);
    assert.equal(isOriginAllowed('http://127.0.0.1:3000/path', req, []), false);
  });

  it('allows strict same-origin requests when both scheme and host match', () => {
    assert.equal(
      isOriginAllowed(
        'http://127.0.0.1:3000',
        { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false },
        []
      ),
      true
    );
    assert.equal(
      isOriginAllowed(
        'https://crm.example.com',
        { headers: { host: 'crm.example.com:443' }, protocol: 'https', secure: true },
        []
      ),
      true
    );
  });

  it('allows explicitly configured origins regardless of internal host header', () => {
    const allowed = parseAllowedOrigins('https://crm.example.com', 'https://admin.example.com/');
    assert.equal(
      isOriginAllowed(
        'https://crm.example.com',
        { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false },
        allowed
      ),
      true
    );
    assert.equal(
      isOriginAllowed(
        'https://admin.example.com',
        { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false },
        allowed
      ),
      true
    );
    // Still rejects http downgrade of configured https origin
    assert.equal(
      isOriginAllowed(
        'http://crm.example.com',
        { headers: { host: '127.0.0.1:3000' }, protocol: 'http', secure: false },
        allowed
      ),
      false
    );
  });
});

describe('CORS middleware integration tests against server.js', () => {
  const serversToStop: Array<() => Promise<void>> = [];

  after(async () => {
    for (const stop of serversToStop) {
      await stop();
    }
  });

  it('blocks untrusted Origin, X-Forwarded-Host spoof, and HTTP-on-HTTPS scheme mismatch with 403 and no ACAO behind a trusted proxy', async () => {
    const srv = await startBuiltServer({ TRUST_PROXY: '1' });
    serversToStop.push(srv.stop);

    // 1. Control: untrusted Origin alone -> 403, no ACAO
    const control = await httpRequest(srv.port, {
      headers: { Origin: 'https://untrusted.example' },
    });
    assert.equal(control.statusCode, 403);
    assert.equal(control.headers['access-control-allow-origin'], undefined);

    // 2. X-Forwarded-Host bypass attempt -> 403, no ACAO
    const forwardedHostSpoof = await httpRequest(srv.port, {
      headers: {
        Origin: 'https://untrusted.example',
        'X-Forwarded-Host': 'untrusted.example',
      },
    });
    assert.equal(forwardedHostSpoof.statusCode, 403);
    assert.equal(forwardedHostSpoof.headers['access-control-allow-origin'], undefined);

    // 3. Preflight OPTIONS with X-Forwarded-Host spoof -> 403, no ACAO
    const preflightSpoof = await httpRequest(srv.port, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted.example',
        'X-Forwarded-Host': 'untrusted.example',
      },
    });
    assert.equal(preflightSpoof.statusCode, 403);
    assert.equal(preflightSpoof.headers['access-control-allow-origin'], undefined);

    // 4. Scheme mismatch: http:// Origin on HTTPS request (X-Forwarded-Proto: https) -> 403, no ACAO
    const schemeMismatch = await httpRequest(srv.port, {
      headers: {
        'X-Forwarded-Proto': 'https',
        Origin: `http://127.0.0.1:${srv.port}`,
      },
    });
    assert.equal(schemeMismatch.statusCode, 403);
    assert.equal(schemeMismatch.headers['access-control-allow-origin'], undefined);

    // 5. Same-origin HTTP request -> 200 with exact ACAO
    const sameOriginHttp = await httpRequest(srv.port, {
      headers: {
        Origin: `http://127.0.0.1:${srv.port}`,
      },
    });
    assert.equal(sameOriginHttp.statusCode, 200);
    assert.equal(sameOriginHttp.headers['access-control-allow-origin'], `http://127.0.0.1:${srv.port}`);
    assert.equal(sameOriginHttp.headers.vary, 'Origin');

    // 6. Same-origin HTTPS request (X-Forwarded-Proto: https) -> 200 with exact ACAO
    const sameOriginHttps = await httpRequest(srv.port, {
      headers: {
        'X-Forwarded-Proto': 'https',
        Origin: `https://127.0.0.1:${srv.port}`,
      },
    });
    assert.equal(sameOriginHttps.statusCode, 200);
    assert.equal(sameOriginHttps.headers['access-control-allow-origin'], `https://127.0.0.1:${srv.port}`);
  });

  it('ignores spoofed X-Forwarded-Proto and blocks untrusted origins when TRUST_PROXY is disabled by default', async () => {
    const srv = await startBuiltServer();
    serversToStop.push(srv.stop);

    const spoofedProtoHttps = await httpRequest(srv.port, {
      headers: {
        'X-Forwarded-Proto': 'https',
        Origin: `https://127.0.0.1:${srv.port}`,
      },
    });
    assert.equal(spoofedProtoHttps.statusCode, 403);
    assert.equal(spoofedProtoHttps.headers['access-control-allow-origin'], undefined);

    const sameOriginHttp = await httpRequest(srv.port, {
      headers: {
        Origin: `http://127.0.0.1:${srv.port}`,
      },
    });
    assert.equal(sameOriginHttp.statusCode, 200);
    assert.equal(sameOriginHttp.headers['access-control-allow-origin'], `http://127.0.0.1:${srv.port}`);
  });

  it('allows explicitly configured ALLOWED_ORIGINS and PUBLIC_ORIGIN', async () => {
    const srv = await startBuiltServer({
      ALLOWED_ORIGINS: 'https://portal.example.com/',
      PUBLIC_ORIGIN: 'https://crm.example.com',
    });
    serversToStop.push(srv.stop);

    const allowedRes = await httpRequest(srv.port, {
      headers: { Origin: 'https://portal.example.com' },
    });
    assert.equal(allowedRes.statusCode, 200);
    assert.equal(allowedRes.headers['access-control-allow-origin'], 'https://portal.example.com');

    const publicRes = await httpRequest(srv.port, {
      headers: { Origin: 'https://crm.example.com' },
    });
    assert.equal(publicRes.statusCode, 200);
    assert.equal(publicRes.headers['access-control-allow-origin'], 'https://crm.example.com');

    const downgradedRes = await httpRequest(srv.port, {
      headers: { Origin: 'http://crm.example.com' },
    });
    assert.equal(downgradedRes.statusCode, 403);
    assert.equal(downgradedRes.headers['access-control-allow-origin'], undefined);
  });
});
