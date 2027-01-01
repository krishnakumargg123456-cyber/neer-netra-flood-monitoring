/**
 * NeerNetra — Team CipherNova
 * Browser-side inference engine executing the EXACT SAME trained artifact
 * (`NeerNetra-HydroRF-v2.1`: 25-tree Random Forest + L2 Logistic Regression)
 * as the Express backend, so static deployments and full-stack deployments
 * always report identical, validated probabilities and feature attributions.
 */

import artifactRaw from './model-artifact.json';
import type {
  FeatureContribution,
  FloodFeatureVector,
  HourlyHydroPoint,
  LiveEnsembleResult,
  TreeVote,
} from './liveFloodModel';

interface TreeNode {
  p?: number;
  f?: number;
  t?: number;
  l?: TreeNode;
  r?: TreeNode;
}

interface ModelArtifact {
  modelVersion: string;
  blendWeights: { randomForest: number; logisticRegression: number };
  features: { name: string; label: string }[];
  featureImportances: { feature: string; label: string; importancePct: number }[];
  scaler: { means: number[]; stds: number[] };
  logisticRegression: { weights: number[]; bias: number };
  randomForest: { treeCount: number; maxDepth: number; trees: TreeNode[] };
}

const artifact = artifactRaw as ModelArtifact;

const TREE_NAMES = [
  'Flash Rain Split', 'Monsoon Crest', 'Discharge Gate', 'Soil Sat Core',
  'Baro Drop Node', 'Gorge Velocity', 'Lowland Drain', 'Cryo-Seismic',
  'Rain × Soil', 'Upstream Surge', 'Cyclone Track', 'Hydro Baseline',
  'Runoff Excess', 'Antecedent Wet', 'Slope Factor', 'Valley Ponding',
  '72h Storage', 'Peak Intensity', 'Pressure Dip', 'Sub-Basin Flow',
  'Infiltration', 'Channel Stress', 'Catchment Lag', 'Flash Index',
  'Composite Gate',
];

