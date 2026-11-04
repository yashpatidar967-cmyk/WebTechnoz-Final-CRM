import React from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Zap,
  Info,
  Calendar,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import { ActivityLog, ClientService } from '../../../../types';
import { formatDate } from '../../../../utils/formatters';

interface OperationalReportsTabProps {
  activityLogs: ActivityLog[];
  clientServices: ClientService[];
}

export const OperationalReportsTab: React.FC<OperationalReportsTabProps> = ({
  activityLogs,
  clientServices,
}) => {
  const totalEvents = activityLogs.length;

  // Breakdown of actions
  const invoiceEvents = activityLogs.filter((a) => a.actionType.includes('invoice')).length;
  const paymentEvents = activityLogs.filter((a) => a.actionType.includes('payment')).length;
  const renewalEvents = activityLogs.filter((a) => a.actionType.includes('renew')).length;
  const clientEvents = activityLogs.filter((a) => a.actionType.includes('client')).length;

  // Active services delivery compliance
  const activeServices = clientServices.filter((s) => s.status === 'active').length;
  const totalServices = clientServices.length;
  const activeServiceRate = totalServices > 0 ? (activeServices / totalServices) * 100 : 100;

  // Columns for Activity Log Table
  const activityColumns: ColumnDef<ActivityLog>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-[#64748B] text-xs font-mono">
          {row.timestamp ? new Date(row.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}
        </span>
      ),
    },
    {
      key: 'actionType',
      header: 'Event Category',
      render: (row) => {
        const typeBadge: Record<string, { bg: string; text: string }> = {
          client_created: { bg: 'bg-[#EFF6FF]', text: 'text-[#2563EB]' },
          client_updated: { bg: 'bg-[#F1F5F9]', text: 'text-[#475569]' },
          service_renewed: { bg: 'bg-[#ECFDF5]', text: 'text-[#16A34A]' },
          invoice_created: { bg: 'bg-[#FDF4FF]', text: 'text-[#A21CAF]' },
          payment_recorded: { bg: 'bg-[#F0FDF4]', text: 'text-[#15803D]' },
          expense_created: { bg: 'bg-[#FEF2F2]', text: 'text-[#DC2626]' },
          settings_updated: { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]' },
        };
        const cfg = typeBadge[row.actionType] || { bg: 'bg-[#F1F5F9]', text: 'text-[#475569]' };
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${cfg.bg} ${cfg.text}`}>
            {row.actionType.replace('_', ' ')}
          </span>
        );
      },
    },
    {
      key: 'clientName',
      header: 'Related Entity',
      render: (row) => <span className="font-medium text-[#0F172A]">{row.clientName || 'System'}</span>,
    },
    {
      key: 'description',
      header: 'Activity Details',
      render: (row) => <span className="text-[#334155]">{row.description}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Throughput KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Total CRM Operations Logged"
          customValue={totalEvents.toString()}
          subtext="Audited system & financial events"
          icon={Activity}
        />
        <ReportKPICard
          title="Service Active Fulfillment"
          customValue={`${activeServiceRate.toFixed(1)}%`}
          subtext={`${activeServices} of ${totalServices} total contracts active`}
          icon={CheckCircle2}
        />
        <ReportKPICard
          title="Invoicing Operations"
          customValue={invoiceEvents.toString()}
          subtext="Invoices generated & dispatched"
          icon={Clock}
        />
        <ReportKPICard
          title="Contract Renewals Executed"
          customValue={renewalEvents.toString()}
          subtext="Extensions applied to client services"
          icon={Zap}
        />
      </div>

      {/* Task & Productivity Module Integration Notice (Transparent State) */}
      <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-5 flex flex-col sm:flex-row items-start gap-4">
        <div className="p-2.5 rounded-lg bg-white text-[#2563EB] shadow-xs shrink-0">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-[#1D4ED8]">Operational Task & Helpdesk Architecture</h4>
          <p className="text-xs text-[#334155] mt-1 leading-relaxed">
            All operations shown are derived strictly from your authentic agency records in Firestore (client onboardings,
            service deployments, renewal maintenance events, and financial ledger logs).
            In accordance with data integrity guidelines, placeholder metrics for external task management (e.g. Jira/Trello tickets)
            are not simulated. When you link custom ticketing or team timesheet services, productivity analytics will automatically populate here.
          </p>
        </div>
      </div>

      {/* Audit Trail & Operational Log Ledger */}
      <ReportDataTable
        title="CRM Operational Audit Trail"
        searchPlaceholder="Search audit log by description, client..."
        emptyMessage="No operational activity records logged yet."
        columns={activityColumns}
        data={activityLogs}
        pageSize={10}
      />
    </div>
  );
};
