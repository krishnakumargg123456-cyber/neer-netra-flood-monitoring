# NeerNetra — Team CipherNova · Full-Stack Setup Guide

## Architecture Overview

NeerNetra now ships as a complete **full-stack flood intelligence & offline response platform**:

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Leaflet + Recharts
- **Backend API**: Express 4 (`server/index.mjs`) implementing **all 19 `/api/v1/*` REST endpoints**, auth, SSE live event streaming, and external API caching proxies
- **Database**: Embedded persistent **SQLite (WAL mode)** via Node.js built-in `node:sqlite` (`server/neernetra.db`) — **zero external DB setup required!**
- **Trained ML Model**: `NeerNetra-HydroRF-v2.1` (`server/ml/train-model.mjs` + `server/ml/inference.mjs`):
  - **25-tree Random Forest (Gini impurity, depth 6)** blended with **L2-regularized Logistic Regression** (0.72 / 0.28)
  - Trained on a reproducible 3,600-sample calibrated Indian Monsoon Hydrological Benchmark (`server/ml/training-dataset.csv`)
  - Holdout Test Metrics (`720` samples): **86.81% Accuracy · 86.46% Precision · 91.63% Recall · 88.97% F1 · 0.939 ROC-AUC · 0.0921 Brier Score**
  - Includes `server/ml/train_rf_lstm.py` to retrain with scikit-learn whenever real IMD/CWC CSV logs are available
- **Real Live External APIs Integrated (Zero-Key)**:
  1. **Open-Meteo Weather & 72h Forecast** (rain, temp, wind, pressure, soil moisture)
  2. **Open-Meteo Flood / Copernicus GloFAS** (satellite river discharge past 7d + 14d forecast)
  3. **Open-Meteo Elevation (Copernicus GLO-90 DEM)**
  4. **RainViewer Precipitation Radar** (live animated radar frames)
  5. **USGS Earthquake Hazards GeoJSON** (M2.5+ India & Himalayan tremors)
  6. **NASA EONET v3 Natural Events API** (live South Asia floods, severe storms, landslides)
  7. **OSRM OpenStreetMap Road Routing** (live road geometry & ETA to nearest elevated shelter)
  8. **OpenStreetMap Nominatim Geocoding** (India village/city/district search)
- **Optional Gemini AI Advisor** (`@google/genai`): `/api/v1/ai/briefing` generates bilingual (English/Hindi) flood action briefings grounded in live basin telemetry. Without a key, it runs a deterministic hydrological rules engine automatically.

---

## Quick Start (Local Machine)

**Prerequisites**: Node.js **v22.5+** (recommended **v24+**, verified on `v24.21.0`).

```bash
npm install
npm run train:ml     # Optional — model-artifact.json is already pre-trained
npm run dev:full     # Runs Express API (:8787) + Vite Frontend (:3000) together
```

Open **http://localhost:3000** in your browser.

### Production Build & Single-Port Server

```bash
npm run build
npm start            # Express serves built dist/ + all /api/v1/* endpoints on :8787
```

---

## Seeded Demo Accounts (SQLite, salted scrypt hashed)

| Role | Email | Default Password |
|---|---|---|
| Admin | `admin@ciphernova.example` | `CipherNova#2026` |
| Authority | `authority@ciphernova.example` | `CipherNova#2026` |
| Responder | `responder@ciphernova.example` | `CipherNova#2026` |
| Citizen | `citizen@ciphernova.example` | `CipherNova#2026` |

*(Override via `SEED_DEFAULT_PASSWORD` before first DB creation. Set `SESSION_SECRET` in production.)*

---

## Optional Enhancements (Your Manual Steps)

1. **Enable Live Gemini AI Briefings**
   - Copy `.env.example` → `.env`
   - Get a free API key from Google AI Studio (`https://aistudio.google.com/apikey`)
   - Set `GEMINI_API_KEY="your_key_here"` and restart `npm run dev:full`
   - The AI Briefing card badge automatically switches from `Hydro Rules` → **`GEMINI LIVE`**.

2. **Retrain ML Model on Real IMD / CWC / India-WRIS CSV Data**
   - Export historical station rainfall, discharge, soil saturation, elevation, and flood occurrence flags into CSV matching `server/ml/training-dataset.csv` columns.
   - Run: `pip install pandas numpy scikit-learn joblib && python server/ml/train_rf_lstm.py --csv your_data.csv`
   - Or swap the dataset inside `server/ml/train-model.mjs` and run `npm run train:ml`.

3. **Upgrade SQLite → Managed PostgreSQL / Supabase (for Multi-Instance Cloud Hosting)**
   - Local SQLite (`server/neernetra.db`) works great on a single VPS / Render persistent disk / Railway volume / Fly.io volume.
   - If deploying on stateless serverless platforms (e.g., Vercel Functions), migrate the tables in `server/db.mjs` to **Supabase Postgres** (schema is standard SQL).

4. **One-Command Cloud Deployment**
   - **Render / Railway / Fly.io**: Set Build Command `npm install && npm run build`, Start Command `npm start`, attach a persistent volume at `/app/server` for `neernetra.db`, and add `GEMINI_API_KEY` + `SESSION_SECRET` env vars.
   - **Note**: Vercel static hosting alone won't run `server/index.mjs`; deploy the backend to Render/Railway/Fly.io and point frontend `/api` proxy if hosting separately.
