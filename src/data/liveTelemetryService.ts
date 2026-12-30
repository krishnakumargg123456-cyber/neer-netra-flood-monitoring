export type TelemetrySourceState = 'live' | 'cached' | 'offline';

export interface LiveWeatherBundle {
  lat: number;
  lng: number;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  pressureHpa: number;
  pressureDrop3hHpa: number;
  currentPrecipMm: number;
  rainfall24hMm: number;
  rainfall72hMm: number;
  soilMoisturePct: number;
  hourlyForecast: {
    hourIndex: number;
    timeIso: string;
    label: string;
    precipMm: number;
    pressureHpa: number;
    soilMoisturePct: number;
  }[];
  elevationM: number | null;
  sourceState: TelemetrySourceState;
  fetchedAtIso: string;
  latencyMs: number;
}

export interface LiveDischargePoint {
  date: string;
  label: string;
  dischargeCumecs: number;
  isForecast: boolean;
}

export interface LiveDischargeBundle {
  points: LiveDischargePoint[];
  latestCumecs: number;
  baselineMeanCumecs: number;
  peakForecastCumecs: number;
  surgeRatio: number;
  sourceState: TelemetrySourceState;
  fetchedAtIso: string;
  latencyMs: number;
}

export interface LiveQuakeEvent {
  id: string;
  title: string;
  place: string;
  magnitude: number;
  depthKm: number;
  lat: number;
  lng: number;
  timeMs: number;
  timeLabel: string;
  distanceKm: number;
  cryoDebrisFlag: boolean;
  url: string;
}

export interface LiveSeismicBundle {
  events: LiveQuakeEvent[];
  nearestDistanceKm: number | null;
  maxMagnitude: number;
  sourceState: TelemetrySourceState;
  fetchedAtIso: string;
  latencyMs: number;
}

