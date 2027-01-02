import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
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
  MapPin,
  AlertTriangle,
  CloudRain,
  ShieldCheck,
  Phone,
  ArrowRight,
  CheckCircle2,
  Database,
  Cpu,
  Siren,
  Users,
  Bell,
  LifeBuoy,
  ChevronRight,
  Play,
  Home,
  SlidersHorizontal,
  History,
  Loader2,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { LiveIntelligenceDesk } from '../components/LiveIntelligenceDesk';
import { MLModelMetricsCard } from '../components/MLModelMetricsCard';
import { AIBriefingCard } from '../components/AIBriefingCard';
import { AI_PREDICTION_BASINS, type PredictionBasinProfile } from '../data/predictionEngine';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { VERIFIED_MONITORING_STATIONS } from '../data/geoDataService';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { apiRequest } from '../data/apiClient';
import type { ModuleId } from '../types';

const HORIZON_OPTIONS = [6, 12, 24, 48, 72] as const;

interface ScenarioPreset {
  id: string;
  label: string;
  sublabel: string;
  basinId: string;
  inputs: {
    rainfall24hMm: number;
    rainfall72hMm: number;
    dischargeSurgeRatio: number;
    soilMoisturePct: number;
    pressureDrop3hHpa: number;
    elevationM: number;
    slopeDeg: number;
    seismicProximityIdx: number;
  };
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'assam-monsoon',
    label: 'Assam Monsoon Surge',
    sublabel: 'Heavy 24h rain + saturated floodplain',
    basinId: 'brahmaputra',
    inputs: {
      rainfall24hMm: 164,
      rainfall72hMm: 340,
      dischargeSurgeRatio: 1.85,
      soilMoisturePct: 92,
      pressureDrop3hHpa: 3.6,
      elevationM: 55,
      slopeDeg: 3.2,
      seismicProximityIdx: 0.1,
    },
  },
  {
    id: 'uttarakhand-cloudburst',
    label: 'Himalayan Cloudburst',
    sublabel: 'Steep gorge + barometric collapse',
    basinId: 'ganga',
    inputs: {
      rainfall24hMm: 210,
      rainfall72hMm: 295,
      dischargeSurgeRatio: 2.25,
      soilMoisturePct: 86,
      pressureDrop3hHpa: 6.4,
      elevationM: 940,
      slopeDeg: 18.5,
      seismicProximityIdx: 0.35,
    },
  },
  {
    id: 'kosi-crest',
    label: 'Kosi Transboundary Crest',
    sublabel: 'Sustained inflow across alluvial plain',
    basinId: 'kosi',
    inputs: {
      rainfall24hMm: 118,
      rainfall72hMm: 268,
      dischargeSurgeRatio: 1.62,
      soilMoisturePct: 88,
      pressureDrop3hHpa: 2.1,
      elevationM: 42,
      slopeDeg: 1.8,
      seismicProximityIdx: 0.05,
    },
  },
  {
    id: 'pre-monsoon-dry',
    label: 'Dry Pre-Monsoon Base',
    sublabel: 'Low soil saturation, nominal flow',
    basinId: 'ganga',
    inputs: {
      rainfall24hMm: 4,
      rainfall72hMm: 12,
      dischargeSurgeRatio: 0.85,
      soilMoisturePct: 32,
      pressureDrop3hHpa: 0.3,
      elevationM: 180,
      slopeDeg: 3.0,
      seismicProximityIdx: 0,
    },
  },
];

interface PredictionHistoryRow {
  id: number;
  basin_id: string | null;
  model_version: string;
  risk_score_pct: number;
  rf_prob_pct: number;
  logistic_prob_pct: number;
  confidence_pct: number;
  tier: string;
  peak_hour: number;
  evacuation_window_min: number;
  created_at: string;
}

const TIER_STYLES: Record<string, { badge: string; panel: string; text: string }> = {
  Critical: {
    badge: 'bg-[#A62828] text-white',
    panel: 'bg-[#FBF2F2] dark:bg-[#2A1717] border-[#EBCBCB] dark:border-[#532929]',
    text: 'text-[#8F2020] dark:text-[#F0AAAA]',
  },
  High: {
    badge: 'bg-[#B45309] text-white',
    panel: 'bg-[#F8F1E1] dark:bg-[#2A2211] border-[#E8D8B5] dark:border-[#4A3B1D]',
    text: 'text-[#7D5312] dark:text-[#DFC07A]',
  },
  Moderate: {
    badge: 'bg-[#0B6A88] text-white',
    panel: 'bg-[#EEF4F8] dark:bg-[#132632] border-[#CADCE8] dark:border-[#244457]',
    text: 'text-[#0B5A74] dark:text-[#89C4E1]',
  },
  Low: {
    badge: 'bg-[#175132] text-white',
    panel: 'bg-[#EEF5F0] dark:bg-[#15281E] border-[#C9E0D0] dark:border-[#264735]',
    text: 'text-[#175132] dark:text-[#8AD3A5]',
  },
};

