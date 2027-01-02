import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Layers,
  MapPin,
  CloudRain,
  Droplets,
  Wind,
  Waves,
  AlertTriangle,
  Database,
  Loader2,
  ArrowRight,
  Info,
  X,
  Download,
  Volume2,
  ShieldAlert,
  Activity,
  Home,
  ChevronRight,
  Lock,
  LifeBuoy,
  Compass,
  Radio,
  LocateFixed,
  Navigation,
  Copy,
  Check,
  Satellite,
  Mountain,
  ExternalLink,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { resolveApiUrl } from '../data/apiClient';
import {
  IndiaGISMap,
  type DistrictIndexEntry,
  type MapClickPayload,
  type MapFlyTarget,
  type StateIndexEntry,
} from '../components/IndiaGISMap';
import {
  AUTHORITATIVE_DATA_SOURCES,
  CONFIGURABLE_MONITORING_BASINS,
  RIVER_REFERENCE_INFO,
  VERIFIED_MONITORING_STATIONS,
  extractAddressFields,
  fetchLiveWeather,
  fetchMapSafeRoute,
  fetchMapTelemetryBundle,
  findNearestRiver,
  findNearestStation,
  haversineKm,
  reverseGeocodeIndia,
  searchIndiaLocations,
  type ConfigurableBasinRegion,
  type DataProvenance,
  type ForecastWindowHours,
  type GISLayerMode,
  type MapTelemetryBundle,
  type MonitoringStation,
  type NominatimResult,
  type RadarFrameInfo,
  type RiverGeoFeature,
  type SelectedLocationInfo,
  type SelectedRiverInfo,
} from '../data/geoDataService';
import {
  BIHAR_DISTRICT_RISK_REF,
  FLOOD_RISK_PALETTE,
  type FloodRiskCategory,
  getHistoricalRisk,
} from '../data/floodRiskOverlay';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { INITIAL_ROADS, INITIAL_SHELTERS, PHOTO_ASSETS } from '../data/neernetraData';
import type { NasaEonetEvent } from '../data/apiClient';
import type { RescueTeam, RoadSegment, SafeShelter, SOSRequest } from '../types';

const LAYER_OPTIONS: { id: GISLayerMode; num: string; label: string }[] = [
  { id: 'standard', num: '01', label: 'Standard Map' },
  { id: 'satellite', num: '02', label: 'Satellite Imagery' },
  { id: 'terrain', num: '03', label: 'Terrain Relief' },
  { id: 'flood-risk', num: '04', label: 'Flood Exposure' },
  { id: 'rivers', num: '05', label: 'River Network' },
  { id: 'rainfall', num: '06', label: 'Live Radar' },
  { id: 'water-level', num: '07', label: 'Gauge Sites' },
  { id: 'ai-prediction', num: '08', label: 'ML Risk Layer' },
  { id: 'emergency', num: '09', label: 'SOS & Shelters' },
  { id: 'rescue', num: '10', label: 'Rescue Units' },
];

const FORECAST_WINDOWS: ForecastWindowHours[] = [1, 6, 12, 24, 48, 72];

const EXAMPLE_SEARCHES = [
  'Assam',
  'Patna, Bihar',
  'Guwahati, Assam',
  'Cuttack, Odisha',
  'Kosi River',
  'Brahmaputra',
  'Haridwar',
  'Wayanad, Kerala',
];

const PROVENANCE_STYLES: Record<DataProvenance, { label: string; cls: string }> = {
  LIVE: {
    label: 'LIVE FEED',
    cls: 'bg-[#E9F3EC] text-[#175132] dark:bg-[#173022] dark:text-[#8AD3A5] border-[#C9E0D0] dark:border-[#244A34]',
  },
  CACHED: {
    label: 'CACHED',
    cls: 'bg-[#EEF2F5] text-[#2F4858] dark:bg-[#1B2A33] dark:text-[#9FC4DA] border-[#D0DBE2] dark:border-[#2C424F]',
  },
  HISTORICAL: {
    label: 'HISTORICAL REF',
    cls: 'bg-[#F8F1E1] text-[#7D5312] dark:bg-[#2C2311] dark:text-[#DFC07A] border-[#E8D8B5] dark:border-[#493A1C]',
  },
  DEMO: {
    label: 'SIMULATED',
    cls: 'bg-[#EFF1EC] text-[#2B4639] dark:bg-[#1D2D25] dark:text-[#B4CBB9] border-[#D8DDD3] dark:border-[#30463B]',
  },
  UNAVAILABLE: {
    label: 'PENDING FEED',
    cls: 'bg-[#F2F2EE] text-[#4C524E] dark:bg-[#232826] dark:text-[#C5CBC7] border-[#D9DBD6] dark:border-[#363E3A]',
  },
};

