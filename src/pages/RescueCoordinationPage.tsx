import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Users,
  Search,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Ambulance,
  Building2,
  Download,
  UserCog,
  FileText,
  ArrowRight,
  AlertTriangle,
  Crosshair,
  X,
  Check,
  ShieldCheck,
  Activity,
  RefreshCw,
  Copy,
  Radio,
  Navigation,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { RoleGate, SafeImage } from '../components/ui/Shared';
import {
  RescueOperationsMap,
  type EvacuationPointRef,
  type MedicalSiteRef,
} from '../components/RescueOperationsMap';
import { INITIAL_SHELTERS, PHOTO_ASSETS } from '../data/neernetraData';
import { apiRequest } from '../data/apiClient';
import { haversineKm } from '../data/geoDataService';
import type {
  DispatchStage,
  RescueTeam,
  RescueTeamCategory,
  SafeShelter,
  SOSRequest,
  TeamOperationalStatus,
  UserRole,
} from '../types';

const DISPATCH_STAGES: DispatchStage[] = [
  'SOS Received',
  'Incident Verified',
  'Priority Assigned',
  'Rescue Team Dispatched',
  'Team En Route',
  'Team Reached Location',
  'Rescue Completed',
  'Incident Closed',
];

const PRIORITY_FILTERS: ('All' | SOSRequest['priority'])[] = [
  'All',
  'Critical',
  'High',
  'Medium',
  'Low',
];

const TEAM_CATEGORIES: RescueTeamCategory[] = [
  'Boat Rescue Squad',
  'Medical Response Team',
  'NDRF/SDRF Team',
  'Local Volunteer Team',
  'Emergency Transport Team',
];

const TEAM_OP_STATUSES: TeamOperationalStatus[] = [
  'Available',
  'Assigned',
  'En Route',
  'On Site',
  'Unavailable',
];

// Clearly labeled demonstration medical & evacuation reference points (not live hospital/NDRF feeds)
const DEMO_MEDICAL_SITES: MedicalSiteRef[] = [
  {
    id: 'MED-01',
    name: 'GMCH Regional Trauma Desk (Ref)',
    district: 'Guwahati, Assam',
    lat: 26.154,
    lng: 91.77,
    type: 'Hospital / Medical Centre',
    ambulancesDemo: 3,
    note: 'Reference location · Demo ambulance count',
  },
  {
    id: 'MED-02',
    name: 'Supaul Sadar Hospital Triage (Ref)',
    district: 'Supaul, Bihar',
    lat: 26.122,
    lng: 86.601,
    type: 'Hospital / Medical Centre',
    ambulancesDemo: 2,
    note: 'Reference location · Demo ambulance count',
  },
  {
    id: 'MED-03',
    name: 'AIIMS Rishikesh Flood Desk (Ref)',
    district: 'Rishikesh, Uttarakhand',
    lat: 30.077,
    lng: 78.286,
    type: 'Medical Response Post',
    ambulancesDemo: 4,
    note: 'Reference location · Demo ambulance count',
  },
  {
    id: 'MED-04',
    name: 'Jalpaiguri District Medical Unit (Ref)',
    district: 'Jalpaiguri, West Bengal',
    lat: 26.524,
    lng: 88.719,
    type: 'Medical Response Post',
    ambulancesDemo: 2,
    note: 'Reference location · Demo ambulance count',
  },
];

const DEMO_EVACUATION_POINTS: EvacuationPointRef[] = [
  { id: 'EV-01', name: 'Pandu Elevated Ferry Approach', district: 'Guwahati, Assam', lat: 26.166, lng: 91.682, elevationM: 68, note: 'Demo staging point' },
  { id: 'EV-02', name: 'Nirmali High Ground Junction', district: 'Supaul, Bihar', lat: 26.149, lng: 86.591, elevationM: 56, note: 'Demo staging point' },
  { id: 'EV-03', name: 'Tapovan Upper Terrace Hub', district: 'Rishikesh, Uttarakhand', lat: 30.125, lng: 78.316, elevationM: 372, note: 'Demo staging point' },
  { id: 'EV-04', name: 'Sevoke Elevated Staging Yard', district: 'Jalpaiguri, West Bengal', lat: 26.889, lng: 88.468, elevationM: 158, note: 'Demo staging point' },
];

const SHELTER_ACCESSIBILITY: Record<string, { accessible: string; opStatus: 'Open' | 'Near Capacity' | 'Standby' }> = {
  'SH-01': { accessible: 'Wheelchair ramp & ground-floor medical desk', opStatus: 'Open' },
  'SH-02': { accessible: 'Step-free ambulance bay & elder support area', opStatus: 'Open' },
  'SH-03': { accessible: 'Accessible entrance · Family partitions available', opStatus: 'Open' },
  'SH-04': { accessible: 'Covered courtyard · Partial ramp access', opStatus: 'Standby' },
  'SH-05': { accessible: 'Full ground-floor access & washroom support', opStatus: 'Open' },
};

function deriveTeamCategory(t: RescueTeam): RescueTeamCategory {
  if (t.category) return t.category;
  const u = `${t.name} ${t.unit}`.toLowerCase();
  if (u.includes('medical')) return 'Medical Response Team';
  if (u.includes('boat') || u.includes('water')) return 'Boat Rescue Squad';
  if (u.includes('ndrf') || u.includes('sdrf')) return 'NDRF/SDRF Team';
  if (u.includes('transport') || u.includes('rapid')) return 'Emergency Transport Team';
  return 'Local Volunteer Team';
}

function deriveTeamOpStatus(t: RescueTeam): TeamOperationalStatus {
  if (t.operationalStatus) return t.operationalStatus;
  if (t.status === 'En Route') return 'En Route';
  if (t.status === 'Deployed') return 'On Site';
  if (t.status === 'Standby') return 'Unavailable';
  return 'Available';
}

function deriveDispatchStage(s: SOSRequest): DispatchStage {
  if (s.dispatchStage) return s.dispatchStage;
  switch (s.status) {
    case 'New Request':
      return 'SOS Received';
    case 'Pending':
      return 'Incident Verified';
    case 'Assigned':
      return 'Rescue Team Dispatched';
    case 'Rescue in Progress':
      return 'Team En Route';
    case 'Rescued':
      return 'Rescue Completed';
    case 'Closed':
      return 'Incident Closed';
  }
}

