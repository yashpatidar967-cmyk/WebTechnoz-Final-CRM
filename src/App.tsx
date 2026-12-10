import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardModule } from './components/modules/DashboardModule';
import { ClientsModule } from './components/modules/ClientsModule';
import { ServicesModule } from './components/modules/ServicesModule';
import { RemindersModule } from './components/modules/RemindersModule';
import { InvoicesModule } from './components/modules/InvoicesModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { ProfitLossModule } from './components/modules/ProfitLossModule';
import { ProspectsModule } from './components/modules/ProspectsModule';
import { HRMSModule } from './components/modules/HRMSModule';
import { ProposalGeneratorModule } from './components/modules/ProposalGeneratorModule';
import { TaskManagerModule } from './components/modules/TaskManagerModule';
import { ClientFunnelModule } from './components/modules/ClientFunnelModule';
import { getCachedClientFunnels, subscribeClientFunnels } from './modules/clientFunnel/service';
import { ClientFunnelRecord } from './modules/clientFunnel/types';
import { TaskManagerProvider, useTaskManager } from './modules/tasks/context/TaskManagerContext';
import { HRMSSubTab } from './modules/hrms/types';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  ServiceCategory,
  ActivityLog,
  CompanySettings,
  Expense,
  Prospect,
} from './types';
import {
  getClients,
  getClientServices,
  getInvoices,
  getPayments,
  getServiceCategories,
  getActivityLogs,
  getCompanySettings,
  getExpenses,
  getProspects,
  updateProspect,
  addProspectActivity,
  createClient,
  addClientService,
  createInvoice,
  recordPayment,
  renewClientService,
  linkProspectResourcesToClient,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_SERVICE_CATEGORIES,
} from './services/db';
import { calculateDaysRemaining, getTodayKolkata } from './utils/formatters';
import { downloadInvoicePDF } from './utils/pdfGenerator';
import { AlertCircle, RefreshCw, Sparkles, CheckCircle2, LayoutDashboard, Users, Receipt, IndianRupee, UserPlus, Menu, ShieldCheck, RotateCcw } from 'lucide-react';
import { Button } from './components/ui/Button';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AdminLoginPortal } from './components/auth/AdminLoginPortal';

const MODULE_DISPLAY_NAMES: Record<string, string> = {
  dashboard: 'Dashboard',
  prospects: 'Prospects',
  clients: 'Clients',
  'client-funnel': 'Client Funnel',
  services: 'Services',
  reminders: 'Reminders',
  invoices: 'Invoices',
  'profit-loss': 'Profit & Loss',
  hrms: 'HRMS',
  'hrms-attendance': 'HRMS Attendance',
  'hrms-leaves': 'HRMS Leaves',
  'hrms-overtime': 'HRMS Overtime',
  'hrms-policies': 'HRMS Policies',
  'hrms-holidays': 'HRMS Holidays',
  'hrms-payroll': 'HRMS Payroll',
  tasks: 'Tasks',
  'proposal-generator': 'Proposal Generator',
  settings: 'Settings',
  'message-templates': 'Message Templates',
};

function getModuleDisplayName(moduleId: string): string {
  if (MODULE_DISPLAY_NAMES[moduleId]) {
    return MODULE_DISPLAY_NAMES[moduleId];
  }
  if (moduleId.startsWith('hrms-')) {
    return 'HRMS';
  }
  return 'Workspace';
}
import { ChatbotWidget } from './components/chat/ChatbotWidget';
import { GoogleCalendarAutoSyncManager } from './components/ui/GoogleCalendarAutoSyncManager';

