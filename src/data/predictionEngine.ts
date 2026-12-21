import type { RiverBasin, RiskLevel } from '../types';

export type ExtendedRiskCategory = 'Low' | 'Moderate' | 'High' | 'Very High';

export interface RiskThresholds {
  moderateMin: number; // default 25
  highMin: number; // default 50
  veryHighMin: number; // default 75
}

export const DEFAULT_RISK_THRESHOLDS: RiskThresholds = {
  moderateMin: 25,
  highMin: 50,
  veryHighMin: 75,
};

export interface PredictionBasinProfile {
  id: string;
  name: string;
  displayLabel: string;
  state: string;
  region: string;
  majorRivers: string[];
  platformBasinId?: string;
  mapCfgBasinId: string;
  coordinates: [number, number];
  dataStatus: 'DEMO DATA' | 'LIMITED HISTORICAL' | 'PENDING TELEMETRY';
  monitoringStatus: string;
  historicalAvailability: string;
  sourceConnectivity: string;
  aiModelAvailability: 'Prototype Active' | 'Prototype Ready';
  stationRefsCount: number;
  stationNote: string;
  dangerLevelRefM: number;
  historicalPeak2022M: number;
  historicalPeak2024M: number;
  historicalDatumNote: string;
  defaults: {
    rainfallMm24h: number;
    riverLevelRatio: number;
    soilMoisturePct: number;
    slopeDeg: number;
    sensorAnomalyScore: number;
  };
}

/**
 * 12 target river basins for Module 03 – AI Flood Intelligence.
 * All numerical defaults are labeled demonstration inputs — never represented as live CWC readings.
 */
