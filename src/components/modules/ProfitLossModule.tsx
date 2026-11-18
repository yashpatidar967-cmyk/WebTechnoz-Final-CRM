import React, { useState } from 'react';
import {
  TrendingUp,
  Plus,
  Calendar,
  IndianRupee,
  Users,
  FileText,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Receipt,
  DollarSign,
  Wallet,
} from 'lucide-react';
import { Client, ClientService, Invoice, Payment, Expense, ExpenseType } from '../../types';
import { formatCurrency, formatDate, getTodayKolkata } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { addExpense, updateExpense, deleteExpense } from '../../services/db';

interface ProfitLossModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  onRefresh: () => Promise<void>;
}

export const ProfitLossModule: React.FC<ProfitLossModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  expenses,
  onRefresh,
}) => {
  // Current month in YYYY-MM format
  const currentMonthStr = getTodayKolkata().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [filterType, setFilterType] = useState<string>('all');

  // Modals & form state
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Delete modal state
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form fields
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayKolkata());
  const [expenseType, setExpenseType] = useState<ExpenseType>('project');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [personName, setPersonName] = useState('');
  const [notes, setNotes] = useState('');

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setExpenseName('');
    setExpenseAmount('');
    setExpenseDate(getTodayKolkata());
    setExpenseType('project');
    setSelectedClientId(clients[0]?.id || '');
    setSelectedServiceId('');
    setPersonName('');
    setNotes('');
    setIsAddExpenseOpen(true);
  };

  const handleOpenEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpenseName(exp.name);
    setExpenseAmount(String(exp.amount));
    setExpenseDate(exp.expenseDate || getTodayKolkata());
    setExpenseType(exp.type);
    setSelectedClientId(exp.clientId || '');
    setSelectedServiceId(exp.serviceId || '');
    setPersonName(exp.personName || '');
    setNotes(exp.notes || '');
    setIsAddExpenseOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseName.trim() || !expenseAmount || !expenseDate) {
      setActionFeedback({ type: 'error', message: 'Please fill in Name, Amount, and Date.' });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      const amt = Number(expenseAmount);
      if (isNaN(amt) || amt <= 0) {
        throw new Error('Please enter a valid expense amount.');
      }

      const client = clients.find(c => c.id === selectedClientId);
      const service = services.find(s => s.id === selectedServiceId);

      const payload = {
        name: expenseName.trim(),
        amount: amt,
        currency: 'INR',
        expenseDate,
        type: expenseType,
        clientId: expenseType === 'project' ? selectedClientId || undefined : undefined,
        clientName: expenseType === 'project' && client ? client.companyName : undefined,
        serviceId: expenseType === 'project' ? selectedServiceId || undefined : undefined,
        serviceName: expenseType === 'project' && service ? service.serviceName : undefined,
        personName: expenseType === 'salary' ? personName.trim() || undefined : undefined,
        notes: notes.trim() || undefined,
      };

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
        setActionFeedback({ type: 'success', message: `Expense "${expenseName}" updated successfully!` });
      } else {
        await addExpense(payload);
        setActionFeedback({ type: 'success', message: `Expense "${expenseName}" added successfully!` });
      }

      await onRefresh();
      setIsAddExpenseOpen(false);
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to save expense:', err);
      setActionFeedback({ type: 'error', message: err?.message || 'Failed to save expense.' });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDeleteExpense = (exp: Expense, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpenseToDelete(exp);
  };

  const handleConfirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    try {
      setIsDeleting(true);
      const targetId = expenseToDelete.id;
      const targetName = expenseToDelete.name;
      await deleteExpense(targetId, targetName);
      await onRefresh();
      setExpenseToDelete(null);
      setActionFeedback({
        type: 'success',
        message: `Expense "${targetName}" has been deleted successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (err: any) {
      console.error('Failed to delete expense:', err);
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Failed to delete expense. Please try again.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtering payments and expenses by selectedMonth (YYYY-MM)
  // Ensure payments tied to deleted or cancelled invoices are never counted towards revenue
  const existingInvoiceIds = new Set(invoices.map((inv) => inv.id));
  const existingInvoiceNumbers = new Set(invoices.map((inv) => inv.invoiceNumber));

  const activePayments = payments.filter((p) => {
    // If the payment is tied to an invoice, that invoice must still exist and not be cancelled
    if (p.invoiceId && !existingInvoiceIds.has(p.invoiceId)) return false;
    if (p.invoiceNumber && !existingInvoiceNumbers.has(p.invoiceNumber)) return false;
    const inv = invoices.find(i => i.id === p.invoiceId || (p.invoiceNumber && i.invoiceNumber === p.invoiceNumber));
    if (inv && inv.status === 'cancelled') return false;

    const pDate = p.paymentDate || p.createdAt?.slice(0, 10) || '';
    if (!pDate.startsWith(selectedMonth)) return false;
    return true;
  });

  const totalRevenue = activePayments.reduce((sum, p) => {
    return p.type === 'refund' ? sum - p.amount : sum + p.amount;
  }, 0);

  const activeExpenses = expenses.filter((e) => {
    if (e.status === 'archived') return false;
    const eDate = e.expenseDate || '';
    return eDate.startsWith(selectedMonth);
  });

  const projectExpenses = activeExpenses
    .filter((e) => e.type === 'project')
    .reduce((sum, e) => sum + e.amount, 0);

  const otherExpenses = activeExpenses
    .filter((e) => e.type === 'other')
    .reduce((sum, e) => sum + e.amount, 0);

  const salaries = activeExpenses
    .filter((e) => e.type === 'salary')
    .reduce((sum, e) => sum + e.amount, 0);

  const finalNetProfit = totalRevenue - projectExpenses - otherExpenses - salaries;

  const displayedExpenses = expenses.filter((e) => {
    const eDate = e.expenseDate || '';
    const matchesMonth = selectedMonth === 'all' || eDate.startsWith(selectedMonth);
    const matchesType = filterType === 'all' || eTypeMatch(e.type, filterType);
    return matchesMonth && matchesType;
  });

  function eTypeMatch(type: ExpenseType, filter: string) {
    if (filter === 'project') return type === 'project';
    if (filter === 'other') return type === 'other';
    if (filter === 'salary') return type === 'salary';
    return true;
  }

  return (
    <div className="space-y-6">
      {/* Real-time Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-sm sm:text-xs font-semibold animate-in fade-in duration-200 ${
            actionFeedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            onClick={() => setActionFeedback(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">Profit & Loss</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Cash-based management profit, project expenses, salaries, and net financial performance.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <div className="flex items-center justify-between sm:justify-start gap-2 bg-white px-3 py-1.5 rounded-lg border border-[#E2E8F0] shadow-2xs min-h-[44px] sm:min-h-0">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span className="text-sm sm:text-xs font-semibold text-[#0F172A]">Month:</span>
            </div>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-base sm:text-xs bg-transparent text-[#0F172A] font-medium focus:outline-none cursor-pointer"
            />
          </div>

          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAddExpense}
            className="w-full sm:w-auto"
          >
            Add Expense
          </Button>
        </div>
      </div>

      {/* Summary Cards Grid (5 Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-2xs">
          <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] uppercase">Total Revenue</span>
          <p className="text-lg sm:text-xl font-bold text-[#059669] mt-1.5 truncate">{formatCurrency(totalRevenue)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">Payments received</p>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-2xs">
          <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] uppercase">Project Expenses</span>
          <p className="text-lg sm:text-xl font-bold text-[#DC2626] mt-1.5 truncate">{formatCurrency(projectExpenses)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">Direct project costs</p>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-2xs">
          <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] uppercase">Other Expenses</span>
          <p className="text-lg sm:text-xl font-bold text-[#D97706] mt-1.5 truncate">{formatCurrency(otherExpenses)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">General overhead</p>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-2xs">
          <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] uppercase">Salaries</span>
          <p className="text-lg sm:text-xl font-bold text-[#2563EB] mt-1.5 truncate">{formatCurrency(salaries)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">Payroll disbursements</p>
        </div>

        <div className={`p-3.5 sm:p-4 rounded-xl border shadow-2xs col-span-2 sm:col-span-1 lg:col-span-1 ${finalNetProfit >= 0 ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'bg-[#FEF2F2] border-[#FECACA]'}`}>
          <span className={`text-xs sm:text-[11px] font-semibold uppercase ${finalNetProfit >= 0 ? 'text-[#065F46]' : 'text-[#991B1B]'}`}>
            Final Net Profit
          </span>
          <p className={`text-lg sm:text-xl font-bold mt-1.5 truncate ${finalNetProfit >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
            {formatCurrency(finalNetProfit)}
          </p>
          <p className={`text-xs sm:text-[11px] mt-0.5 ${finalNetProfit >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
            Net cash margin
          </p>
        </div>
      </div>

      {/* Expense List Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#2563EB] shrink-0" />
            <h2 className="text-base sm:text-sm font-semibold text-[#0F172A]">Expenses & Salaries List</h2>
          </div>

          <div className="flex items-center gap-2 text-sm sm:text-xs w-full sm:w-auto">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 sm:py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-[#475569] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="all">All Expense Types</option>
              <option value="project">Project Expense</option>
              <option value="other">Other Expense</option>
              <option value="salary">Salary</option>
            </select>
          </div>
        </div>

        <div>
          {displayedExpenses.length === 0 ? (
            <div className="p-8 text-center text-sm sm:text-xs text-[#64748B]">
              No expenses recorded for this period. Click "Add Expense" to record project costs, overhead, or salaries.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9]">
                {displayedExpenses.map((exp) => (
                  <div key={exp.id} className={`p-4 space-y-2.5 ${exp.status === 'archived' ? 'opacity-50 bg-gray-50' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A]">{exp.name}</p>
                        {exp.notes && <p className="text-xs text-[#64748B] mt-0.5">{exp.notes}</p>}
                      </div>
                      <span className="text-sm font-bold text-[#DC2626] shrink-0">
                        {formatCurrency(exp.amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-mono">{formatDate(exp.expenseDate)}</span>
                      <Badge
                        variant={
                          exp.type === 'project'
                            ? 'info'
                            : exp.type === 'salary'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {exp.type}
                      </Badge>
                      <Badge variant={exp.status === 'active' ? 'success' : 'neutral'} size="sm">
                        {exp.status}
                      </Badge>
                    </div>

                    {((exp.type === 'project' && (exp.clientName || exp.serviceName)) || (exp.type === 'salary' && exp.personName)) && (
                      <p className="text-xs text-[#475569]">
                        {exp.type === 'project'
                          ? `${exp.clientName || ''}${exp.serviceName ? ` — ${exp.serviceName}` : ''}`
                          : exp.personName}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleOpenEditExpense(exp)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg cursor-pointer"
                        title="Edit Expense"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleOpenDeleteExpense(exp, e)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg cursor-pointer"
                        title="Delete Expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Expense Name</th>
                  <th className="py-3 px-3 font-semibold">Type</th>
                  <th className="py-3 px-3 font-semibold">Client / Service / Person</th>
                  <th className="py-3 px-3 font-semibold text-right">Amount (₹)</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {displayedExpenses.map((exp) => (
                  <tr key={exp.id} className={`hover:bg-[#F8FAFC] transition-colors ${exp.status === 'archived' ? 'opacity-50 bg-gray-50' : ''}`}>
                    <td className="py-3 px-4 font-mono text-[#64748B]">{formatDate(exp.expenseDate)}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">
                      {exp.name}
                      {exp.notes && <p className="text-[11px] text-[#64748B] font-normal">{exp.notes}</p>}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          exp.type === 'project'
                            ? 'info'
                            : exp.type === 'salary'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {exp.type}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-[#64748B]">
                      {exp.type === 'project' && (exp.clientName || exp.serviceName) ? (
                        <span>{exp.clientName} {exp.serviceName ? `— ${exp.serviceName}` : ''}</span>
                      ) : exp.type === 'salary' && exp.personName ? (
                        <span className="font-medium text-[#0F172A]">{exp.personName}</span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#DC2626]">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={exp.status === 'active' ? 'success' : 'neutral'} size="sm">
                        {exp.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEditExpense(exp)}
                          className="p-1 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded cursor-pointer"
                          title="Edit Expense"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleOpenDeleteExpense(exp, e)}
                          className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] rounded cursor-pointer transition-colors"
                          title="Delete Expense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        title={editingExpense ? 'Edit Expense / Salary' : 'Add New Expense or Salary'}
        description="Record cash-based project costs, overhead, or salary disbursements."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4 text-sm sm:text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Expense / Salary Name *</label>
            <input
              type="text"
              required
              value={expenseName}
              onChange={(e) => setExpenseName(e.target.value)}
              placeholder="e.g. Server hosting fee, Frontend Developer Salary"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Amount (₹ INR) *</label>
              <input
                type="number"
                required
                min="1"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="e.g. 15000"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Date *</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Expense Type *</label>
            <select
              value={expenseType}
              onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="project">Project Expense (Direct Client Cost)</option>
              <option value="other">Other Expense (General Overhead)</option>
              <option value="salary">Salary / Payroll Disbursement</option>
            </select>
          </div>

          {expenseType === 'project' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Select Client</label>
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="">-- None / General Project --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.companyName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Select Service</label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="">-- Select Service --</option>
                  {services
                    .filter((s) => !selectedClientId || s.clientId === selectedClientId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.serviceName} ({s.clientName})</option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {expenseType === 'salary' && (
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Employee / Person Name (Optional)</label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="e.g. Amit Kumar"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details or receipt reference"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button type="button" variant="secondary" onClick={() => setIsAddExpenseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {editingExpense ? 'Save Changes' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Expense Confirmation Modal */}
      <Modal
        isOpen={!!expenseToDelete}
        onClose={() => !isDeleting && setExpenseToDelete(null)}
        title="Delete Expense / Salary"
        maxWidth="md"
      >
        <div className="space-y-4 text-sm sm:text-xs">
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[#991B1B] flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Are you sure you want to delete this expense?</p>
              <p className="mt-1 text-xs text-[#7F1D1D]">
                This action is permanent and cannot be undone. It will remove the record from all profit & loss calculations.
              </p>
            </div>
          </div>

          {expenseToDelete && (
            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Expense Name:</span>
                <span className="font-bold text-[#0F172A] text-right">{expenseToDelete.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Amount:</span>
                <span className="font-bold text-[#DC2626]">{formatCurrency(expenseToDelete.amount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Date:</span>
                <span className="font-mono text-[#0F172A]">{formatDate(expenseToDelete.expenseDate)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Type:</span>
                <span className="capitalize font-medium text-[#0F172A]">{expenseToDelete.type}</span>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExpenseToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteExpense}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" />}
            >
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
