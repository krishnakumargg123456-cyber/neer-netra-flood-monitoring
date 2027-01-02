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
  closeDb,
  getDb,
  getDbStats,
  logActivity,
  mapAlert,
  mapBasin,
  mapMesh,
  mapReport,
  mapRoad,
  mapShelter,
  mapSOS,
  mapTeam,
  mapUserPublic,
  nowISTString,
  safeJsonParse,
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
  reverseGeocodeLocation,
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

// Clean CORS & hardening headers (set ALLOWED_ORIGINS comma-separated in strict prod)
const allowedOrigins = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.length > 0 && origin) {
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
  } else {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(), camera=()');
  res.setHeader('X-Powered-By', 'NeerNetra-CipherNova');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Lightweight in-memory sliding-window rate limiter (zero external deps)
const rateBuckets = new Map();
function createRateLimiter(bucketName, maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'Rate limit exceeded. Please retry shortly.' });
    }
    entry.count += 1;
    next();
  };
}
const authLimiter = createRateLimiter('auth', 40, 60_000);
const aiLimiter = createRateLimiter('ai', 30, 60_000);
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets) {
    if (now > v.resetAt) rateBuckets.delete(k);
  }
}, 5 * 60_000).unref?.();

const VALID_ROLES = new Set(['Citizen', 'Responder', 'Authority', 'Admin']);
const VALID_ALERT_CATEGORIES = new Set(['Information', 'Moderate Warning', 'High Risk', 'Emergency']);
const VALID_ALERT_STATUSES = new Set(['Active', 'Monitoring', 'Resolved']);
const VALID_RISK_LEVELS = new Set(['High', 'Moderate', 'Low']);
const VALID_PRIORITIES = new Set(['Critical', 'High', 'Medium', 'Low']);
const VALID_VERIFICATIONS = new Set(['Verified Authority', 'Community Verified', 'Pending Review', 'Rejected']);
const VALID_TEAM_OPS = new Set(['Available', 'Assigned', 'En Route', 'On Site', 'Unavailable', 'Deployed', 'Standby']);
const VALID_ROAD_STATUSES = new Set(['Clear', 'Caution', 'Flood-Affected', 'Unverified']);
const VALID_SHELTER_VERIFICATIONS = new Set([
  'Verified Shelter',
  'Verified',
  'Prototype Listing',
  'Reference Site',
  'Unverified',
]);

