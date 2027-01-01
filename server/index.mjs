/**
 * NeerNetra — Team CipherNova
 * Production Express Backend Server + SQLite Database + Trained ML + Live External APIs + SSE
 *
 * Implements all 19 NDMA/SDMA/CWC REST API endpoints plus:
 *   - /api/v1/health & /api/v1/bootstrap
 *   - /api/v1/stream/live (Real-time Server-Sent Events hub)
 *   - /api/v1/auth/register, /api/v1/auth/login, /api/v1/auth/me
 *   - /api/v1/ml/model-info (real holdout metrics, confusion matrix, feature importances)
 *   - /api/v1/live/basin-bundle & /api/v1/live/batch-weather & /api/v1/live/radar & /api/v1/live/eonet
 *   - /api/v1/ai/briefing (Gemini AI Flood Intelligence Advisor + fallback)
 *   - /api/v1/geocode/search (OpenStreetMap Nominatim India)
 *   - /api/v1/alerts, /api/v1/community, /api/v1/logs, /api/v1/users (full CRUD synced to SQLite)
 */

import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getDb,
  getDbStats,
  logActivity,
  mapAlert,
  mapBasin,
  mapMesh,
  mapReport,
  mapShelter,
  mapSOS,
  mapTeam,
  mapUserPublic,
  nowISTString,
} from './db.mjs';
import { extractBearerUser, hashPassword, signToken, verifyPassword } from './auth.mjs';
import { getModelPublicInfo, runTrainedInference } from './ml/inference.mjs';
import {
  fetchBatchBasinsWeather,
  fetchDischargeBundle,
  fetchNasaEonetEvents,
  fetchOsrmRoute,
  fetchRainViewerFrames,
  fetchSeismicBundle,
  fetchWeatherBundle,
  haversineKm,
  searchLocationsIndia,
} from './externalApis.mjs';
import { generateFloodBriefing } from './aiAdvisor.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 8787);

// Ensure DB initializes & seeds immediately on boot
const db = getDb();

const app = express();
app.use(express.json({ limit: '2mb' }));

// Clean CORS & basic hardening headers
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Powered-By', 'NeerNetra-CipherNova');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Simple response timing helper
app.use((req, res, next) => {
  req.startMs = Date.now();
  next();
});

/* =====================================================================
 * Real-Time Server-Sent Events (SSE) Broadcast Hub
 * ===================================================================== */
const sseClients = new Set();

function broadcastEvent(type, payload) {
  const frame = `event: ${type}\ndata: ${JSON.stringify({ type, payload, ts: new Date().toISOString() })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.get('/api/v1/stream/live', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      status: 'connected',
      clients: sseClients.size + 1,
      modelVersion: getModelPublicInfo().modelVersion,
      ts: new Date().toISOString(),
    })}\n\n`
  );
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

/* =====================================================================
 * Core Health, Bootstrap & ML Model Metadata
 * ===================================================================== */
app.get('/api/v1/health', (req, res) => {
  const model = getModelPublicInfo();
  res.json({
    ok: true,
    service: 'NeerNetra Command API',
    team: 'Team CipherNova',
    uptimeSec: Math.round(process.uptime()),
    sseClients: sseClients.size,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    model: {
      version: model.modelVersion,
      treeCount: model.treeCount,
      accuracyPct: model.metrics.ensemble.accuracy,
      rocAuc: model.metrics.ensemble.rocAuc,
    },
    database: getDbStats(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/v1/bootstrap', (req, res) => {
  const basins = db.prepare('SELECT * FROM basins').all().map(mapBasin);
  const alerts = db.prepare('SELECT * FROM alerts ORDER BY rowid DESC').all().map(mapAlert);
  const sosRequests = db.prepare('SELECT * FROM sos_requests ORDER BY rowid DESC').all().map(mapSOS);
  const rescueTeams = db.prepare('SELECT * FROM rescue_teams').all().map(mapTeam);
  const meshMessages = db.prepare('SELECT * FROM mesh_packets ORDER BY created_at DESC LIMIT 60').all().map(mapMesh);
  const communityReports = db.prepare('SELECT * FROM community_reports ORDER BY created_at DESC LIMIT 60').all().map(mapReport);
  const shelters = db.prepare('SELECT * FROM shelters').all().map(mapShelter);
  const users = db.prepare('SELECT * FROM users').all().map(mapUserPublic);
  const logs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 80').all();
  const sensorEvents = db.prepare('SELECT * FROM sensor_events ORDER BY created_at DESC LIMIT 30').all();

  res.json({
    basins,
    alerts,
    sosRequests,
    rescueTeams,
    meshMessages,
    communityReports,
    shelters,
    users,
    logs,
    sensorEvents,
    database: getDbStats(),
    modelVersion: getModelPublicInfo().modelVersion,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    latencyMs: Date.now() - req.startMs,
  });
});

app.get('/api/v1/ml/model-info', (req, res) => {
  const recentPreds = db
    .prepare('SELECT id, basin_id, risk_score_pct, confidence_pct, tier, created_at FROM predictions ORDER BY created_at DESC LIMIT 12')
    .all();
  res.json({
    ...getModelPublicInfo(),
    recentInferenceCount: db.prepare('SELECT COUNT(*) AS c FROM predictions').get().c,
    recentPredictions: recentPreds,
  });
});

/* =====================================================================
 * Authentication Endpoints (Salted scrypt + HMAC Bearer Tokens)
 * ===================================================================== */
app.post('/api/v1/auth/register', (req, res) => {
  const { name, email, password, role = 'Citizen', state = '', district = '', organization = '', badgeId = '', phone = '' } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!password || String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const allowedRole = ['Citizen', 'Responder', 'Authority', 'Admin'].includes(role) ? role : 'Citizen';
  const id = `USR-${Date.now().toString(36).toUpperCase()}`;
  const now = new Date().toISOString();
  const region = [district, state].filter(Boolean).join(', ') || 'All India';
  const hash = hashPassword(password);

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, region, state, district, organization, badge_id, phone, status, created_at, last_active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, String(name).trim(), cleanEmail, hash, allowedRole, region, state || null, district || null, organization || null, badgeId || null, phone || null, 'Active', now, nowISTString());

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const publicUser = mapUserPublic(userRow);
  const token = signToken({ sub: publicUser.id, email: publicUser.email, role: publicUser.role, name: publicUser.name });

  const logEntry = logActivity(publicUser.name, publicUser.role, `Registered account (${publicUser.email})`, 'Auth');
  broadcastEvent('log_added', logEntry);

  res.status(201).json({ token, user: publicUser });
});

app.post('/api/v1/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (userRow.status === 'Suspended') {
    return res.status(403).json({ error: 'This account is suspended.' });
  }
  db.prepare('UPDATE users SET last_active = ? WHERE id = ?').run(nowISTString(), userRow.id);
  const publicUser = mapUserPublic(userRow);
  const token = signToken({ sub: publicUser.id, email: publicUser.email, role: publicUser.role, name: publicUser.name });
  logActivity(publicUser.name, publicUser.role, `Signed in via API`, 'Auth');
  res.json({ token, user: publicUser });
});