function deriveDistrictState(s: SOSRequest): string {
  if (s.districtState) return s.districtState;
  const parts = s.locationLabel.split(',');
  return parts.length > 1 ? parts[parts.length - 1].trim() : s.locationLabel;
}

const PRIORITY_STYLE: Record<SOSRequest['priority'], string> = {
  Critical: 'bg-[#FBF2F2] text-[#A62828] border-[#E5BABA] dark:bg-[#3B1919] dark:text-[#FCA5A5] dark:border-[#6B2B2B]',
  High: 'bg-[#F8F1E1] text-[#7D5312] border-[#E0CFA4] dark:bg-[#3B2114] dark:text-[#FDBA74] dark:border-[#6E3B1E]',
  Medium: 'bg-[#EEF4F8] text-[#0B6A88] border-[#C6DCE7] dark:bg-[#122B3B] dark:text-[#7DD3FC] dark:border-[#244D63]',
  Low: 'bg-[#E9F3EC] text-[#175132] border-[#C2DCC9] dark:bg-[#1F352A] dark:text-[#A8D1B5] dark:border-[#2E4F3E]',
};

const TEAM_OP_STYLE: Record<TeamOperationalStatus, string> = {
  Available: 'bg-[#E9F3EC] text-[#175132] dark:bg-[#173624] dark:text-[#86EFAC]',
  Assigned: 'bg-[#EEF4F8] text-[#0B6A88] dark:bg-[#122B3B] dark:text-[#7DD3FC]',
  'En Route': 'bg-[#F8F1E1] text-[#7D5312] dark:bg-[#3B2114] dark:text-[#FDBA74]',
  'On Site': 'bg-[#EFEFE9] text-[#13342A] dark:bg-[#1F3128] dark:text-[#DCE5DD]',
  Unavailable: 'bg-[#EFEFE9] text-[#525B54] dark:bg-[#272D2A] dark:text-[#D1D5DB]',
};

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  allowNote?: boolean;
  defaultNote?: string;
  onConfirm: (note?: string) => void;
}

const DemoTag: React.FC<{ label?: string }> = ({ label = 'DEMO DATA' }) => (
  <span className="inline-flex items-center px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide rounded border bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0] border-[#DCDAD0] dark:border-[#2E483A] whitespace-nowrap">
    {label}
  </span>
);

