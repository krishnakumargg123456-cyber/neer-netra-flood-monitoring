/**
 * NeerNetra — Team CipherNova
 * Embedded SQLite Database Layer (Node.js built-in node:sqlite, zero native build step)
 * Persists all platform entities, telemetry snapshots, ML predictions, mesh packets & API cache.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  SEED_ALERTS,
  SEED_BASINS,
  SEED_COMMUNITY_REPORTS,
  SEED_LOGS,
  SEED_MESH_MESSAGES,
  SEED_RESCUE_TEAMS,
  SEED_ROADS,
  SEED_SHELTERS,
  SEED_SOS_REQUESTS,
} from './seedData.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.NEERNETRA_DB_PATH || path.join(__dirname, 'neernetra.db');

let dbInstance = null;

function hashPasswordSync(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  migrate(db);
  seedIfEmpty(db);
  dbInstance = db;
  return db;
}

export function getDbStats() {
  const db = getDb();
  const count = (tbl) => db.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get().c;
  const sizeBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
  return {
    engine: 'SQLite (node:sqlite WAL)',
    path: path.basename(DB_PATH),
    sizeKb: Math.round(sizeBytes / 1024),
    tables: {
      users: count('users'),
      basins: count('basins'),
      alerts: count('alerts'),
      sosRequests: count('sos_requests'),
      rescueTeams: count('rescue_teams'),
      meshPackets: count('mesh_packets'),
      sensorEvents: count('sensor_events'),
      communityReports: count('community_reports'),
      shelters: count('shelters'),
      predictions: count('predictions'),
      telemetrySnapshots: count('telemetry_snapshots'),
      activityLogs: count('activity_logs'),
      apiCache: count('api_cache'),
    },
  };
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Citizen',
      region TEXT DEFAULT 'All India',
      state TEXT,
      district TEXT,
      organization TEXT,
      badge_id TEXT,
      phone TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      last_active TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS basins (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      risk_level TEXT NOT NULL,
      water_level_m REAL NOT NULL,
      danger_level_m REAL NOT NULL,
      warning_level_m REAL NOT NULL,
      rainfall_mm_24h REAL NOT NULL,
      weather_condition TEXT NOT NULL,
      temperature_c REAL NOT NULL,
      wind_kmh REAL NOT NULL,
      humidity_pct REAL NOT NULL,
      discharge_cumecs REAL NOT NULL,
      elevation_m REAL NOT NULL,
      soil_moisture_pct REAL NOT NULL,
      slope_deg REAL NOT NULL,
      population_exposed INTEGER NOT NULL,
      last_updated TEXT NOT NULL,
      river_path_json TEXT NOT NULL,
      polygon_radius_km REAL NOT NULL,
      historical_peak_m REAL NOT NULL,
      historical_peak_year INTEGER NOT NULL,
      stations_count INTEGER NOT NULL,
      status_note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS telemetry_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      basin_id TEXT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      source TEXT NOT NULL,
      temperature_c REAL,
      rainfall_24h_mm REAL,
      rainfall_72h_mm REAL,
      pressure_hpa REAL,
      soil_moisture_pct REAL,
      discharge_cumecs REAL,
      elevation_m REAL,
      payload_json TEXT,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      basin_id TEXT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      model_version TEXT NOT NULL,
      risk_score_pct REAL NOT NULL,
      rf_prob_pct REAL NOT NULL,
      logistic_prob_pct REAL NOT NULL,
      confidence_pct INTEGER NOT NULL,
      tier TEXT NOT NULL,
      peak_hour INTEGER,
      evacuation_window_min INTEGER,
      inputs_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      location TEXT NOT NULL,
      basin_id TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      status TEXT NOT NULL,
      source TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS rescue_teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      base_location TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      status TEXT NOT NULL,
      operational_status TEXT,
      personnel INTEGER NOT NULL,
      boats INTEGER NOT NULL,
      active_incident_id TEXT
    );

    CREATE TABLE IF NOT EXISTS sos_requests (
      id TEXT PRIMARY KEY,
      citizen_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      emergency_contact TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      location_label TEXT NOT NULL,
      basin_id TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      battery_pct INTEGER NOT NULL,
      victim_count INTEGER NOT NULL,
      victim_status TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      assigned_team_id TEXT,
      channel TEXT NOT NULL,
      hops_used INTEGER DEFAULT 0,
      submitted_at TEXT NOT NULL,
      gps_breadcrumbs_json TEXT NOT NULL,
      dispatch_stage TEXT,
      dispatch_timeline_json TEXT,
      dispatched_at TEXT,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS mesh_packets (
      id TEXT PRIMARY KEY,
      dedup_key TEXT UNIQUE,
      sender_id TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      hops_json TEXT NOT NULL,
      hop_count INTEGER NOT NULL,
      delivery_status TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      synced_to_server INTEGER NOT NULL DEFAULT 1,
      cipher TEXT DEFAULT 'AES-256-GCM',
      ack_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sensor_events (
      id TEXT PRIMARY KEY,
      device_id TEXT,
      basin_id TEXT,
      lat REAL,
      lng REAL,
      delta_hpa REAL NOT NULL,
      peak_g REAL NOT NULL,
      ambient_lux REAL,
      cluster_phones INTEGER DEFAULT 1,
      triggered_prompt INTEGER DEFAULT 0,
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shelters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      district TEXT NOT NULL,
      basin_id TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      capacity INTEGER NOT NULL,
      occupied INTEGER NOT NULL,
      elevation_m REAL NOT NULL,
      amenities_json TEXT NOT NULL,
      contact TEXT NOT NULL,
      verification TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS road_segments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      basin_id TEXT NOT NULL,
      status TEXT NOT NULL,
      coordinates_json TEXT NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS community_reports (
      id TEXT PRIMARY KEY,
      author TEXT NOT NULL,
      role TEXT NOT NULL,
      location TEXT NOT NULL,
      basin_id TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      verification TEXT NOT NULL,
      upvotes INTEGER NOT NULL DEFAULT 0,
      flagged_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      role TEXT NOT NULL,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_cache (
      cache_key TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sos_status ON sos_requests(status);
    CREATE INDEX IF NOT EXISTS idx_alerts_basin ON alerts(basin_id);
    CREATE INDEX IF NOT EXISTS idx_pred_created ON predictions(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_telemetry_basin ON telemetry_snapshots(basin_id, recorded_at DESC);
  `);
}

function seedIfEmpty(db) {
  const now = new Date().toISOString();

  if (db.prepare('SELECT COUNT(*) AS c FROM basins').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO basins (
        id, name, state, district, lat, lng, risk_level, water_level_m, danger_level_m,
        warning_level_m, rainfall_mm_24h, weather_condition, temperature_c, wind_kmh,
        humidity_pct, discharge_cumecs, elevation_m, soil_moisture_pct, slope_deg,
        population_exposed, last_updated, river_path_json, polygon_radius_km,
        historical_peak_m, historical_peak_year, stations_count, status_note
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const b of SEED_BASINS) {
      stmt.run(
        b.id, b.name, b.state, b.district, b.lat, b.lng, b.riskLevel, b.waterLevelM,
        b.dangerLevelM, b.warningLevelM, b.rainfallMm24h, b.weatherCondition,
        b.temperatureC, b.windKmh, b.humidityPct, b.dischargeCumecs, b.elevationM,
        b.soilMoisturePct, b.slopeDeg, b.populationExposed, b.lastUpdated,
        JSON.stringify(b.riverPath), b.polygonRadiusKm, b.historicalPeakM,
        b.historicalPeakYear, b.stationsCount, b.statusNote
      );
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM users').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, region, organization, status, created_at, last_active)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `);
    const demoPass = hashPasswordSync(process.env.SEED_DEFAULT_PASSWORD || 'CipherNova#2026');
    const seedUsers = [
      ['USR-01', 'Team CipherNova (Admin)', 'admin@ciphernova.example', 'Admin', 'All India', 'Team CipherNova'],
      ['USR-02', 'Dr. Kavita Sharma', 'authority@ciphernova.example', 'Authority', 'Assam', 'SDMA Assam'],
      ['USR-03', 'Commandant R. Verma', 'responder@ciphernova.example', 'Responder', 'Bihar', 'NDRF 9th Bn'],
      ['USR-04', 'Priyanka Nair', 'citizen@ciphernova.example', 'Citizen', 'Uttarakhand', 'Community Member'],
    ];
    for (const [id, name, email, role, region, org] of seedUsers) {
      stmt.run(id, name, email, demoPass, role, region, org, 'Active', now, 'Active');
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM alerts').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO alerts (id, title, location, basin_id, category, message, issued_at, expires_at, status, source, is_demo)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const a of SEED_ALERTS) {
      stmt.run(a.id, a.title, a.location, a.basinId, a.category, a.message, a.issuedAt, a.expiresAt, a.status, a.source, a.isDemo ? 1 : 0);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM rescue_teams').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO rescue_teams (id, name, unit, base_location, lat, lng, status, operational_status, personnel, boats, active_incident_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const t of SEED_RESCUE_TEAMS) {
      stmt.run(t.id, t.name, t.unit, t.baseLocation, t.lat, t.lng, t.status, t.status === 'Deployed' ? 'On Site' : t.status, t.personnel, t.boats, t.activeIncidentId);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM sos_requests').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO sos_requests (
        id, citizen_name, phone, emergency_contact, category, message, location_label,
        basin_id, lat, lng, battery_pct, victim_count, victim_status, priority, status,
        assigned_team_id, channel, hops_used, submitted_at, gps_breadcrumbs_json,
        dispatch_stage, dispatch_timeline_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const s of SEED_SOS_REQUESTS) {
      stmt.run(
        s.id, s.citizenName, s.phone, s.emergencyContact, s.category, s.message,
        s.locationLabel, s.basinId, s.lat, s.lng, s.batteryPct, s.victimCount,
        s.victimStatus, s.priority, s.status, s.assignedTeamId, s.channel,
        s.hopsUsed || 0, s.submittedAt, JSON.stringify(s.gpsBreadcrumbs),
        s.dispatchStage || 'SOS Received', JSON.stringify(s.dispatchTimeline || [])
      );
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM mesh_packets').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO mesh_packets (id, dedup_key, sender_id, content, category, hops_json, hop_count, delivery_status, timestamp, synced_to_server, ack_id, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const m of SEED_MESH_MESSAGES) {
      stmt.run(
        m.id, `seed-${m.id}`, m.senderId, m.content, m.category, JSON.stringify(m.hops),
        m.hopCount, m.deliveryStatus, m.timestamp, m.syncedToServer ? 1 : 0, m.ackId, now
      );
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM shelters').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO shelters (id, name, district, basin_id, lat, lng, capacity, occupied, elevation_m, amenities_json, contact, verification)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const sh of SEED_SHELTERS) {
      stmt.run(sh.id, sh.name, sh.district, sh.basinId, sh.lat, sh.lng, sh.capacity, sh.occupied, sh.elevationM, JSON.stringify(sh.amenities), sh.contact, sh.verification);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM road_segments').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO road_segments (id, name, basin_id, status, coordinates_json, note)
      VALUES (?,?,?,?,?,?)
    `);
    for (const r of SEED_ROADS) {
      stmt.run(r.id, r.name, r.basinId, r.status, JSON.stringify(r.coordinates), r.note);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM community_reports').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO community_reports (id, author, role, location, basin_id, category, title, description, timestamp, verification, upvotes, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (const r of SEED_COMMUNITY_REPORTS) {
      stmt.run(r.id, r.author, r.role, r.location, r.basinId, r.category, r.title, r.description, r.timestamp, r.verification, r.upvotes, now);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM activity_logs').get().c === 0) {
    const stmt = db.prepare(`
      INSERT INTO activity_logs (id, actor, role, action, module, timestamp, created_at)
      VALUES (?,?,?,?,?,?,?)
    `);
    for (const l of SEED_LOGS) {
      stmt.run(l.id, l.actor, l.role, l.action, l.module, l.timestamp, now);
    }
  }
}

/* ---------- Row Mappers ---------- */