function resolveInitialProfileId(platformBasinId: string): string {
  const exact = AI_PREDICTION_BASINS.find(
    (p) => p.id === platformBasinId || p.platformBasinId === platformBasinId
  );
  return exact ? exact.id : 'brahmaputra';
}

function getActionsForTier(tier: string, basinName: string, evacMin: number): string[] {
  if (tier === 'Critical') {
    return [
      `Prioritize immediate movement to elevated shelters above the ${basinName} danger line (modeled buffer ~${evacMin} min).`,
      'Switch on offline BLE mesh relay so distress packets continue hopping if cellular towers go dark.',
      'Avoid submerged culverts, bridges, and earthen embankments; monitor official District Disaster bulletins.',
      'Prepare emergency kit (water, dry rations, regular medicines, power bank, IDs) and call 112 / 1077 if stranded.',
    ];
  }
  if (tier === 'High') {
    return [
      `Alert vulnerable households along ${basinName} low-lying banks and verify transport routes to higher ground.`,
      'Charge phones and power banks to 100%, keeping background flood watch permissions active.',
      'Cross-check ground water conditions via Community Updates and nearby official rain bulletins.',
      'Stage waterproof 72-hour bags and livestock evacuation plans before nightfall.',
    ];
  }
  if (tier === 'Moderate') {
    return [
      `Track trailing 24h and upcoming 72h rainfall accumulation across the ${basinName} upper catchment.`,
      'Clear household drainage outlets and move documents/electronics off ground-floor shelves.',
      'Review nearest elevated safe shelters and alternate road corridors in Safe Routing.',
      'Keep SMS/DND-override advisory notifications enabled for sudden cloudburst updates.',
    ];
  }
  return [
    `Conditions across ${basinName} currently remain below elevated flood thresholds.`,
    'Maintain periodic checks on rainfall forecasts and river basin advisories during active monsoon weeks.',
    'Keep emergency helpline numbers (112, 1070, 1077) and shelter locations bookmarked offline.',
    'Run periodic siren and offline BLE mesh readiness tests for household preparedness.',
  ];
}

