import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Wifi,
  WifiOff,
  Cpu,
  MapPin,
  Bluetooth,
  BatteryCharging,
  Bell,
  ShieldCheck,
  Smartphone,
  RefreshCw,
  Pause,
  Play,
  ArrowRight,
  AlertTriangle,
  Plus,
  Trash2,
  CloudOff,
  Upload,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PermissionGuidanceModal } from '../components/PermissionGuidanceModal';
import {
  BATTERY_PROFILES,
  LIFECYCLE_STAGES,
  MODULE_INTEGRATION_LINKS,
  PERMISSION_SPECS,
  PLATFORM_COMPARISON_ROWS,
  QUEUE_STATUS_STYLES,
  TIMELINE_STATUS_STYLES,
  detectBrowserCapabilities,
  formatISTNow,
  readRealBatteryStatus,
  type BatteryProfileId,
  type BatteryReading,
  type BrowserCapabilities,
  type DemoQueueRecord,
  type MonitorActivityEvent,
  type MonitorTimelineStatus,
  type PermissionId,
} from '../data/backgroundMonitorData';

const DEMO_QUEUE_KEY = 'neernetra_monitor_demo_queue_v1';

export const BackgroundMonitoringPage: React.FC = () => {
  const { setActiveModule, meshMessages } = usePlatform();

  // Real browser capabilities — never fabricated
  const [caps, setCaps] = useState<BrowserCapabilities>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : false,
    connectionType: 'Checking…',
    geolocationSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
    geolocationPermission: 'unknown',
    notificationsSupported: typeof window !== 'undefined' && 'Notification' in window,
    notificationPermission:
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported',
    bluetoothApiSupported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
    batteryApiSupported: typeof navigator !== 'undefined' && 'getBattery' in navigator,
    deviceMotionSupported: typeof window !== 'undefined' && 'DeviceMotionEvent' in window,
    serviceWorkerSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    localStorageAvailable: true,
    checkedAt: formatISTNow(),
  });
  const [battery, setBattery] = useState<BatteryReading>({
    available: false,
    levelPct: null,
    charging: null,
    note: 'Checking browser Battery Status API…',
  });
  const [refreshing, setRefreshing] = useState(false);

  // User-controlled pause for prototype simulations
  const [simulationPaused, setSimulationPaused] = useState(false);

  // Interactive simulated Android permission states (strictly DEMO — never real Android permissions)
  const [simPermissions, setSimPermissions] = useState<Record<PermissionId, boolean>>({
    ble: false,
    location: false,
    battery: false,
    notifications: false,
  });
  const [reviewedPermissions, setReviewedPermissions] = useState<Record<PermissionId, boolean>>({
    ble: false,
    location: false,
    battery: false,
    notifications: false,
  });
  const [guidanceId, setGuidanceId] = useState<PermissionId | null>(null);

  // Proposed Battery Operating Profile
  const [batteryProfileId, setBatteryProfileId] = useState<BatteryProfileId>('low-power');

  // Offline Continuity demo simulator (never submits real SOS requests!)
  const [simOffline, setSimOffline] = useState(false);
  const [syncingDemo, setSyncingDemo] = useState(false);
  const [lastDemoSyncAt, setLastDemoSyncAt] = useState<string | null>(null);
  const [demoQueue, setDemoQueue] = useState<DemoQueueRecord[]>(() => {
    try {
      const raw = localStorage.getItem(DEMO_QUEUE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Monitoring Activity Timeline
  const [timeline, setTimeline] = useState<MonitorActivityEvent[]>(() => [
    {
      id: `evt-init-${Date.now()}`,
      timestamp: formatISTNow(),
      event: 'Monitoring dashboard initialized in web browser prototype mode.',
      platform: 'Web Browser',
      source: 'NeerNetra Module 11 UI',
      status: 'DEMO',
    },
    {
      id: `evt-ble-${Date.now() + 1}`,
      timestamp: formatISTNow(),
      event: 'Android BLE foreground/relay service marked pending native integration.',
      platform: 'Android Companion (Proposed)',
      source: 'Capability Check',
      status: 'PENDING INTEGRATION',
    },
  ]);

  const appendEvent = useCallback(
    (
      event: string,
      platform: MonitorActivityEvent['platform'],
      source: string,
      status: MonitorTimelineStatus
    ) => {
      setTimeline((prev) => [
        {
          id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: formatISTNow(),
          event,
          platform,
          source,
          status,
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  // Persist demo queue locally
  useEffect(() => {
    try {
      localStorage.setItem(DEMO_QUEUE_KEY, JSON.stringify(demoQueue));
    } catch {
      // ignore
    }
  }, [demoQueue]);

  // Run real capability & battery probes
  const runCapabilityCheck = useCallback(
    async (logEvent = false) => {
      setRefreshing(true);
      const [detectedCaps, bat] = await Promise.all([
        detectBrowserCapabilities(),
        readRealBatteryStatus(),
      ]);
      setCaps(detectedCaps);
      setBattery(bat);
      setRefreshing(false);
      if (logEvent) {
        appendEvent(
          `Browser capability check refreshed (navigator.onLine: ${detectedCaps.online ? 'true' : 'false'}, notifications: ${detectedCaps.notificationPermission}).`,
          'Web Browser',
          'Browser APIs',
          detectedCaps.online ? 'AVAILABLE' : 'UNAVAILABLE'
        );
      }
    },
    [appendEvent]
  );

  useEffect(() => {
    void runCapabilityCheck(false);
  }, [runCapabilityCheck]);

  // Listen for genuine browser online/offline transitions
  useEffect(() => {
    const onOnline = () => {
      setCaps((prev) => ({ ...prev, online: true, checkedAt: formatISTNow() }));
      appendEvent(
        'Browser reported network connectivity returned (backend reachability unverified).',
        'Web Browser',
        'window online event',
        'AVAILABLE'
      );
    };
    const onOffline = () => {
      setCaps((prev) => ({ ...prev, online: false, checkedAt: formatISTNow() }));
      appendEvent(
        'Browser reported offline state.',
        'Web Browser',
        'window offline event',
        'UNAVAILABLE'
      );
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [appendEvent]);

  const toggleSimPermission = (id: PermissionId) => {
    if (simulationPaused) return;
    setSimPermissions((prev) => {
      const next = !prev[id];
      appendEvent(
        `DEMO readiness toggle for "${PERMISSION_SPECS[id].title}" set to ${next ? 'Simulated Granted' : 'Not Granted'}. Not an actual Android permission.`,
        'Simulation',
        'Permission Checklist',
        'DEMO'
      );
      return { ...prev, [id]: next };
    });
    setReviewedPermissions((prev) => ({ ...prev, [id]: true }));
  };

  const openGuidance = (id: PermissionId) => {
    setGuidanceId(id);
    setReviewedPermissions((prev) => ({ ...prev, [id]: true }));
  };

  const selectedProfile = useMemo(
    () => BATTERY_PROFILES.find((p) => p.id === batteryProfileId) || BATTERY_PROFILES[0],
    [batteryProfileId]
  );

  const pendingMeshDemoCount = useMemo(
    () => meshMessages.filter((m) => !m.syncedToServer).length,
    [meshMessages]
  );

  const pendingDemoQueueCount = useMemo(
    () => demoQueue.filter((q) => q.status === 'LOCAL ONLY' || q.status === 'QUEUED' || q.status === 'SYNC FAILED').length,
    [demoQueue]
  );

  // Readiness summary derived strictly from reviewed/simulated states + unavailable native states
  const readinessSummary = useMemo(() => {
    const ids: PermissionId[] = ['ble', 'location', 'battery', 'notifications'];
    const reviewed = ids.filter((id) => reviewedPermissions[id]).length;
    const simulatedGranted = ids.filter((id) => simPermissions[id]).length;
    const unavailableInWeb =
      (caps.bluetoothApiSupported ? 0 : 1) +
      1 + // background location always unavailable in web
      1 + // battery optimization control always unavailable in web
      (caps.notificationsSupported ? 0 : 1);
    return {
      total: ids.length,
      reviewed,
      simulatedGranted,
      unavailableInWeb,
      nativeServicesConnected: 0,
    };
  }, [reviewedPermissions, simPermissions, caps]);

  // Offline Continuity simulation actions
  const handleAddDemoReport = () => {
    if (simulationPaused) return;
    const id = `DMQ-${Math.floor(1000 + Math.random() * 9000)}`;
    const record: DemoQueueRecord = {
      id,
      title: `Demo Preparedness Check-In (${selectedProfile.name})`,
      createdAt: formatISTNow(),
      status: simOffline || !caps.online ? 'LOCAL ONLY' : 'QUEUED',
      isDemo: true,
      note: 'Stored strictly in browser localStorage for simulation. Not an SOS submission.',
    };
    setDemoQueue((prev) => [record, ...prev.slice(0, 7)]);
    appendEvent(
      `Demo report ${id} added to local queue (${record.status}). No real SOS sent.`,
      'Simulation',
      'Offline Continuity Demo',
      'DEMO'
    );
  };

  const handleToggleSimOffline = () => {
    if (simulationPaused) return;
    setSimOffline((prev) => {
      const next = !prev;
      appendEvent(
        next
          ? 'Simulated connectivity loss active. Eligible demo reports held locally.'
          : 'Simulated connectivity recovery triggered. Demo queue eligible for mock sync sequence.',
        'Simulation',
        'Offline Continuity Demo',
        next ? 'RESTRICTED' : 'DEMO'
      );
      return next;
    });
  };

  const handleRunSyncSimulation = () => {
    if (simulationPaused || syncingDemo || simOffline) return;
    if (pendingDemoQueueCount === 0) {
      appendEvent(
        'Sync simulation skipped — no pending demo records in local queue.',
        'Simulation',
        'Offline Continuity Demo',
        'DEMO'
      );
      return;
    }
    setSyncingDemo(true);
    setDemoQueue((prev) =>
      prev.map((q) =>
        q.status === 'LOCAL ONLY' || q.status === 'QUEUED' || q.status === 'SYNC FAILED'
          ? { ...q, status: 'SYNCING' }
          : q
      )
    );
    window.setTimeout(() => {
      const ts = formatISTNow();
      setDemoQueue((prev) =>
        prev.map((q) =>
          q.status === 'SYNCING'
            ? {
                ...q,
                status: 'DEMO',
                note: `Simulated sync sequence completed at ${ts} (no backend server connected).`,
              }
            : q
        )
      );
      setLastDemoSyncAt(ts);
      setSyncingDemo(false);
      appendEvent(
        'Synchronization simulation completed. Marked DEMO — no real backend acknowledgment occurred.',
        'Simulation',
        'Offline Continuity Demo',
        'DEMO'
      );
    }, 900);
  };

  const handleClearDemoQueue = () => {
    setDemoQueue([]);
    try {
      localStorage.removeItem(DEMO_QUEUE_KEY);
    } catch {
      // ignore
    }
    appendEvent('Local demo queue cleared.', 'Simulation', 'Offline Continuity Demo', 'DEMO');
  };

  const effectiveOnlineLabel = simOffline
    ? 'Simulated Offline'
    : caps.online
    ? 'Browser Reports Online'
    : 'Offline';

  return (
    <div className="space-y-10 pb-12">
      {/* 1. HEADER & MODULE INTRODUCTION */}
      <section className="space-y-5 pb-6 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <div className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] tracking-wide">
              MODULE 11 · ANDROID COMPANION READINESS · PROPOSED DESIGN
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight leading-tight">
              Background Monitoring
            </h1>
            <p className="text-sm sm:text-base text-[#525B54] dark:text-[#C5D1C7] leading-relaxed max-w-2xl">
              Understand how NeerNetra prepares citizen devices for emergency alerts, offline
              reporting, and location-aware assistance while respecting Android permissions and
              battery limitations.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-[#92400E] dark:text-[#FCD34D]">
                WEB PROTOTYPE · ANDROID SERVICES NOT CONNECTED
              </span>
              {simulationPaused && (
                <>
                  <span aria-hidden="true" className="text-[#B8B4A7]">·</span>
                  <span className="font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                    SIMULATION PAUSED
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-[#525B54] dark:text-[#96A69A] leading-relaxed max-w-2xl">
              This dashboard demonstrates the proposed background-monitoring workflow. Persistent
              background operation requires a separately developed and installed native Android
              companion application.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void runCapabilityCheck(true)}
              disabled={refreshing}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
            <button
              type="button"
              onClick={() => {
                setSimulationPaused((prev) => {
                  const next = !prev;
                  appendEvent(
                    next
                      ? 'Demo simulation controls paused by user.'
                      : 'Demo simulation controls resumed by user.',
                    'Web Browser',
                    'User Control',
                    'DEMO'
                  );
                  return next;
                });
              }}
              className={`px-4 py-2.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                simulationPaused
                  ? 'bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B]'
                  : 'border border-[#E7E8E1] dark:border-[#2E4539] bg-[#F0EDE5] dark:bg-[#16221C] text-[#242824] dark:text-[#EEF2EE] hover:bg-[#E2DDD0] dark:hover:bg-[#1F3128]'
              }`}
            >
              {simulationPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {simulationPaused ? 'Resume Simulation' : 'Pause Simulation'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. DEVICE READINESS OVERVIEW (4 CARDS) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* A. Monitoring Service */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <span className="font-medium flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8B9A0]" />
                Monitoring Service
              </span>
              <span className="font-semibold text-[#525B54] dark:text-[#A8B9A0]">DEMO</span>
            </div>
            <div className="text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Prototype Ready
            </div>
            <dl className="space-y-1.5 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Platform</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE] font-medium">Web Browser</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Native Service</dt>
                <dd className="text-[#B91C1C] dark:text-[#FCA5A5] font-medium">Not Connected</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Background Exec.</dt>
                <dd className="text-[#92400E] dark:text-[#FCD34D] font-medium text-right">Not Available</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Last Update</dt>
                <dd className="font-mono tabular-nums text-[#242824] dark:text-[#C5D1C7]">{caps.checkedAt}</dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            NeerNetra&apos;s proposed Android monitoring service will coordinate alert
            synchronization, scheduled preparedness checks, and supported BLE discovery tasks.
          </p>
        </article>

        {/* B. Network Connectivity */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <span className="font-medium flex items-center gap-1.5">
                {caps.online && !simOffline ? (
                  <Wifi className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#FCA5A5]" />
                )}
                Network Connectivity
              </span>
              <span className="font-semibold text-[#166534] dark:text-[#86EFAC]">
                {simOffline ? 'DEMO' : 'BROWSER'}
              </span>
            </div>
            <div
              className={`text-lg font-semibold ${
                caps.online && !simOffline
                  ? 'text-[#166534] dark:text-[#86EFAC]'
                  : 'text-[#B91C1C] dark:text-[#FCA5A5]'
              }`}
            >
              {effectiveOnlineLabel}
            </div>
            <dl className="space-y-1.5 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Connection Type</dt>
                <dd className="font-mono text-[#242824] dark:text-[#EEF2EE] text-right">
                  {caps.connectionType}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Pending Local</dt>
                <dd className="font-mono tabular-nums text-[#242824] dark:text-[#EEF2EE]">
                  {pendingDemoQueueCount + pendingMeshDemoCount} demo
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Last Real Sync</dt>
                <dd className="text-[#64748B] dark:text-[#94A3B8]">Unavailable</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Queue Status</dt>
                <dd className="font-medium text-[#242824] dark:text-[#C5D1C7]">
                  {pendingDemoQueueCount > 0 ? 'Pending (Demo)' : 'Local Demo'}
                </dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            When connectivity becomes unavailable, the application can retain eligible reports
            locally. Browser online flags do not prove backend reachability.
          </p>
        </article>

        {/* C. Sensor Polling Budget */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <span className="font-medium flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8B9A0]" />
                Sensor Polling Budget
              </span>
              <span className="font-semibold text-[#525B54] dark:text-[#A8B9A0]">PROPOSED</span>
            </div>
            <div className="text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              {selectedProfile.name}
            </div>
            <dl className="space-y-1.5 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Motion API</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE] font-medium">
                  {caps.deviceMotionSupported ? 'Browser Supported' : 'Unsupported'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Strategy</dt>
                <dd className="text-[#242824] dark:text-[#C5D1C7] text-right">
                  {selectedProfile.samplingStrategy}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Battery Impact</dt>
                <dd className="text-[#64748B] dark:text-[#94A3B8]">Not measured</dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Sensor sampling should be conservative and event-driven. Actual polling intervals
            depend on device hardware, Android restrictions, and application state.
          </p>
        </article>

        {/* D. Background Location */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <span className="font-medium flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8B9A0]" />
                Background Location
              </span>
              <span className="font-semibold text-[#92400E] dark:text-[#FCD34D]">RESTRICTED</span>
            </div>
            <div className="text-lg font-semibold text-[#92400E] dark:text-[#FCD34D] capitalize">
              {caps.geolocationPermission === 'granted'
                ? 'Foreground Only'
                : caps.geolocationPermission === 'denied'
                ? 'Denied'
                : caps.geolocationPermission === 'unsupported'
                ? 'Unsupported'
                : 'Not Requested'}
            </div>
            <dl className="space-y-1.5 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Background Track</dt>
                <dd className="text-[#B91C1C] dark:text-[#FCA5A5] font-medium">Not Available</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Accuracy</dt>
                <dd className="text-[#64748B] dark:text-[#94A3B8]">Unavailable</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Emergency Session</dt>
                <dd className="text-[#242824] dark:text-[#C5D1C7]">No</dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Background location may support updates only during an explicitly initiated emergency
            session in the native Android application, subject to OS policies.
          </p>
        </article>
      </section>

      {/* 3. INTERACTIVE PERMISSION READINESS CHECKLIST */}
      <section className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Android Permission Readiness
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
              Understand the permissions required by the proposed Android companion application.
              Permission availability and service readiness are separate states.
            </p>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl px-4 py-3 text-xs shrink-0">
            <div>
              <div className="text-[#525B54] dark:text-[#96A69A]">Reviewed</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                {readinessSummary.reviewed}/{readinessSummary.total}
              </div>
            </div>
            <div>
              <div className="text-[#525B54] dark:text-[#96A69A]">Demo Granted</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#525B54] dark:text-[#C5D1C7]">
                {readinessSummary.simulatedGranted}
              </div>
            </div>
            <div>
              <div className="text-[#525B54] dark:text-[#96A69A]">Web Unavail.</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#92400E] dark:text-[#FCD34D]">
                {readinessSummary.unavailableInWeb}
              </div>
            </div>
            <div>
              <div className="text-[#525B54] dark:text-[#96A69A]">Native Conn.</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                0
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* A. Nearby Devices – BLE */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
                  <Bluetooth className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-semibold">{PERMISSION_SPECS.ble.title}</h3>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] shrink-0 cursor-pointer">
                  <span>DEMO</span>
                  <input
                    type="checkbox"
                    checked={simPermissions.ble}
                    disabled={simulationPaused}
                    onChange={() => toggleSimPermission('ble')}
                    className="w-4 h-4 accent-[#183D32] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Simulate BLE permission readiness"
                  />
                </label>
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                {PERMISSION_SPECS.ble.shortPurpose}
              </p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Demo State</dt>
                <dd className="text-right font-medium text-[#242824] dark:text-[#EEF2EE]">
                  {simPermissions.ble ? 'Simulated Granted (DEMO)' : 'Not Granted'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Android Compat.</dt>
                <dd className="text-right text-[#242824] dark:text-[#C5D1C7]">Android 12+ split perms</dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Web Bluetooth API</dt>
                <dd className="text-right text-[#242824] dark:text-[#C5D1C7]">
                  {caps.bluetoothApiSupported ? 'API Exposed (fg only)' : 'Unavailable'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Bluetooth Radio</dt>
                <dd className="text-right text-[#64748B] dark:text-[#94A3B8]">Unknown</dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Native Integration</dt>
                <dd className="text-right font-medium text-[#92400E] dark:text-[#FCD34D]">Pending</dd>
              </dl>
            </div>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                Permission does not create live multi-hop BLE mesh.
              </span>
              <button
                type="button"
                onClick={() => openGuidance('ble')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors whitespace-nowrap cursor-pointer"
              >
                {PERMISSION_SPECS.ble.buttonLabel}
              </button>
            </div>
          </div>

          {/* B. Background Location */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-semibold">{PERMISSION_SPECS.location.title}</h3>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] shrink-0 cursor-pointer">
                  <span>DEMO</span>
                  <input
                    type="checkbox"
                    checked={simPermissions.location}
                    disabled={simulationPaused}
                    onChange={() => toggleSimPermission('location')}
                    className="w-4 h-4 accent-[#183D32] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Simulate background location readiness"
                  />
                </label>
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                {PERMISSION_SPECS.location.shortPurpose}
              </p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Foreground Perm.</dt>
                <dd className="text-right text-[#242824] dark:text-[#EEF2EE] capitalize">
                  {caps.geolocationPermission}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Background Perm.</dt>
                <dd className="text-right font-medium text-[#242824] dark:text-[#EEF2EE]">
                  {simPermissions.location ? 'Simulated (DEMO)' : 'Not Available'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Location Services</dt>
                <dd className="text-right text-[#242824] dark:text-[#C5D1C7]">
                  {caps.geolocationSupported ? 'Browser API Present' : 'Unsupported'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Native Impl.</dt>
                <dd className="text-right font-medium text-[#92400E] dark:text-[#FCD34D]">Pending</dd>
              </dl>
            </div>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                Never requested during routine onboarding.
              </span>
              <button
                type="button"
                onClick={() => openGuidance('location')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors whitespace-nowrap cursor-pointer"
              >
                {PERMISSION_SPECS.location.buttonLabel}
              </button>
            </div>
          </div>

          {/* C. Battery Optimization */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
                  <BatteryCharging className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-semibold">{PERMISSION_SPECS.battery.title}</h3>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] shrink-0 cursor-pointer">
                  <span>DEMO</span>
                  <input
                    type="checkbox"
                    checked={simPermissions.battery}
                    disabled={simulationPaused}
                    onChange={() => toggleSimPermission('battery')}
                    className="w-4 h-4 accent-[#183D32] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Simulate battery optimization review"
                  />
                </label>
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                {PERMISSION_SPECS.battery.shortPurpose}
              </p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Optimization Status</dt>
                <dd className="text-right font-medium text-[#242824] dark:text-[#EEF2EE]">
                  {simPermissions.battery ? 'Simulated Exempt (DEMO)' : 'Unknown'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">OEM Battery Mgr.</dt>
                <dd className="text-right text-[#64748B] dark:text-[#94A3B8]">Device-specific</dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Exec. Reliability</dt>
                <dd className="text-right text-[#64748B] dark:text-[#94A3B8]">Not Tested</dd>
              </dl>
            </div>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                No silent exemptions — user controls OS settings.
              </span>
              <button
                type="button"
                onClick={() => openGuidance('battery')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors whitespace-nowrap cursor-pointer"
              >
                {PERMISSION_SPECS.battery.buttonLabel}
              </button>
            </div>
          </div>

          {/* D. Notifications */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
                  <Bell className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-semibold">{PERMISSION_SPECS.notifications.title}</h3>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] shrink-0 cursor-pointer">
                  <span>DEMO</span>
                  <input
                    type="checkbox"
                    checked={simPermissions.notifications}
                    disabled={simulationPaused}
                    onChange={() => toggleSimPermission('notifications')}
                    className="w-4 h-4 accent-[#183D32] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Simulate notification permission readiness"
                  />
                </label>
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                {PERMISSION_SPECS.notifications.shortPurpose}
              </p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
                <dt className="text-[#525B54] dark:text-[#96A69A]">Browser Permission</dt>
                <dd className="text-right font-medium text-[#242824] dark:text-[#EEF2EE] capitalize">
                  {caps.notificationPermission}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Demo State</dt>
                <dd className="text-right text-[#242824] dark:text-[#C5D1C7]">
                  {simPermissions.notifications ? 'Simulated Enabled (DEMO)' : 'Not Enabled'}
                </dd>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Alert Channels</dt>
                <dd className="text-right text-[#92400E] dark:text-[#FCD34D]">Pending Native App</dd>
              </dl>
            </div>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                Depends on OS permission &amp; Do Not Disturb rules.
              </span>
              <button
                type="button"
                onClick={() => openGuidance('notifications')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors whitespace-nowrap cursor-pointer"
              >
                {PERMISSION_SPECS.notifications.buttonLabel}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. BACKGROUND MONITORING LIFECYCLE */}
      <section className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Background Monitoring Lifecycle
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Proposed five-stage workflow balancing preparedness, offline resilience, and Android
            execution limits.
          </p>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-5 gap-4">
          {LIFECYCLE_STAGES.map((stage, idx) => (
            <div
              key={stage.step}
              className="relative bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0]">
                  Stage {stage.step}
                </span>
                {idx < LIFECYCLE_STAGES.length - 1 && (
                  <ArrowRight
                    className="hidden md:block w-3.5 h-3.5 text-[#A8B9A0] dark:text-[#4F6658]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                {stage.title}
              </h3>
              <ul className="space-y-1.5 text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed flex-1">
                {stage.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-1.5">
                    <span className="text-[#A8B9A0] mt-0.5" aria-hidden="true">·</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                {stage.platformTag}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. BATTERY INTELLIGENCE & 6. OFFLINE CONTINUITY */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        {/* Battery Intelligence */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Battery Intelligence
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
                Proposed operating profiles — selecting a profile here does not control device
                battery settings.
              </p>
            </div>
            <div className="text-right text-xs shrink-0">
              <div className="text-[#525B54] dark:text-[#96A69A]">Device Battery</div>
              <div className="font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                {battery.available && battery.levelPct !== null
                  ? `${battery.levelPct}%${battery.charging ? ' · Charging' : ''}`
                  : 'Unavailable'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-[#F0EDE5] dark:bg-[#101915] rounded-lg">
            {BATTERY_PROFILES.map((prof) => (
              <button
                key={prof.id}
                type="button"
                onClick={() => {
                  setBatteryProfileId(prof.id);
                  appendEvent(
                    `Previewed proposed battery profile: ${prof.name}. No hardware settings modified.`,
                    'Simulation',
                    'Battery Intelligence',
                    'DEMO'
                  );
                }}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  batteryProfileId === prof.id
                    ? 'bg-white dark:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                    : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-[#EEF2EE]'
                }`}
              >
                {prof.name.replace(' Mode', '')}
              </button>
            ))}
          </div>

          <div className="space-y-3 text-xs flex-1">
            <div>
              <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                {selectedProfile.name}
                <span className="mx-2 text-[#B8B4A7]" aria-hidden="true">·</span>
                <span className="font-normal text-[#525B54] dark:text-[#A8B9A0]">
                  {selectedProfile.samplingStrategy}
                </span>
              </div>
              <p className="text-[#525B54] dark:text-[#C5D1C7] mt-1 leading-relaxed">
                {selectedProfile.summary}
              </p>
            </div>
            <ul className="space-y-1.5 text-[#242824] dark:text-[#EEF2EE]">
              {selectedProfile.behaviors.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8B9A0] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-lg bg-[#F0EDE5] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#A8B9A0] leading-relaxed space-y-1">
            <p>{selectedProfile.caveat}</p>
            <p>{battery.note}</p>
          </div>
        </div>

        {/* Offline Continuity & Local Queue Simulator */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Offline Continuity
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              When network connectivity is interrupted, eligible reports may be stored locally and
              synchronized when a connection returns. Offline BLE communication requires the native
              Android companion app.
            </p>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-[#E7E8E1] dark:border-[#24362D] text-xs">
            <div>
              <dt className="text-[#525B54] dark:text-[#96A69A]">Network</dt>
              <dd className="font-medium text-[#242824] dark:text-[#EEF2EE] mt-0.5">
                {simOffline ? 'Sim. Offline' : caps.online ? 'Browser Online' : 'Offline'}
              </dd>
            </div>
            <div>
              <dt className="text-[#525B54] dark:text-[#96A69A]">Pending Demo</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                {pendingDemoQueueCount}
              </dd>
            </div>
            <div>
              <dt className="text-[#525B54] dark:text-[#96A69A]">BLE Companion</dt>
              <dd className="font-medium text-[#92400E] dark:text-[#FCD34D] mt-0.5">Not Connected</dd>
            </div>
            <div>
              <dt className="text-[#525B54] dark:text-[#96A69A]">Last Real Sync</dt>
              <dd className="text-[#64748B] dark:text-[#94A3B8] mt-0.5">Unavailable</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#525B54] dark:text-[#96A69A]">Last Demo Simulation</dt>
              <dd className="font-mono tabular-nums text-[#242824] dark:text-[#C5D1C7] mt-0.5">
                {lastDemoSyncAt || 'Not run yet'}
              </dd>
            </div>
          </dl>

          {/* Simulated Offline Test Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={simulationPaused}
              onClick={handleToggleSimOffline}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <CloudOff className="w-3.5 h-3.5" />
              {simOffline ? 'Simulate Recovery' : 'Simulate Connection Loss'}
            </button>
            <button
              type="button"
              disabled={simulationPaused}
              onClick={handleAddDemoReport}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Demo Report
            </button>
            <button
              type="button"
              disabled={simulationPaused || syncingDemo || simOffline || pendingDemoQueueCount === 0}
              onClick={handleRunSyncSimulation}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[#183D32]/30 dark:border-[#A8B9A0]/35 bg-[#E8F0E7]/60 dark:bg-[#1A2B22] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#E8F0E7] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              {syncingDemo ? 'Simulating…' : 'Simulate Sync'}
            </button>
            {demoQueue.length > 0 && (
              <button
                type="button"
                onClick={handleClearDemoQueue}
                className="px-3 py-2 text-xs font-medium rounded-lg text-[#525B54] hover:text-[#B91C1C] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {/* Demo Queue List */}
          <div className="flex-1 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] divide-y divide-[#E7E8E1] dark:divide-[#24362D] max-h-[210px] overflow-y-auto">
            {demoQueue.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#525B54] dark:text-[#96A69A]">
                Local demo queue is empty. Use &ldquo;Add Demo Report&rdquo; above to test offline
                queueing without sending any real SOS request.
              </div>
            ) : (
              demoQueue.map((item) => (
                <div key={item.id} className="px-4 py-3 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#242824] dark:text-[#EEF2EE] truncate">
                      {item.title}
                    </span>
                    <span className={`font-semibold shrink-0 ${QUEUE_STATUS_STYLES[item.status]}`}>
                      {item.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[11px] text-[#525B54] dark:text-[#96A69A]">
                    <span>{item.id} · {item.createdAt}</span>
                    <span>DEMO ONLY</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 7. MONITORING ACTIVITY TIMELINE */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Monitoring Activity Timeline
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Actual browser events and explicitly labeled DEMO simulations recorded during this
              session.
            </p>
          </div>
          <span className="text-[11px] text-[#525B54] dark:text-[#96A69A] font-mono tabular-nums">
            {timeline.length} entries
          </span>
        </div>

        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-[#F0EDE5]/70 dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Platform</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
              {timeline.map((evt) => (
                <tr key={evt.id}>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {evt.timestamp}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[#242824] dark:text-[#EEF2EE]">{evt.event}</td>
                  <td className="px-4 py-2.5 text-[#525B54] dark:text-[#C5D1C7] whitespace-nowrap">
                    {evt.platform}
                  </td>
                  <td className="px-4 py-2.5 text-[#525B54] dark:text-[#96A69A] whitespace-nowrap">
                    {evt.source}
                  </td>
                  <td className={`px-4 py-2.5 font-semibold text-right whitespace-nowrap ${TIMELINE_STATUS_STYLES[evt.status]}`}>
                    {evt.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 8. WEB VS NATIVE ANDROID & PLATFORM LIMITATIONS */}
      <section className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Web vs Native Android
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Clear boundary between the current browser prototype and the proposed Kotlin Android
            companion application.
          </p>
        </div>

        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="bg-[#F0EDE5]/70 dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
              <tr>
                <th className="px-5 py-3 font-medium">Capability</th>
                <th className="px-5 py-3 font-medium">Web Prototype (Current)</th>
                <th className="px-5 py-3 font-medium">Proposed Native Android App</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
              {PLATFORM_COMPARISON_ROWS.map((row) => (
                <tr key={row.capability}>
                  <td className="px-5 py-3.5 font-semibold text-[#183D32] dark:text-[#EEF2EE] whitespace-nowrap">
                    {row.capability}
                  </td>
                  <td className="px-5 py-3.5 text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                    {row.web}
                  </td>
                  <td className="px-5 py-3.5 text-[#242824] dark:text-[#EEF2EE] leading-relaxed">
                    {row.android}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {[
            {
              title: 'Android Version & OEM Limits',
              body: 'Foreground service types, BLE runtime permissions, and Doze enforcement change across Android versions and device manufacturers. An Android foreground service does not bypass all OS restrictions.',
            },
            {
              title: 'Proposed Native Architecture',
              body: 'Kotlin companion app using WorkManager for eligible deferrable tasks, justified foreground services only when active, Fused Location Provider, Notification Channels, and idempotent API sync.',
            },
            {
              title: 'Privacy & Data Minimization',
              body: 'Contextually request permissions, avoid unnecessary background location tracking or personal location logging, secure locally queued records, and always allow users to pause monitoring.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="p-4 rounded-xl bg-[#F0EDE5]/70 dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] space-y-1.5"
            >
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                {card.title}
              </div>
              <p className="text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9. CROSS-MODULE INTEGRATION */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Cross-Module Integration
          </h2>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
            How the proposed Android companion connects with the NeerNetra ecosystem.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MODULE_INTEGRATION_LINKS.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => setActiveModule(item.target)}
              className="text-left p-4 rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#183D32]/50 dark:hover:border-[#A8B9A0]/50 transition-colors space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#525B54] dark:text-[#A8B9A0]">
                  Module {item.num}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#525B54] dark:text-[#A8B9A0]" />
              </div>
              <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                {item.title}
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                {item.detail}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 10. FINAL SAFETY & TRUST NOTICE */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Battery Budget Target (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">&lt; 5% Impact</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Passive BLE scanning &amp; Android Doze bypass logic.</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Siren Penetration (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">DND Bypass</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Full-screen lock alerts &amp; looping sirens during flash floods.</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Auto-SOS Fail-Safe (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">15% Battery Save</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Dispatches last GPS before device power-off (native APK).</p>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2211] border border-[#FDE68A] dark:border-[#5C491D] flex items-start gap-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1.5 leading-relaxed">
            <div className="font-semibold">Safety &amp; Transparency Notice</div>
            <p>
              Background monitoring depends on device compatibility, Android permissions, battery
              settings, and operating-system restrictions. The current NeerNetra web prototype
              demonstrates the proposed workflow but does not provide persistent Android background
              services, guaranteed BLE relaying, or locked-screen GPS tracking. Emergency
              communication and report delivery must always display their actual confirmation
              status.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0] pt-2">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
            Browser APIs checked {caps.checkedAt}
            <span aria-hidden="true">·</span>
            Service Worker: {caps.serviceWorkerSupported ? 'Supported' : 'Unsupported'}
            <span aria-hidden="true">·</span>
            Local Storage: {caps.localStorageAvailable ? 'Available' : 'Unavailable'}
          </span>
          <span className="font-display font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            NeerNetra – Predict. Protect. Prepare.
          </span>
        </div>

        <div className="text-[11px] text-[#525B54] dark:text-[#96A69A] flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0" />
          Team CipherNova · Module 11 UI demonstrates proposed Android companion behavior without fabricating native telemetry.
        </div>
      </section>

      <PermissionGuidanceModal
        spec={guidanceId ? PERMISSION_SPECS[guidanceId] : null}
        onClose={() => setGuidanceId(null)}
      />
    </div>
  );
};
