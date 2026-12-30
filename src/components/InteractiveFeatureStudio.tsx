import React, { useState } from 'react';
import {
  Cpu,
  Layers,
  WifiOff,
  Server,
  Sparkles,
} from 'lucide-react';
import { InteractivePipelineVisualizer } from './InteractivePipelineVisualizer';
import { InteractivePyramidGrid } from './InteractivePyramidGrid';
import { BlackoutComparisonSlider } from './BlackoutComparisonSlider';
import { InteroperabilityHub } from './InteroperabilityHub';
import { HydroContourCanvas } from './ShowcaseMotion';

type StudioTab = 'pipeline' | 'pyramid' | 'blackout' | 'apis';

const STUDIO_TABS: {
  id: StudioTab;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'pipeline',
    label: 'AI Flow & 7-Hop Mesh',
    sub: 'Interactive engine simulator',
    icon: Cpu,
  },
  {
    id: 'pyramid',
    label: '9-Module Pyramid',
    sub: 'Architecture & protocols',
    icon: Layers,
  },
  {
    id: 'blackout',
    label: 'Blackout Resilience',
    sub: 'Drag to compare',
    icon: WifiOff,
  },
  {
    id: 'apis',
    label: '19 REST APIs & Matrix',
    sub: 'NDMA · SDMA · CWC spec',
    icon: Server,
  },
];

export const InteractiveFeatureStudio: React.FC = () => {
  const [active, setActive] = useState<StudioTab>('pipeline');

  return (
    <section className="relative rounded-3xl overflow-hidden bg-[#091A14] border border-[#1E4034] text-[#FAFAF7] shadow-[0_28px_72px_-16px_rgba(9,26,20,0.45)]">
      {/* Live Animated Topographic Background + Ambient Drift Orbs */}
      <HydroContourCanvas className="absolute inset-0 w-full h-full opacity-55" density={8} />
      <div
        aria-hidden="true"
        className="nn-orb-drift absolute -top-24 -left-16 w-80 h-80 rounded-full bg-[#16794F]/22 blur-[90px] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="nn-orb-drift-slow absolute -bottom-24 -right-12 w-96 h-96 rounded-full bg-[#0284C7]/18 blur-[100px] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#081712]/55 via-transparent to-[#081712]/72 pointer-events-none"
      />

      {/* Animated Top Scan Hairline */}
      <div aria-hidden="true" className="relative h-[2px] w-full bg-white/8 overflow-hidden">
        <div className="nn-scan-beam h-full w-1/3 bg-gradient-to-r from-transparent via-[#4ADE80]/80 to-transparent" />
      </div>

      <div className="relative z-10 p-5 sm:p-8 lg:p-10 space-y-7">
        {/* Clean Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono font-semibold uppercase tracking-[0.16em] text-[#86EFAC]">
              <Sparkles className="w-3.5 h-3.5 text-[#FCD34D]" />
              Interactive System Studio
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              Explore Every Layer Under the Hood
            </h2>
            <p className="text-xs sm:text-sm text-[#C1D4C7] leading-relaxed">
              Switch tabs to explore the full architecture cleanly — zero clutter, every interactive simulator, protocol breakdown, resilience comparison, and API contract in one place.
            </p>
          </div>
        </div>

        {/* Sleek Animated Tab Bar */}
        <div
          role="tablist"
          aria-label="Interactive System Studio tabs"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          {STUDIO_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActive(tab.id)}
                className={`nn-card-lift text-left px-4 py-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                  isActive
                    ? 'bg-white/14 border-[#86EFAC]/70 shadow-[0_0_24px_rgba(74,222,128,0.16)]'
                    : 'bg-black/26 border-white/10 hover:bg-white/8 hover:border-white/22'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#16794F] text-white'
                      : 'bg-white/8 text-[#A8D1B5]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-white truncate">
                    {tab.label}
                  </div>
                  <div className="text-[10.5px] text-[#A8D1B5] truncate">
                    {tab.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Tab Stage (Single Clean Canvas, Animated Entrance) */}
        <div key={active} className="nn-tab-enter">
          {active === 'pipeline' && <InteractivePipelineVisualizer />}

          {active === 'pyramid' && (
            <div className="rounded-2xl bg-white/97 dark:bg-[#131F19] text-[#242824] dark:text-[#EEF2EE] p-5 sm:p-7 border border-white/15 shadow-xl">
              <InteractivePyramidGrid />
            </div>
          )}

          {active === 'blackout' && (
            <div className="rounded-2xl bg-[#F7F8F5] dark:bg-[#131F19] text-[#242824] dark:text-[#EEF2EE] p-5 sm:p-7 border border-white/15 shadow-xl">
              <BlackoutComparisonSlider />
            </div>
          )}

          {active === 'apis' && (
            <div className="text-[#242824] dark:text-[#EEF2EE]">
              <InteroperabilityHub />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
