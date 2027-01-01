import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  RotateCcw,
  Play,
  MapPin,
  Info,
  AlertTriangle,
  SlidersHorizontal,
  Activity,
  CloudRain,
  Layers,
  ShieldCheck,
  Phone,
  ArrowRight,
  CheckCircle2,
  Database,
  Cpu,
  Clock,
  Siren,
  Users,
  Bell,
  LifeBuoy,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { LiveIntelligenceDesk } from '../components/LiveIntelligenceDesk';
import {
  AI_PREDICTION_BASINS,
  DEFAULT_RISK_THRESHOLDS,
  runPrototypePrediction,
  type ExtendedRiskCategory,
  type PredictionBasinProfile,
  type RiskThresholds,
} from '../data/predictionEngine';
import { VERIFIED_MONITORING_STATIONS } from '../data/geoDataService';
import type { ModuleId } from '../types';

const HORIZON_OPTIONS = [6, 12, 24, 48, 72] as const;

const CATEGORY_THEME: Record<
  ExtendedRiskCategory,
  { color: string; bg: string; border: string; text: string; darkBg: string; darkBorder: string; darkText: string }
> = {
  Low: {
    color: '#2F6F4E',
    bg: 'bg-[#EEF6F1]',
    border: 'border-[#B9D8C6]',
    text: 'text-[#1E5238]',
    darkBg: 'dark:bg-[#172B21]',
    darkBorder: 'dark:border-[#2B4E3C]',
    darkText: 'dark:text-[#8CD1AC]',
  },
  Moderate: {
    color: '#C79222',
    bg: 'bg-[#FBF6E9]',
    border: 'border-[#E9D39F]',
    text: 'text-[#825B0C]',
    darkBg: 'dark:bg-[#2B2415]',
    darkBorder: 'dark:border-[#5C4B24]',
    darkText: 'dark:text-[#F0CA6C]',
  },
  High: {
    color: '#E99A38',
    bg: 'bg-[#FCF2E8]',
    border: 'border-[#EFCAA5]',
    text: 'text-[#965011]',
    darkBg: 'dark:bg-[#2E2014]',
    darkBorder: 'dark:border-[#633E1E]',
    darkText: 'dark:text-[#F3B773]',
  },
  'Very High': {
    color: '#D94343',
    bg: 'bg-[#FBECEC]',
    border: 'border-[#EEB9B9]',
    text: 'text-[#972323]',
    darkBg: 'dark:bg-[#2E1717]',
    darkBorder: 'dark:border-[#632929]',
    darkText: 'dark:text-[#F29A9A]',
  },
};

function resolveInitialProfileId(platformBasinId: string): string {
  const exact = AI_PREDICTION_BASINS.find(
    (p) => p.id === platformBasinId || p.platformBasinId === platformBasinId
  );
  return exact ? exact.id : 'brahmaputra';
}

