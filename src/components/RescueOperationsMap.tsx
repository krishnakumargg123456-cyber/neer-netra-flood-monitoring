import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Plus, Minus, RotateCcw, Maximize2, Minimize2, Info } from 'lucide-react';
import { getHistoricalRisk } from '../data/floodRiskOverlay';
import type { RescueTeam, SafeShelter, SOSRequest } from '../types';

export interface MedicalSiteRef {
  id: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
  type: 'Hospital / Medical Centre' | 'Medical Response Post';
  ambulancesDemo: number;
  note: string;
}

export interface EvacuationPointRef {
  id: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
  elevationM: number;
  note: string;
}

interface RescueOperationsMapProps {
  sosRequests: SOSRequest[];
  rescueTeams: RescueTeam[];
  shelters: SafeShelter[];
  medicalSites: MedicalSiteRef[];
  evacuationPoints: EvacuationPointRef[];
  selectedIncidentId?: string | null;
  focusCoords?: { lat: number; lng: number; zoom?: number; nonce: number } | null;
  onSelectIncident: (id: string) => void;
  heightClass?: string;
}

// Editorial palette matching Module 07 spec
const MARKER_COLORS = {
  criticalSos: '#A62828', // Deep Crimson
  highSos: '#B45309',     // Ochre Amber
  mediumSos: '#7D5312',   // Warm Bronze
  rescueTeam: '#175132',  // Deep Pine Green
  medical: '#0B6A88',     // Editorial Cerulean
  shelter: '#13342A',     // Himalayan Pine
};

let rescueStatesCache: GeoJSON.FeatureCollection | null = null;
let rescueRiversCache: GeoJSON.FeatureCollection | null = null;