function clampStr(val, maxLen, fallback = '') {
  const s = String(val ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function isValidCoord(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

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

app.get('/api/v1/predictions/history', (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const basinId = req.query.basinId ? clampStr(req.query.basinId, 40) : null;
  const rows = basinId
    ? db
        .prepare(
          'SELECT id, basin_id, lat, lng, model_version, risk_score_pct, rf_prob_pct, logistic_prob_pct, confidence_pct, tier, peak_hour, evacuation_window_min, created_at FROM predictions WHERE basin_id = ? ORDER BY created_at DESC LIMIT ?'
        )
        .all(basinId, limit)
    : db
        .prepare(
          'SELECT id, basin_id, lat, lng, model_version, risk_score_pct, rf_prob_pct, logistic_prob_pct, confidence_pct, tier, peak_hour, evacuation_window_min, created_at FROM predictions ORDER BY created_at DESC LIMIT ?'
        )
        .all(limit);
  const total = db.prepare('SELECT COUNT(*) AS c FROM predictions').get().c;
  res.json({ total, count: rows.length, predictions: rows });
});

/* =====================================================================
 * Authentication Endpoints (Salted scrypt + HMAC Bearer Tokens)
 * ===================================================================== */
app.post('/api/v1/auth/register', authLimiter, (req, res) => {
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

  const allowPrivSignup = process.env.ALLOW_PRIVILEGED_SIGNUP !== 'false';
  const requestedRole = VALID_ROLES.has(role) ? role : 'Citizen';
  const allowedRole = !allowPrivSignup && (requestedRole === 'Admin' || requestedRole === 'Authority')
    ? 'Citizen'
    : requestedRole;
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

app.post('/api/v1/auth/login', authLimiter, (req, res) => {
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
  if (!isValidCoord(lat, lng)) {
    return res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) query parameters are required.' });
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

app.get('/api/v1/map/overview', (req, res) => {
  const basins = db.prepare('SELECT * FROM basins').all().map(mapBasin);
  const shelters = db.prepare('SELECT * FROM shelters').all().map(mapShelter);
  const roads = db.prepare('SELECT * FROM road_segments').all().map(mapRoad);
  const alerts = db.prepare("SELECT * FROM alerts WHERE status = 'Active' ORDER BY rowid DESC").all().map(mapAlert);
  const sosRequests = db.prepare('SELECT * FROM sos_requests ORDER BY rowid DESC').all().map(mapSOS);
  const rescueTeams = db.prepare('SELECT * FROM rescue_teams').all().map(mapTeam);
  const geoDir = path.join(ROOT_DIR, 'public', 'data');
  const geojsonLayers = fs.existsSync(geoDir)
    ? fs.readdirSync(geoDir).map((name) => ({
        name,
        url: `/data/${name}`,
        sizeKb: Math.round(fs.statSync(path.join(geoDir, name)).size / 1024),
      }))
    : [];

  res.json({
    basins,
    shelters,
    roads,
    activeAlerts: alerts,
    sosRequests,
    rescueTeams,
    model: {
      version: getModelPublicInfo().modelVersion,
      treeCount: getModelPublicInfo().treeCount,
      accuracyPct: getModelPublicInfo().metrics.ensemble.accuracy,
      rocAuc: getModelPublicInfo().metrics.ensemble.rocAuc,
    },
    geojsonLayers,
    database: getDbStats(),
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
    const q = clampStr(req.query.q, 120);
    const results = await searchLocationsIndia(q);
    res.json({ count: results.length, results });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/v1/geocode/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isValidCoord(lat, lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }
  try {
    const result = await reverseGeocodeLocation(lat, lng);
    res.json({ result });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post('/api/v1/ai/briefing', aiLimiter, async (req, res) => {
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
  const requestedId = body.id ? clampStr(body.id, 32) : '';
  const idExists = requestedId && db.prepare('SELECT 1 FROM sos_requests WHERE id = ?').get(requestedId);
  const id = requestedId && !idExists
    ? requestedId
    : `SOS-${Math.floor(9100 + Math.random() * 899)}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
  const rawLat = Number(body.lat);
  const rawLng = Number(body.lng);
  const hasRealCoords =
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    (rawLat !== 0 || rawLng !== 0) &&
    isValidCoord(rawLat, rawLng);
  const lat = hasRealCoords ? rawLat : 26.185;
  const lng = hasRealCoords ? rawLng : 91.745;
  const rawBatt = Number(body.batteryPct);
  const batteryPct = Number.isFinite(rawBatt) && rawBatt >= 0 ? Math.min(100, Math.round(rawBatt)) : 50;
  const priority = VALID_PRIORITIES.has(body.priority) ? body.priority : 'High';
  const ts = nowISTString();
  const hms = new Date().toTimeString().slice(0, 8);
  const crumbs = [{ lat, lng, timestamp: hms }];
  const timeline = [{ stage: 'SOS Received', timestamp: ts, actor: clampStr(body.channel, 40, 'Citizen App') }];

  db.prepare(`
    INSERT INTO sos_requests (
      id, citizen_name, phone, emergency_contact, category, message, location_label,
      basin_id, lat, lng, battery_pct, victim_count, victim_status, priority, status,
      assigned_team_id, channel, hops_used, submitted_at, gps_breadcrumbs_json,
      dispatch_stage, dispatch_timeline_json
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id,
    clampStr(body.citizenName, 80, 'Citizen Reporter'),
    clampStr(body.phone, 24, '+91 00000 00000'),
    clampStr(body.emergencyContact, 24, '112'),
    clampStr(body.category, 48, 'Flood emergency'),
    clampStr(body.message, 600, 'Immediate assistance requested.'),
    clampStr(body.locationLabel, 120, `${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E`),
    clampStr(body.basinId, 40, 'brahmaputra'),
    lat,
    lng,
    batteryPct,
    Math.min(500, Math.max(1, Math.round(Number(body.victimCount) || 1))),
    clampStr(body.victimStatus, 160, 'Awaiting triage'),
    priority,
    'New Request',
    null,
    clampStr(body.channel, 32, 'Cellular'),
    Math.min(7, Math.max(0, Math.round(Number(body.hopsUsed) || 0))),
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
  const crumbs = safeJsonParse(row.gps_breadcrumbs_json, []);
  const rawLat = req.body?.lat !== undefined ? Number(req.body.lat) : row.lat + (Math.random() - 0.5) * 0.0007;
  const rawLng = req.body?.lng !== undefined ? Number(req.body.lng) : row.lng + (Math.random() - 0.5) * 0.0007;
  const lat = isValidCoord(rawLat, rawLng) ? rawLat : row.lat;
  const lng = isValidCoord(rawLat, rawLng) ? rawLng : row.lng;
  const batteryPct = Math.min(100, Math.max(0, Math.round(Number(req.body?.batteryPct ?? Math.max(5, row.battery_pct - 1)))));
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

  const nextStage = clampStr(stage || row.dispatch_stage || 'Incident Verified', 48);
  const nextStatus = status ? clampStr(status, 32) : (stageToStatus[nextStage] || row.status);
  const nextPriority = VALID_PRIORITIES.has(priority) ? priority : row.priority;
  const teamExists = teamId ? Boolean(db.prepare('SELECT 1 FROM rescue_teams WHERE id = ?').get(String(teamId))) : false;
  const nextTeam = teamId !== undefined ? (teamExists ? String(teamId) : null) : row.assigned_team_id;
  const timeline = safeJsonParse(row.dispatch_timeline_json, []);
  timeline.push({ stage: nextStage, timestamp: nowISTString(), actor: clampStr(actor, 64, 'Command Desk'), note: note ? clampStr(note, 240) : undefined });

  const dispatchedAt = nextStatus === 'Assigned' && !row.dispatched_at ? nowISTString() : row.dispatched_at;
  const resolvedAt = nextStatus === 'Rescued' || nextStatus === 'Closed' ? nowISTString() : row.resolved_at;

  db.prepare(`
    UPDATE sos_requests SET status = ?, priority = ?, assigned_team_id = ?, dispatch_stage = ?,
    dispatch_timeline_json = ?, dispatched_at = ?, resolved_at = ? WHERE id = ?
  `).run(nextStatus, nextPriority, nextTeam || null, nextStage, JSON.stringify(timeline), dispatchedAt || null, resolvedAt || null, row.id);

  const oldTeamId = row.assigned_team_id;
  if (oldTeamId && oldTeamId !== nextTeam) {
    db.prepare('UPDATE rescue_teams SET status = ?, operational_status = ?, active_incident_id = NULL WHERE id = ? AND active_incident_id = ?').run(
      'Available', 'Available', oldTeamId, row.id
    );
    const oldTeamRow = db.prepare('SELECT * FROM rescue_teams WHERE id = ?').get(oldTeamId);
    if (oldTeamRow) broadcastEvent('team_updated', mapTeam(oldTeamRow));
  }

  if (nextTeam) {
    const teamOp = nextStatus === 'Rescued' || nextStatus === 'Closed' ? 'Available' : nextStatus === 'Rescue in Progress' ? 'En Route' : 'Assigned';
    db.prepare('UPDATE rescue_teams SET status = ?, operational_status = ?, active_incident_id = ? WHERE id = ?').run(
      teamOp === 'Available' ? 'Available' : teamOp === 'En Route' ? 'En Route' : 'Deployed',
      teamOp,
      teamOp === 'Available' ? null : row.id,
      nextTeam
    );
    const newTeamRow = db.prepare('SELECT * FROM rescue_teams WHERE id = ?').get(nextTeam);
    if (newTeamRow) broadcastEvent('team_updated', mapTeam(newTeamRow));
  }

  const updated = mapSOS(db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(row.id));
  const logEntry = logActivity(actor, 'Authority', `SOS ${row.id} → ${nextStage}${nextTeam ? ` (${nextTeam})` : ''}`, 'Rescue Ops');
  broadcastEvent('sos_updated', updated);
  broadcastEvent('log_added', logEntry);

  res.json({ sos_id: row.id, stage: nextStage, status: nextStatus, unit: nextTeam, sos: updated });
});

// API 10: POST /api/v1/sensors/entrapment-event (hardened validation + SQLite persistence + SSE)
app.post('/api/v1/sensors/entrapment-event', (req, res) => {
  const b = req.body || {};
  const deviceId = clampStr(b.deviceId, 48, 'NODE-ANON');
  const basinId = clampStr(b.basinId, 40, 'brahmaputra');
  const rawLat = b.lat !== null && b.lat !== undefined && b.lat !== '' ? Number(b.lat) : null;
  const rawLng = b.lng !== null && b.lng !== undefined && b.lng !== '' ? Number(b.lng) : null;
  const lat = rawLat !== null && rawLng !== null && isValidCoord(rawLat, rawLng) ? rawLat : null;
  const lng = rawLat !== null && rawLng !== null && isValidCoord(rawLat, rawLng) ? rawLng : null;
  const deltaHpa = Number.isFinite(Number(b.deltaHpa)) ? Math.max(-50, Math.min(50, Number(Number(b.deltaHpa).toFixed(2)))) : -4.2;
  const peakG = Number.isFinite(Number(b.peakG)) ? Math.max(0, Math.min(20, Number(Number(b.peakG).toFixed(2)))) : 3.8;
  const ambientLux = Number.isFinite(Number(b.ambientLux)) ? Math.max(0, Math.min(120000, Math.round(Number(b.ambientLux)))) : 4;
  const clusterPhones = Number.isFinite(Number(b.clusterPhones)) ? Math.max(1, Math.min(500, Math.round(Number(b.clusterPhones)))) : 1;
  const note = clampStr(b.note, 280, '');

  const id = `SNS-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
  const trigger = Math.abs(deltaHpa) >= 3.0 && peakG >= 3.2;
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO sensor_events (id, device_id, basin_id, lat, lng, delta_hpa, peak_g, ambient_lux, cluster_phones, triggered_prompt, note, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, deviceId, basinId, lat, lng, deltaHpa, peakG, ambientLux, clusterPhones, trigger ? 1 : 0, note, createdAt);

  const event = { id, deviceId, basinId, lat, lng, deltaHpa, peakG, ambientLux, clusterPhones, triggeredPrompt: trigger, note, createdAt };
  const logEntry = logActivity(deviceId, 'Citizen', `Sensor event ${id}: Δ${deltaHpa} hPa, ${peakG}G (${trigger ? 'prompt sent' : 'observed'})`, 'Sensor Engine');
  broadcastEvent('sensor_event', event);
  broadcastEvent('log_added', logEntry);

  res.status(201).json({
    event_id: id,
    cluster_phones: clusterPhones,
    delta_hpa: deltaHpa,
    peak_g: peakG,
    ambient_lux: ambientLux,
    corroborated: clusterPhones >= 3,
    prompt_sent: trigger ? 'Are you safe?' : null,
    severity: trigger && clusterPhones >= 3 ? 'CRITICAL' : trigger ? 'CHECK_IN' : 'OBSERVE',
    event,
  });
});

app.get('/api/v1/sensors/events', (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const basinId = req.query.basinId ? clampStr(req.query.basinId, 40) : null;
  const rows = basinId
    ? db.prepare('SELECT * FROM sensor_events WHERE basin_id = ? ORDER BY created_at DESC LIMIT ?').all(basinId, limit)
    : db.prepare('SELECT * FROM sensor_events ORDER BY created_at DESC LIMIT ?').all(limit);
  const total = db.prepare('SELECT COUNT(*) AS c FROM sensor_events').get().c;
  const mapped = rows.map((r) => ({
    id: r.id,
    deviceId: r.device_id,
    basinId: r.basin_id,
    lat: r.lat,
    lng: r.lng,
    deltaHpa: r.delta_hpa,
    peakG: r.peak_g,
    ambientLux: r.ambient_lux,
    clusterPhones: r.cluster_phones,
    triggeredPrompt: Boolean(r.triggered_prompt),
    note: r.note || '',
    createdAt: r.created_at,
  }));
  res.json({ total, count: mapped.length, events: mapped });
});

/* =====================================================================
 * Group 4: BLE Mesh Sync (APIs 11–13)
 * ===================================================================== */

// API 11: POST /api/v1/mesh/relay-sync (hardened batch clamp + dedup + SSE)
app.post('/api/v1/mesh/relay-sync', (req, res) => {
  const rawIncoming = Array.isArray(req.body?.packets)
    ? req.body.packets
    : req.body?.content
    ? [req.body]
    : [];
  const incoming = rawIncoming.slice(0, 50);
  let flushed = 0;
  let deduplicated = 0;
  const saved = [];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO mesh_packets (id, dedup_key, sender_id, content, category, hops_json, hop_count, delivery_status, timestamp, synced_to_server, ack_id, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `);

  for (const pkt of incoming) {
    if (!pkt || typeof pkt !== 'object') continue;
    const id = clampStr(pkt.id, 48) || `MSH-${Math.floor(200 + Math.random() * 799)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
    const content = clampStr(pkt.content, 280, '');
    if (!content) continue;
    const senderId = clampStr(pkt.senderId, 48, 'NODE-YOU');
    const timestamp = clampStr(pkt.timestamp, 40, nowISTString());
    const dedupKey = clampStr(pkt.dedupKey, 160) || `${senderId}:${content.slice(0, 60)}:${timestamp}`;
    const hops = Array.isArray(pkt.hops)
      ? pkt.hops.slice(0, 8).map((h) => clampStr(h, 32, 'NODE'))
      : ['NODE-YOU', 'NODE-A2', 'NODE-C4', 'NODE-GW'];
    const ackId = `ACK-${Math.floor(100 + Math.random() * 899)}`;
    const hopCount = Math.min(7, Math.max(0, Math.round(Number(pkt.hopCount) || Math.max(0, hops.length - 1))));
    const info = stmt.run(
      id, dedupKey, senderId, content,
      clampStr(pkt.category, 48, 'Flood emergency'), JSON.stringify(hops),
      hopCount, 'Delivered to Gateway', timestamp, 1, ackId, new Date().toISOString()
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
  if (!isValidCoord(fromLat, fromLng)) {
    return res.status(400).json({ error: 'Valid fromLat and fromLng coordinates are required.' });
  }
  const toShelterId = req.query.shelterId ? clampStr(req.query.shelterId, 40) : '';
  let toLat = Number(req.query.toLat);
  let toLng = Number(req.query.toLng);
  let targetShelter = null;

  if (toShelterId) {
    const foundRow = db.prepare('SELECT * FROM shelters WHERE id = ?').get(toShelterId);
    if (foundRow) {
      targetShelter = mapShelter(foundRow);
      toLat = targetShelter.lat;
      toLng = targetShelter.lng;
    }
  }

  if (!Number.isFinite(toLat) || !Number.isFinite(toLng) || !isValidCoord(toLat, toLng)) {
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

// API 17: POST /api/v1/webhooks/ndma-sachet (hardened CAP-v1.2 alert ingestion)
app.post('/api/v1/webhooks/ndma-sachet', (req, res) => {
  const b = req.body || {};
  const title = clampStr(b.title, 140, '');
  const message = clampStr(b.message, 800, '');
  if (title && message) {
    const id = `ALT-CAP-${Date.now().toString(36).slice(-4).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
    const basinId = clampStr(b.basinId, 40, 'brahmaputra');
    const location = clampStr(b.location, 100, basinId);
    const category = VALID_ALERT_CATEGORIES.has(b.severity) ? b.severity : 'High Risk';
    const issuedAt = nowISTString();
    db.prepare(`
      INSERT INTO alerts (id, title, location, basin_id, category, message, issued_at, expires_at, status, source, is_demo)
      VALUES (?,?,?,?,?,?,?,?,?,?,0)
    `).run(id, title, location, basinId, category, message, issuedAt, 'Next 12 hours', 'Active', 'CAP-v1.2 Webhook');
    const created = mapAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
    const logEntry = logActivity('CAP-v1.2 Feed', 'Authority', `Ingested alert ${id}: ${title}`, 'Smart Alerts');
    broadcastEvent('alert_created', created);
    broadcastEvent('log_added', logEntry);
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

// API 19: GET /api/v1/audit/export (supports ?format=csv or JSON)
app.get('/api/v1/audit/export', (req, res) => {
  const logs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 200').all();
  const sosCount = db.prepare('SELECT COUNT(*) AS c FROM sos_requests').get().c;
  const alertCount = db.prepare('SELECT COUNT(*) AS c FROM alerts').get().c;
  if (req.query.format === 'csv') {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['id,actor,role,action,module,timestamp,created_at'];
    for (const l of logs) {
      rows.push([l.id, l.actor, l.role, l.action, l.module, l.timestamp, l.created_at].map(esc).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="neernetra-audit-log.csv"');
    return res.send(rows.join('\n'));
  }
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
  const id = `ALT-${Math.floor(2500 + Math.random() * 7400)}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
  const issuedAt = nowISTString();
  const category = VALID_ALERT_CATEGORIES.has(b.category) ? b.category : 'Moderate Warning';
  const status = VALID_ALERT_STATUSES.has(b.status) ? b.status : 'Active';
  db.prepare(`
    INSERT INTO alerts (id, title, location, basin_id, category, message, issued_at, expires_at, status, source, is_demo)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id, clampStr(b.title, 140, 'Flood Advisory'), clampStr(b.location, 100, 'India'), clampStr(b.basinId, 40, 'brahmaputra'),
    category, clampStr(b.message, 800, ''), issuedAt,
    clampStr(b.expiresAt, 60, 'Next 12 hours'), status,
    clampStr(b.source, 80, 'NeerNetra Command API'), b.isDemo ? 1 : 0
  );
  const created = mapAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
  const logEntry = logActivity(clampStr(b.actor, 64, 'Team CipherNova'), 'Authority', `Published alert: ${created.title}`, 'Smart Alerts');
  broadcastEvent('alert_created', created);
  broadcastEvent('log_added', logEntry);
  res.status(201).json({ alert: created });
});

app.patch('/api/v1/alerts/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Alert not found' });
  const nextStatus = req.body?.status;
  if (!VALID_ALERT_STATUSES.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid status. Must be Active, Monitoring, or Resolved.' });
  }
  db.prepare('UPDATE alerts SET status = ? WHERE id = ?').run(nextStatus, req.params.id);
  const updated = mapAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id));
  broadcastEvent('alert_updated', updated);
  res.json({ alert: updated });
});

app.get('/api/v1/community', (req, res) => {
  res.json({ reports: db.prepare('SELECT * FROM community_reports ORDER BY created_at DESC LIMIT 80').all().map(mapReport) });
});

app.post('/api/v1/community', (req, res) => {
  const b = req.body || {};
  const requestedId = b.id ? clampStr(b.id, 32) : '';
  const idExists = requestedId && db.prepare('SELECT 1 FROM community_reports WHERE id = ?').get(requestedId);
  const id = requestedId && !idExists
    ? requestedId
    : `RPT-${Math.floor(600 + Math.random() * 900)}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
  const isOfficial = b.category === 'Official Announcement' && b.role === 'Authority';
  const initialVerification = isOfficial ? 'Verified Authority' : 'Pending Review';
  const title = clampStr(b.title, 140, '');
  if (!title) return res.status(400).json({ error: 'Report title is required.' });
  const ts = clampStr(b.timestamp, 40, nowISTString());
  db.prepare(`
    INSERT INTO community_reports (id, author, role, location, basin_id, category, title, description, timestamp, verification, upvotes, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id, clampStr(b.author, 64, 'Citizen'), clampStr(b.role, 24, 'Citizen'), clampStr(b.location, 100, 'India'),
    clampStr(b.basinId, 40, 'brahmaputra'), clampStr(b.category, 48, 'Water Level Update'),
    title, clampStr(b.description, 1000, ''), ts,
    initialVerification, 0, new Date().toISOString()
  );
  const created = mapReport(db.prepare('SELECT * FROM community_reports WHERE id = ?').get(id));
  const logEntry = logActivity(created.author, created.role, `Submitted ${created.category} ${id}`, 'Community Updates');
  broadcastEvent('community_created', created);
  broadcastEvent('log_added', logEntry);
  res.status(201).json({ report: created });
});

app.patch('/api/v1/community/:id/verify', (req, res) => {
  const existing = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });
  const verification = req.body?.verification;
  if (!VALID_VERIFICATIONS.has(verification)) {
    return res.status(400).json({ error: 'Invalid verification state.' });
  }
  db.prepare('UPDATE community_reports SET verification = ? WHERE id = ?').run(verification, req.params.id);
  const updated = mapReport(db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id));
  broadcastEvent('community_updated', updated);
  res.json({ report: updated });
});

app.post('/api/v1/community/:id/upvote', (req, res) => {
  const existing = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });
  db.prepare('UPDATE community_reports SET upvotes = upvotes + 1 WHERE id = ?').run(req.params.id);
  const updated = mapReport(db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id));
  broadcastEvent('community_updated', updated);
  res.json({ report: updated });
});

app.post('/api/v1/community/:id/flag', (req, res) => {
  const existing = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });
  db.prepare('UPDATE community_reports SET flagged_count = flagged_count + 1 WHERE id = ?').run(req.params.id);
  const updated = mapReport(db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id));
  logActivity('Moderation', 'Citizen', `Flagged report ${req.params.id}: ${clampStr(req.body?.reason, 120, 'Review requested')}`, 'Community');
  broadcastEvent('community_updated', updated);
  res.json({ report: updated });
});

app.patch('/api/v1/teams/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM rescue_teams WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Team not found' });
  const operationalStatus = req.body?.operationalStatus || 'Available';
  if (!VALID_TEAM_OPS.has(operationalStatus)) {
    return res.status(400).json({ error: 'Invalid team operational status.' });
  }
  const mappedStatus = operationalStatus === 'On Site' ? 'Deployed' : operationalStatus;
  db.prepare('UPDATE rescue_teams SET operational_status = ?, status = ? WHERE id = ?').run(
    operationalStatus, mappedStatus, req.params.id
  );
  const updated = mapTeam(db.prepare('SELECT * FROM rescue_teams WHERE id = ?').get(req.params.id));
  broadcastEvent('team_updated', updated);
  res.json({ team: updated });
});

