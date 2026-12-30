import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  X,
  MapPin,
  Clock,
  CloudRain,
  Waves,
  Volume2,
  Map as MapIcon,
  ShieldCheck,
  CheckCircle2,
  Radio,
  AlertTriangle,
} from 'lucide-react';
import type { AlertCategory, FloodAlert, RiverBasin } from '../types';

export const ALERT_COLOR_TOKENS: Record<
  AlertCategory,
  { hex: string; softBg: string; border: string; text: string; badgeBg: string }
> = {
  Emergency: {
    hex: '#C62828',
    softBg: 'bg-[#FDF4F4] dark:bg-[#2A1616]',
    border: 'border-[#E8BABA] dark:border-[#5E2828]',
    text: 'text-[#C62828] dark:text-[#FCA5A5]',
    badgeBg: 'bg-[#C62828] text-white',
  },
  'High Risk': {
    hex: '#E66A35',
    softBg: 'bg-[#FEF6F1] dark:bg-[#2B1D14]',
    border: 'border-[#F2CBB8] dark:border-[#5E3A25]',
    text: 'text-[#C24D1B] dark:text-[#FDBA74]',
    badgeBg: 'bg-[#E66A35] text-white',
  },
  'Moderate Warning': {
    hex: '#D9A52B',
    softBg: 'bg-[#FDF9EE] dark:bg-[#2B2413]',
    border: 'border-[#ECDBAC] dark:border-[#5A4A20]',
    text: 'text-[#8F680E] dark:text-[#FCD34D]',
    badgeBg: 'bg-[#D9A52B] text-[#1C241E]',
  },
  Information: {
    hex: '#397B58',
    softBg: 'bg-[#F2F7F4] dark:bg-[#16261E]',
    border: 'border-[#C9DDD1] dark:border-[#2B4B3A]',
    text: 'text-[#285C40] dark:text-[#86EFAC]',
    badgeBg: 'bg-[#397B58] text-white',
  },
};

interface AlertDetailModalProps {
  alert: FloodAlert | null;
  basin: RiverBasin | null;
  onClose: () => void;
  onOpenFullMap: (basinId: string) => void;
  onOpenSiren: (title: string) => void;
  canManage: boolean;
  onUpdateStatus: (id: string, status: FloodAlert['status']) => void;
}

