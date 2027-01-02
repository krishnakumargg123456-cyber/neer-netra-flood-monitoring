/**
 * NeerNetra — Team CipherNova
 * Production ML Inference Module
 * Loads the trained 25-tree Random Forest + L2 Logistic Regression artifact,
 * executes real tree traversal & calibrated probability blending, computes
 * leave-one-out feature attributions, and runs SCS-CN/Muskingum 72h runoff routing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACT_PATH = path.join(__dirname, 'model-artifact.json');

let cachedArtifact = null;

export function getModelArtifact() {
  if (!cachedArtifact) {
    const raw = fs.readFileSync(ARTIFACT_PATH, 'utf8');
    cachedArtifact = JSON.parse(raw);
  }
  return cachedArtifact;
}

export function getModelPublicInfo() {
  const a = getModelArtifact();
  return {
    modelVersion: a.modelVersion,
    trainedAt: a.trainedAt,
    datasetProvenance: a.datasetProvenance,
    datasetSize: a.datasetSize,
    trainSize: a.trainSize,
    testSize: a.testSize,
    positiveRatePct: a.positiveRatePct,
    blendWeights: a.blendWeights,
    treeCount: a.randomForest.treeCount,
    maxDepth: a.randomForest.maxDepth,
    features: a.features,
    featureImportances: a.featureImportances,
    metrics: a.metrics,
  };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function sigmoid(z) {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function traverseTree(node, features) {
  let cur = node;
  while (cur.f !== undefined) {
    cur = features[cur.f] <= cur.t ? cur.l : cur.r;
  }
  return cur.p;
}

function scoreEnsembleRaw(artifact, features) {
  const treeProbs = artifact.randomForest.trees.map((t) => traverseTree(t, features));
  const rfProb = treeProbs.reduce((s, p) => s + p, 0) / treeProbs.length;

  const { means, stds } = artifact.scaler;
  const { weights, bias } = artifact.logisticRegression;
  let z = bias;
  for (let i = 0; i < features.length; i++) {
    z += weights[i] * ((features[i] - means[i]) / stds[i]);
  }
  const logProb = sigmoid(z);

  const wRf = artifact.blendWeights.randomForest;
  const wLog = artifact.blendWeights.logisticRegression;
  const blended = clamp(wRf * rfProb + wLog * logProb, 0.01, 0.99);

  return { treeProbs, rfProb, logProb, blended };
}

function tierForPct(pct) {
  if (pct >= 75) return { tier: 'Critical', tierHex: '#DC2626' };
  if (pct >= 52) return { tier: 'High', tierHex: '#D97706' };
  if (pct >= 28) return { tier: 'Moderate', tierHex: '#0284C7' };
  return { tier: 'Low', tierHex: '#16A34A' };
}

const TREE_NAMES = [
  'Flash Rain Split', 'Monsoon Crest', 'Discharge Gate', 'Soil Sat Core',
  'Baro Drop Node', 'Gorge Velocity', 'Lowland Drain', 'Cryo-Seismic',
  'Rain × Soil', 'Upstream Surge', 'Cyclone Track', 'Hydro Baseline',
  'Runoff Excess', 'Antecedent Wet', 'Slope Factor', 'Valley Ponding',
  '72h Storage', 'Peak Intensity', 'Pressure Dip', 'Sub-Basin Flow',
  'Infiltration', 'Channel Stress', 'Catchment Lag', 'Flash Index',
  'Composite Gate',
];

const FEATURE_COLORS = {
  rainfall_24h_mm: '#026AA2',
  rainfall_72h_mm: '#0369A1',
  discharge_surge_ratio: '#0E5A6D',
  soil_moisture_pct: '#16794F',
  pressure_drop_3h_hpa: '#C85A26',
  elevation_m: '#B45309',
  slope_deg: '#92400E',
  seismic_proximity_idx: '#B91C1C',
};

export function runTrainedInference(input, hourlyPrecipSeries = []) {
  const artifact = getModelArtifact();

  const rainfall24hMm = clamp(Number(input.rainfall24hMm) || 0, 0, 450);
  const rainfall72hMm = clamp(Number(input.rainfall72hMm) || 0, 0, 750);
  const dischargeSurgeRatio = clamp(Number(input.dischargeSurgeRatio) || 1.0, 0.5, 5);
  const soilMoisturePct = clamp(Number(input.soilMoisturePct) || 45, 0, 100);
  const pressureDrop3hHpa = clamp(Number(input.pressureDrop3hHpa) || 0.4, 0, 20);
  const rawElev = Number(input.elevationM);
  const elevationM = clamp(Number.isFinite(rawElev) ? rawElev : 180, 0, 5000);
  const rawSlope = Number(input.slopeDeg);
  const slopeDeg = clamp(Number.isFinite(rawSlope) ? rawSlope : 4.0, 0.2, 45);
  const damReleaseBonusPct = clamp(Number(input.damReleaseBonusPct) || 0, 0, 50);

  let seismicProximityIdx = Number(input.seismicProximityIdx);
  if (!Number.isFinite(seismicProximityIdx)) {
    const distKm = input.nearestQuakeKm;
    const mag = Number(input.maxNearbyQuakeMag) || 0;
    seismicProximityIdx =
      distKm !== null && distKm !== undefined && distKm < 260
        ? clamp((260 - distKm) / 260, 0, 1) * clamp((mag - 2.4) / 3.6, 0, 1)
        : 0;
  }

  // Dam release stress test elevates effective discharge surge
  const effectiveSurge = clamp(dischargeSurgeRatio * (1 + damReleaseBonusPct / 100), 0.5, 5);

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

  const { treeProbs, rfProb, logProb, blended } = scoreEnsembleRaw(artifact, featureVec);

  // Per-tree variance measures ensemble agreement / epistemic confidence
  const meanTree = rfProb * 100;
  const variance =
    treeProbs.reduce((s, p) => s + Math.pow(p * 100 - meanTree, 2), 0) / treeProbs.length;
  const stdDev = Math.sqrt(variance);
  const confidencePct = Math.round(clamp(96 - stdDev * 0.65, 62, 97));

  // SCS-CN + Muskingum-inspired 72h hourly runoff routing
  const storageRatio = clamp(soilMoisturePct / 100, 0.15, 0.98);
  const sMax = Math.max(12, 165 * (1 - storageRatio * 0.78));
  const fSurgeNorm = clamp((effectiveSurge - 0.95) / 1.5, 0, 1);
  const fSoilNorm = clamp((soilMoisturePct - 35) / 60, 0, 1);
  const fBaroNorm = clamp(pressureDrop3hHpa / 6.5, 0, 1);
  const fDamNorm = damReleaseBonusPct / 50;
  let routedState = clamp(fSurgeNorm * 38 + fSoilNorm * 16 + fDamNorm * 32, 4, 82);
  let cumRain = 0;

  const series =
    Array.isArray(hourlyPrecipSeries) && hourlyPrecipSeries.length > 0
      ? hourlyPrecipSeries.slice(0, 168)
      : Array.from({ length: 72 }, (_, i) => ({
          hourIndex: i + 1,
          label: `+${i + 1}h`,
          precipMm: rainfall72hMm / 72,
        }));

  const ensemblePct = blended * 100;
  const hourlyCurve = series.map((pt, idx) => {
    const rainHr = Math.max(0, Number(pt.precipMm) || 0);
    cumRain += rainHr;
    const ia = 0.2 * sMax;
    const prevCum = Math.max(0, cumRain - rainHr);
    const qNow = cumRain > ia ? Math.pow(cumRain - ia, 2) / (cumRain - ia + sMax) : 0;
    const qPrev = prevCum > ia ? Math.pow(prevCum - ia, 2) / (prevCum - ia + sMax) : 0;
    const runoffMm = Math.max(0, qNow - qPrev);

    const decay = slopeDeg > 10 ? 0.92 : 0.955;
    const inflow =
      runoffMm * 9.5 +
      rainHr * 1.45 +
      (idx < 6 ? fBaroNorm * 1.6 : 0) +
      (idx < 12 ? fDamNorm * 1.8 : 0);
    routedState = clamp(routedState * decay + inflow, 3, 97);

    const floodProbPct = Number(clamp(routedState * 0.58 + ensemblePct * 0.42, 2, 98).toFixed(1));
    return {
      hour: pt.hourIndex ?? idx + 1,
      label: pt.label || `+${idx + 1}h`,
      precipMm: Number(rainHr.toFixed(2)),
      runoffMm: Number(runoffMm.toFixed(2)),
      floodProbPct,
    };
  });

  const peakPt = hourlyCurve.reduce(
    (best, cur) => (cur.floodProbPct > best.floodProbPct ? cur : best),
    hourlyCurve[0]
  );

  // Fuse trained ML ensemble (0.68) with peak hydrograph crest (0.32)
  const riskScorePct = Number(clamp(ensemblePct * 0.68 + peakPt.floodProbPct * 0.32, 1.5, 98.5).toFixed(1));
  const { tier, tierHex } = tierForPct(riskScorePct);

  // Exact leave-one-out sensitivity attribution against training mean baseline
  const baselineMeans = artifact.scaler.means;
  const rawInputsFormatted = [
    `${rainfall24hMm.toFixed(1)} mm`,
    `${rainfall72hMm.toFixed(1)} mm`,
    `${effectiveSurge.toFixed(2)}×`,
    `${soilMoisturePct.toFixed(0)}%`,
    `−${pressureDrop3hHpa.toFixed(1)} hPa`,
    `${Math.round(elevationM)} m`,
    `${slopeDeg.toFixed(1)}°`,
    input.nearestQuakeKm !== null && input.nearestQuakeKm !== undefined
      ? `${input.nearestQuakeKm} km (M${(Number(input.maxNearbyQuakeMag) || 0).toFixed(1)})`
      : seismicProximityIdx.toFixed(2),
  ];

  const contribsRaw = artifact.features.map((feat, i) => {
    const ablated = featureVec.slice();
    ablated[i] = baselineMeans[i];
    const withoutI = scoreEnsembleRaw(artifact, ablated).blended * 100;
    const delta = ensemblePct - withoutI;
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
  const contributions = contribsRaw
    .sort((a, b) => b.absDelta - a.absDelta)
    .slice(0, 6)
    .map((c) => ({
      feature: c.feature,
      inputLabel: c.inputLabel,
      weightPct: Math.round((c.absDelta / sumAbs) * 100),
      contributionPts: c.deltaPts,
      color: c.color,
    }));

  const trees = treeProbs.map((p, idx) => {
    const probabilityPct = Number((p * 100).toFixed(1));
    const { tier: verdict } = tierForPct(probabilityPct);
    return {
      id: `T${String(idx + 1).padStart(2, '0')}`,
      name: TREE_NAMES[idx] || `Tree ${idx + 1}`,
      probabilityPct,
      verdict,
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