export const AIPredictionPage: React.FC = () => {
  const {
    selectedBasinId,
    setSelectedBasinId,
    openBasinOnMap,
    setActiveModule,
    addActivityLog,
    backendStatus,
    mlModelVersion,
  } = usePlatform();

  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    resolveInitialProfileId(selectedBasinId)
  );
  const selectedBasin: PredictionBasinProfile = useMemo(
    () => AI_PREDICTION_BASINS.find((b) => b.id === activeProfileId) || AI_PREDICTION_BASINS[0],
    [activeProfileId]
  );

  // All 8 exact inputs expected by NeerNetra-HydroRF-v2.1
  const [rainfall24hMm, setRainfall24hMm] = useState(selectedBasin.defaults.rainfallMm24h);
  const [rainfall72hMm, setRainfall72hMm] = useState(Math.round(selectedBasin.defaults.rainfallMm24h * 2.1));
  const [dischargeSurgeRatio, setDischargeSurgeRatio] = useState(
    Number(Math.min(3.0, Math.max(0.7, selectedBasin.defaults.riverLevelRatio * 1.45)).toFixed(2))
  );
  const [soilMoisturePct, setSoilMoisturePct] = useState(selectedBasin.defaults.soilMoisturePct);
  const [pressureDrop3hHpa, setPressureDrop3hHpa] = useState(
    selectedBasin.defaults.rainfallMm24h > 130 ? 3.2 : 1.1
  );
  const [elevationM, setElevationM] = useState(
    Math.max(15, Math.round(selectedBasin.dangerLevelRefM * 1.15))
  );
  const [slopeDeg, setSlopeDeg] = useState(selectedBasin.defaults.slopeDeg);
  const [seismicProximityIdx, setSeismicProximityIdx] = useState(0);
  const [forecastWindowHours, setForecastWindowHours] = useState<number>(24);

  const [apiSubmitting, setApiSubmitting] = useState(false);
  const [historyRows, setHistoryRows] = useState<PredictionHistoryRow[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  const loadPredictionHistory = useCallback(async () => {
    if (backendStatus !== 'online') {
      setHistoryRows([]);
      setHistoryTotal(0);
      return;
    }
    setHistoryLoading(true);
    const res = await apiRequest<{ total: number; predictions: PredictionHistoryRow[] }>(
      '/api/v1/predictions/history?limit=10',
      { timeoutMs: 4000 }
    );
    if (res.ok && res.data) {
      setHistoryRows(res.data.predictions || []);
      setHistoryTotal(res.data.total || 0);
    }
    setHistoryLoading(false);
  }, [backendStatus]);

  useEffect(() => {
    void loadPredictionHistory();
  }, [loadPredictionHistory]);

  const applyBasinProfile = (profile: PredictionBasinProfile) => {
    setActiveProfileId(profile.id);
    if (profile.platformBasinId) setSelectedBasinId(profile.platformBasinId);
    setRainfall24hMm(profile.defaults.rainfallMm24h);
    setRainfall72hMm(Math.round(profile.defaults.rainfallMm24h * 2.1));
    setDischargeSurgeRatio(Number(Math.min(3.0, Math.max(0.7, profile.defaults.riverLevelRatio * 1.45)).toFixed(2)));
    setSoilMoisturePct(profile.defaults.soilMoisturePct);
    setPressureDrop3hHpa(profile.defaults.rainfallMm24h > 130 ? 3.2 : 1.1);
    setElevationM(Math.max(15, Math.round(profile.dangerLevelRefM * 1.15)));
    setSlopeDeg(profile.defaults.slopeDeg);
    setSeismicProximityIdx(0);
    showToast(`Loaded basin parameters for ${profile.name}.`);
  };

  const applyPreset = (preset: ScenarioPreset) => {
    const profile = AI_PREDICTION_BASINS.find((b) => b.id === preset.basinId);
    if (profile) {
      setActiveProfileId(profile.id);
      if (profile.platformBasinId) setSelectedBasinId(profile.platformBasinId);
    }
    setRainfall24hMm(preset.inputs.rainfall24hMm);
    setRainfall72hMm(preset.inputs.rainfall72hMm);
    setDischargeSurgeRatio(preset.inputs.dischargeSurgeRatio);
    setSoilMoisturePct(preset.inputs.soilMoisturePct);
    setPressureDrop3hHpa(preset.inputs.pressureDrop3hHpa);
    setElevationM(preset.inputs.elevationM);
    setSlopeDeg(preset.inputs.slopeDeg);
    setSeismicProximityIdx(preset.inputs.seismicProximityIdx);
    showToast(`Applied scenario: ${preset.label}`);
  };

  const resetInputs = () => {
    applyBasinProfile(selectedBasin);
    setForecastWindowHours(24);
  };

  // Build smooth hourly rainfall profile matching forecastWindowHours
  const syntheticHourly = useMemo(() => {
    const count = Math.max(6, forecastWindowHours);
    const totalRain = (rainfall72hMm * count) / 72;
    return Array.from({ length: count }, (_, i) => {
      const progress = i / Math.max(1, count - 1);
      // Realistic monsoon bell crest around 35%-55% of horizon
      const bell = Math.exp(-Math.pow((progress - 0.42) / 0.28, 2));
      const basePerHr = (totalRain / count) * (0.45 + bell * 1.1);
      return {
        hourIndex: i + 1,
        label: `+${i + 1}h`,
        precipMm: Number(Math.max(0, basePerHr).toFixed(2)),
      };
    });
  }, [rainfall72hMm, forecastWindowHours]);

  // Execute the EXACT trained 25-tree Random Forest + L2 Logistic Regression ensemble
  const scenarioResult = useMemo(() => {
    const nearestQuakeKm =
      seismicProximityIdx > 0.01 ? Math.round(250 - seismicProximityIdx * 220) : null;
    const maxNearbyQuakeMag =
      seismicProximityIdx > 0.01 ? Number((2.6 + seismicProximityIdx * 3.0).toFixed(1)) : 0;

    return runTrainedModelInBrowser(
      {
        rainfall24hMm,
        rainfall72hMm,
        dischargeSurgeRatio,
        soilMoisturePct,
        pressureDrop3hHpa,
        elevationM,
        slopeDeg,
        nearestQuakeKm,
        maxNearbyQuakeMag,
        damReleaseBonusPct: 0,
      },
      syntheticHourly
    );
  }, [
    rainfall24hMm,
    rainfall72hMm,
    dischargeSurgeRatio,
    soilMoisturePct,
    pressureDrop3hHpa,
    elevationM,
    slopeDeg,
    seismicProximityIdx,
    syntheticHourly,
  ]);

  // Score & persist scenario via Express API into SQLite predictions table
  const handleRunAndPersist = async () => {
    setApiSubmitting(true);
    addActivityLog(
      `Scenario scored (${scenarioResult.riskScorePct}% ${scenarioResult.tier}) on ${selectedBasin.name}`,
      'AI Flood Prediction'
    );

    if (backendStatus === 'online') {
      const res = await apiRequest<{ local_risk_pct: number; tier: string }>('/api/v1/predict/score', {
        method: 'POST',
        timeoutMs: 5000,
        body: JSON.stringify({
          basinId: selectedBasin.platformBasinId || selectedBasin.id,
          lat: selectedBasin.coordinates[0],
          lng: selectedBasin.coordinates[1],
          rainfall24hMm,
          rainfall72hMm,
          dischargeSurgeRatio,
          soilMoisturePct,
          pressureDrop3hHpa,
          elevationM,
          slopeDeg,
          seismicProximityIdx,
          hourlyPrecipSeries: syntheticHourly,
        }),
      });
      if (res.ok && res.data) {
        showToast(`Saved to SQLite audit log: ${res.data.local_risk_pct}% (${res.data.tier})`);
        await loadPredictionHistory();
      } else {
        showToast(`Scored locally via HydroRF-v2.1: ${scenarioResult.riskScorePct}% (${scenarioResult.tier})`);
      }
    } else {
      showToast(`Scored via browser HydroRF-v2.1: ${scenarioResult.riskScorePct}% (${scenarioResult.tier})`);
    }
    setApiSubmitting(false);
  };

  const tierStyle = TIER_STYLES[scenarioResult.tier] || TIER_STYLES.Low;
  const actions = getActionsForTier(
    scenarioResult.tier,
    selectedBasin.name,
    scenarioResult.evacuationWindowMin
  );

  const linkedStations = useMemo(() => {
    const basinFirstWord = selectedBasin.name.split(' ')[0].toLowerCase();
    return VERIFIED_MONITORING_STATIONS.filter(
      (s) =>
        s.river.toLowerCase().includes(basinFirstWord) ||
        s.basin.toLowerCase().includes(basinFirstWord)
    );
  }, [selectedBasin]);

  const projectedPeakLevelM = useMemo(() => {
    const ratioFromRisk = 0.65 + (scenarioResult.riskScorePct / 100) * 0.45;
    return Number((selectedBasin.dangerLevelRefM * ratioFromRisk).toFixed(2));
  }, [selectedBasin.dangerLevelRefM, scenarioResult.riskScorePct]);

  const historicalData = useMemo(
    () => [
      { label: '2022 Ref', levelM: selectedBasin.historicalPeak2022M, fill: '#4A7B96' },
      { label: '2024 Ref', levelM: selectedBasin.historicalPeak2024M, fill: '#2B5B4A' },
      { label: 'Danger Mark', levelM: selectedBasin.dangerLevelRefM, fill: '#B45309' },
      { label: 'Scenario Crest', levelM: projectedPeakLevelM, fill: scenarioResult.tierHex },
    ],
    [selectedBasin, projectedPeakLevelM, scenarioResult.tierHex]
  );

  const gaugeRadius = 64;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc * (1 - scenarioResult.riskScorePct / 100);

  const connectedWorkflow: { id: ModuleId; title: string; desc: string; icon: React.ReactNode; active?: boolean }[] = [
    { id: 'prediction', title: 'AI Flood Prediction', desc: 'Score live & scenario flood risk', icon: <Cpu className="w-4 h-4" />, active: true },
    { id: 'alerts', title: 'Smart Alerts', desc: 'Publish & monitor risk tiers', icon: <Bell className="w-4 h-4" /> },
    { id: 'community', title: 'Community Updates', desc: 'Verify ground reports', icon: <Users className="w-4 h-4" /> },
    { id: 'sos', title: 'Emergency SOS', desc: 'Manual citizen distress beacon', icon: <Siren className="w-4 h-4" /> },
    { id: 'rescue', title: 'Rescue Coordination', desc: 'Boat & NDRF triage dispatch', icon: <LifeBuoy className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-8">
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#13342A] text-white border border-[#285443] px-4 py-2.5 rounded-md shadow-lg text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#8CCAA0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. Editorial Page Header */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="max-w-3xl space-y-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#59615C] dark:text-[#96A69B]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="inline-flex items-center gap-1 hover:text-[#13342A] dark:hover:text-[#F1F3EF] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-55" />
              <span className="font-medium text-[#13342A] dark:text-[#F1F3EF]">AI Flood Prediction</span>
            </nav>

            <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#2E5E4A] dark:text-[#8CCAA0]">
              Module 03 · Trained ML Ensemble &amp; Hydrograph Routing
            </div>

            <h1 className="font-display text-3xl sm:text-[34px] font-medium text-[#13342A] dark:text-[#F2F4F0] tracking-[-0.02em] leading-[1.12]">
              AI Flood Prediction &amp; Scenario Lab
            </h1>

            <p className="text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
              Live Open-Meteo rainfall, GloFAS river discharge, soil moisture, elevation, and USGS seismic feeds scored by the unified{' '}
              <span className="font-mono text-[12px] text-[#13342A] dark:text-[#D5E6DA]">{mlModelVersion || 'NeerNetra-HydroRF-v2.1'}</span>{' '}
              model (25-tree Random Forest + L2 Logistic Regression + SCS-CN runoff routing).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetInputs}
              className="px-3.5 py-2 text-xs font-medium bg-[#F6F6F2] dark:bg-[#1B2822] border border-[#D8D8D0] dark:border-[#2E4238] text-[#13342A] dark:text-[#EDF0EC] rounded-md hover:bg-[#ECECE6] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Lab
            </button>
            <button
              type="button"
              onClick={() => openBasinOnMap(selectedBasin.platformBasinId || selectedBasin.mapCfgBasinId)}
              className="px-3.5 py-2 text-xs font-medium bg-[#13342A] hover:bg-[#0D251E] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Open on Flood Map
            </button>
          </div>
        </div>

        {/* Hairline 4-KPI Bar */}
        <div className="pt-4 border-t border-[#E6E6E0] dark:border-[#24342C] grid grid-cols-2 lg:grid-cols-4 gap-y-3 divide-x-0 lg:divide-x divide-[#E6E6E0] dark:divide-[#24342C]">
          <div className="lg:pr-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Model Artifact</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">HydroRF-v2.1</div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">25-Tree RF (72%) + LR (28%)</div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Holdout Benchmark</div>
            <div className="mt-1 font-mono text-base font-medium text-[#175132] dark:text-[#8AD3A5]">86.8% · 0.939 AUC</div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">91.6% flood recall (720 test rows)</div>
          </div>
          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Forecast Horizon</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">1–72 Hours</div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">Active lab window: +{forecastWindowHours}h</div>
          </div>
          <div className="lg:pl-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">Scoring Engine</div>
            <div className="mt-1 font-mono text-base font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {backendStatus === 'online' ? 'API + SQLite' : 'Browser WASM/JS'}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
              {backendStatus === 'online' ? `${historyTotal} runs persisted` : 'Identical trained weights'}
            </div>
          </div>
        </div>
      </header>

      {/* 2. Primary Live Multi-Source Intelligence Desk */}
      <LiveIntelligenceDesk />

      {/* 3. Real Trained-Model Validation + Bilingual Advisory */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <MLModelMetricsCard />
        </div>
        <div className="xl:col-span-5">
          <AIBriefingCard />
        </div>
      </div>

      {/* 4. Interactive HydroRF-v2.1 Scenario & Sensitivity Lab */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E6E6E0] dark:border-[#24342C] pb-4">
          <div className="space-y-1">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2E5E4A] dark:text-[#8CCAA0] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Interactive Sensitivity Lab · Same 8 Trained Features
            </div>
            <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              What-If Flood Scenario Simulator
            </h2>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
              Test extreme rainfall, cloudbursts, soil saturation, and discharge surges directly against the trained 25-tree Random Forest and L2 Logistic Regression weights.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCENARIO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                title={p.sublabel}
                className="px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EAEAE3] dark:hover:bg-[#1B2822] border border-[#E2E2DC] dark:border-[#24342C] text-[#13342A] dark:text-[#D5DFD8] cursor-pointer transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Basin Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#59615C] shrink-0 mr-1">Basin Ref:</span>
          {AI_PREDICTION_BASINS.map((b) => {
            const active = b.id === selectedBasin.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => applyBasinProfile(b)}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                  active
                    ? 'bg-[#13342A] text-white'
                    : 'bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-[#3E4841] dark:text-[#BCC8BF] hover:bg-[#ECECE6]'
                }`}
              >
                {b.name.replace(' Basin', '')}
              </button>
            );
          })}
        </div>

        {/* Lab Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 8 Exact Trained Inputs */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-[#13342A] dark:text-[#D5E6DA]">
                  Model Feature Vector (8)
                </span>
                <div className="flex gap-1">
                  {HORIZON_OPTIONS.map((hr) => (
                    <button
                      key={hr}
                      type="button"
                      onClick={() => setForecastWindowHours(hr)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono rounded-sm cursor-pointer ${
                        forecastWindowHours === hr
                          ? 'bg-[#13342A] text-white'
                          : 'bg-white dark:bg-[#141E19] text-[#59615C]'
                      }`}
                    >
                      {hr}h
                    </button>
                  ))}
                </div>
              </div>

              <SliderField index="01" label="24h Rainfall" value={rainfall24hMm} min={0} max={260} step={1} unit="mm" onChange={setRainfall24hMm} />
              <SliderField index="02" label="72h Cumulative Rain" value={rainfall72hMm} min={0} max={500} step={2} unit="mm" onChange={setRainfall72hMm} />
              <SliderField index="03" label="GloFAS Surge Ratio" value={dischargeSurgeRatio} min={0.6} max={3.5} step={0.05} unit="×" onChange={setDischargeSurgeRatio} />
              <SliderField index="04" label="Soil Moisture" value={soilMoisturePct} min={10} max={100} step={1} unit="%" onChange={setSoilMoisturePct} />
              <SliderField index="05" label="3h Pressure Drop" value={pressureDrop3hHpa} min={0} max={10} step={0.1} unit="hPa" onChange={setPressureDrop3hHpa} />
              <SliderField index="06" label="Catchment Elevation" value={elevationM} min={5} max={2400} step={5} unit="m" onChange={setElevationM} />
              <SliderField index="07" label="Terrain Slope" value={slopeDeg} min={0.5} max={30} step={0.1} unit="°" onChange={setSlopeDeg} />
              <SliderField index="08" label="Cryo-Seismic Index" value={seismicProximityIdx} min={0} max={1} step={0.05} unit="" onChange={setSeismicProximityIdx} />

              <button
                type="button"
                disabled={apiSubmitting}
                onClick={() => void handleRunAndPersist()}
                className="w-full py-2.5 rounded-md bg-[#13342A] hover:bg-[#0D251E] disabled:opacity-65 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {apiSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                {backendStatus === 'online' ? 'Score & Log to SQLite' : 'Verify Scenario Score'}
              </button>
            </div>
          </div>

          {/* Right: Gauge + RF vs LogReg vs Ensemble + Charts */}
          <div className="lg:col-span-8 space-y-5">
            {/* Risk Score + Model Agreement Cards */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              <div className="md:col-span-5 p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] flex items-center gap-4">
                <div className="relative w-[138px] h-[138px] shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 148 148" aria-hidden="true">
                    <circle cx="74" cy="74" r={gaugeRadius} fill="none" stroke="currentColor" className="text-[#E2E2DC] dark:text-[#24342C]" strokeWidth="10" />
                    <circle
                      cx="74"
                      cy="74"
                      r={gaugeRadius}
                      fill="none"
                      stroke={scenarioResult.tierHex}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCirc}
                      strokeDashoffset={gaugeOffset}
                      style={{ transition: 'stroke-dashoffset 320ms ease, stroke 240ms ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-3xl font-semibold text-[#13342A] dark:text-[#F1F3EF] tabular-nums leading-none">
                      {scenarioResult.riskScorePct}%
                    </span>
                    <span className={`mt-1.5 px-2 py-0.5 rounded-sm font-mono text-[10px] font-medium ${tierStyle.badge}`}>
                      {scenarioResult.tier.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs min-w-0">
                  <div className="font-semibold text-[#13342A] dark:text-[#F1F3EF] truncate">{selectedBasin.name}</div>
                  <div className="font-mono text-[11px] text-[#59615C] dark:text-[#9AA99E]">
                    Peak: <strong>+{scenarioResult.peakHour}h</strong> ({scenarioResult.peakProbPct}%)
                  </div>
                  <div className="font-mono text-[11px] text-[#59615C] dark:text-[#9AA99E]">
                    Buffer: <strong>{scenarioResult.evacuationWindowMin >= 180 ? `${Math.round(scenarioResult.evacuationWindowMin / 60)} hrs` : `${scenarioResult.evacuationWindowMin} min`}</strong>
                  </div>
                  <div className="font-mono text-[11px] text-[#59615C] dark:text-[#9AA99E]">
                    Votes: <strong>{scenarioResult.treeConsensus}</strong>
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] flex flex-col justify-between">
                  <div className="font-mono text-[10px] uppercase text-[#59615C]">Random Forest</div>
                  <div className="font-mono text-2xl font-semibold text-[#13342A] dark:text-[#F1F3EF] my-2 tabular-nums">
                    {scenarioResult.rfProbabilityPct}%
                  </div>
                  <div className="text-[10.5px] text-[#59615C]">25 trees · 72% weight</div>
                </div>
                <div className="p-3.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] flex flex-col justify-between">
                  <div className="font-mono text-[10px] uppercase text-[#59615C]">L2 LogReg</div>
                  <div className="font-mono text-2xl font-semibold text-[#0B6A88] dark:text-[#7DD3FC] my-2 tabular-nums">
                    {scenarioResult.logisticProbabilityPct}%
                  </div>
                  <div className="text-[10.5px] text-[#59615C]">Linear · 28% weight</div>
                </div>
                <div className="p-3.5 rounded-md bg-[#10211B] text-white border border-[#223B31] flex flex-col justify-between">
                  <div className="font-mono text-[10px] uppercase text-[#A8D1B5]">Conf. Score</div>
                  <div className="font-mono text-2xl font-semibold text-white my-2 tabular-nums">
                    {scenarioResult.confidencePct}%
                  </div>
                  <div className="text-[10.5px] text-[#A8D1B5]">Inter-tree agreement</div>
                </div>
              </div>
            </div>

            {/* Routed Horizon Curve */}
            <div className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#13342A] dark:text-[#F1F3EF] inline-flex items-center gap-1.5">
                  <CloudRain className="w-4 h-4 text-[#0B6A88]" />
                  SCS-CN Routed Flood Probability ({forecastWindowHours}h Scenario)
                </h3>
                <span className="font-mono text-[10px] text-[#59615C]">
                  {rainfall24hMm} mm 24h · {dischargeSurgeRatio.toFixed(2)}× surge · {soilMoisturePct}% soil
                </span>
              </div>
              <div className="h-[235px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={scenarioResult.hourlyCurve} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.18)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#59615C' }} interval="preserveStartEnd" />
                    <YAxis yAxisId="left" domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#59615C' }} />
                    <YAxis yAxisId="right" orientation="right" unit="mm" tick={{ fontSize: 10, fill: '#0B6A88' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#10211B', border: '1px solid #284A3D', borderRadius: '6px', color: '#FFFFFF', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine yAxisId="left" y={75} stroke="#A62828" strokeDasharray="4 4" />
                    <Bar yAxisId="right" dataKey="precipMm" name="Rain (mm/h)" fill="#38BDF8" opacity={0.55} radius={[2, 2, 0, 0]} />
                    <Line yAxisId="left" type="monotone" dataKey="floodProbPct" name="Flood Risk (%)" stroke={scenarioResult.tierHex} strokeWidth={2.4} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Leave-One-Out Attribution + Historical Peak Benchmarks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C]">
                <h3 className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF] mb-2">
                  Local Feature Attribution (Ablation %)
                </h3>
                <div className="h-[195px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scenarioResult.contributions} layout="vertical" margin={{ top: 2, right: 16, left: 4, bottom: 2 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" horizontal={false} />
                      <XAxis type="number" unit="%" tick={{ fontSize: 10, fill: '#59615C' }} />
                      <YAxis type="category" dataKey="feature" width={98} tick={{ fontSize: 10, fill: '#3E4841' }} />
                      <Tooltip formatter={(val) => [`${val ?? 0}% share`, 'Contribution']} contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                      <Bar dataKey="weightPct" radius={[0, 3, 3, 0]}>
                        {scenarioResult.contributions.map((c) => (
                          <Cell key={c.feature} fill={c.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C]">
                <h3 className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF] mb-2 flex items-center justify-between">
                  <span>Historical Peak vs Danger Ref (m)</span>
                  <Database className="w-3.5 h-3.5 text-[#59615C]" />
                </h3>
                <div className="h-[195px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={historicalData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#59615C' }} />
                      <YAxis unit="m" domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 10, fill: '#59615C' }} />
                      <Tooltip formatter={(val) => [`${val ?? 0} m`, 'Reference Stage']} contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                      <Bar dataKey="levelM" radius={[3, 3, 0, 0]}>
                        {historicalData.map((entry) => (
                          <Cell key={entry.label} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Tiered Preparedness Guidance */}
            <div className={`border rounded-md p-4 space-y-3 ${tierStyle.panel}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className={`font-mono text-[10.5px] font-medium uppercase tracking-wider ${tierStyle.text}`}>
                  Recommended Actions · {scenarioResult.tier.toUpperCase()} Tier
                </div>
                {linkedStations.length > 0 && (
                  <span className="text-[11px] text-[#59615C] dark:text-[#9AA99E]">
                    {linkedStations.length} CWC reference gauge site(s) linked
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {actions.map((a, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-[#242C28] dark:text-[#E2E8E3] leading-snug">
                    <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${tierStyle.text}`} />
                    <span>{a}</span>
                  </div>
                ))}
              </div>
              {(scenarioResult.tier === 'Critical' || scenarioResult.tier === 'High') && (
                <div className="pt-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`font-semibold inline-flex items-center gap-1 ${tierStyle.text}`}>
                      <Phone className="w-3.5 h-3.5" /> Helplines:
                    </span>
                    <a href="tel:112" className="underline font-mono font-medium">112</a>
                    <a href="tel:1070" className="underline font-mono font-medium">1070</a>
                    <a href="tel:1077" className="underline font-mono font-medium">1077</a>
                    <a href="tel:108" className="underline font-mono font-medium">108</a>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModule('sos')}
                    className="px-3 py-1.5 rounded-md bg-[#A62828] hover:bg-[#8C2020] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Siren className="w-3.5 h-3.5" />
                    Emergency SOS
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. SQLite Prediction Audit History */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#13342A] dark:text-[#8CCAA0]" />
            <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Recent Inference Audit Log
            </h2>
          </div>
          <span className="font-mono text-[10.5px] text-[#59615C] dark:text-[#8EA094]">
            {backendStatus === 'online'
              ? `${historyTotal} total predictions in SQLite`
              : 'Connect Express API to persist inference history'}
          </span>
        </div>

        {historyLoading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#59615C]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading audit history…
          </div>
        ) : historyRows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#8EA094]">
                  <th className="py-2 pr-4 font-medium">Basin</th>
                  <th className="py-2 pr-4 font-medium">Risk</th>
                  <th className="py-2 pr-4 font-medium">RF / LR</th>
                  <th className="py-2 pr-4 font-medium">Tier</th>
                  <th className="py-2 pr-4 font-medium">Peak / Buffer</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((row) => (
                  <tr key={row.id} className="border-b last:border-b-0 border-[#EFEFE9] dark:border-[#1E2C25]">
                    <td className="py-2 pr-4 font-medium text-[#13342A] dark:text-[#F1F3EF]">{row.basin_id || 'Custom Point'}</td>
                    <td className="py-2 pr-4 font-mono font-semibold">{row.risk_score_pct}%</td>
                    <td className="py-2 pr-4 font-mono text-[#59615C]">{row.rf_prob_pct}% / {row.logistic_prob_pct}%</td>
                    <td className="py-2 pr-4">
                      <span className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] ${(TIER_STYLES[row.tier] || TIER_STYLES.Low).badge}`}>
                        {row.tier}
                      </span>
                    </td>
                    <td className="py-2 pr-4 font-mono text-[#59615C]">+{row.peak_hour}h · {row.evacuation_window_min}m</td>
                    <td className="py-2 font-mono text-[11px] text-[#59615C]">
                      {new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })} IST
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs text-[#59615C] dark:text-[#9AA99E] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {backendStatus === 'online'
                ? 'Click "Score & Log to SQLite" above to record your first scenario run.'
                : 'Backend offline — live predictions continue running accurately inside the browser with identical model weights.'}
            </span>
          </div>
        )}
      </section>

      {/* 6. Documentary Field Science Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.watershedTelemetry}
              alt="Solar automated weather station and tipping-bucket rain gauge overlooking Himalayan river catchment"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Catchment Telemetry</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Automated Rain Ingestion</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Combines trailing 24h rainfall with 72h hourly precipitation arrays to catch rapid convective build-ups before river crests form.
            </p>
          </div>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.watershedTerrain}
              alt="Steep forested mountain watershed terrain"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Terrain Hydrology</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">SCS-CN Runoff Routing</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Soil moisture controls initial abstraction, turning steep mountain catchments into faster flash-flood peaks than flat alluvial plains.
            </p>
          </div>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.uttarakhandCloudburst}
              alt="Monsoon storm clouds above Himalayan valley"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7D5312] dark:text-[#DFC07A]">Retrainable Pipeline</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">IMD &amp; CWC Ready</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Swap historical station CSV exports anytime via <code className="font-mono text-[11px]">server/ml/train_rf_lstm.py</code> without changing the frontend contract.
            </p>
          </div>
        </article>
      </section>

      {/* 7. Connected Response Workflow */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#59615C]">End-to-End Pipeline</div>
            <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
              From Prediction to Coordinated Rescue
            </h2>
          </div>
          <span className="text-[11px] text-[#59615C]">Human review gates every operational alert</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {connectedWorkflow.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer flex flex-col justify-between ${
                item.active
                  ? 'bg-[#13342A] text-white border-[#13342A]'
                  : 'bg-[#F6F6F2] dark:bg-[#0E1512] text-[#242C28] dark:text-[#DCE6DE] border-[#E2E2DC] dark:border-[#24342C] hover:bg-[#ECECE6]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`w-7 h-7 rounded-sm flex items-center justify-center ${item.active ? 'bg-white/15 text-white' : 'bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#8CCAA0]'}`}>
                  {item.icon}
                </span>
                <span className="font-mono text-[10px] opacity-60">0{idx + 1}</span>
              </div>
              <div className="mt-3">
                <div className="text-xs font-semibold">{item.title}</div>
                <div className={`text-[10.5px] mt-0.5 leading-snug ${item.active ? 'text-white/80' : 'text-[#59615C] dark:text-[#8EA094]'}`}>{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

const SliderField: React.FC<{
  index: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ index, label, value, min, max, step, unit, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <label className="font-medium text-[#13342A] dark:text-[#DCE5DD] inline-flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-[#59615C]">{index}</span>
        {label}
      </label>
      <span className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF] tabular-nums">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#13342A] dark:accent-[#8CCAA0] cursor-pointer"
    />
  </div>
);
