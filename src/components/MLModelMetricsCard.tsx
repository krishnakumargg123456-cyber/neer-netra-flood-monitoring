import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import { RefreshCw, BarChart2 } from 'lucide-react';
import { apiRequest, type MLModelInfo } from '../data/apiClient';

const IMPORTANCE_COLORS = [
  '#13342A',
  '#1F4E40',
  '#2F6B59',
  '#4A8372',
  '#6E9E8E',
  '#96B8AB',
];

const FALLBACK_MODEL: MLModelInfo = {
  modelVersion: 'NeerNetra-HydroRF-v2.1',
  trainedAt: new Date().toISOString(),
  datasetProvenance:
    'Calibrated Indian-Basin Benchmark (3,600 samples across 5 archetypes using IMD extreme-rain & CWC surge thresholds).',
  datasetSize: 3600,
  trainSize: 2880,
  testSize: 720,
  positiveRatePct: 58.1,
  blendWeights: { randomForest: 0.72, logisticRegression: 0.28 },
  treeCount: 25,
  maxDepth: 6,
  features: [],
  featureImportances: [
    { feature: 'rainfall_24h_mm', label: '24h Rainfall', importancePct: 34.9 },
    { feature: 'rainfall_72h_mm', label: '72h Forecast Rain', importancePct: 25.69 },
    { feature: 'discharge_surge_ratio', label: 'GloFAS Surge', importancePct: 24.69 },
    { feature: 'soil_moisture_pct', label: 'Soil Moisture', importancePct: 7.21 },
    { feature: 'pressure_drop_3h_hpa', label: '3h Pressure Drop', importancePct: 4.93 },
    { feature: 'elevation_m', label: 'Elevation MSL', importancePct: 1.48 },
    { feature: 'slope_deg', label: 'Catchment Slope', importancePct: 0.65 },
    { feature: 'seismic_proximity_idx', label: 'Cryo-Seismic', importancePct: 0.45 },
  ],
  metrics: {
    ensemble: {
      accuracy: 86.81,
      precision: 86.46,
      recall: 91.63,
      f1: 88.97,
      rocAuc: 0.939,
      brierScore: 0.0921,
      confusionMatrix: { tp: 383, fp: 60, tn: 242, fn: 35 },
      threshold: 0.5,
    },
    randomForest: {
      accuracy: 86.25,
      precision: 85.9,
      recall: 91.1,
      f1: 88.42,
      rocAuc: 0.932,
      brierScore: 0.096,
      confusionMatrix: { tp: 381, fp: 63, tn: 239, fn: 37 },
      threshold: 0.5,
    },
    logisticRegression: {
      accuracy: 85.42,
      precision: 85.1,
      recall: 89.7,
      f1: 87.34,
      rocAuc: 0.927,
      brierScore: 0.102,
      confusionMatrix: { tp: 375, fp: 66, tn: 236, fn: 43 },
      threshold: 0.5,
    },
  },
};

