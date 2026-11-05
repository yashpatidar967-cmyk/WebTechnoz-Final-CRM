import React, { useState, useEffect } from 'react';
import {
  HRMSEmployee,
  HRMSPolicy,
  Holiday,
  HRMSSubTab,
} from '../../modules/hrms/types';
import { hrmsRepo, DEFAULT_HRMS_POLICY } from '../../modules/hrms/storage/hrmsRepository';
import { CompanySettings } from '../../types';
import { EmployeeDirectoryView } from './hrms/EmployeeDirectoryView';
import { MonthlyAttendanceView } from './hrms/MonthlyAttendanceView';
import { LeaveManagementView } from './hrms/LeaveManagementView';
import { HolidayCalendarView } from './hrms/HolidayCalendarView';
import { OvertimeManagementView } from './hrms/OvertimeManagementView';
import { PayrollDeductionsView } from './hrms/PayrollDeductionsView';
import { HRMSReportsView } from './hrms/HRMSReportsView';
import { HRMSPoliciesView } from './hrms/HRMSPoliciesView';
import {
  Users,
  CalendarCheck,
  Clock,
  Calendar,
  Hourglass,
  IndianRupee,
  BarChart3,
  Sliders,
  ShieldCheck,
  Building2,
} from 'lucide-react';

interface HRMSModuleProps {
  companySettings: CompanySettings;
  initialSubTab?: HRMSSubTab;
  onNavigateSubTab?: (tab: HRMSSubTab) => void;
}

export const HRMSModule: React.FC<HRMSModuleProps> = ({
  companySettings,
  initialSubTab = 'directory',
  onNavigateSubTab,
}) => {
  const [activeTab, setActiveTab] = useState<HRMSSubTab>(initialSubTab);
  const [employees, setEmployees] = useState<HRMSEmployee[]>([]);
  const [policy, setPolicy] = useState<HRMSPolicy>(DEFAULT_HRMS_POLICY);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);

  // Sync if prop changes
  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab]);

  const loadAllHRMSData = async () => {
    try {
      setLoading(true);
      const [empList, pol, holList] = await Promise.all([
        hrmsRepo.getEmployees(),
        hrmsRepo.getPolicy(),
        hrmsRepo.getHolidays(),
      ]);
      setEmployees(empList);
      setPolicy(pol);
      setHolidays(holList);
    } catch (err) {
      console.error('Failed to load HRMS data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllHRMSData();
  }, []);

  const handleTabChange = (tab: HRMSSubTab) => {
    setActiveTab(tab);
    if (onNavigateSubTab) {
      onNavigateSubTab(tab);
    }
  };

  const tabs: { id: HRMSSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'directory', label: 'Employee Directory', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'leaves', label: 'Leave Management', icon: Clock },
    { id: 'holidays', label: 'Holiday Calendar', icon: Calendar },
    { id: 'overtime', label: 'Overtime', icon: Hourglass },
    { id: 'payroll', label: 'Payroll & Slips', icon: IndianRupee },
    { id: 'reports', label: 'HR Analytics', icon: BarChart3 },
    { id: 'policies', label: 'HR Policies', icon: Sliders },
  ];

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="bg-white dark:bg-[#1E293B] p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                HRMS & Payroll Management
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Attendance tracking, paid leave ledgers, overtime compensation, and Indian statutory payroll.
              </p>
            </div>
          </div>
        </div>

        {/* Global Persistence Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Standalone Mode (IndexedDB Persistent)</span>
        </div>
      </div>

      {/* Navigation Sub-Tabs Bar */}
      <div
        role="tablist"
        aria-label="HRMS Modules"
        className="bg-white dark:bg-[#1E293B] p-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-x-auto flex items-center gap-1.5 relative z-10"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading HRMS records...</div>
      ) : (
        <>
          {activeTab === 'directory' && (
            <EmployeeDirectoryView employees={employees} onRefresh={loadAllHRMSData} />
          )}

          {activeTab === 'attendance' && (
            <MonthlyAttendanceView
              employees={employees}
              policy={policy}
              holidays={holidays}
              onRefresh={loadAllHRMSData}
            />
          )}

          {activeTab === 'leaves' && (
            <LeaveManagementView
              employees={employees}
              policy={policy}
              holidays={holidays}
              onRefresh={loadAllHRMSData}
            />
          )}

          {activeTab === 'holidays' && (
            <HolidayCalendarView
              holidays={holidays}
              policy={policy}
              onRefresh={loadAllHRMSData}
            />
          )}

          {activeTab === 'overtime' && (
            <OvertimeManagementView
              employees={employees}
              policy={policy}
              onRefresh={loadAllHRMSData}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollDeductionsView
              employees={employees}
              policy={policy}
              companySettings={companySettings}
              onRefresh={loadAllHRMSData}
            />
          )}

          {activeTab === 'reports' && (
            <HRMSReportsView employees={employees} policy={policy} />
          )}

          {activeTab === 'policies' && (
            <HRMSPoliciesView policy={policy} onRefresh={loadAllHRMSData} />
          )}
        </>
      )}
    </div>
  );
};