export interface BatchBasinWeather {
  basinId: string;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  pressureHpa: number;
  precipitationNowMm: number;
  rainfall24hMm: number;
  soilMoisturePct: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 min
const REQUEST_TIMEOUT_MS = 8500;

interface CacheEntry<T> {
  ts: number;
  data: T;
}

const memCache = new Map<string, CacheEntry<unknown>>();

function readCache<T>(key: string): T | null {
  const entry = memCache.get(key) as CacheEntry<T> | undefined;
  if (entry && Date.now() - entry.ts < CACHE_TTL_MS) {
    return entry.data;
  }
  try {
    const raw = localStorage.getItem(`nn_live_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (parsed && Date.now() - parsed.ts < CACHE_TTL_MS) {
      memCache.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCache<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { ts: Date.now(), data };
  memCache.set(key, entry);
  try {
    localStorage.setItem(`nn_live_${key}`, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatISTClock(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

/**
 * Fetches REAL live weather, 72-hour hourly precipitation, surface pressure,
 * soil moisture, and Copernicus GLO-90 elevation from Open-Meteo (zero-key CORS API).
 */
export async function fetchLiveWeatherAndElevation(
  lat: number,
  lng: number,
  forceRefresh = false
): Promise<LiveWeatherBundle> {
  const cacheKey = `wx_${lat.toFixed(2)}_${lng.toFixed(2)}`;
  if (!forceRefresh) {
    const cached = readCache<LiveWeatherBundle>(cacheKey);
    if (cached) return { ...cached, sourceState: 'cached' };
  }

  const t0 = performance.now();
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,pressure_msl,wind_speed_10m` +
    `&hourly=precipitation,pressure_msl,soil_moisture_0_to_7cm` +
    `&past_days=1&forecast_days=3&timezone=Asia%2FKolkata`;
  const elevUrl = `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}`;

  interface OpenMeteoForecastResp {
    current?: {
      time?: string;
      temperature_2m?: number;
      relative_humidity_2m?: number;
      precipitation?: number;
      pressure_msl?: number;
      wind_speed_10m?: number;
    };
    hourly?: {
      time?: string[];
      precipitation?: (number | null)[];
      pressure_msl?: (number | null)[];
      soil_moisture_0_to_7cm?: (number | null)[];
    };
  }
  interface OpenMeteoElevResp {
    elevation?: number[];
  }

  const [wxData, elevData] = await Promise.all([
    fetchJsonWithTimeout<OpenMeteoForecastResp>(wxUrl),
    fetchJsonWithTimeout<OpenMeteoElevResp>(elevUrl).catch(() => null),
  ]);

  const times = wxData.hourly?.time || [];
  const precips = wxData.hourly?.precipitation || [];
  const pressures = wxData.hourly?.pressure_msl || [];
  const soils = wxData.hourly?.soil_moisture_0_to_7cm || [];

  // Locate the current hour index (IST) so rainfall24hMm is the true trailing 24h
  // and hourlyForecast starts from the current hour for the next 72 hours.
  let nowIdx = Math.min(24, Math.max(0, times.length - 72));
  const nowMs = Date.now();
  const currentIso = wxData.current && 'time' in wxData.current ? String((wxData.current as { time?: string }).time || '') : '';
  if (currentIso) {
    const exact = times.indexOf(currentIso.slice(0, 13) + ':00');
    if (exact >= 0) nowIdx = exact;
  } else {
    let bestDiff = Infinity;
    for (let i = 0; i < times.length; i++) {
      const tMs = new Date(times[i]).getTime();
      if (!Number.isNaN(tMs) && tMs <= nowMs && nowMs - tMs < bestDiff) {
        bestDiff = nowMs - tMs;
        nowIdx = i;
      }
    }
  }
  const past24Slice = precips.slice(Math.max(0, nowIdx - 24), nowIdx);
  const rainfall24hMm = Number(
    past24Slice.reduce<number>((sum, v) => sum + (Number(v) || 0), 0).toFixed(1)
  );

  const hourlyForecast = times.slice(nowIdx, nowIdx + 72).map((iso, i) => {
    const rawIdx = nowIdx + i;
    const p = Number(precips[rawIdx]) || 0;
    const pr = Number(pressures[rawIdx]) || Number(wxData.current?.pressure_msl) || 1010;
    const smRaw = Number(soils[rawIdx]);
    const smPct = Number.isFinite(smRaw) && soils[rawIdx] !== null
      ? Math.min(100, Math.max(5, Math.round((smRaw / 0.5) * 100)))
      : 48;
    const dt = new Date(iso);
    const label = Number.isNaN(dt.getTime())
      ? `+${i}h`
      : `${dt.getDate()}/${dt.getMonth() + 1} ${String(dt.getHours()).padStart(2, '0')}h`;
    return {
      hourIndex: i + 1,
      timeIso: iso,
      label,
      precipMm: Number(p.toFixed(2)),
      pressureHpa: Number(pr.toFixed(1)),
      soilMoisturePct: smPct,
    };
  });

  const rainfall72hMm = Number(
    hourlyForecast.reduce((sum, h) => sum + h.precipMm, 0).toFixed(1)
  );
  const currentPressure = Number(wxData.current?.pressure_msl) || hourlyForecast[0]?.pressureHpa || 1010;
  const pPlus3 = hourlyForecast[Math.min(3, Math.max(0, hourlyForecast.length - 1))]?.pressureHpa ?? currentPressure;
  const pMinus3 = Number(pressures[Math.max(0, nowIdx - 3)]) || currentPressure;
  const dropPast = pMinus3 - currentPressure;
  const dropFuture = currentPressure - pPlus3;
  const pressureDrop3hHpa = Number(Math.max(0, dropPast, dropFuture).toFixed(1));

  const bundle: LiveWeatherBundle = {
    lat,
    lng,
    temperatureC: Number((wxData.current?.temperature_2m ?? 26).toFixed(1)),
    humidityPct: Math.round(wxData.current?.relative_humidity_2m ?? 70),
    windKmh: Number((wxData.current?.wind_speed_10m ?? 10).toFixed(1)),
    pressureHpa: Number(currentPressure.toFixed(1)),
    pressureDrop3hHpa,
    currentPrecipMm: Number((wxData.current?.precipitation ?? 0).toFixed(2)),
    rainfall24hMm,
    rainfall72hMm,
    soilMoisturePct: hourlyForecast[0]?.soilMoisturePct ?? 48,
    hourlyForecast,
    elevationM:
      elevData?.elevation && Number.isFinite(elevData.elevation[0])
        ? Math.round(elevData.elevation[0])
        : null,
    sourceState: 'live',
    fetchedAtIso: new Date().toISOString(),
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };

  writeCache(cacheKey, bundle);
  return bundle;
}

/**
 * Fetches REAL Copernicus GloFAS satellite river discharge (m³/s) past 7d + forecast 14d
 * via Open-Meteo Flood API (zero-key CORS API).
 */
export async function fetchLiveRiverDischarge(
  lat: number,
  lng: number,
  forceRefresh = false
): Promise<LiveDischargeBundle> {
  const cacheKey = `fl_${lat.toFixed(2)}_${lng.toFixed(2)}`;
  if (!forceRefresh) {
    const cached = readCache<LiveDischargeBundle>(cacheKey);
    if (cached) return { ...cached, sourceState: 'cached' };
  }

  const t0 = performance.now();
  const url =
    `https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&daily=river_discharge&past_days=7&forecast_days=14`;

  interface FloodResp {
    daily?: {
      time?: string[];
      river_discharge?: (number | null)[];
    };
  }

  const data = await fetchJsonWithTimeout<FloodResp>(url);
  const times = data.daily?.time || [];
  const vals = data.daily?.river_discharge || [];

  const todayStr = new Date().toISOString().slice(0, 10);
  const points: LiveDischargePoint[] = times
    .map((dateStr, idx) => {
      const v = vals[idx];
      if (v === null || v === undefined || !Number.isFinite(Number(v))) return null;
      const d = new Date(dateStr);
      const label = Number.isNaN(d.getTime())
        ? dateStr
        : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      return {
        date: dateStr,
        label,
        dischargeCumecs: Number(Number(v).toFixed(1)),
        isForecast: dateStr > todayStr,
      };
    })
    .filter((x): x is LiveDischargePoint => x !== null);

  if (points.length === 0) {
    throw new Error('No GloFAS river discharge cell at these coordinates');
  }

  const observed = points.filter((p) => !p.isForecast);
  const forecast = points.filter((p) => p.isForecast);
  const baselineSlice = observed.length > 0 ? observed : points.slice(0, 7);
  const baselineMeanCumecs = Number(
    (
      baselineSlice.reduce((s, p) => s + p.dischargeCumecs, 0) /
      Math.max(1, baselineSlice.length)
    ).toFixed(1)
  );
  const latestCumecs = (observed[observed.length - 1] || points[0]).dischargeCumecs;
  const peakForecastCumecs = Math.max(
    latestCumecs,
    ...(forecast.length ? forecast : points).map((p) => p.dischargeCumecs)
  );
  const surgeRatio = Number(
    (peakForecastCumecs / Math.max(1, baselineMeanCumecs)).toFixed(2)
  );

  const bundle: LiveDischargeBundle = {
    points,
    latestCumecs,
    baselineMeanCumecs,
    peakForecastCumecs: Number(peakForecastCumecs.toFixed(1)),
    surgeRatio,
    sourceState: 'live',
    fetchedAtIso: new Date().toISOString(),
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };

  writeCache(cacheKey, bundle);
  return bundle;
}

/**
 * Fetches REAL live earthquake & tremor telemetry from USGS Earthquake Hazards API
 * covering India & the Himalayan arc (last 7 days, M >= 2.5).
 */
export async function fetchLiveUSGSSeismic(
  refLat: number,
  refLng: number,
  forceRefresh = false
): Promise<LiveSeismicBundle> {
  const cacheKey = 'usgs_india_7d';
  let rawEvents: Omit<LiveQuakeEvent, 'distanceKm'>[] | null = null;
  let sourceState: TelemetrySourceState = 'live';
  const t0 = performance.now();

  if (!forceRefresh) {
    const cached = readCache<Omit<LiveQuakeEvent, 'distanceKm'>[]>(cacheKey);
    if (cached) {
      rawEvents = cached;
      sourceState = 'cached';
    }
  }

  if (!rawEvents) {
    const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const url =
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
      `&starttime=${encodeURIComponent(start)}` +
      `&minlatitude=6&maxlatitude=38&minlongitude=68&maxlongitude=98` +
      `&minmagnitude=2.5&orderby=time&limit=25`;

    interface USGSResp {
      features?: {
        id: string;
        properties: {
          title?: string;
          place?: string;
          mag?: number;
          time?: number;
          url?: string;
        };
        geometry?: {
          coordinates?: [number, number, number];
        };
      }[];
    }

    const resp = await fetchJsonWithTimeout<USGSResp>(url);
    rawEvents = (resp.features || []).map((f) => {
      const coords = f.geometry?.coordinates || [0, 0, 10];
      const lat = coords[1];
      const lng = coords[0];
      const depthKm = Number((coords[2] ?? 10).toFixed(1));
      const mag = Number((f.properties.mag ?? 0).toFixed(1));
      const timeMs = f.properties.time ?? Date.now();
      // Heuristic: shallow tremors (<25 km) in the Himalayan arc (>26.5°N) merit cryo-seismic / debris review
      const cryoDebrisFlag = lat >= 26.5 && depthKm <= 25 && mag >= 3.2;
      return {
        id: f.id,
        title: f.properties.title || `M ${mag} tremor`,
        place: f.properties.place || 'India / Himalayan region',
        magnitude: mag,
        depthKm,
        lat,
        lng,
        timeMs,
        timeLabel: new Date(timeMs).toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata',
        }),
        cryoDebrisFlag,
        url: f.properties.url || 'https://earthquake.usgs.gov/',
      };
    });
    writeCache(cacheKey, rawEvents);
  }

  const events: LiveQuakeEvent[] = rawEvents
    .map((e) => ({
      ...e,
      distanceKm: Math.round(haversineKm(refLat, refLng, e.lat, e.lng)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const nearestDistanceKm = events.length ? events[0].distanceKm : null;
  const maxMagnitude = events.length ? Math.max(...events.map((e) => e.magnitude)) : 0;

  return {
    events,
    nearestDistanceKm,
    maxMagnitude,
    sourceState,
    fetchedAtIso: new Date().toISOString(),
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

/**
 * Batch fetches live Open-Meteo current weather + 24h rain for ALL 12 monitored river basins
 * in a single fast HTTP call.
 */
export async function fetchBatchBasinLiveWeather(
  basins: { id: string; coordinates: [number, number] }[]
): Promise<{ rows: BatchBasinWeather[]; latencyMs: number; fetchedAtIso: string }> {
  const t0 = performance.now();
  const lats = basins.map((b) => b.coordinates[0].toFixed(3)).join(',');
  const lngs = basins.map((b) => b.coordinates[1].toFixed(3)).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,pressure_msl,wind_speed_10m` +
    `&daily=precipitation_sum&hourly=soil_moisture_0_to_7cm&forecast_days=1&timezone=Asia%2FKolkata`;

  interface MultiRespItem {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      precipitation?: number;
      pressure_msl?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      precipitation_sum?: number[];
    };
    hourly?: {
      soil_moisture_0_to_7cm?: (number | null)[];
    };
  }

  const raw = await fetchJsonWithTimeout<MultiRespItem | MultiRespItem[]>(url);
  const arr = Array.isArray(raw) ? raw : [raw];

  const rows: BatchBasinWeather[] = basins.map((b, idx) => {
    const item = arr[idx] || arr[0] || {};
    const soils = item.hourly?.soil_moisture_0_to_7cm || [];
    let lastSoil = 0.24;
    for (let i = soils.length - 1; i >= 0; i--) {
      const v = soils[i];
      if (v !== null && v !== undefined && Number.isFinite(Number(v))) {
        lastSoil = Number(v);
        break;
      }
    }
    return {
      basinId: b.id,
      temperatureC: Number((item.current?.temperature_2m ?? 26).toFixed(1)),
      humidityPct: Math.round(item.current?.relative_humidity_2m ?? 70),
      windKmh: Number((item.current?.wind_speed_10m ?? 10).toFixed(1)),
      pressureHpa: Number((item.current?.pressure_msl ?? 1010).toFixed(1)),
      precipitationNowMm: Number((item.current?.precipitation ?? 0).toFixed(2)),
      rainfall24hMm: Number((item.daily?.precipitation_sum?.[0] ?? 0).toFixed(1)),
      soilMoisturePct: Math.min(100, Math.max(8, Math.round((lastSoil / 0.5) * 100))),
    };
  });

  return {
    rows,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    fetchedAtIso: new Date().toISOString(),
  };
}
