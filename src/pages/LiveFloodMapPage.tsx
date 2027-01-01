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
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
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
  findNearestRiver,
  findNearestStation,
  reverseGeocodeIndia,
  searchIndiaLocations,
  type ConfigurableBasinRegion,
  type DataProvenance,
  type ForecastWindowHours,
  type GISLayerMode,
  type MonitoringStation,
  type NominatimResult,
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
import { runPrototypePrediction } from '../data/predictionEngine';
import { INITIAL_SHELTERS } from '../data/neernetraData';
import type { RescueTeam, SafeShelter, SOSRequest } from '../types';

const LAYER_OPTIONS: { id: GISLayerMode; num: string; label: string }[] = [
  { id: 'standard', num: '01', label: 'Standard Map' },
  { id: 'satellite', num: '02', label: 'Satellite View' },
  { id: 'terrain', num: '03', label: 'Terrain View' },
  { id: 'flood-risk', num: '04', label: 'Flood Risk Zones' },
  { id: 'rivers', num: '05', label: 'River Network' },
  { id: 'rainfall', num: '06', label: 'Rainfall Monitoring' },
  { id: 'water-level', num: '07', label: 'Water Level Monitoring' },
  { id: 'ai-prediction', num: '08', label: 'AI Flood Prediction' },
  { id: 'emergency', num: '09', label: 'Emergency Locations' },
  { id: 'rescue', num: '10', label: 'Rescue Monitoring' },
];

const FORECAST_WINDOWS: ForecastWindowHours[] = [1, 6, 12, 24, 48, 72];

const EXAMPLE_SEARCHES = [
  'Assam',
  'Uttar Pradesh',
  'Patna, Bihar',
  'Guwahati, Assam',
  'Cuttack, Odisha',
  'Kosi River',
  'Brahmaputra',
  'Wayanad, Kerala',
];

const PROVENANCE_STYLES: Record<DataProvenance, { label: string; cls: string }> = {
  LIVE: {
    label: 'LIVE DATA',
    cls: 'bg-[#DCFCE7] text-[#166534] dark:bg-[#173624] dark:text-[#86EFAC] border-[#BBF7D0] dark:border-[#245238]',
  },
  HISTORICAL: {
    label: 'HISTORICAL DATA',
    cls: 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#3B2E12] dark:text-[#FCD34D] border-[#FDE68A] dark:border-[#5C491D]',
  },
  DEMO: {
    label: 'DEMO / PROTOTYPE',
    cls: 'bg-[#E8F0E7] text-[#183D32] dark:bg-[#1F352A] dark:text-[#A8D1B5] border-[#D4E2D3] dark:border-[#2E483A]',
  },
  UNAVAILABLE: {
    label: 'UNAVAILABLE',
    cls: 'bg-[#F3F4F6] text-[#374151] dark:bg-[#272D2A] dark:text-[#D1D5DB] border-[#D1D5DB] dark:border-[#3D4742]',
  },
};

