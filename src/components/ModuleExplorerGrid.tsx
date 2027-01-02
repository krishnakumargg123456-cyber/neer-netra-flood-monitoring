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
    desc: 'Interactive 6–72h hydro-meteorological forecast powered by 25-tree RF + L2 LogReg.',
    tag: '25-Tree RF',
    accent: '#0B6A88',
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
    accent: '#A62828',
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
    accent: '#A62828',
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
    <section className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DFDDD4] dark:border-[#23332B] pb-4">
        <div className="space-y-1.5">
          <div className="nn-eyebrow">Platform Index · 15 Workspaces</div>
          <h2 className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.02em] text-[#171D19] dark:text-white leading-[1.08]">
            Explore every NeerNetra capability
          </h2>
          <p className="text-xs sm:text-sm text-[#4E5850] dark:text-[#A4B5AA]">
            End-to-end workspaces from satellite ingestion and ensemble forecasting to offline survival and rescue dispatch.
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
                  ? 'bg-[#13342A] border-[#13342A] text-white'
                  : 'bg-white dark:bg-[#141F19] border-[#DFDDD4] dark:border-[#24362D] text-[#4E5850] dark:text-[#A8B9A0] hover:border-[#13342A]/40'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Crisp Hairline Architectural Directory Grid (Zero Box-Soup) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border border-[#DFDDD4] dark:border-[#23332B] rounded-lg overflow-hidden gap-px bg-[#DFDDD4] dark:bg-[#23332B]">
        {filtered.map((mod) => {
          const Icon = mod.icon;
          const liveBadge = liveBadgeFor(mod.id);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className="group text-left bg-white dark:bg-[#141E19] hover:bg-[#F5F3EE] dark:hover:bg-[#192620] p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] font-medium text-[#6B756D] dark:text-[#7F9485] tabular-nums">
                      {mod.num}
                    </span>
                    <span className="w-7 h-7 rounded-md bg-[#ECE9E0] dark:bg-[#1D2E25] flex items-center justify-center text-[#13342A] dark:text-[#95E2B4] shrink-0 transition-colors group-hover:bg-[#13342A] group-hover:text-white">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {liveBadge && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-[#175132] dark:text-[#7ED4A3] tabular-nums">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#175132] dark:bg-[#5EC98E]" aria-hidden="true" />
                        {liveBadge}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-[#6B756D] dark:text-[#84988B]">
                      {mod.tag}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-[20px] font-medium text-[#171D19] dark:text-white leading-snug group-hover:text-[#13342A] dark:group-hover:text-[#95E2B4] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#4E5850] dark:text-[#9CB0A1] leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] pt-1">
                <span className="text-[#6B756D] dark:text-[#7F9485] font-mono uppercase tracking-wider text-[10px]">
                  {mod.group}
                </span>
                <span className="text-[#13342A] dark:text-[#95E2B4] font-medium inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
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
