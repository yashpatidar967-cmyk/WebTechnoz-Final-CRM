/**
 * Security utilities for WebTechnoz CRM
 * Authentication & session state are enforced by Firebase Authentication and server-side verification.
 * Client storage flags are never used as authorization proof.
 */

const ADMIN_SESSION_KEY = 'wt_admin_session_token';

/**
 * Clears any legacy static admin session marker from browser storage.
 * Authorization must always come from a verified Firebase Auth ID token or server session.
 */
export function clearLegacyAdminSessionMarker(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    sessionStorage.removeItem('wt_mfa_verified_uid');
    localStorage.removeItem('wt_demo_authenticated');
  } catch {
    // ignore storage errors
  }
}

export function clearCrmClientCaches(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('wt_cache_') ||
          k.startsWith('wt_tasks_cache_') ||
          k.startsWith('demo_') ||
          k === 'wt_auth_session_token' ||
          k === 'wt_demo_authenticated')
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    clearLegacyAdminSessionMarker();
  } catch {
    // ignore storage errors
  }
}

/**
 * Backwards-compatible no-op wrappers (static sessionStorage flag no longer grants access).
 */
export function setAdminSession(active: boolean): void {
  if (!active) {
    clearLegacyAdminSessionMarker();
  }
}

export function hasActiveAdminSession(): boolean {
  return false;
}
