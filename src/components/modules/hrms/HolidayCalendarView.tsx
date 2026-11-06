import React, { useState, useMemo } from 'react';
import { Holiday, HolidayType, HRMSPolicy } from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import {
  Calendar,
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  Flag,
  Sparkles,
  Building,
  Info,
  X,
  MapPin,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface HolidayCalendarViewProps {
  holidays: Holiday[];
  policy: HRMSPolicy;
  onRefresh: () => void;
  onClose?: () => void;
}

export const HolidayCalendarView: React.FC<HolidayCalendarViewProps> = ({
  holidays,
  policy,
  onRefresh,
  onClose,
}) => {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [typeFilter, setTypeFilter] = useState<'ALL' | HolidayType>('ALL');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    date: string;
    type: HolidayType;
    paid: boolean;
    recurring: boolean;
    description: string;
    applicableLocation: string;
  }>({
    name: '',
    date: `${currentYear}-01-01`,
    type: 'Festival',
    paid: true,
    recurring: true,
    description: '',
    applicableLocation: 'All Offices',
  });

  const filteredHolidays = useMemo(() => {
    return holidays
      .filter((h) => {
        const matchesYear = h.date.startsWith(String(selectedYear));
        const matchesType = typeFilter === 'ALL' || h.type === typeFilter;
        return matchesYear && matchesType;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [holidays, selectedYear, typeFilter]);

  const handleOpenAdd = () => {
    setEditingHoliday(null);
    setFormData({
      name: '',
      date: `${selectedYear}-01-01`,
      type: 'Festival',
      paid: true,
      recurring: true,
      description: '',
      applicableLocation: 'All Offices',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (h: Holiday) => {
    setEditingHoliday(h);
    setFormData({
      name: h.name,
      date: h.date,
      type: h.type,
      paid: h.paid,
      recurring: h.recurring,
      description: h.description || '',
      applicableLocation: h.applicableLocation || 'All Offices',
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Delete holiday "${name}"? It will be removed from attendance calendars.`)) {
      await hrmsRepo.deleteHoliday(id);
      onRefresh();
    }
  };

  const handleTogglePaid = async (h: Holiday) => {
    await hrmsRepo.saveHoliday({
      ...h,
      paid: !h.paid,
    });
    onRefresh();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.date) return;

    await hrmsRepo.saveHoliday({
      id: editingHoliday ? editingHoliday.id : `hol-${Date.now()}`,
      name: formData.name,
      date: formData.date,
      type: formData.type,
      paid: formData.paid,
      recurring: formData.recurring,
      description: formData.description,
      applicableLocation: formData.applicableLocation,
    });

    setIsModalOpen(false);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Info */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm text-[#0F172A] dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500" />
            Official Holiday Calendar ({selectedYear})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified Indian National, Festival, and Corporate observances. Declared paid holidays reflect automatically as PH on attendance calendars.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
          >
            <option value="ALL">All Holiday Categories</option>
            <option value="National">National Holidays</option>
            <option value="Festival">Festival Observances</option>
            <option value="Company">Company Holidays</option>
            <option value="Restricted">Restricted / Optional</option>
          </select>

          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAdd}
          >
            Add Holiday
          </Button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-1 cursor-pointer"
              title="Close Holiday Manager"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Information Alert */}
      <div className="bg-teal-50 dark:bg-teal-950/40 p-3 rounded-xl border border-teal-200 dark:border-teal-800 flex items-start gap-3 text-xs text-teal-900 dark:text-teal-200">
        <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Statutory Compliance Note: </span>
          In accordance with Indian labor law, employees scheduled on public holidays are eligible for 100% full daily wages without deduction of personal Paid Leave (PL) balance. If worked, separate overtime rates apply.
        </div>
      </div>

      {/* Holiday Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredHolidays.map((h) => {
          const dateObj = new Date(h.date);
          const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
          const monthStr = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

          return (
            <div
              key={h.id}
              className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] p-4 shadow-xs hover:border-blue-400 dark:hover:border-blue-500 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                        h.type === 'National'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          : h.type === 'Festival'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                      }`}
                    >
                      {h.type === 'National' ? '🇮🇳' : h.type === 'Festival' ? '🪔' : '🏢'}
                    </span>
                    <div>
                      <h4 className="font-bold text-sm text-[#0F172A] dark:text-white leading-tight">
                        {h.name}
                      </h4>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {h.type} Holiday
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                      h.paid
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {h.paid ? 'Paid' : 'Unpaid'}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-slate-900 dark:text-white">
                    {monthStr}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">· {dayName}</span>
                </div>

                {h.description && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{h.description}</p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {h.applicableLocation || 'All Locations'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenEdit(h)}
                    className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title="Edit Holiday"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(h.id, h.name)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title="Delete Holiday"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in duration-200">
            <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                {editingHoliday ? 'Edit Holiday' : 'Add Official Holiday'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                  Holiday Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Diwali, Eid al-Fitr, Republic Day"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                    Classification
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                  >
                    <option value="National">National</option>
                    <option value="Festival">Festival</option>
                    <option value="Company">Company Specific</option>
                    <option value="Restricted">Restricted / Optional</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                  Applicable Location / Branches
                </label>
                <input
                  type="text"
                  placeholder="All Offices (or e.g. Indore, Mumbai)"
                  value={formData.applicableLocation}
                  onChange={(e) =>
                    setFormData({ ...formData, applicableLocation: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                  Description / Significance
                </label>
                <textarea
                  rows={2}
                  placeholder="Official description..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.paid}
                    onChange={(e) => setFormData({ ...formData, paid: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Fully Paid Holiday
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.recurring}
                    onChange={(e) => setFormData({ ...formData, recurring: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Recurring Annually
                  </span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Save Holiday
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
