import React, { useMemo, useState } from 'react';
import {
  Map as MapIcon,
  BrainCircuit,
  Bell,
  Radio,
  AlertOctagon,
  LifeBuoy,
  Shield,
  Navigation,
  Activity,
  Smartphone,
  Users,
  BookOpen,
  BarChart3,
  Settings,
  Info,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { ModuleId } from '../types';

type ModuleGroup = 'All' | 'Predict & Sense' | 'Warn & Survive' | 'Rescue & Command' | 'Civic & Platform';

interface ModuleCardSpec {
  id: ModuleId;
  num: string;
  group: Exclude<ModuleGroup, 'All'>;
  title: string;
  desc: string;
  tag: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_MODULES: ModuleCardSpec[] = [
  {
    id: 'map',
    num: '01',
    group: 'Predict & Sense',
    title: 'Live Flood Map',
    desc: 'Satellite GIS radar covering 36 States/UTs, 726 districts, and 43 real rivers with flood-risk shading.',
    tag: 'GIS · GeoJSON',
    accent: '#0E5A6D',
    icon: MapIcon,
  },
  {
    id: 'prediction',
    num: '02',
    group: 'Predict & Sense',
    title: 'AI Flood Prediction',
    desc: 'Interactive 6–72h hydro-meteorological forecast simulator powered by Random Forest + LSTM logic.',
    tag: 'RF + LSTM',
    accent: '#026AA2',
    icon: BrainCircuit,
  },
  {
    id: 'sensors',
    num: '03',
    group: 'Predict & Sense',
    title: 'Sensor Detection Engine',
    desc: 'Live DeviceMotion probe and storm simulator tracking barometer drop (>3 hPa) & shock (>3.5G).',
    tag: 'Hardware + Sim',
    accent: '#C85A26',
    icon: Activity,
  },
  {
    id: 'monitoring',
    num: '04',
    group: 'Predict & Sense',
    title: 'Background Monitor',
    desc: 'Android Doze-bypass readiness checks, permission guidance, and low-battery watchdog (<5%/day).',
    tag: '24/7 Watchdog',
    accent: '#16794F',
    icon: Smartphone,
  },
  {
    id: 'alerts',
    num: '05',
    group: 'Warn & Survive',
    title: 'Smart Alert Centre',
    desc: 'Hyper-local red/amber advisories, multilingual toggles, evacuation countdown timer, and siren test.',
    tag: 'DND Override',
    accent: '#B91C1C',
    icon: Bell,
  },
  {
    id: 'mesh',
    num: '06',
    group: 'Warn & Survive',
    title: 'Offline SOS Mesh',
    desc: 'Multi-hop Bluetooth mesh simulator relaying encrypted distress packets up to 7 hops with zero signal.',
    tag: 'TTL = 7 Hops',
    accent: '#0E5A6D',
    icon: Radio,
  },
  {
    id: 'sos',
    num: '07',
    group: 'Warn & Survive',
    title: 'Emergency SOS',
    desc: 'One-tap citizen distress request attaching triage category, victim count, battery, and live GPS.',
    tag: '5-sec GPS',
    accent: '#DC2626',
    icon: AlertOctagon,
  },
  {
    id: 'routing',
    num: '08',
    group: 'Warn & Survive',
    title: 'Safe Routing & Shelters',
    desc: 'MapLibre corridor routing avoiding flooded roads and guiding citizens to elevated shelters.',
    tag: '1,200+ Tiles',
    accent: '#16794F',
    icon: Navigation,
  },
  {
    id: 'rescue',
    num: '09',
    group: 'Rescue & Command',
    title: 'Rescue Coordination',
    desc: 'Assign boat squads, track incident dispatch lifecycle stages, and inspect victim GPS breadcrumbs.',
    tag: 'Live Dispatch',
    accent: '#B45309',
    icon: LifeBuoy,
  },
  {
    id: 'ndrf',
    num: '10',
    group: 'Rescue & Command',
    title: 'NDRF Command Dashboard',
    desc: 'Unified operations desk with triage queues, hospital hubs, evacuation staging points, and exports.',
    tag: 'Command Hub',
    accent: '#183D32',
    icon: Shield,
  },
  {
    id: 'analytics',
    num: '11',
    group: 'Rescue & Command',
    title: 'Analytics & Reports',
    desc: 'Seasonal monsoon charts, alert trends, basin risk distributions, and one-click CSV data exports.',
    tag: 'CSV Reports',
    accent: '#026AA2',
    icon: BarChart3,
  },
  {
    id: 'community',
    num: '12',
    group: 'Civic & Platform',
    title: 'Community Updates',
    desc: 'Crowdsourced roadblock, water-level, and shelter reports with authority verification workflows.',
    tag: 'Verified Feed',
    accent: '#0D9488',
    icon: Users,
  },
  {
    id: 'resources',
    num: '13',
    group: 'Civic & Platform',
    title: 'Resources & Safety',
    desc: 'Interactive Before/During/After flood preparedness checklist plus offline helplines (112 / 1077).',
    tag: 'Checklists',
    accent: '#16794F',
    icon: BookOpen,
  },
  {
    id: 'admin',
    num: '14',
    group: 'Civic & Platform',
    title: 'Admin Panel',
    desc: 'Role-gated user management, basin risk overrides for drills, audit logs, and state reset controls.',
    tag: 'RBAC Admin',
    accent: '#475569',
    icon: Settings,
  },
  {
    id: 'about',
    num: '15',
    group: 'Civic & Platform',
    title: 'Architecture & Research',
    desc: '19 live REST APIs, government systems matrix, trained ML validation metrics, and architecture docs.',
    tag: '19 REST APIs',
    accent: '#183D32',
    icon: Info,
  },
];

const GROUPS: ModuleGroup[] = [
  'All',
  'Predict & Sense',
  'Warn & Survive',
  'Rescue & Command',
  'Civic & Platform',
];

export const ModuleExplorerGrid: React.FC = () => {
  const { setActiveModule, alerts, sosRequests, rescueTeams, communityReports, meshNodes } =
    usePlatform();
  const [group, setGroup] = useState<ModuleGroup>('All');

  const liveBadgeFor = (id: ModuleId): string | null => {
    switch (id) {
      case 'alerts':
        return `${alerts.filter((a) => a.status === 'Active').length} active`;
      case 'sos':
        return `${sosRequests.length} beacons`;
      case 'rescue':
        return `${rescueTeams.length} teams`;
      case 'mesh':
        return `${meshNodes.length} nodes`;
      case 'community':
        return `${communityReports.length} reports`;
      default:
        return null;
    }
  };

  const filtered = useMemo(
    () => (group === 'All' ? ALL_MODULES : ALL_MODULES.filter((m) => m.group === group)),
    [group]
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Platform Modules · 15 Interactive Workspaces
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
            Explore Every NeerNetra Feature
          </h2>
          <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Built end-to-end from satellite ingestion and AI forecasting to offline citizen survival and NDRF rescue coordination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`px-3 py-1.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                group === g
                  ? 'bg-[#183D32] border-[#183D32] text-white'
                  : 'bg-white dark:bg-[#141F19] border-[#DCE0D8] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0] hover:border-[#183D32]/40'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
        {filtered.map((mod) => {
          const Icon = mod.icon;
          const liveBadge = liveBadgeFor(mod.id);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className="nn-card-lift group text-left bg-white dark:bg-[#131F19] border border-[#E2E5DD] dark:border-[#24362D] hover:border-[#183D32]/50 dark:hover:border-[#A8D1B5]/45 rounded-xl p-4 flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="w-9 h-9 rounded-lg bg-[#F0EDE5] dark:bg-[#1D2E25] border border-[#E2DFD5] dark:border-[#2B4236] flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5] shrink-0 transition-colors group-hover:bg-[#183D32] group-hover:text-white group-hover:border-[#183D32]">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {liveBadge && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E8F5EC] dark:bg-[#163323] text-[#166534] dark:text-[#86EFAC] text-[9.5px] font-mono font-semibold tabular-nums">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                        {liveBadge}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-[#F5F5F1] dark:bg-[#0F1914] border border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#8EA292] text-[9.5px] font-mono">
                      {mod.tag}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-[14px] font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                    {mod.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#525B54] dark:text-[#9CB0A1] leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#ECEEE8] dark:border-[#24362D] text-[11px]">
                <span className="text-[#667068] dark:text-[#7F9485] font-mono">
                  {mod.num} · {mod.group}
                </span>
                <span className="text-[#183D32] dark:text-[#A8D1B5] font-medium inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  Open <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
