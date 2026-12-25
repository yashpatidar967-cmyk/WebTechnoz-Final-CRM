import React, { useState, useEffect } from 'react';
import {
  Lock,
  Mail,
  Key,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Clock,
  ArrowLeft,
  ShieldCheck,
  ExternalLink,
  KeyRound,
  Smartphone,
} from 'lucide-react';
import { Button } from '../ui/Button';
import {
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_ADMIN_EMAIL,
  firebaseConfig,
  sendAdminPasswordReset,
  verifyAdminResetCode,
  confirmAdminPasswordReset,
  checkEmailPasswordProviderStatus,
  recordSecurityAudit,
} from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { DesignStyleSwitcher } from '../ui/DesignStyleSwitcher';
import { ThemeToggle } from '../ui/ThemeToggle';

interface AdminLoginPortalProps {
  onSuccess: (user: any, mfaSatisfied: boolean) => void;
  isSessionLocked?: boolean;
  onUnlockSession?: (password: string) => Promise<boolean>;
}

export const AdminLoginPortal: React.FC<AdminLoginPortalProps> = ({
  onSuccess,
  isSessionLocked = false,
  onUnlockSession,
}) => {
  const {
    loginEmail,
    loginGoogle,
    currentUser,
    pendingMfa,
    verifyTotpLogin,
    cancelPendingMfa,
    authError,
    clearAuthError,
  } = useAuth();
  const { designStyle } = useTheme();

  // TOTP Authenticator App verification step state
  const [totpCode, setTotpCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [verifyingTotp, setVerifyingTotp] = useState(false);

  // Dynamic administrator email with persistence
  const [email, setEmail] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('wt_last_admin_email');
      if (stored && stored.trim()) return stored.trim();
    }
    return DEFAULT_ADMIN_EMAIL;
  });

  // View state: 'login' | 'forgot' | 'reset-code'
  const [activeView, setActiveView] = useState<'login' | 'forgot' | 'reset-code'>('login');

  // Form states
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Provider status check
  const [providerDisabled, setProviderDisabled] = useState(false);
  const [checkingProvider, setCheckingProvider] = useState(false);

  // Forgot password screen states
  const [resetSending, setResetSending] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [resetCooldown, setResetCooldown] = useState(0);

  // In-app Password Reset with code states
  const [rawCodeOrUrl, setRawCodeOrUrl] = useState('');
  const [extractedOobCode, setExtractedOobCode] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [codeVerifiedSuccess, setCodeVerifiedSuccess] = useState(false);

  // Helper to extract oobCode from either raw code or full reset URL
  const extractCode = (input: string): string => {
    const trimmed = input.trim();
    if (!trimmed) return '';
    try {
      if (trimmed.includes('oobCode=')) {
        const url = new URL(trimmed);
        return url.searchParams.get('oobCode') || '';
      }
    } catch {
      const match = trimmed.match(/[?&]oobCode=([^&#]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
    return trimmed;
  };

  // Check URL parameters and Firebase Provider status on mount
  useEffect(() => {
    // 1. Diagnostic: Check if Email/Password provider is enabled in Firebase Console
    checkEmailPasswordProviderStatus().then((status) => {
      setProviderDisabled(!status.enabled);
    });

    // 2. Detect reset link clicked with query params (?mode=resetPassword&oobCode=...)
    try {
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''));
        const code = searchParams.get('oobCode') || hashParams.get('oobCode');
        const mode = searchParams.get('mode') || hashParams.get('mode');

        if (code) {
          setRawCodeOrUrl(code);
          setExtractedOobCode(code);
          setActiveView('reset-code');
          autoVerifyCode(code);
        } else if (mode === 'resetPassword') {
          setActiveView('reset-code');
        }
      }
    } catch (e) {
      console.warn('URL parsing notice:', e);
    }
  }, []);

  const handleRecheckProvider = async () => {
    setCheckingProvider(true);
    setErrorMessage(null);
    try {
      const status = await checkEmailPasswordProviderStatus();
      setProviderDisabled(!status.enabled);
      if (status.enabled) {
        setResetSuccessMessage('Firebase Email/Password provider is active and ready!');
        setTimeout(() => setResetSuccessMessage(null), 4000);
      } else {
        setErrorMessage(
          'Email/Password is still disabled. Make sure to toggle "Enable" and click "Save" in Firebase Console.'
        );
      }
    } finally {
      setCheckingProvider(false);
    }
  };

  const autoVerifyCode = async (code: string) => {
    if (!code) return;
    setVerifyingCode(true);
    setErrorMessage(null);
    try {
      const email = await verifyAdminResetCode(code);
      setVerifiedEmail(email);
      setCodeVerifiedSuccess(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'The reset link has expired or is invalid.');
    } finally {
      setVerifyingCode(false);
    }
  };

  /* =========================================================================
     LOGIN HANDLER (Firebase Auth Single Source of Truth)
     ========================================================================= */
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const targetEmail = email.trim();
    if (!targetEmail) {
      setErrorMessage('Please enter your administrator email.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    try {
      setLoading(true);
      const result = await loginEmail(targetEmail, password);
      if (result.requiresTotp) {
        setTotpCode('');
        setUseBackupCode(false);
        setResetSuccessMessage('Password verified. Enter the 6-digit code from your Authenticator App to continue.');
      } else {
        onSuccess(currentUser || { email: targetEmail }, true);
      }
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('DISABLED') || err?.code === 'auth/operation-not-allowed') {
        setProviderDisabled(true);
        setErrorMessage(
          `Email/Password sign-in is disabled in Firebase project (${firebaseConfig.projectId}). Please enable it in Firebase Console under Authentication > Sign-in method.`
        );
      } else {
        setErrorMessage(err?.message || 'Incorrect password or login credentials. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const result = await loginGoogle();
      if (result.requiresTotp) {
        setTotpCode('');
        setUseBackupCode(false);
        setResetSuccessMessage('Google identity verified. Enter your 6-digit Authenticator App code to continue.');
      } else {
        onSuccess(currentUser || { email: DEFAULT_ADMIN_EMAIL }, true);
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setErrorMessage(err?.message || 'Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetSuccessMessage(null);

    const trimmed = totpCode.trim();
    if (!trimmed) {
      setErrorMessage(
        useBackupCode
          ? 'Please enter one of your 8-character Backup Recovery Codes.'
          : 'Please enter the 6-digit code from your Authenticator App.'
      );
      return;
    }

    try {
      setVerifyingTotp(true);
      await verifyTotpLogin(trimmed);
      setTotpCode('');
      onSuccess(currentUser || { email: pendingMfa?.email || email }, true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Invalid authenticator code. Please try again.');
    } finally {
      setVerifyingTotp(false);
    }
  };

  /* =========================================================================
     FORGOT PASSWORD HANDLER (Official Firebase Auth Reset Email)
     ========================================================================= */
  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetCooldown > 0) return;

    setErrorMessage(null);
    setResetSuccessMessage(null);

    const targetEmail = email.trim();
    if (!targetEmail) {
      setErrorMessage('Please enter your administrator email address.');
      return;
    }

    try {
      setResetSending(true);
      await sendAdminPasswordReset(targetEmail);

      await recordSecurityAudit(
        'password_reset_dispatched',
        targetEmail,
        'success',
        'Administrator requested password reset email via login portal'
      );

      setResetSuccessMessage(
        `Password reset link dispatched to ${targetEmail}! Please check your inbox and spam folder. Note: Firebase generates a single-use code; only the newest email link is valid.`
      );

      // Start 60-second cooldown
      setResetCooldown(60);
      const interval = setInterval(() => {
        setResetCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: any) {
      const code = err?.code || '';
      const msg = err?.message || '';
      if (code === 'auth/operation-not-allowed' || msg.includes('DISABLED')) {
        setProviderDisabled(true);
        setErrorMessage(
          'Password reset cannot be sent because Email/Password Authentication is DISABLED in Firebase project (midyear-yew-dxjsq). You must enable it in Firebase Console first.'
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMessage('Unable to connect. Please check your internet connection.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMessage('Too many login attempts. Please wait before trying again.');
      } else {
        setErrorMessage(err?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setResetSending(false);
    }
  };

  /* =========================================================================
     MANUAL CODE VERIFY HANDLER
     ========================================================================= */
  const handleVerifyPastedCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetSuccessMessage(null);

    const code = extractCode(rawCodeOrUrl);
    if (!code) {
      setErrorMessage('Please paste your reset link or enter your reset code from the email.');
      return;
    }

    setExtractedOobCode(code);
    setVerifyingCode(true);

    try {
      const email = await verifyAdminResetCode(code);
      setVerifiedEmail(email);
      setCodeVerifiedSuccess(true);
      setResetSuccessMessage(`Code verified for ${email}. Please enter your new password below.`);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('DISABLED') || err?.code === 'auth/operation-not-allowed') {
        setProviderDisabled(true);
      }
      setErrorMessage(msg || 'Invalid or expired reset code. Please request a fresh reset link.');
    } finally {
      setVerifyingCode(false);
    }
  };

  /* =========================================================================
     CONFIRM PASSWORD RESET HANDLER
     ========================================================================= */
  const handleConfirmNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!extractedOobCode) {
      setErrorMessage('Missing reset code. Please paste the reset link from your email.');
      return;
    }

    if (!newPassword) {
      setErrorMessage('Please enter a new password.');
      return;
    }

    if (newPassword.length < 10) {
      setErrorMessage('Password must be at least 10 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New passwords do not match. Please re-enter.');
      return;
    }

    try {
      setConfirmingReset(true);
      await confirmAdminPasswordReset(extractedOobCode, newPassword);

      // Clean URL if query parameters were present
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      setResetSuccessMessage('Password changed successfully! You can now log in with your new password.');
      setActiveView('login');
      setPassword('');
      setRawCodeOrUrl('');
      setExtractedOobCode('');
      setVerifiedEmail(null);
      setCodeVerifiedSuccess(false);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('DISABLED') || err?.code === 'auth/operation-not-allowed') {
        setProviderDisabled(true);
      }
      setErrorMessage(msg || 'Failed to update password. The link may have expired.');
    } finally {
      setConfirmingReset(false);
    }
  };

  /* =========================================================================
     SESSION UNLOCK HANDLER
     ========================================================================= */
  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (onUnlockSession) {
      setLoading(true);
      setErrorMessage(null);
      clearAuthError();
      const success = await onUnlockSession(password);
      setLoading(false);
      if (success) {
        setPassword('');
        onSuccess(currentUser || { email }, true);
      } else {
        setErrorMessage('Incorrect password or login credentials. Please try again.');
      }
    }
  };

  return (
    <div
      data-crm-login-bg="true"
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col justify-center items-center p-4 sm:p-6 font-['Inter',sans-serif] relative overflow-hidden"
    >
      {designStyle === 'glass' && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="crm-glass-orb crm-glass-orb-1" />
          <div className="crm-glass-orb crm-glass-orb-2" />
          <div className="crm-glass-orb crm-glass-orb-3" />
        </div>
      )}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <DesignStyleSwitcher variant="header" />
        <ThemeToggle />
      </div>
      <div className="w-full max-w-[460px] relative z-10">
        {/* WebTechnoz Branding Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#2563EB] text-white shadow-md shadow-blue-500/20 mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC] tracking-tight">WebTechnoz CRM</h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1 font-medium">Secure Administrator Login</p>
        </div>

        {/* FIREBASE AUTH ACTION BANNER (When Email/Password Provider is Disabled) */}
        {providerDisabled && (
          <div className="mb-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 text-sm text-amber-950 dark:text-amber-200 shadow-xs space-y-2.5 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-950 dark:text-amber-100 text-base sm:text-sm">
                  Action Required in Firebase Console
                </p>
                <p className="mt-1 text-amber-900/90 dark:text-amber-200/90 leading-relaxed text-sm sm:text-xs">
                  In your Firebase project (<strong>midyear-yew-dxjsq</strong>), the <strong>Email/Password</strong> sign-in provider is currently <strong>disabled</strong>.
                </p>
                <p className="mt-1 text-amber-900/90 dark:text-amber-200/90 leading-relaxed text-sm sm:text-xs">
                  This is why password reset links show <em>"Try resetting your password again / link expired or already used"</em> and passwords cannot be submitted.
                </p>
              </div>
            </div>

            <div className="bg-white/90 dark:bg-slate-900/80 p-3 rounded-lg border border-amber-200 dark:border-amber-800/50 space-y-1.5 text-xs">
              <p className="font-bold text-slate-800 dark:text-slate-200">How to enable in 3 steps:</p>
              <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>
                  Click the <strong>Open Firebase Console</strong> button below.
                </li>
                <li>
                  Under <em>Sign-in providers</em>, click <strong>Email/Password</strong>.
                </li>
                <li>
                  Toggle the first switch <strong>Enable</strong> to ON (blue) and click <strong>Save</strong>.
                </li>
              </ol>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://console.firebase.google.com/project/midyear-yew-dxjsq/authentication/providers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm sm:text-xs shadow-xs transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Open Firebase Console
              </a>
              <button
                type="button"
                onClick={handleRecheckProvider}
                disabled={checkingProvider}
                className="px-3.5 py-2.5 min-h-[44px] rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 hover:bg-amber-100/60 text-amber-950 dark:text-amber-200 font-semibold text-sm sm:text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              >
                <RefreshCw className={`w-4 h-4 ${checkingProvider ? 'animate-spin' : ''}`} />
                {checkingProvider ? 'Checking...' : 'Re-check Status'}
              </button>
            </div>
          </div>
        )}

        {/* Global Success / Feedback Banner */}
        {resetSuccessMessage && (
          <div className="mb-4 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm sm:text-xs font-medium text-[#059669] dark:text-emerald-300 flex items-start gap-2.5 shadow-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>{resetSuccessMessage}</span>
          </div>
        )}

        {/* Global Error Banner */}
        {(errorMessage || authError) && (
          <div className="mb-4 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-sm sm:text-xs font-medium text-[#DC2626] dark:text-red-300 flex items-start gap-2.5 shadow-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <span>{errorMessage || authError}</span>
          </div>
        )}

        {/* Card Container */}
        <div
          data-crm-login-card="true"
          className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl shadow-sm p-5 sm:p-8"
        >
          {/* VIEW 1: SESSION TIMEOUT UNLOCK */}
          {isSessionLocked ? (
            <form onSubmit={handleUnlockSession} className="space-y-4">
              <div className="text-center pb-2">
                <div className="inline-flex p-2.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mb-2 border border-amber-200 dark:border-amber-800">
                  <Clock className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#111827] dark:text-white">Session Locked</h2>
                <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                  Inactive for security. Enter your administrator password to resume.
                </p>
              </div>

              <div>
                <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-white mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter Password"
                    autoFocus
                    className="w-full pl-10 pr-12 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#475569] dark:hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin mx-auto" /> : 'Unlock Session'}
              </Button>
            </form>
          ) : pendingMfa ? (
            /* VIEW 1.5: ENFORCED TWO-FACTOR AUTHENTICATOR APP VERIFICATION (TOTP) */
            <form onSubmit={handleVerifyTotpSubmit} className="space-y-4">
              <div className="text-center pb-1">
                <div className="inline-flex p-3 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 mb-2 border border-purple-200 dark:border-purple-800/60">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#111827] dark:text-white">
                  Two-Factor Verification
                </h2>
                <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  {useBackupCode
                    ? 'Enter one of your single-use 8-character Backup Recovery Codes.'
                    : 'Open Google Authenticator, Authy, or Microsoft Authenticator and enter the 6-digit code for WebTechnoz CRM.'}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                  <Mail className="w-3 h-3 text-[#2563EB] dark:text-blue-400" />
                  <span>{pendingMfa.email}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-white mb-1.5">
                  {useBackupCode ? 'Backup Recovery Code' : '6-Digit Authenticator Code'}
                </label>
                <input
                  type="text"
                  inputMode={useBackupCode ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  maxLength={useBackupCode ? 12 : 6}
                  autoFocus
                  value={totpCode}
                  onChange={(e) => {
                    const val = useBackupCode
                      ? e.target.value.toUpperCase()
                      : e.target.value.replace(/\D/g, '').slice(0, 6);
                    setTotpCode(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={useBackupCode ? 'XXXX-XXXX' : '000000'}
                  className="w-full px-4 py-3.5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                />
              </div>

              <Button
                type="submit"
                disabled={verifyingTotp || (!useBackupCode && totpCode.length < 6)}
                className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all flex items-center justify-center gap-2"
              >
                {verifyingTotp ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Code...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify & Sign In</span>
                  </>
                )}
              </Button>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => {
                    setUseBackupCode(!useBackupCode);
                    setTotpCode('');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {useBackupCode ? 'Use 6-digit Authenticator code instead' : 'Lost phone? Use a Backup Code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotpCode('');
                    setErrorMessage(null);
                    setResetSuccessMessage(null);
                    cancelPendingMfa();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Login</span>
                </button>
              </div>
            </form>
          ) : activeView === 'reset-code' ? (
            /* VIEW 2: SET NEW PASSWORD VIA RESET CODE OR LINK */
            <div className="space-y-4">
              <div className="text-center pb-1">
                <div className="inline-flex p-2.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 mb-2 border border-blue-100 dark:border-blue-900/50">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#111827] dark:text-white">Set New Administrator Password</h2>
                <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Enter or verify your reset link from Firebase, then create your new password.
                </p>
              </div>

              {/* Step A: Reset Link / Code Input (if not verified yet) */}
              {!codeVerifiedSuccess ? (
                <form onSubmit={handleVerifyPastedCode} className="space-y-3 pt-1">
                  <div>
                    <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1.5">
                      Paste Reset Link or Code from Email
                    </label>
                    <textarea
                      rows={2}
                      value={rawCodeOrUrl}
                      onChange={(e) => {
                        setRawCodeOrUrl(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Paste https://midyear-yew-dxjsq.firebaseapp.com/... or the oobCode here"
                      className="w-full p-3 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-xs font-mono text-[#111827] dark:text-slate-200 placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
                    />
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5">
                      You can copy and paste the entire link from your email inbox.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    disabled={verifyingCode || !rawCodeOrUrl.trim()}
                    className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all"
                  >
                    {verifyingCode ? (
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying Code...</span>
                      </div>
                    ) : (
                      'Verify Code & Continue'
                    )}
                  </Button>
                </form>
              ) : (
                /* Step B: New Password Form (When Code is Verified) */
                <form onSubmit={handleConfirmNewPassword} className="space-y-3.5 pt-1">
                  {verifiedEmail && (
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-lg text-sm sm:text-xs text-blue-900 dark:text-blue-300 flex items-center justify-between gap-2">
                      <span className="font-medium truncate">Account: {verifiedEmail}</span>
                      <span className="text-xs font-semibold bg-blue-100 dark:bg-blue-900/80 px-2 py-0.5 rounded text-[#2563EB] dark:text-blue-300 shrink-0">
                        Verified
                      </span>
                    </div>
                  )}

                  {/* New Password */}
                  <div>
                    <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1.5">
                      New Password (min 10 characters)
                    </label>
                    <div className="relative">
                      <Key className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new strong password"
                        required
                        className="w-full pl-10 pr-12 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#475569] dark:hover:text-white cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Key className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        required
                        className="w-full pl-10 pr-12 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#475569] dark:hover:text-white cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={confirmingReset || !newPassword || !confirmPassword}
                    className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all"
                  >
                    {confirmingReset ? (
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Updating Password in Firebase...</span>
                      </div>
                    ) : (
                      'Save Password & Return to Login'
                    )}
                  </Button>
                </form>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('login');
                    setErrorMessage(null);
                    setResetSuccessMessage(null);
                    setCodeVerifiedSuccess(false);
                  }}
                  className="w-full min-h-[44px] py-2 text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Sign In
                </button>
              </div>
            </div>
          ) : activeView === 'forgot' ? (
            /* VIEW 3: FORGOT PASSWORD REQUEST DISPATCH */
            <form onSubmit={handleSendResetEmail} className="space-y-4">
              <div className="text-center pb-1">
                <h2 className="text-lg font-bold text-[#111827] dark:text-white">Reset Your Password</h2>
                <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                  We'll send a secure password reset link to your registered administrator email address.
                </p>
              </div>

              {/* Registered Email Field */}
              <div>
                <label className="block text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1.5">
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@yourclient.com"
                    className="w-full pl-10 pr-3.5 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <Button
                  type="submit"
                  disabled={resetSending || resetCooldown > 0}
                  className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all"
                >
                  {resetSending ? (
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto" />
                  ) : resetCooldown > 0 ? (
                    `Resend in ${resetCooldown}s`
                  ) : (
                    'Send Password Reset Email'
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('login');
                    setErrorMessage(null);
                    setResetSuccessMessage(null);
                  }}
                  className="w-full min-h-[44px] py-2 text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Login
                </button>
              </div>
            </form>
          ) : (
            /* VIEW 4: PRIMARY SECURE ADMINISTRATOR LOGIN */
            <div className="space-y-4">
              {/* Google One-Click Sign-In (Firebase Cloud Auth) */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[46px] py-3 sm:py-2.5 px-4 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[#0F172A] dark:text-white font-semibold rounded-lg text-base sm:text-sm shadow-xs flex items-center justify-center gap-2.5 cursor-pointer transition-all hover:border-[#2563EB]"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Sign in with Google (Firebase Cloud)</span>
                </button>
                <p className="text-xs text-center text-[#64748B] dark:text-slate-400 mt-1.5">
                  Connects to Firebase project <strong>{firebaseConfig.projectId}</strong>
                </p>
              </div>

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E2E8F0] dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white dark:bg-[#0F172A] px-2.5 text-[#94A3B8] font-semibold tracking-wider">
                    or administrator password
                  </span>
                </div>
              </div>

              <form onSubmit={handlePasswordLogin} className="space-y-4">
              {/* Email Address */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200">
                    Administrator Email
                  </label>
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1 font-medium shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                    Client Firebase Auth
                  </span>
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@yourclient.com"
                    className="w-full pl-10 pr-3.5 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
                    aria-label="Administrator Email"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-sm sm:text-xs font-semibold text-[#111827] dark:text-slate-200">
                    Password
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('forgot');
                        setErrorMessage(null);
                        setResetSuccessMessage(null);
                      }}
                      className="text-sm sm:text-xs text-[#2563EB] hover:text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer font-medium min-h-[36px] flex items-center px-1"
                    >
                      Forgot Password?
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Key className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter Password"
                    autoComplete="current-password"
                    autoFocus
                    className={`w-full pl-10 pr-12 py-3 sm:py-2.5 min-h-[46px] bg-white dark:bg-[#1E293B] border rounded-lg text-base sm:text-sm text-[#111827] dark:text-white placeholder-[#94A3B8] focus:outline-none transition-all ${
                      errorMessage
                        ? 'border-[#DC2626] ring-1 ring-[#DC2626]'
                        : 'border-[#E2E8F0] dark:border-[#334155] focus:ring-2 focus:ring-[#2563EB] focus:border-transparent'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#475569] dark:hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Sign In Button */}
              <div className="pt-1">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-3 sm:py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold rounded-lg text-base sm:text-sm shadow-sm cursor-pointer transition-all"
                >
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Authenticating...</span>
                    </div>
                  ) : (
                    'Sign In as Administrator'
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-xs text-[#94A3B8]">
          <p>© {new Date().getFullYear()} WebTechnoz. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};
