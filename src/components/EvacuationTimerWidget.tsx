import React, { useEffect, useState } from 'react';
import { Timer, Play, Pause, RotateCcw, Navigation, Volume2, AlertOctagon } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';

interface ScenarioOption {
  id: string;
  label: string;
  labelHi: string;
  totalSeconds: number;
  riskTag: string;
  toneClass: string;
}

const SCENARIOS: ScenarioOption[] = [
  {
    id: 'cloudburst',
    label: 'Cloudburst Surge (15m)',
    labelHi: 'बादल फटना / तेज़ उफ़ान (15 मि)',
    totalSeconds: 15 * 60,
    riskTag: 'CRITICAL · RED',
    toneClass: 'bg-[#FBF2F2] text-[#962222] border-[#EBCBCB] dark:bg-[#2E1717] dark:text-[#F0AAAA] dark:border-[#532929]',
  },
  {
    id: 'flash',
    label: 'Flash Flood Window (45m)',
    labelHi: 'आकस्मिक बाढ़ चेतावनी (45 मि)',
    totalSeconds: 45 * 60,
    riskTag: 'HIGH RISK · AMBER',
    toneClass: 'bg-[#F8F1E1] text-[#7D5312] border-[#E8D8B5] dark:bg-[#2C2311] dark:text-[#DFC07A] dark:border-[#493A1C]',
  },
  {
    id: 'river',
    label: 'River Crest Rise (2h)',
    labelHi: 'नदी जलस्तर वृद्धि (2 घंटे)',
    totalSeconds: 120 * 60,
    riskTag: 'WATCH · SLATE',
    toneClass: 'bg-[#EEF4F8] text-[#0B5A74] border-[#CADCE8] dark:bg-[#132632] dark:text-[#89C4E1] dark:border-[#244457]',
  },
];

function formatHMS(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const EvacuationTimerWidget: React.FC = () => {
  const { language, setActiveModule, triggerSiren } = usePlatform();
  const t = UI_TEXT[language];

  const [scenarioId, setScenarioId] = useState<string>('flash');
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[1];
  const [remaining, setRemaining] = useState<number>(scenario.totalSeconds);
  const [running, setRunning] = useState<boolean>(false);

  useEffect(() => {
    setRemaining(scenario.totalSeconds);
    setRunning(false);
  }, [scenario.id, scenario.totalSeconds]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressPct = Math.round(((scenario.totalSeconds - remaining) / scenario.totalSeconds) * 100);
  const isUrgent = remaining <= 5 * 60;

  return (
    <section
      aria-label="Evacuation Countdown Timer"
      className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8D1B5]">
              <Timer className="w-4 h-4" />
              {t.evacHeading}
            </span>
            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide ${scenario.toneClass}`}>
              {scenario.riskTag}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]">
              {t.evacDemoTag}
            </span>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{t.evacSub}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SCENARIOS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScenarioId(opt.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                scenarioId === opt.id
                  ? 'bg-[#183D32] text-white border-[#183D32]'
                  : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#525B54] dark:text-[#C5D1C7] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
              }`}
            >
              {language === 'hi' ? opt.labelHi : opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Live Digital Countdown */}
        <div className="lg:col-span-5 rounded-md bg-[#10211B] border border-[#223B31] text-white p-4 sm:p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#A8D1B5] font-bold">
              {language === 'hi' ? 'बचा हुआ अनुमानित समय' : 'Time Left to Move'}
            </div>
            <div
              className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums tracking-tight mt-0.5 ${
                isUrgent ? 'text-[#FCA5A5]' : 'text-white'
              }`}
            >
              {formatHMS(remaining)}
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${isUrgent ? 'bg-[#EF4444]' : 'bg-[#22C55E]'}`}
                style={{ width: `${Math.max(2, 100 - progressPct)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="px-3.5 py-2 rounded-md bg-white hover:bg-[#E7EEE8] text-[#10211B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {running ? t.evacPause : t.evacStart}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setRemaining(scenario.totalSeconds);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.evacReset}
            </button>
          </div>
        </div>

        {/* Guidance + Quick Actions */}
        <div className="lg:col-span-7 space-y-3">
          <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] p-3.5 space-y-1">
            <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">{t.evacGuidanceTitle}</div>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{t.evacGuidanceBody}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveModule('routing')}
              className="px-3.5 py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              {language === 'hi' ? 'सुरक्षित आश्रय मार्ग' : 'Safe Shelter Routes'}
            </button>
            <button
              type="button"
              onClick={() => triggerSiren('Evacuation Timer Alert — Siren Preview')}
              className="px-3.5 py-2 rounded-lg border border-[#E8BABA] bg-[#FDF4F4] dark:bg-[#2A1616] text-[#C62828] dark:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t.testSiren}
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-3.5 py-2 rounded-lg bg-[#C62828] hover:bg-[#A62020] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              {t.emergencySOS}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
