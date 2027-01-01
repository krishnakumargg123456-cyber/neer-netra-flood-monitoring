import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  BrainCircuit,
  Navigation,
  CloudRain,
  Waves,
  Droplets,
  Users,
  ArrowRight,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  fetchBatchBasinLiveWeather,
  formatISTClock,
  type BatchBasinWeather,
} from '../data/liveTelemetryService';
import type { RiskLevel } from '../types';

const RISK_STYLE: Record<
  RiskLevel,
  { badge: string; bar: string; dot: string }
> = {
  High: {
    badge: 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#3A1919] dark:text-[#FCA5A5]',
    bar: 'bg-gradient-to-r from-[#DC2626] to-[#EF4444]',
    dot: 'bg-[#DC2626]',
  },
  Moderate: {
    badge: 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#362912] dark:text-[#FCD34D]',
    bar: 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]',
    dot: 'bg-[#D97706]',
  },
  Low: {
    badge: 'bg-[#DCFCE7] text-[#166534] dark:bg-[#153523] dark:text-[#86EFAC]',
    bar: 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]',
    dot: 'bg-[#16A34A]',
  },
};

export const LiveBasinPulse: React.FC = () => {
  const { basins, openBasinOnMap, setSelectedBasinId, setActiveModule } = usePlatform();
  const [filter, setFilter] = useState<'All' | RiskLevel>('All');
  const [syncing, setSyncing] = useState(false);
  const [liveMap, setLiveMap] = useState<Record<string, BatchBasinWeather>>({});
  const [syncMeta, setSyncMeta] = useState<{ ts: string; latencyMs: number } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSyncLive = useCallback(async (force = false) => {
    setSyncing(true);
    setSyncError(null);
    const cacheKey = 'nn_batch_wx_v1';
    if (!force) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts: number; rows: BatchBasinWeather[]; latencyMs: number; fetchedAtIso: string };
          if (parsed && Date.now() - parsed.ts < 5 * 60 * 1000 && parsed.rows?.length) {
            const next: Record<string, BatchBasinWeather> = {};
            parsed.rows.forEach((row) => { next[row.basinId] = row; });
            setLiveMap(next);
            setSyncMeta({ ts: formatISTClock(parsed.fetchedAtIso), latencyMs: parsed.latencyMs });
            setSyncing(false);
            return;
          }
        }
      } catch {
        // ignore cache read errors
      }
    }
    try {
      const result = await fetchBatchBasinLiveWeather(basins);
      const next: Record<string, BatchBasinWeather> = {};
      result.rows.forEach((row) => {
        next[row.basinId] = row;
      });
      setLiveMap(next);
      setSyncMeta({ ts: formatISTClock(result.fetchedAtIso), latencyMs: result.latencyMs });
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), ...result }));
      } catch {
        // ignore storage quota errors
      }
    } catch {
      setSyncError('Live Open-Meteo sync unavailable right now — showing baseline snapshot.');
    } finally {
      setSyncing(false);
    }
  }, [basins]);

  useEffect(() => {
    void handleSyncLive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(
    () => ({
      All: basins.length,
      High: basins.filter((b) => b.riskLevel === 'High').length,
      Moderate: basins.filter((b) => b.riskLevel === 'Moderate').length,
      Low: basins.filter((b) => b.riskLevel === 'Low').length,
    }),
    [basins]
  );

  const visibleBasins = useMemo(() => {
    const list = filter === 'All' ? basins : basins.filter((b) => b.riskLevel === filter);
    return [...list]
      .sort((a, b) => {
        const order: Record<RiskLevel, number> = { High: 0, Moderate: 1, Low: 2 };
        if (order[a.riskLevel] !== order[b.riskLevel]) {
          return order[a.riskLevel] - order[b.riskLevel];
        }
        const rainA = liveMap[a.id]?.rainfall24hMm ?? a.rainfallMm24h;
        const rainB = liveMap[b.id]?.rainfall24hMm ?? b.rainfallMm24h;
        return rainB - rainA;
      })
      .slice(0, 6);
  }, [basins, filter, liveMap]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#16794F] dark:text-[#4ADE80]" />
            {syncMeta ? `LIVE OPEN-METEO SYNCED · ${syncMeta.ts} (${syncMeta.latencyMs}ms)` : 'Real-Time Basin Telemetry'}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
            Monitored River Basins &amp; Live Water Stage
          </h2>
          <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Sync live Open-Meteo rainfall, temperature, wind, and soil moisture for all 12 basins in one batch call.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleSyncLive(true)}
            disabled={syncing}
            className="px-3.5 py-1.5 rounded-full bg-[#16794F] hover:bg-[#1E9160] disabled:opacity-65 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing 12 Basins…' : syncMeta ? 'Re-Sync Live Weather' : 'Sync Live Weather (12)'}
          </button>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E2DDD0] dark:border-[#24362D]">
            {(['All', 'High', 'Moderate', 'Low'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setFilter(tier)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  filter === tier
                    ? 'bg-[#183D32] text-white shadow-xs'
                    : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
                }`}
              >
                {tier} <span className="opacity-75 tabular-nums">({counts[tier]})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {syncError && (
        <div className="text-xs text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#2E2513] border border-[#FDE68A] dark:border-[#5C4B24] rounded-xl px-4 py-2">
          {syncError}
        </div>
      )}

      {/* Basin Telemetry Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
        {visibleBasins.map((basin) => {
          const st = RISK_STYLE[basin.riskLevel];
          const live = liveMap[basin.id];
          const rainVal = live ? live.rainfall24hMm : basin.rainfallMm24h;
          const soilVal = live ? live.soilMoisturePct : basin.soilMoisturePct;
          const deltaM = Number((basin.waterLevelM - basin.dangerLevelM).toFixed(2));
          const span = Math.max(basin.dangerLevelM - basin.warningLevelM, 1);
          const pct = Math.min(
            100,
            Math.max(12, Math.round(((basin.waterLevelM - (basin.warningLevelM - span)) / (span * 2.6)) * 100))
          );

          return (
            <article
              key={basin.id}
              className="nn-card-lift bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[0_4px_18px_rgba(24,61,50,0.05)]"
            >
              <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                    <h3 className="text-[14.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
                      {basin.name}
                    </h3>
                    {live && (
                      <span className="px-1.5 py-0.5 rounded bg-[#E8F5EC] dark:bg-[#153523] text-[#166534] dark:text-[#86EFAC] text-[8.5px] font-mono font-bold uppercase tracking-wider shrink-0">
                        LIVE
                      </span>
                    )}
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0 ${st.badge}`}>
                    {basin.riskLevel}
                  </span>
                </div>
                <div className="text-[11px] text-[#525B54] dark:text-[#9CB0A1] -mt-2 truncate">
                  {basin.district}, {basin.state} · {live ? `${live.temperatureC}°C · ${live.pressureHpa} hPa` : `${basin.stationsCount} stations`}
                </div>

                {/* Water Level vs Danger Mark Bar */}
                <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEEE8] dark:border-[#24362D] p-3 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-[#525B54] dark:text-[#A8B9A0] font-medium">
                      Stage <strong className="text-[#183D32] dark:text-[#EEF2EE] font-mono tabular-nums">{basin.waterLevelM} m</strong>
                    </span>
                    <span
                      className={`font-mono text-[10.5px] font-bold tabular-nums ${
                        deltaM >= 0
                          ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                          : 'text-[#166534] dark:text-[#86EFAC]'
                      }`}
                    >
                      {deltaM >= 0 ? `+${deltaM}m above danger` : `${deltaM}m below danger`}
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-[#E5E8E2] dark:bg-[#1F3128] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${st.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                    <span
                      aria-hidden="true"
                      title={`Danger level: ${basin.dangerLevelM}m`}
                      className="absolute top-0 bottom-0 left-[76%] w-[2px] bg-[#183D32] dark:bg-white/80"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[9.5px] font-mono text-[#667068] dark:text-[#8EA292]">
                    <span>Warn {basin.warningLevelM}m</span>
                    <span>Danger {basin.dangerLevelM}m</span>
                    <span>Peak {basin.historicalPeakM}m</span>
                  </div>
                </div>

                {/* 4 Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0F1914] border border-[#ECEDE8] dark:border-[#1E2F26] px-2 py-2">
                    <CloudRain className="w-3.5 h-3.5 mx-auto text-[#0284C7] dark:text-[#7DD3FC] mb-0.5" />
                    <div className="text-[11px] font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                      {rainVal} mm
                    </div>
                    <div className="text-[9px] text-[#525B54] dark:text-[#8EA292]">
                      {live ? 'Live Rain' : 'Rain 24h'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0F1914] border border-[#ECEDE8] dark:border-[#1E2F26] px-2 py-2">
                    <Waves className="w-3.5 h-3.5 mx-auto text-[#525B54] dark:text-[#A8B9A0] mb-0.5" />
                    <div className="text-[11px] font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                      {(basin.dischargeCumecs / 1000).toFixed(1)}k
                    </div>
                    <div className="text-[9px] text-[#525B54] dark:text-[#8EA292]">Cumecs</div>
                  </div>
                  <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0F1914] border border-[#ECEDE8] dark:border-[#1E2F26] px-2 py-2">
                    <Droplets className="w-3.5 h-3.5 mx-auto text-[#525B54] dark:text-[#A8B9A0] mb-0.5" />
                    <div className="text-[11px] font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                      {soilVal}%
                    </div>
                    <div className="text-[9px] text-[#525B54] dark:text-[#8EA292]">
                      {live ? 'Live Soil' : 'Soil Sat.'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0F1914] border border-[#ECEDE8] dark:border-[#1E2F26] px-2 py-2">
                    <Users className="w-3.5 h-3.5 mx-auto text-[#525B54] dark:text-[#A8B9A0] mb-0.5" />
                    <div className="text-[11px] font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                      {(basin.populationExposed / 1000).toFixed(0)}k
                    </div>
                    <div className="text-[9px] text-[#525B54] dark:text-[#8EA292]">Exposed</div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#ECEEE8] dark:border-[#24362D]">
                <button
                  type="button"
                  onClick={() => openBasinOnMap(basin.id)}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3 h-3" />
                  Map
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBasinId(basin.id);
                    setActiveModule('prediction');
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] hover:bg-[#E8F0E7] dark:hover:bg-[#274335] text-[#183D32] dark:text-[#EEF2EE] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BrainCircuit className="w-3 h-3" />
                  Forecast
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBasinId(basin.id);
                    setActiveModule('routing');
                  }}
                  className="py-2 px-2.5 rounded-lg border border-[#E7E8E1] dark:border-[#2A3F34] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] text-[#183D32] dark:text-[#A8D1B5] inline-flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={`Safe routes for ${basin.name}`}
                  title="Open Safe Routing"
                >
                  <Navigation className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
        <span>
          Showing {visibleBasins.length} of {counts[filter]} basins ·{' '}
          {syncMeta
            ? 'Rainfall, temp, pressure & soil moisture synced live from Open-Meteo.'
            : 'Click "Sync Live Weather (12)" for real-time Open-Meteo telemetry.'}
        </span>
        <button
          type="button"
          onClick={() => setActiveModule('map')}
          className="font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          Inspect all 12 basins &amp; 726 districts on map <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
