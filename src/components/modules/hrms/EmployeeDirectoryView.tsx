import React, { useState, useMemo } from 'react';
import {
  HRMSEmployee,
  EmploymentStatus,
  EmploymentType,
} from '../../../modules/hrms/types';
import { hrmsRepo, getKolkataDateString } from '../../../modules/hrms/storage/hrmsRepository';
import {
  getCurrentMonthStatus,
  getNextMonthYear,
  getLastDayOfPreviousMonth,
  formatMonthYearShort,
} from '../../../modules/hrms/utils/employeeStatus';
import { formatINR } from '../../../modules/hrms/utils/numberToWords';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Edit,
  UserX,
  UserCheck,
  CheckCircle,
  Building2,
  Briefcase,
  Calendar,
  IndianRupee,
  Phone,
  Mail,
  X,
  Eye,
  Trash2,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface EmployeeDirectoryViewProps {
  employees: HRMSEmployee[];
  onRefresh: () => void;
}

export const EmployeeDirectoryView: React.FC<EmployeeDirectoryViewProps> = ({
  employees,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EmploymentStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | EmploymentType>('ALL');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<HRMSEmployee | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<HRMSEmployee | null>(null);
  const [statusModalEmployee, setStatusModalEmployee] = useState<HRMSEmployee | null>(null);
  const [deleteModalEmployee, setDeleteModalEmployee] = useState<HRMSEmployee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [quickStatus, setQuickStatus] = useState<EmploymentStatus>('Resigned');
  const [quickEffectiveMonth, setQuickEffectiveMonth] = useState<string>(() => getKolkataDateString().slice(0, 7));
  const [quickRelievingDate, setQuickRelievingDate] = useState<string>('');
  const [quickScope, setQuickScope] = useState<'from_month_onward' | 'single_month'>('from_month_onward');

  // Form State
  const [formData, setFormData] = useState({
    id: '',
    fullName: '',
    email: '',
    phone: '',
    department: 'Engineering',
    designation: '',
    dateOfJoining: getKolkataDateString(),
    relievingDate: '',
    statusEffectiveMonth: '',
    employmentType: 'Full-time' as EmploymentType,
    employmentStatus: 'Active' as EmploymentStatus,
    monthlyBaseSalary: 50000,
    salaryEffectiveDate: getKolkataDateString(),
    standardWorkingDays: 26,
    standardDailyHours: 9,
    weeklyOffDays: [0] as number[], // Default: Sunday [0]
    overtimeEligible: true,
    overtimeMultiplier: 1.5, // 1.5x standard
    paidLeaveEntitlement: 18,
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    panNumber: '',
    upiId: '',
    notes: '',
  });

  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const currentStatus = getCurrentMonthStatus(emp);
      const matchesSearch =
        emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.designation.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept = departmentFilter === 'ALL' || emp.department === departmentFilter;
      const matchesStatus = statusFilter === 'ALL' || currentStatus === statusFilter;
      const matchesType = typeFilter === 'ALL' || emp.employmentType === typeFilter;

      return matchesSearch && matchesDept && matchesStatus && matchesType;
    });
  }, [employees, searchQuery, departmentFilter, statusFilter, typeFilter]);

  // Quick stats (based on current month effective status)
  const activeCount = employees.filter((e) => getCurrentMonthStatus(e) === 'Active').length;
  const totalSalarySpend = employees
    .filter((e) => getCurrentMonthStatus(e) === 'Active')
    .reduce((acc, curr) => acc + (curr.monthlyBaseSalary || 0), 0);

  const handleOpenAdd = () => {
    const todayStr = getKolkataDateString();
    setEditingEmployee(null);
    setFormData({
      id: '',
      fullName: '',
      email: '',
      phone: '',
      department: 'Engineering',
      designation: '',
      dateOfJoining: todayStr,
      relievingDate: '',
      statusEffectiveMonth: '',
      employmentType: 'Full-time',
      employmentStatus: 'Active',
      monthlyBaseSalary: 50000,
      salaryEffectiveDate: todayStr,
      standardWorkingDays: 26,
      standardDailyHours: 9,
      weeklyOffDays: [0], // Default: Sunday
      overtimeEligible: true,
      overtimeMultiplier: 1.5,
      paidLeaveEntitlement: 18,
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      panNumber: '',
      upiId: '',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (emp: HRMSEmployee) => {
    const effectiveStatus = getCurrentMonthStatus(emp);
    setEditingEmployee(emp);
    setFormData({
      id: emp.id,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      department: emp.department,
      designation: emp.designation,
      dateOfJoining: emp.dateOfJoining,
      relievingDate: emp.relievingDate || '',
      statusEffectiveMonth: emp.statusEffectiveMonth || '',
      employmentType: emp.employmentType,
      employmentStatus: effectiveStatus,
      monthlyBaseSalary: emp.monthlyBaseSalary,
      salaryEffectiveDate: emp.salaryEffectiveDate,
      standardWorkingDays: emp.standardWorkingDays,
      standardDailyHours: emp.standardDailyHours,
      weeklyOffDays: emp.weeklyOffDays && emp.weeklyOffDays.length > 0 ? emp.weeklyOffDays : [0],
      overtimeEligible: emp.overtimeEligible,
      overtimeMultiplier: emp.overtimeMultiplier || 1.5,
      paidLeaveEntitlement: emp.paidLeaveEntitlement,
      bankName: emp.bankDetails?.bankName || '',
      accountNumber: emp.bankDetails?.accountNumber || '',
      ifscCode: emp.bankDetails?.ifscCode || '',
      panNumber: emp.bankDetails?.panNumber || '',
      upiId: emp.bankDetails?.upiId || '',
      notes: emp.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim()) return;

    const currentMonth = getKolkataDateString().slice(0, 7);
    const nextMonthlyStatuses: Record<string, EmploymentStatus> = {
      ...(editingEmployee?.monthlyStatuses || {}),
    };

    let finalEffectiveMonth: string | undefined = formData.statusEffectiveMonth || undefined;
    let finalRelievingDate: string | undefined = formData.relievingDate || undefined;

    if (formData.employmentStatus !== 'Active') {
      if (!finalEffectiveMonth) {
        finalEffectiveMonth = finalRelievingDate
          ? getNextMonthYear(finalRelievingDate.slice(0, 7))
          : currentMonth;
      }
      if (formData.employmentStatus === 'Resigned' && !finalRelievingDate) {
        finalRelievingDate = getLastDayOfPreviousMonth(finalEffectiveMonth);
      }
      // Clear overrides after finalEffectiveMonth and set this status from finalEffectiveMonth onward
      Object.keys(nextMonthlyStatuses).forEach((m) => {
        if (m > finalEffectiveMonth!) {
          delete nextMonthlyStatuses[m];
        }
      });
      nextMonthlyStatuses[finalEffectiveMonth] = formData.employmentStatus;
    } else {
      // Reactivated to Active
      if (finalEffectiveMonth) {
        Object.keys(nextMonthlyStatuses).forEach((m) => {
          if (m >= finalEffectiveMonth!) {
            delete nextMonthlyStatuses[m];
          }
        });
        nextMonthlyStatuses[finalEffectiveMonth] = 'Active';
      } else {
        // Clear current/future non-active overrides if set to Active globally
        Object.keys(nextMonthlyStatuses).forEach((m) => {
          if (m >= currentMonth && nextMonthlyStatuses[m] !== 'Active') {
            delete nextMonthlyStatuses[m];
          }
        });
        if (Object.keys(nextMonthlyStatuses).length > 0) {
          nextMonthlyStatuses[currentMonth] = 'Active';
        }
      }
      finalEffectiveMonth = undefined;
      finalRelievingDate = undefined;
    }

    const saved = await hrmsRepo.saveEmployee({
      id: editingEmployee ? editingEmployee.id : '',
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      department: formData.department,
      designation: formData.designation,
      dateOfJoining: formData.dateOfJoining,
      relievingDate: finalRelievingDate,
      statusEffectiveMonth: finalEffectiveMonth,
      monthlyStatuses: Object.keys(nextMonthlyStatuses).length > 0 ? nextMonthlyStatuses : undefined,
      employmentType: formData.employmentType,
      employmentStatus: formData.employmentStatus,
      monthlyBaseSalary: Number(formData.monthlyBaseSalary),
      salaryEffectiveDate: formData.salaryEffectiveDate,
      standardWorkingDays: Number(formData.standardWorkingDays),
      standardDailyHours: Number(formData.standardDailyHours),
      weeklyOffDays: formData.weeklyOffDays && formData.weeklyOffDays.length > 0 ? formData.weeklyOffDays : [0],
      overtimeEligible: formData.overtimeEligible,
      overtimeMultiplier: Number(formData.overtimeMultiplier) || 1.5,
      paidLeaveEntitlement: Number(formData.paidLeaveEntitlement),
      bankDetails: {
        bankName: formData.bankName,
        accountNumber: formData.accountNumber,
        ifscCode: formData.ifscCode,
        panNumber: formData.panNumber,
        upiId: formData.upiId,
      },
      notes: formData.notes,
      createdAt: editingEmployee?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (formData.employmentStatus === 'Active') {
      await hrmsRepo.reconcileAutomaticDailyAttendance([saved]);
    }

    setIsModalOpen(false);
    onRefresh();
  };

  const handleOpenStatusModal = (emp: HRMSEmployee) => {
    const currentMonth = getKolkataDateString().slice(0, 7);
    const currentStatus = getCurrentMonthStatus(emp);
    const defaultNextStatus: EmploymentStatus = currentStatus === 'Active' ? 'Resigned' : 'Active';
    setStatusModalEmployee(emp);
    setQuickStatus(defaultNextStatus);
    setQuickEffectiveMonth(emp.statusEffectiveMonth || currentMonth);
    setQuickRelievingDate(
      emp.relievingDate ||
        (defaultNextStatus === 'Resigned' ? getLastDayOfPreviousMonth(currentMonth) : '')
    );
    setQuickScope('from_month_onward');
  };

  const handleConfirmQuickStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalEmployee || !quickEffectiveMonth) return;

    await hrmsRepo.setEmployeeMonthlyStatus(
      statusModalEmployee.id,
      quickEffectiveMonth,
      quickStatus,
      {
        scope: quickScope,
        relievingDate:
          quickStatus === 'Resigned'
            ? quickRelievingDate || getLastDayOfPreviousMonth(quickEffectiveMonth)
            : quickStatus === 'Active'
            ? ''
            : quickRelievingDate || undefined,
      }
    );

    setStatusModalEmployee(null);
    onRefresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteModalEmployee) return;
    setDeleting(true);
    try {
      await hrmsRepo.deleteEmployee(deleteModalEmployee.id);
      setDeleteModalEmployee(null);
      onRefresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Metric Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Total Staff</span>
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {employees.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">registered</span>
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Active Employees</span>
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {activeCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">on payroll</span>
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Monthly Commitment</span>
            <IndianRupee className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {formatINR(totalSalarySpend)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">base/mo</span>
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Departments</span>
            <Building2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {departments.length - 1}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">functional units</span>
          </div>
        </div>
      </div>

      {/* Action and Filter Toolbar */}
      <div className="bg-white dark:bg-[#1E293B] p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 flex-1">
          {/* Search */}
          <div className="relative min-w-0 sm:min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ID, name, email, designation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  Dept: {d === 'ALL' ? 'All' : d}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full sm:w-auto px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Status: All</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive</option>
              <option value="Resigned">Resigned</option>
            </select>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<UserPlus className="w-4 h-4" />}
          onClick={handleOpenAdd}
          className="w-full md:w-auto"
        >
          Onboard Employee
        </Button>
      </div>

      {/* Directory Container */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        {/* Mobile Employee Cards */}
        <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-[#334155]">
          {filteredEmployees.length === 0 ? (
            <div className="text-center py-10 px-4 text-sm text-slate-400">
              {employees.length === 0
                ? 'No staff records found in the database yet. Click "Onboard Employee" to add your first team member.'
                : 'No employees matching the current filters.'}
            </div>
          ) : (
            filteredEmployees.map((emp) => {
              const effectiveStatus = getCurrentMonthStatus(emp);
              return (
              <div key={emp.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">{emp.id}</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          effectiveStatus === 'Active'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/35'
                            : effectiveStatus === 'Inactive'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/35'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35'
                        }`}
                      >
                        {effectiveStatus}
                      </span>
                      {emp.statusEffectiveMonth && effectiveStatus !== 'Active' && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          from {formatMonthYearShort(emp.statusEffectiveMonth)}
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-base text-[#0F172A] dark:text-white mt-0.5 truncate">{emp.fullName}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{emp.designation} · {emp.department}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-sm text-[#0F172A] dark:text-white tabular-nums">{formatINR(emp.monthlyBaseSalary)}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{emp.employmentType}</div>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 break-all">
                  <div>{emp.email}</div>
                  <div>
                    {emp.phone} · Joined {emp.dateOfJoining}
                    {emp.relievingDate ? ` · Last Day ${emp.relievingDate}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setViewingEmployee(emp)}
                    className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    onClick={() => handleOpenEdit(emp)}
                    className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 border border-transparent dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleOpenStatusModal(emp)}
                    className={`min-w-[40px] min-h-[38px] px-2.5 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                      effectiveStatus === 'Active'
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-transparent dark:border-amber-500/30 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-50 dark:bg-emerald-500/15 border-transparent dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    }`}
                    title="Change Monthly Status (Active / Inactive / Resigned)"
                  >
                    {effectiveStatus === 'Active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setDeleteModalEmployee(emp)}
                    className="min-w-[40px] min-h-[38px] px-2.5 rounded-lg flex items-center justify-center bg-rose-50 dark:bg-rose-500/15 border border-transparent dark:border-rose-500/30 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                    title="Delete Employee"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Employee ID</th>
                <th className="py-3 px-4">Full Name & Contact</th>
                <th className="py-3 px-4">Department & Role</th>
                <th className="py-3 px-4">Type & Joined</th>
                <th className="py-3 px-4">Monthly Salary</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {employees.length === 0
                      ? 'No staff records found in the database yet. Click "Onboard Employee" to add your first team member.'
                      : 'No employees matching the current filters.'}
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const effectiveStatus = getCurrentMonthStatus(emp);
                  return (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-[#0F172A] dark:text-white">
                      {emp.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A] dark:text-white">
                        {emp.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{emp.email}</span>
                        <span>·</span>
                        <span>{emp.phone}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A] dark:text-white">
                        {emp.designation}
                      </div>
                      <div className="text-[11px] text-slate-500">{emp.department}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-700 dark:text-slate-300 font-medium">
                        {emp.employmentType}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Joined: {emp.dateOfJoining}
                        {emp.relievingDate && (
                          <span className="block text-rose-600 dark:text-rose-400">
                            Last Day: {emp.relievingDate}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A] dark:text-white tabular-nums">
                        {formatINR(emp.monthlyBaseSalary)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {emp.overtimeEligible ? `OT: ${emp.overtimeMultiplier}x` : 'No OT'} · {emp.paidLeaveEntitlement} PL
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          effectiveStatus === 'Active'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/35'
                            : effectiveStatus === 'Inactive'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/35'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35'
                        }`}
                      >
                        {effectiveStatus}
                      </span>
                      {emp.statusEffectiveMonth && effectiveStatus !== 'Active' && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          From {formatMonthYearShort(emp.statusEffectiveMonth)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewingEmployee(emp)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="View Profile & Bank Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenStatusModal(emp)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            effectiveStatus === 'Active'
                              ? 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                              : 'text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                          }`}
                          title="Change Monthly Status (Active / Inactive / Resigned)"
                        >
                          {effectiveStatus === 'Active' ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => setDeleteModalEmployee(emp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                          title="Delete Employee"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-2xl my-4 sm:my-8 overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                  {editingEmployee ? `Edit Employee (${editingEmployee.id})` : 'Onboard New Employee'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unique sequential ID will be assigned and preserved across all modules.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-6 max-h-[78dvh] overflow-y-auto text-sm sm:text-xs">
              {/* Section 1: Basic Information */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3">
                  1. Basic Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="name@company.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="+91 98201 11223"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Department *
                    </label>
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    >
                      <option value="Engineering">Engineering</option>
                      <option value="Design">Design</option>
                      <option value="Quality Assurance">Quality Assurance</option>
                      <option value="Marketing">Marketing</option>
                      <option value="Sales">Sales</option>
                      <option value="Management">Management</option>
                      <option value="Human Resources">Human Resources</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Designation *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior React Developer"
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Date of Joining *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.dateOfJoining}
                      onChange={(e) => setFormData({ ...formData, dateOfJoining: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Employment Type
                    </label>
                    <select
                      value={formData.employmentType}
                      onChange={(e) =>
                        setFormData({ ...formData, employmentType: e.target.value as any })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Employment Status
                    </label>
                    <select
                      value={formData.employmentStatus}
                      onChange={(e) => {
                        const nextSt = e.target.value as EmploymentStatus;
                        const currMonth = getKolkataDateString().slice(0, 7);
                        setFormData({
                          ...formData,
                          employmentStatus: nextSt,
                          statusEffectiveMonth:
                            nextSt === 'Active'
                              ? ''
                              : formData.statusEffectiveMonth || currMonth,
                          relievingDate:
                            nextSt === 'Resigned'
                              ? formData.relievingDate || getLastDayOfPreviousMonth(formData.statusEffectiveMonth || currMonth)
                              : nextSt === 'Active'
                              ? ''
                              : formData.relievingDate,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Resigned">Resigned</option>
                    </select>
                  </div>

                  {formData.employmentStatus !== 'Active' && (
                    <>
                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                          Effective From Month *
                        </label>
                        <input
                          type="month"
                          required
                          value={formData.statusEffectiveMonth}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              statusEffectiveMonth: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Attendance & deductions stop from this month onward; prior months stay intact.
                        </p>
                      </div>
                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                          Last Working / Relieving Date
                        </label>
                        <input
                          type="date"
                          value={formData.relievingDate}
                          onChange={(e) => {
                            const relDate = e.target.value;
                            const suggestedEffective = relDate
                              ? getNextMonthYear(relDate.slice(0, 7))
                              : formData.statusEffectiveMonth;
                            setFormData({
                              ...formData,
                              relievingDate: relDate,
                              statusEffectiveMonth: suggestedEffective,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          E.g., 2026-11-30 keeps Nov active and excludes from Dec onward.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Section 2: Payroll & Attendance Configurations */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3">
                  2. Payroll & Leave Entitlements
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Monthly Base Salary (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formData.monthlyBaseSalary}
                      onChange={(e) =>
                        setFormData({ ...formData, monthlyBaseSalary: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Standard Monthly Days
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={31}
                      value={formData.standardWorkingDays}
                      onChange={(e) =>
                        setFormData({ ...formData, standardWorkingDays: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Daily Work Hours
                    </label>
                    <input
                      type="number"
                      min={4}
                      max={12}
                      value={formData.standardDailyHours}
                      onChange={(e) =>
                        setFormData({ ...formData, standardDailyHours: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Annual Paid Leaves (PL)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={formData.paidLeaveEntitlement}
                      onChange={(e) =>
                        setFormData({ ...formData, paidLeaveEntitlement: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Overtime Multiplier
                    </label>
                    <select
                      value={formData.overtimeMultiplier}
                      onChange={(e) =>
                        setFormData({ ...formData, overtimeMultiplier: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    >
                      <option value={1.5}>1.5x (Standard rate)</option>
                      <option value={1.0}>1.0x (Regular hourly)</option>
                      <option value={2.0}>2.0x (Double rate)</option>
                    </select>
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.overtimeEligible}
                        onChange={(e) =>
                          setFormData({ ...formData, overtimeEligible: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                      />
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Eligible for Overtime Pay ({formData.overtimeMultiplier || 1.5}x rate)
                      </span>
                    </label>
                  </div>

                  {/* Weekly Off Days Selection */}
                  <div className="col-span-1 sm:col-span-3 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold text-xs">
                        Weekly Off Days
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Default: Sunday • Select individual rest days for this employee
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'Sun (0)', value: 0 },
                        { label: 'Mon (1)', value: 1 },
                        { label: 'Tue (2)', value: 2 },
                        { label: 'Wed (3)', value: 3 },
                        { label: 'Thu (4)', value: 4 },
                        { label: 'Fri (5)', value: 5 },
                        { label: 'Sat (6)', value: 6 },
                      ].map((day) => {
                        const isSelected = (formData.weeklyOffDays || [0]).includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => {
                              const current = formData.weeklyOffDays || [0];
                              const next = current.includes(day.value)
                                ? current.filter((v: number) => v !== day.value)
                                : [...current, day.value];
                              setFormData({
                                ...formData,
                                weeklyOffDays: next.length > 0 ? next : [0],
                              });
                            }}
                            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs font-bold'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Currently configured:{' '}
                      <strong className="text-slate-700 dark:text-slate-300">
                        {(formData.weeklyOffDays || [0])
                          .map(
                            (d) =>
                              ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
                                d
                              ]
                          )
                          .join(', ')}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: Bank Details */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3">
                  3. Bank & Statutory Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. HDFC Bank"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 501004928172"
                      value={formData.accountNumber}
                      onChange={(e) =>
                        setFormData({ ...formData, accountNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. HDFC0000128"
                      value={formData.ifscCode}
                      onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      PAN / Tax ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ABCDE1234F"
                      value={formData.panNumber}
                      onChange={(e) => setFormData({ ...formData, panNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                      UPI ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="user@okaxis"
                      value={formData.upiId}
                      onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  {editingEmployee ? 'Save Changes' : 'Confirm Onboarding'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Detail Modal */}
      {viewingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                  {viewingEmployee.fullName}
                </h3>
                <p className="text-xs text-slate-500 font-mono">{viewingEmployee.id}</p>
              </div>
              <button
                onClick={() => setViewingEmployee(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-sm sm:text-xs max-h-[80dvh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 block">Department</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {viewingEmployee.department}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Designation</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {viewingEmployee.designation}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Date of Joining</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {viewingEmployee.dateOfJoining}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Employment Status</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {getCurrentMonthStatus(viewingEmployee)}
                    {viewingEmployee.statusEffectiveMonth && getCurrentMonthStatus(viewingEmployee) !== 'Active'
                      ? ` (from ${formatMonthYearShort(viewingEmployee.statusEffectiveMonth)})`
                      : ''}
                  </span>
                  {viewingEmployee.relievingDate && (
                    <span className="block text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                      Last working: {viewingEmployee.relievingDate}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2">Compensation & Work</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                  <div>Base Salary: <strong className="text-slate-900 dark:text-white">{formatINR(viewingEmployee.monthlyBaseSalary)}</strong></div>
                  <div>Overtime: <strong>{viewingEmployee.overtimeEligible ? `${viewingEmployee.overtimeMultiplier || 1.5}x rate` : 'Not eligible'}</strong></div>
                  <div>Weekly Offs: <strong className="text-blue-600 dark:text-blue-400">{(viewingEmployee.weeklyOffDays || [0]).map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}</strong></div>
                  <div>Leave Entitlement: <strong>{viewingEmployee.paidLeaveEntitlement} PL/year</strong></div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <h4 className="font-bold text-slate-900 dark:text-white mb-2">Banking Details</h4>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg border border-slate-200 dark:border-slate-800 font-mono text-xs sm:text-[11px] space-y-1 break-all">
                  <div>Bank: <span className="font-bold">{viewingEmployee.bankDetails?.bankName || 'Not configured'}</span></div>
                  <div>Account: <span className="font-bold">{viewingEmployee.bankDetails?.accountNumber || 'N/A'}</span></div>
                  <div>IFSC: <span className="font-bold">{viewingEmployee.bankDetails?.ifscCode || 'N/A'}</span></div>
                  {viewingEmployee.bankDetails?.panNumber && (
                    <div>PAN: <span className="font-bold">{viewingEmployee.bankDetails.panNumber}</span></div>
                  )}
                  {viewingEmployee.bankDetails?.upiId && (
                    <div>UPI: <span className="font-bold">{viewingEmployee.bankDetails.upiId}</span></div>
                  )}
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button variant="primary" size="sm" onClick={() => setViewingEmployee(null)} className="w-full sm:w-auto">
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Month-Wise Status Change Modal */}
      {statusModalEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#111827]">
              <div>
                <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                  Update Monthly Status
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {statusModalEmployee.fullName} ({statusModalEmployee.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatusModalEmployee(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmQuickStatus} className="p-4 sm:p-6 space-y-4 text-sm sm:text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Active', 'Inactive', 'Resigned'] as EmploymentStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setQuickStatus(st);
                        if (st === 'Resigned' && !quickRelievingDate && quickEffectiveMonth) {
                          setQuickRelievingDate(getLastDayOfPreviousMonth(quickEffectiveMonth));
                        }
                      }}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        quickStatus === st
                          ? st === 'Active'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'Inactive'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Effective Month *
                </label>
                <input
                  type="month"
                  required
                  value={quickEffectiveMonth}
                  onChange={(e) => {
                    const nextM = e.target.value;
                    setQuickEffectiveMonth(nextM);
                    if (quickStatus === 'Resigned' && nextM) {
                      setQuickRelievingDate(getLastDayOfPreviousMonth(nextM));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Apply To
                </label>
                <select
                  value={quickScope}
                  onChange={(e) => setQuickScope(e.target.value as 'from_month_onward' | 'single_month')}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                >
                  <option value="from_month_onward">
                    From {formatMonthYearShort(quickEffectiveMonth)} onward (all future months)
                  </option>
                  <option value="single_month">
                    Only {formatMonthYearShort(quickEffectiveMonth)}
                  </option>
                </select>
              </div>

              {quickStatus === 'Resigned' && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Last Working / Relieving Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={quickRelievingDate}
                    onChange={(e) => setQuickRelievingDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Attendance and salary deductions will not be calculated after this date / from {formatMonthYearShort(quickEffectiveMonth)} onward.
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col-reverse sm:flex-row justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="ghost" size="sm" type="button" onClick={() => setStatusModalEmployee(null)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Save Monthly Status
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Employee Confirmation Modal */}
      {deleteModalEmployee && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E293B] w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  Delete Staff Member
                </h3>
                <p className="text-xs text-slate-500">
                  {deleteModalEmployee.fullName} ({deleteModalEmployee.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalEmployee(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300">
              <p>
                Are you sure you want to permanently remove <strong>{deleteModalEmployee.fullName}</strong> from the Cloud Firestore staff directory? If they resigned and you want to keep historical attendance and payroll, use <strong>Monthly Status</strong> instead.
              </p>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col-reverse sm:flex-row justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="ghost" size="sm" type="button" onClick={() => setDeleteModalEmployee(null)} disabled={deleting}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
