import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Gauge,
  Activity,
  Sun,
  Play,
  Pause,
  RotateCcw,
  CloudLightning,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Smartphone,
  Info,
  Clock,
  Home,
  ChevronRight,
  RefreshCw,
  Download,
  CloudRain,
  Database,
  Loader2,
  Send,
  CheckCircle2,
  Siren,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../data/apiClient';
import { fetchLiveWeatherAndElevation } from '../data/liveTelemetryService';
import { PHOTO_ASSETS } from '../data/neernetraData';
import {
  EVENT_STATUS_STYLES,
  SENSOR_BASELINES,
  SENSOR_MODULE_LINKS,
  SOURCE_LABEL_STYLES,
  STORM_SCENARIO_STEPS,
  buildBaselineSeries,
  detectDeviceSensorSupport,
  formatSensorTimeIST,
  formatShortClock,
  type DeviceSensorSupport,
  type SensorDataPoint,
  type SensorEventEntry,
  type SensorEventStatus,
  type SensorSourceLabel,
} from '../data/sensorDetectionData';

const MAX_POINTS = 16;

interface PersistedSensorEvent {
  id: string;
  deviceId: string;
  basinId: string;
  lat: number | null;
  lng: number | null;
  deltaHpa: number;
  peakG: number;
  ambientLux: number;
  clusterPhones: number;
  triggeredPrompt: boolean;
  note: string;
  createdAt: string;
}

function computeTrend(
  history: SensorDataPoint[],
  threshold: number,
  labels: { up: string; down: string; flat: string }
): string {
  if (history.length < 4) return labels.flat;
  const recent = history[history.length - 1].value;
  const earlier = history[history.length - 4].value;
  const diff = recent - earlier;
  if (diff <= -threshold) return labels.down;
  if (diff >= threshold) return labels.up;
  return labels.flat;
}

