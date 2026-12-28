import React, { useRef } from 'react';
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
  CloudRain,
  Siren,
  RefreshCw,
  Compass,
  CheckCircle2,
  Info,
  Brain,
  Bell,
  Users,
  Layers,
  Lock,
  ExternalLink,
  Award,
  TrendingUp,
  BookOpen,
  Printer,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';
import { PHOTO_ASSETS } from '../data/neernetraData';
import {
  ADOPTION_ITEMS,
  AI_PIPELINE_STAGES,
  ARCHITECTURE_LAYERS,
  BENEFIT_POINTS,
  CONCLUSION_CONTENT,
  FEASIBILITY_ITEMS,
  FUTURE_SCOPE_ITEMS,
  HACKATHON_META,
  IMPACT_COMPARISON_DATA,
  IMPACT_POINTS,
  NO_NETWORK_CHAIN,
  PROBLEM_SOLUTIONS,
  RESEARCH_REFERENCES,
  RISK_VS_SOLUTION,
  TECHNICAL_APPROACH_PIPELINE,
  TECH_STACK_COLUMNS,
  VIABILITY_ITEMS,
} from '../data/pdfContent';
import { SafeImage } from '../components/ui/Shared';

const ROADMAP_ICONS = [Globe, Cpu, Radio, Languages, Building2, ShieldCheck];
const STEP_ICONS = [CloudRain, Brain, Bell, CheckCircle2, Siren, RefreshCw, Users];

