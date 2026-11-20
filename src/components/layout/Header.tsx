import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  CheckCircle2,
  AlertTriangle,
  User as UserIcon,
  LogIn,
  LogOut,
  Layers,
  ArrowRight,
  Clock,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Client, ClientService, Invoice } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';

interface HeaderProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  activeModule: string;
  onNavigate: (module: string, data?: any) => void;
  urgentRemindersCount: number;
  onToggleMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
  onOpenChatbot?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  clients,
  services,
  invoices,
  activeModule,
  onNavigate,
  urgentRemindersCount,
  onToggleMobileMenu,
  isMobileMenuOpen = false,
  onOpenChatbot,
}) => {
  const { logout, dbConnected, authMode, loginGoogle, isFirebaseAuthed } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut Cmd+K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter search matches across clients, services, and invoices
  const queryLower = searchQuery.trim().toLowerCase();
  const matchingClients = queryLower
    ? clients.filter(
        c =>
          c.companyName?.toLowerCase().includes(queryLower) ||
          c.contactPerson?.toLowerCase().includes(queryLower) ||
          c.email?.toLowerCase().includes(queryLower) ||
          c.phone?.includes(queryLower)
      ).slice(0, 4)
    : [];

  const matchingServices = queryLower
    ? services.filter(
        s =>
          s.serviceName?.toLowerCase().includes(queryLower) ||
          s.clientName?.toLowerCase().includes(queryLower) ||
          s.domainName?.toLowerCase().includes(queryLower) ||
          s.websiteUrl?.toLowerCase().includes(queryLower)
      ).slice(0, 4)
    : [];

  const matchingInvoices = queryLower
    ? invoices.filter(
        inv =>
          inv.invoiceNumber?.toLowerCase().includes(queryLower) ||
          inv.clientName?.toLowerCase().includes(queryLower)
      ).slice(0, 4)
    : [];

  const totalResults = matchingClients.length + matchingServices.length + matchingInvoices.length;

  return (
    <header className="print:hidden h-14 sm:h-16 bg-white dark:bg-[#0F172A] border-b border-[#E2E8F0] dark:border-[#1E293B] px-2.5 sm:px-4 md:px-6 flex items-center justify-between gap-1.5 sm:gap-3 sticky top-0 z-30 shrink-0 transition-colors">
      {/* Brand Title & Mobile Menu Toggle */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5 text-[#0F172A] dark:text-white" /> : <Menu className="w-5 h-5" />}
          </button>
        )}
        <div className="hidden sm:flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#2563EB] items-center justify-center text-white shadow-xs font-bold text-sm sm:text-base shrink-0">
          WT
        </div>
        <div className="hidden sm:block">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm sm:text-base text-[#0F172A] dark:text-white tracking-tight">WebTechnoz CRM</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-[#BFDBFE] dark:border-blue-900/60">
              Agency Edition
            </span>
          </div>
        </div>
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 min-w-0 max-w-none sm:max-w-xs md:max-w-md mx-1 sm:mx-4 md:mx-8 relative" ref={searchRef}>
        <div className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search CRM..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onFocus={() => setIsSearchOpen(true)}
            className="w-full pl-8 sm:pl-9 pr-2 sm:pr-12 py-1.5 min-h-[40px] sm:min-h-[36px] text-base sm:text-sm bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-white placeholder-[#94A3B8] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
          />
          <kbd className="hidden md:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] dark:text-slate-400 bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded">
            ⌘K
          </kbd>
        </div>

        {/* Search Results Dropdown */}
        {isSearchOpen && queryLower && (
          <div className="fixed left-3 right-3 top-[60px] sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-1.5 bg-white dark:bg-[#1E293B] rounded-xl shadow-xl border border-[#E2E8F0] dark:border-[#334155] py-2 max-h-[70dvh] sm:max-h-96 overflow-y-auto z-50">
            {totalResults === 0 ? (
              <div className="px-4 py-6 text-center text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                No records found matching "{searchQuery}"
              </div>
            ) : (
              <div>
                {/* Matching Clients */}
                {matchingClients.length > 0 && (
                  <div className="mb-2">
                    <div className="px-3 py-1 text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">
                      Clients ({matchingClients.length})
                    </div>
                    {matchingClients.map(c => (
                      <button
                        key={c.id}
                        onClick={() => {
                          onNavigate('clients', { selectedClientId: c.id });
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-left hover:bg-[#EFF6FF] dark:hover:bg-[#253247] flex items-center justify-between text-sm sm:text-xs transition-colors cursor-pointer group"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-[#0F172A] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate">{c.companyName}</p>
                          <p className="text-[#64748B] dark:text-[#94A3B8] truncate">{c.contactPerson} · {c.phone}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Matching Services */}
                {matchingServices.length > 0 && (
                  <div className="mb-2 border-t border-[#F1F5F9] dark:border-[#334155] pt-2">
                    <div className="px-3 py-1 text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">
                      Services ({matchingServices.length})
                    </div>
                    {matchingServices.map(s => (
                      <button
                        key={s.id}
                        onClick={() => {
                          onNavigate('services');
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-left hover:bg-[#EFF6FF] dark:hover:bg-[#253247] flex items-center justify-between text-sm sm:text-xs transition-colors cursor-pointer group"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-[#0F172A] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate">{s.serviceName}</p>
                          <p className="text-[#64748B] dark:text-[#94A3B8] truncate">{s.clientName} · {formatCurrency(s.price)}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Matching Invoices */}
                {matchingInvoices.length > 0 && (
                  <div className="border-t border-[#F1F5F9] dark:border-[#334155] pt-2">
                    <div className="px-3 py-1 text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">
                      Invoices ({matchingInvoices.length})
                    </div>
                    {matchingInvoices.map(inv => (
                      <button
                        key={inv.id}
                        onClick={() => {
                          onNavigate('invoices');
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-left hover:bg-[#EFF6FF] dark:hover:bg-[#253247] flex items-center justify-between text-sm sm:text-xs transition-colors cursor-pointer group"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-[#0F172A] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate">{inv.invoiceNumber}</p>
                          <p className="text-[#64748B] dark:text-[#94A3B8] truncate">{inv.clientName} · {formatCurrency(inv.total)}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Actions: Database Status, AI Assistant, Dark Mode Toggle, Reminders Bell, Sign Out */}
      <div className="flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0">
        {/* Dynamic Storage & Auth Status Badge */}
        {isFirebaseAuthed ? (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Firestore Synced</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={async () => {
              try {
                await loginGoogle();
                window.location.reload();
              } catch (e: any) {
                if (e?.code !== 'auth/popup-closed-by-user') {
                  alert(e?.message || 'Google sign-in could not be completed.');
                }
              }
            }}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 transition-colors shadow-2xs cursor-pointer"
            title="Sign in with Google to enable Cloud Firestore sync"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Connect Google (Cloud Sync)</span>
          </button>
        )}

        {/* AI Assistant Quick Launcher */}
        {onOpenChatbot && (
          <button
            onClick={onOpenChatbot}
            className="hidden sm:flex min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-[36px] items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/60 border border-[#BFDBFE]/60 transition-colors cursor-pointer shadow-xs"
            title="Ask WebTechnoz AI Assistant"
            aria-label="Ask WebTechnoz AI Assistant"
          >
            <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <span className="hidden md:inline">AI Assistant</span>
          </button>
        )}

        {/* Dark Mode Toggle Switch */}
        <ThemeToggle />

        {/* Reminders Bell with Counter */}
        <button
          onClick={() => onNavigate('reminders')}
          className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#2563EB] hover:bg-[#EFF6FF] dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Renewal Reminders"
          aria-label="Renewal Reminders"
        >
          <Bell className="w-5 h-5" />
          {urgentRemindersCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-[#DC2626] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 animate-pulse">
              {urgentRemindersCount}
            </span>
          )}
        </button>

        {/* Sign Out Action */}
        <button
          onClick={logout}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};