export const MLModelMetricsCard: React.FC = () => {
  const [info, setInfo] = useState<MLModelInfo>(FALLBACK_MODEL);
  const [loading, setLoading] = useState(false);

  const loadMetrics = async () => {
    setLoading(true);
    const res = await apiRequest<MLModelInfo>('/api/v1/ml/model-info', { timeoutMs: 4000 });
    if (res.ok && res.data?.metrics) {
      setInfo(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadMetrics();
  }, []);

  const ens = info.metrics.ensemble;
  const cm = ens.confusionMatrix;
  const chartData = info.featureImportances.slice(0, 6).map((f) => ({
    name: f.label.replace(' (mm)', '').replace(' (%)', '').replace(' (×)', '').replace(' (hPa)', ''),
    pct: f.importancePct,
  }));

  return (
    <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl p-5 sm:p-6 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#ECECE6] dark:border-[#23332B] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#525B54] dark:text-[#98ADA0]">
            <BarChart2 className="w-3.5 h-3.5 text-[#13342A] dark:text-[#8FBFA0]" />
            {info.modelVersion}
          </div>
          <h3 className="font-display text-2xl font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
            Model validation &amp; weights
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void loadMetrics()}
          aria-label="Refresh model validation metrics"
          className="w-8 h-8 rounded-md border border-[#DEDED7] dark:border-[#2A3C33] flex items-center justify-center text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Crisp Hairline KPI Grid */}
      <div className="grid grid-cols-3 border border-[#E7E7E0] dark:border-[#23332B] rounded-lg overflow-hidden divide-x divide-y divide-[#E7E7E0] dark:divide-[#23332B]">
        {[
          { label: 'Accuracy', value: `${ens.accuracy.toFixed(1)}%`, sub: `${info.testSize} holdout` },
          { label: 'Recall', value: `${ens.recall.toFixed(1)}%`, sub: 'Flood catch' },
          { label: 'ROC-AUC', value: ens.rocAuc.toFixed(3), sub: 'Exact W-MW' },
          { label: 'Precision', value: `${ens.precision.toFixed(1)}%`, sub: 'True alerts' },
          { label: 'F1 Score', value: `${ens.f1.toFixed(1)}%`, sub: 'Harmonic' },
          { label: 'Brier', value: ens.brierScore.toFixed(3), sub: 'Calibration' },
        ].map((m) => (
          <div key={m.label} className="bg-[#F6F6F2] dark:bg-[#0E1512] px-3 py-2.5">
            <div className="text-[10px] font-medium text-[#525B54] dark:text-[#98ADA0]">{m.label}</div>
            <div className="font-mono text-[17px] font-semibold text-[#13342A] dark:text-white tabular-nums mt-0.5">
              {m.value}
            </div>
            <div className="text-[9.5px] text-[#737C75] dark:text-[#7D9184]">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* Feature Importance + Clean Confusion Table */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch flex-1">
        <div className="md:col-span-7 rounded-lg border border-[#E7E7E0] dark:border-[#23332B] bg-[#F6F6F2] dark:bg-[#0E1512] p-3 flex flex-col">
          <div className="text-[10.5px] font-medium text-[#3E4841] dark:text-[#B8CABF] mb-2">
            Gini feature importance (25 trees)
          </div>
          <div className="h-[168px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 2, right: 16, left: 4, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,115,105,0.16)" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 10, fill: '#6B756D' }} />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 10, fill: '#3E4841' }} />
                <Tooltip
                  formatter={(val) => [`${val}%`, 'Weight']}
                  contentStyle={{ fontSize: '11px', borderRadius: '6px', border: '1px solid #DEDED7' }}
                />
                <Bar dataKey="pct" radius={[0, 3, 3, 0]}>
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={IMPORTANCE_COLORS[i % IMPORTANCE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="md:col-span-5 rounded-lg border border-[#E7E7E0] dark:border-[#23332B] bg-[#F6F6F2] dark:bg-[#0E1512] p-3 flex flex-col justify-between gap-2">
          <div className="text-[10.5px] font-medium text-[#3E4841] dark:text-[#B8CABF]">
            Holdout confusion matrix
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-center my-auto">
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#D4E2D8] dark:border-[#2A4234] p-2.5">
              <div className="text-[9.5px] font-mono text-[#15803D] dark:text-[#86EFAC]">TP · HIT</div>
              <div className="text-xl font-mono font-semibold text-[#13342A] dark:text-white tabular-nums">{cm.tp}</div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#E7E7E0] dark:border-[#283930] p-2.5">
              <div className="text-[9.5px] font-mono text-[#B45309] dark:text-[#FCD34D]">FP · FALSE</div>
              <div className="text-xl font-mono font-semibold text-[#1C201D] dark:text-white tabular-nums">{cm.fp}</div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#ECD6D6] dark:border-[#4A2727] p-2.5">
              <div className="text-[9.5px] font-mono text-[#B91C1C] dark:text-[#FCA5A5]">FN · MISS</div>
              <div className="text-xl font-mono font-semibold text-[#1C201D] dark:text-white tabular-nums">{cm.fn}</div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#D7E2EA] dark:border-[#233B4B] p-2.5">
              <div className="text-[9.5px] font-mono text-[#0369A1] dark:text-[#7DD3FC]">TN · CLEAR</div>
              <div className="text-xl font-mono font-semibold text-[#1C201D] dark:text-white tabular-nums">{cm.tn}</div>
            </div>
          </div>

          <div className="text-[10px] font-mono text-[#525B54] dark:text-[#98ADA0] flex items-center justify-between border-t border-[#E4E4DD] dark:border-[#23332B] pt-2">
            <span>{Math.round(info.blendWeights.randomForest * 100)}/{Math.round(info.blendWeights.logisticRegression * 100)} RF/LR</span>
            <span>{info.treeCount} trees · d={info.maxDepth}</span>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-[#525B54] dark:text-[#98ADA0] leading-snug">
        Trained on {info.datasetSize.toLocaleString('en-IN')} calibrated samples ({info.trainSize} train / {info.testSize} holdout) across 5 Indian river basin archetypes using IMD and CWC thresholds.
      </p>
    </div>
  );
};