export function safeJsonParse(raw, fallback = []) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}

export function mapRoad(row) {
  return {
    id: row.id,
    name: row.name,
    basinId: row.basin_id,
    status: row.status,
    coordinates: safeJsonParse(row.coordinates_json, []),
    note: row.note,
  };
}

export function mapBasin(row) {
  return {
    id: row.id,
    name: row.name,
    state: row.state,
    district: row.district,
    coordinates: [row.lat, row.lng],
    riskLevel: row.risk_level,
    waterLevelM: row.water_level_m,
    dangerLevelM: row.danger_level_m,
    warningLevelM: row.warning_level_m,
    rainfallMm24h: row.rainfall_mm_24h,
    weatherCondition: row.weather_condition,
    temperatureC: row.temperature_c,
    windKmh: row.wind_kmh,
    humidityPct: row.humidity_pct,
    dischargeCumecs: row.discharge_cumecs,
    elevationM: row.elevation_m,
    soilMoisturePct: row.soil_moisture_pct,
    slopeDeg: row.slope_deg,
    populationExposed: row.population_exposed,
    lastUpdated: row.last_updated,
    riverPath: safeJsonParse(row.river_path_json, []),
    polygonRadiusKm: row.polygon_radius_km,
    historicalPeakM: row.historical_peak_m,
    historicalPeakYear: row.historical_peak_year,
    stationsCount: row.stations_count,
    statusNote: row.status_note,
  };
}