const FEATURE_COLORS: Record<string, string> = {
  rainfall_24h_mm: '#026AA2',
  rainfall_72h_mm: '#0369A1',
  discharge_surge_ratio: '#0E5A6D',
  soil_moisture_pct: '#16794F',
  pressure_drop_3h_hpa: '#C85A26',
  elevation_m: '#B45309',
  slope_deg: '#92400E',
  seismic_proximity_idx: '#B91C1C',
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function traverseTree(node: TreeNode, features: number[]): number {
  let cur = node;
  while (cur.f !== undefined && cur.t !== undefined && cur.l && cur.r) {
    cur = features[cur.f] <= cur.t ? cur.l : cur.r;
  }
  return cur.p ?? 0.5;
}

function scoreEnsembleRaw(features: number[]) {
  const treeProbs = artifact.randomForest.trees.map((t) => traverseTree(t, features));
  const rfProb = treeProbs.reduce((s, p) => s + p, 0) / treeProbs.length;
  let z = artifact.logisticRegression.bias;
  for (let i = 0; i < features.length; i++) {
    z += artifact.logisticRegression.weights[i] * ((features[i] - artifact.scaler.means[i]) / artifact.scaler.stds[i]);
  }
  const logProb = sigmoid(z);
  const blended = clamp(
    artifact.blendWeights.randomForest * rfProb + artifact.blendWeights.logisticRegression * logProb,
    0.01,
    0.99
  );
  return { treeProbs, rfProb, logProb, blended };
}

function tierForPct(pct: number): { tier: LiveEnsembleResult['tier']; tierHex: string } {
  if (pct >= 75) return { tier: 'Critical', tierHex: '#DC2626' };
  if (pct >= 52) return { tier: 'High', tierHex: '#D97706' };
  if (pct >= 28) return { tier: 'Moderate', tierHex: '#0284C7' };
  return { tier: 'Low', tierHex: '#16A34A' };
}

export interface TrainedEnsembleResult extends LiveEnsembleResult {
  modelVersion: string;
  rfProbabilityPct: number;
  logisticProbabilityPct: number;
}

export function runTrainedModelInBrowser(
  vec: FloodFeatureVector,
  hourlyPrecipSeries: { hourIndex: number; label: string; precipMm: number }[]
): TrainedEnsembleResult {
  const rainfall24hMm = clamp(vec.rainfall24hMm || 0, 0, 450);
  const rainfall72hMm = clamp(vec.rainfall72hMm || 0, 0, 750);
  const effectiveSurge = clamp((vec.dischargeSurgeRatio || 1) * (1 + (vec.damReleaseBonusPct || 0) / 100), 0.5, 5);
  const soilMoisturePct = clamp(vec.soilMoisturePct || 45, 0, 100);
  const pressureDrop3hHpa = clamp(vec.pressureDrop3hHpa || 0.4, 0, 20);
  const elevationM = clamp(vec.elevationM ?? 180, 0, 5000);
  const slopeDeg = clamp(vec.slopeDeg ?? 4.0, 0.2, 45);
  const seismicProximityIdx =
    vec.nearestQuakeKm !== null && vec.nearestQuakeKm < 260
      ? clamp((260 - vec.nearestQuakeKm) / 260, 0, 1) * clamp((vec.maxNearbyQuakeMag - 2.4) / 3.6, 0, 1)
      : 0;

  const featureVec = [
    rainfall24hMm,
    rainfall72hMm,
    effectiveSurge,
    soilMoisturePct,
    pressureDrop3hHpa,
    elevationM,
    slopeDeg,
    seismicProximityIdx,
  ];

  const { treeProbs, rfProb, logProb, blended } = scoreEnsembleRaw(featureVec);
  const meanTree = rfProb * 100;
  const variance = treeProbs.reduce((s, p) => s + Math.pow(p * 100 - meanTree, 2), 0) / treeProbs.length;
  const confidencePct = Math.round(clamp(96 - Math.sqrt(variance) * 0.65, 62, 97));

  const storageRatio = clamp(soilMoisturePct / 100, 0.15, 0.98);
  const sMax = Math.max(12, 165 * (1 - storageRatio * 0.78));
  const fSurgeNorm = clamp((effectiveSurge - 0.95) / 1.5, 0, 1);
  const fSoilNorm = clamp((soilMoisturePct - 35) / 60, 0, 1);
  const fBaroNorm = clamp(pressureDrop3hHpa / 6.5, 0, 1);
  const fDamNorm = clamp(vec.damReleaseBonusPct || 0, 0, 50) / 50;
  let routedState = clamp(fSurgeNorm * 38 + fSoilNorm * 16 + fDamNorm * 32, 4, 82);
  let cumRain = 0;

  const series =
    hourlyPrecipSeries.length > 0
      ? hourlyPrecipSeries
      : Array.from({ length: 72 }, (_, i) => ({
          hourIndex: i + 1,
          label: `+${i + 1}h`,
          precipMm: rainfall72hMm / 72,
        }));

  const ensemblePct = blended * 100;
  const hourlyCurve: HourlyHydroPoint[] = series.map((pt, idx) => {
    const rainHr = Math.max(0, pt.precipMm);
    cumRain += rainHr;
    const ia = 0.2 * sMax;
    const prevCum = Math.max(0, cumRain - rainHr);
    const qNow = cumRain > ia ? Math.pow(cumRain - ia, 2) / (cumRain - ia + sMax) : 0;
    const qPrev = prevCum > ia ? Math.pow(prevCum - ia, 2) / (prevCum - ia + sMax) : 0;
    const runoffMm = Math.max(0, qNow - qPrev);
    const decay = slopeDeg > 10 ? 0.92 : 0.955;
    const inflow = runoffMm * 9.5 + rainHr * 1.45 + (idx < 6 ? fBaroNorm * 1.6 : 0) + (idx < 12 ? fDamNorm * 1.8 : 0);
    routedState = clamp(routedState * decay + inflow, 3, 97);
    const floodProbPct = Number(clamp(routedState * 0.58 + ensemblePct * 0.42, 2, 98).toFixed(1));
    return {
      hour: pt.hourIndex,
      label: pt.label,
      precipMm: Number(rainHr.toFixed(2)),
      runoffMm: Number(runoffMm.toFixed(2)),
      floodProbPct,
    };
  });

  const peakPt = hourlyCurve.reduce((best, cur) => (cur.floodProbPct > best.floodProbPct ? cur : best), hourlyCurve[0]);
  const riskScorePct = Number(clamp(ensemblePct * 0.68 + peakPt.floodProbPct * 0.32, 1.5, 98.5).toFixed(1));
  const { tier, tierHex } = tierForPct(riskScorePct);

  const rawInputsFormatted = [
    `${rainfall24hMm.toFixed(1)} mm`,
    `${rainfall72hMm.toFixed(1)} mm`,
    effectiveSurge <= 1.01 && (vec.dischargeSurgeRatio || 1) <= 1.0 ? 'Seasonal base' : `${effectiveSurge.toFixed(2)}×`,
    `${soilMoisturePct.toFixed(0)}%`,
    `−${pressureDrop3hHpa.toFixed(1)} hPa`,
    `${Math.round(elevationM)} m`,
    `${slopeDeg.toFixed(1)}°`,
    vec.nearestQuakeKm !== null ? `${vec.nearestQuakeKm} km (M${vec.maxNearbyQuakeMag.toFixed(1)})` : 'Clear',
  ];

  const contribsRaw = artifact.features.map((feat, i) => {
    const ablated = featureVec.slice();
    ablated[i] = artifact.scaler.means[i];
    const delta = ensemblePct - scoreEnsembleRaw(ablated).blended * 100;
    return {
      feature: feat.label,
      key: feat.name,
      inputLabel: rawInputsFormatted[i],
      deltaPts: Number(delta.toFixed(1)),
      absDelta: Math.abs(delta),
      color: FEATURE_COLORS[feat.name] || '#16794F',
    };
  });
  const sumAbs = Math.max(0.01, contribsRaw.reduce((s, c) => s + c.absDelta, 0));
  const contributions: FeatureContribution[] = contribsRaw
    .sort((a, b) => b.absDelta - a.absDelta)
    .slice(0, 6)
    .map((c) => ({
      feature: c.feature,
      inputLabel: c.inputLabel,
      weightPct: Math.round((c.absDelta / sumAbs) * 100),
      contributionPts: c.deltaPts,
      color: c.color,
    }));

  const trees: TreeVote[] = treeProbs.map((p, idx) => {
    const probabilityPct = Number((p * 100).toFixed(1));
    return {
      id: `T${String(idx + 1).padStart(2, '0')}`,
      name: TREE_NAMES[idx] || `Tree ${idx + 1}`,
      probabilityPct,
      verdict: tierForPct(probabilityPct).tier,
      primaryDriver: artifact.featureImportances[idx % artifact.featureImportances.length]?.label || 'Multi-Modal',
    };
  });

  const highOrCritCount = trees.filter((t) => t.verdict === 'High' || t.verdict === 'Critical').length;
  const evacuationWindowMin =
    riskScorePct >= 82
      ? Math.max(15, Math.min(45, peakPt.hour * 10))
      : riskScorePct >= 62
      ? Math.max(40, Math.min(180, peakPt.hour * 22))
      : riskScorePct >= 38
      ? Math.max(120, Math.min(360, peakPt.hour * 30))
      : 720;

  return {
    modelVersion: artifact.modelVersion,
    riskScorePct,
    rfProbabilityPct: Number((rfProb * 100).toFixed(1)),
    logisticProbabilityPct: Number((logProb * 100).toFixed(1)),
    confidencePct,
    tier,
    tierHex,
    treeConsensus: `${highOrCritCount}/${trees.length} High+`,
    peakHour: peakPt.hour,
    peakLabel: peakPt.label,
    peakProbPct: peakPt.floodProbPct,
    evacuationWindowMin,
    sirenArmed: riskScorePct >= 75,
    trees,
    contributions,
    hourlyCurve,
  };
}
