import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../firebase';
import { cleanFirestoreData } from '../../../adapters/firebaseAdapter';
import {
  HRMSEmployee,
  AttendanceRecord,
  LeaveRecord,
  LeaveBalance,
  LeaveLedgerEntry,
  Holiday,
  OvertimeRecord,
  PayrollEntry,
  HRMSPolicy,
  AttendanceStatus,
  SalaryDeduction,
  SalarySlipRecord,
  EmploymentStatus,
} from '../types';
import {
  getEmployeeStatusForMonth,
  isEmployeeActiveForMonth,
  isEmployeeActiveOnDate,
  getNextMonthYear,
  getLastDayOfPreviousMonth,
} from '../utils/employeeStatus';

const COLLECTIONS = {
  employees: 'hrmsEmployees',
  attendance: 'hrmsAttendance',
  leaves: 'hrmsLeaves',
  leaveBalances: 'hrmsLeaveBalances',
  leaveLedger: 'hrmsLeaveLedger',
  holidays: 'hrmsHolidays',
  overtime: 'hrmsOvertime',
  payroll: 'hrmsPayroll',
  policies: 'hrmsPolicies',
  salaryDeductions: 'hrmsSalaryDeductions',
  salarySlips: 'hrmsSalarySlips',
} as const;

const FIRESTORE_BATCH_LIMIT = 400;

/**
 * Returns date string in YYYY-MM-DD format using Asia/Kolkata timezone.
 */
export function getKolkataDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export const DEFAULT_HRMS_POLICY: HRMSPolicy = {
  id: 'policy_default',
  annualPaidLeaves: 18,
  leaveAccrualMethod: 'annual_upfront',
  monthlyAccrualRate: 1.5,
  maxCarryForward: 10,
  weeklyOffDays: [0], // Sunday
  standardDailyHours: 9,
  standardMonthlyWorkingDays: 26,
  halfDayMultiplier: 0.5,
  holidayPayable: true,
  defaultOvertimeMultiplier: 1.5, // 1.5x standard multiplier
  defaultCurrency: 'INR',
  currencySymbol: '₹',
  timezone: 'Asia/Kolkata',
  payrollCutoffDay: 30,
  allowCompOff: true,
  updatedAt: new Date().toISOString(),
};

export const INITIAL_HOLIDAYS: Holiday[] = [
  // 3 Mandatory National Holidays (Enabled by default)
  { id: 'hol-1', name: 'Republic Day', date: '2026-01-26', type: 'National', paid: true, recurring: true, description: 'National Holiday' },
  { id: 'hol-7', name: 'Independence Day', date: '2026-08-15', type: 'National', paid: true, recurring: true, description: 'National Independence Day' },
  { id: 'hol-9', name: 'Gandhi Jayanti', date: '2026-10-02', type: 'National', paid: true, recurring: true, description: 'Birth Anniversary of Mahatma Gandhi' },

  // Common Festival & Cultural Holidays (Preloaded library)
  { id: 'hol-14', name: 'Makar Sankranti', date: '2026-01-14', type: 'Festival', paid: true, recurring: false, description: 'Harvest Festival' },
  { id: 'hol-2', name: 'Maha Shivratri', date: '2026-02-15', type: 'Festival', paid: true, recurring: false, description: 'Festival of Shiva' },
  { id: 'hol-3', name: 'Holi', date: '2026-03-04', type: 'Festival', paid: true, recurring: false, description: 'Festival of Colors' },
  { id: 'hol-4', name: 'Id-ul-Fitr (Eid)', date: '2026-03-20', type: 'Festival', paid: true, recurring: false, description: 'Eid al-Fitr' },
  { id: 'hol-15', name: 'Ram Navami', date: '2026-03-27', type: 'Festival', paid: true, recurring: false, description: 'Birth of Lord Rama' },
  { id: 'hol-16', name: 'Mahavir Jayanti', date: '2026-03-31', type: 'Festival', paid: true, recurring: false, description: 'Jain Festival' },
  { id: 'hol-5', name: 'Good Friday', date: '2026-04-03', type: 'National', paid: true, recurring: false, description: 'Christian Observance' },
  { id: 'hol-17', name: 'Buddha Purnima', date: '2026-05-01', type: 'Festival', paid: true, recurring: false, description: 'Birth of Gautama Buddha' },
  { id: 'hol-18', name: 'Bakrid / Eid-ul-Adha', date: '2026-05-27', type: 'Festival', paid: true, recurring: false, description: 'Feast of the Sacrifice' },
  { id: 'hol-19', name: 'Muharram', date: '2026-06-26', type: 'Festival', paid: true, recurring: false, description: 'Islamic New Year Observance' },
  { id: 'hol-8', name: 'Raksha Bandhan', date: '2026-08-28', type: 'Festival', paid: true, recurring: false, description: 'Brother Sister Festival' },
  { id: 'hol-20', name: 'Janmashtami', date: '2026-09-04', type: 'Festival', paid: true, recurring: false, description: 'Birth of Lord Krishna' },
  { id: 'hol-21', name: 'Ganesh Chaturthi', date: '2026-09-14', type: 'Festival', paid: true, recurring: false, description: 'Festival of Lord Ganesha' },
  { id: 'hol-10', name: 'Dussehra / Vijayadashami', date: '2026-10-20', type: 'Festival', paid: true, recurring: false, description: 'Victory of Good over Evil' },
  { id: 'hol-11', name: 'Diwali (Deepavali)', date: '2026-11-08', type: 'Festival', paid: true, recurring: false, description: 'Festival of Lights' },
  { id: 'hol-22', name: 'Govardhan Puja', date: '2026-11-09', type: 'Festival', paid: true, recurring: false, description: 'Annakut Festival' },
  { id: 'hol-23', name: 'Bhai Dooj', date: '2026-11-11', type: 'Festival', paid: true, recurring: false, description: 'Bhai Dooj Celebration' },
  { id: 'hol-12', name: 'Guru Nanak Jayanti', date: '2026-11-24', type: 'Festival', paid: true, recurring: false, description: 'Guru Nanak Dev Birthday' },
  { id: 'hol-13', name: 'Christmas', date: '2026-12-25', type: 'National', paid: true, recurring: true, description: 'Christmas Day' },
];

export const INITIAL_EMPLOYEES: HRMSEmployee[] = [];

class HRMSFirestoreRepository {
  private initPromise: Promise<void> | null = null;