export const RescueOperationsMap: React.FC<RescueOperationsMapProps> = ({
  sosRequests,
  rescueTeams,
  shelters,
  medicalSites,
  evacuationPoints,
  selectedIncidentId,
  focusCoords,
  onSelectIncident,
  heightClass = 'h-[430px] sm:h-[500px]',
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Layer toggles
  const [showSOS, setShowSOS] = useState(true);
  const [showTeams, setShowTeams] = useState(true);
  const [showMedical, setShowMedical] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showFloodAreas, setShowFloodAreas] = useState(true);
  const [showRivers, setShowRivers] = useState(true);
  const [showEvacPoints, setShowEvacPoints] = useState(true);

  const onSelectRef = useRef(onSelectIncident);
  onSelectRef.current = onSelectIncident;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        sources: {
          'osm-base': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 16,
            attribution: 'Tiles © Esri — Esri, DeLorme, NAVTEQ',
          },
          'osm-ref': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 16,
          },
          'flood-states': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'india-rivers': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'evac-points': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'shelter-points': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'medical-points': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'team-points': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'sos-points': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'dispatch-links': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'gps-trail': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
        },
        layers: [
          {
            id: 'osm-base-layer',
            type: 'raster',
            source: 'osm-base',
          },
          {
            id: 'osm-ref-layer',
            type: 'raster',
            source: 'osm-ref',
            paint: { 'raster-opacity': 0.85 },
          },
          {
            id: 'flood-areas-fill',
            type: 'fill',
            source: 'flood-states',
            paint: {
              'fill-color': [
                'match',
                ['get', 'riskCategory'],
                'High', '#A62828',
                'Elevated', '#B45309',
                'Moderate', '#7D5312',
                'rgba(19,52,42,0.03)',
              ],
              'fill-opacity': [
                'match',
                ['get', 'riskCategory'],
                'High', 0.13,
                'Elevated', 0.1,
                'Moderate', 0.07,
                0.02,
              ],
            },
          },
          {
            id: 'flood-areas-line',
            type: 'line',
            source: 'flood-states',
            paint: {
              'line-color': '#13342A',
              'line-width': 0.9,
              'line-opacity': 0.42,
            },
          },
          {
            id: 'rivers-line',
            type: 'line',
            source: 'india-rivers',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#0B6A88',
              'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 8, 2.6],
              'line-opacity': 0.72,
            },
          },
          // Active Dispatch Link (Team -> Victim)
          {
            id: 'dispatch-links-line',
            type: 'line',
            source: 'dispatch-links',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#175132',
              'line-width': 2.6,
              'line-dasharray': [2.5, 2],
              'line-opacity': 0.85,
            },
          },
          // Selected Incident 5-sec GPS Breadcrumb Trail
          {
            id: 'gps-trail-line',
            type: 'line',
            source: 'gps-trail',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#A62828',
              'line-width': 2.4,
              'line-opacity': 0.88,
            },
          },
          // Safe evacuation points (Purple diamond/ring outline)
          {
            id: 'evac-points-circle',
            type: 'circle',
            source: 'evac-points',
            paint: {
              'circle-radius': 5.5,
              'circle-color': '#EDE9FE',
              'circle-stroke-color': MARKER_COLORS.shelter,
              'circle-stroke-width': 2.2,
            },
          },
          // Shelters (Purple)
          {
            id: 'shelter-points-circle',
            type: 'circle',
            source: 'shelter-points',
            paint: {
              'circle-radius': 6.5,
              'circle-color': MARKER_COLORS.shelter,
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            },
          },
          // Medical sites & teams (Blue)
          {
            id: 'medical-points-circle',
            type: 'circle',
            source: 'medical-points',
            paint: {
              'circle-radius': 6.5,
              'circle-color': MARKER_COLORS.medical,
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            },
          },
          // Rescue teams (Green)
          {
            id: 'team-points-circle',
            type: 'circle',
            source: 'team-points',
            paint: {
              'circle-radius': 7.5,
              'circle-color': MARKER_COLORS.rescueTeam,
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2.2,
            },
          },
          {
            id: 'team-points-label',
            type: 'symbol',
            source: 'team-points',
            minzoom: 5.5,
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 10,
              'text-offset': [0, 1.35],
              'text-anchor': 'top',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#183D32',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.4,
            },
          },
          // SOS Outer Halo
          {
            id: 'sos-points-halo',
            type: 'circle',
            source: 'sos-points',
            paint: {
              'circle-radius': ['case', ['get', 'isSelected'], 18, 13],
              'circle-color': [
                'match',
                ['get', 'priority'],
                'Critical', MARKER_COLORS.criticalSos,
                'High', MARKER_COLORS.highSos,
                MARKER_COLORS.mediumSos,
              ],
              'circle-opacity': ['case', ['get', 'isSelected'], 0.38, 0.22],
            },
          },
          // SOS Core Marker
          {
            id: 'sos-points-circle',
            type: 'circle',
            source: 'sos-points',
            paint: {
              'circle-radius': ['case', ['get', 'isSelected'], 9.5, 7.5],
              'circle-color': [
                'match',
                ['get', 'priority'],
                'Critical', MARKER_COLORS.criticalSos,
                'High', MARKER_COLORS.highSos,
                MARKER_COLORS.mediumSos,
              ],
              'circle-stroke-color': ['case', ['get', 'isSelected'], '#183D32', '#FFFFFF'],
              'circle-stroke-width': ['case', ['get', 'isSelected'], 3, 2.2],
            },
          },
          {
            id: 'sos-points-label',
            type: 'symbol',
            source: 'sos-points',
            minzoom: 5.2,
            layout: {
              'text-field': ['get', 'id'],
              'text-size': 10,
              'text-offset': [0, -1.4],
              'text-anchor': 'bottom',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#242824',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.5,
            },
          },
        ],
      },
      center: [85.2, 23.4],
      zoom: 4.5,
      minZoom: 3.4,
      maxZoom: 17,
      attributionControl: false,
    });

    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Natural Earth 1:10m · India GeoJSON · Demo Markers Only',
      }),
      'bottom-right'
    );

    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 10,
    });

    map.once('style.load', async () => {
      setReady(true);
      try {
        const [stData, rvData] = await Promise.all([
          rescueStatesCache
            ? Promise.resolve(rescueStatesCache)
            : fetch('/data/india-states-only.geojson').then((r) => (r.ok ? r.json() : null)),
          rescueRiversCache
            ? Promise.resolve(rescueRiversCache)
            : fetch('/data/india-rivers.geojson').then((r) => (r.ok ? r.json() : null)),
        ]);

        if (stData && !rescueStatesCache) {
          rescueStatesCache = {
            type: 'FeatureCollection',
            features: stData.features.map((f: GeoJSON.Feature) => {
              const nm = String((f.properties as Record<string, unknown>)?.st_nm || '');
              const risk = getHistoricalRisk(nm);
              return { ...f, properties: { ...(f.properties || {}), riskCategory: risk.category } };
            }),
          };
        }
        if (rvData && !rescueRiversCache) {
          rescueRiversCache = rvData;
        }
        const stSrc = map.getSource('flood-states') as maplibregl.GeoJSONSource | undefined;
        const rvSrc = map.getSource('india-rivers') as maplibregl.GeoJSONSource | undefined;
        if (rescueStatesCache) stSrc?.setData(rescueStatesCache);
        if (rescueRiversCache) rvSrc?.setData(rescueRiversCache);
      } catch {
        // Keep base map operational even if auxiliary GeoJSON fails
      }
    });

    const setPointer = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    };

    const bindHover = (layerId: string, htmlFn: (p: Record<string, string>) => string) => {
      map.on('mousemove', layerId, (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        setPointer();
        popup
          .setLngLat(e.lngLat)
          .setHTML(htmlFn((feat.properties || {}) as Record<string, string>))
          .addTo(map);
      });
      map.on('mouseleave', layerId, clearPointer);
    };

    bindHover(
      'sos-points-circle',
      (p) =>
        `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#242824;">
          <strong style="color:#A62828;">${p.id} · ${p.priority} Priority (DEMO)</strong><br/>
          <span>${p.category} · ${p.locationLabel}</span><br/>
          <span style="color:#525B54;font-size:10px;">Status: ${p.status} · Click to inspect</span>
        </div>`
    );
    bindHover(
      'team-points-circle',
      (p) =>
        `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#183D32;">
          <strong>${p.name} (DEMO)</strong><br/>
          <span>${p.unit}</span><br/>
          <span style="color:#525B54;font-size:10px;">Status: ${p.opStatus} · ${p.personnel} staff</span>
        </div>`
    );
    bindHover(
      'medical-points-circle',
      (p) =>
        `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#1D4ED8;">
          <strong>${p.name} (REF)</strong><br/>
          <span style="color:#242824;">${p.type} · ${p.district}</span><br/>
          <span style="color:#525B54;font-size:10px;">${p.note}</span>
        </div>`
    );
    bindHover(
      'shelter-points-circle',
      (p) =>
        `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#5B21B6;">
          <strong>${p.name}</strong><br/>
          <span style="color:#242824;">${p.district} · Available: ${p.available}/${p.capacity}</span>
        </div>`
    );
    bindHover(
      'evac-points-circle',
      (p) =>
        `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#5B21B6;">
          <strong>Evacuation Point: ${p.name}</strong><br/>
          <span style="color:#525B54;font-size:10px;">${p.district} · Elev ${p.elevationM} m (DEMO)</span>
        </div>`
    );

    map.on('click', 'sos-points-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const id = String((e.features?.[0]?.properties as Record<string, unknown>)?.id || '');
      if (id) onSelectRef.current(id);
    });

    map.on('error', () => {
      // Ignore transient tile errors
    });

    mapRef.current = map;

    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => map.resize(), 120);
    };
    document.addEventListener('fullscreenchange', onFs);

    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync dynamic GeoJSON layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    (map.getSource('sos-points') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: sosRequests
        .filter((s) => s.lat !== 0 || s.lng !== 0)
        .map((s) => ({
        type: 'Feature',
        properties: {
          id: s.id,
          priority: s.priority,
          category: s.category,
          locationLabel: s.locationLabel,
          status: s.status,
          isSelected: s.id === selectedIncidentId,
        },
        geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
      })),
    });

    (map.getSource('team-points') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: rescueTeams.map((t) => ({
        type: 'Feature',
        properties: {
          id: t.id,
          name: t.name,
          unit: t.unit,
          opStatus: t.operationalStatus || t.status,
          personnel: String(t.personnel),
        },
        geometry: { type: 'Point', coordinates: [t.lng, t.lat] },
      })),
    });

    (map.getSource('medical-points') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: medicalSites.map((m) => ({
        type: 'Feature',
        properties: {
          id: m.id,
          name: m.name,
          district: m.district,
          type: m.type,
          note: m.note,
        },
        geometry: { type: 'Point', coordinates: [m.lng, m.lat] },
      })),
    });

    (map.getSource('shelter-points') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: shelters.map((sh) => ({
        type: 'Feature',
        properties: {
          id: sh.id,
          name: sh.name,
          district: sh.district,
          capacity: String(sh.capacity),
          available: String(Math.max(0, sh.capacity - sh.occupied)),
        },
        geometry: { type: 'Point', coordinates: [sh.lng, sh.lat] },
      })),
    });

    (map.getSource('evac-points') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: evacuationPoints.map((ep) => ({
        type: 'Feature',
        properties: {
          id: ep.id,
          name: ep.name,
          district: ep.district,
          elevationM: String(ep.elevationM),
        },
        geometry: { type: 'Point', coordinates: [ep.lng, ep.lat] },
      })),
    });

    // Active dispatch corridor lines (Team base -> Assigned active SOS)
    const teamById = new Map(rescueTeams.map((t) => [t.id, t]));
    const dispatchFeatures: GeoJSON.Feature[] = [];
    for (const s of sosRequests) {
      if (!s.assignedTeamId || s.status === 'Rescued' || s.status === 'Closed') continue;
      if (s.lat === 0 && s.lng === 0) continue;
      const t = teamById.get(s.assignedTeamId);
      if (!t) continue;
      dispatchFeatures.push({
        type: 'Feature',
        properties: { sosId: s.id, teamId: t.id },
        geometry: {
          type: 'LineString',
          coordinates: [
            [t.lng, t.lat],
            [s.lng, s.lat],
          ],
        },
      });
    }
    (map.getSource('dispatch-links') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: dispatchFeatures,
    });

    // 5-second GPS breadcrumb trail for the currently selected SOS
    const selectedSos = sosRequests.find((s) => s.id === selectedIncidentId);
    const trailCoords =
      selectedSos && Array.isArray(selectedSos.gpsBreadcrumbs) && selectedSos.gpsBreadcrumbs.length >= 2
        ? selectedSos.gpsBreadcrumbs.map((c) => [c.lng, c.lat] as [number, number])
        : [];
    (map.getSource('gps-trail') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features:
        trailCoords.length >= 2
          ? [
              {
                type: 'Feature',
                properties: { id: selectedSos?.id || '' },
                geometry: { type: 'LineString', coordinates: trailCoords },
              },
            ]
          : [],
    });
  }, [ready, sosRequests, rescueTeams, shelters, medicalSites, evacuationPoints, selectedIncidentId]);

  // Toggle visibilities
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const setVis = (id: string, visible: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    };
    setVis('sos-points-halo', showSOS);
    setVis('sos-points-circle', showSOS);
    setVis('sos-points-label', showSOS);
    setVis('team-points-circle', showTeams);
    setVis('team-points-label', showTeams);
    setVis('medical-points-circle', showMedical);
    setVis('shelter-points-circle', showShelters);
    setVis('evac-points-circle', showEvacPoints);
    setVis('flood-areas-fill', showFloodAreas);
    setVis('flood-areas-line', showFloodAreas);
    setVis('rivers-line', showRivers);
    setVis('dispatch-links-line', showTeams && showSOS);
    setVis('gps-trail-line', showSOS);
  }, [ready, showSOS, showTeams, showMedical, showShelters, showEvacPoints, showFloodAreas, showRivers]);

  // Smooth flyTo when user picks an incident
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.flyTo({
      center: [focusCoords.lng, focusCoords.lat],
      zoom: focusCoords.zoom ?? 9.2,
      duration: 850,
    });
  }, [focusCoords]);

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    try {
      if (!document.fullscreenElement) await wrapperRef.current.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // Ignore if blocked in iframe
    }
  };

  return (
    <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
      {/* Compact Map Filter Bar */}
      <div className="px-4 py-3 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {[
            { label: 'SOS Incidents', active: showSOS, toggle: () => setShowSOS((v) => !v), dot: MARKER_COLORS.criticalSos },
            { label: 'Rescue Teams', active: showTeams, toggle: () => setShowTeams((v) => !v), dot: MARKER_COLORS.rescueTeam },
            { label: 'Medical & Hospitals', active: showMedical, toggle: () => setShowMedical((v) => !v), dot: MARKER_COLORS.medical },
            { label: 'Shelters', active: showShelters, toggle: () => setShowShelters((v) => !v), dot: MARKER_COLORS.shelter },
            { label: 'Evacuation Pts', active: showEvacPoints, toggle: () => setShowEvacPoints((v) => !v), dot: '#9333EA' },
            { label: 'Flood Zones', active: showFloodAreas, toggle: () => setShowFloodAreas((v) => !v), dot: '#B45309' },
            { label: 'Rivers', active: showRivers, toggle: () => setShowRivers((v) => !v), dot: '#0E7490' },
          ].map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.toggle}
              className={`px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                f.active
                  ? 'bg-[#F0EDE5] dark:bg-[#1F3128] border-[#183D32]/30 dark:border-[#A8B9A0]/40 text-[#183D32] dark:text-[#EEF2EE]'
                  : 'bg-transparent border-[#E7E8E1] dark:border-[#24362D] text-[#6B746D]'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: f.dot, opacity: f.active ? 1 : 0.35 }} />
              {f.label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#92400E] dark:text-[#FCD34D] bg-[#FEF3C7] dark:bg-[#3B2E12] px-2 py-1 rounded border border-[#FDE68A] dark:border-[#5C491D]">
          <Info className="w-3 h-3 shrink-0" />
          DEMO MARKERS — Not real emergencies
        </span>
      </div>

      {/* MapLibre Canvas */}
      <div ref={wrapperRef} className={`relative w-full ${heightClass} bg-[#E8EFE7]`}>
        <div ref={containerRef} className="w-full h-full" />

        {/* Right-Side Map Controls */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
          <div className="flex flex-col rounded-lg overflow-hidden bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] shadow-sm">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Zoom in"
              className="w-8 h-8 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] border-b border-[#E7E8E1] dark:border-[#24362D] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Zoom out"
              className="w-8 h-8 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo({ center: [85.2, 23.4], zoom: 4.5, duration: 750 })}
            aria-label="Reset map view"
            title="Reset View"
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            title="Fullscreen Map"
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] shadow-sm cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Bottom-Left Marker Legend */}
        <div className="hidden sm:flex absolute bottom-8 left-3 z-10 flex-wrap items-center gap-2.5 bg-white/95 dark:bg-[#141E19]/95 border border-[#E2E2DC] dark:border-[#24362D] rounded-md px-2.5 py-1.5 text-[10.5px] shadow-xs pointer-events-none">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#A62828]" /> Critical SOS</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" /> High Priority</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#7D5312]" /> Medium / Low</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#175132]" /> Rescue Team</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#0B6A88]" /> Medical</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#13342A]" /> Shelter</span>
          <span className="inline-flex items-center gap-1"><span className="w-4 border-t-2 border-dashed border-[#175132]" /> Dispatch Line</span>
        </div>
      </div>
    </div>
  );
};
