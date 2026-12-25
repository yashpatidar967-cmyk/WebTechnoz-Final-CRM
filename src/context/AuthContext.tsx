import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import {
  auth,
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_ADMIN_EMAIL,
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

export type AuthMode = 'server' | 'firebase' | 'demo';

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
  setInactivityMinutes: (minutes: number) => void;
  markMfaSatisfied: (satisfied: boolean) => void;
  unlockSession: (password: string) => Promise<boolean>;
  dbConnected: boolean;
  connectionStatusText: string;
  loginEmail: (email: string, password: string) => Promise<{ requiresTotp: boolean }>;
  loginGoogle: () => Promise<{ requiresTotp: boolean }>;
  loginDemo: () => Promise<void>;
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
  authMode: 'demo',
  isFirebaseAuthed: false,
  isMfaVerified: false,
  totpEnabled: false,
  pendingMfa: null,
  isSessionLocked: false,
  inactivityMinutes: 30,
  setInactivityMinutes: () => {},
  markMfaSatisfied: () => {},
  unlockSession: async () => false,
  dbConnected: false,
  connectionStatusText: 'Connecting...',
  loginEmail: async () => ({ requiresTotp: false }),
  loginGoogle: async () => ({ requiresTotp: false }),
  loginDemo: async () => {},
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

async function fetchServerTotpEnabled(): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/totp/status');
    if (res.ok) {
      const data = await res.json();
      return !!data?.enabled;
    }
  } catch {
    // server unreachable
  }
  return false;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>('demo');
  const [isMfaVerified, setIsMfaVerified] = useState(false);
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [pendingMfa, setPendingMfa] = useState<PendingMfaChallenge | null>(null);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [inactivityMinutes, setInactivityMinutesState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wt_inactivity_timeout_mins');
      return saved ? parseInt(saved, 10) : 30;
    }
    return 30;
  });

  const [dbConnected, setDbConnected] = useState(false);
  const [connectionStatusText, setConnectionStatusText] = useState('Initializing...');

  const setInactivityMinutes = (minutes: number) => {
    setInactivityMinutesState(minutes);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wt_inactivity_timeout_mins', minutes.toString());
    }
  };

  const markMfaSatisfied = (satisfied: boolean) => {
    setIsMfaVerified(satisfied);
  };

  const refreshTotpStatus = useCallback(async (): Promise<boolean> => {
    const enabled = await fetchServerTotpEnabled();
    setTotpEnabled(enabled);
    return enabled;
  }, []);

  const checkConnection = useCallback(async (): Promise<ConnectionCheckResult> => {
    setConnectionStatusText('Verifying Cloud Firestore connection...');
    const res = await verifyFirestoreConnection();
    setDbConnected(res.connected);
    setConnectionStatusText(res.message);
    return res;
  }, []);

  // Multi-tier Authentication Initialization
  useEffect(() => {
    let isMounted = true;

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
        onAuthStateChanged(auth, async (fbUser) => {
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
            const latestTotpActive = await fetchServerTotpEnabled();
            if (!isMounted) return;
            setTotpEnabled(latestTotpActive);

            const hasServerMfaSession = latestTotpActive
              ? await verifyInMemoryServerMfaSession()
              : true;
            if (!isMounted) return;

            if (latestTotpActive && !hasServerMfaSession) {
              // Require Authenticator App 6-digit code to obtain an MFA-verified server session token
              setCurrentUser(null);
              setIsMfaVerified(false);
              setPendingMfa({
                email: fbUser.email || DEFAULT_ADMIN_EMAIL,
                method: 'firebase',
                pendingUser: fbUser,
              });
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
    };
  }, [checkConnection]);

  // Session unlock handler
  const unlockSession = async (password: string): Promise<boolean> => {
    if (!password) return false;
    try {
      const email =
        currentUser?.email ||
        (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) ||
        DEFAULT_ADMIN_EMAIL;
      await loginEmail(email, password);
      setIsSessionLocked(false);
      return true;
    } catch {
      return false;
    }
  };

  // Unified Login Handler: Enforces Server TOTP 2FA whenever enabled
  const loginEmail = async (emailInput: string, password: string): Promise<{ requiresTotp: boolean }> => {
    const cleanEmail = (
      emailInput ||
      (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) ||
      DEFAULT_ADMIN_EMAIL
    )
      .toLowerCase()
      .trim();

    if (!cleanEmail) {
      throw new Error('Please enter your administrator email address.');
    }

    if (!password) {
      throw new Error('Please enter your password.');
    }

    setLoading(true);
    const serverTotpActive = await fetchServerTotpEnabled();
    setTotpEnabled(serverTotpActive);

    // 1. Try Server-Side Permanent Verification (/api/auth/login)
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
          setCurrentUser(null);
          setIsMfaVerified(false);
          setPendingMfa({
            challengeToken: result.challengeToken,
            email: result.email || cleanEmail,
            method: 'server',
          });
          setLoading(false);
          return { requiresTotp: true };
        }

        if (result.success && result.token) {
          setInMemoryServerToken(result.token);
          localStorage.setItem('wt_last_admin_email', cleanEmail);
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
      if (code === 'auth/operation-not-allowed') {
        setLoading(false);
        throw new Error(
          'Email/Password provider is disabled in Firebase. Enable it in Firebase Console under Authentication > Sign-in method.'
        );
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

  // Google Sign-In (Firebase Auth popup with GoogleAuthProvider) + TOTP 2FA Gate
  const loginGoogle = async (): Promise<{ requiresTotp: boolean }> => {
    try {
      setLoading(true);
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

      const latestTotpActive = await fetchServerTotpEnabled();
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
      await checkConnection();
      await recordSecurityAudit(
        'successful_login_google',
        user?.email || 'google_user',
        'success',
        'Google authenticated admin session'
      );
      return { requiresTotp: false };
    } catch (err: any) {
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
        uid: 'master-admin',
        email: pendingMfa.email,
        displayName: 'Administrator',
        role: 'admin',
      });
      setAuthMode('server');
      setIsMfaVerified(true);
      setPendingMfa(null);
      setIsSessionLocked(false);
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

    // Store the MFA-verified server session token for all subsequent backend API requests
    setInMemoryServerToken(data.token);

    const verifiedUser = pendingMfa.pendingUser || {
      uid: 'firebase-admin',
      email: pendingMfa.email,
      displayName: 'Administrator',
      role: 'admin' as const,
    };

    setCurrentUser(verifiedUser);
    setAuthMode('firebase');
    setIsMfaVerified(true);
    setPendingMfa(null);
    setIsSessionLocked(false);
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
        fetch('/api/auth/logout', {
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

  const isAdmin = !!currentUser;
  const isFirebaseAuthed = !!auth.currentUser;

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
        setInactivityMinutes,
        markMfaSatisfied,
        unlockSession,
        dbConnected,
        connectionStatusText,
        loginEmail,
        loginGoogle,
        loginDemo,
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
