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

const DB_NAME = 'webtechnoz_hrms_db';
const DB_VERSION = 2;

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
  defaultOvertimeMultiplier: 1.0, // 1.0x standard multiplier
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

class HRMSStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private async getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        const stores = [
          'employees',
          'attendance',
          'leaves',
          'leave_balances',
          'leave_ledger',
          'holidays',
          'overtime',
          'payroll',
          'policies',
          'salary_deductions',
          'salary_slips',
        ];

        stores.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        });
      };

      request.onsuccess = async () => {
        const db = request.result;
        await this.checkAndSeed(db);
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  private async checkAndSeed(db: IDBDatabase): Promise<void> {
    return new Promise((resolve) => {
      const tx = db.transaction(['policies'], 'readonly');
      const policyStore = tx.objectStore('policies');
      const countReq = policyStore.count();

      countReq.onsuccess = async () => {
        if (countReq.result === 0) {
          await this.performSeed(db);
        }
        resolve();
      };
      countReq.onerror = () => resolve();
    });
  }

  private async performSeed(db: IDBDatabase): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['policies', 'holidays'], 'readwrite');
      // 1. Seed Default Policy
      tx.objectStore('policies').put(DEFAULT_HRMS_POLICY);
      // 2. Seed Standard Holidays
      INITIAL_HOLIDAYS.forEach((h) => tx.objectStore('holidays').put(h));

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearAllOperationalData(): Promise<void> {
    const db = await this.getDB();
    const stores = [
      'employees',
      'attendance',
      'leaves',
      'leave_balances',
      'leave_ledger',
      'overtime',
      'payroll',
      'salary_deductions',
      'salary_slips',
    ];

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite');
      stores.forEach((s) => tx.objectStore(s).clear());
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /* --- GENERIC HELPER METHODS --- */
  private async getAll<T>(storeName: string): Promise<T[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  private async getById<T>(storeName: string, id: string): Promise<T | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  private async putItem<T>(storeName: string, item: T): Promise<T> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  private async deleteItem(storeName: string, id: string): Promise<boolean> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  /* --- EMPLOYEES --- */
  async getEmployees(): Promise<HRMSEmployee[]> {
    const employees = await this.getAll<HRMSEmployee>('employees');
    return employees.sort((a, b) => a.id.localeCompare(b.id));
  }

  async getEmployeeById(id: string): Promise<HRMSEmployee | null> {
    return this.getById<HRMSEmployee>('employees', id);
  }

  async saveEmployee(emp: HRMSEmployee): Promise<HRMSEmployee> {
    if (!emp.id) {
      const all = await this.getEmployees();
      const nextNum = all.length + 1;
      emp.id = `EMP-${String(nextNum).padStart(4, '0')}`;
      emp.createdAt = new Date().toISOString();
    }
    emp.updatedAt = new Date().toISOString();
    return this.putItem<HRMSEmployee>('employees', emp);
  }

  async setEmployeeStatus(id: string, status: EmploymentStatus): Promise<HRMSEmployee | null> {
    const emp = await this.getEmployeeById(id);
    if (!emp) return null;
    emp.employmentStatus = status;
    emp.updatedAt = new Date().toISOString();
    return this.putItem<HRMSEmployee>('employees', emp);
  }

  /* --- ATTENDANCE --- */
  async getAttendanceByMonth(monthYear: string): Promise<AttendanceRecord[]> {
    const all = await this.getAll<AttendanceRecord>('attendance');
    return all.filter((a) => a.date.startsWith(monthYear));
  }

  async saveAttendanceRecord(record: AttendanceRecord): Promise<AttendanceRecord> {
    record.id = `${record.employeeId}_${record.date}`;
    record.updatedAt = new Date().toISOString();
    return this.putItem<AttendanceRecord>('attendance', record);
  }

  async saveAttendanceBatch(records: AttendanceRecord[]): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('attendance', 'readwrite');
      const store = tx.objectStore('attendance');
      records.forEach((rec) => {
        rec.id = `${rec.employeeId}_${rec.date}`;
        rec.updatedAt = new Date().toISOString();
        store.put(rec);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteAttendanceRecord(id: string): Promise<boolean> {
    return this.deleteItem('attendance', id);
  }

  /**
   * Automatic daily attendance reconciliation up to and including today in Asia/Kolkata.
   * Default rule: Present (P) for eligible working days.
   * Never marks future dates.
   * Never overwrites existing/manually modified attendance records.
   * Never marks configured weekly offs as Present (marks WO).
   * Never marks declared company holidays as Present (marks PH).
   * Only active employees receive automatic attendance.
   * Does not mark dates before employee's joining date.
   */
  async reconcileAutomaticDailyAttendance(
    employees?: HRMSEmployee[],
    policy?: HRMSPolicy,
    holidays?: Holiday[]
  ): Promise<number> {
    const emps = employees && employees.length > 0 ? employees : await this.getEmployees();
    const pol = policy || (await this.getPolicy());
    const hols = holidays || (await this.getHolidays());

    const activeEmps = emps.filter((e) => e.employmentStatus === 'Active');
    if (activeEmps.length === 0) return 0;

    const todayKolkata = getKolkataDateString();
    const [currentYearStr] = todayKolkata.split('-');
    const currentYear = parseInt(currentYearStr, 10);

    const allAttendance = await this.getAll<AttendanceRecord>('attendance');
    const existingKeys = new Set(allAttendance.map((a) => `${a.employeeId}_${a.date}`));

    const paidHolidayDates = new Set(hols.filter((h) => h.paid).map((h) => h.date));
    const missingRecords: AttendanceRecord[] = [];

    for (const emp of activeEmps) {
      // Start date: employee's date of joining or Jan 1 of current year
      let startDateStr = emp.dateOfJoining || `${currentYear}-01-01`;
      if (startDateStr < `${currentYear}-01-01`) {
        startDateStr = `${currentYear}-01-01`;
      }
      if (startDateStr > todayKolkata) {
        continue;
      }

      // Weekly offs: employee-specific overrides company policy, default [0] (Sunday)
      const weeklyOffs =
        emp.weeklyOffDays && emp.weeklyOffDays.length > 0
          ? emp.weeklyOffDays
          : pol.weeklyOffDays && pol.weeklyOffDays.length > 0
          ? pol.weeklyOffDays
          : [0];

      let curr = new Date(`${startDateStr}T12:00:00+05:30`);
      const end = new Date(`${todayKolkata}T12:00:00+05:30`);

      while (curr <= end) {
        const dStr = getKolkataDateString(curr);
        const key = `${emp.id}_${dStr}`;

        if (!existingKeys.has(key)) {
          const dayOfWeek = curr.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
          const isHoliday = paidHolidayDates.has(dStr);
          const isWeeklyOff = weeklyOffs.includes(dayOfWeek);

          let status: AttendanceStatus = 'P';
          let notes = 'Automatic daily attendance';

          if (isHoliday) {
            status = 'PH';
            notes = 'Public/Festival Holiday';
          } else if (isWeeklyOff) {
            status = 'WO';
            notes = 'Weekly Off';
          }

          missingRecords.push({
            id: key,
            employeeId: emp.id,
            date: dStr,
            status,
            workedHours: status === 'P' ? (emp.standardDailyHours || pol.standardDailyHours || 9) : 0,
            notes,
            updatedAt: new Date().toISOString(),
          });
          existingKeys.add(key);
        }

        curr.setDate(curr.getDate() + 1);
      }
    }

    if (missingRecords.length > 0) {
      await this.saveAttendanceBatch(missingRecords);
    }

    return missingRecords.length;
  }

  /**
   * Adjusts leave balance automatically when attendance status changes.
   * If changed to PL: deducts eligible leave and writes ledger debit.
   * If changed from PL to non-PL: restores leave and writes ledger credit.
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
    const all = await this.getAll<LeaveRecord>('leaves');
    let filtered = all;
    if (year) {
      filtered = filtered.filter((l) => l.startDate.startsWith(String(year)));
    }
    if (employeeId) {
      filtered = filtered.filter((l) => l.employeeId === employeeId);
    }
    return filtered.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
  }

  async getLeaveRequests(): Promise<LeaveRecord[]> {
    return this.getLeaveRecords();
  }

  async saveLeaveRecord(record: LeaveRecord): Promise<LeaveRecord> {
    if (!record.id) {
      record.id = `leave-${Date.now()}`;
      record.recordedAt = new Date().toISOString();
    }
    return this.putItem<LeaveRecord>('leaves', record);
  }

  async saveLeaveRequest(record: LeaveRecord): Promise<LeaveRecord> {
    return this.saveLeaveRecord(record);
  }

  async deleteLeaveRecord(id: string): Promise<boolean> {
    return this.deleteItem('leaves', id);
  }

  async getLeaveBalances(year: number): Promise<LeaveBalance[]> {
    const all = await this.getAll<LeaveBalance & { id: string }>('leave_balances');
    return all.filter((b) => b.year === year);
  }

  async saveLeaveBalance(balance: LeaveBalance): Promise<void> {
    await this.putItem<LeaveBalance & { id: string }>('leave_balances', {
      id: `${balance.employeeId}_${balance.year}`,
      ...balance,
    });
  }

  async getLeaveLedger(employeeId?: string): Promise<LeaveLedgerEntry[]> {
    const all = await this.getAll<LeaveLedgerEntry>('leave_ledger');
    const filtered = employeeId ? all.filter((l) => l.employeeId === employeeId) : all;
    return filtered.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async addLedgerEntry(entry: LeaveLedgerEntry): Promise<LeaveLedgerEntry> {
    if (!entry.id) {
      entry.id = `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      entry.timestamp = new Date().toISOString();
    }
    return this.putItem<LeaveLedgerEntry>('leave_ledger', entry);
  }

  /* --- HOLIDAYS --- */
  async getHolidays(): Promise<Holiday[]> {
    const holidays = await this.getAll<Holiday>('holidays');
    return holidays.sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveHoliday(holiday: Holiday): Promise<Holiday> {
    if (!holiday.id) {
      holiday.id = `hol-${Date.now()}`;
    }
    return this.putItem<Holiday>('holidays', holiday);
  }

  async deleteHoliday(id: string): Promise<boolean> {
    return this.deleteItem('holidays', id);
  }

  /* --- OVERTIME --- */
  async getOvertimeRecords(monthYear?: string): Promise<OvertimeRecord[]> {
    const all = await this.getAll<OvertimeRecord>('overtime');
    const filtered = monthYear ? all.filter((o) => o.date.startsWith(monthYear)) : all;
    return filtered.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveOvertimeRecord(ot: OvertimeRecord): Promise<OvertimeRecord> {
    if (!ot.id) {
      ot.id = `ot-${Date.now()}`;
      ot.createdAt = new Date().toISOString();
    }
    ot.updatedAt = new Date().toISOString();
    const saved = await this.putItem<OvertimeRecord>('overtime', ot);
    await this.markPayrollOutdated(ot.date.slice(0, 7), ot.employeeId);
    return saved;
  }

  async deleteOvertimeRecord(id: string): Promise<boolean> {
    const all = await this.getOvertimeRecords();
    const item = all.find((o) => o.id === id);
    const res = await this.deleteItem('overtime', id);
    if (item) {
      await this.markPayrollOutdated(item.date.slice(0, 7), item.employeeId);
    }
    return res;
  }

  /* --- SALARY DEDUCTIONS --- */
  async getSalaryDeductions(monthYear?: string, employeeId?: string): Promise<SalaryDeduction[]> {
    const all = await this.getAll<SalaryDeduction>('salary_deductions');
    let filtered = all;
    if (monthYear) {
      filtered = filtered.filter((d) => d.monthYear === monthYear);
    }
    if (employeeId) {
      filtered = filtered.filter((d) => d.employeeId === employeeId);
    }
    return filtered.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
  }

  async saveSalaryDeduction(deduction: SalaryDeduction): Promise<SalaryDeduction> {
    if (!deduction.id) {
      deduction.id = `ded-${Date.now()}`;
      deduction.recordedAt = new Date().toISOString();
    }
    const saved = await this.putItem<SalaryDeduction>('salary_deductions', deduction);
    await this.markPayrollOutdated(deduction.monthYear, deduction.employeeId);
    return saved;
  }

  async deleteSalaryDeduction(id: string): Promise<boolean> {
    const all = await this.getSalaryDeductions();
    const item = all.find((d) => d.id === id);
    const res = await this.deleteItem('salary_deductions', id);
    if (item) {
      await this.markPayrollOutdated(item.monthYear, item.employeeId);
    }
    return res;
  }

  /* --- PAYROLL --- */
  async getPayrollEntries(monthYear: string): Promise<PayrollEntry[]> {
    const all = await this.getAll<PayrollEntry>('payroll');
    return all.filter((p) => p.monthYear === monthYear);
  }

  async savePayrollEntry(entry: PayrollEntry): Promise<PayrollEntry> {
    entry.id = `${entry.employeeId}_${entry.monthYear}`;
    entry.updatedAt = new Date().toISOString();
    return this.putItem<PayrollEntry>('payroll', entry);
  }

  async savePayrollBatch(entries: PayrollEntry[]): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('payroll', 'readwrite');
      const store = tx.objectStore('payroll');
      entries.forEach((e) => {
        e.id = `${e.employeeId}_${e.monthYear}`;
        e.updatedAt = new Date().toISOString();
        store.put(e);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async markPayrollOutdated(monthYear: string, employeeId?: string): Promise<void> {
    try {
      const entries = await this.getPayrollEntries(monthYear);
      if (entries.length === 0) return;

      const toUpdate = employeeId
        ? entries.filter((e) => e.employeeId === employeeId && e.isSaved)
        : entries.filter((e) => e.isSaved);

      if (toUpdate.length === 0) return;

      for (const entry of toUpdate) {
        entry.isOutdated = true;
        entry.updatedAt = new Date().toISOString();
        await this.savePayrollEntry(entry);
      }
    } catch (err) {
      console.warn('Failed to mark payroll as outdated:', err);
    }
  }

  /* --- SALARY SLIPS --- */
  async getSalarySlips(monthYear?: string, employeeId?: string): Promise<SalarySlipRecord[]> {
    const all = await this.getAll<SalarySlipRecord>('salary_slips');
    let filtered = all;
    if (monthYear) {
      filtered = filtered.filter((s) => s.monthYear === monthYear);
    }
    if (employeeId) {
      filtered = filtered.filter((s) => s.employeeId === employeeId);
    }
    return filtered.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  }

  async saveSalarySlip(slip: SalarySlipRecord): Promise<SalarySlipRecord> {
    return this.putItem<SalarySlipRecord>('salary_slips', slip);
  }

  async getNextPayslipNumber(monthYear: string): Promise<{ payslipNumber: string; sequenceNumber: number }> {
    const allSlips = await this.getAll<SalarySlipRecord>('salary_slips');
    const monthSlips = allSlips.filter((s) => s.monthYear === monthYear);
    const nextSeq = monthSlips.length + 1;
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

      activeExisting.status = 'Superseded';
      activeExisting.supersededReason = versionReason || 'Regenerated due to payroll recalculation';
      await this.saveSalarySlip(activeExisting);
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
    const policy = await this.getById<HRMSPolicy>('policies', 'policy_default');
    return policy || DEFAULT_HRMS_POLICY;
  }

  async savePolicy(policy: HRMSPolicy): Promise<HRMSPolicy> {
    policy.id = 'policy_default';
    policy.updatedAt = new Date().toISOString();
    return this.putItem<HRMSPolicy>('policies', policy);
  }

  async resetHRMSDemoData(): Promise<void> {
    const db = await this.getDB();
    const stores = [
      'employees',
      'attendance',
      'leaves',
      'leave_balances',
      'leave_ledger',
      'holidays',
      'overtime',
      'payroll',
      'policies',
      'salary_deductions',
      'salary_slips',
    ];

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite');
      stores.forEach((s) => tx.objectStore(s).clear());
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    await this.performSeed(db);
  }
}

export const hrmsRepo = new HRMSStorage();
