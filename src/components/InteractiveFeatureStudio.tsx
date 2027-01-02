import React, { useState } from 'react';
import { Cpu, Layers, WifiOff, Server } from 'lucide-react';
import { InteractivePipelineVisualizer } from './InteractivePipelineVisualizer';
import { InteractivePyramidGrid } from './InteractivePyramidGrid';
import { BlackoutComparisonSlider } from './BlackoutComparisonSlider';
import { InteroperabilityHub } from './InteroperabilityHub';

type StudioTab = 'pipeline' | 'pyramid' | 'blackout' | 'apis';

const STUDIO_TABS: {
  id: StudioTab;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'pipeline', label: 'Risk Pipeline & Mesh', sub: 'Sensor fusion simulator', icon: Cpu },
  { id: 'pyramid', label: 'Architecture Stack', sub: '9 system layers', icon: Layers },
  { id: 'blackout', label: 'Blackout Resilience', sub: 'Before / after compare', icon: WifiOff },
  { id: 'apis', label: '19 REST APIs & Matrix', sub: 'Agency integration spec', icon: Server },
];

export const InteractiveFeatureStudio: React.FC = () => {
  const [active, setActive] = useState<StudioTab>('pipeline');

  return (
    <section className="nn-topo-dark rounded-xl overflow-hidden border border-white/[0.1] text-[#F5F7F5] shadow-[0_24px_60px_-28px_rgba(9,23,18,0.65)]">
      <div className="p-6 sm:p-9 lg:p-11 space-y-7">
        {/* Clean Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/[0.1] pb-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2.5 text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#7ED4A3]">
              <span className="w-5 h-px bg-[#7ED4A3]/70" aria-hidden="true" />
              System Architecture
            </div>
            <h2 className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.02em] text-white leading-[1.08]">
              How detection, forecasting, and relay fit together
            </h2>
            <p className="text-xs sm:text-sm text-[#B8CABF] leading-relaxed">
              Test sensor spikes, inspect the nine-layer architecture, compare cellular blackout response, or execute endpoints against the live 19-API contract.
            </p>
          </div>
        </div>

        {/* Crisp Segmented Tabs */}
        <div
          role="tablist"
          aria-label="System Architecture views"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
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
                className={`text-left px-3.5 py-3 rounded-lg border transition-colors flex items-center gap-3 cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#10211B] border-white'
                    : 'bg-white/[0.04] border-white/10 text-white hover:bg-white/[0.08] hover:border-white/20'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-[#13342A] text-white'
                      : 'bg-white/10 text-[#A8C9B5]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold truncate">{tab.label}</div>
                  <div
                    className={`text-[10.5px] truncate ${
                      isActive ? 'text-[#4E5C54]' : 'text-[#9BB2A4]'
                    }`}
                  >
                    {tab.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Panel */}
        <div key={active} className="nn-tab-enter">
          {active === 'pipeline' && <InteractivePipelineVisualizer />}

          {active === 'pyramid' && (
            <div className="rounded-xl bg-white dark:bg-[#141E19] text-[#1C201D] dark:text-[#ECF1ED] p-5 sm:p-7 border border-[#E2E2DC] dark:border-[#23332B]">
              <InteractivePyramidGrid />
            </div>
          )}

          {active === 'blackout' && (
            <div className="rounded-xl bg-[#F6F6F2] dark:bg-[#141E19] text-[#1C201D] dark:text-[#ECF1ED] p-5 sm:p-7 border border-[#E2E2DC] dark:border-[#23332B]">
              <BlackoutComparisonSlider />
            </div>
          )}

          {active === 'apis' && (
            <div className="text-[#1C201D] dark:text-[#ECF1ED]">
              <InteroperabilityHub />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
