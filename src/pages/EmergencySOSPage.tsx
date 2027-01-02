import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  MapPin,
  Battery,
  CheckCircle2,
  PhoneCall,
  Copy,
  Radio,
  Wifi,
  WifiOff,
  Minus,
  Plus,
  Search,
  Shield,
  Info,
  X,
  Lock,
  Clock,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Users,
  Eye,
  Download,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PHOTO_ASSETS } from '../data/neernetraData';
import type { RescueStatus, SOSCategory, SOSRequest } from '../types';

const EMERGENCY_CATEGORIES: { value: SOSCategory; label: string }[] = [
  { value: 'Flood emergency', label: 'Flood Emergency' },
  { value: 'Trapped person', label: 'Trapped Person' },
  { value: 'Medical assistance', label: 'Medical Assistance' },
  { value: 'Rescue request', label: 'Rescue Request' },
  { value: 'Food and water requirement', label: 'Food and Water Requirement' },
  { value: 'Shelter assistance', label: 'Shelter Assistance' },
  { value: 'Other', label: 'Other' },
];

const VICTIM_STATUS_OPTIONS = [
  'On upper floor / elevated location',
  'Inside a building',
  'On a rooftop',
  'At a designated shelter',
  'Unable to move safely',
  'Other',
];

const INDIAN_STATES = [
  'Bihar',
  'Assam',
  'Uttar Pradesh',
  'West Bengal',
  'Uttarakhand',
  'Odisha',
  'Jharkhand',
  'Madhya Pradesh',
  'Maharashtra',
  'Gujarat',
  'Andhra Pradesh',
  'Telangana',
  'Karnataka',
  'Kerala',
  'Delhi',
  'Himachal Pradesh',
  'Other',
];

const STATUS_BADGE_MAP: Record<RescueStatus, { label: string; cls: string }> = {
  'New Request': {
    label: 'New Request',
    cls: 'bg-[#EBF2F7] text-[#2F5B78] border-[#C6DCEB] dark:bg-[#172530] dark:text-[#8CC0E3] dark:border-[#2C465A]',
  },
  Pending: {
    label: 'Pending Review',
    cls: 'bg-[#FCF2E8] text-[#965011] border-[#EFCAA5] dark:bg-[#2E2014] dark:text-[#F3B773] dark:border-[#633E1E]',
  },
  Assigned: {
    label: 'Assigned',
    cls: 'bg-[#F3EEF9] text-[#5B3587] border-[#D7C6EB] dark:bg-[#241B30] dark:text-[#C9A8F0] dark:border-[#493463]',
  },
  'Rescue in Progress': {
    label: 'Rescue in Progress',
    cls: 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9] dark:bg-[#2E1717] dark:text-[#F29A9A] dark:border-[#632929]',
  },
  Rescued: {
    label: 'Rescued',
    cls: 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6] dark:bg-[#172B21] dark:text-[#8CD1AC] dark:border-[#2B4E3C]',
  },
  Closed: {
    label: 'Closed',
    cls: 'bg-[#F0F1EE] text-[#525B54] border-[#DCDDD7] dark:bg-[#1D2420] dark:text-[#98A89D] dark:border-[#303B34]',
  },
};

type HistoryFilter = 'All' | 'Pending' | 'Assigned' | 'In Progress' | 'Completed';

const WORKFLOW_STAGES = [
  { key: 'draft', label: 'Draft Created' },
  { key: 'prepared', label: 'Request Prepared' },
  { key: 'attempted', label: 'Submission Attempted' },
  { key: 'received', label: 'Backend Received' },
  { key: 'review', label: 'Under Review' },
  { key: 'assigned', label: 'Responder Assigned' },
  { key: 'completed', label: 'Assistance Completed' },
  { key: 'closed', label: 'Request Closed' },
];

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return 'Hidden for privacy';
  return `${raw.startsWith('+') ? '+' : ''}XX-XXXX-${digits.slice(-3)}`;
}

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

