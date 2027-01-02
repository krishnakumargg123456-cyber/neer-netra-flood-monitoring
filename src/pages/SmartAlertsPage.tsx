import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Volume2,
  AlertOctagon,
  History,
  Plus,
  Search,
  MapPin,
  Clock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Download,
  ShieldCheck,
  BookOpen,
  SlidersHorizontal,
  X,
  AlertTriangle,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { AlertDetailModal, ALERT_COLOR_TOKENS } from '../components/AlertDetailModal';
import { EvacuationTimerWidget } from '../components/EvacuationTimerWidget';
import { apiRequest } from '../data/apiClient';
import { PHOTO_ASSETS } from '../data/neernetraData';
import type { AlertCategory, FloodAlert, NotificationPreference } from '../types';

const SEVERITY_ORDER: Record<AlertCategory, number> = {
  Emergency: 4,
  'High Risk': 3,
  'Moderate Warning': 2,
  Information: 1,
};

const TARGET_BASIN_IDS = ['brahmaputra', 'kosi', 'ganga-haridwar', 'teesta', 'mahanadi', 'godavari'];

const HISTORICAL_ARCHIVE_RECORDS: FloodAlert[] = [
  {
    id: 'ALT-2399',
    title: 'Post-Monsoon Discharge Advisory — Gandak Barrage',
    location: 'West Champaran & Gopalganj, Bihar',
    basinId: 'kosi',
    category: 'Moderate Warning',
    message:
      'Archived demonstration bulletin: Valmikinagar barrage outflow tapered back below warning buffer after upstream rain subsided.',
    issuedAt: '2026-12-18 11:30 IST',
    expiresAt: '2026-12-19 06:00 IST',
    status: 'Resolved',
    source: 'NeerNetra Prototype Alert Engine',
    isDemo: true,
  },
  {
    id: 'ALT-2398',
    title: 'Heavy Rainfall Watch — Lower Brahmaputra',
    location: 'Goalpara & Dhubri, Assam',
    basinId: 'brahmaputra',
    category: 'High Risk',
    message:
      'Archived demonstration advisory: temporary surge observed during overnight convective storm; closed after 14 hours.',
    issuedAt: '2026-12-16 20:10 IST',
    expiresAt: '2026-12-17 12:00 IST',
    status: 'Resolved',
    source: 'State Disaster Cell (Demo)',
    isDemo: true,
  },
];

type SortOption = 'newest' | 'oldest' | 'severity' | 'expiring';

const DELIVERY_PREF_KEY = 'neernetra_alert_delivery_prefs_v1';

interface DeliveryPrefs {
  inApp: boolean;
  browserPush: boolean;
  emergencyTier: boolean;
  highRiskTier: boolean;
  moderateTier: boolean;
  infoTier: boolean;
}

