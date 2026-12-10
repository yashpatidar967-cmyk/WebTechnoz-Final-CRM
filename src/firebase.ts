import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  getMultiFactorResolver,
  ActionCodeSettings,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  setLogLevel,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import { SecurityAuditLog, SecurityEventType } from './types';

// Silence Firebase internal offline reachability notices from polluting console.error
if (typeof window !== 'undefined') {
  setLogLevel('silent');
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const combined = args.map(a => (typeof a === 'string' ? a : a?.message || JSON.stringify(a) || '')).join(' ');
    if (
      combined.includes('@firebase/firestore') ||
      combined.includes('Could not reach Cloud Firestore backend') ||
      combined.includes('token-service') ||
      combined.includes('securetoken.googleapis.com') ||
      combined.includes('Failed to get document because the client is offline')
    ) {
      console.warn('[Firestore Offline Notice]', ...args);
      return;
    }
    originalConsoleError.apply(console, args);
  };
}

// Initialize Firebase app if not already initialized
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Permanent database anchor: Never fall back to (default) because this project uses a named instance
export const FIRESTORE_DATABASE_ID =
  (firebaseConfig as any).firestoreDatabaseId || 'ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0';
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
export const storage = getStorage(app);
export const auth = getAuth(app);

export const DEFAULT_ADMIN_EMAIL = 'yashpatidar967@gmail.com';
export const getAuthorizedAdminEmail = (): string => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('wt_admin_email') || localStorage.getItem('wt_last_admin_email');
    if (stored && stored.trim()) return stored.trim();
  }
  return DEFAULT_ADMIN_EMAIL;
};
export const AUTHORIZED_ADMIN_EMAIL = getAuthorizedAdminEmail();
export const AUTHORIZED_ADMIN_PHONE = '+91 9527395604';
export const MASKED_ADMIN_PHONE = '+91 95*** **604';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const isOffline =
    errorMessage.includes('offline') ||
    errorMessage.includes('token-service') ||
    errorMessage.includes('securetoken.googleapis.com');

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };

  if (isOffline) {
    console.warn('Firestore Offline Notice (will operate from local cache):', JSON.stringify(errInfo));
  } else {
    console.error('Firestore Error:', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

export interface ConnectionCheckResult {
  connected: boolean;
  message: string;
  latencyMs?: number;
  checkedAt: string;
}

export async function verifyFirestoreConnection(): Promise<ConnectionCheckResult> {
  const checkedAt = new Date().toISOString();
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        connected: false,
        message: 'Offline mode active (no internet connection).',
        checkedAt,
      };
    }

    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Connection check timed out after 8 seconds.')), 8000);
    });

    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      timeoutPromise,
    ]);

    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(1, Math.round(end - start));

    return {
      connected: true,
      message: `Live Cloud Firestore link verified (${latencyMs} ms).`,
      latencyMs,
      checkedAt: new Date().toISOString(),
    };
  } catch (error: any) {
    const code = error?.code || '';
    const msg = error instanceof Error ? error.message : String(error);

    if (
      msg.includes('the client is offline') ||
      msg.includes('offline') ||
      code === 'unavailable' ||
      msg.includes('timed out')
    ) {
      return {
        connected: false,
        message: 'Unable to reach Cloud Firestore server (client offline or network unavailable).',
        checkedAt: new Date().toISOString(),
      };
    }

    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      return {
        connected: false,
        message: 'Firestore server reachable, but read access was denied by security rules.',
        checkedAt: new Date().toISOString(),
      };
    }

    return {
      connected: false,
      message: `Firestore connection test failed: ${msg}`,
      checkedAt: new Date().toISOString(),
    };
  }
}

/**
 * Audit Logger: Persists security events to the immutable securityAuditLogs collection
 */
