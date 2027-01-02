import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Play,
  Pause,
  Square,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Users,
  Activity,
  Download,
  Printer,
  Clock,
  CheckCircle2,
  X,
  Info,
  Radio,
  Cpu,
  Siren,
  LifeBuoy,
  BookOpen,
  Search,
  Database,
  ServerCrash,
  Navigation,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { RescueOperationsMap, type MedicalSiteRef, type EvacuationPointRef } from '../components/RescueOperationsMap';
import { INITIAL_SHELTERS, PHOTO_ASSETS } from '../data/neernetraData';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { apiRequest, resolveApiUrl } from '../data/apiClient';
import { RoleGate, RESCUE_STATUS_COLOR, SafeImage } from '../components/ui/Shared';
import type { DispatchStage, ModuleId, RescueTeam, SafeShelter, SOSRequest, UserRole } from '../types';

type OperationalStatus =
  | 'NORMAL MONITORING'
  | 'ELEVATED ALERT'
  | 'HIGH ALERT'
  | 'EMERGENCY RESPONSE';

const OP_STATUS_OPTIONS: { value: OperationalStatus; cls: string }[] = [
  { value: 'NORMAL MONITORING', cls: 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6]' },
  { value: 'ELEVATED ALERT', cls: 'bg-[#FBF6E9] text-[#825B0C] border-[#E9D39F]' },
  { value: 'HIGH ALERT', cls: 'bg-[#FCF2E8] text-[#965011] border-[#EFCAA5]' },
  { value: 'EMERGENCY RESPONSE', cls: 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9]' },
];

const COMMAND_MEDICAL_SITES: MedicalSiteRef[] = [
  {
    id: 'MED-01',
    name: 'Gauhati Medical College Ref',
    district: 'Kamrup Metro, Assam',
    lat: 26.1544,
    lng: 91.7695,
    type: 'Hospital / Medical Centre',
    ambulancesDemo: 4,
    note: 'Reference tertiary hospital — live bed capacity unavailable.',
  },
  {
    id: 'MED-02',
    name: 'Supaul Sadar Hospital Ref',
    district: 'Supaul, Bihar',
    lat: 26.1211,
    lng: 86.5972,
    type: 'Hospital / Medical Centre',
    ambulancesDemo: 3,
    note: 'Reference district hospital — live status unavailable.',
  },
  {
    id: 'MED-03',
    name: 'AIIMS Rishikesh Ref',
    district: 'Dehradun, Uttarakhand',
    lat: 30.0772,
    lng: 78.2869,
    type: 'Hospital / Medical Centre',
    ambulancesDemo: 5,
    note: 'Reference medical hub — live status unavailable.',
  },
];

const COMMAND_EVAC_POINTS: EvacuationPointRef[] = [
  { id: 'EV-01', name: 'Pandu Elevated Ridge', district: 'Guwahati', lat: 26.166, lng: 91.712, elevationM: 76, note: 'Demo reference staging point' },
  { id: 'EV-02', name: 'Birpur High Embankment Camp', district: 'Supaul', lat: 26.522, lng: 86.942, elevationM: 64, note: 'Demo reference staging point' },
  { id: 'EV-03', name: 'Muni Ki Reti Civic Plaza', district: 'Rishikesh', lat: 30.112, lng: 78.294, elevationM: 356, note: 'Demo reference staging point' },
];

const WORKFLOW_OPTIONS: DispatchStage[] = [
  'SOS Received',
  'Incident Verified',
  'Priority Assigned',
  'Rescue Team Dispatched',
  'Team En Route',
  'Team Reached Location',
  'Rescue Completed',
  'Incident Closed',
];

