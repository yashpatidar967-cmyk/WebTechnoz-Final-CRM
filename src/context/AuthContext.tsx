import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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

const TOKEN_KEY = 'wt_auth_session_token';
const MFA_SESSION_KEY = 'wt_mfa_verified_uid';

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
  const [authMode, setAuthMode] = useState<AuthMode>('server');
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
    let unsubscribeAuth: (() => void) | undefined;

    async function initAuth() {
      const serverTotpActive = await fetchServerTotpEnabled();
      if (isMounted) setTotpEnabled(serverTotpActive);

      // 1. First Priority: Check Server-Side Session (Server tokens are ONLY issued after TOTP verification passes)
      const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
      if (token) {
        try {
          const res = await fetch('/api/auth/session', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            if (data.authenticated && data.user && isMounted) {
              const email =
                data.user.email ||
                (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) ||
                DEFAULT_ADMIN_EMAIL;

              // Bridge Server Vault session to Firebase Auth via Custom Token before checkConnection()
              let fbUser: User | null = auth.currentUser;
              if (data.firebaseCustomToken) {
                try {
                  fbUser = await syncFirebaseCustomToken(data.firebaseCustomToken);
                } catch (tokenErr) {
                  console.warn('[AuthContext] Firebase Custom Token refresh note:', tokenErr);
                }
              }

              if (!isMounted) return;
              setCurrentUser({
                uid: fbUser?.uid || data.user.uid || 'master-admin',
                email,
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
            // Expired or invalid server token
            localStorage.removeItem(TOKEN_KEY);
          }
        } catch {
          // Server endpoint not reachable or network offline, proceed to Firebase Auth check
        }
      }

      // 2. Check Firebase Auth if available
      try {
        setPersistence(auth, browserLocalPersistence).catch(() => {});
        unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
          if (!isMounted) return;
          if (fbUser) {
            // If an active Server Vault session owns this Firebase Custom Token sign-in,
            // do not overwrite authMode or re-trigger a duplicate TOTP challenge.
            const activeServerToken =
              typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
            if (activeServerToken) {
              return;
            }

            if (fbUser.email && typeof window !== 'undefined') {
              localStorage.setItem('wt_last_admin_email', fbUser.email);
            }
            const latestTotpActive = await fetchServerTotpEnabled();
            if (!isMounted) return;
            setTotpEnabled(latestTotpActive);

            const mfaVerifiedUid =
              typeof window !== 'undefined' ? sessionStorage.getItem(MFA_SESSION_KEY) : null;

            if (latestTotpActive && mfaVerifiedUid !== fbUser.uid) {
              // Require Authenticator App 6-digit code before unlocking dashboard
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
      unsubscribeAuth?.();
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
          localStorage.setItem(TOKEN_KEY, result.token);
          localStorage.setItem('wt_last_admin_email', cleanEmail);

          // Establish live Firebase Auth session via Custom Token before marking session ready
          let fbUser: User | null = auth.currentUser;
          if (result.firebaseCustomToken) {
            try {
              fbUser = await syncFirebaseCustomToken(result.firebaseCustomToken);
            } catch (tokenErr) {
              console.warn('[AuthContext] Firebase Custom Token sign-in note:', tokenErr);
            }
          }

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
        throw new Error(errJson.error || 'Incorrect administrator password.');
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
        throw new Error('Incorrect credentials. Please verify your email and password in your Firebase Console.');
      }
      if (code === 'auth/operation-not-allowed') {
        setLoading(false);
        throw new Error(
          'Email/Password provider is disabled in Firebase. Enable it in Firebase Console under Authentication > Sign-in method.'
        );
      }
    }

    setLoading(false);
    throw new Error(
      'Unable to authenticate. Please verify your administrator credentials and ensure the authentication server or Firebase Auth is reachable.'
    );
  };

  // Google Sign-In (Firebase Auth popup with GoogleAuthProvider) + TOTP 2FA Gate
  const loginGoogle = async (): Promise<{ requiresTotp: boolean }> => {
    try {
      setLoading(true);
      await setPersistence(auth, browserLocalPersistence).catch(() => {});
      const provider = new GoogleAuthProvider();
      provider.addScope(GOOGLE_CALENDAR_SCOPE);
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      const user = userCredential.user;
      const googleCredential = GoogleAuthProvider.credentialFromResult(userCredential);
      if (googleCredential?.accessToken) {
        setInMemoryCalendarToken(googleCredential.accessToken, user?.email || null);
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

      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem('wt_last_admin_email', pendingMfa.email);

      // Establish live Firebase Auth session via Custom Token before marking session ready
      let fbUser: User | null = auth.currentUser;
      if (data.firebaseCustomToken) {
        try {
          fbUser = await syncFirebaseCustomToken(data.firebaseCustomToken);
        } catch (tokenErr) {
          console.warn('[AuthContext] Firebase Custom Token sign-in note (TOTP):', tokenErr);
        }
      }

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

    // Firebase / Google login 2FA verification
    const resp = await fetch('/api/auth/verify-totp-direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: cleanCode }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.verified) {
      await recordSecurityAudit(
        'mfa_failed',
        pendingMfa.email,
        'failure',
        data.error || 'Invalid Authenticator App code during Firebase/Google login'
      );
      throw new Error(data.error || 'Invalid authenticator code. Please try again.');
    }

    const verifiedUser = pendingMfa.pendingUser || {
      uid: 'firebase-admin',
      email: pendingMfa.email,
      displayName: 'Administrator',
      role: 'admin' as const,
    };

    if (typeof window !== 'undefined' && verifiedUser.uid) {
      sessionStorage.setItem(MFA_SESSION_KEY, verifiedUser.uid);
    }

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
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(MFA_SESSION_KEY);
    }
    disconnectGoogleCalendar();
    void signOut(auth).catch(() => {});
  };

  // Sign Out
  const logout = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
        localStorage.removeItem(TOKEN_KEY);
      }
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(MFA_SESSION_KEY);
      }
      disconnectGoogleCalendar();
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
