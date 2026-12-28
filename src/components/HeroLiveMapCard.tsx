import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RefreshCw, AlertTriangle, ArrowRight, Plus, Minus } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { FLOOD_RISK_PALETTE, getHistoricalRisk } from '../data/floodRiskOverlay';

/**
 * Interactive Satellite Live Flood Map preview card on the Home Page.
 * Renders real India 36 State/UT boundaries, Natural Earth 1:10m rivers,
 * historical flood-risk coloring, and live basin/alert indicators.
 */
export const HeroLiveMapCard: React.FC = () => {
  const { setActiveModule, openBasinOnMap, basins, alerts, sosRequests } = usePlatform();
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const callbacksRef = useRef({ setActiveModule, openBasinOnMap, basins });
  callbacksRef.current = { setActiveModule, openBasinOnMap, basins };
  const [refreshTick, setRefreshTick] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [hoveredState, setHoveredState] = useState<{ name: string; risk: string } | null>(null);
  const [geoStats, setGeoStats] = useState({ states: 36, rivers: 43 });

  const activeAlerts = alerts.filter((a) => a.status === 'Active');
  const highRiskBasins = basins.filter((b) => b.riskLevel === 'High');
  const topBasin = highRiskBasins[0] || basins[0];

  useEffect(() => {
    if (!mapDivRef.current || mapInstanceRef.current) return;

    let cancelled = false;
    const map = L.map(mapDivRef.current, {
      center: [22.8, 84.5],
      zoom: 4,
      minZoom: 3,
      maxZoom: 10,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    // Real satellite base imagery + political labels
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 12 }
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 12, opacity: 0.65 }
    ).addTo(map);

    const overlayGroup = L.layerGroup().addTo(map);

    // Load real India State/UT polygons & real major Indian rivers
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
                color: '#E8F0E7',
                weight: 0.75,
                opacity: 0.8,
                fillColor: palette.fill,
                fillOpacity:
                  risk.category === 'High'
                    ? 0.44
                    : risk.category === 'Elevated'
                    ? 0.34
                    : risk.category === 'Moderate'
                    ? 0.28
                    : 0.18,
              };
            },
            onEachFeature: (feature, layer) => {
              const stName = String(feature?.properties?.st_nm || '');
              const risk = getHistoricalRisk(stName);
              layer.bindTooltip(`${stName} · ${risk.category} Flood Risk (Ref)`, {
                sticky: true,
              });
              layer.on({
                mouseover: () => {
                  setHoveredState({ name: stName, risk: risk.category });
                  (layer as L.Path).setStyle({ weight: 1.8, color: '#FFFFFF', fillOpacity: 0.56 });
                },
                mouseout: () => {
                  setHoveredState(null);
                  (layer as L.Path).setStyle({
                    weight: 0.75,
                    color: '#E8F0E7',
                    fillOpacity:
                      risk.category === 'High'
                        ? 0.44
                        : risk.category === 'Elevated'
                        ? 0.34
                        : risk.category === 'Moderate'
                        ? 0.28
                        : 0.18,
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
              weight: 1.2,
              opacity: 0.88,
            },
            onEachFeature: (feature, layer) => {
              const rName = String(feature?.properties?.name || 'River');
              const basin = String(feature?.properties?.basin || '');
              layer.bindTooltip(`${rName} River${basin ? ` · ${basin}` : ''}`, { sticky: true });
            },
          }).addTo(overlayGroup);
        }

        // Clickable flood basin markers synced with platform alerts & state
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
            .bindTooltip(`${b.name} (${b.state}) · ${b.riskLevel} Risk`, { direction: 'top' })
            .on('click', () => {
              callbacksRef.current.openBasinOnMap(b.id);
            })
            .addTo(overlayGroup);
        });
      })
      .catch(() => {
        // Keep satellite basemap visible even if GeoJSON fetch fails transiently
      });

    // Slight pan so India sits cleanly in the visible canvas beside the right overlay card
    setTimeout(() => {
      if (cancelled) return;
      map.invalidateSize();
      map.panBy([56, -8], { animate: false });
    }, 80);

    mapInstanceRef.current = map;

    return () => {
      cancelled = true;
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [refreshTick]);

  const handleRefresh = () => {
    setSpinning(true);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
    setRefreshTick((t) => t + 1);
    setTimeout(() => {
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
            Live India Flood Map
          </span>
          <span className="hidden sm:inline text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
            · {geoStats.states} States/UTs · 726 Districts
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0] shrink-0">
          <span className="tabular-nums">
            {hoveredState ? `${hoveredState.name}: ${hoveredState.risk}` : `${geoStats.rivers} rivers`}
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
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            <span>High Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EAB308]" />
            <span>Moderate</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            <span>Low</span>
          </div>
          <div className="flex items-center gap-2 pt-0.5 border-t border-white/15">
            <span className="w-3 h-0.5 bg-[#38BDF8] inline-block" />
            <span>Rivers</span>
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

        {/* Right Floating Flood Summary Card synced to live platform state */}
        <div className="absolute top-2.5 right-2.5 bottom-2.5 z-[400] w-[152px] sm:w-[164px] bg-[#14201A]/92 backdrop-blur-sm border border-white/15 rounded-xl p-3.5 text-white flex flex-col justify-between shadow-lg">
          <div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#FCA5A5]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
              <span>{activeAlerts.length} Active Alerts</span>
            </div>
            <div className="mt-1 text-[13.5px] font-semibold text-white leading-tight truncate">
              {topBasin ? topBasin.state : 'All India'}
            </div>
            <div className="mt-2.5 pt-2 border-t border-white/15 space-y-1 text-[10.5px] text-[#DCE5DD]">
              <div>{highRiskBasins.length} High-Risk Basins</div>
              <div className="text-white font-medium leading-snug">
                {topBasin ? topBasin.name : 'National Coverage'}
                <span className="block font-mono text-[10px] text-[#E8F0E7] mt-0.5">
                  {sosRequests.length} SOS · 726 districts
                </span>
              </div>
              <div className="pt-1 text-[10px] text-[#A8B9A0]">Real India GeoJSON</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('map')}
            className="w-full py-1.5 px-3 rounded-full bg-[#F0EDE5] hover:bg-white text-[#183D32] text-[11.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Open Full Map</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