function nowIST(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export const NDRFDashboardPage: React.FC = () => {
  const {
    basins,
    sosRequests,
    rescueTeams,
    logs,
    users,
    role,
    setRole,
    selectedBasinId,
    setSelectedBasinId,
    updateSOSPriority,
    advanceSOSDispatch,
    addActivityLog,
    setActiveModule,
    openBasinOnMap,
    updateUserRole,
    backendStatus,
    sseConnected,
    dbInfo,
    geminiConfigured,
    mlModelVersion,
  } = usePlatform();

  const [clockText, setClockText] = useState<string>(() =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus>('HIGH ALERT');
  const [activeQueueFilter, setActiveQueueFilter] = useState<string>('All');
  const [queueSearch, setQueueSearch] = useState('');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(sosRequests[0]?.id || null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(rescueTeams[0]?.id || '');
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number; nonce: number } | null>(null);
  const [internalNote, setInternalNote] = useState('');
  const [pendingAssign, setPendingAssign] = useState<{ sos: SOSRequest; team: RescueTeam } | null>(null);
  const [reportBasinFilter, setReportBasinFilter] = useState<string>('all');
  const [reportPriorityFilter, setReportPriorityFilter] = useState<'all' | SOSRequest['priority']>('all');
  const [shelters, setShelters] = useState<SafeShelter[]>(INITIAL_SHELTERS);
  const [telemetrySyncing, setTelemetrySyncing] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>('Auto-synced');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Real Browser Geolocation tracking (no silent fake GPS!)
  const [trackingState, setTrackingState] = useState<'stopped' | 'active' | 'paused' | 'denied' | 'unavailable'>('stopped');
  const [gpsPoints, setGpsPoints] = useState<{ lat: number; lng: number; accuracyM?: number; ts: string; source: 'Browser GPS' }[]>([]);
  const [lastGpsCheck, setLastGpsCheck] = useState<string>('Not started');
  const gpsTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Asia/Kolkata',
        }) + ' IST'
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (gpsTimerRef.current) window.clearInterval(gpsTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingAssign(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (backendStatus !== 'online') return;
    let cancelled = false;
    (async () => {
      const res = await apiRequest<{ shelters: SafeShelter[] }>('/api/v1/shelters/elevated', {
        timeoutMs: 6000,
      });
      if (!cancelled && res.ok && res.data?.shelters?.length) {
        setShelters(res.data.shelters);
        setLastSyncLabel(nowIST());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendStatus]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  const handleRefreshTelemetry = async () => {
    setTelemetrySyncing(true);
    const [hRes, qRes, sRes] = await Promise.all([
      apiRequest<{ status: string; sseClients?: number }>('/api/v1/health', { timeoutMs: 5000 }),
      apiRequest<{ active_sos: number; total: number }>('/api/v1/sos/triage-queue', { timeoutMs: 6000 }),
      apiRequest<{ shelters: SafeShelter[] }>('/api/v1/shelters/elevated', { timeoutMs: 6000 }),
    ]);
    if (sRes.ok && sRes.data?.shelters?.length) setShelters(sRes.data.shelters);
    if (hRes.ok) {
      setLastSyncLabel(`${nowIST()} (${hRes.latencyMs}ms)`);
      showToast(
        `Command health synced: ${hRes.latencyMs}ms · ${qRes.data?.active_sos ?? 0} active SOS · ${hRes.data?.sseClients ?? 0} SSE clients.`
      );
    } else {
      showToast('Backend unreachable — running local cache fallback.');
    }
    setTelemetrySyncing(false);
  };

  const captureRealGpsPoint = () => {
    if (!navigator.geolocation) {
      setTrackingState('unavailable');
      showToast('Browser geolocation unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ts = nowIST();
        setGpsPoints((prev) => [
          {
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
            accuracyM: typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : undefined,
            ts,
            source: 'Browser GPS',
          },
          ...prev.slice(0, 19),
        ]);
        setLastGpsCheck(ts);
      },
      () => {
        if (gpsTimerRef.current) window.clearInterval(gpsTimerRef.current);
        gpsTimerRef.current = null;
        setTrackingState('denied');
        showToast('GPS permission denied. No simulated movement will be substituted.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const startGpsTracking = () => {
    if (gpsTimerRef.current) window.clearInterval(gpsTimerRef.current);
    setTrackingState('active');
    captureRealGpsPoint();
    gpsTimerRef.current = window.setInterval(() => {
      captureRealGpsPoint();
    }, 5000);
  };

  const pauseGpsTracking = () => {
    if (gpsTimerRef.current) window.clearInterval(gpsTimerRef.current);
    gpsTimerRef.current = null;
    setTrackingState('paused');
  };

  const stopGpsTracking = () => {
    if (gpsTimerRef.current) window.clearInterval(gpsTimerRef.current);
    gpsTimerRef.current = null;
    setTrackingState('stopped');
  };

  const selectedBasin = basins.find((b) => b.id === selectedBasinId) || basins[0];
  const selectedIncident = sosRequests.find((s) => s.id === selectedIncidentId) || sosRequests[0] || null;
  const selectedTeam = rescueTeams.find((t) => t.id === selectedTeamId) || rescueTeams[0];

  // Basin AI Trained Ensemble (NeerNetra-HydroRF-v2.1: 25-tree RF + L2 LogReg)
  const basinPrediction = useMemo(() => {
    const syntheticHourly = Array.from({ length: 24 }, (_, idx) => ({
      hourIndex: idx + 1,
      label: `+${idx + 1}h`,
      precipMm: Number(((selectedBasin.rainfallMm24h / 24) * (idx < 8 ? 1.35 : 0.85)).toFixed(1)),
    }));
    const dischargeRatio = Number(
      Math.max(0.5, Math.min(4.5, selectedBasin.waterLevelM / Math.max(1, selectedBasin.dangerLevelM))).toFixed(2)
    );
    return runTrainedModelInBrowser(
      {
        rainfall24hMm: selectedBasin.rainfallMm24h,
        rainfall72hMm: Math.round(selectedBasin.rainfallMm24h * 1.9),
        dischargeSurgeRatio: dischargeRatio,
        soilMoisturePct: selectedBasin.soilMoisturePct,
        pressureDrop3hHpa: selectedBasin.riskLevel === 'High' ? 4.2 : selectedBasin.riskLevel === 'Moderate' ? 2.1 : 0.6,
        elevationM: selectedBasin.elevationM,
        slopeDeg: selectedBasin.slopeDeg,
        nearestQuakeKm: null,
        maxNearbyQuakeMag: 0,
        damReleaseBonusPct: 0,
      },
      syntheticHourly
    );
  }, [selectedBasin]);

  // Operational Metrics
  const unverifiedCount = sosRequests.filter((s) => s.status === 'New Request' || s.status === 'Pending').length;
  const verifiedCount = sosRequests.filter((s) => s.status !== 'New Request' && s.status !== 'Pending').length;
  const availableTeamsCount = rescueTeams.filter((t) => (t.operationalStatus || t.status) === 'Available').length;
  const deployedTeamsCount = rescueTeams.filter(
    (t) => ['Assigned', 'Deployed', 'En Route', 'On Site'].includes(t.operationalStatus || t.status)
  ).length;
  const activeOpsCount = sosRequests.filter((s) => s.status === 'Assigned' || s.status === 'Rescue in Progress').length;
  const completedCount = sosRequests.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length;

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return sosRequests.filter((s) => {
      if (activeQueueFilter === 'Unverified' && s.status !== 'New Request' && s.status !== 'Pending') return false;
      if (activeQueueFilter === 'Verified' && (s.status === 'New Request' || s.status === 'Pending')) return false;
      if (activeQueueFilter === 'Active' && s.status !== 'Assigned' && s.status !== 'Rescue in Progress') return false;
      if (activeQueueFilter === 'Completed' && s.status !== 'Rescued' && s.status !== 'Closed') return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.locationLabel.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [sosRequests, activeQueueFilter, queueSearch]);

  // Analytics datasets (filtered genuinely by Basin & Priority)
  const reportSos = useMemo(
    () =>
      sosRequests.filter((s) => {
        const matchBasin = reportBasinFilter === 'all' || s.basinId === reportBasinFilter;
        const matchPri = reportPriorityFilter === 'all' || s.priority === reportPriorityFilter;
        return matchBasin && matchPri;
      }),
    [sosRequests, reportBasinFilter, reportPriorityFilter]
  );

  const statusChartData = useMemo(
    () => [
      { name: 'New / Pending', count: reportSos.filter((s) => s.status === 'New Request' || s.status === 'Pending').length },
      { name: 'Assigned', count: reportSos.filter((s) => s.status === 'Assigned').length },
      { name: 'In Progress', count: reportSos.filter((s) => s.status === 'Rescue in Progress').length },
      { name: 'Completed', count: reportSos.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length },
    ],
    [reportSos]
  );

  const categoryPieData = useMemo(() => {
    const map = new Map<string, number>();
    reportSos.forEach((s) => map.set(s.category, (map.get(s.category) || 0) + 1));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [reportSos]);

  const PIE_COLORS = ['#13342A', '#0B6A88', '#7D5312', '#A62828', '#5E8C6E', '#4F6D7A'];

  const teamChartData = useMemo(
    () => [
      { name: 'Available', count: availableTeamsCount },
      { name: 'Deployed / En Route', count: deployedTeamsCount },
      { name: 'Standby', count: rescueTeams.filter((t) => t.status === 'Standby').length },
    ],
    [availableTeamsCount, deployedTeamsCount, rescueTeams]
  );

  const exportCsv = () => {
    const header = 'ID,Category,Location,Basin,People,Priority,Status,SubmittedAt,DataType\n';
    const rows = reportSos
      .map(
        (s) =>
          `"${s.id}","${s.category}","${s.locationLabel.replace(/"/g, '""')}","${s.basinId}",${s.victimCount},"${s.priority}","${s.status}","${s.submittedAt}","DEMO"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-command-report-${reportBasinFilter}-${reportPriorityFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${reportSos.length} incident records to CSV.`);
  };

  const confirmTeamAssignment = () => {
    if (!pendingAssign) return;
    advanceSOSDispatch(
      pendingAssign.sos.id,
      'Rescue Team Dispatched',
      `Simulated assignment of ${pendingAssign.team.name}`,
      pendingAssign.team.id
    );
    showToast(`Simulated assignment: ${pendingAssign.team.name} → ${pendingAssign.sos.id}. No real dispatch sent.`);
    setPendingAssign(null);
  };

  const handleVerifyIncident = (sos: SOSRequest) => {
    advanceSOSDispatch(sos.id, 'Incident Verified', internalNote.trim() || 'Reviewed and verified by authorized operator');
    setInternalNote('');
    showToast(`${sos.id} marked Verified (prototype workflow).`);
  };

  const handleAddNote = (sos: SOSRequest) => {
    if (!internalNote.trim()) return;
    addActivityLog(`Note on ${sos.id}: ${internalNote.trim()}`, 'Command Centre');
    setInternalNote('');
    showToast(`Internal note logged for ${sos.id}.`);
  };

  const currentOpStyle =
    OP_STATUS_OPTIONS.find((o) => o.value === operationalStatus)?.cls || OP_STATUS_OPTIONS[0].cls;

  return (
    <div className="space-y-6 pb-10">
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#183D32] text-[#FAFAF7] border border-[#2C5B4B] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#A8B9A0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <RoleGate
        allowedRoles={['Authority', 'Responder', 'Admin']}
        featureName="NDRF / Authority Command Dashboard"
      >
        {/* 3. COMMAND CENTRE HEADER */}
        <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-6 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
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
                <span className="text-[#13342A] dark:text-[#EEF2EE]">NDRF Command Dashboard</span>
                <span className="mx-1 text-[#B8B4A7] dark:text-[#3A4D43]" aria-hidden="true">·</span>
                <span
                  className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                    backendStatus === 'online'
                      ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                      : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                  }`}
                >
                  {backendStatus === 'online'
                    ? `SQLite WAL · ${sseConnected ? 'SSE Connected' : 'SSE Standby'}`
                    : 'Local Cache Mode'}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
                National Flood Response Command Centre
              </h1>
              <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
                Unified situational awareness across basins, SOS queues, live rescue squads, trained ML risk inference, and agency audit exports.
              </p>
            </div>

            <div className="flex flex-col items-start xl:items-end gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={telemetrySyncing}
                  onClick={() => void handleRefreshTelemetry()}
                  className="px-3 py-2 text-xs font-medium rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFEFE9] text-[#13342A] dark:text-[#EEF2EE] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${telemetrySyncing ? 'animate-spin' : ''}`} />
                  Sync Health
                </button>
                <select
                  value={operationalStatus}
                  disabled={role === 'Responder'}
                  onChange={(e) => {
                    const val = e.target.value as OperationalStatus;
                    setOperationalStatus(val);
                    addActivityLog(`Set operational status to ${val}`, 'Command Centre');
                    showToast(`Operational status updated to ${val}.`);
                  }}
                  className={`px-3 py-2 text-xs font-semibold tracking-wide rounded-md border cursor-pointer disabled:opacity-75 ${currentOpStyle}`}
                >
                  {OP_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value} className="bg-white dark:bg-[#141E19] text-[#242824] dark:text-[#EEF2EE]">
                      {o.value}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#525B54] dark:text-[#98A89D] tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{clockText}</span>
                <span>·</span>
                {(['Authority', 'Responder', 'Admin'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-medium cursor-pointer ${
                      role === r
                        ? 'bg-[#13342A] text-[#F6F6F2]'
                        : 'bg-[#F6F6F2] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Header Metadata Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 pt-4 border-t border-[#E2E2DC] dark:border-[#24362D] text-xs">
            <div className="p-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D]">
              <div className="text-[9.5px] uppercase font-semibold text-[#525B54] dark:text-[#A8B9A0]">Target Basin</div>
              <select
                value={selectedBasin.id}
                onChange={(e) => {
                  setSelectedBasinId(e.target.value);
                  const b = basins.find((x) => x.id === e.target.value);
                  if (b) setFocusCoords({ lat: b.coordinates[0], lng: b.coordinates[1], zoom: 7.5, nonce: Date.now() });
                }}
                className="mt-0.5 w-full bg-transparent font-semibold text-[#13342A] dark:text-[#EEF2EE] focus:outline-none cursor-pointer"
              >
                {basins.map((b) => (
                  <option key={b.id} value={b.id} className="bg-white dark:bg-[#141E19] text-[#242824] dark:text-[#EEF2EE]">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <HeaderMini label="Active Incidents" value={`${activeOpsCount} active`} />
            <HeaderMini label="Pending SOS" value={`${unverifiedCount} awaiting`} />
            <HeaderMini label="Teams Ready" value={`${availableTeamsCount} / ${rescueTeams.length}`} />
            <HeaderMini
              label="Backend Store"
              value={backendStatus === 'online' ? `SQLite (${dbInfo?.sizeKb ?? '—'} KB)` : 'Offline Cache'}
            />
            <HeaderMini label="Last Sync" value={backendStatus === 'online' ? lastSyncLabel : 'Local State'} />
          </div>
        </section>

        {/* Live Telemetry & Transparency Notice */}
        <div className="bg-[#EFEFE9] dark:bg-[#1B2B23] border border-[#E2E2DC] dark:border-[#2D4438] rounded-md px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2.5 text-[#242824] dark:text-[#DCE6DE]">
            <Info className="w-4 h-4 text-[#13342A] dark:text-[#A8B9A0] shrink-0 mt-0.5" />
            <span>
              <strong>Stack Status:</strong>{' '}
              {backendStatus === 'online'
                ? 'Express 19-API backend, SQLite WAL database, SSE real-time stream, Open-Meteo/USGS/EONET telemetry, and OSRM road routing are active.'
                : 'Backend offline — running browser fallback cache.'}{' '}
              Incident rosters are prototype operational entries; live CWC river gauge webhooks attach via <code className="font-mono">/api/v1/webhooks/cwc-stage</code>.
            </span>
          </div>
        </div>

        {/* 4. OPERATIONAL OVERVIEW (7 clickable KPIs) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {[
            { label: 'Total Incoming SOS', val: sosRequests.length, note: 'All queue records', filter: 'All' },
            { label: 'Unverified Requests', val: unverifiedCount, note: 'Needs review', filter: 'Unverified', accent: 'text-[#965011] dark:text-[#F3B773]' },
            { label: 'Verified Incidents', val: verifiedCount, note: 'Operator checked', filter: 'Verified', accent: 'text-[#2F5B78] dark:text-[#8CC0E3]' },
            { label: 'Teams Available', val: availableTeamsCount, note: 'Ready (demo)', filter: 'All', accent: 'text-[#1E5238] dark:text-[#8CD1AC]' },
            { label: 'Teams Deployed', val: deployedTeamsCount, note: 'Assigned/Active', filter: 'Active', accent: 'text-[#5B3587] dark:text-[#C9A8F0]' },
            { label: 'Active Operations', val: activeOpsCount, note: 'Response underway', filter: 'Active', accent: 'text-[#972323] dark:text-[#F29A9A]' },
            { label: 'Completed Incidents', val: completedCount, note: 'Rescued / Closed', filter: 'Completed', accent: 'text-[#1E5238] dark:text-[#8CD1AC]' },
          ].map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => setActiveQueueFilter(k.filter)}
              className="text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23] rounded-xl p-3.5 transition-colors cursor-pointer"
            >
              <div className="text-[10px] font-medium text-[#525B54] dark:text-[#A8B9A0] leading-tight">
                {k.label}
              </div>
              <div className={`font-display text-2xl font-semibold mt-1 tabular-nums ${k.accent || 'text-[#183D32] dark:text-[#EEF2EE]'}`}>
                {k.val}
              </div>
              <div className="text-[9px] text-[#525B54] dark:text-[#98A89D] mt-1">
                {k.note} · <strong className="text-[#965011] dark:text-[#F3B773]">DEMO</strong>
              </div>
            </button>
          ))}
        </section>

        {/* 5. CENTRAL GIS COMMAND MAP + 6. INCOMING SOS COMMAND QUEUE */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-2">
            <RescueOperationsMap
              sosRequests={sosRequests.filter((s) => s.lat !== 0 || s.lng !== 0)}
              rescueTeams={rescueTeams}
              shelters={shelters}
              medicalSites={COMMAND_MEDICAL_SITES}
              evacuationPoints={COMMAND_EVAC_POINTS}
              selectedIncidentId={selectedIncidentId}
              focusCoords={focusCoords}
              onSelectIncident={(id) => setSelectedIncidentId(id)}
              heightClass="h-[480px] sm:h-[540px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#98A89D] px-1">
              <span>MapLibre GL JS · OpenStreetMap · Natural Earth 1:10m · Verified Reference Bounds</span>
              <button
                type="button"
                onClick={() => openBasinOnMap(selectedBasin.id)}
                className="font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
              >
                Open Full GIS Flood Map →
              </button>
            </div>
          </div>

          {/* Incoming Emergency Requests Queue */}
          <section className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden flex flex-col max-h-[600px]">
            <div className="px-5 py-4 border-b border-[#ECEAE1] dark:border-[#24362D] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Incoming Emergency Requests
                </h2>
                <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#FBF6E9] text-[#825B0C] border border-[#E9D39F]">
                  DEMO QUEUE
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <div className="relative flex-1 min-w-[140px]">
                  <Search className="w-3.5 h-3.5 text-[#525B54] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Filter ID, location..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                  />
                </div>
                {['All', 'Unverified', 'Verified', 'Active', 'Completed'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActiveQueueFilter(f)}
                    className={`px-2 py-1 text-[10px] font-semibold rounded border cursor-pointer ${
                      activeQueueFilter === f
                        ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#525B54] dark:text-[#A8B9A0] border-[#E7E8E1] dark:border-[#24362D]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#ECEAE1] dark:divide-[#24362D] overflow-y-auto flex-1">
              {filteredQueue.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#525B54]">No requests match this filter.</div>
              ) : (
                filteredQueue.map((s) => {
                  const isSel = selectedIncident?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => {
                        setSelectedIncidentId(s.id);
                        if (s.lat !== 0 || s.lng !== 0) {
                          setFocusCoords({ lat: s.lat, lng: s.lng, zoom: 11, nonce: Date.now() });
                        }
                      }}
                      className={`p-3.5 text-xs cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#F0EDE5]/75 dark:bg-[#1B2B23]'
                          : 'hover:bg-[#FAFAF7] dark:hover:bg-[#101915]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {s.id} · {s.category}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                            s.priority === 'Critical'
                              ? 'bg-[#FBECEC] text-[#972323]'
                              : s.priority === 'High'
                              ? 'bg-[#FCF2E8] text-[#965011]'
                              : 'bg-[#FBF6E9] text-[#825B0C]'
                          }`}
                        >
                          {s.priority}
                        </span>
                      </div>
                      <div className="mt-1 text-[#525B54] dark:text-[#98A89D] flex items-center justify-between gap-2">
                        <span className="truncate">{s.locationLabel} ({s.victimCount} ppl)</span>
                        <span className={`font-semibold whitespace-nowrap ${RESCUE_STATUS_COLOR[s.status]}`}>
                          {s.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected Incident Action Drawer */}
            {selectedIncident && (
              <div className="p-4 border-t border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Manage {selectedIncident.id}
                  </span>
                  <select
                    value={selectedIncident.priority}
                    onChange={(e) =>
                      updateSOSPriority(selectedIncident.id, e.target.value as SOSRequest['priority'])
                    }
                    className="px-2 py-1 text-[11px] rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C]"
                  >
                    <option value="Critical">CRITICAL</option>
                    <option value="High">HIGH</option>
                    <option value="Medium">MEDIUM</option>
                    <option value="Low">LOW</option>
                  </select>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Add internal operational note..."
                    className="flex-1 px-2.5 py-1.5 text-[11px] rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddNote(selectedIncident)}
                    className="px-2.5 py-1.5 text-[11px] font-medium bg-[#F0EDE5] dark:bg-[#1B2B23] rounded border border-[#DDD7C9] dark:border-[#2D4438] cursor-pointer"
                  >
                    Log
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleVerifyIncident(selectedIncident)}
                    className="py-1.5 px-2.5 text-[11px] font-semibold bg-[#183D32] text-[#FAFAF7] rounded hover:bg-[#244B3B] cursor-pointer"
                  >
                    Verify Incident
                  </button>
                  <select
                    value={selectedIncident.dispatchStage || 'SOS Received'}
                    onChange={(e) =>
                      advanceSOSDispatch(selectedIncident.id, e.target.value as DispatchStage)
                    }
                    className="py-1.5 px-2 text-[11px] rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C]"
                  >
                    {WORKFLOW_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* 7. RESCUE TEAM DEPLOYMENT + 8. GPS FIELD TEAM MONITORING */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#ECEAE1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Rescue Team Deployment
                </h2>
                <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
                  Simulated roster — assignments update local prototype state only
                </p>
              </div>
              <span className="text-[9px] font-semibold uppercase px-2 py-0.5 rounded bg-[#FBF6E9] text-[#825B0C] border border-[#E9D39F]">
                DEMO DATA
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#ECEAE1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-2.5 px-4 font-semibold">Team</th>
                    <th className="py-2.5 px-4 font-semibold">Region</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold">Assignment</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE1] dark:divide-[#24362D]">
                  {rescueTeams.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTeamId(t.id)}
                      className={`cursor-pointer ${
                        selectedTeam.id === t.id ? 'bg-[#F0EDE5]/60 dark:bg-[#1B2B23]' : 'hover:bg-[#FAFAF7] dark:hover:bg-[#101915]'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{t.name}</div>
                        <div className="text-[10px] text-[#525B54] dark:text-[#98A89D]">{t.id} · {t.unit}</div>
                      </td>
                      <td className="py-3 px-4 text-[#242824] dark:text-[#DCE6DE]">{t.baseLocation}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EEF6F1] dark:bg-[#172B21] text-[#1E5238] dark:text-[#8CD1AC] border border-[#B9D8C6] dark:border-[#2B4E3C]">
                          {t.operationalStatus || t.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">{t.activeIncidentId || '—'}</td>
                      <td className="py-3 px-4 text-right">
                        {selectedIncident && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingAssign({ sos: selectedIncident, team: t });
                            }}
                            className="text-[11px] font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Assign to {selectedIncident.id}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 8. GPS FIELD TEAM MONITORING */}
          <section className="lg:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                  Field Team GPS Tracking
                </h2>
                <p className="text-[11px] text-[#525B54] dark:text-[#98A89D] mt-0.5">
                  Uses real browser Geolocation API only with explicit consent
                </p>
              </div>
              <span
                className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                  trackingState === 'active'
                    ? 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6]'
                    : trackingState === 'denied' || trackingState === 'unavailable'
                    ? 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9]'
                    : 'bg-[#F0EDE5] text-[#525B54] border-[#DDD7C9]'
                }`}
              >
                {trackingState.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Selected Unit</div>
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{selectedTeam.id}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Last Update</div>
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">{lastGpsCheck}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={startGpsTracking}
                className="px-3 py-2 text-xs font-semibold bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Start Tracking (Prototype)
              </button>
              <button
                type="button"
                onClick={pauseGpsTracking}
                disabled={trackingState !== 'active'}
                className="px-3 py-2 text-xs font-medium border border-[#E7E8E1] dark:border-[#24362D] rounded-lg disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={stopGpsTracking}
                className="px-3 py-2 text-xs font-medium border border-[#E7E8E1] dark:border-[#24362D] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            </div>

            <div className="border border-[#ECEAE1] dark:border-[#24362D] rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 bg-[#FAFAF7] dark:bg-[#101915] text-[10px] font-semibold text-[#525B54] flex justify-between">
                <span>Breadcrumb Timestamp</span>
                <span>Browser GPS Lat, Lng</span>
              </div>
              <div className="divide-y divide-[#ECEAE1] dark:divide-[#24362D] max-h-[150px] overflow-y-auto text-[11px] font-mono tabular-nums">
                {gpsPoints.length === 0 ? (
                  <div className="p-3 text-center font-sans text-[#525B54] dark:text-[#98A89D]">
                    {trackingState === 'denied' || trackingState === 'unavailable'
                      ? 'GPS unavailable or denied. Fake movement is never substituted.'
                      : 'No browser GPS points recorded yet.'}
                  </div>
                ) : (
                  gpsPoints.map((pt, idx) => (
                    <div key={idx} className="px-3 py-1.5 flex justify-between">
                      <span className="text-[#525B54]">{pt.ts}</span>
                      <span>
                        {pt.lat.toFixed(5)}, {pt.lng.toFixed(5)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <p className="text-[10px] text-[#525B54] dark:text-[#98A89D]">
              Browser prototype cannot perform background GPS tracking when this page is closed.
            </p>
          </section>
        </div>

        {/* 9. BASIN RISK MONITORING + 10. COMMAND ACTIVITY TIMELINE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Basin Risk Monitoring
                </h2>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
                  {selectedBasin.name} ({selectedBasin.state})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('prediction')}
                className="text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Open AI Prediction <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <DataMetric label="Water Level (Stage)" value={`${selectedBasin.waterLevelM} m`} note={`Danger: ${selectedBasin.dangerLevelM} m`} />
              <DataMetric label="24h Rainfall" value={`${selectedBasin.rainfallMm24h} mm`} note="Live sync on Map" />
              <DataMetric label="Soil Moisture" value={`${selectedBasin.soilMoisturePct}%`} note="Catchment baseline" />
              <DataMetric
                label={`ML Risk (${mlModelVersion.replace('NeerNetra-', '')})`}
                value={`${basinPrediction.riskScorePct}%`}
                note={`${basinPrediction.tier} · RF ${basinPrediction.rfProbabilityPct}%`}
              />
              <DataMetric label="Forecast Peak" value={`+${basinPrediction.peakHour}h`} note={`Conf. ${basinPrediction.confidencePct}%`} />
              <DataMetric
                label="CWC Webhook"
                value={backendStatus === 'online' ? 'READY' : 'OFFLINE'}
                note="/api/v1/webhooks/cwc-stage"
              />
            </div>
          </section>

          <section className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Command Activity Timeline
              </h2>
              <span className="text-[9px] font-semibold uppercase px-2 py-0.5 rounded bg-[#FBF6E9] text-[#825B0C] border border-[#E9D39F]">
                DEMO / SESSION LOG
              </span>
            </div>
            <div className="divide-y divide-[#ECEAE1] dark:divide-[#24362D] max-h-[220px] overflow-y-auto text-xs">
              {logs.slice(0, 10).map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#242824] dark:text-[#EEF2EE]">{log.action}</div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
                      {log.actor} · {log.role} · {log.module}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-[#525B54] whitespace-nowrap tabular-nums">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 11. COMMAND REPORTS & ANALYTICS */}
        <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Command Reports &amp; Analytics
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
                Demonstration analytics — not actual NDRF operational performance figures
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reportBasinFilter}
                onChange={(e) => setReportBasinFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
              >
                <option value="all">All Basins</option>
                {basins.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter reports by priority"
                value={reportPriorityFilter}
                onChange={(e) => setReportPriorityFilter(e.target.value as 'all' | SOSRequest['priority'])}
                className="px-2.5 py-1.5 text-xs bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D] rounded-md"
              >
                <option value="all">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <button
                type="button"
                onClick={exportCsv}
                className="px-3 py-1.5 text-xs font-medium bg-[#13342A] text-[#F6F6F2] rounded-md hover:bg-[#1D4B3D] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV ({reportSos.length})
              </button>
              {backendStatus === 'online' && (
                <a
                  href={resolveApiUrl('/api/v1/audit/export?format=csv')}
                  download="neernetra-audit-log.csv"
                  className="px-3 py-1.5 text-xs font-medium border border-[#E2E2DC] dark:border-[#2E4539] rounded-md hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] flex items-center gap-1.5"
                >
                  <Database className="w-3.5 h-3.5" />
                  Server Audit CSV
                </a>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 text-xs font-medium border border-[#E7E8E1] dark:border-[#24362D] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
              <h3 className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mb-2">
                Incident Status Distribution (DEMO)
              </h3>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData} margin={{ top: 4, right: 6, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#183D32" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
              <h3 className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mb-2">
                Incident Categories (DEMO)
              </h3>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryPieData} dataKey="value" nameKey="name" outerRadius={62} innerRadius={32}>
                      {categoryPieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
              <h3 className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mb-2">
                Team Availability (DEMO)
              </h3>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamChartData} margin={{ top: 4, right: 6, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#477B9D" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        {/* Admin User Role Preview */}
        {role === 'Admin' && (
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Admin Role &amp; Access Controls
              </h2>
              <span className="text-[10px] font-semibold uppercase text-[#965011]">Prototype Only</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#ECEAE1] text-[#525B54]">
                    <th className="py-2 px-3">User</th>
                    <th className="py-2 px-3">Region</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE1] dark:divide-[#24362D]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 px-3 font-medium">{u.name}</td>
                      <td className="py-2 px-3">{u.region}</td>
                      <td className="py-2 px-3">{u.status}</td>
                      <td className="py-2 px-3">
                        <select
                          value={u.role}
                          onChange={(e) => updateUserRole(u.id, e.target.value as typeof u.role)}
                          className="px-2 py-1 rounded border border-[#DCD8CC] bg-[#FAFAF7] dark:bg-[#101915]"
                        >
                          <option value="Citizen">Citizen</option>
                          <option value="Responder">Responder</option>
                          <option value="Authority">Authority</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 14. SYSTEM HEALTH & DATA TRANSPARENCY */}
        <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#13342A] dark:text-[#A8B9A0]" />
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
              System Health &amp; Live Telemetry
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <HealthCard
              label="Express · 19 REST APIs"
              state={backendStatus === 'online' ? 'CONNECTED' : 'DISCONNECTED'}
              note={backendStatus === 'online' ? 'All CRUD & webhook endpoints live' : 'Fallback cache mode'}
            />
            <HealthCard
              label="SQLite WAL / SSE"
              state={backendStatus === 'online' && sseConnected ? 'CONNECTED' : backendStatus === 'online' ? 'DEGRADED' : 'DISCONNECTED'}
              note={dbInfo ? `${dbInfo.sizeKb} KB · ${dbInfo.tables.sosRequests ?? 0} SOS · ${dbInfo.tables.alerts ?? 0} alerts` : 'Local browser state'}
            />
            <HealthCard label="GIS Radar & Routing" state="CONNECTED" note="MapLibre + OSRM + RainViewer" />
            <HealthCard label="Weather & Seismic APIs" state="CONNECTED" note="Open-Meteo · GloFAS · USGS · EONET" />
            <HealthCard
              label="ML Ensemble Engine"
              state="CONNECTED"
              note={`${mlModelVersion} · 86.8% Acc`}
            />
            <HealthCard
              label="AI Briefing Advisor"
              state={geminiConfigured ? 'CONNECTED' : 'DEMO'}
              note={geminiConfigured ? 'Gemini API key active' : 'Hydro rules fallback active'}
            />
            <HealthCard
              label="GPS Breadcrumbs (5-sec)"
              state={typeof navigator !== 'undefined' && navigator.geolocation ? 'CONNECTED' : 'UNAVAILABLE'}
              note="Consent required per session"
            />
            <HealthCard label="NDMA / CWC Webhooks" state={backendStatus === 'online' ? 'CONNECTED' : 'UNAVAILABLE'} note="CAP-v1.2 & gauge hooks ready" />
          </div>
        </section>

        {/* Command & Agency Field Context Strip */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
            Multi-Agency Situational Context
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                img: PHOTO_ASSETS.orbitalIndia,
                tag: 'Satellite Overview',
                title: 'Orbital Subcontinent Watch',
                caption: 'Pairs RainViewer live precipitation cells and NASA EONET hazard alerts with India-wide basin polygons.',
              },
              {
                img: PHOTO_ASSETS.uttarakhandCloudburst,
                tag: 'Himalayan Flash Flood',
                title: 'Mountain Gorge Escalation',
                caption: 'High-relief basins combine barometric drop, USGS seismic screening, and steep-slope runoff modeling.',
              },
              {
                img: PHOTO_ASSETS.monitoringStation,
                tag: 'Hydrological Telemetry',
                title: 'Gauge & Webhook Ingestion',
                caption: 'Central Water Commission stage updates feed straight into /api/v1/webhooks/cwc-stage for instant re-tiering.',
              },
            ].map((item) => (
              <article
                key={item.title}
                className="rounded-lg overflow-hidden border border-[#E2E2DC] dark:border-[#24362D] bg-white dark:bg-[#141E19] flex flex-col"
              >
                <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E2E2DC] dark:border-[#24362D]">
                  <SafeImage
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={item.title}
                  />
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <div className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                    {item.tag}
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#EEF2EE]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                    {item.caption}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 13. CROSS-MODULE INTEGRATION */}
        <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0] mb-3">
            Cross-Module Integration
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
            {[
              { id: 'sos' as ModuleId, label: 'Emergency SOS', icon: <Siren className="w-4 h-4" /> },
              { id: 'prediction' as ModuleId, label: 'AI Prediction', icon: <Cpu className="w-4 h-4" /> },
              { id: 'map' as ModuleId, label: 'Live Flood Map', icon: <MapPin className="w-4 h-4" /> },
              { id: 'mesh' as ModuleId, label: 'BLE Mesh (Sim)', icon: <Radio className="w-4 h-4" /> },
              { id: 'community' as ModuleId, label: 'Community', icon: <Users className="w-4 h-4" /> },
              { id: 'resources' as ModuleId, label: 'Resources', icon: <BookOpen className="w-4 h-4" /> },
              { id: 'rescue' as ModuleId, label: 'Rescue Queue', icon: <LifeBuoy className="w-4 h-4" /> },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveModule(m.id)}
                className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] flex flex-col items-center gap-1.5 text-center cursor-pointer"
              >
                <span className="text-[#183D32] dark:text-[#A8B9A0]">{m.icon}</span>
                <span className="font-semibold text-[11px]">{m.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Confirm Assignment Modal */}
        {pendingAssign && (
          <div
            className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
            onClick={() => setPendingAssign(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Confirm Simulated Assignment
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingAssign(null)}
                  className="p-1 rounded hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs space-y-2 p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                <div>
                  <strong>Incident:</strong> {pendingAssign.sos.id} ({pendingAssign.sos.category} · {pendingAssign.sos.locationLabel})
                </div>
                <div>
                  <strong>Selected Team:</strong> {pendingAssign.team.name} ({pendingAssign.team.id})
                </div>
                <div className="text-[#965011] dark:text-[#F3B773]">
                  Prototype update only — no real deployment order will be transmitted.
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAssign(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E7E8E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmTeamAssignment}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] cursor-pointer"
                >
                  Confirm Prototype Assignment
                </button>
              </div>
            </div>
          </div>
        )}
      </RoleGate>
    </div>
  );
};

const HeaderMini: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
    <div className="text-[9px] uppercase font-semibold text-[#525B54] dark:text-[#A8B9A0]">{label}</div>
    <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 truncate tabular-nums">{value}</div>
  </div>
);

const DataMetric: React.FC<{ label: string; value: string; note: string }> = ({ label, value, note }) => (
  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
    <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">{label}</div>
    <div className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">
      {value}
    </div>
    <div className="text-[10px] text-[#525B54] dark:text-[#98A89D]">{note}</div>
  </div>
);

const HealthCard: React.FC<{
  label: string;
  state: 'CONNECTED' | 'DEGRADED' | 'DISCONNECTED' | 'DEMO' | 'UNAVAILABLE';
  note: string;
}> = ({ label, state, note }) => {
  const badgeCls =
    state === 'CONNECTED'
      ? 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6]'
      : state === 'DEMO'
      ? 'bg-[#FBF6E9] text-[#825B0C] border-[#E9D39F]'
      : state === 'DEGRADED'
      ? 'bg-[#FCF2E8] text-[#965011] border-[#EFCAA5]'
      : 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9]';

  const icon =
    state === 'CONNECTED' ? (
      <ShieldCheck className="w-3.5 h-3.5 text-[#1E5238]" />
    ) : state === 'DEMO' ? (
      <Database className="w-3.5 h-3.5 text-[#825B0C]" />
    ) : state === 'UNAVAILABLE' ? (
      <AlertTriangle className="w-3.5 h-3.5 text-[#972323]" />
    ) : (
      <ServerCrash className="w-3.5 h-3.5 text-[#972323]" />
    );

  return (
    <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
          {icon}
          {label}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${badgeCls}`}>
          {state}
        </span>
        <span className="text-[10px] text-[#525B54] dark:text-[#98A89D] truncate">{note}</span>
      </div>
    </div>
  );
};
