import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Plus,
  Minus,
  RotateCcw,
  LocateFixed,
  Maximize2,
  Minimize2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  type ConfigurableBasinRegion,
  type GISLayerMode,
  type MonitoringStation,
  type RiverGeoFeature,
  VERIFIED_MONITORING_STATIONS,
  fetchRainViewerTileUrl,
  getZoomTier,
} from '../data/geoDataService';
import { FLOOD_RISK_PALETTE, getHistoricalRisk } from '../data/floodRiskOverlay';
import type { RescueTeam, SafeShelter, SOSRequest } from '../types';

export interface MapFlyTarget {
  lat: number;
  lng: number;
  zoom: number;
  bbox?: [number, number, number, number]; // [west, south, east, north]
  nonce: number;
}

export interface MapClickPayload {
  lat: number;
  lng: number;
  hintName?: string;
  hintState?: string;
  hintDistrict?: string;
  fromGeoJsonBoundary?: boolean;
  fromStation?: MonitoringStation;
}

interface IndiaGISMapProps {
  layerMode: GISLayerMode;
  showRivers: boolean;
  showRiskOverlay: boolean;
  showBiharDistricts: boolean;
  showAllDistricts: boolean;
  showStations: boolean;
  showEmergency?: boolean;
  showRescue?: boolean;
  sosRequests?: SOSRequest[];
  rescueTeams?: RescueTeam[];
  shelters?: SafeShelter[];
  highlightedBasin?: ConfigurableBasinRegion | null;
  flyTarget: MapFlyTarget | null;
  selectedPoint: { lat: number; lng: number; label: string } | null;
  selectedDistrictName?: string | null;
  selectedRiverName?: string | null;
  onRiversLoaded: (rivers: RiverGeoFeature[]) => void;
  onBiharDistrictListLoaded?: (districts: { name: string; dtCode: string; lat: number; lng: number; bbox: [number, number, number, number] }[]) => void;
  onSelectLocation: (payload: MapClickPayload) => void;
  onSelectRiver: (river: { name: string; basin: string; source: string }) => void;
  onSelectSOS?: (sos: SOSRequest) => void;
  onSelectShelter?: (shelter: SafeShelter) => void;
  onSelectRescueTeam?: (team: RescueTeam) => void;
  onZoomChange: (zoom: number) => void;
  onCenterChange?: (coords: { lat: number; lng: number }) => void;
  onRadarStatusChange?: (status: string | null) => void;
  heightClass?: string;
}

// Module-level caches so GeoJSON files fetch only once across re-renders / navigation
let statesGeoCache: GeoJSON.FeatureCollection | null = null;
let biharGeoCache: GeoJSON.FeatureCollection | null = null;
let indiaDistrictsCache: GeoJSON.FeatureCollection | null = null;
let riversGeoCache: GeoJSON.FeatureCollection | null = null;

function computeFeatureBoundsAndCenter(geom: GeoJSON.Geometry): {
  lat: number;
  lng: number;
  bbox: [number, number, number, number];
} {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const visit = (c: unknown): void => {
    if (!Array.isArray(c) || c.length === 0) return;
    if (typeof c[0] === 'number' && typeof c[1] === 'number') {
      const lng = c[0];
      const lat = c[1];
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      return;
    }
    for (const item of c) visit(item);
  };

  if ('coordinates' in geom) {
    visit(geom.coordinates);
  }
  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
    bbox: [minLng, minLat, maxLng, maxLat],
  };
}

function getBaseTileUrls(mode: GISLayerMode): {
  tiles: string[];
  attribution: string;
  overlayTiles?: string[];
  maxzoom: number;
} {
  switch (mode) {
    case 'satellite':
      return {
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        overlayTiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        ],
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics · Boundaries © Esri',
        maxzoom: 18,
      };
    case 'terrain':
      return {
        tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
        attribution: 'Map data: © OpenStreetMap contributors, SRTM | Style: © OpenTopoMap (CC-BY-SA)',
        maxzoom: 17,
      };
    case 'flood-risk':
    case 'rainfall':
    case 'water-level':
    case 'ai-prediction':
    case 'emergency':
    case 'rescue':
      return {
        tiles: ['https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'],
        attribution: '© OpenStreetMap contributors © CARTO',
        maxzoom: 19,
      };
    case 'rivers':
      return {
        tiles: ['https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png'],
        attribution: '© OpenStreetMap contributors © CARTO',
        maxzoom: 19,
      };
    case 'standard':
    default:
      return {
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        attribution: '© OpenStreetMap contributors',
        maxzoom: 19,
      };
  }
}

