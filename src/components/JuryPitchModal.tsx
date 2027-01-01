import React, { useEffect, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Award,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
  Lock,
  BookOpen,
  Users,
  Github,
  Globe,
  Cpu,
  Radio,
  Languages,
  Building2,
  ShieldCheck,
} from 'lucide-react';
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
import { usePlatform } from '../context/PlatformContext';
import { PHOTO_ASSETS } from '../data/neernetraData';
import {
  ADOPTION_ITEMS,
  AI_PIPELINE_STAGES,
  CONCLUSION_CONTENT,
  FEASIBILITY_ITEMS,
  FUTURE_SCOPE_ITEMS,
  HACKATHON_META,
  HEADLINE_STATS,
  IMPACT_COMPARISON_DATA,
  NO_NETWORK_CHAIN,
  PROBLEM_SOLUTIONS,
  RESEARCH_REFERENCES,
  RISK_VS_SOLUTION,
  SHOWCASE_KPIS,
  SYSTEM_NARRATIVE,
  TECH_STACK_COLUMNS,
  VIABILITY_ITEMS,
} from '../data/pdfContent';
import { InteractivePyramidGrid } from './InteractivePyramidGrid';
import { CitizenAppShowcase } from './CitizenAppShowcase';
import { NeerNetraLogo } from './ui/NeerNetraLogo';
import { HydroContourCanvas } from './ShowcaseMotion';
import type { ModuleId } from '../types';

const ROADMAP_ICONS = [Globe, Cpu, Radio, Languages, Building2, ShieldCheck];

const SLIDE_TITLES = [
  'Cover · Team CipherNova',
  'The Problem',
  'System & 9-Module Pyramid',
  'AI Engine & Tech Stack',
  'Technical Approach',
  'Feasibility & Viability',
  'Impact & Benchmarks',
  'Future Scope & Conclusion',
  'Research & Live Demo',
];

