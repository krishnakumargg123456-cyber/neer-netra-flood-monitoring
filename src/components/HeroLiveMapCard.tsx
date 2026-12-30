import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Plus,
  Minus,
  CloudRain,
  Layers,
  Crosshair,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { FLOOD_RISK_PALETTE, getHistoricalRisk } from '../data/floodRiskOverlay';

interface RainViewerResp {
  host?: string;
  radar?: {
    past?: { time: number; path: string }[];
  };
}

/**
 * Operational Satellite + Live RainViewer Radar preview card on the Home Page.
 * Renders real India 36 State/UT boundaries, Natural Earth 1:10m rivers,
 * live precipitation radar overlay, Satellite/Topo toggle, and cursor lat/lng readout.
 */
export const HeroLiveMapCard: React.FC = () => {
  const { setActiveModule, openBasinOnMap, basins, alerts, sosRequests } = usePlatform();
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const callbacksRef = useRef({ setActiveModule, openBasinOnMap, basins });
  callbacksRef.current = { setActiveModule, openBasinOnMap, basins };

  const [refreshTick, setRefreshTick] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [basemap, setBasemap] = useState<'satellite' | 'topo'>('satellite');
  const [radarEnabled, setRadarEnabled] = useState(true);
  const [radarTimeLabel, setRadarTimeLabel] = useState<string | null>(null);
  const [radarTileUrl, setRadarTileUrl] = useState<string | null>(null);
  const [hoveredState, setHoveredState] = useState<{ name: string; risk: string } | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: 22.8,
    lng: 82.6,
  });
  const [geoStats, setGeoStats] = useState({ states: 36, rivers: 43 });

  const activeAlerts = alerts.filter((a) => a.status === 'Active');
  const highRiskBasins = basins.filter((b) => b.riskLevel === 'High');
  const topBasin = highRiskBasins[0] || basins[0];

  // Fetch latest live RainViewer precipitation radar frame
  useEffect(() => {
    let cancelled = false;
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((r) => (r.ok ? (r.json() as Promise<RainViewerResp>) : null))
      .then((data) => {
        if (cancelled || !data?.radar?.past?.length) return;
        const latest = data.radar.past[data.radar.past.length - 1];
        const host = data.host || 'https://tilecache.rainviewer.com';
        setRadarTileUrl(`${host}${latest.path}/256/{z}/{x}/{y}/4/1_1.png`);
        const t = new Date(latest.time * 1000).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata',
        });
        setRadarTimeLabel(`${t} IST`);
      })
      .catch(() => {
        if (!cancelled) setRadarTimeLabel(null);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  // Mount Leaflet map
  useEffect(() => {
    if (!mapDivRef.current || mapInstanceRef.current) return;

    let cancelled = false;
    const map = L.map(mapDivRef.current, {
      center: [22.6, 84.4],
      zoom: 4,
      minZoom: 3,
      maxZoom: 10,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    const baseUrl =
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

    baseLayerRef.current = L.tileLayer(baseUrl, { maxZoom: 12 }).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 12, opacity: basemap === 'satellite' ? 0.58 : 0.15 }
    ).addTo(map);

    map.on('mousemove', (ev: L.LeafletMouseEvent) => {
      setCursorCoords({
        lat: Number(ev.latlng.lat.toFixed(2)),
        lng: Number(ev.latlng.lng.toFixed(2)),
      });
    });

    const overlayGroup = L.layerGroup().addTo(map);

    Promise.all([
      fetch('/data/india-states-only.geojson').then((r) => (r.ok ? r.json() : null)),
      fetch('/data/india-rivers.geojson').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([statesGeo, riversGeo]) => {
        if (cancelled || !mapInstanceRef.current) return;

        if (statesGeo?.features) {
          setGeoStats((prev) => ({ ...prev, states: statesGeo.features.length }));
          L.geoJSON(statesGeo, {
            style: (feature) => {
              const stName = String(feature?.properties?.st_nm || '');
              const risk = getHistoricalRisk(stName);
              const palette = FLOOD_RISK_PALETTE[risk.category];
              return {
                color: 'rgba(232, 240, 231, 0.72)',
                weight: 0.65,
                opacity: 0.85,
                fillColor: palette.fill,
                fillOpacity:
                  risk.category === 'High'
                    ? 0.36
                    : risk.category === 'Elevated'
                    ? 0.26
                    : risk.category === 'Moderate'
                    ? 0.2
                    : 0.1,
              };
            },
            onEachFeature: (feature, layer) => {
              const stName = String(feature?.properties?.st_nm || '');
              const risk = getHistoricalRisk(stName);
              layer.bindTooltip(`${stName} · ${risk.category} historical risk`, {
                sticky: true,
              });
              layer.on({
                mouseover: () => {
                  setHoveredState({ name: stName, risk: risk.category });
                  (layer as L.Path).setStyle({ weight: 1.6, color: '#FFFFFF', fillOpacity: 0.48 });
                },
                mouseout: () => {
                  setHoveredState(null);
                  (layer as L.Path).setStyle({
                    weight: 0.65,
                    color: 'rgba(232, 240, 231, 0.72)',
                    fillOpacity:
                      risk.category === 'High'
                        ? 0.36
                        : risk.category === 'Elevated'
                        ? 0.26
                        : risk.category === 'Moderate'
                        ? 0.2
                        : 0.1,
                  });
                },
                click: () => {
                  callbacksRef.current.setActiveModule('map');
                },
              });
            },
          }).addTo(overlayGroup);
        }

        if (riversGeo?.features) {
          setGeoStats((prev) => ({ ...prev, rivers: riversGeo.features.length }));
          L.geoJSON(riversGeo, {
            style: {
              color: '#38BDF8',
              weight: 1.15,
              opacity: 0.9,
            },
            onEachFeature: (feature, layer) => {
              const rName = String(feature?.properties?.name || 'River');
              const basin = String(feature?.properties?.basin || '');
              layer.bindTooltip(`${rName} River${basin ? ` · ${basin}` : ''}`, { sticky: true });
            },
          }).addTo(overlayGroup);
        }

        callbacksRef.current.basins.forEach((b) => {
          const fill =
            b.riskLevel === 'High' ? '#EF4444' : b.riskLevel === 'Moderate' ? '#F59E0B' : '#22C55E';
          L.circleMarker(b.coordinates, {
            radius: 4.5,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: fill,
            fillOpacity: 1,
          })
            .bindTooltip(`${b.name} (${b.state}) · ${b.waterLevelM}m / ${b.dangerLevelM}m`, {
              direction: 'top',
            })
            .on('click', () => {
              callbacksRef.current.openBasinOnMap(b.id);
            })
            .addTo(overlayGroup);
        });
      })
      .catch(() => {
        // Keep basemap visible if GeoJSON fails
      });

    setTimeout(() => {
      if (cancelled) return;
      map.invalidateSize();
      map.panBy([58, -6], { animate: false });
    }, 80);

    mapInstanceRef.current = map;

    return () => {
      cancelled = true;
      radarLayerRef.current = null;
      baseLayerRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [refreshTick]);

  // Swap basemap live without rebuilding overlays
  useEffect(() => {
    const layer = baseLayerRef.current;
    if (!layer) return;
    layer.setUrl(
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'
    );
  }, [basemap]);

  // Toggle live RainViewer radar layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }
    if (radarEnabled && radarTileUrl) {
      radarLayerRef.current = L.tileLayer(radarTileUrl, {
        opacity: 0.62,
        maxZoom: 10,
      }).addTo(map);
    }
  }, [radarEnabled, radarTileUrl, refreshTick]);

  const handleRefresh = () => {
    setSpinning(true);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
    setRefreshTick((t) => t + 1);
    setTimeout(() => setSpinning(false), 500);
  };

  return (
    <div className="bg-white dark:bg-[#121D18] border border-[#DCE0D8] dark:border-[#24372E] rounded-xl shadow-[0_12px_34px_rgba(17,45,36,0.12)] overflow-hidden">
      {/* Operational Map Toolbar */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E8E1] dark:border-[#24372E] bg-[#FAFAF7] dark:bg-[#0F1914]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
          <span className="text-[12.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
            National Flood Radar
          </span>
          <span className="hidden sm:inline text-[10.5px] font-mono text-[#525B54] dark:text-[#8EA292]">
            {geoStats.states} States · {geoStats.rivers} Rivers
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setRadarEnabled((v) => !v)}
            className={`px-2 py-1 rounded-md border text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              radarEnabled && radarTileUrl
                ? 'bg-[#E0F2FE] dark:bg-[#13293A] border-[#7DD3FC] dark:border-[#1E4560] text-[#0369A1] dark:text-[#7DD3FC]'
                : 'bg-white dark:bg-[#16221C] border-[#DCE0D8] dark:border-[#2A3F34] text-[#525B54] dark:text-[#A8B9A0]'
            }`}
            title="Toggle live RainViewer precipitation radar"
          >
            <CloudRain className="w-3 h-3" />
            <span>{radarEnabled ? (radarTimeLabel ? `Radar ${radarTimeLabel}` : 'Radar ON') : 'Radar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setBasemap((b) => (b === 'satellite' ? 'topo' : 'satellite'))}
            className="px-2 py-1 rounded-md border border-[#DCE0D8] dark:border-[#2A3F34] bg-white dark:bg-[#16221C] text-[10.5px] font-semibold text-[#242824] dark:text-[#DCE5DD] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] inline-flex items-center gap-1 cursor-pointer"
            title="Switch basemap"
          >
            <Layers className="w-3 h-3" />
            <span className="capitalize">{basemap === 'satellite' ? 'Sat' : 'Topo'}</span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh map"
            className="p-1 rounded-md hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Satellite + Radar Viewport */}
      <div className="relative h-[300px] sm:h-[344px] w-full overflow-hidden">
        <div ref={mapDivRef} className="w-full h-full" />

        {/* Live Cursor Coordinate Readout */}
        <div className="absolute top-2.5 left-2.5 z-[400] bg-[#0B1713]/84 backdrop-blur-xs text-[#DCE5DD] text-[10px] font-mono rounded-md px-2 py-1 border border-white/12 inline-flex items-center gap-1.5 pointer-events-none tabular-nums">
          <Crosshair className="w-3 h-3 text-[#4ADE80]" />
          <span>
            {cursorCoords.lat.toFixed(2)}°N, {cursorCoords.lng.toFixed(2)}°E
          </span>
          {hoveredState && (
            <>
              <span className="text-white/35">|</span>
              <span className="text-white font-sans font-semibold">{hoveredState.name}</span>
            </>
          )}
        </div>

        {/* Bottom-left Compact Legend */}
        <div className="absolute bottom-2.5 left-2.5 z-[400] bg-[#0B1713]/86 backdrop-blur-xs text-white text-[10px] rounded-md px-2.5 py-2 space-y-1 border border-white/12 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            <span>High Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" />
            <span>Moderate</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            <span>Low</span>
          </div>
          <div className="flex items-center gap-2 pt-0.5 border-t border-white/15">
            <span className="w-3 h-0.5 bg-[#38BDF8] inline-block" />
            <span>Rivers / Radar</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="hidden sm:flex flex-col absolute bottom-2.5 right-[182px] z-[400] rounded-md overflow-hidden border border-white/15 bg-[#0B1713]/86 text-white">
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-7 h-7 flex items-center justify-center hover:bg-[#183D32] border-b border-white/12 cursor-pointer"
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

        {/* Right Frosted Obsidian Situation Card */}
        <div className="absolute top-2.5 right-2.5 bottom-2.5 z-[400] w-[158px] sm:w-[168px] bg-[#0B1713]/90 backdrop-blur-md border border-white/14 rounded-lg p-3.5 text-white flex flex-col justify-between shadow-lg">
          <div className="space-y-3">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#FCA5A5]">
                <AlertTriangle className="w-3 h-3 text-[#EF4444] shrink-0" />
                <span>{activeAlerts.length} Active Alerts</span>
              </div>
              <div className="mt-1 text-[14px] font-semibold text-white leading-tight truncate">
                {topBasin ? topBasin.state : 'All India'}
              </div>
              <div className="text-[10.5px] text-[#A8B9A0] truncate">
                {topBasin ? topBasin.name : 'National Grid'}
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/12 space-y-2 text-[10.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[#9CB0A1]">High-Risk</span>
                <span className="font-mono font-bold text-[#FCA5A5] tabular-nums">
                  {highRiskBasins.length} / {basins.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CB0A1]">Open SOS</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {sosRequests.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CB0A1]">Peak Stage</span>
                <span className="font-mono font-bold text-[#7DD3FC] tabular-nums">
                  {topBasin ? `${topBasin.waterLevelM}m` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CB0A1]">Districts</span>
                <span className="font-mono text-[#DCE5DD] tabular-nums">726</span>
              </div>
            </div>

            <div className="text-[9.5px] font-mono text-[#8EA292] leading-snug pt-2 border-t border-white/12">
              Esri · Natural Earth · {radarTileUrl ? 'RainViewer Live' : 'Offline GeoJSON'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('map')}
            className="w-full py-2 px-3 rounded-md bg-white hover:bg-[#E8F0E7] text-[#112D24] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Open Full Map</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