export function mapAlert(row) {
  return {
    id: row.id,
    title: row.title,
    location: row.location,
    basinId: row.basin_id,
    category: row.category,
    message: row.message,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    status: row.status,
    source: row.source,
    isDemo: Boolean(row.is_demo),
  };
}

export function mapTeam(row) {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    baseLocation: row.base_location,
    lat: row.lat,
    lng: row.lng,
    status: row.status,
    operationalStatus: row.operational_status || row.status,
    personnel: row.personnel,
    boats: row.boats,
    activeIncidentId: row.active_incident_id || undefined,
  };
}

export function mapSOS(row) {
  return {
    id: row.id,
    citizenName: row.citizen_name,
    phone: row.phone,
    emergencyContact: row.emergency_contact,
    category: row.category,
    message: row.message,
    locationLabel: row.location_label,
    basinId: row.basin_id,
    lat: row.lat,
    lng: row.lng,
    batteryPct: row.battery_pct,
    victimCount: row.victim_count,
    victimStatus: row.victim_status,
    priority: row.priority,
    status: row.status,
    assignedTeamId: row.assigned_team_id || undefined,
    channel: row.channel,
    hopsUsed: row.hops_used || 0,
    submittedAt: row.submitted_at,
    gpsBreadcrumbs: safeJsonParse(row.gps_breadcrumbs_json, []),
    dispatchStage: row.dispatch_stage || undefined,
    dispatchTimeline: safeJsonParse(row.dispatch_timeline_json, []),
    dispatchedAt: row.dispatched_at || undefined,
    resolvedAt: row.resolved_at || undefined,
  };
}

