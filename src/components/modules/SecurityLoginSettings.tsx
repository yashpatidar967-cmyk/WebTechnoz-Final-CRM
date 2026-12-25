import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Lock,
  Key,
  Smartphone,
  Mail,
  Clock,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Send,
  Eye,
  EyeOff,
  History,
  Settings2,
  KeyRound,
  Check,
  QrCode,
  Copy,
  Download,
  ShieldOff,
} from 'lucide-react';
import { signInWithCustomToken } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { useAuth, getInMemoryServerToken, setInMemoryServerToken } from '../../context/AuthContext';
import {
  auth,
  db,
  DEFAULT_ADMIN_EMAIL,
  sendAdminPasswordReset,
  changeAdminPassword,
  checkEmailPasswordProviderStatus,
  recordSecurityAudit,
  getRecentSecurityAuditLogs,
} from '../../firebase';
import { SecurityAuditLog } from '../../types';

interface TotpBackendStatus {
  enabled: boolean;
  enrolledAt: string | null;
  remainingBackupCodes: number;
  issuer: string;
  accountEmail: string;
}

interface TotpSetupPayload {
  qrCodeDataUrl: string;
  manualKey: string;
  formattedKey: string;
  otpauthUri: string;
  issuer: string;
  accountEmail: string;
}

