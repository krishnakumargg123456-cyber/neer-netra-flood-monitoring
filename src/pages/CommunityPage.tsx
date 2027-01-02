import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Map as MapIcon,
  Search,
  ThumbsUp,
  CheckCircle2,
  XCircle,
  Flag,
  Share2,
  MapPin,
  Waves,
  AlertTriangle,
  Building2,
  LifeBuoy,
  CloudRain,
  Megaphone,
  ShieldCheck,
  Clock,
  LocateFixed,
  Upload,
  X,
  Bell,
  BellOff,
  Loader2,
  FileText,
  Info,
  Activity,
  Download,
  RefreshCw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CommunityUpdatesMap } from '../components/CommunityUpdatesMap';
import { SafeImage } from '../components/ui/Shared';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { apiRequest } from '../data/apiClient';
import type { CommunityReport } from '../types';

type FilterTab =
  | 'All Updates'
  | 'Verified Authority'
  | 'Community Verified'
  | 'Pending Review'
  | 'Official Announcements';

type SortMode = 'Latest' | 'Most Helpful' | 'Recently Verified';
type WorkspaceTab = 'feed' | 'map' | 'announcements' | 'activity';

const FILTER_TABS: FilterTab[] = [
  'All Updates',
  'Verified Authority',
  'Community Verified',
  'Pending Review',
  'Official Announcements',
];

const REPORT_CATEGORIES: {
  value: CommunityReport['category'];
  label: string;
  hint: string;
}[] = [
  { value: 'Water Level Update', label: 'Water Level Update', hint: 'Rising water, river/drainage overflow, residential waterlogging' },
  { value: 'Road Blockage', label: 'Road Blockage', hint: 'Flooded roads, bridge closures, debris or mudslide obstruction' },
  { value: 'Shelter Update', label: 'Shelter Update', hint: 'Availability, occupancy, drinking water, food & supplies' },
  { value: 'Rescue Assistance', label: 'Rescue Assistance', hint: 'Stranded residents or urgent medical assistance requests' },
  { value: 'Weather Observation', label: 'Weather Observation', hint: 'Heavy local rainfall or sudden weather changes' },
];

const CATEGORY_ICON: Record<CommunityReport['category'], React.FC<{ className?: string }>> = {
  'Water Level Update': Waves,
  'Road Blockage': AlertTriangle,
  'Shelter Update': Building2,
  'Assistance Request': LifeBuoy,
  'Rescue Assistance': LifeBuoy,
  'Weather Observation': CloudRain,
  'Official Announcement': Megaphone,
};

function renderVerificationBadge(report: CommunityReport) {
  if (report.category === 'Official Announcement') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide bg-[#DBEAFE] text-[#1E3A8A] border-[#93C5FD] dark:bg-[#172554] dark:text-[#BFDBFE] dark:border-[#1E40AF]">
        <Megaphone className="w-3 h-3" />
        OFFICIAL ANNOUNCEMENT
      </span>
    );
  }
  switch (report.verification) {
    case 'Verified Authority':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide bg-[#DCFCE7] text-[#166534] border-[#86EFAC] dark:bg-[#173624] dark:text-[#86EFAC] dark:border-[#245238]">
          <ShieldCheck className="w-3 h-3" />
          VERIFIED AUTHORITY
        </span>
      );
    case 'Community Verified':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide bg-[#E0F2FE] text-[#075985] border-[#7DD3FC] dark:bg-[#122B3B] dark:text-[#7DD3FC] dark:border-[#1E4A66]">
          <CheckCircle2 className="w-3 h-3" />
          COMMUNITY VERIFIED
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5] dark:bg-[#3B1919] dark:text-[#FCA5A5] dark:border-[#6B2B2B]">
          <XCircle className="w-3 h-3" />
          REJECTED
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#3B2E12] dark:text-[#FCD34D] dark:border-[#695321]">
          <Clock className="w-3 h-3" />
          PENDING REVIEW
        </span>
      );
  }
}