export function mapMesh(row) {
  return {
    id: row.id,
    senderId: row.sender_id,
    content: row.content,
    category: row.category,
    hops: safeJsonParse(row.hops_json, []),
    hopCount: row.hop_count,
    deliveryStatus: row.delivery_status,
    timestamp: row.timestamp,
    syncedToServer: Boolean(row.synced_to_server),
    ackId: row.ack_id || undefined,
  };
}

export function mapShelter(row) {
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    basinId: row.basin_id,
    lat: row.lat,
    lng: row.lng,
    capacity: row.capacity,
    occupied: row.occupied,
    elevationM: row.elevation_m,
    amenities: safeJsonParse(row.amenities_json, []),
    contact: row.contact,
    verification: row.verification,
  };
}

export function mapReport(row) {
  return {
    id: row.id,
    author: row.author,
    role: row.role,
    location: row.location,
    basinId: row.basin_id,
    category: row.category,
    title: row.title,
    description: row.description,
    timestamp: row.timestamp,
    verification: row.verification,
    upvotes: row.upvotes,
    flaggedCount: row.flagged_count || 0,
  };
}

export function mapUserPublic(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    region: row.region || row.state || 'All India',
    state: row.state || undefined,
    district: row.district || undefined,
    organization: row.organization || undefined,
    badgeId: row.badge_id || undefined,
    phone: row.phone || undefined,
    status: row.status,
    lastActive: row.last_active,
    createdAt: row.created_at,
  };
}

export function readApiCache(key) {
  const db = getDb();
  const row = db.prepare('SELECT payload_json, expires_at FROM api_cache WHERE cache_key = ?').get(key);
  if (!row) return null;
  if (Date.now() > row.expires_at) return null;
  try {
    return JSON.parse(row.payload_json);
  } catch {
    return null;
  }
}

export function readApiCacheStale(key) {
  const db = getDb();
  const row = db.prepare('SELECT payload_json FROM api_cache WHERE cache_key = ?').get(key);
  if (!row) return null;
  try {
    return JSON.parse(row.payload_json);
  } catch {
    return null;
  }
}

export function writeApiCache(key, data, ttlMs) {
  const db = getDb();
  db.prepare(`
    INSERT INTO api_cache (cache_key, payload_json, expires_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(cache_key) DO UPDATE SET
      payload_json = excluded.payload_json,
      expires_at = excluded.expires_at,
      updated_at = excluded.updated_at
  `).run(key, JSON.stringify(data), Date.now() + ttlMs, new Date().toISOString());
}

export function logActivity(actor, role, action, moduleName) {
  const db = getDb();
  const id = `LOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`;
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} IST`;
  db.prepare(`
    INSERT INTO activity_logs (id, actor, role, action, module, timestamp, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, actor, role, action, moduleName, ts, now.toISOString());
  return { id, actor, role, action, module: moduleName, timestamp: ts };
}

export function nowISTString() {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}