export const AlertDetailModal: React.FC<AlertDetailModalProps> = ({
  alert,
  basin,
  onClose,
  onOpenFullMap,
  onOpenSiren,
  canManage,
  onUpdateStatus,
}) => {
  const miniMapRef = useRef<HTMLDivElement | null>(null);
  const mapObjRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!alert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [alert, onClose]);

  useEffect(() => {
    if (!alert || !basin || !miniMapRef.current) return;

    if (mapObjRef.current) {
      mapObjRef.current.remove();
      mapObjRef.current = null;
    }

    const token = ALERT_COLOR_TOKENS[alert.category];
    const map = L.map(miniMapRef.current, {
      center: basin.coordinates,
      zoom: 7,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 16,
    }).addTo(map);

    if (basin.riverPath?.length > 1) {
      L.polyline(basin.riverPath, {
        color: '#0E7490',
        weight: 3.5,
        opacity: 0.85,
      }).addTo(map);
    }

    L.circle(basin.coordinates, {
      radius: Math.max(18000, basin.polygonRadiusKm * 600),
      color: token.hex,
      weight: 1.5,
      fillColor: token.hex,
      fillOpacity: 0.18,
    }).addTo(map);

    L.circleMarker(basin.coordinates, {
      radius: 7,
      color: '#FFFFFF',
      weight: 2,
      fillColor: token.hex,
      fillOpacity: 1,
    })
      .bindTooltip(`${basin.name} · ${basin.district}`, { direction: 'top' })
      .addTo(map);

    setTimeout(() => map.invalidateSize(), 100);
    mapObjRef.current = map;

    return () => {
      map.remove();
      mapObjRef.current = null;
    };
  }, [alert, basin]);

  if (!alert) return null;

  const token = ALERT_COLOR_TOKENS[alert.category];

  // Build timeline ONLY from actually recorded events on this alert
  const timelineEvents: { label: string; time: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { label: 'Alert Generated', time: alert.issuedAt, icon: AlertTriangle },
    { label: 'Notification Published', time: alert.issuedAt, icon: Radio },
    { label: 'In-App Feed Updated', time: alert.issuedAt, icon: ShieldCheck },
  ];
  if (alert.status === 'Monitoring') {
    timelineEvents.push({ label: 'Alert Updated (Monitoring)', time: 'Current status', icon: Clock });
  }
  if (alert.status === 'Resolved') {
    timelineEvents.push({ label: 'Alert Resolved / Closed', time: 'Recorded in session', icon: CheckCircle2 });
  }

  return (
    <div
      className="fixed inset-0 z-[2100] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full" style={{ backgroundColor: token.hex }} />

        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${token.badgeBg}`}>
                {alert.category}
              </span>
              <span className="font-mono text-[#525B54] dark:text-[#A8B9A0]">{alert.id}</span>
              <span className="px-2 py-0.5 rounded border border-[#E7E8E1] dark:border-[#2D4337] bg-[#F0EDE5] dark:bg-[#1F3128] text-[10px] font-bold tracking-wide text-[#183D32] dark:text-[#A8D1B5]">
                DEMONSTRATION DATA
              </span>
            </div>
            <h2
              id="alert-detail-title"
              className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug"
            >
              {alert.title}
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {alert.location}
              {basin && (
                <span className="font-mono ml-1">
                  ({basin.coordinates[0].toFixed(3)}° N, {basin.coordinates[1].toFixed(3)}° E)
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alert details"
            className="p-2 rounded-lg text-[#525B54] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Core Meta Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Status</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">{alert.status}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Issued</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">{alert.issuedAt}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Valid Until</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">{alert.expiresAt}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D]">
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Verification</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">Prototype Demo</div>
            </div>
          </div>

          <p className="text-sm text-[#242824] dark:text-[#DCE5DD] leading-relaxed">
            {alert.message}
          </p>

          {/* Map + Hydrology Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <div className="md:col-span-7 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] min-h-[200px] bg-[#E8EFE7] relative">
              <div ref={miniMapRef} className="w-full h-full min-h-[200px]" />
              <span className="absolute bottom-2 left-2 z-[400] px-2 py-0.5 rounded bg-white/92 dark:bg-[#16221C]/92 text-[10px] font-medium text-[#183D32] dark:text-[#EEF2EE] border border-[#DCDAD0] dark:border-[#2A3F34]">
                © OpenStreetMap · River basin focus
              </span>
            </div>

            <div className="md:col-span-5 space-y-2.5 flex flex-col justify-between">
              <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-2 text-xs">
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  Available Context (Demo Snapshot)
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#525B54] dark:text-[#A8B9A0]">
                    <Waves className="w-3.5 h-3.5" /> River Basin
                  </span>
                  <span className="font-medium text-right">{basin?.name || 'Unavailable'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#525B54] dark:text-[#A8B9A0]">
                    <CloudRain className="w-3.5 h-3.5" /> 24h Rain (Demo)
                  </span>
                  <span className="font-mono font-medium">
                    {basin ? `${basin.rainfallMm24h} mm` : 'Unavailable'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Water Level (Demo)</span>
                  <span className="font-mono font-medium">
                    {basin ? `${basin.waterLevelM} m / ${basin.dangerLevelM} m` : 'Unavailable'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E7E8E1] dark:border-[#24362D]">
                  <span className="text-[#525B54] dark:text-[#A8B9A0]">Issuing Source</span>
                  <span className="font-medium text-right">{alert.source}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullMap(alert.basinId);
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-[#183D32] dark:border-[#A8B9A0] text-[#183D32] dark:text-[#A8D1B5] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Open in Real India GIS Map
              </button>
            </div>
          </div>

          {/* Recorded Timeline */}
          <div className="border-t border-[#E7E8E1] dark:border-[#24362D] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#525B54] dark:text-[#A8B9A0] mb-3">
              Recorded Alert Timeline
            </h3>
            <div className="space-y-2.5">
              {timelineEvents.map((ev, idx) => {
                const Icon = ev.icon;
                return (
                  <div key={ev.label} className="flex items-start gap-3 text-xs">
                    <div className="flex flex-col items-center">
                      <span className="w-6 h-6 rounded-full bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#A8D1B5] flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      {idx < timelineEvents.length - 1 && (
                        <span className="w-px h-4 bg-[#D4D8CE] dark:bg-[#2D4438] my-0.5" />
                      )}
                    </div>
                    <div className="pt-0.5">
                      <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{ev.label}</div>
                      <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] tabular-nums">{ev.time}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] text-[#525B54] dark:text-[#8EA292]">
            Demonstration scenario — follow official NDMA / State Disaster advisories.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {canManage && alert.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => {
                  onUpdateStatus(alert.id, 'Resolved');
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DCDAD0] dark:border-[#2D4438] bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
              >
                Mark Resolved
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSiren(alert.title);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#C62828] hover:bg-[#A52020] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Siren Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