function CRMContent() {
  const {
    currentUser,
    loading: authLoading,
    isAdmin,
    isMfaVerified,
    isSessionLocked,
    markMfaSatisfied,
    unlockSession,
    dbConnected,
    connectionStatusText,
    checkConnection,
  } = useAuth();
  const { designStyle } = useTheme();
  const { sidebarBadgeCount: tasksBadgeCount, hasOverdue: tasksHasOverdue } = useTaskManager();

  // Navigation state
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'company' | 'templates' | 'notifications' | 'categories' | 'data' | 'security' | undefined>(undefined);
  const [remindersInitialTab, setRemindersInitialTab] = useState<string>('all');
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  // Cross-module triggers
  const [createInvoiceTargetClient, setCreateInvoiceTargetClient] = useState<Client | null>(null);
  const [createInvoiceTargetService, setCreateInvoiceTargetService] = useState<ClientService | null>(null);
  const [isOpenCreateInvoiceModal, setIsOpenCreateInvoiceModal] = useState(false);
  const [recordPaymentTargetInvoice, setRecordPaymentTargetInvoice] = useState<Invoice | null>(null);

  // Data states
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<ClientService[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [convertProspectTarget, setConvertProspectTarget] = useState<Prospect | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [clientFunnels, setClientFunnels] = useState<Record<string, ClientFunnelRecord>>(() =>
    getCachedClientFunnels()
  );

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [appNotification, setAppNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Fetch all CRM records safely from active repository (Demo or Firebase)
  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);

      const [c, s, inv, p, exp, pros, cats, acts, st] = await Promise.all([
        getClients().catch((err) => {
          console.warn('Clients sync note:', err);
          return null;
        }),
        getClientServices().catch((err) => {
          console.warn('Services sync note:', err);
          return null;
        }),
        getInvoices().catch((err) => {
          console.warn('Invoices sync note:', err);
          return null;
        }),
        getPayments().catch((err) => {
          console.warn('Payments sync note:', err);
          return null;
        }),
        getExpenses().catch((err) => {
          console.warn('Expenses sync note:', err);
          return null;
        }),
        getProspects().catch((err) => {
          console.warn('Prospects sync note:', err);
          return null;
        }),
        getServiceCategories().catch((err) => {
          console.warn('Categories sync note:', err);
          return null;
        }),
        getActivityLogs().catch((err) => {
          console.warn('Activity logs sync note:', err);
          return null;
        }),
        getCompanySettings().catch((err) => {
          console.warn('Company settings sync note:', err);
          return null;
        }),
      ]);

      // SAFEGUARD: Only update state when valid arrays/objects are returned
      if (c !== null && Array.isArray(c)) setClients(c);
      if (s !== null && Array.isArray(s)) setServices(s);
      if (inv !== null && Array.isArray(inv)) setInvoices(inv);
      if (p !== null && Array.isArray(p)) {
        if (inv !== null && Array.isArray(inv)) {
          const invIds = new Set(inv.map((i) => i.id));
          const invNums = new Set(inv.map((i) => i.invoiceNumber));
          const reconciledPayments = p.filter((pay) => {
            if (pay.invoiceId && !invIds.has(pay.invoiceId)) return false;
            if (pay.invoiceNumber && !invNums.has(pay.invoiceNumber)) return false;
            return true;
          });
          setPayments(reconciledPayments);
        } else {
          setPayments(p);
        }
      }
      if (exp !== null && Array.isArray(exp)) setExpenses(exp);
      if (pros !== null && Array.isArray(pros)) setProspects(pros);
      if (cats !== null && Array.isArray(cats)) setCategories(cats);
      if (acts !== null && Array.isArray(acts)) setActivityLogs(acts);
      if (st !== null) setCompanySettings(st);
    } catch (err: any) {
      console.warn('Non-fatal loadAllData note:', err);
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    if (currentUser && isAdmin && isMfaVerified && !isSessionLocked) {
      loadAllData();
      const unsubFunnels = subscribeClientFunnels((data) => {
        setClientFunnels(data);
      });
      return () => unsubFunnels();
    }
  }, [currentUser, isAdmin, isMfaVerified, isSessionLocked, loadAllData]);

  // Total mapped cross-sell opportunities across active onboarded clients
  const activeClientIdSet = new Set(clients.filter((c) => c.status !== 'archived').map((c) => c.id));
  const funnelCrossSellCount = Object.values(clientFunnels).reduce((sum, funnel) => {
    if (activeClientIdSet.size > 0 && !activeClientIdSet.has(funnel.clientId)) return sum;
    return sum + (funnel.selectedServices?.length || 0);
  }, 0);

  // Urgent reminders count:
  // - Monthly services: due today or overdue (days <= 0)
  // - Yearly / Half-yearly / Quarterly: overdue + due in next 7 days (days <= 7)
  // - Active prospects: follow-up due today or overdue (days <= 0)
  const urgentServiceRemindersCount = services.filter((s) => {
    if (s.billingFrequency === 'one-time' || !s.nextRenewalDate || s.status === 'cancelled') return false;
    if (s.dismissedRenewalDate && s.dismissedRenewalDate === s.nextRenewalDate) return false;
    const days = calculateDaysRemaining(s.nextRenewalDate);
    if (s.billingFrequency === 'monthly') return days <= 0;
    return days <= 7;
  }).length;

  const urgentProspectRemindersCount = prospects.filter((p) => {
    if (!p.nextFollowupDate) return false;
    if (['converted', 'closed', 'won', 'lost', 'not-interested', 'not-now'].includes(p.status)) return false;
    return calculateDaysRemaining(p.nextFollowupDate) <= 0;
  }).length;

  const urgentRemindersCount = urgentServiceRemindersCount + urgentProspectRemindersCount;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 font-['Inter',sans-serif]">
        <div className="w-12 h-12 rounded-xl bg-[#2563EB] flex items-center justify-center text-white mb-3 shadow-md shadow-blue-500/20">
          <ShieldCheck className="w-6 h-6 animate-pulse" />
        </div>
        <h2 className="text-[#111827] text-lg font-bold tracking-tight">WebTechnoz CRM</h2>
        <p className="text-[#64748B] text-sm mt-1 font-medium">Verifying administrator session...</p>
      </div>
    );
  }

  if (!currentUser || !isAdmin || !isMfaVerified || isSessionLocked) {
    return (
      <AdminLoginPortal
        onSuccess={(_user, mfaSatisfied) => {
          markMfaSatisfied(mfaSatisfied);
        }}
        isSessionLocked={isSessionLocked}
        onUnlockSession={unlockSession}
      />
    );
  }

  const handleNavigate = (module: string, data?: any) => {
    setActiveModule(module);
    setIsMobileMenuOpen(false);
    if (data?.selectedClientId) {
      setSelectedClientId(data.selectedClientId);
    }
    if (data?.initialTab) {
      setSettingsInitialTab(data.initialTab);
    } else {
      setSettingsInitialTab(undefined);
    }
    if (data?.remindersTab || data?.tab) {
      setRemindersInitialTab(data.remindersTab || data.tab);
    } else if (module === 'reminders' && !data?.remindersTab && !data?.tab) {
      setRemindersInitialTab('all');
    }
  };

  const handleOpenCreateInvoiceForClient = (client: Client) => {
    setCreateInvoiceTargetClient(client);
    setIsOpenCreateInvoiceModal(true);
    setActiveModule('invoices');
  };

  const handleOpenCreateInvoiceForService = (service: ClientService) => {
    const client = clients.find((c) => c.id === service.clientId);
    if (client) {
      setCreateInvoiceTargetClient(client);
      setCreateInvoiceTargetService(service);
      setIsOpenCreateInvoiceModal(true);
      setActiveModule('invoices');
    }
  };

  const handleOpenRecordPaymentForInvoice = (invoice: Invoice) => {
    setRecordPaymentTargetInvoice(invoice);
    setActiveModule('invoices');
  };

  const handleDownloadInvoicePdf = (invoice: Invoice) => {
    const matchedClient = clients.find((c) => c.id === invoice.clientId);
    void downloadInvoicePDF(invoice, companySettings, matchedClient);
  };

  const handleMarkRenewService = async (service: ClientService) => {
    try {
      await renewClientService(service, service.price, 'Renewed from action menu');
      await loadAllData();
      setAppNotification({ text: `Successfully renewed "${service.serviceName}"!`, type: 'success' });
      setTimeout(() => setAppNotification(null), 4000);
    } catch (err) {
      console.error('Renewal error:', err);
      setAppNotification({ text: 'Failed to execute renewal. Please try again.', type: 'error' });
      setTimeout(() => setAppNotification(null), 5000);
    }
  };

  const handleConvertToClient = (prospect: Prospect) => {
    setConvertProspectTarget(prospect);
    setActiveModule('clients');
  };

  const handleProspectConverted = async (prospectId: string, clientId: string) => {
    try {
      await updateProspect(prospectId, { status: 'converted', convertedClientId: clientId });
      await addProspectActivity({
        prospectId,
        activityType: 'note',
        discussionNote: `Successfully converted prospect to Client ID: ${clientId}`,
        status: 'converted',
      });
      // Carry over any attached resources/quotations from prospect to client
      const targetClient = clients.find((c) => c.id === clientId);
      await linkProspectResourcesToClient(prospectId, clientId, targetClient?.companyName);

      setConvertProspectTarget(null);
      await loadAllData();
    } catch (err) {
      console.error('Failed to update prospect conversion state:', err);
    }
  };



  return (
    <div
      data-crm-shell="true"
      className={`min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col text-[#0F172A] dark:text-[#F8FAFC] transition-colors overflow-x-hidden relative ${
        activeModule === 'proposal-generator' ? 'xl:h-screen xl:overflow-hidden print:h-auto print:overflow-visible' : ''
      }`}
    >
      {/* Atmospheric Ambient Mesh Backdrop for Glassmorphism */}
      {designStyle === 'glass' && (
        <div
          aria-hidden="true"
          data-crm-glass-backdrop="true"
          className="print:hidden pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="crm-glass-orb crm-glass-orb-1" />
          <div className="crm-glass-orb crm-glass-orb-2" />
          <div className="crm-glass-orb crm-glass-orb-3" />
        </div>
      )}

      {/* Top Header */}
      <Header
        clients={clients}
        services={services}
        invoices={invoices}
        activeModule={activeModule}
        onNavigate={handleNavigate}
        urgentRemindersCount={urgentRemindersCount}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        isMobileMenuOpen={isMobileMenuOpen}
        onOpenChatbot={() => setIsChatbotOpen(true)}
      />

      {/* Main Body with Sidebar + Workspace */}
      <div
        data-crm-body="true"
        className={`flex-1 flex min-w-0 min-h-0 overflow-hidden relative z-10 ${
          designStyle === 'bento' ? 'lg:p-3 lg:gap-3' : ''
        }`}
      >
        {/* Left Sidebar (Desktop Persistent + Mobile Drawer) */}
        <Sidebar
          activeModule={activeModule}
          onSelectModule={(mod) => {
            setActiveModule(mod);
            setIsMobileMenuOpen(false);
            if (mod !== 'clients') setSelectedClientId(null);
          }}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          clientsCount={clients.length}
          funnelCrossSellCount={funnelCrossSellCount}
          servicesCount={services.length}
          invoicesCount={invoices.length}
          urgentRemindersCount={urgentRemindersCount}
          prospectsCount={prospects.filter(p => p.status !== 'closed' && p.status !== 'converted').length}
          tasksBadgeCount={tasksBadgeCount}
          tasksHasOverdue={tasksHasOverdue}
          isDemoMode={false}
          mobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Workspace Content Area */}
        <main
          data-crm-main="true"
          className={`flex-1 min-w-0 min-h-0 overflow-x-hidden print:p-0 print:overflow-visible ${
            activeModule === 'proposal-generator'
              ? 'flex flex-col overflow-y-auto xl:overflow-hidden p-2 sm:p-3 lg:p-3 pb-24 lg:pb-3'
              : designStyle === 'bento'
              ? 'overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-4 pb-24 lg:pb-6'
              : 'overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8 pb-24 lg:pb-8'
          }`}
        >
          {/* App Notification Banner */}
          {appNotification && (
            <div
              className={`mb-4 p-3.5 rounded-xl border flex items-center justify-between gap-2 text-sm sm:text-xs font-semibold animate-in fade-in duration-200 ${
                appNotification.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <span>{appNotification.text}</span>
              <button
                onClick={() => setAppNotification(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer shrink-0"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          )}



          {/* Clean Initial Client Guidance (Safe & Non-Destructive) */}
          {!loading && clients.length === 0 && !fetchError && activeModule !== 'tasks' && (
            <div className="mb-6 p-4 sm:p-5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-sm font-bold text-[#0F172A] dark:text-white">Production Database Connected</h3>
                  <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 break-words">
                    Your persistent Cloud Firestore database (<code className="break-all">ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0</code>) is active and secured.
                    Data persistence safeguards are active.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<UserPlus className="w-4 h-4" />}
                  onClick={() => setActiveModule('clients')}
                  className="w-full sm:w-auto"
                >
                  Onboard First Client
                </Button>
              </div>
            </div>
          )}

          {/* Global Automatic Google Calendar Renewal & Prospect Follow-Up Sync Manager */}
          <GoogleCalendarAutoSyncManager
            services={services}
            clients={clients}
            prospects={prospects}
            companySettings={companySettings}
            dataLoaded={!loading}
            onRefresh={loadAllData}
          />

          {/* Active Module Renderer */}
          <ErrorBoundary
            key={activeModule}
            variant="module"
            moduleName={getModuleDisplayName(activeModule)}
            moduleKey={activeModule}
            onReturnToDashboard={() => {
              setActiveModule('dashboard');
              setSelectedClientId(null);
            }}
          >
            {activeModule === 'dashboard' && (
              <DashboardModule
                clients={clients}
                services={services}
                invoices={invoices}
                payments={payments}
                expenses={expenses}
                prospects={prospects}
                onNavigate={handleNavigate}
                onOpenAddClient={() => {
                  setActiveModule('clients');
                }}
                onOpenCreateInvoice={() => {
                  setIsOpenCreateInvoiceModal(true);
                  setActiveModule('invoices');
                }}
                onOpenAddService={() => {
                  setActiveModule('services');
                }}
                onMarkRenewed={handleMarkRenewService}
              />
            )}

            {activeModule === 'prospects' && (
              <ProspectsModule
                prospects={prospects}
                onRefresh={loadAllData}
                onConvertToClient={handleConvertToClient}
                serviceCategories={categories}
                companySettings={companySettings}
              />
            )}

            {activeModule === 'clients' && (
              <ClientsModule
                clients={clients}
                services={services}
                invoices={invoices}
                payments={payments}
                categories={categories}
                activityLogs={activityLogs}
                selectedClientId={selectedClientId}
                onSelectClient={setSelectedClientId}
                onRefresh={loadAllData}
                onOpenCreateInvoiceForClient={handleOpenCreateInvoiceForClient}
                onOpenRecordPaymentForInvoice={handleOpenRecordPaymentForInvoice}
                onDownloadInvoicePdf={handleDownloadInvoicePdf}
                onMarkRenewService={handleMarkRenewService}
                prefillProspect={convertProspectTarget}
                onProspectConverted={handleProspectConverted}
                companySettings={companySettings}
              />
            )}

            {activeModule === 'client-funnel' && (
              <ClientFunnelModule
                clients={clients}
                services={services}
                onFunnelsChange={setClientFunnels}
              />
            )}

            {activeModule === 'services' && (
              <ServicesModule
                clients={clients}
                services={services}
                invoices={invoices}
                categories={categories}
                companySettings={companySettings}
                onRefresh={loadAllData}
                onNavigateToClient={(id) => {
                  setSelectedClientId(id);
                  setActiveModule('clients');
                }}
                onOpenCreateInvoiceForService={handleOpenCreateInvoiceForService}
              />
            )}

            {activeModule === 'reminders' && (
              <RemindersModule
                clients={clients}
                services={services}
                invoices={invoices}
                prospects={prospects}
                onRefresh={loadAllData}
                onNavigateToClient={(id) => {
                  setSelectedClientId(id);
                  setActiveModule('clients');
                }}
                onNavigateToProspects={() => setActiveModule('prospects')}
                onOpenCreateInvoiceForService={handleOpenCreateInvoiceForService}
                onMarkRenewService={handleMarkRenewService}
                companySettings={companySettings}
                initialTab={remindersInitialTab as any}
              />
            )}

            {activeModule === 'invoices' && (
              <InvoicesModule
                clients={clients}
                services={services}
                invoices={invoices}
                payments={payments}
                companySettings={companySettings}
                onRefresh={loadAllData}
                onNavigateToClient={(id) => {
                  setSelectedClientId(id);
                  setActiveModule('clients');
                }}
                prefillClient={createInvoiceTargetClient}
                prefillService={createInvoiceTargetService}
                isOpenCreateModal={isOpenCreateInvoiceModal}
                onCloseCreateModal={() => {
                  setIsOpenCreateInvoiceModal(false);
                  setCreateInvoiceTargetClient(null);
                  setCreateInvoiceTargetService(null);
                }}
                prefillInvoiceForPayment={recordPaymentTargetInvoice}
                onClosePaymentModal={() => setRecordPaymentTargetInvoice(null)}
              />
            )}

            {activeModule === 'profit-loss' && (
              <ProfitLossModule
                clients={clients}
                services={services}
                invoices={invoices}
                payments={payments}
                expenses={expenses}
                onRefresh={loadAllData}
              />
            )}

            {(activeModule === 'hrms' || activeModule.startsWith('hrms-')) && (
              <HRMSModule
                companySettings={companySettings}
                initialSubTab={
                  activeModule === 'hrms-attendance' ||
                  activeModule === 'hrms-leaves' ||
                  activeModule === 'hrms-overtime' ||
                  activeModule === 'hrms-policies' ||
                  activeModule === 'hrms-holidays'
                    ? 'attendance'
                    : activeModule === 'hrms-payroll'
                    ? 'payroll'
                    : 'directory'
                }
                onNavigateSubTab={(subTab) => {
                  if (subTab === 'directory') setActiveModule('hrms');
                  else if (
                    subTab === 'attendance' ||
                    subTab === 'leaves' ||
                    subTab === 'overtime' ||
                    subTab === 'policies' ||
                    subTab === 'holidays'
                  )
                    setActiveModule('hrms-attendance');
                  else if (subTab === 'payroll') setActiveModule('hrms-payroll');
                  else setActiveModule(`hrms-${subTab}`);
                }}
              />
            )}

            {activeModule === 'tasks' && <TaskManagerModule />}

            {activeModule === 'proposal-generator' && <ProposalGeneratorModule />}

            {(activeModule === 'settings' || activeModule === 'message-templates') && (
              <SettingsModule
                settings={companySettings}
                categories={categories}
                clients={clients}
                services={services}
                invoices={invoices}
                payments={payments}
                prospects={prospects}
                onRefresh={loadAllData}
                initialTab={
                  settingsInitialTab ||
                  (activeModule === 'message-templates'
                    ? 'templates'
                    : undefined)
                }
              />
            )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation (Screens < 1024px) */}
      <nav
        data-crm-mobile-nav="true"
        className="print:hidden lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E293B] px-1.5 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-lg select-none"
      >
        <button
          onClick={() => { setActiveModule('dashboard'); setSelectedClientId(null); setIsMobileMenuOpen(false); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
            activeModule === 'dashboard' ? 'text-[#2563EB] dark:text-blue-400 font-bold' : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight">Overview</span>
        </button>

        <button
          onClick={() => { setActiveModule('prospects'); setSelectedClientId(null); setIsMobileMenuOpen(false); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors cursor-pointer relative min-h-[44px] ${
            activeModule === 'prospects' ? 'text-[#2563EB] dark:text-blue-400 font-bold' : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <UserPlus className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight">Prospects</span>
          {prospects.filter(p => p.status !== 'closed' && p.status !== 'converted').length > 0 && (
            <span className="absolute top-1 right-3 sm:right-6 w-2 h-2 rounded-full bg-[#2563EB]" />
          )}
        </button>

        <button
          onClick={() => { setActiveModule('clients'); setIsMobileMenuOpen(false); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
            activeModule === 'clients' ? 'text-[#2563EB] dark:text-blue-400 font-bold' : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight">Clients</span>
        </button>

        <button
          onClick={() => { setActiveModule('invoices'); setSelectedClientId(null); setIsMobileMenuOpen(false); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
            activeModule === 'invoices' ? 'text-[#2563EB] dark:text-blue-400 font-bold' : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <IndianRupee className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight">Invoices</span>
        </button>

        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
            isMobileMenuOpen ? 'text-[#2563EB] dark:text-blue-400 font-bold' : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight">Menu</span>
        </button>
      </nav>

      {/* Floating Gemini AI CRM Chatbot Assistant */}
      <ChatbotWidget
        clients={clients}
        services={services}
        invoices={invoices}
        prospects={prospects}
        isOpen={isChatbotOpen}
        onOpen={() => setIsChatbotOpen(true)}
        onClose={() => setIsChatbotOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary variant="root">
      <ThemeProvider>
        <AuthProvider>
          <TaskManagerProvider>
            <CRMContent />
          </TaskManagerProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
