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
      { timeoutMs: 10000 }
    );
    if (res.ok && res.data) {
      setRoute(res.data);
    } else {
      setError(res.error || 'Could not compute route (start backend via npm run dev:full).');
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