export const AboutPage: React.FC = () => {
  const { setActiveModule, language } = usePlatform();
  const t = UI_TEXT[language];
  const techRef = useRef<HTMLDivElement | null>(null);
  const researchRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="space-y-12 pb-10">
      {/* 1. Editorial Hero + Hackathon Cover Metadata (PDF Page 1) */}
      <section className="relative min-h-[380px] sm:min-h-[430px] rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
        <SafeImage
          src={PHOTO_ASSETS.heroRiver}
          alt="Indian river valley surrounded by green forests and monsoon clouds"
          className="w-full h-full object-cover absolute inset-0"
          fallbackTitle="Building a Flood-Resilient Future"
        />
        <div className="absolute inset-0 bg-[#0F2A22]/76" />
        <div className="relative z-10 p-7 sm:p-12 lg:p-14 text-[#FAFAF7] space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.14em]">
            <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[#FCD34D] inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              {HACKATHON_META.eventTitle}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[#DCE5DD]">
              {HACKATHON_META.venue} · {HACKATHON_META.eventDates}
            </span>
          </div>

          <div className="max-w-3xl space-y-3">
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
              NeerNetra — Building a Flood-Resilient Future
            </h1>
            <div className="text-lg sm:text-xl font-medium text-[#E2EBE2]">
              {HACKATHON_META.tagline} · Smarter Technology. Safer Communities.
            </div>
            <p className="text-sm sm:text-base text-[#DCE5DD] leading-relaxed max-w-2xl">
              {CONCLUSION_CONTENT.statement}
            </p>
          </div>

          {/* PDF Page 1 Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 max-w-4xl">
            <div className="rounded-lg bg-white/10 border border-white/20 px-3.5 py-2.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[#A8D1B5] font-bold">Problem Statement</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.problemStatement}</div>
            </div>
            <div className="rounded-lg bg-white/10 border border-white/20 px-3.5 py-2.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[#A8D1B5] font-bold">Hackathon Theme</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.hackathonTheme}</div>
            </div>
            <div className="rounded-lg bg-white/10 border border-white/20 px-3.5 py-2.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[#A8D1B5] font-bold">PS Category</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.psCategory}</div>
            </div>
            <div className="rounded-lg bg-white/10 border border-white/20 px-3.5 py-2.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[#A8D1B5] font-bold">Team Name</div>
              <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.teamName}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setActiveModule('map')}
              className="px-5 py-2.5 rounded-lg bg-[#FAFAF7] text-[#183D32] hover:bg-[#F0EDE5] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Explore Live Map <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => techRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-5 py-2.5 rounded-lg border border-[#FAFAF7]/65 text-[#FAFAF7] hover:bg-white/10 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              AI Engine &amp; Tech Stack
            </button>
            <button
              type="button"
              onClick={() => researchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-5 py-2.5 rounded-lg border border-[#FAFAF7]/65 text-[#FAFAF7] hover:bg-white/10 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Research &amp; References
            </button>
            <a
              href={HACKATHON_META.livePrototypeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-lg bg-[#FCD34D] text-[#183D32] hover:bg-[#FBBF24] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              Live Prototype <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="print:hidden px-4 py-2.5 rounded-lg border border-[#FAFAF7]/65 text-[#FAFAF7] hover:bg-white/10 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t.printSummary}
            </button>
          </div>
        </div>
      </section>

      {/* 2. The Problem Summary & Risk vs Solution (PDF Pages 2 & 3) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="h-64 sm:h-72 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
            <SafeImage
              src={PHOTO_ASSETS.communityTable}
              alt="Community preparedness and watershed coordination activity"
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
          <h2 className="font-display text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Closing India’s Warning-to-Action &amp; Blackout Gap
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            India loses <strong>1,600+ lives every year</strong> to floods (NDMA/CWC average). Flash floods and cloudbursts rapidly destroy cellular towers, leaving communities stranded without connectivity. NeerNetra pairs hydrodynamic AI forecasting with an offline BLE mesh survival grid — zero new hardware required.
          </p>

          <div className="space-y-2.5">
            {PROBLEM_SOLUTIONS.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E7E8E1] dark:border-[#24362D] border-l-4 border-l-[#D95B26] bg-white dark:bg-[#16221C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                    {item.problemTitle}
                  </div>
                  <div className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{item.problemDesc}</div>
                </div>
                <div className="text-xs font-semibold text-[#183D32] dark:text-[#A8D1B5] sm:text-right sm:max-w-[260px]">
                  → {item.solutionText}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. AI Engine Pipeline & 5-Column Technology Stack (PDF Page 4) */}
      <section ref={techRef} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="space-y-1 max-w-2xl">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            AI Engine &amp; Technology Stack
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            From Multi-Source Telemetry to Rescue Action
          </h2>
        </div>

        {/* 4-Column Pipeline */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {AI_PIPELINE_STAGES.map((col, idx) => (
            <div key={col.stage} className="relative rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] overflow-hidden flex flex-col">
              <div
                className="px-4 py-2.5 text-center text-xs font-bold tracking-wider text-white"
                style={{ backgroundColor: col.accentHex }}
              >
                {col.stage}
              </div>
              <div className="p-3.5 space-y-2.5 flex-1">
                {col.items.map((it) => (
                  <div
                    key={it.title}
                    className="rounded-lg bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] border-l-4 px-3 py-2.5"
                    style={{ borderLeftColor: col.accentHex }}
                  >
                    <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">{it.title}</div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5">{it.detail}</div>
                  </div>
                ))}
              </div>
              {idx < AI_PIPELINE_STAGES.length - 1 && (
                <ArrowRight className="hidden lg:block w-4 h-4 text-[#183D32] dark:text-[#A8B9A0] absolute -right-2.5 top-1/2 -translate-y-1/2 bg-white dark:bg-[#16221C] rounded-full z-10" />
              )}
            </div>
          ))}
        </div>

        {/* NO NETWORK? Relay Chain */}
        <div className="rounded-xl bg-[#0F2A22] text-white px-4 py-3.5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-bold text-[#FCD34D] tracking-wider uppercase mr-1">No Network?</span>
          {NO_NETWORK_CHAIN.map((step, i) => (
            <React.Fragment key={step}>
              <span className="px-3 py-1 rounded-full bg-white text-[#183D32] font-semibold whitespace-nowrap">
                {step}
              </span>
              {i < NO_NETWORK_CHAIN.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[#A8D1B5] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* 5-Column Technology Stack */}
        <div className="space-y-3 pt-1">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#A8B9A0]">
            Technology Stack (PDF Architecture)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {TECH_STACK_COLUMNS.map((grp) => (
              <div
                key={grp.category}
                className="rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] overflow-hidden"
              >
                <div className="h-1.5" style={{ backgroundColor: grp.accentHex }} />
                <div className="p-4 space-y-2">
                  <div className="text-sm font-bold text-center text-[#183D32] dark:text-[#EEF2EE]">
                    {grp.category}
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
          <p className="text-[11px] text-[#525B54] dark:text-[#8EA292]">
            Note: This interactive web prototype runs as a React 19 + Vite + TypeScript SPA featuring MapLibre GL JS, Leaflet, Recharts, Open-Meteo live weather, and client-side simulation layers alongside the target Next.js 14 / FastAPI / Supabase / React Native Android APK architecture.
          </p>
        </div>
      </section>

      {/* 4. Technical Approach — 7-Stage Pipeline & 6 Layers (PDF Page 5) */}
      <section className="space-y-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            Technical Approach
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            End-to-End Pipeline &amp; 6-Layer Architecture
          </h2>
        </div>

        {/* 7-stage chevron row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {TECHNICAL_APPROACH_PIPELINE.map((label, idx) => {
            const Icon = STEP_ICONS[idx % STEP_ICONS.length];
            const barColors = ['#C53030', '#0277B6', '#6D3EB5', '#D97706', '#188052', '#0D9488', '#1E3A8A'];
            return (
              <div
                key={label}
                className="rounded-xl p-3 text-white flex items-center justify-center gap-2 font-bold text-xs tracking-wider"
                style={{ backgroundColor: barColors[idx % barColors.length] }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        {/* 6 Architecture Layers */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ARCHITECTURE_LAYERS.map((layer) => (
            <div
              key={layer.num}
              className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-[#183D32] text-white font-mono text-xs font-bold shrink-0">
                  {layer.num}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                    {layer.title}
                  </h3>
                  <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{layer.subtitle}</div>
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-[#ECEEE8] dark:border-[#24362D]">
                {layer.items.map((it) => (
                  <div
                    key={it.label}
                    className="rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] px-3 py-2"
                  >
                    <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">{it.label}</div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{it.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Feasibility, Viability & Business/Adoption Potential (PDF Page 6) */}
      <section className="space-y-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            Feasibility and Viability
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Operational Readiness &amp; Adoption Potential
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[
            { title: 'Feasibility Analysis', accent: '#C48A1D', icon: Layers, items: FEASIBILITY_ITEMS },
            { title: 'Viability', accent: '#0277B6', icon: ShieldCheck, items: VIABILITY_ITEMS },
            { title: 'Business & Adoption Potential', accent: '#188052', icon: TrendingUp, items: ADOPTION_ITEMS },
          ].map((col) => {
            const Icon = col.icon;
            return (
              <div
                key={col.title}
                className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden flex flex-col"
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
                    <div key={item.title} className="space-y-0.5">
                      <h3 className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">
                        {item.title}
                      </h3>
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

      {/* 6. Impact, Benefits & Status Quo Comparison Chart (PDF Page 7) */}
      <section className="space-y-6">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            Impact and Benefits
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Estimated Impact: Status Quo vs. NeerNetra
          </h2>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Impacts & Benefits */}
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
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

            <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE] pb-2 border-b border-[#ECEEE8] dark:border-[#24362D]">
                Benefits
              </h3>
              {BENEFIT_POINTS.map((p) => (
                <div key={p.num} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#188052] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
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

          {/* Comparison Chart */}
          <div className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#183D32] dark:text-[#EEF2EE]">
                Status Quo vs. NeerNetra (%)
              </h3>
              <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
                Estimated impact benchmarks from the NeerNetra pitch deck (lower is better for hardware cost).
              </p>
            </div>
            <div className="h-[250px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={IMPACT_COMPARISON_DATA}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E8E1" opacity={0.55} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#525B54' }} unit="%" />
                  <YAxis type="category" dataKey="metric" width={125} tick={{ fontSize: 10.5, fill: '#242824' }} />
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
                  <Bar dataKey="withNeerNetra" name="With NeerNetra" fill="#188052" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Future Scope & Conclusion (PDF Page 8) */}
      <section className="space-y-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            Building a Flood-Resilient Future
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Future Scope: Expanding Possibilities for a Safer India
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FUTURE_SCOPE_ITEMS.map((item, idx) => {
            const Icon = ROADMAP_ICONS[idx % ROADMAP_ICONS.length];
            return (
              <div key={item.index} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-[#E8F0E7] dark:bg-[#1F3128] flex items-center justify-center text-[#183D32] dark:text-[#A8B9A0]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-mono text-xs font-bold text-[#525B54] dark:text-[#A8B9A0]">{item.index}</span>
                </div>
                <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">{item.title}</h3>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#183D32] text-[#FAFAF7] p-6 sm:p-7 space-y-3">
          <h3 className="font-display text-xl sm:text-2xl font-semibold">{CONCLUSION_CONTENT.heading}</h3>
          <p className="text-sm text-[#DCE5DD] leading-relaxed max-w-4xl">
            {CONCLUSION_CONTENT.statement}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {CONCLUSION_CONTENT.pillars.map((p) => (
              <span
                key={p}
                className="px-3 py-1 rounded-full bg-white/12 border border-white/20 text-xs font-semibold text-[#A8D1B5]"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Research and References (PDF Page 9) */}
      <section ref={researchRef} className="space-y-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Research and References
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Benchmarks, Govt Systems Reviewed &amp; IMD Calibration
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch">
          {RESEARCH_REFERENCES.map((ref) => (
            <article
              key={ref.title}
              className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden flex flex-col"
            >
              <div
                className="px-3.5 py-2.5 text-white text-xs font-bold leading-snug"
                style={{ backgroundColor: ref.accentHex }}
              >
                {ref.title}
              </div>
              <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                  {ref.subtitle}
                </div>
                <p className="text-[11.5px] text-[#242824] dark:text-[#DCE5DD] leading-relaxed">
                  {ref.detail}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 9. Team CipherNova (PDF Page 1) */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 h-52 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] bg-[#183D32] text-[#FAFAF7] flex flex-col items-center justify-center text-center p-6">
          <Compass className="w-10 h-10 text-[#A8D1B5] mb-2" />
          <div className="font-display text-3xl font-semibold">{HACKATHON_META.teamName}</div>
          <div className="text-xs text-[#DCE5DD] mt-1">
            {HACKATHON_META.eventTitle}
          </div>
          <div className="text-[11px] text-[#A8D1B5] mt-0.5">
            {HACKATHON_META.venue}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
              The Team Behind NeerNetra
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Driven by Innovation. United by a Shared Mission.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {HACKATHON_META.teamMembers.map((m) => (
              <div
                key={m.name}
                className="rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] p-4 flex items-center gap-3.5"
              >
                <div className="w-12 h-12 rounded-full bg-[#183D32] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                  {m.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')}
                </div>
                <div>
                  <div className="text-base font-bold text-[#183D32] dark:text-[#EEF2EE]">{m.name}</div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#0277B6] dark:text-[#93C5FD]">
                    {m.role}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#525B54] dark:text-[#A8B9A0] pt-1">
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Problem Statement:</strong> {HACKATHON_META.problemStatement}</span>
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Theme:</strong> {HACKATHON_META.hackathonTheme}</span>
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Category:</strong> {HACKATHON_META.psCategory}</span>
          </div>
        </div>
      </section>

      {/* 10. Prototype Transparency */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
          Prototype Transparency &amp; Data Provenance
        </h2>
        <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8D1B5]" />
          <span>
            This web dashboard is a functional demonstration prototype by Team CipherNova. Impact percentages, forecast outputs, BLE mesh simulations, and entrapment detection thresholds follow the NeerNetra project specification, while live government feeds (India-WRIS, CWC, IMD SAsiaFFGS, NDMA SACHET) remain clearly labeled until authorized API connections are provisioned. Always follow official disaster-management instructions.
          </span>
        </p>
      </section>
    </div>
  );
};