export const AI_PREDICTION_BASINS: PredictionBasinProfile[] = [
  {
    id: 'brahmaputra',
    name: 'Brahmaputra Basin',
    displayLabel: 'Brahmaputra Basin – Assam',
    state: 'Assam & Arunachal Pradesh',
    region: 'North-East Himalayan Corridor',
    majorRivers: ['Brahmaputra', 'Manas', 'Lohit', 'Siang (Dihang)'],
    platformBasinId: 'brahmaputra',
    mapCfgBasinId: 'cfg-brahmaputra',
    coordinates: [26.185, 91.745],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 1,
    stationNote: 'Guwahati (D.C. Court Ref) mapped on Live Flood Map; live water-level feed unavailable.',
    dangerLevelRefM: 49.68,
    historicalPeak2022M: 45.3,
    historicalPeak2024M: 47.3,
    historicalDatumNote: 'Illustrative single-station demonstration heights (not verified against official CWC datum).',
    defaults: {
      rainfallMm24h: 164,
      riverLevelRatio: 1.02,
      soilMoisturePct: 91,
      slopeDeg: 3.2,
      sensorAnomalyScore: 54,
    },
  },
  {
    id: 'ganga',
    name: 'Ganga Basin',
    displayLabel: 'Ganga Basin',
    state: 'Uttarakhand, UP, Bihar, Jharkhand, West Bengal',
    region: 'Indo-Gangetic Plains',
    majorRivers: ['Ganga', 'Ramganga', 'Yamuna', 'Son'],
    platformBasinId: 'ganga-haridwar',
    mapCfgBasinId: 'cfg-ganga',
    coordinates: [25.62, 84.8],
    dataStatus: 'DEMO DATA',
    monitoringStatus: '5 Reference Sites · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 5,
    stationNote: 'Digha Ghat, Gandhi Ghat, Hathidah, Bhagalpur, Varanasi, Farakka mapped; live gauges pending.',
    dangerLevelRefM: 50.45,
    historicalPeak2022M: 48.9,
    historicalPeak2024M: 49.8,
    historicalDatumNote: 'Illustrative middle-Ganga demonstration benchmarks (single datum approximation).',
    defaults: {
      rainfallMm24h: 132,
      riverLevelRatio: 0.96,
      soilMoisturePct: 84,
      slopeDeg: 4.5,
      sensorAnomalyScore: 48,
    },
  },
  {
    id: 'kosi',
    name: 'Kosi Basin',
    displayLabel: 'Kosi Basin – Bihar',
    state: 'Bihar (Transboundary Nepal Foothills)',
    region: 'North Bihar Floodplains',
    majorRivers: ['Kosi (Sapt Kosi)', 'Bagmati', 'Kamla Balan'],
    platformBasinId: 'kosi',
    mapCfgBasinId: 'cfg-kosi',
    coordinates: [26.12, 86.6],
    dataStatus: 'DEMO DATA',
    monitoringStatus: '3 Reference Sites · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 3,
    stationNote: 'Kosi Barrage (Birpur), Darbhanga, Kursela reference points mapped; live telemetry unavailable.',
    dangerLevelRefM: 74.5,
    historicalPeak2022M: 72.8,
    historicalPeak2024M: 75.2,
    historicalDatumNote: 'Illustrative embankment demonstration values — verify against official Bihar WRD bulletins.',
    defaults: {
      rainfallMm24h: 148,
      riverLevelRatio: 0.99,
      soilMoisturePct: 88,
      slopeDeg: 1.8,
      sensorAnomalyScore: 52,
    },
  },
  {
    id: 'gandak',
    name: 'Gandak Basin',
    displayLabel: 'Gandak Basin',
    state: 'Uttar Pradesh & Bihar',
    region: 'North-West Bihar Plains',
    majorRivers: ['Gandak', 'Burhi Gandak'],
    mapCfgBasinId: 'cfg-gandak',
    coordinates: [26.55, 84.65],
    dataStatus: 'DEMO DATA',
    monitoringStatus: '3 Reference Sites · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 3,
    stationNote: 'Valmikinagar Barrage, Hajipur, Muzaffarpur mapped on GIS; live discharge unavailable.',
    dangerLevelRefM: 52.3,
    historicalPeak2022M: 50.1,
    historicalPeak2024M: 51.4,
    historicalDatumNote: 'Illustrative demonstration levels; verify with Valmikinagar Barrage official reports.',
    defaults: {
      rainfallMm24h: 121,
      riverLevelRatio: 0.91,
      soilMoisturePct: 80,
      slopeDeg: 2.3,
      sensorAnomalyScore: 44,
    },
  },
  {
    id: 'ghaghara',
    name: 'Ghaghara Basin',
    displayLabel: 'Ghaghara Basin',
    state: 'Uttarakhand, Uttar Pradesh & Bihar',
    region: 'Upper & Middle Gangetic Plain',
    majorRivers: ['Ghaghara', 'Sharda', 'Rapti'],
    mapCfgBasinId: 'cfg-ghaghara',
    coordinates: [26.6, 82.8],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Limited Historical Reference',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Ready',
    stationRefsCount: 0,
    stationNote: 'Gauge integration pending for Ayodhya, Ballia, and Saran corridor stations.',
    dangerLevelRefM: 92.73,
    historicalPeak2022M: 91.2,
    historicalPeak2024M: 91.9,
    historicalDatumNote: 'Illustrative prototype benchmark only; official gauge datum confirmation required.',
    defaults: {
      rainfallMm24h: 108,
      riverLevelRatio: 0.87,
      soilMoisturePct: 76,
      slopeDeg: 2.6,
      sensorAnomalyScore: 39,
    },
  },
  {
    id: 'yamuna',
    name: 'Yamuna Basin',
    displayLabel: 'Yamuna Basin',
    state: 'Himachal, Uttarakhand, Haryana, Delhi & UP',
    region: 'NCR & Western Gangetic Basin',
    majorRivers: ['Yamuna', 'Chambal', 'Betwa'],
    platformBasinId: 'yamuna-delhi',
    mapCfgBasinId: 'cfg-yamuna',
    coordinates: [28.669, 77.253],
    dataStatus: 'DEMO DATA',
    monitoringStatus: '1 Reference Site · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 1,
    stationNote: 'Old Railway Bridge (Delhi) reference location mapped; live level feed unavailable.',
    dangerLevelRefM: 205.33,
    historicalPeak2022M: 205.1,
    historicalPeak2024M: 204.8,
    historicalDatumNote: 'Illustrative demonstration reference; not a live Old Railway Bridge gauge reading.',
    defaults: {
      rainfallMm24h: 64,
      riverLevelRatio: 0.84,
      soilMoisturePct: 68,
      slopeDeg: 1.4,
      sensorAnomalyScore: 34,
    },
  },
  {
    id: 'son',
    name: 'Son Basin',
    displayLabel: 'Son Basin',
    state: 'Madhya Pradesh, UP, Jharkhand & Bihar',
    region: 'Central-East Vindhya Drainage',
    majorRivers: ['Son', 'Rihand', 'North Koel'],
    mapCfgBasinId: 'cfg-son',
    coordinates: [24.6, 83.8],
    dataStatus: 'PENDING TELEMETRY',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Limited Historical Reference',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Ready',
    stationRefsCount: 0,
    stationNote: 'Right-bank tributary upstream of Patna; Bansagar & Indrapuri barrage feeds not yet connected.',
    dangerLevelRefM: 60.2,
    historicalPeak2022M: 57.4,
    historicalPeak2024M: 58.6,
    historicalDatumNote: 'Illustrative prototype level; verify against Indrapuri Barrage records.',
    defaults: {
      rainfallMm24h: 72,
      riverLevelRatio: 0.72,
      soilMoisturePct: 62,
      slopeDeg: 4.8,
      sensorAnomalyScore: 28,
    },
  },
  {
    id: 'mahananda',
    name: 'Mahananda Basin',
    displayLabel: 'Mahananda Basin',
    state: 'Bihar & West Bengal',
    region: 'Seemanchal & North Bengal',
    majorRivers: ['Mahananda', 'Mechi', 'Kankai'],
    mapCfgBasinId: 'cfg-mahananda',
    coordinates: [25.95, 87.85],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'OSM Waterway Only · Live Weather via GIS',
    historicalAvailability: 'Limited Historical Reference',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Ready',
    stationRefsCount: 0,
    stationNote: 'Kishanganj, Araria, Purnia, Katihar & Malda monitoring corridor; gauge API pending.',
    dangerLevelRefM: 66.0,
    historicalPeak2022M: 64.2,
    historicalPeak2024M: 65.1,
    historicalDatumNote: 'Illustrative prototype reference; official datum verification pending.',
    defaults: {
      rainfallMm24h: 138,
      riverLevelRatio: 0.94,
      soilMoisturePct: 85,
      slopeDeg: 2.9,
      sensorAnomalyScore: 47,
    },
  },
  {
    id: 'damodar',
    name: 'Damodar Basin',
    displayLabel: 'Damodar Basin',
    state: 'Jharkhand & West Bengal',
    region: 'Chota Nagpur Plateau & Lower Bengal',
    majorRivers: ['Damodar', 'Barakar', 'Konar'],
    mapCfgBasinId: 'cfg-damodar',
    coordinates: [23.45, 87.1],
    dataStatus: 'PENDING TELEMETRY',
    monitoringStatus: 'OSM Waterway Only · DVC/CWC Pending',
    historicalAvailability: 'Limited Historical Reference',
    sourceConnectivity: 'Open-Meteo (GIS) · DVC/CWC Unavailable',
    aiModelAvailability: 'Prototype Ready',
    stationRefsCount: 0,
    stationNote: 'Reservoir outflow telemetry from DVC dams (Maithon/Panchet) is not connected.',
    dangerLevelRefM: 38.5,
    historicalPeak2022M: 35.8,
    historicalPeak2024M: 37.9,
    historicalDatumNote: 'Illustrative lower-valley benchmark only; reservoir release data unavailable.',
    defaults: {
      rainfallMm24h: 86,
      riverLevelRatio: 0.78,
      soilMoisturePct: 71,
      slopeDeg: 5.6,
      sensorAnomalyScore: 31,
    },
  },
  {
    id: 'godavari',
    name: 'Godavari Basin',
    displayLabel: 'Godavari Basin',
    state: 'Maharashtra, Telangana & Andhra Pradesh',
    region: 'Deccan Plateau & East Coast Delta',
    majorRivers: ['Godavari', 'Indravati', 'Wainganga'],
    platformBasinId: 'godavari',
    mapCfgBasinId: 'cfg-godavari',
    coordinates: [17.668, 80.893],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 0,
    stationNote: 'Bhadrachalam and Polavaram/Rajahmundry monitoring corridor; live CWC API pending.',
    dangerLevelRefM: 16.15,
    historicalPeak2022M: 15.8,
    historicalPeak2024M: 14.9,
    historicalDatumNote: 'Illustrative single-point demonstration levels (not live Bhadrachalam gauge height).',
    defaults: {
      rainfallMm24h: 94,
      riverLevelRatio: 0.81,
      soilMoisturePct: 72,
      slopeDeg: 2.8,
      sensorAnomalyScore: 36,
    },
  },
  {
    id: 'krishna',
    name: 'Krishna Basin',
    displayLabel: 'Krishna Basin',
    state: 'Maharashtra, Karnataka, Telangana & Andhra Pradesh',
    region: 'South-Central Peninsular Basin',
    majorRivers: ['Krishna', 'Bhima', 'Tungabhadra'],
    platformBasinId: 'krishna',
    mapCfgBasinId: 'cfg-krishna',
    coordinates: [16.506, 80.648],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 0,
    stationNote: 'Sangli, Raichur, and Vijayawada monitoring segments; dam telemetry pending.',
    dangerLevelRefM: 12.2,
    historicalPeak2022M: 10.6,
    historicalPeak2024M: 11.4,
    historicalDatumNote: 'Illustrative demonstration benchmark — not verified official reservoir level.',
    defaults: {
      rainfallMm24h: 28,
      riverLevelRatio: 0.56,
      soilMoisturePct: 48,
      slopeDeg: 2.5,
      sensorAnomalyScore: 18,
    },
  },
  {
    id: 'narmada',
    name: 'Narmada Basin',
    displayLabel: 'Narmada Basin',
    state: 'Madhya Pradesh, Maharashtra & Gujarat',
    region: 'West-Flowing Rift Valley Basin',
    majorRivers: ['Narmada', 'Tawa', 'Hiran'],
    platformBasinId: 'narmada',
    mapCfgBasinId: 'cfg-narmada',
    coordinates: [21.705, 72.995],
    dataStatus: 'DEMO DATA',
    monitoringStatus: 'CWC Gauge Pending · Live Weather via GIS',
    historicalAvailability: 'Illustrative Reference Loaded',
    sourceConnectivity: 'Open-Meteo (GIS) · CWC Unavailable',
    aiModelAvailability: 'Prototype Active',
    stationRefsCount: 0,
    stationNote: 'Hoshangabad/Narmadapuram & Bharuch estuary zones; Sardar Sarovar telemetry pending.',
    dangerLevelRefM: 8.5,
    historicalPeak2022M: 7.4,
    historicalPeak2024M: 7.8,
    historicalDatumNote: 'Illustrative demonstration levels; verify against official Gujarat/MP gauge bulletins.',
    defaults: {
      rainfallMm24h: 32,
      riverLevelRatio: 0.52,
      soilMoisturePct: 52,
      slopeDeg: 3.1,
      sensorAnomalyScore: 16,
    },
  },
];