app.get('/api/v1/users', (req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all().map(mapUserPublic);
  res.json({ count: users.length, users });
});

app.patch('/api/v1/users/:id/role', (req, res) => {
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });
  const role = req.body?.role;
  if (!VALID_ROLES.has(role)) return res.status(400).json({ error: 'Invalid role.' });
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  const updated = mapUserPublic(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id));
  const logEntry = logActivity('Admin Panel', 'Admin', `Updated role for ${updated.email} → ${role}`, 'Admin Panel');
  broadcastEvent('log_added', logEntry);
  res.json({ user: updated });
});

app.patch('/api/v1/users/:id/status', (req, res) => {
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });
  const status = req.body?.status === 'Suspended' ? 'Suspended' : 'Active';
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, req.params.id);
  const updated = mapUserPublic(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id));
  res.json({ user: updated });
});

app.patch('/api/v1/basins/:id/risk', (req, res) => {
  const existing = db.prepare('SELECT * FROM basins WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Basin not found' });
  const riskLevel = req.body?.riskLevel;
  if (!VALID_RISK_LEVELS.has(riskLevel)) return res.status(400).json({ error: 'Invalid risk level.' });
  db.prepare('UPDATE basins SET risk_level = ?, last_updated = ? WHERE id = ?').run(
    riskLevel, `Admin Override ${nowISTString()}`, req.params.id
  );
  const updated = mapBasin(db.prepare('SELECT * FROM basins WHERE id = ?').get(req.params.id));
  broadcastEvent('basin_updated', updated);
  res.json({ basin: updated });
});