export const IndiaGISMap: React.FC<IndiaGISMapProps> = ({
  layerMode,
  showRivers,
  showRiskOverlay,
  showBiharDistricts,
  showAllDistricts,
  showStations,
  showEmergency = false,
  showRescue = false,
  sosRequests = [],
  rescueTeams = [],
  shelters = [],
  highlightedBasin = null,
  flyTarget,
  selectedPoint,
  selectedDistrictName,
  selectedRiverName,
  onRiversLoaded,
  onBiharDistrictListLoaded,
  onSelectLocation,
  onSelectRiver,
  onSelectSOS,
  onSelectShelter,
  onSelectRescueTeam,
  onZoomChange,
  onCenterChange,
  onRadarStatusChange,
  heightClass = 'h-[520px] sm:h-[600px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const allDistrictsRequestedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState(4.3);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Store latest callbacks & dynamic records in refs so MapLibre listeners always invoke current handlers
  const callbacksRef = useRef({
    onSelectLocation,
    onSelectRiver,
    onSelectSOS,
    onSelectShelter,
    onSelectRescueTeam,
    onZoomChange,
    onCenterChange,
    sosRequests,
    rescueTeams,
    shelters,
  });
  callbacksRef.current = {
    onSelectLocation,
    onSelectRiver,
    onSelectSOS,
    onSelectShelter,
    onSelectRescueTeam,
    onZoomChange,
    onCenterChange,
    sosRequests,
    rescueTeams,
    shelters,
  };

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const base = getBaseTileUrls(layerMode);
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        sources: {
          'base-raster': {
            type: 'raster',
            tiles: base.tiles,
            tileSize: 256,
            maxzoom: base.maxzoom,
            attribution: base.attribution,
          },
          'sat-overlay': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
          },
          'india-states': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'india-districts': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'bihar-districts': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'india-rivers': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'highlighted-basin': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'emergency-shelters': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'emergency-sos': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'rescue-teams': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'monitoring-stations': {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: VERIFIED_MONITORING_STATIONS.map((s) => ({
                type: 'Feature',
                properties: {
                  id: s.id,
                  name: s.name,
                  river: s.river,
                  basin: s.basin,
                  district: s.district,
                  state: s.state,
                  stationType: s.stationType,
                },
                geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
              })),
            },
          },
        },
        layers: [
          {
            id: 'base-raster-layer',
            type: 'raster',
            source: 'base-raster',
          },
          {
            id: 'sat-overlay-layer',
            type: 'raster',
            source: 'sat-overlay',
            layout: { visibility: layerMode === 'satellite' ? 'visible' : 'none' },
            paint: { 'raster-opacity': 0.8 },
          },
          // India States fill & outline
          {
            id: 'states-fill',
            type: 'fill',
            source: 'india-states',
            paint: {
              'fill-color': [
                'match',
                ['get', 'riskCategory'],
                'High', FLOOD_RISK_PALETTE.High.fill,
                'Elevated', FLOOD_RISK_PALETTE.Elevated.fill,
                'Moderate', FLOOD_RISK_PALETTE.Moderate.fill,
                'Low', FLOOD_RISK_PALETTE.Low.fill,
                FLOOD_RISK_PALETTE.Insufficient.fill,
              ],
              'fill-opacity': 0.18,
            },
          },
          {
            id: 'states-line',
            type: 'line',
            source: 'india-states',
            paint: {
              'line-color': '#183D32',
              'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 7, 1.8],
              'line-opacity': 0.72,
            },
          },
          // All-India Districts (progressive at zoom >= 6.8 or toggle)
          {
            id: 'india-dist-fill',
            type: 'fill',
            source: 'india-districts',
            minzoom: 6.2,
            paint: {
              'fill-color': 'rgba(24, 61, 50, 0.03)',
              'fill-opacity': 0.5,
            },
          },
          {
            id: 'india-dist-line',
            type: 'line',
            source: 'india-districts',
            minzoom: 6.2,
            paint: {
              'line-color': '#3E574B',
              'line-width': ['interpolate', ['linear'], ['zoom'], 6.2, 0.5, 10, 1.2],
              'line-dasharray': [2, 1.5],
              'line-opacity': 0.65,
            },
          },
          // Bihar 38 Districts Detailed Layer
          {
            id: 'bihar-fill',
            type: 'fill',
            source: 'bihar-districts',
            paint: {
              'fill-color': [
                'match',
                ['get', 'riskCategory'],
                'High', FLOOD_RISK_PALETTE.High.fill,
                'Elevated', FLOOD_RISK_PALETTE.Elevated.fill,
                'Moderate', FLOOD_RISK_PALETTE.Moderate.fill,
                'Low', FLOOD_RISK_PALETTE.Low.fill,
                FLOOD_RISK_PALETTE.Insufficient.fill,
              ],
              'fill-opacity': 0.25,
            },
          },
          {
            id: 'bihar-line',
            type: 'line',
            source: 'bihar-districts',
            paint: {
              'line-color': '#183D32',
              'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 7, 1.4, 10, 2.0],
              'line-opacity': 0.88,
            },
          },
          {
            id: 'bihar-highlight',
            type: 'line',
            source: 'bihar-districts',
            filter: ['==', ['get', 'district'], ''],
            paint: {
              'line-color': '#0F2A22',
              'line-width': 3.2,
            },
          },
          // Real Natural Earth 1:10m India River Network
          {
            id: 'rivers-line',
            type: 'line',
            source: 'india-rivers',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': [
                'case',
                ['==', ['get', 'name'], ''],
                '#0284C7',
                '#0E7490',
              ],
              'line-width': [
                'interpolate',
                ['linear'],
                ['zoom'],
                4, ['case', ['<=', ['get', 'scalerank'], 4], 2.1, 1.2],
                8, ['case', ['<=', ['get', 'scalerank'], 4], 3.4, 2.2],
                12, 4.0,
              ],
              'line-opacity': 0.88,
            },
          },
          // Wider invisible click target for rivers so users can easily click them
          {
            id: 'rivers-line-hit',
            type: 'line',
            source: 'india-rivers',
            paint: {
              'line-color': 'rgba(0,0,0,0)',
              'line-width': 12,
            },
          },
          // Labels for India States
          {
            id: 'states-label',
            type: 'symbol',
            source: 'india-states',
            minzoom: 4.1,
            maxzoom: 7.4,
            layout: {
              'text-field': ['get', 'st_nm'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 4.1, 9.5, 6.5, 11.5],
              'text-allow-overlap': false,
              'text-optional': true,
            },
            paint: {
              'text-color': '#183D32',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.4,
            },
          },
          // Labels for Bihar 38 Districts
          {
            id: 'bihar-label',
            type: 'symbol',
            source: 'bihar-districts',
            minzoom: 6.6,
            maxzoom: 11.6,
            layout: {
              'text-field': ['get', 'district'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 6.6, 9.5, 9.5, 12],
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#112D24',
              'text-halo-color': '#FAFAF7',
              'text-halo-width': 1.6,
            },
          },
          // River Name Labels
          {
            id: 'rivers-label',
            type: 'symbol',
            source: 'india-rivers',
            minzoom: 5.0,
            layout: {
              'symbol-placement': 'line',
              'text-field': ['get', 'name'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 9, 12],
              'text-max-angle': 35,
            },
            paint: {
              'text-color': '#0B4F6C',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.4,
            },
          },
          // Monitoring Stations
          {
            id: 'stations-circle',
            type: 'circle',
            source: 'monitoring-stations',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4.5, 8, 6.5, 12, 8],
              'circle-color': '#4B5563', // Grey = live CWC water level unavailable
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            },
          },
          // Configurable Monitoring Basin Bounding Box Highlight
          {
            id: 'highlighted-basin-fill',
            type: 'fill',
            source: 'highlighted-basin',
            paint: {
              'fill-color': '#0E7490',
              'fill-opacity': 0.08,
            },
          },
          {
            id: 'highlighted-basin-line',
            type: 'line',
            source: 'highlighted-basin',
            paint: {
              'line-color': '#0E7490',
              'line-width': 2.5,
              'line-dasharray': [3, 2],
              'line-opacity': 0.9,
            },
          },
          // Safe Shelters (Emergency Locations overlay)
          {
            id: 'emergency-shelters-circle',
            type: 'circle',
            source: 'emergency-shelters',
            layout: { visibility: 'none' },
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5.5, 8, 7.5, 12, 9.5],
              'circle-color': '#183D32',
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            },
          },
          {
            id: 'emergency-shelters-label',
            type: 'symbol',
            source: 'emergency-shelters',
            minzoom: 6.5,
            layout: {
              visibility: 'none',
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
          // Rescue Teams Overlay
          {
            id: 'rescue-teams-circle',
            type: 'circle',
            source: 'rescue-teams',
            layout: { visibility: 'none' },
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 6, 8, 8, 12, 10],
              'circle-color': '#0E7490',
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2.2,
            },
          },
          {
            id: 'rescue-teams-label',
            type: 'symbol',
            source: 'rescue-teams',
            minzoom: 5.8,
            layout: {
              visibility: 'none',
              'text-field': ['get', 'name'],
              'text-size': 10,
              'text-offset': [0, 1.4],
              'text-anchor': 'top',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#0B4F6C',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.5,
            },
          },
          // Emergency SOS Requests Overlay
          {
            id: 'emergency-sos-halo',
            type: 'circle',
            source: 'emergency-sos',
            layout: { visibility: 'none' },
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 14, 12, 17],
              'circle-color': '#C62828',
              'circle-opacity': 0.24,
            },
          },
          {
            id: 'emergency-sos-circle',
            type: 'circle',
            source: 'emergency-sos',
            layout: { visibility: 'none' },
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 6, 8, 8, 12, 10],
              'circle-color': '#C62828',
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2.2,
            },
          },
          {
            id: 'stations-label',
            type: 'symbol',
            source: 'monitoring-stations',
            minzoom: 6.8,
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 10.5,
              'text-offset': [0, 1.3],
              'text-anchor': 'top',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#1F2937',
              'text-halo-color': '#FFFFFF',
              'text-halo-width': 1.5,
            },
          },
        ],
      },
      center: [82.5, 22.8], // Real geographic center of India
      zoom: 4.3,
      minZoom: 3.3,
      maxZoom: 18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Natural Earth 1:10m Rivers · India GeoJSON (Data{Meet}/udit-001) · Open-Meteo',
      }),
      'bottom-right'
    );

    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 10,
      className: 'neernetra-gis-popup',
    });

    map.on('load', async () => {
      setReady(true);
      try {
        setLoadingData(true);
        setDataError(null);

        const [statesData, biharData, riversData] = await Promise.all([
          statesGeoCache
            ? Promise.resolve(statesGeoCache)
            : fetch('/data/india-states-only.geojson').then((r) => {
                if (!r.ok) throw new Error('Failed to load India state boundaries');
                return r.json();
              }),
          biharGeoCache
            ? Promise.resolve(biharGeoCache)
            : fetch('/data/bihar-districts.geojson').then((r) => {
                if (!r.ok) throw new Error('Failed to load Bihar 38-district boundaries');
                return r.json();
              }),
          riversGeoCache
            ? Promise.resolve(riversGeoCache)
            : fetch('/data/india-rivers.geojson').then((r) => {
                if (!r.ok) throw new Error('Failed to load India river network');
                return r.json();
              }),
        ]);

        // Enrich strictly with separate historical risk profile module (does not alter geometry)
        if (!statesGeoCache) {
          statesGeoCache = {
            type: 'FeatureCollection',
            features: statesData.features.map((f: GeoJSON.Feature) => {
              const stName = String((f.properties as Record<string, unknown>)?.st_nm || '');
              const risk = getHistoricalRisk(stName);
              return {
                ...f,
                properties: { ...(f.properties || {}), riskCategory: risk.category },
              };
            }),
          };
        }

        if (!biharGeoCache) {
          biharGeoCache = {
            type: 'FeatureCollection',
            features: biharData.features.map((f: GeoJSON.Feature) => {
              const dist = String((f.properties as Record<string, unknown>)?.district || '');
              const risk = getHistoricalRisk('Bihar', dist);
              return {
                ...f,
                properties: { ...(f.properties || {}), riskCategory: risk.category },
              };
            }),
          };
        }

        if (!riversGeoCache) {
          riversGeoCache = riversData;
        }

        const statesSrc = map.getSource('india-states') as maplibregl.GeoJSONSource | undefined;
        const biharSrc = map.getSource('bihar-districts') as maplibregl.GeoJSONSource | undefined;
        const riversSrc = map.getSource('india-rivers') as maplibregl.GeoJSONSource | undefined;

        if (statesGeoCache) statesSrc?.setData(statesGeoCache);
        if (biharGeoCache) biharSrc?.setData(biharGeoCache);
        if (riversGeoCache) {
          riversSrc?.setData(riversGeoCache);
          onRiversLoaded(riversGeoCache.features as unknown as RiverGeoFeature[]);
        }

        if (onBiharDistrictListLoaded && biharGeoCache) {
          const list = biharGeoCache.features
            .map((f) => {
              const props = (f.properties || {}) as Record<string, string>;
              const { lat, lng, bbox } = computeFeatureBoundsAndCenter(f.geometry);
              return {
                name: props.district || 'Unknown',
                dtCode: props.dt_code || '',
                lat,
                lng,
                bbox,
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
          onBiharDistrictListLoaded(list);
        }
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Unable to load GIS boundary datasets');
      } finally {
        setLoadingData(false);
      }
    });

    // Progressive loading of all 726 India districts when zooming in past 6.0
    const maybeLoadAllDistricts = async (z: number) => {
      if (z < 6.0 || allDistrictsRequestedRef.current) return;
      allDistrictsRequestedRef.current = true;
      try {
        if (!indiaDistrictsCache) {
          const res = await fetch('/data/india-districts.geojson');
          if (!res.ok) return;
          indiaDistrictsCache = await res.json();
        }
        const src = map.getSource('india-districts') as maplibregl.GeoJSONSource | undefined;
        if (indiaDistrictsCache) src?.setData(indiaDistrictsCache);
      } catch {
        allDistrictsRequestedRef.current = false;
      }
    };

    map.on('zoomend', () => {
      const z = map.getZoom();
      setCurrentZoom(z);
      callbacksRef.current.onZoomChange(z);
      maybeLoadAllDistricts(z);
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      callbacksRef.current.onCenterChange?.({ lat: c.lat, lng: c.lng });
    });

    // Hover tooltips
    const setPointer = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    };

    map.on('mousemove', 'stations-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      setPointer();
      const props = feat.properties as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.35;color:#183D32;">
            <strong>${props.name}</strong><br/>
            <span>${props.river} River · ${props.district}, ${props.state}</span><br/>
            <span style="color:#6B7280;font-size:10.5px;">Live water level: Unavailable</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'stations-circle', clearPointer);

    map.on('mousemove', 'rivers-line-hit', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      setPointer();
      const props = feat.properties as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:12px;color:#0B4F6C;">
            <strong>${props.name} River</strong><br/>
            <span style="color:#4B5563;font-size:10.5px;">${props.basin} · Click for details</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'rivers-line-hit', clearPointer);

    map.on('mousemove', 'bihar-fill', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const props = feat.properties as Record<string, string>;
      if (map.getZoom() >= 6.4) {
        popup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-family:Inter,sans-serif;font-size:12px;color:#183D32;">
              <strong>${props.district}, Bihar</strong><br/>
              <span style="font-size:10.5px;color:#525B54;">Historical Ref: ${props.riskCategory} Risk</span>
            </div>`
          )
          .addTo(map);
      }
    });
    map.on('mouseleave', 'bihar-fill', () => popup.remove());

    map.on('mousemove', 'emergency-sos-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      setPointer();
      const props = feat.properties as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:12px;color:#991B1B;">
            <strong>SOS: ${props.category}</strong><br/>
            <span style="color:#374151;font-size:10.5px;">${props.locationLabel} · ${props.priority} Priority (DEMO)</span><br/>
            <span style="color:#6B7280;font-size:10px;">Click for details</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'emergency-sos-circle', clearPointer);

    map.on('mousemove', 'rescue-teams-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      setPointer();
      const props = feat.properties as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:12px;color:#0B4F6C;">
            <strong>${props.name}</strong><br/>
            <span style="color:#374151;font-size:10.5px;">${props.unit} · ${props.status} (DEMO)</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'rescue-teams-circle', clearPointer);

    map.on('mousemove', 'emergency-shelters-circle', (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat) return;
      setPointer();
      const props = feat.properties as Record<string, string>;
      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:Inter,sans-serif;font-size:12px;color:#183D32;">
            <strong>Shelter: ${props.name}</strong><br/>
            <span style="color:#374151;font-size:10.5px;">${props.district} · Cap ${props.occupied}/${props.capacity}</span>
          </div>`
        )
        .addTo(map);
    });
    map.on('mouseleave', 'emergency-shelters-circle', clearPointer);

    // Master Click Handler — prioritized cleanly from SOS -> rescue -> shelter -> station -> river -> district -> state -> reverse geocode
    map.on('click', (e: maplibregl.MapMouseEvent) => {
      const sosHits = map.queryRenderedFeatures(e.point, { layers: ['emergency-sos-circle'] });
      if (sosHits.length > 0) {
        const id = String((sosHits[0].properties as Record<string, unknown>)?.id || '');
        const found = callbacksRef.current.sosRequests.find((s) => s.id === id);
        if (found) {
          callbacksRef.current.onSelectSOS?.(found);
          return;
        }
      }

      const teamHits = map.queryRenderedFeatures(e.point, { layers: ['rescue-teams-circle'] });
      if (teamHits.length > 0) {
        const id = String((teamHits[0].properties as Record<string, unknown>)?.id || '');
        const found = callbacksRef.current.rescueTeams.find((t) => t.id === id);
        if (found) {
          callbacksRef.current.onSelectRescueTeam?.(found);
          return;
        }
      }

      const shelterHits = map.queryRenderedFeatures(e.point, { layers: ['emergency-shelters-circle'] });
      if (shelterHits.length > 0) {
        const id = String((shelterHits[0].properties as Record<string, unknown>)?.id || '');
        const found = callbacksRef.current.shelters.find((sh) => sh.id === id);
        if (found) {
          callbacksRef.current.onSelectShelter?.(found);
          return;
        }
      }

      const stationHits = map.queryRenderedFeatures(e.point, { layers: ['stations-circle'] });
      if (stationHits.length > 0) {
        const id = String((stationHits[0].properties as Record<string, unknown>)?.id || '');
        const station = VERIFIED_MONITORING_STATIONS.find((s) => s.id === id);
        if (station) {
          callbacksRef.current.onSelectLocation({
            lat: station.lat,
            lng: station.lng,
            hintName: station.name,
            hintState: station.state,
            hintDistrict: station.district,
            fromStation: station,
          });
          return;
        }
      }

      const riverHits = map.queryRenderedFeatures(e.point, { layers: ['rivers-line-hit'] });
      if (riverHits.length > 0 && map.getZoom() < 11) {
        const rp = (riverHits[0].properties || {}) as Record<string, string>;
        callbacksRef.current.onSelectRiver({
          name: rp.name || 'Unnamed River',
          basin: rp.basin || 'Indian River Basin',
          source: rp.source || 'Natural Earth 1:10m Physical Vectors',
        });
        return;
      }

      let hintState: string | undefined;
      let hintDistrict: string | undefined;
      let fromGeoJsonBoundary = false;

      const biharHits = map.queryRenderedFeatures(e.point, { layers: ['bihar-fill'] });
      if (biharHits.length > 0) {
        const bp = (biharHits[0].properties || {}) as Record<string, string>;
        hintState = 'Bihar';
        hintDistrict = bp.district;
        fromGeoJsonBoundary = true;
      } else {
        const distHits = map.queryRenderedFeatures(e.point, { layers: ['india-dist-fill'] });
        if (distHits.length > 0) {
          const dp = (distHits[0].properties || {}) as Record<string, string>;
          hintState = dp.st_nm;
          hintDistrict = dp.district;
          fromGeoJsonBoundary = true;
        } else {
          const stateHits = map.queryRenderedFeatures(e.point, { layers: ['states-fill'] });
          if (stateHits.length > 0) {
            hintState = String((stateHits[0].properties as Record<string, unknown>)?.st_nm || '');
          }
        }
      }

      callbacksRef.current.onSelectLocation({
        lat: e.lngLat.lat,
        lng: e.lngLat.lng,
        hintState,
        hintDistrict,
        fromGeoJsonBoundary,
      });
    });

    map.on('error', () => {
      // Tile-level transient errors shouldn't crash the whole map UI
    });

    mapRef.current = map;

    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => map.resize(), 120);
    };
    document.addEventListener('fullscreenchange', handleFsChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update base raster tiles & layer emphasis when layerMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const base = getBaseTileUrls(layerMode);
    const baseSrc = map.getSource('base-raster') as maplibregl.RasterTileSource | undefined;
    if (baseSrc && 'setTiles' in baseSrc && typeof baseSrc.setTiles === 'function') {
      baseSrc.setTiles(base.tiles);
    }

    map.setLayoutProperty(
      'sat-overlay-layer',
      'visibility',
      layerMode === 'satellite' ? 'visible' : 'none'
    );

    // Adjust label colors on dark satellite imagery
    const isSat = layerMode === 'satellite';
    map.setPaintProperty('states-label', 'text-color', isSat ? '#FFFFFF' : '#183D32');
    map.setPaintProperty('states-label', 'text-halo-color', isSat ? '#0B1612' : '#FFFFFF');
    map.setPaintProperty('bihar-label', 'text-color', isSat ? '#FFFFFF' : '#112D24');
    map.setPaintProperty('bihar-label', 'text-halo-color', isSat ? '#0B1612' : '#FAFAF7');
    map.setPaintProperty('states-line', 'line-color', isSat ? '#E8F0E7' : '#183D32');
    map.setPaintProperty('bihar-line', 'line-color', isSat ? '#FDE68A' : '#183D32');

    // Manage live RainViewer precipitation radar overlay
    const radarLayerId = 'rainviewer-radar-layer';
    const radarSourceId = 'rainviewer-radar-source';
    if (layerMode === 'rainfall') {
      let cancelled = false;
      onRadarStatusChange?.('Loading live RainViewer radar...');
      fetchRainViewerTileUrl().then((info) => {
        if (cancelled || !mapRef.current) return;
        const m = mapRef.current;
        if (!info) {
          onRadarStatusChange?.('Live radar feed unavailable — click any point for Open-Meteo rainfall');
          return;
        }
        onRadarStatusChange?.(`Live Radar: ${info.timeLabel} (RainViewer)`);
        if (m.getLayer(radarLayerId)) m.removeLayer(radarLayerId);
        if (m.getSource(radarSourceId)) m.removeSource(radarSourceId);
        m.addSource(radarSourceId, {
          type: 'raster',
          tiles: [info.tileUrl],
          tileSize: 256,
          maxzoom: 12,
        });
        m.addLayer(
          {
            id: radarLayerId,
            type: 'raster',
            source: radarSourceId,
            paint: { 'raster-opacity': 0.58 },
          },
          'rivers-line'
        );
      });
      return () => {
        cancelled = true;
      };
    } else {
      onRadarStatusChange?.(null);
      if (map.getLayer(radarLayerId)) map.removeLayer(radarLayerId);
      if (map.getSource(radarSourceId)) map.removeSource(radarSourceId);
    }
  }, [layerMode, ready, onRadarStatusChange]);

  // Update vector overlay visibilities cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const riverVis = showRivers || layerMode === 'rivers' ? 'visible' : 'none';
    map.setLayoutProperty('rivers-line', 'visibility', riverVis);
    map.setLayoutProperty('rivers-line-hit', 'visibility', riverVis);
    map.setLayoutProperty('rivers-label', 'visibility', riverVis);
    map.setPaintProperty(
      'rivers-line',
      'line-opacity',
      layerMode === 'rivers' ? 0.96 : 0.78
    );

    const riskActive =
      showRiskOverlay || layerMode === 'flood-risk' || layerMode === 'ai-prediction';
    map.setPaintProperty(
      'states-fill',
      'fill-opacity',
      riskActive
        ? layerMode === 'ai-prediction'
          ? 0.42
          : layerMode === 'flood-risk'
          ? 0.34
          : 0.16
        : 0.0
    );
    map.setPaintProperty(
      'bihar-fill',
      'fill-opacity',
      showBiharDistricts
        ? riskActive
          ? layerMode === 'ai-prediction'
            ? 0.52
            : layerMode === 'flood-risk'
            ? 0.44
            : 0.24
          : 0.03
        : 0
    );

    const biharVis = showBiharDistricts ? 'visible' : 'none';
    map.setLayoutProperty('bihar-fill', 'visibility', biharVis);
    map.setLayoutProperty('bihar-line', 'visibility', biharVis);
    map.setLayoutProperty('bihar-label', 'visibility', biharVis);
    map.setLayoutProperty('bihar-highlight', 'visibility', biharVis);

    const distVis = showAllDistricts ? 'visible' : 'none';
    map.setLayoutProperty('india-dist-fill', 'visibility', distVis);
    map.setLayoutProperty('india-dist-line', 'visibility', distVis);
    if (showAllDistricts && !allDistrictsRequestedRef.current) {
      allDistrictsRequestedRef.current = true;
      fetch('/data/india-districts.geojson')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            indiaDistrictsCache = d;
            const src = map.getSource('india-districts') as maplibregl.GeoJSONSource | undefined;
            src?.setData(d);
          }
        })
        .catch(() => {
          allDistrictsRequestedRef.current = false;
        });
    }

    const stVis = showStations || layerMode === 'water-level' ? 'visible' : 'none';
    map.setLayoutProperty('stations-circle', 'visibility', stVis);
    map.setLayoutProperty('stations-label', 'visibility', stVis);
    map.setPaintProperty(
      'stations-circle',
      'circle-color',
      layerMode === 'water-level' ? '#374151' : '#525B54'
    );

    const emergencyVis = showEmergency || layerMode === 'emergency' ? 'visible' : 'none';
    map.setLayoutProperty('emergency-sos-halo', 'visibility', emergencyVis);
    map.setLayoutProperty('emergency-sos-circle', 'visibility', emergencyVis);
    map.setLayoutProperty('emergency-shelters-circle', 'visibility', emergencyVis);
    map.setLayoutProperty('emergency-shelters-label', 'visibility', emergencyVis);

    const rescueVis = showRescue || layerMode === 'rescue' ? 'visible' : 'none';
    map.setLayoutProperty('rescue-teams-circle', 'visibility', rescueVis);
    map.setLayoutProperty('rescue-teams-label', 'visibility', rescueVis);
  }, [
    showRivers,
    showRiskOverlay,
    showBiharDistricts,
    showAllDistricts,
    showStations,
    showEmergency,
    showRescue,
    layerMode,
    ready,
  ]);

  // Keep Emergency SOS, Shelters, Rescue Teams & Highlighted Basin GeoJSON synced
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const sosSrc = map.getSource('emergency-sos') as maplibregl.GeoJSONSource | undefined;
    sosSrc?.setData({
      type: 'FeatureCollection',
      features: sosRequests.map((s) => ({
        type: 'Feature',
        properties: {
          id: s.id,
          category: s.category,
          priority: s.priority,
          locationLabel: s.locationLabel,
          status: s.status,
        },
        geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
      })),
    });
  }, [sosRequests, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const shSrc = map.getSource('emergency-shelters') as maplibregl.GeoJSONSource | undefined;
    shSrc?.setData({
      type: 'FeatureCollection',
      features: shelters.map((sh) => ({
        type: 'Feature',
        properties: {
          id: sh.id,
          name: sh.name,
          district: sh.district,
          capacity: sh.capacity,
          occupied: sh.occupied,
        },
        geometry: { type: 'Point', coordinates: [sh.lng, sh.lat] },
      })),
    });
  }, [shelters, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const teamSrc = map.getSource('rescue-teams') as maplibregl.GeoJSONSource | undefined;
    teamSrc?.setData({
      type: 'FeatureCollection',
      features: rescueTeams.map((t) => ({
        type: 'Feature',
        properties: {
          id: t.id,
          name: t.name,
          unit: t.unit,
          status: t.status,
        },
        geometry: { type: 'Point', coordinates: [t.lng, t.lat] },
      })),
    });
  }, [rescueTeams, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const bSrc = map.getSource('highlighted-basin') as maplibregl.GeoJSONSource | undefined;
    if (!highlightedBasin) {
      bSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const [west, south, east, north] = highlightedBasin.bbox;
    bSrc?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: highlightedBasin.name },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [west, south],
                [east, south],
                [east, north],
                [west, north],
                [west, south],
              ],
            ],
          },
        },
      ],
    });
  }, [highlightedBasin, ready]);

  // Highlight selected Bihar district & selected river
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter('bihar-highlight', ['==', ['get', 'district'], selectedDistrictName || '']);
  }, [selectedDistrictName, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (selectedRiverName) {
      map.setPaintProperty('rivers-line', 'line-color', [
        'case',
        ['==', ['get', 'name'], selectedRiverName],
        '#DC2626',
        '#0E7490',
      ]);
      map.setPaintProperty('rivers-line', 'line-width', [
        'case',
        ['==', ['get', 'name'], selectedRiverName],
        4.6,
        ['interpolate', ['linear'], ['zoom'], 4, 1.4, 8, 2.2, 12, 3.2],
      ]);
    } else {
      map.setPaintProperty('rivers-line', 'line-color', '#0E7490');
    }
  }, [selectedRiverName, ready]);

  // Smooth flyTo / fitBounds when search or buttons change target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    if (flyTarget.bbox) {
      map.fitBounds(
        [
          [flyTarget.bbox[0], flyTarget.bbox[1]],
          [flyTarget.bbox[2], flyTarget.bbox[3]],
        ],
        { padding: 36, maxZoom: 14, duration: 950 }
      );
    } else {
      map.flyTo({
        center: [flyTarget.lng, flyTarget.lat],
        zoom: flyTarget.zoom,
        duration: 950,
      });
    }
  }, [flyTarget]);

  // Update highlighted selected marker pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedPoint) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (!markerRef.current) {
      const el = document.createElement('div');
      el.className = 'w-4 h-4 rounded-full bg-[#183D32] border-[3px] border-white shadow-lg ring-4 ring-[#183D32]/30';
      markerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([selectedPoint.lng, selectedPoint.lat])
        .addTo(map);
    } else {
      markerRef.current.setLngLat([selectedPoint.lng, selectedPoint.lat]);
    }
  }, [selectedPoint]);

  const handleResetIndia = () => {
    mapRef.current?.flyTo({ center: [82.5, 22.8], zoom: 4.3, duration: 800 });
  };

  const handleFocusBihar = () => {
    mapRef.current?.fitBounds(
      [
        [83.32, 24.28],
        [88.29, 27.52],
      ],
      { padding: 28, duration: 850 }
    );
  };

  const handleLocateMe = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLocating(false);
        const { latitude, longitude } = pos.coords;
        mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 12.5, duration: 1000 });
        onSelectLocation({ lat: latitude, lng: longitude, hintName: 'My Current Location' });
      },
      (err) => {
        setGeoLocating(false);
        setGeoError(err.message || 'Unable to retrieve your current GPS location.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleToggleFullscreen = async () => {
    if (!mapWrapperRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await mapWrapperRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen denied in iframe sandbox
    }
  };

  const tier = getZoomTier(currentZoom);

  return (
    <div
      ref={mapWrapperRef}
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#DCDAD0] dark:border-[#24362D] bg-[#E8EFE7] shadow-sm`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Zoom Tier Indicator */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="px-3 py-1.5 rounded-lg bg-white/94 dark:bg-[#16221C]/94 backdrop-blur-xs border border-[#DCDAD0] dark:border-[#24362D] shadow-sm text-xs">
          <span className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Zoom Level {tier.level}: {tier.label}
          </span>
          <span className="hidden sm:inline text-[#525B54] dark:text-[#A8B9A0] ml-1.5">
            · {tier.description}
          </span>
        </div>
        {loadingData && (
          <div className="px-2.5 py-1.5 rounded-lg bg-white/94 dark:bg-[#16221C]/94 border border-[#DCDAD0] dark:border-[#24362D] text-[11px] flex items-center gap-1.5 text-[#183D32] dark:text-[#EEF2EE]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading boundaries…
          </div>
        )}
      </div>

      {/* Data/GPS Error Banner */}
      {(dataError || geoError) && (
        <div className="absolute top-14 left-3 z-10 max-w-sm px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs flex items-start gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{dataError || geoError}</span>
        </div>
      )}

      {/* Right-Side Interactive Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <div className="flex flex-col rounded-lg overflow-hidden bg-white/95 dark:bg-[#16221C]/95 border border-[#DCDAD0] dark:border-[#24362D] shadow-sm">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            title="Zoom In"
            className="w-9 h-9 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] border-b border-[#E7E8E1] dark:border-[#24362D] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            title="Zoom Out"
            className="w-9 h-9 flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleResetIndia}
          aria-label="Reset map to India"
          title="Reset to India View"
          className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#16221C]/95 border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] shadow-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleFocusBihar}
          title="Focus Bihar (38 Districts)"
          className="h-9 px-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-[10px] font-bold tracking-tight shadow-sm cursor-pointer"
        >
          Bihar
        </button>

        <button
          type="button"
          onClick={handleLocateMe}
          aria-label="Move to current location"
          title="Current GPS Location"
          className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#16221C]/95 border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] shadow-sm cursor-pointer"
        >
          {geoLocating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen map' : 'Open fullscreen map'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
          className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#16221C]/95 border border-[#DCDAD0] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] shadow-sm cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom-Left 5-Tier Risk Legend (above scale control) */}
      <div className="absolute bottom-9 left-3 z-10 bg-white/93 dark:bg-[#16221C]/93 backdrop-blur-xs border border-[#DCDAD0] dark:border-[#24362D] rounded-lg px-2.5 py-2 text-[10.5px] shadow-sm pointer-events-none hidden sm:flex items-center gap-2.5">
        <span className="flex items-center gap-1 text-[#242824] dark:text-[#EEF2EE]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" /> High
        </span>
        <span className="flex items-center gap-1 text-[#242824] dark:text-[#EEF2EE]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#E66A35]" /> Elevated
        </span>
        <span className="flex items-center gap-1 text-[#242824] dark:text-[#EEF2EE]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#EAB308]" /> Moderate
        </span>
        <span className="flex items-center gap-1 text-[#242824] dark:text-[#EEF2EE]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A]" /> Low
        </span>
        <span className="flex items-center gap-1 text-[#242824] dark:text-[#EEF2EE]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#9CA3AF]" /> No Data
        </span>
        <span className="flex items-center gap-1 text-[#0B4F6C] font-medium border-l border-[#DCDAD0] dark:border-[#24362D] pl-2">
          <span className="w-3 h-0.5 bg-[#0E7490] inline-block" /> Rivers
        </span>
      </div>
    </div>
  );
};