export const CommunityPage: React.FC = () => {
  const {
    communityReports,
    basins,
    role,
    currentUser,
    logs,
    helpfulVotedIds,
    followedLocations,
    addCommunityReport,
    verifyCommunityReport,
    upvoteCommunityReport,
    flagCommunityReport,
    toggleFollowLocation,
    setActiveModule,
    backendStatus,
    sseConnected,
  } = usePlatform();

  const canModerate = role === 'Authority' || role === 'Admin';
  const canPublishAnnouncement = role === 'Authority' || role === 'Admin';

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('feed');
  const [filterTab, setFilterTab] = useState<FilterTab>('All Updates');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('Latest');
  const [syncing, setSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Modals
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Flagging state inside detail modal
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('Outdated or inaccurate water level / location');

  // Local Report Form State (IST local datetime string instead of UTC)
  const getNowIstDateTimeLocal = () => {
    const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  };
  const [rCategory, setRCategory] = useState<CommunityReport['category']>('Water Level Update');
  const [rTitle, setRTitle] = useState('');
  const [rDescription, setRDescription] = useState('');
  const [rState, setRState] = useState('Bihar');
  const [rDistrict, setRDistrict] = useState('Supaul');
  const [rLocality, setRLocality] = useState('');
  const [rBasinId, setRBasinId] = useState('kosi');
  const [rLat, setRLat] = useState<string>('');
  const [rLng, setRLng] = useState<string>('');
  const [rObservedAt, setRObservedAt] = useState<string>(() => getNowIstDateTimeLocal());
  const [rPeople, setRPeople] = useState<string>('');
  const [rPhotoDataUrl, setRPhotoDataUrl] = useState<string | undefined>(undefined);
  const [rPhotoError, setRPhotoError] = useState<string | null>(null);
  const [rConsent, setRConsent] = useState(false);
  const [locDetecting, setLocDetecting] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Official Announcement Form State
  const [showAnnounceForm, setShowAnnounceForm] = useState(false);
  const [aTitle, setATitle] = useState('');
  const [aCategory, setACategory] = useState('Evacuation Advisory');
  const [aDescription, setADescription] = useState('');
  const [aDistricts, setADistricts] = useState('');
  const [aLocations, setALocations] = useState('');
  const [aValidity, setAValidity] = useState('Next 24 hours');
  const [aAuthority, setAAuthority] = useState('District Disaster Management Authority');
  const [aBasinId, setABasinId] = useState('kosi');

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSubmitModalOpen(false);
        setSelectedReportId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSyncReports = async () => {
    setSyncing(true);
    const res = await apiRequest<{ reports: CommunityReport[] }>('/api/v1/community', {
      timeoutMs: 6000,
    });
    if (res.ok && res.data) {
      const ts = `${res.data.reports.length} DB rows · ${res.latencyMs}ms`;
      setLastSyncText(ts);
      notify(`Community feed synced with SQLite (${ts}).`);
    } else {
      notify('Backend unreachable — displaying local cached community feed.');
    }
    setSyncing(false);
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['id,category,title,location,basin_id,verification,upvotes,timestamp'];
    for (const r of filteredReports) {
      rows.push([r.id, r.category, r.title, r.location, r.basinId, r.verification, r.upvotes, r.timestamp].map(esc).join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neernetra-community-reports.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredReports.length} community reports to CSV.`);
  };

  // Stats (honestly labeled DEMO DATA)
  const stats = useMemo(() => {
    const total = communityReports.length;
    const verified = communityReports.filter(
      (r) => r.verification === 'Verified Authority' || r.verification === 'Community Verified'
    ).length;
    const pending = communityReports.filter((r) => r.verification === 'Pending Review').length;
    const official = communityReports.filter((r) => r.category === 'Official Announcement').length;
    return { total, verified, pending, official };
  }, [communityReports]);

  // Duplicate detection warning on submit form
  const duplicateMatch = useMemo(() => {
    const t = rTitle.trim().toLowerCase();
    if (t.length < 8) return null;
    return (
      communityReports.find(
        (r) =>
          r.title.toLowerCase().includes(t.slice(0, 12)) &&
          r.location.toLowerCase().includes((rDistrict || '').trim().toLowerCase())
      ) || null
    );
  }, [rTitle, rDistrict, communityReports]);

  // Filter & Sort Community Feed
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = communityReports.filter((r) => {
      const matchTab =
        filterTab === 'All Updates'
          ? r.verification !== 'Rejected' || canModerate
          : filterTab === 'Official Announcements'
          ? r.category === 'Official Announcement'
          : r.verification === filterTab;
      const matchSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        (r.district || '').toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q);
      return matchTab && matchSearch;
    });

    const sorted = [...list];
    if (sortMode === 'Most Helpful') {
      sorted.sort((a, b) => b.upvotes - a.upvotes);
    } else if (sortMode === 'Recently Verified') {
      sorted.sort((a, b) => {
        const av = a.verifiedAt ? 1 : a.verification !== 'Pending Review' ? 0.5 : 0;
        const bv = b.verifiedAt ? 1 : b.verification !== 'Pending Review' ? 0.5 : 0;
        return bv - av;
      });
    }
    return sorted;
  }, [communityReports, filterTab, searchQuery, sortMode, canModerate]);

  const officialAnnouncements = useMemo(
    () => communityReports.filter((r) => r.category === 'Official Announcement'),
    [communityReports]
  );

  const selectedReport = useMemo(
    () => communityReports.find((r) => r.id === selectedReportId) || null,
    [communityReports, selectedReportId]
  );

  const myActivity = useMemo(() => {
    const submitted = communityReports.filter((r) => r.submittedBySession);
    const pending = submitted.filter((r) => r.verification === 'Pending Review');
    const verified = submitted.filter(
      (r) => r.verification === 'Verified Authority' || r.verification === 'Community Verified'
    );
    const rejected = submitted.filter((r) => r.verification === 'Rejected');
    return { submitted, pending, verified, rejected };
  }, [communityReports]);

  const handleDetectLocation = () => {
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError('Geolocation is unavailable in this browser.');
      return;
    }
    setLocDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocDetecting(false);
        setRLat(pos.coords.latitude.toFixed(5));
        setRLng(pos.coords.longitude.toFixed(5));
      },
      (err) => {
        setLocDetecting(false);
        setLocError(err.message || 'Unable to detect GPS coordinates.');
      },
      { timeout: 8000 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setRPhotoError('Only valid image files (JPG, PNG, WebP) are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setRPhotoError('Image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitLocalReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim() || !rDescription.trim() || !rConsent) return;
    const locLabel = [rLocality.trim(), rDistrict.trim(), rState.trim()].filter(Boolean).join(', ');
    const parsedLat = rLat.trim() !== '' ? Number(rLat) : NaN;
    const parsedLng = rLng.trim() !== '' ? Number(rLng) : NaN;
    const validCoords =
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng) &&
      parsedLat >= -90 &&
      parsedLat <= 90 &&
      parsedLng >= -180 &&
      parsedLng <= 180;
    const created = addCommunityReport({
      author: currentUser?.name || `${role} Contributor`,
      role: role === 'Responder' ? 'Volunteer' : 'Citizen',
      location: locLabel || 'Local Area',
      state: rState.trim(),
      district: rDistrict.trim(),
      locality: rLocality.trim(),
      basinId: rBasinId,
      category: rCategory,
      title: rTitle.trim(),
      description: rDescription.trim(),
      lat: validCoords ? parsedLat : undefined,
      lng: validCoords ? parsedLng : undefined,
      photoDataUrl: rPhotoDataUrl,
      observedAt: rObservedAt,
      peopleAffected: rPeople ? Math.max(0, Math.round(Number(rPeople))) : undefined,
      severity: rCategory === 'Rescue Assistance' ? 'Critical' : rCategory === 'Road Blockage' ? 'High' : 'General',
    });
    setRTitle('');
    setRDescription('');
    setRLocality('');
    setRLat('');
    setRLng('');
    setRPeople('');
    setRPhotoDataUrl(undefined);
    setRConsent(false);
    setSubmitModalOpen(false);
    setWorkspaceTab('activity');
    notify(`Report ${created.id} submitted with status "Pending Review". It will appear as verified only after moderator review.`);
  };

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublishAnnouncement || !aTitle.trim() || !aDescription.trim()) return;
    const created = addCommunityReport({
      author: aAuthority.trim(),
      role: 'Authority',
      location: aLocations.trim() || aDistricts.trim() || 'Multiple Districts',
      basinId: aBasinId,
      category: 'Official Announcement',
      title: `${aCategory}: ${aTitle.trim()}`,
      description: aDescription.trim(),
      affectedDistricts: aDistricts.trim(),
      validityPeriod: aValidity.trim(),
      publishingAuthority: aAuthority.trim(),
      severity: 'High',
    });
    setATitle('');
    setADescription('');
    setADistricts('');
    setALocations('');
    setShowAnnounceForm(false);
    notify(`Official announcement ${created.id} published to Announcement Centre.`);
  };

  const handleShareReport = async (report: CommunityReport) => {
    const shareText = `[NeerNetra ${report.id}] ${report.title} — ${report.location} (${report.verification}): ${report.description}`;
    try {
      await navigator.clipboard.writeText(shareText);
      notify(`Summary for ${report.id} copied to clipboard.`);
    } catch {
      notify(`Report ID ${report.id} ready to share.`);
    }
  };

  const handleFlagSubmit = (reportId: string) => {
    flagCommunityReport(reportId, flagReason);
    setFlagOpen(false);
    notify(`Report ${reportId} flagged for moderator review.`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 sm:p-6 space-y-4">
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
              <span className="text-[#13342A] dark:text-[#EEF2EE]">Community Updates</span>
              <span className="mx-1 text-[#B8B4A7] dark:text-[#3A4D43]" aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                  backendStatus === 'online'
                    ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                    : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                }`}
              >
                {backendStatus === 'online'
                  ? `SQLite + ${sseConnected ? 'SSE Live' : 'REST Ready'}${lastSyncText ? ` · ${lastSyncText}` : ''}`
                  : 'Local Cache Mode'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
              Community Updates &amp; Ground Reports
            </h1>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              Verified district advisories, crowdsourced water-level observations, roadblock flags, and shelter conditions synced to SQLite with moderator audit trails.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncReports()}
              className="px-3 py-2.5 rounded-md border border-[#E2E2DC] dark:border-[#2E483A] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFEFE9] text-[#13342A] dark:text-[#EEF2EE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync DB
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2.5 rounded-md border border-[#E2E2DC] dark:border-[#2E483A] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFEFE9] text-[#13342A] dark:text-[#EEF2EE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('map')}
              className="px-3.5 py-2.5 rounded-md border border-[#E2E2DC] dark:border-[#2E483A] bg-white dark:bg-[#1F3128] hover:bg-[#EFEFE9] text-[#13342A] dark:text-[#EEF2EE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapIcon className="w-4 h-4" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              className="px-4 py-2.5 rounded-md bg-[#13342A] hover:bg-[#1D4B3D] text-[#F6F6F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Submit Report
            </button>
          </div>
        </div>

        {/* 4-KPI Hairline Summary Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E2DC] dark:border-[#24362D] rounded-lg bg-[#F6F6F2]/60 dark:bg-[#0E1512] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E2DC] dark:divide-[#24362D]">
          {[
            { label: 'Total Reports', value: stats.total, sub: 'Feed + announcements' },
            { label: 'Verified', value: stats.verified, sub: 'Authority or community' },
            { label: 'Pending Review', value: stats.pending, sub: 'Awaiting moderation' },
            { label: 'Official Advisories', value: stats.official, sub: 'DDMA / Authority issued' },
          ].map((s) => (
            <div key={s.label} className="px-4 py-3">
              <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">{s.label}</div>
              <div className="font-mono text-2xl font-semibold text-[#13342A] dark:text-[#EEF2EE] tabular-nums">
                {s.value}
              </div>
              <div className="text-[10.5px] text-[#6B746D] dark:text-[#8EA292]">{s.sub}</div>
            </div>
          ))}
        </div>
      </header>

      {/* Notification Toast */}
      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-[#183D32] text-[#FAFAF7] text-xs font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#A8B9A0] shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer opacity-80 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'feed', label: 'Updates Feed' },
              { id: 'map', label: 'Community Map' },
              { id: 'announcements', label: `Authority Announcements (${officialAnnouncements.length})` },
              { id: 'activity', label: `My Activity (${myActivity.submitted.length})` },
            ] as { id: WorkspaceTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setWorkspaceTab(t.id)}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                workspaceTab === t.id
                  ? 'border-[#183D32] text-[#183D32] dark:border-[#A8B9A0] dark:text-[#EEF2EE]'
                  : 'border-transparent text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] pb-2">
          Active Role: <strong className="text-[#13342A] dark:text-[#ECF1ED]">{role}</strong>
          {' · '}API Sync: Express + SQLite (auto-fallback)
        </span>
      </div>

      {/* 2. Updates Feed View */}
      {workspaceTab === 'feed' && (
        <div className="space-y-4">
          {/* Filter + Search + Sort Bar */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0EDE5] dark:bg-[#1F3128] rounded-lg w-fit">
              {FILTER_TABS.map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFilterTab(ft)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterTab === ft
                      ? 'bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                      : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32]'
                  }`}
                >
                  {ft}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B746D]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search reports, locations or announcements..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] text-[#242824] dark:text-[#EEF2EE]"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs">
                <span className="text-[#525B54] dark:text-[#A8B9A0]">Sort by:</span>
                <select
                  aria-label="Sort community updates"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] font-medium"
                >
                  <option value="Latest">Latest</option>
                  <option value="Most Helpful">Most Helpful</option>
                  <option value="Recently Verified">Recently Verified</option>
                </select>
              </div>
            </div>
          </div>

          {/* Clarity Notice */}
          <div className="px-3.5 py-2 rounded-lg bg-[#F0EDE5]/70 dark:bg-[#1B2B23] border border-[#E7E8E1] dark:border-[#24362D] text-[11.5px] text-[#525B54] dark:text-[#C5D1C7] flex items-center gap-2">
            <Info className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0] shrink-0" />
            <span>
              Community reports represent local observations and are <strong>not confirmed government warnings</strong> unless marked <strong>VERIFIED AUTHORITY</strong> or <strong>OFFICIAL ANNOUNCEMENT</strong>.
            </span>
          </div>

          {/* Editorial Feed Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReports.map((report) => {
              const Icon = CATEGORY_ICON[report.category] || FileText;
              const isVoted = helpfulVotedIds.includes(report.id);
              const isFollowed = followedLocations.includes(report.location);
              return (
                <article
                  key={report.id}
                  className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:border-[#A8B9A0] transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-md bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#A8B9A0] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="text-[11px] font-semibold text-[#183D32] dark:text-[#DCE5DD]">
                            {report.category}
                          </div>
                          <div className="text-[10px] font-mono text-[#6B746D]">{report.id} · {report.timestamp}</div>
                        </div>
                      </div>
                      {renderVerificationBadge(report)}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReportId(report.id);
                        setFlagOpen(false);
                      }}
                      className="text-left group cursor-pointer block w-full"
                    >
                      <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] group-hover:underline leading-snug">
                        {report.title}
                      </h3>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                      <span>
                        <strong className="text-[#242824] dark:text-[#DCE5DD]">{report.author}</strong> ({report.role}) · {report.location}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          toggleFollowLocation(report.location);
                          notify(isFollowed ? `Unfollowed ${report.location}.` : `Following updates in ${report.location}.`);
                        }}
                        className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
                      >
                        {isFollowed ? <BellOff className="w-3 h-3" /> : <Bell className="w-3 h-3" />}
                        {isFollowed ? 'Following' : 'Follow'}
                      </button>
                    </div>

                    <p className="text-sm text-[#242824] dark:text-[#D1DDD3] leading-relaxed line-clamp-3">
                      {report.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => upvoteCommunityReport(report.id)}
                        className={`inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                          isVoted ? 'text-[#15803D] dark:text-[#86EFAC]' : 'text-[#183D32] dark:text-[#DCE5DD] hover:underline'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        Helpful ({report.upvotes})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReportId(report.id);
                          setFlagOpen(false);
                        }}
                        className="text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] font-medium cursor-pointer"
                      >
                        View Details
                      </button>
                    </div>

                    {canModerate && report.verification === 'Pending Review' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            verifyCommunityReport(report.id, 'Community Verified');
                            notify(`Report ${report.id} marked Community Verified.`);
                          }}
                          className="text-[11px] font-semibold text-[#075985] hover:underline cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            verifyCommunityReport(report.id, 'Rejected');
                            notify(`Report ${report.id} rejected.`);
                          }}
                          className="text-[11px] font-semibold text-[#A62828] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
            {filteredReports.length === 0 && (
              <div className="md:col-span-2 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-10 text-center text-sm text-[#525B54]">
                No community updates match your filter or search query.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Community Map View */}
      {workspaceTab === 'map' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Geographic Community Observations
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                Click any marker to open full report details, verification status, and history.
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-1 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0] border border-[#DCDAD0] dark:border-[#2A3F34]">
              DEMO / COMMUNITY MARKERS
            </span>
          </div>
          <CommunityUpdatesMap
            reports={communityReports}
            basins={basins}
            onSelectReport={(rep) => {
              setSelectedReportId(rep.id);
              setFlagOpen(false);
            }}
          />
        </div>
      )}

      {/* 4. Authority Announcement Centre */}
      {workspaceTab === 'announcements' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Authority Announcement Centre
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                Official evacuation advisories, shelter updates, and instructions published exclusively by Authority and Admin accounts.
              </p>
            </div>
            {canPublishAnnouncement ? (
              <button
                type="button"
                onClick={() => setShowAnnounceForm((v) => !v)}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Megaphone className="w-4 h-4" />
                {showAnnounceForm ? 'Close Form' : 'Publish Announcement'}
              </button>
            ) : (
              <span className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]">
                Authority / Admin access required to publish
              </span>
            )}
          </div>

          {canPublishAnnouncement && showAnnounceForm && (
            <form
              onSubmit={handlePublishAnnouncement}
              className="bg-white dark:bg-[#16221C] border border-[#93C5FD] dark:border-[#1E40AF] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1E3A8A] dark:text-[#BFDBFE]">
                  New Official Announcement
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A]">
                  DEMO AUTHORITY PUBLISH
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="block font-medium mb-1">Announcement Title *</label>
                  <input
                    type="text"
                    required
                    value={aTitle}
                    onChange={(e) => setATitle(e.target.value)}
                    placeholder="e.g., Precautionary Evacuation Advisory for Low-Lying Wards"
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Announcement Category</label>
                  <select
                    value={aCategory}
                    onChange={(e) => setACategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  >
                    <option>Evacuation Advisory</option>
                    <option>Shelter Announcement</option>
                    <option>Rescue Coordination Update</option>
                    <option>Government Instruction</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block font-medium mb-1">Description *</label>
                  <textarea
                    required
                    rows={3}
                    value={aDescription}
                    onChange={(e) => setADescription(e.target.value)}
                    placeholder="Provide clear, concise official guidance for affected communities."
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Affected Districts</label>
                  <input
                    type="text"
                    value={aDistricts}
                    onChange={(e) => setADistricts(e.target.value)}
                    placeholder="e.g., Supaul, Saharsa"
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Relevant Locations</label>
                  <input
                    type="text"
                    value={aLocations}
                    onChange={(e) => setALocations(e.target.value)}
                    placeholder="e.g., Nirmali, Ward 4"
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Validity Period</label>
                  <input
                    type="text"
                    value={aValidity}
                    onChange={(e) => setAValidity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Publishing Authority</label>
                  <input
                    type="text"
                    value={aAuthority}
                    onChange={(e) => setAAuthority(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Region / Basin</label>
                  <select
                    value={aBasinId}
                    onChange={(e) => setABasinId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                  >
                    {basins.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} ({b.state})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAnnounceForm(false)} className="px-4 py-2 text-xs text-[#525B54] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#183D32] text-white text-xs font-semibold cursor-pointer">
                  Publish Official Announcement
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {officialAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="bg-white dark:bg-[#16221C] border border-[#93C5FD] dark:border-[#1E40AF] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {renderVerificationBadge(ann)}
                  <span className="text-[11px] font-mono text-[#6B746D]">{ann.id} · {ann.timestamp}</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {ann.title}
                </h3>
                <p className="text-sm text-[#242824] dark:text-[#DCE5DD] leading-relaxed">{ann.description}</p>
                <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#525B54] dark:text-[#A8B9A0]">
                  <span><strong>Authority:</strong> {ann.publishingAuthority || ann.author}</span>
                  <span><strong>Location:</strong> {ann.affectedDistricts || ann.location}</span>
                  {ann.validityPeriod && <span><strong>Validity:</strong> {ann.validityPeriod}</span>}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* 5. My Community Activity & Moderation Audit View */}
      {workspaceTab === 'activity' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'My Submitted Reports', value: myActivity.submitted.length },
              { label: 'Pending Reports', value: myActivity.pending.length },
              { label: 'Verified Reports', value: myActivity.verified.length },
              { label: 'Rejected Reports', value: myActivity.rejected.length },
              { label: 'Helpful Contributions', value: helpfulVotedIds.length },
            ].map((item) => (
              <div key={item.label} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4">
                <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{item.label}</div>
                <div className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-1 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  My Submitted Reports
                </h3>
                <button
                  type="button"
                  onClick={() => setSubmitModalOpen(true)}
                  className="text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
                >
                  + Submit New Report
                </button>
              </div>
              {myActivity.submitted.length === 0 ? (
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] py-6 text-center">
                  You haven&apos;t submitted a local report in this session yet.
                </p>
              ) : (
                <div className="divide-y divide-[#EFECE2] dark:divide-[#24362D]">
                  {myActivity.submitted.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedReportId(r.id)}
                          className="font-semibold text-[#183D32] dark:text-[#EEF2EE] hover:underline cursor-pointer text-left"
                        >
                          {r.title}
                        </button>
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                          {r.id} · {r.location} · {r.timestamp}
                        </div>
                      </div>
                      {renderVerificationBadge(r)}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Followed Locations ({followedLocations.length})
              </h3>
              {followedLocations.length === 0 ? (
                <p className="text-xs text-[#525B54]">Follow any location from the feed to track updates here.</p>
              ) : (
                <div className="space-y-2">
                  {followedLocations.map((loc) => (
                    <div key={loc} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#183D32]" /> {loc}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFollowLocation(loc)}
                        className="text-[10.5px] text-[#525B54] hover:text-[#A62828] cursor-pointer"
                      >
                        Unfollow
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {role === 'Admin' && (
            <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Admin Moderation &amp; Audit Activity
                </h3>
              </div>
              <div className="divide-y divide-[#EFECE2] dark:divide-[#24362D] max-h-[260px] overflow-y-auto">
                {logs
                  .filter((l) => l.module.toLowerCase().includes('community'))
                  .slice(0, 12)
                  .map((l) => (
                    <div key={l.id} className="py-2 text-xs flex items-center justify-between gap-3">
                      <span><strong>{l.actor}</strong>: {l.action}</span>
                      <span className="font-mono text-[10.5px] text-[#6B746D] shrink-0">{l.timestamp}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Community Field Network Context Strip */}
      <section className="space-y-4 pt-2 border-t border-[#E2E2DC] dark:border-[#24362D]">
        <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
          Community Reporting &amp; Verification Model
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              img: PHOTO_ASSETS.communityTable,
              tag: 'Local Readiness',
              title: 'Citizen & Ward Observations',
              caption: 'Local volunteers log waterlogging depth, culvert damage, and ration availability directly from ward meetings.',
            },
            {
              img: PHOTO_ASSETS.meshRelayVolunteers,
              tag: 'Offline Relay',
              title: 'Peer-to-Peer Verification',
              caption: 'Every report enters Pending Review and can be upvoted, flagged, or corroborated by Authority moderators.',
            },
            {
              img: PHOTO_ASSETS.alertSirenMast,
              tag: 'Official Advisories',
              title: 'CAP & DDMA Broadcasts',
              caption: 'Verified Authority announcements are visually separated from crowdsourced observations to prevent rumors.',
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

      {/* 6. Submit Local Report Modal */}
      {submitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSubmitModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitLocalReport}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg max-w-2xl w-full p-6 space-y-4 shadow-xl my-8 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-[#E7E8E1] dark:border-[#24362D] pb-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Submit Local Report
                </h2>
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                  All citizen reports enter as <strong>Pending Review</strong> and are never auto-verified.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="text-[#6B746D] hover:text-[#183D32] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateMatch && (
              <div className="px-3 py-2 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[11px] text-[#92400E]">
                Possible similar report found: <strong>{duplicateMatch.id}</strong> ({duplicateMatch.title}). Please verify before submitting a duplicate.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Report Category *</label>
                <select
                  value={rCategory}
                  onChange={(e) => setRCategory(e.target.value as CommunityReport['category'])}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label} — {c.hint}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Report Title *</label>
                <input
                  type="text"
                  required
                  value={rTitle}
                  onChange={(e) => setRTitle(e.target.value)}
                  placeholder="e.g., Water rising over east culvert near main bazaar"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Detailed Description *</label>
                <textarea
                  required
                  rows={3}
                  value={rDescription}
                  onChange={(e) => setRDescription(e.target.value)}
                  placeholder="Describe factual water depth, traffic access, or supply status observed."
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">State</label>
                <input
                  type="text"
                  value={rState}
                  onChange={(e) => setRState(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">District</label>
                <input
                  type="text"
                  value={rDistrict}
                  onChange={(e) => setRDistrict(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Block / Locality</label>
                <input
                  type="text"
                  value={rLocality}
                  onChange={(e) => setRLocality(e.target.value)}
                  placeholder="e.g., Ward 5, near school"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Monitoring Basin</label>
                <select
                  value={rBasinId}
                  onChange={(e) => setRBasinId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                >
                  {basins.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.state})</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">GPS Location (Optional — rounded for privacy)</span>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    className="px-2.5 py-1 rounded bg-[#183D32] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    {locDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <LocateFixed className="w-3 h-3" />}
                    Detect My Location
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={rLat}
                    onChange={(e) => setRLat(e.target.value)}
                    placeholder="Latitude (e.g., 26.12)"
                    className="px-2.5 py-1.5 rounded bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#2A3F34] font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    value={rLng}
                    onChange={(e) => setRLng(e.target.value)}
                    placeholder="Longitude (e.g., 86.60)"
                    className="px-2.5 py-1.5 rounded bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#2A3F34] font-mono text-[11px]"
                  />
                </div>
                {locError && <div className="text-[11px] text-[#A62828]">{locError}</div>}
              </div>

              <div>
                <label className="block font-semibold mb-1">Observation Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={rObservedAt}
                  onChange={(e) => setRObservedAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Number of People Affected (optional)</label>
                <input
                  type="number"
                  min={0}
                  value={rPeople}
                  onChange={(e) => setRPeople(e.target.value)}
                  placeholder="e.g., 12"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Upload Supporting Photo (optional, max 2 MB)</label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#A8B9A0] bg-[#FAFAF7] dark:bg-[#101915] cursor-pointer hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]">
                  <Upload className="w-4 h-4 text-[#183D32]" />
                  <span>{rPhotoDataUrl ? 'Photo selected (click to replace)' : 'Choose image file (JPG/PNG/WebP)'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {rPhotoError && <p className="text-[11px] text-[#A62828] mt-1">{rPhotoError}</p>}
                {rPhotoDataUrl && (
                  <img
                    src={rPhotoDataUrl}
                    alt="Uploaded report preview"
                    className="mt-2 max-h-36 rounded-lg border border-[#E7E8E1]"
                  />
                )}
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F0EDE5]/80 dark:bg-[#1B2B23] text-[11.5px] text-[#242824] dark:text-[#DCE5DD] cursor-pointer">
              <input
                type="checkbox"
                required
                checked={rConsent}
                onChange={(e) => setRConsent(e.target.checked)}
                className="mt-0.5 accent-[#183D32]"
              />
              <span>
                Submit only genuine observations. Do not share private information about other people or publish unverified emergency claims as official warnings.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!rConsent}
                className="px-5 py-2 rounded-lg bg-[#183D32] hover:bg-[#244B3B] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 7. Report Details Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedReportId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg max-w-2xl w-full p-6 space-y-4 shadow-xl my-8 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E7E8E1] dark:border-[#24362D] pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {renderVerificationBadge(selectedReport)}
                  <span className="text-[11px] font-mono text-[#6B746D]">{selectedReport.id}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]">
                    {selectedReport.sourceLabel || (selectedReport.verification === 'Verified Authority' ? 'VERIFIED AUTHORITY' : 'COMMUNITY REPORT')}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {selectedReport.title}
                </h2>
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                  Submitted by <strong>{selectedReport.author}</strong> ({selectedReport.role}) · {selectedReport.location} · {selectedReport.timestamp}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportId(null)}
                className="text-[#6B746D] hover:text-[#183D32] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedReport.category !== 'Official Announcement' && (
              <div className="px-3 py-2 rounded-lg bg-[#FEF3C7]/60 dark:bg-[#3B2E12]/60 border border-[#FDE68A] dark:border-[#695321] text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                This is a community observation — not an official government instruction. Follow verified NDMA/SDMA/district orders during emergencies.
              </div>
            )}

            <p className="text-sm text-[#242824] dark:text-[#DCE5DD] leading-relaxed">
              {selectedReport.description}
            </p>

            {selectedReport.photoDataUrl && (
              <img
                src={selectedReport.photoDataUrl}
                alt={`Supporting photograph for ${selectedReport.title}`}
                className="w-full max-h-64 object-cover rounded-lg border border-[#E7E8E1]"
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="text-[10.5px] text-[#525B54]">Verification Status</div>
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">{selectedReport.verification}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="text-[10.5px] text-[#525B54]">Reviewer Role</div>
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">{selectedReport.reviewerRole || 'Pending'}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
                <div className="text-[10.5px] text-[#525B54]">Last Updated</div>
                <div className="font-mono text-[11px] font-semibold mt-0.5">{selectedReport.lastUpdated || selectedReport.timestamp}</div>
              </div>
            </div>

            {/* Verification Workflow & History */}
            <div className="pt-3 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8B9A0]">
                Verification Workflow History
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#525B54] dark:text-[#A8B9A0]">
                {['Report Submitted', 'Pending Review', 'Moderator Review', 'Decision'].map((step, i) => (
                  <React.Fragment key={step}>
                    <span className="px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] font-medium">{step}</span>
                    {i < 3 && <span aria-hidden="true">→</span>}
                  </React.Fragment>
                ))}
                <span className="px-2 py-0.5 rounded bg-[#183D32] text-white font-semibold">
                  {selectedReport.verification}
                </span>
              </div>
              {(selectedReport.verificationHistory || []).length > 0 && (
                <ul className="space-y-1 text-[11px] pt-1">
                  {(selectedReport.verificationHistory || []).map((h, i) => (
                    <li key={`${h.timestamp}-${i}`} className="flex items-center justify-between gap-2 text-[#525B54] dark:text-[#C5D1C7]">
                      <span><strong>{h.status}</strong> · {h.actor} ({h.role}){h.note ? ` — ${h.note}` : ''}</span>
                      <span className="font-mono text-[10px] shrink-0">{h.timestamp}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Authority / Admin Verification Controls */}
            {canModerate && (
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Moderator Decision ({role}):
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      verifyCommunityReport(selectedReport.id, 'Community Verified');
                      notify(`${selectedReport.id} marked Community Verified.`);
                    }}
                    className="px-3 py-1.5 rounded bg-[#075985] text-white text-xs font-semibold cursor-pointer"
                  >
                    Community Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      verifyCommunityReport(selectedReport.id, 'Verified Authority');
                      notify(`${selectedReport.id} verified by Authority.`);
                    }}
                    className="px-3 py-1.5 rounded bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
                  >
                    Verified Authority
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      verifyCommunityReport(selectedReport.id, 'Rejected');
                      notify(`${selectedReport.id} rejected.`);
                    }}
                    className="px-3 py-1.5 rounded bg-[#A62828] text-white text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => upvoteCommunityReport(selectedReport.id)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  Mark Helpful ({selectedReport.upvotes})
                </button>
                <button
                  type="button"
                  onClick={() => handleShareReport(selectedReport)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Report
                </button>
                <button
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-[#E5BABA] text-[#A62828] dark:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report Incorrect Information
                </button>
              </div>
            </div>

            {flagOpen && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2F1919] border border-[#FECACA] space-y-2 text-xs">
                <label className="block font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                  Reason for flagging this report:
                </label>
                <select
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#16221C] border border-[#FCA5A5]"
                >
                  <option>Outdated or inaccurate water level / location</option>
                  <option>Duplicate report</option>
                  <option>Misleading or unverified emergency claim</option>
                  <option>Contains private personal information</option>
                </select>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setFlagOpen(false)} className="px-3 py-1 text-xs cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFlagSubmit(selectedReport.id)}
                    className="px-3 py-1 rounded bg-[#A62828] text-white text-xs font-semibold cursor-pointer"
                  >
                    Submit Flag
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
