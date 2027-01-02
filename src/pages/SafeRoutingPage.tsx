import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  LocateFixed,
  ShieldCheck,
  AlertTriangle,
  Layers,
  Mountain,
  ArrowRight,
  Clock,
  X,
  Loader2,
  Building2,
  Phone,
  Waves,
  AlertOctagon,
  BrainCircuit,
  Bell,
  Shield,
  BookOpen,
  Map as MapIcon,
  Info,
  Compass,
  History,
  Download,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { usePlatform } from '../context/PlatformContext';
import {
  SafeRoutingGISMap,
  type RoutingBaseMap,
  type RoutingMapFlyTarget,
} from '../components/SafeRoutingGISMap';
import { ShelterDetailPanel } from '../components/ShelterDetailPanel';
import { LiveOsrmRouteCard } from '../components/LiveOsrmRouteCard';
import { SafeImage } from '../components/ui/Shared';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { apiRequest, type OsrmRoutePayload } from '../data/apiClient';
import {
  FACILITY_LABELS,
  QUICK_BASINS,
  ROAD_STATUS_META,
  ROUTING_LAYERS,
  TRANSPARENCY_BADGE_STYLES,
  TRANSPARENCY_DEFINITIONS,
  assessEvacuationRoute,
  buildInitialEnhancedRoads,
  buildInitialEnhancedShelters,
  clearSearchHistory,
  fetchElevationIntelligence,
  loadSearchHistory,
  saveSearchHistory,
  type ElevationIntelligenceResult,
  type EnhancedRoadSegment,
  type EnhancedShelter,
  type RoadStatus,
  type SearchHistoryEntry,
  type TravelMode,
} from '../data/safeRoutingData';
import {
  extractAddressFields,
  findNearestRiver,
  haversineKm,
  reverseGeocodeIndia,
  searchIndiaLocations,
  type NominatimResult,
  type RiverGeoFeature,
} from '../data/geoDataService';

type ShelterFilterId =
  | 'all'
  | 'verified'
  | 'medical'
  | 'high-ground'
  | 'available'
  | 'nearest';

type DirectoryView = 'shelters' | 'roads';

const TRAVEL_MODES: TravelMode[] = [
  'Walking',
  'Two-Wheeler',
  'Four-Wheeler',
  'Boat-Assisted',
];

const RADIUS_OPTIONS = [10, 25, 50, 100, 0] as const; // 0 = All India

const STORAGE_SHELTERS_KEY = 'neernetra_routing_shelter_updates_v1';
const STORAGE_ROADS_KEY = 'neernetra_routing_road_updates_v1';

interface SelectedMapPoint {
  lat: number;
  lng: number;
  label: string;
  state: string;
  district: string;
  block: string;
  nearestRiver: string | null;
  nearestRiverKm: number | null;
  loading: boolean;
}

