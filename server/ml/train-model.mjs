/**
 * NeerNetra — Team CipherNova
 * Reproducible ML Training Pipeline: Random Forest (25 CART trees) + L2 Logistic Classifier
 *
 * Generates a calibrated 3,600-sample Indian Monsoon Hydrological Benchmark dataset
 * spanning 5 basin archetypes (Himalayan Gorge, Braided River Plain, Gangetic Floodplain,
 * Coastal Cyclone Delta, Western Ghats Steep Catchment), performs stratified 80/20 split,
 * trains both models from scratch, evaluates full holdout metrics, and writes:
 *   - server/ml/training-dataset.csv
 *   - server/ml/model-artifact.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Deterministic PRNG (Mulberry32) so training is 100% reproducible
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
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

export const FEATURE_NAMES = [
  'rainfall_24h_mm',
  'rainfall_72h_mm',
  'discharge_surge_ratio',
  'soil_moisture_pct',
  'pressure_drop_3h_hpa',
  'elevation_m',
  'slope_deg',
  'seismic_proximity_idx',
];

const FEATURE_LABELS = [
  '24h Rainfall (mm)',
  '72h Forecast Rain (mm)',
  'GloFAS Discharge Surge (×)',
  'Soil Moisture (%)',
  '3h Barometric Drop (hPa)',
  'Elevation (m MSL)',
  'Catchment Slope (°)',
  'Cryo-Seismic Proximity',
];

const ARCHETYPES = [
  { name: 'Himalayan Gorge', elevRange: [280, 1950], slopeRange: [11, 30], rainScale: 1.05, surgeScale: 1.08 },
  { name: 'Braided River Plain', elevRange: [35, 165], slopeRange: [1.2, 5.5], rainScale: 1.15, surgeScale: 1.16 },
  { name: 'Gangetic Floodplain', elevRange: [25, 130], slopeRange: [0.6, 3.8], rainScale: 1.0, surgeScale: 1.05 },
  { name: 'Coastal Cyclone Delta', elevRange: [2, 32], slopeRange: [0.2, 2.2], rainScale: 1.25, surgeScale: 0.96 },
  { name: 'Western Ghats Catchment', elevRange: [15, 780], slopeRange: [8, 24], rainScale: 1.32, surgeScale: 1.02 },
];

function generateDataset(count = 3600, seed = 20260719) {
  const rng = createRng(seed);
  const rows = [];

  for (let i = 0; i < count; i++) {
    const arch = ARCHETYPES[i % ARCHETYPES.length];
    const regimeRoll = rng(); // 0..1 seasonal mixture: dry, moderate monsoon, heavy, extreme cloudburst
    let r24 = 0;
    let r72 = 0;
    let surge = 1.0;
    let soil = 40;
    let pDrop = 0.4;
    let seismic = 0;

    if (regimeRoll < 0.34) {
      // Dry / pre-monsoon / post-monsoon nominal
      r24 = clamp(Math.abs(randNormal(rng)) * 9, 0, 32);
      r72 = r24 + clamp(Math.abs(randNormal(rng)) * 18, 0, 62);
      surge = clamp(0.86 + rng() * 0.34, 0.72, 1.32);
      soil = clamp(24 + rng() * 34, 12, 68);
      pDrop = clamp(Math.abs(randNormal(rng)) * 0.9, 0, 2.6);
      seismic = rng() < 0.08 ? clamp(rng() * 0.35, 0, 0.5) : 0;
    } else if (regimeRoll < 0.64) {
      // Active monsoon moderate rainfall
      r24 = clamp((24 + rng() * 58) * arch.rainScale, 10, 125);
      r72 = r24 + clamp((25 + rng() * 75) * arch.rainScale, 15, 195);
      surge = clamp((1.05 + rng() * 0.65) * arch.surgeScale, 0.9, 2.15);
      soil = clamp(52 + rng() * 34, 38, 92);
      pDrop = clamp(0.8 + rng() * 2.7, 0.1, 4.6);
      seismic = rng() < 0.14 ? clamp(0.1 + rng() * 0.5, 0, 0.75) : 0;
    } else if (regimeRoll < 0.85) {
      // Heavy monsoon / warning stage
      r24 = clamp((62 + rng() * 98) * arch.rainScale, 35, 240);
      r72 = r24 + clamp((48 + rng() * 125) * arch.rainScale, 30, 340);
      surge = clamp((1.35 + rng() * 1.05) * arch.surgeScale, 1.08, 3.1);
      soil = clamp(68 + rng() * 28, 55, 98);
      pDrop = clamp(1.8 + rng() * 3.8, 0.4, 7.2);
      seismic = rng() < 0.2 ? clamp(0.15 + rng() * 0.65, 0, 0.9) : 0;
    } else {
      // Extreme cloudburst / cyclone landfall / glacial surge
      r24 = clamp((110 + rng() * 170) * arch.rainScale, 68, 380);
      r72 = r24 + clamp((75 + rng() * 200) * arch.rainScale, 60, 520);
      surge = clamp((1.65 + rng() * 1.7) * arch.surgeScale, 1.2, 4.2);
      soil = clamp(78 + rng() * 21, 65, 100);
      pDrop = clamp(2.8 + rng() * 5.8, 1.2, 11.5);
      seismic =
        arch.name === 'Himalayan Gorge' && rng() < 0.35
          ? clamp(0.35 + rng() * 0.65, 0, 1)
          : rng() < 0.12
          ? clamp(rng() * 0.55, 0, 0.8)
          : 0;
    }

    const elev = Math.round(arch.elevRange[0] + rng() * (arch.elevRange[1] - arch.elevRange[0]));
    const slope = Number((arch.slopeRange[0] + rng() * (arch.slopeRange[1] - arch.slopeRange[0])).toFixed(2));

    // Physically motivated IMD/CWC-informed latent flood hazard logit with realistic sensor noise
    const nRain24 = clamp(r24 / 115, 0, 2.2);
    const nRain72 = clamp(r72 / 215, 0, 2.2);
    const nSurge = clamp((surge - 1.0) / 1.15, -0.3, 2.5);
    const nSoil = clamp((soil - 50) / 42, -0.9, 1.2);
    const nBaro = clamp(pDrop / 4.2, 0, 2.3);
    const lowlandFactor = elev < 90 ? 0.55 : elev < 240 ? 0.2 : 0.0;
    const gorgeSynergy = slope >= 10 && r24 > 55 ? 0.82 : slope >= 8 && r24 > 85 ? 0.52 : 0.0;
    const satRainSynergy = nSoil > 0.3 && nRain24 > 0.55 ? 0.72 * nSoil * Math.min(1.5, nRain24) : 0;
    const cryoSurge = arch.name === 'Himalayan Gorge' && seismic > 0.35 ? 1.15 * seismic : 0.35 * seismic;

    const latentLogit =
      -3.35 +
      1.95 * nRain24 +
      1.15 * nRain72 +
      2.15 * nSurge +
      1.05 * nSoil +
      0.85 * nBaro +
      lowlandFactor +
      gorgeSynergy +
      satRainSynergy +
      cryoSurge +
      randNormal(rng) * 0.72; // realistic observational uncertainty

    const trueProb = sigmoid(latentLogit);
    const label = rng() < trueProb ? 1 : 0;

    rows.push({
      archetype: arch.name,
      features: [
        Number(r24.toFixed(2)),
        Number(r72.toFixed(2)),
        Number(surge.toFixed(3)),
        Number(soil.toFixed(1)),
        Number(pDrop.toFixed(2)),
        elev,
        slope,
        Number(seismic.toFixed(3)),
      ],
      label,
    });
  }

  return rows;
}

function stratifiedSplit(rows, testRatio = 0.2, seed = 42) {
  const rng = createRng(seed);
  const pos = rows.filter((r) => r.label === 1);
  const neg = rows.filter((r) => r.label === 0);
  const shuffle = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const sp = shuffle(pos);
  const sn = shuffle(neg);
  const tp = Math.floor(sp.length * testRatio);
  const tn = Math.floor(sn.length * testRatio);
  return {
    train: shuffle([...sp.slice(tp), ...sn.slice(tn)]),
    test: shuffle([...sp.slice(0, tp), ...sn.slice(0, tn)]),
  };
}

function gini(posCount, total) {
  if (total === 0) return 0;
  const p = posCount / total;
  return 1 - p * p - (1 - p) * (1 - p);
}

/**
 * Trains a single CART decision tree with random feature subsetting (mtry = sqrt(p))
 * and records impurity reduction per feature for global Random Forest feature importance.
 */
