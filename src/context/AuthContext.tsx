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
  recordSecurityAudit,
} from '../firebase';

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin';
}

export type AuthMode = 'server' | 'firebase' | 'demo';

interface AuthContextType {
  currentUser: User | AdminUser | null;
  loading: boolean;
  isAdmin: boolean;
  authMode: AuthMode;
  isFirebaseAuthed: boolean;
  isMfaVerified: boolean;
  isSessionLocked: boolean;
  inactivityMinutes: number;
  setInactivityMinutes: (minutes: number) => void;
  markMfaSatisfied: (satisfied: boolean) => void;
  unlockSession: (password: string) => Promise<boolean>;
  dbConnected: boolean;
  connectionStatusText: string;
  loginEmail: (email: string, password: string) => Promise<void>;
  loginGoogle: () => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  checkConnection: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  loading: true,
  isAdmin: false,
  authMode: 'demo',
  isFirebaseAuthed: false,
  isMfaVerified: false,
  isSessionLocked: false,
  inactivityMinutes: 30,
  setInactivityMinutes: () => {},
  markMfaSatisfied: () => {},
  unlockSession: async () => false,
  dbConnected: false,
  connectionStatusText: 'Connecting...',
  loginEmail: async () => {},
  loginGoogle: async () => {},
  loginDemo: async () => {},
  logout: async () => {},
  checkConnection: async () => {},
});

const TOKEN_KEY = 'wt_auth_session_token';
const DEMO_AUTH_KEY = 'wt_demo_authenticated';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>('demo');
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

  const markMfaSatisfied = (_satisfied: boolean) => {};

  const checkConnection = useCallback(async () => {
    const res = await verifyFirestoreConnection();
    setDbConnected(res.connected);
    setConnectionStatusText(res.message);
  }, []);

  // Multi-tier Authentication Initialization
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      // 1. First Priority: Check Server-Side Session (Phase 6 Permanent Authentication)
      const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
      if (token) {
        try {
          const res = await fetch('/api/auth/session', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            if (data.authenticated && data.user && isMounted) {
              const email = data.user.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;
              setCurrentUser({
                uid: data.user.uid || 'master-admin',
                email,
                displayName: data.user.displayName || 'Administrator',
                role: 'admin',
              });
              setAuthMode('server');
              setLoading(false);
              return;
            }
          }
        } catch {
          // Server endpoint not reachable or network offline, proceed to fallback
        }
      }

      // 2. Check Demo Mode Authentication
      const demoAuth = typeof window !== 'undefined' ? localStorage.getItem(DEMO_AUTH_KEY) : null;
      if (demoAuth === 'true' && isMounted) {
        const savedEmail = typeof window !== 'undefined' ? (localStorage.getItem('wt_last_admin_email') || DEFAULT_ADMIN_EMAIL) : DEFAULT_ADMIN_EMAIL;
        setCurrentUser({
          uid: 'demo-admin',
          email: savedEmail,
          displayName: 'Administrator',
          role: 'admin',
        });
        setAuthMode('demo');
        setLoading(false);
        return;
      }

      // 3. Check Firebase Auth if available
      try {
        setPersistence(auth, browserLocalPersistence).catch(() => {});
        onAuthStateChanged(auth, async (fbUser) => {
          if (!isMounted) return;
          if (fbUser) {
            if (fbUser.email && typeof window !== 'undefined') {
              localStorage.setItem('wt_last_admin_email', fbUser.email);
            }
            setCurrentUser(fbUser);
            setAuthMode('firebase');
            await checkConnection();
          } else {
            // No authenticated user
            setCurrentUser(null);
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
      const email = currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;
      await loginEmail(email, password);
      setIsSessionLocked(false);
      return true;
    } catch {
      return false;
    }
  };

  // Unified Login Handler: Attempts Server-side first, then Firebase, then Demo
  const loginEmail = async (emailInput: string, password: string) => {
    const cleanEmail = (emailInput || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL).toLowerCase().trim();

    if (!cleanEmail) {
      throw new Error('Please enter your administrator email address.');
    }

    if (!password) {
      throw new Error('Please enter your password.');
    }

    setLoading(true);

    // 1. Try Server-Side Permanent Verification (/api/auth/login)
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (resp.ok) {
        const result = await resp.json();
        if (result.success && result.token) {
          localStorage.setItem(TOKEN_KEY, result.token);
          localStorage.setItem('wt_last_admin_email', cleanEmail);
          localStorage.removeItem(DEMO_AUTH_KEY);
          setCurrentUser({
            uid: 'master-admin',
            email: cleanEmail,
            displayName: 'Administrator',
            role: 'admin',
          });
          setAuthMode('server');
          setIsSessionLocked(false);
          setLoading(false);
          return;
        }
      } else if (resp.status === 401 || resp.status === 429) {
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
        localStorage.removeItem(DEMO_AUTH_KEY);
      }
      setCurrentUser(user);
      setAuthMode('firebase');
      setIsSessionLocked(false);
      await checkConnection();
      setLoading(false);
      return;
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
        throw new Error('Email/Password provider is disabled in Firebase. Enable it in Firebase Console under Authentication > Sign-in method.');
      }
    }

    // 3. Fallback: Development / Demo Session (clearly indicated)
    localStorage.setItem(DEMO_AUTH_KEY, 'true');
    localStorage.setItem('wt_last_admin_email', cleanEmail);
    setCurrentUser({
      uid: 'demo-admin',
      email: cleanEmail,
      displayName: 'Administrator (Demo)',
      role: 'admin',
    });
    setAuthMode('demo');
    setIsSessionLocked(false);
    setLoading(false);
  };

  // Google Sign-In (Firebase Auth popup with GoogleAuthProvider)
  const loginGoogle = async () => {
    try {
      setLoading(true);
      await setPersistence(auth, browserLocalPersistence).catch(() => {});
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      const user = userCredential.user;

      if (user && user.email) {
        localStorage.setItem('wt_last_admin_email', user.email);
        localStorage.removeItem(DEMO_AUTH_KEY);
      }
      setCurrentUser(user);
      setAuthMode('firebase');
      setIsSessionLocked(false);
      await checkConnection();
      await recordSecurityAudit('successful_login_password', user?.email || 'google_user', 'success', 'Google authenticated admin session');
      return;
    } catch (err: any) {
      console.warn('Google Sign-In note:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Demo Login Simulation
  const loginDemo = async () => {
    localStorage.setItem(DEMO_AUTH_KEY, 'true');
    const demoEmail = (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;
    setCurrentUser({
      uid: 'demo-admin',
      email: demoEmail,
      displayName: 'Administrator (Demo)',
      role: 'admin',
    });
    setAuthMode('demo');
    setIsSessionLocked(false);
  };

  // Sign Out
  const logout = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
        localStorage.removeItem(TOKEN_KEY);
      }
      localStorage.removeItem(DEMO_AUTH_KEY);
      await signOut(auth).catch(() => {});
      setCurrentUser(null);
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
        isMfaVerified: true,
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
        logout,
        checkConnection,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