export const SensorDetectionPage: React.FC = () => {
  const { setActiveModule, basins, selectedBasinId, backendStatus, addActivityLog } = usePlatform();

  const [support, setSupport] = useState<DeviceSensorSupport>(() => detectDeviceSensorSupport());
  const [basinId, setBasinId] = useState<string>(selectedBasinId || basins[0]?.id || 'brahmaputra');
  const activeBasin = useMemo(
    () => basins.find((b) => b.id === basinId) || basins[0],
    [basins, basinId]
  );

  // Live Open-Meteo atmospheric corroboration for the selected basin
  const [corrobWeather, setCorrobWeather] = useState<{
    pressureHpa: number;
    pressureDrop3hHpa: number;
    rainfall24hMm: number;
    humidityPct: number;
    sourceState: string;
    fetchedAt: string;
  } | null>(null);
  const [corrobLoading, setCorrobLoading] = useState(false);

  // Simulated stream state
  const [streamActive, setStreamActive] = useState(true);
  const [stormStepIndex, setStormStepIndex] = useState<number | null>(null);
  const [simMovementActive, setSimMovementActive] = useState(false);
  const [simShockG, setSimShockG] = useState<number | null>(null);

  const [pressureHpa, setPressureHpa] = useState(SENSOR_BASELINES.pressureHpa);
  const [ambientLux, setAmbientLux] = useState(SENSOR_BASELINES.ambientLux);
  const [simAccelMs2, setSimAccelMs2] = useState(SENSOR_BASELINES.accelMs2);
  const [clusterPhones, setClusterPhones] = useState(3);
  const [lastSimTick, setLastSimTick] = useState<string>(() => formatSensorTimeIST());

  const [pressureHistory, setPressureHistory] = useState<SensorDataPoint[]>(() =>
    buildBaselineSeries(SENSOR_BASELINES.pressureHpa, 0.35, 1)
  );
  const [luxHistory, setLuxHistory] = useState<SensorDataPoint[]>(() =>
    buildBaselineSeries(SENSOR_BASELINES.ambientLux, 10, 0)
  );
  const [accelHistory, setAccelHistory] = useState<SensorDataPoint[]>(() =>
    buildBaselineSeries(SENSOR_BASELINES.accelMs2, 0.18, 2)
  );

  // Real DeviceMotionEvent state (only enabled after explicit user click)
  const [motionPermission, setMotionPermission] = useState<
    'not-requested' | 'granted' | 'denied' | 'unsupported'
  >('not-requested');
  const [liveMotionEnabled, setLiveMotionEnabled] = useState(false);
  const [liveAccelMs2, setLiveAccelMs2] = useState<number | null>(null);
  const [liveMotionUpdatedAt, setLiveMotionUpdatedAt] = useState<string | null>(null);
  const [motionError, setMotionError] = useState<string | null>(null);
  const lastMotionSampleRef = useRef<number>(0);

  // Interactive "Are you safe?" check-in modal/card state
  const [safetyPromptOpen, setSafetyPromptOpen] = useState(false);
  const [safetyPromptNote, setSafetyPromptNote] = useState('');
  const [persistedEvents, setPersistedEvents] = useState<PersistedSensorEvent[]>([]);
  const [persistedTotal, setPersistedTotal] = useState(0);
  const [syncingEvent, setSyncingEvent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  const [events, setEvents] = useState<SensorEventEntry[]>(() => [
    {
      id: 'init-1',
      timestamp: formatSensorTimeIST(),
      sensorName: 'System',
      change: 'Sensor Detection Engine initialized in simulated baseline mode.',
      sourceType: 'SIMULATED DATA',
      interpretation: 'Baseline demo streams active. Hardware sensors require explicit permission.',
      verificationStatus: 'DEMO',
    },
    {
      id: 'init-2',
      timestamp: formatSensorTimeIST(),
      sensorName: 'Barometer',
      change: `Baseline calibrated at ${SENSOR_BASELINES.pressureHpa} hPa (simulated).`,
      sourceType: 'SIMULATED DATA',
      interpretation: 'Corroborate pressure drops with live Open-Meteo surface pressure.',
      verificationStatus: 'DEMO',
    },
  ]);

  const appendEvent = useCallback(
    (
      sensorName: SensorEventEntry['sensorName'],
      change: string,
      sourceType: SensorSourceLabel,
      interpretation: string,
      verificationStatus: SensorEventStatus
    ) => {
      setEvents((prev) => [
        {
          id: `sev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: formatSensorTimeIST(),
          sensorName,
          change,
          sourceType,
          interpretation,
          verificationStatus,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  // Load persisted SQLite sensor_events when backend is online
  const loadPersistedEvents = useCallback(async () => {
    if (backendStatus !== 'online') {
      setPersistedEvents([]);
      setPersistedTotal(0);
      return;
    }
    const res = await apiRequest<{ total: number; events: PersistedSensorEvent[] }>(
      '/api/v1/sensors/events?limit=12',
      { timeoutMs: 4000 }
    );
    if (res.ok && res.data) {
      setPersistedEvents(res.data.events || []);
      setPersistedTotal(res.data.total || 0);
    }
  }, [backendStatus]);

  useEffect(() => {
    void loadPersistedEvents();
  }, [loadPersistedEvents]);

  // Fetch real live Open-Meteo surface pressure & rain to corroborate phone readings
  const fetchCorroborationWeather = useCallback(async (targetBasinId: string) => {
    const b = basins.find((x) => x.id === targetBasinId) || basins[0];
    if (!b) return;
    setCorrobLoading(true);
    try {
      const wx = await fetchLiveWeatherAndElevation(b.coordinates[0], b.coordinates[1], false);
      setCorrobWeather({
        pressureHpa: wx.pressureHpa,
        pressureDrop3hHpa: wx.pressureDrop3hHpa,
        rainfall24hMm: wx.rainfall24hMm,
        humidityPct: wx.humidityPct,
        sourceState: wx.sourceState.toUpperCase(),
        fetchedAt: formatSensorTimeIST(),
      });
    } catch {
      setCorrobWeather(null);
    } finally {
      setCorrobLoading(false);
    }
  }, [basins]);

  useEffect(() => {
    void fetchCorroborationWeather(basinId);
  }, [basinId, fetchCorroborationWeather]);

  useEffect(() => {
    const detected = detectDeviceSensorSupport();
    setSupport(detected);
    if (!detected.motionApiPresent) setMotionPermission('unsupported');
  }, []);

  // Attach real DeviceMotionEvent listener when granted
  useEffect(() => {
    if (!liveMotionEnabled || motionPermission !== 'granted') return;

    const handler = (e: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastMotionSampleRef.current < 450) return;
      lastMotionSampleRef.current = now;
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;
      const mag = Number(Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z).toFixed(2));
      const ts = formatSensorTimeIST();
      const shortTs = formatShortClock();
      setLiveAccelMs2(mag);
      setLiveMotionUpdatedAt(ts);
      setAccelHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: shortTs, value: mag }]);
    };

    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  }, [liveMotionEnabled, motionPermission]);

  // Simulated stream loop
  useEffect(() => {
    if (!streamActive) return;

    const timer = window.setInterval(() => {
      const now = new Date();
      const fullTs = formatSensorTimeIST(now);
      const shortTs = formatShortClock(now);
      setLastSimTick(fullTs);

      if (stormStepIndex !== null) {
        const clamped = Math.min(stormStepIndex, STORM_SCENARIO_STEPS.length - 1);
        const step = STORM_SCENARIO_STEPS[clamped];
        const nextP = Number(
          (SENSOR_BASELINES.pressureHpa + step.pressureDelta + (Math.random() - 0.5) * 0.2).toFixed(1)
        );
        const nextL = Math.max(
          20,
          Math.round(SENSOR_BASELINES.ambientLux + step.luxDelta + (Math.random() - 0.5) * 6)
        );
        setPressureHpa(nextP);
        setAmbientLux(nextL);
        setPressureHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextP }]);
        setLuxHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextL }]);

        if (stormStepIndex < STORM_SCENARIO_STEPS.length - 1) {
          setStormStepIndex(stormStepIndex + 1);
          appendEvent(
            'Barometer',
            `${step.note} (${nextP} hPa, ${nextL} lux)`,
            'SIMULATED DATA',
            'Supplementary anomaly — check live Open-Meteo pressure.',
            'DEMO'
          );
        }
      } else {
        setPressureHpa((prevP) => {
          const drift = (SENSOR_BASELINES.pressureHpa - prevP) * 0.15 + (Math.random() - 0.5) * 0.26;
          const nextP = Number((prevP + drift).toFixed(1));
          setPressureHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextP }]);
          return nextP;
        });
        setAmbientLux((prevL) => {
          const drift = (SENSOR_BASELINES.ambientLux - prevL) * 0.15 + (Math.random() - 0.5) * 7;
          const nextL = Math.max(30, Math.round(prevL + drift));
          setLuxHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextL }]);
          return nextL;
        });
      }

      if (!liveMotionEnabled) {
        if (simShockG !== null) {
          const shockedMs2 = Number((simShockG * 9.81).toFixed(2));
          setSimAccelMs2(shockedMs2);
          setAccelHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: shockedMs2 }]);
          setSimShockG(null);
        } else {
          const target = simMovementActive ? 12.1 : SENSOR_BASELINES.accelMs2;
          const spread = simMovementActive ? 1.5 : 0.22;
          const nextA = Number((target + (Math.random() - 0.5) * spread).toFixed(2));
          setSimAccelMs2(nextA);
          setAccelHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextA }]);
        }
      }
    }, 2200);

    return () => window.clearInterval(timer);
  }, [streamActive, stormStepIndex, simMovementActive, simShockG, liveMotionEnabled, appendEvent]);

  const requestMotionAccess = async () => {
    setMotionError(null);
    if (!support.motionApiPresent) {
      setMotionPermission('unsupported');
      setMotionError('DeviceMotionEvent API is unavailable on this browser.');
      return;
    }
    const dme = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    try {
      if (typeof dme?.requestPermission === 'function') {
        const result = await dme.requestPermission();
        if (result !== 'granted') {
          setMotionPermission('denied');
          setLiveMotionEnabled(false);
          setMotionError('Permission denied. Simulated baseline remains active.');
          appendEvent('Accelerometer', 'User denied motion permission.', 'UNAVAILABLE', 'No live hardware events read.', 'UNVERIFIED');
          return;
        }
      }
      setMotionPermission('granted');
      setAccelHistory([]);
      setLiveAccelMs2(null);
      setLiveMotionEnabled(true);
      appendEvent('Accelerometer', 'Live DeviceMotion listener armed by user consent.', 'LIVE DEVICE DATA', 'Awaiting device accelerometer events.', 'OBSERVED');
    } catch {
      setMotionPermission('denied');
      setMotionError('Unable to request motion access (HTTPS required on mobile browsers).');
    }
  };

  const disableMotionAccess = () => {
    setLiveMotionEnabled(false);
    setLiveAccelMs2(null);
    setLiveMotionUpdatedAt(null);
    setAccelHistory(buildBaselineSeries(SENSOR_BASELINES.accelMs2, 0.18, 2));
    appendEvent('Accelerometer', 'Live DeviceMotion disabled; chart reset to clean simulated baseline.', 'SIMULATED DATA', 'Prevents mixing live and demo samples.', 'DEMO');
  };

  const handleStartStormScenario = () => {
    setStormStepIndex(0);
    setStreamActive(true);
    appendEvent('System', 'Started simulated storm signature (−7 hPa pressure & ambient dimming).', 'SIMULATED DATA', 'Requires weather API corroboration before escalating.', 'DEMO');
  };

  const handleSimulateImpact = () => {
    const spikeG = 3.8;
    const dropHpa = -4.2;
    const lowLux = 18;
    setSimShockG(spikeG);
    setPressureHpa(Number((SENSOR_BASELINES.pressureHpa + dropHpa).toFixed(1)));
    setAmbientLux(lowLux);
    setPressureHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: formatShortClock(), value: Number((SENSOR_BASELINES.pressureHpa + dropHpa).toFixed(1)) }]);
    setLuxHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: formatShortClock(), value: lowLux }]);
    setAccelHistory((prev) => [...prev.slice(-(MAX_POINTS - 1)), { time: formatShortClock(), value: Number((spikeG * 9.81).toFixed(2)) }]);
    setSafetyPromptOpen(true);
    setSafetyPromptNote(`Simulated combined spike: Δ${dropHpa} hPa + ${spikeG}G shock + ${lowLux} lux across ${clusterPhones} nearby phone(s).`);
    appendEvent('System', `Combined anomaly drill: Δ${dropHpa} hPa & ${spikeG}G impact spike.`, 'SIMULATED DATA', 'Triggered interactive “Are you safe?” prompt — never auto-dispatches.', 'DEMO');
  };

  const handleLogEntrapmentToBackend = async () => {
    const deltaHpa = Number((pressureHpa - SENSOR_BASELINES.pressureHpa).toFixed(2));
    const currentG = Number((((liveMotionEnabled && liveAccelMs2 !== null ? liveAccelMs2 : simAccelMs2) / 9.81)).toFixed(2));
    const peakG = Math.max(currentG, safetyPromptOpen ? 3.8 : currentG);

    setSyncingEvent(true);
    addActivityLog(`Sensor event logged: Δ${deltaHpa} hPa, ${peakG}G (${clusterPhones} phones)`, 'Sensor Engine');

    if (backendStatus === 'online') {
      const res = await apiRequest<{ event_id: string; severity: string; prompt_sent: string | null }>(
        '/api/v1/sensors/entrapment-event',
        {
          method: 'POST',
          timeoutMs: 5000,
          body: JSON.stringify({
            deviceId: `NODE-${activeBasin?.id?.slice(0, 4).toUpperCase() || 'DEMO'}`,
            basinId: activeBasin?.id || 'brahmaputra',
            lat: activeBasin?.coordinates[0] ?? null,
            lng: activeBasin?.coordinates[1] ?? null,
            deltaHpa,
            peakG,
            ambientLux,
            clusterPhones,
            note: `Logged from Sensor Detection Engine (${activeBasin?.name || 'India'})`,
          }),
        }
      );
      if (res.ok && res.data) {
        showToast(`Persisted ${res.data.event_id} (${res.data.severity}) to SQLite`);
        appendEvent('System', `Persisted event ${res.data.event_id} via /api/v1/sensors/entrapment-event.`, 'SIMULATED DATA', res.data.prompt_sent ? `Prompt: "${res.data.prompt_sent}"` : 'Logged for telemetry review.', res.data.severity === 'CRITICAL' ? 'CORROBORATED' : 'OBSERVED');
        await loadPersistedEvents();
      } else {
        showToast('Backend rejected event — check API connection.');
      }
    } else {
      showToast('Backend offline — event logged in local timeline only.');
    }
    setSyncingEvent(false);
  };

  const handleResetNormal = () => {
    setStormStepIndex(null);
    setSimMovementActive(false);
    setSimShockG(null);
    setSafetyPromptOpen(false);
    setPressureHpa(SENSOR_BASELINES.pressureHpa);
    setAmbientLux(SENSOR_BASELINES.ambientLux);
    setSimAccelMs2(SENSOR_BASELINES.accelMs2);
    setPressureHistory(buildBaselineSeries(SENSOR_BASELINES.pressureHpa, 0.35, 1));
    setLuxHistory(buildBaselineSeries(SENSOR_BASELINES.ambientLux, 10, 0));
    if (!liveMotionEnabled) setAccelHistory(buildBaselineSeries(SENSOR_BASELINES.accelMs2, 0.18, 2));
    setLastSimTick(formatSensorTimeIST());
    appendEvent('System', 'Reset simulated sensors to nominal baseline.', 'SIMULATED DATA', 'Timeline history preserved.', 'DEMO');
  };

  const handleExportTimelineCsv = () => {
    const lines = ['timestamp,sensor,change,source_type,interpretation,status'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    for (const ev of events) {
      lines.push([ev.timestamp, ev.sensorName, ev.change, ev.sourceType, ev.interpretation, ev.verificationStatus].map(esc).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-sensor-timeline-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported sensor event timeline as CSV.');
  };

  const pressureTrend = useMemo(() => computeTrend(pressureHistory, 0.4, { up: 'Rising', down: 'Falling', flat: 'Stable' }), [pressureHistory]);
  const luxTrend = useMemo(() => computeTrend(luxHistory, 12, { up: 'Increasing', down: 'Decreasing', flat: 'Stable' }), [luxHistory]);

  const displayedAccel = liveMotionEnabled && liveAccelMs2 !== null ? liveAccelMs2 : simAccelMs2;
  const displayedG = (displayedAccel / 9.81).toFixed(2);
  const deltaHpaNow = Number((pressureHpa - SENSOR_BASELINES.pressureHpa).toFixed(1));
  const accelClassification = liveMotionEnabled
    ? liveAccelMs2 === null
      ? 'Awaiting hardware events'
      : Math.abs(liveAccelMs2 - 9.81) > 1.2
      ? 'Movement detected'
      : 'Stable'
    : Math.abs(simAccelMs2 - SENSOR_BASELINES.accelMs2) > 0.9
    ? 'Movement / impact spike'
    : 'Stable';

  const pressureDropAlert = deltaHpaNow <= -3.0;
  const luxDropAlert = ambientLux <= SENSOR_BASELINES.ambientLux - 60;
  const weatherConfirmedDrop = Boolean(corrobWeather && (corrobWeather.pressureDrop3hHpa >= 2.0 || corrobWeather.rainfall24hMm >= 20));
  const anyDeviceAnomaly = pressureDropAlert || luxDropAlert || accelClassification !== 'Stable';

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
              <span className="font-medium text-[#13342A] dark:text-[#F1F3EF]">Sensor Detection Engine</span>
            </nav>

            <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#2E5E4A] dark:text-[#8CCAA0]">
              Module 10 · On-Device Signals &amp; Atmospheric Corroboration
            </div>

            <h1 className="font-display text-3xl sm:text-[34px] font-medium text-[#13342A] dark:text-[#F2F4F0] tracking-[-0.02em] leading-[1.12]">
              Sensor Detection Engine
            </h1>

            <p className="text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
              Monitor phone barometer, accelerometer, and ambient light anomalies alongside live Open-Meteo surface pressure corroboration. Device spikes prompt human confirmation — never automatic dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartStormScenario}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[#F6F6F2] dark:bg-[#1B2822] border border-[#D8D8D0] dark:border-[#2E4238] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#ECECE6] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudLightning className="w-3.5 h-3.5" />
              Storm Drop Drill
            </button>
            <button
              type="button"
              onClick={handleSimulateImpact}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[#FBF2F2] dark:bg-[#2F1919] border border-[#EBCBCB] dark:border-[#532929] text-[#962222] dark:text-[#F0AAAA] hover:bg-[#F5E2E2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              3.8G Shock Drill
            </button>
            <button
              type="button"
              onClick={handleResetNormal}
              className="px-3 py-2 text-xs font-medium rounded-md bg-white dark:bg-[#141E19] border border-[#D8D8D0] dark:border-[#2E4238] text-[#242C28] dark:text-[#C5D1C7] hover:bg-[#F6F6F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setStreamActive((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {streamActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {streamActive ? 'Pause' : 'Resume'}
            </button>
          </div>
        </div>

        {/* Hairline 4-KPI Status Bar */}
        <div className="pt-4 border-t border-[#E6E6E0] dark:border-[#24342C] grid grid-cols-2 lg:grid-cols-4 gap-y-3 divide-x-0 lg:divide-x divide-[#E6E6E0] dark:divide-[#24342C]">
          <div className="lg:pr-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Stream Mode</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {liveMotionEnabled ? 'Hybrid Live/Sim' : stormStepIndex !== null ? 'Storm Drill' : 'Simulated Base'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">{streamActive ? 'Sampling every 2.2s' : 'Paused'}</div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Live Corroboration</div>
            <div className="mt-1 font-mono text-base font-medium text-[#0B6A88] dark:text-[#89C4E1]">
              {corrobWeather ? `${corrobWeather.pressureHpa} hPa` : corrobLoading ? 'Syncing…' : 'Offline'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
              {corrobWeather ? `Open-Meteo · ${corrobWeather.rainfall24hMm} mm rain` : activeBasin?.name}
            </div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Baro Δ vs Base</div>
            <div className={`mt-1 font-mono text-base font-medium ${pressureDropAlert ? 'text-[#A62828] dark:text-[#F0AAAA]' : 'text-[#175132] dark:text-[#8AD3A5]'}`}>
              {deltaHpaNow > 0 ? `+${deltaHpaNow}` : deltaHpaNow} hPa
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">Trigger threshold: ≤ −3.0 hPa</div>
          </div>
          <div className="lg:pl-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">SQLite Event Log</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {backendStatus === 'online' ? `${persistedTotal} events` : 'API offline'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">/api/v1/sensors/entrapment-event</div>
          </div>
        </div>
      </header>

      {/* Interactive "Are you safe?" Safety Check Prompt (shown after 3.8G shock drill) */}
      {safetyPromptOpen && (
        <section className="bg-[#FBF2F2] dark:bg-[#2A1717] border border-[#EBCBCB] dark:border-[#532929] rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Siren className="w-5 h-5 text-[#A62828] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#A62828] dark:text-[#F0AAAA]">
                Interactive Check-In Prompt · Human Confirmation Required
              </div>
              <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-white">
                Are you safe?
              </h2>
              <p className="text-xs text-[#593333] dark:text-[#E5BABA] leading-relaxed">{safetyPromptNote}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSafetyPromptOpen(false);
                appendEvent('System', 'User tapped "I am safe" on check-in prompt.', 'SIMULATED DATA', 'No SOS beacon sent.', 'OBSERVED');
                showToast('Safety confirmed — no alert dispatched.');
              }}
              className="px-3.5 py-2 rounded-md bg-[#175132] hover:bg-[#124027] text-white text-xs font-medium cursor-pointer"
            >
              I Am Safe
            </button>
            <button
              type="button"
              onClick={() => {
                void handleLogEntrapmentToBackend();
                setActiveModule('sos');
              }}
              className="px-3.5 py-2 rounded-md bg-[#A62828] hover:bg-[#8A1F1F] text-white text-xs font-medium cursor-pointer"
            >
              Need Help → Open SOS
            </button>
          </div>
        </section>
      )}

      {/* 2. Three Live/Simulated Sensor Channel Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Barometer */}
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#13342A] dark:text-[#F1F3EF]">
              <Gauge className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Barometer · Air Pressure</h2>
            </div>
            <span className={`font-mono text-[9.5px] font-medium ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>SIMULATED</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-mono tabular-nums text-3xl font-semibold text-[#13342A] dark:text-[#F1F3EF]">
              {pressureHpa.toFixed(1)}
              <span className="text-sm font-normal text-[#59615C] ml-1">hPa</span>
            </div>
            <span className={`text-xs font-medium ${pressureTrend === 'Falling' || pressureDropAlert ? 'text-[#7D5312] dark:text-[#DFC07A]' : 'text-[#175132] dark:text-[#8AD3A5]'}`}>
              {pressureTrend} ({deltaHpaNow > 0 ? `+${deltaHpaNow}` : deltaHpaNow})
            </span>
          </div>
          <div className="h-[110px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pressureHistory} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnBaroFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#13342A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#13342A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 10, fill: '#59615C' }} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} formatter={(v: unknown) => [`${Number(v).toFixed(1)} hPa`, 'Pressure']} />
                <Area type="monotone" dataKey="value" stroke="#13342A" strokeWidth={2} fill="url(#nnBaroFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <dl className="space-y-1 text-[11px] text-[#59615C] dark:text-[#9AA99E] pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
            <div className="flex justify-between"><dt>Hardware API</dt><dd>{support.barometerApiPresent ? 'Present (Simulated)' : 'Unavailable · Sim'}</dd></div>
            <div className="flex justify-between"><dt>Updated</dt><dd className="font-mono">{lastSimTick}</dd></div>
          </dl>
        </article>

        {/* Accelerometer */}
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#13342A] dark:text-[#F1F3EF]">
              <Activity className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Accelerometer · Shock</h2>
            </div>
            <span className={`font-mono text-[9.5px] font-medium ${liveMotionEnabled ? SOURCE_LABEL_STYLES['LIVE DEVICE DATA'] : SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>
              {liveMotionEnabled ? 'LIVE DEVICE' : 'SIMULATED'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-mono tabular-nums text-3xl font-semibold text-[#13342A] dark:text-[#F1F3EF]">
              {liveMotionEnabled && liveAccelMs2 === null ? '—' : displayedG}
              <span className="text-sm font-normal text-[#59615C] ml-1">G ({liveMotionEnabled && liveAccelMs2 === null ? '—' : displayedAccel.toFixed(1)} m/s²)</span>
            </div>
            <span className={`text-xs font-medium ${accelClassification !== 'Stable' ? 'text-[#A62828] dark:text-[#F0AAAA]' : 'text-[#175132] dark:text-[#8AD3A5]'}`}>
              {accelClassification}
            </span>
          </div>
          <div className="h-[110px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={accelHistory} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnAccelFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0B6A88" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0B6A88" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" />
                <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tick={{ fontSize: 10, fill: '#59615C' }} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} formatter={(v: unknown) => [`${Number(v).toFixed(2)} m/s²`, 'Accel']} />
                <Area type="monotone" dataKey="value" stroke="#0B6A88" strokeWidth={2} fill="url(#nnAccelFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6E6E0] dark:border-[#24342C] text-[11px]">
            <span className="text-[#59615C] capitalize">{motionPermission.replace('-', ' ')}</span>
            {!liveMotionEnabled && (
              <button type="button" onClick={() => setSimMovementActive((v) => !v)} className="text-[11px] font-medium text-[#13342A] dark:text-[#8CCAA0] underline cursor-pointer">
                {simMovementActive ? 'Stop Motion' : 'Simulate Motion'}
              </button>
            )}
          </div>
        </article>

        {/* Ambient Light */}
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#13342A] dark:text-[#F1F3EF]">
              <Sun className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Ambient Light · Lux</h2>
            </div>
            <span className={`font-mono text-[9.5px] font-medium ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>SIMULATED</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-mono tabular-nums text-3xl font-semibold text-[#13342A] dark:text-[#F1F3EF]">
              {ambientLux}
              <span className="text-sm font-normal text-[#59615C] ml-1">lux</span>
            </div>
            <span className={`text-xs font-medium ${luxTrend === 'Decreasing' || luxDropAlert ? 'text-[#7D5312] dark:text-[#DFC07A]' : 'text-[#175132] dark:text-[#8AD3A5]'}`}>
              {luxTrend}
            </span>
          </div>
          <div className="h-[110px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={luxHistory} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnLuxFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6E8565" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6E8565" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" />
                <YAxis domain={[0, 'dataMax + 30']} tick={{ fontSize: 10, fill: '#59615C' }} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} formatter={(v: unknown) => [`${Math.round(Number(v))} lux`, 'Light']} />
                <Area type="monotone" dataKey="value" stroke="#6E8565" strokeWidth={2} fill="url(#nnLuxFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <dl className="space-y-1 text-[11px] text-[#59615C] dark:text-[#9AA99E] pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
            <div className="flex justify-between"><dt>Hardware API</dt><dd>{support.ambientLightApiPresent ? 'Present (Simulated)' : 'Unsupported · Sim'}</dd></div>
            <div className="flex justify-between"><dt>Updated</dt><dd className="font-mono">{lastSimTick}</dd></div>
          </dl>
        </article>
      </section>

      {/* 3. Live Atmospheric Corroboration + SQLite Event Sync */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0B6A88] dark:text-[#89C4E1] inline-flex items-center gap-1.5">
                <CloudRain className="w-3.5 h-3.5" />
                Live Open-Meteo Corroboration
              </div>
              <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
                Phone Signal vs Regional Weather
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Select basin for live weather corroboration"
                value={basinId}
                onChange={(e) => setBasinId(e.target.value)}
                className="h-8 px-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32] text-xs font-medium"
              >
                {basins.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void fetchCorroborationWeather(basinId)}
                disabled={corrobLoading}
                className="h-8 px-2.5 rounded-md border border-[#D8D8D0] dark:border-[#293B32] hover:bg-[#F6F6F2] text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${corrobLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[460px]">
              <thead className="border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#8EA094]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Signal</th>
                  <th className="py-2 px-3 font-medium">Current Reading</th>
                  <th className="py-2 pl-3 font-medium text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFE9] dark:divide-[#1E2C25]">
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Phone Barometer</td>
                  <td className="py-2.5 px-3 font-mono">{pressureHpa.toFixed(1)} hPa ({deltaHpaNow > 0 ? `+${deltaHpaNow}` : deltaHpaNow})</td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[10.5px] text-[#59615C]">SIMULATED</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Regional MSL Pressure</td>
                  <td className="py-2.5 px-3 font-mono">{corrobWeather ? `${corrobWeather.pressureHpa} hPa (3h Δ −${corrobWeather.pressureDrop3hHpa})` : 'Fetching…'}</td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[10.5px] text-[#0B6A88] dark:text-[#89C4E1]">OPEN-METEO {corrobWeather?.sourceState || ''}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Regional 24h Rainfall</td>
                  <td className="py-2.5 px-3 font-mono">{corrobWeather ? `${corrobWeather.rainfall24hMm} mm · ${corrobWeather.humidityPct}% RH` : 'Fetching…'}</td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[10.5px] text-[#0B6A88] dark:text-[#89C4E1]">OPEN-METEO</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Device Motion / Lux</td>
                  <td className="py-2.5 px-3 font-mono">{displayedG}G · {ambientLux} lux</td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[10.5px] text-[#175132] dark:text-[#8AD3A5]">{liveMotionEnabled ? 'HYBRID LIVE' : 'SIMULATED'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              Corroboration verdict:{' '}
              <strong className={anyDeviceAnomaly && weatherConfirmedDrop ? 'text-[#A62828]' : 'text-[#13342A] dark:text-[#8CCAA0]'}>
                {anyDeviceAnomaly && weatherConfirmedDrop
                  ? 'Corroborated Weather Anomaly — Check Advisories'
                  : anyDeviceAnomaly
                  ? 'Local Device Anomaly Only (Not Weather-Confirmed)'
                  : 'Nominal Baseline'}
              </strong>
            </span>
            <span className="font-mono text-[10.5px] text-[#59615C]">{corrobWeather?.fetchedAt || ''}</span>
          </div>
        </div>

        {/* Backend Entrapment Log Control + Permissions */}
        <div className="lg:col-span-5 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#2E5E4A] dark:text-[#8CCAA0] inline-flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              Cluster Verification &amp; API Sync
            </div>
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Log Event to Backend
            </h2>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Submit the current barometer delta, shock G-force, and consenting nearby-phone cluster count to <code className="font-mono text-[11px]">POST /api/v1/sensors/entrapment-event</code>.
            </p>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-[#13342A] dark:text-[#D5DFD8]">Nearby Consenting Phones</label>
                <span className="font-mono font-semibold">{clusterPhones} device{clusterPhones > 1 ? 's' : ''} {clusterPhones >= 3 ? '(Corroborated)' : ''}</span>
              </div>
              <input type="range" min={1} max={12} step={1} value={clusterPhones} onChange={(e) => setClusterPhones(Number(e.target.value))} className="w-full accent-[#13342A]" />
            </div>
            <button
              type="button"
              disabled={syncingEvent}
              onClick={() => void handleLogEntrapmentToBackend()}
              className="w-full py-2.5 rounded-md bg-[#13342A] hover:bg-[#0D251E] disabled:opacity-65 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {syncingEvent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send Snapshot to SQLite
            </button>
          </div>

          <div className="pt-3 border-t border-[#E6E6E0] dark:border-[#24342C] space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#13342A] dark:text-[#F1F3EF]">
              <span className="inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Hardware Motion Access</span>
              <span className="font-mono text-[10px] text-[#59615C]">{support.isSecureContext ? 'HTTPS' : 'HTTP'}</span>
            </div>
            {motionError && <p className="text-[11px] text-[#A62828] dark:text-[#F0AAAA]">{motionError}</p>}
            <div className="flex flex-wrap gap-2 items-center">
              {!liveMotionEnabled ? (
                <button
                  type="button"
                  onClick={() => void requestMotionAccess()}
                  disabled={!support.motionApiPresent}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] disabled:opacity-50 cursor-pointer"
                >
                  Enable DeviceMotion
                </button>
              ) : (
                <button type="button" onClick={disableMotionAccess} className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#FBF2F2] text-[#A62828] border border-[#EBCBCB] cursor-pointer">
                  Disable Motion
                </button>
              )}
              <span className="text-[10.5px] text-[#59615C] inline-flex items-center gap-1">
                <Smartphone className="w-3 h-3" /> {liveMotionUpdatedAt ? `Live: ${liveMotionUpdatedAt}` : 'Local-only processing'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SQLite Persisted Entrapment Events + Local Timeline */}
      {persistedEvents.length > 0 && (
        <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Persisted Entrapment &amp; Cluster Events (SQLite)
            </h2>
            <span className="font-mono text-[10.5px] text-[#59615C]">{persistedTotal} total logged</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#8EA094]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Event ID</th>
                  <th className="py-2 px-3 font-medium">Basin</th>
                  <th className="py-2 px-3 font-medium">Δ Baro / Shock</th>
                  <th className="py-2 px-3 font-medium">Cluster</th>
                  <th className="py-2 px-3 font-medium">Prompt</th>
                  <th className="py-2 pl-3 font-medium text-right">Time (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFE9] dark:divide-[#1E2C25]">
                {persistedEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3 font-mono font-medium text-[#13342A] dark:text-[#F1F3EF]">{ev.id}</td>
                    <td className="py-2 px-3">{ev.basinId}</td>
                    <td className="py-2 px-3 font-mono">Δ{ev.deltaHpa} hPa · {ev.peakG}G</td>
                    <td className="py-2 px-3 font-mono">{ev.clusterPhones} phones</td>
                    <td className="py-2 px-3">
                      <span className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] ${ev.triggeredPrompt ? 'bg-[#FBF2F2] text-[#A62828]' : 'bg-[#EEF5F0] text-[#175132]'}`}>
                        {ev.triggeredPrompt ? 'CHECK-IN SENT' : 'OBSERVE'}
                      </span>
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-[#59615C]">
                      {new Date(ev.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 5. Local Sensor Event Timeline + CSV Export */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E2DC] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Session Sensor Timeline
            </h2>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
              Every sample transition tagged transparently with source provenance.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportTimelineCsv}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] hover:bg-[#F6F6F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({events.length})
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-[#F6F6F2] dark:bg-[#0E1512] border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#8EA094]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Time</th>
                <th className="px-4 py-2.5 font-medium">Sensor</th>
                <th className="px-4 py-2.5 font-medium">Change</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium">Interpretation</th>
                <th className="px-4 py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFE9] dark:divide-[#1E2C25]">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-2.5 font-mono text-[#59615C] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{ev.timestamp}</span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#13342A] dark:text-[#F1F3EF] whitespace-nowrap">{ev.sensorName}</td>
                  <td className="px-4 py-2.5">{ev.change}</td>
                  <td className={`px-4 py-2.5 font-mono text-[10.5px] font-medium whitespace-nowrap ${SOURCE_LABEL_STYLES[ev.sourceType]}`}>{ev.sourceType}</td>
                  <td className="px-4 py-2.5 text-[#59615C] dark:text-[#9AA99E]">{ev.interpretation}</td>
                  <td className={`px-4 py-2.5 font-mono text-[10.5px] font-medium text-right whitespace-nowrap ${EVENT_STATUS_STYLES[ev.verificationStatus]}`}>{ev.verificationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. Documentary Field Photography Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.sensorFieldOutpost} alt="Field hydrologist holding barometer and phone next to flood marker" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Barometric Checks</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Field Pressure Calibration</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Local handset pressure drops (&gt; 3 hPa) are always cross-checked against regional Open-Meteo surface pressure before issuing alerts.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.commsTowerCard} alt="Telecom relay tower in monsoon terrain" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Crowd Corroboration</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">3+ Phone Threshold</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Single-device drops never escalate public flood warnings; cluster corroboration filters accidental phone drops cleanly.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.citizenValleyPhone} alt="Citizen checking flood safety alert on phone in monsoon valley" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7D5312] dark:text-[#DFC07A]">Consent First</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Human-Confirmed Prompts</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Combined impact + pressure drops raise an interactive “Are you safe?” prompt before preparing a manual SOS beacon.
            </p>
          </div>
        </article>
      </section>

      {/* 7. Cross-Module Links + Consistent Safety Notice */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {SENSOR_MODULE_LINKS.map((item) => (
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
          <strong>Scientific &amp; Safety Notice:</strong> Phone sensors provide low-confidence contextual evidence only. Official IMD/CWC alerts, live GloFAS discharge, and human verification remain the basis for confirmed flood warnings. No emergency dispatch occurs automatically.
        </p>
      </div>
    </div>
  );
};
