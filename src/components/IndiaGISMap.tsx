import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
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
  fetchRainViewerRadarFrames,
  getZoomTier,
  type RadarFrameInfo,
} from '../data/geoDataService';
import { FLOOD_RISK_PALETTE, getHistoricalRisk } from '../data/floodRiskOverlay';
import type { RescueTeam, RiverBasin, RoadSegment, SafeShelter, SOSRequest } from '../types';
import type { NasaEonetEvent } from '../data/apiClient';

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
  fromGPS?: boolean;
}

export interface StateIndexEntry {
  name: string;
  stCode: string;
  districtCount: number;
  riskCategory: string;
  lat: number;
  lng: number;
  bbox: [number, number, number, number];
}

export interface DistrictIndexEntry {
  name: string;
  state: string;
  dtCode: string;
  riskCategory: string;
  lat: number;
  lng: number;
  bbox: [number, number, number, number];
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
  showRoads?: boolean;
  showHazards?: boolean;
  preferBackendRadar?: boolean;
  radarFrameUrl?: string | null;
  basins?: RiverBasin[];
  sosRequests?: SOSRequest[];
  rescueTeams?: RescueTeam[];
  shelters?: SafeShelter[];
  roads?: RoadSegment[];
  eonetHazards?: NasaEonetEvent[];
  activeRouteCoords?: [number, number][] | null;
  highlightedBasin?: ConfigurableBasinRegion | null;
  flyTarget: MapFlyTarget | null;
  selectedPoint: { lat: number; lng: number; label: string } | null;
  selectedStateName?: string | null;
  selectedDistrictName?: string | null;
  selectedRiverName?: string | null;
  onRiversLoaded: (rivers: RiverGeoFeature[]) => void;
  onStatesIndexLoaded?: (states: StateIndexEntry[]) => void;
  onAllDistrictsIndexLoaded?: (districts: DistrictIndexEntry[]) => void;
  onBiharDistrictListLoaded?: (
    districts: { name: string; dtCode: string; lat: number; lng: number; bbox: [number, number, number, number] }[]
  ) => void;
  onSelectLocation: (payload: MapClickPayload) => void;
  onSelectRiver: (river: { name: string; basin: string; source: string }) => void;
  onSelectSOS?: (sos: SOSRequest) => void;
  onSelectShelter?: (shelter: SafeShelter) => void;
  onSelectRescueTeam?: (team: RescueTeam) => void;
  onSelectHazard?: (hazard: NasaEonetEvent) => void;
  onZoomChange: (zoom: number) => void;
  onCenterChange?: (coords: { lat: number; lng: number }) => void;
  onRadarStatusChange?: (status: string | null) => void;
  onRadarFramesLoaded?: (frames: RadarFrameInfo[]) => void;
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

interface BaseTileConfig {
  url: string;
  overlayUrl?: string;
  attribution: string;
  maxZoom: number;
  isDarkBase: boolean;
}

function getBaseTileConfig(mode: GISLayerMode): BaseTileConfig {
  switch (mode) {
    case 'satellite':
    case 'flood-risk':
    case 'ai-prediction':
      return {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        overlayUrl:
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics · Boundaries © Esri',
        maxZoom: 18,
        isDarkBase: true,
      };
    case 'terrain':
      return {
        url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
        attribution: '© OpenStreetMap contributors, SRTM | © OpenTopoMap (CC-BY-SA)',
        maxZoom: 17,
        isDarkBase: false,
      };
    case 'rivers':
      return {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles © Esri — Esri, USGS, NOAA',
        maxZoom: 18,
        isDarkBase: false,
      };
    case 'rainfall':
    case 'water-level':
    case 'emergency':
    case 'rescue':
      return {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        overlayUrl:
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles © Esri — Esri, DeLorme, NAVTEQ',
        maxZoom: 16,
        isDarkBase: false,
      };
    case 'standard':
    default:
      return {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        isDarkBase: false,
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
  showRoads = false,
  showHazards = false,
  preferBackendRadar = false,
  radarFrameUrl = null,
  basins = [],
  sosRequests = [],
  rescueTeams = [],
  shelters = [],
  roads = [],
  eonetHazards = [],
  activeRouteCoords = null,
  highlightedBasin = null,
  flyTarget,
  selectedPoint,
  selectedStateName,
  selectedDistrictName,
  selectedRiverName,
  onRiversLoaded,
  onStatesIndexLoaded,
  onAllDistrictsIndexLoaded,
  onBiharDistrictListLoaded,
  onSelectLocation,
  onSelectRiver,
  onSelectSOS,
  onSelectShelter,
  onSelectRescueTeam,
  onSelectHazard,
  onZoomChange,
  onCenterChange,
  onRadarStatusChange,
  onRadarFramesLoaded,
  heightClass = 'h-[520px] sm:h-[600px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const baseTileRef = useRef<L.TileLayer | null>(null);
  const refOverlayTileRef = useRef<L.TileLayer | null>(null);
  const radarTileRef = useRef<L.TileLayer | null>(null);

  const statesLayerRef = useRef<L.GeoJSON | null>(null);
  const allDistrictsLayerRef = useRef<L.GeoJSON | null>(null);
  const biharDistrictsLayerRef = useRef<L.GeoJSON | null>(null);
  const riversLayerRef = useRef<L.GeoJSON | null>(null);
  const basinBoxLayerRef = useRef<L.Rectangle | null>(null);
  const basinsGroupRef = useRef<L.LayerGroup | null>(null);
  const stationsGroupRef = useRef<L.LayerGroup | null>(null);
  const emergencyGroupRef = useRef<L.LayerGroup | null>(null);
  const rescueGroupRef = useRef<L.LayerGroup | null>(null);
  const roadsGroupRef = useRef<L.LayerGroup | null>(null);
  const hazardsGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLineRef = useRef<L.LayerGroup | null>(null);
  const selectedHaloRef = useRef<L.CircleMarker | null>(null);
  const selectedMarkerRef = useRef<L.CircleMarker | null>(null);

  const [geoDataVersion, setGeoDataVersion] = useState(0);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState(4.6);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const callbacksRef = useRef({
    onSelectLocation,
    onSelectRiver,
    onSelectSOS,
    onSelectShelter,
    onSelectRescueTeam,
    onSelectHazard,
    onZoomChange,
    onCenterChange,
    onRiversLoaded,
    onStatesIndexLoaded,
    onAllDistrictsIndexLoaded,
    onBiharDistrictListLoaded,
    onRadarStatusChange,
    onRadarFramesLoaded,
  });
  callbacksRef.current = {
    onSelectLocation,
    onSelectRiver,
    onSelectSOS,
    onSelectShelter,
    onSelectRescueTeam,
    onSelectHazard,
    onZoomChange,
    onCenterChange,
    onRiversLoaded,
    onStatesIndexLoaded,
    onAllDistrictsIndexLoaded,
    onBiharDistrictListLoaded,
    onRadarStatusChange,
    onRadarFramesLoaded,
  };

  // Initialize Leaflet Map once (Canvas renderer for buttery 60fps across 726 districts + 36 states + 43 rivers)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22.8, 82.5],
      zoom: 5,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    });

    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 110 }).addTo(map);
    L.control
      .attribution({ position: 'bottomright', prefix: false })
      .addAttribution(
        'Imagery © Esri · Natural Earth 1:10m Rivers · India GeoJSON (Data{Meet}/udit-001) · Open-Meteo'
      )
      .addTo(map);

    // Create dedicated panes so vector stacking order is always exact
    const statesPane = map.createPane('statesPane');
    statesPane.style.zIndex = '410';
    const districtsPane = map.createPane('districtsPane');
    districtsPane.style.zIndex = '420';
    const biharPane = map.createPane('biharPane');
    biharPane.style.zIndex = '430';
    const riversPane = map.createPane('riversPane');
    riversPane.style.zIndex = '440';
    const markersPane = map.createPane('markersPane');
    markersPane.style.zIndex = '460';

    // Initialize empty layer groups
    basinsGroupRef.current = L.layerGroup().addTo(map);
    stationsGroupRef.current = L.layerGroup().addTo(map);
    emergencyGroupRef.current = L.layerGroup().addTo(map);
    rescueGroupRef.current = L.layerGroup().addTo(map);
    roadsGroupRef.current = L.layerGroup().addTo(map);
    hazardsGroupRef.current = L.layerGroup().addTo(map);
    routeLineRef.current = L.layerGroup().addTo(map);

    // Fallback click anywhere on map (when not clicking a vector feature)
    map.on('click', (e: L.LeafletMouseEvent) => {
      callbacksRef.current.onSelectLocation({
        lat: e.latlng.lat,
        lng: e.latlng.lng,
      });
    });

    const syncZoomAndCenter = () => {
      const z = map.getZoom();
      setCurrentZoom(z);
      callbacksRef.current.onZoomChange(z);
      const c = map.getCenter();
      callbacksRef.current.onCenterChange?.({ lat: c.lat, lng: c.lng });
    };
    map.on('zoomend', syncZoomAndCenter);
    map.on('moveend', syncZoomAndCenter);

    mapRef.current = map;

    // Fetch all 4 real GeoJSON datasets immediately in parallel
    let cancelled = false;
    (async () => {
      try {
        setLoadingData(true);
        setDataError(null);

        const [statesRaw, allDistRaw, biharRaw, riversRaw] = await Promise.all([
          statesGeoCache
            ? Promise.resolve(statesGeoCache)
            : fetch('/data/india-states-only.geojson').then((r) => {
                if (!r.ok) throw new Error('Failed to load India state boundaries');
                return r.json();
              }),
          indiaDistrictsCache
            ? Promise.resolve(indiaDistrictsCache)
            : fetch('/data/india-districts.geojson').then((r) => {
                if (!r.ok) throw new Error('Failed to load India 726-district boundaries');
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

        if (cancelled) return;

        if (!indiaDistrictsCache) {
          indiaDistrictsCache = {
            type: 'FeatureCollection',
            features: allDistRaw.features.map((f: GeoJSON.Feature) => {
              const props = (f.properties || {}) as Record<string, unknown>;
              const stName = String(props.st_nm || '');
              const dist = String(props.district || '');
              const risk = getHistoricalRisk(stName, dist);
              return { ...f, properties: { ...props, riskCategory: risk.category } };
            }),
          };
        }

        const distCountByState: Record<string, number> = {};
        for (const f of indiaDistrictsCache.features) {
          const st = String((f.properties as Record<string, unknown>)?.st_nm || '');
          distCountByState[st] = (distCountByState[st] || 0) + 1;
        }

        if (!statesGeoCache) {
          statesGeoCache = {
            type: 'FeatureCollection',
            features: statesRaw.features.map((f: GeoJSON.Feature) => {
              const stName = String((f.properties as Record<string, unknown>)?.st_nm || '');
              const risk = getHistoricalRisk(stName);
              return {
                ...f,
                properties: {
                  ...(f.properties || {}),
                  riskCategory: risk.category,
                  districtCount: distCountByState[stName] || 0,
                },
              };
            }),
          };
        }

        if (!biharGeoCache) {
          biharGeoCache = {
            type: 'FeatureCollection',
            features: biharRaw.features.map((f: GeoJSON.Feature) => {
              const dist = String((f.properties as Record<string, unknown>)?.district || '');
              const risk = getHistoricalRisk('Bihar', dist);
              return { ...f, properties: { ...(f.properties || {}), riskCategory: risk.category } };
            }),
          };
        }

        if (!riversGeoCache) {
          riversGeoCache = riversRaw;
        }

        if (riversGeoCache) {
          callbacksRef.current.onRiversLoaded(riversGeoCache.features as unknown as RiverGeoFeature[]);
        }

        if (callbacksRef.current.onStatesIndexLoaded && statesGeoCache) {
          const statesIdx: StateIndexEntry[] = statesGeoCache.features
            .map((f) => {
              const props = (f.properties || {}) as Record<string, unknown>;
              const { lat, lng, bbox } = computeFeatureBoundsAndCenter(f.geometry);
              const name = String(props.st_nm || 'Unknown');
              return {
                name,
                stCode: String(props.st_code || ''),
                districtCount: distCountByState[name] || 0,
                riskCategory: String(props.riskCategory || 'Insufficient'),
                lat,
                lng,
                bbox,
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
          callbacksRef.current.onStatesIndexLoaded(statesIdx);
        }

        if (callbacksRef.current.onAllDistrictsIndexLoaded && indiaDistrictsCache) {
          const allDistIdx: DistrictIndexEntry[] = indiaDistrictsCache.features
            .map((f) => {
              const props = (f.properties || {}) as Record<string, unknown>;
              const { lat, lng, bbox } = computeFeatureBoundsAndCenter(f.geometry);
              return {
                name: String(props.district || 'Unknown'),
                state: String(props.st_nm || 'Unknown'),
                dtCode: String(props.dt_code || ''),
                riskCategory: String(props.riskCategory || 'Insufficient'),
                lat,
                lng,
                bbox,
              };
            })
            .sort((a, b) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name));
          callbacksRef.current.onAllDistrictsIndexLoaded(allDistIdx);
        }

        if (callbacksRef.current.onBiharDistrictListLoaded && biharGeoCache) {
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
          callbacksRef.current.onBiharDistrictListLoaded(list);
        }

        setGeoDataVersion((v) => v + 1);
      } catch (err) {
        if (!cancelled) {
          setDataError(err instanceof Error ? err.message : 'Unable to load GIS boundary datasets');
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();

    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => map.invalidateSize(), 120);
    };
    document.addEventListener('fullscreenchange', handleFsChange);

    setTimeout(() => {
      if (!cancelled) {
        map.invalidateSize();
        syncZoomAndCenter();
      }
    }, 100);

    return () => {
      cancelled = true;
      document.removeEventListener('fullscreenchange', handleFsChange);
      map.remove();
      mapRef.current = null;
      baseTileRef.current = null;
      refOverlayTileRef.current = null;
      radarTileRef.current = null;
      statesLayerRef.current = null;
      allDistrictsLayerRef.current = null;
      biharDistrictsLayerRef.current = null;
      riversLayerRef.current = null;
      basinBoxLayerRef.current = null;
      selectedMarkerRef.current = null;
      selectedHaloRef.current = null;
    };
  }, []);

  // Swap Base Tile Layer & Optional Reference/RainViewer Radar Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cfg = getBaseTileConfig(layerMode);
    if (baseTileRef.current) map.removeLayer(baseTileRef.current);
    if (refOverlayTileRef.current) {
      map.removeLayer(refOverlayTileRef.current);
      refOverlayTileRef.current = null;
    }

    baseTileRef.current = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
    }).addTo(map);
    baseTileRef.current.bringToBack();

    if (cfg.overlayUrl) {
      refOverlayTileRef.current = L.tileLayer(cfg.overlayUrl, {
        maxZoom: cfg.maxZoom,
        opacity: cfg.isDarkBase ? 0.72 : 0.85,
      }).addTo(map);
    }

    // RainViewer Live Precipitation Radar when layerMode === 'rainfall'
    if (radarTileRef.current) {
      map.removeLayer(radarTileRef.current);
      radarTileRef.current = null;
    }

    if (layerMode === 'rainfall') {
      if (radarFrameUrl) {
        radarTileRef.current = L.tileLayer(radarFrameUrl, {
          maxZoom: 12,
          opacity: 0.65,
        }).addTo(map);
        return;
      }
      let cancelled = false;
      callbacksRef.current.onRadarStatusChange?.('Loading live RainViewer radar...');
      fetchRainViewerRadarFrames(preferBackendRadar).then((frames) => {
        if (cancelled || !mapRef.current) return;
        callbacksRef.current.onRadarFramesLoaded?.(frames);
        if (frames.length === 0) {
          callbacksRef.current.onRadarStatusChange?.(
            'Live radar feed unavailable — click any point for Open-Meteo rainfall'
          );
          return;
        }
        const latest = frames[frames.length - 1];
        callbacksRef.current.onRadarStatusChange?.(
          `Live Radar: ${latest.timeLabel} (RainViewer · ${frames.length} frames)`
        );
        radarTileRef.current = L.tileLayer(latest.tileUrl, {
          maxZoom: 12,
          opacity: 0.65,
        }).addTo(mapRef.current);
      });
      return () => {
        cancelled = true;
      };
    } else {
      callbacksRef.current.onRadarStatusChange?.(null);
      callbacksRef.current.onRadarFramesLoaded?.([]);
    }
  }, [layerMode, radarFrameUrl, preferBackendRadar]);

  // Quantize zoom threshold so 726 districts don't rebuild on every scroll zoom tick
  const isDistrictDetailZoom = currentZoom >= 6;

  // Render & Update All 36 States, All 726 Districts, Bihar 38 Districts, and 43 Rivers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !statesGeoCache) return;

    const cfg = getBaseTileConfig(layerMode);
    const isSat = cfg.isDarkBase;
    const riskActive =
      showRiskOverlay || layerMode === 'flood-risk' || layerMode === 'ai-prediction';
    const stateOpacityMult =
      !riskActive
        ? 0.03
        : layerMode === 'ai-prediction'
        ? 1.15
        : layerMode === 'flood-risk'
        ? 1.05
        : 0.92;

    // 1. All 36 States & Union Territories (same style as Home Page map!)
    if (statesLayerRef.current) map.removeLayer(statesLayerRef.current);
    statesLayerRef.current = L.geoJSON(statesGeoCache, {
      pane: 'statesPane',
      style: (feature) => {
        const props = (feature?.properties || {}) as Record<string, unknown>;
        const stName = String(props.st_nm || '');
        const riskCat = String(props.riskCategory || 'Insufficient') as keyof typeof FLOOD_RISK_PALETTE;
        const palette = FLOOD_RISK_PALETTE[riskCat] || FLOOD_RISK_PALETTE.Insufficient;
        const isSelected = Boolean(selectedStateName && stName.toLowerCase() === selectedStateName.toLowerCase());
        const baseFillOpacity =
          riskCat === 'High' ? 0.44 : riskCat === 'Elevated' ? 0.34 : riskCat === 'Moderate' ? 0.28 : 0.18;

        return {
          color: isSelected ? '#FDE68A' : isSat ? '#E8F0E7' : '#183D32',
          weight: isSelected ? 2.8 : 0.9,
          opacity: isSelected ? 1 : 0.85,
          fillColor: palette.fill,
          fillOpacity: riskActive ? Math.min(0.65, baseFillOpacity * stateOpacityMult) : 0.02,
        };
      },
      onEachFeature: (feature, layer) => {
        const props = (feature.properties || {}) as Record<string, unknown>;
        const stName = String(props.st_nm || '');
        const riskCat = String(props.riskCategory || 'Insufficient');
        const distCount = Number(props.districtCount || 0);
        layer.bindTooltip(
          `<strong>${stName}</strong><br/><span style="font-size:10.5px;">${distCount} Districts · ${riskCat} Flood Risk (Ref)</span>`,
          { sticky: true }
        );
        layer.on({
          mouseover: () => {
            (layer as L.Path).setStyle({ weight: 2.2, color: isSat ? '#FFFFFF' : '#0F2A22' });
          },
          mouseout: () => {
            statesLayerRef.current?.resetStyle(layer);
          },
          click: (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e);
            callbacksRef.current.onSelectLocation({
              lat: e.latlng.lat,
              lng: e.latlng.lng,
              hintState: stName,
              fromGeoJsonBoundary: true,
            });
          },
        });
      },
    }).addTo(map);

    // 2. All 726 India Districts
    if (allDistrictsLayerRef.current) {
      map.removeLayer(allDistrictsLayerRef.current);
      allDistrictsLayerRef.current = null;
    }
    if (showAllDistricts && indiaDistrictsCache) {
      allDistrictsLayerRef.current = L.geoJSON(indiaDistrictsCache, {
        pane: 'districtsPane',
        style: (feature) => {
          const props = (feature?.properties || {}) as Record<string, unknown>;
          const dName = String(props.district || '');
          const stName = String(props.st_nm || '');
          const riskCat = String(props.riskCategory || 'Insufficient') as keyof typeof FLOOD_RISK_PALETTE;
          const palette = FLOOD_RISK_PALETTE[riskCat] || FLOOD_RISK_PALETTE.Insufficient;
          const isSelected = Boolean(
            selectedDistrictName &&
              dName.toLowerCase() === selectedDistrictName.toLowerCase() &&
              (!selectedStateName || stName.toLowerCase() === selectedStateName.toLowerCase())
          );

          return {
            color: isSelected ? '#F5E1A4' : isSat ? 'rgba(255,255,255,0.42)' : 'rgba(19,52,42,0.45)',
            weight: isSelected ? 2.6 : 0.45,
            opacity: isSelected ? 1 : isDistrictDetailZoom ? 0.78 : 0.45,
            fillColor: palette.fill,
            fillOpacity: isSelected ? 0.35 : isDistrictDetailZoom && riskActive ? 0.14 : 0.01,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties || {}) as Record<string, unknown>;
          const dName = String(props.district || '');
          const stName = String(props.st_nm || '');
          const riskCat = String(props.riskCategory || 'Insufficient');
          layer.bindTooltip(
            `<strong>${dName}</strong> <span style="opacity:0.8;">(${stName})</span><br/><span style="font-size:10.5px;">Historical Ref: ${riskCat} Flood Risk</span>`,
            { sticky: true }
          );
          layer.on({
            mouseover: () => {
              (layer as L.Path).setStyle({
                weight: 1.8,
                color: isSat ? '#FFFFFF' : '#0F2A22',
                fillOpacity: 0.28,
              });
            },
            mouseout: () => {
              allDistrictsLayerRef.current?.resetStyle(layer);
            },
            click: (e: L.LeafletMouseEvent) => {
              L.DomEvent.stopPropagation(e);
              callbacksRef.current.onSelectLocation({
                lat: e.latlng.lat,
                lng: e.latlng.lng,
                hintState: stName,
                hintDistrict: dName,
                fromGeoJsonBoundary: true,
              });
            },
          });
        },
      }).addTo(map);
    }

    // 3. Bihar 38 Districts Detailed Highlight Layer
    if (biharDistrictsLayerRef.current) {
      map.removeLayer(biharDistrictsLayerRef.current);
      biharDistrictsLayerRef.current = null;
    }
    if (showBiharDistricts && biharGeoCache && isDistrictDetailZoom) {
      biharDistrictsLayerRef.current = L.geoJSON(biharGeoCache, {
        pane: 'biharPane',
        style: (feature) => {
          const props = (feature?.properties || {}) as Record<string, unknown>;
          const dName = String(props.district || '');
          const riskCat = String(props.riskCategory || 'Insufficient') as keyof typeof FLOOD_RISK_PALETTE;
          const palette = FLOOD_RISK_PALETTE[riskCat] || FLOOD_RISK_PALETTE.Insufficient;
          const isSelected = Boolean(
            selectedDistrictName && dName.toLowerCase() === selectedDistrictName.toLowerCase()
          );

          return {
            color: isSelected ? '#FDE68A' : isSat ? '#FDE68A' : '#183D32',
            weight: isSelected ? 3.0 : 0.9,
            fillColor: palette.fill,
            fillOpacity: riskActive ? (isSelected ? 0.45 : 0.24) : 0.02,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties || {}) as Record<string, unknown>;
          const dName = String(props.district || '');
          const riskCat = String(props.riskCategory || 'Insufficient');
          layer.bindTooltip(
            `<strong>${dName}, Bihar</strong><br/><span style="font-size:10.5px;">Historical Ref: ${riskCat} Risk</span>`,
            { sticky: true }
          );
          layer.on('click', (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e);
            callbacksRef.current.onSelectLocation({
              lat: e.latlng.lat,
              lng: e.latlng.lng,
              hintState: 'Bihar',
              hintDistrict: dName,
              fromGeoJsonBoundary: true,
            });
          });
        },
      }).addTo(map);
    }

    // 4. Real Natural Earth 1:10m India River Network (bright sky-blue #38BDF8 on satellite — exact match to Home Page!)
    if (riversLayerRef.current) {
      map.removeLayer(riversLayerRef.current);
      riversLayerRef.current = null;
    }
    if ((showRivers || layerMode === 'rivers') && riversGeoCache) {
      riversLayerRef.current = L.geoJSON(riversGeoCache, {
        pane: 'riversPane',
        style: (feature) => {
          const props = (feature?.properties || {}) as Record<string, unknown>;
          const rName = String(props.name || '');
          const isSelected = Boolean(selectedRiverName && rName.toLowerCase() === selectedRiverName.toLowerCase());
          return {
            color: isSelected ? '#EF4444' : isSat ? '#38BDF8' : '#0284C7',
            weight: isSelected ? 4.2 : layerMode === 'rivers' ? 2.4 : 1.5,
            opacity: isSelected ? 1 : 0.92,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties || {}) as Record<string, string>;
          const rName = props.name || 'Unnamed River';
          const basin = props.basin || 'Indian River Basin';
          const source = props.source || 'Natural Earth 1:10m Physical Vectors';
          layer.bindTooltip(`<strong>${rName} River</strong><br/><span style="font-size:10px;">${basin} · Click for details</span>`, {
            sticky: true,
          });
          layer.on({
            mouseover: () => (layer as L.Path).setStyle({ weight: 3.8, color: '#7DD3FC' }),
            mouseout: () => riversLayerRef.current?.resetStyle(layer),
            click: (e: L.LeafletMouseEvent) => {
              L.DomEvent.stopPropagation(e);
              callbacksRef.current.onSelectRiver({ name: rName, basin, source });
            },
          });
        },
      }).addTo(map);
    }
  }, [
    geoDataVersion,
    layerMode,
    showRivers,
    showRiskOverlay,
    showAllDistricts,
    showBiharDistricts,
    selectedStateName,
    selectedDistrictName,
    selectedRiverName,
    isDistrictDetailZoom,
  ]);

  // Render Basin Markers (same red/amber/green dots as Home Page map!)
  useEffect(() => {
    const group = basinsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    basins.forEach((b) => {
      const fill =
        b.riskLevel === 'High' ? '#EF4444' : b.riskLevel === 'Moderate' ? '#F59E0B' : '#22C55E';
      L.circleMarker(b.coordinates, {
        pane: 'markersPane',
        radius: 5.5,
        color: '#FFFFFF',
        weight: 1.8,
        fillColor: fill,
        fillOpacity: 1,
      })
        .bindTooltip(`<strong>${b.name}</strong> (${b.state})<br/><span style="font-size:10px;">${b.riskLevel} Risk · ${b.district}</span>`, {
          direction: 'top',
        })
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectLocation({
            lat: b.coordinates[0],
            lng: b.coordinates[1],
            hintName: `${b.name} — ${b.district}`,
            hintState: b.state,
            hintDistrict: b.district.split('&')[0]?.trim(),
          });
        })
        .addTo(group);
    });
  }, [basins]);

  // Render Monitoring Gauge Stations (27 real CWC/WRD sites)
  useEffect(() => {
    const group = stationsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showStations && layerMode !== 'water-level') return;

    VERIFIED_MONITORING_STATIONS.forEach((st) => {
      L.circleMarker([st.lat, st.lng], {
        pane: 'markersPane',
        radius: layerMode === 'water-level' ? 6 : 4.2,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: '#4B5563',
        fillOpacity: 0.95,
      })
        .bindTooltip(
          `<strong>${st.name}</strong><br/><span style="font-size:10px;">${st.river} River · ${st.district}, ${st.state}</span><br/><span style="font-size:10px;color:#6B7280;">Live level: Unavailable (CWC pending)</span>`,
          { direction: 'top' }
        )
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectLocation({
            lat: st.lat,
            lng: st.lng,
            hintName: st.name,
            hintState: st.state,
            hintDistrict: st.district,
            fromStation: st,
          });
        })
        .addTo(group);
    });
  }, [showStations, layerMode]);

  // Render Emergency SOS Requests & Safe Shelters
  useEffect(() => {
    const group = emergencyGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showEmergency && layerMode !== 'emergency') return;

    shelters.forEach((sh) => {
      L.circleMarker([sh.lat, sh.lng], {
        pane: 'markersPane',
        radius: 6,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#183D32',
        fillOpacity: 1,
      })
        .bindTooltip(
          `<strong>Shelter: ${sh.name}</strong><br/><span style="font-size:10px;">${sh.district} · ${sh.occupied}/${sh.capacity} occupied</span>`,
          { direction: 'top' }
        )
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectShelter?.(sh);
        })
        .addTo(group);
    });

    sosRequests
      .filter((s) => s.lat !== 0 || s.lng !== 0)
      .forEach((s) => {
      L.circleMarker([s.lat, s.lng], {
        pane: 'markersPane',
        radius: 11,
        color: '#C62828',
        weight: 0,
        fillColor: '#C62828',
        fillOpacity: 0.25,
        interactive: false,
      }).addTo(group);

      L.circleMarker([s.lat, s.lng], {
        pane: 'markersPane',
        radius: 6,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#C62828',
        fillOpacity: 1,
      })
        .bindTooltip(
          `<strong>SOS: ${s.category}</strong><br/><span style="font-size:10px;">${s.locationLabel} · ${s.priority} Priority (DEMO)</span>`,
          { direction: 'top' }
        )
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectSOS?.(s);
        })
        .addTo(group);
    });
  }, [showEmergency, layerMode, sosRequests, shelters]);

  // Render Rescue Teams
  useEffect(() => {
    const group = rescueGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showRescue && layerMode !== 'rescue') return;

    rescueTeams.forEach((t) => {
      L.circleMarker([t.lat, t.lng], {
        pane: 'markersPane',
        radius: 6.5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#0E7490',
        fillOpacity: 1,
      })
        .bindTooltip(
          `<strong>${t.name}</strong><br/><span style="font-size:10px;">${t.unit} · ${t.status} (DEMO)</span>`,
          { direction: 'top' }
        )
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectRescueTeam?.(t);
        })
        .addTo(group);
    });
  }, [showRescue, layerMode, rescueTeams]);

  // Render Road Corridor Status Layer (SQLite /api/v1/roads or fallback)
  useEffect(() => {
    const group = roadsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showRoads) return;

    roads.forEach((road) => {
      const color =
        road.status === 'Clear'
          ? '#16A34A'
          : road.status === 'Caution'
          ? '#D97706'
          : road.status === 'Flood-Affected'
          ? '#DC2626'
          : '#64748B';
      L.polyline(road.coordinates, {
        pane: 'riversPane',
        color,
        weight: 4.5,
        dashArray: road.status === 'Unverified' ? '6 6' : undefined,
        opacity: 0.92,
      })
        .bindTooltip(
          `<strong>${road.name}</strong><br/><span style="font-size:10px;color:${color};font-weight:600;">${road.status}</span> · <span style="font-size:10px;">${road.note}</span>`,
          { sticky: true }
        )
        .addTo(group);
    });
  }, [showRoads, roads]);

  // Render Live NASA EONET Satellite Hazard Markers
  useEffect(() => {
    const group = hazardsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showHazards) return;

    eonetHazards
      .filter((ev) => typeof ev.lat === 'number' && typeof ev.lng === 'number')
      .forEach((ev) => {
        const color =
          ev.categoryId === 'floods'
            ? '#0284C7'
            : ev.categoryId === 'severeStorms'
            ? '#D97706'
            : ev.categoryId === 'landslides'
            ? '#9A3412'
            : '#B91C1C';
        L.marker([ev.lat as number, ev.lng as number], {
          pane: 'markersPane',
          icon: L.divIcon({
            className: '',
            html: `<div style="width:16px;height:16px;transform:rotate(45deg);background:${color};border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          }),
        })
          .bindTooltip(
            `<strong>${ev.title}</strong><br/><span style="font-size:10px;">NASA EONET · ${ev.category}</span>`,
            { direction: 'top' }
          )
          .on('click', (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e);
            callbacksRef.current.onSelectHazard?.(ev);
          })
          .addTo(group);
      });
  }, [showHazards, eonetHazards]);

  // Render Active OSRM Evacuation Route Polyline
  useEffect(() => {
    const group = routeLineRef.current;
    if (!group) return;
    group.clearLayers();
    if (!activeRouteCoords || activeRouteCoords.length < 2) return;

    L.polyline(activeRouteCoords, {
      pane: 'riversPane',
      color: '#FFFFFF',
      weight: 6.5,
      opacity: 0.9,
    }).addTo(group);
    const routeLine = L.polyline(activeRouteCoords, {
      pane: 'riversPane',
      color: '#16A34A',
      weight: 3.5,
      dashArray: '8 5',
      opacity: 1,
    }).addTo(group);
    const endPt = activeRouteCoords[activeRouteCoords.length - 1];
    L.circleMarker(endPt, {
      pane: 'markersPane',
      radius: 7.5,
      color: '#FFFFFF',
      weight: 2.5,
      fillColor: '#16A34A',
      fillOpacity: 1,
    })
      .bindTooltip('Nearest Elevated Shelter Destination', { direction: 'top' })
      .addTo(group);
    try {
      mapRef.current?.fitBounds(routeLine.getBounds(), { padding: [55, 55], maxZoom: 13, animate: true });
    } catch {
      // ignore if bounds invalid
    }
  }, [activeRouteCoords]);

  // Highlighted Configurable Basin bounding rectangle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (basinBoxLayerRef.current) {
      map.removeLayer(basinBoxLayerRef.current);
      basinBoxLayerRef.current = null;
    }
    if (!highlightedBasin) return;
    const [west, south, east, north] = highlightedBasin.bbox;
    basinBoxLayerRef.current = L.rectangle(
      [
        [south, west],
        [north, east],
      ],
      {
        color: '#38BDF8',
        weight: 2.2,
        dashArray: '6 4',
        fillColor: '#38BDF8',
        fillOpacity: 0.08,
        interactive: false,
      }
    ).addTo(map);
  }, [highlightedBasin]);

  // Smooth flyTo / fitBounds when search or buttons change target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    if (flyTarget.bbox) {
      map.fitBounds(
        [
          [flyTarget.bbox[1], flyTarget.bbox[0]],
          [flyTarget.bbox[3], flyTarget.bbox[2]],
        ],
        { padding: [36, 36], maxZoom: 13, animate: true, duration: 0.85 }
      );
    } else {
      map.flyTo([flyTarget.lat, flyTarget.lng], Math.round(flyTarget.zoom), { duration: 0.85 });
    }
  }, [flyTarget]);

  // Highlighted selected pin marker (halo + deep pine core for crisp contrast on satellite & light maps)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selectedPoint) {
      if (selectedHaloRef.current) {
        map.removeLayer(selectedHaloRef.current);
        selectedHaloRef.current = null;
      }
      if (selectedMarkerRef.current) {
        map.removeLayer(selectedMarkerRef.current);
        selectedMarkerRef.current = null;
      }
      return;
    }
    if (!selectedHaloRef.current) {
      selectedHaloRef.current = L.circleMarker([selectedPoint.lat, selectedPoint.lng], {
        pane: 'markersPane',
        radius: 15,
        color: '#FFFFFF',
        weight: 1.2,
        fillColor: '#FFFFFF',
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(map);
    } else {
      selectedHaloRef.current.setLatLng([selectedPoint.lat, selectedPoint.lng]);
    }
    if (!selectedMarkerRef.current) {
      selectedMarkerRef.current = L.circleMarker([selectedPoint.lat, selectedPoint.lng], {
        pane: 'markersPane',
        radius: 7.5,
        color: '#FFFFFF',
        weight: 2.8,
        fillColor: '#13342A',
        fillOpacity: 1,
        interactive: false,
      }).addTo(map);
    } else {
      selectedMarkerRef.current.setLatLng([selectedPoint.lat, selectedPoint.lng]);
    }
  }, [selectedPoint]);

  const handleResetIndia = () => {
    mapRef.current?.flyTo([22.8, 82.5], 5, { duration: 0.75 });
  };

  const handleFocusBihar = () => {
    mapRef.current?.fitBounds(
      [
        [24.28, 83.32],
        [27.52, 88.29],
      ],
      { padding: [28, 28], animate: true, duration: 0.8 }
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
        mapRef.current?.flyTo([latitude, longitude], 12, { duration: 0.9 });
        callbacksRef.current.onSelectLocation({
          lat: latitude,
          lng: longitude,
          fromGPS: true,
        });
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
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#DCDAD0] dark:border-[#24362D] bg-[#0E1E19] shadow-sm`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Zoom Tier Indicator */}
      <div className="absolute top-3 left-3 z-[450] flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="px-3 py-1.5 rounded-lg bg-[#14201A]/90 backdrop-blur-xs border border-white/15 shadow-sm text-xs text-white">
          <span className="font-semibold">
            Zoom Level {tier.level}: {tier.label}
          </span>
          <span className="hidden sm:inline text-[#C9D8CC] ml-1.5">· {tier.description}</span>
        </div>
        {loadingData && (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#14201A]/90 border border-white/15 text-[11px] flex items-center gap-1.5 text-white">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading boundaries…
          </div>
        )}
      </div>

      {/* Data/GPS Error Banner */}
      {(dataError || geoError) && (
        <div className="absolute top-14 left-3 z-[450] max-w-sm px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs flex items-start gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{dataError || geoError}</span>
        </div>
      )}

      {/* Right-Side Interactive Controls */}
      <div className="absolute top-3 right-3 z-[450] flex flex-col gap-1.5">
        <div className="flex flex-col rounded-lg overflow-hidden bg-[#14201A]/90 border border-white/20 shadow-sm text-white">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            title="Zoom In"
            className="w-9 h-9 flex items-center justify-center hover:bg-[#183D32] border-b border-white/15 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            title="Zoom Out"
            className="w-9 h-9 flex items-center justify-center hover:bg-[#183D32] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleResetIndia}
          aria-label="Reset map to India"
          title="Reset to India View"
          className="w-9 h-9 rounded-lg bg-[#14201A]/90 border border-white/20 flex items-center justify-center text-white hover:bg-[#183D32] shadow-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleFocusBihar}
          title="Focus Bihar (38 Districts)"
          className="h-9 px-2 rounded-lg bg-[#183D32] hover:bg-[#244B3B] border border-white/20 text-white text-[10px] font-bold tracking-tight shadow-sm cursor-pointer"
        >
          Bihar
        </button>

        <button
          type="button"
          onClick={handleLocateMe}
          aria-label="Move to current location"
          title="Current GPS Location"
          className="w-9 h-9 rounded-lg bg-[#14201A]/90 border border-white/20 flex items-center justify-center text-white hover:bg-[#183D32] shadow-sm cursor-pointer"
        >
          {geoLocating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen map' : 'Open fullscreen map'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
          className="w-9 h-9 rounded-lg bg-[#14201A]/90 border border-white/20 flex items-center justify-center text-white hover:bg-[#183D32] shadow-sm cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom-Left Risk & Overlay Legend (matching Home Page dark glass style!) */}
      <div className="absolute bottom-9 left-3 z-[450] bg-[#14201A]/90 backdrop-blur-xs border border-white/15 rounded-lg px-2.5 py-2 text-[10.5px] text-white shadow-sm pointer-events-none hidden sm:flex flex-wrap items-center gap-2.5 max-w-[78%]">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> High Risk
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E66A35]" /> Elevated
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308]" /> Moderate
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Low
        </span>
        <span className="flex items-center gap-1 text-[#7DD3FC] font-medium border-l border-white/15 pl-2">
          <span className="w-3 h-0.5 bg-[#38BDF8] inline-block" /> Rivers
        </span>
        {(showStations || layerMode === 'water-level') && (
          <span className="flex items-center gap-1 text-[#E5E7EB]">
            <span className="w-2 h-2 rounded-full bg-[#4B5563] border border-white inline-block" /> Gauge Sites
          </span>
        )}
        {(showEmergency || layerMode === 'emergency') && (
          <>
            <span className="flex items-center gap-1 text-[#FCA5A5] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#C62828] border border-white inline-block" /> SOS
            </span>
            <span className="flex items-center gap-1 text-[#A8D1B5]">
              <span className="w-2 h-2 rounded-full bg-[#183D32] border border-white inline-block" /> Shelters
            </span>
          </>
        )}
        {(showRescue || layerMode === 'rescue') && (
          <span className="flex items-center gap-1 text-[#7DD3FC] font-medium">
            <span className="w-2 h-2 rounded-full bg-[#0E7490] border border-white inline-block" /> Rescue
          </span>
        )}
        {showRoads && (
          <span className="flex items-center gap-1 text-[#86EFAC] font-medium">
            <span className="w-3 h-1 bg-[#16A34A] inline-block" /> Roads
          </span>
        )}
        {showHazards && (
          <span className="flex items-center gap-1 text-[#FDBA74] font-medium">
            <span className="w-2 h-2 rotate-45 bg-[#D97706] border border-white inline-block" /> EONET
          </span>
        )}
      </div>
    </div>
  );
};