export async function recordSecurityAudit(
  eventType: SecurityEventType,
  email: string,
  status: 'success' | 'warning' | 'failure',
  details?: string
): Promise<void> {
  try {
    if (!auth.currentUser) {
      // Unauthenticated clients do not have write access to securityAuditLogs;
      // pre-authentication failures are logged server-side on Express.
      console.warn(`[Security Audit - Pre-Auth] ${eventType} (${status}) for ${email || 'unknown'}: ${details || ''}`);
      return;
    }
    const id = `sec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const logDoc = doc(db, 'securityAuditLogs', id);
    const auditRecord: SecurityAuditLog = {
      id,
      eventType,
      email: email || 'unknown',
      timestamp: new Date().toISOString(),
      status,
      details: details || '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown Client',
    };
    await setDoc(logDoc, auditRecord);
  } catch (err) {
    // Non-blocking fallback to local console
    console.warn('Security Audit Log recording note:', err);
  }
}

export async function getRecentSecurityAuditLogs(maxCount: number = 20): Promise<SecurityAuditLog[]> {
  try {
    const q = query(collection(db, 'securityAuditLogs'), orderBy('timestamp', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as SecurityAuditLog);
  } catch {
    return [];
  }
}

/**
 * Check if the Firebase Authentication Email/Password provider is enabled on this project
 */
export async function checkEmailPasswordProviderStatus(): Promise<{ enabled: boolean; reason?: string }> {
  try {
    const key = firebaseConfig.apiKey;
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'probe@domain.test', password: 'probe-password-test', returnSecureToken: false }),
    });
    const data = await res.json();
    if (data?.error?.message === 'PASSWORD_LOGIN_DISABLED') {
      return { enabled: false, reason: 'PASSWORD_LOGIN_DISABLED' };
    }
    return { enabled: true };
  } catch (err: any) {
    return { enabled: true }; // Network fallback
  }
}

/**
 * Authentication operations
 */
export async function loginWithEmail(email: string, password: string) {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Please enter your administrator email address.');
  }
  try {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wt_last_admin_email', cleanEmail);
    }
    await recordSecurityAudit('successful_login_password', cleanEmail, 'success', 'Administrator authenticated with password');
    return credential;
  } catch (err: any) {
    if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(
        `Email/Password sign-in is currently DISABLED in your Firebase project (${firebaseConfig.projectId}). Please enable the Email/Password provider in the Firebase Console under Authentication > Sign-in method.`
      );
    }
    await recordSecurityAudit('unauthorized_access_attempt', cleanEmail, 'failure', err?.message || 'Login failed');
    throw err;
  }
}

export async function logoutUser() {
  const email = auth.currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;
  await recordSecurityAudit('logout', email, 'success', 'Administrator signed out');
  return await signOut(auth);
}

/**
 * Send Password Reset Email with fallback for ActionCodeSettings
 */
export async function sendAdminPasswordReset(email?: string) {
  const targetEmail = (email || auth.currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL).trim();
  if (!targetEmail) {
    throw new Error('Please provide an email address for password reset.');
  }

  // Attempt with ActionCodeSettings so user is redirected back to CRM app
  let dispatched = false;
  try {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const actionCodeSettings: ActionCodeSettings = {
        url: `${window.location.origin}/?mode=resetPassword`,
        handleCodeInApp: true,
      };
      await sendPasswordResetEmail(auth, targetEmail, actionCodeSettings);
      dispatched = true;
    }
  } catch (err: any) {
    // If domain not whitelisted for continue URL, fall back to standard email
    if (err?.code === 'auth/unauthorized-continue-uri' || err?.code === 'auth/invalid-continue-uri') {
      await sendPasswordResetEmail(auth, targetEmail);
      dispatched = true;
    } else if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(
        `Password reset is blocked because Email/Password Authentication is DISABLED in Firebase project (${firebaseConfig.projectId}). Please enable the Email/Password provider in the Firebase Console.`
      );
    } else {
      throw err;
    }
  }

  if (!dispatched) {
    await sendPasswordResetEmail(auth, targetEmail);
  }

  await recordSecurityAudit('password_reset_dispatched', targetEmail, 'success', 'Password reset email link dispatched');
}

/**
 * Verify password reset code from Firebase email (oobCode)
 */
export async function verifyAdminResetCode(oobCode: string): Promise<string> {
  try {
    return await verifyPasswordResetCode(auth, oobCode);
  } catch (err: any) {
    if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(
        `Email/Password provider is disabled in Firebase project (${firebaseConfig.projectId}). You must enable it in Firebase Console first.`
      );
    } else if (err?.code === 'auth/expired-action-code') {
      throw new Error(
        'This reset code has expired. Firebase generates a new code each time you request a reset. Please request a fresh reset email and use the newest link.'
      );
    } else if (err?.code === 'auth/invalid-action-code') {
      throw new Error(
        'This reset link or code is invalid or has already been used. Please ensure you are copying the full link or newest code from your email.'
      );
    }
    throw err;
  }
}

/**
 * Confirm password reset and apply new password in Firebase Authentication
 */
export async function confirmAdminPasswordReset(oobCode: string, newPassword: string): Promise<void> {
  if (newPassword.length < 10) {
    throw new Error('Password must be at least 10 characters long.');
  }
  try {
    await confirmPasswordReset(auth, oobCode, newPassword);
    const email = auth.currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || 'admin';
    await recordSecurityAudit('password_changed', email, 'success', 'Administrator password reset successfully via reset code');
  } catch (err: any) {
    if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(
        `Email/Password provider is disabled in Firebase project (${firebaseConfig.projectId}). Enable it in Firebase Console.`
      );
    } else if (err?.code === 'auth/expired-action-code') {
      throw new Error('This password reset link has expired. Please request a new one.');
    } else if (err?.code === 'auth/invalid-action-code') {
      throw new Error('This reset link is invalid or already used. Please request a fresh reset link.');
    }
    throw err;
  }
}

export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated user session found.');
  }
  if (newPassword.length < 10) {
    throw new Error('Password must be at least 10 characters long.');
  }

  // Re-authenticate first
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
  await recordSecurityAudit('password_changed', user.email, 'success', 'Administrator password updated securely');
}

export {
  firebaseConfig,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  verifyPasswordResetCode,
  confirmPasswordReset,
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  getMultiFactorResolver,
};
export type { User };