export const JuryPitchModal: React.FC = () => {
  const { pitchModeOpen, setPitchModeOpen, setActiveModule } = usePlatform();
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (!pitchModeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPitchModeOpen(false);
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setSlide((s) => Math.min(SLIDE_TITLES.length - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlide((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pitchModeOpen, setPitchModeOpen]);

  useEffect(() => {
    if (pitchModeOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [pitchModeOpen]);

  if (!pitchModeOpen) return null;

  const jumpToModule = (m: ModuleId) => {
    setPitchModeOpen(false);
    setActiveModule(m);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Team CipherNova — NeerNetra Interactive Overview Deck"
      className="fixed inset-0 z-[2400] bg-[#081511] text-[#FAFAF7] flex flex-col overflow-hidden"
    >
      {/* Subtle Topographic Backdrop */}
      <HydroContourCanvas className="absolute inset-0 w-full h-full opacity-45" density={6} />

      {/* Header Bar */}
      <div className="relative z-10 h-14 px-4 sm:px-7 border-b border-white/12 bg-[#0B1E18]/85 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <NeerNetraLogo size={28} />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {HACKATHON_META.projectName} · Team {HACKATHON_META.teamName}
            </div>
            <div className="text-[10px] text-[#A8D1B5] truncate">
              Slide {slide + 1} of {SLIDE_TITLES.length} — {SLIDE_TITLES[slide]}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={HACKATHON_META.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
          >
            <Github className="w-3.5 h-3.5" />
            GitHub
          </a>
          <a
            href={HACKATHON_META.livePrototypeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FCD34D] text-[#183D32] text-[11px] font-bold hover:bg-[#FBBF24] transition-colors"
          >
            Live URL <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => setPitchModeOpen(false)}
            aria-label="Close Overview Deck"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Stage */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto min-h-full flex flex-col justify-center nn-enter" key={slide}>
          {/* Slide 1: Cover */}
          {slide === 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#FCD34D]/15 border border-[#FCD34D]/40 text-[#FCD34D] text-[11px] font-bold uppercase tracking-wider">
                  <Award className="w-3.5 h-3.5" />
                  Team {HACKATHON_META.teamName}
                </div>
                <div className="space-y-2">
                  <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white">
                    {HACKATHON_META.projectName}
                  </h1>
                  <p className="text-xl sm:text-2xl text-[#A8D1B5] font-medium">
                    {HACKATHON_META.tagline}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white/8 border border-white/15 p-3.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#A8D1B5] font-bold">Problem Statement</div>
                    <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.problemStatement}</div>
                  </div>
                  <div className="rounded-xl bg-white/8 border border-white/15 p-3.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#A8D1B5] font-bold">Theme / Category</div>
                    <div className="text-sm font-semibold text-white mt-0.5">{HACKATHON_META.hackathonTheme} · {HACKATHON_META.psCategory}</div>
                  </div>
                  <div className="rounded-xl bg-white/8 border border-white/15 p-3.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#A8D1B5] font-bold">Team Name</div>
                    <div className="text-sm font-semibold text-[#FCD34D] mt-0.5">{HACKATHON_META.teamName}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {HACKATHON_META.teamTracks.map((tr) => (
                    <div key={tr.code} className="rounded-xl bg-black/35 border border-white/12 p-3">
                      <div className="text-[10px] text-[#38BDF8] font-mono font-semibold">TRACK {tr.code}</div>
                      <div className="text-xs font-bold text-white leading-tight mt-0.5">{tr.title}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl overflow-hidden border border-white/20 shadow-2xl">
                  <img
                    src={PHOTO_ASSETS.uttarakhandCloudburst}
                    alt="Uttarakhand Himalayan river valley during monsoon cloudburst buildup"
                    className="w-full h-64 sm:h-72 object-cover"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  {SHOWCASE_KPIS.slice(0, 3).map((k) => (
                    <div key={k.label} className="rounded-xl bg-white/8 border border-white/12 p-3">
                      <div className="text-xl font-bold text-[#FCD34D] tabular-nums">{k.value}</div>
                      <div className="text-[10px] text-[#DCE5DD]">{k.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Slide 2: The Problem */}
          {slide === 1 && (
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 02 · Why Flash Flood Prediction Matters</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Every Second Matters When Water Levels Rise
                </h2>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {HEADLINE_STATS.map((s) => (
                  <div key={s.value} className="rounded-2xl bg-white/8 border border-white/15 p-4">
                    <div className="text-2xl sm:text-3xl font-bold text-[#FCD34D] tabular-nums">{s.value}</div>
                    <div className="text-xs text-white mt-1 leading-snug">{s.label}</div>
                    <div className="text-[10px] text-[#A8D1B5] mt-1">{s.source}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {PROBLEM_SOLUTIONS.map((p) => (
                  <div key={p.id} className="rounded-2xl bg-black/35 border border-white/12 border-t-4 p-4 flex flex-col justify-between gap-3" style={{ borderTopColor: p.accentHex }}>
                    <div>
                      <span className="inline-flex w-6 h-6 rounded-full text-white text-xs font-bold items-center justify-center mb-2" style={{ backgroundColor: p.accentHex }}>
                        {p.num}
                      </span>
                      <div className="text-sm font-bold text-white">{p.answerTitle}</div>
                      <div className="text-[11px] text-[#FCD34D] mt-0.5">{p.problemTitle}</div>
                      <p className="text-[11px] text-[#C8D9CE] mt-1.5 leading-relaxed">{p.problemDesc}</p>
                    </div>
                    <div className="pt-2 border-t border-white/10 text-[11px] font-semibold text-[#86EFAC]">
                      → {p.solutionText}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Slide 3: Interactive 9-Module Pyramid & APK */}
          {slide === 2 && (
            <div className="space-y-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 03 · Predictive Flood &amp; Offline SOS System</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Interactive 9-Module Survival Pyramid
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {SYSTEM_NARRATIVE.map((n, i) => (
                      <div key={n.heading} className="rounded-xl bg-white/8 border border-white/12 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCD34D]">0{i + 1} · {n.heading}</div>
                        <p className="text-[11px] text-[#DCE5DD] mt-1 leading-snug">{n.body}</p>
                      </div>
                    ))}
                  </div>
                  <InteractivePyramidGrid />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {RISK_VS_SOLUTION.map((r) => (
                      <div key={r.risk} className="rounded-xl bg-black/35 border border-white/12 px-3.5 py-2 text-[11px] flex items-center justify-between gap-2">
                        <span className="text-[#FCA5A5] font-semibold">{r.risk}</span>
                        <span className="text-white/50">↔</span>
                        <span className="text-[#86EFAC] font-semibold inline-flex items-center gap-1"><Lock className="w-3 h-3" />{r.solution}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-4 flex justify-center">
                  <CitizenAppShowcase />
                </div>
              </div>
            </div>
          )}

          {/* Slide 4: AI Engine & Tech Stack */}
          {slide === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 04 · AI Engine &amp; Technology Stack</div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                    5 Data Streams → RF + LSTM → Rescue Action
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToModule('prediction')}
                  className="px-4 py-2 rounded-full bg-[#16794F] hover:bg-[#1E9160] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Open Live AI Predictor <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {AI_PIPELINE_STAGES.map((col) => (
                  <div key={col.stage} className="rounded-2xl bg-black/35 border border-white/12 overflow-hidden">
                    <div className="px-3.5 py-2.5 text-center text-[11px] font-bold text-white tracking-wider" style={{ backgroundColor: col.accentHex }}>
                      {col.stage}
                    </div>
                    <div className="p-3 space-y-2">
                      {col.items.map((it) => (
                        <div key={it.title} className="rounded-lg bg-white/8 border-l-4 px-3 py-2" style={{ borderLeftColor: col.accentHex }}>
                          <div className="text-xs font-bold text-white">{it.title}</div>
                          <div className="text-[10.5px] text-[#A8D1B5]">{it.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#112D24] border border-[#2B6251] px-4 py-3 flex flex-wrap items-center justify-center gap-2 text-[11px]">
                <span className="font-bold text-[#FCD34D] uppercase mr-1">Offline Failsafe (TTL=7 · 5-sec GPS):</span>
                {NO_NETWORK_CHAIN.map((step, i) => (
                  <React.Fragment key={step}>
                    <span className="px-2.5 py-1 rounded-full bg-white text-[#183D32] font-semibold">{step}</span>
                    {i < NO_NETWORK_CHAIN.length - 1 && <ArrowRight className="w-3 h-3 text-[#A8D1B5]" />}
                  </React.Fragment>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {TECH_STACK_COLUMNS.map((t) => (
                  <div key={t.category} className="rounded-xl bg-white/8 border border-white/12 overflow-hidden">
                    <div className="h-1.5" style={{ backgroundColor: t.accentHex }} />
                    <div className="p-3 space-y-1.5">
                      <div className="text-xs font-bold text-white text-center">{t.category}</div>
                      {t.items.map((item) => (
                        <div key={item} className="text-[10.5px] text-center py-1 rounded-full bg-black/35 text-[#DCE5DD]">
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Slide 5: Technical Approach */}
          {slide === 4 && (
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 05 · Technical Approach</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  7-Stage End-to-End Rescue Pipeline
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                {['DETECT', 'PREDICT', 'ALERT', 'CONFIRM', 'SOS', 'SYNC', 'RESPOND'].map((step, i) => {
                  const colors = ['#B91C1C', '#0E5A6D', '#C85A26', '#B45309', '#026AA2', '#0D9488', '#16794F'];
                  return (
                    <div key={step} className="rounded-xl p-3 text-center text-xs font-bold tracking-wider text-white" style={{ backgroundColor: colors[i] }}>
                      0{i + 1} · {step}
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                <div className="rounded-2xl overflow-hidden border border-white/15">
                  <img
                    src={PHOTO_ASSETS.ndrfCommand}
                    alt="Indian disaster response command desk monitoring topographic flood maps"
                    className="w-full h-64 object-cover"
                  />
                </div>
                <div className="space-y-2.5">
                  {[
                    '01 · Victim & Field Layer — Phone sensors (Barometer, Accelerometer, Light)',
                    '02 · Detection & Comm — 1,200+ Offline Maps, Mesh Walkie-Talkie',
                    '03 · Rescue Pipeline — RF+LSTM, Evac Timer, Collapse Check (3+ phones), 15% Auto-SOS',
                    '04 · Encrypted Mesh Relay — TTL=7 Store-and-Forward Bridge',
                    '05 · Cloud Intelligence — Supabase, FastAPI (19 REST APIs), .pkl Store',
                    '06 · NDRF / Authority Response — Next.js Tactical Radar & 5-sec GPS',
                  ].map((line) => (
                    <div key={line} className="rounded-xl bg-white/8 border border-white/12 px-4 py-2.5 text-xs text-[#EEF2EE] flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => jumpToModule('mesh')}
                      className="px-4 py-2 rounded-full bg-[#FCD34D] text-[#183D32] text-xs font-bold cursor-pointer"
                    >
                      Test Live BLE Mesh →
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToModule('ndrf')}
                      className="px-4 py-2 rounded-full bg-white/12 text-white text-xs font-semibold cursor-pointer"
                    >
                      Open NDRF Command →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Slide 6: Feasibility & Viability */}
          {slide === 5 && (
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 06 · Feasibility &amp; Viability</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Zero Hardware CAPEX. National-Scale Readiness.
                </h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {[
                  { title: 'Feasibility Analysis', accent: '#C48A1D', items: FEASIBILITY_ITEMS },
                  { title: 'Viability', accent: '#026AA2', items: VIABILITY_ITEMS },
                  { title: 'Business & Adoption', accent: '#16794F', items: ADOPTION_ITEMS },
                ].map((col) => (
                  <div key={col.title} className="rounded-2xl bg-black/35 border border-white/12 overflow-hidden">
                    <div className="px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: col.accent }}>
                      {col.title}
                    </div>
                    <div className="p-4 space-y-3">
                      {col.items.map((it) => (
                        <div key={it.title} className="space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">{it.title}</span>
                            <span className="text-[9.5px] font-mono px-2 py-0.5 rounded bg-white/10 text-[#FCD34D] shrink-0">
                              {it.metric}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#C8D9CE] leading-relaxed">{it.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Slide 7: Impact & Benchmarks */}
          {slide === 6 && (
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 07 · Impact &amp; Benefits</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Estimated Impact: Status Quo vs. NeerNetra
                </h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 bg-white/6 border border-white/15 rounded-2xl p-5 h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={IMPACT_COMPARISON_DATA} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#DCE5DD' }} unit="%" />
                      <YAxis type="category" dataKey="metric" width={140} tick={{ fontSize: 11, fill: '#FFFFFF' }} />
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [`${val}%`, String(name)]}
                        contentStyle={{ backgroundColor: '#0F261F', borderColor: '#2B6251', borderRadius: '8px', color: '#FFFFFF', fontSize: '11px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', color: '#FFFFFF' }} />
                      <Bar dataKey="statusQuo" name="Status Quo" fill="#94A3B8" radius={[0, 6, 6, 0]} />
                      <Bar dataKey="withNeerNetra" name="With NeerNetra" fill="#4ADE80" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                  {SHOWCASE_KPIS.map((k) => (
                    <div key={k.label} className="rounded-2xl bg-black/35 border border-white/12 p-4">
                      <div className="text-2xl font-bold text-[#FCD34D] tabular-nums">{k.value}</div>
                      <div className="text-xs font-semibold text-white mt-0.5">{k.label}</div>
                      <div className="text-[10.5px] text-[#A8D1B5] mt-0.5">{k.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Slide 8: Future Scope & Conclusion */}
          {slide === 7 && (
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D]">Slide 08 · Building a Flood-Resilient Future</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Smarter Technology. Safer Communities.
                </h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-white/20 shadow-2xl">
                  <img
                    src={PHOTO_ASSETS.orbitalIndia}
                    alt="Orbital satellite view over the Himalayan arc and Ganga-Brahmaputra river delta"
                    className="w-full h-72 object-cover"
                  />
                </div>
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {FUTURE_SCOPE_ITEMS.map((item, idx) => {
                    const Icon = ROADMAP_ICONS[idx % ROADMAP_ICONS.length];
                    return (
                      <div key={item.index} className="rounded-xl bg-white/8 border border-white/12 p-3.5 flex items-start gap-3">
                        <span className="w-8 h-8 rounded-lg bg-[#16794F] text-white flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="text-xs font-bold text-white">{item.index} · {item.title}</div>
                          <div className="text-[11px] text-[#C8D9CE] mt-0.5 leading-snug">{item.description}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="rounded-2xl bg-[#16794F]/30 border border-[#4ADE80]/40 p-5 text-center space-y-2">
                <div className="font-display text-2xl font-bold text-white">{CONCLUSION_CONTENT.heading}</div>
                <p className="text-sm text-[#EEF2EE] max-w-3xl mx-auto">{CONCLUSION_CONTENT.statement}</p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {CONCLUSION_CONTENT.pillars.map((p) => (
                    <span key={p} className="px-3 py-1 rounded-full bg-white/15 text-[#FCD34D] text-xs font-bold">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Slide 9: Research & Live Demo */}
          {slide === 8 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FCD34D] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Slide 09 · Research, Benchmarks &amp; Live Prototype
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                    Grounded in Real Himalayan &amp; National Data
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToModule('map')}
                    className="px-4 py-2 rounded-full bg-[#FCD34D] text-[#183D32] text-xs font-bold cursor-pointer"
                  >
                    Launch Live Map Demo →
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToModule('about')}
                    className="px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                  >
                    Full 19-API Hub →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {RESEARCH_REFERENCES.map((r) => (
                  <div key={r.id} className="rounded-xl bg-black/35 border border-white/12 overflow-hidden flex flex-col">
                    <div className="px-3 py-2 text-[11px] font-bold text-white leading-snug" style={{ backgroundColor: r.accentHex }}>
                      {r.title}
                    </div>
                    <div className="p-3 space-y-1.5 flex-1">
                      <div className="text-[9.5px] font-mono text-[#FCD34D]">{r.statBadge}</div>
                      <p className="text-[11px] text-[#DCE5DD] leading-relaxed">{r.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/15 p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Users className="w-8 h-8 text-[#FCD34D] shrink-0" />
                  <div>
                    <div className="font-bold text-base text-white">Team {HACKATHON_META.teamName} — Thank You!</div>
                    <div className="text-xs text-[#A8D1B5]">
                      Team {HACKATHON_META.teamName}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={HACKATHON_META.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-black/45 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-black/65"
                  >
                    <Github className="w-3.5 h-3.5" />
                    GitHub Repo
                  </a>
                  <a
                    href={HACKATHON_META.livePrototypeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-[#16794F] text-xs font-bold text-white inline-flex items-center gap-1.5 hover:bg-[#1E9160]"
                  >
                    {HACKATHON_META.livePrototypeLabel}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 h-14 px-4 sm:px-7 border-t border-white/12 bg-[#0B1E18]/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setSlide((s) => Math.max(0, s - 1))}
          disabled={slide === 0}
          className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev
        </button>

        {/* Dot Progress */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {SLIDE_TITLES.map((title, idx) => (
            <button
              key={title}
              type="button"
              aria-label={`Go to slide ${idx + 1}: ${title}`}
              onClick={() => setSlide(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slide ? 'w-7 bg-[#FCD34D]' : 'w-2 bg-white/30 hover:bg-white/55'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSlide((s) => Math.min(SLIDE_TITLES.length - 1, s + 1))}
          disabled={slide === SLIDE_TITLES.length - 1}
          className="px-3.5 py-1.5 rounded-full bg-[#FCD34D] hover:bg-[#FBBF24] disabled:opacity-35 text-xs font-bold text-[#183D32] inline-flex items-center gap-1 cursor-pointer"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
