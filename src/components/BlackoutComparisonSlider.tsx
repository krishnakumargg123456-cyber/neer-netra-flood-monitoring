import React, { useCallback, useRef, useState } from 'react';
import {
  WifiOff,
  ShieldCheck,
  MoveHorizontal,
  Clock,
  Radio,
  Crosshair,
  IndianRupee,
} from 'lucide-react';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { IMPACT_COMPARISON_DATA } from '../data/pdfContent';

const METRIC_ICONS = [Clock, Radio, Crosshair, IndianRupee];

export const BlackoutComparisonSlider: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(50);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    setPosition(Math.min(94, Math.max(6, Math.round(pct))));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((p) => Math.max(6, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((p) => Math.min(94, p + 4));
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* Interactive Drag Comparison Image */}
      <div className="xl:col-span-7 flex flex-col gap-3">
        <div
          ref={containerRef}
          role="slider"
          tabIndex={0}
          aria-label="Drag to compare Cellular Blackout Status Quo with NeerNetra Autonomous Survival Grid"
          aria-valuemin={6}
          aria-valuemax={94}
          aria-valuenow={position}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="relative h-[320px] sm:h-[380px] rounded-2xl overflow-hidden border border-[#244B3B]/40 dark:border-[#2A473A] shadow-[0_14px_38px_rgba(15,42,34,0.18)] select-none touch-none cursor-ew-resize bg-[#0C1F19]"
        >
          {/* Base Layer (RIGHT): With NeerNetra — Command Grid */}
          <img
            src={PHOTO_ASSETS.ndrfCommand}
            alt="Modern disaster response command center monitoring river basin GIS radar maps"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#081A14]/88 via-transparent to-[#081A14]/45"
          />

          {/* Right HUD */}
          <div className="absolute top-3.5 right-3.5 z-10 px-3 py-1.5 rounded-full bg-[#16794F]/92 border border-white/25 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-md backdrop-blur-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-[#BBF7D0]" />
            With NeerNetra · Survival Grid
          </div>
          <div className="absolute bottom-3.5 right-3.5 z-10 rounded-xl bg-[#0B221B]/88 border border-white/20 backdrop-blur-sm px-3.5 py-2.5 text-white text-right max-w-[205px]">
            <div className="text-[10px] uppercase tracking-wider text-[#86EFAC] font-bold">
              Autonomous GIS Radar
            </div>
            <div className="text-lg font-bold tabular-nums leading-tight mt-0.5">
              92% <span className="text-[11px] font-normal text-[#DCE5DD]">mesh survival</span>
            </div>
            <div className="text-[10px] text-[#A8D1B5]">
              95% lead time · 5-sec GPS · 19 APIs
            </div>
          </div>

          {/* Clipped Overlay Layer (LEFT): Cellular Blackout / Status Quo */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <img
              src={PHOTO_ASSETS.floodBlackout}
              alt="Aerial view of monsoon-flooded northern Indian river plain with breached embankment"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover saturate-[0.78] contrast-[1.06]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#240B0B]/88 via-transparent to-[#1B1212]/48"
            />

            <div className="absolute top-3.5 left-3.5 z-10 px-3 py-1.5 rounded-full bg-[#991B1B]/92 border border-white/25 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-md backdrop-blur-xs">
              <WifiOff className="w-3.5 h-3.5 text-[#FECACA]" />
              Status Quo · Cellular Blackout
            </div>
            <div className="absolute bottom-3.5 left-3.5 z-10 rounded-xl bg-[#2B1010]/88 border border-[#FCA5A5]/30 backdrop-blur-sm px-3.5 py-2.5 text-white max-w-[205px]">
              <div className="text-[10px] uppercase tracking-wider text-[#FCA5A5] font-bold">
                Disconnected Terrain
              </div>
              <div className="text-lg font-bold tabular-nums leading-tight mt-0.5">
                0% <span className="text-[11px] font-normal text-red-100">network survival</span>
              </div>
              <div className="text-[10px] text-red-200/90">
                15% lead time · Blind rescue response
              </div>
            </div>
          </div>

          {/* Vertical Drag Divider */}
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 z-20 w-[2.5px] bg-white/95 shadow-[0_0_16px_rgba(0,0,0,0.45)] pointer-events-none"
            style={{ left: `${position}%` }}
          >
            <div className="w-10 h-10 rounded-full bg-white text-[#183D32] border-2 border-[#183D32] shadow-xl flex items-center justify-center absolute top-1/2 -translate-y-1/2 -translate-x-1/2">
              <MoveHorizontal className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Preset Quick Snap Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
          <span>Drag handle or use arrow keys to compare Status Quo vs. NeerNetra.</span>
          <div className="inline-flex items-center gap-1.5">
            {[
              { label: 'Blackout', v: 88 },
              { label: 'Split 50/50', v: 50 },
              { label: 'NeerNetra Grid', v: 12 },
            ].map((snap) => (
              <button
                key={snap.label}
                type="button"
                onClick={() => setPosition(snap.v)}
                className={`px-2.5 py-1 rounded-full border text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  Math.abs(position - snap.v) < 8
                    ? 'bg-[#183D32] border-[#183D32] text-white'
                    : 'bg-white dark:bg-[#16221C] border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#DCE5DD] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                }`}
              >
                {snap.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Estimated Impact Animated Progress Bars */}
      <div className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_6px_22px_rgba(24,61,50,0.06)]">
        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0]">
            Performance Targets
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
            Conventional Alerts vs. NeerNetra
          </h3>
          <div className="flex items-center gap-4 mt-2.5 text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8]" />
              Status Quo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#16794F]" />
              With NeerNetra
            </span>
          </div>
        </div>

        <div className="space-y-4 flex-1 flex flex-col justify-center">
          {IMPACT_COMPARISON_DATA.map((row, idx) => {
            const Icon = METRIC_ICONS[idx % METRIC_ICONS.length];
            return (
              <div key={row.metric} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">
                    <span className="w-6 h-6 rounded-lg bg-[#E8F0E7] dark:bg-[#22352B] flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5] shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    {row.metric}
                  </span>
                  {row.lowerIsBetter && (
                    <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[#DCFCE7] dark:bg-[#173624] text-[#166534] dark:text-[#86EFAC]">
                      Lower is better
                    </span>
                  )}
                </div>

                {/* Status Quo Bar */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2.5 rounded-full bg-[#ECEEE8] dark:bg-[#22332B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#94A3B8] transition-all duration-700"
                      style={{ width: `${Math.max(row.statusQuo, 1.5)}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-[10.5px] font-mono text-[#525B54] dark:text-[#A8B9A0] shrink-0">
                    {row.statusQuoLabel}
                  </span>
                </div>

                {/* NeerNetra Bar */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-3 rounded-full bg-[#ECEEE8] dark:bg-[#22332B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#183D32] to-[#16794F] transition-all duration-700"
                      style={{ width: `${Math.max(row.withNeerNetra, 4)}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-[11px] font-mono font-bold text-[#16794F] dark:text-[#86EFAC] shrink-0">
                    {row.neerNetraLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[10.5px] text-[#525B54] dark:text-[#8EA292] pt-2 border-t border-[#ECEEE8] dark:border-[#24362D]">
          Engineering estimates comparing standard cellular-only warning flows against NeerNetra’s offline BLE mesh and AI ensemble design.
        </p>
      </div>
    </div>
  );
};
