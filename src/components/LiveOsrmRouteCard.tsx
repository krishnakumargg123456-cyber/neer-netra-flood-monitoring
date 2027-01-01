import React, { useState } from 'react';
import { Navigation, Loader2, MapPin, Clock, Route, LocateFixed, CheckCircle2 } from 'lucide-react';
import { apiRequest, type OsrmRoutePayload } from '../data/apiClient';
import { usePlatform } from '../context/PlatformContext';

export const LiveOsrmRouteCard: React.FC = () => {
  const { basins, selectedBasinId } = usePlatform();
  const activeBasin = basins.find((b) => b.id === selectedBasinId) || basins[0];

  const [lat, setLat] = useState(String(activeBasin.coordinates[0]));
  const [lng, setLng] = useState(String(activeBasin.coordinates[1]));
  const [loading, setLoading] = useState(false);
  const [route, setRoute] = useState<OsrmRoutePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(4));
        setLng(pos.coords.longitude.toFixed(4));
        setError(null);
      },
      (err) => setError(err.message || 'Location permission denied.')
    );
  };

  const computeRoute = async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest<OsrmRoutePayload>(
      `/api/v1/routing/safe-path?fromLat=${encodeURIComponent(lat)}&fromLng=${encodeURIComponent(lng)}`,
      { timeoutMs: 8000 }
    );
    if (res.ok && res.data) {
      setRoute(res.data);
      setLoading(false);
      return;
    }

    // Direct browser OSRM fallback for static deployments (e.g. Vercel)
    try {
      const fLat = Number(lat);
      const fLng = Number(lng);
      const target = activeBasin.coordinates;
      const sheltersRes = await import('../data/neernetraData');
      const pool = sheltersRes.INITIAL_SHELTERS;
      const haversine = (a: number, b: number, c: number, d: number) => {
        const R = 6371;
        const dLat = ((c - a) * Math.PI) / 180;
        const dLng = ((d - b) * Math.PI) / 180;
        const x = Math.sin(dLat / 2) ** 2 + Math.cos((a * Math.PI) / 180) * Math.cos((c * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
      };
      const nearest = [...pool].sort((s1, s2) => haversine(fLat, fLng, s1.lat, s1.lng) - haversine(fLat, fLng, s2.lat, s2.lng))[0];
      const toLat = nearest ? nearest.lat : target[0];
      const toLng = nearest ? nearest.lng : target[1];
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fLng.toFixed(5)},${fLat.toFixed(5)};${toLng.toFixed(5)},${toLat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;
      const r = await fetch(osrmUrl);
      if (!r.ok) throw new Error('OSRM unreachable');
      const json = await r.json();
      const rt = json.routes?.[0];
      if (!rt) throw new Error('No road route returned');
      setRoute({
        route_status: 'CLEAR_ROAD_ROUTE',
        distance_km: Number(((rt.distance || 0) / 1000).toFixed(2)),
        est_drive_min: Math.max(1, Math.round((rt.duration || 0) / 60)),
        est_walk_min: Math.max(2, Math.round(((rt.distance || 0) / 1000 / 4.5) * 60)),
        coordinates: (rt.geometry?.coordinates || []).map(([lngPt, latPt]: [number, number]) => [latPt, lngPt]),
        steps: (rt.legs?.[0]?.steps || []).slice(0, 6).map((s: { maneuver?: { type?: string }; name?: string; distance?: number }) => ({
          instruction: `${s.maneuver?.type || 'Continue'} ${s.name || ''}`.trim(),
          distanceM: Math.round(s.distance || 0),
        })),
        provider: 'OSRM Live Road Graph',
        sourceState: 'live',
        latencyMs: 0,
        target_shelter: nearest ? { id: nearest.id, name: nearest.name, district: nearest.district, elevationM: nearest.elevationM, lat: nearest.lat, lng: nearest.lng } : null,
      });
    } catch {
      setError('Live road routing service is temporarily unreachable. Check connection and retry.');
    }
    setLoading(false);
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#DCE0D8] dark:border-[#24362D] p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#026AA2] dark:text-[#7DD3FC] inline-flex items-center gap-1.5">
            <Route className="w-3.5 h-3.5" />
            OSRM Live Road Graph · SQLite Shelters
          </div>
          <h3 className="font-display text-xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
            Fastest Evacuation Route to Nearest Elevated Shelter
          </h3>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          className="px-3 py-1.5 rounded-lg border border-[#DCE0D8] dark:border-[#2A3F34] text-xs font-medium text-[#183D32] dark:text-[#DCE5DD] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Use GPS
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <label className="text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1] space-y-1">
          <span>Latitude</span>
          <input
            type="text"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-[#FAFAF7] dark:bg-[#0F1914] border border-[#DCE0D8] dark:border-[#2A3F34] text-xs font-mono text-[#183D32] dark:text-[#EEF2EE]"
          />
        </label>
        <label className="text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1] space-y-1">
          <span>Longitude</span>
          <input
            type="text"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-[#FAFAF7] dark:bg-[#0F1914] border border-[#DCE0D8] dark:border-[#2A3F34] text-xs font-mono text-[#183D32] dark:text-[#EEF2EE]"
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            disabled={loading}
            onClick={() => void computeRoute()}
            className="w-full h-9 px-4 rounded-lg bg-[#183D32] hover:bg-[#112D24] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            Compute Live Route
          </button>
        </div>
      </div>

      {error && (
        <div className="text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1616] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {route && (
        <div className="rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#0F1914] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              <MapPin className="w-4 h-4 text-[#16A34A]" />
              <span>{route.target_shelter?.name || 'Elevated Shelter'}</span>
              {route.target_shelter?.elevationM && (
                <span className="text-[10.5px] font-mono text-[#525B54] dark:text-[#9CB0A1]">
                  ({route.target_shelter.elevationM}m MSL)
                </span>
              )}
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#86EFAC]">
              {route.provider}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10px] text-[#667068] dark:text-[#8EA292]">Road Distance</div>
              <div className="font-mono text-base font-bold text-[#183D32] dark:text-[#EEF2EE]">
                {route.distance_km} km
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10px] text-[#667068] dark:text-[#8EA292]">Drive ETA</div>
              <div className="font-mono text-base font-bold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {route.est_drive_min} min
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#131F19] border border-[#E7E8E1] dark:border-[#24362D] px-3 py-2">
              <div className="text-[10px] text-[#667068] dark:text-[#8EA292]">Walk ETA</div>
              <div className="font-mono text-base font-bold text-[#183D32] dark:text-[#EEF2EE]">
                {route.est_walk_min} min
              </div>
            </div>
          </div>

          {route.steps.length > 0 && (
            <ul className="space-y-1 text-[11.5px] text-[#39423B] dark:text-[#C5D1C7]">
              {route.steps.slice(0, 5).map((st, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-[#16A34A] shrink-0" />
                    <span className="capitalize">{st.instruction}</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#667068] dark:text-[#8EA292]">{st.distanceM} m</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
