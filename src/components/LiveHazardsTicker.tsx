import React, { useEffect, useState } from 'react';
import { Globe, Database, Radio, ExternalLink, RefreshCw, AlertTriangle } from 'lucide-react';
import { apiRequest, type NasaEonetPayload } from '../data/apiClient';
import { usePlatform } from '../context/PlatformContext';

export const LiveHazardsTicker: React.FC = () => {
  const { backendStatus, sseConnected, dbInfo, geminiConfigured } = usePlatform();
  const [eonet, setEonet] = useState<NasaEonetPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const loadEonet = async (force = false) => {
    setLoading(true);
    const res = await apiRequest<NasaEonetPayload>(`/api/v1/live/eonet${force ? '?force=1' : ''}`, {
      timeoutMs: 6500,
    });
    if (res.ok && res.data) {
      setEonet(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadEonet(false);
  }, []);

  return (
    <section
      aria-label="Backend Infrastructure and Live Satellite Events"
      className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#DCE0D8] dark:border-[#24362D] shadow-xs overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E7E8E1] dark:divide-[#24362D]">
        {/* Left: Real Stack Health Strip */}
        <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-3 bg-[#FAFAF7] dark:bg-[#0F1914]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#9CB0A1] inline-flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#183D32] dark:text-[#86EFAC]" />
              Platform Runtime Status
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold inline-flex items-center gap-1 ${
                backendStatus === 'online'
                  ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#143022] dark:text-[#86EFAC]'
                  : 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#2B2415] dark:text-[#FCD34D]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendStatus === 'online' ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                }`}
              />
              {backendStatus === 'online' ? 'API CONNECTED' : 'STANDALONE CACHE'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-left">
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] text-[#667068] dark:text-[#8EA292]">Database</div>
              <div className="text-xs font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                {dbInfo ? `SQLite ${dbInfo.sizeKb}KB` : 'Local Sync'}
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] text-[#667068] dark:text-[#8EA292]">Live Stream</div>
              <div className="text-xs font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1">
                <Radio className={`w-3 h-3 ${sseConnected ? 'text-[#16A34A]' : 'text-[#9CA3AF]'}`} />
                {sseConnected ? 'SSE ON' : 'Standby'}
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-2.5 py-2">
              <div className="text-[9.5px] text-[#667068] dark:text-[#8EA292]">AI Advisor</div>
              <div className="text-xs font-mono font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                {geminiConfigured ? 'Gemini Live' : 'Hydro Rules'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: NASA EONET v3 Live Active Hazards Feed */}
        <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#9CB0A1] inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#026AA2] dark:text-[#7DD3FC]" />
              NASA EONET v3 · {eonet?.scope || 'Satellite Hazard Feed'}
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
                  className="group inline-flex items-center gap-2 rounded-lg border border-[#E2E5DD] dark:border-[#24362D] bg-[#F7F8F5] dark:bg-[#0F1914] hover:border-[#026AA2]/50 px-2.5 py-1.5 text-[11px] transition-colors"
                >
                  <AlertTriangle className="w-3 h-3 text-[#C85A26] shrink-0" />
                  <span className="font-medium text-[#242824] dark:text-[#EEF2EE] line-clamp-1 max-w-[200px]">
                    {ev.title}
                  </span>
                  <span className="text-[9.5px] font-mono text-[#667068] dark:text-[#8EA292] shrink-0">
                    {ev.category}
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100 shrink-0" />
                </a>
              ))}
            </div>
          ) : (
            <div className="text-xs text-[#525B54] dark:text-[#9CB0A1] leading-relaxed">
              Live satellite hazard alerts proxy from <code className="font-mono text-[#183D32] dark:text-[#86EFAC]">eonet.gsfc.nasa.gov</code> via <code className="font-mono">/api/v1/live/eonet</code> with persistent SQLite caching when internet is reachable.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
