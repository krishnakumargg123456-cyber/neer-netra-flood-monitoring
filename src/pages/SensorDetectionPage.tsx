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

const MAX_POINTS = 14;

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
  const { setActiveModule } = usePlatform();

  // Hardware capability probe
  const [support, setSupport] = useState<DeviceSensorSupport>(() => detectDeviceSensorSupport());

  // Simulated stream state (strictly separated from real hardware readings)
  const [streamActive, setStreamActive] = useState(true);
  const [stormStepIndex, setStormStepIndex] = useState<number | null>(null);
  const [simMovementActive, setSimMovementActive] = useState(false);

  const [pressureHpa, setPressureHpa] = useState(SENSOR_BASELINES.pressureHpa);
  const [ambientLux, setAmbientLux] = useState(SENSOR_BASELINES.ambientLux);
  const [simAccelMs2, setSimAccelMs2] = useState(SENSOR_BASELINES.accelMs2);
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

  // Real DeviceMotionEvent state (only enabled after explicit user action & permission)
  const [motionPermission, setMotionPermission] = useState<
    'not-requested' | 'granted' | 'denied' | 'unsupported'
  >('not-requested');
  const [liveMotionEnabled, setLiveMotionEnabled] = useState(false);
  const [liveAccelMs2, setLiveAccelMs2] = useState<number | null>(null);
  const [liveMotionUpdatedAt, setLiveMotionUpdatedAt] = useState<string | null>(null);
  const [motionError, setMotionError] = useState<string | null>(null);
  const lastMotionSampleRef = useRef<number>(0);

  // Sensor Event Timeline
  const [events, setEvents] = useState<SensorEventEntry[]>(() => [
    {
      id: 'init-1',
      timestamp: formatSensorTimeIST(),
      sensorName: 'System',
      change: 'Sensor Detection Engine initialized in simulated prototype mode.',
      sourceType: 'SIMULATED DATA',
      interpretation: 'Baseline demo streams ready. Hardware sensors not assumed active.',
      verificationStatus: 'DEMO',
    },
    {
      id: 'init-2',
      timestamp: formatSensorTimeIST(),
      sensorName: 'Barometer',
      change: `Baseline set to ${SENSOR_BASELINES.pressureHpa} hPa (simulated).`,
      sourceType: 'SIMULATED DATA',
      interpretation: 'No storm inferred from baseline value.',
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
        ...prev.slice(0, 15),
      ]);
    },
    []
  );

  // Re-check capabilities on mount (client-side)
  useEffect(() => {
    const detected = detectDeviceSensorSupport();
    setSupport(detected);
    if (!detected.motionApiPresent) {
      setMotionPermission('unsupported');
    }
  }, []);

  // Attach real DeviceMotion listener ONLY when user explicitly grants permission & enables it
  useEffect(() => {
    if (!liveMotionEnabled || motionPermission !== 'granted') return;

    const handler = (e: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastMotionSampleRef.current < 500) return; // Throttle UI updates cleanly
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
    return () => {
      window.removeEventListener('devicemotion', handler);
    };
  }, [liveMotionEnabled, motionPermission]);

  // Simulated stream loop (barometer, ambient light, and accelerometer if live motion is off)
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
            'DEMO scenario progression — supplementary signal only.',
            'DEMO'
          );
        }
      } else {
        setPressureHpa((prevP) => {
          const drift = (SENSOR_BASELINES.pressureHpa - prevP) * 0.15 + (Math.random() - 0.5) * 0.28;
          const nextP = Number((prevP + drift).toFixed(1));
          setPressureHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextP }]);
          return nextP;
        });
        setAmbientLux((prevL) => {
          const drift = (SENSOR_BASELINES.ambientLux - prevL) * 0.15 + (Math.random() - 0.5) * 8;
          const nextL = Math.max(30, Math.round(prevL + drift));
          setLuxHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextL }]);
          return nextL;
        });
      }

      // Keep accelerometer strictly independent unless user explicitly enables movement demo or real live motion
      if (!liveMotionEnabled) {
        const target = simMovementActive ? 11.8 : SENSOR_BASELINES.accelMs2;
        const spread = simMovementActive ? 1.4 : 0.22;
        const nextA = Number((target + (Math.random() - 0.5) * spread).toFixed(2));
        setSimAccelMs2(nextA);
        setAccelHistory((h) => [...h.slice(-(MAX_POINTS - 1)), { time: shortTs, value: nextA }]);
      }
    }, 2200);

    return () => window.clearInterval(timer);
  }, [streamActive, stormStepIndex, simMovementActive, liveMotionEnabled, appendEvent]);

  // Request explicit motion permission (contextual, user-initiated only)
  const requestMotionAccess = async () => {
    setMotionError(null);
    if (!support.motionApiPresent) {
      setMotionPermission('unsupported');
      setMotionError('DeviceMotionEvent API is not supported on this browser or device.');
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
          setMotionError('Motion permission denied. Simulated fallback remains clearly labeled.');
          appendEvent(
            'Accelerometer',
            'User denied device motion permission.',
            'UNAVAILABLE',
            'No live motion readings collected.',
            'UNVERIFIED'
          );
          return;
        }
      }
      setMotionPermission('granted');
      setLiveMotionEnabled(true);
      appendEvent(
        'Accelerometer',
        'Live browser DeviceMotion listener enabled by user consent.',
        'LIVE DEVICE DATA',
        'Awaiting device accelerometer events (desktop browsers may emit none).',
        'OBSERVED'
      );
    } catch {
      setMotionPermission('denied');
      setMotionError('Unable to access motion sensor permission in this browser context (HTTPS may be required).');
    }
  };

  const disableMotionAccess = () => {
    setLiveMotionEnabled(false);
    setLiveAccelMs2(null);
    setLiveMotionUpdatedAt(null);
    appendEvent(
      'Accelerometer',
      'Live browser DeviceMotion listener disabled by user.',
      'SIMULATED DATA',
      'Returned to clearly labeled simulated baseline.',
      'DEMO'
    );
  };

  // Scenario Controls
  const handleStartStormScenario = () => {
    setStormStepIndex(0);
    setStreamActive(true);
    appendEvent(
      'System',
      'Started repeatable DEMO storm signature scenario (pressure & light gradually decline; motion stays independent).',
      'SIMULATED DATA',
      'Simulation only — never triggers public alerts or SOS dispatch.',
      'DEMO'
    );
  };

  const handleResetNormal = () => {
    setStormStepIndex(null);
    setSimMovementActive(false);
    setPressureHpa(SENSOR_BASELINES.pressureHpa);
    setAmbientLux(SENSOR_BASELINES.ambientLux);
    setSimAccelMs2(SENSOR_BASELINES.accelMs2);
    setPressureHistory(buildBaselineSeries(SENSOR_BASELINES.pressureHpa, 0.35, 1));
    setLuxHistory(buildBaselineSeries(SENSOR_BASELINES.ambientLux, 10, 0));
    if (!liveMotionEnabled) {
      setAccelHistory(buildBaselineSeries(SENSOR_BASELINES.accelMs2, 0.18, 2));
    }
    setLastSimTick(formatSensorTimeIST());
    appendEvent(
      'System',
      'Simulation reset to baseline values (1001.3 hPa, 186 lux, 9.76 m/s²).',
      'SIMULATED DATA',
      'Historical DEMO events retained in timeline.',
      'DEMO'
    );
  };

  const handleToggleStream = () => {
    setStreamActive((prev) => {
      const next = !prev;
      appendEvent(
        'System',
        next
          ? 'Simulated sensor stream resumed.'
          : 'Simulated sensor stream paused (physical device hardware unaffected unless disabled below).',
        'SIMULATED DATA',
        'UI simulation state updated.',
        'DEMO'
      );
      return next;
    });
  };

  const handleToggleSimMovement = () => {
    setSimMovementActive((prev) => {
      const next = !prev;
      appendEvent(
        'Accelerometer',
        next
          ? 'Simulated device movement pattern enabled (independent from storm scenario).'
          : 'Simulated device movement returned to stationary baseline.',
        'SIMULATED DATA',
        'Movement alone never indicates flooding or structural damage.',
        'DEMO'
      );
      return next;
    });
  };

  // Derived trends & interpretations
  const pressureTrend = useMemo(
    () =>
      computeTrend(pressureHistory, 0.4, {
        up: 'Rising',
        down: 'Falling',
        flat: 'Stable',
      }),
    [pressureHistory]
  );

  const luxTrend = useMemo(
    () =>
      computeTrend(luxHistory, 12, {
        up: 'Increasing',
        down: 'Decreasing',
        flat: 'Stable',
      }),
    [luxHistory]
  );

  const displayedAccel = liveMotionEnabled && liveAccelMs2 !== null ? liveAccelMs2 : simAccelMs2;
  const accelClassification = liveMotionEnabled
    ? liveAccelMs2 === null
      ? 'Unavailable (no hardware events)'
      : Math.abs(liveAccelMs2 - 9.81) > 1.2
      ? 'Device movement detected'
      : 'Stable'
    : Math.abs(simAccelMs2 - SENSOR_BASELINES.accelMs2) > 0.9
    ? 'Device movement detected'
    : 'Stable';

  const pressureNotableDrop = pressureHpa <= SENSOR_BASELINES.pressureHpa - 3.0;
  const luxNotableDrop = ambientLux <= SENSOR_BASELINES.ambientLux - 60;
  const anyDeviceSignalAnomaly =
    pressureNotableDrop || luxNotableDrop || accelClassification === 'Device movement detected';

  const stormActive = stormStepIndex !== null;

  return (
    <div className="space-y-10 pb-12">
      {/* 1. HEADER & MODULE INTRODUCTION */}
      <section className="space-y-5 pb-6 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <div className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0]">
              Module 10 · Smartphone Environmental Signals · Prototype
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight leading-tight">
              Sensor Detection Engine
            </h1>
            <p className="text-sm sm:text-base text-[#525B54] dark:text-[#C5D1C7] leading-relaxed max-w-2xl">
              Understand local environmental changes through smartphone sensor signals, and combine
              them with verified weather and hydrological information for better situational
              awareness.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="font-semibold text-[#92400E] dark:text-[#FCD34D]">
                PROTOTYPE MODE · SIMULATED SENSOR STREAM
              </span>
              <span aria-hidden="true" className="text-[#B8B4A7]">·</span>
              <span className={streamActive ? 'text-[#166534] dark:text-[#86EFAC] font-medium' : 'text-[#525B54] dark:text-[#A8B9A0] font-medium'}>
                {streamActive ? 'Stream Running' : 'Stream Paused'}
              </span>
              {stormActive && (
                <>
                  <span aria-hidden="true" className="text-[#B8B4A7]">·</span>
                  <span className="font-semibold text-[#B45309] dark:text-[#FCD34D]">
                    DEMO SCENARIO ACTIVE
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartStormScenario}
              className="px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] border border-[#E7E8E1] dark:border-[#2E4539] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#E2DDD0] dark:hover:bg-[#294034] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CloudLightning className="w-4 h-4" />
              Test Storm Signature
            </button>
            <button
              type="button"
              onClick={handleResetNormal}
              className="px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#2E4539] text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Normal
            </button>
            <button
              type="button"
              onClick={handleToggleStream}
              className="px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {streamActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {streamActive ? 'Pause Stream' : 'Resume Stream'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. THREE DETAILED SENSOR MONITORING CARDS */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* A. Barometer */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
              <Gauge className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Barometer – Air Pressure</h2>
            </div>
            <span className={`text-[10.5px] font-semibold shrink-0 ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>
              SIMULATED DATA
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <div className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              {pressureHpa.toFixed(1)}
              <span className="text-base font-normal text-[#525B54] dark:text-[#A8B9A0] ml-1.5">
                hPa
              </span>
            </div>
            <span
              className={`text-xs font-semibold ${
                pressureTrend === 'Falling'
                  ? 'text-[#B45309] dark:text-[#FCD34D]'
                  : 'text-[#166534] dark:text-[#86EFAC]'
              }`}
            >
              {pressureTrend}
            </span>
          </div>

          <div className="h-[115px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pressureHistory} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnBaroFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#183D32" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#183D32" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.45} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 10, fill: '#525B54' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: '#E7E8E1',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#242824',
                  }}
                  formatter={(v: unknown) => [`${Number(v).toFixed(1)} hPa`, 'Pressure (Demo)']}
                />
                <Area type="monotone" dataKey="value" stroke="#183D32" strokeWidth={2} fill="url(#nnBaroFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <dl className="space-y-1 text-[11px] text-[#525B54] dark:text-[#96A69A] pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
            <div className="flex justify-between gap-2">
              <dt>Availability</dt>
              <dd className="text-[#242824] dark:text-[#C5D1C7]">
                {support.barometerApiPresent ? 'API Present (Simulated here)' : 'Hardware Unavailable · Simulated'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last Updated</dt>
              <dd className="font-mono tabular-nums">{lastSimTick}</dd>
            </div>
          </dl>

          <p className="mt-auto text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Atmospheric pressure changes may provide supplementary information about approaching
            weather systems. A pressure drop alone cannot establish rainfall intensity or flood
            risk.
          </p>
        </article>

        {/* B. Accelerometer */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
              <Activity className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Accelerometer – Device Motion</h2>
            </div>
            <span
              className={`text-[10.5px] font-semibold shrink-0 ${
                liveMotionEnabled
                  ? SOURCE_LABEL_STYLES['LIVE DEVICE DATA']
                  : SOURCE_LABEL_STYLES['SIMULATED DATA']
              }`}
            >
              {liveMotionEnabled ? 'LIVE DEVICE DATA' : 'SIMULATED DATA'}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <div className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              {liveMotionEnabled && liveAccelMs2 === null ? '—' : displayedAccel.toFixed(2)}
              <span className="text-base font-normal text-[#525B54] dark:text-[#A8B9A0] ml-1.5">
                m/s²
              </span>
            </div>
            <span
              className={`text-xs font-semibold text-right ${
                accelClassification === 'Device movement detected'
                  ? 'text-[#B45309] dark:text-[#FCD34D]'
                  : accelClassification.startsWith('Unavailable')
                  ? 'text-[#64748B] dark:text-[#94A3B8]'
                  : 'text-[#166534] dark:text-[#86EFAC]'
              }`}
            >
              {accelClassification}
            </span>
          </div>

          <div className="h-[115px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={accelHistory} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnAccelFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#244B3B" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#244B3B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.45} />
                <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tick={{ fontSize: 10, fill: '#525B54' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: '#E7E8E1',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#242824',
                  }}
                  formatter={(v: unknown) => [
                    `${Number(v).toFixed(2)} m/s²`,
                    liveMotionEnabled ? 'Magnitude (Device)' : 'Magnitude (Demo)',
                  ]}
                />
                <Area type="monotone" dataKey="value" stroke="#244B3B" strokeWidth={2} fill="url(#nnAccelFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <dl className="space-y-1 text-[11px] text-[#525B54] dark:text-[#96A69A] pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
            <div className="flex justify-between gap-2">
              <dt>Permission / API</dt>
              <dd className="text-[#242824] dark:text-[#C5D1C7] capitalize">
                {motionPermission.replace('-', ' ')}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last Updated</dt>
              <dd className="font-mono tabular-nums">
                {liveMotionEnabled ? liveMotionUpdatedAt || 'Awaiting events' : lastSimTick}
              </dd>
            </div>
          </dl>

          {!liveMotionEnabled && (
            <button
              type="button"
              onClick={handleToggleSimMovement}
              className="px-3 py-1.5 text-[11px] font-medium rounded-md border border-[#E7E8E1] dark:border-[#2E4539] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              {simMovementActive ? 'Stop Simulated Movement' : 'Simulate Device Movement (Independent)'}
            </button>
          )}

          <p className="mt-auto text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Device motion can help identify movement patterns or unusual handling. It is not a
            reliable measurement of floodwater, ground vibration, or structural damage, and never
            triggers an SOS automatically.
          </p>
        </article>

        {/* C. Ambient Light */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
              <Sun className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">Ambient Light – Illuminance</h2>
            </div>
            <span className={`text-[10.5px] font-semibold shrink-0 ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>
              SIMULATED DATA
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <div className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              {ambientLux}
              <span className="text-base font-normal text-[#525B54] dark:text-[#A8B9A0] ml-1.5">
                lux
              </span>
            </div>
            <span
              className={`text-xs font-semibold ${
                luxTrend === 'Decreasing'
                  ? 'text-[#B45309] dark:text-[#FCD34D]'
                  : 'text-[#166534] dark:text-[#86EFAC]'
              }`}
            >
              {luxTrend}
            </span>
          </div>

          <div className="h-[115px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={luxHistory} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nnLuxFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A8B9A0" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A8B9A0" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.45} />
                <YAxis domain={[0, 'dataMax + 30']} tick={{ fontSize: 10, fill: '#525B54' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: '#E7E8E1',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#242824',
                  }}
                  formatter={(v: unknown) => [`${Math.round(Number(v))} lux`, 'Illuminance (Demo)']}
                />
                <Area type="monotone" dataKey="value" stroke="#6E8565" strokeWidth={2} fill="url(#nnLuxFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <dl className="space-y-1 text-[11px] text-[#525B54] dark:text-[#96A69A] pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
            <div className="flex justify-between gap-2">
              <dt>Availability</dt>
              <dd className="text-[#242824] dark:text-[#C5D1C7]">
                {support.ambientLightApiPresent ? 'API Present (Simulated here)' : 'Unsupported · Simulated'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last Updated</dt>
              <dd className="font-mono tabular-nums">{lastSimTick}</dd>
            </div>
          </dl>

          <p className="mt-auto text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Changes in ambient brightness may provide weak contextual information. Darkness can also
            result from indoor lighting, device placement, shade, or nighttime conditions.
          </p>
        </article>
      </section>

      {/* 3. SIGNAL INTERPRETATION VS CONFIRMED FLOOD DETECTION */}
      <section className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Signal Interpretation vs Confirmed Flood Detection
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Smartphone signals can never independently elevate a basin to Confirmed Flood Detection.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0]">
                Stage 1
              </span>
              <ArrowRight className="hidden md:block w-4 h-4 text-[#A8B9A0]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Smartphone Environmental Signals
            </h3>
            <dl className="space-y-2 text-xs flex-1">
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Sources</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Barometer, accelerometer, ambient light</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Output</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Local device-level observations</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Current Status</dt>
                <dd className={`font-semibold ${anyDeviceSignalAnomaly ? 'text-[#B45309] dark:text-[#FCD34D]' : 'text-[#166534] dark:text-[#86EFAC]'}`}>
                  {anyDeviceSignalAnomaly ? 'Anomaly observed (Demo)' : 'Nominal (Demo)'}
                </dd>
              </div>
            </dl>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
              Meaning: Supplementary information only.
            </div>
          </div>

          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0]">
                Stage 2
              </span>
              <ArrowRight className="hidden md:block w-4 h-4 text-[#A8B9A0]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Corroborated Weather Risk
            </h3>
            <dl className="space-y-2 text-xs flex-1">
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Sources</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Regional rainfall feed, weather observations, consenting device clusters</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Output</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Contextual weather-risk assessment</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Current Status</dt>
                <dd className={`font-semibold ${SOURCE_LABEL_STYLES['PENDING INTEGRATION']}`}>
                  PENDING INTEGRATION
                </dd>
              </div>
            </dl>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
              Live multi-device cluster ingestion not connected in this prototype.
            </div>
          </div>

          <div className="bg-[#F0EDE5]/80 dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0]">
                Stage 3
              </span>
              <ShieldCheck className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Confirmed Flood Detection
            </h3>
            <dl className="space-y-2 text-xs flex-1">
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Sources</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Verified river-gauge threshold crossing, official bulletin, or authorized field verification</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Output</dt>
                <dd className="text-[#242824] dark:text-[#EEF2EE]">Officially sourced flood information</dd>
              </div>
              <div>
                <dt className="text-[#525B54] dark:text-[#96A69A]">Current Status</dt>
                <dd className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Not confirmed
                </dd>
              </div>
            </dl>
            <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
              Smartphone sensors can never change this stage to confirmed.
            </div>
          </div>
        </div>
      </section>

      {/* 4. ENVIRONMENTAL SIGNAL CORRELATION & 5. PERMISSIONS / PRIVACY */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        {/* Environmental Signal Correlation */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Environmental Signal Correlation
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              No flood probability percentage is invented from smartphone readings. Missing feeds
              display &ldquo;Unavailable&rdquo; or &ldquo;Pending Integration&rdquo; — never zero.
            </p>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs min-w-[480px]">
              <thead className="border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Signal</th>
                  <th className="py-2.5 px-3 font-medium">Layer</th>
                  <th className="py-2.5 px-3 font-medium">Current Reading / State</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
                <tr>
                  <td className="py-3 pr-3 font-medium text-[#242824] dark:text-[#EEF2EE]">Atmospheric Pressure</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#C5D1C7]">Device Observation</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-[#242824] dark:text-[#EEF2EE]">{pressureHpa.toFixed(1)} hPa ({pressureTrend})</td>
                  <td className={`py-3 pl-3 font-semibold text-right ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>SIMULATED DATA</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-medium text-[#242824] dark:text-[#EEF2EE]">Ambient Brightness</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#C5D1C7]">Device Observation</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-[#242824] dark:text-[#EEF2EE]">{ambientLux} lux ({luxTrend})</td>
                  <td className={`py-3 pl-3 font-semibold text-right ${SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>SIMULATED DATA</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-medium text-[#242824] dark:text-[#EEF2EE]">Device Motion</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#C5D1C7]">Device Observation</td>
                  <td className="py-3 px-3 text-[#242824] dark:text-[#EEF2EE]">{accelClassification}</td>
                  <td className={`py-3 pl-3 font-semibold text-right ${liveMotionEnabled ? SOURCE_LABEL_STYLES['LIVE DEVICE DATA'] : SOURCE_LABEL_STYLES['SIMULATED DATA']}`}>
                    {liveMotionEnabled ? 'LIVE DEVICE DATA' : 'SIMULATED DATA'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-medium text-[#242824] dark:text-[#EEF2EE]">Regional Rainfall</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#C5D1C7]">Weather Corroboration</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#A8B9A0]">View in Live Flood Map (Module 02)</td>
                  <td className={`py-3 pl-3 font-semibold text-right ${SOURCE_LABEL_STYLES['WEATHER FEED']}`}>WEATHER FEED</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-medium text-[#242824] dark:text-[#EEF2EE]">Official River Levels</td>
                  <td className="py-3 px-3 text-[#525B54] dark:text-[#C5D1C7]">Official Flood Verification</td>
                  <td className="py-3 px-3 text-[#B91C1C] dark:text-[#FCA5A5]">Unavailable (live CWC pending)</td>
                  <td className={`py-3 pl-3 font-semibold text-right ${SOURCE_LABEL_STYLES['OFFICIAL SOURCE']}`}>UNAVAILABLE</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 rounded-lg bg-[#F0EDE5] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs text-[#525B54] dark:text-[#C5D1C7]">
            Sensor signals are low-confidence contextual indicators. Reliable flood assessment
            requires independent meteorological and hydrological evidence.
          </div>
        </div>

        {/* Sensor Permissions & Privacy */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-2">
              <Lock className="w-5 h-5 shrink-0" />
              Sensor Permissions &amp; Privacy
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Browser hardware access is optional, explicit, and processed locally.
            </p>
          </div>

          <dl className="space-y-2 text-xs py-3 border-y border-[#E7E8E1] dark:border-[#24362D]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B54] dark:text-[#96A69A]">Secure Context (HTTPS)</dt>
              <dd className="font-medium text-[#242824] dark:text-[#EEF2EE]">
                {support.isSecureContext ? 'Yes' : 'No'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B54] dark:text-[#96A69A]">Barometer API</dt>
              <dd className="text-[#64748B] dark:text-[#94A3B8]">
                {support.barometerApiPresent ? 'Present in browser' : 'Unsupported'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B54] dark:text-[#96A69A]">Ambient Light API</dt>
              <dd className="text-[#64748B] dark:text-[#94A3B8]">
                {support.ambientLightApiPresent ? 'Present in browser' : 'Unsupported'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#525B54] dark:text-[#96A69A]">DeviceMotion API</dt>
              <dd className="text-[#242824] dark:text-[#EEF2EE]">
                {support.motionApiPresent ? 'Present (foreground only)' : 'Unsupported'}
              </dd>
            </div>
          </dl>

          <ul className="space-y-1.5 text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            <li className="flex items-start gap-2">
              <Smartphone className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8B9A0]" />
              <span>Desktop browsers generally lack barometer and ambient light hardware sensors.</span>
            </li>
            <li className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8B9A0]" />
              <span>Readings are processed locally; uploading to any backend requires explicit user consent.</span>
            </li>
          </ul>

          {motionError && (
            <div className="p-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#321616] border border-[#FECACA] dark:border-[#7F1D1D] text-[11.5px] text-[#991B1B] dark:text-[#FCA5A5]">
              {motionError}
            </div>
          )}

          <div className="mt-auto flex flex-wrap gap-2 pt-2">
            {!liveMotionEnabled ? (
              <button
                type="button"
                onClick={() => void requestMotionAccess()}
                disabled={!support.motionApiPresent}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Request Motion Permission
              </button>
            ) : (
              <button
                type="button"
                onClick={disableMotionAccess}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] bg-[#F0EDE5] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] hover:bg-[#E2DDD0] cursor-pointer whitespace-nowrap"
              >
                Disable Sensor Access
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 5. SENSOR EVENT TIMELINE */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Sensor Event Timeline
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Simulated scenario events are always tagged DEMO and never labeled as real-world
              observations.
            </p>
          </div>
          <span className="font-mono tabular-nums text-[11px] text-[#525B54] dark:text-[#96A69A]">
            {events.length} logged
          </span>
        </div>

        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-[#F0EDE5]/70 dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-medium">Sensor</th>
                <th className="px-4 py-2.5 font-medium">Observed Change</th>
                <th className="px-4 py-2.5 font-medium">Source Type</th>
                <th className="px-4 py-2.5 font-medium">Interpretation</th>
                <th className="px-4 py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {ev.timestamp}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#242824] dark:text-[#EEF2EE] whitespace-nowrap">
                    {ev.sensorName}
                  </td>
                  <td className="px-4 py-2.5 text-[#242824] dark:text-[#EEF2EE]">{ev.change}</td>
                  <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${SOURCE_LABEL_STYLES[ev.sourceType]}`}>
                    {ev.sourceType}
                  </td>
                  <td className="px-4 py-2.5 text-[#525B54] dark:text-[#C5D1C7]">
                    {ev.interpretation}
                  </td>
                  <td className={`px-4 py-2.5 font-semibold text-right whitespace-nowrap ${EVENT_STATUS_STYLES[ev.verificationStatus]}`}>
                    {ev.verificationStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. CROSS-MODULE INTEGRATION */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Cross-Module Integration
          </h2>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
            Clear boundaries for how smartphone signals connect across NeerNetra.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SENSOR_MODULE_LINKS.map((item) => (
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

      {/* 7. FINAL SAFETY NOTICE */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Barometer Trigger (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">&gt; 3 hPa Drop</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Flags rapid storm / pressure drop for corroboration.</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Shock / Impact Trigger (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">&gt; 3.5G Shock</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Collapse &amp; entrapment detection (auto-confirm).</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Crowd Confirmation (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">“Are you safe?”</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Cross-checked across 3+ nearby phones.</p>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">Auto-SOS Fail-Safe (PDF Spec)</div>
            <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">15% Battery Save</div>
            <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">Shares 5-sec GPS breadcrumbs to NDRF triage.</p>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2211] border border-[#FDE68A] dark:border-[#5C491D] flex items-start gap-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <div className="font-semibold">Scientific &amp; Safety Notice</div>
            <p>
              Smartphone sensor anomalies can indicate changes in local atmospheric pressure,
              device movement, or ambient brightness. These observations are supplementary and
              cannot confirm a flood event. Official weather bulletins, verified river-gauge
              readings, and authorized disaster-management information must remain the basis for
              confirmed flood status.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
          <span>Team CipherNova · Browser-based sensors do not run continuously in the background.</span>
          <span className="font-display font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            NeerNetra — Predict. Protect. Prepare.
          </span>
        </div>
      </section>
    </div>
  );
};