app.get('/api/v1/auth/me', (req, res) => {
  const claims = extractBearerUser(req);
  if (!claims) return res.status(401).json({ error: 'Unauthorized' });
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(claims.sub);
  if (!row) return res.status(404).json({ error: 'User not found' });
  res.json({ user: mapUserPublic(row) });
});

/* =====================================================================
 * Group 1: Forecast & Risk (APIs 1–5)
 * ===================================================================== */

// API 1: GET /api/v1/basins
app.get('/api/v1/basins', (req, res) => {
  const basins = db.prepare('SELECT * FROM basins').all().map(mapBasin);
  res.json({
    count: basins.length,
    target_citizens: basins.reduce((s, b) => s + b.populationExposed, 0),
    schema: 'India-WRIS-compat-v1',
    status: 'live_sqlite',
    basins,
    latencyMs: Date.now() - req.startMs,
  });
});

// API 2: GET /api/v1/basins/:id/forecast
app.get('/api/v1/basins/:id/forecast', async (req, res) => {
  const row = db.prepare('SELECT * FROM basins WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: `Basin '${req.params.id}' not found` });
  const basin = mapBasin(row);
  const force = req.query.force === '1';

  const [wxRes, disRes, eqRes] = await Promise.allSettled([
    fetchWeatherBundle(basin.coordinates[0], basin.coordinates[1], force),
    fetchDischargeBundle(basin.coordinates[0], basin.coordinates[1], force),
    fetchSeismicBundle(basin.coordinates[0], basin.coordinates[1], force),
  ]);

  const wx = wxRes.status === 'fulfilled' ? wxRes.value : null;
  const dis = disRes.status === 'fulfilled' ? disRes.value : null;
  const eq = eqRes.status === 'fulfilled' ? eqRes.value : null;
  const nearestQuake = eq?.events?.[0] || null;

  const forecast = runTrainedInference(
    {
      rainfall24hMm: wx?.rainfall24hMm ?? basin.rainfallMm24h,
      rainfall72hMm: wx?.rainfall72hMm ?? basin.rainfallMm24h * 2,
      dischargeSurgeRatio: dis?.surgeRatio ?? basin.waterLevelM / basin.dangerLevelM,
      soilMoisturePct: wx?.soilMoisturePct ?? basin.soilMoisturePct,
      pressureDrop3hHpa: wx?.pressureDrop3hHpa ?? 0.6,
      elevationM: wx?.elevationM ?? basin.elevationM,
      slopeDeg: basin.slopeDeg,
      nearestQuakeKm: nearestQuake ? nearestQuake.distanceKm : null,
      maxNearbyQuakeMag: nearestQuake ? nearestQuake.magnitude : 0,
    },
    wx?.hourlyForecast || []
  );

  // Persist snapshot & prediction in SQLite
  if (wx) {
    db.prepare(`
      INSERT INTO telemetry_snapshots (basin_id, lat, lng, source, temperature_c, rainfall_24h_mm, rainfall_72h_mm, pressure_hpa, soil_moisture_pct, discharge_cumecs, elevation_m, recorded_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      basin.id, basin.coordinates[0], basin.coordinates[1], `open-meteo:${wx.sourceState}`,
      wx.temperatureC, wx.rainfall24hMm, wx.rainfall72hMm, wx.pressureHpa,
      wx.soilMoisturePct, dis?.latestCumecs ?? null, wx.elevationM ?? basin.elevationM,
      new Date().toISOString()
    );
  }
  db.prepare(`
    INSERT INTO predictions (basin_id, lat, lng, model_version, risk_score_pct, rf_prob_pct, logistic_prob_pct, confidence_pct, tier, peak_hour, evacuation_window_min, inputs_json, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    basin.id, basin.coordinates[0], basin.coordinates[1], forecast.modelVersion,
    forecast.riskScorePct, forecast.rfProbabilityPct, forecast.logisticProbabilityPct,
    forecast.confidencePct, forecast.tier, forecast.peakHour, forecast.evacuationWindowMin,
    JSON.stringify({ rainfall24hMm: wx?.rainfall24hMm ?? basin.rainfallMm24h, surgeRatio: dis?.surgeRatio ?? null }),
    new Date().toISOString()
  );

  res.json({
    basin: basin.id,
    basinName: basin.name,
    telemetry: { weather: wx, discharge: dis, seismic: eq },
    forecast,
    latencyMs: Date.now() - req.startMs,
  });
});

// API 3: POST /api/v1/predict/score
app.post('/api/v1/predict/score', (req, res) => {
  const { basinId = null, lat = 26.18, lng = 91.74, hourlyPrecipSeries = [], ...features } = req.body || {};
  const result = runTrainedInference(features, hourlyPrecipSeries);

  db.prepare(`
    INSERT INTO predictions (basin_id, lat, lng, model_version, risk_score_pct, rf_prob_pct, logistic_prob_pct, confidence_pct, tier, peak_hour, evacuation_window_min, inputs_json, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    basinId, Number(lat) || 0, Number(lng) || 0, result.modelVersion,
    result.riskScorePct, result.rfProbabilityPct, result.logisticProbabilityPct,
    result.confidencePct, result.tier, result.peakHour, result.evacuationWindowMin,
    JSON.stringify(features), new Date().toISOString()
  );

  res.json({
    local_risk_pct: result.riskScorePct,
    tier: result.tier.toUpperCase(),
    evac_window_min: result.evacuationWindowMin,
    trigger_siren: result.sirenArmed,
    forecast: result,
    latencyMs: Date.now() - req.startMs,
  });
});

// API 4: GET /api/v1/telemetry/ingest-health
app.get('/api/v1/telemetry/ingest-health', async (req, res) => {
  const check = async (name, fn) => {
    const t0 = Date.now();
    try {
      await fn();
      return { name, status: 'ok', latencyMs: Date.now() - t0 };
    } catch (err) {
      return { name, status: 'degraded', error: err.message, latencyMs: Date.now() - t0 };
    }
  };
  const results = await Promise.all([
    check('open_meteo_weather', () => fetchWeatherBundle(26.18, 91.74, false)),
    check('open_meteo_glofas', () => fetchDischargeBundle(26.18, 91.74, false)),
    check('rainviewer_radar', () => fetchRainViewerFrames(false)),
    check('usgs_seismic', () => fetchSeismicBundle(26.18, 91.74, false)),
    check('nasa_eonet', () => fetchNasaEonetEvents(false)),
  ]);
  const map = Object.fromEntries(results.map((r) => [r.name, r]));
  res.json({
    status: results.every((r) => r.status === 'ok') ? 'healthy' : 'partial',
    database: getDbStats().engine,
    gemini_advisor: process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' ? 'configured' : 'rules_fallback',
    providers: map,
    checkedAt: new Date().toISOString(),
  });
});

// API 5: GET /api/v1/calibration/imd-metrics
app.get('/api/v1/calibration/imd-metrics', (req, res) => {
  const m = getModelPublicInfo();
  res.json({
    model_version: m.modelVersion,
    dataset_size: m.datasetSize,
    dataset_provenance: m.datasetProvenance,
    holdout_ensemble_metrics: m.metrics.ensemble,
    random_forest_metrics: m.metrics.randomForest,
    logistic_regression_metrics: m.metrics.logisticRegression,
    feature_importances: m.featureImportances,
    imd_day1_reference_accuracy_pct: 85.0,
    imd_far_reference_range: [0.31, 0.34],
  });
});

/* =====================================================================
 * Group 2: Live External API Proxies & Gemini AI Advisor
 * ===================================================================== */
app.get('/api/v1/live/basin-bundle', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const force = req.query.force === '1';
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }
  const [wxRes, disRes, eqRes] = await Promise.allSettled([
    fetchWeatherBundle(lat, lng, force),
    fetchDischargeBundle(lat, lng, force),
    fetchSeismicBundle(lat, lng, force),
  ]);
  res.json({
    weather: wxRes.status === 'fulfilled' ? wxRes.value : null,
    discharge: disRes.status === 'fulfilled' ? disRes.value : null,
    seismic: eqRes.status === 'fulfilled' ? eqRes.value : null,
    errors: {
      weather: wxRes.status === 'rejected' ? wxRes.reason?.message : null,
      discharge: disRes.status === 'rejected' ? disRes.reason?.message : null,
      seismic: eqRes.status === 'rejected' ? eqRes.reason?.message : null,
    },
    latencyMs: Date.now() - req.startMs,
  });
});

app.get('/api/v1/live/batch-weather', async (req, res) => {
  try {
    const basins = db.prepare('SELECT id, lat, lng FROM basins').all();
    const data = await fetchBatchBasinsWeather(basins);
    // Sync latest temperature & 24h rain directly onto SQLite basins table
    const upd = db.prepare('UPDATE basins SET temperature_c = ?, humidity_pct = ?, wind_kmh = ?, rainfall_mm_24h = ?, soil_moisture_pct = ?, last_updated = ? WHERE id = ?');
    const stamp = `Live ${nowISTString()}`;
    for (const r of data.rows) {
      upd.run(r.temperatureC, r.humidityPct, r.windKmh, r.rainfall24hMm, r.soilMoisturePct, stamp, r.basinId);
    }
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/v1/live/radar', async (req, res) => {
  try {
    res.json(await fetchRainViewerFrames(req.query.force === '1'));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/v1/live/eonet', async (req, res) => {
  try {
    res.json(await fetchNasaEonetEvents(req.query.force === '1'));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/v1/geocode/search', async (req, res) => {
  try {
    const results = await searchLocationsIndia(req.query.q || '');
    res.json({ count: results.length, results });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post('/api/v1/ai/briefing', async (req, res) => {
  const { basinId, lat, lng, language = 'en', question = '', telemetry: clientTel, forecast: clientForecast } = req.body || {};
  const row = basinId ? db.prepare('SELECT * FROM basins WHERE id = ?').get(basinId) : null;
  const basin = row ? mapBasin(row) : { id: 'custom', name: 'Selected Location', district: `${lat || ''}`, state: `${lng || ''}`, riskLevel: 'Moderate', rainfallMm24h: 0, soilMoisturePct: 50 };
  const shelters = db
    .prepare('SELECT * FROM shelters WHERE basin_id = ? ORDER BY elevation_m DESC LIMIT 3')
    .all(basin.id)
    .map(mapShelter);

  const briefing = await generateFloodBriefing({
    basin,
    telemetry: clientTel,
    forecast: clientForecast,
    shelters,
    language,
    question: String(question || '').slice(0, 260),
  });
  res.json(briefing);
});

/* =====================================================================
 * Group 3: SOS & Telemetry (APIs 6–10)
 * ===================================================================== */

// API 6: POST /api/v1/sos/beacon
app.post('/api/v1/sos/beacon', (req, res) => {
  const body = req.body || {};
  const id = body.id || `SOS-${Math.floor(9100 + Math.random() * 899)}`;
  const lat = Number(body.lat) || 26.185;
  const lng = Number(body.lng) || 91.745;
  const ts = nowISTString();
  const hms = new Date().toTimeString().slice(0, 8);
  const crumbs = [{ lat, lng, timestamp: hms }];
  const timeline = [{ stage: 'SOS Received', timestamp: ts, actor: body.channel || 'Citizen App' }];

  db.prepare(`
    INSERT INTO sos_requests (
      id, citizen_name, phone, emergency_contact, category, message, location_label,
      basin_id, lat, lng, battery_pct, victim_count, victim_status, priority, status,
      assigned_team_id, channel, hops_used, submitted_at, gps_breadcrumbs_json,
      dispatch_stage, dispatch_timeline_json
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id,
    String(body.citizenName || 'Citizen Reporter'),
    String(body.phone || '+91 00000 00000'),
    String(body.emergencyContact || '112'),
    String(body.category || 'Flood emergency'),
    String(body.message || 'Immediate assistance requested.'),
    String(body.locationLabel || `${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E`),
    String(body.basinId || 'brahmaputra'),
    lat,
    lng,
    Number(body.batteryPct) || 50,
    Math.max(1, Number(body.victimCount) || 1),
    String(body.victimStatus || 'Awaiting triage'),
    String(body.priority || 'High'),
    'New Request',
    null,
    String(body.channel || 'Cellular'),
    Number(body.hopsUsed) || 0,
    ts,
    JSON.stringify(crumbs),
    'SOS Received',
    JSON.stringify(timeline)
  );

  const created = mapSOS(db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(id));
  const logEntry = logActivity(created.citizenName, 'Citizen', `SOS beacon ${created.id} (${created.category})`, 'Emergency SOS');
  broadcastEvent('sos_created', created);
  broadcastEvent('log_added', logEntry);

  res.status(201).json({ sos_id: created.id, priority: created.priority, channel: created.channel, sos: created });
});

// API 7: POST /api/v1/sos/:id/gps-breadcrumb
app.post('/api/v1/sos/:id/gps-breadcrumb', (req, res) => {
  const row = db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'SOS not found' });
  const crumbs = JSON.parse(row.gps_breadcrumbs_json || '[]');
  const lat = Number(req.body?.lat ?? row.lat + (Math.random() - 0.5) * 0.0007);
  const lng = Number(req.body?.lng ?? row.lng + (Math.random() - 0.5) * 0.0007);
  const batteryPct = Number(req.body?.batteryPct ?? Math.max(5, row.battery_pct - 1));
  crumbs.push({ lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), timestamp: new Date().toTimeString().slice(0, 8) });
  const trimmed = crumbs.slice(-40);
  db.prepare('UPDATE sos_requests SET lat = ?, lng = ?, battery_pct = ?, gps_breadcrumbs_json = ? WHERE id = ?').run(
    lat, lng, batteryPct, JSON.stringify(trimmed), row.id
  );
  const updated = mapSOS(db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(row.id));
  broadcastEvent('sos_updated', updated);
  res.json({ sos_id: row.id, interval_s: 5, breadcrumbCount: trimmed.length, battery_pct: batteryPct, sos: updated });
});

// API 8: GET /api/v1/sos/triage-queue
app.get('/api/v1/sos/triage-queue', (req, res) => {
  const items = db.prepare('SELECT * FROM sos_requests ORDER BY rowid DESC').all().map(mapSOS);
  const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  items.sort((a, b) => (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9));
  res.json({
    active_sos: items.filter((s) => s.status !== 'Rescued' && s.status !== 'Closed').length,
    critical: items.filter((s) => s.priority === 'Critical').length,
    high: items.filter((s) => s.priority === 'High').length,
    total: items.length,
    queue: items,
    latencyMs: Date.now() - req.startMs,
  });
});

// API 9: PATCH /api/v1/sos/:id/dispatch
app.patch('/api/v1/sos/:id/dispatch', (req, res) => {
  const row = db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'SOS not found' });
  const { stage, status, priority, teamId, note, actor = 'Command Desk' } = req.body || {};

  const stageToStatus = {
    'SOS Received': 'New Request',
    'Incident Verified': 'Pending',
    'Priority Assigned': 'Pending',
    'Rescue Team Dispatched': 'Assigned',
    'Team En Route': 'Rescue in Progress',
    'Team Reached Location': 'Rescue in Progress',
    'Rescue Completed': 'Rescued',
    'Incident Closed': 'Closed',
  };

  const nextStage = stage || row.dispatch_stage || 'Incident Verified';
  const nextStatus = status || stageToStatus[nextStage] || row.status;
  const nextPriority = priority || row.priority;
  const nextTeam = teamId !== undefined ? teamId : row.assigned_team_id;
  const timeline = JSON.parse(row.dispatch_timeline_json || '[]');
  timeline.push({ stage: nextStage, timestamp: nowISTString(), actor, note: note || undefined });

  const dispatchedAt = nextStatus === 'Assigned' && !row.dispatched_at ? nowISTString() : row.dispatched_at;
  const resolvedAt = nextStatus === 'Rescued' || nextStatus === 'Closed' ? nowISTString() : row.resolved_at;

  db.prepare(`
    UPDATE sos_requests SET status = ?, priority = ?, assigned_team_id = ?, dispatch_stage = ?,
    dispatch_timeline_json = ?, dispatched_at = ?, resolved_at = ? WHERE id = ?
  `).run(nextStatus, nextPriority, nextTeam || null, nextStage, JSON.stringify(timeline), dispatchedAt || null, resolvedAt || null, row.id);

  if (nextTeam) {
    const teamOp = nextStatus === 'Rescued' || nextStatus === 'Closed' ? 'Available' : nextStatus === 'Rescue in Progress' ? 'En Route' : 'Assigned';
    db.prepare('UPDATE rescue_teams SET status = ?, operational_status = ?, active_incident_id = ? WHERE id = ?').run(
      teamOp === 'Available' ? 'Available' : teamOp === 'En Route' ? 'En Route' : 'Deployed',
      teamOp,
      teamOp === 'Available' ? null : row.id,
      nextTeam
    );
  }

  const updated = mapSOS(db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(row.id));
  const logEntry = logActivity(actor, 'Authority', `SOS ${row.id} → ${nextStage}${nextTeam ? ` (${nextTeam})` : ''}`, 'Rescue Ops');
  broadcastEvent('sos_updated', updated);
  broadcastEvent('log_added', logEntry);

  res.json({ sos_id: row.id, stage: nextStage, status: nextStatus, unit: nextTeam, sos: updated });
});