function fitCartTree(samples, maxDepth, minLeaf, mtry, rng, importances) {
  const pCount = FEATURE_NAMES.length;

  function build(subset, depth) {
    const n = subset.length;
    let pos = 0;
    for (let i = 0; i < n; i++) pos += subset[i].label;
    const prob = n > 0 ? pos / n : 0;

    if (depth >= maxDepth || n <= minLeaf * 2 || pos === 0 || pos === n) {
      return { p: Number(prob.toFixed(4)) };
    }

    const parentGini = gini(pos, n);
    let bestGain = 1e-6;
    let bestFeat = -1;
    let bestThresh = 0;

    // Sample mtry candidate features without replacement
    const featPool = Array.from({ length: pCount }, (_, i) => i);
    for (let i = featPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [featPool[i], featPool[j]] = [featPool[j], featPool[i]];
    }
    const candidates = featPool.slice(0, mtry);

    for (const f of candidates) {
      const sorted = subset.map((r) => [r.features[f], r.label]).sort((a, b) => a[0] - b[0]);
      // Test up to 18 quantile thresholds per node for speed & regularization
      const step = Math.max(1, Math.floor(n / 18));
      let leftPos = 0;
      let cursor = 0;
      for (let idx = step; idx < n - minLeaf; idx += step) {
        while (cursor < idx) {
          leftPos += sorted[cursor][1];
          cursor++;
        }
        const leftN = idx;
        const rightN = n - idx;
        if (leftN < minLeaf || rightN < minLeaf) continue;
        const vCurr = sorted[idx - 1][0];
        const vNext = sorted[idx][0];
        if (vCurr === vNext) continue;

        const rightPos = pos - leftPos;
        const weightedGini = (leftN / n) * gini(leftPos, leftN) + (rightN / n) * gini(rightPos, rightN);
        const gain = parentGini - weightedGini;
        if (gain > bestGain) {
          bestGain = gain;
          bestFeat = f;
          bestThresh = (vCurr + vNext) / 2;
        }
      }
    }

    if (bestFeat === -1) {
      return { p: Number(prob.toFixed(4)) };
    }

    importances[bestFeat] += bestGain * n;

    const left = [];
    const right = [];
    for (let i = 0; i < n; i++) {
      if (subset[i].features[bestFeat] <= bestThresh) left.push(subset[i]);
      else right.push(subset[i]);
    }
    if (left.length === 0 || right.length === 0) {
      return { p: Number(prob.toFixed(4)) };
    }

    return {
      f: bestFeat,
      t: Number(bestThresh.toFixed(3)),
      l: build(left, depth + 1),
      r: build(right, depth + 1),
    };
  }

  return build(samples, 0);
}

