import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { RiverBasin, SOSRequest, RescueTeam, SafeShelter, RoadSegment } from '../types';
import { RISK_COLORS } from './ui/Shared';

export type MapBaseLayer = 'terrain' | 'satellite' | 'minimal';

interface LeafletFloodMapProps {
  basins: RiverBasin[];
  selectedBasinId?: string;
  onSelectBasin?: (id: string) => void;
  baseLayer?: MapBaseLayer;
  showRivers?: boolean;
  showRiskZones?: boolean;
  showWeather?: boolean;
  sosRequests?: SOSRequest[];
  rescueTeams?: RescueTeam[];
  shelters?: SafeShelter[];
  roads?: RoadSegment[];
  showBreadcrumbsForId?: string | null;
  heightClass?: string;
  focusCoords?: [number, number] | null;
  zoom?: number;
}

const TILE_URLS: Record<MapBaseLayer, { url: string; attribution: string }> = {
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap &copy; OpenStreetMap contributors',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  minimal: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

export const LeafletFloodMap: React.FC<LeafletFloodMapProps> = ({
  basins,
  selectedBasinId,
  onSelectBasin,
  baseLayer = 'minimal',
  showRivers = true,
  showRiskZones = true,
  showWeather = false,
  sosRequests = [],
  rescueTeams = [],
  shelters = [],
  roads = [],
  showBreadcrumbsForId = null,
  heightClass = 'h-[520px]',
  focusCoords = null,
  zoom = 5,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: focusCoords || [22.6, 80.5],
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const cfg = TILE_URLS[baseLayer];
    const tile = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileRef.current = tile;
    overlayGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Swap base tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_URLS[baseLayer];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [baseLayer]);

  // Pan to focusCoords when requested
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.flyTo(focusCoords, Math.max(map.getZoom(), zoom), { duration: 0.7 });
  }, [focusCoords, zoom]);

  // Re-render vector overlays cleanly
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // River basins, zones, and weather markers
    basins.forEach((basin) => {
      const risk = RISK_COLORS[basin.riskLevel];
      const isSelected = basin.id === selectedBasinId;

      if (showRivers && basin.riverPath.length > 1) {
        L.polyline(basin.riverPath, {
          color: risk.hex,
          weight: isSelected ? 5 : 3,
          opacity: isSelected ? 0.95 : 0.7,
        })
          .bindTooltip(`${basin.name} · ${basin.riskLevel} Risk`, { sticky: true })
          .addTo(group);
      }

      if (showRiskZones) {
        L.circle(basin.coordinates, {
          radius: basin.polygonRadiusKm * 1000,
          color: risk.hex,
          weight: isSelected ? 2.5 : 1.2,
          fillColor: risk.hex,
          fillOpacity: isSelected ? 0.25 : 0.14,
        })
          .on('click', () => onSelectBasin?.(basin.id))
          .addTo(group);
      }

      // Main clickable basin marker
      const marker = L.circleMarker(basin.coordinates, {
        radius: isSelected ? 9 : 6.5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: risk.hex,
        fillOpacity: 1,
      });

      marker.on('click', () => onSelectBasin?.(basin.id));
      marker.bindPopup(`
        <div style="min-width:190px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-size:11px;font-weight:600;color:${risk.hex};margin-bottom:2px;">${risk.label}</div>
          <div style="font-size:14px;font-weight:700;color:#173B2D;">${basin.name}</div>
          <div style="font-size:12px;color:#525E55;margin-bottom:6px;">${basin.district}, ${basin.state}</div>
          <div style="font-size:12px;line-height:1.5;color:#1C241E;">
            Level: <strong>${basin.waterLevelM} m</strong> (Danger: ${basin.dangerLevelM} m)<br/>
            Rainfall (24h): <strong>${basin.rainfallMm24h} mm</strong><br/>
            Condition: ${basin.weatherCondition}
          </div>
          <div style="margin-top:6px;font-size:10px;color:#5E7361;">Demonstration data</div>
        </div>
      `);
      marker.addTo(group);

      if (showWeather) {
        L.marker([basin.coordinates[0] + 0.55, basin.coordinates[1] + 0.65], {
          icon: L.divIcon({
            className: '',
            html: `<div style="background:#FFFFFF;border:1px solid #DCDAD0;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;color:#173B2D;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.08);">${basin.rainfallMm24h} mm · ${basin.temperatureC}°C</div>`,
            iconAnchor: [30, 12],
          }),
        }).addTo(group);
      }
    });

    // Safe road / flood-affected road segments
    roads.forEach((road) => {
      const color =
        road.status === 'Clear'
          ? '#166534'
          : road.status === 'Caution'
          ? '#B45309'
          : road.status === 'Flood-Affected'
          ? '#B91C1C'
          : '#64748B';
      L.polyline(road.coordinates, {
        color,
        weight: 5,
        dashArray: road.status === 'Unverified' ? '6 8' : undefined,
        opacity: 0.9,
      })
        .bindPopup(`
          <div style="font-family:'Plus Jakarta Sans',sans-serif;max-width:220px;">
            <div style="font-size:11px;font-weight:600;color:${color};">${road.status}</div>
            <div style="font-size:13px;font-weight:700;color:#173B2D;">${road.name}</div>
            <div style="font-size:12px;color:#525E55;margin-top:4px;">${road.note}</div>
          </div>
        `)
        .addTo(group);
    });

    // Shelters
    shelters.forEach((s) => {
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:#173B2D;color:#F8F7F2;border:2px solid #FFFFFF;border-radius:4px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.2);">S</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      })
        .bindPopup(`
          <div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:190px;">
            <div style="font-size:11px;color:#166534;font-weight:600;">${s.verification}</div>
            <div style="font-size:13px;font-weight:700;color:#173B2D;">${s.name}</div>
            <div style="font-size:12px;color:#525E55;">${s.district} · Elev ${s.elevationM}m</div>
            <div style="font-size:12px;margin-top:4px;">Capacity: ${s.occupied}/${s.capacity} occupied</div>
          </div>
        `)
        .addTo(group);
    });

    // Rescue Teams
    rescueTeams.forEach((t) => {
      L.marker([t.lat, t.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:#1E3A5F;color:#FFFFFF;border:2px solid #FFFFFF;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.25);">R</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      })
        .bindPopup(`
          <div style="font-family:'Plus Jakarta Sans',sans-serif;">
            <div style="font-size:11px;color:#1E3A5F;font-weight:600;">${t.status}</div>
            <div style="font-size:13px;font-weight:700;color:#173B2D;">${t.name}</div>
            <div style="font-size:12px;color:#525E55;">${t.personnel} personnel · ${t.boats} boats</div>
          </div>
        `)
        .addTo(group);
    });

    // SOS Requests & optional 5-second GPS breadcrumb trail
    sosRequests.forEach((sos) => {
      const isTracked = showBreadcrumbsForId === sos.id;
      if (isTracked && sos.gpsBreadcrumbs.length > 1) {
        const coords = sos.gpsBreadcrumbs.map((p) => [p.lat, p.lng] as [number, number]);
        L.polyline(coords, {
          color: '#B91C1C',
          weight: 3,
          dashArray: '4 4',
        }).addTo(group);
        sos.gpsBreadcrumbs.forEach((p, idx) => {
          L.circleMarker([p.lat, p.lng], {
            radius: idx === sos.gpsBreadcrumbs.length - 1 ? 6 : 3,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: '#B91C1C',
            fillOpacity: idx === sos.gpsBreadcrumbs.length - 1 ? 1 : 0.65,
          })
            .bindTooltip(`GPS ${p.timestamp}`, { direction: 'top' })
            .addTo(group);
        });
      }

      L.marker([sos.lat, sos.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:#B91C1C;color:#FFFFFF;border:2px solid #FFFFFF;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:700;box-shadow:0 2px 6px rgba(185,28,28,0.4);white-space:nowrap;">SOS</div>`,
          iconSize: [34, 18],
          iconAnchor: [17, 9],
        }),
      })
        .bindPopup(`
          <div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:190px;">
            <div style="font-size:11px;font-weight:600;color:#B91C1C;">${sos.priority} · ${sos.status}</div>
            <div style="font-size:13px;font-weight:700;color:#173B2D;">${sos.id} — ${sos.citizenName}</div>
            <div style="font-size:12px;color:#525E55;">${sos.category} · ${sos.victimCount} people</div>
            <div style="font-size:11px;font-family:'IBM Plex Mono',monospace;margin-top:4px;">${sos.lat.toFixed(4)}, ${sos.lng.toFixed(4)}</div>
          </div>
        `)
        .addTo(group);
    });
  }, [
    basins,
    selectedBasinId,
    onSelectBasin,
    showRivers,
    showRiskZones,
    showWeather,
    sosRequests,
    rescueTeams,
    shelters,
    roads,
    showBreadcrumbsForId,
  ]);

  return (
    <div className={`relative w-full ${heightClass} rounded-lg overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] bg-[#E6ECE6] dark:bg-[#13221B]`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