export interface PredictionInputs {
  rainfallMm24h: number;
  riverLevelRatio: number; // current / danger (0.3 to 1.35)
  soilMoisturePct: number;
  slopeDeg: number;
  sensorAnomalyScore: number; // 0 to 100 (prototype environmental sensor indicator)
  forecastWindowHours: number; // 6, 12, 24, 48, 72
}

export interface ForecastPoint {
  hour: number;
  label: string;
  rfRiskPct: number;
  lstmRiskPct: number;
  ensembleRiskPct: number;
  projectedRainfallMm: number;
  projectedLevelM: number;
}

export interface RainfallBucket {
  hour: number;
  label: string;
  demoRainfallMm: number;
  cumulativeMm: number;
  observedMm: number | null;
  forecastMm: number | null;
}

export interface ContributionItem {
  key: string;
  label: string;
  shortLabel: string;
  weightPct: number;
  contributionPts: number;
  rawSummary: string;
}

export interface PredictionOutput {
  riskLevel: RiskLevel;
  riskCategory: ExtendedRiskCategory;
  ensembleRiskPct: number;
  randomForestPct: number;
  lstmPct: number;
  confidencePct: number;
  peakHour: number;
  simulatedPeakLevelM: number;
  dominantFactor: string;
  supportingFactors: string[];
  contributions: ContributionItem[];
  timeline: ForecastPoint[];
  rainfallBuckets: RainfallBucket[];
  recommendation: string;
  recommendations: string[];
  executedAt: string;
}