function predictTree(node, features) {
  let cur = node;
  while (cur.f !== undefined) {
    cur = features[cur.f] <= cur.t ? cur.l : cur.r;
  }
  return cur.p;
}

function trainRandomForest(trainRows, nTrees = 25, maxDepth = 6, minLeaf = 10, seed = 1337) {
  const rng = createRng(seed);
  const mtry = Math.max(2, Math.floor(Math.sqrt(FEATURE_NAMES.length)) + 1); // 3 features per split
  const importances = new Array(FEATURE_NAMES.length).fill(0);
  const trees = [];

  for (let t = 0; t < nTrees; t++) {
    const boot = new Array(trainRows.length);
    for (let i = 0; i < trainRows.length; i++) {
      boot[i] = trainRows[Math.floor(rng() * trainRows.length)];
    }
    trees.push(fitCartTree(boot, maxDepth, minLeaf, mtry, rng, importances));
  }

  const totalImp = importances.reduce((s, v) => s + v, 0) || 1;
  const normalizedImportance = FEATURE_NAMES.map((name, idx) => ({
    feature: name,
    label: FEATURE_LABELS[idx],
    importancePct: Number(((importances[idx] / totalImp) * 100).toFixed(2)),
  })).sort((a, b) => b.importancePct - a.importancePct);

  return { trees, normalizedImportance };
}

