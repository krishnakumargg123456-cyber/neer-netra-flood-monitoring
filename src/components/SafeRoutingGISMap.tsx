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
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  fetchRainViewerTileUrl,
  getZoomTier,
  type RiverGeoFeature,
} from '../data/geoDataService';
import { FLOOD_RISK_PALETTE, getHistoricalRisk } from '../data/floodRiskOverlay';
import {
  ROAD_STATUS_META,
  type EnhancedRoadSegment,
  type EnhancedShelter,
  type RouteAssessmentResult,
} from '../data/safeRoutingData';

export type RoutingBaseMap = 'standard' | 'satellite' | 'terrain';

export interface RoutingMapFlyTarget {
  lat: number;
  lng: number;
  zoom: number;
  bbox?: [number, number, number, number];
  nonce: number;
}

interface SafeRoutingGISMapProps {
  baseMap: RoutingBaseMap;
  showRivers: boolean;
  showFloodRisk: boolean;
  showRoadConditions: boolean;
  showShelters: boolean;
  showRainfall: boolean;
  shelters: EnhancedShelter[];
  roads: EnhancedRoadSegment[];
  selectedShelterId: string | null;
  selectedRoadId: string | null;
  originPoint: { lat: number; lng: number; label: string } | null;
  destinationShelter: EnhancedShelter | null;
  routeAssessment: RouteAssessmentResult | null;
  osrmRouteCoords?: [number, number][] | null;
  osrmRouteMeta?: { label: string; provider: string; isFallback?: boolean } | null;
  onClearOsrmRoute?: () => void;
  flyTarget: RoutingMapFlyTarget | null;
  userGpsPoint: { lat: number; lng: number } | null;
  gpsRadiusKm: number | null;
  onRiversLoaded: (rivers: RiverGeoFeature[]) => void;
  onSelectShelter: (shelter: EnhancedShelter) => void;
  onSelectRoad: (road: EnhancedRoadSegment) => void;
  onMapClick: (coords: { lat: number; lng: number }) => void;
  onZoomChange: (zoom: number) => void;
  onLocateClick: () => void;
  locating?: boolean;
  onRainfallStatusChange?: (label: string | null) => void;
  heightClass?: string;
}

// Module-level caches to avoid re-fetching bundled GeoJSONs across navigations
let routingStatesCache: GeoJSON.FeatureCollection | null = null;
let routingDistrictsCache: GeoJSON.FeatureCollection | null = null;
let routingBiharCache: GeoJSON.FeatureCollection | null = null;
let routingRiversCache: GeoJSON.FeatureCollection | null = null;

function getBaseStyleConfig(mode: RoutingBaseMap): {
  tiles: string[];
  overlayTiles?: string[];
  attribution: string;
  maxzoom: number;
} {
  if (mode === 'satellite') {
    return {
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      overlayTiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      attribution: 'Imagery © Esri, Maxar · Boundaries © Esri',
      maxzoom: 18,
    };
  }
  if (mode === 'terrain') {
    return {
      tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
      attribution: '© OpenStreetMap contributors, SRTM | © OpenTopoMap (CC-BY-SA)',
      maxzoom: 17,
    };
  }
  return {
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
    maxzoom: 19,
  };
}

function buildSheltersGeoJSON(shelters: EnhancedShelter[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: shelters.map((s) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [s.lng, s.lat],
      },
      properties: {
        id: s.id,
        name: s.name,
        kind: s.kind,
        isMedical: s.kind === 'Medical Facility' ? 1 : 0,
        verificationStatus: s.verificationStatus,
        provenance: s.provenance,
        district: s.district,
        state: s.state,
      },
    })),
  };
}

function buildRoadsGeoJSON(roads: EnhancedRoadSegment[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: roads.map((r) => ({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: r.coordinates.map(([lat, lng]) => [lng, lat]),
      },
      properties: {
        id: r.id,
        name: r.name,
        status: r.status,
        color: ROAD_STATUS_META[r.status].colorHex,
        isDashed: ROAD_STATUS_META[r.status].dash ? 1 : 0,
      },
    })),
  };
}

function buildCirclePolygon(lat: number, lng: number, radiusKm: number, steps = 48): GeoJSON.Feature {
  const coords: [number, number][] = [];
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
  }
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
    properties: {},
  };
}

