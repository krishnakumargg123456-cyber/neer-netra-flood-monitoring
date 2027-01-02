import React, { useEffect, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ArrowRight,
  Globe,
  Cpu,
  Radio,
  Languages,
  Building2,
  ShieldCheck,
  Compass,
  Info,
  Layers,
  Lock,
  ExternalLink,
  Award,
  TrendingUp,
  BookOpen,
  Printer,
  Github,
  Presentation,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Database,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { apiRequest, type DbStatsInfo, type MLModelInfo } from '../data/apiClient';
import {
  ADOPTION_ITEMS,
  BENEFIT_POINTS,
  CONCLUSION_CONTENT,
  FEASIBILITY_ITEMS,
  FUTURE_SCOPE_ITEMS,
  HACKATHON_META,
  IMPACT_COMPARISON_DATA,
  IMPACT_POINTS,
  PROBLEM_SOLUTIONS,
  RESEARCH_REFERENCES,
  RISK_VS_SOLUTION,
  SHOWCASE_KPIS,
  TECH_STACK_COLUMNS,
  VIABILITY_ITEMS,
} from '../data/pdfContent';
import { InteractivePipelineVisualizer } from '../components/InteractivePipelineVisualizer';
import { InteroperabilityHub } from '../components/InteroperabilityHub';
import { BlackoutComparisonSlider } from '../components/BlackoutComparisonSlider';
import { ScrollReveal } from '../components/ShowcaseMotion';
import { SafeImage } from '../components/ui/Shared';

const ROADMAP_ICONS = [Globe, Cpu, Radio, Languages, Building2, ShieldCheck];

interface ArchHealthInfo {
  ok: boolean;
  uptimeSec: number;
  sseClients: number;
  database: DbStatsInfo;
}

export const AboutPage: React.FC = () => {
  const { setActiveModule, setPitchModeOpen, language, backendStatus, sseConnected, mlModelVersion } =
    usePlatform();
  const t = UI_TEXT[language];
  const techRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<HTMLDivElement | null>(null);
  const researchRef = useRef<HTMLDivElement | null>(null);
  const [expandedRefId, setExpandedRefId] = useState<string>(RESEARCH_REFERENCES[0].id);
  const [liveHealth, setLiveHealth] = useState<ArchHealthInfo | null>(null);
  const [mlInfo, setMlInfo] = useState<MLModelInfo | null>(null);
  const [diagLatencyMs, setDiagLatencyMs] = useState<number | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);

  const loadDiagnostics = async () => {
    setDiagLoading(true);
    const [hRes, mRes] = await Promise.all([
      apiRequest<ArchHealthInfo>('/api/v1/health', { timeoutMs: 6000 }),
      apiRequest<MLModelInfo>('/api/v1/ml/model-info', { timeoutMs: 6000 }),
    ]);
    if (hRes.ok && hRes.data) {
      setLiveHealth(hRes.data);
      setDiagLatencyMs(hRes.latencyMs);
    }
    if (mRes.ok && mRes.data) {
      setMlInfo(mRes.data);
    }
    setDiagLoading(false);
  };

  useEffect(() => {
    if (backendStatus !== 'online') return;
    void loadDiagnostics();
  }, [backendStatus]);

  return (
    <div className="space-y-12 pb-12">
      {/* 1. Editorial Hero */}
      <section className="relative min-h-[380px] rounded-xl overflow-hidden border border-[#20382F]">
        <SafeImage
          src={PHOTO_ASSETS.ndrfCommand}
          alt="Indian disaster response command center monitoring river basin GIS maps"
          className="w-full h-full object-cover absolute inset-0"
          fallbackTitle="Building a Flood-Resilient Future"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C1914]/94 via-[#0E2019]/86 to-[#0C1914]/60" />
        <div className="relative z-10 p-7 sm:p-11 lg:p-12 text-[#F5F7F5] space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em]">
            <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/20 text-white inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              Team {HACKATHON_META.teamName}
            </span>
          </div>

          <div className="max-w-3xl space-y-2.5">
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.06] text-white">
              NeerNetra — Building a Flood-Resilient Future
            </h1>
            <div className="text-base sm:text-lg font-medium text-[#B8CABF]">
              {HACKATHON_META.tagline} · {HACKATHON_META.eventSubtitle}
            </div>
            <p className="text-sm sm:text-base text-[#DCE5DD] leading-relaxed max-w-2xl">
              {CONCLUSION_CONTENT.statement}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 max-w-4xl">
            <div className="rounded-lg bg-black/35 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#9BC4AA] font-medium">Focus</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.problemStatement}</div>
            </div>
            <div className="rounded-lg bg-black/35 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#9BC4AA] font-medium">Domain</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.hackathonTheme}</div>
            </div>
            <div className="rounded-lg bg-black/35 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#9BC4AA] font-medium">Model Engine</div>
              <div className="text-sm font-semibold text-white mt-0.5">25-Tree RF + LogReg</div>
            </div>
            <div className="rounded-lg bg-black/35 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#9BC4AA] font-medium">Team</div>
              <div className="text-sm font-semibold text-white mt-0.5">Team {HACKATHON_META.teamName}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPitchModeOpen(true)}
              className="h-10 px-4.5 rounded-md bg-white text-[#10211B] hover:bg-[#E7EEE8] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Presentation className="w-4 h-4" />
              {t.pitchMode}
            </button>
            <button
              type="button"
              onClick={() => techRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="h-10 px-4 rounded-md bg-white/10 border border-white/25 text-white hover:bg-white/18 text-xs sm:text-sm font-medium cursor-pointer"
            >
              Risk Pipeline &amp; Mesh
            </button>
            <button
              type="button"
              onClick={() => apiRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="h-10 px-4 rounded-md bg-white/10 border border-white/25 text-white hover:bg-white/18 text-xs sm:text-sm font-medium cursor-pointer"
            >
              19 REST APIs
            </button>
            <button
              type="button"
              onClick={() => researchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="h-10 px-4 rounded-md bg-white/10 border border-white/25 text-white hover:bg-white/18 text-xs sm:text-sm font-medium cursor-pointer"
            >
              Research
            </button>
            <a
              href={HACKATHON_META.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-md bg-black/40 border border-white/20 text-white hover:bg-black/60 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
            <a
              href={HACKATHON_META.livePrototypeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-md bg-[#13342A] border border-white/20 text-white hover:bg-[#1B4A3C] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
            >
              Live App <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="print:hidden h-10 px-4 rounded-md border border-white/30 text-white hover:bg-white/10 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t.printSummary}
            </button>
          </div>
        </div>
      </section>

      {/* 2. KPI Metrics Ribbon */}
      <ScrollReveal>
        <section className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {SHOWCASE_KPIS.map((k) => (
              <div key={k.label} className="nn-card-lift bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-4 text-center">
                <div className="font-display text-2xl font-semibold text-[#13342A] dark:text-[#EEF2EE] tabular-nums">{k.value}</div>
                <div className="text-[11px] font-semibold text-[#242824] dark:text-[#EEF2EE] mt-0.5">{k.label}</div>
                <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Live Runtime Stack & Model Validation Strip */}
          <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                <Database className="w-4 h-4 shrink-0" />
                <span>Live Stack Diagnostics &amp; Trained Model Validation</span>
                <span
                  className={`px-2 py-0.5 rounded-sm font-mono text-[10px] ${
                    backendStatus === 'online'
                      ? 'bg-[#E9F3EC] dark:bg-[#1F352A] text-[#175132] dark:text-[#86EFAC]'
                      : 'bg-[#F8F1E1] dark:bg-[#2B2312] text-[#7D5312] dark:text-[#FCD34D]'
                  }`}
                >
                  {backendStatus === 'online'
                    ? `SQLite WAL · ${sseConnected ? 'SSE Live' : 'REST Ready'}${diagLatencyMs ? ` · ${diagLatencyMs}ms` : ''}`
                    : 'Static Fallback Mode'}
                </span>
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={() => void loadDiagnostics()}
                className="px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-[11px] font-medium text-[#13342A] dark:text-[#EEF2EE] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${diagLoading ? 'animate-spin' : ''}`} />
                Refresh Diagnostics
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              {[
                { label: 'Model Version', val: (mlInfo?.modelVersion || mlModelVersion).replace('NeerNetra-', '') },
                { label: 'Holdout Accuracy', val: `${mlInfo?.metrics.ensemble.accuracy ?? 86.81}%` },
                { label: 'Flood Recall', val: `${mlInfo?.metrics.ensemble.recall ?? 91.6}%` },
                { label: 'ROC-AUC', val: (mlInfo?.metrics.ensemble.rocAuc ?? 0.939).toFixed(3) },
                { label: 'SQLite Size', val: liveHealth ? `${liveHealth.database.sizeKb} KB` : 'Offline' },
                { label: 'SSE Peers', val: liveHealth ? String(liveHealth.sseClients) : '—' },
              ].map((m) => (
                <div key={m.label} className="p-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#24362D]">
                  <div className="text-[10px] text-[#525B54] dark:text-[#96A69A]">{m.label}</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-[#13342A] dark:text-[#EEF2EE] mt-0.5 truncate">
                    {m.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 3. Problem Summary & Risk vs Solution */}
      <ScrollReveal>
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="h-64 sm:h-72 rounded-2xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] shadow-sm">
              <SafeImage
                src={PHOTO_ASSETS.uttarakhandCloudburst}
                alt="Himalayan river gorge during monsoon cloudburst buildup in Uttarakhand"
                className="w-full h-full object-cover"
                fallbackTitle="Team CipherNova Mission"
              />
            </div>
            <div className="space-y-2.5">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
                Risk vs Solution
              </div>
              {RISK_VS_SOLUTION.map((pair) => (
                <div
                  key={pair.risk}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] px-4 py-3 text-xs"
                >
                  <span className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">{pair.risk}</span>
                  <span className="text-[#525B54] shrink-0" aria-hidden="true">↔</span>
                  <span className="font-semibold text-[#166534] dark:text-[#86EFAC] inline-flex items-center gap-1 text-right">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    {pair.solution}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
              The Problem · Why Flash Flood Prediction Matters
            </div>
            <h2 className="font-display text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
              Closing India’s Warning-to-Action &amp; Blackout Gap
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              India loses <strong>1,600+ lives every year</strong> to floods (NDMA/CWC average). Flash floods and cloudbursts rapidly destroy cellular towers, leaving communities stranded without connectivity. NeerNetra pairs hydrodynamic AI forecasting with an offline BLE mesh survival grid — zero new hardware required.
            </p>

            <div className="space-y-2.5">
              {PROBLEM_SOLUTIONS.map((item) => (
                <div
                  key={item.id}
                  className="nn-card-lift rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  style={{ borderLeft: `4px solid ${item.accentHex}` }}
                >
                  <div>
                    <div className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                      {item.num}. {item.answerTitle} — <span className="font-medium text-[#525B54] dark:text-[#A8B9A0]">{item.problemTitle}</span>
                    </div>
                    <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">{item.problemDesc}</div>
                  </div>
                  <div className="text-xs font-semibold text-[#183D32] dark:text-[#A8D1B5] sm:text-right sm:max-w-[270px]">
                    → {item.solutionText}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 4. Interactive AI Engine, 7-Hop Offline BLE Mesh & 6-Layer Architecture */}
      <ScrollReveal>
        <section ref={techRef} className="space-y-5">
          <InteractivePipelineVisualizer />

          {/* 5-Column Technology Stack */}
          <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#13342A] dark:text-[#9FC6AD]">
                5-Column Technology Stack
              </h3>
              <span className="text-[11px] text-[#525B54] dark:text-[#98ADA0]">
                Full-Stack Architecture · Web, API, ML &amp; Edge
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {TECH_STACK_COLUMNS.map((grp) => (
                <div
                  key={grp.category}
                  className="nn-card-lift rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] overflow-hidden"
                >
                  <div className="h-1.5" style={{ backgroundColor: grp.accentHex }} />
                  <div className="p-4 space-y-2">
                    <div className="text-center">
                      <div className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                        {grp.category}
                      </div>
                      <div className="text-[10px] text-[#525B54] dark:text-[#8EA292]">
                        {grp.role}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {grp.items.map((tech) => (
                        <div
                          key={tech}
                          className="rounded-full bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] py-1.5 px-3 text-center text-xs font-medium text-[#242824] dark:text-[#DCE5DD]"
                        >
                          {tech}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#525B54] dark:text-[#98ADA0]">
              Runs React 19 + Vite + TypeScript with Leaflet/MapLibre GIS, Recharts, live Open-Meteo / GloFAS / USGS / NASA EONET / OSRM APIs, an Express + SQLite WAL backend (<code className="font-mono">server/index.mjs</code>) with 19 REST endpoints and SSE streaming, plus the trained 25-tree Random Forest + Logistic Regression ensemble (<code className="font-mono">NeerNetra-HydroRF-v2.1</code>).
            </p>
          </div>
        </section>
      </ScrollReveal>

      {/* 5. Interactive 19 REST APIs & Govt Systems Gap Matrix */}
      <ScrollReveal>
        <section ref={apiRef}>
          <InteroperabilityHub />
        </section>
      </ScrollReveal>

      {/* 6. Feasibility, Viability & Adoption Potential */}
      <ScrollReveal>
        <section className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
              Feasibility and Viability
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
              Operational Readiness &amp; Adoption Potential
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {[
              { title: 'Feasibility Analysis', accent: '#C48A1D', icon: Layers, items: FEASIBILITY_ITEMS },
              { title: 'Viability', accent: '#026AA2', icon: ShieldCheck, items: VIABILITY_ITEMS },
              { title: 'Business & Adoption Potential', accent: '#16794F', icon: TrendingUp, items: ADOPTION_ITEMS },
            ].map((col) => {
              const Icon = col.icon;
              return (
                <div
                  key={col.title}
                  className="nn-card-lift bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden flex flex-col shadow-xs"
                >
                  <div
                    className="px-5 py-3.5 text-white flex items-center gap-2 font-bold text-sm"
                    style={{ backgroundColor: col.accent }}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{col.title}</span>
                  </div>
                  <div className="p-5 space-y-4 flex-1">
                    {col.items.map((item) => (
                      <div key={item.title} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">
                            {item.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-[#E8F0E7] dark:bg-[#22352B] text-[#183D32] dark:text-[#A8D1B5] text-[9.5px] font-mono font-bold shrink-0">
                            {item.metric}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 7. Blackout vs. Autonomous Survival Grid + Impacts & Benefits + Recharts Chart */}
      <ScrollReveal>
        <section className="space-y-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
              Impact and Benefits
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
              From Cellular Blackout to Autonomous Survival Grid
            </h2>
          </div>

          <BlackoutComparisonSlider />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] pb-2 border-b border-[#ECEEE8] dark:border-[#24362D]">
                  Impacts
                </h3>
                {IMPACT_POINTS.map((p) => (
                  <div key={p.num} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#183D32] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {p.num}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">{p.title}</div>
                      <p className="text-[11px] text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] pb-2 border-b border-[#ECEEE8] dark:border-[#24362D]">
                  Benefits
                </h3>
                {BENEFIT_POINTS.map((p) => (
                  <div key={p.num} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#16794F] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {p.num}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">{p.title}</div>
                      <p className="text-[11px] text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                  Quantitative Comparison Chart (%)
                </h3>
                <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                  Estimated impact benchmarks (lower is better for hardware cost).
                </p>
              </div>
              <div className="h-[250px] w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={IMPACT_COMPARISON_DATA}
                    layout="vertical"
                    margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.5} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#525B54' }} unit="%" />
                    <YAxis type="category" dataKey="metric" width={125} tick={{ fontSize: 10.5, fill: '#525B54' }} />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val}%`, String(name)]}
                      contentStyle={{
                        backgroundColor: '#FAFAF7',
                        borderColor: '#E7E8E1',
                        borderRadius: '8px',
                        fontSize: '11px',
                        color: '#242824',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="statusQuo" name="Status Quo" fill="#94A3B8" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="withNeerNetra" name="With NeerNetra" fill="#16794F" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 8. Future Scope Roadmap with Orbital India Visual */}
      <ScrollReveal>
        <section className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
              Building a Flood-Resilient Future
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
              Future Scope: Expanding Possibilities for a Safer India
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#1E4438] relative min-h-[260px]">
              <SafeImage
                src={PHOTO_ASSETS.orbitalIndia}
                alt="Orbital satellite view over the Himalayan mountains and northern Indian river plains"
                className="w-full h-full object-cover absolute inset-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061317]/92 via-transparent to-transparent" />
              <div className="relative z-10 h-full flex flex-col justify-end p-5 text-white">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#38BDF8]">
                  Satellite Intelligence · Nationwide Vision
                </div>
                <div className="font-display text-xl font-bold mt-1">
                  12 Critical River Basins → All Flood-Prone Regions
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {FUTURE_SCOPE_ITEMS.map((item, idx) => {
                const Icon = ROADMAP_ICONS[idx % ROADMAP_ICONS.length];
                return (
                  <div key={item.index} className="nn-card-lift bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-lg bg-[#E8F0E7] dark:bg-[#1F3128] flex items-center justify-center text-[#183D32] dark:text-[#A8B9A0]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F0EDE5] dark:bg-[#101915] text-[#183D32] dark:text-[#A8D1B5]">
                        {item.phase} · {item.index}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">{item.title}</h3>
                    <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#183D32] text-[#FAFAF7] p-6 sm:p-7 space-y-3">
            <h3 className="font-display text-xl sm:text-2xl font-bold">{CONCLUSION_CONTENT.heading}</h3>
            <p className="text-sm text-[#DCE5DD] leading-relaxed max-w-4xl">
              {CONCLUSION_CONTENT.statement}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {CONCLUSION_CONTENT.pillars.map((p) => (
                <span
                  key={p}
                  className="px-3 py-1 rounded-full bg-white/12 border border-white/20 text-xs font-semibold text-[#FCD34D]"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 9. Research and References with Expandable Engineering Takeaways */}
      <ScrollReveal>
        <section ref={researchRef} className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Research and References
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
              Benchmarks, Govt Systems Reviewed &amp; IMD Calibration
            </h2>
          </div>

          <div className="space-y-2.5">
            {RESEARCH_REFERENCES.map((ref) => {
              const open = expandedRefId === ref.id;
              return (
                <article
                  key={ref.id}
                  className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-xs"
                  style={{ borderLeft: `4px solid ${ref.accentHex}` }}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedRefId(open ? '' : ref.id)}
                    className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22] transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <span className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                        {ref.title}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F0EDE5] dark:bg-[#101915] text-[10.5px] font-mono font-semibold text-[#183D32] dark:text-[#FCD34D]">
                        {ref.statBadge}
                      </span>
                    </div>
                    {open ? (
                      <ChevronUp className="w-4 h-4 text-[#525B54] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#525B54] shrink-0" />
                    )}
                  </button>
                  {open && (
                    <div className="px-5 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs border-t border-[#ECEEE8] dark:border-[#24362D]">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                          Source Context · {ref.subtitle}
                        </div>
                        <p className="text-[#242824] dark:text-[#DCE5DD] leading-relaxed">{ref.detail}</p>
                      </div>
                      <div className="rounded-xl bg-[#E8F0E7]/65 dark:bg-[#1A3327]/55 p-3 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#183D32] dark:text-[#86EFAC]">
                          How NeerNetra Applies This
                        </div>
                        <p className="text-[#183D32] dark:text-[#DCE5DD] leading-relaxed font-medium">
                          {ref.keyTakeaway}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 10. Team CipherNova */}
      <ScrollReveal>
        <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 rounded-xl bg-[#10211B] text-white flex flex-col items-center justify-center text-center p-7 space-y-2.5 h-full">
            <Compass className="w-9 h-9 text-[#9FC6AD]" />
            <div className="font-display text-3xl font-semibold">Team {HACKATHON_META.teamName}</div>
            <div className="text-xs text-[#C8D9CE]">
              NeerNetra · Flash Flood Intelligence
            </div>
            <div className="pt-2 flex flex-wrap justify-center gap-2">
              <a
                href={HACKATHON_META.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-[11px] font-medium inline-flex items-center gap-1"
              >
                <Github className="w-3.5 h-3.5" />
                Code
              </a>
              <a
                href={HACKATHON_META.livePrototypeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-md bg-white text-[#10211B] hover:bg-[#E7EEE8] text-[11px] font-semibold inline-flex items-center gap-1"
              >
                Live <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#525B54] dark:text-[#98ADA0]">
                Built by Team {HACKATHON_META.teamName}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C201D] dark:text-white">
                Core Engineering &amp; Research Workstreams
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {HACKATHON_META.teamTracks.map((tr) => (
                <div
                  key={tr.code}
                  className="nn-card-lift rounded-xl border border-[#E2E2DC] dark:border-[#23332B] bg-[#F6F6F2] dark:bg-[#0E1512] p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-md bg-[#13342A] text-white font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                      {tr.code}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                        {tr.title}
                      </div>
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#026AA2] dark:text-[#7DD3FC]">
                        Team {HACKATHON_META.teamName}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11.5px] text-[#525B54] dark:text-[#C5D1C7] font-medium">
                    {tr.focus}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tr.highlights.map((h) => (
                      <span
                        key={h}
                        className="px-2 py-0.5 rounded-full bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#A8D1B5] text-[10px] font-medium"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 11. System Transparency & Data Provenance */}
      <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] rounded-lg p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
            Architecture Transparency &amp; Data Provenance
          </h2>
          <button
            type="button"
            onClick={() => setActiveModule('map')}
            className="text-xs font-semibold text-[#13342A] dark:text-[#A8D1B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Jump to Live Flood Map <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#13342A] dark:text-[#A8D1B5]" />
          <span>
            Built by Team CipherNova using React 19, Vite, MapLibre/Leaflet GIS, live Open-Meteo / GloFAS / USGS / NASA EONET / OSRM feeds, Express + SQLite WAL (<code className="font-mono">19 REST APIs + SSE</code>), and the trained <code className="font-mono">NeerNetra-HydroRF-v2.1</code> ensemble (25-tree Random Forest + L2 Logistic Regression). Authorized government gauge feeds (India-WRIS, CWC, IMD SAsiaFFGS, NDMA SACHET) attach through the active webhook endpoints. Always follow official disaster-management instructions.
          </span>
        </p>
      </section>
    </div>
  );
};
