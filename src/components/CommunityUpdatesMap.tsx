import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Plus, Minus, RotateCcw, Info } from 'lucide-react';
import type { CommunityReport, RiverBasin } from '../types';

interface CommunityUpdatesMapProps {
  reports: CommunityReport[];
  basins: RiverBasin[];
  onSelectReport: (report: CommunityReport) => void;
  heightClass?: string;
}

type LayerKey = 'water' | 'roads' | 'shelters' | 'rescue' | 'authority';

let commStatesCache: GeoJSON.FeatureCollection | null = null;
let commRiversCache: GeoJSON.FeatureCollection | null = null;

function resolveReportCoords(report: CommunityReport, basins: RiverBasin[]): [number, number] | null {
  if (typeof report.lat === 'number' && typeof report.lng === 'number') {
    return [report.lng, report.lat];
  }
  const b = basins.find((x) => x.id === report.basinId);
  if (!b) return null;
  // Deterministic slight offset based on report ID so markers at the same basin never overlap blindly
  const hash = report.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const offsetLat = ((hash % 7) - 3) * 0.08;
  const offsetLng = (((hash >> 2) % 7) - 3) * 0.08;
  return [b.coordinates[1] + offsetLng, b.coordinates[0] + offsetLat];
}

function getMarkerColor(report: CommunityReport): string {
  if (report.category === 'Official Announcement' || report.verification === 'Verified Authority') {
    if (report.category === 'Shelter Update') return '#175132'; // Deep Pine
    return '#0B6A88'; // Editorial Cerulean
  }
  if (report.category === 'Shelter Update') return '#175132';
  if (report.severity === 'Critical' || report.category === 'Rescue Assistance' || report.category === 'Assistance Request') {
    return '#A62828'; // Deep Crimson
  }
  if (report.severity === 'High' || report.category === 'Road Blockage') {
    return '#B45309'; // Ochre Amber
  }
  return '#7D5312'; // Warm Bronze
}

function getReportLayerKey(report: CommunityReport): LayerKey {
  if (report.category === 'Official Announcement') return 'authority';
  if (report.category === 'Shelter Update') return 'shelters';
  if (report.category === 'Road Blockage') return 'roads';
  if (report.category === 'Rescue Assistance' || report.category === 'Assistance Request') return 'rescue';
  return 'water';
}

