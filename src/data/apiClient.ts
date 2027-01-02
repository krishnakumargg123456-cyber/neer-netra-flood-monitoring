/**
 * NeerNetra — Team CipherNova
 * Typed Frontend API Client for the Express + SQLite Backend + SSE Live Stream
 */

const TOKEN_STORAGE_KEY = 'neernetra_api_token_v1';

export const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function getApiToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setApiToken(token: string | null, persist = true): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    if (token) {
      (persist ? localStorage : sessionStorage).setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // ignore storage restrictions
  }
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  latencyMs: number;
  error?: string;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<ApiResult<T>> {
  const { timeoutMs = 8000, headers, ...rest } = options;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  const token = getApiToken();

  try {
    const res = await fetch(resolveApiUrl(path), {
      ...rest,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers || {}),
      },
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const text = await res.text();
    let parsed: T | null = null;
    try {
      parsed = text ? (JSON.parse(text) as T) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const errMsg =
        parsed && typeof parsed === 'object' && 'error' in (parsed as Record<string, unknown>)
          ? String((parsed as Record<string, unknown>).error)
          : `HTTP ${res.status}`;
      return { ok: false, status: res.status, data: parsed, latencyMs, error: errMsg };
    }
    return { ok: true, status: res.status, data: parsed, latencyMs };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    return {
      ok: false,
      status: 0,
      data: null,
      latencyMs,
      error: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export interface DbStatsInfo {
  engine: string;
  path: string;
  sizeKb: number;
  tables: Record<string, number>;
}

export interface MLMetricBlock {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
  brierScore: number;
  confusionMatrix: { tp: number; fp: number; tn: number; fn: number };
  threshold: number;
}

export interface MLModelInfo {
  modelVersion: string;
  trainedAt: string;
  datasetProvenance: string;
  datasetSize: number;
  trainSize: number;
  testSize: number;
  positiveRatePct: number;
  blendWeights: { randomForest: number; logisticRegression: number };
  treeCount: number;
  maxDepth: number;
  features: { name: string; label: string }[];
  featureImportances: { feature: string; label: string; importancePct: number }[];
  metrics: {
    ensemble: MLMetricBlock;
    randomForest: MLMetricBlock;
    logisticRegression: MLMetricBlock;
  };
  recentInferenceCount?: number;
}

export interface AIBriefingResponse {
  mode: 'gemini-live' | 'hydro-rules-fallback';
  model: string;
  headline: string;
  summary: string;
  riskTier: string;
  actions: string[];
  nearestShelter: string | null;
  note?: string;
  generatedAt: string;
}

export interface NasaEonetEvent {
  id: string;
  title: string;
  category: string;
  categoryId: string;
  date: string;
  lat: number | null;
  lng: number | null;
  inSouthAsia: boolean;
  sourceUrl: string;
}

export interface NasaEonetPayload {
  southAsiaEvents: NasaEonetEvent[];
  globalActiveCount: number;
  displayEvents: NasaEonetEvent[];
  scope: string;
  sourceState: 'live' | 'cached';
  fetchedAtIso: string;
  latencyMs: number;
}

export interface OsrmRoutePayload {
  route_status: string;
  distance_km: number;
  est_drive_min: number;
  est_walk_min: number;
  coordinates: [number, number][];
  steps: { instruction: string; distanceM: number }[];
  provider: string;
  sourceState: 'live' | 'cached' | 'fallback';
  latencyMs: number;
  target_shelter?: {
    id: string;
    name: string;
    district: string;
    elevationM: number;
    lat: number;
    lng: number;
  } | null;
}

export type SSEEventHandler = (eventType: string, payload: unknown) => void;

export function subscribeLiveStream(
  onEvent: SSEEventHandler,
  onStatusChange?: (connected: boolean) => void
): () => void {
  if (typeof EventSource === 'undefined') {
    onStatusChange?.(false);
    return () => {};
  }
  const es = new EventSource(resolveApiUrl('/api/v1/stream/live'));
  const eventNames = [
    'connected',
    'sos_created',
    'sos_updated',
    'alert_created',
    'alert_updated',
    'community_created',
    'community_updated',
    'mesh_packet',
    'mesh_ack',
    'sensor_event',
    'basin_updated',
    'team_updated',
    'road_updated',
    'shelter_updated',
    'log_added',
  ];

  es.onopen = () => onStatusChange?.(true);
  es.onerror = () => onStatusChange?.(false);

  const listeners = eventNames.map((name) => {
    const fn = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data);
        onEvent(name, parsed.payload ?? parsed);
      } catch {
        // ignore malformed frame
      }
    };
    es.addEventListener(name, fn);
    return [name, fn] as const;
  });

  return () => {
    listeners.forEach(([name, fn]) => es.removeEventListener(name, fn));
    es.close();
  };
}