function createPinElement(color: string, label: string, ringColor: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = '18px';
  el.style.height = '18px';
  el.style.borderRadius = '9999px';
  el.style.backgroundColor = color;
  el.style.border = `3px solid ${ringColor}`;
  el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.28)';
  el.title = label;
  return el;
}

export const SafeRoutingGISMap: React.FC<SafeRoutingGISMapProps> = ({
  baseMap,
  showRivers,
  showFloodRisk,
  showRoadConditions,
  showShelters,
  showRainfall,
  shelters,
  roads,
  selectedShelterId,
  selectedRoadId,
  originPoint,
  destinationShelter,
  routeAssessment,
  osrmRouteCoords = null,
  osrmRouteMeta = null,
  onClearOsrmRoute,
  flyTarget,
  userGpsPoint,
  gpsRadiusKm,
  onRiversLoaded,
  onSelectShelter,
  onSelectRoad,
  onMapClick,
  onZoomChange,
  onLocateClick,
  locating = false,
  onRainfallStatusChange,
  heightClass = 'h-[520px] sm:h-[600px]',
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const originMarkerRef = useRef<maplibregl.Marker | null>(null);
  const gpsMarkerRef = useRef<maplibregl.Marker | null>(null);
  const districtsRequestedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [loadingGeo, setLoadingGeo] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState(4.5);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const refs = useRef({
    shelters,
    roads,
    onSelectShelter,
    onSelectRoad,
    onMapClick,
    onZoomChange,
    onRiversLoaded,
  });
  refs.current = {
    shelters,
    roads,
    onSelectShelter,
    onSelectRoad,
    onMapClick,
    onZoomChange,
    onRiversLoaded,
  };

  // Initialize MapLibre GL JS instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const base = getBaseStyleConfig(baseMap);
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
          'base-overlay': {
            type: 'raster',
            tiles: base.overlayTiles || [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
          },
          'rain-radar': {
            type: 'raster',
            tiles: ['https://tilecache.rainviewer.com/v2/radar/nowcast_0/256/{z}/{x}/{y}/2/1_1.png'],
            tileSize: 256,
            maxzoom: 12,
            attribution: 'Radar © RainViewer',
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
          'gps-radius': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'assessment-route': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'osrm-route': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'road-segments': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          shelters: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
            cluster: true,
            clusterMaxZoom: 11,
            clusterRadius: 46,
          },
        },
        layers: [
          {
            id: 'base-raster-layer',
            type: 'raster',
            source: 'base-raster',
          },
          {
            id: 'base-overlay-layer',
            type: 'raster',
            source: 'base-overlay',
            layout: { visibility: baseMap === 'satellite' ? 'visible' : 'none' },
          },
          {
            id: 'states-risk-fill',
            type: 'fill',
            source: 'india-states',
            paint: {
              'fill-color': ['coalesce', ['get', 'riskColor'], '#E2E8F0'],
              'fill-opacity': showFloodRisk ? 0.24 : 0,
            },
          },
          {
            id: 'states-outline',
            type: 'line',
            source: 'india-states',
            paint: {
              'line-color': '#183D32',
              'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 8, 1.6],
              'line-opacity': 0.55,
            },
          },
          {
            id: 'india-districts-line',
            type: 'line',
            source: 'india-districts',
            minzoom: 6.2,
            paint: {
              'line-color': '#525B54',
              'line-width': 0.65,
              'line-opacity': 0.42,
            },
          },
          {
            id: 'bihar-risk-fill',
            type: 'fill',
            source: 'bihar-districts',
            minzoom: 6,
            paint: {
              'fill-color': ['coalesce', ['get', 'riskColor'], '#E2E8F0'],
              'fill-opacity': showFloodRisk ? 0.34 : 0,
            },
          },
          {
            id: 'bihar-districts-line',
            type: 'line',
            source: 'bihar-districts',
            minzoom: 5.8,
            paint: {
              'line-color': '#183D32',
              'line-width': 0.85,
              'line-opacity': 0.62,
            },
          },
          {
            id: 'rain-radar-layer',
            type: 'raster',
            source: 'rain-radar',
            layout: { visibility: showRainfall ? 'visible' : 'none' },
            paint: { 'raster-opacity': 0.55 },
          },
          {
            id: 'rivers-line',
            type: 'line',
            source: 'india-rivers',
            layout: {
              visibility: showRivers ? 'visible' : 'none',
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': '#1D6FA5',
              'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 8, 2.6, 12, 3.8],
              'line-opacity': 0.82,
            },
          },
          {
            id: 'gps-radius-fill',
            type: 'fill',
            source: 'gps-radius',
            paint: {
              'fill-color': '#183D32',
              'fill-opacity': 0.08,
            },
          },
          {
            id: 'gps-radius-outline',
            type: 'line',
            source: 'gps-radius',
            paint: {
              'line-color': '#183D32',
              'line-width': 1.5,
              'line-dasharray': [3, 3],
              'line-opacity': 0.65,
            },
          },
          {
            id: 'assessment-route-line',
            type: 'line',
            source: 'assessment-route',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': ['coalesce', ['get', 'color'], '#52606D'],
              'line-width': 3,
              'line-dasharray': [2, 2.2],
              'line-opacity': 0.72,
            },
          },
          {
            id: 'osrm-route-casing',
            type: 'line',
            source: 'osrm-route',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#FFFFFF',
              'line-width': 7.5,
              'line-opacity': 0.92,
            },
          },
          {
            id: 'osrm-route-line',
            type: 'line',
            source: 'osrm-route',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': ['coalesce', ['get', 'color'], '#13342A'],
              'line-width': 4.4,
              'line-opacity': 0.96,
            },
          },
          {
            id: 'roads-solid',
            type: 'line',
            source: 'road-segments',
            filter: ['==', ['get', 'isDashed'], 0],
            layout: {
              visibility: showRoadConditions ? 'visible' : 'none',
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': ['get', 'color'],
              'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3.2, 12, 5.5],
              'line-opacity': 0.92,
            },
          },
          {
            id: 'roads-dashed',
            type: 'line',
            source: 'road-segments',
            filter: ['==', ['get', 'isDashed'], 1],
            layout: {
              visibility: showRoadConditions ? 'visible' : 'none',
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': '#64748B',
              'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 12, 4.5],
              'line-dasharray': [2, 2.2],
              'line-opacity': 0.9,
            },
          },
          {
            id: 'roads-selected-halo',
            type: 'line',
            source: 'road-segments',
            filter: ['==', ['get', 'id'], ''],
            layout: {
              visibility: showRoadConditions ? 'visible' : 'none',
              'line-cap': 'round',
            },
            paint: {
              'line-color': '#FFFFFF',
              'line-width': 9,
              'line-opacity': 0.85,
            },
          },
          // Clustered shelter markers
          {
            id: 'shelter-clusters',
            type: 'circle',
            source: 'shelters',
            filter: ['has', 'point_count'],
            layout: { visibility: showShelters ? 'visible' : 'none' },
            paint: {
              'circle-color': [
                'step',
                ['get', 'point_count'],
                '#183D32',
                4,
                '#244B3B',
                8,
                '#112D24',
              ],
              'circle-radius': ['step', ['get', 'point_count'], 17, 4, 21, 8, 25],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FAFAF7',
            },
          },
          {
            id: 'shelter-cluster-count',
            type: 'symbol',
            source: 'shelters',
            filter: ['has', 'point_count'],
            layout: {
              visibility: showShelters ? 'visible' : 'none',
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 12,
            },
            paint: {
              'text-color': '#FAFAF7',
            },
          },
          {
            id: 'shelter-points',
            type: 'circle',
            source: 'shelters',
            filter: ['!', ['has', 'point_count']],
            layout: { visibility: showShelters ? 'visible' : 'none' },
            paint: {
              'circle-color': [
                'case',
                ['==', ['get', 'isMedical'], 1],
                '#1D4ED8',
                '#183D32',
              ],
              'circle-radius': [
                'case',
                ['==', ['get', 'id'], ''],
                11,
                8.5,
              ],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FAFAF7',
            },
          },
        ],
      },
      center: [82.8, 22.8],
      zoom: 4.5,
      minZoom: 3.4,
      maxZoom: 18,
      maxBounds: [
        [58, 3],
        [108, 41],
      ],
    });

    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

    map.once('style.load', async () => {
      mapRef.current = map;
      setReady(true);

      // Load core bundled GeoJSON datasets in parallel
      try {
        setLoadingGeo(true);
        const [statesRes, riversRes, biharRes] = await Promise.all([
          routingStatesCache ? Promise.resolve(routingStatesCache) : fetch('/data/india-states-only.geojson').then((r) => r.json()),
          routingRiversCache ? Promise.resolve(routingRiversCache) : fetch('/data/india-rivers.geojson').then((r) => r.json()),
          routingBiharCache ? Promise.resolve(routingBiharCache) : fetch('/data/bihar-districts.geojson').then((r) => r.json()),
        ]);

        if (!routingStatesCache) {
          const decorated: GeoJSON.FeatureCollection = {
            ...statesRes,
            features: (statesRes.features || []).map((f: GeoJSON.Feature) => {
              const props = (f.properties || {}) as Record<string, unknown>;
              const name = String(
                props.st_nm || props.ST_NM || props.NAME_1 || props.name || ''
              );
              const risk = getHistoricalRisk(name);
              return {
                ...f,
                properties: {
                  ...f.properties,
                  riskColor: FLOOD_RISK_PALETTE[risk.category]?.fill || '#E2E8F0',
                },
              };
            }),
          };
          routingStatesCache = decorated;
        }
        if (!routingRiversCache) {
          routingRiversCache = riversRes as GeoJSON.FeatureCollection;
        }
        if (!routingBiharCache) {
          const decoratedBihar: GeoJSON.FeatureCollection = {
            ...biharRes,
            features: (biharRes.features || []).map((f: GeoJSON.Feature) => {
              const props = (f.properties || {}) as Record<string, unknown>;
              const name = String(
                props.dtname || props.DISTRICT || props.district || props.name || ''
              );
              const risk = getHistoricalRisk('Bihar', name);
              return {
                ...f,
                properties: {
                  ...f.properties,
                  riskColor: FLOOD_RISK_PALETTE[risk.category]?.fill || '#E2E8F0',
                },
              };
            }),
          };
          routingBiharCache = decoratedBihar;
        }

        const statesData = routingStatesCache;
        const riversData = routingRiversCache;
        const biharData = routingBiharCache;

        if (statesData) {
          (map.getSource('india-states') as maplibregl.GeoJSONSource)?.setData(statesData);
        }
        if (riversData) {
          (map.getSource('india-rivers') as maplibregl.GeoJSONSource)?.setData(riversData);
          const riverFeatures = (riversData.features || []) as unknown as RiverGeoFeature[];
          refs.current.onRiversLoaded(riverFeatures);
        }
        if (biharData) {
          (map.getSource('bihar-districts') as maplibregl.GeoJSONSource)?.setData(biharData);
        }
      } catch (err) {
        console.error('Failed loading GeoJSON layers', err);
        setGeoError('Some bundled boundary layers could not be loaded.');
      } finally {
        setLoadingGeo(false);
      }

      // Lazy-load all-India districts when user zooms in >= 6
      const ensureAllDistricts = async () => {
        if (districtsRequestedRef.current || map.getZoom() < 5.8) return;
        districtsRequestedRef.current = true;
        try {
          if (!routingDistrictsCache) {
            routingDistrictsCache = await fetch('/data/india-districts.geojson').then((r) => r.json());
          }
          (map.getSource('india-districts') as maplibregl.GeoJSONSource)?.setData(routingDistrictsCache!);
        } catch {
          districtsRequestedRef.current = false;
        }
      };

      map.on('zoomend', () => {
        const z = map.getZoom();
        setCurrentZoom(z);
        refs.current.onZoomChange(z);
        void ensureAllDistricts();
      });

      // Cluster click expands zoom
      map.on('click', 'shelter-clusters', async (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['shelter-clusters'] });
        const clusterId = features[0]?.properties?.cluster_id;
        if (clusterId === undefined) return;
        const src = map.getSource('shelters') as maplibregl.GeoJSONSource;
        try {
          const zoom = await src.getClusterExpansionZoom(clusterId);
          const geom = features[0].geometry as GeoJSON.Point;
          map.easeTo({ center: geom.coordinates as [number, number], zoom: Math.min(zoom + 0.5, 14) });
        } catch {
          // ignore
        }
      });

      // Shelter click
      map.on('click', 'shelter-points', (e) => {
        const feat = e.features?.[0];
        const id = feat?.properties?.id;
        if (!id) return;
        const found = refs.current.shelters.find((s) => s.id === id);
        if (found) refs.current.onSelectShelter(found);
      });

      // Road click
      const handleRoadClick = (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const id = feat?.properties?.id;
        if (!id) return;
        const found = refs.current.roads.find((r) => r.id === id);
        if (found) refs.current.onSelectRoad(found);
      };
      map.on('click', 'roads-solid', handleRoadClick);
      map.on('click', 'roads-dashed', handleRoadClick);

      // General map click (ignore if clicking interactive marker or road)
      map.on('click', (e) => {
        const interactive = map.queryRenderedFeatures(e.point, {
          layers: ['shelter-clusters', 'shelter-points', 'roads-solid', 'roads-dashed'],
        });
        if (interactive.length > 0) return;
        refs.current.onMapClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      const pointerLayers = ['shelter-clusters', 'shelter-points', 'roads-solid', 'roads-dashed'];
      pointerLayers.forEach((lyr) => {
        map.on('mouseenter', lyr, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', lyr, () => {
          map.getCanvas().style.cursor = '';
        });
      });

      // Ensure roads-selected-halo renders underneath roads-solid/dashed
      if (map.getLayer('roads-selected-halo') && map.getLayer('roads-solid')) {
        map.moveLayer('roads-selected-halo', 'roads-solid');
      }
    });

    return () => {
      originMarkerRef.current?.remove();
      gpsMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update base map raster source when switching Standard / Satellite / Terrain
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const cfg = getBaseStyleConfig(baseMap);
    const src = map.getSource('base-raster') as maplibregl.RasterTileSource | undefined;
    if (src && typeof src.setTiles === 'function') {
      src.setTiles(cfg.tiles);
    }
    if (map.getLayer('base-overlay-layer')) {
      map.setLayoutProperty(
        'base-overlay-layer',
        'visibility',
        baseMap === 'satellite' ? 'visible' : 'none'
      );
    }
  }, [baseMap, ready]);

  // Toggle independent overlay layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer('rivers-line')) {
      map.setLayoutProperty('rivers-line', 'visibility', showRivers ? 'visible' : 'none');
    }
    if (map.getLayer('states-risk-fill')) {
      map.setPaintProperty('states-risk-fill', 'fill-opacity', showFloodRisk ? 0.24 : 0);
    }
    if (map.getLayer('bihar-risk-fill')) {
      map.setPaintProperty('bihar-risk-fill', 'fill-opacity', showFloodRisk ? 0.34 : 0);
    }
    ['roads-solid', 'roads-dashed', 'roads-selected-halo'].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showRoadConditions ? 'visible' : 'none');
      }
    });
    ['shelter-clusters', 'shelter-cluster-count', 'shelter-points'].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showShelters ? 'visible' : 'none');
      }
    });
  }, [showRivers, showFloodRisk, showRoadConditions, showShelters, ready]);

  // Live RainViewer radar tile update when rainfall layer toggled on
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!showRainfall) {
      if (map.getLayer('rain-radar-layer')) {
        map.setLayoutProperty('rain-radar-layer', 'visibility', 'none');
      }
      onRainfallStatusChange?.(null);
      return;
    }

    let cancelled = false;
    (async () => {
      const info = await fetchRainViewerTileUrl();
      if (cancelled || !mapRef.current) return;
      if (info) {
        const src = map.getSource('rain-radar') as maplibregl.RasterTileSource | undefined;
        if (src && typeof src.setTiles === 'function') {
          src.setTiles([info.tileUrl]);
        }
        if (map.getLayer('rain-radar-layer')) {
          map.setLayoutProperty('rain-radar-layer', 'visibility', 'visible');
        }
        onRainfallStatusChange?.(`Live radar · ${info.timeLabel}`);
      } else {
        if (map.getLayer('rain-radar-layer')) {
          map.setLayoutProperty('rain-radar-layer', 'visibility', 'none');
        }
        onRainfallStatusChange?.('Radar feed currently unavailable');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showRainfall, ready, onRainfallStatusChange]);

  // Push updated shelters & roads GeoJSON into MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('shelters') as maplibregl.GeoJSONSource)?.setData(buildSheltersGeoJSON(shelters));
  }, [shelters, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('road-segments') as maplibregl.GeoJSONSource)?.setData(buildRoadsGeoJSON(roads));
  }, [roads, ready]);

  // Highlight selected shelter & road
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer('shelter-points')) {
      map.setPaintProperty('shelter-points', 'circle-radius', [
        'case',
        ['==', ['get', 'id'], selectedShelterId || ''],
        12,
        8.5,
      ]);
      map.setPaintProperty('shelter-points', 'circle-stroke-width', [
        'case',
        ['==', ['get', 'id'], selectedShelterId || ''],
        4,
        2.5,
      ]);
    }
    if (map.getLayer('roads-selected-halo')) {
      map.setFilter('roads-selected-halo', ['==', ['get', 'id'], selectedRoadId || '']);
    }
  }, [selectedShelterId, selectedRoadId, ready]);

  // Render origin-to-destination route assessment corridor line
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource('assessment-route') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!originPoint || !destinationShelter || !routeAssessment) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const lineColor =
      routeAssessment.status === 'VERIFIED CLEAR'
        ? '#175132'
        : routeAssessment.status === 'CAUTION'
        ? '#7D5312'
        : routeAssessment.status === 'FLOOD-AFFECTED'
        ? '#A62828'
        : '#52606D';

    // Keep subtle corridor line only when no live OSRM road route is plotted
    const hideAssessment = Array.isArray(osrmRouteCoords) && osrmRouteCoords.length >= 2;
    src.setData({
      type: 'FeatureCollection',
      features: hideAssessment
        ? []
        : [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [
                  [originPoint.lng, originPoint.lat],
                  [destinationShelter.lng, destinationShelter.lat],
                ],
              },
              properties: { color: lineColor },
            },
          ],
    });
  }, [originPoint, destinationShelter, routeAssessment, osrmRouteCoords, ready]);

  // Render REAL OSRM road geometry polyline and fit map bounds smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource('osrm-route') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!osrmRouteCoords || osrmRouteCoords.length < 2) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const lineCoords = osrmRouteCoords.map(([latPt, lngPt]) => [lngPt, latPt] as [number, number]);
    const color = osrmRouteMeta?.isFallback ? '#52606D' : '#13342A';

    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: lineCoords,
          },
          properties: { color },
        },
      ],
    });

    const bounds = lineCoords.reduce(
      (b, coord) => b.extend(coord),
      new maplibregl.LngLatBounds(lineCoords[0], lineCoords[0])
    );
    map.fitBounds(bounds, { padding: 64, maxZoom: 14, duration: 750 });
  }, [osrmRouteCoords, osrmRouteMeta, ready]);

  // Origin pin marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    originMarkerRef.current?.remove();
    originMarkerRef.current = null;
    if (!originPoint) return;
    const el = createPinElement('#7D5312', `Origin: ${originPoint.label}`, '#FFFFFF');
    originMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([originPoint.lng, originPoint.lat])
      .addTo(map);
  }, [originPoint, ready]);

  // User live GPS marker & radius ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    gpsMarkerRef.current?.remove();
    gpsMarkerRef.current = null;
    const radiusSrc = map.getSource('gps-radius') as maplibregl.GeoJSONSource | undefined;

    if (!userGpsPoint) {
      radiusSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const el = createPinElement('#183D32', 'Your GPS Location', '#A8B9A0');
    gpsMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([userGpsPoint.lng, userGpsPoint.lat])
      .addTo(map);

    if (gpsRadiusKm && gpsRadiusKm > 0) {
      radiusSrc?.setData({
        type: 'FeatureCollection',
        features: [buildCirclePolygon(userGpsPoint.lat, userGpsPoint.lng, gpsRadiusKm)],
      });
    } else {
      radiusSrc?.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [userGpsPoint, gpsRadiusKm, ready]);

  // Fly to target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !flyTarget) return;
    if (flyTarget.bbox) {
      map.fitBounds(
        [
          [flyTarget.bbox[0], flyTarget.bbox[1]],
          [flyTarget.bbox[2], flyTarget.bbox[3]],
        ],
        { padding: 48, maxZoom: Math.max(flyTarget.zoom, 11.5), duration: 750 }
      );
    } else {
      map.flyTo({
        center: [flyTarget.lng, flyTarget.lat],
        zoom: flyTarget.zoom,
        duration: 750,
      });
    }
  }, [flyTarget, ready]);

  // Fullscreen handler
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => mapRef.current?.resize(), 150);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void wrapperRef.current.requestFullscreen?.();
    }
  };

  const resetView = () => {
    mapRef.current?.flyTo({ center: [82.8, 22.8], zoom: 4.5, duration: 650 });
  };

  const tier = getZoomTier(currentZoom);

  return (
    <div
      ref={wrapperRef}
      className={`relative rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] bg-[#E8F0E7] dark:bg-[#14201A] ${
        isFullscreen ? 'w-screen h-screen rounded-none' : heightClass
      }`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-left geographic hierarchy readout */}
      <div className="absolute top-3 left-3 z-10 pointer-events-none bg-[#FAFAF7]/92 dark:bg-[#101915]/92 backdrop-blur-sm border border-[#E7E8E1] dark:border-[#24362D] rounded-lg px-3 py-1.5 text-[11px] text-[#242824] dark:text-[#EEF2EE] shadow-xs">
        <span className="font-semibold text-[#183D32] dark:text-[#A8B9A0]">{tier.label}</span>
        <span className="mx-1.5 text-[#A8B9A0] dark:text-[#3D5247]" aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-[#525B54] dark:text-[#C5D1C7]">
          z{currentZoom.toFixed(1)}
        </span>
      </div>

      {/* Top-right map action controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="w-9 h-9 rounded-lg bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="w-9 h-9 rounded-lg bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer shadow-xs"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onLocateClick}
          disabled={locating}
          aria-label="Center on my GPS location"
          title="My GPS location"
          className="w-9 h-9 rounded-lg bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer shadow-xs disabled:opacity-60"
        >
          {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label="Reset map to India view"
          title="Reset to India view"
          className="w-9 h-9 rounded-lg bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer shadow-xs"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}
          className="w-9 h-9 rounded-lg bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer shadow-xs"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Loading / Error overlays */}
      {loadingGeo && (
        <div className="absolute bottom-10 left-3 z-10 bg-[#FAFAF7]/95 dark:bg-[#16221C]/95 border border-[#E7E8E1] dark:border-[#24362D] rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs text-[#242824] dark:text-[#EEF2EE]">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#183D32] dark:text-[#A8B9A0]" />
          Loading India administrative & river GeoJSON…
        </div>
      )}
      {geoError && (
        <div className="absolute bottom-10 left-3 z-10 bg-[#FBF2F2] dark:bg-[#3B1616] border border-[#E5BABA] dark:border-[#7F1D1D] rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs text-[#A62828] dark:text-[#FCA5A5]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {geoError}
        </div>
      )}
      {osrmRouteCoords && osrmRouteCoords.length >= 2 && osrmRouteMeta && (
        <div className="absolute bottom-10 right-3 z-10 bg-[#F6F6F2]/95 dark:bg-[#141E19]/95 backdrop-blur-sm border border-[#13342A]/30 dark:border-[#6EA888]/40 rounded-lg px-3 py-1.5 flex items-center gap-2.5 text-[11px] text-[#13342A] dark:text-[#EEF2EE] shadow-xs">
          <span
            className="w-4 h-1 rounded-xs shrink-0"
            style={{ backgroundColor: osrmRouteMeta.isFallback ? '#52606D' : '#13342A' }}
          />
          <span className="font-medium truncate max-w-[200px]">{osrmRouteMeta.label}</span>
          <span className="text-[10px] font-mono text-[#525B54] dark:text-[#A8B9A0]">
            {osrmRouteMeta.provider}
          </span>
          {onClearOsrmRoute && (
            <button
              type="button"
              onClick={onClearOsrmRoute}
              className="text-[10.5px] font-medium underline hover:opacity-75 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
};