const ProvenanceTag: React.FC<{ type: DataProvenance; labelOverride?: string }> = ({
  type,
  labelOverride,
}) => {
  const s = PROVENANCE_STYLES[type];
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide rounded border whitespace-nowrap ${s.cls}`}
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

type LocalSearchMatch =
  | { kind: 'state'; key: string; label: string; sub: string; state: StateIndexEntry }
  | { kind: 'district'; key: string; label: string; sub: string; district: DistrictIndexEntry }
  | { kind: 'basin'; key: string; label: string; sub: string; basin: ConfigurableBasinRegion }
  | { kind: 'river'; key: string; label: string; sub: string; riverName: string; basinName: string; source: string }
  | { kind: 'station'; key: string; label: string; sub: string; station: MonitoringStation };

type PanelMode = 'location' | 'river' | 'sos' | 'shelter' | 'team';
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
  } = usePlatform();

  const canViewSensitiveSOS = role === 'Responder' || role === 'Authority' || role === 'Admin';
  const activeFloodAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'Active'),
    [alerts]
  );

  const [layerMode, setLayerMode] = useState<GISLayerMode>('satellite');
  const [forecastWindow, setForecastWindow] = useState<ForecastWindowHours>(24);
  const [showRivers, setShowRivers] = useState(true);
  const [showRiskOverlay, setShowRiskOverlay] = useState(true);
  const [showBiharDistricts, setShowBiharDistricts] = useState(true);
  const [showAllDistricts, setShowAllDistricts] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [showEmergency, setShowEmergency] = useState(true);
  const [showRescue, setShowRescue] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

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
  const [selectedRiver, setSelectedRiver] = useState<SelectedRiverInfo | null>(null);
  const [selectedSOS, setSelectedSOS] = useState<SOSRequest | null>(null);
  const [selectedShelter, setSelectedShelter] = useState<SafeShelter | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<RescueTeam | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>('location');

  const [currentZoom, setCurrentZoom] = useState(4.3);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 22.8, lng: 82.5 });
  const [radarStatus, setRadarStatus] = useState<string | null>(null);
  const [lastDataUpdate, setLastDataUpdate] = useState<string>(() => formatISTTime());
  const [lowerTab, setLowerTab] = useState<LowerTab>('states');

  const nonceRef = useRef(1);
  const searchAbortRef = useRef<AbortController | null>(null);

  const flyTo = useCallback(
    (lat: number, lng: number, zoom: number, bbox?: [number, number, number, number]) => {
      nonceRef.current += 1;
      setFlyTarget({ lat, lng, zoom, bbox, nonce: nonceRef.current });
    },
    []
  );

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
          sub: `State / UT · ${st.districtCount} Districts · ${st.riskCategory} Risk (Ref)`,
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
          sub: `District · ${d.riskCategory} Flood Risk (Ref)`,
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
          sub: `Configurable Basin · ${b.states}`,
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
          sub: `${st.river} River · ${st.district}, ${st.state} (Gauge pending)`,
          station: st,
        });
      }
    }

    return items.slice(0, 10);
  }, [searchQuery, rivers, statesIndex, allDistrictsIndex]);

  // Debounced live OpenStreetMap Nominatim search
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
        const res = await searchIndiaLocations(q, ctrl.signal);
        setSearchResults(res);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setSearchError(
          'Live geocoding temporarily unavailable. Local basin/river matches and coordinates (e.g., 25.5941, 85.1376) remain available.'
        );
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Core location resolver
  const inspectLocation = useCallback(
    async (payload: MapClickPayload, prebuiltNominatim?: NominatimResult | null) => {
      setPanelMode('location');
      setSelectedRiver(null);
      setSelectedSOS(null);
      setSelectedShelter(null);
      setSelectedTeam(null);

      const { lat, lng, hintName, hintState, hintDistrict, fromGeoJsonBoundary, fromStation } =
        payload;
      const nearestRiver = rivers.length > 0 ? findNearestRiver(lat, lng, rivers) : null;
      const { station: nearestStation, distanceKm: distStation } = findNearestStation(lat, lng);

      const initialState = hintState || prebuiltNominatim?.address?.state || 'Resolving…';
      const initialDistrict =
        hintDistrict || prebuiltNominatim?.address?.state_district || 'Resolving…';
      const initFields = extractAddressFields(prebuiltNominatim || null, hintName);
      const initRisk = getHistoricalRisk(
        hintState || prebuiltNominatim?.address?.state || '',
        hintDistrict || prebuiltNominatim?.address?.state_district
      );

      const nowStr = formatISTTime();
      setSelectedPoint({ lat, lng, label: hintName || initFields.name });
      setLastDataUpdate(nowStr);

      setSelectedLocation({
        locationName: hintName || initFields.name,
        state: initialState,
        district: initialDistrict,
        block: initFields.block,
        village: initFields.village,
        postcode: initFields.postcode,
        lat,
        lng,
        geoSource: fromStation
          ? 'GeoJSON Administrative Boundary'
          : prebuiltNominatim
          ? 'OpenStreetMap Nominatim'
          : fromGeoJsonBoundary
          ? 'GeoJSON Administrative Boundary'
          : 'OpenStreetMap Nominatim',
        geoProvenance: 'LIVE',
        boundaryNote:
          'Verified point/administrative boundary used. Village polygon boundaries are unavailable nationally; OSM point locations are shown without inventing polygons.',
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
          'Live water-level data unavailable. Monitoring station integration pending.',
        lastUpdated: nowStr,
      });

      const [rev, wx] = await Promise.allSettled([
        prebuiltNominatim ? Promise.resolve(prebuiltNominatim) : reverseGeocodeIndia(lat, lng),
        fetchLiveWeather(lat, lng),
      ]);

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

      setSelectedLocation((prev) => {
        if (!prev || Math.abs(prev.lat - lat) > 0.0001 || Math.abs(prev.lng - lng) > 0.0001) {
          return prev;
        }
        return {
          ...prev,
          locationName: hintName || addr.name,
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
    [rivers]
  );

  // Preserve navigation from Smart Alerts & AI Flood Prediction ("View Location" / "Explore Basin on Live Flood Map")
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
    }, 350);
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
        'Major Indian river path sourced from Natural Earth 1:10m Physical Vectors. Connect CWC feed for real-time discharge & gauge levels.',
      waterLevelStatus: 'UNAVAILABLE',
    });
    setPanelMode('river');
  }, []);

  const handleSelectSOS = useCallback((sos: SOSRequest) => {
    setSelectedSOS(sos);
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

    // Check instant local basin/river match first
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
      const res = await searchIndiaLocations(query);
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

  // Compute transparent prototype AI prediction for currently selected location & forecast window
  const aiPrototypeForecast = useMemo(() => {
    const referenceBasin =
      (highlightedBasin?.platformBasinId
        ? basins.find((b) => b.id === highlightedBasin.platformBasinId)
        : undefined) ||
      basins.find((b) =>
        selectedLocation?.nearbyRiverBasin
          ? b.name.toLowerCase().includes(selectedLocation.nearbyRiverBasin.split(/[–\s]/)[0].toLowerCase())
          : false
      ) ||
      basins[0];

    if (!referenceBasin) return null;

    // Derive rainfall input from live Open-Meteo data when loaded; otherwise use neutral prototype baseline
    const liveRain =
      selectedLocation?.weatherStatus === 'loaded' && selectedLocation.weather
        ? Math.max(
            selectedLocation.weather.precipitationNext24hMm ?? 0,
            selectedLocation.weather.rainfallLast24hMm ?? 0
          )
        : referenceBasin.rainfallMm24h * 0.4;

    const riskBias =
      selectedLocation?.historicalRiskCategory === 'High'
        ? 0.88
        : selectedLocation?.historicalRiskCategory === 'Elevated'
        ? 0.72
        : selectedLocation?.historicalRiskCategory === 'Moderate'
        ? 0.56
        : 0.36;

    const out = runPrototypePrediction(referenceBasin, {
      rainfallMm24h: liveRain,
      riverLevelRatio: riskBias,
      soilMoisturePct: selectedLocation?.weather?.humidityPct ?? 68,
      slopeDeg: referenceBasin.slopeDeg,
      sensorAnomalyScore: liveRain > 40 ? 64 : liveRain > 15 ? 42 : 20,
      forecastWindowHours: forecastWindow,
    });

    const firstPt = out.timeline[0]?.ensembleRiskPct ?? out.ensembleRiskPct;
    const peakPt = Math.max(...out.timeline.map((t) => t.ensembleRiskPct));
    const lastPt = out.timeline[out.timeline.length - 1]?.ensembleRiskPct ?? out.ensembleRiskPct;
    const trend =
      peakPt - firstPt > 6 && lastPt >= firstPt
        ? 'Rising'
        : firstPt - lastPt > 5
        ? 'Easing'
        : 'Steady';

    return {
      ...out,
      trend,
      usingLiveRain: selectedLocation?.weatherStatus === 'loaded' && selectedLocation.weather != null,
      referenceBasinName: referenceBasin.name,
    };
  }, [basins, highlightedBasin, selectedLocation, forecastWindow]);

  // Download Map Report (JSON snapshot — zero window.alert / window.open)
  const handleDownloadMapReport = () => {
    const report = {
      platform: 'NEERNETRA — AI-Powered Flash Flood Prediction & Disaster Management Platform',
      generatedAtIST: formatISTTime(),
      activeLayer: layerMode,
      mapCenter,
      zoomLevel: Number(currentZoom.toFixed(2)),
      forecastWindowHours: forecastWindow,
      selectedLocation: selectedLocation || 'No location selected',
      highlightedBasin: highlightedBasin?.name || null,
      aiPredictionPrototype: aiPrototypeForecast
        ? {
            disclaimer:
              'DEMO / PROTOTYPE output from client-side Random Forest + LSTM proxy ensemble. Not an official flood warning.',
            ensembleRiskPct: aiPrototypeForecast.ensembleRiskPct,
            randomForestPct: aiPrototypeForecast.randomForestPct,
            lstmPct: aiPrototypeForecast.lstmPct,
            riskLevel: aiPrototypeForecast.riskLevel,
            trend: aiPrototypeForecast.trend,
            confidencePct: aiPrototypeForecast.confidencePct,
          }
        : null,
      waterLevelStationsStatus:
        'Live water-level data unavailable. Monitoring station integration pending.',
      stationsCount: VERIFIED_MONITORING_STATIONS.length,
      configurableBasinsCount: CONFIGURABLE_MONITORING_BASINS.length,
      dataSources: AUTHORITATIVE_DATA_SOURCES.map((d) => ({ name: d.name, status: d.status })),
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

  // Filtered All-India 726 Districts Explorer (defaults to Bihar/All depending on State/UT dropdown)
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

  const weatherStatusLabel =
    selectedLocation?.weatherStatus === 'loaded'
      ? 'LIVE'
      : selectedLocation?.weatherStatus === 'error'
      ? 'RETRY'
      : 'STANDBY';

  return (
    <div className="space-y-5">
      {/* 1. Module 02 Page Header */}
      <header className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="inline-flex items-center gap-1 hover:text-[#183D32] dark:hover:text-[#EEF2EE] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <span className="font-medium text-[#183D32] dark:text-[#EEF2EE]">Live Flood Map</span>
            </nav>

            <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#397B58] dark:text-[#86EFAC]">
              MODULE 02 · REAL-TIME GIS &amp; FLOOD INTELLIGENCE
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight leading-tight">
              India Flood Monitoring &amp; Prediction Map
            </h1>

            <p className="text-sm text-[#4A534C] dark:text-[#B9C7BB] leading-relaxed">
              Explore India&apos;s river basins, monitor rainfall, identify flood-prone regions and understand potential flood risks through geographical intelligence and AI-powered predictions.
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-3.5 py-2 rounded-lg bg-[#C62828] hover:bg-[#A61E1E] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Emergency SOS
            </button>
            <button
              type="button"
              onClick={() => triggerSiren('TEST MODE — Flood Map Verification Siren')}
              className="px-3.5 py-2 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] hover:bg-[#E6E2D6] dark:hover:bg-[#284235] border border-[#DCDAD0] dark:border-[#2E483A] text-[#183D32] dark:text-[#EEF2EE] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Siren
            </button>
            <button
              type="button"
              onClick={handleDownloadMapReport}
              className="px-3.5 py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Map Report
            </button>
          </div>
        </div>

        {/* Honest System Status Strip */}
        <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <span className="text-[#525B54] dark:text-[#A8B9A0] font-medium">ALL INDIA GIS</span>
            <span className="inline-flex items-center gap-1 font-bold text-[10.5px] text-[#166534] dark:text-[#86EFAC]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" /> {statesIndex.length || 36}S / {allDistrictsIndex.length || 726}D
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <span className="text-[#525B54] dark:text-[#A8B9A0] font-medium">WEATHER DATA</span>
            <span className="inline-flex items-center gap-1 font-bold text-[10.5px] text-[#166534] dark:text-[#86EFAC]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" /> {weatherStatusLabel}
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <span className="text-[#525B54] dark:text-[#A8B9A0] font-medium">FLOOD ALERTS</span>
            <span className="inline-flex items-center gap-1 font-bold text-[10.5px] text-[#991B1B] dark:text-[#FCA5A5]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" /> {activeFloodAlerts.length} ACTIVE · {sosRequests.length} SOS
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
            <span className="text-[#525B54] dark:text-[#A8B9A0] font-medium">AI FORECAST</span>
            <span className="inline-flex items-center gap-1 font-bold text-[10.5px] text-[#92400E] dark:text-[#FCD34D]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9A52B]" /> PROTOTYPE DEMO
            </span>
          </div>
        </div>
      </header>

      {/* 2. Unified Search + 10-Layer Intelligence Toolbar */}
      <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] focus-within:border-[#183D32] dark:focus-within:border-[#A8B9A0]">
              <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search state, district, village or river..."
                className="w-full bg-transparent text-sm text-[#242824] dark:text-[#EEF2EE] placeholder:text-[#6B746D] focus:outline-none min-w-0"
              />
              {searchLoading && <Loader2 className="w-4 h-4 animate-spin text-[#183D32] shrink-0" />}
              {searchQuery && !searchLoading && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  aria-label="Clear search"
                  className="text-[#6B746D] hover:text-[#183D32] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {searchOpen && (localMatches.length > 0 || searchResults.length > 0 || searchError) && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#16221C] border border-[#DCDAD0] dark:border-[#24362D] rounded-xl shadow-xl z-50 max-h-[340px] overflow-y-auto">
                {localMatches.length > 0 && (
                  <div className="border-b border-[#E7E8E1] dark:border-[#24362D]">
                    <div className="px-4 py-1.5 bg-[#F7F6F1] dark:bg-[#121D18] text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                      States, Districts, Basins, Rivers &amp; Stations (Local GIS)
                    </div>
                    {localMatches.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onMouseDown={() => handleSelectLocalMatch(m)}
                        className="w-full text-left px-4 py-2 border-b last:border-b-0 border-[#EFECE2] dark:border-[#24362D] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] flex items-start gap-2.5 cursor-pointer"
                      >
                        {m.kind === 'river' ? (
                          <Waves className="w-4 h-4 text-[#0E7490] shrink-0 mt-0.5" />
                        ) : m.kind === 'station' ? (
                          <Radio className="w-4 h-4 text-[#4B5563] shrink-0 mt-0.5" />
                        ) : m.kind === 'state' || m.kind === 'district' ? (
                          <MapPin className="w-4 h-4 text-[#397B58] shrink-0 mt-0.5" />
                        ) : (
                          <Compass className="w-4 h-4 text-[#183D32] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
                            {m.label}
                          </div>
                          <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] truncate">{m.sub}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchError && (
                  <div className="px-4 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">{searchError}</div>
                )}

                {searchResults.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-[#F7F6F1] dark:bg-[#121D18] text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0] flex justify-between">
                      <span>OpenStreetMap Places (India)</span>
                      <ProvenanceTag type="LIVE" />
                    </div>
                    {searchResults.map((res) => (
                      <button
                        key={res.place_id}
                        type="button"
                        onMouseDown={() => handleSelectSearchResult(res)}
                        className="w-full text-left px-4 py-2.5 border-b last:border-b-0 border-[#EFECE2] dark:border-[#24362D] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] flex items-start gap-2.5 cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
                            {res.name || res.display_name.split(',')[0]}
                            {res.addresstype && (
                              <span className="ml-2 text-[10px] font-normal text-[#525B54] dark:text-[#A8B9A0] capitalize">
                                ({res.addresstype.replace(/_/g, ' ')})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] line-clamp-1">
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
                  flyTo(22.8, 82.5, 4.3);
                  return;
                }
                const found = statesIndex.find((s) => s.name === val);
                if (found) handleSelectState(found);
              }}
              className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] bg-[#FAFAF7] dark:bg-[#101915] text-[#183D32] dark:text-[#EEF2EE] cursor-pointer max-w-[190px]"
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
              onClick={() => {
                setHighlightedBasin(null);
                setSelectedStateScope('All');
                flyTo(22.8, 82.5, 4.3);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white cursor-pointer"
            >
              All India (36 / 726)
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBiharDistricts(true);
                setSelectedStateScope('Bihar');
                flyTo(25.8, 85.8, 7.2, [83.32, 24.28, 88.29, 27.52]);
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] bg-[#FAFAF7] dark:bg-[#101915] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] cursor-pointer"
            >
              Bihar (38)
            </button>
          </div>
        </div>

        {/* Example Search Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[#525B54] dark:text-[#A8B9A0] mr-1">Quick search:</span>
          {EXAMPLE_SEARCHES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => handleQuickSearch(ex)}
              className="px-2.5 py-0.5 rounded-full bg-[#F0EDE5] dark:bg-[#1F3128] hover:bg-[#E8F0E7] dark:hover:bg-[#284235] text-[#183D32] dark:text-[#DCE5DD] transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* 10 Selectable Map Layers */}
        <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            <Layers className="w-3.5 h-3.5" />
            <span>Operational Map Layers (10)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LAYER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLayerMode(opt.id);
                  if (opt.id === 'emergency') setShowEmergency(true);
                  if (opt.id === 'rescue') setShowRescue(true);
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  layerMode === opt.id
                    ? 'bg-[#183D32] text-white'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#C5D1C7] hover:bg-[#EFECE2] dark:hover:bg-[#1F3128]'
                }`}
              >
                <span className="opacity-65 mr-1 font-mono text-[10.5px]">{opt.num}.</span>
                {opt.label}
              </button>
            ))}
          </div>

          {/* Vector Overlay Toggles + AI Forecast Window */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#242824] dark:text-[#DCE5DD]">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRivers} onChange={(e) => setShowRivers(e.target.checked)} className="accent-[#183D32]" />
                Rivers ({rivers.length || 43})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showAllDistricts} onChange={(e) => setShowAllDistricts(e.target.checked)} className="accent-[#183D32]" />
                All Districts ({allDistrictsIndex.length || 726})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showBiharDistricts} onChange={(e) => setShowBiharDistricts(e.target.checked)} className="accent-[#183D32]" />
                Bihar Detail (38)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRiskOverlay} onChange={(e) => setShowRiskOverlay(e.target.checked)} className="accent-[#183D32]" />
                Flood Risk Overlay
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showStations} onChange={(e) => setShowStations(e.target.checked)} className="accent-[#183D32]" />
                Gauge Sites ({VERIFIED_MONITORING_STATIONS.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showEmergency} onChange={(e) => setShowEmergency(e.target.checked)} className="accent-[#C62828]" />
                SOS &amp; Shelters ({sosRequests.length + INITIAL_SHELTERS.length})
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={showRescue} onChange={(e) => setShowRescue(e.target.checked)} className="accent-[#0E7490]" />
                Rescue ({rescueTeams.length})
              </label>
            </div>

            {/* AI Forecast Horizon Switcher */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D] mr-1">
                <Activity className="w-3.5 h-3.5" />
                AI Window (DEMO):
              </span>
              {FORECAST_WINDOWS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setForecastWindow(h)}
                  className={`px-2 py-1 text-[11px] font-mono font-semibold rounded cursor-pointer transition-colors ${
                    forecastWindow === h
                      ? 'bg-[#183D32] text-white'
                      : 'bg-[#F0EDE5] dark:bg-[#1F3128] text-[#242824] dark:text-[#DCE5DD] hover:bg-[#E2DFD5]'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Layer context banner */}
        {radarStatus && (
          <div className="text-[11px] px-3 py-1.5 rounded-lg bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#A8D1B5] flex items-center gap-2">
            <CloudRain className="w-3.5 h-3.5 shrink-0" />
            <span>{radarStatus}</span>
          </div>
        )}
        {layerMode === 'ai-prediction' && (
          <div className="text-[11px] px-3 py-1.5 rounded-lg bg-[#FEF3C7] dark:bg-[#3B2E12] border border-[#FDE68A] dark:border-[#5C491D] text-[#92400E] dark:text-[#FCD34D] flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              AI Flood Prediction view overlays historical exposure contours with prototype Random Forest + LSTM probability estimates for the selected {forecastWindow}h horizon. Labeled DEMO / PROTOTYPE — not an official government warning.
            </span>
          </div>
        )}
        {layerMode === 'water-level' && (
          <div className="text-[11px] px-3 py-1.5 rounded-lg bg-[#F3F4F6] dark:bg-[#272D2A] border border-[#D1D5DB] dark:border-[#3D4742] text-[#374151] dark:text-[#D1D5DB] flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Live water-level data unavailable. Monitoring station integration pending (Central Water Commission feed).</span>
          </div>
        )}
        {/* Active Website Flood Alerts Quick Strip */}
        {activeFloodAlerts.length > 0 && (
          <div className="pt-2.5 border-t border-[#ECEEE8] dark:border-[#24362D] flex items-center gap-2 overflow-x-auto">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-[#991B1B] dark:text-[#FCA5A5] shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
              Active Alerts:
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
                  className="px-2.5 py-1 rounded-full bg-[#FEF2F2] dark:bg-[#3B1919] hover:bg-[#FEE2E2] dark:hover:bg-[#4D2222] border border-[#FECACA] dark:border-[#5C2929] text-[11px] font-medium text-[#991B1B] dark:text-[#FCA5A5] whitespace-nowrap cursor-pointer shrink-0"
                >
                  {al.category === 'Emergency' ? '● ' : ''}{al.location}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveModule('alerts')}
              className="ml-auto text-[11px] font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              View All Alerts →
            </button>
          </div>
        )}
      </div>

      {/* 3. Main Operational Split: Leaflet Satellite GIS Map + Compact Information Sidebar */}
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
            basins={basins}
            sosRequests={sosRequests}
            rescueTeams={rescueTeams}
            shelters={INITIAL_SHELTERS}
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
            onZoomChange={setCurrentZoom}
            onCenterChange={setMapCenter}
            onRadarStatusChange={setRadarStatus}
            heightClass="h-[480px] sm:h-[600px]"
          />

          {/* Bottom Map Status Bar */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl px-4 py-3 text-[11px] space-y-2.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[#374151] dark:text-[#C5D1C7]">
              <span>
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Map Engine:</strong> Leaflet Satellite GIS (Canvas)
              </span>
              <span>
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Geographical Data:</strong> OpenStreetMap
              </span>
              <span className="truncate max-w-[220px]">
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Selected:</strong>{' '}
                {panelMode === 'sos' && selectedSOS
                  ? `SOS · ${selectedSOS.locationLabel}`
                  : panelMode === 'river' && selectedRiver
                  ? `${selectedRiver.name} River`
                  : selectedLocation?.locationName || 'All India'}
              </span>
              <span>
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Zoom:</strong>{' '}
                <span className="font-mono">{currentZoom.toFixed(1)}</span>
              </span>
              <span>
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Coords:</strong>{' '}
                <span className="font-mono">
                  {mapCenter.lat.toFixed(4)}°N, {mapCenter.lng.toFixed(4)}°E
                </span>
              </span>
              <span>
                <strong className="text-[#183D32] dark:text-[#EEF2EE]">Last Update:</strong>{' '}
                <span className="font-mono">{lastDataUpdate}</span>
              </span>
            </div>

            <div className="pt-2 border-t border-[#ECEEE8] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-[10.5px]">
                <span className="font-semibold text-[#525B54] dark:text-[#A8B9A0]">Flood Risk Legend:</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" /> High</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#E66A35]" /> Elevated</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#EAB308]" /> Moderate</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A]" /> Low</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#9CA3AF]" /> Insufficient Data</span>
              </div>
              <span className="text-[10px] text-[#6B746D]">
                Historical exposure shown · Village boundary polygons unavailable nationally
              </span>
            </div>
          </div>
        </div>

        {/* Right-Side Compact Map Information Sidebar */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4 shadow-xs">
          {/* SOS Incident Mode (with role-based privacy masking) */}
          {panelMode === 'sos' && selectedSOS ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C62828]">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    SOS Emergency Incident
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                    {selectedSOS.category}
                  </h2>
                  <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{selectedSOS.locationLabel}</p>
                </div>
                <ProvenanceTag type="DEMO" labelOverride="DEMO RECORD" />
              </div>

              <div className="p-3 rounded-lg bg-[#FEF2F2]/70 dark:bg-[#2F1919] border border-[#FECACA] dark:border-[#5E2828] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">Priority / Status</span>
                  <span className="font-bold text-[#991B1B] dark:text-[#FECACA]">
                    {selectedSOS.priority} · {selectedSOS.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">Victims Reported</span>
                  <span className="font-semibold">{selectedSOS.victimCount} ({selectedSOS.victimStatus})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">Signal Channel</span>
                  <span>{selectedSOS.channel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">Coordinates</span>
                  <span className="font-mono text-[11px]">{selectedSOS.lat.toFixed(4)}°N, {selectedSOS.lng.toFixed(4)}°E</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">Reporter Contact</span>
                  {!canViewSensitiveSOS && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                      <Lock className="w-3 h-3" /> Role-Masked
                    </span>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Name</span>
                  <span className="font-medium">
                    {canViewSensitiveSOS ? selectedSOS.citizenName : maskNameForCitizen(selectedSOS.citizenName)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Phone</span>
                  <span className="font-mono">
                    {canViewSensitiveSOS ? selectedSOS.phone : maskPhoneForCitizen(selectedSOS.phone)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Emergency Contact</span>
                  <span className="font-mono text-[11px]">
                    {canViewSensitiveSOS ? selectedSOS.emergencyContact : 'Restricted to Responders'}
                  </span>
                </div>
                {!canViewSensitiveSOS && (
                  <p className="text-[10.5px] text-[#6B746D] pt-1">
                    Switch account role to Responder, Authority, or Admin to view full citizen contact details.
                  </p>
                )}
              </div>

              <p className="text-xs text-[#4A534C] dark:text-[#C5D1C7] leading-relaxed">{selectedSOS.message}</p>

              <button
                type="button"
                onClick={() => setActiveModule('rescue')}
                className="w-full py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Open Rescue Coordination <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : panelMode === 'shelter' && selectedShelter ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-[#183D32] dark:text-[#A8D1B5]">Safe Shelter Location</div>
                  <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                    {selectedShelter.name}
                  </h2>
                  <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{selectedShelter.district}</p>
                </div>
                <ProvenanceTag type="DEMO" labelOverride={selectedShelter.verification} />
              </div>
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Capacity</span>
                  <span className="font-semibold">{selectedShelter.occupied} / {selectedShelter.capacity} occupied</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Elevation</span>
                  <span className="font-mono">{selectedShelter.elevationM} m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Helpline</span>
                  <span className="font-mono">{selectedShelter.contact}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedShelter.amenities.map((a) => (
                  <span key={a} className="px-2 py-0.5 rounded bg-[#E8F0E7] dark:bg-[#1F352A] text-[11px] text-[#183D32] dark:text-[#A8D1B5]">
                    {a}
                  </span>
                ))}
              </div>
            </div>
          ) : panelMode === 'team' && selectedTeam ? (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7490] dark:text-[#7DD3FC]">
                    <LifeBuoy className="w-3.5 h-3.5" /> Rescue Team Unit
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                    {selectedTeam.name}
                  </h2>
                  <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{selectedTeam.unit}</p>
                </div>
                <ProvenanceTag type="DEMO" labelOverride="DEMO RECORD" />
              </div>
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Base Location</span>
                  <span className="font-medium">{selectedTeam.baseLocation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Status</span>
                  <span className="font-semibold text-[#0E7490]">{selectedTeam.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525B54]">Personnel / Boats</span>
                  <span className="font-mono">{selectedTeam.personnel} staff · {selectedTeam.boats} boats</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('ndrf')}
                className="w-full py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Open NDRF Operations <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : panelMode === 'river' && selectedRiver ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0B4F6C] dark:text-[#7DD3FC]">
                    <Waves className="w-3.5 h-3.5" /> River Information
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
                    {selectedRiver.name} River
                  </h2>
                  <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{selectedRiver.basin}</p>
                </div>
                <ProvenanceTag type="HISTORICAL" />
              </div>

              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54]">Geometry Source</span>
                  <span className="font-medium text-right">{selectedRiver.source}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[#525B54]">Live Water Level</span>
                  <ProvenanceTag type="UNAVAILABLE" />
                </div>
                <p className="text-[11px] text-[#525B54] dark:text-[#8EA292] pt-1">
                  Live water-level data unavailable. Monitoring station integration pending.
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mb-1.5">
                  Nearby Districts Along Corridor
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRiver.nearbyDistricts.map((d) => (
                    <span key={d} className="px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[11px]">
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] mb-1.5">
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
                        className="w-full text-left p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] border border-[#E7E8E1] dark:border-[#24362D] text-xs cursor-pointer"
                      >
                        <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{st.name}</div>
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                          {st.district}, {st.state} · {st.stationType}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#525B54]">No local reference station linked for this river yet.</p>
                )}
              </div>

              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed border-t border-[#ECEEE8] dark:border-[#24362D] pt-3">
                {selectedRiver.floodContext}
              </p>
            </div>
          ) : selectedLocation ? (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <ProvenanceTag type={selectedLocation.geoProvenance} />
                  <span className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                    {selectedLocation.geoSource}
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                  {selectedLocation.locationName}
                </h2>
              </div>

              {/* Admin Hierarchy */}
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">State / UT</span>
                  <span className="font-medium text-right">{selectedLocation.state}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">District</span>
                  <span className="font-medium text-right">{selectedLocation.district}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Block / Village</span>
                  <span className="font-medium text-right truncate max-w-[180px]">
                    {selectedLocation.village !== 'Unavailable' ? selectedLocation.village : selectedLocation.block}
                  </span>
                </div>
                {selectedLocation.postcode && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#525B54] dark:text-[#A8B9A0]">PIN Code</span>
                    <span className="font-mono font-medium">{selectedLocation.postcode}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-1 border-t border-[#E7E8E1] dark:border-[#24362D]">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Coordinates</span>
                  <span className="font-mono text-[11px]">
                    {selectedLocation.lat.toFixed(4)}°N, {selectedLocation.lng.toFixed(4)}°E
                  </span>
                </div>
              </div>

              {/* Hydrological Proximity */}
              <div className="text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Nearest River</span>
                  <span className="font-medium text-[#0B4F6C] dark:text-[#7DD3FC] text-right">
                    {selectedLocation.nearbyRiver
                      ? `${selectedLocation.nearbyRiver} (${selectedLocation.distanceToRiverKm} km)`
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Nearest Station</span>
                  <span className="font-medium text-right truncate max-w-[190px]">
                    {selectedLocation.nearestStation
                      ? `${selectedLocation.nearestStation.name} (${selectedLocation.distanceToStationKm} km)`
                      : 'Unavailable'}
                  </span>
                </div>
              </div>

              {/* Historical Exposure vs Prototype AI Prediction */}
              <div className="p-3 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Historical Exposure
                  </span>
                  <ProvenanceTag type={selectedLocation.riskProvenance} />
                </div>
                <span
                  className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                    FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].badgeBg
                  } ${FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].badgeText}`}
                >
                  {FLOOD_RISK_PALETTE[selectedLocation.historicalRiskCategory].label}
                </span>

                {aiPrototypeForecast && (
                  <div className="pt-2 border-t border-[#ECEEE8] dark:border-[#24362D] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                        AI Prediction ({forecastWindow}h · RF + LSTM)
                      </span>
                      <ProvenanceTag type="DEMO" />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xl font-bold font-mono text-[#183D32] dark:text-[#EEF2EE]">
                        {aiPrototypeForecast.ensembleRiskPct}%
                      </span>
                      <span className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                        {aiPrototypeForecast.riskLevel} · Trend: {aiPrototypeForecast.trend}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E7E8E1] dark:bg-[#24362D] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${aiPrototypeForecast.ensembleRiskPct}%`,
                          backgroundColor:
                            aiPrototypeForecast.ensembleRiskPct >= 68
                              ? '#DC2626'
                              : aiPrototypeForecast.ensembleRiskPct >= 42
                              ? '#E66A35'
                              : '#16A34A',
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-[#6B746D]">
                      <span>RF: {aiPrototypeForecast.randomForestPct}% · LSTM: {aiPrototypeForecast.lstmPct}%</span>
                      <span>
                        {aiPrototypeForecast.usingLiveRain ? 'Uses live Open-Meteo rain' : 'Demo baseline rain'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Rainfall & Weather (Observed vs Forecast) */}
              <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    Live Rainfall &amp; Weather
                  </span>
                  <ProvenanceTag type={selectedLocation.weatherStatus === 'loaded' ? 'LIVE' : 'UNAVAILABLE'} />
                </div>

                {selectedLocation.weatherStatus === 'loading' && (
                  <div className="flex items-center gap-2 text-xs text-[#525B54] py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Fetching Open-Meteo rainfall…
                  </div>
                )}
                {selectedLocation.weatherStatus === 'error' && (
                  <div className="text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Open-Meteo weather feed temporarily unreachable.
                  </div>
                )}
                {selectedLocation.weatherStatus === 'loaded' && selectedLocation.weather && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
                      <div className="p-1.5 rounded bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D]">
                        <div className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {selectedLocation.weather.rainfallLast24hMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#525B54]">Last 24h (Obs)</div>
                      </div>
                      <div className="p-1.5 rounded bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D]">
                        <div className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {selectedLocation.weather.forecastNext6hMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#525B54]">Next 6h (Fcst)</div>
                      </div>
                      <div className="p-1.5 rounded bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D]">
                        <div className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {selectedLocation.weather.forecastNext12hMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#525B54]">Next 12h (Fcst)</div>
                      </div>
                      <div className="p-1.5 rounded bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D]">
                        <div className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {selectedLocation.weather.precipitationNext24hMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#525B54]">Next 24h (Fcst)</div>
                      </div>
                      <div className="p-1.5 rounded bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] col-span-2">
                        <div className="font-mono font-bold text-[#183D32] dark:text-[#EEF2EE]">
                          {selectedLocation.weather.precipitation3dMm ?? '—'} mm
                        </div>
                        <div className="text-[9.5px] text-[#525B54]">Next 72h Cumulative (Fcst)</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#4A534C] dark:text-[#C5D1C7]">
                      <span>{selectedLocation.weather.temperatureC}°C · {selectedLocation.weather.weatherLabel}</span>
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-0.5"><Droplets className="w-3 h-3" />{selectedLocation.weather.humidityPct}%</span>
                        <span className="inline-flex items-center gap-0.5"><Wind className="w-3 h-3" />{selectedLocation.weather.windKmh} km/h</span>
                      </span>
                    </div>
                    <div className="text-[9.5px] text-[#6B746D]">
                      {selectedLocation.weather.source} · {selectedLocation.weather.observedAt}
                    </div>
                  </>
                )}
              </div>

              {/* Honest Water Level Unavailability */}
              <div className="p-2.5 rounded-lg bg-[#F3F4F6]/80 dark:bg-[#1E2522] border border-[#D1D5DB] dark:border-[#37423D] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB]">
                    River Water Level
                  </span>
                  <ProvenanceTag type="UNAVAILABLE" />
                </div>
                <p className="text-[10.5px] text-[#4B5563] dark:text-[#B6C2BC]">
                  Live water-level data unavailable. Monitoring station integration pending.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => flyTo(selectedLocation.lat, selectedLocation.lng, 13.5)}
                  className="flex-1 py-2 px-3 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] text-xs font-medium text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                >
                  Zoom to Village
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('prediction')}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  Full AI Studio <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-7 space-y-4 text-center">
              <div className="w-11 h-11 rounded-full bg-[#E8F0E7] dark:bg-[#1F352A] mx-auto flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5]">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Flood Intelligence Sidebar
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] max-w-xs mx-auto leading-relaxed">
                  Select any state, Bihar district, river, gauge site, SOS marker, or search above to view live Open-Meteo rainfall (last 24h &amp; 6h–72h forecast), historical exposure, and prototype AI predictions.
                </p>
              </div>
              <div className="pt-1 flex flex-wrap justify-center gap-1.5">
                <ProvenanceTag type="LIVE" />
                <ProvenanceTag type="HISTORICAL" />
                <ProvenanceTag type="DEMO" />
                <ProvenanceTag type="UNAVAILABLE" />
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* 4. Lower Tabbed Explorer: All States & UTs | All Districts (726) | River Basins | Water Level Stations | Data Sources */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
        <div className="px-4 sm:px-5 pt-3 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-3">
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
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  lowerTab === t.id
                    ? 'border-[#183D32] text-[#183D32] dark:border-[#A8D1B5] dark:text-[#EEF2EE]'
                    : 'border-transparent text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32]'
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
              className="mb-2 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] cursor-pointer"
            >
              Clear Basin Highlight
            </button>
          )}
        </div>

        {/* Tab 0: All 36 Indian States & Union Territories */}
        {lowerTab === 'states' && (
          <div className="p-5 space-y-3">
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Click any of India&apos;s <strong className="text-[#183D32] dark:text-[#EEF2EE]">28 States &amp; 8 Union Territories</strong> to zoom to its real boundary, inspect live Open-Meteo rainfall, and view all of its districts.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {statesIndex.map((st) => {
                const riskKey = (st.riskCategory as FloodRiskCategory) in FLOOD_RISK_PALETTE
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
                    className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] border-[#E7E8E1] dark:border-[#24362D]'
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
                      <span className="font-mono">{st.districtCount} dist</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {statesIndex.length === 0 && (
              <p className="text-xs text-[#525B54] py-4 text-center">Loading all 36 Indian States &amp; UTs…</p>
            )}
          </div>
        )}

        {/* Tab 1: Configurable 12 River Basin Explorer */}
        {lowerTab === 'basins' && (
          <div className="p-5 space-y-3">
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              Configurable monitoring regions across major flood-prone Indian corridors (not an exhaustive statutory national basin registry). Click any basin to highlight its region on the map.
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
                    className={`text-left p-3.5 rounded-xl border transition-colors space-y-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] border-[#E7E8E1] dark:border-[#24362D]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold">{b.name}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: p.fill }}
                        title={`${b.historicalExposure} historical exposure`}
                      />
                    </div>
                    <div className={`text-[11px] line-clamp-1 ${isSelected ? 'text-white/85' : 'text-[#525B54] dark:text-[#A8B9A0]'}`}>
                      {b.states}
                    </div>
                    <div className={`text-[10.5px] ${isSelected ? 'text-white/80' : 'text-[#6B746D]'}`}>
                      {b.stationsNote}
                    </div>
                    <div className={`text-[10px] font-medium ${isSelected ? 'text-[#A8D1B5]' : 'text-[#397B58] dark:text-[#86EFAC]'}`}>
                      {b.geometryStatus}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: All-India District-wise Flood Intelligence (All 726 Districts across 36 States & UTs) */}
        {lowerTab === 'districts' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                Showing <strong className="text-[#183D32] dark:text-[#EEF2EE]">{filteredIndiaDistricts.length}</strong> of <strong className="text-[#183D32] dark:text-[#EEF2EE]">{allDistrictsIndex.length || 726}</strong> districts across all 36 States &amp; UTs. Bihar ({biharDistricts.length || 38}) includes high-detail basin profiles.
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
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] max-w-[200px]"
                >
                  <option value="All">All India ({allDistrictsIndex.length || 726} Districts)</option>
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
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                >
                  <option value="All">All Risks</option>
                  <option value="High">High Exposure</option>
                  <option value="Moderate">Moderate Exposure</option>
                  <option value="Low">Low Exposure</option>
                </select>
                <select
                  value={districtBasinFilter}
                  onChange={(e) => setDistrictBasinFilter(e.target.value)}
                  aria-label="Filter by basin"
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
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
                  placeholder="Search district or state…"
                  className="px-3 py-1.5 text-xs rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34] w-44"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredIndiaDistricts.slice(0, 240).map((d) => {
                const riskKey = (d.riskCategory as FloodRiskCategory) in FLOOD_RISK_PALETTE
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
                    className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] border-[#E7E8E1] dark:border-[#24362D]'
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
                      <span>{d.riskCategory} Ref</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {filteredIndiaDistricts.length > 240 && (
              <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] text-center">
                Showing first 240 of {filteredIndiaDistricts.length} matching districts — select a State/UT or type to narrow down.
              </p>
            )}
            {filteredIndiaDistricts.length === 0 && (
              <p className="text-xs text-[#525B54] py-4 text-center">No districts match your current filters.</p>
            )}
          </div>
        )}

        {/* Tab 3: Water-Level Monitoring Stations (Zero Fabricated Gauge Heights) */}
        {lowerTab === 'stations' && (
          <div className="p-5 space-y-3">
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F3F4F6] dark:bg-[#272D2A] border border-[#D1D5DB] dark:border-[#3D4742] text-xs text-[#374151] dark:text-[#D1D5DB] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                <strong>Live water-level data unavailable. Monitoring station integration pending.</strong> Verified real station locations are listed below without fabricated gauge readings.
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                    <th className="py-2 pr-4 font-semibold">Station Name</th>
                    <th className="py-2 pr-4 font-semibold">River / Basin</th>
                    <th className="py-2 pr-4 font-semibold">District, State</th>
                    <th className="py-2 pr-4 font-semibold">Type</th>
                    <th className="py-2 pr-2 font-semibold">Live Level</th>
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
                      className="border-b border-[#EFECE2] dark:border-[#24362D] hover:bg-[#FAFAF7] dark:hover:bg-[#1F3128] cursor-pointer"
                    >
                      <td className="py-2.5 pr-4 font-semibold text-[#183D32] dark:text-[#EEF2EE]">{st.name}</td>
                      <td className="py-2.5 pr-4">{st.river} · {st.basin}</td>
                      <td className="py-2.5 pr-4">{st.district}, {st.state}</td>
                      <td className="py-2.5 pr-4 text-[#525B54] dark:text-[#A8B9A0]">{st.stationType}</td>
                      <td className="py-2.5 pr-2"><ProvenanceTag type="UNAVAILABLE" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Data Sources & Transparency (All 8 Named Providers) */}
        {lowerTab === 'sources' && (
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {AUTHORITATIVE_DATA_SOURCES.map((src) => (
                <div
                  key={src.name}
                  className="p-3.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">{src.name}</div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#A8D1B5] whitespace-nowrap font-medium">
                      {src.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#242824] dark:text-[#DCE5DD]">{src.role}</div>
                  <div className="text-[10.5px] text-[#525B54] dark:text-[#8EA292]">{src.notes}</div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] flex items-start gap-1.5 pt-1">
              <Database className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Architecture note: Geographical vector/tile layers are cleanly decoupled from flood-risk classification files so the active Express + SQLite backend, trained ML model, and external CWC webhooks plug in without modifying the Leaflet GIS rendering engine.
              </span>
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
