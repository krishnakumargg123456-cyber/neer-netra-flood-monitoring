import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Search,
  Download,
  ShieldCheck,
  Users,
  Waves,
  Activity,
  Server,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  WifiOff,
  Database,
  Lock,
  Radio,
  ArrowRight,
  X,
  RefreshCw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { RoleGate, RiskLabel } from '../components/ui/Shared';
import { apiRequest, resolveApiUrl, type DbStatsInfo } from '../data/apiClient';
import type { UserRole, RiskLevel } from '../types';

interface HealthPayload {
  ok: boolean;
  service: string;
  uptimeSec: number;
  sseClients: number;
  geminiConfigured: boolean;
  model: { version: string; treeCount: number; accuracyPct: number; rocAuc: number };
  database: DbStatsInfo;
}

type AdminTab = 'users' | 'basins' | 'logs' | 'rbac' | 'health';

const RBAC_MATRIX: {
  capability: string;
  Citizen: boolean;
  Responder: boolean;
  Authority: boolean;
  Admin: boolean;
}[] = [
  { capability: 'View Live Map, Basins & Safe Shelters', Citizen: true, Responder: true, Authority: true, Admin: true },
  { capability: 'Run AI Forecast & Sensor Simulator', Citizen: true, Responder: true, Authority: true, Admin: true },
  { capability: 'Submit Emergency SOS & Community Reports', Citizen: true, Responder: true, Authority: true, Admin: true },
  { capability: 'Verify Reports & Update Rescue Dispatch', Citizen: false, Responder: true, Authority: true, Admin: true },
  { capability: 'Access NDRF Command Centre', Citizen: false, Responder: true, Authority: true, Admin: true },
  { capability: 'Broadcast Alerts & Set Operational Status', Citizen: false, Responder: false, Authority: true, Admin: true },
  { capability: 'Manage User Roles & Basin Drill Overrides', Citizen: false, Responder: false, Authority: false, Admin: true },
  { capability: 'Export Audit Logs & Reset Demo State', Citizen: false, Responder: false, Authority: false, Admin: true },
];