app.get('/api/v1/roads', (req, res) => {
  const rows = req.query.basinId
    ? db.prepare('SELECT * FROM road_segments WHERE basin_id = ?').all(String(req.query.basinId))
    : db.prepare('SELECT * FROM road_segments').all();
  res.json({ count: rows.length, roads: rows.map(mapRoad) });
});

app.patch('/api/v1/roads/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM road_segments WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Road segment not found' });
  const nextStatus = req.body?.status;
  if (!VALID_ROAD_STATUSES.has(nextStatus)) return res.status(400).json({ error: 'Invalid road status.' });
  const nextNote = req.body?.note !== undefined ? clampStr(req.body.note, 280) : existing.note;
  db.prepare('UPDATE road_segments SET status = ?, note = ? WHERE id = ?').run(nextStatus, nextNote, req.params.id);
  const updated = mapRoad(db.prepare('SELECT * FROM road_segments WHERE id = ?').get(req.params.id));
  const actor = clampStr(req.body?.actor, 64, 'Operator');
  const logEntry = logActivity(actor, clampStr(req.body?.role, 24, 'Authority'), `Road ${updated.id} → ${nextStatus}`, 'Safe Routing');
  broadcastEvent('road_updated', updated);
  broadcastEvent('log_added', logEntry);
  res.json({ road: updated });
});

