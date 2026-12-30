import React, { useState } from 'react';
import {
  Radio,
  BrainCircuit,
  Siren,
  Navigation,
  Activity,
  Lock,
  Radar,
  Shield,
  MapPin,
  ArrowRight,
  Cpu,
  BatteryCharging,
  Zap,
} from 'lucide-react';
import { CORE_PYRAMID_FEATURES, type CoreFeatureItem } from '../data/pdfContent';
import { usePlatform } from '../context/PlatformContext';

const FEATURE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'ble-mesh': Radio,
  'ai-prediction': BrainCircuit,
  'auto-sirens': Siren,
  'safe-routing': Navigation,
  'sensor-sos': Activity,
  'lock-alerts': Lock,
  'gis-radar': Radar,
  'bg-lock': Shield,
  'gps-tracking': MapPin,
};

const TIER_META: Record<
  CoreFeatureItem['tier'],
  { label: string; badgeBg: string; cardBg: string; activeRing: string }
> = {
  apex: {
    label: 'Tier 1 · Apex Blackout Survival',
    badgeBg: 'bg-[#C85A26] text-white',
    cardBg: 'bg-gradient-to-br from-[#183D32] to-[#0E261F] text-white border-[#2B6251]',
    activeRing: 'ring-2 ring-[#FCD34D] ring-offset-2 ring-offset-white dark:ring-offset-[#16221C]',
  },
  upper: {
    label: 'Tier 2 · Prediction & Alert Engine',
    badgeBg: 'bg-[#0E5A6D] text-white',
    cardBg: 'bg-[#0F2A33] text-white border-[#1E4F5C]',
    activeRing: 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-white dark:ring-offset-[#16221C]',
  },
  mid: {
    label: 'Tier 3 · Citizen Tactical Protection',
    badgeBg: 'bg-[#026AA2] text-white',
    cardBg: 'bg-[#FAFAF7] dark:bg-[#122019] text-[#183D32] dark:text-[#EEF2EE] border-[#D8E1D7] dark:border-[#243B30]',
    activeRing: 'ring-2 ring-[#183D32] dark:ring-[#A8D1B5] ring-offset-2 ring-offset-white dark:ring-offset-[#16221C]',
  },
  base: {
    label: 'Tier 4 · Continuous Sensing Foundation',
    badgeBg: 'bg-[#16794F] text-white',
    cardBg: 'bg-[#F0EDE5]/85 dark:bg-[#192820] text-[#183D32] dark:text-[#EEF2EE] border-[#DDD8CA] dark:border-[#273E32]',
    activeRing: 'ring-2 ring-[#16794F] ring-offset-2 ring-offset-white dark:ring-offset-[#16221C]',
  },
};

export const InteractivePyramidGrid: React.FC = () => {
  const { setActiveModule } = usePlatform();
  const [selectedId, setSelectedId] = useState<string>('ble-mesh');

  const apex = CORE_PYRAMID_FEATURES.filter((f) => f.tier === 'apex');
  const upper = CORE_PYRAMID_FEATURES.filter((f) => f.tier === 'upper');
  const mid = CORE_PYRAMID_FEATURES.filter((f) => f.tier === 'mid');
  const base = CORE_PYRAMID_FEATURES.filter((f) => f.tier === 'base');

  const selected =
    CORE_PYRAMID_FEATURES.find((f) => f.id === selectedId) || CORE_PYRAMID_FEATURES[0];
  const SelectedIcon = FEATURE_ICONS[selected.id] || Radio;

  const renderTile = (feat: CoreFeatureItem, compact = false) => {
    const Icon = FEATURE_ICONS[feat.id] || Radio;
    const isActive = feat.id === selectedId;
    const tierCfg = TIER_META[feat.tier];
    const isDarkTile = feat.tier === 'apex' || feat.tier === 'upper';

    return (
      <button
        key={feat.id}
        type="button"
        onClick={() => setSelectedId(feat.id)}
        onMouseEnter={() => setSelectedId(feat.id)}
        className={`nn-card-lift text-left rounded-xl border px-3.5 py-3 transition-all cursor-pointer flex flex-col justify-between ${
          tierCfg.cardBg
        } ${isActive ? `${tierCfg.activeRing} shadow-lg` : 'hover:shadow-md'} ${
          compact ? 'min-h-[82px]' : 'min-h-[96px]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isDarkTile
                  ? 'bg-white/15 text-[#FCD34D]'
                  : 'bg-[#E8F0E7] dark:bg-[#22352B] text-[#183D32] dark:text-[#A8D1B5]'
              } ${feat.tier === 'apex' && isActive ? 'nn-pulse-beacon' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </span>
            <span
              className={`text-[11px] sm:text-[11.5px] font-bold tracking-wide truncate ${
                isDarkTile ? 'text-white' : 'text-[#183D32] dark:text-[#EEF2EE]'
              }`}
            >
              {feat.title}
            </span>
          </div>
          {feat.tier === 'apex' && (
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FCD34D] text-[#183D32] shrink-0">
              Apex
            </span>
          )}
        </div>
        <p
          className={`mt-1.5 text-[10.5px] leading-snug line-clamp-2 ${
            isDarkTile ? 'text-[#DCE5DD]' : 'text-[#525B54] dark:text-[#A8B9A0]'
          }`}
        >
          {feat.desc}
        </p>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* 4-Tier Visual Pyramid */}
      <div className="relative flex flex-col items-center gap-2.5">
        {/* Decorative vertical spine connecting apex to base */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-6 bottom-6 left-1/2 -translate-x-1/2 w-px bg-gradient-to-b from-[#C85A26]/60 via-[#0E5A6D]/35 to-[#16794F]/35 pointer-events-none"
        />

        {/* Tier 1: Apex (1 wide hero peak) */}
        <div className="w-full sm:w-[58%] relative z-10">
          {apex.map((f) => renderTile(f))}
        </div>

        {/* Tier 2: Upper (2 tiles) */}
        <div className="w-full sm:w-[78%] grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative z-10">
          {upper.map((f) => renderTile(f, true))}
        </div>

        {/* Tier 3: Mid (3 tiles) */}
        <div className="w-full sm:w-[92%] grid grid-cols-1 sm:grid-cols-3 gap-2.5 relative z-10">
          {mid.map((f) => renderTile(f, true))}
        </div>

        {/* Tier 4: Base (3 tiles full width) */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 relative z-10">
          {base.map((f) => renderTile(f, true))}
        </div>
      </div>

      {/* Interactive Telemetry Inspector Drawer for Selected Pyramid Module */}
      <div className="rounded-2xl border border-[#183D32]/20 dark:border-[#2C4A3C] bg-[#0F261F] text-[#FAFAF7] p-4 sm:p-5 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  TIER_META[selected.tier].badgeBg
                }`}
              >
                {TIER_META[selected.tier].label}
              </span>
              <span className="text-[10.5px] font-mono text-[#A8D1B5]">
                {selected.protocol}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-white/12 border border-white/15 flex items-center justify-center text-[#FCD34D] shrink-0">
                <SelectedIcon className="w-4 h-4" />
              </span>
              <h3 className="font-display text-xl font-bold text-white leading-tight">
                {selected.title}
              </h3>
            </div>

            <p className="text-xs sm:text-[13px] text-[#DCE5DD] leading-relaxed">
              {selected.desc} {selected.highlight}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11px] text-[#A8D1B5]">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#FCD34D]" />
                {selected.latency}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BatteryCharging className="w-3.5 h-3.5 text-[#86EFAC]" />
                {selected.batteryImpact}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
                100% Software · Zero Hardware
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModule(selected.targetModule)}
            className="shrink-0 px-4 py-2.5 rounded-full bg-[#FCD34D] hover:bg-[#FBBF24] text-[#183D32] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all hover:-translate-y-[1px] active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <span>Launch Live Module</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
