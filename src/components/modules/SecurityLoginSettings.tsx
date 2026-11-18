import React, { useState, useEffect } from 'react';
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
  ShieldAlert,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_ADMIN_EMAIL,
  AUTHORIZED_ADMIN_PHONE,
  MASKED_ADMIN_PHONE,
  sendAdminPasswordReset,
  getRecentSecurityAuditLogs,
} from '../../firebase';
import { SecurityAuditLog } from '../../types';

export const SecurityLoginSettings: React.FC = () => {
  const {
    currentUser,
    logout,
    inactivityMinutes,
    setInactivityMinutes,
  } = useAuth();

  const activeAdminEmail = currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;

  // Reset link states
  const [sendingReset, setSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [resetCooldown, setResetCooldown] = useState(0);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadLogs = async () => {
    try {
      setLoadingLogs(true);
      const logs = await getRecentSecurityAuditLogs(15);
      setAuditLogs(logs);
    } catch (e) {
      console.warn('Could not load audit logs:', e);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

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

  return (
    <div className="space-y-6 max-w-4xl text-sm sm:text-xs">
      {/* 1. Administrator Identity Status */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center font-bold text-sm shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Administrator Authentication Status</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                  Active Session
                </span>
              </div>
              <p className="text-[#64748B] text-xs sm:text-[11px] mt-0.5 break-all">
                Authorized identity: <strong className="text-[#0F172A]">{activeAdminEmail}</strong>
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-3.5">
          <div className="p-3 bg-white border border-[#E2E8F0] rounded-lg">
            <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
              <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Email & Password</span>
            </div>
            <p className="text-[#64748B] text-[11px] mt-1">
              Active Firebase provider. Passwords managed through PBKDF2/scrypt.
            </p>
          </div>

          <div className="p-3 bg-white border border-[#E2E8F0] rounded-lg">
            <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Password Authentication</span>
            </div>
            <p className="text-[#64748B] text-[11px] mt-1">
              Restricted master credentials. Zero third-party social login exposure.
            </p>
          </div>

          <div className="p-3 bg-white border border-[#E2E8F0] rounded-lg">
            <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
              <Smartphone className="w-3.5 h-3.5 text-purple-600" />
              <span>Two-Factor Authentication</span>
            </div>
            <p className="text-[#64748B] text-[11px] mt-1 font-mono">
              Enrolled: {MASKED_ADMIN_PHONE}
            </p>
          </div>
        </div>
      </div>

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