export const AdminPanelPage: React.FC = () => {
  const {
    users,
    basins,
    logs,
    alerts,
    sosRequests,
    communityReports,
    updateUserRole,
    toggleUserStatus,
    updateBasinRisk,
    resetDemoData,
    setActiveModule,
    addActivityLog,
    backendStatus,
    sseConnected,
    dbInfo,
    mlModelVersion,
  } = usePlatform();

  const [tab, setTab] = useState<AdminTab>('users');
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'All' | UserRole>('All');
  const [basinQuery, setBasinQuery] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [healthData, setHealthData] = useState<HealthPayload | null>(null);
  const [healthLatencyMs, setHealthLatencyMs] = useState<number | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmReset(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const fetchHealth = async (notify = false) => {
    setHealthLoading(true);
    const res = await apiRequest<HealthPayload>('/api/v1/health', { timeoutMs: 6000 });
    if (res.ok && res.data) {
      setHealthData(res.data);
      setHealthLatencyMs(res.latencyMs);
      if (notify) showToast(`Backend health checked (${res.latencyMs}ms · ${res.data.database.sizeKb} KB SQLite).`);
    } else if (notify) {
      showToast('Backend offline — running browser cache diagnostics.');
    }
    setHealthLoading(false);
  };

  useEffect(() => {
    if (backendStatus !== 'online') return;
    void fetchHealth(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendStatus]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'All' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.region.toLowerCase().includes(q)
      );
    });
  }, [users, userQuery, userRoleFilter]);

  const filteredBasins = useMemo(() => {
    const q = basinQuery.trim().toLowerCase();
    if (!q) return basins;
    return basins.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.state.toLowerCase().includes(q) ||
        b.district.toLowerCase().includes(q)
    );
  }, [basins, basinQuery]);

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actor.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q)
    );
  }, [logs, logQuery]);

  const activeUsersCount = users.filter((u) => u.status === 'Active').length;
  const highRiskBasinsCount = basins.filter((b) => b.riskLevel === 'High').length;
  const activeAlertsCount = alerts.filter((a) => a.status === 'Active').length;

  const handleExportLogs = () => {
    const headers = ['ID', 'Timestamp', 'Actor', 'Role', 'Module', 'Action'];
    const escape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      headers.join(','),
      ...logs.map((l) =>
        [l.id, l.timestamp, l.actor, l.role, l.module, l.action].map(escape).join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addActivityLog(`Exported ${logs.length} audit log records to CSV`, 'Admin Panel');
    showToast(`Exported ${logs.length} audit records.`);
  };

  const healthChecks = useMemo(() => {
    const hasWindow = typeof window !== 'undefined';
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const hasSW = hasWindow && 'serviceWorker' in navigator;
    const hasStorage = (() => {
      try {
        localStorage.setItem('__nn_chk', '1');
        localStorage.removeItem('__nn_chk');
        return true;
      } catch {
        return false;
      }
    })();
    const hasAudio =
      hasWindow &&
      ('AudioContext' in window ||
        'webkitAudioContext' in (window as unknown as Record<string, unknown>));
    const hasMotion = hasWindow && 'DeviceMotionEvent' in window;

    return [
      {
        label: 'Express + SQLite Backend',
        value: backendStatus === 'online' ? `Online (${healthLatencyMs ?? '—'}ms)` : 'Offline Fallback',
        ok: backendStatus === 'online',
        detail: backendStatus === 'online'
          ? `${healthData?.database?.engine || dbInfo?.engine || 'SQLite WAL'} · ${healthData?.database?.sizeKb ?? dbInfo?.sizeKb ?? '—'} KB · uptime ${healthData?.uptimeSec ?? 0}s`
          : 'Start npm run dev:full to persist accounts, logs, and drill overrides to SQLite.',
      },
      {
        label: 'SSE Live Stream & ML',
        value: sseConnected ? `Connected (${healthData?.sseClients ?? 1})` : 'Standby',
        ok: sseConnected || backendStatus === 'online',
        detail: `${healthData?.model?.version || mlModelVersion} (${healthData?.model?.accuracyPct ?? 86.8}% Acc, AUC ${healthData?.model?.rocAuc ?? 0.939}).`,
      },
      { label: 'Network Connectivity', value: isOnline ? 'Online' : 'Offline Fallback', ok: isOnline, detail: isOnline ? 'Live map tiles & weather endpoints reachable.' : 'Operating from cached GeoJSON & local state.' },
      { label: 'Local Persistence', value: hasStorage ? 'Healthy' : 'Restricted', ok: hasStorage, detail: 'Persists SOS queue, alerts, checklists & roles.' },
      { label: 'Service Worker (PWA)', value: hasSW ? 'Supported' : 'Unavailable', ok: hasSW, detail: 'Pre-caches India GeoJSON boundaries for offline mode.' },
      { label: 'Web Audio / DeviceMotion', value: `${hasAudio ? 'Audio' : 'No Audio'} · ${hasMotion ? 'Motion' : 'Sim'}`, ok: hasAudio, detail: 'Drives local siren sweep & accelerometer entrapment probe.' },
    ];
  }, [backendStatus, sseConnected, healthData, healthLatencyMs, dbInfo, mlModelVersion]);

  const activeDbTables = healthData?.database?.tables || dbInfo?.tables || null;

  return (
    <div className="space-y-6">
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 sm:p-6 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#525B54] dark:text-[#A8B9A0]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="hover:text-[#13342A] dark:hover:text-[#EEF2EE] cursor-pointer"
              >
                Home
              </button>
              <span className="text-[#B8B4A7] dark:text-[#3A4D43]">/</span>
              <span className="text-[#13342A] dark:text-[#EEF2EE]">Admin Panel</span>
              <span aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                  backendStatus === 'online'
                    ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                    : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                }`}
              >
                {backendStatus === 'online' ? `SQLite WAL · ${sseConnected ? 'SSE Live' : 'REST Ready'}` : 'Local Cache Mode'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
              Admin Panel &amp; Governance
            </h1>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
              Manage RBAC user accounts, override basin risk tiers for evacuation drills, export SQLite audit trails, and inspect live backend health.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={healthLoading}
              onClick={() => void fetchHealth(true)}
              className="px-3 py-2 text-xs font-medium bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-[#13342A] dark:text-[#EEF2EE] rounded-md hover:bg-[#EFEFE9] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
              Check Health
            </button>
            <button
              type="button"
              onClick={handleExportLogs}
              className="px-3.5 py-2 text-xs font-medium bg-[#13342A] hover:bg-[#1D4B3D] text-white rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {backendStatus === 'online' && (
              <a
                href={resolveApiUrl('/api/v1/audit/export?format=csv')}
                download="neernetra-audit-log.csv"
                className="px-3.5 py-2 text-xs font-medium border border-[#E2E2DC] dark:border-[#2A3F34] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EEF2EE] rounded-md hover:bg-[#EFEFE9] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                Server Audit
              </a>
            )}
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#141E19] border border-[#E5BABA] dark:border-[#7F1D1D] text-[#A62828] dark:text-[#FCA5A5] rounded-md hover:bg-[#FBF2F2] dark:hover:bg-[#2E1717] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Local State
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[#E8F0E7] dark:bg-[#1A3327] border border-[#B9D8C6] dark:border-[#2B4E3C] text-xs font-semibold text-[#183D32] dark:text-[#86EFAC] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {confirmReset && (
        <div className="rounded-xl bg-[#FEF2F2] dark:bg-[#2E1717] border border-[#FCA5A5] dark:border-[#7F1D1D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#7F1D1D] dark:text-[#FECACA]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-[#991B1B] dark:text-white">Reset all demo alerts, SOS requests, logs &amp; accounts?</strong>
              This clears local modifications and restores the default NeerNetra Team CipherNova snapshot.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-semibold text-[#991B1B] dark:text-[#FECACA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setConfirmReset(false);
                showToast('Demo state restored to clean defaults.');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      )}

      <RoleGate allowedRoles={['Admin']} featureName="Administration Panel">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 shadow-xs">
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Registered Accounts
            </div>
            <div className="mt-1.5 font-display text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
              {users.length}
            </div>
            <div className="text-[11px] text-[#166534] dark:text-[#86EFAC] mt-0.5 tabular-nums">
              {activeUsersCount} active · {users.length - activeUsersCount} suspended
            </div>
          </div>
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 shadow-xs">
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
              <Waves className="w-3.5 h-3.5" /> Monitored Basins
            </div>
            <div className="mt-1.5 font-display text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
              {basins.length}
            </div>
            <div className="text-[11px] text-[#991B1B] dark:text-[#FCA5A5] mt-0.5 tabular-nums">
              {highRiskBasinsCount} high-risk tier
            </div>
          </div>
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 shadow-xs">
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" /> Alerts / SOS Records
            </div>
            <div className="mt-1.5 font-display text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
              {alerts.length} / {sosRequests.length}
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5 tabular-nums">
              {activeAlertsCount} active advisories
            </div>
          </div>
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 shadow-xs">
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> Community / Logs
            </div>
            <div className="mt-1.5 font-display text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
              {communityReports.length} / {logs.length}
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
              Real-time session audit trail
            </div>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E2DDD0] dark:border-[#24362D] rounded-xl w-fit">
          {[
            { id: 'users' as const, label: 'Users & Roles', icon: Users },
            { id: 'basins' as const, label: 'Basin Drill Overrides', icon: Waves },
            { id: 'logs' as const, label: 'Audit Logs', icon: Activity },
            { id: 'rbac' as const, label: 'RBAC Matrix', icon: ShieldCheck },
            { id: 'health' as const, label: 'System Health', icon: Server },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-white dark:bg-[#183D32] text-[#183D32] dark:text-white shadow-xs'
                    : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#ECEEE8] dark:border-[#24362D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#525B54] dark:text-[#A8B9A0]" />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search accounts by name, email or region…"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE]"
                />
              </div>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as 'All' | UserRole)}
                aria-label="Filter users by role"
                className="px-3 py-2 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE] cursor-pointer"
              >
                <option value="All">All Roles ({users.length})</option>
                <option value="Citizen">Citizen</option>
                <option value="Responder">Responder</option>
                <option value="Authority">Authority</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-xs font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-5">Region</th>
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5">Last Active</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
                        No accounts match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]">
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{u.name}</div>
                          <div className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#525B54] dark:text-[#C5D1C7]">{u.region}</td>
                        <td className="py-3.5 px-5">
                          <select
                            value={u.role}
                            aria-label={`Change role for ${u.name}`}
                            onChange={(e) => {
                              updateUserRole(u.id, e.target.value as UserRole);
                              showToast(`Updated ${u.name} role to ${e.target.value}.`);
                            }}
                            className="px-2.5 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE] rounded-lg cursor-pointer"
                          >
                            <option value="Citizen">Citizen</option>
                            <option value="Responder">Responder</option>
                            <option value="Authority">Authority</option>
                            <option value="Admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-5 text-xs font-semibold">
                          <span
                            className={`px-2 py-0.5 rounded-full ${
                              u.status === 'Active'
                                ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#163625] dark:text-[#86EFAC]'
                                : 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#3A1919] dark:text-[#FCA5A5]'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                          {u.lastActive}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              toggleUserStatus(u.id);
                              showToast(`${u.name} status updated.`);
                            }}
                            className="text-xs font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                          >
                            {u.status === 'Active' ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Basins Tab */}
        {tab === 'basins' && (
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#ECEEE8] dark:border-[#24362D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#525B54] dark:text-[#A8B9A0]" />
                <input
                  type="text"
                  value={basinQuery}
                  onChange={(e) => setBasinQuery(e.target.value)}
                  placeholder="Search basins by river, state or district…"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE]"
                />
              </div>
              <span className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                Drill overrides update Live Map, Home Watchlist &amp; Alerts instantly.
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-xs font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-3 px-5">Basin</th>
                    <th className="py-3 px-5">State / District</th>
                    <th className="py-3 px-5">Stage / Danger</th>
                    <th className="py-3 px-5">Current Risk</th>
                    <th className="py-3 px-5">Drill Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                  {filteredBasins.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]">
                      <td className="py-3 px-5 font-semibold text-[#183D32] dark:text-[#EEF2EE]">{b.name}</td>
                      <td className="py-3 px-5 text-xs text-[#525B54] dark:text-[#C5D1C7]">
                        {b.state} · {b.district}
                      </td>
                      <td className="py-3 px-5 font-mono text-xs text-[#242824] dark:text-[#DCE5DD] tabular-nums">
                        {b.waterLevelM}m / {b.dangerLevelM}m
                      </td>
                      <td className="py-3 px-5 text-xs">
                        <RiskLabel level={b.riskLevel} />
                      </td>
                      <td className="py-3 px-5">
                        <select
                          value={b.riskLevel}
                          aria-label={`Override risk level for ${b.name}`}
                          onChange={(e) => {
                            updateBasinRisk(b.id, e.target.value as RiskLevel);
                            showToast(`Set ${b.name} drill risk to ${e.target.value}.`);
                          }}
                          className="px-2.5 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE] rounded-lg cursor-pointer"
                        >
                          <option value="High">High Risk</option>
                          <option value="Moderate">Moderate Risk</option>
                          <option value="Low">Low Risk</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Audit Logs Tab */}
        {tab === 'logs' && (
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#ECEEE8] dark:border-[#24362D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#525B54] dark:text-[#A8B9A0]" />
                <input
                  type="text"
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder="Search audit logs by actor, module or action…"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE]"
                />
              </div>
              <span className="text-xs text-[#525B54] dark:text-[#A8B9A0] tabular-nums">
                Showing {filteredLogs.length} of {logs.length} events
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-3 px-5">Time</th>
                    <th className="py-3 px-5">Actor</th>
                    <th className="py-3 px-5">Module</th>
                    <th className="py-3 px-5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
                        No matching audit records.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]">
                        <td className="py-3 px-5 font-mono tabular-nums text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="py-3 px-5 font-semibold text-[#183D32] dark:text-[#EEF2EE] whitespace-nowrap">
                          {log.actor} <span className="font-normal text-[#525B54] dark:text-[#A8B9A0]">({log.role})</span>
                        </td>
                        <td className="py-3 px-5 text-[#16794F] dark:text-[#86EFAC] font-medium whitespace-nowrap">
                          {log.module}
                        </td>
                        <td className="py-3 px-5 text-[#242824] dark:text-[#DCE5DD]">{log.action}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* RBAC Matrix Tab */}
        {tab === 'rbac' && (
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#ECEEE8] dark:border-[#24362D] flex items-center gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <Lock className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8D1B5]" />
              <span>Role-Based Access Matrix — server API enforces HMAC-SHA256 bearer tokens and salted scrypt credentials.</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-3 px-5">Capability</th>
                    <th className="py-3 px-4 text-center">Citizen</th>
                    <th className="py-3 px-4 text-center">Responder</th>
                    <th className="py-3 px-4 text-center">Authority</th>
                    <th className="py-3 px-4 text-center">Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                  {RBAC_MATRIX.map((row) => (
                    <tr key={row.capability} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]">
                      <td className="py-3 px-5 font-medium text-[#183D32] dark:text-[#EEF2EE]">{row.capability}</td>
                      {(['Citizen', 'Responder', 'Authority', 'Admin'] as const).map((r) => (
                        <td key={r} className="py-3 px-4 text-center">
                          {row[r] ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#DCFCE7] dark:bg-[#163625] text-[#166534] dark:text-[#86EFAC] font-bold">
                              ✓
                            </span>
                          ) : (
                            <span className="text-[#9CA3AF] dark:text-[#4B5E53]">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* System Health Tab */}
        {tab === 'health' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {healthChecks.map((hc) => (
                <div
                  key={hc.label}
                  className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-4 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1.5">
                      {hc.label === 'Network Connectivity' ? (
                        hc.ok ? <Wifi className="w-3.5 h-3.5 text-[#16A34A]" /> : <WifiOff className="w-3.5 h-3.5 text-[#D97706]" />
                      ) : (
                        <Database className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8D1B5]" />
                      )}
                      {hc.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        hc.ok
                          ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#163625] dark:text-[#86EFAC]'
                          : 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#362912] dark:text-[#FCD34D]'
                      }`}
                    >
                      {hc.value}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                    {hc.detail}
                  </p>
                </div>
              ))}
            </div>

            {activeDbTables && (
              <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#EEF2EE]">
                    SQLite Table Row Inventory
                  </h3>
                  <span className="text-[10.5px] font-mono text-[#525B54] dark:text-[#A8B9A0]">
                    {healthData?.database?.path || dbInfo?.path || 'neernetra.db'} · {healthData?.database?.sizeKb ?? dbInfo?.sizeKb ?? 0} KB
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                  {Object.entries(activeDbTables).map(([tbl, count]) => (
                    <div
                      key={tbl}
                      className="p-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D]"
                    >
                      <div className="text-[10px] font-mono text-[#525B54] dark:text-[#96A69A] truncate">
                        {tbl}
                      </div>
                      <div className="font-mono tabular-nums text-base font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                        {count}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-lg bg-[#EFEFE9] dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#242824] dark:text-[#DCE5DD]">
                Inspect the 19 REST API contracts, India-WRIS schema mapping, and government system integrations.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModule('ndrf')}
                  className="px-3.5 py-2 rounded-lg bg-[#183D32] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Open NDRF Command <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('about')}
                  className="px-3.5 py-2 rounded-lg border border-[#E7E8E1] dark:border-[#2A3F34] bg-white dark:bg-[#101915] text-[#183D32] dark:text-[#EEF2EE] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  19 REST API Docs
                </button>
              </div>
            </div>
          </div>
        )}
      </RoleGate>
    </div>
  );
};
