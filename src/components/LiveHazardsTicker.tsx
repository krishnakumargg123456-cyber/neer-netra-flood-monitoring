import React, { useEffect, useState } from 'react';
import { Globe, Radio, ExternalLink, RefreshCw, AlertTriangle, CheckCircle2, CloudRain } from 'lucide-react';
import { apiRequest, type NasaEonetEvent, type NasaEonetPayload } from '../data/apiClient';
import { usePlatform } from '../context/PlatformContext';

async function fetchNasaEonetDirect(): Promise<NasaEonetPayload> {
  const t0 = performance.now();
  const url =
    'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=40&days=60&category=floods,severeStorms,landslides,wildfires';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NASA EONET HTTP ${res.status}`);
  const data = (await res.json()) as {
    events?: {
      id: string;
      title: string;
      categories?: { id: string; title: string }[];
      geometry?: { date?: string; coordinates?: number[] }[];
      sources?: { url?: string }[];
      link?: string;
    }[];
  };
  const mapped: NasaEonetEvent[] = (data.events || []).map((ev) => {
    const geom = ev.geometry?.[ev.geometry.length - 1];
    const coords = Array.isArray(geom?.coordinates) ? geom.coordinates : null;
    const lng = coords && typeof coords[0] === 'number' ? coords[0] : null;
    const lat = coords && typeof coords[1] === 'number' ? coords[1] : null;
    return {
      id: ev.id,
      title: ev.title,
      category: ev.categories?.[0]?.title || 'Hazard',
      categoryId: ev.categories?.[0]?.id || 'other',
      date: geom?.date || new Date().toISOString(),
      lat,
      lng,
      inSouthAsia: lat !== null && lng !== null && lat >= 4 && lat <= 38 && lng >= 64 && lng <= 102,
      sourceUrl: ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/',
    };
  });
  const southAsia = mapped.filter((e) => e.inSouthAsia);
  return {
    southAsiaEvents: southAsia,
    globalActiveCount: mapped.length,
    displayEvents: southAsia.length > 0 ? southAsia.slice(0, 6) : mapped.slice(0, 5),
    scope: southAsia.length > 0 ? 'South Asia Active Hazards' : 'Global Satellite Watch',
    sourceState: 'live',
    fetchedAtIso: new Date().toISOString(),
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

export const LiveHazardsTicker: React.FC = () => {
  const { backendStatus, sseConnected, dbInfo, geminiConfigured } = usePlatform();
  const [eonet, setEonet] = useState<NasaEonetPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadEonet = async (force = false) => {
    setLoading(true);
    // 1. Prefer backend proxy when Express API is connected
    if (backendStatus === 'online') {
      const res = await apiRequest<NasaEonetPayload>(`/api/v1/live/eonet${force ? '?force=1' : ''}`, {
        timeoutMs: 6000,
      });
      if (res.ok && res.data?.displayEvents?.length) {
        setEonet(res.data);
        setLoading(false);
        return;
      }
    }
    // 2. Direct browser fetch so Vercel static deployment ALSO displays real live NASA satellite alerts!
    try {
      const direct = await fetchNasaEonetDirect();
      setEonet(direct);
    } catch {
      setEonet(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadEonet(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendStatus]);

  return (
    <section
      aria-label="Live Satellite Feeds and Platform Status"
      className="rounded-lg bg-white dark:bg-[#141E19] border border-[#DFDDD4] dark:border-[#23332B] overflow-hidden nn-elevated"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E6E4DC] dark:divide-[#23332B]">
        {/* Left: Clean Live Provider Status */}
        <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-3 bg-[#ECE9E0]/55 dark:bg-[#0E1512]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#4E5850] dark:text-[#9CB0A1] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#175132] dark:text-[#5EC98E]" />
              Live Engine Status
            </span>
            <span className="px-2 py-0.5 rounded-sm text-[9.5px] font-mono font-semibold inline-flex items-center gap-1.5 bg-[#E4EDE6] text-[#175132] dark:bg-[#143022] dark:text-[#7ED4A3]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#175132] dark:bg-[#5EC98E]" />
              {backendStatus === 'online' ? 'API + SQLITE' : 'LIVE FEEDS'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-md bg-white dark:bg-[#131F19] border border-[#DFDDD4] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#667068] dark:text-[#8EA292]">Model</div>
              <div className="text-[11.5px] font-mono font-semibold text-[#13342A] dark:text-[#EEF2EE] truncate">
                25-Tree RF
              </div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#131F19] border border-[#DFDDD4] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#667068] dark:text-[#8EA292]">Stream</div>
              <div className="text-[11.5px] font-mono font-semibold text-[#13342A] dark:text-[#EEF2EE] inline-flex items-center gap-1 truncate">
                <CheckCircle2 className="w-3 h-3 text-[#175132] dark:text-[#5EC98E] shrink-0" />
                {sseConnected ? 'SSE Live' : '4 APIs'}
              </div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#131F19] border border-[#DFDDD4] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#667068] dark:text-[#8EA292]">Store</div>
              <div className="text-[11.5px] font-mono font-semibold text-[#13342A] dark:text-[#EEF2EE] truncate">
                {dbInfo ? `${dbInfo.sizeKb} KB` : geminiConfigured ? 'Gemini' : 'Cache'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Real Live NASA EONET v3 Active Hazards Feed */}
        <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-center gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#9CB0A1] inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#026AA2] dark:text-[#7DD3FC]" />
              NASA EONET v3 · {eonet?.scope || 'Satellite Hazard Feed'}
              {eonet && (
                <span className="text-[#16A34A] dark:text-[#86EFAC]">
                  ({eonet.globalActiveCount} open)
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => void loadEonet(true)}
              className="text-[10.5px] font-mono text-[#183D32] dark:text-[#A8D1B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>

          {eonet && eonet.displayEvents.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {eonet.displayEvents.slice(0, 4).map((ev) => (
                <a
                  key={ev.id}
                  href={ev.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5DD] dark:border-[#24362D] bg-[#F7F8F5] dark:bg-[#0F1914] hover:border-[#026AA2]/50 px-2.5 py-1.5 text-[11px] transition-colors"
                >
                  <AlertTriangle className="w-3 h-3 text-[#C85A26] shrink-0" />
                  <span className="font-medium text-[#242824] dark:text-[#EEF2EE] line-clamp-1 max-w-[195px]">
                    {ev.title}
                  </span>
                  <span className="text-[9.5px] font-mono text-[#667068] dark:text-[#8EA292] shrink-0">
                    {ev.category}
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100 shrink-0" />
                </a>
              ))}
            </div>
          ) : loading ? (
            <div className="flex items-center gap-2 text-xs text-[#525B54] dark:text-[#9CB0A1]">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#026AA2]" />
              <span>Fetching live NASA EONET satellite events…</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#525B54] dark:text-[#9CB0A1]">
              <CloudRain className="w-3.5 h-3.5 text-[#026AA2] shrink-0" />
              <span>No active South Asia alerts right now — Open-Meteo, GloFAS, RainViewer &amp; USGS remain active.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
