import React, { useEffect, useState } from 'react';
import {
  Navigation,
  Loader2,
  MapPin,
  Clock,
  Route,
  LocateFixed,
  CheckCircle2,
  X,
  Map as MapIcon,
} from 'lucide-react';
import { apiRequest, type OsrmRoutePayload } from '../data/apiClient';
import { usePlatform } from '../context/PlatformContext';
import type { EnhancedShelter } from '../data/safeRoutingData';

interface LiveOsrmRouteCardProps {
  originPoint?: { lat: number; lng: number; label: string };
  shelters?: EnhancedShelter[];
  selectedShelterId?: string;
  onSelectShelterId?: (id: string) => void;
  onOriginChange?: (pt: { lat: number; lng: number; label: string }) => void;
  onRouteComputed?: (payload: OsrmRoutePayload | null) => void;
  onShowOnMap?: () => void;
}

export const LiveOsrmRouteCard: React.FC<LiveOsrmRouteCardProps> = ({
  originPoint,
  shelters = [],
  selectedShelterId,
  onSelectShelterId,
  onOriginChange,
  onRouteComputed,
  onShowOnMap,
}) => {
  const { basins, selectedBasinId, backendStatus } = usePlatform();
  const activeBasin = basins.find((b) => b.id === selectedBasinId) || basins[0];

  const [lat, setLat] = useState(
    originPoint ? originPoint.lat.toFixed(4) : String(activeBasin.coordinates[0])
  );
  const [lng, setLng] = useState(
    originPoint ? originPoint.lng.toFixed(4) : String(activeBasin.coordinates[1])
  );
  const [targetMode, setTargetMode] = useState<string>('auto');
  const [loading, setLoading] = useState(false);
  const [route, setRoute] = useState<OsrmRoutePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync lat/lng inputs when user clicks map, selects a basin, or searches a place
  useEffect(() => {
    if (originPoint) {
      setLat(originPoint.lat.toFixed(4));
      setLng(originPoint.lng.toFixed(4));
    }
  }, [originPoint?.lat, originPoint?.lng]);

  // Keep destination aligned when parent picks a shelter explicitly
  useEffect(() => {
    if (selectedShelterId && targetMode !== 'auto' && selectedShelterId !== targetMode) {
      setTargetMode(selectedShelterId);
    }
  }, [selectedShelterId, targetMode]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5));
        const nextLng = Number(pos.coords.longitude.toFixed(5));
        setLat(nextLat.toFixed(4));
        setLng(nextLng.toFixed(4));
        setError(null);
        onOriginChange?.({ lat: nextLat, lng: nextLng, label: 'Your Live GPS Position' });
      },
      (err) => setError(err.message || 'Location permission denied.')
    );
  };

  const computeRoute = async () => {
    const fLat = Number(lat);
    const fLng = Number(lng);
    if (!Number.isFinite(fLat) || !Number.isFinite(fLng) || fLat < -90 || fLat > 90 || fLng < -180 || fLng > 180) {
      setError('Enter valid numeric Latitude (-90 to 90) and Longitude (-180 to 180).');
      return;
    }

    setLoading(true);
    setError(null);

    const chosenShelter =
      targetMode !== 'auto' ? shelters.find((s) => s.id === targetMode) || null : null;

    const params = new URLSearchParams({
      fromLat: fLat.toFixed(5),
      fromLng: fLng.toFixed(5),
    });
    if (chosenShelter) {
      params.set('toLat', chosenShelter.lat.toFixed(5));
      params.set('toLng', chosenShelter.lng.toFixed(5));
      params.set('shelterId', chosenShelter.id);
    }

    if (backendStatus === 'online') {
      const res = await apiRequest<OsrmRoutePayload>(
        `/api/v1/routing/safe-path?${params.toString()}`,
        { timeoutMs: 9000 }
      );
      if (res.ok && res.data) {
        const enriched: OsrmRoutePayload = {
          ...res.data,
          target_shelter:
            res.data.target_shelter ||
            (chosenShelter
              ? {
                  id: chosenShelter.id,
                  name: chosenShelter.name,
                  district: `${chosenShelter.district}, ${chosenShelter.state}`,
                  elevationM: chosenShelter.elevationM ?? 0,
                  lat: chosenShelter.lat,
                  lng: chosenShelter.lng,
                }
              : null),
        };
        setRoute(enriched);
        onRouteComputed?.(enriched);
        if (enriched.target_shelter?.id) {
          onSelectShelterId?.(enriched.target_shelter.id);
        }
        setLoading(false);
        return;
      }
    }

    // Direct browser OSRM fallback for offline/static deployments
    try {
      const sheltersMod = await import('../data/neernetraData');
      const pool = shelters.length > 0 ? shelters : sheltersMod.INITIAL_SHELTERS.map((s) => ({
        id: s.id,
        name: s.name,
        district: s.district,
        state: '',
        elevationM: s.elevationM,
        lat: s.lat,
        lng: s.lng,
      }));
      const haversine = (a: number, b: number, c: number, d: number) => {
        const R = 6371;
        const dLat = ((c - a) * Math.PI) / 180;
        const dLng = ((d - b) * Math.PI) / 180;
        const x =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((a * Math.PI) / 180) * Math.cos((c * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
      };
      const nearest =
        chosenShelter ||
        [...pool].sort(
          (s1, s2) => haversine(fLat, fLng, s1.lat, s1.lng) - haversine(fLat, fLng, s2.lat, s2.lng)
        )[0];
      const toLat = nearest ? nearest.lat : activeBasin.coordinates[0];
      const toLng = nearest ? nearest.lng : activeBasin.coordinates[1];
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fLng.toFixed(5)},${fLat.toFixed(5)};${toLng.toFixed(5)},${toLat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;
      const r = await fetch(osrmUrl);
      if (!r.ok) throw new Error('OSRM unreachable');
      const json = await r.json();
      const rt = json.routes?.[0];
      if (!rt) throw new Error('No road route returned');
      const payload: OsrmRoutePayload = {
        route_status: 'CLEAR_ROAD_ROUTE',
        distance_km: Number(((rt.distance || 0) / 1000).toFixed(2)),
        est_drive_min: Math.max(1, Math.round((rt.duration || 0) / 60)),
        est_walk_min: Math.max(2, Math.round((((rt.distance || 0) / 1000) / 4.5) * 60)),
        coordinates: (rt.geometry?.coordinates || []).map(([lngPt, latPt]: [number, number]) => [
          latPt,
          lngPt,
        ]),
        steps: (rt.legs?.[0]?.steps || [])
          .slice(0, 8)
          .map((s: { maneuver?: { type?: string }; name?: string; distance?: number }) => ({
            instruction: `${s.maneuver?.type || 'Continue'} ${s.name || ''}`.trim(),
            distanceM: Math.round(s.distance || 0),
          })),
        provider: 'OSRM Live Road Graph',
        sourceState: 'live',
        latencyMs: 0,
        target_shelter: nearest
          ? {
              id: nearest.id,
              name: nearest.name,
              district: nearest.district,
              elevationM: nearest.elevationM ?? 0,
              lat: nearest.lat,
              lng: nearest.lng,
            }
          : null,
      };
      setRoute(payload);
      onRouteComputed?.(payload);
      if (payload.target_shelter?.id) {
        onSelectShelterId?.(payload.target_shelter.id);
      }
    } catch {
      setError('Live road routing service is temporarily unreachable. Check connectivity and retry.');
    }
    setLoading(false);
  };

  const clearRoute = () => {
    setRoute(null);
    setError(null);
    onRouteComputed?.(null);
  };

  return (
    <section
      id="osrm-live-routing"
      className="rounded-lg bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[10.5px] font-mono font-medium uppercase tracking-[0.12em] text-[#0B6A88] dark:text-[#7DD3FC] inline-flex items-center gap-1.5">
            <Route className="w-3.5 h-3.5" />
            OSRM Live Road Graph · {backendStatus === 'online' ? 'SQLite Shelters Synced' : 'Browser Fallback'}
          </div>
          <h3 className="font-display text-2xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
            Compute Live Road Route to Elevated Shelter
          </h3>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Calculates real turn-by-turn road geometry and plots the polyline directly onto the map above.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          className="px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-medium text-[#13342A] dark:text-[#DCE5DD] hover:bg-[#F6F6F2] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Use GPS
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1] space-y-1">
          <span>Origin Latitude</span>
          <input
            type="text"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            className="w-full h-9 px-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-mono tabular-nums text-[#13342A] dark:text-[#EEF2EE]"
          />
        </label>
        <label className="text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1] space-y-1">
          <span>Origin Longitude</span>
          <input
            type="text"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            className="w-full h-9 px-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-xs font-mono tabular-nums text-[#13342A] dark:text-[#EEF2EE]"
          />
        </label>
        <label className="text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1] space-y-1">
          <span>Destination</span>
          <select
            value={targetMode}
            onChange={(e) => {
              setTargetMode(e.target.value);
              if (e.target.value !== 'auto') {
                onSelectShelterId?.(e.target.value);
              }
            }}
            className="w-full h-9 px-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#2A3F34] text-xs text-[#13342A] dark:text-[#EEF2EE]"
          >
            <option value="auto">Nearest Elevated Shelter (Auto)</option>
            {shelters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.district})
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void computeRoute()}
            className="flex-1 h-9 px-4 rounded-md bg-[#13342A] hover:bg-[#1D4B3D] disabled:opacity-60 text-[#F6F6F2] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            Compute Live Route
          </button>
          {route && (
            <button
              type="button"
              onClick={clearRoute}
              title="Clear plotted route"
              aria-label="Clear plotted route"
              className="h-9 w-9 shrink-0 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] flex items-center justify-center text-[#525B54] hover:bg-[#F6F6F2] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="text-xs text-[#A62828] dark:text-[#FCA5A5] bg-[#FBF2F2] dark:bg-[#2F1616] border border-[#E5BABA] dark:border-[#7F1D1D] rounded-md px-3 py-2">
          {error}
        </div>
      )}

      {route && (
        <div className="rounded-md border border-[#E2E2DC] dark:border-[#24362D] bg-[#F6F6F2] dark:bg-[#0E1512] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#13342A] dark:text-[#EEF2EE]">
              <MapPin className="w-4 h-4 text-[#175132] dark:text-[#86EFAC]" />
              <span>{route.target_shelter?.name || 'Elevated Shelter'}</span>
              {route.target_shelter?.elevationM ? (
                <span className="text-[11px] font-mono text-[#525B54] dark:text-[#9CB0A1]">
                  ({route.target_shelter.elevationM}m MSL)
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm text-[10.5px] font-mono font-medium bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]">
                {route.provider}
                {route.latencyMs > 0 ? ` · ${route.latencyMs}ms` : ''}
              </span>
              {onShowOnMap && (
                <button
                  type="button"
                  onClick={onShowOnMap}
                  className="px-2.5 py-1 rounded-md border border-[#13342A]/25 dark:border-[#6EA888]/35 bg-white dark:bg-[#141E19] text-[11px] font-medium text-[#13342A] dark:text-[#EEF2EE] inline-flex items-center gap-1 hover:bg-[#E9F3EC] dark:hover:bg-[#1F352A] cursor-pointer"
                >
                  <MapIcon className="w-3 h-3" />
                  View on Map
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10.5px] text-[#525B54] dark:text-[#8EA292]">Road Distance</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                {route.distance_km} km
              </div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10.5px] text-[#525B54] dark:text-[#8EA292]">Drive ETA</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#13342A] dark:text-[#EEF2EE] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {route.est_drive_min} min
              </div>
            </div>
            <div className="rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10.5px] text-[#525B54] dark:text-[#8EA292]">Walk ETA</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                {route.est_walk_min} min
              </div>
            </div>
          </div>

          {route.steps.length > 0 && (
            <ul className="space-y-1.5 text-[11.5px] text-[#39423B] dark:text-[#C5D1C7] pt-1 border-t border-[#E2E2DC] dark:border-[#24362D]">
              {route.steps.slice(0, 6).map((st, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-[#175132] dark:text-[#86EFAC] shrink-0" />
                    <span className="capitalize">{st.instruction}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[10.5px] text-[#525B54] dark:text-[#8EA292] shrink-0">
                    {st.distanceM} m
                  </span>
                </li>
              ))}
            </ul>
          )}

          {route.sourceState === 'fallback' && (
            <p className="text-[11px] text-[#7D5312] dark:text-[#FCD34D]">
              OSRM road graph unreachable — showing straight-line geodesic estimate instead. Confirm ground passability with local authorities.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
