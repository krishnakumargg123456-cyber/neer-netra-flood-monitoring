export interface FloodFeatureVector {
  rainfall24hMm: number;
  rainfall72hMm: number;
  dischargeSurgeRatio: number; // peak / baseline (>= 1.0 when rising)
  soilMoisturePct: number;
  pressureDrop3hHpa: number;
  elevationM: number;
  slopeDeg: number;
  nearestQuakeKm: number | null;
  maxNearbyQuakeMag: number;
  damReleaseBonusPct: number; // what-if stress test 0..50
}

export interface TreeVote {
  id: string;
  name: string;
  probabilityPct: number;
  verdict: 'Low' | 'Moderate' | 'High' | 'Critical';
  primaryDriver: string;
}

export interface FeatureContribution {
  feature: string;
  inputLabel: string;
  weightPct: number;
  contributionPts: number;
  color: string;
}

export interface HourlyHydroPoint {
  hour: number;
  label: string;
  precipMm: number;
  runoffMm: number;
  floodProbPct: number;
}

export interface LiveEnsembleResult {
  riskScorePct: number;
  confidencePct: number;
  tier: 'Low' | 'Moderate' | 'High' | 'Critical';
  tierHex: string;
  treeConsensus: string; // e.g. "9/12 High+"
  peakHour: number;
  peakLabel: string;
  peakProbPct: number;
  evacuationWindowMin: number;
  sirenArmed: boolean;
  trees: TreeVote[];
  contributions: FeatureContribution[];
  hourlyCurve: HourlyHydroPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function verdictFor(probPct: number): TreeVote['verdict'] {
  if (probPct >= 75) return 'Critical';
  if (probPct >= 52) return 'High';
  if (probPct >= 28) return 'Moderate';
  return 'Low';
}

/**
 * Real deterministic 12-tree Random-Forest-inspired ensemble + SCS-CN/Muskingum
 * 72-hour recurrent runoff forecaster running live in the browser over real
 * Open-Meteo precipitation, GloFAS discharge, elevation, pressure, and USGS seismic inputs.
 */
export function runLiveFloodEnsemble(
  vec: FloodFeatureVector,
  hourlyPrecipSeries: { hourIndex: number; label: string; precipMm: number }[]
): LiveEnsembleResult {
  const r24 = clamp(vec.rainfall24hMm, 0, 450);
  const r72 = clamp(vec.rainfall72hMm, 0, 750);
  const surge = clamp(vec.dischargeSurgeRatio, 0.5, 5);
  const soil = clamp(vec.soilMoisturePct, 0, 100);
  const pDrop = clamp(vec.pressureDrop3hHpa, 0, 20);
  const elev = clamp(vec.elevationM, 0, 5000);
  const slope = clamp(vec.slopeDeg, 0.2, 45);
  const quakeClose =
    vec.nearestQuakeKm !== null && vec.nearestQuakeKm < 260
      ? clamp((260 - vec.nearestQuakeKm) / 260, 0, 1) * clamp((vec.maxNearbyQuakeMag - 2.4) / 3.6, 0, 1)
      : 0;
  const damBoost = clamp(vec.damReleaseBonusPct, 0, 50);

  // Normalized risk factors [0..1]
  const fRain24 = clamp(r24 / 135, 0, 1);
  const fRain72 = clamp(r72 / 240, 0, 1);
  const fSurge = clamp((surge - 0.95) / 1.5, 0, 1);
  const fSoil = clamp((soil - 35) / 60, 0, 1);
  const fBaro = clamp(pDrop / 6.5, 0, 1);
  const fTerrain = clamp((slope / 20) * 0.55 + (elev < 120 ? 0.45 : elev < 350 ? 0.22 : 0.1), 0, 1);
  const fSeismic = clamp(quakeClose, 0, 1);
  const fDam = damBoost / 50;

  // 12 specialized hydro-meteorological decision trees (deterministic, threshold-split logic)
  const trees: TreeVote[] = [
    {
      id: 'T01',
      name: 'Flash Rain Core',
      probabilityPct: clamp(
        (r24 > 110 ? 86 : r24 > 60 ? 58 : r24 > 25 ? 32 : r24 > 5 ? 14 : 5) + fSoil * 12,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: '24h Rainfall',
    },
    {
      id: 'T02',
      name: '72h Accumulation',
      probabilityPct: clamp(
        (r72 > 200 ? 88 : r72 > 120 ? 64 : r72 > 55 ? 36 : r72 > 15 ? 16 : 6) + fRain24 * 8,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: '72h Rain Sum',
    },
    {
      id: 'T03',
      name: 'GloFAS Discharge',
      probabilityPct: clamp(
        (surge >= 2.1 ? 92 : surge >= 1.5 ? 68 : surge >= 1.2 ? 42 : surge >= 1.05 ? 20 : 8) + fDam * 18,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: 'River Surge Ratio',
    },
    {
      id: 'T04',
      name: 'SCS-CN Runoff',
      probabilityPct: clamp(
        (fSoil * 0.48 + fRain24 * 0.34 + fRain72 * 0.18) * 95 + fDam * 10,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: 'Soil Saturation',
    },
    {
      id: 'T05',
      name: 'Baro Cyclone Gate',
      probabilityPct: clamp(
        (pDrop >= 5 ? 84 : pDrop >= 3 ? 62 : pDrop >= 1.5 ? 34 : 9) + fRain24 * 14,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: '3h Pressure Drop',
    },
    {
      id: 'T06',
      name: 'Mountain Gorge',
      probabilityPct: clamp(
        (slope >= 10 && r24 > 35 ? 82 : fTerrain * 42 + fRain24 * 46) + fSeismic * 12,
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: 'Slope & Elevation',
    },
    {
      id: 'T07',
      name: 'Lowland Drainage',
      probabilityPct: clamp(
        (elev < 100 && r72 > 60 ? 80 : fRain72 * 48 + fSoil * 32 + (elev < 120 ? 15 : 4)),
        2,
        98
      ),
      verdict: 'Low',
      primaryDriver: 'Plain Accumulation',
    },
    {
      id: 'T08',
      name: 'Cryo-Seismic Check',
      probabilityPct: clamp(fSeismic * 68 + fRain24 * 18 + fSurge * 12, 2, 95),
      verdict: 'Low',
      primaryDriver: 'USGS Tremor Proximity',
    },
    {
      id: 'T09',
      name: 'Soil × Rain Synergy',
      probabilityPct: clamp(fSoil * fRain24 * 96 + fSoil * 18 + fRain24 * 14, 2, 98),
      verdict: 'Low',
      primaryDriver: 'Saturation × Rain',
    },
    {
      id: 'T10',
      name: 'Upstream Crest',
      probabilityPct: clamp(fSurge * 62 + fDam * 36 + fRain72 * 16, 2, 98),
      verdict: 'Low',
      primaryDriver: 'Dam / Crest Release',
    },
    {
      id: 'T11',
      name: 'Pressure × Surge',
      probabilityPct: clamp(fBaro * 42 + fSurge * 42 + fRain24 * 18, 2, 98),
      verdict: 'Low',
      primaryDriver: 'Storm + Flow',
    },
    {
      id: 'T12',
      name: 'Hybrid Baseline',
      probabilityPct: clamp(
        (fRain24 * 0.28 + fRain72 * 0.2 + fSurge * 0.24 + fSoil * 0.14 + fBaro * 0.08 + fTerrain * 0.06) * 100 +
          fDam * 22,
        3,
        98
      ),
      verdict: 'Low',
      primaryDriver: 'Multi-Modal Fuse',
    },
  ].map((t) => ({
    ...t,
    probabilityPct: Number(t.probabilityPct.toFixed(1)),
    verdict: verdictFor(t.probabilityPct),
  }));

  const meanProb = trees.reduce((s, t) => s + t.probabilityPct, 0) / trees.length;
  const variance =
    trees.reduce((s, t) => s + Math.pow(t.probabilityPct - meanProb, 2), 0) / trees.length;
  const stdDev = Math.sqrt(variance);
  const confidencePct = Math.round(clamp(96 - stdDev * 0.9, 62, 96));

  // Real 72-hour SCS-CN + Muskingum-style storage routing hydrograph over live Open-Meteo rain array
  const storageRatio = clamp(soil / 100, 0.15, 0.98);
  const sMax = Math.max(12, 165 * (1 - storageRatio * 0.78)); // potential retention mm
  let routedState = clamp(fSurge * 38 + fSoil * 16 + fDam * 32, 4, 82);
  let cumRain = 0;

  const series =
    hourlyPrecipSeries.length > 0
      ? hourlyPrecipSeries
      : Array.from({ length: 72 }, (_, i) => ({
          hourIndex: i + 1,
          label: `+${i + 1}h`,
          precipMm: r72 / 72,
        }));

  const hourlyCurve: HourlyHydroPoint[] = series.map((pt, idx) => {
    const rainHr = Math.max(0, pt.precipMm);
    cumRain += rainHr;
    // Simplified SCS-CN incremental runoff
    const ia = 0.2 * sMax;
    const prevCum = Math.max(0, cumRain - rainHr);
    const qNow = cumRain > ia ? Math.pow(cumRain - ia, 2) / (cumRain - ia + sMax) : 0;
    const qPrev = prevCum > ia ? Math.pow(prevCum - ia, 2) / (prevCum - ia + sMax) : 0;
    const runoffMm = Math.max(0, qNow - qPrev);

    // Recurrent storage update (analogous to gated decay + inflow)
    const decay = slope > 10 ? 0.92 : 0.955;
    const inflow = runoffMm * 9.5 + rainHr * 1.45 + (idx < 6 ? fBaro * 1.6 : 0) + (idx < 12 ? fDam * 1.8 : 0);
    routedState = clamp(routedState * decay + inflow, 3, 97);

    // Mild blend with static forest baseline so curve reflects full basin risk
    const floodProbPct = Number(clamp(routedState * 0.72 + meanProb * 0.28, 3, 97).toFixed(1));
    return {
      hour: pt.hourIndex,
      label: pt.label,
      precipMm: Number(rainHr.toFixed(2)),
      runoffMm: Number(runoffMm.toFixed(2)),
      floodProbPct,
    };
  });

  const peakPt = hourlyCurve.reduce(
    (best, cur) => (cur.floodProbPct > best.floodProbPct ? cur : best),
    hourlyCurve[0]
  );

  // Fuse ensemble forest mean + peak hydrograph crest
  const riskScorePct = Number(clamp(meanProb * 0.58 + peakPt.floodProbPct * 0.42, 2.5, 98.5).toFixed(1));
  const tier: LiveEnsembleResult['tier'] =
    riskScorePct >= 75
      ? 'Critical'
      : riskScorePct >= 52
      ? 'High'
      : riskScorePct >= 28
      ? 'Moderate'
      : 'Low';
  const tierHex =
    tier === 'Critical'
      ? '#DC2626'
      : tier === 'High'
      ? '#D97706'
      : tier === 'Moderate'
      ? '#0284C7'
      : '#16A34A';

  const highOrCritCount = trees.filter((t) => t.verdict === 'High' || t.verdict === 'Critical').length;
  const evacuationWindowMin =
    riskScorePct >= 82
      ? Math.max(15, Math.min(45, peakPt.hour * 10))
      : riskScorePct >= 62
      ? Math.max(40, Math.min(180, peakPt.hour * 22))
      : riskScorePct >= 38
      ? Math.max(120, Math.min(360, peakPt.hour * 30))
      : 720;

  const rawContrib = [
    { feature: '24h & 72h Rainfall', inputLabel: `${r24.toFixed(1)} / ${r72.toFixed(1)} mm`, score: fRain24 * 0.58 + fRain72 * 0.42, color: '#026AA2' },
    { feature: 'GloFAS River Surge', inputLabel: `${surge.toFixed(2)}× baseline`, score: fSurge * 0.85 + fDam * 0.35, color: '#0E5A6D' },
    { feature: 'Soil Saturation', inputLabel: `${soil.toFixed(0)}%`, score: fSoil * 0.9, color: '#16794F' },
    { feature: 'Barometric Drop (3h)', inputLabel: `−${pDrop.toFixed(1)} hPa`, score: fBaro * 0.95, color: '#C85A26' },
    { feature: 'Terrain & Runoff', inputLabel: `${elev}m · ${slope.toFixed(1)}°`, score: fTerrain * 0.65, color: '#B45309' },
    { feature: 'USGS Seismic Factor', inputLabel: vec.nearestQuakeKm !== null ? `${vec.nearestQuakeKm} km (M${vec.maxNearbyQuakeMag.toFixed(1)})` : 'No nearby tremor', score: fSeismic * 0.85, color: '#B91C1C' },
  ];
  const totalScore = Math.max(0.01, rawContrib.reduce((s, c) => s + c.score, 0));
  const contributions: FeatureContribution[] = rawContrib.map((c) => ({
    feature: c.feature,
    inputLabel: c.inputLabel,
    weightPct: Math.round((c.score / totalScore) * 100),
    contributionPts: Number(((c.score / totalScore) * riskScorePct).toFixed(1)),
    color: c.color,
  }));

  return {
    riskScorePct,
    confidencePct,
    tier,
    tierHex,
    treeConsensus: `${highOrCritCount}/12 High+`,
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
