import React, { useRef } from 'react';
import {
  ArrowRight,
  Globe,
  Cpu,
  Radio,
  Languages,
  Building2,
  ShieldCheck,
  Database,
  Brain,
  Map as MapIcon,
  Bell,
  Users,
  CloudRain,
  Siren,
  RefreshCw,
  Compass,
  CheckCircle2,
  Layers,
  Info,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PHOTO_ASSETS, ROADMAP_ITEMS, WORKFLOW_STEPS } from '../data/neernetraData';
import { SafeImage } from '../components/ui/Shared';

const ROADMAP_ICONS = [Globe, Cpu, Radio, Languages, Building2, ShieldCheck];
const STEP_ICONS = [CloudRain, Brain, Bell, Radio, Siren, Users, RefreshCw];

export const AboutPage: React.FC = () => {
  const { setActiveModule } = usePlatform();
  const techRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="space-y-12">
      {/* 1. Full-Width Editorial Hero */}
      <section className="relative min-h-[360px] sm:min-h-[420px] rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
        <SafeImage
          src={PHOTO_ASSETS.heroRiver}
          alt="Indian river valley surrounded by green forests and monsoon clouds"
          className="w-full h-full object-cover absolute inset-0"
          fallbackTitle="Building a Flood-Resilient Future"
        />
        <div className="absolute inset-0 bg-[#0F2A22]/70" />
        <div className="relative z-10 p-7 sm:p-12 lg:p-16 max-w-3xl text-[#FAFAF7] space-y-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#DCE5DD]">
            About NeerNetra · Team CipherNova
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
            Building a Flood-Resilient Future
          </h1>
          <div className="text-lg sm:text-xl font-medium text-[#E2EBE2]">
            Smarter Technology. Safer Communities.
          </div>
          <p className="text-sm sm:text-base text-[#DCE5DD] leading-relaxed max-w-2xl">
            Our mission is to transform reactive flood rescue into proactive, accessible disaster preparedness across India.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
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
              Discover Our Technology
            </button>
          </div>
          <div className="pt-2 text-xs tracking-[0.2em] uppercase text-[#A8B9A0] font-semibold">
            Predict · Protect · Prepare
          </div>
        </div>
      </section>

      {/* 2. Core Mission (Editorial Two-Column) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 h-72 sm:h-96 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
          <SafeImage
            src={PHOTO_ASSETS.communityTable}
            alt="Community preparedness and watershed coordination activity"
            className="w-full h-full object-cover"
            fallbackTitle="Team CipherNova Mission"
          />
        </div>
        <div className="lg:col-span-7 space-y-5">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            Core Mission
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Know the Risk. Before the Water Rises.
          </h2>
          <p className="text-sm sm:text-base text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            Flash floods leave very little warning time and frequently disrupt cellular towers and local roads simultaneously. NeerNetra unites hydrological forecasting, hyper-local notifications, offline Bluetooth Low Energy (BLE) mesh relays, smartphone environmental sensing, and rescue coordination inside a single digital ecosystem.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E7E8E1] dark:border-[#24362D]">
            {[
              { num: '01', title: 'PREDICT', desc: 'AI-assisted flood risk forecasting with prototype prediction windows of 1–72 hours.' },
              { num: '02', title: 'PROTECT', desc: 'Hyper-local alerts, emergency notifications and offline communication concepts.' },
              { num: '03', title: 'PREPARE', desc: 'Safe routes, emergency preparedness checklists and community awareness.' },
            ].map((p) => (
              <div key={p.num} className="space-y-1">
                <div className="font-mono text-lg font-bold text-[#183D32] dark:text-[#A8B9A0]">{p.num}</div>
                <div className="text-xs font-bold tracking-wider text-[#242824] dark:text-[#EEF2EE]">{p.title}</div>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Connected Ecosystem Architecture */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="space-y-1 max-w-2xl">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            System Architecture
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            One Connected Ecosystem for Flood Preparedness
          </h2>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Prototype and planned integrations are clearly distinguished — not every external government feed is connected yet.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
          {[
            {
              stage: '01 · Data Sources',
              badge: 'MIXED: LIVE / PLANNED',
              items: ['Weather Information (Live Open-Meteo)', 'Rainfall Observations & Radar', 'River Gauge Data (Pending CWC)', 'Terrain & GIS Boundaries', 'Smartphone Sensors (Prototype)'],
            },
            {
              stage: '02 · AI Intelligence',
              badge: 'PROTOTYPE ENGINE',
              items: ['Random Forest Ensemble Proxy', 'LSTM Temporal Curve Proxy', 'Flood Risk Assessment', 'Hyper-local Risk Analysis'],
            },
            {
              stage: '03 · Citizen Protection',
              badge: 'INTERACTIVE MODULES',
              items: ['Smart Alerts', 'Emergency SOS', 'Offline BLE Mesh Concept', 'Safe Routing & Shelters', 'Community Reports'],
            },
            {
              stage: '04 · Rescue Coordination',
              badge: 'DEMO WORKFLOW',
              items: ['Incident Management', 'Responder Dispatch Queue', 'Rescue Team Coordination', 'Authority & Admin Dashboards'],
            },
          ].map((col, idx) => (
            <div key={col.stage} className="relative bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE]">{col.stage}</div>
                <span className="inline-block text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]">
                  {col.badge}
                </span>
                <ul className="space-y-1.5 text-xs text-[#242824] dark:text-[#C5D1C7]">
                  {col.items.map((it) => (
                    <li key={it}>• {it}</li>
                  ))}
                </ul>
              </div>
              {idx < 3 && (
                <ArrowRight className="hidden lg:block w-4 h-4 text-[#183D32] dark:text-[#A8B9A0] absolute -right-3 top-1/2 -translate-y-1/2 bg-[#FAFAF7] dark:bg-[#101915] rounded-full" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. Seven-Stage Workflow */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            From Early Detection to Coordinated Response
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#A8B9A0] mt-1">
            Seven connected stages designed to support disaster preparedness and emergency coordination.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {WORKFLOW_STEPS.map((w, i) => {
            const Icon = STEP_ICONS[i % STEP_ICONS.length];
            return (
              <div
                key={w.step}
                className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4 flex flex-col gap-2 hover:border-[#183D32]/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#183D32] dark:text-[#A8B9A0]">{w.step}</span>
                  <Icon className="w-4 h-4 text-[#244B3B] dark:text-[#A8B9A0]" />
                </div>
                <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE] uppercase tracking-wide">
                  {w.label}
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{w.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Technology Behind NeerNetra */}
      <section ref={techRef} className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
          Technology with a Purpose
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Brain,
              title: 'AI & Machine Learning',
              items: ['Random Forest (Prototype)', 'Long Short-Term Memory (LSTM)', 'Flood-risk estimation', 'Rainfall and terrain analysis'],
            },
            {
              icon: MapIcon,
              title: 'Geospatial Intelligence',
              items: ['MapLibre GL JS (Active)', 'OpenStreetMap & GeoJSON (Active)', 'PostgreSQL / PostGIS (Planned Backend)', 'Geospatial visualization'],
            },
            {
              icon: Radio,
              title: 'Communication',
              items: ['Bluetooth Low Energy (Concept)', 'Multi-hop mesh relay prototype', 'Offline message queuing', 'Connectivity restoration sync'],
            },
            {
              icon: Database,
              title: 'Backend & Platform',
              items: ['React + TypeScript SPA (Active)', 'FastAPI Backend (Planned)', 'PostgreSQL Storage (Planned)', 'Role-based access & APIs'],
            },
          ].map((col) => {
            const Icon = col.icon;
            return (
              <div key={col.title} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
                <div className="w-9 h-9 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#A8B9A0] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">{col.title}</h3>
                <ul className="space-y-1.5 text-xs text-[#525B54] dark:text-[#C5D1C7]">
                  {col.items.map((it) => (
                    <li key={it}>• {it}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. What Makes NeerNetra Different */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
          Designed for the Challenges of Flash Floods
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              num: '01',
              icon: Brain,
              title: 'Early Flood Intelligence',
              desc: 'Prototype AI models designed to estimate potential flood risk before conditions become critical.',
              target: 'prediction' as const,
              img: PHOTO_ASSETS.satelliteCard,
            },
            {
              num: '02',
              icon: Bell,
              title: 'Hyper-Local Awareness',
              desc: 'Location-oriented alerts and flood information designed to make regional awareness more relevant.',
              target: 'alerts' as const,
              img: PHOTO_ASSETS.sirenCard,
            },
            {
              num: '03',
              icon: Radio,
              title: 'Offline Communication',
              desc: 'A BLE mesh communication concept intended to support emergency message relaying during cellular disruptions.',
              target: 'mesh' as const,
              img: PHOTO_ASSETS.commsTowerCard,
            },
            {
              num: '04',
              icon: Layers,
              title: 'Connected Rescue Response',
              desc: 'A unified workflow connecting emergency SOS submissions, incident management and responder coordination.',
              target: 'rescue' as const,
              img: PHOTO_ASSETS.rescueBoat,
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.num} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                <div className="sm:col-span-5 h-44 sm:h-auto">
                  <SafeImage src={f.img} alt={f.title} className="w-full h-full object-cover" fallbackTitle={f.title} />
                </div>
                <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#525B54] dark:text-[#A8B9A0]">
                      <span className="font-mono font-bold">{f.num}</span>
                      <Icon className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">{f.title}</h3>
                    <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{f.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModule(f.target)}
                    className="text-xs font-semibold text-[#183D32] dark:text-[#A8B9A0] hover:underline inline-flex items-center gap-1 w-fit cursor-pointer"
                  >
                    Learn More <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Future Development Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Where We Are Going
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
              Building the next generation of accessible flood preparedness technology.
            </p>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0] border border-[#DCDAD0]">
            PLANNED FUTURE MILESTONES
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROADMAP_ITEMS.map((item, idx) => {
            const Icon = ROADMAP_ICONS[idx % ROADMAP_ICONS.length];
            return (
              <div key={item.index} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] flex items-center justify-center text-[#183D32] dark:text-[#A8B9A0]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-mono text-xs text-[#525B54] dark:text-[#A8B9A0]">{item.index} · PLANNED</span>
                </div>
                <h3 className="text-base font-semibold text-[#183D32] dark:text-[#EEF2EE]">{item.title}</h3>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Team CipherNova */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 h-56 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D] bg-[#F0EDE5] dark:bg-[#1F3128] flex flex-col items-center justify-center text-center p-6">
          <Compass className="w-10 h-10 text-[#183D32] dark:text-[#A8B9A0] mb-2" />
          <div className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">CipherNova</div>
          <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-1">
            Team photograph placeholder · Verified member profiles can be added here
          </div>
        </div>
        <div className="lg:col-span-7 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#244B3B] dark:text-[#A8B9A0]">
            The Team Behind NeerNetra
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Driven by innovation. United by a shared mission.
          </h2>
          <p className="text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
            <strong>Team CipherNova</strong> is developing <strong>NeerNetra</strong> to bring proactive flood awareness, resilient offline communication concepts, and structured emergency coordination together in an accessible platform built for Indian communities.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Project:</strong> NeerNetra</span>
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Team:</strong> CipherNova</span>
            <span><strong className="text-[#183D32] dark:text-[#EEF2EE]">Focus:</strong> Environmental Technology &amp; Disaster Preparedness</span>
          </div>
        </div>
      </section>

      {/* 9. Project Impact & Vision Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DCDAD0] dark:border-[#2C4237] rounded-xl p-6 space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#242824] dark:text-[#EEF2EE]">Traditional Approach</h3>
          <ul className="space-y-2 text-xs text-[#525B54] dark:text-[#C5D1C7]">
            <li>• React after flooding occurs.</li>
            <li>• Depend heavily on cellular communication.</li>
            <li>• Disconnected emergency information.</li>
            <li>• Delayed coordination during rapid rises.</li>
          </ul>
        </div>
        <div className="bg-[#183D32] text-[#FAFAF7] rounded-xl p-6 space-y-3">
          <h3 className="font-display text-xl font-semibold">NeerNetra Vision</h3>
          <ul className="space-y-2 text-xs text-[#DCE5DD]">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#A8B9A0]" /> Earlier flood-risk awareness.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#A8B9A0]" /> Alternative offline communication concepts.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#A8B9A0]" /> Connected community information.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#A8B9A0]" /> Structured rescue coordination.</li>
          </ul>
        </div>
      </section>

      {/* 10. Prototype Transparency */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Built as a Functional Prototype. Designed for Real-World Impact.
          </h2>
          <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed max-w-4xl">
            NeerNetra is a functional demonstration ecosystem developed by Team CipherNova. Forecast outputs, river water levels, BLE mesh topologies and sensor readings may use clearly labeled demonstration data until verified integrations with authorized IMD, CWC, NDMA and SDMA data sources are established.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { tag: 'LIVE DATA', cls: 'bg-[#DCFCE7] text-[#166534]', desc: 'Information received from an active connected source (e.g., OSM, Open-Meteo).' },
            { tag: 'HISTORICAL DATA', cls: 'bg-[#FEF3C7] text-[#92400E]', desc: 'Previously recorded reference information.' },
            { tag: 'AI PREDICTION', cls: 'bg-[#E8F0E7] text-[#183D32]', desc: 'Output generated by the available prototype AI model.' },
            { tag: 'DEMO DATA', cls: 'bg-[#F0EDE5] text-[#525B54]', desc: 'Simulated information used to demonstrate platform functionality.' },
            { tag: 'PLANNED', cls: 'bg-[#DBEAFE] text-[#1E3A8A]', desc: 'Features under future development.' },
            { tag: 'UNAVAILABLE', cls: 'bg-[#F3F4F6] text-[#374151]', desc: 'Information or integration not currently accessible (e.g., live CWC gauges).' },
          ].map((s) => (
            <div key={s.tag} className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-1">
              <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${s.cls}`}>{s.tag}</span>
              <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0]">{s.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] flex items-center gap-1.5 pt-1">
          <Info className="w-3.5 h-3.5 shrink-0" />
          NeerNetra is not an official government emergency-warning service. Always follow instructions from authorized disaster-management authorities.
        </p>
      </section>

      {/* 11. Final Call to Action */}
      <section className="relative rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
        <SafeImage
          src={PHOTO_ASSETS.watershedTerrain}
          alt="Indian river valley landscape"
          className="w-full h-full object-cover absolute inset-0"
          fallbackTitle="Together, We Can Build a Safer Tomorrow"
        />
        <div className="absolute inset-0 bg-[#183D32]/82" />
        <div className="relative z-10 p-8 sm:p-12 text-center text-[#FAFAF7] max-w-3xl mx-auto space-y-4">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            Together, We Can Build a Safer Tomorrow.
          </h2>
          <p className="text-sm text-[#DCE5DD]">
            Explore how NeerNetra connects flood intelligence, community preparedness and emergency coordination in one ecosystem.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActiveModule('map')}
              className="px-4 py-2.5 rounded-lg bg-[#FAFAF7] text-[#183D32] hover:bg-[#F0EDE5] text-xs font-semibold cursor-pointer"
            >
              Explore Live Flood Map
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('community')}
              className="px-4 py-2.5 rounded-lg border border-[#FAFAF7]/70 text-[#FAFAF7] hover:bg-white/10 text-xs font-semibold cursor-pointer"
            >
              View Community Updates
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('resources')}
              className="px-4 py-2.5 rounded-lg border border-[#FAFAF7]/70 text-[#FAFAF7] hover:bg-white/10 text-xs font-semibold cursor-pointer"
            >
              Emergency Preparedness Guide
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
