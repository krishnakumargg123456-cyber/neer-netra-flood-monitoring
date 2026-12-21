import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RefreshCw, AlertTriangle, ArrowRight, Plus, Minus } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

/**
 * Interactive Satellite Live Flood Map preview card matching the reference blueprint.
 * Centers India inside the unobstructed left map canvas and clearly marks demo data.
 */
export const HeroLiveMapCard: React.FC = () => {
  const { setActiveModule, setSelectedBasinId, basins } = usePlatform();
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const [minutesAgo, setMinutesAgo] = useState(10);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!mapDivRef.current || mapInstanceRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [23.8, 86.2],
      zoom: 4,
      minZoom: 3,
      maxZoom: 8,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    // Satellite base imagery + subtle political boundaries
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 12 }
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 12, opacity: 0.65 }
    ).addTo(map);

    // Highlighted flood risk zone overlays across India (demonstration data)
    const zones: { coords: [number, number]; radius: number; color: string; opacity: number; label: string }[] = [
      { coords: [23.2, 76.2], radius: 370000, color: '#22C55E', opacity: 0.34, label: 'Low Risk Zone (Demo)' },
      { coords: [19.8, 78.0], radius: 320000, color: '#16A34A', opacity: 0.3, label: 'Low Risk Zone (Demo)' },
      { coords: [14.6, 78.0], radius: 290000, color: '#16A34A', opacity: 0.24, label: 'Low Risk Zone (Demo)' },
      { coords: [27.4, 79.4], radius: 270000, color: '#FACC15', opacity: 0.44, label: 'Moderate Risk — Western UP (Demo)' },
      { coords: [25.0, 82.6], radius: 260000, color: '#F59E0B', opacity: 0.44, label: 'Moderate Risk — Eastern UP (Demo)' },
      { coords: [26.2, 84.7], radius: 210000, color: '#EF4444', opacity: 0.5, label: 'High Risk Area — UP / Bihar (Demo)' },
      { coords: [26.3, 86.8], radius: 185000, color: '#DC2626', opacity: 0.54, label: 'High Risk — Kosi Corridor (Demo)' },
      { coords: [26.3, 91.5], radius: 175000, color: '#DC2626', opacity: 0.46, label: 'High Risk — Brahmaputra (Demo)' },
    ];

    zones.forEach((z) => {
      L.circle(z.coords, {
        radius: z.radius,
        color: z.color,
        weight: 0.6,
        fillColor: z.color,
        fillOpacity: z.opacity,
      })
        .bindTooltip(z.label, { sticky: true })
        .addTo(map);
    });

    // Clickable basin markers synced with platform data
    basins.forEach((b) => {
      const fill =
        b.riskLevel === 'High' ? '#EF4444' : b.riskLevel === 'Moderate' ? '#F59E0B' : '#22C55E';
      L.circleMarker(b.coordinates, {
        radius: 4.5,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: fill,
        fillOpacity: 1,
      })
        .bindTooltip(`${b.name} · ${b.riskLevel} Risk (Demo)`, { direction: 'top' })
        .on('click', () => {
          setSelectedBasinId(b.id);
          setActiveModule('map');
        })
        .addTo(map);
    });

    // Slight pan so India sits cleanly in the visible canvas beside the right overlay card
    setTimeout(() => {
      map.invalidateSize();
      map.panBy([48, -6], { animate: false });
    }, 80);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [basins, setActiveModule, setSelectedBasinId]);

  const handleRefresh = () => {
    setSpinning(true);
    setTimeout(() => {
      setMinutesAgo(0);
      setSpinning(false);
    }, 500);
  };

  return (
    <div className="bg-white/95 dark:bg-[#16221C]/95 backdrop-blur-sm border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl shadow-[0_14px_38px_rgba(24,61,50,0.13)] overflow-hidden">
      {/* Top Header */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" aria-hidden="true" />
          <span className="text-[13.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
            Live Flood Map
          </span>
          <span className="hidden sm:inline text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
            · Demo Preview
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0] shrink-0">
          <span className="tabular-nums">
            {minutesAgo === 0 ? 'Updated just now' : `Updated ${minutesAgo}m ago`}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh map preview"
            className="p-1 rounded-md hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] text-[#183D32] dark:text-[#EEF2EE] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Satellite Map + Floating Dark Panel */}
      <div className="relative h-[250px] sm:h-[268px] w-full overflow-hidden">
        <div ref={mapDivRef} className="w-full h-full" />

        {/* Bottom-left Legend */}
        <div className="absolute bottom-2.5 left-2.5 z-[400] bg-[#14201A]/88 backdrop-blur-xs text-white text-[10.5px] rounded-lg px-2.5 py-2 space-y-1 border border-white/15 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
            <span>High Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            <span>Moderate</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
            <span>Low</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="hidden sm:flex flex-col absolute bottom-2.5 right-[178px] z-[400] rounded-lg overflow-hidden border border-white/20 bg-[#14201A]/88 text-white shadow-sm">
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-7 h-7 flex items-center justify-center hover:bg-[#183D32] border-b border-white/15 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-7 h-7 flex items-center justify-center hover:bg-[#183D32] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Floating High-Risk Info Card */}
        <div className="absolute top-2.5 right-2.5 bottom-2.5 z-[400] w-[152px] sm:w-[164px] bg-[#14201A]/92 backdrop-blur-sm border border-white/15 rounded-xl p-3.5 text-white flex flex-col justify-between shadow-lg">
          <div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#FCA5A5]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
              <span>High Risk Area</span>
            </div>
            <div className="mt-1 text-[13.5px] font-semibold text-white leading-tight">
              Uttar Pradesh
            </div>
            <div className="mt-2.5 pt-2 border-t border-white/15 space-y-1 text-[10.5px] text-[#DCE5DD]">
              <div>Next 24 Hours</div>
              <div className="text-white font-medium leading-snug">
                Heavy Rainfall
                <span className="block font-mono text-[10.5px] text-[#E8F0E7] mt-0.5">
                  80–120 mm
                </span>
              </div>
              <div className="pt-1 text-[10px] text-[#A8B9A0]">Demonstration data</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('map')}
            className="w-full py-1.5 px-3 rounded-full bg-[#F0EDE5] hover:bg-white text-[#183D32] text-[11.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>View Map</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