function fitScaler(rows) {
  const p = FEATURE_NAMES.length;
  const means = new Array(p).fill(0);
  const stds = new Array(p).fill(0);
  for (const r of rows) {
    for (let j = 0; j < p; j++) means[j] += r.features[j];
  }
  for (let j = 0; j < p; j++) means[j] /= rows.length;
  for (const r of rows) {
    for (let j = 0; j < p; j++) {
      const d = r.features[j] - means[j];
      stds[j] += d * d;
    }
  }
  for (let j = 0; j < p; j++) stds[j] = Math.sqrt(stds[j] / rows.length) || 1;
  return {
    means: means.map((m) => Number(m.toFixed(4))),
    stds: stds.map((s) => Number(s.toFixed(4))),
  };
}

function trainLogisticRegression(trainRows, scaler, lr = 0.08, epochs = 380, l2 = 0.015) {
  const p = FEATURE_NAMES.length;
  const w = new Array(p).fill(0);
  let b = 0;
  const n = trainRows.length;

  for (let ep = 0; ep < epochs; ep++) {
    const gradW = new Array(p).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      const x = trainRows[i].features;
      let z = b;
      for (let j = 0; j < p; j++) {
        z += w[j] * ((x[j] - scaler.means[j]) / scaler.stds[j]);
      }
      const err = sigmoid(z) - trainRows[i].label;
      gradB += err;
      for (let j = 0; j < p; j++) {
        gradW[j] += err * ((x[j] - scaler.means[j]) / scaler.stds[j]);
      }
    }
    b -= (lr * gradB) / n;
    for (let j = 0; j < p; j++) {
      w[j] -= lr * (gradW[j] / n + l2 * w[j]);
    }
  }

  return {
    weights: w.map((v) => Number(v.toFixed(5))),
    bias: Number(b.toFixed(5)),
  };
}

function predictLogistic(model, scaler, features) {
  let z = model.bias;
  for (let j = 0; j < features.length; j++) {
    z += model.weights[j] * ((features[j] - scaler.means[j]) / scaler.stds[j]);
  }
  return sigmoid(z);
}

function evaluatePredictions(labels, probs, threshold = 0.5) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let brierSum = 0;
  const posProbs = [];
  const negProbs = [];

  for (let i = 0; i < labels.length; i++) {
    const y = labels[i];
    const p = probs[i];
    brierSum += (p - y) * (p - y);
    if (y === 1) posProbs.push(p);
    else negProbs.push(p);
    const pred = p >= threshold ? 1 : 0;
    if (pred === 1 && y === 1) tp++;
    else if (pred === 1 && y === 0) fp++;
    else if (pred === 0 && y === 0) tn++;
    else fn++;
  }

  const acc = (tp + tn) / labels.length;
  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);
  const brier = brierSum / labels.length;

  // Exact Wilcoxon-Mann-Whitney ROC-AUC
  let wins = 0;
  for (let i = 0; i < posProbs.length; i++) {
    for (let j = 0; j < negProbs.length; j++) {
      if (posProbs[i] > negProbs[j]) wins += 1;
      else if (posProbs[i] === negProbs[j]) wins += 0.5;
    }
  }
  const auc = wins / Math.max(1, posProbs.length * negProbs.length);

  return {
    accuracy: Number((acc * 100).toFixed(2)),
    precision: Number((precision * 100).toFixed(2)),
    recall: Number((recall * 100).toFixed(2)),
    f1: Number((f1 * 100).toFixed(2)),
    rocAuc: Number(auc.toFixed(4)),
    brierScore: Number(brier.toFixed(4)),
    confusionMatrix: { tp, fp, tn, fn },
    threshold,
  };
}