export const RescueCoordinationPage: React.FC = () => {
  const {
    role,
    setRole,
    setActiveModule,
    sosRequests,
    rescueTeams,
    users,
    logs,
    updateSOSPriority,
    advanceSOSDispatch,
    updateRescueTeamStatus,
    appendGPSBreadcrumb,
    updateUserRole,
    toggleUserStatus,
    backendStatus,
  } = usePlatform();

  const mapSectionRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Live SQLite shelters synced when backend is online
  const [shelters, setShelters] = useState<SafeShelter[]>(INITIAL_SHELTERS);
  const [queueSyncing, setQueueSyncing] = useState(false);
  const [lastSyncInfo, setLastSyncInfo] = useState<string | null>(null);

  // Dispatch queue filters
  const [priorityFilter, setPriorityFilter] = useState<'All' | SOSRequest['priority']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(sosRequests[0]?.id || '');
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; zoom?: number; nonce: number } | null>(null);

  // Team management filter & assignment modal
  const [teamCategoryFilter, setTeamCategoryFilter] = useState<'All' | RescueTeamCategory>('All');
  const [assignModalIncidentId, setAssignModalIncidentId] = useState<string | null>(null);
  const [assignTeamId, setAssignTeamId] = useState<string>('');

  // History filters
  const [historyDistrict, setHistoryDistrict] = useState('All');
  const [historyPriority, setHistoryPriority] = useState('All');
  const [historyStatus, setHistoryStatus] = useState('All');
  const [historyDateFilter, setHistoryDateFilter] = useState('All');

  // Confirmation modal (zero window.confirm / window.alert)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusNote(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStatusNote(null), 4200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Close open modals cleanly on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingConfirm(null);
        setAssignModalIncidentId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Hydrate live shelters from SQLite backend
  useEffect(() => {
    if (backendStatus !== 'online') return;
    let cancelled = false;
    (async () => {
      const res = await apiRequest<{ shelters: SafeShelter[] }>('/api/v1/shelters/elevated', {
        timeoutMs: 6000,
      });
      if (!cancelled && res.ok && res.data?.shelters?.length) {
        setShelters(res.data.shelters);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendStatus]);

  const handleRefreshTriage = async () => {
    setQueueSyncing(true);
    const [qRes, sRes] = await Promise.all([
      apiRequest<{ active_sos: number; total: number; latencyMs: number }>('/api/v1/sos/triage-queue', {
        timeoutMs: 6000,
      }),
      apiRequest<{ shelters: SafeShelter[] }>('/api/v1/shelters/elevated', { timeoutMs: 6000 }),
    ]);
    if (sRes.ok && sRes.data?.shelters?.length) {
      setShelters(sRes.data.shelters);
    }
    if (qRes.ok && qRes.data) {
      const info = `${qRes.data.active_sos} active / ${qRes.data.total} total · ${qRes.latencyMs}ms`;
      setLastSyncInfo(info);
      showToast(`Triage queue synced from SQLite (${info}).`);
    } else {
      showToast('Backend unreachable — displaying local cached queue.');
    }
    setQueueSyncing(false);
  };

  // KPI calculations
  const stats = useMemo(() => {
    const total = sosRequests.length;
    const pending = sosRequests.filter((s) => s.status === 'New Request' || s.status === 'Pending').length;
    const highPriority = sosRequests.filter((s) => s.priority === 'Critical' || s.priority === 'High').length;
    const dispatched = rescueTeams.filter((t) => {
      const op = deriveTeamOpStatus(t);
      return op === 'Assigned' || op === 'En Route' || op === 'On Site';
    }).length;
    const completed = sosRequests.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length;
    const availableTeams = rescueTeams.filter((t) => deriveTeamOpStatus(t) === 'Available').length;
    return { total, pending, highPriority, dispatched, completed, availableTeams };
  }, [sosRequests, rescueTeams]);

  // Filtered SOS dispatch queue
  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sosRequests.filter((s) => {
      const matchPriority = priorityFilter === 'All' || s.priority === priorityFilter;
      const dist = deriveDistrictState(s).toLowerCase();
      const matchSearch =
        !q ||
        s.id.toLowerCase().includes(q) ||
        s.locationLabel.toLowerCase().includes(q) ||
        dist.includes(q) ||
        s.category.toLowerCase().includes(q);
      return matchPriority && matchSearch;
    });
  }, [sosRequests, priorityFilter, searchQuery]);

  const selected = useMemo(
    () => sosRequests.find((s) => s.id === selectedId) || filteredQueue[0] || sosRequests[0] || null,
    [sosRequests, selectedId, filteredQueue]
  );

  // Filtered teams
  const filteredTeams = useMemo(
    () =>
      rescueTeams.filter(
        (t) => teamCategoryFilter === 'All' || deriveTeamCategory(t) === teamCategoryFilter
      ),
    [rescueTeams, teamCategoryFilter]
  );

  // Incident history list with dynamic filters
  const uniqueDistricts = useMemo(
    () => Array.from(new Set(sosRequests.map((s) => deriveDistrictState(s)))),
    [sosRequests]
  );

  const uniqueHours = useMemo(() => {
    const hrs = new Set<string>();
    for (const s of sosRequests) {
      const m = s.submittedAt.match(/\b(\d{2}):\d{2}/);
      if (m) hrs.add(m[1]);
    }
    return Array.from(hrs).sort((a, b) => b.localeCompare(a));
  }, [sosRequests]);

  const filteredHistory = useMemo(
    () =>
      sosRequests.filter((s) => {
        const dist = deriveDistrictState(s);
        const matchDist = historyDistrict === 'All' || dist === historyDistrict;
        const matchPri = historyPriority === 'All' || s.priority === historyPriority;
        const matchSt = historyStatus === 'All' || s.status === historyStatus;
        const matchDate = historyDateFilter === 'All' || s.submittedAt.includes(historyDateFilter);
        return matchDist && matchPri && matchSt && matchDate;
      }),
    [sosRequests, historyDistrict, historyPriority, historyStatus, historyDateFilter]
  );

  // District rollup for Authority dashboard
  const districtRollup = useMemo(() => {
    const map = new Map<string, { total: number; critical: number; people: number }>();
    for (const s of sosRequests) {
      const key = deriveDistrictState(s);
      const curr = map.get(key) || { total: 0, critical: 0, people: 0 };
      curr.total += 1;
      if (s.priority === 'Critical' || s.priority === 'High') curr.critical += 1;
      curr.people += s.victimCount;
      map.set(key, curr);
    }
    return Array.from(map.entries()).map(([district, data]) => ({ district, ...data }));
  }, [sosRequests]);

  // Helper to request confirmation before changing incident status/priority
  const confirmStageChange = (sos: SOSRequest, stage: DispatchStage, note?: string, teamId?: string) => {
    setConfirmNote(note || '');
    setPendingConfirm({
      title: `Update ${sos.id} to "${stage}"?`,
      description: `This updates the dispatch workflow for ${sos.locationLabel} and records a timestamped entry under your ${role} role.`,
      confirmLabel: `Confirm ${stage}`,
      danger: stage === 'Incident Closed',
      allowNote: true,
      defaultNote: note || '',
      onConfirm: (finalNote) => {
        advanceSOSDispatch(sos.id, stage, finalNote?.trim() || note, teamId);
        showToast(`${sos.id} updated to "${stage}" by ${role}.`);
        setPendingConfirm(null);
      },
    });
  };

  const confirmPriorityChange = (sos: SOSRequest, priority: SOSRequest['priority']) => {
    setPendingConfirm({
      title: `Change ${sos.id} Priority to ${priority}?`,
      description: `Current priority is ${sos.priority}. Confirm updating priority to ${priority} (logged with ${role} timestamp).`,
      confirmLabel: `Set ${priority}`,
      onConfirm: () => {
        updateSOSPriority(sos.id, priority);
        showToast(`${sos.id} priority changed to ${priority}.`);
        setPendingConfirm(null);
      },
    });
  };

  const handleConfirmAssignTeam = () => {
    if (!assignModalIncidentId || !assignTeamId) return;
    const sos = sosRequests.find((s) => s.id === assignModalIncidentId);
    const team = rescueTeams.find((t) => t.id === assignTeamId);
    if (!sos || !team) return;
    setAssignModalIncidentId(null);
    confirmStageChange(
      sos,
      'Rescue Team Dispatched',
      `Assigned ${team.name} (${deriveTeamCategory(team)})`,
      team.id
    );
  };

  const handleExportCSV = () => {
    const headers = [
      'Incident ID',
      'Location',
      'District/Region',
      'Priority',
      'Assigned Team',
      'Dispatch Time',
      'Resolution Time',
      'Final Status',
    ];
    const rows = filteredHistory.map((s) => {
      const team = rescueTeams.find((t) => t.id === s.assignedTeamId);
      return [
        s.id,
        `"${s.locationLabel.replace(/"/g, '""')}"`,
        `"${deriveDistrictState(s).replace(/"/g, '""')}"`,
        s.priority,
        `"${(team?.name || 'Unassigned').replace(/"/g, '""')}"`,
        s.dispatchedAt || '—',
        s.resolvedAt || '—',
        s.status,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-rescue-report-demo-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Prototype CSV incident report downloaded.');
  };

  const focusIncidentOnMap = (sos: SOSRequest) => {
    setSelectedId(sos.id);
    setMapFocus({ lat: sos.lat, lng: sos.lng, zoom: 10, nonce: Date.now() });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyGps = async (sos: SOSRequest) => {
    const text = `${sos.lat.toFixed(5)}, ${sos.lng.toFixed(5)}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied coordinates for ${sos.id}: ${text}`);
    } catch {
      showToast(`Coordinates: ${text}`);
    }
  };

  const sortedTeamsForAssign = useMemo(() => {
    const target = sosRequests.find((s) => s.id === assignModalIncidentId);
    return [...rescueTeams]
      .map((t) => ({
        team: t,
        distanceKm:
          target && (target.lat !== 0 || target.lng !== 0)
            ? haversineKm(t.lat, t.lng, target.lat, target.lng)
            : null,
      }))
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return 0;
      });
  }, [rescueTeams, sosRequests, assignModalIncidentId]);

  const activeMedicalRequests = useMemo(
    () => sosRequests.filter((s) => s.category === 'Medical assistance' || Boolean(s.medicalNeeds)),
    [sosRequests]
  );

  const selectedStageIndex = selected ? DISPATCH_STAGES.indexOf(deriveDispatchStage(selected)) : 0;
  const assignedTeamForSelected = selected
    ? rescueTeams.find((t) => t.id === selected.assignedTeamId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* 1. Command Centre Header & Prototype Role Switcher */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 sm:p-6 space-y-4">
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
              <span className="text-[#13342A] dark:text-[#EEF2EE]">Rescue Coordination</span>
              <span className="mx-1 text-[#B8B4A7] dark:text-[#3A4D43]" aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                  backendStatus === 'online'
                    ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                    : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                }`}
              >
                {backendStatus === 'online'
                  ? `SQLite + SSE Live${lastSyncInfo ? ` · ${lastSyncInfo}` : ''}`
                  : 'Local Cache Mode'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
              Rescue Coordination &amp; Dispatch
            </h1>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] max-w-2xl">
              Prioritize incoming SOS distress beacons, assign nearest boat &amp; medical squads, track 5-second victim GPS breadcrumbs, and manage shelter capacity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={queueSyncing}
              onClick={() => void handleRefreshTriage()}
              className="px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] text-xs font-medium text-[#13342A] dark:text-[#EEF2EE] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${queueSyncing ? 'animate-spin' : ''}`} />
              Sync Triage Queue
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('routing')}
              className="px-3.5 py-2 rounded-md bg-[#13342A] hover:bg-[#1D4B3D] text-[#F6F6F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Safe Routing
            </button>
          </div>
        </div>

        {/* Role Switcher Strip */}
        <div className="pt-3 border-t border-[#E2E2DC] dark:border-[#24362D] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#242824] dark:text-[#EEF2EE] mr-1">
              Active Role: <span className="font-semibold text-[#13342A] dark:text-[#A8B9A0]">{role}</span>
            </span>
            {(['Responder', 'Authority', 'Admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  role === r
                    ? 'bg-[#13342A] text-[#F6F6F2] border-[#13342A]'
                    : 'bg-[#F6F6F2] dark:bg-[#1F3128] text-[#242824] dark:text-[#DCE5DD] border-[#E2E2DC] dark:border-[#2E483A] hover:bg-[#EFEFE9]'
                }`}
              >
                {r}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setRole('Citizen')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                role === 'Citizen'
                  ? 'bg-[#A62828] text-white border-[#A62828]'
                  : 'bg-white dark:bg-[#0E1512] text-[#525B54] dark:text-[#A8B9A0] border-[#E2E2DC] dark:border-[#2A3F34] hover:text-[#13342A]'
              }`}
            >
              Preview Citizen Lock
            </button>
          </div>
          <span className="text-[11px] font-medium text-[#7D5312] dark:text-[#FCD34D] flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            Prototype roster &amp; role preview — live NDMA/NDRF credentials attach in production.
          </span>
        </div>
      </header>

      {/* Action Confirmation Toast */}
      {statusNote && (
        <div className="px-4 py-2.5 rounded-lg bg-[#183D32] text-[#FAFAF7] text-xs font-medium flex items-center justify-between shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#A8B9A0]" />
            {statusNote}
          </span>
          <button type="button" onClick={() => setStatusNote(null)} className="cursor-pointer opacity-80 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Role-Based Access Gate (Citizens see access-restricted screen) */}
      <RoleGate allowedRoles={['Responder', 'Authority', 'Admin']} featureName="Rescue Coordination">
        {/* 2. Operational Statistics (6-KPI Hairline Editorial Bar) */}
        <section
          aria-label="Operational statistics"
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg divide-y md:divide-y-0 md:divide-x divide-[#E2E2DC] dark:divide-[#24362D]"
        >
          {[
            { label: 'Total SOS', value: stats.total, sub: 'All logged beacons', accent: 'text-[#13342A] dark:text-[#EEF2EE]' },
            { label: 'Pending Triage', value: stats.pending, sub: 'New or awaiting unit', accent: 'text-[#7D5312] dark:text-[#FCD34D]' },
            { label: 'Critical / High', value: stats.highPriority, sub: 'Priority escalation', accent: 'text-[#A62828] dark:text-[#FCA5A5]' },
            { label: 'Teams Active', value: stats.dispatched, sub: 'Assigned or en route', accent: 'text-[#0B6A88] dark:text-[#7DD3FC]' },
            { label: 'Rescued / Closed', value: stats.completed, sub: 'Completed evacuations', accent: 'text-[#175132] dark:text-[#86EFAC]' },
            { label: 'Squads Ready', value: stats.availableTeams, sub: `of ${rescueTeams.length} squads`, accent: 'text-[#13342A] dark:text-[#EEF2EE]' },
          ].map((k) => (
            <div key={k.label} className="px-4 py-3.5 space-y-0.5">
              <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">{k.label}</div>
              <div className={`font-mono text-2xl font-semibold tabular-nums ${k.accent}`}>{k.value}</div>
              <div className="text-[10.5px] text-[#6B746D] dark:text-[#8EA292]">{k.sub}</div>
            </div>
          ))}
        </section>

        {/* Role-Specific Context Strip */}
        {role === 'Responder' && (
          <section className="bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DCDAD0] dark:border-[#2C4237] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8B9A0]">
                Responder Field View
              </div>
              <p className="text-xs text-[#242824] dark:text-[#DCE5DD]">
                Focus on assigned dispatches, accept incoming requests, update rescue progress, review GPS navigation coordinates, and report rescue completion.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              {selected && selected.status !== 'Rescued' && selected.status !== 'Closed' && (
                <>
                  <button
                    type="button"
                    onClick={() => confirmStageChange(selected, 'Team En Route', 'Responder accepted dispatch')}
                    className="px-3 py-1.5 rounded-lg bg-[#183D32] text-white text-xs font-semibold cursor-pointer hover:bg-[#244B3B]"
                  >
                    Accept &amp; En Route
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmStageChange(selected, 'Rescue Completed', 'Rescue completion reported by field unit')}
                    className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold cursor-pointer hover:bg-[#166534]"
                  >
                    Report Rescue Completed
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {role === 'Authority' && (
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8B9A0]">
                Authority District Operations Overview
              </div>
              <DemoTag label="PROTOTYPE SUMMARY" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
              {districtRollup.map((d) => (
                <div key={d.district} className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                  <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">{d.district}</div>
                  <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5 tabular-nums">
                    {d.total} SOS · <span className="text-[#A62828] dark:text-[#FCA5A5] font-medium">{d.critical} Crit/High</span> · {d.people} ppl
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Live Emergency MapLibre GIS Map */}
        <section ref={mapSectionRef} aria-label="Live emergency GIS map" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
              Live Emergency Operations Map
            </h2>
            <span className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Shows active dispatch lines &amp; 5-sec GPS breadcrumb trail for the selected SOS
            </span>
          </div>
          <RescueOperationsMap
            sosRequests={sosRequests.filter((s) => s.lat !== 0 || s.lng !== 0)}
            rescueTeams={rescueTeams}
            shelters={shelters}
            medicalSites={DEMO_MEDICAL_SITES}
            evacuationPoints={DEMO_EVACUATION_POINTS}
            selectedIncidentId={selected?.id}
            focusCoords={mapFocus}
            onSelectIncident={(id) => {
              setSelectedId(id);
              const found = sosRequests.find((s) => s.id === id);
              if (found && (found.lat !== 0 || found.lng !== 0)) {
                setMapFocus({ lat: found.lat, lng: found.lng, zoom: 9.8, nonce: Date.now() });
              }
            }}
          />
        </section>

        {/* 4. Incoming SOS Dispatch Queue + Incident Details & 8-Stage Timeline */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Dispatch Queue */}
          <div className="xl:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#E7E8E1] dark:border-[#24362D] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Incoming SOS Requests
                  </h2>
                  <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                    {filteredQueue.length} of {sosRequests.length} prototype records shown
                  </p>
                </div>
                <DemoTag />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0EDE5] dark:bg-[#1F3128] rounded-lg">
                  {PRIORITY_FILTERS.map((pf) => (
                    <button
                      key={pf}
                      type="button"
                      onClick={() => setPriorityFilter(pf)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        priorityFilter === pf
                          ? 'bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                          : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32]'
                      }`}
                    >
                      {pf}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 sm:max-w-[240px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B746D]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ID, location, district…"
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE]"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-2.5 px-3.5 font-semibold">Incident ID</th>
                    <th className="py-2.5 px-3 font-semibold">Victim / Category</th>
                    <th className="py-2.5 px-3 font-semibold">Location &amp; GPS</th>
                    <th className="py-2.5 px-2.5 font-semibold text-center">People</th>
                    <th className="py-2.5 px-3 font-semibold">Received</th>
                    <th className="py-2.5 px-3 font-semibold">Priority</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2] dark:divide-[#24362D]">
                  {filteredQueue.map((s) => {
                    const isActive = selected?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedId(s.id)}
                        className={`cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#F0EDE5]/85 dark:bg-[#1F352A]'
                            : 'hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23]'
                        }`}
                      >
                        <td className="py-3 px-3.5 font-mono font-bold text-[#183D32] dark:text-[#A8D1B5] whitespace-nowrap">
                          {s.id}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">{s.citizenName}</div>
                          <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{s.category}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-[#242824] dark:text-[#EEF2EE]">{s.locationLabel}</div>
                          <div className="text-[10.5px] font-mono text-[#6B746D]">
                            {deriveDistrictState(s)} · {s.lat.toFixed(3)}, {s.lng.toFixed(3)}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 text-center font-mono font-semibold tabular-nums">
                          {s.victimCount}
                        </td>
                        <td className="py-3 px-3 text-[11px] whitespace-nowrap text-[#525B54] dark:text-[#A8B9A0]">
                          {s.submittedAt}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${PRIORITY_STYLE[s.priority]}`}>
                            {s.priority}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-medium text-[#183D32] dark:text-[#DCE5DD]">
                          {s.status}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredQueue.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#525B54] dark:text-[#A8B9A0]">
                        No SOS requests match this priority filter or search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Incident Details & 8-Stage Dispatch Workflow */}
          <div className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-5 shadow-xs">
            {selected ? (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-[#E7E8E1] dark:border-[#24362D] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#183D32] dark:text-[#A8D1B5]">
                        {selected.id}
                      </span>
                      <span className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${PRIORITY_STYLE[selected.priority]}`}>
                        {selected.priority}
                      </span>
                      <DemoTag />
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                      {selected.citizenName}
                    </h2>
                    <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {selected.locationLabel} · {selected.channel}
                      {selected.hopsUsed ? ` (${selected.hopsUsed} hops)` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyGps(selected)}
                      title="Copy GPS coordinates"
                      className="px-2 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-xs text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => focusIncidentOnMap(selected)}
                      className="px-2.5 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-medium text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      Locate
                    </button>
                  </div>
                </div>

                {/* Core Details Grid */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                    <div className="text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Stranded People
                    </div>
                    <div className="font-semibold text-[#242824] dark:text-[#EEF2EE] mt-0.5">
                      {selected.victimCount} persons
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                    <div className="text-[#525B54] dark:text-[#A8B9A0]">Assigned Team</div>
                    <div className="font-semibold text-[#183D32] dark:text-[#A8D1B5] mt-0.5 truncate">
                      {assignedTeamForSelected ? assignedTeamForSelected.name : 'Unassigned'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="text-[#242824] dark:text-[#DCE5DD] leading-relaxed">{selected.message}</p>
                  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#525B54] dark:text-[#A8B9A0]">Medical Needs</span>
                      <span className="font-medium text-right">
                        {selected.medicalNeeds || (selected.category === 'Medical assistance' ? selected.victimStatus : 'Standard assessment')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#525B54] dark:text-[#A8B9A0]">Reported Conditions</span>
                      <span className="font-medium text-right">{selected.floodConditions || selected.victimStatus}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#525B54] dark:text-[#A8B9A0]">GPS Coordinates</span>
                      <span className="font-mono text-[11px]">{selected.lat.toFixed(4)}°N, {selected.lng.toFixed(4)}°E</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1 border-t border-[#E7E8E1] dark:border-[#24362D]">
                      <span className="text-[#525B54] dark:text-[#A8B9A0]">Authorized Contact</span>
                      <span className="font-mono text-[11px]">
                        {selected.phone} / {selected.emergencyContact}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons (All require confirmation modal) */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => confirmStageChange(selected, 'Incident Verified', 'Incident accepted and verified')}
                      className="px-3 py-2 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] hover:bg-[#E5E1D6] border border-[#DCDAD0] dark:border-[#2E483A] text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] cursor-pointer"
                    >
                      Accept Incident
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignModalIncidentId(selected.id);
                        setAssignTeamId(selected.assignedTeamId || '');
                      }}
                      className="px-3 py-2 rounded-lg bg-[#183D32] hover:bg-[#244B3B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Assign Rescue Team
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Update priority"
                      value={selected.priority}
                      onChange={(e) => confirmPriorityChange(selected, e.target.value as SOSRequest['priority'])}
                      className="flex-1 px-2.5 py-2 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-medium"
                    >
                      <option value="Critical">Priority: Critical</option>
                      <option value="High">Priority: High</option>
                      <option value="Medium">Priority: Medium</option>
                      <option value="Low">Priority: Low</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        appendGPSBreadcrumb(selected.id);
                        showToast(`Logged live GPS breadcrumb ping for ${selected.id} (${(selected.gpsBreadcrumbs?.length || 0) + 1} pts).`);
                      }}
                      title="Append 5-sec GPS breadcrumb ping via SQLite API"
                      className="px-3 py-2 rounded-md border border-[#0B6A88]/30 bg-[#EEF4F8] dark:bg-[#122B3B] text-[#0B6A88] dark:text-[#7DD3FC] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      Ping GPS ({selected.gpsBreadcrumbs?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => confirmStageChange(selected, 'Rescue Completed', 'Marked as resolved')}
                      className="px-3 py-2 rounded-md bg-[#175132] hover:bg-[#123E26] text-white text-xs font-medium cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>

                {/* 8-Stage Dispatch Workflow Progress Timeline */}
                <div className="pt-4 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8B9A0]">
                      Dispatch Workflow Lifecycle
                    </h3>
                    <span className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0]">
                      Click any stage to update
                    </span>
                  </div>

                  <ol className="space-y-1.5">
                    {DISPATCH_STAGES.map((stage, idx) => {
                      const done = idx < selectedStageIndex;
                      const current = idx === selectedStageIndex;
                      const logEntry = (selected.dispatchTimeline || []).find((e) => e.stage === stage);
                      return (
                        <li key={stage} className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => confirmStageChange(selected, stage)}
                            className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                              current
                                ? 'bg-[#183D32] border-[#183D32] text-white'
                                : done
                                ? 'bg-[#15803D] border-[#15803D] text-white'
                                : 'bg-white dark:bg-[#101915] border-[#DCDAD0] dark:border-[#2E483A] text-transparent hover:border-[#183D32]'
                            }`}
                            title={`Set stage: ${stage}`}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <div className="flex-1 min-w-0 text-xs flex items-center justify-between gap-2 pb-1">
                            <span
                              className={
                                current
                                  ? 'font-bold text-[#183D32] dark:text-[#EEF2EE]'
                                  : done
                                  ? 'font-medium text-[#244B3B] dark:text-[#A8D1B5]'
                                  : 'text-[#6B746D]'
                              }
                            >
                              {stage}
                            </span>
                            <span className="text-[10px] font-mono text-[#6B746D] shrink-0">
                              {logEntry ? `${logEntry.timestamp} · ${logEntry.actor}` : current ? 'Current' : '—'}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-[#525B54]">Select an incident to view details.</div>
            )}
          </div>
        </section>

        {/* 5. Rescue Team Management Section */}
        <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
          <div className="p-5 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Rescue Team Management
                </h2>
                <DemoTag />
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                Prototype roster only — no verified live NDRF/SDRF dispatch connection is implied or active.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...TEAM_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTeamCategoryFilter(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    teamCategoryFilter === cat
                      ? 'bg-[#183D32] text-white border-[#183D32]'
                      : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                  <th className="py-2.5 px-4 font-semibold">Team ID</th>
                  <th className="py-2.5 px-3 font-semibold">Team Name &amp; Category</th>
                  <th className="py-2.5 px-3 font-semibold">Members / Boats</th>
                  <th className="py-2.5 px-3 font-semibold">Location</th>
                  <th className="py-2.5 px-3 font-semibold">Current Assignment</th>
                  <th className="py-2.5 px-3 font-semibold">Operational Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] dark:divide-[#24362D]">
                {filteredTeams.map((t) => {
                  const cat = deriveTeamCategory(t);
                  const op = deriveTeamOpStatus(t);
                  return (
                    <tr key={t.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23]">
                      <td className="py-3 px-4 font-mono font-semibold text-[#183D32] dark:text-[#A8D1B5] whitespace-nowrap">
                        {t.id}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">{t.name}</div>
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{cat}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                        {t.personnel} staff · {t.boats} boats
                      </td>
                      <td className="py-3 px-3 text-[#242824] dark:text-[#DCE5DD]">{t.baseLocation}</td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        {t.activeIncidentId || 'Standby / None'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {role === 'Admin' ? (
                          <select
                            aria-label={`Operational status for ${t.name}`}
                            value={op}
                            onChange={(e) => {
                              updateRescueTeamStatus(t.id, e.target.value as TeamOperationalStatus);
                              showToast(`${t.name} status set to ${e.target.value}.`);
                            }}
                            className="px-2 py-1 rounded border border-[#DCDAD0] dark:border-[#2A3F34] bg-white dark:bg-[#101915] text-[11px] font-medium"
                          >
                            {TEAM_OP_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded font-semibold text-[10.5px] ${TEAM_OP_STYLE[op]}`}>
                            {op}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setAssignTeamId(t.id);
                            setAssignModalIncidentId(selected?.id || sosRequests[0]?.id || null);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#183D32] hover:bg-[#244B3B] text-white text-[11px] font-medium cursor-pointer"
                        >
                          Assign Team
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredTeams.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#525B54]">
                      No teams listed in the "{teamCategoryFilter}" category yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. Medical Assistance & Emergency Shelters (Two Side-by-Side Panels) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Medical Assistance */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E7E8E1] dark:border-[#24362D] pb-3">
              <div className="flex items-center gap-2">
                <Ambulance className="w-4 h-4 text-[#1D4ED8]" />
                <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Medical Assistance
                </h2>
              </div>
              <DemoTag label="DEMO / REF" />
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="font-mono text-lg font-bold text-[#1D4ED8]">{DEMO_MEDICAL_SITES.length}</div>
                <div className="text-[10.5px] text-[#525B54]">Hospitals / Posts</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="font-mono text-lg font-bold text-[#183D32] dark:text-[#EEF2EE]">
                  {DEMO_MEDICAL_SITES.reduce((sum, m) => sum + m.ambulancesDemo, 0)}
                </div>
                <div className="text-[10.5px] text-[#525B54]">Demo Ambulances</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="font-mono text-lg font-bold text-[#A62828] dark:text-[#FCA5A5]">{activeMedicalRequests.length}</div>
                <div className="text-[10.5px] text-[#525B54]">Medical SOS</div>
              </div>
            </div>

            <div className="space-y-2">
              {DEMO_MEDICAL_SITES.map((m) => (
                <div key={m.id} className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{m.name}</div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{m.type} · {m.district}</div>
                  </div>
                  <span className="text-[10.5px] font-mono text-[#1D4ED8] font-semibold shrink-0">
                    {m.ambulancesDemo} amb. (demo)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Emergency Shelters */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E7E8E1] dark:border-[#24362D] pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#7C3AED]" />
                <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Emergency Shelters
                </h2>
              </div>
              <DemoTag label="PROTOTYPE LISTING" />
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {shelters.map((sh) => {
                const avail = Math.max(0, sh.capacity - sh.occupied);
                const meta = SHELTER_ACCESSIBILITY[sh.id] || {
                  accessible: 'Standard community access',
                  opStatus: 'Open' as const,
                };
                return (
                  <div key={sh.id} className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{sh.name}</div>
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{sh.district}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#EDE9FE] dark:bg-[#2E1E4A] text-[#5B21B6] dark:text-[#DDD6FE] text-[10px] font-semibold shrink-0">
                        {meta.opStatus}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-[#525B54] dark:text-[#A8B9A0]">Capacity: <strong className="text-[#242824] dark:text-[#EEF2EE]">{sh.capacity}</strong> · Available: <strong className="text-[#15803D]">{avail}</strong></span>
                      <span className="text-[10px] text-[#6B746D]">{sh.verification}</span>
                    </div>
                    <div className="text-[10.5px] text-[#525B54] dark:text-[#8EA292]">
                      Accessibility: {meta.accessible}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Incident History & Reports Table */}
        <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
          <div className="p-5 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Incident History &amp; Reports
                </h2>
                <DemoTag />
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                Filter past and active prototype records by time window, district, priority, or status.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by time"
                value={historyDateFilter}
                onChange={(e) => setHistoryDateFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34]"
              >
                <option value="All">All Hours</option>
                {uniqueHours.map((hr) => (
                  <option key={hr} value={`${hr}:`}>
                    {hr}:00 – {hr}:59 IST
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by district"
                value={historyDistrict}
                onChange={(e) => setHistoryDistrict(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
              >
                <option value="All">All Districts</option>
                {uniqueDistricts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                aria-label="Filter history by priority"
                value={historyPriority}
                onChange={(e) => setHistoryPriority(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
              >
                <option value="All">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <select
                aria-label="Filter history by status"
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
              >
                <option value="All">All Statuses</option>
                <option value="New Request">New Request</option>
                <option value="Pending">Pending</option>
                <option value="Assigned">Assigned</option>
                <option value="Rescue in Progress">Rescue in Progress</option>
                <option value="Rescued">Rescued</option>
                <option value="Closed">Closed</option>
              </select>
              <button
                type="button"
                onClick={handleExportCSV}
                className="px-3 py-1.5 rounded-md bg-[#13342A] hover:bg-[#1D4B3D] text-[#F6F6F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                  <th className="py-2.5 px-4 font-semibold">Incident ID</th>
                  <th className="py-2.5 px-3 font-semibold">Location</th>
                  <th className="py-2.5 px-3 font-semibold">Priority</th>
                  <th className="py-2.5 px-3 font-semibold">Assigned Team</th>
                  <th className="py-2.5 px-3 font-semibold">Dispatch Time</th>
                  <th className="py-2.5 px-3 font-semibold">Resolution Time</th>
                  <th className="py-2.5 px-4 font-semibold">Final Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] dark:divide-[#24362D]">
                {filteredHistory.map((s) => {
                  const team = rescueTeams.find((t) => t.id === s.assignedTeamId);
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23]">
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#183D32] dark:text-[#A8D1B5]">{s.id}</td>
                      <td className="py-2.5 px-3">{s.locationLabel}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${PRIORITY_STYLE[s.priority]}`}>
                          {s.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">{team?.name || 'Unassigned'}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{s.dispatchedAt || s.submittedAt}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{s.resolvedAt || '—'}</td>
                      <td className="py-2.5 px-4 font-medium">{s.status}</td>
                    </tr>
                  );
                })}
                {filteredHistory.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#525B54]">
                      No incidents match the selected history filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 8. Admin-Specific Governance, Permissions & Audit Logs */}
        {role === 'Admin' && (
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                  <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Admin: User Roles &amp; Permissions
                  </h2>
                </div>
                <DemoTag />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                      <th className="py-2.5 px-4 font-semibold">User</th>
                      <th className="py-2.5 px-3 font-semibold">Region</th>
                      <th className="py-2.5 px-3 font-semibold">Role</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE2] dark:divide-[#24362D]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">{u.name}</div>
                          <div className="text-[10.5px] text-[#6B746D]">{u.email}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[#525B54] dark:text-[#A8B9A0]">{u.region}</td>
                        <td className="py-2.5 px-3">
                          <select
                            value={u.role}
                            onChange={(e) => {
                              updateUserRole(u.id, e.target.value as UserRole);
                              showToast(`Updated ${u.name} role to ${e.target.value}.`);
                            }}
                            className="px-2 py-1 rounded border border-[#DCDAD0] dark:border-[#2A3F34] bg-[#FAFAF7] dark:bg-[#101915] text-[11px]"
                          >
                            <option value="Citizen">Citizen</option>
                            <option value="Responder">Responder</option>
                            <option value="Authority">Authority</option>
                            <option value="Admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u.id)}
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                              u.status === 'Active'
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : 'bg-[#FEE2E2] text-[#991B1B]'
                            }`}
                          >
                            {u.status}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[11px] flex flex-wrap gap-4 text-[#525B54] dark:text-[#A8B9A0]">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#183D32]" /> Responder: Accept &amp; Update Field Progress</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#183D32]" /> Authority: Prioritize, Assign &amp; Export</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#183D32]" /> Admin: Roles, Teams &amp; Audit Logs</span>
              </div>
            </div>

            <div className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs flex flex-col">
              <div className="px-5 py-4 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                  <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Audit Logs
                  </h2>
                </div>
                <span className="text-[10.5px] font-mono text-[#6B746D]">{logs.length} entries</span>
              </div>
              <div className="divide-y divide-[#EFECE2] dark:divide-[#24362D] max-h-[340px] overflow-y-auto">
                {logs.slice(0, 14).map((l) => (
                  <div key={l.id} className="px-4 py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{l.module}</span>
                      <span className="text-[10px] font-mono text-[#6B746D] flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {l.timestamp}
                      </span>
                    </div>
                    <div className="text-[#242824] dark:text-[#DCE5DD]">{l.action}</div>
                    <div className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0]">
                      {l.actor} ({l.role})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        {/* Documentary Field Operations Context Strip */}
        <section className="space-y-4 pt-2 border-t border-[#E2E2DC] dark:border-[#24362D]">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
              Field Operations Reference
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Standard flood extraction, triage command desk, and blackout-condition coordination protocols.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                img: PHOTO_ASSETS.rescueBoat,
                tag: 'Boat Extraction',
                title: 'Surface Water Squad Dispatch',
                caption: 'Assign nearest motorboat squad using straight-line distance from staging ramp to active SOS beacon.',
              },
              {
                img: PHOTO_ASSETS.ndrfCommand,
                tag: 'Command Desk',
                title: 'Multi-Agency Triage Queue',
                caption: 'Centralized 8-stage dispatch workflow prevents duplicate assignments and automatically frees reassigned units.',
              },
              {
                img: PHOTO_ASSETS.floodBlackout,
                tag: 'Zero-Signal Ops',
                title: 'Blackout & Night Operations',
                caption: '5-second GPS breadcrumb trails preserve last-known drift trajectories even after cellular towers go offline.',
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
      </RoleGate>

      {/* Team Assignment Selection Modal (sorted nearest-first via Haversine) */}
      {assignModalIncidentId && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setAssignModalIncidentId(null)}
        >
          <div
            className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
                  Assign Rescue Team
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                  Incident {assignModalIncidentId} · Sorted nearest squad first
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalIncidentId(null)}
                aria-label="Close team assignment modal"
                className="text-[#6B746D] hover:text-[#13342A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[260px] overflow-y-auto">
              {sortedTeamsForAssign.map(({ team: t, distanceKm }) => {
                const op = deriveTeamOpStatus(t);
                const selectedRow = assignTeamId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAssignTeamId(t.id)}
                    className={`w-full text-left p-3 rounded-md border text-xs transition-colors cursor-pointer ${
                      selectedRow
                        ? 'bg-[#13342A] text-white border-[#13342A]'
                        : 'bg-[#F6F6F2] dark:bg-[#0E1512] border-[#E2E2DC] dark:border-[#24362D] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{t.name}</span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-sm ${selectedRow ? 'bg-white/20 text-white' : TEAM_OP_STYLE[op]}`}>
                        {op}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-0.5 flex items-center justify-between gap-2 ${selectedRow ? 'text-white/80' : 'text-[#525B54] dark:text-[#A8B9A0]'}`}>
                      <span className="truncate">{deriveTeamCategory(t)} · {t.baseLocation}</span>
                      {distanceKm !== null && (
                        <span className="font-mono tabular-nums shrink-0 font-semibold">
                          {distanceKm.toFixed(1)} km
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E2DC] dark:border-[#24362D]">
              <button
                type="button"
                onClick={() => setAssignModalIncidentId(null)}
                className="px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!assignTeamId}
                onClick={handleConfirmAssignTeam}
                className="px-4 py-2 rounded-md bg-[#13342A] disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Action Confirmation Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${pendingConfirm.danger ? 'bg-[#FBF2F2] text-[#A62828]' : 'bg-[#EFEFE9] text-[#13342A]'}`}>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1 flex-1">
                <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#EEF2EE]">
                  {pendingConfirm.title}
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                  {pendingConfirm.description}
                </p>
              </div>
            </div>
            {pendingConfirm.allowNote && (
              <label className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] space-y-1">
                <span>Operator Dispatch Note (optional)</span>
                <textarea
                  rows={2}
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="e.g. 2 motorboats launched with medical kit and life jackets"
                  className="w-full px-3 py-2 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-[#13342A] dark:text-[#EEF2EE] resize-none"
                />
              </label>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E2DC] dark:border-[#24362D]">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => pendingConfirm.onConfirm(confirmNote)}
                className={`px-4 py-2 rounded-md text-white text-xs font-medium cursor-pointer ${
                  pendingConfirm.danger ? 'bg-[#A62828] hover:bg-[#8B1F1F]' : 'bg-[#13342A] hover:bg-[#1D4B3D]'
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
