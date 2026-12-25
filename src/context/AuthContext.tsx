import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import {
  auth,
  DEFAULT_ADMIN_EMAIL,
  isAuthorizedAdminEmail,
  verifyFirestoreConnection,
  ConnectionCheckResult,
  recordSecurityAudit,
} from '../firebase';
import {
  GOOGLE_CALENDAR_SCOPE,
  setInMemoryCalendarToken,
  disconnectGoogleCalendar,
} from '../services/googleCalendarService';
import {
  GOOGLE_DRIVE_FILE_SCOPE,
  setInMemoryDriveToken,
  disconnectGoogleDriveMemory,
} from '../services/googleDriveBackupService';
import { clearCrmClientCaches } from '../utils/security';

let inMemoryServerToken: string | null = null;

export function getInMemoryServerToken(): string | null {
  return inMemoryServerToken;
}

export function setInMemoryServerToken(token: string | null): void {
  inMemoryServerToken = token || null;
}

function isAuthorizedAdminEmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().trim() === DEFAULT_ADMIN_EMAIL.toLowerCase().trim();
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin';
}

export type AuthMode = 'server' | 'firebase';

export interface PendingMfaChallenge {
  challengeToken?: string;
  email: string;
  method: 'server' | 'firebase' | 'google';
  pendingUser?: User | AdminUser;
}

interface AuthContextType {
  currentUser: User | AdminUser | null;
  loading: boolean;
  isAdmin: boolean;
  authMode: AuthMode;
  isFirebaseAuthed: boolean;
  isMfaVerified: boolean;
  totpEnabled: boolean;
  pendingMfa: PendingMfaChallenge | null;
  isSessionLocked: boolean;
  inactivityMinutes: number;
  authError: string | null;
  clearAuthError: () => void;
  setInactivityMinutes: (minutes: number) => void;
  markMfaSatisfied: (satisfied: boolean) => void;
  unlockSession: (password: string) => Promise<boolean>;
  dbConnected: boolean;
  connectionStatusText: string;
  loginEmail: (email: string, password: string) => Promise<{ requiresTotp: boolean }>;
  loginGoogle: () => Promise<{ requiresTotp: boolean }>;
  verifyTotpLogin: (code: string) => Promise<{ usedBackupCode?: boolean; remainingBackupCodes?: number }>;
  cancelPendingMfa: () => void;
  refreshTotpStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  checkConnection: () => Promise<ConnectionCheckResult>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  loading: true,
  isAdmin: false,
  authMode: 'server',
  isFirebaseAuthed: false,
  isMfaVerified: false,
  totpEnabled: false,
  pendingMfa: null,
  isSessionLocked: false,
  inactivityMinutes: 30,
  authError: null,
  clearAuthError: () => {},
  setInactivityMinutes: () => {},
  markMfaSatisfied: () => {},
  unlockSession: async () => false,
  dbConnected: false,
  connectionStatusText: 'Connecting...',
  loginEmail: async () => ({ requiresTotp: false }),
  loginGoogle: async () => ({ requiresTotp: false }),
  verifyTotpLogin: async () => ({}),
  cancelPendingMfa: () => {},
  refreshTotpStatus: async () => false,
  logout: async () => {},
  checkConnection: async () => ({
    connected: false,
    message: 'Not initialized',
    checkedAt: new Date().toISOString(),
  }),
});

const LEGACY_MFA_SESSION_KEY = 'wt_mfa_verified_uid';

