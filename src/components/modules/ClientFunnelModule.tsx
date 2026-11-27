import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Client, ClientService } from '../../types';
import { computeDashboardMetrics, formatINR } from '../../modules/clientFunnel/calculations';
import {
  deleteFunnelPackage,
  ensureDefaultPackagesSeeded,
  getCachedClientFunnels,
  getCachedFunnelPackages,
  saveClientFunnel,
  saveFunnelPackage,
  subscribeClientFunnels,
  subscribeFunnelPackages,
} from '../../modules/clientFunnel/service';
import { ClientFunnelRecord, FunnelPackage } from '../../modules/clientFunnel/types';
import { ClientFunnelDetail } from '../../modules/clientFunnel/components/ClientFunnelDetail';

interface ClientFunnelModuleProps {
  clients: Client[];
  services: ClientService[];
  onFunnelsChange?: (funnels: Record<string, ClientFunnelRecord>) => void;
}

export const ClientFunnelModule: React.FC<ClientFunnelModuleProps> = ({
  clients,
  services,
  onFunnelsChange,
}) => {
  const [funnelsByClientId, setFunnelsByClientId] = useState<Record<string, ClientFunnelRecord>>(() =>
    getCachedClientFunnels()
  );
  const [packages, setPackages] = useState<FunnelPackage[]>(() => getCachedFunnelPackages());
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCardFilter, setActiveCardFilter] = useState<'all' | 'open' | 'won'>('all');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Active onboarded clients (deduplicated strictly by unique client.id; exclude archived)
  const onboardedClients = useMemo(() => {
    const seen = new Set<string>();
    const list: Client[] = [];
    for (const c of clients) {
      if (!c.id || seen.has(c.id)) continue;
      if (c.status === 'archived') continue;
      seen.add(c.id);
      list.push(c);
    }
    return list;
  }, [clients]);

  // Real-time Firestore subscriptions + default package seeding
  useEffect(() => {
    void ensureDefaultPackagesSeeded();

    const unsubFunnels = subscribeClientFunnels((data) => {
      setFunnelsByClientId(data);
    });

    const unsubPackages = subscribeFunnelPackages((pkgs) => {
      setPackages(pkgs);
    });

    return () => {
      unsubFunnels();
      unsubPackages();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    onFunnelsChange?.(funnelsByClientId);
  }, [funnelsByClientId, onFunnelsChange]);

  const persistFunnel = useCallback(async (record: ClientFunnelRecord) => {
    setSaveState('saving');
    try {
      await saveClientFunnel(record);
      setSaveState('saved');
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => setSaveState('idle'), 2000);
    } catch {
      setSaveState('error');
    }
  }, []);

  const handleUpdateFunnel = useCallback(
    (nextRecord: ClientFunnelRecord, immediate = false) => {
      // Optimistic local state update for instant zero-lag revenue recalculation
      setFunnelsByClientId((prev) => ({
        ...prev,
        [nextRecord.clientId]: nextRecord,
      }));

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (immediate) {
        void persistFunnel(nextRecord);
      } else {
        setSaveState('saving');
        saveTimerRef.current = setTimeout(() => {
          void persistFunnel(nextRecord);
        }, 350);
      }
    },
    [persistFunnel]
  );

  const handleSavePackage = useCallback(async (pkg: FunnelPackage) => {
    const saved = await saveFunnelPackage(pkg);
    setPackages((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
      return next.sort((a, b) => {
        if (a.isDefault && !b.isDefault) return -1;
        if (!a.isDefault && b.isDefault) return 1;
        return a.name.localeCompare(b.name);
      });
    });
  }, []);

  const handleDeletePackage = useCallback(async (packageId: string) => {
    await deleteFunnelPackage(packageId);
    setPackages((prev) => prev.filter((p) => p.id !== packageId));
  }, []);

  const dashboardMetrics = useMemo(
    () => computeDashboardMetrics(onboardedClients, services, funnelsByClientId),
    [onboardedClients, services, funnelsByClientId]
  );

  const summaryCardStats = useMemo(() => {
    let openClientsCount = 0;
    let wonClientsCount = 0;

    for (const client of onboardedClients) {
      const m = dashboardMetrics.perClientMetrics[client.id];
      const openVal = m?.openCrossSellPotential || 0;
      const wonVal = m?.crossSellWon || 0;
      if (openVal > 0) openClientsCount += 1;
      if (wonVal > 0) wonClientsCount += 1;
    }

    return {
      openClientsCount,
      wonClientsCount,
    };
  }, [onboardedClients, dashboardMetrics]);

  const handleCardFilterClick = (filter: 'all' | 'open' | 'won') => {
    if (filter === 'all') {
      setActiveCardFilter('all');
      return;
    }
    setActiveCardFilter((prev) => (prev === filter ? 'all' : filter));
  };

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return onboardedClients.filter((client) => {
      const m = dashboardMetrics.perClientMetrics[client.id];
      const openVal = m?.openCrossSellPotential || 0;
      const wonVal = m?.crossSellWon || 0;

      if (activeCardFilter === 'open' && openVal <= 0) return false;
      if (activeCardFilter === 'won' && wonVal <= 0) return false;

      if (!q) return true;
      const serviceText = (m?.existingServices || []).map((s) => s.serviceName).join(' ').toLowerCase();
      return (
        client.companyName.toLowerCase().includes(q) ||
        client.contactPerson.toLowerCase().includes(q) ||
        serviceText.includes(q)
      );
    });
  }, [onboardedClients, searchQuery, activeCardFilter, dashboardMetrics.perClientMetrics]);

  // Individual Client Growth Funnel View
  const activeClient = useMemo(
    () => (selectedClientId ? onboardedClients.find((c) => c.id === selectedClientId) || null : null),
    [selectedClientId, onboardedClients]
  );

  if (activeClient) {
    const clientServices = services.filter((s) => s.clientId === activeClient.id);
    const activeFunnel: ClientFunnelRecord = funnelsByClientId[activeClient.id] || {
      clientId: activeClient.id,
      selectedServices: [],
      appliedPackageIds: [],
      updatedAt: new Date().toISOString(),
    };

    return (
      <ClientFunnelDetail
        client={activeClient}
        clientServices={clientServices}
        funnel={activeFunnel}
        packages={packages}
        saveState={saveState}
        onBack={() => {
          setSelectedClientId(null);
          setSaveState('idle');
        }}
        onUpdateFunnel={handleUpdateFunnel}
        onSavePackage={handleSavePackage}
        onDeletePackage={handleDeletePackage}
      />
    );
  }

  // Main Client Growth Dashboard View
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
          Client Funnel
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
          Manage cross-selling and upselling opportunities for existing clients and track future revenue potential.
        </p>
      </div>

      {/* 3 Minimal Clickable Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => handleCardFilterClick('all')}
          aria-pressed={activeCardFilter === 'all'}
          className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
            activeCardFilter === 'all'
              ? 'bg-[#F8FAFC] dark:bg-slate-800/80 border-[#0F172A] dark:border-slate-400 ring-1 ring-[#0F172A]/15 dark:ring-slate-400/20'
              : 'bg-white dark:bg-[#0F172A] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#CBD5E1] dark:hover:border-slate-600'
          }`}
        >
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Total Clients
          </div>
          <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1.5 tabular-nums">
            {dashboardMetrics.totalClients}
          </div>
          <div className="text-[11px] text-[#94A3B8] dark:text-slate-500 mt-1">
            All onboarded clients
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardFilterClick('open')}
          aria-pressed={activeCardFilter === 'open'}
          className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
            activeCardFilter === 'open'
              ? 'bg-[#EFF6FF]/70 dark:bg-blue-950/40 border-[#2563EB] dark:border-blue-500 ring-1 ring-[#2563EB]/20'
              : 'bg-white dark:bg-[#0F172A] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#93C5FD] dark:hover:border-blue-800'
          }`}
        >
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Open Cross-Sell Potential
          </div>
          <div className="text-2xl font-bold text-[#2563EB] dark:text-blue-400 mt-1.5 tabular-nums">
            {formatINR(dashboardMetrics.openCrossSellPotential)}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
            {summaryCardStats.openClientsCount} {summaryCardStats.openClientsCount === 1 ? 'client' : 'clients'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardFilterClick('won')}
          aria-pressed={activeCardFilter === 'won'}
          className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
            activeCardFilter === 'won'
              ? 'bg-[#ECFDF5]/70 dark:bg-emerald-950/35 border-[#059669] dark:border-emerald-500 ring-1 ring-[#059669]/20'
              : 'bg-white dark:bg-[#0F172A] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#6EE7B7] dark:hover:border-emerald-800'
          }`}
        >
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Cross-Sell Won
          </div>
          <div className="text-2xl font-bold text-[#059669] dark:text-emerald-400 mt-1.5 tabular-nums">
            {formatINR(dashboardMetrics.crossSellWon)}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
            {summaryCardStats.wonClientsCount} {summaryCardStats.wonClientsCount === 1 ? 'client' : 'clients'}
          </div>
        </button>
      </div>

      {/* Simple Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients or purchased services..."
            aria-label="Search clients"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          />
        </div>

        {activeCardFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setActiveCardFilter('all')}
            className="self-start sm:self-auto text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
          >
            Reset filter
          </button>
        )}
      </div>

      {/* Clean Client Table */}
      <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#475569] dark:text-[#CBD5E1]">
              {onboardedClients.length === 0
                ? 'No onboarded clients found yet'
                : 'No matching clients found'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {onboardedClients.length === 0
                ? 'Clients added in Client Management will appear here automatically.'
                : activeCardFilter !== 'all'
                ? 'No clients currently match the selected summary card filter.'
                : 'Try adjusting your search query.'}
            </p>
            {activeCardFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveCardFilter('all')}
                className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF] dark:bg-blue-950/50 hover:bg-[#DBEAFE] dark:hover:bg-blue-950/80 transition-colors cursor-pointer"
              >
                Show all clients
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-slate-900/50">
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Client / Company Name
                  </th>
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Initial Purchased Service
                  </th>
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right">
                    Initial Business Value
                  </th>
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right">
                    Open Cross-Sell Potential
                  </th>
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right">
                    Cross-Sell Won
                  </th>
                  <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right">
                    Total Business Potential
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {filteredClients.map((client) => {
                  const m = dashboardMetrics.perClientMetrics[client.id];
                  const initialServiceLabel =
                    m && m.existingServices.length > 0
                      ? m.existingServices.length === 1
                        ? m.existingServices[0].serviceName
                        : `${m.existingServices[0].serviceName} +${m.existingServices.length - 1} more`
                      : '—';

                  return (
                    <tr
                      key={client.id}
                      onClick={() => setSelectedClientId(client.id)}
                      className="group hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors truncate">
                              {client.companyName}
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                              {client.contactPerson}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] max-w-[260px]">
                        <span className="block truncate" title={m?.existingServices.map((s) => s.serviceName).join(', ')}>
                          {initialServiceLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-sm text-[#0F172A] dark:text-[#F8FAFC] text-right tabular-nums whitespace-nowrap">
                        {formatINR(m?.initialBusinessValue || 0)}
                      </td>

                      <td className="py-3.5 px-4 text-sm font-medium text-[#2563EB] dark:text-blue-400 text-right tabular-nums whitespace-nowrap">
                        {formatINR(m?.openCrossSellPotential || 0)}
                      </td>

                      <td className="py-3.5 px-4 text-sm font-medium text-[#059669] dark:text-emerald-400 text-right tabular-nums whitespace-nowrap">
                        {formatINR(m?.crossSellWon || 0)}
                      </td>

                      <td className="py-3.5 px-4 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] text-right tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span>{formatINR(m?.totalClientPotential || 0)}</span>
                          <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] transition-colors shrink-0" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