export function classifyRiskScore(
  scorePct: number,
  thresholds: RiskThresholds = DEFAULT_RISK_THRESHOLDS
): ExtendedRiskCategory {
  if (scorePct >= thresholds.veryHighMin) return 'Very High';
  if (scorePct >= thresholds.highMin) return 'High';
  if (scorePct >= thresholds.moderateMin) return 'Moderate';
  return 'Low';
}

export function getLegacyRiskLevel(category: ExtendedRiskCategory): RiskLevel {
  if (category === 'Very High' || category === 'High') return 'High';
  if (category === 'Moderate') return 'Moderate';
  return 'Low';
}

export function getRecommendationsForCategory(category: ExtendedRiskCategory): string[] {
  if (category === 'Very High') {
    return [
      'Consult authorized NDMA, SDMA, IMD, and District Disaster Management instructions immediately.',
      'Keep verified emergency helplines ready: National Emergency 112, State Disaster 1070, District 1077, Ambulance 108/102.',
      'Review nearest high-ground shelter routes on the Live Flood Map and keep Emergency Go-Bag accessible.',
      'Use the Emergency SOS module only if in immediate distress; prototype scores never auto-dispatch rescue teams.',
    ];
  }
  if (category === 'High') {
    return [
      'Increase monitoring of official IMD rainfall bulletins and CWC river advisories.',
      'Review designated high-ground shelter locations and alternative evacuation corridors.',
      'Ensure emergency communication readiness, charged power banks, and offline contact cards.',
      'Coordinate awareness across local volunteers and standby rescue coordination resources.',
    ];
  }
  if (category === 'Moderate') {
    return [
      'Monitor official flood advisories and local district weather bulletins regularly.',
      'Review household evacuation routes and identify low-lying road culverts to avoid.',
      'Prepare emergency essentials, drinking water reserves, medicines, and important document copies.',
    ];
  }
  return [
    'Continue monitoring official weather updates and seasonal monsoon forecasts.',
    'Review emergency contacts and keep key numbers (112, 1070, 1077) saved offline.',
    'Check the citizen disaster preparedness checklist periodically before heavy rain spells.',
  ];
}

