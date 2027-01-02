import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import {
  Download,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  AlertTriangle,
  Database,
  Clock,
  Info,
  FileSpreadsheet,
  RefreshCw,
  Printer,
  Cpu,
} from 'lucide-react';
import { HISTORICAL_ANALYTICS, PHOTO_ASSETS } from '../data/neernetraData';
import { IMPACT_COMPARISON_DATA } from '../data/pdfContent';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, resolveApiUrl, type MLModelInfo } from '../data/apiClient';
import { SafeImage } from '../components/ui/Shared';
import {
  ANALYTICS_MODULE_LINKS,
  DATASET_TAG_DEFINITIONS,
  DATASET_TAG_STYLES,
  buildCsvDocument,
  formatAnalyticsTimestamp,
  triggerCsvDownload,
  type AnalyticsRange,
  type CSVExportKind,
  type DataClassificationFilter,
  type MetricCategoryFilter,
} from '../data/analyticsData';

const RISK_BAR_COLORS: Record<string, string> = {
  'High Risk': '#A62828',
  'Moderate Risk': '#7D5312',
  'Low Risk': '#175132',
  'Unavailable / Unclassified': '#52606D',
};

export const AnalyticsReportsPage: React.FC = () => {
  const {
    basins,
    alerts,
    sosRequests,
    communityReports,
    setActiveModule,
    backendStatus,
    sseConnected,
    dbInfo,
    mlModelVersion,
  } = usePlatform();

  // Filter toolbar state
  const [range, setRange] = useState<AnalyticsRange>('6m');
  const [basinFilter, setBasinFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [metricCategory, setMetricCategory] = useState<MetricCategoryFilter>('all');
  const [dataClassFilter, setDataClassFilter] = useState<DataClassificationFilter>('all');

  // UI state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [modelInfo, setModelInfo] = useState<MLModelInfo | null>(null);
  const [predictionLogsCount, setPredictionLogsCount] = useState<number>(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const generatedTimestamp = useMemo(() => formatAnalyticsTimestamp(), []);

  const fetchBackendAnalytics = async (showNotice = false) => {
    setSyncing(true);
    const [mlRes, histRes] = await Promise.all([
      apiRequest<MLModelInfo>('/api/v1/ml/model-info', { timeoutMs: 6000 }),
      apiRequest<{ count?: number; total?: number; predictions?: unknown[] }>(
        '/api/v1/predictions/history?limit=10',
        { timeoutMs: 6000 }
      ),
    ]);
    if (mlRes.ok && mlRes.data) {
      setModelInfo(mlRes.data);
    }
    if (histRes.ok && histRes.data) {
      setPredictionLogsCount(
        histRes.data.total ?? histRes.data.count ?? (histRes.data.predictions?.length || 0)
      );
    }
    if (mlRes.ok || histRes.ok) {
      const ts = formatAnalyticsTimestamp();
      setLastSyncText(`${ts} (${mlRes.latencyMs}ms)`);
      if (showNotice) {
        setExportFeedback(`Synced live SQLite analytics & ${mlRes.data?.modelVersion || mlModelVersion} holdout metrics (${mlRes.latencyMs}ms).`);
      }
    } else if (showNotice) {
      setExportFeedback('Backend unreachable — displaying local prototype analytics cache.');
    }
    setSyncing(false);
  };

  useEffect(() => {
    if (backendStatus !== 'online') return;
    void fetchBackendAnalytics(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendStatus]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Unique states from the 12 configured basins
  const availableStates = useMemo(
    () => Array.from(new Set(basins.map((b) => b.state))).sort(),
    [basins]
  );

  // Filtered basins
  const filteredBasins = useMemo(() => {
    if (dataClassFilter === 'HISTORICAL DATA') return [];
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') return [];
    return basins.filter((b) => {
      if (basinFilter !== 'all' && b.id !== basinFilter) return false;
      if (stateFilter !== 'all' && b.state !== stateFilter) return false;
      return true;
    });
  }, [basins, basinFilter, stateFilter, dataClassFilter, backendStatus]);

  const filteredBasinIds = useMemo(
    () => new Set(filteredBasins.map((b) => b.id)),
    [filteredBasins]
  );

  // Scoped session records
  const scopedAlerts = useMemo(() => {
    if (dataClassFilter === 'HISTORICAL DATA') return [];
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') return [];
    return alerts.filter((a) => filteredBasinIds.has(a.basinId));
  }, [alerts, filteredBasinIds, dataClassFilter, backendStatus]);

  const scopedSos = useMemo(() => {
    if (dataClassFilter === 'HISTORICAL DATA') return [];
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') return [];
    return sosRequests.filter((s) => filteredBasinIds.has(s.basinId));
  }, [sosRequests, filteredBasinIds, dataClassFilter, backendStatus]);

  const scopedReports = useMemo(() => {
    if (dataClassFilter === 'HISTORICAL DATA') return [];
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') return [];
    return communityReports.filter((r) => filteredBasinIds.has(r.basinId));
  }, [communityReports, filteredBasinIds, dataClassFilter, backendStatus]);

  // Seasonal monthly rows (national demo aggregate — NOT broken down per basin)
  const isUnfilteredGeography = basinFilter === 'all' && stateFilter === 'all';
  const showSeasonalSeries = dataClassFilter !== 'LIVE DATA' && isUnfilteredGeography;

  const monthlyData = useMemo(() => {
    if (!showSeasonalSeries) return [];
    const slice = range === 'peak' ? HISTORICAL_ANALYTICS.slice(1, 5) : HISTORICAL_ANALYTICS;
    return slice.map((row) => ({
      ...row,
      unresolvedGap: Math.max(0, row.sosReceived - row.rescuesCompleted),
    }));
  }, [range, showSeasonalSeries]);

  const periodLabel = range === 'peak' ? 'Peak Monsoon (Jun–Sep)' : 'May–October (6 Months)';
  const periodSlug = range === 'peak' ? 'jun_sep' : 'may_oct';

  // KPI calculations (strictly honest — never fabricate per-basin historical totals or misleading ratios)
  const kpis = useMemo(() => {
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') {
      return {
        rainfall: null as number | null,
        rainfallUnit: 'mm',
        rainfallSub: 'Backend offline — start server for SQLite live records',
        alertsTotal: null as number | null,
        alertsSub: 'Backend offline',
        sosTotal: null as number | null,
        sosSub: 'Backend offline',
        rescuesTotal: null as number | null,
        rescuesSub: 'Backend offline',
      };
    }

    if (showSeasonalSeries) {
      const rainfall = monthlyData.reduce((acc, r) => acc + r.rainfallMm, 0);
      const seasonalAlerts = monthlyData.reduce((acc, r) => acc + r.alertsIssued, 0);
      const seasonalSos = monthlyData.reduce((acc, r) => acc + r.sosReceived, 0);
      const rescues = monthlyData.reduce((acc, r) => acc + r.rescuesCompleted, 0);
      return {
        rainfall,
        rainfallUnit: 'mm',
        rainfallSub: 'Demo basin aggregate',
        alertsTotal: seasonalAlerts + scopedAlerts.length,
        alertsSub: `${seasonalAlerts} seasonal + ${scopedAlerts.length} active demo records`,
        sosTotal: seasonalSos + scopedSos.length,
        sosSub: `${seasonalSos} seasonal + ${scopedSos.length} session queue`,
        rescuesTotal: rescues,
        rescuesSub: 'Recorded in demonstration dataset',
      };
    }

    // Basin or State filtered: show ONLY actual scoped records — never fabricate monthly breakdowns
    const snapshotRain =
      filteredBasins.length > 0
        ? filteredBasins.reduce((acc, b) => acc + b.rainfallMm24h, 0)
        : null;

    return {
      rainfall: snapshotRain,
      rainfallUnit: 'mm (24h snapshot)',
      rainfallSub: 'Filtered basin demo snapshot (monthly history unavailable per basin)',
      alertsTotal: scopedAlerts.length,
      alertsSub: 'Active demo alert records matching filter',
      sosTotal: scopedSos.length,
      sosSub: 'Session queue requests matching filter',
      rescuesTotal: scopedSos.filter((s) => s.status === 'Rescued').length,
      rescuesSub: 'Rescued status in filtered session queue',
    };
  }, [dataClassFilter, showSeasonalSeries, monthlyData, scopedAlerts, scopedSos, filteredBasins]);

  // Response Completion Ratio — STRICT honesty rule
  const completionRatioDisplay = useMemo(() => {
    if (dataClassFilter === 'LIVE DATA' && backendStatus !== 'online') {
      return { value: 'Not available', note: 'Live backend records offline.' };
    }
    if (showSeasonalSeries) {
      return {
        value: 'Not available',
        note: 'Aggregate monthly totals are not linked by request ID. Avoids misleading ratio.',
      };
    }
    if (scopedSos.length === 0) {
      return { value: 'Not available', note: 'No compatible SOS records in current filter.' };
    }
    const rescuedCount = scopedSos.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length;
    const pct = Math.round((rescuedCount / scopedSos.length) * 100);
    return {
      value: `${pct}%`,
      note: `${rescuedCount} of ${scopedSos.length} linked session demo requests marked Rescued/Closed.`,
    };
  }, [dataClassFilter, showSeasonalSeries, scopedSos]);

  // Basin Risk Distribution
  const riskDistribution = useMemo(() => {
    const high = filteredBasins.filter((b) => b.riskLevel === 'High').length;
    const moderate = filteredBasins.filter((b) => b.riskLevel === 'Moderate').length;
    const low = filteredBasins.filter((b) => b.riskLevel === 'Low').length;
    const unclassified = filteredBasins.filter(
      (b) => b.riskLevel !== 'High' && b.riskLevel !== 'Moderate' && b.riskLevel !== 'Low'
    ).length;
    return [
      { name: 'High Risk', value: high },
      { name: 'Moderate Risk', value: moderate },
      { name: 'Low Risk', value: low },
      { name: 'Unavailable / Unclassified', value: unclassified },
    ];
  }, [filteredBasins]);

  // Session SOS status breakdown (explicit distinction!)
  const sosStatusBreakdown = useMemo(() => {
    const statuses = [
      'New Request',
      'Pending',
      'Assigned',
      'Rescue in Progress',
      'Rescued',
      'Closed',
    ] as const;
    return statuses.map((st) => ({
      status: st,
      count: scopedSos.filter((s) => s.status === st).length,
    }));
  }, [scopedSos]);

  // Alert Severity Breakdown (strictly from scopedAlerts)
  const alertSeverityBreakdown = useMemo(() => {
    const mapping = [
      { label: 'Critical (Emergency)', cat: 'Emergency' },
      { label: 'High', cat: 'High Risk' },
      { label: 'Moderate', cat: 'Moderate Warning' },
      { label: 'Informational', cat: 'Information' },
    ];
    const total = scopedAlerts.length;
    return mapping.map((m) => {
      const count = scopedAlerts.filter((a) => a.category === m.cat).length;
      return {
        label: m.label,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : null,
      };
    });
  }, [scopedAlerts]);

  // Monthly Incident Overview (from communityReports + sosRequests)
  const incidentOverview = useMemo(() => {
    const verified =
      scopedReports.filter((r) => r.verification === 'Verified Authority' || r.verification === 'Community Verified').length;
    const pending =
      scopedReports.filter((r) => r.verification === 'Pending Review').length +
      scopedSos.filter((s) => s.status === 'New Request' || s.status === 'Pending').length;
    const closed = scopedSos.filter((s) => s.status === 'Closed' || s.status === 'Rescued').length;
    return {
      totalReports: scopedReports.length + scopedSos.length,
      verified,
      pending,
      closed,
    };
  }, [scopedReports, scopedSos]);

  // Data Quality & Source Coverage
  const dataQuality = useMemo(() => {
    const dbBackedCount =
      backendStatus === 'online'
        ? (dbInfo?.tables.sosRequests ?? scopedSos.length) +
          (dbInfo?.tables.alerts ?? scopedAlerts.length) +
          (dbInfo?.tables.communityReports ?? scopedReports.length) +
          (predictionLogsCount || dbInfo?.tables.predictions || 0)
        : 0;
    const demoRecordsCount =
      filteredBasins.length +
      scopedAlerts.length +
      scopedSos.length +
      scopedReports.length +
      monthlyData.length;
    const missingTimestamps = [
      ...scopedAlerts.filter((a) => !a.issuedAt),
      ...scopedSos.filter((s) => !s.submittedAt),
      ...scopedReports.filter((r) => !r.timestamp),
    ].length;
    return {
      verifiedLiveRecords: dbBackedCount,
      demoRecordsCount,
      missingTimestamps,
      unavailableFeeds: ['Official CWC Live River Gauge Feed', 'IMD Statutory Rainfall Archive'],
      lastSync: backendStatus === 'online' ? lastSyncText || 'SQLite WAL Active' : 'Offline (browser cache)',
    };
  }, [filteredBasins, scopedAlerts, scopedSos, scopedReports, monthlyData, backendStatus, dbInfo, predictionLogsCount, lastSyncText]);

  const totalExposedCitizens = useMemo(
    () => basins.reduce((sum, b) => sum + (b.populationExposed || 0), 0),
    [basins]
  );

  const handleResetFilters = () => {
    setRange('6m');
    setBasinFilter('all');
    setStateFilter('all');
    setMetricCategory('all');
    setDataClassFilter('all');
    setExportFeedback(null);
  };

  const hasActiveFilters =
    range !== '6m' ||
    basinFilter !== 'all' ||
    stateFilter !== 'all' ||
    metricCategory !== 'all' ||
    dataClassFilter !== 'all';

  // CSV Export (RFC-4180 escaped, ZERO personal phone numbers or citizen PII)
  const handleExportCsv = (kind: CSVExportKind) => {
    setExportOpen(false);
    const metaCols = [periodLabel, dataClassFilter === 'all' ? 'DEMO DATA' : dataClassFilter, generatedTimestamp];

    if (kind === 'summary') {
      const headers = ['Metric', 'Value', 'Unit', 'Reporting_Period', 'Source_Classification', 'Export_Timestamp', 'Notes'];
      const rows = [
        ['Total Seasonal Rainfall', kpis.rainfall ?? 'Not available', kpis.rainfallUnit, ...metaCols, kpis.rainfallSub],
        ['Total Alerts Logged', kpis.alertsTotal ?? 'Not available', 'count', ...metaCols, kpis.alertsSub],
        ['SOS Requests', kpis.sosTotal ?? 'Not available', 'count', ...metaCols, kpis.sosSub],
        ['Rescues Completed', kpis.rescuesTotal ?? 'Not available', 'count', ...metaCols, kpis.rescuesSub],
        ['Response Completion Ratio', completionRatioDisplay.value, 'percent', ...metaCols, completionRatioDisplay.note],
      ];
      triggerCsvDownload(`neernetra_analytics_summary_demo_${periodSlug}.csv`, buildCsvDocument(headers, rows));
      setExportFeedback('Exported seasonal summary CSV (demonstration dataset).');
      return;
    }

    if (kind === 'monthly') {
      if (monthlyData.length === 0) {
        setExportFeedback('No monthly rows match the active filters. Reset Basin/State or Live filter to export monthly demo data.');
        return;
      }
      const headers = [
        'Month',
        'Rainfall_mm',
        'Alerts_Issued_count',
        'SOS_Received_count',
        'Rescues_Completed_count',
        'Unresolved_Aggregate_Gap_count',
        'Reporting_Period',
        'Source_Classification',
        'Export_Timestamp',
      ];
      const rows = monthlyData.map((r) => [
        r.month,
        r.rainfallMm,
        r.alertsIssued,
        r.sosReceived,
        r.rescuesCompleted,
        r.unresolvedGap,
        ...metaCols,
      ]);
      triggerCsvDownload(`neernetra_analytics_demo_${periodSlug}.csv`, buildCsvDocument(headers, rows));
      setExportFeedback(`Exported ${monthlyData.length} monthly demonstration rows.`);
      return;
    }

    if (kind === 'basins') {
      if (filteredBasins.length === 0) {
        setExportFeedback('No basin records match the active filters.');
        return;
      }
      const headers = [
        'Basin_ID',
        'Basin_Name',
        'State_Coverage',
        'District_Coverage',
        'Risk_Category',
        'Rainfall_24h_Snapshot_mm',
        'Data_Classification',
        'Source_Timestamp',
        'Verification_Status',
        'Export_Timestamp',
      ];
      const rows = filteredBasins.map((b) => [
        b.id,
        b.name,
        b.state,
        b.district,
        b.riskLevel,
        b.rainfallMm24h,
        'DEMO DATA',
        b.lastUpdated,
        'Prototype Listing',
        generatedTimestamp,
      ]);
      triggerCsvDownload(`neernetra_basin_risk_demo_${periodSlug}.csv`, buildCsvDocument(headers, rows));
      setExportFeedback(`Exported ${filteredBasins.length} basin risk rows.`);
      return;
    }

    if (kind === 'sos') {
      if (scopedSos.length === 0) {
        setExportFeedback('No session SOS records match the active filters.');
        return;
      }
      // Strictly exclude phone numbers, emergency contacts, and citizen names (PII safe!)
      const headers = [
        'Request_ID',
        'Basin_ID',
        'Location_Label',
        'Category',
        'Priority',
        'Workflow_Status',
        'Channel',
        'Victim_Count',
        'Submitted_At',
        'Source_Classification',
        'Export_Timestamp',
      ];
      const rows = scopedSos.map((s) => [
        s.id,
        s.basinId,
        s.locationLabel,
        s.category,
        s.priority,
        s.status,
        s.channel,
        s.victimCount,
        s.submittedAt,
        'DEMO DATA',
        generatedTimestamp,
      ]);
      triggerCsvDownload(`neernetra_sos_anonymized_demo_${periodSlug}.csv`, buildCsvDocument(headers, rows));
      setExportFeedback(`Exported ${scopedSos.length} anonymized SOS demo records (personal contact info excluded).`);
      return;
    }

    // Filtered combined report
    if (monthlyData.length === 0 && filteredBasins.length === 0) {
      setExportFeedback('No records match the current filter combination. Nothing exported.');
      return;
    }
    const headers = ['Section', 'Label', 'Metric', 'Value', 'Unit', 'Reporting_Period', 'Source_Classification', 'Export_Timestamp'];
    const rows: (string | number | null)[][] = [];
    monthlyData.forEach((m) => {
      rows.push(['Monthly', m.month, 'Rainfall', m.rainfallMm, 'mm', ...metaCols]);
      rows.push(['Monthly', m.month, 'Alerts Issued', m.alertsIssued, 'count', ...metaCols]);
      rows.push(['Monthly', m.month, 'SOS Received', m.sosReceived, 'count', ...metaCols]);
      rows.push(['Monthly', m.month, 'Rescues Completed', m.rescuesCompleted, 'count', ...metaCols]);
    });
    filteredBasins.forEach((b) => {
      rows.push(['Basin Snapshot', b.name, 'Risk Category', b.riskLevel, 'category', ...metaCols]);
    });
    triggerCsvDownload(`neernetra_analytics_demo_${periodSlug}.csv`, buildCsvDocument(headers, rows));
    setExportFeedback(`Exported filtered demonstration report (${rows.length} rows).`);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* 1. PAGE HEADER */}
      <section className="space-y-4 pb-6 border-b border-[#E2E2DC] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#525B54] dark:text-[#A8B9A0]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="hover:text-[#13342A] dark:hover:text-[#EEF2EE] cursor-pointer"
              >
                Home
              </button>
              <span className="text-[#B8B4A7] dark:text-[#3A4D43]">/</span>
              <span className="text-[#13342A] dark:text-[#EEF2EE]">Analytics &amp; Reports</span>
              <span className="mx-1 text-[#B8B4A7] dark:text-[#3A4D43]" aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                  backendStatus === 'online'
                    ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                    : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                }`}
              >
                {backendStatus === 'online'
                  ? `SQLite WAL + ${sseConnected ? 'SSE Live' : 'REST Ready'}`
                  : 'Local Cache Mode'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
              Analytics &amp; Reports
            </h1>
            <p className="text-sm sm:text-base text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              Seasonal rainfall patterns, basin risk distribution, SQLite operational counts,
              trained ML holdout validation metrics, and privacy-safe CSV exports.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-medium text-[#7D5312] dark:text-[#FCD34D]">
                Seasonal series: Demonstration Aggregate · DB counts: {backendStatus === 'online' ? 'Live SQLite' : 'Browser State'}
              </span>
              <span aria-hidden="true" className="text-[#B8B4A7]">·</span>
              <span className="text-[#525B54] dark:text-[#A8B9A0]">{periodLabel}</span>
              <span aria-hidden="true" className="text-[#B8B4A7]">·</span>
              <span className="font-mono tabular-nums text-[#525B54] dark:text-[#96A69A]">
                Updated {lastSyncText || generatedTimestamp}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void fetchBackendAnalytics(true)}
              className="px-3.5 py-2.5 text-sm font-medium rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              Sync DB &amp; ML
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2.5 text-sm font-medium rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="px-4 py-2.5 text-sm font-medium rounded-md bg-[#13342A] text-[#F6F6F2] hover:bg-[#1D4B3D] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export CSV
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {exportOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 z-30 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg shadow-lg p-1.5 text-xs">
                  {[
                    { kind: 'filtered' as const, label: 'Export Filtered Report' },
                    { kind: 'summary' as const, label: 'Seasonal KPI Summary' },
                    { kind: 'monthly' as const, label: 'Monthly Rainfall & Alerts' },
                    { kind: 'basins' as const, label: `Basin Risk Distribution (${basins.length})` },
                    { kind: 'sos' as const, label: 'SOS Records (Anonymized)' },
                  ].map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => handleExportCsv(opt.kind)}
                      className="w-full px-3 py-2 rounded-md text-left text-[#242824] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] flex items-center gap-2 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#13342A] dark:text-[#A8B9A0] shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                  {backendStatus === 'online' && (
                    <a
                      href={resolveApiUrl('/api/v1/audit/export?format=csv')}
                      download="neernetra-audit-log.csv"
                      onClick={() => setExportOpen(false)}
                      className="w-full px-3 py-2 mt-1 border-t border-[#E2E2DC] dark:border-[#24362D] rounded-md text-left text-[#13342A] dark:text-[#86EFAC] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] flex items-center gap-2 font-medium"
                    >
                      <Database className="w-3.5 h-3.5 shrink-0" />
                      <span>Server Audit Trail CSV</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {exportFeedback && (
          <div className="px-4 py-2.5 rounded-lg bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] text-xs text-[#242824] dark:text-[#C5D1C7] flex items-center justify-between gap-3">
            <span>{exportFeedback}</span>
            <button
              type="button"
              onClick={() => setExportFeedback(null)}
              className="text-[#525B54] hover:text-[#183D32] dark:hover:text-[#EEF2EE] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* 2. REPORTING FILTERS TOOLBAR */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="ar-period" className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
              Reporting Period
            </label>
            <select
              id="ar-period"
              value={range}
              onChange={(e) => setRange(e.target.value as AnalyticsRange)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]"
            >
              <option value="6m">May–October (Full Season)</option>
              <option value="peak">Peak Monsoon (Jun–Sep)</option>
            </select>
          </div>

          <div>
            <label htmlFor="ar-basin" className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
              Basin
            </label>
            <select
              id="ar-basin"
              value={basinFilter}
              onChange={(e) => setBasinFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]"
            >
              <option value="all">All Basins (12)</option>
              {basins.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ar-state" className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
              State / Region
            </label>
            <select
              id="ar-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]"
            >
              <option value="all">All States</option>
              {availableStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ar-category" className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
              Metric Focus
            </label>
            <select
              id="ar-category"
              value={metricCategory}
              onChange={(e) => setMetricCategory(e.target.value as MetricCategoryFilter)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]"
            >
              <option value="all">All Metrics</option>
              <option value="rainfall">Rainfall</option>
              <option value="alerts">Alerts</option>
              <option value="sos">SOS Requests</option>
              <option value="rescues">Rescues</option>
            </select>
          </div>

          <div>
            <label htmlFor="ar-class" className="block text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
              Data Classification
            </label>
            <select
              id="ar-class"
              value={dataClassFilter}
              onChange={(e) => setDataClassFilter(e.target.value as DataClassificationFilter)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]"
            >
              <option value="all">All Available</option>
              <option value="DEMO DATA">Demo Data</option>
              <option value="HISTORICAL DATA">Historical Data</option>
              <option value="LIVE DATA">Live SQLite Data</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] text-xs text-[#525B54] dark:text-[#A8B9A0]">
          <span>
            Source: <strong className="text-[#242824] dark:text-[#EEF2EE]">NeerNetra Prototype Dataset</strong>
            {!isUnfilteredGeography && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-[#92400E] dark:text-[#FCD34D]">
                  Monthly seasonal totals are not broken down per basin; showing basin-level snapshot &amp; scoped queue records.
                </span>
              </>
            )}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 font-medium text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* 3. FIVE KEY PERFORMANCE INDICATORS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            title: 'Total Seasonal Rainfall',
            value: kpis.rainfall !== null ? kpis.rainfall.toLocaleString() : 'Not available',
            unit: kpis.rainfall !== null ? kpis.rainfallUnit : '',
            tag: dataClassFilter === 'LIVE DATA' ? ('UNAVAILABLE' as const) : ('DEMO DATA' as const),
            sub: kpis.rainfallSub,
          },
          {
            title: 'Total Alerts Logged',
            value: kpis.alertsTotal !== null ? kpis.alertsTotal.toLocaleString() : 'Not available',
            unit: '',
            tag: dataClassFilter === 'LIVE DATA' ? ('UNAVAILABLE' as const) : ('DEMO DATA' as const),
            sub: kpis.alertsSub,
          },
          {
            title: 'SOS Requests',
            value: kpis.sosTotal !== null ? kpis.sosTotal.toLocaleString() : 'Not available',
            unit: '',
            tag: dataClassFilter === 'LIVE DATA' ? ('UNAVAILABLE' as const) : ('DEMO DATA' as const),
            sub: kpis.sosSub,
          },
          {
            title: 'Rescues Completed',
            value: kpis.rescuesTotal !== null ? kpis.rescuesTotal.toLocaleString() : 'Not available',
            unit: '',
            tag: dataClassFilter === 'LIVE DATA' ? ('UNAVAILABLE' as const) : ('DEMO DATA' as const),
            sub: kpis.rescuesSub,
          },
          {
            title: 'Response Completion Ratio',
            value: completionRatioDisplay.value,
            unit: '',
            tag: completionRatioDisplay.value === 'Not available' ? ('UNAVAILABLE' as const) : ('DEMO DATA' as const),
            sub: completionRatioDisplay.note,
          },
        ].map((card) => (
          <article
            key={card.title}
            className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0]">
                {card.title}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums leading-tight">
                {card.value}
                {card.unit && (
                  <span className="text-xs font-sans font-normal text-[#525B54] dark:text-[#A8B9A0] ml-1.5">
                    {card.unit}
                  </span>
                )}
              </div>
            </div>
            <div className="space-y-1 pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className={`text-[10.5px] font-semibold ${DATASET_TAG_STYLES[card.tag]}`}>
                {card.tag}
              </div>
              <p className="text-[11px] text-[#525B54] dark:text-[#96A69A] leading-relaxed">
                {card.sub}
              </p>
            </div>
          </article>
        ))}
      </section>

      {/* 4. DUAL-AXIS MONTHLY RAINFALL & ALERTS + GEOGRAPHIC BASIN RISK DISTRIBUTION */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Monthly Rainfall & Alert Activity (Dual-Axis) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Monthly Rainfall &amp; Alert Activity
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
                Demonstration aggregate across monitored basins. Rainfall and alert records are
                illustrative and do not represent verified historical observations.
              </p>
            </div>
            <span className="text-[10.5px] font-semibold text-[#525B54] dark:text-[#A8B9A0] shrink-0">
              DEMO DATA
            </span>
          </div>

          {monthlyData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center p-6 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
              {dataClassFilter === 'LIVE DATA'
                ? 'Live rainfall and alert analytics feeds are currently unavailable.'
                : 'Per-basin monthly historical series is not available in the prototype dataset. Reset Basin and State filters to view the national seasonal aggregate.'}
            </div>
          ) : (
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyData} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.55} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#525B54' }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: '#525B54' }}
                    label={{ value: 'Rainfall (mm)', angle: -90, position: 'insideLeft', offset: 16, fontSize: 10, fill: '#525B54' }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#B45309' }}
                    label={{ value: 'Alerts', angle: 90, position: 'insideRight', offset: 10, fontSize: 10, fill: '#B45309' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAFAF7',
                      borderColor: '#E7E8E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#242824',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(metricCategory === 'all' || metricCategory === 'rainfall') && (
                    <Bar
                      yAxisId="left"
                      dataKey="rainfallMm"
                      name="Rainfall (mm)"
                      fill="#183D32"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {(metricCategory === 'all' || metricCategory === 'alerts') && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="alertsIssued"
                      name="Alerts Issued"
                      stroke="#B45309"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Geographic Basin Risk Distribution */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Geographic Basin Risk Distribution
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
                Prototype status across {filteredBasins.length} matching basin{filteredBasins.length === 1 ? '' : 's'}.
                Unclassified basins are never treated as low risk.
              </p>
            </div>
            <span className="text-[10.5px] font-semibold text-[#525B54] dark:text-[#A8B9A0] shrink-0">
              DEMO DATA
            </span>
          </div>

          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={riskDistribution}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.5} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#525B54' }} />
                <YAxis type="category" dataKey="name" width={128} tick={{ fontSize: 11, fill: '#525B54' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: '#E7E8E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#242824',
                  }}
                />
                <Bar dataKey="value" name="Basins" radius={[0, 4, 4, 0]}>
                  {riskDistribution.map((entry) => (
                    <Cell key={entry.name} fill={RISK_BAR_COLORS[entry.name] || '#64748B'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-auto text-[11px] text-[#525B54] dark:text-[#96A69A] leading-relaxed border-t border-[#E7E8E1] dark:border-[#24362D] pt-3">
            In production, classification requires verified CWC danger/warning gauge thresholds,
            official IMD rainfall warnings, and district authority confirmation.
          </p>
        </div>
      </section>

      {/* Basin Breakdown Table */}
      {filteredBasins.length > 0 && (
        <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-[#F0EDE5]/70 dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
              <tr>
                <th className="px-4 py-3 font-medium">Basin</th>
                <th className="px-4 py-3 font-medium">State / Coverage</th>
                <th className="px-4 py-3 font-medium">Risk Category</th>
                <th className="px-4 py-3 font-medium">Data Classification</th>
                <th className="px-4 py-3 font-medium">Source Timestamp</th>
                <th className="px-4 py-3 font-medium text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
              {filteredBasins.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium text-[#183D32] dark:text-[#EEF2EE]">
                    {b.name}
                  </td>
                  <td className="px-4 py-3 text-[#525B54] dark:text-[#C5D1C7]">
                    {b.state} · {b.district}
                  </td>
                  <td
                    className={`px-4 py-3 font-semibold ${
                      b.riskLevel === 'High'
                        ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                        : b.riskLevel === 'Moderate'
                        ? 'text-[#B45309] dark:text-[#FCD34D]'
                        : 'text-[#166534] dark:text-[#86EFAC]'
                    }`}
                  >
                    {b.riskLevel} Risk
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#525B54] dark:text-[#C5D1C7]">
                    DEMO DATA
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#525B54] dark:text-[#96A69A]">
                    {b.lastUpdated}
                  </td>
                  <td className="px-4 py-3 text-right text-[#64748B] dark:text-[#94A3B8]">
                    Prototype Listing
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* 5. EMERGENCY REQUESTS & RESPONSE RECORDS */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Emergency Requests &amp; Response Records
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] max-w-3xl">
              This comparison illustrates how emergency request and response records may be
              analyzed. It does not represent verified operational response performance or assume
              1-to-1 request linkage across monthly aggregates.
            </p>
          </div>
          <span className="text-[10.5px] font-semibold text-[#525B54] dark:text-[#A8B9A0] shrink-0">
            DEMO DATA
          </span>
        </div>

        {monthlyData.length === 0 ? (
          <div className="p-6 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Monthly SOS vs. Rescue aggregate is available for All Basins in DEMO/Historical mode.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 8, right: 20, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.55} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#525B54' }} />
                <YAxis tick={{ fontSize: 11, fill: '#525B54' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: '#E7E8E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#242824',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {(metricCategory === 'all' || metricCategory === 'sos') && (
                  <Line type="monotone" dataKey="sosReceived" name="SOS Received (Demo)" stroke="#B91C1C" strokeWidth={2.2} dot={{ r: 3.5 }} />
                )}
                {(metricCategory === 'all' || metricCategory === 'rescues') && (
                  <Line type="monotone" dataKey="rescuesCompleted" name="Rescues Completed (Demo)" stroke="#166534" strokeWidth={2.2} dot={{ r: 3.5 }} />
                )}
                {metricCategory === 'all' && (
                  <Line type="monotone" dataKey="unresolvedGap" name="Unresolved / Pending Gap (Aggregate)" stroke="#B45309" strokeWidth={1.8} strokeDasharray="4 4" dot={{ r: 3 }} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Linked Session Workflow Statuses */}
        <div className="pt-4 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-2">
          <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Current Session Queue Breakdown (Linked Records, Demo)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            {sosStatusBreakdown.map((item) => (
              <div
                key={item.status}
                className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]"
              >
                <div className="text-[11px] text-[#525B54] dark:text-[#96A69A] truncate">
                  {item.status}
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. THREE ADDITIONAL ANALYTICAL SECTIONS */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* A. Alert Severity Breakdown */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Alert Severity Breakdown
            </h3>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              From {scopedAlerts.length} scoped demo alert record{scopedAlerts.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D] text-xs">
            {alertSeverityBreakdown.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#242824] dark:text-[#EEF2EE]">{row.label}</span>
                <span className="font-mono tabular-nums text-[#183D32] dark:text-[#A8B9A0] font-medium">
                  {row.count}
                  {row.pct !== null ? ` (${row.pct}%)` : ''}
                </span>
              </div>
            ))}
          </div>
        </article>

        {/* B. Monthly Incident Overview */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Session Incident Overview
            </h3>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Scoped community reports &amp; SOS queue records
            </p>
          </div>
          <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D] text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Total Reports &amp; Requests</span>
              <span className="font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">{incidentOverview.totalReports}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Verified Incidents (Demo)</span>
              <span className="font-mono tabular-nums font-semibold text-[#166534] dark:text-[#86EFAC]">{incidentOverview.verified}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Pending Reports / Queue</span>
              <span className="font-mono tabular-nums font-semibold text-[#B45309] dark:text-[#FCD34D]">{incidentOverview.pending}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Closed / Rescued Records</span>
              <span className="font-mono tabular-nums font-semibold text-[#525B54] dark:text-[#C5D1C7]">{incidentOverview.closed}</span>
            </div>
          </div>
        </article>

        {/* C. Data Quality & Source Coverage */}
        <article className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
              <Database className="w-4 h-4 shrink-0" />
              Data Quality &amp; Coverage
            </h3>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Transparency audit for current report scope
            </p>
          </div>
          <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D] text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">
                {backendStatus === 'online' ? 'SQLite Live Records' : 'Live Verified Records'}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  dataQuality.verifiedLiveRecords > 0
                    ? 'text-[#175132] dark:text-[#86EFAC]'
                    : 'text-[#A62828] dark:text-[#FCA5A5]'
                }`}
              >
                {dataQuality.verifiedLiveRecords}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Demonstration Records</span>
              <span className="font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">{dataQuality.demoRecordsCount}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Missing Timestamps</span>
              <span className="font-mono tabular-nums text-[#525B54] dark:text-[#C5D1C7]">{dataQuality.missingTimestamps}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#242824] dark:text-[#EEF2EE]">Last Sync</span>
              <span className="text-[#64748B] dark:text-[#94A3B8] text-right">{dataQuality.lastSync}</span>
            </div>
          </div>
          <div className="text-[11px] text-[#B91C1C] dark:text-[#FCA5A5] leading-relaxed">
            Unavailable external feeds: {dataQuality.unavailableFeeds.join(', ')}.
          </div>
        </article>
      </section>

      {/* 7. COLLAPSIBLE "ABOUT THIS DATASET" PANEL */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setAboutExpanded((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            <Info className="w-4 h-4 shrink-0" />
            About This Dataset &amp; Transparency Definitions
          </div>
          {aboutExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#525B54]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#525B54]" />
          )}
        </button>

        {aboutExpanded && (
          <div className="px-6 pb-6 pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-5 text-xs text-[#525B54] dark:text-[#C5D1C7]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 leading-relaxed">
              <div className="space-y-1.5">
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">Methodology &amp; Scope</div>
                <p>
                  Seasonal metrics represent an illustrative May–October demonstration aggregate
                  across the 12 configured Indian river basins. Individual session alerts, SOS
                  queue items, and community reports reflect local prototype state stored in your
                  browser.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">Known Limitations</div>
                <p>
                  Express + SQLite reporting endpoints sync live when the backend server runs;
                  IMD historical archives and official CWC gauge logs can be attached via the
                  active webhook endpoints. Missing or unlinked records render as &ldquo;Not
                  available&rdquo; instead of zero.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {DATASET_TAG_DEFINITIONS.map((def) => (
                <div
                  key={def.tag}
                  className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-1"
                >
                  <div className={`font-semibold ${DATASET_TAG_STYLES[def.tag]}`}>{def.tag}</div>
                  <p className="text-[11px] leading-relaxed">{def.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 8. CROSS-MODULE INTEGRATION */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
          Connected NeerNetra Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ANALYTICS_MODULE_LINKS.map((item) => (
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

      {/* Live Trained ML Model Holdout Validation Strip */}
      {modelInfo && (
        <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#13342A] dark:text-[#A8B9A0]" />
              <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
                Trained Model Validation ({modelInfo.modelVersion})
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC] text-[10.5px] font-mono">
              {modelInfo.treeCount}-Tree RF + L2 LogReg · {modelInfo.testSize} Holdout Rows
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            {[
              { label: 'Holdout Accuracy', val: `${modelInfo.metrics.ensemble.accuracy}%` },
              { label: 'Flood Recall', val: `${modelInfo.metrics.ensemble.recall}%` },
              { label: 'ROC-AUC', val: modelInfo.metrics.ensemble.rocAuc.toFixed(3) },
              { label: 'Precision', val: `${modelInfo.metrics.ensemble.precision}%` },
              { label: 'F1 Score', val: `${modelInfo.metrics.ensemble.f1}%` },
              { label: 'Logged Predictions', val: String(predictionLogsCount || modelInfo.recentInferenceCount || 0) },
            ].map((m) => (
              <div key={m.label} className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D]">
                <div className="text-[10.5px] text-[#525B54] dark:text-[#96A69A]">{m.label}</div>
                <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                  {m.val}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Overview Deck Impact Benchmarks */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
              Estimated Impact: Status Quo vs. NeerNetra
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Target impact benchmarks across {basins.length} monitored river basins (~{(totalExposedCitizens / 100000).toFixed(2)} lakh citizens in baseline exposure) and 19 REST APIs.
            </p>
          </div>
          <span className="text-[10.5px] font-semibold text-[#7D5312] dark:text-[#FCD34D] shrink-0">
            TARGET BENCHMARKS
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {IMPACT_COMPARISON_DATA.map((row) => (
            <div
              key={row.metric}
              className="rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D] p-4 space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE]">{row.metric}</div>
              <div className="space-y-1.5 text-[11px]">
                <div>
                  <div className="flex justify-between text-[#525B54] dark:text-[#A8B9A0] mb-0.5">
                    <span>Status Quo</span>
                    <span className="tabular-nums font-semibold">{row.statusQuoLabel}</span>
                  </div>
                  <div className="h-2 rounded-sm bg-[#E2E2DC] dark:bg-[#24362D] overflow-hidden">
                    <div className="h-full rounded-sm bg-[#94A3B8]" style={{ width: `${row.statusQuo}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[#13342A] dark:text-[#A8D1B5] mb-0.5">
                    <span>With NeerNetra</span>
                    <span className="tabular-nums font-bold">{row.neerNetraLabel}</span>
                  </div>
                  <div className="h-2 rounded-sm bg-[#E2E2DC] dark:bg-[#24362D] overflow-hidden">
                    <div className="h-full rounded-sm bg-[#175132]" style={{ width: `${row.withNeerNetra}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Field Monitoring Visual Context Strip */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
          Monitoring &amp; Reporting Sources
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              img: PHOTO_ASSETS.weatherRadarIndia,
              tag: 'Precipitation Radar',
              title: 'Live RainViewer Radar Frames',
              caption: 'Multi-frame monsoon precipitation layers paired against historical seasonal aggregates.',
            },
            {
              img: PHOTO_ASSETS.watershedTelemetry,
              tag: 'Watershed Hydrology',
              title: 'Catchment Runoff Modeling',
              caption: 'Combines 24h/72h Open-Meteo rainfall, GloFAS discharge, soil saturation, and SCS-CN curve numbers.',
            },
            {
              img: PHOTO_ASSETS.fieldGauge,
              tag: 'Ground Verification',
              title: 'Gauge & Audit Reporting',
              caption: 'Privacy-safe CSV exports strip citizen contact fields while preserving basin, stage, and status lineage.',
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-lg overflow-hidden border border-[#E2E2DC] dark:border-[#24362D] bg-white dark:bg-[#141E19] flex flex-col"
            >
              <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E2E2DC] dark:border-[#24362D]">
                <SafeImage
                  src={item.img}
                  alt={item.title}
                  className="w-full h-full object-cover"
                  fallbackTitle={item.title}
                />
              </div>
              <div className="p-4 space-y-1 flex-1">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  {item.tag}
                </div>
                <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#EEF2EE]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                  {item.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Footer note */}
      <div className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2211] border border-[#FDE68A] dark:border-[#5C491D] flex items-start gap-2.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          All figures shown on this page come from demonstration datasets and prototype session
          records. Never cite these values as official government rainfall observations, verified
          flood statistics, or live emergency-response KPIs.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
        <span className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          Report rendered {generatedTimestamp} · Personal citizen contact info excluded from CSV exports
        </span>
        <span className="font-display font-semibold text-[#183D32] dark:text-[#EEF2EE]">
          NeerNetra – Predict. Protect. Prepare.
        </span>
      </div>
    </div>
  );
};
