import React, { useState } from 'react';
import {
  X,
  MapPin,
  Phone,
  ShieldCheck,
  Mountain,
  Check,
  Minus,
  AlertTriangle,
  Navigation,
  ExternalLink,
  Building2,
  Clock,
} from 'lucide-react';
import {
  FACILITY_LABELS,
  TRANSPARENCY_BADGE_STYLES,
  type EnhancedShelter,
} from '../data/safeRoutingData';
import { usePlatform } from '../context/PlatformContext';
import { SafeImage } from './ui/Shared';

interface ShelterDetailPanelProps {
  shelter: EnhancedShelter | null;
  distanceKm: number | null;
  onClose: () => void;
  onViewOnMap: (shelter: EnhancedShelter) => void;
  onAssessRoute: (shelter: EnhancedShelter) => void;
  onUpdateShelterVerification?: (
    shelterId: string,
    verificationStatus: EnhancedShelter['verificationStatus'],
    note?: string
  ) => void;
}

export const ShelterDetailPanel: React.FC<ShelterDetailPanelProps> = ({
  shelter,
  distanceKm,
  onClose,
  onViewOnMap,
  onAssessRoute,
  onUpdateShelterVerification,
}) => {
  const { role } = usePlatform();
  const [showOfficialInfo, setShowOfficialInfo] = useState(false);
  const canModerate = role === 'Responder' || role === 'Authority' || role === 'Admin';

  if (!shelter) return null;

  const availableCapacity =
    shelter.capacity !== null && shelter.occupied !== null
      ? Math.max(0, shelter.capacity - shelter.occupied)
      : null;
  const occupancyPct =
    shelter.capacity !== null && shelter.occupied !== null && shelter.capacity > 0
      ? Math.min(100, Math.round((shelter.occupied / shelter.capacity) * 100))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#101915]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shelter-detail-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg h-full bg-[#FAFAF7] dark:bg-[#101915] border-l border-[#E7E8E1] dark:border-[#24362D] shadow-xl overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#FAFAF7]/95 dark:bg-[#101915]/95 backdrop-blur-sm border-b border-[#E7E8E1] dark:border-[#24362D]">
          <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-2 min-w-0">
            <span className="truncate">{shelter.kind}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold shrink-0 ${TRANSPARENCY_BADGE_STYLES[shelter.provenance]}`}>
              {shelter.provenance}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shelter details"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#525B54] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Media header (real bundled photo if present, otherwise clean typographic surface) */}
        {shelter.photoUrl ? (
          <div className="h-44 w-full overflow-hidden border-b border-[#E7E8E1] dark:border-[#24362D]">
            <SafeImage
              src={shelter.photoUrl}
              alt={`${shelter.name} relief shelter reference`}
              className="w-full h-full object-cover"
              fallbackTitle={shelter.name}
            />
          </div>
        ) : (
          <div className="px-6 py-5 bg-[#F0EDE5] dark:bg-[#16221C] border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-4">
            <div className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
              No verified site photograph attached to this listing.
            </div>
            <Building2 className="w-5 h-5 text-[#183D32]/60 dark:text-[#A8B9A0]/60 shrink-0" />
          </div>
        )}

        <div className="p-6 space-y-6 flex-1">
          {/* Title & Location */}
          <div className="space-y-2">
            <h2
              id="shelter-detail-title"
              className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug"
            >
              {shelter.name}
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] flex items-start gap-2">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8B9A0]" />
              <span>{shelter.address}</span>
            </p>
            <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] font-mono tabular-nums pt-0.5">
              {shelter.lat.toFixed(5)}° N, {shelter.lng.toFixed(5)}° E
              {distanceKm !== null && (
                <>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{distanceKm.toFixed(1)} km straight-line away</span>
                </>
              )}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onViewOnMap(shelter)}
              className="px-4 py-2.5 text-sm font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              View on Map
            </button>
            {shelter.contact ? (
              <a
                href={`tel:${shelter.contact.replace(/[^\d+]/g, '')}`}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                Contact Shelter
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#F0EDE5]/60 dark:bg-[#16221C]/60 text-[#525B54] dark:text-[#7E8E82] flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap"
                title="Direct contact number not available in this dataset"
              >
                <Phone className="w-4 h-4" />
                Contact Not Available
              </button>
            )}
            <button
              type="button"
              onClick={() => onAssessRoute(shelter)}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#183D32]/25 dark:border-[#A8B9A0]/30 bg-[#E8F0E7]/60 dark:bg-[#1A2B22] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#E8F0E7] dark:hover:bg-[#243B2F] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Navigation className="w-4 h-4" />
              Assess Route Conditions
            </button>
            <button
              type="button"
              onClick={() => setShowOfficialInfo((v) => !v)}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E7E8E1] dark:border-[#2E4539] bg-white dark:bg-[#16221C] text-[#242824] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              {showOfficialInfo ? 'Hide Official Info' : 'View Official Info'}
            </button>
          </div>

          {showOfficialInfo && (
            <div className="p-4 rounded-lg bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] space-y-2 text-xs">
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Listing Authority & Source
              </div>
              <p className="text-[#242824] dark:text-[#C5D1C7]">
                <strong>Authority:</strong> {shelter.authority}
              </p>
              <p className="text-[#242824] dark:text-[#C5D1C7]">
                <strong>Source:</strong> {shelter.source}
              </p>
              <p className="text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                {shelter.notes}
              </p>
              <p className="text-[#525B54] dark:text-[#A8B9A0] pt-1">
                National Disaster Helpline: <strong className="font-mono text-[#183D32] dark:text-[#EEF2EE]">1078</strong> · District Control Room: <strong className="font-mono text-[#183D32] dark:text-[#EEF2EE]">1077</strong> · Emergency Response: <strong className="font-mono text-[#183D32] dark:text-[#EEF2EE]">112</strong>
              </p>
            </div>
          )}

          {/* Key Quantitative Summary */}
          <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#E7E8E1] dark:border-[#24362D]">
            <div>
              <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1.5">
                <Mountain className="w-3.5 h-3.5" />
                Elevation
              </div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#183D32] dark:text-[#EEF2EE]">
                {shelter.elevationM !== null ? `${shelter.elevationM} m` : 'Not Available'}
              </div>
              <div className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">
                {shelter.elevationSource || 'Check DEM panel below'}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Reported Occupancy
              </div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#183D32] dark:text-[#EEF2EE]">
                {shelter.occupied !== null && shelter.capacity !== null
                  ? `${shelter.occupied} / ${shelter.capacity}`
                  : 'Not Available'}
              </div>
              <div className="text-[11px] text-[#525B54] dark:text-[#96A69A] mt-0.5">
                {availableCapacity !== null
                  ? `${availableCapacity} spaces remaining (demo)`
                  : 'Live occupancy feed not connected'}
              </div>
            </div>
          </div>

          {occupancyPct !== null && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#525B54] dark:text-[#C5D1C7]">
                <span>Capacity utilization</span>
                <span className="font-mono tabular-nums font-medium">{occupancyPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E7E8E1] dark:bg-[#24362D] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    occupancyPct >= 85
                      ? 'bg-[#D94343]'
                      : occupancyPct >= 60
                      ? 'bg-[#E99A38]'
                      : 'bg-[#183D32] dark:bg-[#A8B9A0]'
                  }`}
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Facilities checklist */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Facilities & Accessibility
            </h3>
            <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg bg-white dark:bg-[#16221C]">
              {FACILITY_LABELS.map(({ key, label }) => {
                const status = shelter.facilities[key];
                return (
                  <div
                    key={key}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-[#242824] dark:text-[#EEF2EE]">{label}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium shrink-0 ${
                        status === 'Available'
                          ? 'text-[#15803D] dark:text-[#86EFAC]'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {status === 'Available' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                      {status === 'Not Reported' ? 'Not Available' : status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contact & Verification Metadata */}
          <div className="space-y-2 text-xs border-t border-[#E7E8E1] dark:border-[#24362D] pt-4">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#525B54] dark:text-[#A8B9A0]">Official Contact</span>
              <span className="font-mono tabular-nums text-[#242824] dark:text-[#EEF2EE]">
                {shelter.contact || 'Not Available'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#525B54] dark:text-[#A8B9A0]">Verification Status</span>
              <span className="font-medium text-[#183D32] dark:text-[#EEF2EE]">
                {shelter.verificationStatus}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1">
                <Clock className="w-3 h-3" /> Last Updated
              </span>
              <span className="text-[#242824] dark:text-[#C5D1C7] text-right">
                {shelter.lastUpdated}
              </span>
            </div>
          </div>

          {/* Safety caveat */}
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] dark:bg-[#2B2312] border border-[#FDE68A] dark:border-[#5C491D] flex items-start gap-2.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Route navigation is only displayed when current verified road-condition data is
              available. Always follow barricades and instructions from local disaster-management
              authorities.
            </p>
          </div>

          {/* Authorized NDRF / Authority / Admin quick verification update */}
          {canModerate && onUpdateShelterVerification && (
            <div className="pt-4 border-t border-[#E7E8E1] dark:border-[#24362D] space-y-2.5">
              <div className="text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0]">
                Authorized Listing Update ({role} Session)
              </div>
              <div className="flex flex-wrap gap-2">
                {(['Verified', 'Unverified', 'Prototype Listing'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      onUpdateShelterVerification(
                        shelter.id,
                        st,
                        `Updated by ${role} operator in Safe Routing console`
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      shelter.verificationStatus === st
                        ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                        : 'bg-white dark:bg-[#16221C] text-[#242824] dark:text-[#EEF2EE] border-[#E7E8E1] dark:border-[#2E4539] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                    }`}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
