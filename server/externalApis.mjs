/**
 * NeerNetra — Team CipherNova
 * Server-Side Live External API Aggregator with Persistent SQLite TTL Caching
 *
 * Real zero-key public APIs integrated:
 *  1. Open-Meteo Weather & 72h Forecast (temperature, precip, pressure, soil moisture)
 *  2. Open-Meteo Flood / Copernicus GloFAS (satellite river discharge past 7d + 14d forecast)
 *  3. Open-Meteo Elevation (Copernicus GLO-90 DEM)
 *  4. RainViewer Precipitation Radar API (live radar tile frames)
 *  5. USGS Earthquake Hazards API (M2.5+ India & Himalayan arc)
 *  6. NASA EONET v3 Natural Events API (live South Asia floods, storms, landslides)
 *  7. OSRM Public Road Routing API (real evacuation road geometry & travel duration)
 *  8. OpenStreetMap Nominatim Geocoding API (search any Indian village/city/district)
 */

import { readApiCache, readApiCacheStale, writeApiCache } from './db.mjs';

const TIMEOUT_MS = 9000;
const USER_AGENT = 'NeerNetra-CipherNova/2.1 (flood-early-warning-platform)';

async function fetchJson(url, extraHeaders = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...extraHeaders,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function haversineKm(lat1, lng1, lat2, lng2) {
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

export async function fetchWeatherBundle(lat, lng, force = false) {
  const key = `wx:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  if (!force) {
    const hit = readApiCache(key);
    if (hit) return { ...hit, sourceState: 'cached' };
  }

  const t0 = Date.now();
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,pressure_msl,wind_speed_10m` +
    `&hourly=precipitation,pressure_msl,soil_moisture_0_to_7cm` +
    `&past_days=1&forecast_days=3&timezone=Asia%2FKolkata`;
  const elevUrl = `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}`;

  try {
    const [wxData, elevData] = await Promise.all([
      fetchJson(wxUrl),
      fetchJson(elevUrl).catch(() => null),
    ]);

    const times = wxData.hourly?.time || [];
    const precips = wxData.hourly?.precipitation || [];
    const pressures = wxData.hourly?.pressure_msl || [];
    const soils = wxData.hourly?.soil_moisture_0_to_7cm || [];

    let nowIdx = Math.min(24, Math.max(0, times.length - 72));
    const currentIso = String(wxData.current?.time || '');
    if (currentIso) {
      const exact = times.indexOf(`${currentIso.slice(0, 13)}:00`);
      if (exact >= 0) nowIdx = exact;
    }

    const past24Slice = precips.slice(Math.max(0, nowIdx - 24), nowIdx);
    const rainfall24hMm = Number(
      past24Slice.reduce((sum, v) => sum + (Number(v) || 0), 0).toFixed(1)
    );

    const hourlyForecast = times.slice(nowIdx, nowIdx + 72).map((iso, i) => {
      const idx = nowIdx + i;
      const p = Number(precips[idx]) || 0;
      const pr = Number(pressures[idx]) || Number(wxData.current?.pressure_msl) || 1010;
      const smRaw = Number(soils[idx]);
      const smPct =
        Number.isFinite(smRaw) && soils[idx] !== null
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
    const currentPressure =
      Number(wxData.current?.pressure_msl) || hourlyForecast[0]?.pressureHpa || 1010;
    const pPlus3 =
      hourlyForecast[Math.min(3, Math.max(0, hourlyForecast.length - 1))]?.pressureHpa ??
      currentPressure;
    const pMinus3 = Number(pressures[Math.max(0, nowIdx - 3)]) || currentPressure;
    const pressureDrop3hHpa = Number(Math.max(0, pMinus3 - currentPressure, currentPressure - pPlus3).toFixed(1));

    const bundle = {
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
      latencyMs: Math.max(1, Date.now() - t0),
    };

    writeApiCache(key, bundle, 5 * 60 * 1000);
    return bundle;
  } catch (err) {
    const stale = readApiCacheStale(key);
    if (stale) return { ...stale, sourceState: 'cached', warning: err.message };
    throw err;
  }
}

export async function fetchDischargeBundle(lat, lng, force = false) {
  const key = `fl:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  if (!force) {
    const hit = readApiCache(key);
    if (hit) return { ...hit, sourceState: 'cached' };
  }

  const t0 = Date.now();
  const url =
    `https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&daily=river_discharge&past_days=7&forecast_days=14`;

  try {
    const data = await fetchJson(url);
    const times = data.daily?.time || [];
    const vals = data.daily?.river_discharge || [];
    const todayStr = new Date().toISOString().slice(0, 10);

    const points = times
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
      .filter(Boolean);

    if (points.length === 0) throw new Error('No GloFAS cell at coordinates');

    const observed = points.filter((p) => !p.isForecast);
    const forecast = points.filter((p) => p.isForecast);
    const baseSlice = observed.length > 0 ? observed : points.slice(0, 7);
    const baselineMeanCumecs = Number(
      (baseSlice.reduce((s, p) => s + p.dischargeCumecs, 0) / Math.max(1, baseSlice.length)).toFixed(1)
    );
    const latestCumecs = (observed[observed.length - 1] || points[0]).dischargeCumecs;
    const peakForecastCumecs = Number(
      Math.max(latestCumecs, ...(forecast.length ? forecast : points).map((p) => p.dischargeCumecs)).toFixed(1)
    );
    const surgeRatio = Number((peakForecastCumecs / Math.max(1, baselineMeanCumecs)).toFixed(2));

    const bundle = {
      points,
      latestCumecs,
      baselineMeanCumecs,
      peakForecastCumecs,
      surgeRatio,
      sourceState: 'live',
      fetchedAtIso: new Date().toISOString(),
      latencyMs: Math.max(1, Date.now() - t0),
    };
    writeApiCache(key, bundle, 15 * 60 * 1000);
    return bundle;
  } catch (err) {
    const stale = readApiCacheStale(key);
    if (stale) return { ...stale, sourceState: 'cached', warning: err.message };
    throw err;
  }
}

export async function fetchSeismicBundle(refLat = 26.18, refLng = 91.74, force = false) {
  const key = 'usgs:india:7d';
  let rawEvents = !force ? readApiCache(key) : null;
  let sourceState = rawEvents ? 'cached' : 'live';
  const t0 = Date.now();

  if (!rawEvents) {
    try {
      const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const url =
        `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
        `&starttime=${encodeURIComponent(start)}` +
        `&minlatitude=6&maxlatitude=38&minlongitude=68&maxlongitude=98` +
        `&minmagnitude=2.5&orderby=time&limit=25`;
      const resp = await fetchJson(url);
      rawEvents = (resp.features || []).map((f) => {
        const coords = f.geometry?.coordinates || [0, 0, 10];
        const lat = coords[1];
        const lng = coords[0];
        const depthKm = Number((coords[2] ?? 10).toFixed(1));
        const mag = Number((f.properties?.mag ?? 0).toFixed(1));
        const timeMs = f.properties?.time ?? Date.now();
        return {
          id: f.id,
          title: f.properties?.title || `M ${mag} tremor`,
          place: f.properties?.place || 'India / Himalayan region',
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
          cryoDebrisFlag: lat >= 26.5 && depthKm <= 25 && mag >= 3.2,
          url: f.properties?.url || 'https://earthquake.usgs.gov/',
        };
      });
      writeApiCache(key, rawEvents, 5 * 60 * 1000);
    } catch (err) {
      const stale = readApiCacheStale(key);
      if (stale) {
        rawEvents = stale;
        sourceState = 'cached';
      } else {
        throw err;
      }
    }
  }

  const events = rawEvents
    .map((e) => ({ ...e, distanceKm: Math.round(haversineKm(refLat, refLng, e.lat, e.lng)) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    events,
    nearestDistanceKm: events.length ? events[0].distanceKm : null,
    maxMagnitude: events.length ? Math.max(...events.map((e) => e.magnitude)) : 0,
    sourceState,
    fetchedAtIso: new Date().toISOString(),
    latencyMs: Math.max(1, Date.now() - t0),
  };
}

/**
 * Fetches REAL active natural hazard events from NASA EONET v3 API (floods, severe storms, landslides)
 * filtered to South Asia bounding box.
 */
export async function fetchNasaEonetEvents(force = false) {
  const key = 'nasa:eonet:sasia';
  if (!force) {
    const hit = readApiCache(key);
    if (hit) return { ...hit, sourceState: 'cached' };
  }

  const t0 = Date.now();
  const url =
    'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=40&days=60&category=floods,severeStorms,landslides,wildfires';

  try {
    const data = await fetchJson(url);
    const allEvents = data.events || [];
    const mapped = allEvents.map((ev) => {
      const geom = ev.geometry?.[ev.geometry.length - 1];
      const coords = Array.isArray(geom?.coordinates) ? geom.coordinates : null;
      const lng = coords && typeof coords[0] === 'number' ? coords[0] : null;
      const lat = coords && typeof coords[1] === 'number' ? coords[1] : null;
      const inSouthAsia =
        lat !== null && lng !== null && lat >= 4 && lat <= 38 && lng >= 64 && lng <= 102;
      return {
        id: ev.id,
        title: ev.title,
        category: ev.categories?.[0]?.title || 'Hazard',
        categoryId: ev.categories?.[0]?.id || 'other',
        date: geom?.date || new Date().toISOString(),
        lat,
        lng,
        inSouthAsia,
        sourceUrl: ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/',
      };
    });

    const southAsia = mapped.filter((e) => e.inSouthAsia);
    const result = {
      southAsiaEvents: southAsia,
      globalActiveCount: mapped.length,
      displayEvents: southAsia.length > 0 ? southAsia.slice(0, 8) : mapped.slice(0, 6),
      scope: southAsia.length > 0 ? 'South Asia Active Hazards' : 'Global Active Satellite Events',
      sourceState: 'live',
      fetchedAtIso: new Date().toISOString(),
      latencyMs: Math.max(1, Date.now() - t0),
    };
    writeApiCache(key, result, 15 * 60 * 1000);
    return result;
  } catch (err) {
    const stale = readApiCacheStale(key);
    if (stale) return { ...stale, sourceState: 'cached', warning: err.message };
    throw err;
  }
}

export async function fetchRainViewerFrames(force = false) {
  const key = 'rainviewer:maps';
  if (!force) {
    const hit = readApiCache(key);
    if (hit) return { ...hit, sourceState: 'cached' };
  }
  const t0 = Date.now();
  try {
    const data = await fetchJson('https://api.rainviewer.com/public/weather-maps.json');
    const host = data.host || 'https://tilecache.rainviewer.com';
    const past = (data.radar?.past || []).slice(-6).map((f) => ({
      time: f.time,
      path: f.path,
      tileUrl: `${host}${f.path}/256/{z}/{x}/{y}/4/1_1.png`,
      timeLabel: new Date(f.time * 1000).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }),
    }));
    const result = {
      host,
      frames: past,
      latest: past[past.length - 1] || null,
      sourceState: 'live',
      fetchedAtIso: new Date().toISOString(),
      latencyMs: Math.max(1, Date.now() - t0),
    };
    writeApiCache(key, result, 3 * 60 * 1000);
    return result;
  } catch (err) {
    const stale = readApiCacheStale(key);
    if (stale) return { ...stale, sourceState: 'cached', warning: err.message };
    throw err;
  }
}

export async function fetchBatchBasinsWeather(basins) {
  const key = 'wx:batch:all12';
  const hit = readApiCache(key);
  if (hit) return { ...hit, sourceState: 'cached' };

  const t0 = Date.now();
  const lats = basins.map((b) => b.lat.toFixed(3)).join(',');
  const lngs = basins.map((b) => b.lng.toFixed(3)).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,pressure_msl,wind_speed_10m` +
    `&daily=precipitation_sum&hourly=soil_moisture_0_to_7cm&forecast_days=1&timezone=Asia%2FKolkata`;

  const raw = await fetchJson(url);
  const arr = Array.isArray(raw) ? raw : [raw];
  const rows = basins.map((b, idx) => {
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

  const payload = {
    rows,
    latencyMs: Math.max(1, Date.now() - t0),
    fetchedAtIso: new Date().toISOString(),
    sourceState: 'live',
  };
  writeApiCache(key, payload, 4 * 60 * 1000);
  return payload;
}

export async function reverseGeocodeLocation(lat, lng) {
  const key = `rev:${lat.toFixed(3)}:${lng.toFixed(3)}`;
  const hit = readApiCache(key);
  if (hit) return hit;

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=14&addressdetails=1`;
  const data = await fetchJson(url);
  if (data && !data.error) {
    writeApiCache(key, data, 60 * 60 * 1000);
    return data;
  }
  return null;
}

/**
 * Real road-network evacuation routing via OSRM public router
 */
export async function fetchOsrmRoute(fromLat, fromLng, toLat, toLng) {
  const key = `osrm:${fromLat.toFixed(3)}:${fromLng.toFixed(3)}:${toLat.toFixed(3)}:${toLng.toFixed(3)}`;
  const hit = readApiCache(key);
  if (hit) return { ...hit, sourceState: 'cached' };

  const t0 = Date.now();
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${fromLng.toFixed(5)},${fromLat.toFixed(5)};${toLng.toFixed(5)},${toLat.toFixed(5)}` +
    `?overview=full&geometries=geojson&steps=true`;

  try {
    const data = await fetchJson(url);
    const route = data.routes?.[0];
    if (!route) throw new Error('No road route returned');
    const coordsLatLng = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
    const steps = (route.legs?.[0]?.steps || []).slice(0, 8).map((s) => ({
      instruction: s.maneuver?.type ? `${s.maneuver.type} ${s.name || ''}`.trim() : s.name || 'Continue',
      distanceM: Math.round(s.distance || 0),
    }));
    const result = {
      distanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round((route.duration || 0) / 60)),
      walkEstimateMin: Math.max(2, Math.round(((route.distance || 0) / 1000 / 4.5) * 60)),
      coordinates: coordsLatLng,
      steps,
      provider: 'OSRM OpenStreetMap Road Graph',
      sourceState: 'live',
      latencyMs: Math.max(1, Date.now() - t0),
    };
    writeApiCache(key, result, 30 * 60 * 1000);
    return result;
  } catch (err) {
    // Graceful direct-line fallback clearly marked as fallback
    const distKm = Number(haversineKm(fromLat, fromLng, toLat, toLng).toFixed(2));
    return {
      distanceKm: distKm,
      durationMin: Math.max(2, Math.round((distKm / 28) * 60)),
      walkEstimateMin: Math.max(3, Math.round((distKm / 4.2) * 60)),
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng],
      ],
      steps: [{ instruction: 'Direct geodesic bearing (road router unreachable)', distanceM: Math.round(distKm * 1000) }],
      provider: 'Haversine Offline Fallback',
      sourceState: 'fallback',
      warning: err.message,
      latencyMs: Math.max(1, Date.now() - t0),
    };
  }
}

export async function searchLocationsIndia(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const key = `nom:${q.toLowerCase()}`;
  const hit = readApiCache(key);
  if (hit) return hit;

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=6&addressdetails=1&q=${encodeURIComponent(q)}`;
  const raw = await fetchJson(url);
    const results = (raw || []).map((r) => ({
    place_id: r.place_id,
    display_name: r.display_name,
    label: r.display_name,
    name: r.name || r.address?.city || r.address?.town || r.address?.county || q,
    shortName: r.name || r.address?.city || r.address?.town || r.address?.county || q,
    type: r.type,
    addresstype: r.addresstype,
    boundingbox: r.boundingbox,
    state: r.address?.state || '',
    district: r.address?.state_district || r.address?.county || '',
    address: r.address || {},
    lat: String(r.lat),
    lon: String(r.lon),
    lng: Number(r.lon),
  }));
  writeApiCache(key, results, 60 * 60 * 1000);
  return results;
}