export const AIPredictionPage: React.FC = () => {
  const {
    selectedBasinId,
    setSelectedBasinId,
    openBasinOnMap,
    setActiveModule,
    addActivityLog,
  } = usePlatform();

  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    resolveInitialProfileId(selectedBasinId)
  );
  const selectedBasin: PredictionBasinProfile = useMemo(
    () => AI_PREDICTION_BASINS.find((b) => b.id === activeProfileId) || AI_PREDICTION_BASINS[0],
    [activeProfileId]
  );

  const [rainfallMm24h, setRainfallMm24h] = useState(selectedBasin.defaults.rainfallMm24h);
  const [riverRatio, setRiverRatio] = useState(selectedBasin.defaults.riverLevelRatio);
  const [soilMoisturePct, setSoilMoisturePct] = useState(selectedBasin.defaults.soilMoisturePct);
  const [slopeDeg, setSlopeDeg] = useState(selectedBasin.defaults.slopeDeg);
  const [sensorAnomalyScore, setSensorAnomalyScore] = useState(
    selectedBasin.defaults.sensorAnomalyScore
  );
  const [forecastWindowHours, setForecastWindowHours] = useState<number>(24);

  const [thresholds, setThresholds] = useState<RiskThresholds>(DEFAULT_RISK_THRESHOLDS);
  const [showThresholdConfig, setShowThresholdConfig] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<'Ready' | 'Running' | 'Completed'>('Ready');
  const [lastExecutedAt, setLastExecutedAt] = useState<string>(() =>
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
  const [toast, setToast] = useState<string | null>(null);
  const runTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (runTimerRef.current) window.clearTimeout(runTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  const applyBasinProfile = (profile: PredictionBasinProfile, silent = false) => {
    setActiveProfileId(profile.id);
    if (profile.platformBasinId) setSelectedBasinId(profile.platformBasinId);
    setRainfallMm24h(profile.defaults.rainfallMm24h);
    setRiverRatio(profile.defaults.riverLevelRatio);
    setSoilMoisturePct(profile.defaults.soilMoisturePct);
    setSlopeDeg(profile.defaults.slopeDeg);
    setSensorAnomalyScore(profile.defaults.sensorAnomalyScore);
    setExecutionStatus('Completed');
    setLastExecutedAt(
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
    if (!silent) {
      showToast(`Loaded demonstration inputs for ${profile.name}`);
    }
  };

  const resetInputs = () => {
    setRainfallMm24h(selectedBasin.defaults.rainfallMm24h);
    setRiverRatio(selectedBasin.defaults.riverLevelRatio);
    setSoilMoisturePct(selectedBasin.defaults.soilMoisturePct);
    setSlopeDeg(selectedBasin.defaults.slopeDeg);
    setSensorAnomalyScore(selectedBasin.defaults.sensorAnomalyScore);
    setForecastWindowHours(24);
    setExecutionStatus('Ready');
    showToast(`Reset parameters to ${selectedBasin.name} demonstration defaults.`);
  };

  const triggerPredictionRun = (label: string) => {
    if (runTimerRef.current) window.clearTimeout(runTimerRef.current);
    setIsRunning(true);
    setExecutionStatus('Running');
    runTimerRef.current = window.setTimeout(() => {
      setIsRunning(false);
      setExecutionStatus('Completed');
      setLastExecutedAt(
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
      addActivityLog(
        `${label}: ${selectedBasin.name} (${forecastWindowHours}h prototype window)`,
        'AI Flood Prediction'
      );
      showToast(`Prototype ensemble updated for ${selectedBasin.name} (+${forecastWindowHours}h).`);
    }, 450);
  };

  const prediction = useMemo(
    () =>
      runPrototypePrediction(
        { dangerLevelM: selectedBasin.dangerLevelRefM, name: selectedBasin.name },
        {
          rainfallMm24h,
          riverLevelRatio: riverRatio,
          soilMoisturePct,
          slopeDeg,
          sensorAnomalyScore,
          forecastWindowHours,
        },
        thresholds
      ),
    [
      selectedBasin,
      rainfallMm24h,
      riverRatio,
      soilMoisturePct,
      slopeDeg,
      sensorAnomalyScore,
      forecastWindowHours,
      thresholds,
    ]
  );

  const catStyle = CATEGORY_THEME[prediction.riskCategory];

  const linkedStations = useMemo(() => {
    const basinFirstWord = selectedBasin.name.split(' ')[0].toLowerCase();
    return VERIFIED_MONITORING_STATIONS.filter(
      (s) =>
        s.river.toLowerCase().includes(basinFirstWord) ||
        s.basin.toLowerCase().includes(basinFirstWord)
    );
  }, [selectedBasin]);

  const historicalData = useMemo(
    () => [
      {
        label: '2022 Peak',
        levelM: selectedBasin.historicalPeak2022M,
        fill: '#477B9D',
      },
      {
        label: '2024 Peak',
        levelM: selectedBasin.historicalPeak2024M,
        fill: '#244B3B',
      },
      {
        label: 'Danger Ref',
        levelM: selectedBasin.dangerLevelRefM,
        fill: '#E99A38',
      },
      {
        label: 'Simulated Peak',
        levelM: prediction.simulatedPeakLevelM,
        fill: '#D94343',
      },
    ],
    [selectedBasin, prediction.simulatedPeakLevelM]
  );

  // Circular gauge math
  const gaugeRadius = 68;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - prediction.ensembleRiskPct / 100);

  const connectedWorkflow: {
    id: ModuleId;
    title: string;
    desc: string;
    icon: React.ReactNode;
    active?: boolean;
  }[] = [
    {
      id: 'prediction',
      title: 'AI Flood Prediction',
      desc: 'Estimate prototype basin risk & drivers',
      icon: <Cpu className="w-4 h-4" />,
      active: true,
    },
    {
      id: 'alerts',
      title: 'Smart Alerts',
      desc: 'Review advisory tiers & notifications',
      icon: <Bell className="w-4 h-4" />,
    },
    {
      id: 'community',
      title: 'Community Updates',
      desc: 'Verify local ground observations',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'sos',
      title: 'Emergency SOS',
      desc: 'Manual citizen distress submission',
      icon: <Siren className="w-4 h-4" />,
    },
    {
      id: 'rescue',
      title: 'Rescue Coordination',
      desc: 'Authorized responder dispatch queue',
      icon: <LifeBuoy className="w-4 h-4" />,
    },
  ];

  const handleExploreOnMap = () => {
    openBasinOnMap(selectedBasin.platformBasinId || selectedBasin.mapCfgBasinId);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Subtle in-app toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#183D32] text-[#FAFAF7] border border-[#2C5B4B] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#A8B9A0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 2. PAGE HEADER */}
      <div className="pb-6 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="max-w-3xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#A8B9A0] mb-1.5">
              MODULE 03 · AI FLOOD INTELLIGENCE
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight">
              AI Flood Prediction
            </h1>
            <p className="mt-2 text-base font-medium text-[#244B3B] dark:text-[#C5D1C7]">
              Understand how environmental conditions combine to estimate potential flood risk across different river basins.
            </p>
            <p className="mt-1 text-sm text-[#525B54] dark:text-[#98A89D] leading-relaxed">
              Explore prototype flood-risk predictions using rainfall, river levels, soil saturation, terrain characteristics and environmental sensor inputs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={resetInputs}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#DCE6DE] rounded-lg hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Basin Defaults
            </button>
            <button
              type="button"
              onClick={() => triggerPredictionRun('Test Prediction')}
              disabled={isRunning}
              className="px-3.5 py-2 text-xs font-medium bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] disabled:opacity-70 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunning ? 'Calculating...' : 'Test Prediction'}
            </button>
            <button
              type="button"
              onClick={handleExploreOnMap}
              className="px-3.5 py-2 text-xs font-medium bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DCD8CC] dark:border-[#2D4438] text-[#183D32] dark:text-[#DCE6DE] rounded-lg hover:bg-[#E6E1D5] dark:hover:bg-[#23372C] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              View Live Flood Map
            </button>
          </div>
        </div>

        {/* Model Status Metadata Strip */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
          <StatusMetaItem label="AI MODEL STATUS" value="Prototype Ensemble" note="Demonstration output" />
          <StatusMetaItem label="MODEL TYPES" value="Random Forest + LSTM" note="Weighted browser proxy" />
          <StatusMetaItem label="FORECAST HORIZON" value="1–72 Hours" note={`Active: +${forecastWindowHours}h window`} />
          <StatusMetaItem
            label="EXECUTION STATE"
            value={isRunning ? 'Running...' : executionStatus}
            note={`Updated: ${lastExecutedAt}`}
          />
        </div>
      </div>

      {/* LIVE Multi-Source Telemetry & In-Browser 12-Tree ML Ensemble */}
      <LiveIntelligenceDesk />

      {/* 3. PROTOTYPE TRANSPARENCY BANNER */}
      <div className="bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438] rounded-xl px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0] shrink-0 mt-0.5" />
          <p className="text-xs text-[#242824] dark:text-[#DCE6DE] leading-relaxed">
            <strong>Prototype Notice:</strong> Current outputs are generated using a transparent demonstration model approximating Random Forest and LSTM behavior. These results are not scientifically validated operational flood forecasts and must not replace official IMD or CWC bulletins.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E99A38]/50 bg-[#FCF2E8] dark:bg-[#2E2014] text-[#965011] dark:text-[#F3B773] text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap shrink-0">
          <AlertTriangle className="w-3 h-3" />
          DEMO MODEL – NOT OPERATIONAL FORECAST
        </span>
      </div>

      {/* 4. FLOOD RISK OVERVIEW + 5. MODEL INTELLIGENCE COMPARISON */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Large Circular Risk Overview */}
        <section className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  Estimated Risk Classification
                </h2>
                <div className="text-xs text-[#525B54] dark:text-[#98A89D] mt-0.5">
                  {selectedBasin.displayLabel} · {forecastWindowHours}-Hour Window
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowThresholdConfig((v) => !v)}
                className="px-2.5 py-1.5 text-[11px] font-medium border border-[#E7E8E1] dark:border-[#24362D] rounded-md text-[#183D32] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                Thresholds
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
              <div className="relative w-[176px] h-[176px] shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 164 164" aria-hidden="true">
                  <circle
                    cx="82"
                    cy="82"
                    r={gaugeRadius}
                    fill="none"
                    stroke="currentColor"
                    className="text-[#E7E8E1] dark:text-[#24362D]"
                    strokeWidth="12"
                  />
                  <circle
                    cx="82"
                    cy="82"
                    r={gaugeRadius}
                    fill="none"
                    stroke={catStyle.color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={gaugeCircumference}
                    strokeDashoffset={gaugeOffset}
                    style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] uppercase tracking-wider font-medium text-[#525B54] dark:text-[#A8B9A0]">
                    Risk Score
                  </span>
                  <span className="font-display text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums leading-none mt-1">
                    {prediction.ensembleRiskPct}%
                  </span>
                  <span
                    className={`mt-1.5 px-2 py-0.5 rounded text-[11px] font-semibold border ${catStyle.bg} ${catStyle.border} ${catStyle.text} ${catStyle.darkBg} ${catStyle.darkBorder} ${catStyle.darkText}`}
                  >
                    {prediction.riskCategory}
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-3 w-full">
                <div className="grid grid-cols-2 sm:grid-cols-1 gap-3">
                  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">Peak Estimated Risk</div>
                    <div className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums mt-0.5">
                      +{prediction.peakHour} Hours
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">Classification Band</div>
                    <div className="text-sm font-semibold text-[#242824] dark:text-[#EEF2EE] mt-0.5">
                      {prediction.riskCategory}{' '}
                      <span className="text-xs font-normal text-[#525B54] dark:text-[#98A89D]">
                        (Proto threshold)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                  <span className="font-semibold tracking-wider uppercase text-[#965011] dark:text-[#F3B773]">
                    SIMULATED PROTOTYPE OUTPUT
                  </span>
                  <span className="tabular-nums">Not a probability</span>
                </div>
              </div>
            </div>
          </div>

          {/* Configurable prototype threshold legend */}
          <div className="mt-4 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
              <div className="rounded px-1.5 py-1 bg-[#EEF6F1] dark:bg-[#172B21] text-[#1E5238] dark:text-[#8CD1AC] border border-[#B9D8C6] dark:border-[#2B4E3C]">
                <div className="font-semibold">Low</div>
                <div className="tabular-nums">0–{thresholds.moderateMin - 1}%</div>
              </div>
              <div className="rounded px-1.5 py-1 bg-[#FBF6E9] dark:bg-[#2B2415] text-[#825B0C] dark:text-[#F0CA6C] border border-[#E9D39F] dark:border-[#5C4B24]">
                <div className="font-semibold">Moderate</div>
                <div className="tabular-nums">
                  {thresholds.moderateMin}–{thresholds.highMin - 1}%
                </div>
              </div>
              <div className="rounded px-1.5 py-1 bg-[#FCF2E8] dark:bg-[#2E2014] text-[#965011] dark:text-[#F3B773] border border-[#EFCAA5] dark:border-[#633E1E]">
                <div className="font-semibold">High</div>
                <div className="tabular-nums">
                  {thresholds.highMin}–{thresholds.veryHighMin - 1}%
                </div>
              </div>
              <div className="rounded px-1.5 py-1 bg-[#FBECEC] dark:bg-[#2E1717] text-[#972323] dark:text-[#F29A9A] border border-[#EEB9B9] dark:border-[#632929]">
                <div className="font-semibold">Very High</div>
                <div className="tabular-nums">{thresholds.veryHighMin}–100%</div>
              </div>
            </div>

            {showThresholdConfig && (
              <div className="mt-3 p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#183D32] dark:text-[#DCE6DE]">
                  <span>Configurable Prototype Display Thresholds</span>
                  <button
                    type="button"
                    onClick={() => setThresholds(DEFAULT_RISK_THRESHOLDS)}
                    className="text-[#477B9D] hover:underline cursor-pointer"
                  >
                    Restore defaults
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <label className="block">
                    <span className="text-[#525B54] dark:text-[#A8B9A0]">Moderate ≥</span>
                    <input
                      type="number"
                      min={10}
                      max={thresholds.highMin - 5}
                      value={thresholds.moderateMin}
                      onChange={(e) =>
                        setThresholds((t) => ({
                          ...t,
                          moderateMin: Math.max(10, Math.min(t.highMin - 5, Number(e.target.value) || 25)),
                        }))
                      }
                      className="mt-1 w-full px-2 py-1 rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C] tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[#525B54] dark:text-[#A8B9A0]">High ≥</span>
                    <input
                      type="number"
                      min={thresholds.moderateMin + 5}
                      max={thresholds.veryHighMin - 5}
                      value={thresholds.highMin}
                      onChange={(e) =>
                        setThresholds((t) => ({
                          ...t,
                          highMin: Math.max(
                            t.moderateMin + 5,
                            Math.min(t.veryHighMin - 5, Number(e.target.value) || 50)
                          ),
                        }))
                      }
                      className="mt-1 w-full px-2 py-1 rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C] tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[#525B54] dark:text-[#A8B9A0]">Very High ≥</span>
                    <input
                      type="number"
                      min={thresholds.highMin + 5}
                      max={95}
                      value={thresholds.veryHighMin}
                      onChange={(e) =>
                        setThresholds((t) => ({
                          ...t,
                          veryHighMin: Math.max(t.highMin + 5, Math.min(95, Number(e.target.value) || 75)),
                        }))
                      }
                      className="mt-1 w-full px-2 py-1 rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-white dark:bg-[#16221C] tabular-nums"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 5. Model Intelligence Comparison */}
        <section className="xl:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Model Intelligence Comparison
                </h2>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-0.5">
                  Side-by-side prototype estimates across static, temporal, and blended approaches
                </p>
              </div>
              <span className="text-[11px] italic text-[#525B54] dark:text-[#A8B9A0]">
                Illustrative model outputs – not validated confidence scores.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Random Forest */}
              <div className="rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183D32] dark:text-[#DCE6DE]">
                      Random Forest Estimate
                    </span>
                    <Layers className="w-4 h-4 text-[#477B9D]" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-semibold text-[#477B9D] tabular-nums">
                    {prediction.randomForestPct}%
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-[#E7E8E1] dark:bg-[#24362D] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#477B9D] transition-all duration-300"
                      style={{ width: `${prediction.randomForestPct}%` }}
                    />
                  </div>
                </div>
                <ul className="mt-4 pt-3 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-1.5 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                  <li>• Static feature-based assessment</li>
                  <li>• Terrain &amp; threshold analysis</li>
                  <li>• Top driver: {prediction.contributions[0].shortLabel}</li>
                </ul>
              </div>

              {/* LSTM */}
              <div className="rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183D32] dark:text-[#DCE6DE]">
                      LSTM Temporal Estimate
                    </span>
                    <Activity className="w-4 h-4 text-[#E99A38]" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-semibold text-[#C97B1E] dark:text-[#F3B773] tabular-nums">
                    {prediction.lstmPct}%
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-[#E7E8E1] dark:bg-[#24362D] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E99A38] transition-all duration-300"
                      style={{ width: `${prediction.lstmPct}%` }}
                    />
                  </div>
                </div>
                <ul className="mt-4 pt-3 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-1.5 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                  <li>• Time-series demonstration</li>
                  <li>• Rainfall accumulation trend</li>
                  <li>• Sequential runoff compounding</li>
                </ul>
              </div>

              {/* Ensemble */}
              <div className="rounded-lg border-2 border-[#183D32]/30 dark:border-[#A8B9A0]/40 bg-[#F0EDE5]/60 dark:bg-[#1B2B23] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                      Ensemble Estimate
                    </span>
                    <Sparkles className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                    {prediction.ensembleRiskPct}%
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-[#DDD7C9] dark:bg-[#2D4438] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#183D32] dark:bg-[#A8B9A0] transition-all duration-300"
                      style={{ width: `${prediction.ensembleRiskPct}%` }}
                    />
                  </div>
                </div>
                <ul className="mt-4 pt-3 border-t border-[#DDD7C9] dark:border-[#2D4438] space-y-1.5 text-[11px] text-[#242824] dark:text-[#DCE6DE]">
                  <li>• Blended prototype (50% RF / 50% LSTM)</li>
                  <li>• Band: <strong>{prediction.riskCategory}</strong></li>
                  <li>• Horizon: +{forecastWindowHours} Hours</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Model Comparison Visual Bar */}
          <div className="mt-5 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
            <div className="flex items-center justify-between text-[11px] text-[#525B54] dark:text-[#A8B9A0] mb-2">
              <span>Relative Prototype Score Spread</span>
              <span className="tabular-nums">
                Model variance: {Math.abs(prediction.lstmPct - prediction.randomForestPct)} pts
              </span>
            </div>
            <div className="relative h-5 rounded-md bg-[#F0EDE5] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
              <div
                className="absolute top-0 bottom-0 w-1 rounded bg-[#477B9D] transition-all duration-300"
                style={{ left: `calc(${prediction.randomForestPct}% - 2px)` }}
                title={`Random Forest: ${prediction.randomForestPct}%`}
              />
              <div
                className="absolute top-0 bottom-0 w-1 rounded bg-[#E99A38] transition-all duration-300"
                style={{ left: `calc(${prediction.lstmPct}% - 2px)` }}
                title={`LSTM: ${prediction.lstmPct}%`}
              />
              <div
                className="absolute -top-0.5 -bottom-0.5 w-2 rounded bg-[#183D32] dark:bg-[#EEF2EE] transition-all duration-300"
                style={{ left: `calc(${prediction.ensembleRiskPct}% - 4px)` }}
                title={`Ensemble: ${prediction.ensembleRiskPct}%`}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#525B54] dark:text-[#98A89D] mt-1 tabular-nums">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>
        </section>
      </div>

      {/* 6. RIVER BASIN SELECTION */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
              Step 01 · Regional Configuration
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
              Select Target River Basin
            </h2>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
            12 configurable focus basins · Defaults use labeled demonstration inputs (CWC live feed pending)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {AI_PREDICTION_BASINS.map((basin) => {
            const isSelected = basin.id === selectedBasin.id;
            return (
              <button
                key={basin.id}
                type="button"
                onClick={() => applyBasinProfile(basin)}
                className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32] dark:bg-[#244B3B] dark:border-[#A8B9A0]/50'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#DCE6DE] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm leading-snug">{basin.displayLabel}</div>
                  <span
                    className={`text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                      isSelected
                        ? 'bg-[#FAFAF7]/15 text-[#FAFAF7]'
                        : basin.dataStatus === 'PENDING TELEMETRY'
                        ? 'bg-[#FCF2E8] dark:bg-[#2E2014] text-[#965011] dark:text-[#F3B773]'
                        : 'bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0]'
                    }`}
                  >
                    {basin.dataStatus === 'PENDING TELEMETRY' ? 'PENDING' : 'DEMO'}
                  </span>
                </div>
                <div
                  className={`text-[11px] mt-1 line-clamp-1 ${
                    isSelected ? 'text-[#DCE6DE]' : 'text-[#525B54] dark:text-[#98A89D]'
                  }`}
                >
                  {basin.state}
                </div>
                <div
                  className={`mt-2.5 pt-2 border-t text-[10px] space-y-0.5 ${
                    isSelected
                      ? 'border-[#FAFAF7]/15 text-[#C5D8CE]'
                      : 'border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#98A89D]'
                  }`}
                >
                  <div>Monitoring: {basin.monitoringStatus.split('·')[0].trim()}</div>
                  <div>History: {basin.historicalAvailability}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* MAIN ANALYTICS WORKSPACE: Controls (4 cols) + Charts (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Horizon + Environmental Inputs + Primary Risk Driver */}
        <div className="lg:col-span-4 space-y-6">
          {/* 7. Forecast Window Selector */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  Time Window
                </div>
                <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Prediction Time Horizon
                </h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#183D32] dark:text-[#DCE6DE] text-xs font-semibold tabular-nums">
                +{forecastWindowHours}h
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {HORIZON_OPTIONS.map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => setForecastWindowHours(hr)}
                  className={`py-2 px-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                    forecastWindowHours === hr
                      ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                      : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#DCE6DE] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23]'
                  }`}
                >
                  {hr}h
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] text-[#525B54] dark:text-[#98A89D]">
              Selected horizon: <strong className="text-[#242824] dark:text-[#DCE6DE]">{forecastWindowHours} Hours</strong> ahead. Charts and peak risk estimates recalculate immediately.
            </p>
          </section>

          {/* 8. Environmental Input Parameters */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#ECEAE1] dark:border-[#24362D]">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  Adjustable Parameters
                </div>
                <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Environmental Input Intelligence
                </h2>
              </div>
              <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0] shrink-0">
                DEMO INPUT
              </span>
            </div>

            <div className="space-y-4">
              <ParameterControl
                index="01"
                label="24-HOUR RAINFALL"
                value={rainfallMm24h}
                min={0}
                max={240}
                step={1}
                unit="mm"
                onChange={setRainfallMm24h}
                helper="Cumulative rainfall intensity across the target basin over 24 hours."
              />
              <ParameterControl
                index="02"
                label="RIVER WATER LEVEL / DANGER RATIO"
                value={riverRatio}
                min={0.35}
                max={1.3}
                step={0.01}
                unit="×"
                onChange={setRiverRatio}
                helper={`Ratio between the available river water-level reading and the relevant danger-level reference (${selectedBasin.dangerLevelRefM} m ref).`}
              />
              <ParameterControl
                index="03"
                label="SOIL MOISTURE SATURATION"
                value={soilMoisturePct}
                min={10}
                max={100}
                step={1}
                unit="%"
                onChange={setSoilMoisturePct}
                helper="Estimated ground saturation controlling how much rain turns into surface runoff."
              />
              <ParameterControl
                index="04"
                label="CATCHMENT TERRAIN SLOPE"
                value={slopeDeg}
                min={0.5}
                max={30}
                step={0.1}
                unit="°"
                onChange={setSlopeDeg}
                helper="Average slope angle; steeper catchments generate faster flash-flood runoff."
              />
              <ParameterControl
                index="05"
                label="SMARTPHONE SENSOR SIGNAL"
                value={sensorAnomalyScore}
                min={0}
                max={100}
                step={1}
                unit="idx"
                onChange={setSensorAnomalyScore}
                helper="Prototype environmental sensor indicator (pressure/motion anomaly), not a direct measurement of river water level."
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#ECEAE1] dark:border-[#24362D]">
              <button
                type="button"
                onClick={() => triggerPredictionRun('Run Prediction')}
                disabled={isRunning}
                className="py-2.5 px-3 text-xs font-semibold bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] disabled:opacity-70 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isRunning ? 'Running...' : 'Run Prediction'}
              </button>
              <button
                type="button"
                onClick={resetInputs}
                className="py-2.5 px-3 text-xs font-medium bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#DCE6DE] rounded-lg hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Inputs
              </button>
            </div>
          </section>

          {/* 9. Primary Risk Driver */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                Explainability Panel
              </div>
              <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Why Is This Risk Level Estimated?
              </h2>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F0EDE5]/70 dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                Primary Risk Driver
              </div>
              <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                {prediction.dominantFactor}.
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1.5">
                Supporting Factors
              </div>
              <ul className="space-y-1 text-xs text-[#525B54] dark:text-[#A8B9A0]">
                {prediction.supportingFactors.map((f, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#183D32] dark:bg-[#A8B9A0] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-[#ECEAE1] dark:border-[#24362D]">
              <div className="flex items-center justify-between text-[11px] mb-2">
                <span className="font-semibold text-[#242824] dark:text-[#DCE6DE]">
                  Input Contribution Breakdown
                </span>
                <span className="text-[10px] text-[#525B54] dark:text-[#98A89D]">% share</span>
              </div>
              <div className="h-[175px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={prediction.contributions}
                    layout="vertical"
                    margin={{ top: 2, right: 18, left: 4, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" horizontal={false} />
                    <XAxis type="number" unit="%" domain={[0, 60]} tick={{ fontSize: 10, fill: '#525B54' }} />
                    <YAxis
                      type="category"
                      dataKey="shortLabel"
                      width={92}
                      tick={{ fontSize: 10, fill: '#242824' }}
                    />
                    <Tooltip
                      formatter={(val) => [`${val ?? 0}% share`, 'Illustrative Weight']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E7E8E1',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                    />
                    <Bar dataKey="weightPct" radius={[0, 4, 4, 0]}>
                      {prediction.contributions.map((entry, idx) => (
                        <Cell
                          key={entry.key}
                          fill={idx === 0 ? '#183D32' : idx === 1 ? '#244B3B' : idx === 2 ? '#477B9D' : '#A8B9A0'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1.5 text-[10px] italic text-[#525B54] dark:text-[#98A89D]">
                Illustrative Input Contribution – Prototype Explanation.
              </p>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Trajectory, Rainfall, Historical Peak, Preparedness */}
        <div className="lg:col-span-8 space-y-6">
          {/* 10. Risk Trajectory Analytics */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Risk Trajectory – Forecast Horizon
                </h2>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
                  {selectedBasin.name} · {forecastWindowHours}-hour prototype curve (peak around +{prediction.peakHour}h)
                </p>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0] self-start sm:self-auto">
                DEMO FORECAST CURVE
              </span>
            </div>

            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={prediction.timeline} margin={{ top: 10, right: 16, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525B54' }} />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#525B54' }}
                    label={{
                      value: 'Illustrative Risk Score (%)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 16,
                      style: { fontSize: 10, fill: '#525B54' },
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E7E8E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <ReferenceLine
                    y={thresholds.veryHighMin}
                    stroke="#D94343"
                    strokeDasharray="4 4"
                    strokeOpacity={0.5}
                    label={{ value: 'Very High', position: 'insideTopRight', fill: '#D94343', fontSize: 10 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="ensembleRiskPct"
                    name="Ensemble Risk %"
                    stroke="#183D32"
                    strokeWidth={3}
                    dot={{ r: 3, fill: '#183D32' }}
                    activeDot={{ r: 5 }}
                    isAnimationActive
                  />
                  <Line
                    type="monotone"
                    dataKey="lstmRiskPct"
                    name="LSTM Prototype %"
                    stroke="#E99A38"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    isAnimationActive
                  />
                  <Line
                    type="monotone"
                    dataKey="rfRiskPct"
                    name="Random Forest Prototype %"
                    stroke="#477B9D"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={{ r: 2.5 }}
                    isAnimationActive
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 11. Projected Rainfall + 12. Historical Peak Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 11. Projected Hourly Rainfall */}
            <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Projected Hourly Rainfall
                  </h3>
                  <CloudRain className="w-4 h-4 text-[#477B9D] shrink-0 mt-1" />
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D] mb-3">
                  Interval demonstration estimate &amp; cumulative curve ({forecastWindowHours}h)
                </p>

                <div className="flex flex-wrap gap-1.5 mb-3 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-[#EBF2F7] text-[#2F5B78] border border-[#C6DCEB] font-medium">
                    Demonstration Rainfall (Active)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F0EDE5] text-[#525B54] border border-[#E7E8E1]">
                    Observed (CWC/IMD Offline)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F0EDE5] text-[#525B54] border border-[#E7E8E1]">
                    Forecast (Live on GIS)
                  </span>
                </div>

                <div className="h-[225px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={prediction.rainfallBuckets}
                      margin={{ top: 8, right: 4, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#525B54' }} />
                      <YAxis
                        yAxisId="left"
                        unit="mm"
                        tick={{ fontSize: 10, fill: '#525B54' }}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        unit="mm"
                        tick={{ fontSize: 10, fill: '#244B3B' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E7E8E1',
                          borderRadius: '8px',
                          fontSize: '11px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar
                        yAxisId="left"
                        dataKey="demoRainfallMm"
                        name="Demo Interval (mm)"
                        fill="#477B9D"
                        radius={[3, 3, 0, 0]}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="cumulativeMm"
                        name="Cumulative (mm)"
                        stroke="#183D32"
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#ECEAE1] dark:border-[#24362D] flex items-center justify-between text-[10px] text-[#525B54] dark:text-[#98A89D]">
                <span>Source: Prototype Input Distribution</span>
                <span className="tabular-nums">Not Open-Meteo data</span>
              </div>
            </section>

            {/* 12. Historical Peak Comparison */}
            <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Historical River Level Comparison
                  </h3>
                  <Database className="w-4 h-4 text-[#244B3B] dark:text-[#A8B9A0] shrink-0 mt-1" />
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#98A89D] mb-3">
                  {selectedBasin.name} illustrative benchmarks vs. simulated peak (meters)
                </p>

                <div className="h-[248px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={historicalData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#525B54' }} />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#525B54' }}
                        domain={['dataMin - 2', 'dataMax + 2']}
                        unit="m"
                      />
                      <Tooltip
                        formatter={(val) => [`${val ?? 0} m`, 'Illustrative Level']}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E7E8E1',
                          borderRadius: '8px',
                          fontSize: '11px',
                        }}
                      />
                      <Bar dataKey="levelM" name="Water Level (m)" radius={[4, 4, 0, 0]}>
                        {historicalData.map((entry) => (
                          <Cell key={entry.label} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <p className="mt-3 pt-2.5 border-t border-[#ECEAE1] dark:border-[#24362D] text-[10px] text-[#525B54] dark:text-[#98A89D] leading-relaxed">
                <strong>Datum Caveat:</strong> Historical reference data and simulated prototype values must not be interpreted as a live river-level forecast. {selectedBasin.historicalDatumNote}
              </p>
            </section>
          </div>

          {/* 13. AI Recommendation Engine */}
          <section className={`border rounded-xl p-6 ${catStyle.bg} ${catStyle.border} ${catStyle.darkBg} ${catStyle.darkBorder}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <div className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${catStyle.text} ${catStyle.darkText}`}>
                  Prototype Preparedness Guidance · {prediction.riskCategory.toUpperCase()} Tier
                </div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                  Suggested Preparedness Actions
                </h2>
              </div>
              <span className="text-[10px] font-medium px-2 py-1 rounded bg-white/75 dark:bg-[#101915]/70 text-[#242824] dark:text-[#DCE6DE] border border-[#E7E8E1] dark:border-[#24362D] self-start sm:self-auto">
                Manual Citizen Action Only
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {prediction.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="bg-white/90 dark:bg-[#16221C]/90 border border-[#E7E8E1] dark:border-[#24362D] rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-[#242824] dark:text-[#DCE6DE] leading-relaxed"
                >
                  <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${catStyle.text} ${catStyle.darkText}`} />
                  <span>{rec}</span>
                </div>
              ))}
            </div>

            {prediction.riskCategory === 'Very High' && (
              <div className="mt-4 pt-4 border-t border-[#EEB9B9] dark:border-[#632929] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#242824] dark:text-[#DCE6DE]">
                  <span className="font-semibold text-[#972323] dark:text-[#F29A9A] flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    Official Helplines:
                  </span>
                  <a href="tel:112" className="underline font-semibold tabular-nums">112 (Emergency)</a>
                  <a href="tel:1070" className="underline font-semibold tabular-nums">1070 (State)</a>
                  <a href="tel:1077" className="underline font-semibold tabular-nums">1077 (District)</a>
                  <a href="tel:108" className="underline font-semibold tabular-nums">108 / 102 (Medical)</a>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#D94343] text-white rounded-lg hover:bg-[#B83232] flex items-center gap-1.5 cursor-pointer"
                >
                  <Siren className="w-3.5 h-3.5" />
                  Open Emergency SOS
                </button>
              </div>
            )}

            <p className="mt-3 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
              Prototype guidance does not automatically issue evacuation orders, send alerts, or dispatch rescue teams.
            </p>
          </section>
        </div>
      </div>

      {/* 14. BASIN INFORMATION PANEL */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#ECEAE1] dark:border-[#24362D]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
              Basin Intelligence Profile
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
              {selectedBasin.displayLabel}
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-1">
              {selectedBasin.region} · {selectedBasin.state}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExploreOnMap}
            className="px-4 py-2.5 text-xs font-semibold bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] flex items-center gap-2 cursor-pointer self-start md:self-auto whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            Explore Basin on Live Flood Map
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-5">
          <InfoCell label="Major River Systems" value={selectedBasin.majorRivers.join(', ')} />
          <InfoCell
            label="Reference Monitoring Stations"
            value={
              linkedStations.length > 0
                ? `${linkedStations.length} mapped reference site(s)`
                : 'Gauge API integration pending'
            }
            note={selectedBasin.stationNote}
          />
          <InfoCell
            label="Historical Data Availability"
            value={selectedBasin.historicalAvailability}
            note="Single-datum illustrative benchmark"
          />
          <InfoCell
            label="Source Connectivity & Model"
            value={selectedBasin.sourceConnectivity}
            note={`AI Model: ${selectedBasin.aiModelAvailability} (Browser Demo)`}
          />
        </div>

        {linkedStations.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {linkedStations.slice(0, 6).map((st) => (
              <span
                key={st.id}
                className="text-[11px] px-2.5 py-1 rounded-md bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#DCE6DE]"
              >
                {st.name} <span className="text-[#965011] dark:text-[#F3B773] font-medium">· UNAVAILABLE</span>
              </span>
            ))}
          </div>
        )}

        {/* Provenance Legend */}
        <div className="mt-5 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D] flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
          <span className="text-[#525B54] dark:text-[#A8B9A0] mr-1">Source Status Key:</span>
          <span className="px-2 py-0.5 rounded bg-[#EEF6F1] text-[#1E5238] border border-[#B9D8C6]">
            LIVE DATA (Open-Meteo on GIS)
          </span>
          <span className="px-2 py-0.5 rounded bg-[#EBF2F7] text-[#2F5B78] border border-[#C6DCEB]">
            HISTORICAL DATA (Reference)
          </span>
          <span className="px-2 py-0.5 rounded bg-[#F0EDE5] text-[#183D32] border border-[#D4CEC0]">
            AI PREDICTION (Prototype)
          </span>
          <span className="px-2 py-0.5 rounded bg-[#FBF6E9] text-[#825B0C] border border-[#E9D39F]">
            DEMO DATA (Simulated Inputs)
          </span>
          <span className="px-2 py-0.5 rounded bg-[#FBECEC] text-[#972323] border border-[#EEB9B9]">
            UNAVAILABLE (Live CWC Gauges)
          </span>
        </div>
      </section>

      {/* 15. MODEL EXPLANATION & TRANSPARENCY */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
            Scientific Transparency
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
            Understanding the AI Prediction
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">Random Forest</h3>
            <p className="mt-1.5 text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
              An ensemble learning method that combines multiple decision trees to estimate an output from input features such as rainfall intensity, soil saturation, terrain slope, and river level thresholds.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">LSTM (Long Short-Term Memory)</h3>
            <p className="mt-1.5 text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
              A recurrent neural network architecture designed to learn patterns from sequential data, such as compounding rainfall accumulation and delayed river runoff over hours.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">Ensemble Combination</h3>
            <p className="mt-1.5 text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
              A prototype combination of model outputs intended to demonstrate how multiple approaches could contribute to flood-risk estimation in future validated operational systems.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <MetaLine label="Model Version" value="v0.4-proto-weighted" />
          <MetaLine label="Selected Horizon" value={`${forecastWindowHours} Hours`} />
          <MetaLine label="Execution Status" value={isRunning ? 'Running' : `${executionStatus} (Client-side)`} />
          <MetaLine
            label="Active Parameters"
            value={`${rainfallMm24h}mm · ${riverRatio.toFixed(2)}× · ${soilMoisturePct}% · ${slopeDeg.toFixed(1)}° · ${sensorAnomalyScore} idx`}
          />
          <MetaLine label="Execution Timestamp" value={lastExecutedAt} />
          <MetaLine label="Backend Inference API" value="Express + SQLite (/api/v1/predict/score)" />
          <MetaLine label="Data Ingestion Spec" value="Open-Meteo · GloFAS · DEM · USGS · EONET" />
          <MetaLine label="Calibration & Benchmarks" value="IMD Day-1 ~85% (FAR 0.31–0.34) · RF+LogReg 86.8% (AUC 0.939)" />
        </div>

        <p className="text-xs text-[#525B54] dark:text-[#98A89D] leading-relaxed">
          <strong>Target Production Pipeline (PDF Spec):</strong> Random Forest + LSTM (<code>.pkl</code> model store) ingesting Tomorrow.io, Agromonitoring, Open-Elevation, India-WRIS, USGS Earthquake API (mitigating tectonic vs. cryo-seismic misclassification, e.g., Langtang Lirung Aug 2026), and NASA POWER historical baselines across 12 critical river basins (~4.92 lakh citizens). <strong>Important Distinction:</strong> The current browser-based weighted demonstration model is <strong>not equivalent</strong> to trained production models on a calibrated FastAPI / Supabase backend with live gauge feeds.
        </p>
      </section>

      {/* 16. CONNECTED NEERNETRA MODULES */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
              Connected Workflow
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
              From Prediction to Coordinated Response
            </h2>
          </div>
          <span className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
            Human review required between every stage — no automated emergency dispatch
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {connectedWorkflow.map((item, idx) => (
            <div key={item.id} className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`flex-1 text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between ${
                  item.active
                    ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#DCE6DE] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-8 h-8 rounded-md flex items-center justify-center ${
                      item.active
                        ? 'bg-[#FAFAF7]/15 text-[#FAFAF7]'
                        : 'bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#183D32] dark:text-[#A8B9A0]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[10px] font-mono opacity-60">0{idx + 1}</span>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-semibold">{item.title}</div>
                  <div className={`text-[11px] mt-1 leading-snug ${item.active ? 'text-[#DCE6DE]' : 'text-[#525B54] dark:text-[#98A89D]'}`}>
                    {item.desc}
                  </div>
                </div>
              </button>
              {idx < connectedWorkflow.length - 1 && (
                <div className="hidden md:flex items-center text-[#A8B9A0] shrink-0">
                  <ChevronRight className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

const StatusMetaItem: React.FC<{ label: string; value: string; note: string }> = ({
  label,
  value,
  note,
}) => (
  <div className="rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] px-3 py-2">
    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
      {label}
    </div>
    <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 truncate">
      {value}
    </div>
    <div className="text-[10px] text-[#525B54] dark:text-[#98A89D] truncate">{note}</div>
  </div>
);

const ParameterControl: React.FC<{
  index: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  helper: string;
  onChange: (v: number) => void;
}> = ({ index, label, value, min, max, step, unit, helper, onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <label className="text-[11px] font-semibold text-[#183D32] dark:text-[#DCE6DE] flex items-center gap-1.5">
        <span className="font-mono text-[#525B54] dark:text-[#A8B9A0]">{index}</span>
        <span>{label}</span>
      </label>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (!Number.isNaN(parsed)) {
              onChange(Math.max(min, Math.min(max, parsed)));
            }
          }}
          className="w-16 px-1.5 py-0.5 text-right text-xs font-mono font-semibold rounded border border-[#DCD8CC] dark:border-[#2D4438] bg-[#FAFAF7] dark:bg-[#101915] text-[#183D32] dark:text-[#EEF2EE] tabular-nums"
        />
        <span className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] min-w-[20px]">{unit}</span>
      </div>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#183D32] dark:accent-[#A8B9A0] cursor-pointer"
    />
    <p className="text-[10px] text-[#525B54] dark:text-[#98A89D] leading-snug">{helper}</p>
  </div>
);

const InfoCell: React.FC<{ label: string; value: string; note?: string }> = ({
  label,
  value,
  note,
}) => (
  <div className="p-3.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
      {label}
    </div>
    <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-1">{value}</div>
    {note && <div className="text-[11px] text-[#525B54] dark:text-[#98A89D] mt-1 leading-snug">{note}</div>}
  </div>
);

const MetaLine: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-[10px] uppercase tracking-wider font-semibold text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1">
      <Clock className="w-3 h-3" />
      {label}
    </span>
    <span className="font-medium text-[#242824] dark:text-[#EEF2EE] tabular-nums">{value}</span>
  </div>
);