function loadDeliveryPrefs(): DeliveryPrefs {
  try {
    const raw = localStorage.getItem(DELIVERY_PREF_KEY);
    if (raw) return { ...defaultDeliveryPrefs(), ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaultDeliveryPrefs();
}

function defaultDeliveryPrefs(): DeliveryPrefs {
  return {
    inApp: true,
    browserPush: false,
    emergencyTier: true,
    highRiskTier: true,
    moderateTier: true,
    infoTier: false,
  };
}

export const SmartAlertsPage: React.FC = () => {
  const {
    alerts,
    basins,
    role,
    triggerSiren,
    addAlert,
    updateAlertStatus,
    preferences,
    togglePreference,
    toggleLocationSubscribed,
    setActiveModule,
    openBasinOnMap,
    backendStatus,
  } = usePlatform();

  // Filter & Search state
  const [categoryFilter, setCategoryFilter] = useState<'All' | AlertCategory>('All');
  const [stateFilter, setStateFilter] = useState<string>('All');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [basinFilter, setBasinFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | FloodAlert['status']>('All');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'last24h'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Composer & Feedback
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [basinId, setBasinId] = useState('brahmaputra');
  const [category, setCategory] = useState<AlertCategory>('High Risk');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Detail modal, Preferences expansion, History section
  const [detailAlert, setDetailAlert] = useState<FloodAlert | null>(null);
  const [expandedPrefBasin, setExpandedPrefBasin] = useState<string | null>('kosi');
  const [historyOpen, setHistoryOpen] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [deliveryPrefs, setDeliveryPrefs] = useState<DeliveryPrefs>(() => loadDeliveryPrefs());
  const [browserPermStatus, setBrowserPermStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const historyRef = useRef<HTMLDivElement | null>(null);
  const prefsRef = useRef<HTMLDivElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const canManage = role === 'Authority' || role === 'Admin';
  const [capSending, setCapSending] = useState(false);

  const flashFeedback = (msg: string) => {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setFeedback(msg);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 4000);
  };

  // Dynamic filter dropdown options derived from real basins & alerts
  const stateOptions = useMemo(() => {
    const set = new Set<string>();
    basins.forEach((b) => set.add(b.state));
    return ['All', ...Array.from(set).sort()];
  }, [basins]);

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    alerts.forEach((a) => {
      const part = a.location.split(',')[0]?.trim();
      if (part) set.add(part);
    });
    return ['All', ...Array.from(set).sort()];
  }, [alerts]);

  // Overview KPIs (strictly derived from active alerts & subscription state)
  const stats = useMemo(() => {
    const activeEmergencies = alerts.filter(
      (a) => a.category === 'Emergency' && a.status !== 'Resolved'
    ).length;
    const highRiskCount = alerts.filter(
      (a) => a.category === 'High Risk' && a.status !== 'Resolved'
    ).length;
    const moderateCount = alerts.filter(
      (a) => a.category === 'Moderate Warning' && a.status !== 'Resolved'
    ).length;
    const subscribedCount = preferences.length;
    return { activeEmergencies, highRiskCount, moderateCount, subscribedCount };
  }, [alerts, preferences]);

  const topEmergency = useMemo(
    () => alerts.find((a) => a.category === 'Emergency' && a.status === 'Active') || null,
    [alerts]
  );

  // Filtered & sorted active alert feed
  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = alerts.filter((a) => {
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (basinFilter !== 'All' && a.basinId !== basinFilter) return false;
      const b = basins.find((x) => x.id === a.basinId);
      if (stateFilter !== 'All' && b?.state !== stateFilter && !a.location.includes(stateFilter)) {
        return false;
      }
      if (districtFilter !== 'All' && !a.location.toLowerCase().includes(districtFilter.toLowerCase())) {
        return false;
      }
      if (dateFilter === 'today') {
        const todayIso = new Date().toISOString().slice(0, 10);
        const todayIST = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
        const matchesToday =
          a.issuedAt.includes(todayIso) ||
          a.issuedAt.includes(todayIST) ||
          !/\d{4}-\d{2}-\d{2}/.test(a.issuedAt);
        if (!matchesToday) return false;
      }
      if (q) {
        const hay = `${a.id} ${a.title} ${a.location} ${a.message} ${a.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'severity') {
        return SEVERITY_ORDER[b.category] - SEVERITY_ORDER[a.category];
      }
      if (sortBy === 'oldest') {
        return a.issuedAt.localeCompare(b.issuedAt);
      }
      if (sortBy === 'expiring') {
        return a.expiresAt.localeCompare(b.expiresAt);
      }
      return b.issuedAt.localeCompare(a.issuedAt);
    });
  }, [alerts, basins, categoryFilter, statusFilter, basinFilter, stateFilter, districtFilter, dateFilter, searchQuery, sortBy]);

  // Combined alert history (resolved active alerts + archived history)
  const historyAlerts = useMemo(() => {
    const resolvedCurrent = alerts.filter((a) => a.status === 'Resolved');
    const combined = [...resolvedCurrent, ...HISTORICAL_ARCHIVE_RECORDS];
    const q = historySearch.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter((a) =>
      `${a.id} ${a.title} ${a.location} ${a.category}`.toLowerCase().includes(q)
    );
  }, [alerts, historySearch]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const basin = basins.find((b) => b.id === basinId);
    const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST';
    addAlert({
      title: title.trim(),
      location: basin ? `${basin.district}, ${basin.state}` : 'Monitored Region',
      basinId,
      category,
      message: message.trim(),
      expiresAt: expiry,
      status: 'Active',
      source: `${role} Console`,
      isDemo: true,
    });
    setTitle('');
    setMessage('');
    setShowComposer(false);
    flashFeedback('Alert published and recorded in the audit log.');
  };

  const handleSimulateCapWebhook = async () => {
    if (backendStatus !== 'online') {
      flashFeedback('Start the Express backend to test live CAP-v1.2 webhook ingestion.');
      return;
    }
    setCapSending(true);
    const targetBasin = basins[0];
    const res = await apiRequest<{ alert_id: string }>('/api/v1/webhooks/ndma-sachet', {
      method: 'POST',
      timeoutMs: 5000,
      body: JSON.stringify({
        title: `CAP-v1.2 Watch: ${targetBasin.name} Rising Outflow`,
        location: `${targetBasin.district}, ${targetBasin.state}`,
        basinId: targetBasin.id,
        severity: 'High Risk',
        message: 'Sample Common Alerting Protocol v1.2 feed test ingested via /api/v1/webhooks/ndma-sachet.',
      }),
    });
    setCapSending(false);
    if (res.ok && res.data) {
      flashFeedback(`CAP-v1.2 webhook ingested (${res.data.alert_id}) — pushed via SSE.`);
    } else {
      flashFeedback('CAP-v1.2 webhook request failed.');
    }
  };

  const handleOpenMap = (targetBasinId: string) => {
    openBasinOnMap(targetBasinId);
  };

  const handleSaveDeliveryPrefs = (next: DeliveryPrefs) => {
    setDeliveryPrefs(next);
    try {
      localStorage.setItem(DELIVERY_PREF_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    flashFeedback('Notification delivery preferences saved to your browser profile.');
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setBrowserPermStatus('unsupported');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserPermStatus(perm);
      if (perm === 'granted') {
        handleSaveDeliveryPrefs({ ...deliveryPrefs, browserPush: true });
        try {
          new Notification('NeerNetra Alert Channel Active', {
            body: 'Browser flood notifications are now verified for this device.',
          });
        } catch {
          // ignore sandboxed notification errors
        }
      }
    } catch {
      setBrowserPermStatus('denied');
    }
  };

  const handleExportCSV = () => {
    const header = ['Alert ID', 'Severity', 'Title', 'Location', 'Issued', 'Expires', 'Status', 'Source', 'Data Type'];
    const rows = [...alerts, ...HISTORICAL_ARCHIVE_RECORDS].map((a) => [
      a.id,
      a.category,
      `"${a.title.replace(/"/g, '""')}"`,
      `"${a.location.replace(/"/g, '""')}"`,
      a.issuedAt,
      a.expiresAt,
      a.status,
      `"${a.source.replace(/"/g, '""')}"`,
      a.isDemo ? 'DEMONSTRATION' : 'LIVE',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-alerts-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashFeedback('Alert history CSV exported.');
  };

  const preferenceBasins = useMemo(
    () => TARGET_BASIN_IDS.map((id) => basins.find((b) => b.id === id)).filter(Boolean) as typeof basins,
    [basins]
  );

  const togglePrefField = (
    locId: string,
    field: keyof Omit<NotificationPreference, 'locationId'>
  ) => {
    togglePreference(locId, field);
  };

  const resetFilters = () => {
    setCategoryFilter('All');
    setStateFilter('All');
    setDistrictFilter('All');
    setBasinFilter('All');
    setStatusFilter('All');
    setDateFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Editorial Page Header */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <nav aria-label="Breadcrumb" className="text-xs text-[#59615C] dark:text-[#96A69B] flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModule('home')}
              className="hover:text-[#13342A] dark:hover:text-white cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5 opacity-55" />
            <span className="font-medium text-[#13342A] dark:text-[#F1F3EF]">Smart Alerts</span>
          </nav>
          <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#2E5E4A] dark:text-[#8CCAA0] pt-1">
            Module 04 · CAP-v1.2 &amp; Hyper-Local Advisories
          </div>
          <h1 className="font-display text-3xl sm:text-[34px] font-medium tracking-[-0.02em] text-[#13342A] dark:text-[#F2F4F0] leading-[1.12]">
            Smart Alert Centre
          </h1>
          <p className="text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
            Location-based flood warnings, evacuation countdown timers, live CAP-v1.2 webhook ingestion, and audible siren checks synchronized with SQLite &amp; SSE.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => void handleSimulateCapWebhook()}
                disabled={capSending}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#2E4238] bg-[#F6F6F2] dark:bg-[#1B2822] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#ECECE6] cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {capSending ? 'Sending…' : 'Test CAP Webhook'}
              </button>
              <button
                type="button"
                onClick={() => setShowComposer((v) => !v)}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#13342A] dark:border-[#8CCAA0] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#EEF5F0] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Issue Alert
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setHistoryOpen(true);
              historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="px-3 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#2E4238] bg-white dark:bg-[#141E19] text-[#242C28] dark:text-[#EDF0EC] hover:bg-[#F6F6F2] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            History
          </button>
          <button
            type="button"
            onClick={() => triggerSiren('Emergency Siren Audio System Test')}
            className="px-3 py-2 text-xs font-medium rounded-md border border-[#EBCBCB] dark:border-[#532929] bg-[#FBF2F2] dark:bg-[#2F1919] text-[#A62828] dark:text-[#F0AAAA] hover:bg-[#F5E2E2] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Test Siren
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('sos')}
            className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#A62828] hover:bg-[#8D2020] text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            Emergency SOS
          </button>
        </div>
      </header>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-[#F2F7F4] dark:bg-[#16261E] border border-[#C9DDD1] dark:border-[#2B4B3A] text-sm text-[#183D32] dark:text-[#86EFAC] flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Authority / Admin Alert Composer */}
      {showComposer && canManage && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] rounded-xl p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Publish Prototype Alert ({role})
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                All published records are logged in the audit trail and clearly tagged as demonstration data.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="p-1.5 rounded-lg hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
                Alert Headline
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Embankment seepage watch — Lower ward"
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
                Severity Tier
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AlertCategory)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg"
              >
                <option value="Information">Information</option>
                <option value="Moderate Warning">Moderate Warning</option>
                <option value="High Risk">High Risk</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
                Target River Basin
              </label>
              <select
                value={basinId}
                onChange={(e) => setBasinId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg"
              >
                {basins.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.state}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
                Guidance &amp; Recommended Action
              </label>
              <input
                type="text"
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Clear action instructions for affected residents"
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="px-4 py-2 text-xs font-medium text-[#525B54] hover:text-[#183D32] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#183D32] text-white rounded-lg hover:bg-[#112D24] cursor-pointer"
            >
              Publish Alert
            </button>
          </div>
        </form>
      )}

      {/* 2. Compact 4-Stat Alert Overview (Clickable to filter) */}
      <section aria-label="Alert Overview" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setCategoryFilter('Emergency');
            setStatusFilter('Active');
          }}
          className="text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#C62828] rounded-xl p-4 transition-colors cursor-pointer shadow-xs"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
            Active Emergencies
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-[#C62828] dark:text-[#FCA5A5] tabular-nums">
              {stats.activeEmergencies}
            </span>
            <span className="text-[10px] text-[#6B746D]">Demo</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter('High Risk');
            setStatusFilter('All');
          }}
          className="text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#E66A35] rounded-xl p-4 transition-colors cursor-pointer shadow-xs"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
            High Risk Warnings
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-[#E66A35] dark:text-[#FDBA74] tabular-nums">
              {stats.highRiskCount}
            </span>
            <span className="text-[10px] text-[#6B746D]">Demo</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter('Moderate Warning');
            setStatusFilter('All');
          }}
          className="text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#D9A52B] rounded-xl p-4 transition-colors cursor-pointer shadow-xs"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
            Moderate Warnings
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-[#B5861B] dark:text-[#FCD34D] tabular-nums">
              {stats.moderateCount}
            </span>
            <span className="text-[10px] text-[#6B746D]">Demo</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => prefsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#397B58] rounded-xl p-4 transition-colors cursor-pointer shadow-xs"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
            Subscribed Basins
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-[#183D32] dark:text-[#A8D1B5] tabular-nums">
              {stats.subscribedCount}
            </span>
            <span className="text-[10px] text-[#397B58] dark:text-[#A8B9A0] font-medium">Manage →</span>
          </div>
        </button>
      </section>

      {/* 3. Restrained Emergency Alert Banner */}
      {topEmergency && (
        <section
          aria-label="Critical Flood Alert"
          className="bg-[#FDF4F4] dark:bg-[#2A1616] border border-[#E8BABA] dark:border-[#5E2828] border-l-4 border-l-[#C62828] rounded-xl p-5 sm:p-6 shadow-xs"
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-wider uppercase">
                <span className="inline-flex items-center gap-1.5 text-[#C62828] dark:text-[#FCA5A5]">
                  <AlertTriangle className="w-4 h-4" />
                  Critical Flood Alert
                </span>
                <span className="px-2 py-0.5 rounded bg-white/85 dark:bg-[#3A1E1E] border border-[#E8BABA] dark:border-[#703232] text-[#7A1B1B] dark:text-[#FCA5A5] text-[10px]">
                  Demonstration Data — Not a Real Government Alert
                </span>
              </div>

              <div>
                <h2 className="font-display text-2xl font-semibold text-[#242824] dark:text-white leading-snug">
                  {topEmergency.title}
                </h2>
                <p className="text-xs font-medium text-[#7A1B1B] dark:text-[#FCA5A5] mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {topEmergency.location}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed pt-1">
                <div>
                  <span className="font-semibold text-[#242824] dark:text-white block">Emergency Information:</span>
                  <span className="text-[#4A3232] dark:text-[#E7D4D4]">{topEmergency.message}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#242824] dark:text-white block">Recommended Action:</span>
                  <span className="text-[#4A3232] dark:text-[#E7D4D4]">
                    Follow verified local authority instructions and move towards designated safe high-ground locations when instructed.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-[#6B4242] dark:text-[#D9B8B8] pt-1 font-medium">
                <span>Alert ID: <strong className="font-mono">{topEmergency.id}</strong></span>
                <span>Status: <strong>{topEmergency.status}</strong></span>
                <span>Issued: <strong className="tabular-nums">{topEmergency.issuedAt}</strong></span>
                <span>Valid Until: <strong className="tabular-nums">{topEmergency.expiresAt}</strong></span>
              </div>
            </div>

            <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDetailAlert(topEmergency)}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white cursor-pointer whitespace-nowrap"
              >
                View Emergency Details
              </button>
              <button
                type="button"
                onClick={() => triggerSiren(topEmergency.title)}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#C62828] bg-white dark:bg-[#16221C] text-[#C62828] dark:text-[#FCA5A5] hover:bg-[#FAE6E6] dark:hover:bg-[#3A1E1E] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Open Siren Screen
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Interactive Evacuation Countdown Timer */}
      <EvacuationTimerWidget />

      {/* 4. Professional Alert Filtering Toolbar */}
      <section
        aria-label="Alert Filters"
        className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3 shadow-xs"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Severity Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'All', label: 'All Alerts' },
              { id: 'Emergency', label: 'Emergency' },
              { id: 'High Risk', label: 'High Risk' },
              { id: 'Moderate Warning', label: 'Moderate Warning' },
              { id: 'Information', label: 'Information' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === tab.id
                    ? 'bg-[#183D32] text-white'
                    : 'bg-[#F0EDE5] dark:bg-[#1F3128] text-[#242824] dark:text-[#DCE5DD] hover:bg-[#E4E0D4] dark:hover:bg-[#2A4235]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Field */}
            <div className="relative min-w-[230px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search alerts, locations or alert ID..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg text-[#242824] dark:text-[#EEF2EE]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort alerts"
              className="px-3 py-2 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] rounded-lg text-[#242824] dark:text-[#EEF2EE] cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="severity">Highest Severity</option>
              <option value="expiring">Expiring Soon</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] bg-[#FAFAF7] dark:bg-[#101915] text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1.5 hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters
            </button>
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            >
              {stateOptions.map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All States' : s}</option>
              ))}
            </select>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            >
              {districtOptions.map((d) => (
                <option key={d} value={d}>{d === 'All' ? 'All Districts' : d}</option>
              ))}
            </select>
            <select
              value={basinFilter}
              onChange={(e) => setBasinFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            >
              <option value="All">All River Basins</option>
              {basins.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | FloodAlert['status'])}
              className="px-2.5 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Monitoring">Monitoring</option>
              <option value="Resolved">Resolved</option>
            </select>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | 'last24h')}
              className="px-2.5 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            >
              <option value="all">All Dates</option>
              <option value="today">Issued Today</option>
              <option value="last24h">Last 24 Hours</option>
            </select>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </section>

      {/* 5. Main Split: Clean Alert Feed List + Delivery Preferences Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Alert Feed */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between px-1 text-xs text-[#525B54] dark:text-[#A8B9A0]">
            <span>
              Showing <strong className="text-[#183D32] dark:text-[#EEF2EE]">{filteredAlerts.length}</strong> of {alerts.length} alert records
            </span>
            <span>All current alerts are labelled Demonstration Data</span>
          </div>

          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl divide-y divide-[#ECEEE8] dark:divide-[#24362D] overflow-hidden shadow-xs">
            {filteredAlerts.map((alert) => {
              const token = ALERT_COLOR_TOKENS[alert.category];
              return (
                <article
                  key={alert.id}
                  className="p-5 hover:bg-[#FAFAF7]/80 dark:hover:bg-[#1A2921]/70 transition-colors flex flex-col gap-3 border-l-4"
                  style={{ borderLeftColor: token.hex }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${token.badgeBg}`}>
                        {alert.category}
                      </span>
                      <span className="font-mono text-[#525B54] dark:text-[#A8B9A0]">{alert.id}</span>
                      <span className="px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#DCE5DD] font-medium text-[11px]">
                        {alert.status}
                      </span>
                      {alert.isDemo && (
                        <span className="text-[10px] font-semibold text-[#6B746D] border border-[#DCDAD0] dark:border-[#2E4237] px-1.5 py-0.5 rounded">
                          DEMO
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {alert.issuedAt}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                      {alert.title}
                    </h3>
                    <p className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {alert.location}
                    </p>
                  </div>

                  <p className="text-sm text-[#242824] dark:text-[#DCE5DD] leading-relaxed">
                    {alert.message}
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border-t border-[#F0EDE5] dark:border-[#24362D]">
                    <span className="text-[#525B54] dark:text-[#A8B9A0]">
                      Source: <strong className="font-medium text-[#242824] dark:text-[#DCE5DD]">{alert.source}</strong> · Valid until {alert.expiresAt}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailAlert(alert)}
                        className="px-3 py-1.5 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white font-medium cursor-pointer whitespace-nowrap"
                      >
                        View Details
                      </button>
                      {alert.category === 'Emergency' ? (
                        <button
                          type="button"
                          onClick={() => triggerSiren(alert.title)}
                          className="px-3 py-1.5 rounded-lg border border-[#C62828] text-[#C62828] dark:text-[#FCA5A5] hover:bg-[#FDF4F4] dark:hover:bg-[#2A1616] font-medium cursor-pointer whitespace-nowrap"
                        >
                          Open Siren Screen
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenMap(alert.basinId)}
                          className="px-3 py-1.5 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] font-medium cursor-pointer whitespace-nowrap"
                        >
                          View Location
                        </button>
                      )}
                      {canManage && alert.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateAlertStatus(alert.id, 'Monitoring');
                            flashFeedback(`Alert ${alert.id} moved to Monitoring.`);
                          }}
                          className="px-2 py-1.5 text-[#7D5312] dark:text-[#DFC07A] hover:underline font-medium cursor-pointer whitespace-nowrap"
                        >
                          Monitor
                        </button>
                      )}
                      {canManage && alert.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateAlertStatus(alert.id, 'Resolved');
                            flashFeedback(`Alert ${alert.id} marked Resolved and logged in audit trail.`);
                          }}
                          className="px-2 py-1.5 text-[#175132] dark:text-[#8AD3A5] hover:underline font-medium cursor-pointer whitespace-nowrap"
                        >
                          Resolve
                        </button>
                      )}
                      {canManage && alert.status === 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateAlertStatus(alert.id, 'Active');
                            flashFeedback(`Alert ${alert.id} reopened as Active.`);
                          }}
                          className="px-2 py-1.5 text-[#0B6A88] dark:text-[#89C4E1] hover:underline font-medium cursor-pointer whitespace-nowrap"
                        >
                          Reopen
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            {filteredAlerts.length === 0 && (
              <div className="py-12 px-6 text-center space-y-2">
                <Bell className="w-8 h-8 text-[#A8B9A0] mx-auto" />
                <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  No matching alert records
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                  Adjust your severity tabs, location filters, or search keyword to view alerts.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 px-4 py-1.5 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-xs font-medium text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Notification Delivery Settings */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4 shadow-xs">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Notification Delivery
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                Manage connected channels and severity tiers for your account.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                Delivery Channels
              </div>

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] cursor-pointer">
                <div>
                  <div className="font-medium text-[#183D32] dark:text-[#EEF2EE]">In-App Notifications</div>
                  <div className="text-[10.5px] text-[#397B58] dark:text-[#86EFAC] font-medium">Connected (Active)</div>
                </div>
                <input
                  type="checkbox"
                  checked={deliveryPrefs.inApp}
                  onChange={() => handleSaveDeliveryPrefs({ ...deliveryPrefs, inApp: !deliveryPrefs.inApp })}
                  className="accent-[#183D32]"
                />
              </label>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div>
                  <div className="font-medium text-[#183D32] dark:text-[#EEF2EE]">Browser Notifications</div>
                  <div className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0]">
                    {browserPermStatus === 'granted'
                      ? 'Permission Granted'
                      : browserPermStatus === 'unsupported'
                      ? 'Not supported in browser'
                      : 'Click to enable'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnableBrowserNotifications}
                  className="px-2.5 py-1 rounded border border-[#DCDAD0] dark:border-[#2A3F34] text-[11px] font-medium text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#E8F0E7] cursor-pointer"
                >
                  {browserPermStatus === 'granted' ? 'Enabled' : 'Enable'}
                </button>
              </div>

              {[
                { name: 'SMS Integration', status: 'Planned Integration' },
                { name: 'Email Notifications', status: 'Planned Integration' },
                { name: 'Mobile Push Notifications', status: 'Planned Integration' },
              ].map((ch) => (
                <div
                  key={ch.name}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F4EE]/60 dark:bg-[#121C17] border border-[#E7E8E1] dark:border-[#24362D] opacity-80"
                >
                  <div className="font-medium text-[#525B54] dark:text-[#A8B9A0]">{ch.name}</div>
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#EAE7DC] dark:bg-[#1F2F27] text-[#525B54] dark:text-[#A8B9A0]">
                    {ch.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] space-y-2 text-xs">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                Alert Severity Tiers
              </div>
              {([
                { key: 'emergencyTier', label: 'Emergency Alerts' },
                { key: 'highRiskTier', label: 'High-Risk Alerts' },
                { key: 'moderateTier', label: 'Moderate Warnings' },
                { key: 'infoTier', label: 'General Information' },
              ] as const).map((tier) => (
                <label key={tier.key} className="flex items-center justify-between py-1 cursor-pointer">
                  <span className="text-[#242824] dark:text-[#DCE5DD]">{tier.label}</span>
                  <input
                    type="checkbox"
                    checked={deliveryPrefs[tier.key]}
                    onChange={() =>
                      handleSaveDeliveryPrefs({
                        ...deliveryPrefs,
                        [tier.key]: !deliveryPrefs[tier.key],
                      })
                    }
                    className="accent-[#183D32]"
                  />
                </label>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* 6. Location Alert Preferences (6 River Basin Cards) */}
      <section ref={prefsRef} aria-label="Location Alert Preferences" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Your Location Alert Preferences
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
              Choose the river basins and locations you want to monitor. Receive relevant flood warnings and emergency notifications.
            </p>
          </div>
          <span className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Saved locally to your current profile
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {preferenceBasins.map((b, idx) => {
            const pref = preferences.find((p) => p.locationId === b.id);
            const subscribed = Boolean(pref);
            const isExpanded = expandedPrefBasin === b.id;

            return (
              <div
                key={b.id}
                className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                      0{idx + 1}
                    </span>
                    <span
                      className={`text-[10.5px] font-semibold px-2 py-0.5 rounded ${
                        subscribed
                          ? 'bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#86EFAC]'
                          : 'bg-[#F0EDE5] dark:bg-[#1F2C25] text-[#525B54] dark:text-[#A8B9A0]'
                      }`}
                    >
                      {subscribed ? 'Subscribed' : 'Not Subscribed'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                      {b.name}
                    </h3>
                    <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                      {b.district} · {b.state}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 pt-0.5 text-[10.5px]">
                    <span className="px-2 py-0.5 rounded bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#C5D1C7]">
                      Heavy Rainfall
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#C5D1C7]">
                      Rising Water
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#C5D1C7]">
                      Evacuation
                    </span>
                  </div>

                  {isExpanded && pref && (
                    <div className="pt-2.5 border-t border-[#ECEEE8] dark:border-[#24362D] space-y-2 text-xs text-[#242824] dark:text-[#DCE5DD]">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Heavy Rainfall</span>
                        <input
                          type="checkbox"
                          checked={pref.heavyRainWarning}
                          onChange={() => togglePrefField(b.id, 'heavyRainWarning')}
                          className="accent-[#183D32]"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Rising Water</span>
                        <input
                          type="checkbox"
                          checked={pref.waterLevelRise}
                          onChange={() => togglePrefField(b.id, 'waterLevelRise')}
                          className="accent-[#183D32]"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Flood Emergency (Siren)</span>
                        <input
                          type="checkbox"
                          checked={pref.sirenOverride}
                          onChange={() => togglePrefField(b.id, 'sirenOverride')}
                          className="accent-[#183D32]"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Evacuation Advisory</span>
                        <input
                          type="checkbox"
                          checked={pref.evacuationOrders}
                          onChange={() => togglePrefField(b.id, 'evacuationOrders')}
                          className="accent-[#183D32]"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>General Information</span>
                        <input
                          type="checkbox"
                          checked={Boolean(pref.generalInfo)}
                          onChange={() => togglePrefField(b.id, 'generalInfo')}
                          className="accent-[#183D32]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => flashFeedback(`Saved notification preferences for ${b.name}.`)}
                        className="w-full mt-1 py-1.5 rounded-lg bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#A8D1B5] font-semibold text-xs hover:bg-[#DCE7DA] cursor-pointer"
                      >
                        Save Preferences
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center gap-2 border-t border-[#F0EDE5] dark:border-[#24362D]">
                  <button
                    type="button"
                    onClick={() => {
                      toggleLocationSubscribed(b.id);
                      flashFeedback(
                        subscribed ? `Unsubscribed from ${b.name}.` : `Subscribed to ${b.name} alerts.`
                      );
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      subscribed
                        ? 'border border-[#DCDAD0] dark:border-[#2A3F34] text-[#242824] dark:text-[#DCE5DD] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                        : 'bg-[#183D32] hover:bg-[#112D24] text-white'
                    }`}
                  >
                    {subscribed ? 'Unsubscribe' : 'Subscribe'}
                  </button>
                  {subscribed && (
                    <button
                      type="button"
                      onClick={() => setExpandedPrefBasin(isExpanded ? null : b.id)}
                      className="py-2 px-3 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-xs font-medium text-[#183D32] dark:text-[#A8D1B5] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer whitespace-nowrap"
                    >
                      {isExpanded ? 'Hide' : 'Manage Preferences'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Alert History & Report Export */}
      <section
        ref={historyRef}
        aria-label="Alert History"
        className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs"
      >
        <div className="px-5 py-4 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <History className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
            <h2 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Alert History &amp; Archive ({historyAlerts.length})
            </h2>
            {historyOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search history ID or location…"
              className="px-3 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
            />
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-md border border-[#D8D8D0] dark:border-[#293B32] text-xs font-medium text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {historyOpen && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0] font-semibold">
                  <th className="py-3 px-5">Alert ID</th>
                  <th className="py-3 px-5">Title &amp; Location</th>
                  <th className="py-3 px-5">Severity</th>
                  <th className="py-3 px-5">Issued</th>
                  <th className="py-3 px-5">Final Status</th>
                  <th className="py-3 px-5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                {historyAlerts.map((item) => {
                  const tok = ALERT_COLOR_TOKENS[item.category];
                  return (
                    <tr key={item.id} className="hover:bg-[#FAFAF7]/70 dark:hover:bg-[#1A2921]/50">
                      <td className="py-3 px-5 font-mono text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-3 px-5">
                        <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{item.title}</div>
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{item.location}</div>
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${tok.badgeBg}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 px-5 tabular-nums whitespace-nowrap text-[#525B54] dark:text-[#A8B9A0]">
                        {item.issuedAt}
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#DCE5DD] font-medium">
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailAlert(item)}
                          className="font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {historyAlerts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#525B54] dark:text-[#A8B9A0]">
                      No archived alert records match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 8. Documentary Preparedness Strip + Safety Footer */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.alertSirenMast} alt="Solar-powered public flood warning siren mast on riverbank embankment" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#A62828] dark:text-[#F0AAAA]">Public Warning Layer</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Riverbank Siren Masts</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Pairs village horn towers with mobile DND-override sirens so alerts reach households even during sleep or power cuts.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.sirenCard} alt="Emergency warning beacon and rain alert infrastructure" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Protocol Interop</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">CAP-v1.2 Feed Ready</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Standardized webhook at <code className="font-mono text-[11px]">/api/v1/webhooks/ndma-sachet</code> fans verified bulletins over SSE immediately.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.evacShelter} alt="Elevated community flood shelter during monsoon" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Actionable Windows</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Guided Evacuation Timing</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Every active alert links straight to elevated safe-shelter corridors and emergency contact numbers (112 / 1070 / 1077).
            </p>
          </div>
        </article>
      </section>

      <section className="bg-[#10211B] border border-[#223B31] text-white rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-white">
            When Every Minute Matters.
          </h2>
          <p className="text-sm text-[#DCE5DD] leading-relaxed">
            Stay informed through verified warnings. Keep emergency contacts accessible and follow instructions from local authorities.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('resources')}
            className="px-4 py-2 rounded-md bg-white hover:bg-[#ECECE6] text-[#10211B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            Emergency Resources
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('resources')}
            className="px-4 py-2 rounded-md border border-white/30 hover:bg-white/10 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            Safety Guidelines
          </button>
        </div>
      </section>

      {/* Alert Detail Modal with embedded real mini map & timeline */}
      <AlertDetailModal
        alert={detailAlert}
        basin={detailAlert ? basins.find((b) => b.id === detailAlert.basinId) || null : null}
        onClose={() => setDetailAlert(null)}
        onOpenFullMap={handleOpenMap}
        onOpenSiren={(t) => triggerSiren(t)}
        canManage={canManage}
        onUpdateStatus={(id, status) => {
          updateAlertStatus(id, status);
          flashFeedback(`Alert ${id} updated to "${status}" and logged.`);
        }}
      />
    </div>
  );
};
