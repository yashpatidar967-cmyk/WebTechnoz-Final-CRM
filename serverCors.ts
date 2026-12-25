export interface CorsRequestLike {
  headers: {
    host?: string | string[];
    [key: string]: string | string[] | undefined;
  };
  protocol?: string;
  secure?: boolean;
}

export function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      return null;
    }
    if (parsed.pathname !== '/') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function parseAllowedOrigins(
  allowedOriginsEnv?: string,
  publicOriginEnv?: string
): string[] {
  const normalizedSet = new Set<string>();
  const rawEntries = [
    ...(allowedOriginsEnv || '').split(','),
    ...(publicOriginEnv ? [publicOriginEnv] : []),
  ];
  for (const entry of rawEntries) {
    const normalized = normalizeOrigin(entry);
    if (normalized) {
      normalizedSet.add(normalized);
    }
  }
  return Array.from(normalizedSet);
}

export function isOriginAllowed(
  origin: string | undefined,
  req: CorsRequestLike,
  allowedOrigins: readonly string[] = []
): boolean {
  if (!origin) return true; // same-origin navigation or server-to-server

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return false;
  }

  // Require exact canonical origin serialization (no path, query, hash, userinfo, or trailing slash)
  if (parsedOrigin.origin !== origin) {
    return false;
  }

  if (allowedOrigins.includes(parsedOrigin.origin)) {
    return true;
  }

  const effectiveProtocol = req.secure || req.protocol === 'https' ? 'https:' : 'http:';
  if (parsedOrigin.protocol !== effectiveProtocol) {
    return false;
  }

  const rawHost = Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host;
  const requestHost = typeof rawHost === 'string' ? rawHost.trim() : '';
  if (!requestHost || /[\s/@\\?#]/.test(requestHost)) {
    return false;
  }

  const expectedOrigin = normalizeOrigin(`${effectiveProtocol}//${requestHost}`);
  return expectedOrigin !== null && parsedOrigin.origin === expectedOrigin;
}