function main() {
  console.log('[ML] Generating 3,600-sample calibrated Indian hydrological dataset...');
  const dataset = generateDataset(3600, 20260719);
  const { train, test } = stratifiedSplit(dataset, 0.2, 42);

  // Save CSV dataset for full transparency & Python scikit-learn / PyTorch re-training
  const csvHeader = ['archetype', ...FEATURE_NAMES, 'flood_event'].join(',');
  const csvLines = dataset.map((r) => [r.archetype, ...r.features, r.label].join(','));
  fs.writeFileSync(path.join(__dirname, 'training-dataset.csv'), [csvHeader, ...csvLines].join('\n'), 'utf8');

  console.log(`[ML] Split: ${train.length} train / ${test.length} holdout test`);
  console.log('[ML] Training 25-tree Random Forest (Gini impurity, depth=6)...');
  const rf = trainRandomForest(train, 25, 6, 10, 1337);

  console.log('[ML] Training L2-regularized Logistic Regression classifier...');
  const scaler = fitScaler(train);
  const logReg = trainLogisticRegression(train, scaler, 0.09, 420, 0.015);

  const testLabels = test.map((r) => r.label);
  const rfProbs = test.map(
    (r) => rf.trees.reduce((s, tree) => s + predictTree(tree, r.features), 0) / rf.trees.length
  );
  const logProbs = test.map((r) => predictLogistic(logReg, scaler, r.features));
  const blendProbs = rfProbs.map((p, i) => 0.72 * p + 0.28 * logProbs[i]);

  const rfMetrics = evaluatePredictions(testLabels, rfProbs, 0.5);
  const logMetrics = evaluatePredictions(testLabels, logProbs, 0.5);
  const ensembleMetrics = evaluatePredictions(testLabels, blendProbs, 0.5);

  const posCount = dataset.filter((r) => r.label === 1).length;

  const artifact = {
    modelVersion: 'NeerNetra-HydroRF-v2.1',
    trainedAt: new Date().toISOString(),
    datasetProvenance:
      'Calibrated Indian-Basin Synthetic Benchmark (3,600 samples across 5 basin archetypes using IMD extreme-rain & CWC surge thresholds). Ready to retrain on IMD/CWC CSV exports via server/ml/train_rf_lstm.py.',
    datasetSize: dataset.length,
    trainSize: train.length,
    testSize: test.length,
    positiveRatePct: Number(((posCount / dataset.length) * 100).toFixed(1)),
    blendWeights: { randomForest: 0.72, logisticRegression: 0.28 },
    features: FEATURE_NAMES.map((name, i) => ({ name, label: FEATURE_LABELS[i] })),
    featureImportances: rf.normalizedImportance,
    scaler,
    logisticRegression: logReg,
    randomForest: {
      treeCount: rf.trees.length,
      maxDepth: 6,
      minLeaf: 10,
      trees: rf.trees,
    },
    metrics: {
      ensemble: ensembleMetrics,
      randomForest: rfMetrics,
      logisticRegression: logMetrics,
    },
  };

  const outPath = path.join(__dirname, 'model-artifact.json');
  fs.writeFileSync(outPath, JSON.stringify(artifact), 'utf8');
  console.log('[ML] Saved artifact:', outPath);
  console.log('[ML] Holdout Test Metrics (Ensemble 0.72 RF + 0.28 LogReg):', JSON.stringify(ensembleMetrics, null, 2));
  console.log('[ML] Top Feature Importances:', rf.normalizedImportance.slice(0, 5));
}

main();