export const SafeRoutingPage: React.FC = () => {
  const { setActiveModule, alerts, basins, role, addActivityLog, backendStatus, currentUser } =
    usePlatform();
  const canModerate = role === 'Responder' || role === 'Authority' || role === 'Admin';

  const mapSectionRef = useRef<HTMLElement | null>(null);
  const directorySectionRef = useRef<HTMLElement | null>(null);
  const routeSectionRef = useRef<HTMLElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const mapClickReqIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const [toastMsg, setToastMsg] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);
  const [osrmRoute, setOsrmRoute] = useState<OsrmRoutePayload | null>(null);
  const [backendSyncedAt, setBackendSyncedAt] = useState<string | null>(null);

  const showToast = useCallback((text: string, tone: 'ok' | 'warn' = 'ok') => {
    setToastMsg({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Local editable copies of shelters & roads so authorized role updates persist cleanly in browser
  const [shelters, setShelters] = useState<EnhancedShelter[]>(() => {
    const defaults = buildInitialEnhancedShelters();
    try {
      const saved = localStorage.getItem(STORAGE_SHELTERS_KEY);
      if (saved) {
        const overrides = JSON.parse(saved) as Record<
          string,
          Pick<EnhancedShelter, 'verificationStatus' | 'lastUpdated' | 'provenance'>
        >;
        return defaults.map((s) => (overrides[s.id] ? { ...s, ...overrides[s.id] } : s));
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  const [roads, setRoads] = useState<EnhancedRoadSegment[]>(() => {
    const defaults = buildInitialEnhancedRoads();
    try {
      const saved = localStorage.getItem(STORAGE_ROADS_KEY);
      if (saved) {
        const overrides = JSON.parse(saved) as Record<
          string,
          Pick<EnhancedRoadSegment, 'status' | 'lastVerified' | 'verificationStatus' | 'provenance'>
        >;
        return defaults.map((r) => (overrides[r.id] ? { ...r, ...overrides[r.id] } : r));
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  // Map layers (3 base + 5 independent overlays)
  const [baseMap, setBaseMap] = useState<RoutingBaseMap>('standard');
  const [showRivers, setShowRivers] = useState(true);
  const [showFloodRisk, setShowFloodRisk] = useState(false);
  const [showRoadConditions, setShowRoadConditions] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showRainfall, setShowRainfall] = useState(false);
  const [rainfallStatus, setRainfallStatus] = useState<string | null>(null);
  const [rivers, setRivers] = useState<RiverGeoFeature[]>([]);
  const [, setMapZoom] = useState(4.5);

  // Selected basin & map fly target
  const [selectedBasinId, setSelectedBasinId] = useState<string>('brahmaputra');
  const [flyTarget, setFlyTarget] = useState<RoutingMapFlyTarget | null>(null);

  // Location Search & History
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() => loadSearchHistory());

  // GPS state — strictly real browser coordinates, never fabricated
  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'granted' | 'denied' | 'unavailable'>('idle');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [gpsRadiusKm, setGpsRadiusKm] = useState<number>(50);

  // Selected map entities
  const [activeShelterId, setActiveShelterId] = useState<string | null>(null);
  const [drawerShelterId, setDrawerShelterId] = useState<string | null>(null);
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);
  const [selectedMapPoint, setSelectedMapPoint] = useState<SelectedMapPoint | null>(null);

  // Directory filters
  const [directoryView, setDirectoryView] = useState<DirectoryView>('shelters');
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [shelterFilter, setShelterFilter] = useState<ShelterFilterId>('all');

  // Route Risk Assessment & Elevation Intelligence
  const [originPoint, setOriginPoint] = useState<{ lat: number; lng: number; label: string }>({
    lat: 26.188,
    lng: 91.751,
    label: 'Guwahati Ward 14 (Demo Reference)',
  });
  const [destShelterId, setDestShelterId] = useState<string>('SH-01');
  const [travelMode, setTravelMode] = useState<TravelMode>('Walking');
  const [elevationData, setElevationData] = useState<ElevationIntelligenceResult | null>(null);
  const [elevationLoading, setElevationLoading] = useState(false);
  const [elevationError, setElevationError] = useState<string | null>(null);

  const selectedBasin = useMemo(
    () => QUICK_BASINS.find((b) => b.id === selectedBasinId) || QUICK_BASINS[0],
    [selectedBasinId]
  );

  const destinationShelter = useMemo(
    () => shelters.find((s) => s.id === destShelterId) || null,
    [shelters, destShelterId]
  );

  const drawerShelter = useMemo(
    () => shelters.find((s) => s.id === drawerShelterId) || null,
    [shelters, drawerShelterId]
  );

  const selectedRoad = useMemo(
    () => roads.find((r) => r.id === selectedRoadId) || null,
    [roads, selectedRoadId]
  );

  const distanceReferencePoint = userGps || originPoint;

  // Close search dropdown when clicking outside
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Hydrate live road statuses & shelter verification/occupancy from SQLite backend
  useEffect(() => {
    if (backendStatus !== 'online') return;
    let cancelled = false;
    (async () => {
      const [roadsRes, sheltersRes] = await Promise.all([
        apiRequest<{
          roads: { id: string; status: string; note: string }[];
        }>('/api/v1/roads', { timeoutMs: 6000 }),
        apiRequest<{
          shelters: { id: string; occupied: number; capacity: number; verification: string }[];
        }>('/api/v1/shelters/elevated', { timeoutMs: 6000 }),
      ]);
      if (cancelled) return;
      if (roadsRes.ok && roadsRes.data?.roads?.length) {
        const byId = new Map(roadsRes.data.roads.map((r) => [r.id, r]));
        setRoads((prev) =>
          prev.map((r) => {
            const dbRow = byId.get(r.id);
            if (!dbRow) return r;
            const mappedStatus: RoadStatus =
              dbRow.status === 'Clear'
                ? 'Verified Clear'
                : dbRow.status === 'Caution'
                ? 'Caution'
                : dbRow.status === 'Flood-Affected'
                ? 'Flood-Affected'
                : 'Unverified';
            return {
              ...r,
              status: mappedStatus,
              note: dbRow.note || r.note,
              source: 'SQLite Road Conditions API',
              lastVerified: 'Synced from backend DB',
              provenance: mappedStatus === 'Unverified' ? 'UNVERIFIED' : 'VERIFIED',
            };
          })
        );
      }
      if (sheltersRes.ok && sheltersRes.data?.shelters?.length) {
        const byId = new Map(sheltersRes.data.shelters.map((s) => [s.id, s]));
        setShelters((prev) =>
          prev.map((s) => {
            const dbRow = byId.get(s.id);
            if (!dbRow) return s;
            const verificationStatus: EnhancedShelter['verificationStatus'] =
              dbRow.verification === 'Verified Shelter' || dbRow.verification === 'Verified'
                ? 'Verified'
                : dbRow.verification === 'Unverified'
                ? 'Unverified'
                : dbRow.verification === 'Reference Site'
                ? 'Reference Site'
                : 'Prototype Listing';
            return {
              ...s,
              occupied: Number.isFinite(dbRow.occupied) ? dbRow.occupied : s.occupied,
              verificationStatus,
              provenance:
                verificationStatus === 'Verified'
                  ? 'VERIFIED'
                  : verificationStatus === 'Unverified'
                  ? 'UNVERIFIED'
                  : s.provenance,
            };
          })
        );
      }
      if (roadsRes.ok || sheltersRes.ok) {
        setBackendSyncedAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Kolkata',
          }) + ' IST'
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendStatus]);

  // Debounced OSM Nominatim search across India (prefers backend cache when online)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError(null);
      try {
        const res = await searchIndiaLocations(q, controller.signal, backendStatus === 'online');
        setSearchResults(res);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('Geocoding search unavailable right now. Check connection or search shelter names below.');
        }
      } finally {
        setSearchLoading(false);
      }
    }, 380);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, backendStatus]);

  // Local shelter & river matches for instant search
  const localMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return { shelters: [] as EnhancedShelter[], basins: [] as typeof QUICK_BASINS };
    return {
      shelters: shelters
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.district.toLowerCase().includes(q) ||
            s.state.toLowerCase().includes(q)
        )
        .slice(0, 4),
      basins: QUICK_BASINS.filter(
        (b) => b.label.toLowerCase().includes(q) || b.stateLabel.toLowerCase().includes(q)
      ).slice(0, 3),
    };
  }, [searchQuery, shelters]);

  // Request real browser GPS coordinates
  const requestUserLocation = useCallback((shouldFilterNearby = false) => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsMessage('Geolocation is not supported in this browser. Use the manual location search bar instead.');
      return;
    }
    setGpsStatus('locating');
    setGpsMessage('Requesting device location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setGpsStatus('granted');
        setGpsMessage(
          `GPS acquired (${coords.lat.toFixed(4)}° N, ${coords.lng.toFixed(4)}° E · accuracy ±${Math.round(
            pos.coords.accuracy
          )} m).`
        );
        setOriginPoint({
          lat: coords.lat,
          lng: coords.lng,
          label: 'Your Live GPS Position',
        });
        setFlyTarget({
          lat: coords.lat,
          lng: coords.lng,
          zoom: 11.5,
          nonce: Date.now(),
        });
        if (shouldFilterNearby) {
          setShelterFilter('nearest');
          directorySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      },
      (err) => {
        setGpsStatus('denied');
        setGpsMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. No sample coordinates were substituted — search your district, village, or PIN code manually.'
            : 'Unable to acquire GPS fix right now. Please search your location manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // Basin selection
  const handleSelectBasin = useCallback((basinId: string) => {
    setSelectedBasinId(basinId);
    const b = QUICK_BASINS.find((item) => item.id === basinId);
    if (!b) return;
    setSelectedRoadId(null);
    setFlyTarget({
      lat: b.center[0],
      lng: b.center[1],
      zoom: b.zoom,
      bbox: b.hasPrototypeCoverage ? undefined : b.bbox,
      nonce: Date.now(),
    });
    const basinShelter = shelters.find((s) => s.basinId === basinId);
    if (basinShelter) {
      setDestShelterId(basinShelter.id);
    }
    setOriginPoint({
      lat: b.center[0],
      lng: b.center[1],
      label: `${b.label} Reference Point`,
    });
  }, [shelters]);

  // Map click reverse-geocode & nearest river lookup with race-condition guard
  const handleMapClick = useCallback(
    async ({ lat, lng }: { lat: number; lng: number }) => {
      const reqId = ++mapClickReqIdRef.current;
      setSelectedRoadId(null);
      setActiveShelterId(null);
      const nearest = rivers.length > 0 ? findNearestRiver(lat, lng, rivers) : null;
      setSelectedMapPoint({
        lat,
        lng,
        label: 'Resolving location…',
        state: 'Loading',
        district: 'Loading',
        block: 'Loading',
        nearestRiver: nearest?.name || null,
        nearestRiverKm: nearest?.distanceKm ?? null,
        loading: true,
      });

      const rev = await reverseGeocodeIndia(lat, lng, backendStatus === 'online');
      if (reqId !== mapClickReqIdRef.current) return;
      const addr = extractAddressFields(rev);
      setSelectedMapPoint({
        lat,
        lng,
        label: addr.name,
        state: addr.state,
        district: addr.district,
        block: addr.block,
        nearestRiver: nearest?.name || null,
        nearestRiverKm: nearest?.distanceKm ?? null,
        loading: false,
      });
    },
    [rivers, backendStatus]
  );

  // Choose search result
  const handleSelectNominatim = (res: NominatimResult) => {
    const lat = Number(res.lat);
    const lng = Number(res.lon);
    const addr = extractAddressFields(res);
    setFlyTarget({ lat, lng, zoom: 12.2, nonce: Date.now() });
    setOriginPoint({ lat, lng, label: addr.name });
    setSearchDropdownOpen(false);
    setSearchQuery(addr.name);
    const nearest = rivers.length > 0 ? findNearestRiver(lat, lng, rivers) : null;
    setSelectedMapPoint({
      lat,
      lng,
      label: addr.name,
      state: addr.state,
      district: addr.district,
      block: addr.block,
      nearestRiver: nearest?.name || null,
      nearestRiverKm: nearest?.distanceKm ?? null,
      loading: false,
    });
    setSearchHistory(saveSearchHistory({ label: addr.name, lat, lng, kind: res.type || 'Place' }));
  };

  const handleSelectShelterOnMap = (shelter: EnhancedShelter) => {
    setActiveShelterId(shelter.id);
    setDrawerShelterId(shelter.id);
    setSelectedRoadId(null);
    setFlyTarget({ lat: shelter.lat, lng: shelter.lng, zoom: 13.2, nonce: Date.now() });
  };

  const handleSelectRoadOnMap = (road: EnhancedRoadSegment) => {
    setSelectedRoadId(road.id);
    setActiveShelterId(null);
    setSelectedMapPoint(null);
    const mid = road.coordinates[Math.floor(road.coordinates.length / 2)];
    if (mid) {
      setFlyTarget({ lat: mid[0], lng: mid[1], zoom: 13.2, nonce: Date.now() });
    }
  };

  // Authorized updates (persisted to SQLite backend when online + localStorage cache)
  const handleUpdateShelterVerification = (
    shelterId: string,
    verificationStatus: EnhancedShelter['verificationStatus'],
    note?: string
  ) => {
    const ts =
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) + ' IST · Updated';
    const provenance =
      verificationStatus === 'Verified'
        ? 'VERIFIED'
        : verificationStatus === 'Unverified'
        ? 'UNVERIFIED'
        : 'DEMO DATA';

    setShelters((prev) =>
      prev.map((s) =>
        s.id === shelterId ? { ...s, verificationStatus, lastUpdated: ts, provenance } : s
      )
    );
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_SHELTERS_KEY) || '{}');
      existing[shelterId] = { verificationStatus, lastUpdated: ts, provenance };
      localStorage.setItem(STORAGE_SHELTERS_KEY, JSON.stringify(existing));
    } catch {
      // ignore
    }
    addActivityLog(
      `Shelter ${shelterId} marked "${verificationStatus}"${note ? ` (${note})` : ''}`,
      'Safe Routing'
    );

    if (backendStatus === 'online' && !shelterId.startsWith('REF-')) {
      void apiRequest(`/api/v1/shelters/${encodeURIComponent(shelterId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          verification: verificationStatus,
          actor: currentUser?.name || role,
          role,
        }),
      }).then((res) => {
        if (res.ok) {
          showToast(`Shelter ${shelterId} saved to SQLite as "${verificationStatus}".`, 'ok');
        } else {
          showToast(`Saved locally (${res.error || 'backend sync failed'}).`, 'warn');
        }
      });
    } else {
      showToast(`Shelter ${shelterId} marked "${verificationStatus}" locally.`, 'ok');
    }
  };

  const handleUpdateShelterOccupancy = (shelterId: string, occupied: number) => {
    const ts =
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) + ' IST · Occupancy updated';
    setShelters((prev) =>
      prev.map((s) => (s.id === shelterId ? { ...s, occupied, lastUpdated: ts } : s))
    );
    addActivityLog(`Shelter ${shelterId} occupancy set to ${occupied}`, 'Safe Routing');

    if (backendStatus === 'online' && !shelterId.startsWith('REF-')) {
      void apiRequest(`/api/v1/shelters/${encodeURIComponent(shelterId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          occupied,
          actor: currentUser?.name || role,
          role,
        }),
      }).then((res) => {
        if (res.ok) {
          showToast(`Shelter ${shelterId} occupancy (${occupied}) persisted to SQLite.`, 'ok');
        } else {
          showToast(`Occupancy saved locally (${res.error || 'sync failed'}).`, 'warn');
        }
      });
    } else {
      showToast(`Shelter ${shelterId} occupancy updated locally to ${occupied}.`, 'ok');
    }
  };

  const handleUpdateRoadStatus = (roadId: string, status: RoadStatus) => {
    const ts =
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) + ' IST · Updated';
    const verificationStatus: EnhancedRoadSegment['verificationStatus'] =
      status === 'Unverified' ? 'Unverified' : 'Verified Authority';
    const provenance = status === 'Unverified' ? 'UNVERIFIED' : 'VERIFIED';

    setRoads((prev) =>
      prev.map((r) =>
        r.id === roadId ? { ...r, status, lastVerified: ts, verificationStatus, provenance } : r
      )
    );
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_ROADS_KEY) || '{}');
      existing[roadId] = { status, lastVerified: ts, verificationStatus, provenance };
      localStorage.setItem(STORAGE_ROADS_KEY, JSON.stringify(existing));
    } catch {
      // ignore
    }
    addActivityLog(`Road segment ${roadId} updated to "${status}"`, 'Safe Routing');

    const serverStatus = status === 'Verified Clear' ? 'Clear' : status;
    if (backendStatus === 'online') {
      void apiRequest(`/api/v1/roads/${encodeURIComponent(roadId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: serverStatus,
          actor: currentUser?.name || role,
          role,
        }),
      }).then((res) => {
        if (res.ok) {
          showToast(`Road ${roadId} saved to SQLite as "${status}".`, 'ok');
        } else {
          showToast(`Saved locally (${res.error || 'backend sync failed'}).`, 'warn');
        }
      });
    } else {
      showToast(`Road ${roadId} updated locally to "${status}".`, 'ok');
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    if (directoryView === 'shelters') {
      const rows = [
        'id,name,kind,district,state,lat,lng,elevation_m,capacity,occupied,contact,verification_status,provenance',
      ];
      for (const { shelter: s } of filteredShelters) {
        rows.push(
          [
            s.id,
            s.name,
            s.kind,
            s.district,
            s.state,
            s.lat,
            s.lng,
            s.elevationM ?? '',
            s.capacity ?? '',
            s.occupied ?? '',
            s.contact ?? '',
            s.verificationStatus,
            s.provenance,
          ]
            .map(esc)
            .join(',')
        );
      }
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'neernetra-shelters.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${filteredShelters.length} shelter records to CSV.`, 'ok');
    } else {
      const rows = ['id,name,location,basin_id,status,source,verification,note'];
      for (const r of roads) {
        rows.push(
          [r.id, r.name, r.location, r.basinId, r.status, r.source, r.verificationStatus, r.note]
            .map(esc)
            .join(',')
        );
      }
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'neernetra-road-conditions.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${roads.length} road segments to CSV.`, 'ok');
    }
  };

  // Filtered shelters directory with real distance computation
  const filteredShelters = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    const withDist = shelters.map((s) => ({
      shelter: s,
      distanceKm: haversineKm(distanceReferencePoint.lat, distanceReferencePoint.lng, s.lat, s.lng),
    }));

    const list = withDist.filter(({ shelter: s, distanceKm }) => {
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.district.toLowerCase().includes(q) &&
        !s.state.toLowerCase().includes(q) &&
        !s.address.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (userGps && gpsRadiusKm > 0 && shelterFilter === 'nearest' && distanceKm > gpsRadiusKm) {
        return false;
      }
      switch (shelterFilter) {
        case 'verified':
          return s.verificationStatus === 'Verified';
        case 'medical':
          return s.hasMedical || s.kind === 'Medical Facility';
        case 'high-ground':
          return s.isHighGround;
        case 'available':
          return s.capacity !== null && s.occupied !== null && s.capacity - s.occupied > 0;
        case 'nearest':
        case 'all':
        default:
          return true;
      }
    });

    if (shelterFilter === 'nearest' || userGps) {
      list.sort((a, b) => a.distanceKm - b.distanceKm);
    }
    return list;
  }, [shelters, directoryQuery, shelterFilter, distanceReferencePoint, userGps, gpsRadiusKm]);

  // Route Risk Assessment computation
  const routeAssessment = useMemo(() => {
    if (!destinationShelter) return null;
    return assessEvacuationRoute(originPoint, destinationShelter, roads, travelMode);
  }, [originPoint, destinationShelter, roads, travelMode]);

  // Real Open-Meteo Copernicus GLO-90 90m DEM elevation fetch
  const fetchRealElevation = useCallback(async () => {
    setElevationLoading(true);
    setElevationError(null);
    try {
      const data = await fetchElevationIntelligence(
        originPoint,
        destinationShelter
          ? { lat: destinationShelter.lat, lng: destinationShelter.lng, name: destinationShelter.name }
          : null,
        rivers
      );
      setElevationData(data);
    } catch {
      setElevationError(
        'Live elevation DEM lookup is temporarily unreachable. Retry when connectivity returns.'
      );
      setElevationData(null);
    } finally {
      setElevationLoading(false);
    }
  }, [originPoint, destinationShelter, rivers]);

  useEffect(() => {
    void fetchRealElevation();
  }, [fetchRealElevation]);

  // Active alerts matching selected basin for Module Integration
  const basinAlerts = useMemo(
    () => alerts.filter((a) => a.basinId === selectedBasinId && a.status === 'Active'),
    [alerts, selectedBasinId]
  );

  const basinRiskRecord = useMemo(
    () => basins.find((b) => b.id === selectedBasinId),
    [basins, selectedBasinId]
  );

  const handleAssessRouteFromDrawer = (shelter: EnhancedShelter) => {
    setDestShelterId(shelter.id);
    setDrawerShelterId(null);
    routeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleViewOnMapFromDrawer = (shelter: EnhancedShelter) => {
    setActiveShelterId(shelter.id);
    setDrawerShelterId(null);
    setFlyTarget({ lat: shelter.lat, lng: shelter.lng, zoom: 13.5, nonce: Date.now() });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const highGroundCount = useMemo(
    () => shelters.filter((s) => s.isHighGround).length,
    [shelters]
  );
  const floodRoadCount = useMemo(
    () => roads.filter((r) => r.status === 'Flood-Affected').length,
    [roads]
  );
  const clearRoadCount = useMemo(
    () => roads.filter((r) => r.status === 'Verified Clear').length,
    [roads]
  );

  return (
    <div className="space-y-10 pb-12">
      {/* Inline toast notification */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md border shadow-md text-xs font-medium flex items-center gap-2 ${
            toastMsg.tone === 'ok'
              ? 'bg-[#13342A] text-[#F6F6F2] border-[#1D4B3D]'
              : 'bg-[#F8F1E1] text-[#7D5312] border-[#E0CFA4]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Dismiss notification"
            className="opacity-75 hover:opacity-100 cursor-pointer ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. PAGE HEADER */}
      <section className="space-y-5 pb-6 border-b border-[#E2E2DC] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#525B54] dark:text-[#A8B9A0]">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="hover:text-[#13342A] dark:hover:text-[#EEF2EE] cursor-pointer"
              >
                Home
              </button>
              <span className="text-[#B8B4A7] dark:text-[#3D5247]">/</span>
              <span className="text-[#13342A] dark:text-[#EEF2EE]">Safe Routing &amp; Shelters</span>
              <span className="mx-1 text-[#B8B4A7] dark:text-[#3D5247]" aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono ${
                  backendStatus === 'online'
                    ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                    : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                }`}
              >
                {backendStatus === 'online'
                  ? `SQLite + OSRM Sync${backendSyncedAt ? ` · ${backendSyncedAt}` : ''}`
                  : 'Local Cache Mode'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#13342A] dark:text-[#EEF2EE] tracking-tight leading-[1.12]">
              Safe Routing &amp; Emergency Shelters
            </h1>
            <p className="text-base sm:text-lg font-medium text-[#244B3B] dark:text-[#A8B9A0]">
              Find designated shelters. Inspect road conditions. Plot live OSRM corridors.
            </p>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed max-w-2xl">
              Explore shelter references, Copernicus GLO-90 elevation transects, and reported road
              conditions backed by SQLite persistence and live OpenStreetMap routing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => requestUserLocation(false)}
              disabled={gpsStatus === 'locating'}
              className="px-4 py-2.5 text-sm font-medium rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {gpsStatus === 'locating' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              Find My Location
            </button>
            <button
              type="button"
              onClick={() =>
                directorySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="px-4 py-2.5 text-sm font-medium rounded-md bg-[#13342A] text-[#F6F6F2] hover:bg-[#1E4A3D] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Explore Shelters
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-4 py-2.5 text-sm font-medium rounded-md bg-[#A62828] text-white hover:bg-[#8B1F1F] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4" />
              Emergency SOS
            </button>
          </div>
        </div>

        {/* 4-KPI Hairline Summary Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E2DC] dark:border-[#24362D] rounded-lg bg-white dark:bg-[#141E19] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E2DC] dark:divide-[#24362D]">
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
              Shelters &amp; Medical
            </div>
            <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-[#13342A] dark:text-[#EEF2EE]">
              {shelters.length}
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
              {shelters.filter((s) => s.kind === 'Medical Facility').length} tertiary medical refs
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
              High-Ground Sites
            </div>
            <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-[#13342A] dark:text-[#EEF2EE]">
              {highGroundCount}
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
              Elevation ≥ 55 m MSL reference
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
              Road Segments
            </div>
            <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-[#13342A] dark:text-[#EEF2EE]">
              {clearRoadCount} clear · <span className="text-[#A62828] dark:text-[#FCA5A5]">{floodRoadCount} flood</span>
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
              {roads.length} monitored approach corridors
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
              OSRM Live Route
            </div>
            <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-[#13342A] dark:text-[#EEF2EE]">
              {osrmRoute ? `${osrmRoute.distance_km} km` : 'Ready'}
            </div>
            <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
              {osrmRoute
                ? `~${osrmRoute.est_drive_min} min drive · plotted`
                : 'Select origin & compute below'}
            </div>
          </div>
        </div>

        {/* Location Search Bar + History */}
        <div ref={searchWrapRef} className="relative max-w-3xl">
          <div className="flex items-center bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl focus-within:border-[#183D32] dark:focus-within:border-[#A8B9A0] transition-colors">
            <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] ml-4 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchDropdownOpen(false);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (localMatches.shelters.length > 0) {
                    handleSelectShelterOnMap(localMatches.shelters[0]);
                    setSearchDropdownOpen(false);
                  } else if (searchResults.length > 0) {
                    handleSelectNominatim(searchResults[0]);
                  } else if (localMatches.basins.length > 0) {
                    handleSelectBasin(localMatches.basins[0].id);
                    setSearchDropdownOpen(false);
                  }
                }
              }}
              placeholder="Search state, district, block, village, PIN code, shelter, river, or coordinates…"
              aria-label="Search locations across India"
              className="w-full px-3 py-3 text-sm bg-transparent text-[#242824] dark:text-[#EEF2EE] placeholder:text-[#7E877E] dark:placeholder:text-[#75857A] focus:outline-none"
            />
            {searchLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-[#183D32] dark:text-[#A8B9A0] mr-3 shrink-0" />
            )}
            {searchQuery && !searchLoading && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                aria-label="Clear search"
                className="p-2 mr-1.5 text-[#525B54] hover:text-[#183D32] dark:hover:text-[#EEF2EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchDropdownOpen &&
            (searchResults.length > 0 ||
              localMatches.shelters.length > 0 ||
              localMatches.basins.length > 0 ||
              searchError ||
              (searchQuery.trim().length < 2 && searchHistory.length > 0)) && (
              <div className="absolute left-0 right-0 top-full mt-2 z-30 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl shadow-lg max-h-[380px] overflow-y-auto divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
                {searchQuery.trim().length < 2 && searchHistory.length > 0 && (
                  <div className="p-3">
                    <div className="flex items-center justify-between px-2 pb-1.5 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                      <span className="flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5" />
                        Recent Searches
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          clearSearchHistory();
                          setSearchHistory([]);
                        }}
                        className="hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    {searchHistory.map((item, idx) => (
                      <button
                        key={`${item.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          setFlyTarget({ lat: item.lat, lng: item.lng, zoom: 12, nonce: Date.now() });
                          setOriginPoint({ lat: item.lat, lng: item.lng, label: item.label });
                          setSearchQuery(item.label);
                          setSearchDropdownOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center justify-between gap-3 text-xs cursor-pointer"
                      >
                        <span className="text-[#242824] dark:text-[#EEF2EE] font-medium truncate">
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#525B54] dark:text-[#96A69A] shrink-0">
                          {item.lat.toFixed(2)}, {item.lng.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {localMatches.shelters.length > 0 && (
                  <div className="p-2">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                      Shelters &amp; Medical References
                    </div>
                    {localMatches.shelters.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          handleSelectShelterOnMap(s);
                          setSearchDropdownOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center justify-between gap-3 text-xs cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#183D32] dark:text-[#EEF2EE] truncate">
                            {s.name}
                          </div>
                          <div className="text-[#525B54] dark:text-[#96A69A] truncate">
                            {s.district}, {s.state} · {s.kind}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-[#525B54] dark:text-[#96A69A] shrink-0">
                          {s.lat.toFixed(3)}, {s.lng.toFixed(3)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {localMatches.basins.length > 0 && (
                  <div className="p-2">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                      River Basins
                    </div>
                    {localMatches.basins.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          handleSelectBasin(b.id);
                          setSearchDropdownOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center justify-between gap-3 text-xs cursor-pointer"
                      >
                        <span className="font-medium text-[#183D32] dark:text-[#EEF2EE]">
                          {b.label} — {b.stateLabel}
                        </span>
                        <span className="text-[#525B54] dark:text-[#96A69A]">Jump to basin</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchError && (
                  <div className="p-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
                    {searchError}
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className="p-2">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                      OpenStreetMap Nominatim (India)
                    </div>
                    {searchResults.map((res) => (
                      <button
                        key={res.place_id}
                        type="button"
                        onClick={() => handleSelectNominatim(res)}
                        className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] space-y-0.5 text-xs cursor-pointer"
                      >
                        <div className="font-medium text-[#242824] dark:text-[#EEF2EE] line-clamp-1">
                          {res.display_name}
                        </div>
                        <div className="font-mono tabular-nums text-[#525B54] dark:text-[#96A69A]">
                          {Number(res.lat).toFixed(5)}° N, {Number(res.lon).toFixed(5)}° E
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Region / River Basin Quick Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_BASINS.map((basin) => {
              const active = basin.id === selectedBasinId;
              return (
                <button
                  key={basin.id}
                  type="button"
                  onClick={() => handleSelectBasin(basin.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                      : 'bg-white dark:bg-[#16221C] text-[#242824] dark:text-[#C5D1C7] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                  }`}
                >
                  {basin.label}
                  <span className={active ? 'text-[#A8B9A0] ml-1.5' : 'text-[#7E877E] ml-1.5'}>
                    {basin.stateLabel}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong className="text-[#183D32] dark:text-[#EEF2EE]">{selectedBasin.label}:</strong>{' '}
              {selectedBasin.coverageNote}
            </span>
          </p>
        </div>

        {/* GPS Feedback & Safety Notice */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#FFFBEB] dark:bg-[#2A2211] border border-[#FDE68A] dark:border-[#5C491D] text-xs text-[#92400E] dark:text-[#FCD34D]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Evacuation Safety Notice:</strong> Road conditions and shelter occupancy in
              this preview include prototype demonstration records. Never treat unverified or
              unreported roads as safe — follow local disaster-management authorities and call{' '}
              <strong className="font-mono">112</strong> / <strong className="font-mono">1077</strong>{' '}
              in emergencies.
            </p>
          </div>
        </div>

        {gpsMessage && (
          <div
            className={`px-4 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
              gpsStatus === 'granted'
                ? 'bg-[#F0FDF4] dark:bg-[#13261B] border-[#BBF7D0] dark:border-[#245238] text-[#166534] dark:text-[#86EFAC]'
                : gpsStatus === 'denied' || gpsStatus === 'unavailable'
                ? 'bg-[#FEF2F2] dark:bg-[#321616] border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]'
                : 'bg-[#F0EDE5] dark:bg-[#16221C] border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#C5D1C7]'
            }`}
          >
            <span className="font-mono tabular-nums">{gpsMessage}</span>
            <button
              type="button"
              onClick={() => setGpsMessage(null)}
              aria-label="Dismiss location notice"
              className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* 2. MAIN: LARGE INTERACTIVE INDIA GIS MAP + SIDEBAR */}
      <section ref={mapSectionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          <SafeRoutingGISMap
            baseMap={baseMap}
            showRivers={showRivers}
            showFloodRisk={showFloodRisk}
            showRoadConditions={showRoadConditions}
            showShelters={showShelters}
            showRainfall={showRainfall}
            shelters={shelters}
            roads={roads}
            selectedShelterId={activeShelterId}
            selectedRoadId={selectedRoadId}
            originPoint={originPoint}
            destinationShelter={destinationShelter}
            routeAssessment={routeAssessment}
            osrmRouteCoords={osrmRoute?.coordinates ?? null}
            osrmRouteMeta={
              osrmRoute
                ? {
                    label: osrmRoute.target_shelter?.name || 'Elevated Shelter',
                    provider: `${osrmRoute.distance_km} km · ${osrmRoute.provider}`,
                    isFallback: osrmRoute.sourceState === 'fallback',
                  }
                : null
            }
            onClearOsrmRoute={() => setOsrmRoute(null)}
            flyTarget={flyTarget}
            userGpsPoint={userGps}
            gpsRadiusKm={userGps && gpsRadiusKm > 0 ? gpsRadiusKm : null}
            onRiversLoaded={setRivers}
            onSelectShelter={handleSelectShelterOnMap}
            onSelectRoad={handleSelectRoadOnMap}
            onMapClick={handleMapClick}
            onZoomChange={setMapZoom}
            onLocateClick={() => requestUserLocation(false)}
            locating={gpsStatus === 'locating'}
            onRainfallStatusChange={setRainfallStatus}
            heightClass="h-[500px] sm:h-[600px]"
          />

          {/* Compact Map Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#525B54] dark:text-[#A8B9A0] px-1">
            <span>
              Click any point on the map to inspect coordinates &amp; nearest river. Click clusters to expand shelters.
            </span>
            <span className="font-mono tabular-nums">
              Origin: {originPoint.lat.toFixed(4)}° N, {originPoint.lng.toFixed(4)}° E
            </span>
          </div>
        </div>

        {/* MAP SIDEBAR */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Layer Selector */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                <Layers className="w-4 h-4" />
                Map Layers
              </div>
              {rainfallStatus && (
                <span className="text-[11px] font-mono text-[#166534] dark:text-[#86EFAC]">
                  {rainfallStatus}
                </span>
              )}
            </div>

            <div className="p-4 space-y-4">
              {/* Base map segmented buttons */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                  Base Map
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F0EDE5] dark:bg-[#101915] rounded-lg">
                  {(['standard', 'satellite', 'terrain'] as RoutingBaseMap[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBaseMap(mode)}
                      className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        baseMap === mode
                          ? 'bg-white dark:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                          : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-[#EEF2EE]'
                      }`}
                    >
                      {mode === 'standard' ? 'Standard' : mode === 'satellite' ? 'Satellite' : 'Terrain'}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                  {ROUTING_LAYERS.find((l) => l.id === baseMap)?.sourceNote}
                </div>
              </div>

              {/* Independent Overlay Toggles */}
              <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
                {[
                  { id: 'rivers', label: 'River Network', checked: showRivers, set: setShowRivers },
                  { id: 'floodRisk', label: 'Flood Risk Zones', checked: showFloodRisk, set: setShowFloodRisk },
                  { id: 'roadConditions', label: 'Reported Road Conditions', checked: showRoadConditions, set: setShowRoadConditions },
                  { id: 'shelters', label: 'Emergency Shelters', checked: showShelters, set: setShowShelters },
                  { id: 'rainfall', label: 'Rainfall Information', checked: showRainfall, set: setShowRainfall },
                ].map((ov) => {
                  const meta = ROUTING_LAYERS.find((l) => l.id === ov.id)!;
                  return (
                    <label
                      key={ov.id}
                      className="flex items-start justify-between gap-3 py-2.5 cursor-pointer select-none"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#242824] dark:text-[#EEF2EE]">
                          {ov.label}
                        </div>
                        <div className={`text-[10.5px] font-semibold mt-0.5 ${TRANSPARENCY_BADGE_STYLES[meta.provenance]}`}>
                          {meta.provenance}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={ov.checked}
                        onChange={(e) => ov.set(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#183D32] shrink-0 cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Location / Road Segment Inspector */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-3">
            <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              {selectedRoad
                ? 'Selected Road Segment'
                : selectedMapPoint
                ? 'Selected Map Location'
                : 'Map Selection Inspector'}
            </div>

            {selectedRoad ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">
                    {selectedRoad.name}
                  </div>
                  <span className={`font-semibold shrink-0 ${ROAD_STATUS_META[selectedRoad.status].textClass}`}>
                    {selectedRoad.status}
                  </span>
                </div>
                <div className="text-[#525B54] dark:text-[#C5D1C7]">{selectedRoad.location}</div>
                <p className="text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                  {selectedRoad.note}
                </p>
                <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-1 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                  <div>Source: <strong className="text-[#242824] dark:text-[#EEF2EE]">{selectedRoad.source}</strong></div>
                  <div>Last Verification: <strong className="text-[#242824] dark:text-[#EEF2EE]">{selectedRoad.lastVerified}</strong></div>
                  <div>Status: <span className={`font-semibold ${TRANSPARENCY_BADGE_STYLES[selectedRoad.provenance]}`}>{selectedRoad.provenance}</span></div>
                </div>
                {canModerate && (
                  <div className="pt-2 border-t border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap gap-1.5">
                    {(['Verified Clear', 'Caution', 'Flood-Affected', 'Unverified'] as RoadStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleUpdateRoadStatus(selectedRoad.id, st)}
                        className={`px-2 py-1 text-[10.5px] font-medium rounded border cursor-pointer ${
                          selectedRoad.status === st
                            ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                            : 'bg-[#F0EDE5] dark:bg-[#101915] text-[#242824] dark:text-[#C5D1C7] border-[#E7E8E1] dark:border-[#24362D]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : selectedMapPoint ? (
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">
                  {selectedMapPoint.label}
                </div>
                <div className="text-[#525B54] dark:text-[#C5D1C7]">
                  {selectedMapPoint.block} · {selectedMapPoint.district} · {selectedMapPoint.state}
                </div>
                <div className="font-mono tabular-nums text-[#525B54] dark:text-[#A8B9A0]">
                  {selectedMapPoint.lat.toFixed(5)}° N, {selectedMapPoint.lng.toFixed(5)}° E
                </div>
                {selectedMapPoint.nearestRiver && (
                  <div className="text-[#183D32] dark:text-[#A8D1B5]">
                    Nearest major river: <strong>{selectedMapPoint.nearestRiver}</strong> ({selectedMapPoint.nearestRiverKm?.toFixed(1)} km)
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setOriginPoint({
                      lat: selectedMapPoint.lat,
                      lng: selectedMapPoint.lng,
                      label: selectedMapPoint.label,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] transition-colors cursor-pointer"
                >
                  Use as Route Origin
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                Click any road segment, shelter marker, or point on the India map to inspect
                coordinates, nearest river, and verification details.
              </p>
            )}
          </div>

          {/* Route Condition Legend */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Route &amp; Marker Legend
            </div>
            <div className="grid grid-cols-1 gap-2 text-xs text-[#242824] dark:text-[#C5D1C7]">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-1 rounded-sm bg-[#175132] shrink-0" aria-hidden="true" />
                <span>Verified Clear</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-1 rounded-sm bg-[#7D5312] shrink-0" aria-hidden="true" />
                <span>Caution / Restricted</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-1 rounded-sm bg-[#A62828] shrink-0" aria-hidden="true" />
                <span>Reported Flood-Affected</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-6 border-t-2 border-dashed border-[#52606D] shrink-0" aria-hidden="true" />
                <span>Unverified (never assume safe)</span>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <span className="w-6 h-1 rounded-sm bg-[#13342A] shrink-0" aria-hidden="true" />
                <span>Live OSRM Road Route (computed below)</span>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <span className="w-3.5 h-3.5 rounded-full bg-[#183D32] border-2 border-[#FAFAF7] shadow-xs shrink-0" aria-hidden="true" />
                <span>Designated Emergency Shelter</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#1D4ED8] border-2 border-[#FAFAF7] shadow-xs shrink-0" aria-hidden="true" />
                <span>Medical Facility Reference</span>
              </div>
            </div>
          </div>
        </aside>
      </section>

      {/* 3. SAFE SHELTER DIRECTORY & ROAD CONDITIONS */}
      <section ref={directorySectionRef} id="shelter-directory" className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Find Emergency Shelters
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7]">
              Unavailable capacity, elevation, contact, or facility fields are shown explicitly as
              &ldquo;Not Available&rdquo; — never fabricated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2.5 text-sm font-medium rounded-md border border-[#E2E2DC] dark:border-[#2E4539] bg-white dark:bg-[#141E19] text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => requestUserLocation(true)}
              className="px-4 py-2.5 text-sm font-medium rounded-md bg-[#13342A] text-[#F6F6F2] hover:bg-[#1E4A3D] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-4 h-4" />
              Find Nearby Shelters
            </button>
            <select
              value={gpsRadiusKm}
              onChange={(e) => setGpsRadiusKm(Number(e.target.value))}
              aria-label="Search radius"
              className="px-3 py-2.5 text-sm rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] text-[#242824] dark:text-[#EEF2EE]"
            >
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  {km === 0 ? 'All India' : `Within ${km} km`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Directory Switcher + Search + Filter Buttons */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F0EDE5] dark:bg-[#16221C] rounded-lg">
              <button
                type="button"
                onClick={() => setDirectoryView('shelters')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  directoryView === 'shelters'
                    ? 'bg-white dark:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                    : 'text-[#525B54] dark:text-[#A8B9A0]'
                }`}
              >
                Shelters &amp; Medical ({filteredShelters.length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryView('roads')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  directoryView === 'roads'
                    ? 'bg-white dark:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                    : 'text-[#525B54] dark:text-[#A8B9A0]'
                }`}
              >
                Road Conditions ({roads.length})
              </button>
            </div>

            {directoryView === 'shelters' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'All Listings' },
                  { id: 'verified', label: 'Verified Shelters' },
                  { id: 'medical', label: 'Medical Facilities' },
                  { id: 'high-ground', label: 'High-Ground' },
                  { id: 'available', label: 'Available Capacity' },
                  { id: 'nearest', label: 'Nearest Shelters' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setShelterFilter(f.id as ShelterFilterId)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      shelterFilter === f.id
                        ? 'bg-[#E8F0E7] dark:bg-[#1F352A] border-[#183D32]/30 dark:border-[#A8B9A0]/40 text-[#183D32] dark:text-[#EEF2EE]'
                        : 'bg-white dark:bg-[#16221C] border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {directoryView === 'shelters' && (
            <div className="relative w-full xl:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder="Filter by name, district, state…"
                aria-label="Filter shelter directory"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] text-[#242824] dark:text-[#EEF2EE]"
              />
            </div>
          )}
        </div>

        {directoryView === 'shelters' ? (
          filteredShelters.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] text-center space-y-2">
              <Building2 className="w-6 h-6 mx-auto text-[#525B54] dark:text-[#A8B9A0]" />
              <div className="text-sm font-medium text-[#183D32] dark:text-[#EEF2EE]">
                No shelter listings match the active filters
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] max-w-md mx-auto">
                {shelterFilter === 'verified'
                  ? 'No officially connected verified shelters exist in this preview yet. Switch to All Listings or update status under an authorized role.'
                  : 'Try expanding the search radius or clearing your filter criteria.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setShelterFilter('all');
                  setDirectoryQuery('');
                }}
                className="mt-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredShelters.map(({ shelter: s, distanceKm }) => {
                const availCount =
                  s.capacity !== null && s.occupied !== null
                    ? Math.max(0, s.capacity - s.occupied)
                    : null;
                const availableFacilities = FACILITY_LABELS.filter(
                  (f) => s.facilities[f.key] === 'Available'
                ).map((f) => f.label);

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActiveShelterId(s.id);
                      setDrawerShelterId(s.id);
                    }}
                    className="group text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#183D32]/50 dark:hover:border-[#A8B9A0]/50 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                        <span>{s.kind}</span>
                        <span className={`font-semibold ${TRANSPARENCY_BADGE_STYLES[s.provenance]}`}>
                          {s.provenance}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug group-hover:underline">
                        {s.name}
                      </h3>
                      <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                        {s.district}, {s.state}
                      </p>
                      <div className="text-[11px] font-mono tabular-nums text-[#525B54] dark:text-[#96A69A]">
                        {s.lat.toFixed(4)}° N, {s.lng.toFixed(4)}° E
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{distanceKm.toFixed(1)} km</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-[#E7E8E1] dark:border-[#24362D] text-xs">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">Elevation</div>
                          <div className="font-mono tabular-nums font-medium text-[#242824] dark:text-[#EEF2EE]">
                            {s.elevationM !== null ? `${s.elevationM} m` : 'Not Available'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">Capacity</div>
                          <div className="font-mono tabular-nums font-medium text-[#242824] dark:text-[#EEF2EE]">
                            {availCount !== null && s.capacity !== null
                              ? `${s.occupied}/${s.capacity} (${availCount} open)`
                              : 'Not Available'}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-[#525B54] dark:text-[#C5D1C7] truncate">
                        {availableFacilities.length > 0
                          ? availableFacilities.join(' · ')
                          : 'Facilities: Not Available'}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#96A69A]">
                        <span className="flex items-center gap-1 truncate font-mono tabular-nums">
                          <Phone className="w-3 h-3 shrink-0" />
                          {s.contact || 'Not Available'}
                        </span>
                        <span className="shrink-0 font-medium text-[#183D32] dark:text-[#A8B9A0] flex items-center gap-0.5">
                          Details <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-[#F0EDE5]/70 dark:bg-[#101915] border-b border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                <tr>
                  <th className="px-4 py-3 font-medium">Road Segment</th>
                  <th className="px-4 py-3 font-medium">Geographic Location</th>
                  <th className="px-4 py-3 font-medium">Reported Condition</th>
                  <th className="px-4 py-3 font-medium">Source &amp; Status</th>
                  <th className="px-4 py-3 font-medium">Last Verification</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E8E1] dark:divide-[#24362D]">
                {roads.map((road) => (
                  <tr key={road.id} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]">
                    <td className="px-4 py-3.5 font-medium text-[#242824] dark:text-[#EEF2EE]">
                      {road.name}
                      <div className="font-normal text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">
                        {road.note}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#525B54] dark:text-[#C5D1C7]">
                      {road.location}
                    </td>
                    <td className={`px-4 py-3.5 font-semibold whitespace-nowrap ${ROAD_STATUS_META[road.status].textClass}`}>
                      {ROAD_STATUS_META[road.status].label}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-[#242824] dark:text-[#C5D1C7]">{road.source}</div>
                      <div className={`text-[10.5px] font-semibold mt-0.5 ${TRANSPARENCY_BADGE_STYLES[road.provenance]}`}>
                        {road.provenance}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
                      {road.lastVerified}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectRoadOnMap(road);
                          mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="text-[#183D32] dark:text-[#A8B9A0] font-medium hover:underline cursor-pointer"
                      >
                        Show on Map
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. ROUTE RISK ASSESSMENT & ELEVATION INTELLIGENCE */}
      <section ref={routeSectionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        {/* Understand Your Route Conditions */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Understand Your Route Conditions
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Routes are never classified safe based on an absence of reports. Blocked or
              unverified corridors are flagged explicitly.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1">
                Starting Location
              </label>
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-[#242824] dark:text-[#EEF2EE] truncate">
                    {originPoint.label}
                  </div>
                  <div className="font-mono tabular-nums text-[#525B54] dark:text-[#96A69A]">
                    {originPoint.lat.toFixed(5)}° N, {originPoint.lng.toFixed(5)}° E
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => requestUserLocation(false)}
                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-[#E7E8E1] dark:border-[#2E4539] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] whitespace-nowrap cursor-pointer"
                >
                  Use GPS
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="dest-shelter-select"
                className="block text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1"
              >
                Destination Shelter / Medical Facility
              </label>
              <select
                id="dest-shelter-select"
                value={destShelterId}
                onChange={(e) => setDestShelterId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#EEF2EE]"
              >
                {shelters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.district}, {s.state})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1.5">
                Preferred Travel Mode
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {TRAVEL_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTravelMode(m)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      travelMode === m
                        ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#C5D1C7] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {routeAssessment && (
            <div className="mt-auto space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#525B54] dark:text-[#A8B9A0]">Assessment Status</div>
                <div
                  className={`text-sm font-semibold ${
                    routeAssessment.status === 'VERIFIED CLEAR'
                      ? 'text-[#15803D] dark:text-[#86EFAC]'
                      : routeAssessment.status === 'CAUTION'
                      ? 'text-[#B45309] dark:text-[#FCD34D]'
                      : routeAssessment.status === 'FLOOD-AFFECTED'
                      ? 'text-[#A62828] dark:text-[#FCA5A5]'
                      : 'text-[#52606D] dark:text-[#94A3B8]'
                  }`}
                >
                  {routeAssessment.status}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#E7E8E1] dark:border-[#24362D] text-xs">
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Est. Distance</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {routeAssessment.distanceKm.toFixed(2)} km
                  </div>
                </div>
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Est. Time</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {routeAssessment.estimatedMinutes !== null
                      ? `~${routeAssessment.estimatedMinutes} min`
                      : 'Not Available'}
                  </div>
                </div>
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Segments</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {routeAssessment.matchedRoads.length} linked
                  </div>
                </div>
              </div>

              <p
                className={`text-xs leading-relaxed p-3 rounded-lg border ${
                  routeAssessment.status === 'FLOOD-AFFECTED'
                    ? 'bg-[#FEF2F2] dark:bg-[#321616] border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]'
                    : routeAssessment.status === 'CAUTION'
                    ? 'bg-[#FFFBEB] dark:bg-[#2B2312] border-[#FDE68A] dark:border-[#5C491D] text-[#92400E] dark:text-[#FCD34D]'
                    : routeAssessment.status === 'UNVERIFIED'
                    ? 'bg-[#F0EDE5] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#C5D1C7]'
                    : 'bg-[#F0FDF4] dark:bg-[#13261B] border-[#BBF7D0] dark:border-[#245238] text-[#166534] dark:text-[#86EFAC]'
                }`}
              >
                {routeAssessment.summary}
              </p>

              {routeAssessment.hazards.length > 0 && (
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-[#242824] dark:text-[#EEF2EE]">
                    Known Hazards &amp; Caveats
                  </div>
                  <ul className="list-disc list-inside text-[#525B54] dark:text-[#C5D1C7] space-y-0.5">
                    {routeAssessment.hazards.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-[#525B54] dark:text-[#96A69A]">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {routeAssessment.lastUpdate}
                </span>
                <span className="font-mono">
                  {routeAssessment.floodAffectedSegments.length} flood-affected · {routeAssessment.unverifiedSegments.length} unverified
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Elevation & Terrain Intelligence (REAL Open-Meteo Copernicus GLO-90 90m DEM) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Elevation &amp; Terrain Intelligence
                </h2>
              </div>
              <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
                Live Copernicus GLO-90 (90m DEM) elevation profile via Open-Meteo Elevation API.
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-semibold text-[#166534] dark:text-[#86EFAC]">LIVE DATA</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchRealElevation()}
              disabled={elevationLoading}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-[#183D32] dark:text-[#EEF2EE] cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {elevationLoading ? 'Refreshing…' : 'Refresh DEM'}
            </button>
          </div>

          {elevationLoading && !elevationData ? (
            <div className="flex-1 min-h-[220px] flex items-center justify-center gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Sampling Copernicus 90m DEM terrain profile…
            </div>
          ) : elevationError ? (
            <div className="p-4 rounded-lg bg-[#FEF2F2] dark:bg-[#321616] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5]">
              {elevationError}
            </div>
          ) : elevationData ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-[#E7E8E1] dark:border-[#24362D] text-xs">
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Origin Elev.</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {elevationData.originElevationM} m
                  </div>
                </div>
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Dest. Elev.</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {elevationData.destinationElevationM !== null
                      ? `${elevationData.destinationElevationM} m`
                      : 'Not Available'}
                  </div>
                </div>
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Δ Elevation</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {elevationData.deltaM !== null
                      ? `${elevationData.deltaM > 0 ? '+' : ''}${elevationData.deltaM} m`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[#525B54] dark:text-[#96A69A]">Avg. Slope</div>
                  <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                    {elevationData.avgSlopePct !== null ? `${elevationData.avgSlopePct}%` : '—'}
                  </div>
                </div>
              </div>

              {/* Terrain Profile Chart */}
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={elevationData.profile} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="neerElevFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#183D32" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#183D32" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.5} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#525B54' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#525B54' }}
                      domain={['auto', 'auto']}
                      unit="m"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FAFAF7',
                        borderColor: '#E7E8E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#242824',
                      }}
                      formatter={(val: unknown) => [`${Number(val).toFixed(1)} m`, 'Elevation']}
                    />
                    <Area
                      type="monotone"
                      dataKey="elevationM"
                      stroke="#183D32"
                      strokeWidth={2}
                      fill="url(#neerElevFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* River proximity & nearby higher ground */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
                <div className="space-y-1">
                  <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
                    <Waves className="w-3.5 h-3.5" /> River Proximity
                  </div>
                  <p className="text-[#525B54] dark:text-[#C5D1C7]">
                    {elevationData.nearestRiverName
                      ? `${elevationData.nearestRiverName} (${elevationData.nearestRiverKm?.toFixed(1)} km from origin)`
                      : 'River proximity data loading…'}
                  </p>
                  <div className="text-[11px] text-[#525B54] dark:text-[#96A69A]">
                    Updated {elevationData.fetchedAt}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-1.5">
                    <Mountain className="w-3.5 h-3.5" /> Higher Points (~2 km radius)
                  </div>
                  <div className="font-mono tabular-nums text-[#525B54] dark:text-[#C5D1C7] space-y-0.5">
                    {elevationData.nearbyElevated.map((pt) => (
                      <div key={pt.direction} className="flex justify-between">
                        <span>{pt.direction} bearing</span>
                        <span>
                          {pt.elevationM} m ({pt.deltaFromOriginM >= 0 ? '+' : ''}
                          {pt.deltaFromOriginM} m)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-auto p-3 rounded-lg bg-[#F0EDE5] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                Higher elevation alone does <strong>not</strong> establish that a location is a
                designated emergency shelter or guaranteed safe area. Avoid steep slopes prone to
                landslides during intense rain.
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* 5. NEERNETRA MODULE INTEGRATION */}
      <section className="space-y-4 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Connected NeerNetra Modules
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              Evacuation context synchronized with forecasting, mapping, alerts, and response workflows.
            </p>
          </div>
          {basinRiskRecord && (
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
              {basinRiskRecord.name} demo status:{' '}
              <strong
                className={
                  basinRiskRecord.riskLevel === 'High'
                    ? 'text-[#A62828] dark:text-[#FCA5A5]'
                    : basinRiskRecord.riskLevel === 'Moderate'
                    ? 'text-[#7D5312] dark:text-[#FCD34D]'
                    : 'text-[#175132] dark:text-[#86EFAC]'
                }
              >
                {basinRiskRecord.riskLevel} Risk
              </strong>{' '}
              ({basinAlerts.length} active alert{basinAlerts.length === 1 ? '' : 's'})
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              target: 'prediction' as const,
              icon: BrainCircuit,
              title: 'AI Flood Prediction · Module 03',
              detail: basinRiskRecord
                ? `Review prototype forecast for ${basinRiskRecord.name} (${basinRiskRecord.rainfallMm24h} mm/24h snapshot).`
                : 'Inspect 1–72 hour flash-flood risk estimates.',
            },
            {
              target: 'map' as const,
              icon: MapIcon,
              title: 'Live Flood Map · Module 02',
              detail: 'Explore India river networks, Open-Meteo weather, and RainViewer radar layers.',
            },
            {
              target: 'alerts' as const,
              icon: Bell,
              title: 'Smart Alerts · Module 04',
              detail:
                basinAlerts.length > 0
                  ? `${basinAlerts[0].title}`
                  : 'No active prototype warnings cached for this basin.',
            },
            {
              target: 'sos' as const,
              icon: AlertOctagon,
              title: 'Emergency SOS · Module 06',
              detail: 'Dispatch urgent assistance with GPS coordinates and offline BLE mesh relay.',
            },
            {
              target: 'ndrf' as const,
              icon: Shield,
              title: 'NDRF Dashboard · Module 08',
              detail: 'Authorized responders can coordinate shelter verification and road condition updates.',
            },
            {
              target: 'resources' as const,
              icon: BookOpen,
              title: 'Resources & Safety · Module 13',
              detail: 'Access before, during, and after flood preparedness checklists and helplines.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.target}
                type="button"
                onClick={() => setActiveModule(card.target)}
                className="text-left p-4 rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#183D32]/50 dark:hover:border-[#A8B9A0]/50 transition-colors space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    {card.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                  {card.detail}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live OSRM Road Routing Card — synced bidirectionally with MapLibre */}
      <LiveOsrmRouteCard
        originPoint={originPoint}
        shelters={shelters}
        selectedShelterId={destShelterId}
        onSelectShelterId={setDestShelterId}
        onOriginChange={setOriginPoint}
        onRouteComputed={setOsrmRoute}
        onShowOnMap={() =>
          mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      />

      {/* Documentary Field Reference Strip */}
      <section className="space-y-4 pt-4 border-t border-[#E2E2DC] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
            Field Evacuation &amp; Terrain Context
          </h2>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Real-world reference imagery illustrating elevated relief staging, gauge monitoring, and braided river basin topography.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              img: PHOTO_ASSETS.evacShelter,
              title: 'Elevated Flood Relief Centres',
              caption: 'Multi-purpose community shelters sited above historical high-flood marks with potable water and dry ration staging.',
              tag: 'Shelter Staging',
            },
            {
              img: PHOTO_ASSETS.fieldGauge,
              title: 'Riverbank & Stage Telemetry',
              caption: 'Approach roads near embankments are tagged Flood-Affected whenever water crosses warning markers or drains back up.',
              tag: 'Corridor Screening',
            },
            {
              img: PHOTO_ASSETS.brahmaputraAerial,
              title: 'Active Basin Floodplain',
              caption: 'Braided alluvial corridors like the Brahmaputra and Kosi shift rapidly during monsoon peaks — always cross-check DEM elevation.',
              tag: 'Terrain Profile',
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-lg overflow-hidden border border-[#E2E2DC] dark:border-[#24362D] bg-white dark:bg-[#141E19] flex flex-col"
            >
              <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E2E2DC] dark:border-[#24362D]">
                <SafeImage
                  src={item.img}
                  alt={item.title}
                  className="w-full h-full object-cover"
                  fallbackTitle={item.title}
                />
              </div>
              <div className="p-4 space-y-1.5 flex-1">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
                  {item.tag}
                </div>
                <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#EEF2EE]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                  {item.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. DATA TRANSPARENCY & CLOSING */}
      <section className="space-y-5 pt-4 border-t border-[#E7E8E1] dark:border-[#24362D]">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Data Transparency &amp; Information Status
          </h2>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] max-w-3xl leading-relaxed">
            This platform integrates live OpenStreetMap tiles, Nominatim geocoding, RainViewer
            precipitation radar, Open-Meteo Copernicus GLO-90 elevation DEM, OSRM live road
            routing via <code className="font-mono">/api/v1/routing/safe-path</code>, and bundled
            open GeoJSON boundaries backed by SQLite shelter records. Official CWC/SDMA live gauge
            feeds can be attached through the active webhook endpoints.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {TRANSPARENCY_DEFINITIONS.map((item) => (
            <div
              key={item.status}
              className="p-3.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] space-y-1 text-xs"
            >
              <div className={`font-semibold tracking-wide ${item.colorClass}`}>{item.status}</div>
              <p className="text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{item.meaning}</p>
            </div>
          ))}
        </div>

        <div className="pt-6 pb-2 text-center space-y-1.5 border-t border-[#E7E8E1] dark:border-[#24362D]">
          <p className="font-display text-lg sm:text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Find Designated Shelters. Understand Geographic Risks. Stay Informed.
          </p>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            NeerNetra · Predict. Protect. Prepare. · Team CipherNova · Offline target: 1,200+ pre-bundled vector map tiles (Citizen APK)
          </p>
        </div>
      </section>

      {/* Shelter Detail Slide-over Panel */}
      <ShelterDetailPanel
        shelter={drawerShelter}
        distanceKm={
          drawerShelter
            ? haversineKm(
                distanceReferencePoint.lat,
                distanceReferencePoint.lng,
                drawerShelter.lat,
                drawerShelter.lng
              )
            : null
        }
        onClose={() => setDrawerShelterId(null)}
        onViewOnMap={handleViewOnMapFromDrawer}
        onAssessRoute={handleAssessRouteFromDrawer}
        onUpdateShelterVerification={handleUpdateShelterVerification}
        onUpdateShelterOccupancy={handleUpdateShelterOccupancy}
      />
    </div>
  );
};
