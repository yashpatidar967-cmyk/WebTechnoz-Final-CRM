import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  BellRing,
  Receipt,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  X,
  IndianRupee,
  CalendarCheck,
  Sliders,
  FileText,
  CheckSquare,
  Layers,
} from 'lucide-react';
import { DesignStyleSwitcher } from '../ui/DesignStyleSwitcher';

interface SidebarProps {
  activeModule: string;
  onSelectModule: (module: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  clientsCount?: number;
  funnelCrossSellCount?: number;
  servicesCount?: number;
  invoicesCount?: number;
  urgentRemindersCount?: number;
  prospectsCount?: number;
  tasksBadgeCount?: number;
  tasksHasOverdue?: boolean;
  isDemoMode?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  clientsCount = 0,
  funnelCrossSellCount = 0,
  servicesCount = 0,
  invoicesCount = 0,
  urgentRemindersCount = 0,
  prospectsCount = 0,
  tasksBadgeCount = 0,
  tasksHasOverdue = false,
  isDemoMode = true,
  mobileOpen = false,
  onCloseMobile,
}) => {
  // Collapsible category states (all expanded by default)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    dashboard: true,
    tasks: true,
    prospects: true,
    proposals: true,
    clients: true,
    invoices: true,
    finance: true,
    hrms: true,
    system: true,
  });

  const toggleGroup = (groupKey: string) => {
    if (collapsed) return;
    setOpenGroups(prev => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const handleItemClick = (id: string) => {
    onSelectModule(id);
    if (onCloseMobile) onCloseMobile();
  };

  const groups = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      items: [{ id: 'dashboard', label: 'Overview', icon: LayoutDashboard }],
    },
    {
      key: 'tasks',
      label: 'Productivity',
      items: [
        {
          id: 'tasks',
          label: 'Task Manager',
          icon: CheckSquare,
          badge: tasksBadgeCount > 0 ? tasksBadgeCount : undefined,
          badgeStyle: tasksHasOverdue ? 'danger' : 'neutral',
        },
      ],
    },
    {
      key: 'prospects',
      label: 'Prospect Management',
      items: [{ id: 'prospects', label: 'Prospects', icon: UserPlus, badge: prospectsCount > 0 ? prospectsCount : undefined, badgeStyle: 'neutral' }],
    },
    {
      key: 'proposals',
      label: 'Proposals',
      items: [{ id: 'proposal-generator', label: 'Proposal Generator', icon: FileText }],
    },
    {
      key: 'clients',
      label: 'Client Management',
      items: [
        { id: 'clients', label: 'Clients', icon: Users, badge: clientsCount > 0 ? clientsCount : undefined, badgeStyle: 'neutral' },
        { id: 'client-funnel', label: 'Funnel', icon: Layers, badge: funnelCrossSellCount > 0 ? funnelCrossSellCount : undefined, badgeStyle: 'neutral' },
        { id: 'services', label: 'Services', icon: Briefcase, badge: servicesCount > 0 ? servicesCount : undefined, badgeStyle: 'neutral' },
        { id: 'reminders', label: 'Reminders', icon: BellRing, badge: urgentRemindersCount > 0 ? urgentRemindersCount : undefined, badgeStyle: 'danger' },
      ],
    },
    {
      key: 'invoices',
      label: 'Invoice Management',
      items: [{ id: 'invoices', label: 'Invoices', icon: IndianRupee, badge: invoicesCount > 0 ? invoicesCount : undefined, badgeStyle: 'neutral' }],
    },
    {
      key: 'finance',
      label: 'Finance Management',
      items: [{ id: 'profit-loss', label: 'Profit & Loss', icon: TrendingUp }],
    },
    {
      key: 'hrms',
      label: 'HR & Payroll Management',
      items: [
        { id: 'hrms', label: 'Employee Directory', icon: Users },
        { id: 'hrms-attendance', label: 'Attendance & Holidays', icon: CalendarCheck },
        { id: 'hrms-payroll', label: 'Payroll & Slips', icon: IndianRupee },
      ],
    },

    {
      key: 'system',
      label: 'System',
      items: [
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const renderNavList = (isMobile = false) => (
    <div className="p-3 space-y-3 overflow-y-auto flex-1 min-h-0">
      {groups.map((group) => {
        const isOpen = openGroups[group.key];

        return (
          <div key={group.key} className="space-y-1">
            {(!collapsed || isMobile) && (
              <button
                onClick={() => toggleGroup(group.key)}
                className={`w-full flex items-center justify-between px-2 py-1.5 font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer ${
                  isMobile ? 'text-xs min-h-[36px]' : 'text-[11px]'
                }`}
              >
                <span className="truncate font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">{group.label}</span>
                {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" />}
              </button>
            )}

            {(collapsed && !isMobile || isOpen) && (
              <div className="space-y-1 pl-0">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activeModule === item.id ||
                    (activeModule === 'reports' && item.id === 'reports-overview') ||
                    (activeModule === 'hrms' && item.id === 'hrms') ||
                    (item.id.startsWith('hrms-') && activeModule === item.id);

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      data-crm-nav-item="true"
                      data-active={isActive ? 'true' : 'false'}
                      className={`w-full flex items-center gap-3 px-3 rounded-lg font-medium transition-all cursor-pointer relative ${
                        isMobile ? 'py-2.5 text-sm min-h-[44px]' : 'py-2 text-xs'
                      } ${
                        isActive
                          ? 'bg-[#EFF6FF] dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 shadow-2xs font-semibold'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                      }`}
                      title={collapsed && !isMobile ? item.label : undefined}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#2563EB] dark:text-blue-400' : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}

                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            collapsed && !isMobile
                              ? 'absolute top-1 right-1 w-4 h-4 p-0 flex items-center justify-center text-white ' +
                                (item.badgeStyle === 'danger' ? 'bg-[#DC2626]' : 'bg-[#64748B]')
                              : item.badgeStyle === 'danger'
                              ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                              : 'bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar (Only visible on lg: >= 1024px) */}
      <aside
        data-crm-sidebar="true"
        className={`print:hidden hidden lg:flex bg-[#F8FAFC] dark:bg-[#0F172A] border-r border-[#E2E8F0] dark:border-[#1E293B] transition-all duration-200 flex-col justify-between shrink-0 select-none ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderNavList(false)}

        {/* Bottom Bar: Collapse Toggle & Security Pill */}
        <div className="p-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2 shrink-0">
          {!collapsed && (
            <div className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">Google Firebase Active</span>
            </div>
          )}
          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* 2. Mobile Responsive Off-Canvas Drawer (Visible on < 1024px when mobileOpen) */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Sheet */}
          <div
            data-crm-drawer="true"
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-[#0F172A] z-50 shadow-2xl flex flex-col justify-between border-r border-[#E2E8F0] dark:border-[#1E293B] animate-in slide-in-from-left duration-200 select-none"
          >
            {/* Mobile Drawer Header */}
            <div className="p-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#0B1120]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-xs font-bold text-sm">
                  WT
                </div>
                <div>
                  <h2 className="font-bold text-sm text-[#0F172A] dark:text-white leading-tight">WebTechnoz CRM</h2>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
                    Agency Edition
                  </span>
                </div>
              </div>
              <button
                onClick={onCloseMobile}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#E2E8F0] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile Navigation Links */}
            {renderNavList(true)}

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-3 shrink-0">
              <DesignStyleSwitcher variant="drawer" />
              <div className="px-3 py-2 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">Google Firebase Active</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
