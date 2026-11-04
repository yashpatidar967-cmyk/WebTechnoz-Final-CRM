/**
 * Security & Cryptographic Utilities for WebTechnoz CRM
 * Note: Credentials are exclusively managed by Firebase Authentication as the single source of truth.
 */

const ADMIN_SESSION_KEY = 'wt_admin_session_token';

export function setAdminSession(active: boolean): void {
  if (typeof window === 'undefined') return;
  if (active) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, 'active_admin_session');
  } else {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  }
}

export function hasActiveAdminSession(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'active_admin_session';
}
