import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  RefreshCw,
  LocateFixed,
  BrainCircuit,
  Waves,
  Activity,
  CloudRain,
  Wind,
  Gauge,
  Droplets,
  Mountain,
  ExternalLink,
  Volume2,
  BellPlus,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  RotateCcw,
  Download,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  fetchLiveRiverDischarge,
  fetchLiveUSGSSeismic,
  fetchLiveWeatherAndElevation,
  formatISTClock,
  type LiveDischargeBundle,
  type LiveSeismicBundle,
  type LiveWeatherBundle,
} from '../data/liveTelemetryService';
import { type LiveEnsembleResult } from '../data/liveFloodModel';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { apiRequest } from '../data/apiClient';

interface ActiveLocation {
  id: string;
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  slopeDeg: number;
  fallbackElevationM: number;
  isUserGps: boolean;
}

export const LiveIntelligenceDesk: React.FC = () => {
  const { basins, addAlert, currentUser, openAuthModal, triggerSiren, openBasinOnMap, backendStatus } =
    usePlatform();

  const [selectedLoc, setSelectedLoc] = useState<ActiveLocation>(() => {
    const b = basins[0];
    return {
      id: b.id,
      label: b.name,
      sublabel: `${b.district}, ${b.state}`,
      lat: b.coordinates[0],
      lng: b.coordinates[1],
      slopeDeg: b.slopeDeg,
      fallbackElevationM: b.elevationM,
      isUserGps: false,
    };
  });

  const [tab, setTab] = useState<'ml' | 'discharge' | 'seismic'>('ml');
  const [loading, setLoading] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publishedNote, setPublishedNote] = useState<string | null>(null);

  const [wx, setWx] = useState<LiveWeatherBundle | null>(null);
  const [discharge, setDischarge] = useState<LiveDischargeBundle | null>(null);
  const [seismic, setSeismic] = useState<LiveSeismicBundle | null>(null);
  const [backendForecast, setBackendForecast] = useState<(LiveEnsembleResult & { modelVersion?: string; rfProbabilityPct?: number; logisticProbabilityPct?: number }) | null>(null);
  const [inferenceEngine, setInferenceEngine] = useState<'backend-ml' | 'browser-trained'>('browser-trained');
  const [showAllTrees, setShowAllTrees] = useState(false);

  // What-If Stress Test Sliders on top of real live readings
  const [rainMultiplier, setRainMultiplier] = useState(1.0);
  const [soilBonusPct, setSoilBonusPct] = useState(0);
  const [damReleasePct, setDamReleasePct] = useState(0);

  const reqIdRef = useRef(0);

  const loadAllLiveFeeds = useCallback(async (loc: ActiveLocation, force = false) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    setPublishedNote(null);

    // 1. Prefer Express + SQLite cached proxy only when backend API is online
    if (backendStatus === 'online') {
      const proxyRes = await apiRequest<{
        weather: LiveWeatherBundle | null;
        discharge: LiveDischargeBundle | null;
        seismic: LiveSeismicBundle | null;
      }>(
        `/api/v1/live/basin-bundle?lat=${loc.lat.toFixed(4)}&lng=${loc.lng.toFixed(4)}${force ? '&force=1' : ''}`,
        { timeoutMs: 6500 }
      );

      if (reqId !== reqIdRef.current) return;

      if (proxyRes.ok && proxyRes.data && (proxyRes.data.weather || proxyRes.data.discharge || proxyRes.data.seismic)) {
        setWx(proxyRes.data.weather);
        setDischarge(proxyRes.data.discharge);
        setSeismic(proxyRes.data.seismic);
        setLoading(false);
        return;
      }
    }

    // 2. Fallback to direct browser public APIs if standalone static build
    const [wxRes, disRes, eqRes] = await Promise.allSettled([
      fetchLiveWeatherAndElevation(loc.lat, loc.lng, force),
      fetchLiveRiverDischarge(loc.lat, loc.lng, force),
      fetchLiveUSGSSeismic(loc.lat, loc.lng, force),
    ]);

    if (reqId !== reqIdRef.current) return;

    if (wxRes.status === 'fulfilled') setWx(wxRes.value);
    else setWx(null);

    if (disRes.status === 'fulfilled') setDischarge(disRes.value);
    else setDischarge(null);

    if (eqRes.status === 'fulfilled') setSeismic(eqRes.value);
    else setSeismic(null);

    if (wxRes.status === 'rejected' && disRes.status === 'rejected' && eqRes.status === 'rejected') {
      setErrorMsg('Live public APIs unreachable (offline mode or blocked). Check internet connection and retry.');
    }

    setLoading(false);
  }, [backendStatus]);

  useEffect(() => {
    void loadAllLiveFeeds(selectedLoc, false);
    return () => {
      reqIdRef.current += 1;
    };
  }, [selectedLoc, loadAllLiveFeeds]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser.');
      return;
    }
    setGpsStatus('Requesting GPS coordinates…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setGpsStatus(`Live GPS locked: ${lat}°N, ${lng}°E`);
        setSelectedLoc({
          id: 'user-gps',
          label: 'My Live GPS Location',
          sublabel: `${lat}°N, ${lng}°E`,
          lat,
          lng,
          slopeDeg: 4.5,
          fallbackElevationM: 180,
          isUserGps: true,
        });
      },
      (err) => {
        setGpsStatus(err.message || 'Location permission denied.');
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  // Exact same trained 25-tree Random Forest + L2 Logistic Regression running live in the browser
  const browserModel = useMemo(() => {
    const baseHourly = (wx?.hourlyForecast || []).map((h) => ({
      hourIndex: h.hourIndex,
      label: h.label,
      precipMm: Number((h.precipMm * rainMultiplier).toFixed(2)),
    }));
    const r24 = (wx?.rainfall24hMm ?? 0) * rainMultiplier;
    const r72 = (wx?.rainfall72hMm ?? 0) * rainMultiplier;
    const soil = Math.min(100, (wx?.soilMoisturePct ?? 45) + soilBonusPct);
    const surge = discharge && discharge.latestCumecs > 0.5 ? discharge.surgeRatio : 1.0;
    const elev = wx?.elevationM ?? selectedLoc.fallbackElevationM;
    const pDrop = wx?.pressureDrop3hHpa ?? 0.5;
    const nearestQuake = seismic?.events[0] ?? null;

    return runTrainedModelInBrowser(
      {
        rainfall24hMm: r24,
        rainfall72hMm: r72,
        dischargeSurgeRatio: surge,
        soilMoisturePct: soil,
        pressureDrop3hHpa: pDrop,
        elevationM: elev,
        slopeDeg: selectedLoc.slopeDeg,
        nearestQuakeKm: nearestQuake ? nearestQuake.distanceKm : null,
        maxNearbyQuakeMag: nearestQuake ? nearestQuake.magnitude : 0,
        damReleaseBonusPct: damReleasePct,
      },
      baseHourly
    );
  }, [wx, discharge, seismic, selectedLoc, rainMultiplier, soilBonusPct, damReleasePct]);

  // Execute REAL trained 25-tree Random Forest + L2 Logistic Regression on Express backend when connected
  useEffect(() => {
    if (backendStatus !== 'online') {
      setBackendForecast(null);
      setInferenceEngine('browser-trained');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const baseHourly = (wx?.hourlyForecast || []).map((h) => ({
        hourIndex: h.hourIndex,
        label: h.label,
        precipMm: Number((h.precipMm * rainMultiplier).toFixed(2)),
      }));
      const nearestQuake = seismic?.events[0] ?? null;
      apiRequest<{ forecast: LiveEnsembleResult & { modelVersion?: string; rfProbabilityPct?: number; logisticProbabilityPct?: number } }>(
        '/api/v1/predict/score',
        {
          method: 'POST',
          timeoutMs: 4500,
          body: JSON.stringify({
            basinId: selectedLoc.isUserGps ? null : selectedLoc.id,
            lat: selectedLoc.lat,
            lng: selectedLoc.lng,
            rainfall24hMm: (wx?.rainfall24hMm ?? 0) * rainMultiplier,
            rainfall72hMm: (wx?.rainfall72hMm ?? 0) * rainMultiplier,
            dischargeSurgeRatio: discharge?.surgeRatio ?? 1.05,
            soilMoisturePct: Math.min(100, (wx?.soilMoisturePct ?? 45) + soilBonusPct),
            pressureDrop3hHpa: wx?.pressureDrop3hHpa ?? 0.5,
            elevationM: wx?.elevationM ?? selectedLoc.fallbackElevationM,
            slopeDeg: selectedLoc.slopeDeg,
            nearestQuakeKm: nearestQuake ? nearestQuake.distanceKm : null,
            maxNearbyQuakeMag: nearestQuake ? nearestQuake.magnitude : 0,
            damReleaseBonusPct: damReleasePct,
            hourlyPrecipSeries: baseHourly,
          }),
        }
      ).then((res) => {
        if (cancelled) return;
        if (res.ok && res.data?.forecast) {
          setBackendForecast(res.data.forecast);
          setInferenceEngine('backend-ml');
        } else {
          setBackendForecast(null);
          setInferenceEngine('browser-trained');
        }
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wx, discharge, seismic, selectedLoc, rainMultiplier, soilBonusPct, damReleasePct, backendStatus]);

  const model = backendForecast || browserModel;

  const handlePublishLiveAdvisory = () => {
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    const cat =
      model.tier === 'Critical'
        ? 'Emergency'
        : model.tier === 'High'
        ? 'High Risk'
        : model.tier === 'Moderate'
        ? 'Moderate Warning'
        : 'Information';
    addAlert({
      title: `Live Model Alert: ${selectedLoc.label} (${model.riskScorePct}%)`,
      location: selectedLoc.sublabel,
      basinId: selectedLoc.isUserGps ? basins[0].id : selectedLoc.id,
      category: cat,
      message: `Computed from live Open-Meteo + GloFAS + USGS feeds. 24h rain: ${(
        (wx?.rainfall24hMm ?? 0) * rainMultiplier
      ).toFixed(1)} mm, 72h: ${((wx?.rainfall72hMm ?? 0) * rainMultiplier).toFixed(
        1
      )} mm, Discharge surge: ${discharge?.surgeRatio ?? 'N/A'}×. Consensus: ${model.treeConsensus}.`,
      expiresAt: 'Next 12 hours',
      status: 'Active',
      source: 'Live In-Browser Ensemble (Open-Meteo + GloFAS + USGS)',
      isDemo: false,
    });
    setPublishedNote(`Advisory published to Smart Alerts (${cat}).`);
  };

  const handleExportJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      location: selectedLoc,
      telemetrySources: {
        weather: wx ? { state: wx.sourceState, latencyMs: wx.latencyMs, fetchedAt: wx.fetchedAtIso } : null,
        glofasDischarge: discharge ? { state: discharge.sourceState, latencyMs: discharge.latencyMs, surgeRatio: discharge.surgeRatio } : null,
        usgsSeismic: seismic ? { state: seismic.sourceState, eventCount: seismic.events.length, maxMagnitude: seismic.maxMagnitude } : null,
      },
      stressTest: { rainMultiplier, soilBonusPct, damReleasePct },
      ensembleForecast: {
        riskScorePct: model.riskScorePct,
        tier: model.tier,
        confidencePct: model.confidencePct,
        treeConsensus: model.treeConsensus,
        peakHour: model.peakHour,
        peakProbPct: model.peakProbPct,
        evacuationWindowMin: model.evacuationWindowMin,
        contributions: model.contributions,
        trees: model.trees,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-live-forecast-${selectedLoc.id}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPublishedNote('Exported live forecast telemetry as JSON.');
  };

  const handleExportCsv = () => {
    const lines = ['hour,label,rain_mm_hr,runoff_mm,flood_prob_pct'];
    for (const pt of model.hourlyCurve) {
      lines.push(`${pt.hour},"${pt.label}",${pt.precipMm},${pt.runoffMm},${pt.floodProbPct}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-72h-hydrograph-${selectedLoc.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setPublishedNote('Exported 72-hour hydrograph curve as CSV.');
  };

  const isStressModified = rainMultiplier !== 1 || soilBonusPct !== 0 || damReleasePct !== 0;

  return (
    <section className="rounded-xl bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] overflow-hidden">
      {/* Crisp Architectural Header (Replaces Loud Dark Gradient) */}
      <div className="px-5 sm:px-7 py-5 bg-white dark:bg-[#141E19] border-b border-[#E7E7E0] dark:border-[#23332B] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.1em] text-[#525B54] dark:text-[#98ADA0]">
            <span className="inline-flex items-center gap-1.5 text-[#13342A] dark:text-[#8FBFA0] font-semibold">
              <span className={`w-2 h-2 rounded-full ${loading ? 'bg-[#D97706]' : wx ? 'bg-[#15803D]' : 'bg-[#737C75]'}`} />
              {loading ? 'Updating telemetry' : wx ? `${wx.sourceState} telemetry` : 'Offline'}
            </span>
            <span className="text-[#C8C8BF] dark:text-[#33463C]">·</span>
            <span className="font-mono normal-case tracking-normal text-[#525B54] dark:text-[#98ADA0]">
              {inferenceEngine === 'backend-ml'
                ? 'NeerNetra-HydroRF-v2.1 (API + SQLite)'
                : 'NeerNetra-HydroRF-v2.1 · 25-Tree RF + LogReg'}
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-[30px] font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
            Live basin forecast &amp; runoff curve
          </h2>
          <p className="text-xs sm:text-[13px] text-[#525B54] dark:text-[#A4B5AA] max-w-2xl">
            Real Open-Meteo rainfall, 72-hour precipitation forecast, soil saturation, GloFAS river discharge, and USGS seismic feeds scored by the trained 25-tree Random Forest and Logistic Regression ensemble (86.8% accuracy, 0.939 ROC-AUC).
          </p>
        </div>

        {/* Basin Selector + GPS + Refresh */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Select monitored river basin for live forecast"
            value={selectedLoc.isUserGps ? '__gps__' : selectedLoc.id}
            onChange={(e) => {
              const id = e.target.value;
              if (id === '__gps__') return;
              const b = basins.find((x) => x.id === id);
              if (!b) return;
              setGpsStatus(null);
              setSelectedLoc({
                id: b.id,
                label: b.name,
                sublabel: `${b.district}, ${b.state}`,
                lat: b.coordinates[0],
                lng: b.coordinates[1],
                slopeDeg: b.slopeDeg,
                fallbackElevationM: b.elevationM,
                isUserGps: false,
              });
            }}
            className="h-9 px-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#DEDED7] dark:border-[#2A3C33] text-[#1C201D] dark:text-white text-xs font-medium focus:outline-none cursor-pointer"
          >
            {selectedLoc.isUserGps && (
              <option value="__gps__">
                My GPS ({selectedLoc.lat}°N, {selectedLoc.lng}°E)
              </option>
            )}
            {basins.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} — {b.state}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseMyGps}
            className="h-9 px-3.5 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            Use My GPS
          </button>

          <button
            type="button"
            onClick={() => void loadAllLiveFeeds(selectedLoc, true)}
            disabled={loading}
            aria-label="Refresh live API telemetry"
            className="h-9 px-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFECE4] dark:hover:bg-[#1D2B24] border border-[#DEDED7] dark:border-[#2A3C33] text-[#1C201D] dark:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Live Status Strip */}
      <div className="px-5 sm:px-7 py-2.5 bg-[#F6F6F2] dark:bg-[#0E1512] border-b border-[#E7E7E0] dark:border-[#23332B] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#98ADA0]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            Weather: <strong className="text-[#183D32] dark:text-[#86EFAC]">{wx ? `${wx.sourceState.toUpperCase()} (${wx.latencyMs}ms)` : '—'}</strong>
          </span>
          <span>
            GloFAS Flow: <strong className="text-[#183D32] dark:text-[#86EFAC]">{discharge ? `${discharge.sourceState.toUpperCase()} (${discharge.latencyMs}ms)` : 'Unavailable'}</strong>
          </span>
          <span>
            USGS Seismic: <strong className="text-[#183D32] dark:text-[#86EFAC]">{seismic ? `${seismic.events.length} events (${seismic.latencyMs}ms)` : 'Unavailable'}</strong>
          </span>
          {wx?.elevationM !== null && wx?.elevationM !== undefined && (
            <span>
              DEM Elevation: <strong className="font-mono text-[#183D32] dark:text-[#EEF2EE]">{wx.elevationM} m MSL</strong>
            </span>
          )}
        </div>
        <div className="font-mono tabular-nums">
          {gpsStatus || (wx ? `Updated ${formatISTClock(wx.fetchedAtIso)}` : 'Syncing…')}
        </div>
      </div>

      {errorMsg && (
        <div className="mx-5 sm:mx-7 mt-4 px-4 py-3 rounded-xl bg-[#FEF2F2] dark:bg-[#331919] border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Body */}
      <div className="p-5 sm:p-7 space-y-6">
        {/* Live Sensor Strip (6 Real API Readings) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { icon: CloudRain, label: 'Rain (24h / 72h)', value: wx ? `${((wx.rainfall24hMm) * rainMultiplier).toFixed(1)} / ${(wx.rainfall72hMm * rainMultiplier).toFixed(1)} mm` : '—', color: '#026AA2' },
            { icon: Waves, label: 'GloFAS Flow', value: discharge ? (discharge.latestCumecs > 0.1 ? `${discharge.latestCumecs.toLocaleString('en-IN')} m³/s` : 'Seasonal Low') : '—', color: '#0E5A6D' },
            { icon: Gauge, label: 'Surface Pressure', value: wx ? `${wx.pressureHpa} hPa` : '—', color: '#C85A26' },
            { icon: Droplets, label: 'Soil Moisture', value: wx ? `${Math.min(100, wx.soilMoisturePct + soilBonusPct)}%` : '—', color: '#16794F' },
            { icon: Wind, label: 'Wind · Temp', value: wx ? `${wx.windKmh} km/h · ${wx.temperatureC}°C` : '—', color: '#475569' },
            { icon: Mountain, label: 'Elevation (MSL)', value: `${wx?.elevationM ?? selectedLoc.fallbackElevationM} m`, color: '#B45309' },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.label}
                className="rounded-xl bg-[#FAFAF7] dark:bg-[#0F1914] border border-[#E7E8E1] dark:border-[#24362D] p-3 flex flex-col gap-1"
              >
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: m.color }} />
                  <span className="truncate">{m.label}</span>
                </span>
                <span className="text-[13px] font-bold font-mono text-[#183D32] dark:text-[#EEF2EE] tabular-nums truncate">
                  {m.value}
                </span>
              </div>
            );
          })}
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B]">
            {[
              { id: 'ml' as const, label: 'Live ML Forecast (25 Trees)', icon: BrainCircuit },
              { id: 'discharge' as const, label: 'GloFAS River Discharge', icon: Waves },
              { id: 'seismic' as const, label: `USGS Live Seismic (${seismic?.events.length ?? 0})`, icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-[#13342A] text-white'
                      : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#13342A] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!selectedLoc.isUserGps && (
              <button
                type="button"
                onClick={() => openBasinOnMap(selectedLoc.id)}
                className="px-3 py-1.5 rounded-md border border-[#DEDED7] dark:border-[#2A3C33] text-xs font-medium text-[#13342A] dark:text-[#B8D4C2] hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] cursor-pointer"
              >
                Open Basin on Map
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-md border border-[#DEDED7] dark:border-[#2A3C33] text-xs font-medium text-[#1C201D] dark:text-[#DCE5DD] hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              72h CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 rounded-md border border-[#DEDED7] dark:border-[#2A3C33] text-xs font-medium text-[#1C201D] dark:text-[#DCE5DD] hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handlePublishLiveAdvisory}
              className="px-3.5 py-1.5 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <BellPlus className="w-3.5 h-3.5" />
              Publish Advisory
            </button>
            {model.sirenArmed && (
              <button
                type="button"
                onClick={() => triggerSiren(`Live Ensemble Critical Warning — ${selectedLoc.label}`)}
                className="px-3 py-1.5 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Test Siren
              </button>
            )}
          </div>
        </div>

        {publishedNote && (
          <div className="px-4 py-2 rounded-xl bg-[#DCFCE7] dark:bg-[#153523] text-[#166534] dark:text-[#86EFAC] text-xs font-semibold inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {publishedNote}
          </div>
        )}

        {/* TAB 1: Trained 25-Tree RF + LogReg Ensemble + 72h Hydrograph */}
        {tab === 'ml' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Live Score Gauge + Feature Attribution */}
              <div className="lg:col-span-4 rounded-xl bg-[#10211B] border border-[#20382F] text-white p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#A8D1B5]">
                      Ensemble Flood Risk
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span
                        className="font-display text-5xl font-bold tabular-nums leading-none"
                        style={{
                          color:
                            model.tier === 'Critical'
                              ? '#FCA5A5'
                              : model.tier === 'High'
                              ? '#FCD34D'
                              : model.tier === 'Moderate'
                              ? '#7DD3FC'
                              : '#86EFAC',
                        }}
                      >
                        {model.riskScorePct}%
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase text-white"
                        style={{ backgroundColor: model.tierHex }}
                      >
                        {model.tier}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-[10.5px] font-mono text-[#A8D1B5]">
                    <div>Conf. {model.confidencePct}%</div>
                    <div className="text-[#FCD34D]">{model.treeConsensus}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-black/30 border border-white/10 p-2.5">
                    <div className="text-[9.5px] uppercase text-[#A8D1B5]">Peak Crest</div>
                    <div className="font-mono font-bold text-white mt-0.5">
                      +{model.peakHour}h ({model.peakProbPct}%)
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/30 border border-white/10 p-2.5">
                    <div className="text-[9.5px] uppercase text-[#A8D1B5]">Evac Buffer</div>
                    <div className="font-mono font-bold text-[#FCD34D] mt-0.5">
                      {model.evacuationWindowMin >= 180
                        ? `${Math.round(model.evacuationWindowMin / 60)} hrs`
                        : `${model.evacuationWindowMin} min`}
                    </div>
                  </div>
                </div>

                {/* Feature Contributions */}
                <div className="space-y-2 pt-2 border-t border-white/12">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#A8D1B5]">
                    Live Feature Attribution
                  </div>
                  {model.contributions.map((c) => (
                    <div key={c.feature} className="space-y-0.5">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-[#DCE5DD] truncate">{c.feature}</span>
                        <span className="font-mono text-[#A8D1B5] shrink-0 ml-2">
                          {c.inputLabel} ({c.weightPct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(3, c.weightPct)}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Live 72-Hour Composed Hydrograph Chart */}
              <div className="lg:col-span-8 rounded-xl bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                      72-Hour Precipitation &amp; SCS-CN Flood Probability Curve
                    </h3>
                    <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                      {isStressModified
                        ? 'Live API baseline + active What-If stress test applied.'
                        : 'Computed directly from live Open-Meteo hourly precipitation array.'}
                    </p>
                  </div>
                  {isStressModified && (
                    <button
                      type="button"
                      onClick={() => {
                        setRainMultiplier(1);
                        setSoilBonusPct(0);
                        setDamReleasePct(0);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[#F0EDE5] dark:bg-[#1F3128] text-[10.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Live Baseline
                    </button>
                  )}
                </div>

                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={model.hourlyCurve.filter((_, idx) => idx % 2 === 0)}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.22} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} interval={5} />
                      <YAxis
                        yAxisId="left"
                        domain={[0, 100]}
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        unit="%"
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        tick={{ fontSize: 10, fill: '#0284C7' }}
                        unit="mm"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0F261F',
                          borderColor: '#2B6251',
                          borderRadius: '10px',
                          fontSize: '11px',
                          color: '#FAFAF7',
                        }}
                      />
                      <ReferenceLine yAxisId="left" y={75} stroke="#DC2626" strokeDasharray="4 4" />
                      <Bar
                        yAxisId="right"
                        dataKey="precipMm"
                        name="Rain (mm/h)"
                        fill="#38BDF8"
                        radius={[3, 3, 0, 0]}
                        opacity={0.75}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="floodProbPct"
                        name="Flood Prob (%)"
                        stroke={model.tierHex}
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* Live What-If Stress Test Sliders */}
                <div className="pt-3 border-t border-[#E7E8E1] dark:border-[#24362D] grid grid-cols-1 sm:grid-cols-3 gap-4 text-[11px]">
                  <div>
                    <div className="flex items-center justify-between font-semibold text-[#183D32] dark:text-[#DCE5DD] mb-1">
                      <span className="inline-flex items-center gap-1">
                        <SlidersHorizontal className="w-3 h-3" /> Rain Stress
                      </span>
                      <span className="font-mono">{rainMultiplier.toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={3.5}
                      step={0.1}
                      value={rainMultiplier}
                      onChange={(e) => setRainMultiplier(Number(e.target.value))}
                      className="w-full accent-[#026AA2] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between font-semibold text-[#183D32] dark:text-[#DCE5DD] mb-1">
                      <span>Soil Saturation +</span>
                      <span className="font-mono">+{soilBonusPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      step={5}
                      value={soilBonusPct}
                      onChange={(e) => setSoilBonusPct(Number(e.target.value))}
                      className="w-full accent-[#16794F] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between font-semibold text-[#183D32] dark:text-[#DCE5DD] mb-1">
                      <span>Upstream Dam Release</span>
                      <span className="font-mono">+{damReleasePct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={5}
                      value={damReleasePct}
                      onChange={(e) => setDamReleasePct(Number(e.target.value))}
                      className="w-full accent-[#C85A26] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Collapsible 25-Tree Random Forest Vote Summary */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  Ensemble Vote Breakdown · RF {model.rfProbabilityPct}% · LogReg {model.logisticProbabilityPct}% ({model.treeConsensus})
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllTrees((v) => !v)}
                  className="text-[11px] font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                >
                  {showAllTrees ? 'Hide tree grid' : `Show all ${model.trees.length} trees`}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {(showAllTrees ? model.trees : model.trees.slice(0, 6)).map((tr) => {
                  const badgeCls =
                    tr.verdict === 'Critical'
                      ? 'bg-[#FBF2F2] text-[#962222] dark:bg-[#2F1919] dark:text-[#F0AAAA]'
                      : tr.verdict === 'High'
                      ? 'bg-[#F8F1E1] text-[#7D5312] dark:bg-[#2C2311] dark:text-[#DFC07A]'
                      : tr.verdict === 'Moderate'
                      ? 'bg-[#EEF4F8] text-[#1D5A7A] dark:bg-[#13293A] dark:text-[#89C4E1]'
                      : 'bg-[#E9F3EC] text-[#175132] dark:bg-[#173022] dark:text-[#8AD3A5]';
                  return (
                    <div
                      key={tr.id}
                      className="rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono font-bold text-[#525B54] dark:text-[#A8B9A0]">
                          {tr.id}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${badgeCls}`}>
                          {tr.verdict}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                        {tr.name}
                      </div>
                      <div className="font-mono text-xs font-bold text-[#183D32] dark:text-[#FCD34D] tabular-nums">
                        {tr.probabilityPct}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Real Copernicus GloFAS River Discharge */}
        {tab === 'discharge' && (
          <div className="space-y-4">
            {!discharge ? (
              <div className="rounded-lg bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-10 text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
                GloFAS satellite river discharge grid cell unavailable for this coordinate. Try a major river basin like Brahmaputra, Kosi, or Upper Ganga.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: 'Latest Discharge', value: discharge.latestCumecs > 0.1 ? `${discharge.latestCumecs.toLocaleString('en-IN')} m³/s` : 'Seasonal Low', sub: 'Observed GloFAS' },
                    { label: '7-Day Baseline Mean', value: discharge.baselineMeanCumecs > 0.1 ? `${discharge.baselineMeanCumecs.toLocaleString('en-IN')} m³/s` : 'Dry Base', sub: 'Rolling average' },
                    { label: '14-Day Forecast Peak', value: discharge.peakForecastCumecs > 0.1 ? `${discharge.peakForecastCumecs.toLocaleString('en-IN')} m³/s` : 'Seasonal Low', sub: 'Projected crest' },
                    { label: 'Surge Ratio', value: discharge.latestCumecs > 0.1 ? `${discharge.surgeRatio}×` : 'Dry Base', sub: discharge.surgeRatio >= 1.4 && discharge.latestCumecs > 0.1 ? 'Rising discharge!' : 'Seasonal nominal' },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className="rounded-xl bg-[#FAFAF7] dark:bg-[#0F1914] border border-[#E7E8E1] dark:border-[#24362D] p-4"
                    >
                      <div className="text-[10.5px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                        {k.label}
                      </div>
                      <div className="text-xl font-bold font-mono text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">
                        {k.value}
                      </div>
                      <div className="text-[10px] text-[#667068] dark:text-[#8EA292]">{k.sub}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-lg bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-5 h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={discharge.points} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="nn-glofas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0284C7" stopOpacity={0.42} />
                          <stop offset="95%" stopColor="#0284C7" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.22} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} unit=" m³" />
                      <Tooltip
                        formatter={(val: unknown) => [`${val} m³/s`, 'GloFAS Discharge']}
                        contentStyle={{
                          backgroundColor: '#0F261F',
                          borderColor: '#2B6251',
                          borderRadius: '10px',
                          fontSize: '11px',
                          color: '#FAFAF7',
                        }}
                      />
                      <ReferenceLine y={discharge.baselineMeanCumecs} stroke="#16A34A" strokeDasharray="4 4" />
                      <Area
                        type="monotone"
                        dataKey="dischargeCumecs"
                        stroke="#0284C7"
                        strokeWidth={2.5}
                        fill="url(#nn-glofas)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: Real USGS Live Earthquakes & Cryo-Seismic Check */}
        {tab === 'seismic' && (
          <div className="space-y-3">
            {!seismic || seismic.events.length === 0 ? (
              <div className="rounded-lg bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-10 text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
                {seismic
                  ? 'No M ≥ 2.5 earthquakes recorded in the India / Himalayan arc over the last 7 days.'
                  : 'USGS live seismic feed currently unreachable.'}
              </div>
            ) : (
              <div className="rounded-lg border border-[#E2E2DC] dark:border-[#23332B] overflow-hidden">
                <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#10211B] text-[#FAFAF7]">
                      <tr>
                        <th className="py-2.5 px-4">Mag</th>
                        <th className="py-2.5 px-4">Location (USGS Live)</th>
                        <th className="py-2.5 px-4">Depth</th>
                        <th className="py-2.5 px-4">Distance</th>
                        <th className="py-2.5 px-4">Cryo-Debris Check</th>
                        <th className="py-2.5 px-4">Time (IST)</th>
                        <th className="py-2.5 px-4 text-right">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                      {seismic.events.slice(0, 15).map((eq) => (
                        <tr key={eq.id} className="bg-white dark:bg-[#131F19] hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23]">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#183D32] dark:text-[#FCD34D]">
                            M {eq.magnitude.toFixed(1)}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#183D32] dark:text-[#EEF2EE]">
                            {eq.place}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#525B54] dark:text-[#A8B9A0]">
                            {eq.depthKm} km
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#183D32] dark:text-[#DCE5DD]">
                            {eq.distanceKm} km
                          </td>
                          <td className="py-2.5 px-4">
                            {eq.cryoDebrisFlag ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] dark:bg-[#3A1919] text-[#991B1B] dark:text-[#FCA5A5] text-[10px] font-bold">
                                Shallow Himalayan
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-[#E8F0E7] dark:bg-[#1A3327] text-[#183D32] dark:text-[#86EFAC] text-[10px] font-semibold">
                                Routine Tectonic
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                            {eq.timeLabel}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <a
                              href={eq.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#026AA2] dark:text-[#7DD3FC] font-semibold hover:underline"
                            >
                              USGS <ExternalLink className="w-3 h-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