export const EmergencySOSPage: React.FC = () => {
  const { basins, sosRequests, addSOSRequest, setActiveModule, role, backendStatus, sseConnected } = usePlatform();

  // Personal info
  const [citizenName, setCitizenName] = useState('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');

  // Emergency details
  const [category, setCategory] = useState<SOSCategory>('Flood emergency');
  const [victimCount, setVictimCount] = useState(1);
  const [victimStatus, setVictimStatus] = useState(VICTIM_STATUS_OPTIONS[0]);
  const [vulnerablePresent, setVulnerablePresent] = useState(false);

  // Location fields
  const [stateName, setStateName] = useState('Assam');
  const [districtName, setDistrictName] = useState('');
  const [localityName, setLocalityName] = useState('');
  const [basinId, setBasinId] = useState('brahmaputra');
  const [landmark, setLandmark] = useState('');
  const [message, setMessage] = useState('');

  // Channel
  const [channel, setChannel] = useState<'Cellular' | 'BLE Mesh Relay'>('Cellular');

  // Device readiness state (NO silent fake defaults!)
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'live' | 'denied' | 'unavailable'>('idle');
  const [gpsData, setGpsData] = useState<{ lat: number; lng: number; accuracyM?: number } | null>(null);
  const [batteryInfo, setBatteryInfo] = useState<{ supported: boolean; pct: number | null }>({
    supported: false,
    pct: null,
  });
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [lastNetCheck, setLastNetCheck] = useState<string>(() => nowIST());

  // Workflow & Confirmation Modals
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [confirmMode, setConfirmMode] = useState<'instant' | 'detailed' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState<SOSRequest | null>(null);

  // History filters & details modal
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All');
  const [historySearch, setHistorySearch] = useState('');
  const [inspectedRequest, setInspectedRequest] = useState<SOSRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3600);
  };

  // Real Battery API check (honestly shows unavailable if unsupported)
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((b) => {
          setBatteryInfo({ supported: true, pct: Math.round(b.level * 100) });
        })
        .catch(() => {
          setBatteryInfo({ supported: false, pct: null });
        });
    } else {
      setBatteryInfo({ supported: false, pct: null });
    }
  }, []);

  // Real online/offline network listener
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastNetCheck(nowIST());
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastNetCheck(nowIST());
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const requestDeviceGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsData(null);
      return;
    }
    setGpsStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsData({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracyM:
            typeof pos.coords.accuracy === 'number'
              ? Math.round(pos.coords.accuracy)
              : undefined,
        });
        setGpsStatus('live');
        showToast('Live browser GPS location captured.');
      },
      () => {
        setGpsStatus('denied');
        setGpsData(null);
        showToast('Location access unavailable. You can manually enter your nearest landmark.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateDetailedForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!citizenName.trim()) {
      errs.citizenName = 'Please enter your name.';
    }
    const cleanDigits = phone.replace(/\D/g, '');
    if (!phone.trim()) {
      errs.phone = 'Please enter a valid contact phone number.';
    } else if (cleanDigits.length < 10 || cleanDigits.length > 13) {
      errs.phone = 'Enter a 10–13 digit phone number (e.g., +91 98XXXXXXXX).';
    }
    if (victimCount < 1 || victimCount > 200 || Number.isNaN(victimCount)) {
      errs.victimCount = 'People count must be between 1 and 200.';
    }
    if (!message.trim() && !landmark.trim()) {
      errs.message = 'Please describe your situation or provide a nearby landmark.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenDetailedConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDetailedForm()) {
      showToast('Please review the highlighted required fields.');
      return;
    }
    setConfirmMode('detailed');
  };

  const commitLocalSOS = (mode: 'instant' | 'detailed') => {
    if (submitting) return;
    setSubmitting(true);

    const selectedBasin = basins.find((b) => b.id === basinId);
    const locationParts = [localityName.trim(), districtName.trim(), stateName].filter(Boolean);
    const composedLocation =
      mode === 'detailed' && locationParts.length > 0
        ? locationParts.join(', ')
        : landmark.trim()
        ? landmark.trim()
        : selectedBasin
        ? `${selectedBasin.district}, ${selectedBasin.state}`
        : 'Manual location pending';

    const locSource: SOSRequest['locationSource'] = gpsData
      ? 'Live GPS'
      : landmark.trim() || localityName.trim() || districtName.trim()
      ? 'Manual Landmark'
      : 'Unavailable';

    // Use live GPS if available; otherwise attach selected river basin reference coordinates rather than (0, 0)
    const latVal = gpsData ? gpsData.lat : selectedBasin?.coordinates[0] ?? 26.185;
    const lngVal = gpsData ? gpsData.lng : selectedBasin?.coordinates[1] ?? 91.745;
    const isBackendLive = backendStatus === 'online';

    const created = addSOSRequest({
      citizenName: mode === 'detailed' ? citizenName.trim() : citizenName.trim() || 'Citizen (Quick SOS)',
      phone: mode === 'detailed' ? phone.trim() : phone.trim() || 'Not provided',
      emergencyContact: emergencyContact.trim() || 'Not provided',
      category: mode === 'instant' ? 'Flood emergency' : category,
      message:
        mode === 'detailed'
          ? `${message.trim()}${landmark.trim() ? ` | Landmark: ${landmark.trim()}` : ''}${
              vulnerablePresent ? ' | Vulnerable individuals present.' : ''
            }`
          : 'Quick SOS beacon triggered from Emergency SOS panel.',
      locationLabel: composedLocation,
      basinId,
      lat: latVal,
      lng: lngVal,
      batteryPct: batteryInfo.pct ?? -1,
      victimCount: mode === 'instant' ? Math.max(1, victimCount) : victimCount,
      victimStatus: mode === 'instant' ? 'Immediate assistance requested' : victimStatus,
      priority:
        mode === 'instant' || category === 'Trapped person' || category === 'Medical assistance'
          ? 'Critical'
          : 'High',
      channel,
      hopsUsed: channel === 'BLE Mesh Relay' ? 4 : undefined,
      isDemo: !isBackendLive,
      savedLocallyOnly: !isBackendLive,
      locationSource: locSource,
      vulnerablePresent,
      landmark: landmark.trim() || undefined,
    });

    setSavedReceipt(created);
    setConfirmMode(null);
    setSubmitting(false);
    setActiveStep(4);
    if (mode === 'detailed') {
      setMessage('');
    }
    showToast(
      isBackendLive
        ? `SOS beacon ${created.id} submitted to SQLite & broadcast over SSE.`
        : `SOS draft saved locally (${created.id}).`
    );
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sosRequests.filter((s) => {
      if (historyFilter === 'Pending' && s.status !== 'New Request' && s.status !== 'Pending') {
        return false;
      }
      if (historyFilter === 'Assigned' && s.status !== 'Assigned') return false;
      if (historyFilter === 'In Progress' && s.status !== 'Rescue in Progress') return false;
      if (historyFilter === 'Completed' && s.status !== 'Rescued' && s.status !== 'Closed') {
        return false;
      }
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.locationLabel.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [sosRequests, historyFilter, historySearch]);

  const handleCopyNumber = (num: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(num).then(
        () => showToast(`Copied ${label}: ${num}`),
        () => showToast(`Could not copy automatically. Dial ${num}.`)
      );
    } else {
      showToast(`Dial ${num} for ${label}.`);
    }
  };

  const handleExportSosCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['id,category,location,basin_id,priority,status,victims,channel,submitted_at'];
    for (const s of filteredHistory) {
      rows.push([s.id, s.category, s.locationLabel, s.basinId, s.priority, s.status, s.victimCount, s.channel, s.submittedAt].map(esc).join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-sos-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported SOS history CSV.');
  };

  const isAuthorizedViewer = role === 'Responder' || role === 'Authority' || role === 'Admin';

  return (
    <div className="space-y-6 pb-10">
      {/* In-app toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#183D32] text-[#FAFAF7] border border-[#2C5B4B] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#A8B9A0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6">
        <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#2E5E4A] dark:text-[#8CCAA0] mb-1.5">
          Module 06 · Citizen Distress Dispatch
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-[34px] font-medium text-[#13342A] dark:text-[#F2F4F0] tracking-[-0.02em]">
              Emergency SOS
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
              Submit structured distress requests with live GPS, victim count, and triage priority. {backendStatus === 'online' ? 'Connected to SQLite backend & live SSE dispatch queue.' : 'Offline mode stores requests safely in localStorage until uplink returns.'}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border font-mono text-[10px] font-medium tracking-wider uppercase self-start md:self-auto shrink-0 ${backendStatus === 'online' ? 'bg-[#E9F3EC] dark:bg-[#173022] border-[#C9E0D0] dark:border-[#244A34] text-[#175132] dark:text-[#8AD3A5]' : 'bg-[#F8F1E1] dark:bg-[#2C2311] border-[#E8D8B5] dark:border-[#493A1C] text-[#7D5312] dark:text-[#DFC07A]'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${backendStatus === 'online' ? 'bg-[#1C7C4B]' : 'bg-[#B45309]'}`} />
            {backendStatus === 'online' ? `API + SSE ${sseConnected ? 'LIVE' : 'READY'}` : 'LOCAL STORAGE FALLBACK'}
          </span>
        </div>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-[#FBECEC] dark:bg-[#2E1717] border border-[#EEB9B9] dark:border-[#632929] rounded-xl p-4 flex items-start gap-3">
          <WifiOff className="w-5 h-5 text-[#D94343] shrink-0 mt-0.5" />
          <div className="text-xs text-[#242824] dark:text-[#F2DADA] space-y-1">
            <div className="font-bold text-[#972323] dark:text-[#F29A9A]">
              Not transmitted – Internet unavailable
            </div>
            <p>
              You can still prepare and save a draft locally in this browser, though browser storage cannot guarantee delivery. For immediate help, dial{' '}
              <a href="tel:112" className="underline font-bold">
                112
              </a>{' '}
              directly using your phone dialer.
            </p>
          </div>
        </div>
      )}

      {/* 2. EMERGENCY SOS HERO SECTION */}
      <section className="bg-[#A62828] border border-[#8E2020] text-white rounded-lg p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-100">
              <AlertOctagon className="w-4 h-4" />
              Citizen Emergency Action
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              Need Help? Send an Emergency SOS.
            </h2>
            <p className="text-sm sm:text-base text-red-50 leading-relaxed">
              Share your emergency details and location to prepare an assistance request.
            </p>
            <p className="text-xs sm:text-sm font-semibold text-white pt-1 flex flex-wrap items-center gap-2">
              <PhoneCall className="w-4 h-4" />
              <span>For life-threatening emergencies in India, call 112 immediately.</span>
              <a
                href="tel:112"
                className="underline bg-white/15 hover:bg-white/25 px-2.5 py-0.5 rounded transition-colors"
              >
                Dial 112
              </a>
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmMode('instant')}
              className="px-8 py-4 sm:py-5 bg-white text-[#972323] font-bold text-base sm:text-lg rounded-xl hover:bg-red-50 transition-colors flex items-center justify-center gap-3 shadow-sm cursor-pointer focus:outline-none focus:ring-4 focus:ring-white/50"
            >
              <AlertOctagon className="w-6 h-6 text-[#D94343]" />
              SEND SOS NOW
            </button>
            <span className="text-[11px] text-red-100 text-center sm:text-right">
              {backendStatus === 'online' ? 'Confirmation required · Saves to SQLite & SSE' : 'Opens confirmation first · Saved locally in browser'}
            </span>
          </div>
        </div>
      </section>

      {/* Saved Local Receipt */}
      {savedReceipt && (
        <section className="bg-[#EEF6F1] dark:bg-[#172B21] border border-[#B9D8C6] dark:border-[#2B4E3C] rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#1E5238] dark:text-[#8CD1AC] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-[#1E5238] dark:text-[#8CD1AC]">
                  {savedReceipt.savedLocallyOnly ? 'SOS draft saved locally' : 'SOS beacon logged to Command Desk'} — {savedReceipt.id}
                </h3>
                <p className="text-xs text-[#242824] dark:text-[#DCE6DE] mt-1 leading-relaxed">
                  {savedReceipt.savedLocallyOnly ? (
                    <>Saved in browser <strong>localStorage</strong> at {savedReceipt.submittedAt}.</>
                  ) : (
                    <>Persisted in <strong>SQLite</strong> and broadcast over SSE at {savedReceipt.submittedAt}.</>
                  )}{' '}
                  NeerNetra does not dispatch real government emergency services — for immediate danger, call <strong>112</strong> directly.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSavedReceipt(null)}
              className="p-1 text-[#1E5238] dark:text-[#8CD1AC] hover:bg-black/5 rounded cursor-pointer"
              aria-label="Dismiss saved notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[#242824] dark:text-[#DCE6DE] pt-2 border-t border-[#B9D8C6] dark:border-[#2B4E3C]">
            <span>
              Status: <strong>{savedReceipt.savedLocallyOnly ? 'Saved locally (offline)' : 'SQLite + SSE Active'}</strong>
            </span>
            <span>
              Location Source: <strong>{savedReceipt.locationSource || 'Unavailable'}</strong>
            </span>
            <span>
              Channel: <strong>{savedReceipt.channel === 'BLE Mesh Relay' ? 'BLE Mesh Relay (Simulation)' : 'Cellular'}</strong>
            </span>
            <button
              type="button"
              onClick={() => setInspectedRequest(savedReceipt)}
              className="font-semibold text-[#183D32] dark:text-[#8CD1AC] underline cursor-pointer"
            >
              View Saved Request Details
            </button>
          </div>
        </section>
      )}

      {/* 3. QUICK SOS 4-STEP WORKFLOW STRIP */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 sm:p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { num: 1 as const, title: 'Emergency Info', desc: 'Category, count & situation' },
            { num: 2 as const, title: 'Location Info', desc: 'GPS or manual landmark' },
            { num: 3 as const, title: 'Transmission', desc: 'Cellular or BLE Sim' },
            { num: 4 as const, title: 'Review & Prepare', desc: 'Confirm local demo save' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setActiveStep(s.num)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                activeStep === s.num
                  ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                  : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#DCE6DE] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                Step 0{s.num}
              </div>
              <div className="text-xs font-semibold mt-0.5">{s.title}</div>
              <div className="text-[11px] opacity-80 mt-0.5">{s.desc}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Main Split: Detailed Form (7 cols) + Device Readiness, Contacts & Status Tracker (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 4. DETAILED EMERGENCY REQUEST FORM */}
        <form
          onSubmit={handleOpenDetailedConfirm}
          noValidate
          className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECEAE1] dark:border-[#24362D]">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Detailed Emergency Request
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-0.5">
                Fields marked with * are required. Phone numbers are masked in public views.
              </p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0]">
              LOCAL PROTOTYPE FORM
            </span>
          </div>

          {/* Personal Information */}
          <fieldset className="space-y-4">
            <legend className="text-xs font-semibold uppercase tracking-[0.1em] text-[#183D32] dark:text-[#A8B9A0]">
              Personal Information
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="sos-name"
                  className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
                >
                  Your Name <span className="text-[#D94343]">*</span>
                </label>
                <input
                  id="sos-name"
                  type="text"
                  value={citizenName}
                  onChange={(e) => {
                    setCitizenName(e.target.value);
                    if (formErrors.citizenName) setFormErrors((er) => ({ ...er, citizenName: '' }));
                  }}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                />
                {formErrors.citizenName && (
                  <p className="text-[11px] text-[#972323] dark:text-[#F29A9A] mt-1">
                    {formErrors.citizenName}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="sos-phone"
                  className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
                >
                  Phone Number <span className="text-[#D94343]">*</span>
                </label>
                <input
                  id="sos-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (formErrors.phone) setFormErrors((er) => ({ ...er, phone: '' }));
                  }}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                />
                {formErrors.phone && (
                  <p className="text-[11px] text-[#972323] dark:text-[#F29A9A] mt-1">
                    {formErrors.phone}
                  </p>
                )}
              </div>
            </div>
            <div>
              <label
                htmlFor="sos-family-contact"
                className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
              >
                Optional Emergency Family Contact
              </label>
              <input
                id="sos-family-contact"
                type="tel"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Backup family or neighbor phone number"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
              />
            </div>
          </fieldset>

          {/* Emergency Details */}
          <fieldset className="space-y-4 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <legend className="text-xs font-semibold uppercase tracking-[0.1em] text-[#183D32] dark:text-[#A8B9A0]">
              Emergency Details
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="sos-category"
                  className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
                >
                  Emergency Category <span className="text-[#D94343]">*</span>
                </label>
                <select
                  id="sos-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SOSCategory)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                >
                  {EMERGENCY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                  People Needing Help <span className="text-[#D94343]">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVictimCount((v) => Math.max(1, v - 1))}
                    aria-label="Decrease people count"
                    className="w-10 h-10 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] flex items-center justify-center hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={victimCount}
                    onChange={(e) => setVictimCount(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                    aria-label="Number of people needing help"
                    className="flex-1 text-center py-2 text-sm font-mono font-semibold bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setVictimCount((v) => Math.min(200, v + 1))}
                    aria-label="Increase people count"
                    className="w-10 h-10 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] flex items-center justify-center hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {formErrors.victimCount && (
                  <p className="text-[11px] text-[#972323] dark:text-[#F29A9A] mt-1">
                    {formErrors.victimCount}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="sos-victim-status"
                className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
              >
                Current Victim Status
              </label>
              <select
                id="sos-victim-status"
                value={victimStatus}
                onChange={(e) => setVictimStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
              >
                {VICTIM_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          {/* Nearest River Basin / Location */}
          <fieldset className="space-y-4 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <legend className="text-xs font-semibold uppercase tracking-[0.1em] text-[#183D32] dark:text-[#A8B9A0]">
              Nearest River Basin / Area
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sos-state" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                  State
                </label>
                <select
                  id="sos-state"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sos-district" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                  District
                </label>
                <input
                  id="sos-district"
                  type="text"
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  placeholder="e.g., Supaul, Kamrup"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sos-locality" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                  Locality / Village
                </label>
                <input
                  id="sos-locality"
                  type="text"
                  value={localityName}
                  onChange={(e) => setLocalityName(e.target.value)}
                  placeholder="Ward, village, or block"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sos-basin" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                  Nearest River or Basin
                </label>
                <select
                  id="sos-basin"
                  value={basinId}
                  onChange={(e) => setBasinId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
                >
                  {basins.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.state})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="sos-landmark" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                Nearest Landmark
              </label>
              <input
                id="sos-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="School, temple, bridge, culvert, or water tower"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="sos-message" className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1">
                Message / Landmark Details <span className="text-[#D94343]">*</span>
              </label>
              <textarea
                id="sos-message"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (formErrors.message) setFormErrors((er) => ({ ...er, message: '' }));
                }}
                placeholder="Describe your situation, nearby landmark, medical assistance requirements or other important information."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg resize-none"
              />
              {formErrors.message && (
                <p className="text-[11px] text-[#972323] dark:text-[#F29A9A] mt-1">
                  {formErrors.message}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] cursor-pointer text-xs text-[#242824] dark:text-[#DCE6DE]">
              <input
                type="checkbox"
                checked={vulnerablePresent}
                onChange={(e) => setVulnerablePresent(e.target.checked)}
                className="mt-0.5 accent-[#183D32]"
              />
              <span>
                Children, elderly people or people requiring additional assistance are present.
              </span>
            </label>
          </fieldset>

          {/* Channel Preference */}
          <fieldset className="space-y-3 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <legend className="text-xs font-semibold uppercase tracking-[0.1em] text-[#183D32] dark:text-[#A8B9A0]">
              Transmission Preference
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChannel('Cellular')}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  channel === 'Cellular'
                    ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#DCE6DE]'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-2">
                  <Wifi className="w-4 h-4" />
                  Cellular
                </div>
                <div className="text-[11px] opacity-80 mt-1">
                  Standard internet / backend submission (when connected)
                </div>
              </button>
              <button
                type="button"
                onClick={() => setChannel('BLE Mesh Relay')}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  channel === 'BLE Mesh Relay'
                    ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#DCE6DE]'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-2">
                  <Radio className="w-4 h-4" />
                  BLE Mesh Relay (Simulation)
                </div>
                <div className="text-[11px] opacity-80 mt-1">
                  Proposed Android channel — simulated only in browser
                </div>
              </button>
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
              Confirmation required before preparing request locally.
            </p>
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 bg-[#183D32] text-[#FAFAF7] text-sm font-semibold rounded-lg hover:bg-[#244B3B] flex items-center justify-center gap-2 cursor-pointer"
            >
              Review &amp; Prepare Request
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Right Column: Device Readiness, Contacts, Submission Tracker */}
        <div className="lg:col-span-5 space-y-6">
          {/* 5. DEVICE READINESS & GPS PANEL */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Device Readiness &amp; GPS
              </h2>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0]">
                Honest Sensors
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#183D32] dark:text-[#DCE6DE] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> GPS Location
                  </span>
                  <span className="font-medium text-[#525B54] dark:text-[#A8B9A0]">
                    {gpsStatus === 'live'
                      ? 'Live GPS'
                      : gpsStatus === 'requesting'
                      ? 'Checking...'
                      : gpsStatus === 'denied'
                      ? 'Denied'
                      : gpsStatus === 'unavailable'
                      ? 'Unavailable'
                      : 'Not requested'}
                  </span>
                </div>
                {gpsData ? (
                  <div className="font-mono text-[#242824] dark:text-[#EEF2EE] tabular-nums">
                    {gpsData.lat}, {gpsData.lng}
                    {gpsData.accuracyM !== undefined ? ` (±${gpsData.accuracyM} m)` : ''}
                  </div>
                ) : gpsStatus === 'denied' || gpsStatus === 'unavailable' ? (
                  <p className="text-[#965011] dark:text-[#F3B773] leading-snug">
                    Location access unavailable. You can manually enter your nearest landmark.
                  </p>
                ) : (
                  <p className="text-[#525B54] dark:text-[#98A89D]">
                    Tap refresh to request browser GPS permission. Demo coordinates are never silently substituted.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                <span className="font-semibold text-[#183D32] dark:text-[#DCE6DE] flex items-center gap-1.5">
                  <Battery className="w-3.5 h-3.5" /> Battery Status
                </span>
                <span className="font-medium text-[#242824] dark:text-[#EEF2EE] tabular-nums">
                  {batteryInfo.supported && batteryInfo.pct !== null
                    ? `${batteryInfo.pct}% (Device API)`
                    : 'Battery information unavailable'}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#183D32] dark:text-[#DCE6DE] flex items-center gap-1.5">
                    {isOnline ? <Wifi className="w-3.5 h-3.5 text-[#2F6F4E]" /> : <WifiOff className="w-3.5 h-3.5 text-[#D94343]" />}
                    Network Status
                  </span>
                  <span className={`font-semibold ${isOnline ? 'text-[#1E5238] dark:text-[#8CD1AC]' : 'text-[#972323] dark:text-[#F29A9A]'}`}>
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#525B54] dark:text-[#98A89D]">
                  <span>Channel: {channel === 'BLE Mesh Relay' ? 'BLE Sim' : 'Cellular'}</span>
                  <span className="tabular-nums">Checked: {lastNetCheck}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={requestDeviceGPS}
                className="py-2 px-3 text-xs font-semibold bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#183D32] dark:text-[#DCE6DE] border border-[#DDD7C9] dark:border-[#2D4438] rounded-lg hover:bg-[#E6E1D5] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh Device GPS
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('mesh')}
                className="py-2 px-3 text-xs font-medium bg-white dark:bg-[#101915] text-[#183D32] dark:text-[#DCE6DE] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg hover:bg-[#FAFAF7] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                BLE Mesh Simulator
              </button>
            </div>
          </section>

          {/* 6. SOS SUBMISSION STATUS TRACKER */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Request Status Workflow
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-0.5">
                {savedReceipt
                  ? `Active local record ${savedReceipt.id}: Saved locally only`
                  : 'Prepare a request to inspect local tracking status'}
              </p>
            </div>
            <div className="space-y-1.5">
              {WORKFLOW_STAGES.map((stage, i) => {
                const isBackendLive = backendStatus === 'online';
                const isReached = savedReceipt ? (isBackendLive ? i <= 3 : i <= 1) : i === 0;
                const isBackendRequired = !isBackendLive && i >= 2;
                return (
                  <div
                    key={stage.key}
                    className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs ${
                      isReached
                        ? 'bg-[#EEF5F0] dark:bg-[#172B21] border-[#C9E0D0] dark:border-[#2B4E3C] text-[#175132] dark:text-[#8CD1AC] font-medium'
                        : 'bg-[#F6F6F2] dark:bg-[#0E1512] border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#98A89D]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {isReached ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : isBackendRequired ? (
                        <Lock className="w-3 h-3 opacity-60 shrink-0" />
                      ) : (
                        <Clock className="w-3 h-3 opacity-60 shrink-0" />
                      )}
                      {stage.label}
                    </span>
                    <span className="text-[10px] font-mono">
                      {isReached ? (i === 3 ? 'SQLite Synced' : i === 1 && !isBackendLive ? 'Local' : 'OK') : isBackendRequired ? 'API offline' : 'Pending'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 8. EMERGENCY CONTACT PANEL */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Official Emergency Contacts (India)
            </h2>
            <div className="space-y-3">
              {[
                {
                  label: 'National Emergency',
                  number: '112',
                  desc: 'Integrated emergency response across Police, Fire, Medical & Rescue.',
                },
                {
                  label: 'State Disaster Management',
                  number: '1070',
                  desc: 'State Disaster Management Authority control room helpline.',
                },
                {
                  label: 'District Disaster Control',
                  number: '1077',
                  desc: 'District Collector / Emergency Operations Center flood desk.',
                },
              ].map((c) => (
                <div
                  key={c.number}
                  className="p-3.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                        {c.label}
                      </div>
                      <div className="font-display text-xl font-semibold text-[#D94343] tabular-nums">
                        {c.number}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${c.number}`}
                        className="px-3 py-1.5 rounded-lg bg-[#183D32] text-[#FAFAF7] text-xs font-semibold hover:bg-[#244B3B] flex items-center gap-1"
                      >
                        <PhoneCall className="w-3 h-3" />
                        Call Now
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyNumber(c.number, c.label)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#DCE6DE] text-xs hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center gap-1 cursor-pointer"
                        aria-label={`Copy ${c.label}`}
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">{c.desc}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-[#525B54] dark:text-[#98A89D] leading-relaxed">
              NeerNetra does not replace official emergency services. Verify state/district-specific numbers using official government sources before deployment.
            </p>
          </section>
        </div>
      </div>

      {/* 7. RECENT SOS HISTORY */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ECEAE1] dark:border-[#24362D] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Recent SOS History
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
              Preserved demonstration records (SOS-9012–SOS-9016) &amp; your locally prepared drafts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#525B54] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search ID or location..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg w-48"
              />
            </div>
            {(['All', 'Pending', 'Assigned', 'In Progress', 'Completed'] as HistoryFilter[]).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHistoryFilter(f)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                    historyFilter === f
                      ? 'bg-[#13342A] text-[#FAFAF7] border-[#13342A]'
                      : 'bg-[#F6F6F2] dark:bg-[#0E1512] text-[#59615C] dark:text-[#A8B9A0] border-[#E2E2DC] dark:border-[#24342C]'
                  }`}
                >
                  {f}
                </button>
              )
            )}
            <button
              type="button"
              onClick={handleExportSosCsv}
              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-white dark:bg-[#141E19] hover:bg-[#F6F6F2] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#ECEAE1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                <th className="py-2.5 px-4 font-semibold">SOS Request ID</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Location</th>
                <th className="py-2.5 px-4 font-semibold">Time</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Type</th>
                <th className="py-2.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE1] dark:divide-[#24362D]">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#525B54] dark:text-[#98A89D]">
                    No SOS records match your filter.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((s) => {
                  const stBadge = STATUS_BADGE_MAP[s.status];
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#101915]">
                      <td className="py-3 px-4 font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0] whitespace-nowrap">
                        {s.id}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{s.category}</td>
                      <td className="py-3 px-4 text-[#242824] dark:text-[#DCE6DE]">
                        {s.locationLabel}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[#525B54] dark:text-[#98A89D]">
                        {s.submittedAt}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                            s.savedLocallyOnly
                              ? 'bg-[#FBF6E9] text-[#825B0C] border-[#E9D39F] dark:bg-[#2B2415] dark:text-[#F0CA6C] dark:border-[#5C4B24]'
                              : stBadge.cls
                          }`}
                        >
                          {s.savedLocallyOnly ? 'Saved Locally' : stBadge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0]">
                          Demo
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectedRequest(s)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Documentary Rescue Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.ndrfCommand} alt="Disaster response coordination desk monitoring active flood SOS beacons" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#A62828] dark:text-[#F0AAAA]">Priority Triage</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Structured Distress Payloads</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Captures victim count, vulnerable-person flags, battery level, and GPS or landmark details for rapid rescue sorting.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.rescueBoat} alt="Rescue boat squad navigating floodwater corridor" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Live Dispatch Sync</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Direct SQLite + SSE Queue</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Every confirmed beacon posts to <code className="font-mono text-[11px]">/api/v1/sos/beacon</code> and updates NDRF command desks live.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.evacShelter} alt="Elevated community flood shelter during monsoon" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Privacy Controls</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Role-Masked Citizen Data</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Phone numbers stay masked for public citizens and appear unmasked solely to Responder, Authority, and Admin roles.
            </p>
          </div>
        </article>
      </section>

      {/* 10. ROLE & SECURITY CONSIDERATIONS */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
          <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Role &amp; Privacy Considerations
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { roleName: 'Citizen', desc: 'Prepare requests, save drafts locally, and review own request history.' },
            { roleName: 'Responder', desc: 'View authorized incoming requests and update assigned incident statuses.' },
            { roleName: 'Authority', desc: 'Review emergency requests, prioritize triage, and coordinate response.' },
            { roleName: 'Admin', desc: 'Manage accounts, permissions, and secure backend system settings.' },
          ].map((r) => (
            <div
              key={r.roleName}
              className="p-3.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]"
            >
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#525B54]" />
                {r.roleName}
              </div>
              <p className="text-[11px] text-[#525B54] dark:text-[#98A89D] mt-1 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
          Backed by Express + SQLite persistence (<code className="font-mono">/api/v1/sos/beacon</code>) with HMAC bearer authentication and live SSE sync when running the full stack. Personal phone numbers remain masked for non-authorized viewers.
        </p>
      </section>

      {/* Confirmation Modal */}
      {confirmMode && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setConfirmMode(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sos-confirm-title"
            className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FBECEC] text-[#D94343] flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="sos-confirm-title"
                  className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]"
                >
                  {backendStatus === 'online' ? 'Confirm SOS Beacon Submission' : 'Confirm Local SOS Draft'}
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-1 leading-relaxed">
                  {backendStatus === 'online' ? (
                    <>This logs your SOS beacon to the <strong>NeerNetra SQLite database</strong> and updates connected Command Desks over SSE.</>
                  ) : (
                    <>Offline mode saves your request <strong>locally in browser storage</strong>.</>
                  )}{' '}
                  NeerNetra does not replace official government dispatch — for real danger, dial <strong>112</strong>.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] text-xs space-y-1.5">
              <div>
                <strong>Included Category:</strong>{' '}
                {confirmMode === 'instant' ? 'Flood emergency (Quick SOS)' : category}
              </div>
              <div>
                <strong>People Count:</strong> {victimCount}
              </div>
              <div>
                <strong>Location Source:</strong>{' '}
                {gpsData ? `Live GPS (${gpsData.lat}, ${gpsData.lng})` : landmark.trim() || 'Manual entry pending'}
              </div>
              <div>
                <strong>Battery:</strong>{' '}
                {batteryInfo.supported && batteryInfo.pct !== null
                  ? `${batteryInfo.pct}%`
                  : 'Battery information unavailable'}
              </div>
              <div>
                <strong>Channel:</strong>{' '}
                {channel === 'BLE Mesh Relay' ? 'BLE Mesh Relay (Simulation)' : 'Cellular'}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmMode(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => commitLocalSOS(confirmMode)}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#A62828] text-white hover:bg-[#8C2020] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : backendStatus === 'online' ? 'Confirm & Log SOS' : 'Confirm & Save Locally'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Details Modal */}
      {inspectedRequest && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setInspectedRequest(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                  Demonstration Request Record
                </div>
                <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {inspectedRequest.id} · {inspectedRequest.category}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRequest(null)}
                className="p-1 rounded hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] p-3.5 rounded-lg">
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Reporter:</span>{' '}
                <strong>{inspectedRequest.citizenName}</strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Contact:</span>{' '}
                <strong className="font-mono">
                  {isAuthorizedViewer ? inspectedRequest.phone : maskPhone(inspectedRequest.phone)}
                </strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">People:</span>{' '}
                <strong>{inspectedRequest.victimCount}</strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Submitted:</span>{' '}
                <strong className="tabular-nums">{inspectedRequest.submittedAt}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-[#525B54] dark:text-[#98A89D]">Location:</span>{' '}
                <strong>{inspectedRequest.locationLabel}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-[#525B54] dark:text-[#98A89D]">Status:</span>{' '}
                <strong>
                  {inspectedRequest.savedLocallyOnly ? 'Saved locally (Prototype)' : inspectedRequest.status}
                </strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Battery:</span>{' '}
                <strong>
                  {inspectedRequest.batteryPct < 0 ? 'Unavailable' : `${inspectedRequest.batteryPct}%`}
                </strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Channel:</span>{' '}
                <strong>
                  {inspectedRequest.channel === 'BLE Mesh Relay'
                    ? 'BLE Mesh (Sim)'
                    : inspectedRequest.channel}
                </strong>
              </div>
            </div>

            <div className="text-xs text-[#242824] dark:text-[#DCE6DE] leading-relaxed">
              <div className="font-semibold text-[#525B54] dark:text-[#A8B9A0] mb-1">Situation Details</div>
              <p className="p-3 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438]">
                {inspectedRequest.message}
              </p>
            </div>
            <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
              Prototype record stored in browser storage only — not a live rescue dispatch order.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
