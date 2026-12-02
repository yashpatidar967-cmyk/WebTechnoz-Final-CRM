import React, { useState, useEffect, useCallback } from 'react';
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
import { PayrollDeductionsView } from './hrms/PayrollDeductionsView';
import {
  Users,
  CalendarCheck,
  IndianRupee,
  Building2,
  AlertTriangle,
  Database,
  CheckCircle2,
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  // Sync if prop changes
  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab]);

  const loadAllHRMSData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setLoadError(null);
      const [empList, pol, holList] = await Promise.all([
        hrmsRepo.getEmployees(),
        hrmsRepo.getPolicy(),
        hrmsRepo.getHolidays(),
      ]);
      setEmployees(empList);
      setPolicy(pol);
      setHolidays(holList);
    } catch (err) {
      console.error('Failed to load HRMS data from Firestore:', err);
      setLoadError('Unable to fetch staff records from Cloud Firestore. Please check your connection or permissions.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let initialLoaded = false;

    void hrmsRepo.migrateLegacyIndexedDBToFirestore().then((res) => {
      if (active && res.migratedEmployees > 0) {
        setMigrationNotice(
          `Recovered ${res.migratedEmployees} staff profile${res.migratedEmployees > 1 ? 's' : ''} (${res.migratedRecords} total records) from local browser storage and synced them to Cloud Firestore.`
        );
      }
    });

    const handleSubError = (err: Error) => {
      if (!active) return;
      console.error('HRMS Firestore subscription error:', err);
      setLoadError('Unable to sync staff records with Cloud Firestore. Please refresh or verify connection.');
      setLoading(false);
    };

    const unsubEmployees = hrmsRepo.subscribeEmployees((empList) => {
      if (!active) return;
      setEmployees(empList);
      setLoadError(null);
      if (!initialLoaded) {
        initialLoaded = true;
        setLoading(false);
      }
    }, handleSubError);

    const unsubPolicy = hrmsRepo.subscribePolicy((pol) => {
      if (!active) return;
      setPolicy(pol);
    }, handleSubError);

    const unsubHolidays = hrmsRepo.subscribeHolidays((holList) => {
      if (!active) return;
      setHolidays(holList);
    }, handleSubError);

    return () => {
      active = false;
      unsubEmployees();
      unsubPolicy();
      unsubHolidays();
    };
  }, []);

  const handleTabChange = (tab: HRMSSubTab) => {
    setActiveTab(tab);
    if (onNavigateSubTab) {
      onNavigateSubTab(tab);
    }
  };

  // Streamlined 3 Core HRMS Modules
  const tabs: { id: HRMSSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'directory', label: 'Employee Directory', icon: Users },
    { id: 'attendance', label: 'Attendance & Holidays', icon: CalendarCheck },
    { id: 'payroll', label: 'Payroll & Slips', icon: IndianRupee },
  ];

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shadow-2xs shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                HRMS & Payroll Management
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automated daily attendance, weekly off overrides, overtime tracking, and statutory salary calculation.
              </p>
            </div>
          </div>
        </div>

        {/* Cloud Firestore Database Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 text-xs font-medium text-emerald-700 dark:text-emerald-300 self-start md:self-auto">
          <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Cloud Firestore Synced</span>
        </div>
      </div>

      {migrationNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{migrationNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setMigrationNotice(null)}
            className="text-emerald-700 dark:text-emerald-300 font-semibold hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loadError && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadAllHRMSData()}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs Bar (Exactly 3 tabs) */}
      <div
        role="tablist"
        aria-label="HRMS Modules"
        className="bg-slate-50 dark:bg-[#111827] p-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-x-auto no-scrollbar flex items-center gap-1.5 relative z-10"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeTab === tab.id ||
            (tab.id === 'attendance' &&
              (activeTab === 'leaves' ||
                activeTab === 'overtime' ||
                activeTab === 'holidays' ||
                activeTab === 'policies'));

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(tab.id)}
              className={`min-h-[44px] flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-sm sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 border ${
                isActive
                  ? 'bg-[#FFFFFF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/35 shadow-2xs font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${isActive ? 'text-[#2563EB] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading staff records from database...</div>
      ) : (
        <>
          {activeTab === 'directory' && (
            <EmployeeDirectoryView employees={employees} onRefresh={() => void loadAllHRMSData(true)} />
          )}

          {(activeTab === 'attendance' ||
            activeTab === 'leaves' ||
            activeTab === 'overtime' ||
            activeTab === 'holidays' ||
            activeTab === 'policies') && (
            <MonthlyAttendanceView
              employees={employees}
              policy={policy}
              holidays={holidays}
              onRefresh={() => void loadAllHRMSData(true)}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollDeductionsView
              employees={employees}
              policy={policy}
              companySettings={companySettings}
              onRefresh={() => void loadAllHRMSData(true)}
            />
          )}
        </>
      )}
    </div>
  );
};