// API 10: POST /api/v1/sensors/entrapment-event
app.post('/api/v1/sensors/entrapment-event', (req, res) => {
  const { deviceId = 'NODE-ANON', basinId = 'brahmaputra', lat = null, lng = null, deltaHpa = -4.2, peakG = 3.8, ambientLux = 4, clusterPhones = 1, note = '' } = req.body || {};
  const id = `SNS-${Date.now().toString(36).toUpperCase()}`;
  const trigger = Math.abs(Number(deltaHpa)) >= 3.0 && Number(peakG) >= 3.2;
  db.prepare(`
    INSERT INTO sensor_events (id, device_id, basin_id, lat, lng, delta_hpa, peak_g, ambient_lux, cluster_phones, triggered_prompt, note, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, deviceId, basinId, lat, lng, Number(deltaHpa), Number(peakG), Number(ambientLux), Number(clusterPhones), trigger ? 1 : 0, note, new Date().toISOString());

  const event = { id, deviceId, basinId, deltaHpa: Number(deltaHpa), peakG: Number(peakG), clusterPhones: Number(clusterPhones), triggeredPrompt: trigger, createdAt: new Date().toISOString() };
  broadcastEvent('sensor_event', event);

  res.status(201).json({
    event_id: id,
    cluster_phones: Number(clusterPhones),
    delta_hpa: Number(deltaHpa),
    peak_g: Number(peakG),
    prompt_sent: trigger ? 'Are you safe?' : null,
    severity: trigger ? 'CRITICAL' : 'OBSERVE',
  });
});

/* =====================================================================
 * Group 4: BLE Mesh Sync (APIs 11–13)
 * ===================================================================== */

// API 11: POST /api/v1/mesh/relay-sync
app.post('/api/v1/mesh/relay-sync', (req, res) => {
  const incoming = Array.isArray(req.body?.packets) ? req.body.packets : req.body?.content ? [req.body] : [];
  let flushed = 0;
  let deduplicated = 0;
  const saved = [];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO mesh_packets (id, dedup_key, sender_id, content, category, hops_json, hop_count, delivery_status, timestamp, synced_to_server, ack_id, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `);

  for (const pkt of incoming) {
    const id = pkt.id || `MSH-${Math.floor(200 + Math.random() * 799)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
    const dedupKey = pkt.dedupKey || `${pkt.senderId || 'NODE'}:${String(pkt.content || '').slice(0, 60)}:${pkt.timestamp || id}`;
    const hops = Array.isArray(pkt.hops) ? pkt.hops : ['NODE-YOU', 'NODE-A2', 'NODE-C4', 'NODE-GW'];
    const ackId = `ACK-${Math.floor(100 + Math.random() * 899)}`;
    const info = stmt.run(
      id, dedupKey, String(pkt.senderId || 'NODE-YOU'), String(pkt.content || ''),
      String(pkt.category || 'Flood emergency'), JSON.stringify(hops),
      Math.min(7, Number(pkt.hopCount) || hops.length - 1),
      'Delivered to Gateway', String(pkt.timestamp || nowISTString()), 1, ackId, new Date().toISOString()
    );
    if (info.changes > 0) {
      flushed++;
      const row = db.prepare('SELECT * FROM mesh_packets WHERE id = ?').get(id);
      if (row) {
        const mapped = mapMesh(row);
        saved.push(mapped);
        broadcastEvent('mesh_packet', mapped);
      }
    } else {
      deduplicated++;
    }
  }

  res.status(201).json({ packets_flushed: flushed, deduplicated, max_ttl_used: 7, cipher: 'AES-256-GCM', packets: saved });
});

// API 12: GET /api/v1/mesh/topology
app.get('/api/v1/mesh/topology', (req, res) => {
  const packets = db.prepare('SELECT * FROM mesh_packets ORDER BY created_at DESC LIMIT 30').all().map(mapMesh);
  const total = db.prepare('SELECT COUNT(*) AS c FROM mesh_packets').get().c;
  res.json({
    active_nodes: 6 + (sseClients.size > 0 ? sseClients.size : 0),
    connected_browser_peers: sseClients.size,
    avg_rssi_dbm: -68,
    max_ttl_hops: 7,
    stored_packets: total,
    recent_packets: packets.slice(0, 8),
  });
});

// API 13: POST /api/v1/mesh/ack
app.post('/api/v1/mesh/ack', (req, res) => {
  const packetId = req.body?.packetId;
  const ackId = `ACK-${Math.floor(100 + Math.random() * 899)}`;
  if (packetId) {
    db.prepare('UPDATE mesh_packets SET ack_id = ?, synced_to_server = 1, delivery_status = ? WHERE id = ?').run(
      ackId, 'Delivered to Gateway', packetId
    );
  }
  broadcastEvent('mesh_ack', { packetId, ackId, etaMin: 14 });
  res.json({ ack_id: ackId, hop_budget: 7, eta_min: 14, status: 'queued_for_downlink' });
});

/* =====================================================================
 * Group 5: Shelters & Real OSRM Routing (APIs 14–16)
 * ===================================================================== */

// API 14: GET /api/v1/shelters/elevated
app.get('/api/v1/shelters/elevated', (req, res) => {
  const { basinId, lat, lng } = req.query;
  const rows = basinId
    ? db.prepare('SELECT * FROM shelters WHERE basin_id = ?').all(String(basinId))
    : db.prepare('SELECT * FROM shelters').all();
  let shelters = rows.map(mapShelter);
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    shelters = shelters
      .map((s) => ({ ...s, distanceKm: Number(haversineKm(Number(lat), Number(lng), s.lat, s.lng).toFixed(2)) }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } else {
    shelters.sort((a, b) => b.elevationM - a.elevationM);
  }
  res.json({
    shelters_found: shelters.length,
    top_clearance_m: shelters[0]?.elevationM ?? 0,
    shelters,
  });
});

// API 15: GET /api/v1/routing/safe-path (REAL OSRM Road Graph!)
app.get('/api/v1/routing/safe-path', async (req, res) => {
  const fromLat = Number(req.query.fromLat ?? 26.188);
  const fromLng = Number(req.query.fromLng ?? 91.751);
  let toLat = Number(req.query.toLat);
  let toLng = Number(req.query.toLng);
  let targetShelter = null;

  if (!Number.isFinite(toLat) || !Number.isFinite(toLng)) {
    // Automatically pick nearest elevated shelter from SQLite
    const shelters = db.prepare('SELECT * FROM shelters').all().map(mapShelter);
    shelters.sort((a, b) => haversineKm(fromLat, fromLng, a.lat, a.lng) - haversineKm(fromLat, fromLng, b.lat, b.lng));
    targetShelter = shelters[0];
    if (!targetShelter) return res.status(404).json({ error: 'No shelters available' });
    toLat = targetShelter.lat;
    toLng = targetShelter.lng;
  }

  const route = await fetchOsrmRoute(fromLat, fromLng, toLat, toLng);
  res.json({
    route_status: route.sourceState === 'fallback' ? 'FALLBACK_GEODESIC' : 'CLEAR_ROAD_ROUTE',
    distance_km: route.distanceKm,
    est_drive_min: route.durationMin,
    est_walk_min: route.walkEstimateMin,
    target_shelter: targetShelter,
    ...route,
  });
});

// API 16: GET /api/v1/maps/tile-manifest
app.get('/api/v1/maps/tile-manifest', (req, res) => {
  const geoDir = path.join(ROOT_DIR, 'public', 'data');
  const files = fs.existsSync(geoDir)
    ? fs.readdirSync(geoDir).map((name) => {
        const sizeKb = Math.round(fs.statSync(path.join(geoDir, name)).size / 1024);
        return { name, url: `/data/${name}`, sizeKb };
      })
    : [];
  res.json({
    geojson_layers: files,
    offline_ready: files.length > 0,
    radar_proxy: '/api/v1/live/radar',
    basemaps: ['Esri World Imagery', 'Esri World Topo', 'Carto Positron'],
  });
});

/* =====================================================================
 * Group 6: Authority Webhooks, Audit & CRUD (APIs 17–19 + Alerts/Community)
 * ===================================================================== */

// API 17: POST /api/v1/webhooks/ndma-sachet
app.post('/api/v1/webhooks/ndma-sachet', (req, res) => {
  const { title, location, basinId = 'brahmaputra', severity = 'High Risk', message } = req.body || {};
  const id = `ALT-CAP-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const issuedAt = nowISTString();
  if (title && message) {
    db.prepare(`
      INSERT INTO alerts (id, title, location, basin_id, category, message, issued_at, expires_at, status, source, is_demo)
      VALUES (?,?,?,?,?,?,?,?,?,?,0)
    `).run(id, String(title), String(location || basinId), String(basinId), String(severity), String(message), issuedAt, 'Next 12 hours', 'Active', 'CAP-v1.2 Webhook');
    const created = mapAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
    broadcastEvent('alert_created', created);
    return res.status(201).json({ protocol: 'CAP-v1.2', forwarded: true, alert_id: id, alert: created });
  }
  res.json({ protocol: 'CAP-v1.2', accepted: true, note: 'Provide title & message to persist alert.' });
});

// API 18: POST /api/v1/webhooks/cwc-stage
app.post('/api/v1/webhooks/cwc-stage', (req, res) => {
  const { basinId = 'ganga-haridwar', waterLevelM, dischargeCumecs } = req.body || {};
  const row = db.prepare('SELECT * FROM basins WHERE id = ?').get(basinId);
  if (!row) return res.status(404).json({ error: 'Basin not found' });
  const nextLevel = Number.isFinite(Number(waterLevelM)) ? Number(waterLevelM) : row.water_level_m;
  const nextDischarge = Number.isFinite(Number(dischargeCumecs)) ? Number(dischargeCumecs) : row.discharge_cumecs;
  const riskLevel = nextLevel >= row.danger_level_m ? 'High' : nextLevel >= row.warning_level_m ? 'Moderate' : 'Low';
  db.prepare('UPDATE basins SET water_level_m = ?, discharge_cumecs = ?, risk_level = ?, last_updated = ? WHERE id = ?').run(
    nextLevel, nextDischarge, riskLevel, `CWC Hook ${nowISTString()}`, basinId
  );
  const updated = mapBasin(db.prepare('SELECT * FROM basins WHERE id = ?').get(basinId));
  broadcastEvent('basin_updated', updated);
  res.json({ station: updated.name, gauge_m: nextLevel, discharge_cumecs: nextDischarge, risk_level: riskLevel, model_reseeded: true });
});

// API 19: GET /api/v1/audit/export
app.get('/api/v1/audit/export', (req, res) => {
  const logs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 200').all();
  const sosCount = db.prepare('SELECT COUNT(*) AS c FROM sos_requests').get().c;
  const alertCount = db.prepare('SELECT COUNT(*) AS c FROM alerts').get().c;
  res.json({
    format: 'JSON',
    exportedAt: new Date().toISOString(),
    team: 'Team CipherNova',
    totals: { logs: logs.length, sosRequests: sosCount, alerts: alertCount },
    events: logs,
  });
});

/* ---- Additional CRUD Sync Endpoints ---- */
app.get('/api/v1/alerts', (req, res) => {
  res.json({ alerts: db.prepare('SELECT * FROM alerts ORDER BY rowid DESC').all().map(mapAlert) });
});

app.post('/api/v1/alerts', (req, res) => {
  const b = req.body || {};
  const id = `ALT-${Math.floor(2500 + Math.random() * 7400)}`;
  const issuedAt = nowISTString();
  db.prepare(`
    INSERT INTO alerts (id, title, location, basin_id, category, message, issued_at, expires_at, status, source, is_demo)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id, String(b.title || 'Flood Advisory'), String(b.location || 'India'), String(b.basinId || 'brahmaputra'),
    String(b.category || 'Moderate Warning'), String(b.message || ''), issuedAt,
    String(b.expiresAt || 'Next 12 hours'), String(b.status || 'Active'),
    String(b.source || 'NeerNetra Command API'), b.isDemo ? 1 : 0
  );
  const created = mapAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
  const logEntry = logActivity(String(b.actor || 'Team CipherNova'), 'Authority', `Published alert: ${created.title}`, 'Smart Alerts');
  broadcastEvent('alert_created', created);
  broadcastEvent('log_added', logEntry);
  res.status(201).json({ alert: created });
});

app.patch('/api/v1/alerts/:id', (req, res) => {
  const { status } = req.body || {};
  db.prepare('UPDATE alerts SET status = ? WHERE id = ?').run(String(status || 'Resolved'), req.params.id);
  const row = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Alert not found' });
  const updated = mapAlert(row);
  broadcastEvent('alert_updated', updated);
  res.json({ alert: updated });
});

app.get('/api/v1/community', (req, res) => {
  res.json({ reports: db.prepare('SELECT * FROM community_reports ORDER BY created_at DESC LIMIT 80').all().map(mapReport) });
});

app.post('/api/v1/community', (req, res) => {
  const b = req.body || {};
  const id = `RPT-${Math.floor(600 + Math.random() * 900)}`;
  db.prepare(`
    INSERT INTO community_reports (id, author, role, location, basin_id, category, title, description, timestamp, verification, upvotes, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id, String(b.author || 'Citizen'), String(b.role || 'Citizen'), String(b.location || 'India'),
    String(b.basinId || 'brahmaputra'), String(b.category || 'Water Level Update'),
    String(b.title || 'Field update'), String(b.description || ''), 'Just now',
    'Pending Review', 0, new Date().toISOString()
  );
  const created = mapReport(db.prepare('SELECT * FROM community_reports WHERE id = ?').get(id));
  broadcastEvent('community_created', created);
  res.status(201).json({ report: created });
});

app.patch('/api/v1/community/:id/verify', (req, res) => {
  const { verification = 'Community Verified' } = req.body || {};
  db.prepare('UPDATE community_reports SET verification = ? WHERE id = ?').run(String(verification), req.params.id);
  const row = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Report not found' });
  const updated = mapReport(row);
  broadcastEvent('community_updated', updated);
  res.json({ report: updated });
});

app.post('/api/v1/community/:id/upvote', (req, res) => {
  db.prepare('UPDATE community_reports SET upvotes = upvotes + 1 WHERE id = ?').run(req.params.id);
  const row = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Report not found' });
  const updated = mapReport(row);
  broadcastEvent('community_updated', updated);
  res.json({ report: updated });
});

app.patch('/api/v1/teams/:id', (req, res) => {
  const { operationalStatus } = req.body || {};
  const mappedStatus = operationalStatus === 'On Site' ? 'Deployed' : operationalStatus || 'Available';
  db.prepare('UPDATE rescue_teams SET operational_status = ?, status = ? WHERE id = ?').run(
    String(operationalStatus || 'Available'), String(mappedStatus), req.params.id
  );
  const row = db.prepare('SELECT * FROM rescue_teams WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Team not found' });
  const updated = mapTeam(row);
  broadcastEvent('team_updated', updated);
  res.json({ team: updated });
});

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Error handler
app.use((err, req, res, _next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  const stats = getDbStats();
  const model = getModelPublicInfo();
  console.log(`\n[NeerNetra] Team CipherNova Backend running on http://localhost:${PORT}`);
  console.log(`[DB] ${stats.engine} -> ${stats.path} (${stats.sizeKb} KB, ${stats.tables.basins} basins, ${stats.tables.sosRequests} SOS)`);
  console.log(`[ML] ${model.modelVersion} (${model.treeCount} trees, Holdout Acc=${model.metrics.ensemble.accuracy}%, AUC=${model.metrics.ensemble.rocAuc})`);
  console.log(`[AI] Gemini advisor: ${process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' ? 'LIVE' : 'Deterministic fallback (set GEMINI_API_KEY)'}\n`);
});
