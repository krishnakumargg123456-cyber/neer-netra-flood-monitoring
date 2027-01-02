import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Wifi,
  WifiOff,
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
  Plus,
  Trash2,
  CloudOff,
  Upload,
  CheckCircle2,
  Clock,
  Info,
  Home,
  ChevronRight,
  Download,
  Server,
  LocateFixed,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../data/apiClient';
import { PHOTO_ASSETS } from '../data/neernetraData';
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

interface HealthSnapshot {
  ok: boolean;
  latencyMs: number;
  uptimeSec: number;
  sseClients: number;
  dbSizeKb: number;
  checkedAt: string;
}

export const BackgroundMonitoringPage: React.FC = () => {
  const { setActiveModule, meshMessages, backendStatus, sseConnected, addActivityLog } = usePlatform();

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
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [gpsTestResult, setGpsTestResult] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [simulationPaused, setSimulationPaused] = useState(false);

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
  const [batteryProfileId, setBatteryProfileId] = useState<BatteryProfileId>('low-power');

  const [simOffline, setSimOffline] = useState(false);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastSyncMode, setLastSyncMode] = useState<'server' | 'demo' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);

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

  const [timeline, setTimeline] = useState<MonitorActivityEvent[]>(() => [
    {
      id: `evt-init-${Date.now()}`,
      timestamp: formatISTNow(),
      event: 'Background readiness monitor initialized in web browser session.',
      platform: 'Web Browser',
      source: 'Module 11 Watchdog',
      status: 'AVAILABLE',
    },
    {
      id: `evt-ble-${Date.now() + 1}`,
      timestamp: formatISTNow(),
      event: 'Native Android BLE foreground service awaits companion APK installation.',
      platform: 'Android Companion (Proposed)',
      source: 'Capability Check',
      status: 'PENDING INTEGRATION',
    },
  ]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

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
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_QUEUE_KEY, JSON.stringify(demoQueue));
    } catch {
      // ignore
    }
  }, [demoQueue]);

  const pingBackendHealth = useCallback(async () => {
    if (backendStatus === 'offline') {
      setHealth(null);
      return null;
    }
    const res = await apiRequest<{
      ok: boolean;
      uptimeSec: number;
      sseClients: number;
      database?: { sizeKb?: number };
    }>('/api/v1/health', { timeoutMs: 3500 });
    if (res.ok && res.data?.ok) {
      const snap: HealthSnapshot = {
        ok: true,
        latencyMs: res.latencyMs,
        uptimeSec: res.data.uptimeSec,
        sseClients: res.data.sseClients,
        dbSizeKb: res.data.database?.sizeKb ?? 0,
        checkedAt: formatISTNow(),
      };
      setHealth(snap);
      return snap;
    }
    setHealth(null);
    return null;
  }, [backendStatus]);

  const runCapabilityCheck = useCallback(
    async (logEvent = false) => {
      setRefreshing(true);
      const [detectedCaps, bat, h] = await Promise.all([
        detectBrowserCapabilities(),
        readRealBatteryStatus(),
        pingBackendHealth(),
      ]);
      setCaps(detectedCaps);
      setBattery(bat);
      setRefreshing(false);
      if (logEvent) {
        appendEvent(
          `Status refreshed — online: ${detectedCaps.online}, API: ${h ? `${h.latencyMs}ms` : 'offline'}, notifications: ${detectedCaps.notificationPermission}.`,
          'Web Browser',
          'Browser + API Health',
          h ? 'SERVER ACKNOWLEDGED' : detectedCaps.online ? 'AVAILABLE' : 'UNAVAILABLE'
        );
      }
    },
    [appendEvent, pingBackendHealth]
  );

  useEffect(() => {
    void runCapabilityCheck(false);
  }, [runCapabilityCheck]);

  useEffect(() => {
    const onOnline = () => {
      setCaps((prev) => ({ ...prev, online: true, checkedAt: formatISTNow() }));
      appendEvent('Browser connectivity restored; re-checking API reachability.', 'Web Browser', 'online event', 'AVAILABLE');
      void pingBackendHealth();
    };
    const onOffline = () => {
      setCaps((prev) => ({ ...prev, online: false, checkedAt: formatISTNow() }));
      setHealth(null);
      appendEvent('Browser reported offline — queued records held locally.', 'Web Browser', 'offline event', 'UNAVAILABLE');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [appendEvent, pingBackendHealth]);

  const handleTestBrowserNotification = async () => {
    if (!caps.notificationsSupported) {
      showToast('Browser Notification API unsupported.');
      return;
    }
    try {
      let perm = Notification.permission;
      if (perm === 'default') perm = await Notification.requestPermission();
      setCaps((prev) => ({ ...prev, notificationPermission: perm }));
      setReviewedPermissions((prev) => ({ ...prev, notifications: true }));
      if (perm === 'granted') {
        new Notification('NeerNetra Watchdog Test', {
          body: 'Browser alert channel verified. Native DND bypass runs on the Android companion.',
        });
        appendEvent('Browser test notification delivered successfully.', 'Web Browser', 'Notification API', 'AVAILABLE');
        showToast('Test notification sent.');
      } else {
        appendEvent(`Notification permission ${perm}.`, 'Web Browser', 'Notification API', 'RESTRICTED');
        showToast(`Notification permission is ${perm}.`);
      }
    } catch {
      showToast('Unable to trigger browser notification.');
    }
  };

  const handleTestForegroundGps = () => {
    if (!caps.geolocationSupported) {
      setGpsTestResult('Geolocation unsupported');
      return;
    }
    setGpsTestResult('Requesting fix…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const msg = `${pos.coords.latitude.toFixed(4)}°N, ${pos.coords.longitude.toFixed(4)}°E (±${Math.round(pos.coords.accuracy)}m)`;
        setGpsTestResult(msg);
        setCaps((prev) => ({ ...prev, geolocationPermission: 'granted' }));
        setReviewedPermissions((prev) => ({ ...prev, location: true }));
        appendEvent(`Foreground GPS fix acquired: ${msg}.`, 'Web Browser', 'Geolocation API', 'AVAILABLE');
      },
      (err) => {
        setGpsTestResult(err.message || 'Denied');
        appendEvent(`Foreground GPS unavailable: ${err.message || 'denied'}.`, 'Web Browser', 'Geolocation API', 'RESTRICTED');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const toggleSimPermission = (id: PermissionId) => {
    if (simulationPaused) return;
    setSimPermissions((prev) => {
      const next = !prev[id];
      appendEvent(
        `Checklist toggle for "${PERMISSION_SPECS[id].title}" set to ${next ? 'Simulated Granted' : 'Not Granted'}.`,
        'Simulation',
        'Permission Checklist',
        'DEMO'
      );
      return { ...prev, [id]: next };
    });
    setReviewedPermissions((prev) => ({ ...prev, [id]: true }));
  };

  const selectedProfile = useMemo(
    () => BATTERY_PROFILES.find((p) => p.id === batteryProfileId) || BATTERY_PROFILES[0],
    [batteryProfileId]
  );

  const pendingMeshCount = useMemo(
    () => meshMessages.filter((m) => !m.syncedToServer).length,
    [meshMessages]
  );

  const pendingQueueCount = useMemo(
    () =>
      demoQueue.filter(
        (q) => q.status === 'LOCAL ONLY' || q.status === 'QUEUED' || q.status === 'SYNC FAILED'
      ).length,
    [demoQueue]
  );

  const readinessSummary = useMemo(() => {
    const ids: PermissionId[] = ['ble', 'location', 'battery', 'notifications'];
    return {
      total: ids.length,
      reviewed: ids.filter((id) => reviewedPermissions[id]).length,
      simulatedGranted: ids.filter((id) => simPermissions[id]).length,
      unavailableInWeb: (caps.bluetoothApiSupported ? 0 : 1) + 2 + (caps.notificationsSupported ? 0 : 1),
    };
  }, [reviewedPermissions, simPermissions, caps]);

  const handleAddQueuedCheckIn = () => {
    if (simulationPaused) return;
    const id = `CHK-${Math.floor(1000 + Math.random() * 9000)}`;
    const record: DemoQueueRecord = {
      id,
      title: `Preparedness Check-In (${selectedProfile.name})`,
      createdAt: formatISTNow(),
      status: simOffline || !caps.online ? 'LOCAL ONLY' : 'QUEUED',
      isDemo: true,
      note: 'Queued locally in browser storage; flushes to /api/v1/mesh/relay-sync when online.',
    };
    setDemoQueue((prev) => [record, ...prev.slice(0, 9)]);
    appendEvent(`Queued local check-in ${id} (${record.status}).`, 'Web Browser', 'Offline Queue', 'DEMO');
  };

  const handleFlushQueue = async () => {
    if (simulationPaused || syncingQueue || simOffline) return;
    const pending = demoQueue.filter(
      (q) => q.status === 'LOCAL ONLY' || q.status === 'QUEUED' || q.status === 'SYNC FAILED'
    );
    if (pending.length === 0) return;

    setSyncingQueue(true);
    setDemoQueue((prev) =>
      prev.map((q) =>
        q.status === 'LOCAL ONLY' || q.status === 'QUEUED' || q.status === 'SYNC FAILED'
          ? { ...q, status: 'SYNCING' }
          : q
      )
    );

    if (backendStatus === 'online') {
      const res = await apiRequest<{ packets_flushed: number; deduplicated: number }>(
        '/api/v1/mesh/relay-sync',
        {
          method: 'POST',
          timeoutMs: 5000,
          body: JSON.stringify({
            packets: pending.map((p) => ({
              id: p.id,
              senderId: 'WATCHDOG-WEB',
              content: p.title,
              category: 'Check-In',
              hops: ['WATCHDOG-WEB', 'SQLITE-GW'],
              hopCount: 1,
              timestamp: p.createdAt,
            })),
          }),
        }
      );
      const ts = formatISTNow();
      if (res.ok && res.data) {
        setDemoQueue((prev) =>
          prev.map((q) =>
            q.status === 'SYNCING'
              ? { ...q, status: 'SERVER ACKNOWLEDGED', note: `Synced to SQLite at ${ts}.` }
              : q
          )
        );
        setLastSyncAt(ts);
        setLastSyncMode('server');
        addActivityLog(`Flushed ${res.data.packets_flushed} queued check-ins via relay-sync`, 'Background Monitor');
        appendEvent(
          `Server acknowledged ${res.data.packets_flushed} packet(s) (${res.data.deduplicated} deduped) in SQLite.`,
          'Web Browser',
          '/api/v1/mesh/relay-sync',
          'SERVER ACKNOWLEDGED'
        );
        showToast(`Synced ${res.data.packets_flushed} record(s) to SQLite.`);
      } else {
        setDemoQueue((prev) =>
          prev.map((q) => (q.status === 'SYNCING' ? { ...q, status: 'SYNC FAILED' } : q))
        );
        appendEvent('Queue sync failed — retained locally for retry.', 'Web Browser', 'Offline Queue', 'UNAVAILABLE');
      }
      setSyncingQueue(false);
      return;
    }

    // Graceful browser-only simulation when backend offline
    syncTimerRef.current = window.setTimeout(() => {
      const ts = formatISTNow();
      setDemoQueue((prev) =>
        prev.map((q) =>
          q.status === 'SYNCING'
            ? { ...q, status: 'DEMO', note: `Simulated sync at ${ts} (API offline).` }
            : q
        )
      );
      setLastSyncAt(ts);
      setLastSyncMode('demo');
      setSyncingQueue(false);
      appendEvent('Local sync simulation finished (backend offline).', 'Simulation', 'Offline Queue', 'DEMO');
    }, 750);
  };

  const handleExportTimelineCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['timestamp,event,platform,source,status'];
    for (const ev of timeline) {
      rows.push([ev.timestamp, ev.event, ev.platform, ev.source, ev.status].map(esc).join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-monitoring-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported monitoring timeline CSV.');
  };

  const effectiveOnline = caps.online && !simOffline;

  return (
    <div className="space-y-6 pb-10">
      {toast && (
        <div role="status" className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#13342A] text-white border border-[#285443] px-4 py-2.5 rounded-md shadow-lg text-xs font-medium max-w-sm">
          <CheckCircle2 className="w-4 h-4 text-[#8CCAA0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. Editorial Page Header */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="max-w-3xl space-y-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#59615C] dark:text-[#96A69B]">
              <button type="button" onClick={() => setActiveModule('home')} className="inline-flex items-center gap-1 hover:text-[#13342A] dark:hover:text-[#F1F3EF] cursor-pointer">
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-55" />
              <span className="font-medium text-[#13342A] dark:text-[#F1F3EF]">Background Monitor</span>
            </nav>

            <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#2E5E4A] dark:text-[#8CCAA0]">
              Module 11 · Device Readiness &amp; Offline Watchdog
            </div>

            <h1 className="font-display text-3xl sm:text-[34px] font-medium text-[#13342A] dark:text-[#F2F4F0] tracking-[-0.02em] leading-[1.12]">
              Background Monitoring &amp; Sync Queue
            </h1>

            <p className="text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
              Inspect live browser capability flags, backend heartbeat latency, battery profile budgets, and offline queue recovery. Persistent lock-screen BLE scanning runs on the Kotlin Android companion APK.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void runCapabilityCheck(true)}
              disabled={refreshing}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#2E4238] bg-[#F6F6F2] dark:bg-[#1B2822] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#ECECE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Ping Health
            </button>
            <button
              type="button"
              onClick={() => setSimulationPaused((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {simulationPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {simulationPaused ? 'Resume Checks' : 'Pause Simulation'}
            </button>
          </div>
        </div>

        {/* Hairline 4-KPI Status Strip */}
        <div className="pt-4 border-t border-[#E6E6E0] dark:border-[#24342C] grid grid-cols-2 lg:grid-cols-4 gap-y-3 divide-x-0 lg:divide-x divide-[#E6E6E0] dark:divide-[#24342C]">
          <div className="lg:pr-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Backend API</div>
            <div className={`mt-1 font-mono text-base font-medium ${health ? 'text-[#175132] dark:text-[#8AD3A5]' : 'text-[#7D5312] dark:text-[#DFC07A]'}`}>
              {health ? `ONLINE (${health.latencyMs}ms)` : 'STANDALONE'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
              {health ? `SQLite ${health.dbSizeKb} KB · SSE ${sseConnected ? 'Live' : 'Off'}` : 'Local browser fallback'}
            </div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Network Flag</div>
            <div className={`mt-1 font-mono text-base font-medium ${effectiveOnline ? 'text-[#175132] dark:text-[#8AD3A5]' : 'text-[#A62828] dark:text-[#F0AAAA]'}`}>
              {simOffline ? 'SIM OFFLINE' : caps.online ? 'ONLINE' : 'OFFLINE'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">{caps.connectionType}</div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Local Queue</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {pendingQueueCount} pending
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">{pendingMeshCount} unsynced mesh msgs</div>
          </div>
          <div className="lg:pl-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Battery API</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {battery.available && battery.levelPct !== null
                ? `${battery.levelPct}%${battery.charging ? ' (CHG)' : ''}`
                : 'Not Exposed'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">Profile: {selectedProfile.name.replace(' Mode', '')}</div>
          </div>
        </div>
      </header>

      {/* 2. Live Capability Cards (4 across) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#59615C]">
            <span className="inline-flex items-center gap-1.5 font-medium"><Server className="w-3.5 h-3.5 text-[#13342A] dark:text-[#8CCAA0]" /> Heartbeat</span>
            <span className="font-mono text-[10px]">{health ? 'LIVE' : 'OFFLINE'}</span>
          </div>
          <div className="text-lg font-semibold text-[#13342A] dark:text-[#F1F3EF]">
            {health ? `${health.uptimeSec}s Uptime` : 'Standalone Mode'}
          </div>
          <dl className="text-xs space-y-1 pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
            <div className="flex justify-between"><dt className="text-[#59615C]">SSE Clients</dt><dd className="font-mono">{health ? health.sseClients : '0'}</dd></div>
            <div className="flex justify-between"><dt className="text-[#59615C]">Last Check</dt><dd className="font-mono">{health?.checkedAt || caps.checkedAt}</dd></div>
          </dl>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#59615C]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {effectiveOnline ? <Wifi className="w-3.5 h-3.5 text-[#175132]" /> : <WifiOff className="w-3.5 h-3.5 text-[#A62828]" />}
              Connectivity
            </span>
            <span className="font-mono text-[10px]">{simOffline ? 'SIM' : 'BROWSER'}</span>
          </div>
          <div className={`text-lg font-semibold ${effectiveOnline ? 'text-[#175132] dark:text-[#8AD3A5]' : 'text-[#A62828]'}`}>
            {simOffline ? 'Simulated Offline' : caps.online ? 'Reachable' : 'Disconnected'}
          </div>
          <dl className="text-xs space-y-1 pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
            <div className="flex justify-between"><dt className="text-[#59615C]">Type</dt><dd className="font-mono">{caps.connectionType}</dd></div>
            <div className="flex justify-between"><dt className="text-[#59615C]">Last Sync</dt><dd className="font-mono">{lastSyncAt || 'Not yet'}</dd></div>
          </dl>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#59615C]">
              <span className="inline-flex items-center gap-1.5 font-medium"><Bell className="w-3.5 h-3.5 text-[#13342A] dark:text-[#8CCAA0]" /> Alert Channel</span>
              <span className="font-mono text-[10px] uppercase">{caps.notificationPermission}</span>
            </div>
            <div className="text-lg font-semibold text-[#13342A] dark:text-[#F1F3EF]">
              {caps.notificationsSupported ? 'Web API Ready' : 'Unsupported'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleTestBrowserNotification()}
            className="w-full py-1.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] border border-[#D8D8D0] dark:border-[#293B32] text-xs font-medium text-[#13342A] dark:text-[#EDF0EC] cursor-pointer"
          >
            Test Browser Alert
          </button>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#59615C]">
              <span className="inline-flex items-center gap-1.5 font-medium"><LocateFixed className="w-3.5 h-3.5 text-[#13342A] dark:text-[#8CCAA0]" /> Foreground GPS</span>
              <span className="font-mono text-[10px] uppercase">{caps.geolocationPermission}</span>
            </div>
            <div className="text-sm font-semibold text-[#13342A] dark:text-[#F1F3EF] truncate">
              {gpsTestResult || (caps.geolocationSupported ? 'Tab-Active Only' : 'Unsupported')}
            </div>
          </div>
          <button
            type="button"
            onClick={handleTestForegroundGps}
            className="w-full py-1.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] border border-[#D8D8D0] dark:border-[#293B32] text-xs font-medium text-[#13342A] dark:text-[#EDF0EC] cursor-pointer"
          >
            Verify GPS Lock
          </button>
        </article>
      </section>

      {/* 3. Battery Intelligence + Offline Queue Sync (real backend flush!) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">Battery Intelligence</h2>
              <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">Proposed Android companion sampling profiles.</p>
            </div>
            <BatteryCharging className="w-4 h-4 text-[#13342A] dark:text-[#8CCAA0] shrink-0 mt-1" />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F6F2] dark:bg-[#0E1512] rounded-md border border-[#E2E2DC] dark:border-[#24342C]">
            {BATTERY_PROFILES.map((prof) => (
              <button
                key={prof.id}
                type="button"
                onClick={() => {
                  setBatteryProfileId(prof.id);
                  appendEvent(`Previewed ${prof.name} profile.`, 'Simulation', 'Battery Budget', 'DEMO');
                }}
                className={`px-2 py-1.5 text-xs font-medium rounded-sm cursor-pointer ${
                  batteryProfileId === prof.id
                    ? 'bg-[#13342A] text-white'
                    : 'text-[#59615C] hover:text-[#13342A]'
                }`}
              >
                {prof.name.replace(' Mode', '')}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 text-xs flex-1">
            <div className="font-semibold text-[#13342A] dark:text-[#F1F3EF]">
              {selectedProfile.name} <span className="font-normal text-[#59615C]">· {selectedProfile.samplingStrategy}</span>
            </div>
            <p className="text-[#59615C] dark:text-[#9AA99E] leading-relaxed">{selectedProfile.summary}</p>
            <ul className="space-y-1.5 text-[#242C28] dark:text-[#DCE5DD]">
              {selectedProfile.behaviors.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#175132] dark:text-[#8AD3A5] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-[11px] text-[#59615C] dark:text-[#9AA99E]">
            {battery.note}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">Offline Continuity Queue</h2>
              <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
                Store check-ins locally offline and flush directly to <code className="font-mono text-[11px]">/api/v1/mesh/relay-sync</code>.
              </p>
            </div>
            <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm ${lastSyncMode === 'server' ? 'bg-[#E9F3EC] text-[#175132]' : 'bg-[#F6F6F2] text-[#59615C]'}`}>
              {lastSyncMode === 'server' ? 'SQLITE SYNCED' : backendStatus === 'online' ? 'API READY' : 'DEMO MODE'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={simulationPaused}
              onClick={() => {
                setSimOffline((v) => !v);
                appendEvent(simOffline ? 'Simulated recovery enabled.' : 'Simulated network loss enabled.', 'Simulation', 'Offline Queue', simOffline ? 'AVAILABLE' : 'RESTRICTED');
              }}
              className="px-3 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CloudOff className="w-3.5 h-3.5" />
              {simOffline ? 'Restore Network' : 'Simulate Offline'}
            </button>
            <button
              type="button"
              disabled={simulationPaused}
              onClick={handleAddQueuedCheckIn}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Queue Check-In
            </button>
            <button
              type="button"
              disabled={simulationPaused || syncingQueue || simOffline || pendingQueueCount === 0}
              onClick={() => void handleFlushQueue()}
              className="px-3 py-2 text-xs font-medium rounded-md border border-[#13342A]/35 bg-[#EEF5F0] dark:bg-[#173022] text-[#13342A] dark:text-[#8AD3A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {syncingQueue ? 'Syncing…' : backendStatus === 'online' ? 'Flush to SQLite' : 'Simulate Sync'}
            </button>
            {demoQueue.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDemoQueue([]);
                  try { localStorage.removeItem(DEMO_QUEUE_KEY); } catch { /* ignore */ }
                }}
                className="px-2.5 py-2 text-xs text-[#59615C] hover:text-[#A62828] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>

          <div className="flex-1 rounded-md border border-[#E2E2DC] dark:border-[#24342C] divide-y divide-[#EFEFE9] dark:divide-[#1E2C25] max-h-[210px] overflow-y-auto">
            {demoQueue.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#59615C]">
                Queue empty. Click “Queue Check-In” to test offline persistence and server flush.
              </div>
            ) : (
              demoQueue.map((item) => (
                <div key={item.id} className="px-4 py-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#13342A] dark:text-[#F1F3EF] truncate">{item.title}</span>
                    <span className={`font-mono text-[10px] font-medium shrink-0 ${QUEUE_STATUS_STYLES[item.status]}`}>{item.status}</span>
                  </div>
                  <div className="font-mono text-[10.5px] text-[#59615C]">{item.id} · {item.createdAt}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 4. Android Permission Readiness Checklist */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">Android Companion Permission Checklist</h2>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
              Reviewed {readinessSummary.reviewed}/{readinessSummary.total} · Simulated granted: {readinessSummary.simulatedGranted} · Unavailable in web: {readinessSummary.unavailableInWeb}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['ble', 'location', 'battery', 'notifications'] as PermissionId[]).map((pid) => {
            const spec = PERMISSION_SPECS[pid];
            const Icon = pid === 'ble' ? Bluetooth : pid === 'location' ? MapPin : pid === 'battery' ? BatteryCharging : Bell;
            return (
              <div key={pid} className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                      <Icon className="w-4 h-4 shrink-0" />
                      {spec.title}
                    </div>
                    <label className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#59615C] cursor-pointer">
                      SIM
                      <input type="checkbox" checked={simPermissions[pid]} disabled={simulationPaused} onChange={() => toggleSimPermission(pid)} className="accent-[#13342A]" />
                    </label>
                  </div>
                  <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">{spec.shortPurpose}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
                  <span className="font-mono text-[10px] text-[#59615C]">{simPermissions[pid] ? 'SIMULATED READY' : 'PENDING APK'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setGuidanceId(pid);
                      setReviewedPermissions((prev) => ({ ...prev, [pid]: true }));
                    }}
                    className="text-xs font-medium text-[#13342A] dark:text-[#8CCAA0] hover:underline cursor-pointer"
                  >
                    {spec.buttonLabel} →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Five-Stage Lifecycle + Web vs Native Table */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-4">
          <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">5-Stage Monitoring Lifecycle</h2>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {LIFECYCLE_STAGES.map((stage) => (
              <div key={stage.step} className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] space-y-1.5">
                <span className="font-mono text-[10px] text-[#2E5E4A] dark:text-[#8CCAA0]">Stage {stage.step}</span>
                <div className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF] leading-snug">{stage.title}</div>
                <div className="text-[10.5px] text-[#59615C] dark:text-[#8EA094]">{stage.platformTag}</div>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs min-w-[520px]">
              <thead className="border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Capability</th>
                  <th className="py-2 px-3 font-medium">Web Prototype</th>
                  <th className="py-2 pl-3 font-medium">Android Companion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFE9] dark:divide-[#1E2C25]">
                {PLATFORM_COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability}>
                    <td className="py-2.5 pr-3 font-medium text-[#13342A] dark:text-[#F1F3EF] whitespace-nowrap">{row.capability}</td>
                    <td className="py-2.5 px-3 text-[#59615C] dark:text-[#9AA99E]">{row.web}</td>
                    <td className="py-2.5 pl-3 text-[#242C28] dark:text-[#DCE5DD]">{row.android}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E2DC] dark:border-[#24342C] flex items-center justify-between">
            <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">Activity Log</h2>
            <button
              type="button"
              onClick={handleExportTimelineCsv}
              className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] hover:bg-[#F6F6F2] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
          <div className="divide-y divide-[#EFEFE9] dark:divide-[#1E2C25] max-h-[340px] overflow-y-auto">
            {timeline.map((evt) => (
              <div key={evt.id} className="px-4 py-2.5 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#59615C] inline-flex items-center gap-1"><Clock className="w-3 h-3" />{evt.timestamp}</span>
                  <span className={`font-mono text-[9.5px] font-medium ${TIMELINE_STATUS_STYLES[evt.status]}`}>{evt.status}</span>
                </div>
                <div className="text-[#1D2420] dark:text-[#E2E8E3]">{evt.event}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Documentary Field Readiness Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.monitorFieldReadiness} alt="Preparedness kit with phone, power bank, dry pouch, and river map" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Power Resilience</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">15% Low-Battery Auto-Save</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Native companion caches last GPS altitude and triage details before power-off during prolonged grid outages.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.floodBlackout} alt="Flooded evening street during power blackout" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7D5312] dark:text-[#DFC07A]">Cellular Blackouts</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Store-and-Forward Sync</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Eligible updates stay queued locally without draining radio battery on doomed retries until a gateway returns.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.evacShelter} alt="Elevated community flood shelter during monsoon" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Native Companion</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Doze-Aware Alert Delivery</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Android Notification Channels prioritize verified evacuation directives without violating OS permission rules.
            </p>
          </div>
        </article>
      </section>

      {/* 7. Cross-Module Links */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {MODULE_INTEGRATION_LINKS.map((item) => (
          <button
            key={item.target}
            type="button"
            onClick={() => setActiveModule(item.target)}
            className="text-left p-4 rounded-lg bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] hover:border-[#13342A]/50 transition-colors space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10.5px] font-mono text-[#59615C]">
              <span>Module {item.num}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
            <div className="text-sm font-semibold text-[#13342A] dark:text-[#F1F3EF]">{item.title}</div>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">{item.detail}</p>
          </button>
        ))}
      </section>

      <div className="p-4 rounded-lg bg-[#F8F1E1] dark:bg-[#271F10] border border-[#E8D8B5] dark:border-[#493A1C] flex items-start gap-3 text-xs text-[#6B460F] dark:text-[#DFC07A]">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Transparency Note:</strong> Browser checks reflect real Web APIs (<code className="font-mono text-[11px]">navigator.onLine</code>, <code className="font-mono text-[11px]">Notification</code>, <code className="font-mono text-[11px]">Geolocation</code>, <code className="font-mono text-[11px]">getBattery</code>, <code className="font-mono text-[11px]">/api/v1/health</code>). Persistent locked-screen BLE mesh relaying requires the separate Kotlin Android companion APK.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#59615C] dark:text-[#8EA094]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#13342A] dark:text-[#8CCAA0]" />
          Service Worker: {caps.serviceWorkerSupported ? 'Supported' : 'Unsupported'} · LocalStorage: {caps.localStorageAvailable ? 'Ready' : 'Unavailable'} · Checked {caps.checkedAt}
        </span>
        <span className="inline-flex items-center gap-1.5"><Smartphone className="w-3.5 h-3.5" /> Team CipherNova · NeerNetra</span>
      </div>

      <PermissionGuidanceModal
        spec={guidanceId ? PERMISSION_SPECS[guidanceId] : null}
        onClose={() => setGuidanceId(null)}
      />
    </div>
  );
};