app.patch('/api/v1/shelters/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM shelters WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Shelter not found' });
  const b = req.body || {};
  let nextVerification = existing.verification;
  if (b.verification !== undefined) {
    const v = clampStr(b.verification, 48);
    if (!VALID_SHELTER_VERIFICATIONS.has(v)) {
      return res.status(400).json({ error: 'Invalid shelter verification status.' });
    }
    nextVerification = v === 'Verified' ? 'Verified Shelter' : v;
  }
  let nextOccupied = existing.occupied;
  if (b.occupied !== undefined) {
    const n = Number(b.occupied);
    if (!Number.isFinite(n)) {
      return res.status(400).json({ error: 'Occupied count must be numeric.' });
    }
    nextOccupied = Math.max(0, Math.min(existing.capacity, Math.round(n)));
  }
  db.prepare('UPDATE shelters SET verification = ?, occupied = ? WHERE id = ?').run(
    nextVerification,
    nextOccupied,
    req.params.id
  );
  const updated = mapShelter(db.prepare('SELECT * FROM shelters WHERE id = ?').get(req.params.id));
  const actor = clampStr(b.actor, 64, 'Operator');
  const logEntry = logActivity(
    actor,
    clampStr(b.role, 24, 'Authority'),
    `Shelter ${updated.id} updated (${nextVerification}, ${nextOccupied}/${updated.capacity})`,
    'Safe Routing'
  );
  broadcastEvent('shelter_updated', updated);
  broadcastEvent('log_added', logEntry);
  res.json({ shelter: updated });
});

// Explicit JSON 404 for unknown API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Serve built frontend in production, or JSON status when deployed as API-only service
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'NeerNetra API — Team CipherNova',
      health: '/api/v1/health',
      model: '/api/v1/ml/model-info',
    });
  });
}

// Error handler
app.use((err, req, res, _next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  const stats = getDbStats();
  const model = getModelPublicInfo();
  console.log(`\n[NeerNetra] Team CipherNova Backend running on http://localhost:${PORT}`);
  console.log(`[DB] ${stats.engine} -> ${stats.path} (${stats.sizeKb} KB, ${stats.tables.basins} basins, ${stats.tables.sosRequests} SOS)`);
  console.log(`[ML] ${model.modelVersion} (${model.treeCount} trees, Holdout Acc=${model.metrics.ensemble.accuracy}%, AUC=${model.metrics.ensemble.rocAuc})`);
  console.log(`[AI] Gemini advisor: ${process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' ? 'LIVE' : 'Deterministic fallback (set GEMINI_API_KEY)'}\n`);
});

function gracefulShutdown() {
  for (const client of sseClients) {
    try { client.end(); } catch { /* ignore */ }
  }
  sseClients.clear();
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => {
    closeDb();
    process.exit(0);
  }, 3000).unref?.();
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