async function verifyInMemoryServerMfaSession(): Promise<boolean> {
  if (!inMemoryServerToken) return false;
  try {
    const res = await fetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${inMemoryServerToken}` },
    });
    if (!res.ok) {
      inMemoryServerToken = null;
      return false;
    }
    const data = await res.json();
    return !!(data.authenticated && data.mfaVerified && data.user && isAuthorizedAdminEmail(data.user.email));
  } catch {
    return false;
  }
}

async function syncFirebaseCustomToken(customToken?: string | null): Promise<User | null> {
  if (!customToken) {
    return auth.currentUser;
  }
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  const credential = await signInWithCustomToken(auth, customToken);
  if (typeof window !== 'undefined' && credential.user?.uid) {
    sessionStorage.setItem(MFA_SESSION_KEY, credential.user.uid);
  }
  return credential.user;
}

async function fetchServerTotpEnabled(): Promise<boolean> {
  let res: Response;
  try {
    res = await fetch('/api/auth/totp/status');
  } catch {
    throw new Error(AUTH_SERVICE_ERROR);
  }
  if (!res.ok) {
    throw new Error(AUTH_SERVICE_ERROR);
  }
  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new Error(AUTH_SERVICE_ERROR);
  }
  if (typeof data?.enabled !== 'boolean') {
    throw new Error(AUTH_SERVICE_ERROR);
  }
  return data.enabled;
}

async function validateServerSession(
  token: string
): Promise<{ authenticated: true; user: { uid: string; email: string; displayName: string } } | { authenticated: false }> {
  try {
    const res = await fetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.authenticated && data?.user && isAuthorizedAdminEmail(data.user.email)) {
        return {
          authenticated: true,
          user: {
            uid: data.user.uid || 'master-admin',
            email: String(data.user.email).toLowerCase().trim(),
            displayName: data.user.displayName || 'Administrator',
          },
        };
      }
    }
    if (res.status === 401 || res.status === 403) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
  } catch {
    // Network unreachable — fail closed
  }
  return { authenticated: false };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>('server');
  const [isMfaVerified, setIsMfaVerified] = useState(false);
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [pendingMfa, setPendingMfa] = useState<PendingMfaChallenge | null>(null);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [inactivityMinutes, setInactivityMinutesState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wt_inactivity_timeout_mins');
      const parsed = saved ? parseFloat(saved) : 30;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
    }
    return 30;
  });

  const [dbConnected, setDbConnected] = useState(false);
  const [connectionStatusText, setConnectionStatusText] = useState('Initializing...');
  const lastActivityRef = useRef<number>(Date.now());

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const setInactivityMinutes = (minutes: number) => {
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    setInactivityMinutesState(minutes);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wt_inactivity_timeout_mins', minutes.toString());
    }
  };

  const markMfaSatisfied = (satisfied: boolean) => {
    if (!satisfied) {
      setIsMfaVerified(false);
      return;
    }
    if (currentUser && isAuthorizedAdminEmail(currentUser.email)) {
      setIsMfaVerified(true);
    }
  };

  const refreshTotpStatus = useCallback(async (): Promise<boolean> => {
    const enabled = await fetchServerTotpEnabled();
    setTotpEnabled(enabled);
    setAuthError(null);
    return enabled;
  }, []);

  const checkConnection = useCallback(async (): Promise<ConnectionCheckResult> => {
    setConnectionStatusText('Verifying Cloud Firestore connection...');
    const res = await verifyFirestoreConnection();
    setDbConnected(res.connected);
    setConnectionStatusText(res.message);
    return res;
  }, []);

  // Multi-tier Authentication Initialization (fail-closed)
  useEffect(() => {
    let isMounted = true;
    let unsubscribeAuth: (() => void) | undefined;

    async function initAuth() {
      // Purge any legacy client-side tokens or demo session markers from browser storage
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('wt_auth_session_token');
          localStorage.removeItem('wt_demo_authenticated');
          sessionStorage.removeItem(LEGACY_MFA_SESSION_KEY);
        } catch {
          // ignore storage errors
        }
      }

      const serverTotpActive = await fetchServerTotpEnabled();
      if (isMounted) setTotpEnabled(serverTotpActive);

      // 1. Check in-memory server session token (never persisted in localStorage)
      if (inMemoryServerToken) {
        try {
          const res = await fetch('/api/auth/session', {
            headers: { Authorization: `Bearer ${inMemoryServerToken}` },
          });
          if (res.ok) {
            const data = await res.json();
            if (data.authenticated && data.user && isAuthorizedAdminEmail(data.user.email) && isMounted) {
              setCurrentUser({
                uid: data.user.uid || 'master-admin',
                email: data.user.email,
                displayName: data.user.displayName || 'Administrator',
                role: 'admin',
              });
              setAuthMode('server');
              setIsMfaVerified(true);
              setPendingMfa(null);
              setLoading(false);
              void checkConnection();
              return;
            }
          } else {
            inMemoryServerToken = null;
          }
        } catch {
          // Server endpoint not reachable
        }
      }

      // 2. Check Firebase Auth (Primary verified identity provider)
      try {
        setPersistence(auth, browserLocalPersistence).catch(() => {});
        unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
          if (!isMounted) return;
          if (fbUser) {
            if (!fbUser.emailVerified || !isAuthorizedAdminEmail(fbUser.email)) {
              await signOut(auth).catch(() => {});
              clearCrmClientCaches();
              setCurrentUser(null);
              setIsMfaVerified(false);
              setPendingMfa(null);
              setLoading(false);
              return;
            }

            if (fbUser.email && typeof window !== 'undefined') {
              localStorage.setItem('wt_last_admin_email', fbUser.email);
            }

            let latestTotpActive: boolean;
            try {
              latestTotpActive = await fetchServerTotpEnabled();
            } catch (err: any) {
              if (!isMounted) return;
              setCurrentUser(null);
              setIsMfaVerified(false);
              setPendingMfa(null);
              setAuthError(err?.message || AUTH_SERVICE_ERROR);
              setLoading(false);
              return;
            }
            if (!isMounted) return;
            setTotpEnabled(latestTotpActive);
            setAuthError(null);

            if (latestTotpActive) {
              // Require a backend-verified session token validated by /api/auth/session
              const storedToken = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
              const sessionCheck = storedToken ? await validateServerSession(storedToken) : { authenticated: false as const };
              if (!isMounted) return;

              if (sessionCheck.authenticated) {
                setCurrentUser(fbUser);
                setAuthMode('firebase');
                setIsMfaVerified(true);
                setPendingMfa(null);
                await checkConnection();
              } else {
                // Require Authenticator App 6-digit code exchanged with the backend
                setCurrentUser(null);
                setIsMfaVerified(false);
                setPendingMfa({
                  email: fbUser.email || DEFAULT_ADMIN_EMAIL,
                  method: 'firebase',
                  pendingUser: fbUser,
                });
              }
            } else {
              setCurrentUser(fbUser);
              setAuthMode('firebase');
              setIsMfaVerified(true);
              setPendingMfa(null);
              await checkConnection();
            }
          } else {
            setCurrentUser(null);
            setIsMfaVerified(false);
          }
          setLoading(false);
        });
      } catch {
        if (isMounted) setLoading(false);
      }
    }

    initAuth();
    return () => {
      isMounted = false;
      unsubscribeAuth?.();
    };
  }, [checkConnection]);

  const isAdmin = Boolean(
    currentUser &&
      authMode !== 'demo' &&
      isAuthorizedAdminEmail(currentUser.email)
  );

  // Idle Session Auto-Lock Monitor
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!currentUser || !isAdmin || !isMfaVerified || isSessionLocked) return;
    if (!Number.isFinite(inactivityMinutes) || inactivityMinutes <= 0) return;

    const timeoutMs = Math.max(1000, Math.round(inactivityMinutes * 60 * 1000));
    lastActivityRef.current = Date.now();
    let timerId: number | null = null;
    let lastThrottleMs = 0;

    const scheduleLockCheck = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = timeoutMs - elapsed;
      if (remaining <= 0) {
        setIsSessionLocked(true);
        return;
      }
      timerId = window.setTimeout(() => {
        const nowElapsed = Date.now() - lastActivityRef.current;
        if (nowElapsed >= timeoutMs) {
          setIsSessionLocked(true);
        } else {
          scheduleLockCheck();
        }
      }, remaining);
    };

    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastThrottleMs < 500) return;
      lastThrottleMs = now;
      lastActivityRef.current = now;
      scheduleLockCheck();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastActivityRef.current >= timeoutMs) {
          setIsSessionLocked(true);
        } else {
          scheduleLockCheck();
        }
      }
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'pointerdown',
    ];

    activityEvents.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    scheduleLockCheck();

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentUser, isAdmin, isMfaVerified, isSessionLocked, inactivityMinutes]);

  // Session unlock handler: strictly verifies credentials against the backend before unlocking
  const unlockSession = async (password: string): Promise<boolean> => {
    if (!password || !currentUser || !isAuthorizedAdminEmail(currentUser.email)) {
      return false;
    }

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
      const fbUser = auth.currentUser;
      const idToken = fbUser ? await fbUser.getIdToken().catch(() => null) : null;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const resp = await fetch('/api/auth/unlock', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          password,
          ...(idToken ? { idToken } : {}),
        }),
      });

      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.unlocked) {
        lastActivityRef.current = Date.now();
        setIsSessionLocked(false);
        return true;
      }

      // If server password is not configured yet but the admin is signed in via Firebase, verify via Firebase re-auth
      if (
        resp.status === 400 &&
        data?.code === 'PASSWORD_NOT_CONFIGURED' &&
        fbUser &&
        fbUser.email &&
        isAuthorizedAdminEmail(fbUser.email)
      ) {
        const credential = EmailAuthProvider.credential(fbUser.email, password);
        await reauthenticateWithCredential(fbUser, credential);
        lastActivityRef.current = Date.now();
        setIsSessionLocked(false);
        return true;
      }

      return false;
    } catch {
      return false;
    }
  };

  // Unified Login Handler: Fail-closed TOTP 2FA & strict allowlist enforcement
  const loginEmail = async (emailInput: string, password: string): Promise<{ requiresTotp: boolean }> => {
    const cleanEmail = (emailInput || DEFAULT_ADMIN_EMAIL).toLowerCase().trim();

    if (!cleanEmail) {
      throw new Error('Please enter your administrator email address.');
    }

    if (!isAuthorizedAdminEmail(cleanEmail)) {
      await recordSecurityAudit(
        'unauthorized_access_attempt',
        cleanEmail,
        'failure',
        'Unauthorized email attempted password login'
      );
      throw new Error('Access denied. This email is not authorized to access WebTechnoz CRM.');
    }

    if (!password) {
      throw new Error('Please enter your password.');
    }

    setLoading(true);
    try {
      const serverTotpActive = await fetchServerTotpEnabled();
      setTotpEnabled(serverTotpActive);
      setAuthError(null);

      // 1. Try Server-Side Permanent Verification (/api/auth/login)
      let serverHandled = false;
      try {
        const resp = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });

        if (resp.ok) {
          const result = await resp.json();

          // STEP 2 REQUIRED: Authenticator App TOTP challenge
          if (result.requiresTotp && result.challengeToken) {
            localStorage.setItem('wt_last_admin_email', cleanEmail);
            localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
            setCurrentUser(null);
            setIsMfaVerified(false);
            setPendingMfa({
              challengeToken: result.challengeToken,
              email: result.email || cleanEmail,
              method: 'server',
            });
            return { requiresTotp: true };
          }

          if (result.success && result.token) {
            localStorage.setItem(TOKEN_KEY, result.token);
            localStorage.setItem('wt_last_admin_email', cleanEmail);
            localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
            setCurrentUser({
              uid: 'master-admin',
              email: cleanEmail,
              displayName: 'Administrator',
              role: 'admin',
            });
            setAuthMode('server');
            setIsMfaVerified(true);
            setPendingMfa(null);
            setIsSessionLocked(false);
            lastActivityRef.current = Date.now();
            void checkConnection();
            return { requiresTotp: false };
          }
          serverHandled = true;
        } else if (resp.status === 401 || resp.status === 403 || resp.status === 429 || resp.status === 400) {
          const errJson = await resp.json().catch(() => ({}));
          throw new Error(errJson.error || 'Incorrect administrator password.');
        }
      } catch (serverErr: any) {
        if (serverErr?.message && !serverErr.message.includes('fetch') && !serverErr.message.includes('network')) {
          throw serverErr;
        }
      }

      if (serverHandled) {
        throw new Error('Authentication failed. Please verify your administrator credentials.');
      }

      // 2. Try Firebase Auth (strictly gated by allowlist and fail-closed TOTP check)
      try {
        await setPersistence(auth, browserLocalPersistence);
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const user = userCredential.user;

        if (!isAuthorizedAdminEmail(user.email)) {
          await recordSecurityAudit(
            'unauthorized_access_attempt',
            user.email || cleanEmail,
            'failure',
            'Unauthorized Firebase user attempted password login'
          );
          await signOut(auth).catch(() => {});
          throw new Error('Access denied. This account is not authorized to access WebTechnoz CRM.');
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('wt_last_admin_email', cleanEmail);
          setCurrentUser(null);
          setIsMfaVerified(false);
          setPendingMfa({
            email: user.email || cleanEmail,
            method: 'firebase',
            pendingUser: user,
          });
          return { requiresTotp: true };
        }

        if (result.success && result.token) {
          setInMemoryServerToken(result.token);
          localStorage.setItem('wt_last_admin_email', cleanEmail);
          setCurrentUser({
            uid: fbUser?.uid || result.user?.uid || 'master-admin',
            email: cleanEmail,
            displayName: result.user?.displayName || 'Administrator',
            role: 'admin',
          });
          setAuthMode('server');
          setIsMfaVerified(true);
          setPendingMfa(null);
          setIsSessionLocked(false);
          setLoading(false);
          void checkConnection();
          return { requiresTotp: false };
        }
      } else if (resp.status === 401 || resp.status === 429 || resp.status === 400) {
        const errJson = await resp.json().catch(() => ({}));
        throw new Error(errJson.error || 'Invalid credentials.');
      }
    } catch (serverErr: any) {
      if (serverErr.message && !serverErr.message.includes('fetch') && !serverErr.message.includes('network')) {
        setLoading(false);
        throw serverErr;
      }
    }

    // 2. Try Firebase Auth (if server is not running or if client Firebase project is connected)
    try {
      await setPersistence(auth, browserLocalPersistence);
      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const user = userCredential.user;

      if (!user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
        await signOut(auth).catch(() => {});
        clearCrmClientCaches();
        setLoading(false);
        throw new Error('Unauthorized account or unverified email. Please sign in with the verified administrator account.');
      }

      if (typeof window !== 'undefined') {
        localStorage.setItem('wt_last_admin_email', cleanEmail);
      }

      // Enforce Authenticator App 2FA even when authenticated through Firebase Auth
      const latestTotpActive = await fetchServerTotpEnabled();
      setTotpEnabled(latestTotpActive);
      if (latestTotpActive) {
        setCurrentUser(null);
        setIsMfaVerified(false);
        setPendingMfa({
          email: user.email || cleanEmail,
          method: 'firebase',
          pendingUser: user,
        });
        setLoading(false);
        return { requiresTotp: true };
      }

      setCurrentUser(user);
      setAuthMode('firebase');
      setIsMfaVerified(true);
      setPendingMfa(null);
      setIsSessionLocked(false);
      await checkConnection();
      setLoading(false);
      return { requiresTotp: false };
    } catch (fbErr: any) {
      const code = fbErr?.code || '';
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials' ||
        code === 'auth/user-not-found'
      ) {
        setLoading(false);
        throw new Error('Invalid credentials. Please verify your email and password.');
      }
    } catch (err: any) {
      if (err?.message === AUTH_SERVICE_ERROR) {
        setAuthError(AUTH_SERVICE_ERROR);
      }
      if (fbErr?.message) {
        setLoading(false);
        throw fbErr;
      }
    }

    // Demo login fallback is disabled for security
    setLoading(false);
    throw new Error('Unable to sign in. Please use your verified administrator Google or Firebase account.');
  };

  // Google Sign-In (Firebase Auth popup with GoogleAuthProvider) + Allowlist & TOTP 2FA Gate
  const loginGoogle = async (): Promise<{ requiresTotp: boolean }> => {
    try {
      setLoading(true);
      // Fail closed if TOTP status endpoint is unreachable before starting Google sign-in
      await fetchServerTotpEnabled();
      setAuthError(null);

      await setPersistence(auth, browserLocalPersistence).catch(() => {});
      const provider = new GoogleAuthProvider();
      provider.addScope(GOOGLE_CALENDAR_SCOPE);
      provider.addScope(GOOGLE_DRIVE_FILE_SCOPE);
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      const user = userCredential.user;
      if (!user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
        disconnectGoogleCalendar();
        disconnectGoogleDriveMemory();
        await signOut(auth).catch(() => {});
        clearCrmClientCaches();
        throw new Error(
          `Access denied. Only the verified administrator account (${DEFAULT_ADMIN_EMAIL}) is authorized.`
        );
      }

      const googleCredential = GoogleAuthProvider.credentialFromResult(userCredential);
      if (googleCredential?.accessToken) {
        setInMemoryCalendarToken(googleCredential.accessToken, user?.email || null);
        setInMemoryDriveToken(googleCredential.accessToken, user?.email || null);
      }

      if (user && user.email) {
        localStorage.setItem('wt_last_admin_email', user.email);
      }

      let latestTotpActive: boolean;
      try {
        latestTotpActive = await fetchServerTotpEnabled();
      } catch (totpErr: any) {
        setCurrentUser(null);
        setIsMfaVerified(false);
        setPendingMfa(null);
        setAuthError(totpErr?.message || AUTH_SERVICE_ERROR);
        throw totpErr;
      }
      setTotpEnabled(latestTotpActive);

      if (latestTotpActive) {
        setCurrentUser(null);
        setIsMfaVerified(false);
        setPendingMfa({
          email: user.email || DEFAULT_ADMIN_EMAIL,
          method: 'google',
          pendingUser: user,
        });
        return { requiresTotp: true };
      }

      setCurrentUser(user);
      setAuthMode('firebase');
      setIsMfaVerified(true);
      setPendingMfa(null);
      setIsSessionLocked(false);
      lastActivityRef.current = Date.now();
      await checkConnection();
      await recordSecurityAudit(
        'successful_login_google',
        user?.email || 'google_user',
        'success',
        'Google authenticated admin session'
      );
      return { requiresTotp: false };
    } catch (err: any) {
      if (err?.message === AUTH_SERVICE_ERROR) {
        setAuthError(AUTH_SERVICE_ERROR);
      }
      console.warn('Google Sign-In note:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify 6-digit Authenticator App Code (or Backup Recovery Code) on backend
  const verifyTotpLogin = async (
    code: string
  ): Promise<{ usedBackupCode?: boolean; remainingBackupCodes?: number }> => {
    if (!pendingMfa) {
      throw new Error('No active two-factor verification challenge. Please sign in again.');
    }

    const cleanCode = code.trim();
    if (!cleanCode) {
      throw new Error('Please enter the 6-digit code from your Authenticator App.');
    }

    if (pendingMfa.method === 'server') {
      const resp = await fetch('/api/auth/verify-totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: pendingMfa.challengeToken,
          code: cleanCode,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success || !data.token) {
        await recordSecurityAudit(
          'mfa_failed',
          pendingMfa.email,
          'failure',
          data.error || 'Invalid Authenticator App code during login'
        );
        throw new Error(data.error || 'Invalid authenticator code. Please try again.');
      }

      setInMemoryServerToken(data.token);
      localStorage.setItem('wt_last_admin_email', pendingMfa.email);

      setCurrentUser({
        uid: fbUser?.uid || data.user?.uid || 'master-admin',
        email: pendingMfa.email,
        displayName: data.user?.displayName || 'Administrator',
        role: 'admin',
      });
      setAuthMode('server');
      setIsMfaVerified(true);
      setPendingMfa(null);
      setIsSessionLocked(false);
      lastActivityRef.current = Date.now();
      void checkConnection();
      await recordSecurityAudit(
        'mfa_verified',
        pendingMfa.email,
        'success',
        data.usedBackupCode
          ? `Signed in with Backup Recovery Code (${data.remainingBackupCodes} remaining)`
          : 'Signed in with Authenticator App (TOTP)'
      );
      return {
        usedBackupCode: !!data.usedBackupCode,
        remainingBackupCodes: data.remainingBackupCodes,
      };
    }

    // Firebase / Google login 2FA verification (requires verified bearer token)
    let idToken = inMemoryServerToken || '';
    const pendingFbUser = pendingMfa.pendingUser as User | undefined;
    if (pendingFbUser && typeof pendingFbUser.getIdToken === 'function') {
      idToken = await pendingFbUser.getIdToken().catch(() => idToken);
    } else if (auth.currentUser) {
      idToken = await auth.currentUser.getIdToken().catch(() => idToken);
    }
    const resp = await fetch('/api/auth/verify-totp-direct', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ code: cleanCode }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.verified || !data.token) {
      await recordSecurityAudit(
        'mfa_failed',
        pendingMfa.email,
        'failure',
        data.error || 'Invalid Authenticator App code during Firebase/Google login'
      );
      throw new Error(data.error || 'Invalid authenticator code. Please try again.');
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
      sessionStorage.removeItem(LEGACY_MFA_SESSION_KEY);
    }

    setCurrentUser(fbUser);
    setAuthMode('firebase');
    setIsMfaVerified(true);
    setPendingMfa(null);
    setIsSessionLocked(false);
    lastActivityRef.current = Date.now();
    await checkConnection();
    await recordSecurityAudit(
      'mfa_verified',
      pendingMfa.email,
      'success',
      data.usedBackupCode
        ? `Signed in via ${pendingMfa.method} + Backup Recovery Code`
        : `Signed in via ${pendingMfa.method} + Authenticator App (TOTP)`
    );
    return {
      usedBackupCode: !!data.usedBackupCode,
      remainingBackupCodes: data.remainingBackupCodes,
    };
  };

  const cancelPendingMfa = () => {
    setPendingMfa(null);
    setIsMfaVerified(false);
    setCurrentUser(null);
    setInMemoryServerToken(null);
    clearCrmClientCaches();
    disconnectGoogleCalendar();
    disconnectGoogleDriveMemory();
    void signOut(auth).catch(() => {});
  };

  // Demo Login disabled for security
  const loginDemo = async () => {
    throw new Error('Demo login is disabled for security. Please sign in with your verified administrator account.');
  };

  // Sign Out
  const logout = async () => {
    try {
      setLoading(true);
      const token = inMemoryServerToken;
      if (token) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      setInMemoryServerToken(null);
      clearCrmClientCaches();
      disconnectGoogleCalendar();
      disconnectGoogleDriveMemory();
      await signOut(auth).catch(() => {});
      setCurrentUser(null);
      setIsMfaVerified(false);
      setPendingMfa(null);
      setIsSessionLocked(false);
    } finally {
      setLoading(false);
    }
  };

  const isFirebaseAuthed = Boolean(auth.currentUser && isAuthorizedAdminEmail(auth.currentUser.email));

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        isAdmin,
        authMode,
        isFirebaseAuthed,
        isMfaVerified,
        totpEnabled,
        pendingMfa,
        isSessionLocked,
        inactivityMinutes,
        authError,
        clearAuthError,
        setInactivityMinutes,
        markMfaSatisfied,
        unlockSession,
        dbConnected,
        connectionStatusText,
        loginEmail,
        loginGoogle,
        verifyTotpLogin,
        cancelPendingMfa,
        refreshTotpStatus,
        logout,
        checkConnection,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