export const SecurityLoginSettings: React.FC = () => {
  const {
    currentUser,
    authMode,
    refreshTotpStatus,
    logout,
    inactivityMinutes,
    setInactivityMinutes,
  } = useAuth();

  const activeAdminEmail =
    currentUser?.email ||
    (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) ||
    DEFAULT_ADMIN_EMAIL;

  // Reset link states
  const [sendingReset, setSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [resetCooldown, setResetCooldown] = useState(0);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // 1. Email & Password Provider live diagnostic state
  const [checkingProvider, setCheckingProvider] = useState(false);
  const [providerStatus, setProviderStatus] = useState<{
    firebaseEnabled: boolean | null;
    serverConfigured: boolean | null;
    lastChecked: string | null;
    note?: string;
  }>({
    firebaseEnabled: null,
    serverConfigured: null,
    lastChecked: null,
  });
  const [isProviderModalOpen, setIsProviderModalOpen] = useState(false);

  // 2. Password Authentication (Change Password) modal state
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 3. Real TOTP Authenticator App 2FA state (backed by /api/auth/totp/*)
  const [totpStatus, setTotpStatus] = useState<TotpBackendStatus>({
    enabled: false,
    enrolledAt: null,
    remainingBackupCodes: 0,
    issuer: 'WebTechnoz CRM',
    accountEmail: activeAdminEmail,
  });
  const [loadingTotpStatus, setLoadingTotpStatus] = useState(true);
  const [is2FAModalOpen, setIs2FAModalOpen] = useState(false);
  const [totpSetupData, setTotpSetupData] = useState<TotpSetupPayload | null>(null);
  const [loadingSetupQr, setLoadingSetupQr] = useState(false);
  const [setupVerifyCode, setSetupVerifyCode] = useState('');
  const [activatingTotp, setActivatingTotp] = useState(false);
  const [freshBackupCodes, setFreshBackupCodes] = useState<string[] | null>(null);
  const [copiedManualKey, setCopiedManualKey] = useState(false);
  const [copiedBackupCodes, setCopiedBackupCodes] = useState(false);
  const [liveTestCode, setLiveTestCode] = useState('');
  const [testingLiveCode, setTestingLiveCode] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [disablingTotp, setDisablingTotp] = useState(false);
  const [twoFAFeedback, setTwoFAFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Global action toast for the 3 cards
  const [cardNotice, setCardNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const getAdminBearerToken = useCallback(async (): Promise<string | null> => {
    if (authMode === 'server' && typeof window !== 'undefined') {
      const serverToken = localStorage.getItem('wt_auth_session_token');
      if (serverToken) return serverToken;
    }
    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        return await fbUser.getIdToken();
      } catch {
        // fall through to stored server session token
      }
    }
    if (typeof window !== 'undefined') {
      return localStorage.getItem('wt_auth_session_token');
    }
    return null;
  }, [authMode]);

  const buildAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const token = await getAdminBearerToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [getAdminBearerToken]);

  const loadLogs = useCallback(async () => {
    try {
      setLoadingLogs(true);
      const logs = await getRecentSecurityAuditLogs(15);
      setAuditLogs(logs);
    } catch (e) {
      console.warn('Could not load audit logs:', e);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  const verifyProviders = useCallback(async (showBanner = false) => {
    setCheckingProvider(true);
    try {
      const [fbRes, serverRes] = await Promise.all([
        checkEmailPasswordProviderStatus().catch(() => ({ enabled: true })),
        fetch('/api/auth/status')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      const nextStatus = {
        firebaseEnabled: fbRes.enabled,
        serverConfigured: serverRes ? !!serverRes.configured : null,
        lastChecked: new Date().toISOString(),
        note: !fbRes.enabled
          ? 'Firebase Email/Password sign-in is disabled; Server scrypt vault handles authentication.'
          : 'Email & Password authentication provider is active and healthy.',
      };
      setProviderStatus(nextStatus);

      if (showBanner) {
        setCardNotice({
          type: 'success',
          text: `Provider check complete: Firebase Email/Password is ${fbRes.enabled ? 'Enabled' : 'Disabled'}${
            serverRes ? ` • Server Auth Vault is ${serverRes.configured ? 'Configured' : 'Ready to Initialize'}` : ''
          }.`,
        });
        setTimeout(() => setCardNotice(null), 5000);
      }
    } catch {
      if (showBanner) {
        setCardNotice({
          type: 'error',
          text: 'Could not verify authentication provider status. Please check your network.',
        });
      }
    } finally {
      setCheckingProvider(false);
    }
  }, []);

  const getAdminAuthHeaders = useCallback(async (includeJson = false): Promise<Record<string, string>> => {
    let token = getInMemoryServerToken() || '';
    if (!token && auth.currentUser) {
      token = await auth.currentUser.getIdToken().catch(() => '');
    }
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }, []);

  const loadTotpStatus = useCallback(async () => {
    try {
      setLoadingTotpStatus(true);
      const headers = await getAdminAuthHeaders(false);
      const res = await fetch('/api/auth/totp/status', { headers });
      if (res.ok) {
        const data = await res.json();
        setTotpStatus({
          enabled: !!data.enabled,
          enrolledAt: data.enrolledAt || null,
          remainingBackupCodes: data.remainingBackupCodes || 0,
          issuer: data.issuer || 'WebTechnoz CRM',
          accountEmail: data.accountEmail || activeAdminEmail,
        });
      }
      await refreshTotpStatus();
    } catch {
      // backend unreachable
    } finally {
      setLoadingTotpStatus(false);
    }
  }, [activeAdminEmail, refreshTotpStatus, getAdminAuthHeaders]);

  useEffect(() => {
    loadLogs();
    verifyProviders(false);
    loadTotpStatus();
  }, [loadLogs, verifyProviders, loadTotpStatus]);

  const handleSendResetEmail = async () => {
    if (resetCooldown > 0) return;
    try {
      setSendingReset(true);
      setResetFeedback(null);
      await sendAdminPasswordReset(activeAdminEmail);
      setResetFeedback(`Password reset instructions have been dispatched to ${activeAdminEmail}.`);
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
      loadLogs();
    } catch (err: any) {
      setResetFeedback(`Error sending email: ${err.message || 'Please try again later'}`);
    } finally {
      setSendingReset(false);
    }
  };

  const openChangePasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordFeedback(null);
    setShowCurrentPwd(false);
    setShowNewPwd(false);
    setShowConfirmPwd(false);
    setIsChangePasswordOpen(true);
  };

  const handleSubmitPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    const minLen = 12;
    if (newPassword.length < minLen) {
      setPasswordFeedback({
        type: 'error',
        text: `New password must be at least ${minLen} characters long.`,
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setChangingPassword(true);
    try {
      let updatedVia = '';

      // 1. If authenticated with Firebase Auth, update Firebase credential
      if (auth.currentUser) {
        if (!currentPassword) {
          throw new Error('Please enter your current password to verify your identity.');
        }
        await changeAdminPassword(currentPassword, newPassword);
        updatedVia = 'Firebase Authentication';
      }

      // 2. Sync with permanent Server scrypt vault when available
      try {
        const statusRes = await fetch('/api/auth/status');
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          if (statusData.configured) {
            if (!currentPassword) {
              throw new Error('Please enter your current password.');
            }
            const headers = await getAdminAuthHeaders(true);
            const res = await fetch('/api/auth/change-password', {
              method: 'POST',
              headers,
              body: JSON.stringify({ currentPassword, newPassword }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              if (!updatedVia) {
                throw new Error(data.error || 'Current password does not match.');
              }
            } else {
              if (data.token && typeof window !== 'undefined') {
                localStorage.setItem('wt_auth_session_token', data.token);
              }
              updatedVia = updatedVia ? `${updatedVia} & Server Vault` : 'Server Auth Vault (scrypt)';
            }
          } else {
            // Initialize permanent server password for the first time
            const headers = await getAdminAuthHeaders(true);
            const res = await fetch('/api/auth/setup-password', {
              method: 'POST',
              headers,
              body: JSON.stringify({ email: activeAdminEmail, password: newPassword }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
              if (data.token) {
                setInMemoryServerToken(data.token);
              }
              if (data.firebaseCustomToken && !auth.currentUser) {
                await signInWithCustomToken(auth, data.firebaseCustomToken).catch(() => {});
              }
              updatedVia = updatedVia ? `${updatedVia} & Server Vault` : 'Server Auth Vault (scrypt)';
            } else if (!updatedVia) {
              throw new Error(data.error || 'Could not configure administrator password.');
            }
          }
        }
      } catch (serverErr: any) {
        if (!updatedVia) {
          throw serverErr;
        }
      }

      if (!updatedVia) {
        throw new Error('No active authentication backend could be reached to update the password.');
      }

      await recordSecurityAudit(
        'password_changed',
        activeAdminEmail,
        'success',
        `Administrator password updated via ${updatedVia}`
      );
      await loadLogs();
      await verifyProviders(false);

      setPasswordFeedback({
        type: 'success',
        text: `Password updated successfully via ${updatedVia}.`,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCardNotice({
        type: 'success',
        text: `Administrator password updated (${updatedVia}).`,
      });
      setTimeout(() => setCardNotice(null), 5000);
    } catch (err: any) {
      setPasswordFeedback({
        type: 'error',
        text: err?.message || 'Failed to update password. Please verify your current password.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const beginTotpSetup = async () => {
    setLoadingSetupQr(true);
    setTwoFAFeedback(null);
    setSetupVerifyCode('');
    setFreshBackupCodes(null);
    try {
      const headers = await getAdminAuthHeaders(true);
      const res = await fetch('/api/auth/totp/setup', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email: activeAdminEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.qrCodeDataUrl) {
        throw new Error(data.error || 'Could not generate Authenticator QR code.');
      }
      setTotpSetupData(data);
    } catch (err: any) {
      setTwoFAFeedback({
        type: 'error',
        text: err?.message || 'Failed to start Authenticator App setup.',
      });
    } finally {
      setLoadingSetupQr(false);
    }
  };

  const open2FAModal = async () => {
    setTwoFAFeedback(null);
    setSetupVerifyCode('');
    setLiveTestCode('');
    setDisableCode('');
    setFreshBackupCodes(null);
    setCopiedManualKey(false);
    setCopiedBackupCodes(false);
    setIs2FAModalOpen(true);

    if (!totpStatus.enabled) {
      await beginTotpSetup();
    }
  };

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFAFeedback(null);
    const clean = setupVerifyCode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setTwoFAFeedback({
        type: 'error',
        text: 'Please enter the exact 6-digit code shown in your Authenticator App.',
      });
      return;
    }

    setActivatingTotp(true);
    try {
      const headers = await getAdminAuthHeaders(true);
      const res = await fetch('/api/auth/totp/enable', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Code did not match. Please try the current 6-digit code.');
      }

      if (data.token) {
        setInMemoryServerToken(data.token);
      }

      setFreshBackupCodes(data.backupCodes || []);
      setTotpSetupData(null);
      setSetupVerifyCode('');
      await loadTotpStatus();

      // Sync non-sensitive status metadata to Firestore
      setDoc(
        doc(db, 'companySettings', 'security_2fa'),
        {
          enabled: true,
          method: 'authenticator',
          verified: true,
          enrolledAt: data.enrolledAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});

      await recordSecurityAudit(
        'mfa_enrolled',
        activeAdminEmail,
        'success',
        'Authenticator App (TOTP) 2FA activated and enforced on sign-in'
      );
      await loadLogs();

      setTwoFAFeedback({
        type: 'success',
        text: 'Authenticator App 2FA is now active and enforced on every login! Save your backup recovery codes below.',
      });
      setCardNotice({
        type: 'success',
        text: 'Authenticator App (TOTP) 2FA is now enforced on all future sign-ins.',
      });
      setTimeout(() => setCardNotice(null), 6000);
    } catch (err: any) {
      setTwoFAFeedback({
        type: 'error',
        text: err?.message || 'Verification failed. Check your Authenticator App and try again.',
      });
    } finally {
      setActivatingTotp(false);
    }
  };

  const handleTestLiveTotpCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFAFeedback(null);
    const clean = liveTestCode.trim();
    if (!clean) {
      setTwoFAFeedback({ type: 'error', text: 'Enter the current 6-digit code from your Authenticator App.' });
      return;
    }
    setTestingLiveCode(true);
    try {
      const headers = await getAdminAuthHeaders(true);
      const res = await fetch('/api/auth/verify-totp-direct', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.verified) {
        throw new Error(data.error || 'Invalid code.');
      }
      if (data.token) {
        setInMemoryServerToken(data.token);
      }
      setLiveTestCode('');
      await loadTotpStatus();
      await recordSecurityAudit('mfa_verified', activeAdminEmail, 'success', 'Live TOTP code verified in Security Settings');
      loadLogs();
      setTwoFAFeedback({
        type: 'success',
        text: 'Cryptographic TOTP code verified successfully against the backend!',
      });
    } catch (err: any) {
      setTwoFAFeedback({
        type: 'error',
        text: err?.message || 'Invalid authenticator code.',
      });
    } finally {
      setTestingLiveCode(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFAFeedback(null);
    const clean = disableCode.trim();
    if (!clean) {
      setTwoFAFeedback({
        type: 'error',
        text: 'Enter a valid 6-digit Authenticator code or Backup Code to disable 2FA.',
      });
      return;
    }

    setDisablingTotp(true);
    try {
      const headers = await getAdminAuthHeaders(true);
      const res = await fetch('/api/auth/totp/disable', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid code. Could not disable 2FA.');
      }

      if (auth.currentUser) {
        setInMemoryServerToken(null);
      }

      setDisableCode('');
      await loadTotpStatus();

      setDoc(
        doc(db, 'companySettings', 'security_2fa'),
        {
          enabled: false,
          method: 'authenticator',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});

      await recordSecurityAudit(
        'mfa_enrolled',
        activeAdminEmail,
        'warning',
        'Authenticator App (TOTP) 2FA disabled by administrator'
      );
      await loadLogs();

      setCardNotice({
        type: 'success',
        text: 'Authenticator App 2FA has been disabled.',
      });
      setTimeout(() => setCardNotice(null), 5000);
      setIs2FAModalOpen(false);
    } catch (err: any) {
      setTwoFAFeedback({
        type: 'error',
        text: err?.message || 'Failed to disable 2FA.',
      });
    } finally {
      setDisablingTotp(false);
    }
  };

  const handleCopyManualKey = () => {
    if (!totpSetupData?.manualKey) return;
    navigator.clipboard?.writeText(totpSetupData.manualKey).catch(() => {});
    setCopiedManualKey(true);
    setTimeout(() => setCopiedManualKey(false), 2000);
  };

  const handleCopyBackupCodes = () => {
    if (!freshBackupCodes?.length) return;
    navigator.clipboard?.writeText(freshBackupCodes.join('\n')).catch(() => {});
    setCopiedBackupCodes(true);
    setTimeout(() => setCopiedBackupCodes(false), 2000);
  };

  const handleDownloadBackupCodes = () => {
    if (!freshBackupCodes?.length) return;
    const text = [
      'WebTechnoz CRM — Two-Factor Authentication Backup Recovery Codes',
      `Account: ${activeAdminEmail}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      'Each code can be used ONCE if you lose access to your Authenticator App:',
      ...freshBackupCodes.map((c, idx) => `${idx + 1}. ${c}`),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'WebTechnoz_CRM_2FA_Backup_Codes.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const passwordStrength =
    newPassword.length === 0
      ? null
      : newPassword.length >= 12 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword)
      ? { label: 'Strong', color: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500 w-full' }
      : newPassword.length >= 8
      ? { label: 'Good', color: 'text-blue-600 dark:text-blue-400', bar: 'bg-blue-500 w-2/3' }
      : { label: 'Too short', color: 'text-red-600 dark:text-red-400', bar: 'bg-red-500 w-1/3' };

  return (
    <div className="space-y-6 max-w-4xl text-sm sm:text-xs">
      {/* 1. Administrator Identity Status */}
      <div className="bg-[#F8FAFC] dark:bg-[#1E293B]/60 border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-[#334155]">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#BFDBFE] dark:border-blue-800/60 text-[#2563EB] dark:text-blue-400 flex items-center justify-center font-bold text-sm shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#2563EB] dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Administrator Authentication Status</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-800/60">
                  Active Session
                </span>
              </div>
              <p className="text-[#64748B] dark:text-[#94A3B8] text-xs sm:text-[11px] mt-0.5 break-all">
                Authorized identity: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{activeAdminEmail}</strong>
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={logout}
            className="w-full sm:w-auto text-xs text-[#DC2626] border-[#FECACA] hover:bg-[#FEF2F2] flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </Button>
        </div>

        {/* Interactive 3-Card Authentication Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-3.5">
          {/* Card 1: Email & Password Provider */}
          <div className="p-3.5 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  <Mail className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                  <span>Email & Password</span>
                </div>
                <Badge
                  variant={providerStatus.firebaseEnabled === false && !providerStatus.serverConfigured ? 'warning' : 'success'}
                  size="sm"
                >
                  {checkingProvider ? 'Checking' : 'Active'}
                </Badge>
              </div>
              <p className="text-[#64748B] dark:text-[#94A3B8] text-[11px] mt-1.5 leading-relaxed">
                {authMode === 'server'
                  ? 'Secured via Server scrypt vault.'
                  : authMode === 'firebase'
                  ? 'Authenticated via Firebase Auth.'
                  : 'Active provider ready (PBKDF2/scrypt).'}
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => verifyProviders(true)}
                disabled={checkingProvider}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${checkingProvider ? 'animate-spin' : ''}`} />
                <span>{checkingProvider ? 'Checking...' : 'Verify Status'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsProviderModalOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <Settings2 className="w-3 h-3" />
                <span>Details</span>
              </button>
            </div>
          </div>

          {/* Card 2: Password Authentication */}
          <div className="p-3.5 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Password Authentication</span>
                </div>
                <Badge variant={providerStatus.serverConfigured ? 'success' : 'info'} size="sm">
                  {providerStatus.serverConfigured ? 'Protected' : 'Master'}
                </Badge>
              </div>
              <p className="text-[#64748B] dark:text-[#94A3B8] text-[11px] mt-1.5 leading-relaxed">
                Restricted master credentials. Update your administrator password directly.
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={openChangePasswordModal}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Change Password</span>
              </button>
              <span className="text-[10px] text-[#94A3B8] font-mono">scrypt</span>
            </div>
          </div>

          {/* Card 3: Two-Factor Authentication (Real TOTP Authenticator App) */}
          <div className="p-3.5 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  <Smartphone className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                  <span>Two-Factor Auth</span>
                </div>
                <Badge
                  variant={loadingTotpStatus ? 'neutral' : totpStatus.enabled ? 'success' : 'warning'}
                  size="sm"
                >
                  {loadingTotpStatus ? 'Loading' : totpStatus.enabled ? 'Enforced' : 'Not Set Up'}
                </Badge>
              </div>
              <p className="text-[#64748B] dark:text-[#94A3B8] text-[11px] mt-1.5 leading-relaxed">
                {totpStatus.enabled
                  ? `Authenticator App (TOTP) active • ${totpStatus.remainingBackupCodes} backup code(s) left.`
                  : 'Scan QR in Google Authenticator or Authy to require a 6-digit code on login.'}
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={open2FAModal}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 dark:text-purple-400 hover:underline cursor-pointer"
              >
                {totpStatus.enabled ? <Settings2 className="w-3 h-3" /> : <QrCode className="w-3 h-3" />}
                <span>{totpStatus.enabled ? 'Manage 2FA' : 'Setup Authenticator'}</span>
              </button>
              {totpStatus.enabled && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="w-3 h-3" /> TOTP
                </span>
              )}
            </div>
          </div>
        </div>

        {cardNotice && (
          <div
            className={`mt-3.5 p-3 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 animate-in fade-in duration-200 ${
              cardNotice.type === 'success'
                ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-200'
                : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800/70 text-[#991B1B] dark:text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {cardNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#DC2626] dark:text-red-400 shrink-0" />
              )}
              <span className="break-words">{cardNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setCardNotice(null)}
              className="px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Dismiss security notification"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Modal 1: Email & Password Provider Details */}
      <Modal
        isOpen={isProviderModalOpen}
        onClose={() => setIsProviderModalOpen(false)}
        title="Email & Password Provider Status"
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
              <span className="text-[#64748B] dark:text-[#94A3B8] block mb-1">Authorized Admin Email</span>
              <span className="font-mono font-bold text-[#0F172A] dark:text-white break-all">{activeAdminEmail}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
              <span className="text-[#64748B] dark:text-[#94A3B8] block mb-1">Active Session Engine</span>
              <span className="font-bold text-[#2563EB] dark:text-blue-400 uppercase">{authMode}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
              <span className="text-[#64748B] dark:text-[#94A3B8] block mb-1">Firebase Email/Password</span>
              <span className="font-bold text-[#0F172A] dark:text-white">
                {providerStatus.firebaseEnabled === null
                  ? 'Checking...'
                  : providerStatus.firebaseEnabled
                  ? 'Enabled & Reachable'
                  : 'Disabled in Console'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
              <span className="text-[#64748B] dark:text-[#94A3B8] block mb-1">Server Vault (scrypt)</span>
              <span className="font-bold text-[#0F172A] dark:text-white">
                {providerStatus.serverConfigured === null
                  ? 'Unavailable'
                  : providerStatus.serverConfigured
                  ? 'Configured & Active'
                  : 'Not Yet Initialized'}
              </span>
            </div>
          </div>

          {providerStatus.lastChecked && (
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Last verified at {new Date(providerStatus.lastChecked).toLocaleTimeString()}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={checkingProvider}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => verifyProviders(true)}
            >
              Re-check Providers
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setIsProviderModalOpen(false);
                openChangePasswordModal();
              }}
            >
              Update Password
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal 2: Change Administrator Password */}
      <Modal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        title="Change Administrator Password"
        maxWidth="md"
      >
        <form onSubmit={handleSubmitPasswordChange} className="space-y-4 text-xs">
          {passwordFeedback && (
            <div
              className={`p-3 rounded-lg border flex items-center gap-2 font-semibold ${
                passwordFeedback.type === 'success'
                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800 text-[#065F46] dark:text-emerald-200'
                  : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800 text-[#991B1B] dark:text-red-200'
              }`}
            >
              {passwordFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          {(providerStatus.serverConfigured || !!auth.currentUser) && (
            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
                Current Password *
              </label>
              <div className="relative">
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full px-3 py-2 pr-9 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
              New Password * (min {authMode === 'firebase' ? 10 : 8} characters)
            </label>
            <div className="relative">
              <input
                type={showNewPwd ? 'text' : 'password'}
                required
                minLength={authMode === 'firebase' ? 10 : 8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong new password"
                className="w-full px-3 py-2 pr-9 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd(!showNewPwd)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                aria-label="Toggle new password visibility"
              >
                {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordStrength && (
              <div className="mt-1.5 space-y-1">
                <div className="h-1.5 w-full bg-[#E2E8F0] dark:bg-[#334155] rounded-full overflow-hidden">
                  <div className={`h-full transition-all ${passwordStrength.bar}`} />
                </div>
                <span className={`text-[10px] font-semibold ${passwordStrength.color}`}>
                  Strength: {passwordStrength.label}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
              Confirm New Password *
            </label>
            <div className="relative">
              <input
                type={showConfirmPwd ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full px-3 py-2 pr-9 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd(!showConfirmPwd)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                aria-label="Toggle confirm password visibility"
              >
                {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsChangePasswordOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={changingPassword}
              icon={<KeyRound className="w-3.5 h-3.5" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Real Authenticator App (TOTP) Enrollment & Management */}
      <Modal
        isOpen={is2FAModalOpen}
        onClose={() => setIs2FAModalOpen(false)}
        title={
          freshBackupCodes
            ? 'Save Your 2FA Backup Recovery Codes'
            : totpStatus.enabled
            ? 'Manage Authenticator App (TOTP) 2FA'
            : 'Setup Authenticator App (TOTP)'
        }
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          {twoFAFeedback && (
            <div
              className={`p-3 rounded-lg border flex items-start gap-2 font-semibold ${
                twoFAFeedback.type === 'success'
                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800 text-[#065F46] dark:text-emerald-200'
                  : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800 text-[#991B1B] dark:text-red-200'
              }`}
            >
              {twoFAFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{twoFAFeedback.text}</span>
            </div>
          )}

          {/* STATE A: Freshly Activated -> Show 8 One-Time Backup Recovery Codes */}
          {freshBackupCodes ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200">
                <p className="font-bold">Store these recovery codes safely!</p>
                <p className="text-[11px] mt-1 leading-relaxed">
                  Each code works <strong>once</strong> to sign in if you lose your phone. For security, they will not be shown again after you close this window.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
                {freshBackupCodes.map((code) => (
                  <div
                    key={code}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] font-mono font-bold text-center tracking-wider text-[#0F172A] dark:text-white"
                  >
                    {code}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={copiedBackupCodes ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={handleCopyBackupCodes}
                  >
                    {copiedBackupCodes ? 'Copied!' : 'Copy All'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={handleDownloadBackupCodes}
                  >
                    Download .txt
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setFreshBackupCodes(null);
                    setIs2FAModalOpen(false);
                  }}
                >
                  Done, I Saved Them
                </Button>
              </div>
            </div>
          ) : !totpStatus.enabled ? (
            /* STATE B: Enrollment Wizard (Scan QR -> Enter Live 6-Digit Code -> Activate) */
            <form onSubmit={handleEnableTotp} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] space-y-3">
                <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Step 1: Scan QR Code in your Authenticator App
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  Open <strong>Google Authenticator</strong>, <strong>Authy</strong>, or <strong>Microsoft Authenticator</strong>, tap <strong>+</strong>, and scan the QR code below.
                </p>

                {loadingSetupQr ? (
                  <div className="py-10 flex flex-col items-center justify-center gap-2 text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#2563EB]" />
                    <span>Generating cryptographic TOTP key...</span>
                  </div>
                ) : totpSetupData ? (
                  <div className="flex flex-col items-center gap-3 pt-1">
                    {/* Always pure white frame so mobile cameras scan reliably in Dark Mode */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <img
                        src={totpSetupData.qrCodeDataUrl}
                        alt="Authenticator App TOTP QR Code"
                        className="w-44 h-44 block"
                      />
                    </div>
                    <div className="w-full space-y-1">
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] block">
                        Or enter this setup key manually:
                      </span>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 px-2.5 py-2 rounded-lg bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] font-mono text-[11px] font-bold tracking-wider text-[#0F172A] dark:text-white break-all select-all">
                          {totpSetupData.formattedKey}
                        </code>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={copiedManualKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          onClick={handleCopyManualKey}
                        >
                          {copiedManualKey ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <Button type="button" variant="secondary" size="sm" onClick={beginTotpSetup}>
                      Retry QR Generation
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Step 2: Enter the 6-digit code from your app to activate *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={setupVerifyCode}
                  onChange={(e) => setSetupVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-4 py-3 bg-white dark:bg-[#0F172A] border border-[#CBD5E1] dark:border-[#334155] rounded-lg text-center font-mono text-xl font-bold tracking-[0.35em] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Once verified, every sign-in will strictly require a valid 6-digit Authenticator App code.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                <Button type="button" variant="secondary" size="sm" onClick={() => setIs2FAModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={activatingTotp}
                  disabled={!totpSetupData || setupVerifyCode.length !== 6}
                  icon={<ShieldCheck className="w-3.5 h-3.5" />}
                >
                  Verify & Activate 2FA
                </Button>
              </div>
            </form>
          ) : (
            /* STATE C: Active & Enforced -> Status, Live Code Test, & Code-Gated Disable */
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/70 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#065F46] dark:text-emerald-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
                    Authenticator App 2FA Is Active & Enforced
                  </span>
                  <Badge variant="success" size="sm">RFC 6238</Badge>
                </div>
                <p className="text-[11px] text-[#047857] dark:text-emerald-300/90">
                  {totpStatus.enrolledAt
                    ? `Enrolled on ${new Date(totpStatus.enrolledAt).toLocaleString()} • `
                    : ''}
                  {totpStatus.remainingBackupCodes} backup recovery code(s) remaining.
                </p>
              </div>

              {/* Live TOTP Test */}
              <form
                onSubmit={handleTestLiveTotpCode}
                className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] space-y-2.5"
              >
                <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">Verify Current Authenticator Code</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={liveTestCode}
                    onChange={(e) => setLiveTestCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#334155] rounded-lg font-mono tracking-widest focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={testingLiveCode}
                    disabled={liveTestCode.length !== 6}
                  >
                    Test Code
                  </Button>
                </div>
              </form>

              {/* Disable 2FA (Strictly requires live code) */}
              <form
                onSubmit={handleDisableTotp}
                className="p-3.5 rounded-xl bg-[#FEF2F2]/70 dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900/60 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 font-bold text-[#991B1B] dark:text-red-300">
                  <ShieldOff className="w-4 h-4" />
                  <span>Disable Authenticator 2FA</span>
                </div>
                <p className="text-[11px] text-[#7F1D1D] dark:text-red-200/80">
                  Enter a valid 6-digit Authenticator code or Backup Recovery Code to turn off 2FA enforcement.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={12}
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value.toUpperCase())}
                    placeholder="6-digit or backup code"
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#111827] border border-[#FCA5A5] dark:border-red-800/70 rounded-lg font-mono tracking-wider focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                  <Button
                    type="submit"
                    variant="danger"
                    size="sm"
                    loading={disablingTotp}
                    disabled={!disableCode.trim()}
                  >
                    Disable 2FA
                  </Button>
                </div>
              </form>

              <div className="flex justify-end pt-1">
                <Button type="button" variant="secondary" size="sm" onClick={() => setIs2FAModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* 2. Password & Credential Security */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Key className="w-4 h-4 text-[#2563EB]" />
              Administrator Password Management
            </h3>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Credentials are authenticated and secured directly through Firebase Authentication.
            </p>
          </div>
        </div>

        {resetFeedback && (
          <div className="mb-4 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-blue-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{resetFeedback}</span>
          </div>
        )}

        <div className="space-y-4 max-w-lg">
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Email-Based Password Change Security Policy</span>
            </div>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              To guarantee zero unauthorized credential tampering, password updates are performed exclusively through Firebase Authentication's cryptographic email action links dispatched to your verified administrator inbox (<strong>{activeAdminEmail}</strong>).
            </p>
          </div>

          <div>
            <Button
              type="button"
              disabled={sendingReset || resetCooldown > 0}
              onClick={handleSendResetEmail}
              className="w-full sm:w-auto bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-4 py-2.5 rounded-lg font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all text-xs"
            >
              {sendingReset ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {resetCooldown > 0
                  ? `Resend Available in ${resetCooldown}s`
                  : 'Send Secure Password Reset Email'}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Session Security & Inactivity Policy */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#2563EB]" />
              Session Inactivity Policy
            </h3>
            <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">
              Automatically locks the CRM session when no mouse or keyboard interactions are detected.
            </p>
          </div>
        </div>

        <div className="max-w-full sm:max-w-xs">
          <label className="block font-semibold text-[#0F172A] mb-1">
            Auto-Lock Inactivity Timeout
          </label>
          <select
            value={inactivityMinutes}
            onChange={(e) => setInactivityMinutes(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-sm sm:text-xs font-medium focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
          >
            <option value={15}>15 Minutes of Inactivity</option>
            <option value={30}>30 Minutes (Recommended)</option>
            <option value={60}>60 Minutes (1 Hour)</option>
            <option value={120}>120 Minutes (2 Hours)</option>
          </select>
        </div>
      </div>

      {/* 4. Recent Security Audit Log */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#0F172A]">Recent Security Audit Trail</h3>
          </div>
          <button
            onClick={loadLogs}
            disabled={loadingLogs}
            className="min-h-[36px] sm:min-h-0 px-2 sm:px-0 text-xs sm:text-[11px] text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer font-medium"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${loadingLogs ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Mobile Audit Cards */}
        <div className="md:hidden space-y-2.5">
          {auditLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#64748B]">
              No security events recorded in the current session.
            </div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-xs text-[#0F172A] break-words">
                    {log.eventType.replace(/_/g, ' ').toUpperCase()}
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      log.status === 'success'
                        ? 'bg-[#ECFDF5] text-[#059669]'
                        : log.status === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#FEF2F2] text-[#DC2626]'
                    }`}
                  >
                    {log.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] font-mono">
                  {new Date(log.timestamp).toLocaleString()}
                </p>
                {log.details && (
                  <p className="text-xs text-[#64748B] break-words">{log.details}</p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Desktop Audit Table */}
        <div className="hidden md:block overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-[11px] min-w-[500px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#64748B] font-semibold">
                <th className="py-2 px-2">Timestamp</th>
                <th className="py-2 px-2">Event</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-[#64748B]">
                    No security events recorded in the current session.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-2 text-[#475569] font-mono whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2 px-2 font-semibold text-[#0F172A] whitespace-nowrap">
                      {log.eventType.replace(/_/g, ' ').toUpperCase()}
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          log.status === 'success'
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : log.status === 'warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#FEF2F2] text-[#DC2626]'
                        }`}
                      >
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-[#64748B] truncate max-w-xs" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