  /**
   * Ensures baseline HR policy and standard Indian holidays exist in Cloud Firestore
   * on first boot. NEVER seeds dummy employees or operational staff records.
   */
  private async ensureBaselineConfig(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const policyRef = doc(db, COLLECTIONS.policies, 'policy_default');
        const policySnap = await getDoc(policyRef);
        if (!policySnap.exists()) {
          const holidaysSnap = await getDocs(collection(db, COLLECTIONS.holidays));
          const batch = writeBatch(db);
          batch.set(
            policyRef,
            cleanFirestoreData({
              ...DEFAULT_HRMS_POLICY,
              updatedAt: new Date().toISOString(),
            })
          );
          if (holidaysSnap.empty) {
            INITIAL_HOLIDAYS.forEach((h) => {
              batch.set(doc(db, COLLECTIONS.holidays, h.id), cleanFirestoreData(h));
            });
          }
          await batch.commit();
        }
      } catch (err) {
        // Reset promise so subsequent calls can retry if transient network issue occurred
        this.initPromise = null;
        console.warn('HRMS baseline config check note:', err);
      }
    })();

    return this.initPromise;
  }

  /* --- GENERIC FIRESTORE HELPERS --- */
  private async getAll<T>(collectionName: string): Promise<T[]> {
    try {
      const snap = await getDocs(collection(db, collectionName));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  }

  private async getById<T>(collectionName: string, id: string): Promise<T | null> {
    try {
      const snap = await getDoc(doc(db, collectionName, id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as T;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `${collectionName}/${id}`);
    }
  }

  private async putItem<T extends { id: string }>(collectionName: string, item: T): Promise<T> {
    try {
      const cleaned = cleanFirestoreData(item);
      await setDoc(doc(db, collectionName, item.id), cleaned);
      return cleaned;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${item.id}`);
    }
  }

  private async deleteItem(collectionName: string, id: string): Promise<boolean> {
    try {
      await deleteDoc(doc(db, collectionName, id));
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
    }
  }

  private async writeBatchItems<T extends { id: string }>(
    collectionName: string,
    items: T[]
  ): Promise<void> {
    if (items.length === 0) return;
    try {
      for (let i = 0; i < items.length; i += FIRESTORE_BATCH_LIMIT) {
        const chunk = items.slice(i, i + FIRESTORE_BATCH_LIMIT);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          batch.set(doc(db, collectionName, item.id), cleanFirestoreData(item));
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, collectionName);
    }
  }

  private async deleteBatchIds(collectionName: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    try {
      for (let i = 0; i < ids.length; i += FIRESTORE_BATCH_LIMIT) {
        const chunk = ids.slice(i, i + FIRESTORE_BATCH_LIMIT);
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          batch.delete(doc(db, collectionName, id));
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, collectionName);
    }
  }

  /**
   * Safely inspects the legacy browser-local `webtechnoz_hrms_db` IndexedDB (if still present
   * on this browser/device) and copies any staff records and their linked attendance, leaves,
   * overtime, deductions, payroll, and slips into Cloud Firestore without overwriting existing
   * Firestore documents. Never creates a new IndexedDB if one does not already exist.
   */
  async migrateLegacyIndexedDBToFirestore(): Promise<{
    migratedEmployees: number;
    migratedRecords: number;
  }> {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return { migratedEmployees: 0, migratedRecords: 0 };
    }

    const MIGRATED_KEY = 'wt_hrms_firestore_migrated_v1';
    try {
      if (localStorage.getItem(MIGRATED_KEY) === '1') {
        return { migratedEmployees: 0, migratedRecords: 0 };
      }
    } catch {}

    // Open legacy DB only if it already exists (abort upgrade when oldVersion === 0)
    const legacyDb = await new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = window.indexedDB.open('webtechnoz_hrms_db');
        let createdEmpty = false;
        req.onupgradeneeded = (event) => {
          if (event.oldVersion === 0) {
            createdEmpty = true;
            req.transaction?.abort();
          }
        };
        req.onsuccess = () => {
          if (createdEmpty) {
            req.result.close();
            resolve(null);
          } else {
            resolve(req.result);
          }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    if (!legacyDb) {
      return { migratedEmployees: 0, migratedRecords: 0 };
    }

    const readStore = async <T>(storeName: string): Promise<T[]> => {
      if (!legacyDb.objectStoreNames.contains(storeName)) return [];
      return new Promise((resolve) => {
        try {
          const tx = legacyDb.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = () => resolve((req.result || []) as T[]);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    };

    try {
      const legacyEmployees = await readStore<HRMSEmployee>('employees');
      if (legacyEmployees.length === 0) {
        legacyDb.close();
        try {
          localStorage.setItem(MIGRATED_KEY, '1');
        } catch {}
        return { migratedEmployees: 0, migratedRecords: 0 };
      }

      const [
        existingEmployees,
        legacyAttendance,
        legacyLeaves,
        legacyBalances,
        legacyLedger,
        legacyOvertime,
        legacyDeductions,
        legacyPayroll,
        legacySlips,
      ] = await Promise.all([
        this.getEmployees(),
        readStore<AttendanceRecord>('attendance'),
        readStore<LeaveRecord>('leaves'),
        readStore<LeaveBalance & { id?: string }>('leave_balances'),
        readStore<LeaveLedgerEntry>('leave_ledger'),
        readStore<OvertimeRecord>('overtime'),
        readStore<SalaryDeduction>('salary_deductions'),
        readStore<PayrollEntry>('payroll'),
        readStore<SalarySlipRecord>('salary_slips'),
      ]);

      const existingEmpIds = new Set(existingEmployees.map((e) => e.id));
      const now = new Date().toISOString();
      const today = getKolkataDateString();

      let migratedEmployees = 0;
      let migratedRecords = 0;

      for (const rawEmp of legacyEmployees) {
        if (!rawEmp?.id || !rawEmp?.fullName || existingEmpIds.has(rawEmp.id)) continue;
        const normalizedEmp: HRMSEmployee = {
          id: String(rawEmp.id),
          fullName: String(rawEmp.fullName).trim(),
          email: String(rawEmp.email || '').trim(),
          phone: String(rawEmp.phone || '').trim(),
          department: String(rawEmp.department || 'General').trim(),
          designation: String(rawEmp.designation || '').trim(),
          dateOfJoining: /^\d{4}-\d{2}-\d{2}$/.test(rawEmp.dateOfJoining || '')
            ? rawEmp.dateOfJoining
            : today,
          ...(rawEmp.relievingDate && /^\d{4}-\d{2}-\d{2}$/.test(rawEmp.relievingDate)
            ? { relievingDate: rawEmp.relievingDate }
            : {}),
          ...(rawEmp.statusEffectiveMonth && /^\d{4}-\d{2}$/.test(rawEmp.statusEffectiveMonth)
            ? { statusEffectiveMonth: rawEmp.statusEffectiveMonth }
            : {}),
          ...(rawEmp.monthlyStatuses && typeof rawEmp.monthlyStatuses === 'object'
            ? { monthlyStatuses: rawEmp.monthlyStatuses }
            : {}),
          employmentType:
            rawEmp.employmentType === 'Part-time' || rawEmp.employmentType === 'Contract'
              ? rawEmp.employmentType
              : 'Full-time',
          employmentStatus:
            rawEmp.employmentStatus === 'Inactive' || rawEmp.employmentStatus === 'Resigned'
              ? rawEmp.employmentStatus
              : 'Active',
          monthlyBaseSalary: Number.isFinite(Number(rawEmp.monthlyBaseSalary))
            ? Math.max(0, Number(rawEmp.monthlyBaseSalary))
            : 0,
          salaryEffectiveDate: /^\d{4}-\d{2}-\d{2}$/.test(rawEmp.salaryEffectiveDate || '')
            ? rawEmp.salaryEffectiveDate
            : /^\d{4}-\d{2}-\d{2}$/.test(rawEmp.dateOfJoining || '')
            ? rawEmp.dateOfJoining
            : today,
          standardWorkingDays: Number.isFinite(Number(rawEmp.standardWorkingDays))
            ? Math.min(31, Math.max(1, Number(rawEmp.standardWorkingDays)))
            : 26,
          standardDailyHours: Number.isFinite(Number(rawEmp.standardDailyHours))
            ? Math.min(24, Math.max(1, Number(rawEmp.standardDailyHours)))
            : 9,
          weeklyOffDays:
            Array.isArray(rawEmp.weeklyOffDays) && rawEmp.weeklyOffDays.length > 0
              ? rawEmp.weeklyOffDays.slice(0, 7)
              : [0],
          overtimeEligible: Boolean(rawEmp.overtimeEligible),
          overtimeMultiplier: Number.isFinite(Number(rawEmp.overtimeMultiplier))
            ? Math.max(0, Math.min(10, Number(rawEmp.overtimeMultiplier)))
            : 1.5,
          paidLeaveEntitlement: Number.isFinite(Number(rawEmp.paidLeaveEntitlement))
            ? Math.max(0, Math.min(365, Number(rawEmp.paidLeaveEntitlement)))
            : 18,
          bankDetails: {
            bankName: String(rawEmp.bankDetails?.bankName || ''),
            accountNumber: String(rawEmp.bankDetails?.accountNumber || ''),
            ifscCode: String(rawEmp.bankDetails?.ifscCode || ''),
            ...(rawEmp.bankDetails?.panNumber ? { panNumber: String(rawEmp.bankDetails.panNumber) } : {}),
            ...(rawEmp.bankDetails?.upiId ? { upiId: String(rawEmp.bankDetails.upiId) } : {}),
          },
          ...(rawEmp.notes ? { notes: String(rawEmp.notes).slice(0, 2000) } : {}),
          createdAt: rawEmp.createdAt || now,
          updatedAt: rawEmp.updatedAt || now,
        };

        await this.putItem<HRMSEmployee>(COLLECTIONS.employees, normalizedEmp);
        existingEmpIds.add(normalizedEmp.id);
        migratedEmployees++;
        migratedRecords++;
      }

      if (migratedEmployees > 0) {
        const validAttendance = legacyAttendance
          .filter((a) => a?.employeeId && /^\d{4}-\d{2}-\d{2}$/.test(a?.date || '') && a?.status)
          .map((a) => ({
            id: `${a.employeeId}_${a.date}`,
            employeeId: a.employeeId,
            date: a.date,
            status: a.status,
            ...(a.checkInTime ? { checkInTime: String(a.checkInTime).slice(0, 20) } : {}),
            ...(a.checkOutTime ? { checkOutTime: String(a.checkOutTime).slice(0, 20) } : {}),
            ...(Number.isFinite(Number(a.workedHours)) ? { workedHours: Number(a.workedHours) } : {}),
            ...(Number.isFinite(Number(a.overtimeHours)) ? { overtimeHours: Number(a.overtimeHours) } : {}),
            ...(Number.isFinite(Number(a.deductedHours)) ? { deductedHours: Number(a.deductedHours) } : {}),
            ...(a.notes ? { notes: String(a.notes).slice(0, 1000) } : {}),
            ...(a.correctionReason ? { correctionReason: String(a.correctionReason).slice(0, 1000) } : {}),
            ...(Array.isArray(a.auditHistory) ? { auditHistory: a.auditHistory.slice(0, 100) } : {}),
            updatedAt: a.updatedAt || now,
          }));
        if (validAttendance.length > 0) {
          await this.writeBatchItems<AttendanceRecord>(COLLECTIONS.attendance, validAttendance);
          migratedRecords += validAttendance.length;
        }

        const validLeaves = legacyLeaves
          .filter((l) => l?.id && l?.employeeId && /^\d{4}-\d{2}-\d{2}$/.test(l?.startDate || ''))
          .map((l) => ({
            ...l,
            endDate: /^\d{4}-\d{2}-\d{2}$/.test(l.endDate || '') ? l.endDate : l.startDate,
            isHalfDay: Boolean(l.isHalfDay),
            chargeableDays: Number.isFinite(Number(l.chargeableDays)) ? Math.max(0, Number(l.chargeableDays)) : 1,
            reason: String(l.reason || '').slice(0, 1000),
            recordedAt: l.recordedAt || now,
          }));
        if (validLeaves.length > 0) {
          await this.writeBatchItems<LeaveRecord>(COLLECTIONS.leaves, validLeaves);
          migratedRecords += validLeaves.length;
        }

        const validBalances = legacyBalances
          .filter((b) => b?.employeeId && Number.isFinite(Number(b?.year)))
          .map((b) => ({
            id: `${b.employeeId}_${b.year}`,
            employeeId: b.employeeId,
            year: Number(b.year),
            openingBalance: Number(b.openingBalance) || 0,
            accrued: Number(b.accrued) || 0,
            used: Number(b.used) || 0,
            manualAdjustment: Number(b.manualAdjustment) || 0,
            expired: Number(b.expired) || 0,
            closingBalance: Number(b.closingBalance) || 0,
          }));
        if (validBalances.length > 0) {
          await this.writeBatchItems(COLLECTIONS.leaveBalances, validBalances);
          migratedRecords += validBalances.length;
        }

        const validLedger = legacyLedger
          .filter((e) => e?.id && e?.employeeId && /^\d{4}-\d{2}-\d{2}$/.test(e?.date || ''))
          .map((e) => ({
            ...e,
            days: Number(e.days) || 0,
            description: String(e.description || '').slice(0, 500),
            balanceAfter: Number(e.balanceAfter) || 0,
            timestamp: e.timestamp || now,
          }));
        if (validLedger.length > 0) {
          await this.writeBatchItems<LeaveLedgerEntry>(COLLECTIONS.leaveLedger, validLedger);
          migratedRecords += validLedger.length;
        }

        const validOvertime = legacyOvertime
          .filter((o) => o?.id && o?.employeeId && /^\d{4}-\d{2}-\d{2}$/.test(o?.date || ''))
          .map((o) => ({
            ...o,
            totalHours: Number(o.totalHours) || 0,
            multiplier: Number(o.multiplier) || 1.5,
            reason: String(o.reason || '').slice(0, 500),
            compensationType: o.compensationType === 'comp-off' ? ('comp-off' as const) : ('pay' as const),
            calculatedPay: Math.max(0, Number(o.calculatedPay) || 0),
            createdAt: o.createdAt || now,
            updatedAt: o.updatedAt || now,
          }));
        if (validOvertime.length > 0) {
          await this.writeBatchItems<OvertimeRecord>(COLLECTIONS.overtime, validOvertime);
          migratedRecords += validOvertime.length;
        }

        const validDeductions = legacyDeductions
          .filter((d) => d?.id && d?.employeeId && /^\d{4}-\d{2}$/.test(d?.monthYear || ''))
          .map((d) => ({
            ...d,
            title: String(d.title || 'Deduction').slice(0, 200),
            amount: Math.max(0, Number(d.amount) || 0),
            reason: String(d.reason || '').slice(0, 500),
            recordedAt: d.recordedAt || now,
          }));
        if (validDeductions.length > 0) {
          await this.writeBatchItems<SalaryDeduction>(COLLECTIONS.salaryDeductions, validDeductions);
          migratedRecords += validDeductions.length;
        }

        const validPayroll = legacyPayroll
          .filter((p) => p?.employeeId && /^\d{4}-\d{2}$/.test(p?.monthYear || ''))
          .map((p) => ({
            ...p,
            id: `${p.employeeId}_${p.monthYear}`,
            employeeName: String(p.employeeName || 'Staff').slice(0, 150),
            monthlyBaseSalary: Math.max(0, Number(p.monthlyBaseSalary) || 0),
            netPayable: Math.max(0, Number(p.netPayable) || 0),
            isSaved: Boolean(p.isSaved),
            createdAt: p.createdAt || now,
            updatedAt: p.updatedAt || now,
          }));
        if (validPayroll.length > 0) {
          await this.writeBatchItems<PayrollEntry>(COLLECTIONS.payroll, validPayroll);
          migratedRecords += validPayroll.length;
        }

        const validSlips = legacySlips
          .filter((s) => s?.id && s?.employeeId && /^\d{4}-\d{2}$/.test(s?.monthYear || ''))
          .map((s) => ({
            ...s,
            generatedAt: s.generatedAt || now,
            generatedBy: String(s.generatedBy || 'Administrator').slice(0, 120),
          }));
        if (validSlips.length > 0) {
          await this.writeBatchItems<SalarySlipRecord>(COLLECTIONS.salarySlips, validSlips);
          migratedRecords += validSlips.length;
        }
      }

      try {
        localStorage.setItem(MIGRATED_KEY, '1');
      } catch {}

      return { migratedEmployees, migratedRecords };
    } catch (err) {
      console.warn('Legacy HRMS IndexedDB recovery note:', err);
      return { migratedEmployees: 0, migratedRecords: 0 };
    } finally {
      legacyDb.close();
    }
  }

  /* --- REAL-TIME SUBSCRIPTIONS --- */
  subscribeEmployees(
    onData: (employees: HRMSEmployee[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      collection(db, COLLECTIONS.employees),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() } as HRMSEmployee))
          .sort((a, b) => a.id.localeCompare(b.id));
        onData(list);
      },
      (error) => {
        console.error('Firestore subscribeEmployees error:', error);
        if (onError) onError(error);
      }
    );
  }

  subscribePolicy(
    onData: (policy: HRMSPolicy) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    void this.ensureBaselineConfig();
    return onSnapshot(
      doc(db, COLLECTIONS.policies, 'policy_default'),
      (snap) => {
        if (snap.exists()) {
          onData({ id: snap.id, ...snap.data() } as HRMSPolicy);
        } else {
          onData(DEFAULT_HRMS_POLICY);
        }
      },
      (error) => {
        console.error('Firestore subscribePolicy error:', error);
        if (onError) onError(error);
      }
    );
  }

  subscribeHolidays(
    onData: (holidays: Holiday[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    void this.ensureBaselineConfig();
    return onSnapshot(
      collection(db, COLLECTIONS.holidays),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() } as Holiday))
          .sort((a, b) => a.date.localeCompare(b.date));
        onData(list);
      },
      (error) => {
        console.error('Firestore subscribeHolidays error:', error);
        if (onError) onError(error);
      }
    );
  }

  /* --- EMPLOYEES --- */
  async getEmployees(): Promise<HRMSEmployee[]> {
    const employees = await this.getAll<HRMSEmployee>(COLLECTIONS.employees);
    return employees.sort((a, b) => a.id.localeCompare(b.id));
  }

  async getEmployeeById(id: string): Promise<HRMSEmployee | null> {
    return this.getById<HRMSEmployee>(COLLECTIONS.employees, id);
  }

  async saveEmployee(emp: HRMSEmployee): Promise<HRMSEmployee> {
    const now = new Date().toISOString();
    const record: HRMSEmployee = { ...emp };

    if (!record.id) {
      const all = await this.getEmployees();
      const maxNum = all.reduce((max, item) => {
        const match = /^EMP-(\d+)$/i.exec(item.id);
        const num = match ? parseInt(match[1], 10) : 0;
        return Math.max(max, num);
      }, all.length);
      record.id = `EMP-${String(maxNum + 1).padStart(4, '0')}`;
      record.createdAt = record.createdAt || now;
    } else if (!record.createdAt) {
      record.createdAt = now;
    }

    record.fullName = (record.fullName || '').trim();
    record.email = (record.email || '').trim();
    record.phone = (record.phone || '').trim();
    record.department = (record.department || 'General').trim();
    record.designation = (record.designation || '').trim();
    record.dateOfJoining = record.dateOfJoining || getKolkataDateString();
    record.salaryEffectiveDate = record.salaryEffectiveDate || record.dateOfJoining;
    record.monthlyBaseSalary = Number.isFinite(Number(record.monthlyBaseSalary))
      ? Math.max(0, Number(record.monthlyBaseSalary))
      : 0;
    record.standardWorkingDays = Number.isFinite(Number(record.standardWorkingDays))
      ? Math.min(31, Math.max(1, Number(record.standardWorkingDays)))
      : 26;
    record.standardDailyHours = Number.isFinite(Number(record.standardDailyHours))
      ? Math.min(24, Math.max(1, Number(record.standardDailyHours)))
      : 9;
    record.overtimeEligible = Boolean(record.overtimeEligible);
    record.overtimeMultiplier = Number.isFinite(Number(record.overtimeMultiplier))
      ? Math.max(0, Number(record.overtimeMultiplier))
      : 1.5;
    record.paidLeaveEntitlement = Number.isFinite(Number(record.paidLeaveEntitlement))
      ? Math.max(0, Number(record.paidLeaveEntitlement))
      : 18;
    record.bankDetails = {
      bankName: record.bankDetails?.bankName || '',
      accountNumber: record.bankDetails?.accountNumber || '',
      ifscCode: record.bankDetails?.ifscCode || '',
      ...(record.bankDetails?.panNumber ? { panNumber: record.bankDetails.panNumber } : {}),
      ...(record.bankDetails?.upiId ? { upiId: record.bankDetails.upiId } : {}),
    };
    record.updatedAt = now;

    const saved = await this.putItem<HRMSEmployee>(COLLECTIONS.employees, record);

    try {
      await this.cleanupInactiveEmployeeRecords(saved);
    } catch (err) {
      console.warn('Inactive employee cleanup warning:', err);
    }

    return saved;
  }

  async deleteEmployee(id: string): Promise<boolean> {
    return this.deleteItem(COLLECTIONS.employees, id);
  }

  async setEmployeeStatus(
    id: string,
    status: EmploymentStatus,
    effectiveMonth?: string,
    relievingDate?: string
  ): Promise<HRMSEmployee | null> {
    const targetMonth = effectiveMonth || getKolkataDateString().slice(0, 7);
    return this.setEmployeeMonthlyStatus(id, targetMonth, status, {
      scope: 'from_month_onward',
      relievingDate,
    });
  }

  /**
   * Updates an employee's employment status starting at or exclusively for `monthYear` (YYYY-MM).
   * Preserves historical months prior to `monthYear`, removes any stale attendance/payroll entries
   * for months/dates where the employee is no longer active, and backfills if reactivated.
   */
  async setEmployeeMonthlyStatus(
    id: string,
    monthYear: string,
    status: EmploymentStatus,
    options?: {
      scope?: 'from_month_onward' | 'single_month';
      relievingDate?: string;
    }
  ): Promise<HRMSEmployee | null> {
    const emp = await this.getEmployeeById(id);
    if (!emp) return null;

    const scope = options?.scope || 'from_month_onward';
    const currentMonthYear = getKolkataDateString().slice(0, 7);
    const nextMonthlyStatuses: Record<string, EmploymentStatus> = {
      ...(emp.monthlyStatuses || {}),
    };

    if (scope === 'single_month') {
      const nextMonth = getNextMonthYear(monthYear);
      const statusAfterThisMonth = getEmployeeStatusForMonth(emp, nextMonth);
      nextMonthlyStatuses[monthYear] = status;
      if (!nextMonthlyStatuses[nextMonth]) {
        nextMonthlyStatuses[nextMonth] = statusAfterThisMonth;
      }
      if (options?.relievingDate !== undefined) {
        emp.relievingDate = options.relievingDate || undefined;
      }
    } else {
      // Clear any later overrides so the new status cleanly applies from `monthYear` onward
      Object.keys(nextMonthlyStatuses).forEach((m) => {
        if (m > monthYear) {
          delete nextMonthlyStatuses[m];
        }
      });
      nextMonthlyStatuses[monthYear] = status;

      if (status !== 'Active') {
        emp.statusEffectiveMonth = monthYear;
        if (options?.relievingDate !== undefined) {
          emp.relievingDate = options.relievingDate || undefined;
        } else if (status === 'Resigned') {
          const prevMonthEnd = getLastDayOfPreviousMonth(monthYear);
          if (!emp.relievingDate || emp.relievingDate > prevMonthEnd) {
            emp.relievingDate = prevMonthEnd;
          }
        }
      } else {
        if (emp.statusEffectiveMonth && emp.statusEffectiveMonth <= monthYear) {
          emp.statusEffectiveMonth = undefined;
        }
        if (emp.relievingDate && emp.relievingDate.slice(0, 7) < monthYear) {
          emp.relievingDate = undefined;
        }
        if (options?.relievingDate !== undefined) {
          emp.relievingDate = options.relievingDate || undefined;
        }
      }
    }

    emp.monthlyStatuses = nextMonthlyStatuses;
    emp.employmentStatus = getEmployeeStatusForMonth(emp, currentMonthYear);
    emp.updatedAt = new Date().toISOString();

    const saved = await this.putItem<HRMSEmployee>(COLLECTIONS.employees, emp);

    try {
      await this.cleanupInactiveEmployeeRecords(saved);
      if (status === 'Active') {
        await this.reconcileAutomaticDailyAttendance([saved]);
      }
    } catch (err) {
      console.warn('Monthly status reconciliation warning:', err);
    }

    return saved;
  }

  /**
   * Removes attendance records and payroll entries for months/dates where the employee
   * is no longer Active (e.g. after resignation effective month or relieving date),
   * while keeping all historical active months intact.
   */
  async cleanupInactiveEmployeeRecords(emp: HRMSEmployee): Promise<void> {
    const [attSnap, paySnap] = await Promise.all([
      getDocs(query(collection(db, COLLECTIONS.attendance), where('employeeId', '==', emp.id))),
      getDocs(query(collection(db, COLLECTIONS.payroll), where('employeeId', '==', emp.id))),
    ]);

    const attIdsToRemove: string[] = [];
    attSnap.docs.forEach((d) => {
      const rec = { id: d.id, ...d.data() } as AttendanceRecord;
      if (!isEmployeeActiveOnDate(emp, rec.date)) {
        attIdsToRemove.push(rec.id);
      }
    });

    const payIdsToRemove: string[] = [];
    paySnap.docs.forEach((d) => {
      const entry = { id: d.id, ...d.data() } as PayrollEntry;
      if (!isEmployeeActiveForMonth(emp, entry.monthYear)) {
        payIdsToRemove.push(entry.id);
      }
    });

    await Promise.all([
      this.deleteBatchIds(COLLECTIONS.attendance, attIdsToRemove),
      this.deleteBatchIds(COLLECTIONS.payroll, payIdsToRemove),
    ]);
  }

  /* --- ATTENDANCE --- */
  async getAttendanceByMonth(monthYear: string): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, COLLECTIONS.attendance),
        where('date', '>=', `${monthYear}-01`),
        where('date', '<=', `${monthYear}-31`)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.attendance);
    }
  }

  async saveAttendanceRecord(record: AttendanceRecord): Promise<AttendanceRecord> {
    const normalized: AttendanceRecord = {
      ...record,
      id: `${record.employeeId}_${record.date}`,
      updatedAt: new Date().toISOString(),
    };
    return this.putItem<AttendanceRecord>(COLLECTIONS.attendance, normalized);
  }

  async saveAttendanceBatch(records: AttendanceRecord[]): Promise<void> {
    const now = new Date().toISOString();
    const normalized = records.map((rec) => ({
      ...rec,
      id: `${rec.employeeId}_${rec.date}`,
      updatedAt: now,
    }));
    await this.writeBatchItems<AttendanceRecord>(COLLECTIONS.attendance, normalized);
  }

  async deleteAttendanceRecord(id: string): Promise<boolean> {
    return this.deleteItem(COLLECTIONS.attendance, id);
  }

  /**
   * Automatic daily attendance reconciliation up to and including today in Asia/Kolkata.
   * Default rule: Present (P) for eligible working days.
   * Never marks future dates.
   * Never overwrites manually modified attendance records.
   * Only active employees receive automatic attendance.
   */
  async reconcileAutomaticDailyAttendance(
    employees?: HRMSEmployee[],
    policy?: HRMSPolicy,
    holidays?: Holiday[]
  ): Promise<number> {
    const emps = employees && employees.length > 0 ? employees : await this.getEmployees();
    const pol = policy || (await this.getPolicy());
    const hols = holidays || (await this.getHolidays());

    if (emps.length === 0) return 0;

    const todayKolkata = getKolkataDateString();
    const [currentYearStr] = todayKolkata.split('-');
    const currentYear = parseInt(currentYearStr, 10);

    // Fetch current year's attendance records in a single range query
    const attSnap = await getDocs(
      query(
        collection(db, COLLECTIONS.attendance),
        where('date', '>=', `${currentYear}-01-01`),
        where('date', '<=', todayKolkata)
      )
    );
    const existingMap = new Map<string, AttendanceRecord>();
    attSnap.docs.forEach((d) => {
      const rec = { id: d.id, ...d.data() } as AttendanceRecord;
      existingMap.set(`${rec.employeeId}_${rec.date}`, rec);
    });

    const activePaidHolidays =
      pol.holidayPayable === false
        ? []
        : hols.filter((h) => h.paid && h.enabled !== false);

    const recordsToSave: AttendanceRecord[] = [];
    const outdatedPairs = new Set<string>();

    for (const emp of emps) {
      let startDateStr = emp.dateOfJoining || `${currentYear}-01-01`;
      if (startDateStr < `${currentYear}-01-01`) {
        startDateStr = `${currentYear}-01-01`;
      }
      if (startDateStr > todayKolkata) {
        continue;
      }

      const weeklyOffs =
        emp.weeklyOffDays && emp.weeklyOffDays.length > 0
          ? emp.weeklyOffDays
          : pol.weeklyOffDays && pol.weeklyOffDays.length > 0
          ? pol.weeklyOffDays
          : [0];

      const standardDailyHours = emp.standardDailyHours || pol.standardDailyHours || 9;

      const curr = new Date(`${startDateStr}T12:00:00+05:30`);
      const end = new Date(`${todayKolkata}T12:00:00+05:30`);

      while (curr <= end) {
        const dStr = getKolkataDateString(curr);
        if (!isEmployeeActiveOnDate(emp, dStr)) {
          curr.setDate(curr.getDate() + 1);
          continue;
        }

        const key = `${emp.id}_${dStr}`;
        const existing = existingMap.get(key);

        const dayOfWeek = curr.getDay();
        const matchingHoliday = activePaidHolidays.find(
          (h) =>
            h.date === dStr &&
            (!h.applicableEmployeeIds ||
              h.applicableEmployeeIds.length === 0 ||
              h.applicableEmployeeIds.includes(emp.id))
        );
        const isHoliday = Boolean(matchingHoliday);
        const isWeeklyOff = weeklyOffs.includes(dayOfWeek);

        let expectedStatus: AttendanceStatus = 'P';
        let expectedNotes = 'Automatic daily attendance';
        let expectedWorkedHours = standardDailyHours;

        if (isHoliday) {
          expectedStatus = 'PH';
          expectedNotes = matchingHoliday?.name || 'Public/Festival Holiday';
          expectedWorkedHours = 0;
        } else if (isWeeklyOff) {
          expectedStatus = 'WO';
          expectedNotes = 'Weekly Off';
          expectedWorkedHours = 0;
        }

        if (!existing) {
          const newRec: AttendanceRecord = {
            id: key,
            employeeId: emp.id,
            date: dStr,
            status: expectedStatus,
            workedHours: expectedWorkedHours,
            notes: expectedNotes,
            updatedAt: new Date().toISOString(),
          };
          recordsToSave.push(newRec);
          existingMap.set(key, newRec);
        } else {
          const isAutoManaged =
            (!existing.auditHistory || existing.auditHistory.length === 0) &&
            !(existing.overtimeHours && existing.overtimeHours > 0) &&
            !(existing.deductedHours && existing.deductedHours > 0) &&
            (existing.status === 'P' || existing.status === 'WO' || existing.status === 'PH');

          if (isAutoManaged && existing.status !== expectedStatus) {
            const updatedRec: AttendanceRecord = {
              ...existing,
              status: expectedStatus,
              workedHours: expectedWorkedHours,
              notes: expectedNotes,
              updatedAt: new Date().toISOString(),
            };
            recordsToSave.push(updatedRec);
            existingMap.set(key, updatedRec);
            outdatedPairs.add(`${dStr.slice(0, 7)}|${emp.id}`);
          }
        }

        curr.setDate(curr.getDate() + 1);
      }
    }

    if (recordsToSave.length > 0) {
      await this.saveAttendanceBatch(recordsToSave);
    }

    for (const pair of outdatedPairs) {
      const [monthYear, employeeId] = pair.split('|');
      await this.markPayrollOutdated(monthYear, employeeId);
    }

    return recordsToSave.length;
  }

  /**
   * Adjusts leave balance automatically when attendance status changes.
   */
  async adjustLeaveForAttendance(
    employeeId: string,
    dateStr: string,
    newStatus: AttendanceStatus,
    previousStatus: AttendanceStatus
  ): Promise<{ adjusted: boolean; warning?: string }> {
    const year = parseInt(dateStr.slice(0, 4), 10);
    const monthYear = dateStr.slice(0, 7);
    const wasPL = previousStatus === 'PL';
    const isPL = newStatus === 'PL';

    if (wasPL === isPL) {
      if (previousStatus !== newStatus) {
        await this.markPayrollOutdated(monthYear, employeeId);
      }
      return { adjusted: false };
    }

    const balances = await this.getLeaveBalances(year);
    let balance = balances.find((b) => b.employeeId === employeeId);

    if (!balance) {
      const emp = await this.getEmployeeById(employeeId);
      const policy = await this.getPolicy();
      const ent = emp?.paidLeaveEntitlement || policy.annualPaidLeaves;
      balance = {
        employeeId,
        year,
        openingBalance: ent,
        accrued: 0,
        used: 0,
        manualAdjustment: 0,
        expired: 0,
        closingBalance: ent,
      };
    }

    if (isPL) {
      balance.used += 1;
      balance.closingBalance -= 1;
      await this.saveLeaveBalance(balance);

      await this.addLedgerEntry({
        id: `led_att_${Date.now()}`,
        employeeId,
        date: dateStr,
        type: 'debit',
        days: 1,
        description: `Direct attendance mark: Paid Leave on ${dateStr}`,
        balanceAfter: balance.closingBalance,
        timestamp: new Date().toISOString(),
      });
    } else if (wasPL) {
      balance.used = Math.max(0, balance.used - 1);
      balance.closingBalance += 1;
      await this.saveLeaveBalance(balance);

      await this.addLedgerEntry({
        id: `led_att_rest_${Date.now()}`,
        employeeId,
        date: dateStr,
        type: 'cancellation_credit',
        days: 1,
        description: `Restored Paid Leave: attendance changed from PL to ${newStatus} on ${dateStr}`,
        balanceAfter: balance.closingBalance,
        timestamp: new Date().toISOString(),
      });
    }

    await this.markPayrollOutdated(monthYear, employeeId);
    return { adjusted: true };
  }

  /* --- LEAVES --- */
  async getLeaveRecords(year?: number, employeeId?: string): Promise<LeaveRecord[]> {
    try {
      const snap = employeeId
        ? await getDocs(query(collection(db, COLLECTIONS.leaves), where('employeeId', '==', employeeId)))
        : await getDocs(collection(db, COLLECTIONS.leaves));
      let filtered = snap.docs.map((d) => ({ id: d.id, ...d.data() } as LeaveRecord));
      if (year) {
        filtered = filtered.filter((l) => l.startDate.startsWith(String(year)));
      }
      return filtered.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.leaves);
    }
  }

  async getLeaveRequests(): Promise<LeaveRecord[]> {
    return this.getLeaveRecords();
  }

  async saveLeaveRecord(record: LeaveRecord): Promise<LeaveRecord> {
    const normalized: LeaveRecord = {
      ...record,
      id: record.id || `leave-${Date.now()}`,
      recordedAt: record.recordedAt || new Date().toISOString(),
    };
    return this.putItem<LeaveRecord>(COLLECTIONS.leaves, normalized);
  }

  async saveLeaveRequest(record: LeaveRecord): Promise<LeaveRecord> {
    return this.saveLeaveRecord(record);
  }

  async deleteLeaveRecord(id: string): Promise<boolean> {
    return this.deleteItem(COLLECTIONS.leaves, id);
  }

  async getLeaveBalances(year: number): Promise<LeaveBalance[]> {
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.leaveBalances), where('year', '==', year))
      );
      return snap.docs.map((d) => ({ ...(d.data() as LeaveBalance) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.leaveBalances);
    }
  }

  async saveLeaveBalance(balance: LeaveBalance): Promise<void> {
    await this.putItem<LeaveBalance & { id: string }>(COLLECTIONS.leaveBalances, {
      id: `${balance.employeeId}_${balance.year}`,
      ...balance,
    });
  }

  async getLeaveLedger(employeeId?: string): Promise<LeaveLedgerEntry[]> {
    try {
      const snap = employeeId
        ? await getDocs(query(collection(db, COLLECTIONS.leaveLedger), where('employeeId', '==', employeeId)))
        : await getDocs(collection(db, COLLECTIONS.leaveLedger));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as LeaveLedgerEntry));
      return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.leaveLedger);
    }
  }

  async addLedgerEntry(entry: LeaveLedgerEntry): Promise<LeaveLedgerEntry> {
    const normalized: LeaveLedgerEntry = {
      ...entry,
      id: entry.id || `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: entry.timestamp || new Date().toISOString(),
    };
    return this.putItem<LeaveLedgerEntry>(COLLECTIONS.leaveLedger, normalized);
  }

  /* --- HOLIDAYS --- */
  async getHolidays(): Promise<Holiday[]> {
    await this.ensureBaselineConfig();
    const holidays = await this.getAll<Holiday>(COLLECTIONS.holidays);
    return holidays.sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveHoliday(holiday: Holiday): Promise<Holiday> {
    const existing = holiday.id ? await this.getById<Holiday>(COLLECTIONS.holidays, holiday.id) : null;
    const normalized: Holiday = {
      ...holiday,
      id: holiday.id || `hol-${Date.now()}`,
    };
    const saved = await this.putItem<Holiday>(COLLECTIONS.holidays, normalized);

    try {
      await this.reconcileAutomaticDailyAttendance();
      const monthsToOutdate = new Set<string>([saved.date.slice(0, 7)]);
      if (existing?.date) {
        monthsToOutdate.add(existing.date.slice(0, 7));
      }
      for (const monthYear of monthsToOutdate) {
        await this.markPayrollOutdated(monthYear);
      }
    } catch (err) {
      console.warn('Holiday attendance sync warning:', err);
    }

    return saved;
  }

  async deleteHoliday(id: string): Promise<boolean> {
    const holiday = await this.getById<Holiday>(COLLECTIONS.holidays, id);
    const deleted = await this.deleteItem(COLLECTIONS.holidays, id);

    try {
      if (holiday) {
        const monthYear = holiday.date.slice(0, 7);
        const monthAttendance = await this.getAttendanceByMonth(monthYear);
        const autoHolidayIds = monthAttendance
          .filter(
            (rec) =>
              rec.date === holiday.date &&
              rec.status === 'PH' &&
              (!rec.auditHistory || rec.auditHistory.length === 0)
          )
          .map((rec) => rec.id);

        await this.deleteBatchIds(COLLECTIONS.attendance, autoHolidayIds);
        await this.reconcileAutomaticDailyAttendance();
        await this.markPayrollOutdated(monthYear);
      } else {
        await this.reconcileAutomaticDailyAttendance();
      }
    } catch (err) {
      console.warn('Holiday attendance cleanup warning:', err);
    }

    return deleted;
  }

  /* --- OVERTIME --- */
  async getOvertimeRecords(monthYear?: string): Promise<OvertimeRecord[]> {
    try {
      const snap = monthYear
        ? await getDocs(
            query(
              collection(db, COLLECTIONS.overtime),
              where('date', '>=', `${monthYear}-01`),
              where('date', '<=', `${monthYear}-31`)
            )
          )
        : await getDocs(collection(db, COLLECTIONS.overtime));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as OvertimeRecord));
      return list.sort((a, b) => b.date.localeCompare(a.date));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.overtime);
    }
  }

  async saveOvertimeRecord(ot: OvertimeRecord): Promise<OvertimeRecord> {
    const now = new Date().toISOString();
    const normalized: OvertimeRecord = {
      ...ot,
      id: ot.id || `ot-${Date.now()}`,
      createdAt: ot.createdAt || now,
      updatedAt: now,
    };
    const saved = await this.putItem<OvertimeRecord>(COLLECTIONS.overtime, normalized);
    await this.markPayrollOutdated(saved.date.slice(0, 7), saved.employeeId);
    return saved;
  }

  async deleteOvertimeRecord(id: string): Promise<boolean> {
    const item = await this.getById<OvertimeRecord>(COLLECTIONS.overtime, id);
    const res = await this.deleteItem(COLLECTIONS.overtime, id);
    if (item) {
      await this.markPayrollOutdated(item.date.slice(0, 7), item.employeeId);
    }
    return res;
  }

  /* --- SALARY DEDUCTIONS --- */
  async getSalaryDeductions(monthYear?: string, employeeId?: string): Promise<SalaryDeduction[]> {
    try {
      const snap = monthYear
        ? await getDocs(
            query(collection(db, COLLECTIONS.salaryDeductions), where('monthYear', '==', monthYear))
          )
        : employeeId
        ? await getDocs(
            query(collection(db, COLLECTIONS.salaryDeductions), where('employeeId', '==', employeeId))
          )
        : await getDocs(collection(db, COLLECTIONS.salaryDeductions));

      let filtered = snap.docs.map((d) => ({ id: d.id, ...d.data() } as SalaryDeduction));
      if (monthYear && employeeId) {
        filtered = filtered.filter((d) => d.employeeId === employeeId);
      }
      return filtered.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.salaryDeductions);
    }
  }

  async saveSalaryDeduction(deduction: SalaryDeduction): Promise<SalaryDeduction> {
    const normalized: SalaryDeduction = {
      ...deduction,
      id: deduction.id || `ded-${Date.now()}`,
      recordedAt: deduction.recordedAt || new Date().toISOString(),
    };
    const saved = await this.putItem<SalaryDeduction>(COLLECTIONS.salaryDeductions, normalized);
    await this.markPayrollOutdated(saved.monthYear, saved.employeeId);
    return saved;
  }

  async deleteSalaryDeduction(id: string): Promise<boolean> {
    const item = await this.getById<SalaryDeduction>(COLLECTIONS.salaryDeductions, id);
    const res = await this.deleteItem(COLLECTIONS.salaryDeductions, id);
    if (item) {
      await this.markPayrollOutdated(item.monthYear, item.employeeId);
    }
    return res;
  }

  /* --- PAYROLL --- */
  async getPayrollEntries(monthYear: string): Promise<PayrollEntry[]> {
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.payroll), where('monthYear', '==', monthYear))
      );
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as PayrollEntry));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.payroll);
    }
  }

  async savePayrollEntry(entry: PayrollEntry): Promise<PayrollEntry> {
    const now = new Date().toISOString();
    const normalized: PayrollEntry = {
      ...entry,
      id: `${entry.employeeId}_${entry.monthYear}`,
      createdAt: entry.createdAt || now,
      updatedAt: now,
    };
    return this.putItem<PayrollEntry>(COLLECTIONS.payroll, normalized);
  }

  async savePayrollBatch(entries: PayrollEntry[]): Promise<void> {
    const now = new Date().toISOString();
    const normalized = entries.map((e) => ({
      ...e,
      id: `${e.employeeId}_${e.monthYear}`,
      createdAt: e.createdAt || now,
      updatedAt: now,
    }));
    await this.writeBatchItems<PayrollEntry>(COLLECTIONS.payroll, normalized);
  }

  async markPayrollOutdated(monthYear: string, employeeId?: string): Promise<void> {
    try {
      const entries = await this.getPayrollEntries(monthYear);
      if (entries.length === 0) return;

      const toUpdate = employeeId
        ? entries.filter((e) => e.employeeId === employeeId && e.isSaved)
        : entries.filter((e) => e.isSaved);

      if (toUpdate.length === 0) return;

      const now = new Date().toISOString();
      await this.savePayrollBatch(
        toUpdate.map((entry) => ({
          ...entry,
          isOutdated: true,
          updatedAt: now,
        }))
      );
    } catch (err) {
      console.warn('Failed to mark payroll as outdated:', err);
    }
  }

  /* --- SALARY SLIPS --- */
  async getSalarySlips(monthYear?: string, employeeId?: string): Promise<SalarySlipRecord[]> {
    try {
      const snap = monthYear
        ? await getDocs(
            query(collection(db, COLLECTIONS.salarySlips), where('monthYear', '==', monthYear))
          )
        : employeeId
        ? await getDocs(
            query(collection(db, COLLECTIONS.salarySlips), where('employeeId', '==', employeeId))
          )
        : await getDocs(collection(db, COLLECTIONS.salarySlips));

      let filtered = snap.docs.map((d) => ({ id: d.id, ...d.data() } as SalarySlipRecord));
      if (monthYear && employeeId) {
        filtered = filtered.filter((s) => s.employeeId === employeeId);
      }
      return filtered.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.salarySlips);
    }
  }

  async saveSalarySlip(slip: SalarySlipRecord): Promise<SalarySlipRecord> {
    return this.putItem<SalarySlipRecord>(COLLECTIONS.salarySlips, slip);
  }

  async getNextPayslipNumber(monthYear: string): Promise<{ payslipNumber: string; sequenceNumber: number }> {
    const monthSlips = await this.getSalarySlips(monthYear);
    const maxSeq = monthSlips.reduce((max, s) => Math.max(max, s.sequenceNumber || 0), 0);
    const nextSeq = maxSeq + 1;
    const formatted = `PAY-${monthYear.replace('-', '')}-${String(nextSeq).padStart(4, '0')}`;
    return { payslipNumber: formatted, sequenceNumber: nextSeq };
  }

  async generateSalarySlip(entry: PayrollEntry, versionReason?: string): Promise<SalarySlipRecord> {
    const existingSlips = await this.getSalarySlips(entry.monthYear, entry.employeeId);
    const activeExisting = existingSlips.find((s) => s.status === 'Active');

    let version = 1;
    let payslipNumber: string;
    let sequenceNumber: number;

    if (activeExisting) {
      version = activeExisting.version + 1;
      payslipNumber = activeExisting.payslipNumber;
      sequenceNumber = activeExisting.sequenceNumber;

      await this.saveSalarySlip({
        ...activeExisting,
        status: 'Superseded',
        supersededReason: versionReason || 'Regenerated due to payroll recalculation',
      });
    } else {
      const nextNum = await this.getNextPayslipNumber(entry.monthYear);
      payslipNumber = nextNum.payslipNumber;
      sequenceNumber = nextNum.sequenceNumber;
    }

    const slipRecord: SalarySlipRecord = {
      id: `slip_${entry.employeeId}_${entry.monthYear}_v${version}`,
      payslipNumber,
      sequenceNumber,
      employeeId: entry.employeeId,
      employeeName: entry.employeeName,
      monthYear: entry.monthYear,
      version,
      generatedAt: new Date().toISOString(),
      generatedBy: 'Administrator',
      snapshot: { ...entry },
      status: 'Active',
    };

    return this.saveSalarySlip(slipRecord);
  }

  /* --- POLICIES --- */
  async getPolicy(): Promise<HRMSPolicy> {
    await this.ensureBaselineConfig();
    const policy = await this.getById<HRMSPolicy>(COLLECTIONS.policies, 'policy_default');
    return policy || DEFAULT_HRMS_POLICY;
  }

  async savePolicy(policy: HRMSPolicy): Promise<HRMSPolicy> {
    const normalized: HRMSPolicy = {
      ...policy,
      id: 'policy_default',
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.putItem<HRMSPolicy>(COLLECTIONS.policies, normalized);
    try {
      await this.reconcileAutomaticDailyAttendance();
    } catch (err) {
      console.warn('Policy attendance sync warning:', err);
    }
    return saved;
  }

  async resetPolicyToDefault(): Promise<HRMSPolicy> {
    return this.savePolicy({
      ...DEFAULT_HRMS_POLICY,
      updatedAt: new Date().toISOString(),
    });
  }
}

export const hrmsRepo = new HRMSFirestoreRepository();