function formatExecutionTimestamp(): string {
  const now = new Date();
  return (
    now.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

/**
 * Transparent prototype ensemble combining a weighted feature score
 * (Random Forest proxy) and a temporal accumulation curve (LSTM proxy).
 * Clearly labeled in the UI as demonstration output, NOT a scientifically validated forecast.
 */
export function runPrototypePrediction(
  basin: RiverBasin | { dangerLevelM: number; name?: string },
  inputs: PredictionInputs,
  thresholds: RiskThresholds = DEFAULT_RISK_THRESHOLDS
): PredictionOutput {
  const rainNorm = Math.min(1, Math.max(0, inputs.rainfallMm24h / 180));
  const levelNorm = Math.min(1.15, Math.max(0, inputs.riverLevelRatio));
  const levelClamped = Math.min(1, levelNorm);
  const soilNorm = Math.min(1, Math.max(0, inputs.soilMoisturePct / 100));
  const slopeNorm = Math.min(1, Math.max(0, inputs.slopeDeg / 25));
  const sensorNorm = Math.min(1, Math.max(0, inputs.sensorAnomalyScore / 100));

  // Weighted feature contributions (RF-style static assessment)
  const levelWeighted = levelClamped * 0.36;
  const rainWeighted = rainNorm * 0.34;
  const soilWeighted = soilNorm * 0.14;
  const sensorWeighted = sensorNorm * 0.06;
  const slopeWeighted = slopeNorm * 0.06;

  const rfRaw = levelWeighted + rainWeighted + soilWeighted + sensorWeighted + slopeWeighted;
  const randomForestPct = Math.round(Math.min(98, Math.max(8, rfRaw * 100)));

  // LSTM-style sequential runoff compounding (higher when rainfall + soil saturate & river near danger)
  const compounding = rainNorm * soilNorm * 0.22;
  const dangerBonus = levelNorm > 0.95 ? 0.12 : levelNorm > 0.85 ? 0.05 : 0;
  const lstmRaw = Math.min(1, rfRaw * 0.82 + compounding + dangerBonus);
  const lstmPct = Math.round(Math.min(98, Math.max(10, lstmRaw * 100)));

  const ensembleRiskPct = Math.round(randomForestPct * 0.5 + lstmPct * 0.5);

  const totalContribution = Math.max(0.001, rfRaw);
  const contributions: ContributionItem[] = [
    {
      key: 'waterLevel',
      label: 'River water level relative to danger mark',
      shortLabel: 'Water Level Ratio',
      weightPct: Math.round((levelWeighted / totalContribution) * 100),
      contributionPts: Math.round(levelWeighted * 100),
      rawSummary: `${inputs.riverLevelRatio.toFixed(2)}× of danger reference`,
    },
    {
      key: 'rainfall',
      label: '24-hour cumulative rainfall intensity',
      shortLabel: '24h Rainfall',
      weightPct: Math.round((rainWeighted / totalContribution) * 100),
      contributionPts: Math.round(rainWeighted * 100),
      rawSummary: `${inputs.rainfallMm24h} mm / 24h`,
    },
    {
      key: 'soilMoisture',
      label: 'Soil moisture saturation & reduced infiltration',
      shortLabel: 'Soil Moisture',
      weightPct: Math.round((soilWeighted / totalContribution) * 100),
      contributionPts: Math.round(soilWeighted * 100),
      rawSummary: `${inputs.soilMoisturePct}% saturation`,
    },
    {
      key: 'sensor',
      label: 'Prototype smartphone environmental sensor signal',
      shortLabel: 'Sensor Signal',
      weightPct: Math.round((sensorWeighted / totalContribution) * 100),
      contributionPts: Math.round(sensorWeighted * 100),
      rawSummary: `${inputs.sensorAnomalyScore} index (demo)`,
    },
    {
      key: 'slope',
      label: 'Catchment terrain slope runoff factor',
      shortLabel: 'Terrain Slope',
      weightPct: Math.round((slopeWeighted / totalContribution) * 100),
      contributionPts: Math.round(slopeWeighted * 100),
      rawSummary: `${inputs.slopeDeg.toFixed(1)}° slope`,
    },
  ].sort((a, b) => b.contributionPts - a.contributionPts);

  const dominantFactor = contributions[0].label;

  const supportingFactors: string[] = [];
  if (inputs.rainfallMm24h >= 100) supportingFactors.push('High 24-hour rainfall demonstration input.');
  else if (inputs.rainfallMm24h >= 50) supportingFactors.push('Moderate rainfall input contributing to runoff buildup.');
  else supportingFactors.push('Low rainfall input keeping short-term runoff muted.');

  if (inputs.soilMoisturePct >= 75) supportingFactors.push('Elevated soil moisture reducing natural ground absorption.');
  else if (inputs.soilMoisturePct >= 50) supportingFactors.push('Partially saturated soil profile.');

  if (inputs.riverLevelRatio >= 1.0) supportingFactors.push('River level input exceeds the reference danger threshold.');
  else if (inputs.riverLevelRatio >= 0.85) supportingFactors.push('River level input approaches the reference warning/danger margin.');

  if (inputs.slopeDeg >= 10) supportingFactors.push('Steep catchment terrain slope accelerates surface flash runoff.');
  else supportingFactors.push('Low-to-moderate floodplain slope lengthens drainage recession time.');

  if (inputs.sensorAnomalyScore >= 50) supportingFactors.push('Elevated prototype sensor index (non-gauge indicator).');

  // Build forecast curve across selected window (6, 12, 24, 48, 72h)
  const windowHrs = Math.max(1, Math.min(72, inputs.forecastWindowHours));
  const stepCount = windowHrs <= 6 ? 6 : 12; // 24h -> Now, +2h, +4h ... +24h
  const peakFrac = 0.667; // Peak naturally falls around +16h on 24h horizon for plain rivers
  const timeline: ForecastPoint[] = [];
  let peakRisk = -1;
  let peakHour = 0;
  let simulatedPeakLevelM = Number((basin.dangerLevelM * inputs.riverLevelRatio).toFixed(2));

  for (let i = 0; i <= stepCount; i++) {
    const t = i / stepCount;
    const hour = Math.round(windowHrs * t);
    // Smooth asymmetric runoff bell peaking around peakFrac (0.667 -> +16h on 24h window)
    const dist = (t - peakFrac) / (t < peakFrac ? 0.56 : 0.48);
    const bell = Math.exp(-0.5 * dist * dist);

    const ptRf = Math.round(
      Math.min(99, Math.max(5, randomForestPct * (0.88 + bell * 0.14)))
    );
    const ptLstm = Math.round(
      Math.min(99, Math.max(6, lstmPct * (0.84 + bell * 0.17) + (levelNorm > 0.98 ? 1 : 0)))
    );
    const ptEns = Math.round(ptRf * 0.5 + ptLstm * 0.5);

    if (ptEns >= peakRisk) {
      peakRisk = ptEns;
      peakHour = hour;
    }

    const projectedRainfallMm = Math.round(
      Math.max(1, (inputs.rainfallMm24h / 24) * (0.55 + bell * 0.95))
    );
    const projectedLevelM = Number(
      (
        basin.dangerLevelM * inputs.riverLevelRatio +
        bell * (rainNorm + soilNorm) * 1.19
      ).toFixed(2)
    );
    if (projectedLevelM > simulatedPeakLevelM) {
      simulatedPeakLevelM = projectedLevelM;
    }

    timeline.push({
      hour,
      label: hour === 0 ? 'Now' : `+${hour}h`,
      rfRiskPct: ptRf,
      lstmRiskPct: ptLstm,
      ensembleRiskPct: ptEns,
      projectedRainfallMm,
      projectedLevelM,
    });
  }

  // Projected rainfall buckets (24h -> Now, +4h, +8h, +12h, +16h, +20h, +24h)
  const bucketCount = 6;
  const intervalHrs = windowHrs / bucketCount;
  const totalWindowRain = (inputs.rainfallMm24h / 24) * windowHrs;
  const rawWeights: number[] = [];
  for (let i = 0; i <= bucketCount; i++) {
    const t = i / bucketCount;
    const dist = (t - 0.55) / 0.42;
    rawWeights.push(Math.max(0.25, Math.exp(-0.5 * dist * dist)));
  }
  const weightSum = rawWeights.reduce((a, b) => a + b, 0);
  let cumulative = 0;
  const rainfallBuckets: RainfallBucket[] = rawWeights.map((w, i) => {
    const hour = Math.round(intervalHrs * i);
    const demoRainfallMm = Number(((w / weightSum) * totalWindowRain).toFixed(1));
    cumulative = Number((cumulative + demoRainfallMm).toFixed(1));
    return {
      hour,
      label: hour === 0 ? 'Now' : `+${hour}h`,
      demoRainfallMm,
      cumulativeMm: cumulative,
      observedMm: null,
      forecastMm: null,
    };
  });

  const riskCategory = classifyRiskScore(ensembleRiskPct, thresholds);
  const riskLevel = getLegacyRiskLevel(riskCategory);
  const recommendations = getRecommendationsForCategory(riskCategory);
  const recommendation = recommendations[0];

  const confidencePct = Math.round(
    Math.max(52, Math.min(89, 86 - (windowHrs / 72) * 24 - Math.abs(randomForestPct - lstmPct) * 0.25))
  );

  return {
    riskLevel,
    riskCategory,
    ensembleRiskPct,
    randomForestPct,
    lstmPct,
    confidencePct,
    peakHour,
    simulatedPeakLevelM,
    dominantFactor,
    supportingFactors,
    contributions,
    timeline,
    rainfallBuckets,
    recommendation,
    recommendations,
    executedAt: formatExecutionTimestamp(),
  };
}