const ProvenanceTag: React.FC<{ type: DataProvenance; labelOverride?: string }> = ({
  type,
  labelOverride,
}) => {
  const s = PROVENANCE_STYLES[type];
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[9.5px] font-mono font-medium tracking-wide rounded-sm border whitespace-nowrap ${s.cls}`}
    >
      {labelOverride || s.label}
    </span>
  );
};

interface BiharDistrictRow {
  name: string;
  dtCode: string;
  lat: number;
  lng: number;
  bbox: [number, number, number, number];
}

interface ActiveRouteState {
  targetShelter: SafeShelter;
  distanceKm: number;
  driveMin: number;
  walkMin: number;
  coordinates: [number, number][];
  provider: string;
  sourceState: 'live' | 'cached' | 'fallback';
}

type LocalSearchMatch =
  | { kind: 'state'; key: string; label: string; sub: string; state: StateIndexEntry }
  | { kind: 'district'; key: string; label: string; sub: string; district: DistrictIndexEntry }
  | { kind: 'basin'; key: string; label: string; sub: string; basin: ConfigurableBasinRegion }
  | { kind: 'river'; key: string; label: string; sub: string; riverName: string; basinName: string; source: string }
  | { kind: 'station'; key: string; label: string; sub: string; station: MonitoringStation };

type PanelMode = 'location' | 'river' | 'sos' | 'shelter' | 'team' | 'hazard';
type LowerTab = 'states' | 'districts' | 'basins' | 'stations' | 'sources';

function maskPhoneForCitizen(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••••';
  return `•••• ••${digits.slice(-4)}`;
}

function maskNameForCitizen(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'Citizen';
  return parts.map((p) => (p.length > 0 ? `${p[0]}.` : '')).join(' ');
}

function formatISTTime(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

export const LiveFloodMapPage: React.FC = () => {
  const {
    setActiveModule,
    basins,
    alerts,
    sosRequests,
    rescueTeams,
    role,
    triggerSiren,
    pendingMapFocusBasinId,
    clearPendingMapFocus,
    backendStatus,
    mlModelVersion,
  } = usePlatform();

  const preferBackend = backendStatus === 'online';
  const canViewSensitiveSOS = role === 'Responder' || role === 'Authority' || role === 'Admin';
  const activeFloodAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'Active'),
    [alerts]
  );

  // Synced SQLite shelters & roads (with safe static fallback)
  const [mapShelters, setMapShelters] = useState<SafeShelter[]>(INITIAL_SHELTERS);
  const [mapRoads, setMapRoads] = useState<RoadSegment[]>(INITIAL_ROADS);
  const [eonetHazards, setEonetHazards] = useState<NasaEonetEvent[]>([]);
  const [hazardsLoading, setHazardsLoading] = useState(false);

  const [layerMode, setLayerMode] = useState<GISLayerMode>('satellite');
  const [forecastWindow, setForecastWindow] = useState<ForecastWindowHours>(24);
  const [showRivers, setShowRivers] = useState(true);
  const [showRiskOverlay, setShowRiskOverlay] = useState(true);
  const [showBiharDistricts, setShowBiharDistricts] = useState(true);
  const [showAllDistricts, setShowAllDistricts] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [showEmergency, setShowEmergency] = useState(true);
  const [showRescue, setShowRescue] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showHazards, setShowHazards] = useState(false);

  const [radarFrames, setRadarFrames] = useState<RadarFrameInfo[]>([]);
  const [selectedRadarFrameIdx, setSelectedRadarFrameIdx] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toolbarLocating, setToolbarLocating] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const [rivers, setRivers] = useState<RiverGeoFeature[]>([]);
  const [statesIndex, setStatesIndex] = useState<StateIndexEntry[]>([]);
  const [allDistrictsIndex, setAllDistrictsIndex] = useState<DistrictIndexEntry[]>([]);
  const [biharDistricts, setBiharDistricts] = useState<BiharDistrictRow[]>([]);
  const [districtFilter, setDistrictFilter] = useState('');
  const [districtRiskFilter, setDistrictRiskFilter] = useState<'All' | FloodRiskCategory>('All');
  const [districtBasinFilter, setDistrictBasinFilter] = useState<string>('All');
  const [selectedStateScope, setSelectedStateScope] = useState<string>('All');

  const [highlightedBasin, setHighlightedBasin] = useState<ConfigurableBasinRegion | null>(null);
  const [flyTarget, setFlyTarget] = useState<MapFlyTarget | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocationInfo | null>(null);
  const [selectedBundle, setSelectedBundle] = useState<MapTelemetryBundle | null>(null);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [selectedRiver, setSelectedRiver] = useState<SelectedRiverInfo | null>(null);
  const [selectedSOS, setSelectedSOS] = useState<SOSRequest | null>(null);
  const [selectedShelter, setSelectedShelter] = useState<SafeShelter | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<RescueTeam | null>(null);
  const [selectedHazard, setSelectedHazard] = useState<NasaEonetEvent | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>('location');

  const [activeRoute, setActiveRoute] = useState<ActiveRouteState | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const [currentZoom, setCurrentZoom] = useState(5);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 22.8, lng: 82.5 });
  const [radarStatus, setRadarStatus] = useState<string | null>(null);
  const [lastDataUpdate, setLastDataUpdate] = useState<string>(() => formatISTTime());
  const [lowerTab, setLowerTab] = useState<LowerTab>('states');

  const nonceRef = useRef(1);
  const inspectReqIdRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);

  const flyTo = useCallback(
    (lat: number, lng: number, zoom: number, bbox?: [number, number, number, number]) => {
      nonceRef.current += 1;
      setFlyTarget({ lat, lng, zoom, bbox, nonce: nonceRef.current });
    },
    []
  );

  // Load synced shelters + roads from backend SQLite when online
  useEffect(() => {
    if (!preferBackend) {
      setMapShelters(INITIAL_SHELTERS);
      setMapRoads(INITIAL_ROADS);
      return;
    }
    let cancelled = false;
    fetch(resolveApiUrl('/api/v1/map/overview'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.shelters) && data.shelters.length > 0) setMapShelters(data.shelters);
        if (Array.isArray(data.roads) && data.roads.length > 0) setMapRoads(data.roads);
      })
      .catch(() => {
        // retain static fallback silently
      });
    return () => {
      cancelled = true;
    };
  }, [preferBackend]);

  // Load NASA EONET satellite hazards lazily when toggle turned on
  useEffect(() => {
    if (!showHazards || eonetHazards.length > 0) return;
    let cancelled = false;
    setHazardsLoading(true);
    const loadEonet = async () => {
      if (preferBackend) {
        try {
          const be = await fetch(resolveApiUrl('/api/v1/live/eonet'));
          if (be.ok) {
            const j = await be.json();
            if (!cancelled && Array.isArray(j.displayEvents)) {
              setEonetHazards(j.displayEvents);
              setHazardsLoading(false);
              return;
            }
          }
        } catch {
          // fall through to direct NASA EONET v3
        }
      }
      try {
        const res = await fetch(
          'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=35&days=60&category=floods,severeStorms,landslides,wildfires'
        );
        if (!res.ok) throw new Error('EONET unavailable');
        const data = await res.json();
        const mapped: NasaEonetEvent[] = (data.events || []).map(
          (ev: {
            id: string;
            title: string;
            categories?: { id: string; title: string }[];
            geometry?: { date: string; coordinates?: number[] }[];
            sources?: { url: string }[];
            link?: string;
          }) => {
            const geom = ev.geometry?.[ev.geometry.length - 1];
            const coords = Array.isArray(geom?.coordinates) ? geom.coordinates : null;
            const lng = coords && typeof coords[0] === 'number' ? coords[0] : null;
            const lat = coords && typeof coords[1] === 'number' ? coords[1] : null;
            return {
              id: ev.id,
              title: ev.title,
              category: ev.categories?.[0]?.title || 'Hazard',
              categoryId: ev.categories?.[0]?.id || 'other',
              date: geom?.date || new Date().toISOString(),
              lat,
              lng,
              inSouthAsia:
                lat !== null && lng !== null && lat >= 4 && lat <= 38 && lng >= 64 && lng <= 102,
              sourceUrl: ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/',
            };
          }
        );
        if (!cancelled) {
          const sa = mapped.filter((e) => e.inSouthAsia);
          setEonetHazards(sa.length > 0 ? sa.slice(0, 12) : mapped.slice(0, 10));
        }
      } catch {
        // leave empty if unreachable
      } finally {
        if (!cancelled) setHazardsLoading(false);
      }
    };
    loadEonet();
    return () => {
      cancelled = true;
    };
  }, [showHazards, preferBackend, eonetHazards.length]);

  // Instant local search matches across 36 States/UTs, 726 Districts, 12 Basins, 43 Rivers, and Monitoring Stations
  const localMatches = useMemo<LocalSearchMatch[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const items: LocalSearchMatch[] = [];

    for (const st of statesIndex) {
      if (st.name.toLowerCase().includes(q)) {
        items.push({
          kind: 'state',
          key: `state-${st.name}`,
          label: st.name,
          sub: `State / UT · ${st.districtCount} Districts · ${st.riskCategory} Exposure`,
          state: st,
        });
      }
    }

    for (const d of allDistrictsIndex) {
      if (
        d.name.toLowerCase().includes(q) ||
        `${d.name}, ${d.state}`.toLowerCase().includes(q)
      ) {
        items.push({
          kind: 'district',
          key: `dist-${d.state}-${d.name}`,
          label: `${d.name}, ${d.state}`,
          sub: `District · ${d.riskCategory} Historical Exposure`,
          district: d,
        });
      }
    }

    for (const b of CONFIGURABLE_MONITORING_BASINS) {
      if (
        b.name.toLowerCase().includes(q) ||
        b.states.toLowerCase().includes(q) ||
        b.rivers.some((r) => r.toLowerCase().includes(q))
      ) {
        items.push({
          kind: 'basin',
          key: `basin-${b.id}`,
          label: b.name,
          sub: `Monitored Basin · ${b.states}`,
          basin: b,
        });
      }
    }

    const seenRivers = new Set<string>();
    for (const r of rivers) {
      const name = r.properties.name;
      if (!name || seenRivers.has(name.toLowerCase())) continue;
      if (name.toLowerCase().includes(q) || `${name} river`.toLowerCase().includes(q)) {
        seenRivers.add(name.toLowerCase());
        items.push({
          kind: 'river',
          key: `river-${name}`,
          label: `${name} River`,
          sub: `${r.properties.basin} · Natural Earth 1:10m`,
          riverName: name,
          basinName: r.properties.basin,
          source: r.properties.source || 'Natural Earth 1:10m Physical Vectors',
        });
      }
    }

    for (const st of VERIFIED_MONITORING_STATIONS) {
      if (
        st.name.toLowerCase().includes(q) ||
        st.river.toLowerCase().includes(q) ||
        st.district.toLowerCase().includes(q)
      ) {
        items.push({
          kind: 'station',
          key: `station-${st.id}`,
          label: st.name,
          sub: `${st.river} River · ${st.district}, ${st.state}`,
          station: st,
        });
      }
    }

    return items.slice(0, 10);
  }, [searchQuery, rivers, statesIndex, allDistrictsIndex]);

  // Debounced geocoding search (prefers SQLite-cached backend proxy when online)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      searchAbortRef.current?.abort();
      const ctrl = new AbortController();
      searchAbortRef.current = ctrl;
      setSearchLoading(true);
      setSearchError(null);
      try {
        const res = await searchIndiaLocations(q, ctrl.signal, preferBackend);
        setSearchResults(res);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setSearchError(
          'Live geocoding temporarily unavailable. Local GIS matches and coordinates (e.g. 25.5941, 85.1376) remain active.'
        );
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [searchQuery, preferBackend]);

  // Race-condition-safe location resolver fetching weather + GloFAS + DEM + USGS seismic
  const inspectLocation = useCallback(
    async (payload: MapClickPayload, prebuiltNominatim?: NominatimResult | null) => {
      const reqId = ++inspectReqIdRef.current;

      setPanelMode('location');
      setSelectedRiver(null);
      setSelectedSOS(null);
      setSelectedShelter(null);
      setSelectedTeam(null);
      setSelectedHazard(null);
      setActiveRoute(null);
      setSelectedBundle(null);
      setBundleLoading(true);

      const { lat, lng, hintName, hintState, hintDistrict, fromGeoJsonBoundary, fromStation, fromGPS } =
        payload;
      const nearestRiver = rivers.length > 0 ? findNearestRiver(lat, lng, rivers) : null;
      const { station: nearestStation, distanceKm: distStation } = findNearestStation(lat, lng);

      const initFields = extractAddressFields(prebuiltNominatim || null, hintName);
      const initialState = hintState || prebuiltNominatim?.address?.state || 'Resolving…';
      const initialDistrict =
        hintDistrict || prebuiltNominatim?.address?.state_district || 'Resolving…';
      const initRisk = getHistoricalRisk(
        hintState || prebuiltNominatim?.address?.state || '',
        hintDistrict || prebuiltNominatim?.address?.state_district
      );

      const nowStr = formatISTTime();
      setSelectedPoint({ lat, lng, label: hintName || (fromGPS ? 'My Location' : initFields.name) });
      setLastDataUpdate(nowStr);

      setSelectedLocation({
        locationName: hintName || (fromGPS ? 'My GPS Location' : initFields.name),
        state: initialState,
        district: initialDistrict,
        block: initFields.block,
        village: initFields.village,
        postcode: initFields.postcode,
        lat,
        lng,
        geoSource: fromGPS
          ? 'Device GPS'
          : fromStation || fromGeoJsonBoundary
          ? 'GeoJSON Administrative Boundary'
          : 'OpenStreetMap Nominatim',
        geoProvenance: 'LIVE',
        boundaryNote:
          'Verified point/administrative boundary used. Village polygon boundaries are unavailable nationally.',
        nearbyRiver: fromStation?.river || nearestRiver?.name || null,
        nearbyRiverBasin: fromStation?.basin || nearestRiver?.basin || null,
        distanceToRiverKm: fromStation ? 0 : nearestRiver?.distanceKm ?? null,
        nearestStation: fromStation || nearestStation,
        distanceToStationKm: fromStation ? 0 : distStation,
        historicalRiskCategory: initRisk.category,
        riskProvenance: initRisk.category === 'Insufficient' ? 'UNAVAILABLE' : 'HISTORICAL',
        riskNote: initRisk.note,
        weather: null,
        weatherStatus: 'loading',
        waterLevelStatus: 'UNAVAILABLE',
        waterLevelNote:
          'Live CWC gauge water-level telemetry is pending. Copernicus GloFAS satellite river discharge shown below.',
        lastUpdated: nowStr,
      });

      const [rev, wx, bundle] = await Promise.allSettled([
        prebuiltNominatim
          ? Promise.resolve(prebuiltNominatim)
          : reverseGeocodeIndia(lat, lng, preferBackend),
        fetchLiveWeather(lat, lng),
        fetchMapTelemetryBundle(lat, lng, preferBackend),
      ]);

      // Ignore stale response if user clicked somewhere else meanwhile
      if (inspectReqIdRef.current !== reqId) return;

      const resolvedGeo = rev.status === 'fulfilled' ? rev.value : null;
      const addr = extractAddressFields(resolvedGeo, hintName);
      const finalState = addr.state !== 'Unavailable' ? addr.state : hintState || 'Unavailable';
      const finalDistrict =
        addr.district !== 'Unavailable' ? addr.district : hintDistrict || 'Unavailable';
      const finalRisk = getHistoricalRisk(
        finalState !== 'Unavailable' ? finalState : '',
        finalDistrict !== 'Unavailable' ? finalDistrict : undefined
      );
      const updatedAt = formatISTTime();
      setLastDataUpdate(updatedAt);
      setBundleLoading(false);

      if (bundle.status === 'fulfilled' && bundle.value) {
        setSelectedBundle(bundle.value);
      }

      setSelectedLocation((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          locationName: hintName || (fromGPS && addr.name === 'Selected Location' ? 'My GPS Location' : addr.name),
          state: finalState,
          district: finalDistrict,
          block: addr.block,
          village: addr.village,
          postcode: addr.postcode,
          historicalRiskCategory: finalRisk.category,
          riskProvenance: finalRisk.category === 'Insufficient' ? 'UNAVAILABLE' : 'HISTORICAL',
          riskNote: finalRisk.note,
          weather: wx.status === 'fulfilled' ? wx.value : null,
          weatherStatus: wx.status === 'fulfilled' ? 'loaded' : 'error',
          lastUpdated: updatedAt,
        };
      });
    },
    [rivers, preferBackend]
  );

  // Preserve navigation from Smart Alerts, Home & AI Flood Prediction
  useEffect(() => {
    if (!pendingMapFocusBasinId) return;
    const target = basins.find((b) => b.id === pendingMapFocusBasinId);
    const cfgTarget = CONFIGURABLE_MONITORING_BASINS.find(
      (c) =>
        c.id === pendingMapFocusBasinId ||
        c.platformBasinId === pendingMapFocusBasinId ||
        (target && target.name.toLowerCase().includes(c.name.split(' ')[0].toLowerCase()))
    );
    if (!target && !cfgTarget) {
      clearPendingMapFocus();
      return;
    }
    const timer = setTimeout(() => {
      const [lat, lng] = target ? target.coordinates : cfgTarget!.center;
      if (cfgTarget) setHighlightedBasin(cfgTarget);
      flyTo(lat, lng, target ? 8.6 : 7.4);
      inspectLocation({
        lat,
        lng,
        hintName: target ? `${target.name} — ${target.district}` : cfgTarget!.name,
        hintState: target ? target.state : cfgTarget!.states,
        hintDistrict: target
          ? target.district.split('&')[0]?.trim()
          : cfgTarget!.monitoredDistricts[0],
      });
      clearPendingMapFocus();
    }, 300);
    return () => clearTimeout(timer);
  }, [pendingMapFocusBasinId, basins, flyTo, inspectLocation, clearPendingMapFocus]);

  const handleSelectRiver = useCallback((r: { name: string; basin: string; source: string }) => {
    const ref = RIVER_REFERENCE_INFO[r.name];
    const matchingStations = VERIFIED_MONITORING_STATIONS.filter(
      (s) => s.river.toLowerCase() === r.name.toLowerCase()
    );
    setSelectedRiver({
      name: r.name,
      basin: r.basin,
      source: r.source,
      nearbyDistricts: ref?.nearbyDistricts || ['See map labels along river corridor'],
      stations: matchingStations,
      floodContext:
        ref?.floodContext ||
        'Major Indian river corridor sourced from Natural Earth 1:10m Physical Vectors. Connect CWC webhook for real-time discharge.',
      waterLevelStatus: 'UNAVAILABLE',
    });
    setPanelMode('river');
  }, []);

  const handleSelectSOS = useCallback((sos: SOSRequest) => {
    setSelectedSOS(sos);
    setActiveRoute(null);
    setSelectedPoint({ lat: sos.lat, lng: sos.lng, label: sos.locationLabel });
    setPanelMode('sos');
  }, []);

  const handleSelectShelter = useCallback((sh: SafeShelter) => {
    setSelectedShelter(sh);
    setSelectedPoint({ lat: sh.lat, lng: sh.lng, label: sh.name });
    setPanelMode('shelter');
  }, []);

  const handleSelectRescueTeam = useCallback((team: RescueTeam) => {
    setSelectedTeam(team);
    setSelectedPoint({ lat: team.lat, lng: team.lng, label: team.name });
    setPanelMode('team');
  }, []);

  const handleSelectHazard = useCallback((hz: NasaEonetEvent) => {
    setSelectedHazard(hz);
    if (typeof hz.lat === 'number' && typeof hz.lng === 'number') {
      setSelectedPoint({ lat: hz.lat, lng: hz.lng, label: hz.title });
    }
    setPanelMode('hazard');
  }, []);

  const handleSelectBasin = (b: ConfigurableBasinRegion) => {
    setHighlightedBasin(b);
    flyTo(b.center[0], b.center[1], 7.4, b.bbox);
    inspectLocation({
      lat: b.center[0],
      lng: b.center[1],
      hintName: b.name,
      hintState: b.states.split(',')[0]?.trim(),
    });
  };

  const handleSelectState = useCallback(
    (st: StateIndexEntry) => {
      setShowAllDistricts(true);
      setSelectedStateScope(st.name);
      if (st.name === 'Bihar') setShowBiharDistricts(true);
      flyTo(st.lat, st.lng, 6.8, st.bbox);
      inspectLocation({
        lat: st.lat,
        lng: st.lng,
        hintName: `${st.name} (${st.districtCount} Districts)`,
        hintState: st.name,
        fromGeoJsonBoundary: true,
      });
    },
    [flyTo, inspectLocation]
  );

  const handleSelectIndiaDistrict = useCallback(
    (d: DistrictIndexEntry) => {
      setShowAllDistricts(true);
      if (d.state === 'Bihar') setShowBiharDistricts(true);
      flyTo(d.lat, d.lng, 9.2, d.bbox);
      inspectLocation({
        lat: d.lat,
        lng: d.lng,
        hintName: `${d.name} District`,
        hintState: d.state,
        hintDistrict: d.name,
        fromGeoJsonBoundary: true,
      });
    },
    [flyTo, inspectLocation]
  );

  const handleSelectLocalMatch = (match: LocalSearchMatch) => {
    setSearchOpen(false);
    setSearchQuery(match.label);
    if (match.kind === 'state') {
      handleSelectState(match.state);
    } else if (match.kind === 'district') {
      handleSelectIndiaDistrict(match.district);
    } else if (match.kind === 'basin') {
      handleSelectBasin(match.basin);
    } else if (match.kind === 'river') {
      setShowRivers(true);
      handleSelectRiver({
        name: match.riverName,
        basin: match.basinName,
        source: match.source,
      });
      const rFeat = rivers.find((r) => r.properties.name.toLowerCase() === match.riverName.toLowerCase());
      if (rFeat) {
        const coords =
          rFeat.geometry.type === 'LineString'
            ? (rFeat.geometry.coordinates as number[][])
            : (rFeat.geometry.coordinates as number[][][])[0];
        if (coords && coords.length > 0) {
          const mid = coords[Math.floor(coords.length / 2)];
          flyTo(mid[1], mid[0], 6.4);
        }
      }
    } else {
      setShowStations(true);
      flyTo(match.station.lat, match.station.lng, 11.2);
      inspectLocation({
        lat: match.station.lat,
        lng: match.station.lng,
        hintName: match.station.name,
        hintState: match.station.state,
        hintDistrict: match.station.district,
        fromStation: match.station,
      });
    }
  };

  const handleSelectSearchResult = (item: NominatimResult) => {
    setSearchOpen(false);
    setSearchQuery(item.display_name.split(',').slice(0, 2).join(', '));

    const lat = Number(item.lat);
    const lng = Number(item.lon);
    let bbox: [number, number, number, number] | undefined;
    if (item.boundingbox && item.boundingbox.length === 4) {
      const south = Number(item.boundingbox[0]);
      const north = Number(item.boundingbox[1]);
      const west = Number(item.boundingbox[2]);
      const east = Number(item.boundingbox[3]);
      if ([south, north, west, east].every((n) => !Number.isNaN(n))) {
        bbox = [west, south, east, north];
      }
    }

    const targetZoom =
      item.addresstype === 'state'
        ? 6.4
        : item.addresstype === 'state_district' || item.addresstype === 'county'
        ? 9.2
        : 12.2;

    flyTo(lat, lng, targetZoom, bbox);
    inspectLocation(
      {
        lat,
        lng,
        hintName: item.name || item.display_name.split(',')[0],
        hintState: item.address?.state,
        hintDistrict: item.address?.state_district,
      },
      item
    );
  };

  const handleQuickSearch = async (query: string) => {
    setSearchQuery(query);
    setSearchOpen(false);

    const ql = query.toLowerCase();
    const basinMatch = CONFIGURABLE_MONITORING_BASINS.find(
      (b) => b.name.toLowerCase() === ql || `${b.name.toLowerCase()} basin` === ql
    );
    if (basinMatch) {
      handleSelectBasin(basinMatch);
      return;
    }
    const cleanRiver = ql.replace(/\s+river$/, '').trim();
    const riverFeat = rivers.find((r) => r.properties.name.toLowerCase() === cleanRiver);
    if (riverFeat && ql.includes('river')) {
      setShowRivers(true);
      handleSelectRiver({
        name: riverFeat.properties.name,
        basin: riverFeat.properties.basin,
        source: riverFeat.properties.source || 'Natural Earth 1:10m Physical Vectors',
      });
      const coords =
        riverFeat.geometry.type === 'LineString'
          ? (riverFeat.geometry.coordinates as number[][])
          : (riverFeat.geometry.coordinates as number[][][])[0];
      if (coords?.length) {
        const mid = coords[Math.floor(coords.length / 2)];
        flyTo(mid[1], mid[0], 6.4);
      }
      return;
    }

    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await searchIndiaLocations(query, undefined, preferBackend);
      if (res.length > 0) {
        handleSelectSearchResult(res[0]);
      } else {
        setSearchError(`No results found for "${query}".`);
      }
    } catch {
      setSearchError('Geocoding service temporarily unavailable.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleToolbarLocateMe = () => {
    if (!navigator.geolocation) return;
    setToolbarLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setToolbarLocating(false);
        flyTo(pos.coords.latitude, pos.coords.longitude, 12);
        inspectLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          fromGPS: true,
        });
      },
      () => {
        setToolbarLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleRouteToNearestShelter = async (fromLat: number, fromLng: number) => {
    if (mapShelters.length === 0) return;
    setRouteLoading(true);
    try {
      const sorted = [...mapShelters].sort(
        (a, b) =>
          haversineKm(fromLat, fromLng, a.lat, a.lng) - haversineKm(fromLat, fromLng, b.lat, b.lng)
      );
      const target = sorted[0];
      const route = await fetchMapSafeRoute(fromLat, fromLng, target, preferBackend);
      setActiveRoute({
        targetShelter: target,
        distanceKm: route.distanceKm,
        driveMin: route.driveMin,
        walkMin: route.walkMin,
        coordinates: route.coordinates,
        provider: route.provider,
        sourceState: route.sourceState,
      });
    } finally {
      setRouteLoading(false);
    }
  };

  const handleCopyCoords = async (lat: number, lng: number) => {
    try {
      await navigator.clipboard.writeText(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  // Real trained NeerNetra-HydroRF-v2.1 ensemble (25-tree Random Forest + L2 Logistic Regression)
  const mlForecast = useMemo(() => {
    if (!selectedLocation) return null;

    const referenceBasin =
      (highlightedBasin?.platformBasinId
        ? basins.find((b) => b.id === highlightedBasin.platformBasinId)
        : undefined) ||
      basins.find((b) =>
        selectedLocation.nearbyRiverBasin
          ? b.name
              .toLowerCase()
              .includes(selectedLocation.nearbyRiverBasin.split(/[–\s]/)[0].toLowerCase())
          : false
      ) ||
      basins[0];

    const wxBundle = selectedBundle?.weather;
    const disBundle = selectedBundle?.discharge;
    const eqBundle = selectedBundle?.seismic;

    const rain24 =
      wxBundle?.rainfall24hMm ??
      selectedLocation.weather?.rainfallLast24hMm ??
      selectedLocation.weather?.precipitationNext24hMm ??
      0;
    const rain72 =
      wxBundle?.rainfall72hMm ?? selectedLocation.weather?.precipitation3dMm ?? rain24 * 1.4;
    const soilPct =
      wxBundle?.soilMoisturePct ??
      selectedLocation.weather?.humidityPct ??
      referenceBasin?.soilMoisturePct ??
      55;
    const pressureDrop = wxBundle?.pressureDrop3hHpa ?? 0.5;
    const elevM = wxBundle?.elevationM ?? referenceBasin?.elevationM ?? 140;
    const slopeDeg = referenceBasin?.slopeDeg ?? 3.5;
    const surgeRatio = disBundle?.surgeRatio ?? 1.0;

    const hourlySeries =
      wxBundle?.hourlyForecast && wxBundle.hourlyForecast.length > 0
        ? wxBundle.hourlyForecast.slice(0, Math.max(6, forecastWindow))
        : [];

    const out = runTrainedModelInBrowser(
      {
        rainfall24hMm: rain24,
        rainfall72hMm: rain72,
        dischargeSurgeRatio: surgeRatio,
        soilMoisturePct: soilPct,
        pressureDrop3hHpa: pressureDrop,
        elevationM: elevM,
        slopeDeg,
        nearestQuakeKm: eqBundle?.nearestDistanceKm ?? null,
        maxNearbyQuakeMag: eqBundle?.maxMagnitude ?? 0,
        damReleaseBonusPct: 0,
      },
      hourlySeries
    );

    const hasLiveWx = Boolean(wxBundle || selectedLocation.weatherStatus === 'loaded');
    return {
      ...out,
      hasLiveWx,
      hasLiveDischarge: Boolean(disBundle),
      referenceBasinName: referenceBasin?.name || 'India Hydrological Grid',
    };
  }, [basins, highlightedBasin, selectedLocation, selectedBundle, forecastWindow]);

  const handleDownloadMapReport = () => {
    const report = {
      platform: 'NeerNetra — Team CipherNova',
      module: 'Live Flood Map (Module 02)',
      generatedAtIST: formatISTTime(),
      activeLayer: layerMode,
      mapCenter,
      zoomLevel: Number(currentZoom.toFixed(2)),
      forecastWindowHours: forecastWindow,
      selectedLocation: selectedLocation || null,
      liveTelemetryBundle: selectedBundle
        ? {
            weatherSource: selectedBundle.weather?.sourceState ?? 'unavailable',
            rainfall24hMm: selectedBundle.weather?.rainfall24hMm ?? null,
            rainfall72hMm: selectedBundle.weather?.rainfall72hMm ?? null,
            soilMoisturePct: selectedBundle.weather?.soilMoisturePct ?? null,
            elevationM: selectedBundle.weather?.elevationM ?? null,
            glofasDischargeCumecs: selectedBundle.discharge?.latestCumecs ?? null,
            glofasSurgeRatio: selectedBundle.discharge?.surgeRatio ?? null,
            nearestQuakeKm: selectedBundle.seismic?.nearestDistanceKm ?? null,
          }
        : null,
      mlPrediction: mlForecast
        ? {
            modelVersion: mlForecast.modelVersion,
            architecture: '25-tree Random Forest + L2 Logistic Regression + SCS-CN hydrograph',
            riskScorePct: mlForecast.riskScorePct,
            rfProbabilityPct: mlForecast.rfProbabilityPct,
            logisticProbabilityPct: mlForecast.logisticProbabilityPct,
            confidencePct: mlForecast.confidencePct,
            tier: mlForecast.tier,
            peakHour: mlForecast.peakHour,
            evacuationWindowMin: mlForecast.evacuationWindowMin,
          }
        : null,
      stationsCount: VERIFIED_MONITORING_STATIONS.length,
      waterLevelStatus: 'Live CWC gauge feed pending; Copernicus GloFAS discharge used where available.',
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-flood-map-report-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Filtered All-India 726 Districts Explorer
  const filteredIndiaDistricts = useMemo(() => {
    const q = districtFilter.trim().toLowerCase();
    return allDistrictsIndex.filter((d) => {
      const matchesState = selectedStateScope === 'All' || d.state === selectedStateScope;
      const matchesQ =
        !q || d.name.toLowerCase().includes(q) || d.state.toLowerCase().includes(q);
      const matchesRisk = districtRiskFilter === 'All' || d.riskCategory === districtRiskFilter;
      const biharRef = d.state === 'Bihar' ? BIHAR_DISTRICT_RISK_REF[d.name] : undefined;
      const matchesBasin =
        districtBasinFilter === 'All' ||
        (biharRef?.basinNote || '').toLowerCase().includes(districtBasinFilter.toLowerCase()) ||
        (d.state !== 'Bihar' &&
          CONFIGURABLE_MONITORING_BASINS.some(
            (b) =>
              b.name.toLowerCase().includes(districtBasinFilter.toLowerCase()) &&
              (b.states.toLowerCase().includes(d.state.toLowerCase()) ||
                b.monitoredDistricts.some((md) => md.toLowerCase() === d.name.toLowerCase()))
          ));
      return matchesState && matchesQ && matchesRisk && matchesBasin;
    });
  }, [allDistrictsIndex, selectedStateScope, districtFilter, districtRiskFilter, districtBasinFilter]);

  const handleExportDistrictsCSV = () => {
    const lines = ['district,state,dt_code,risk_category,lat,lng'];
    for (const d of filteredIndiaDistricts) {
      lines.push(
        [d.name, d.state, d.dtCode, d.riskCategory, d.lat.toFixed(4), d.lng.toFixed(4)]
          .map(csvCell)
          .join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-districts-${selectedStateScope === 'All' ? 'india' : selectedStateScope.toLowerCase().replace(/\s+/g, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const activeRadarUrl =
    selectedRadarFrameIdx !== null && radarFrames[selectedRadarFrameIdx]
      ? radarFrames[selectedRadarFrameIdx].tileUrl
      : null;

  const weatherStatusLabel =
    selectedLocation?.weatherStatus === 'loaded'
      ? selectedBundle?.weather?.sourceState === 'cached'
        ? 'CACHED'
        : 'LIVE'
      : selectedLocation?.weatherStatus === 'error'
      ? 'RETRY'
      : 'READY';

  // Inline SVG sparkline path for ML hourly curve
  const sparkline = useMemo(() => {
    const pts = mlForecast?.hourlyCurve || [];
    if (pts.length < 2) return null;
    const W = 280;
    const H = 62;
    const maxRain = Math.max(2, ...pts.map((p) => p.precipMm));
    const stepX = W / (pts.length - 1);
    const linePath = pts
      .map((p, i) => {
        const x = i * stepX;
        const y = H - 6 - (p.floodProbPct / 100) * (H - 12);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const bars = pts.map((p, i) => ({
      x: i * stepX,
      h: Math.max(0, (p.precipMm / maxRain) * (H - 16)),
      w: Math.max(1.5, stepX - 0.6),
    }));
    return { W, H, linePath, bars };
  }, [mlForecast]);

  const nearestShelterDistance = useMemo(() => {
    if (!selectedLocation || mapShelters.length === 0) return null;
    const sorted = [...mapShelters].sort(
      (a, b) =>
        haversineKm(selectedLocation.lat, selectedLocation.lng, a.lat, a.lng) -
        haversineKm(selectedLocation.lat, selectedLocation.lng, b.lat, b.lng)
    );
    const s = sorted[0];
    return {
      shelter: s,
      km: haversineKm(selectedLocation.lat, selectedLocation.lng, s.lat, s.lng),
    };
  }, [selectedLocation, mapShelters]);

  return (
    <div className="space-y-6">
      {/* 1. Editorial Header & Operational KPI Strip */}
      <header className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#59615C] dark:text-[#96A69B]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="inline-flex items-center gap-1 hover:text-[#13342A] dark:hover:text-[#F1F3EF] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-55" />
              <span className="font-medium text-[#13342A] dark:text-[#F1F3EF]">Live Flood Map</span>
            </nav>

            <div className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-[#2E5E4A] dark:text-[#8CCAA0]">
              Module 02 · Hydrological GIS Atlas
            </div>

            <h1 className="font-display text-3xl sm:text-[34px] font-medium text-[#13342A] dark:text-[#F2F4F0] tracking-[-0.02em] leading-[1.12]">
              India Flood Monitoring &amp; Basin Map
            </h1>

            <p className="text-[13.5px] text-[#4C544F] dark:text-[#B4C0B7] leading-relaxed">
              Inspect 36 States &amp; UTs, 726 districts, and 43 river corridors with live Open-Meteo rainfall, Copernicus GloFAS satellite discharge, RainViewer radar frames, road status, and real-time OSRM shelter routing powered by{' '}
              <span className="font-mono text-[12px] text-[#13342A] dark:text-[#D5E6DA]">{mlModelVersion || 'NeerNetra-HydroRF-v2.1'}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-3.5 py-2 rounded-md bg-[#A62828] hover:bg-[#8D2020] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Emergency SOS
            </button>
            <button
              type="button"
              onClick={() => triggerSiren('TEST MODE — Flood Map Verification Siren')}
              className="px-3.5 py-2 rounded-md bg-[#F6F6F2] dark:bg-[#1B2822] hover:bg-[#ECECE6] dark:hover:bg-[#23342C] border border-[#D8D8D0] dark:border-[#2E4238] text-[#13342A] dark:text-[#EDF0EC] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Siren
            </button>
            <button
              type="button"
              onClick={handleDownloadMapReport}
              className="px-3.5 py-2 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* Hairline 4-KPI Status Bar */}
        <div className="pt-4 border-t border-[#E6E6E0] dark:border-[#24342C] grid grid-cols-2 lg:grid-cols-4 gap-y-3 divide-x-0 lg:divide-x divide-[#E6E6E0] dark:divide-[#24342C]">
          <div className="lg:pr-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">
              GIS Coverage
            </div>
            <div className="mt-1 font-mono text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">
              {statesIndex.length || 36}S · {allDistrictsIndex.length || 726}D
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">{rivers.length || 43} Natural Earth rivers</div>
          </div>

          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">
              Telemetry Feed
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-lg font-medium text-[#175132] dark:text-[#8AD3A5]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1C7C4B]" />
              {weatherStatusLabel}
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
              {preferBackend ? 'Express SQLite cache online' : 'Direct browser public APIs'}
            </div>
          </div>

          <div className="lg:px-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">
              Active Operations
            </div>
            <div className="mt-1 font-mono text-lg font-medium text-[#A62828] dark:text-[#E89191]">
              {activeFloodAlerts.length} Alerts · {sosRequests.length} SOS
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
              {mapShelters.length} shelters · {rescueTeams.length} teams
            </div>
          </div>

          <div className="lg:pl-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#59615C] dark:text-[#8EA094]">
              Ensemble Model
            </div>
            <div className="mt-1 font-mono text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">
              25-Tree RF
            </div>
            <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">86.8% holdout acc · 0.939 AUC</div>
          </div>
        </div>
      </header>

      {/* 2. Search + 10-Layer Intelligence Bar */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32] focus-within:border-[#13342A] dark:focus-within:border-[#8CCAA0]">
              <Search className="w-4 h-4 text-[#59615C] dark:text-[#8EA094] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchOpen(false);
                  } else if (e.key === 'Enter') {
                    if (localMatches.length > 0) {
                      handleSelectLocalMatch(localMatches[0]);
                    } else if (searchResults.length > 0) {
                      handleSelectSearchResult(searchResults[0]);
                    } else if (searchQuery.trim().length >= 2) {
                      handleQuickSearch(searchQuery.trim());
                    }
                  }
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search state, district, village, river, or coordinates (25.59, 85.13)…"
                className="w-full bg-transparent text-[13px] text-[#1D2420] dark:text-[#EDF0EC] placeholder:text-[#737B76] focus:outline-none min-w-0"
              />
              {searchLoading && <Loader2 className="w-4 h-4 animate-spin text-[#13342A] shrink-0" />}
              {searchQuery && !searchLoading && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  aria-label="Clear search"
                  className="text-[#6B746D] hover:text-[#13342A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {searchOpen && (localMatches.length > 0 || searchResults.length > 0 || searchError) && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#141E19] border border-[#D8D8D0] dark:border-[#24342C] rounded-md shadow-lg z-50 max-h-[340px] overflow-y-auto">
                {localMatches.length > 0 && (
                  <div className="border-b border-[#E6E6E0] dark:border-[#24342C]">
                    <div className="px-4 py-1.5 bg-[#F6F6F2] dark:bg-[#0E1512] font-mono text-[10px] uppercase tracking-wider text-[#59615C] dark:text-[#8EA094]">
                      Local GIS Index
                    </div>
                    {localMatches.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onMouseDown={() => handleSelectLocalMatch(m)}
                        className="w-full text-left px-4 py-2 border-b last:border-b-0 border-[#EFEFE9] dark:border-[#1E2C25] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] flex items-start gap-2.5 cursor-pointer"
                      >
                        {m.kind === 'river' ? (
                          <Waves className="w-4 h-4 text-[#0B6A88] shrink-0 mt-0.5" />
                        ) : m.kind === 'station' ? (
                          <Radio className="w-4 h-4 text-[#4B5563] shrink-0 mt-0.5" />
                        ) : m.kind === 'state' || m.kind === 'district' ? (
                          <MapPin className="w-4 h-4 text-[#2E5E4A] shrink-0 mt-0.5" />
                        ) : (
                          <Compass className="w-4 h-4 text-[#13342A] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE] truncate">
                            {m.label}
                          </div>
                          <div className="text-[11px] text-[#59615C] dark:text-[#8EA094] truncate">{m.sub}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchError && (
                  <div className="px-4 py-2.5 text-xs text-[#A62828] dark:text-[#E89191]">{searchError}</div>
                )}

                {searchResults.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-[#F6F6F2] dark:bg-[#0E1512] font-mono text-[10px] uppercase tracking-wider text-[#59615C] dark:text-[#8EA094] flex justify-between items-center">
                      <span>OpenStreetMap Places</span>
                      <ProvenanceTag type="LIVE" />
                    </div>
                    {searchResults.map((res) => (
                      <button
                        key={res.place_id}
                        type="button"
                        onMouseDown={() => handleSelectSearchResult(res)}
                        className="w-full text-left px-4 py-2.5 border-b last:border-b-0 border-[#EFEFE9] dark:border-[#1E2C25] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] flex items-start gap-2.5 cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-[#13342A] dark:text-[#8CCAA0] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE] truncate">
                            {res.name || res.display_name.split(',')[0]}
                            {res.addresstype && (
                              <span className="ml-2 text-[10px] font-normal text-[#59615C] capitalize">
                                ({res.addresstype.replace(/_/g, ' ')})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#59615C] dark:text-[#8EA094] line-clamp-1">
                            {res.display_name}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              aria-label="Jump to State or Union Territory"
              value={selectedStateScope}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedStateScope(val);
                if (val === 'All') {
                  setHighlightedBasin(null);
                  flyTo(22.8, 82.5, 5);
                  return;
                }
                const found = statesIndex.find((s) => s.name === val);
                if (found) handleSelectState(found);
              }}
              className="px-2.5 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-[#F6F6F2] dark:bg-[#0E1512] text-[#13342A] dark:text-[#EDF0EC] cursor-pointer max-w-[185px]"
            >
              <option value="All">Jump to State / UT (36)</option>
              {statesIndex.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({s.districtCount})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleToolbarLocateMe}
              className="px-2.5 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-[#F6F6F2] dark:bg-[#0E1512] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] inline-flex items-center gap-1 cursor-pointer"
            >
              {toolbarLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              Use GPS
            </button>
            <button
              type="button"
              onClick={() => {
                setHighlightedBasin(null);
                setSelectedStateScope('All');
                setActiveRoute(null);
                flyTo(22.8, 82.5, 5);
              }}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white cursor-pointer"
            >
              All India
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBiharDistricts(true);
                setSelectedStateScope('Bihar');
                flyTo(25.8, 85.8, 7.2, [83.32, 24.28, 88.29, 27.52]);
              }}
              className="px-3 py-2 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-[#F6F6F2] dark:bg-[#0E1512] text-[#13342A] dark:text-[#EDF0EC] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] cursor-pointer"
            >
              Bihar (38)
            </button>
          </div>
        </div>

        {/* Example Search Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#59615C] dark:text-[#8EA094] mr-1">
            Quick jump:
          </span>
          {EXAMPLE_SEARCHES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => handleQuickSearch(ex)}
              className="px-2.5 py-0.5 rounded-sm bg-[#F6F6F2] dark:bg-[#1B2822] hover:bg-[#EAEAE3] dark:hover:bg-[#23342C] border border-[#E2E2DC] dark:border-[#293B32] text-[#1F2C25] dark:text-[#D5DFD8] transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* 10 Map Layers */}
        <div className="pt-3 border-t border-[#E6E6E0] dark:border-[#24342C] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] font-medium text-[#13342A] dark:text-[#DCE5DE]">
              <Layers className="w-3.5 h-3.5" />
              <span>Base &amp; Operational Layers</span>
            </div>
            {hazardsLoading && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#59615C]">
                <Loader2 className="w-3 h-3 animate-spin" /> Syncing NASA EONET…
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LAYER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLayerMode(opt.id);
                  if (opt.id !== 'rainfall') setSelectedRadarFrameIdx(null);
                  if (opt.id === 'emergency') setShowEmergency(true);
                  if (opt.id === 'rescue') setShowRescue(true);
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  layerMode === opt.id
                    ? 'bg-[#13342A] text-white border border-[#13342A]'
                    : 'bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-[#242C28] dark:text-[#C5D1C7] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822]'
                }`}
              >
                <span className="opacity-60 mr-1 font-mono text-[10px]">{opt.num}</span>
                {opt.label}
              </button>
            ))}
          </div>

          {/* Overlay Toggles + Forecast Horizon */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[#242C28] dark:text-[#D5DFD8]">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRivers} onChange={(e) => setShowRivers(e.target.checked)} className="accent-[#13342A]" />
                Rivers ({rivers.length || 43})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showAllDistricts} onChange={(e) => setShowAllDistricts(e.target.checked)} className="accent-[#13342A]" />
                Districts ({allDistrictsIndex.length || 726})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showBiharDistricts} onChange={(e) => setShowBiharDistricts(e.target.checked)} className="accent-[#13342A]" />
                Bihar (38)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRiskOverlay} onChange={(e) => setShowRiskOverlay(e.target.checked)} className="accent-[#13342A]" />
                Exposure Shade
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showStations} onChange={(e) => setShowStations(e.target.checked)} className="accent-[#13342A]" />
                Gauges ({VERIFIED_MONITORING_STATIONS.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRoads} onChange={(e) => setShowRoads(e.target.checked)} className="accent-[#1C7C4B]" />
                Roads ({mapRoads.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showEmergency} onChange={(e) => setShowEmergency(e.target.checked)} className="accent-[#A62828]" />
                SOS &amp; Shelters ({sosRequests.length + mapShelters.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRescue} onChange={(e) => setShowRescue(e.target.checked)} className="accent-[#0B6A88]" />
                Rescue ({rescueTeams.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showHazards} onChange={(e) => setShowHazards(e.target.checked)} className="accent-[#B45309]" />
                <Satellite className="w-3 h-3 opacity-70" />
                EONET ({eonetHazards.length || 'live'})
              </label>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#59615C] dark:text-[#9AA99E] mr-1">
                <Activity className="w-3.5 h-3.5" />
                Horizon:
              </span>
              {FORECAST_WINDOWS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setForecastWindow(h)}
                  className={`px-2 py-1 text-[11px] font-mono rounded-sm cursor-pointer transition-colors ${
                    forecastWindow === h
                      ? 'bg-[#13342A] text-white font-medium'
                      : 'bg-[#F6F6F2] dark:bg-[#1B2822] text-[#242C28] dark:text-[#D5DFD8] hover:bg-[#EAEAE3]'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Radar Status & Frame Scrubber */}
        {radarStatus && (
          <div className="text-[11.5px] px-3 py-2 rounded-md bg-[#EEF4F0] dark:bg-[#16271F] border border-[#D4E3D8] dark:border-[#243E31] text-[#13342A] dark:text-[#B9DEC5] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudRain className="w-3.5 h-3.5 shrink-0" />
              <span>{radarStatus}</span>
            </div>
            {radarFrames.length > 1 && (
              <div className="flex items-center gap-1 flex-wrap">
                {radarFrames.map((f, idx) => {
                  const isActive =
                    selectedRadarFrameIdx === idx ||
                    (selectedRadarFrameIdx === null && idx === radarFrames.length - 1);
                  return (
                    <button
                      key={f.time}
                      type="button"
                      onClick={() => setSelectedRadarFrameIdx(idx)}
                      className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] cursor-pointer ${
                        isActive
                          ? 'bg-[#13342A] text-white'
                          : 'bg-white/80 dark:bg-[#0E1512] text-[#13342A] dark:text-[#C5D8CB]'
                      }`}
                    >
                      {f.timeLabel.replace(' IST', '')}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {layerMode === 'ai-prediction' && (
          <div className="text-[11.5px] px-3 py-2 rounded-md bg-[#F8F1E1] dark:bg-[#271F10] border border-[#E8D8B5] dark:border-[#493A1C] text-[#6B460F] dark:text-[#DFC07A] flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              ML Risk Layer combines historical basin contours with live telemetry scored by{' '}
              <strong>NeerNetra-HydroRF-v2.1</strong> (25-tree RF + L2 LogReg) over a {forecastWindow}h window. Not an official government evacuation directive.
            </span>
          </div>
        )}
        {layerMode === 'water-level' && (
          <div className="text-[11.5px] px-3 py-2 rounded-md bg-[#F2F2EE] dark:bg-[#1E2421] border border-[#D9DBD6] dark:border-[#323B36] text-[#3E4541] dark:text-[#C5CBC7] flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              Ground CWC river gauge levels remain unlinked until agency API access is provisioned. Click any point for live satellite-derived <strong>Copernicus GloFAS river discharge</strong> (m³/s).
            </span>
          </div>
        )}

        {/* Active Advisories Strip */}
        {activeFloodAlerts.length > 0 && (
          <div className="pt-2.5 border-t border-[#E6E6E0] dark:border-[#24342C] flex items-center gap-2 overflow-x-auto">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#A62828] dark:text-[#E89191] shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
              Active Advisories:
            </span>
            {activeFloodAlerts.slice(0, 5).map((al) => {
              const targetBasin = basins.find((b) => b.id === al.basinId);
              return (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => {
                    if (targetBasin) {
                      flyTo(targetBasin.coordinates[0], targetBasin.coordinates[1], 8.0);
                      inspectLocation({
                        lat: targetBasin.coordinates[0],
                        lng: targetBasin.coordinates[1],
                        hintName: `${targetBasin.name} — ${al.location}`,
                        hintState: targetBasin.state,
                        hintDistrict: targetBasin.district.split('&')[0]?.trim(),
                      });
                    } else {
                      setActiveModule('alerts');
                    }
                  }}
                  className="px-2.5 py-0.5 rounded-sm bg-[#FBF2F2] dark:bg-[#2F1919] hover:bg-[#F5E2E2] dark:hover:bg-[#3E2121] border border-[#EBCBCB] dark:border-[#532929] text-[11px] font-medium text-[#962222] dark:text-[#F0AAAA] whitespace-nowrap cursor-pointer shrink-0"
                >
                  {al.category === 'Emergency' ? '● ' : ''}
                  {al.location}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveModule('alerts')}
              className="ml-auto text-[11px] font-medium text-[#13342A] dark:text-[#8CCAA0] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              View Alert Centre →
            </button>
          </div>
        )}
      </section>

      {/* 3. Main Map + Editorial Telemetry Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-2.5">
          <IndiaGISMap
            layerMode={layerMode}
            showRivers={showRivers}
            showRiskOverlay={showRiskOverlay}
            showBiharDistricts={showBiharDistricts}
            showAllDistricts={showAllDistricts}
            showStations={showStations}
            showEmergency={showEmergency}
            showRescue={showRescue}
            showRoads={showRoads}
            showHazards={showHazards}
            preferBackendRadar={preferBackend}
            radarFrameUrl={activeRadarUrl}
            basins={basins}
            sosRequests={sosRequests}
            rescueTeams={rescueTeams}
            shelters={mapShelters}
            roads={mapRoads}
            eonetHazards={eonetHazards}
            activeRouteCoords={activeRoute?.coordinates || null}
            highlightedBasin={highlightedBasin}
            flyTarget={flyTarget}
            selectedPoint={selectedPoint}
            selectedStateName={selectedLocation?.state !== 'Unavailable' ? selectedLocation?.state : null}
            selectedDistrictName={selectedLocation?.district !== 'Unavailable' ? selectedLocation?.district : null}
            selectedRiverName={panelMode === 'river' ? selectedRiver?.name || null : null}
            onRiversLoaded={setRivers}
            onStatesIndexLoaded={setStatesIndex}
            onAllDistrictsIndexLoaded={setAllDistrictsIndex}
            onBiharDistrictListLoaded={setBiharDistricts}
            onSelectLocation={(p) => inspectLocation(p)}
            onSelectRiver={handleSelectRiver}
            onSelectSOS={handleSelectSOS}
            onSelectShelter={handleSelectShelter}
            onSelectRescueTeam={handleSelectRescueTeam}
            onSelectHazard={handleSelectHazard}
            onZoomChange={setCurrentZoom}
            onCenterChange={setMapCenter}
            onRadarStatusChange={setRadarStatus}
            onRadarFramesLoaded={setRadarFrames}
            heightClass="h-[480px] sm:h-[620px]"
          />

          {/* Bottom Map Status Bar */}
          <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg px-4 py-3 text-[11px] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[#3F4843] dark:text-[#BCC8BF]">
              <span>
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">Engine:</strong> Leaflet Canvas GIS
              </span>
              <span className="truncate max-w-[230px]">
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">Selected:</strong>{' '}
                {panelMode === 'sos' && selectedSOS
                  ? `SOS · ${selectedSOS.locationLabel}`
                  : panelMode === 'river' && selectedRiver
                  ? `${selectedRiver.name} River`
                  : panelMode === 'hazard' && selectedHazard
                  ? selectedHazard.title
                  : selectedLocation?.locationName || 'All India'}
              </span>
              <span>
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">Zoom:</strong>{' '}
                <span className="font-mono">{currentZoom.toFixed(1)}</span>
              </span>
              <span>
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">Center:</strong>{' '}
                <span className="font-mono">
                  {mapCenter.lat.toFixed(3)}°N, {mapCenter.lng.toFixed(3)}°E
                </span>
              </span>
              <span>
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">Sync:</strong>{' '}
                <span className="font-mono">{lastDataUpdate}</span>
              </span>
            </div>

            {activeRoute && (
              <div className="pt-2 border-t border-[#E6E6E0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2 text-[#175132] dark:text-[#8AD3A5]">
                <div className="flex items-center gap-2">
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    Active route to <strong>{activeRoute.targetShelter.name}</strong>: {activeRoute.distanceKm} km ({activeRoute.driveMin} min drive / ~{activeRoute.walkMin} min walk) · {activeRoute.provider}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoute(null)}
                  className="text-[10.5px] font-mono underline cursor-pointer"
                >
                  Clear Route
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right-Side Inspector Drawer */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 space-y-4">
          {/* HAZARD (NASA EONET) */}
          {panelMode === 'hazard' && selectedHazard ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-[#B45309]">
                    <Satellite className="w-3.5 h-3.5" /> Satellite Hazard Event
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF] mt-0.5 leading-snug">
                    {selectedHazard.title}
                  </h2>
                  <p className="text-xs text-[#59615C] dark:text-[#8EA094]">{selectedHazard.category}</p>
                </div>
                <ProvenanceTag type="LIVE" labelOverride="NASA EONET" />
              </div>
              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Observed</span>
                  <span className="font-mono text-[11px]">{new Date(selectedHazard.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
                </div>
                {typeof selectedHazard.lat === 'number' && typeof selectedHazard.lng === 'number' && (
                  <div className="flex justify-between">
                    <span className="text-[#59615C]">Coords</span>
                    <span className="font-mono text-[11px]">{selectedHazard.lat.toFixed(3)}°N, {selectedHazard.lng.toFixed(3)}°E</span>
                  </div>
                )}
              </div>
              <a
                href={selectedHazard.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                Open Official Satellite Record <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : panelMode === 'sos' && selectedSOS ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-[#A62828]">
                    <ShieldAlert className="w-3.5 h-3.5" /> SOS Distress Beacon
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF] mt-0.5">
                    {selectedSOS.category}
                  </h2>
                  <p className="text-xs text-[#59615C] dark:text-[#8EA094]">{selectedSOS.locationLabel}</p>
                </div>
                <ProvenanceTag type="DEMO" labelOverride="OPERATIONAL" />
              </div>

              <div className="p-3 rounded-md bg-[#FBF2F2] dark:bg-[#2F1919] border border-[#EBCBCB] dark:border-[#532929] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#F0AAAA]">Priority / Status</span>
                  <span className="font-semibold text-[#962222] dark:text-[#F6C8C8]">
                    {selectedSOS.priority} · {selectedSOS.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#F0AAAA]">Victims Reported</span>
                  <span className="font-medium">{selectedSOS.victimCount} ({selectedSOS.victimStatus})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#F0AAAA]">Signal Channel</span>
                  <span>{selectedSOS.channel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#F0AAAA]">Coordinates</span>
                  <span className="font-mono text-[11px]">{selectedSOS.lat.toFixed(4)}°N, {selectedSOS.lng.toFixed(4)}°E</span>
                </div>
              </div>

              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#13342A] dark:text-[#F1F3EF]">Reporter Contact</span>
                  {!canViewSensitiveSOS && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#7D5312] dark:text-[#DFC07A]">
                      <Lock className="w-3 h-3" /> Role-Masked
                    </span>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Name</span>
                  <span className="font-medium">
                    {canViewSensitiveSOS ? selectedSOS.citizenName : maskNameForCitizen(selectedSOS.citizenName)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Phone</span>
                  <span className="font-mono">
                    {canViewSensitiveSOS ? selectedSOS.phone : maskPhoneForCitizen(selectedSOS.phone)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Emergency Contact</span>
                  <span className="font-mono text-[11px]">
                    {canViewSensitiveSOS ? selectedSOS.emergencyContact : 'Responders Only'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#4C544F] dark:text-[#BCC8BF] leading-relaxed">{selectedSOS.message}</p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={routeLoading}
                  onClick={() => handleRouteToNearestShelter(selectedSOS.lat, selectedSOS.lng)}
                  className="py-2 rounded-md border border-[#13342A]/30 dark:border-[#8CCAA0]/40 text-[#13342A] dark:text-[#8CCAA0] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {routeLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                  Route Shelter
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('rescue')}
                  className="py-2 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  Rescue Desk <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : panelMode === 'shelter' && selectedShelter ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">
                    Elevated Safe Shelter
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF] mt-0.5">
                    {selectedShelter.name}
                  </h2>
                  <p className="text-xs text-[#59615C] dark:text-[#8EA094]">{selectedShelter.district}</p>
                </div>
                <ProvenanceTag type="LIVE" labelOverride={selectedShelter.verification} />
              </div>
              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Capacity</span>
                  <span className="font-semibold">{selectedShelter.occupied} / {selectedShelter.capacity} occupied</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Elevation</span>
                  <span className="font-mono">{selectedShelter.elevationM} m MSL</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Helpline</span>
                  <span className="font-mono">{selectedShelter.contact}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedShelter.amenities.map((a) => (
                  <span key={a} className="px-2 py-0.5 rounded-sm bg-[#EEF4F0] dark:bg-[#1A2D23] text-[11px] text-[#13342A] dark:text-[#B9DEC5]">
                    {a}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('routing')}
                className="w-full py-2 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Open Safe Routing <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : panelMode === 'team' && selectedTeam ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wider text-[#0B6A88] dark:text-[#7DD3FC]">
                    <LifeBuoy className="w-3.5 h-3.5" /> Rescue Squad
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF] mt-0.5">
                    {selectedTeam.name}
                  </h2>
                  <p className="text-xs text-[#59615C] dark:text-[#8EA094]">{selectedTeam.unit}</p>
                </div>
                <ProvenanceTag type="DEMO" labelOverride="OPERATIONAL" />
              </div>
              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Base Location</span>
                  <span className="font-medium">{selectedTeam.baseLocation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Status</span>
                  <span className="font-semibold text-[#0B6A88] dark:text-[#7DD3FC]">{selectedTeam.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#59615C]">Strength</span>
                  <span className="font-mono">{selectedTeam.personnel} staff · {selectedTeam.boats} boats</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('ndrf')}
                className="w-full py-2 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Open NDRF Operations <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : panelMode === 'river' && selectedRiver ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-[#0B6A88] dark:text-[#7DD3FC]">
                    <Waves className="w-3.5 h-3.5" /> River Corridor
                  </div>
                  <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#F1F3EF] mt-0.5">
                    {selectedRiver.name} River
                  </h2>
                  <p className="text-xs text-[#59615C] dark:text-[#8EA094]">{selectedRiver.basin}</p>
                </div>
                <ProvenanceTag type="HISTORICAL" />
              </div>

              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">Geometry</span>
                  <span className="font-medium text-right">{selectedRiver.source}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[#59615C]">CWC Gauge Level</span>
                  <ProvenanceTag type="UNAVAILABLE" />
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF] mb-1.5">
                  Corridor Districts
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRiver.nearbyDistricts.map((d) => (
                    <span key={d} className="px-2 py-0.5 rounded-sm bg-[#F6F6F2] dark:bg-[#1B2822] border border-[#E2E2DC] dark:border-[#293B32] text-[11px]">
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF] mb-1.5">
                  Linked Gauge Reference Sites ({selectedRiver.stations.length})
                </div>
                {selectedRiver.stations.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedRiver.stations.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          flyTo(st.lat, st.lng, 11.2);
                          inspectLocation({
                            lat: st.lat,
                            lng: st.lng,
                            hintName: st.name,
                            hintState: st.state,
                            hintDistrict: st.district,
                            fromStation: st,
                          });
                        }}
                        className="w-full text-left p-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] border border-[#E2E2DC] dark:border-[#24342C] text-xs cursor-pointer"
                      >
                        <div className="font-semibold text-[#13342A] dark:text-[#F1F3EF]">{st.name}</div>
                        <div className="text-[11px] text-[#59615C] dark:text-[#8EA094]">
                          {st.district}, {st.state} · {st.stationType}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#59615C]">No local reference gauge site linked yet.</p>
                )}
              </div>

              <p className="text-xs text-[#4C544F] dark:text-[#BCC8BF] leading-relaxed border-t border-[#E6E6E0] dark:border-[#24342C] pt-3">
                {selectedRiver.floodContext}
              </p>
            </div>
          ) : selectedLocation ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <ProvenanceTag
                      type={selectedBundle?.weather?.sourceState === 'cached' ? 'CACHED' : selectedLocation.geoProvenance}
                    />
                    <span className="text-[10px] text-[#59615C] dark:text-[#8EA094] truncate">
                      {selectedLocation.geoSource}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF] leading-snug">
                    {selectedLocation.locationName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCoords(selectedLocation.lat, selectedLocation.lng)}
                  title="Copy coordinates"
                  className="p-1.5 rounded-md border border-[#E2E2DC] dark:border-[#24342C] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] text-[#59615C] cursor-pointer shrink-0"
                >
                  {copiedCoords ? <Check className="w-3.5 h-3.5 text-[#175132]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Admin Hierarchy */}
              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">State / UT</span>
                  <span className="font-medium text-right">{selectedLocation.state}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">District</span>
                  <span className="font-medium text-right">{selectedLocation.district}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">Block / Village</span>
                  <span className="font-medium text-right truncate max-w-[175px]">
                    {selectedLocation.village !== 'Unavailable' ? selectedLocation.village : selectedLocation.block}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1 border-t border-[#E6E6E0] dark:border-[#24342C]">
                  <span className="text-[#59615C]">Coordinates</span>
                  <span className="font-mono text-[11px]">
                    {selectedLocation.lat.toFixed(4)}°N, {selectedLocation.lng.toFixed(4)}°E
                  </span>
                </div>
              </div>

              {/* Real Trained ML Ensemble + Sparkline */}
              {mlForecast && (
                <div className="p-3 rounded-md border border-[#E2E2DC] dark:border-[#24342C] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#13342A] dark:text-[#D5E6DA]">
                      HydroRF-v2.1 · {forecastWindow}h Risk
                    </span>
                    <ProvenanceTag
                      type={mlForecast.hasLiveWx ? (selectedBundle?.weather?.sourceState === 'cached' ? 'CACHED' : 'LIVE') : 'DEMO'}
                      labelOverride={mlForecast.hasLiveWx ? 'LIVE INPUT' : 'BASELINE'}
                    />
                  </div>
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                        {mlForecast.riskScorePct}%
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-medium text-white"
                        style={{ backgroundColor: mlForecast.tierHex }}
                      >
                        {mlForecast.tier.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#59615C] dark:text-[#8EA094]">
                      Conf {mlForecast.confidencePct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#ECECE6] dark:bg-[#24342C] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${mlForecast.riskScorePct}%`,
                        backgroundColor: mlForecast.tierHex,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-[#59615C] dark:text-[#8EA094]">
                    <span>RF {mlForecast.rfProbabilityPct}% · LR {mlForecast.logisticProbabilityPct}%</span>
                    <span>Peak +{mlForecast.peakHour}h</span>
                  </div>
                  {sparkline && (
                    <div className="pt-1 border-t border-[#EFEFE9] dark:border-[#1E2C25]">
                      <svg viewBox={`0 0 ${sparkline.W} ${sparkline.H}`} className="w-full h-14 overflow-visible" role="img" aria-label="Hourly flood risk curve">
                        {sparkline.bars.map((b, i) => (
                          <rect
                            key={i}
                            x={b.x}
                            y={sparkline.H - b.h}
                            width={b.w}
                            height={b.h}
                            fill="#0284C7"
                            opacity={0.28}
                          />
                        ))}
                        <path d={sparkline.linePath} fill="none" stroke={mlForecast.tierHex} strokeWidth={1.8} />
                      </svg>
                      <div className="flex justify-between font-mono text-[9.5px] text-[#737B76]">
                        <span>+1h</span>
                        <span>Rain bars &amp; SCS-CN risk curve</span>
                        <span>+{forecastWindow}h</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Multi-Source Telemetry (Open-Meteo + GloFAS + DEM + Seismic) */}
              <div className="p-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                    Live Multi-Source Telemetry
                  </span>
                  <ProvenanceTag
                    type={
                      selectedLocation.weatherStatus === 'loaded'
                        ? selectedBundle?.weather?.sourceState === 'cached'
                          ? 'CACHED'
                          : 'LIVE'
                        : 'UNAVAILABLE'
                    }
                  />
                </div>

                {selectedLocation.weatherStatus === 'loading' || bundleLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#59615C] py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Syncing Open-Meteo, GloFAS &amp; DEM…
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.weather?.rainfall24hMm ?? selectedLocation.weather?.rainfallLast24hMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">Rain 24h</div>
                      </div>
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.weather?.rainfall72hMm ?? selectedLocation.weather?.precipitation3dMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">Fcst 72h</div>
                      </div>
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.weather?.soilMoisturePct ?? '—'}%
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">Soil Sat.</div>
                      </div>
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.discharge ? `${selectedBundle.discharge.latestCumecs} m³` : 'Seasonal'}
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">GloFAS Flow</div>
                      </div>
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.weather?.elevationM !== null && selectedBundle?.weather?.elevationM !== undefined
                            ? `${selectedBundle.weather.elevationM} m`
                            : '—'}
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">DEM Elev.</div>
                      </div>
                      <div className="p-1.5 rounded-sm bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C]">
                        <div className="font-mono font-semibold text-[#13342A] dark:text-[#F1F3EF]">
                          {selectedBundle?.seismic?.nearestDistanceKm
                            ? `${selectedBundle.seismic.nearestDistanceKm} km`
                            : 'Clear'}
                        </div>
                        <div className="text-[9.5px] text-[#59615C]">USGS Quake</div>
                      </div>
                    </div>

                    {selectedLocation.weather && (
                      <div className="flex items-center justify-between text-[11px] text-[#4C544F] dark:text-[#BCC8BF]">
                        <span>
                          {selectedLocation.weather.temperatureC}°C · {selectedLocation.weather.weatherLabel}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="inline-flex items-center gap-0.5">
                            <Droplets className="w-3 h-3" />
                            {selectedLocation.weather.humidityPct}%
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Wind className="w-3 h-3" />
                            {selectedLocation.weather.windKmh} km/h
                          </span>
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Hydrological Proximity & Exposure */}
              <div className="text-xs space-y-1.5 pt-0.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">Historical Exposure</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-sm text-[10.5px] font-medium ${
                      FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].badgeBg
                    } ${FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].badgeText}`}
                  >
                    {FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">Nearest River</span>
                  <span className="font-medium text-[#0B6A88] dark:text-[#7DD3FC] text-right">
                    {selectedLocation.nearbyRiver
                      ? `${selectedLocation.nearbyRiver} (${selectedLocation.distanceToRiverKm} km)`
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#59615C]">Nearest Gauge Site</span>
                  <span className="font-medium text-right truncate max-w-[180px]">
                    {selectedLocation.nearestStation
                      ? `${selectedLocation.nearestStation.name} (${selectedLocation.distanceToStationKm} km)`
                      : 'Unavailable'}
                  </span>
                </div>
                {nearestShelterDistance && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#59615C]">Nearest Shelter</span>
                    <span className="font-medium text-right truncate max-w-[180px]">
                      {nearestShelterDistance.shelter.name} ({nearestShelterDistance.km.toFixed(0)} km)
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={routeLoading}
                  onClick={() => handleRouteToNearestShelter(selectedLocation.lat, selectedLocation.lng)}
                  className="py-2 px-2.5 rounded-md border border-[#13342A]/30 dark:border-[#8CCAA0]/35 text-xs font-medium text-[#13342A] dark:text-[#8CCAA0] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {routeLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                  Safe Route
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('prediction')}
                  className="py-2 px-2.5 rounded-md bg-[#13342A] hover:bg-[#0D251E] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  AI Studio <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-8 space-y-4 text-center">
              <div className="w-11 h-11 rounded-md bg-[#F6F6F2] dark:bg-[#1B2822] border border-[#E2E2DC] dark:border-[#24342C] mx-auto flex items-center justify-center text-[#13342A] dark:text-[#8CCAA0]">
                <Mountain className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-medium text-[#13342A] dark:text-[#F1F3EF]">
                  Select Any Point in India
                </h3>
                <p className="text-xs text-[#59615C] dark:text-[#9AA99E] max-w-xs mx-auto leading-relaxed">
                  Click any state, district, river, gauge site, SOS marker, or satellite hazard pin to inspect live Open-Meteo rainfall, GloFAS discharge, elevation, seismic tremors, and a 72h HydroRF-v2.1 risk curve.
                </p>
              </div>
              <div className="pt-1 flex flex-wrap justify-center gap-1.5">
                <ProvenanceTag type="LIVE" />
                <ProvenanceTag type="CACHED" />
                <ProvenanceTag type="HISTORICAL" />
                <ProvenanceTag type="UNAVAILABLE" />
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* 4. Regional Documentary Context Strip (real authentic photography) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.brahmaputraAerial}
              alt="Aerial view of braided Himalayan river floodplain during monsoon"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">
              Orbital &amp; Basin Hydrology
            </div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Braided River Corridors
            </h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              43 Natural Earth river vectors paired with Copernicus GloFAS satellite discharge detect rapid surge ratios across Assam, Bihar, and Odisha deltas.
            </p>
          </div>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.weatherRadarIndia}
              alt="Doppler weather radar dome overlooking misty Indian river valley"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">
              Precipitation Radar Fusion
            </div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">
              Multi-Frame Radar Scrubbing
            </h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Layer 06 overlays live RainViewer precipitation cells with selectable timestamp frames alongside Open-Meteo 72-hour hourly rainfall forecasts.
            </p>
          </div>
        </article>

        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img
              src={PHOTO_ASSETS.fieldGauge}
              alt="Field hydrological river gauge station along an Indian monsoon river"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7D5312] dark:text-[#DFC07A]">
              Transparent Telemetry
            </div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">
              27 Verified Gauge Sites
            </h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Official gauge sites are mapped accurately by coordinates without fabricated readings — webhook ready at <code className="font-mono text-[11px]">/api/v1/webhooks/cwc-stage</code>.
            </p>
          </div>
        </article>
      </section>

      {/* 5. Lower Tabbed Explorer */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-5 pt-2.5 border-b border-[#E2E2DC] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'states', label: `States & UTs (${statesIndex.length || 36})` },
                { id: 'districts', label: `All Districts (${allDistrictsIndex.length || 726})` },
                { id: 'basins', label: 'River Basins (12)' },
                { id: 'stations', label: `Gauge Sites (${VERIFIED_MONITORING_STATIONS.length})` },
                { id: 'sources', label: `Data Sources (${AUTHORITATIVE_DATA_SOURCES.length})` },
              ] as { id: LowerTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLowerTab(t.id)}
                className={`px-3.5 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  lowerTab === t.id
                    ? 'border-[#13342A] text-[#13342A] dark:border-[#8CCAA0] dark:text-[#F1F3EF]'
                    : 'border-transparent text-[#59615C] dark:text-[#8EA094] hover:text-[#13342A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {lowerTab === 'basins' && highlightedBasin && (
            <button
              type="button"
              onClick={() => setHighlightedBasin(null)}
              className="mb-2 text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#F6F6F2] dark:bg-[#1B2822] text-[#13342A] dark:text-[#F1F3EF] cursor-pointer"
            >
              Clear Highlight
            </button>
          )}
        </div>

        {/* Tab 0: States & UTs */}
        {lowerTab === 'states' && (
          <div className="p-5 space-y-3">
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
              Select any of India&apos;s <strong className="text-[#13342A] dark:text-[#F1F3EF]">28 States &amp; 8 Union Territories</strong> to zoom to its real boundary and load live telemetry.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {statesIndex.map((st) => {
                const riskKey =
                  (st.riskCategory as FloodRiskCategory) in FLOOD_RISK_PALETTE
                    ? (st.riskCategory as FloodRiskCategory)
                    : 'Insufficient';
                const active = selectedLocation?.state?.toLowerCase() === st.name.toLowerCase();
                return (
                  <button
                    key={st.name}
                    type="button"
                    onClick={() => {
                      handleSelectState(st);
                      setLowerTab('districts');
                    }}
                    className={`text-left px-3 py-2.5 rounded-md border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13342A] text-white border-[#13342A]'
                        : 'bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] border-[#E2E2DC] dark:border-[#24342C]'
                    }`}
                  >
                    <div className="font-semibold truncate">{st.name}</div>
                    <div className="flex items-center justify-between gap-1 mt-1 text-[10px] opacity-85">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: FLOOD_RISK_PALETTE[riskKey].fill }}
                        />
                        {st.riskCategory}
                      </span>
                      <span className="font-mono">{st.districtCount}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 1: Basins */}
        {lowerTab === 'basins' && (
          <div className="p-5 space-y-3">
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
              12 configurable monitoring regions spanning major flood-prone Indian corridors. Click any card to highlight its catchment box on the map.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {CONFIGURABLE_MONITORING_BASINS.map((b) => {
                const isSelected = highlightedBasin?.id === b.id;
                const p = FLOOD_RISK_PALETTE[b.historicalExposure];
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBasin(b)}
                    className={`text-left p-3.5 rounded-md border transition-colors space-y-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#13342A] text-white border-[#13342A]'
                        : 'bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] border-[#E2E2DC] dark:border-[#24342C]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold">{b.name}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: p.fill }}
                      />
                    </div>
                    <div className={`text-[11px] line-clamp-1 ${isSelected ? 'text-white/85' : 'text-[#59615C] dark:text-[#8EA094]'}`}>
                      {b.states}
                    </div>
                    <div className={`text-[10.5px] ${isSelected ? 'text-white/75' : 'text-[#6B746D]'}`}>
                      {b.stationsNote}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: All 726 Districts + CSV Export */}
        {lowerTab === 'districts' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <p className="text-xs text-[#59615C] dark:text-[#9AA99E]">
                Showing <strong className="text-[#13342A] dark:text-[#F1F3EF]">{filteredIndiaDistricts.length}</strong> of{' '}
                <strong className="text-[#13342A] dark:text-[#F1F3EF]">{allDistrictsIndex.length || 726}</strong> districts. Bihar ({biharDistricts.length || 38}) carries detailed sub-basin notes.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedStateScope}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedStateScope(val);
                    if (val !== 'All') {
                      const found = statesIndex.find((s) => s.name === val);
                      if (found) handleSelectState(found);
                    }
                  }}
                  aria-label="Filter by State or UT"
                  className="px-2.5 py-1.5 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32] max-w-[190px]"
                >
                  <option value="All">All India ({allDistrictsIndex.length || 726})</option>
                  {statesIndex.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.districtCount})
                    </option>
                  ))}
                </select>
                <select
                  value={districtRiskFilter}
                  onChange={(e) => setDistrictRiskFilter(e.target.value as 'All' | FloodRiskCategory)}
                  aria-label="Filter by risk"
                  className="px-2.5 py-1.5 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32]"
                >
                  <option value="All">All Exposure</option>
                  <option value="High">High</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Low">Low</option>
                </select>
                <select
                  value={districtBasinFilter}
                  onChange={(e) => setDistrictBasinFilter(e.target.value)}
                  aria-label="Filter by basin"
                  className="px-2.5 py-1.5 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32]"
                >
                  <option value="All">All Basins</option>
                  <option value="Ganga">Ganga</option>
                  <option value="Brahmaputra">Brahmaputra</option>
                  <option value="Kosi">Kosi</option>
                  <option value="Gandak">Gandak</option>
                  <option value="Yamuna">Yamuna</option>
                  <option value="Ghaghara">Ghaghara</option>
                  <option value="Son">Son</option>
                  <option value="Mahananda">Mahananda</option>
                  <option value="Godavari">Godavari</option>
                  <option value="Krishna">Krishna</option>
                  <option value="Narmada">Narmada</option>
                  <option value="Damodar">Damodar</option>
                </select>
                <input
                  type="text"
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  placeholder="Filter district…"
                  className="px-3 py-1.5 text-xs rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#D8D8D0] dark:border-[#293B32] w-40"
                />
                <button
                  type="button"
                  onClick={handleExportDistrictsCSV}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-white dark:bg-[#141E19] hover:bg-[#F6F6F2] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" /> CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredIndiaDistricts.slice(0, 240).map((d) => {
                const riskKey =
                  (d.riskCategory as FloodRiskCategory) in FLOOD_RISK_PALETTE
                    ? (d.riskCategory as FloodRiskCategory)
                    : 'Insufficient';
                const active =
                  selectedLocation?.district?.toLowerCase() === d.name.toLowerCase() &&
                  selectedLocation?.state?.toLowerCase() === d.state.toLowerCase();
                return (
                  <button
                    key={`${d.state}-${d.dtCode || d.name}`}
                    type="button"
                    onClick={() => handleSelectIndiaDistrict(d)}
                    className={`text-left px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13342A] text-white border-[#13342A]'
                        : 'bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#ECECE6] dark:hover:bg-[#1B2822] border-[#E2E2DC] dark:border-[#24342C]'
                    }`}
                  >
                    <div className="font-semibold truncate">{d.name}</div>
                    <div className={`text-[9.5px] truncate ${active ? 'text-white/80' : 'text-[#6B746D]'}`}>
                      {d.state}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] opacity-85">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: FLOOD_RISK_PALETTE[riskKey].fill }}
                      />
                      <span>{d.riskCategory}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {filteredIndiaDistricts.length > 240 && (
              <p className="text-[11px] text-[#59615C] text-center">
                Showing first 240 of {filteredIndiaDistricts.length} matching districts — select a State/UT to narrow down.
              </p>
            )}
          </div>
        )}

        {/* Tab 3: Gauge Sites */}
        {lowerTab === 'stations' && (
          <div className="p-5 space-y-3">
            <div className="px-3.5 py-2.5 rounded-md bg-[#F2F2EE] dark:bg-[#1E2421] border border-[#D9DBD6] dark:border-[#323B36] text-xs text-[#3E4541] dark:text-[#C5CBC7] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                Real station coordinates are verified across major rivers without fabricated water heights. Click any row to load satellite GloFAS discharge and local Open-Meteo rainfall.
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E2DC] dark:border-[#24342C] text-[#59615C] dark:text-[#8EA094]">
                    <th className="py-2 pr-4 font-medium">Station Name</th>
                    <th className="py-2 pr-4 font-medium">River / Basin</th>
                    <th className="py-2 pr-4 font-medium">District, State</th>
                    <th className="py-2 pr-4 font-medium">Type</th>
                    <th className="py-2 pr-2 font-medium">CWC Feed</th>
                  </tr>
                </thead>
                <tbody>
                  {VERIFIED_MONITORING_STATIONS.map((st) => (
                    <tr
                      key={st.id}
                      onClick={() => {
                        setShowStations(true);
                        flyTo(st.lat, st.lng, 11.2);
                        inspectLocation({
                          lat: st.lat,
                          lng: st.lng,
                          hintName: st.name,
                          hintState: st.state,
                          hintDistrict: st.district,
                          fromStation: st,
                        });
                      }}
                      className="border-b border-[#EFEFE9] dark:border-[#1E2C25] hover:bg-[#F6F6F2] dark:hover:bg-[#1B2822] cursor-pointer"
                    >
                      <td className="py-2.5 pr-4 font-semibold text-[#13342A] dark:text-[#F1F3EF]">{st.name}</td>
                      <td className="py-2.5 pr-4">{st.river} · {st.basin}</td>
                      <td className="py-2.5 pr-4">{st.district}, {st.state}</td>
                      <td className="py-2.5 pr-4 text-[#59615C] dark:text-[#8EA094]">{st.stationType}</td>
                      <td className="py-2.5 pr-2"><ProvenanceTag type="UNAVAILABLE" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Data Sources */}
        {lowerTab === 'sources' && (
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {AUTHORITATIVE_DATA_SOURCES.map((src) => (
                <div
                  key={src.name}
                  className="p-3.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24342C] space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-[#13342A] dark:text-[#F1F3EF]">{src.name}</div>
                    <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded-sm bg-[#EEF4F0] dark:bg-[#1A2D23] text-[#13342A] dark:text-[#8CCAA0] whitespace-nowrap">
                      {src.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#242C28] dark:text-[#D5DFD8]">{src.role}</div>
                  <div className="text-[10.5px] text-[#59615C] dark:text-[#8EA094]">{src.notes}</div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#59615C] dark:text-[#8EA094] flex items-start gap-1.5 pt-1">
              <Database className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Geographic vector layers, external API caching (SQLite TTL), and ML scoring remain decoupled so CWC gauge feeds and Bhuvan WMS layers attach cleanly without touching the GIS renderer.
              </span>
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