export const CommunityUpdatesMap: React.FC<CommunityUpdatesMapProps> = ({
  reports,
  basins,
  onSelectReport,
  heightClass = 'h-[460px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [activeLayers, setActiveLayers] = useState<Record<LayerKey, boolean>>({
    water: true,
    roads: true,
    shelters: true,
    rescue: true,
    authority: true,
  });

  const onSelectRef = useRef(onSelectReport);
  onSelectRef.current = onSelectReport;
  const reportsRef = useRef(reports);
  reportsRef.current = reports;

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
          states: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          rivers: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          reports: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
        },
        layers: [
          { id: 'osm-base-layer', type: 'raster', source: 'osm-base' },
          {
            id: 'osm-ref-layer',
            type: 'raster',
            source: 'osm-ref',
            paint: { 'raster-opacity': 0.85 },
          },
          {
            id: 'states-line',
            type: 'line',
            source: 'states',
            paint: { 'line-color': '#13342A', 'line-width': 0.9, 'line-opacity': 0.4 },
          },
          {
            id: 'rivers-line',
            type: 'line',
            source: 'rivers',
            paint: { 'line-color': '#0B6A88', 'line-width': 1.5, 'line-opacity': 0.55 },
          },
          {
            id: 'reports-halo',
            type: 'circle',
            source: 'reports',
            paint: {
              'circle-radius': 13,
              'circle-color': ['get', 'color'],
              'circle-opacity': 0.22,
            },
          },
          {
            id: 'reports-circle',
            type: 'circle',
            source: 'reports',
            paint: {
              'circle-radius': 7.5,
              'circle-color': ['get', 'color'],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2.2,
            },
          },
        ],
      },
      center: [84.6, 23.2],
      zoom: 4.4,
      minZoom: 3.4,
      maxZoom: 17,
      attributionControl: false,
    });

    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Community Observations · Demo Markers Only',
      }),
      'bottom-right'
    );

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });

    let cancelled = false;
    map.once('style.load', async () => {
      if (cancelled) return;
      setReady(true);
      try {
        const [st, rv] = await Promise.all([
          commStatesCache
            ? Promise.resolve(commStatesCache)
            : fetch('/data/india-states-only.geojson').then((r) => (r.ok ? r.json() : null)),
          commRiversCache
            ? Promise.resolve(commRiversCache)
            : fetch('/data/india-rivers.geojson').then((r) => (r.ok ? r.json() : null)),
        ]);
        if (cancelled) return;
        if (st && !commStatesCache) commStatesCache = st;
        if (rv && !commRiversCache) commRiversCache = rv;
        if (commStatesCache) {
          (map.getSource('states') as maplibregl.GeoJSONSource | undefined)?.setData(commStatesCache);
        }
        if (commRiversCache) {
          (map.getSource('rivers') as maplibregl.GeoJSONSource | undefined)?.setData(commRiversCache);
        }
      } catch {
        // Keep base map operational
      }
    });

    map.on('mousemove', 'reports-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      map.getCanvas().style.cursor = 'pointer';
      const p = (f.properties || {}) as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:11.5px;line-height:1.35;color:#242824;">
            <strong>${p.title}</strong><br/>
            <span style="color:#525B54;font-size:10px;">${p.category} · ${p.verification}</span><br/>
            <span style="color:#183D32;font-size:10px;">${p.location} · Click for details</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'reports-circle', () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    });
    map.on('click', 'reports-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const id = String((e.features?.[0]?.properties as Record<string, unknown>)?.id || '');
      const found = reportsRef.current.find((r) => r.id === id);
      if (found) onSelectRef.current(found);
    });

    map.on('error', () => {
      // Ignore transient tile errors
    });

    mapRef.current = map;
    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const features: GeoJSON.Feature[] = [];
    for (const r of reports) {
      if (r.verification === 'Rejected') continue;
      if (!activeLayers[getReportLayerKey(r)]) continue;
      const coords = resolveReportCoords(r, basins);
      if (!coords) continue;
      features.push({
        type: 'Feature',
        properties: {
          id: r.id,
          title: r.title,
          category: r.category,
          verification: r.verification,
          location: r.location,
          color: getMarkerColor(r),
        },
        geometry: { type: 'Point', coordinates: coords },
      });
    }

    (map.getSource('reports') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features,
    });
  }, [ready, reports, basins, activeLayers]);

  const toggle = (k: LayerKey) => setActiveLayers((p) => ({ ...p, [k]: !p[k] }));

  return (
    <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {[
            { k: 'water' as LayerKey, label: 'Water Level Reports', dot: '#7D5312' },
            { k: 'roads' as LayerKey, label: 'Road Blockages', dot: '#B45309' },
            { k: 'shelters' as LayerKey, label: 'Shelter Locations', dot: '#175132' },
            { k: 'rescue' as LayerKey, label: 'Rescue Assistance', dot: '#A62828' },
            { k: 'authority' as LayerKey, label: 'Verified Authority Updates', dot: '#0B6A88' },
          ].map((l) => (
            <button
              key={l.k}
              type="button"
              onClick={() => toggle(l.k)}
              className={`px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                activeLayers[l.k]
                  ? 'bg-[#F0EDE5] dark:bg-[#1F3128] border-[#183D32]/30 text-[#183D32] dark:text-[#EEF2EE]'
                  : 'bg-transparent border-[#E7E8E1] dark:border-[#24362D] text-[#6B746D]'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: l.dot, opacity: activeLayers[l.k] ? 1 : 0.35 }} />
              {l.label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FEF3C7] dark:bg-[#3B2E12] px-2 py-1 rounded border border-[#FDE68A] dark:border-[#5C491D]">
          <Info className="w-3 h-3 shrink-0" />
          Unverified community observations are NOT confirmed flood-risk zones
        </span>
      </div>

      <div className={`relative w-full ${heightClass} bg-[#E8EFE7]`}>
        <div ref={containerRef} className="w-full h-full" />

        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
          <div className="flex flex-col rounded-lg overflow-hidden bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] shadow-sm">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Zoom in"
              className="w-8 h-8 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] border-b border-[#E7E8E1] dark:border-[#24362D] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Zoom out"
              className="w-8 h-8 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo({ center: [84.6, 23.2], zoom: 4.4, duration: 750 })}
            aria-label="Reset map"
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden sm:flex absolute bottom-8 left-3 z-10 flex-wrap items-center gap-2.5 bg-white/95 dark:bg-[#16221C]/95 border border-[#DCDAD0] dark:border-[#24362D] rounded-lg px-2.5 py-1.5 text-[10.5px] shadow-sm pointer-events-none">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#A62828]" /> Critical</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" /> High-Priority</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#7D5312]" /> Observation</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" /> Verified Shelter</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" /> Authority Update</span>
        </div>
      </div>
    </div>
  );
};
