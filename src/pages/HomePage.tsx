import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Bell,
  Search,
  Sun,
  Moon,
  ArrowRight,
  Menu,
  LogIn,
  AlertTriangle,
  ExternalLink,
  Languages,
  Github,
  Shield,
  Volume2,
  Activity,
  Smartphone,
  Navigation,
  Lock,
  Clock,
  Presentation,
  ArrowUpRight,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { HACKATHON_META } from '../data/pdfContent';
import { HeroLiveMapCard } from '../components/HeroLiveMapCard';
import { CitizenAppShowcase } from '../components/CitizenAppShowcase';
import { LiveBasinPulse } from '../components/LiveBasinPulse';
import { LiveIntelligenceDesk } from '../components/LiveIntelligenceDesk';
import { LiveHazardsTicker } from '../components/LiveHazardsTicker';
import { AIBriefingCard } from '../components/AIBriefingCard';
import { MLModelMetricsCard } from '../components/MLModelMetricsCard';
import { InteractiveFeatureStudio } from '../components/InteractiveFeatureStudio';
import { LiveCrossTabMeshPanel } from '../components/LiveCrossTabMeshPanel';
import { ModuleExplorerGrid } from '../components/ModuleExplorerGrid';
import { AnimatedCounter, ScrollReveal } from '../components/ShowcaseMotion';
import { UnifiedSidebar } from '../components/UnifiedSidebar';
import { SafeImage } from '../components/ui/Shared';
import type { ModuleId } from '../types';

const FEATURE_DIRECTORY: { label: string; module: ModuleId; category: string }[] = [
  { label: 'Live Flood Map', module: 'map', category: 'GIS' },
  { label: 'AI Flood Prediction', module: 'prediction', category: 'Forecast' },
  { label: 'Smart Alert Centre', module: 'alerts', category: 'Alerts' },
  { label: 'Offline SOS Mesh Network', module: 'mesh', category: 'Offline BLE' },
  { label: 'Emergency SOS', module: 'sos', category: 'Citizen' },
  { label: 'Rescue Coordination', module: 'rescue', category: 'Operations' },
  { label: 'NDRF Command Dashboard', module: 'ndrf', category: 'Command' },
  { label: 'Safe Routing & Shelters', module: 'routing', category: 'Routes' },
  { label: 'Sensor Detection Engine', module: 'sensors', category: 'Sensors' },
  { label: 'Background Monitoring', module: 'monitoring', category: 'Android' },
  { label: 'Community Updates', module: 'community', category: 'Reports' },
  { label: 'Resources & Safety', module: 'resources', category: 'Preparedness' },
  { label: 'Analytics & Reports', module: 'analytics', category: 'Reports' },
  { label: 'Admin Panel', module: 'admin', category: 'Admin' },
  { label: 'About & Research', module: 'about', category: 'Platform' },
];

function getISTTime(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export const HomePage: React.FC = () => {
  const {
    setActiveModule,
    openBasinOnMap,
    basins,
    alerts,
    sosRequests,
    rescueTeams,
    meshNodes,
    triggerSiren,
    theme,
    toggleTheme,
    language,
    toggleLanguage,
    setCommandPaletteOpen,
    setPitchModeOpen,
    currentUser,
    openAuthModal,
    backendStatus,
    sseConnected,
    dbInfo,
  } = usePlatform();
  const t = UI_TEXT[language];

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [liveClock, setLiveClock] = useState<string>(() => getISTTime());
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const unreadAlerts = alerts.filter((a) => a.status === 'Active');
  const unreadCount = unreadAlerts.length;
  const highRiskCount = basins.filter((b) => b.riskLevel === 'High').length;
  const rescuedCount = sosRequests.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length;
  const onlineMeshNodes = meshNodes.filter((n) => n.status !== 'Out of Range').length;

  useEffect(() => {
    const id = window.setInterval(() => setLiveClock(getISTTime()), 1000);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { basins: basins.slice(0, 4), features: FEATURE_DIRECTORY.slice(0, 5) };
    return {
      basins: basins
        .filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.state.toLowerCase().includes(q) ||
            b.district.toLowerCase().includes(q)
        )
        .slice(0, 5),
      features: FEATURE_DIRECTORY.filter(
        (f) => f.label.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
      ).slice(0, 5),
    };
  }, [searchQuery, basins]);

  const solutions = [
    {
      title: 'Flood Forecasting',
      desc: '72-hour rainfall, runoff, and discharge modeling across 12 major Indian basins.',
      cta: 'Open forecast',
      image: PHOTO_ASSETS.satelliteCard,
      alt: 'Earth observation satellite orbiting above monsoon clouds over South Asia',
      target: 'prediction' as ModuleId,
    },
    {
      title: 'Local Siren Alerts',
      desc: 'Threshold-based advisories, evacuation countdowns, and DND-bypass audio sirens.',
      cta: 'Alert centre',
      image: PHOTO_ASSETS.sirenCard,
      alt: 'Outdoor red emergency warning siren mast standing above green trees',
      target: 'alerts' as ModuleId,
    },
    {
      title: 'Offline BLE Mesh',
      desc: 'Encrypted peer-to-peer SOS relays up to 7 hops when mobile networks fail.',
      cta: 'Mesh network',
      image: PHOTO_ASSETS.commsTowerCard,
      alt: 'Communications relay tower rising over forested mountain ridges',
      target: 'mesh' as ModuleId,
    },
    {
      title: 'Rescue Dispatch',
      desc: 'Live NDRF triage queues, boat squad assignments, and 5-second GPS trails.',
      cta: 'Operations desk',
      image: PHOTO_ASSETS.rescueBoat,
      alt: 'Disaster response team operating an inflatable boat through a flooded village lane',
      target: 'rescue' as ModuleId,
    },
  ];

  const fieldStories = [
    {
      title: 'Catchment Gauging',
      meta: 'Stage & rainfall sensing',
      image: PHOTO_ASSETS.fieldGauge,
      alt: 'Concrete metric river gauge rising from fast monsoon water beside a solar weather mast in northern India',
      target: 'sensors' as ModuleId,
    },
    {
      title: 'Flooded Corridors',
      meta: 'Blackout routing & relay',
      image: PHOTO_ASSETS.floodBlackout,
      alt: 'Aerial documentary view of a breached river embankment and inundated rural settlements during monsoon',
      target: 'mesh' as ModuleId,
    },
    {
      title: 'Elevated Shelters',
      meta: 'Verified relief readiness',
      image: PHOTO_ASSETS.evacShelter,
      alt: 'Bright government school hall prepared as a flood relief shelter with bedding mats and Indian volunteers packing supplies',
      target: 'routing' as ModuleId,
    },
  ];

  const mobileCapabilities = [
    {
      icon: Activity,
      title: 'Barometer & Impact Detection',
      desc: 'Flags rapid pressure drops (>3 hPa) and shock spikes (>3.5G) for trapped users.',
      module: 'sensors' as ModuleId,
    },
    {
      icon: Navigation,
      title: 'Offline Vector Routing',
      desc: 'Pre-cached corridors guide evacuees away from flooded roads toward high ground.',
      module: 'routing' as ModuleId,
    },
    {
      icon: Smartphone,
      title: 'Background Watchdog',
      desc: 'Low-power passive relay service stays armed under 5% daily battery draw.',
      module: 'monitoring' as ModuleId,
    },
    {
      icon: Lock,
      title: '15% Auto-Save SOS',
      desc: 'Stores last known GPS altitude and triage details before battery depletion.',
      module: 'sos' as ModuleId,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F6F6F2] dark:bg-[#0E1512] text-[#1C201D] dark:text-[#ECF1ED]">
      {/* Fixed Left Sidebar */}
      <aside className="hidden lg:block fixed top-0 left-0 bottom-0 w-[188px] z-40">
        <UnifiedSidebar />
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden flex">
          <div className="w-[228px] h-full shadow-2xl">
            <UnifiedSidebar
              onNavigate={() => setMobileNavOpen(false)}
              showCloseButton
              onClose={() => setMobileNavOpen(false)}
            />
          </div>
          <div
            className="flex-1 bg-black/45"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:ml-[188px] min-w-0 flex flex-col">
        {/* 1. Quiet Operational Ticker */}
        <div className="bg-[#0F231C] text-[#DCE6DE] border-b border-[#1D352C] px-4 sm:px-8 py-1.5 text-[10.5px] font-mono">
          <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-white font-medium">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    backendStatus === 'online'
                      ? 'bg-[#4ADE80]'
                      : isOnline
                      ? 'bg-[#7DD3FC]'
                      : 'bg-[#F59E0B]'
                  }`}
                  aria-hidden="true"
                />
                {backendStatus === 'online'
                  ? `API LIVE · ${sseConnected ? 'SSE' : 'SYNC'}`
                  : isOnline
                  ? 'LIVE FEEDS ONLINE'
                  : 'OFFLINE CACHE'}
              </span>
              <span className="inline-flex items-center gap-1 text-[#A7C4B1] tabular-nums">
                <Clock className="w-3 h-3" />
                {liveClock}
              </span>
              <span className="hidden lg:inline text-[#8CA695]">
                {dbInfo ? `SQLite ${dbInfo.sizeKb}KB` : 'Open-Meteo · GloFAS · USGS · NASA EONET'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveModule('alerts')}
                className="inline-flex items-center gap-1.5 text-[#FCA5A5] hover:text-white transition-colors cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
                <span>{unreadCount} Active Alerts</span>
              </button>
              <span className="text-white/20 hidden sm:inline" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => triggerSiren('NeerNetra Emergency Siren Test')}
                className="hidden sm:inline-flex items-center gap-1 text-[#DCE6DE] hover:text-white transition-colors cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                <span>Siren Test</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Documentary Full-Bleed Hero + Live Satellite Radar */}
        <section className="relative overflow-hidden border-b border-[#E2E2DC] dark:border-[#1E2E26]">
          <img
            src={PHOTO_ASSETS.heroRiver}
            alt="Sunlit Indian river valley with historic stone bridge, green banks, and misty foothills"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#F6F6F2]/96 via-[#F6F6F2]/88 to-[#F6F6F2]/40 dark:from-[#0C1411]/96 dark:via-[#0C1411]/88 dark:to-[#0C1411]/46"
          />

          <div className="relative z-20 max-w-[1380px] mx-auto px-4 sm:px-8 pt-4 pb-10 sm:pb-14">
            {/* Clean Utility Header */}
            <header className="flex items-center justify-between gap-3 mb-8 sm:mb-10">
              <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-[380px]">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-md bg-white/95 dark:bg-[#141E19]/95 border border-[#DCDCD5] dark:border-[#23332B] text-[#13342A] dark:text-[#ECF1ED] shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div className="relative flex-1 min-w-0">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-white/95 dark:bg-[#141E19]/95 border border-[#DCDCD5] dark:border-[#23332B]">
                    <Search className="w-4 h-4 text-[#525B54] dark:text-[#98ADA0] shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full bg-transparent text-xs sm:text-[13px] text-[#1C201D] dark:text-[#ECF1ED] placeholder:text-[#6B756D] dark:placeholder:text-[#84988B] focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => setCommandPaletteOpen(true)}
                      aria-label="Open quick jump command palette"
                      className="hidden sm:inline-block text-[10px] font-mono text-[#6B756D] dark:text-[#98ADA0] border border-[#DCDCD5] dark:border-[#2A3C33] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      ⌘K
                    </button>
                  </div>

                  {searchFocused && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#141E19] border border-[#DCDCD5] dark:border-[#23332B] rounded-lg shadow-lg p-1.5 z-50 max-h-[320px] overflow-y-auto">
                      {searchResults.basins.length > 0 && (
                        <div className="mb-1.5">
                          <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#6B756D]">
                            River Basins
                          </div>
                          {searchResults.basins.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onMouseDown={() => openBasinOnMap(b.id)}
                              className="w-full px-2.5 py-1.5 rounded text-left text-xs flex items-center justify-between hover:bg-[#F2F2EC] dark:hover:bg-[#1D2B24] cursor-pointer"
                            >
                              <span className="font-medium text-[#13342A] dark:text-[#ECF1ED]">
                                {b.name} — {b.district}
                              </span>
                              <span className="text-[10px] font-mono text-[#525B54] dark:text-[#98ADA0]">
                                {b.riskLevel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#6B756D]">
                          Workspaces
                        </div>
                        {searchResults.features.map((f) => (
                          <button
                            key={f.module}
                            type="button"
                            onMouseDown={() => setActiveModule(f.module)}
                            className="w-full px-2.5 py-1.5 rounded text-left text-xs flex items-center justify-between hover:bg-[#F2F2EC] dark:hover:bg-[#1D2B24] cursor-pointer"
                          >
                            <span className="text-[#1C201D] dark:text-[#ECF1ED]">{f.label}</span>
                            <span className="text-[10px] font-mono text-[#525B54] dark:text-[#98ADA0]">{f.category}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Header Controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        setActiveModule('alerts');
                        return;
                      }
                      setNotifOpen((v) => !v);
                    }}
                    aria-label="Open notifications"
                    className="relative w-9 h-9 rounded-md bg-white/95 dark:bg-[#141E19]/95 border border-[#DCDCD5] dark:border-[#23332B] flex items-center justify-center text-[#1C201D] dark:text-[#ECF1ED] hover:bg-white dark:hover:bg-[#1D2B24] transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#B91C1C] text-white text-[9.5px] font-semibold flex items-center justify-center tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-1.5 w-[310px] bg-white dark:bg-[#141E19] border border-[#DCDCD5] dark:border-[#23332B] rounded-lg shadow-lg overflow-hidden z-50">
                      <div className="px-4 py-2.5 border-b border-[#ECECE6] dark:border-[#23332B] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#13342A] dark:text-[#ECF1ED]">
                          Active Alerts ({unreadCount})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            setActiveModule('alerts');
                          }}
                          className="text-[11px] font-medium text-[#13342A] dark:text-[#8FBFA0] hover:underline cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      <div className="divide-y divide-[#ECECE6] dark:divide-[#23332B] max-h-[260px] overflow-y-auto">
                        {unreadAlerts.slice(0, 4).map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              setActiveModule('alerts');
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] cursor-pointer"
                          >
                            <div className="text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                              {a.category} · {a.location}
                            </div>
                            <div className="text-xs font-medium text-[#1C201D] dark:text-[#ECF1ED] mt-0.5 line-clamp-1">
                              {a.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleLanguage}
                  aria-label="Switch language between English and Hindi"
                  title="Toggle English / हिन्दी"
                  className="h-9 px-2.5 rounded-md bg-white/95 dark:bg-[#141E19]/95 border border-[#DCDCD5] dark:border-[#23332B] flex items-center gap-1 text-xs font-medium text-[#13342A] dark:text-[#ECF1ED] hover:bg-white dark:hover:bg-[#1D2B24] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'हिन्दी' : 'EN'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                  className="w-9 h-9 rounded-md bg-white/95 dark:bg-[#141E19]/95 border border-[#DCDCD5] dark:border-[#23332B] flex items-center justify-center text-[#1C201D] dark:text-[#ECF1ED] hover:bg-white dark:hover:bg-[#1D2B24] transition-colors cursor-pointer"
                >
                  {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in or create account'}
                  className={`h-9 rounded-md border flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap ${
                    currentUser
                      ? 'w-9 bg-[#13342A] border-[#13342A] text-white text-[11px] font-semibold'
                      : 'w-9 sm:w-auto sm:px-3 sm:gap-1.5 bg-white/95 dark:bg-[#141E19]/95 border-[#DCDCD5] dark:border-[#23332B] text-[#13342A] dark:text-[#ECF1ED] hover:bg-white dark:hover:bg-[#1D2B24] text-xs font-medium'
                  }`}
                >
                  {currentUser ? (
                    currentUser.avatarInitials
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span className="hidden sm:inline">{t.signIn}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModule('ndrf')}
                  className="hidden sm:inline-flex h-9 px-3.5 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t.openDashboard}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Hero Split: Editorial Statement + Live Radar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-5 space-y-5">
                <div className="nn-enter space-y-3">
                  <div className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#13342A] dark:text-[#8FBFA0]">
                    Early Flood Warning &amp; Response · India
                  </div>
                  <h1 className="font-display text-[clamp(2.65rem,4.6vw,4.1rem)] font-semibold leading-[1.03] tracking-[-0.025em]">
                    <span className="block text-[#141A16] dark:text-[#F4F6F4]">{t.heroTitleTop}</span>
                    <span className="block text-[#13342A] dark:text-[#9FC6AD] italic">{t.heroTitleBottom}</span>
                  </h1>
                </div>

                <p className="nn-enter-delay-1 text-[15px] text-[#2B332D] dark:text-[#C8D4CC] leading-relaxed max-w-md">
                  {t.heroSubtitle}
                </p>

                <div className="nn-enter-delay-2 flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="h-10 px-4.5 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>{t.exploreMap}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('ndrf')}
                    className="h-10 px-4 rounded-md bg-white/95 dark:bg-[#141E19]/95 hover:bg-white dark:hover:bg-[#1D2B24] border border-[#CBCFC6] dark:border-[#2A3C33] text-[#13342A] dark:text-[#ECF1ED] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="w-4 h-4" />
                    <span>Command Centre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPitchModeOpen(true)}
                    className="h-10 px-2.5 text-[13px] font-medium text-[#13342A] dark:text-[#B4D4C0] hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>Overview Deck</span>
                  </button>
                </div>

                <div className="nn-enter-delay-3 pt-4 border-t border-[#D2D6CE] dark:border-[#23332B] flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-[#48524A] dark:text-[#98ADA0]">
                  <span>36 States / UTs</span>
                  <span>726 Districts</span>
                  <span>43 Rivers</span>
                  <span>{basins.length} Basins</span>
                </div>
              </div>

              <div className="lg:col-span-7 nn-enter-delay-1 nn-hero-glow rounded-xl">
                <HeroLiveMapCard />
              </div>
            </div>
          </div>
        </section>

        {/* Main Editorial Content Container */}
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-12">
          {/* 3. Hairline 4-Metric Operational Bar */}
          <ScrollReveal>
            <section
              aria-label="Operational Summary"
              className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E7E0] dark:divide-[#23332B]"
            >
              {[
                {
                  dot: 'bg-[#B91C1C]',
                  label: 'Active Advisories',
                  target: unreadCount,
                  suffix: '',
                  meta: `${alerts.length} logged in queue`,
                  mod: 'alerts' as ModuleId,
                },
                {
                  dot: 'bg-[#C2410C]',
                  label: 'High-Risk Basins',
                  target: highRiskCount,
                  suffix: ` / ${basins.length}`,
                  meta: 'At or above danger mark',
                  mod: 'map' as ModuleId,
                },
                {
                  dot: 'bg-[#15803D]',
                  label: 'Rescue Cases',
                  target: sosRequests.length,
                  suffix: ' SOS',
                  meta: `${rescueTeams.length} teams · ${rescuedCount} resolved`,
                  mod: 'rescue' as ModuleId,
                },
                {
                  dot: 'bg-[#0369A1]',
                  label: 'Mesh Relay Nodes',
                  target: onlineMeshNodes,
                  suffix: ' online',
                  meta: 'TTL 7 hops · 5s GPS sync',
                  mod: 'mesh' as ModuleId,
                },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setActiveModule(stat.mod)}
                  className="group text-left px-5 py-4 hover:bg-[#F6F6F2] dark:hover:bg-[#19251F] transition-colors flex flex-col gap-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#525B54] dark:text-[#98ADA0]">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${stat.dot}`} aria-hidden="true" />
                      {stat.label}
                    </span>
                    <ArrowRight className="w-3 h-3 opacity-35 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-mono text-[26px] font-semibold text-[#13342A] dark:text-white tracking-tight tabular-nums">
                    <AnimatedCounter target={stat.target} suffix={stat.suffix} />
                  </div>
                  <div className="text-[11px] text-[#6B756D] dark:text-[#84988B]">{stat.meta}</div>
                </button>
              ))}
            </section>
          </ScrollReveal>

          {/* 4. Documentary Field Operations Photo Essay (Fresh Real Photography) */}
          <ScrollReveal>
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#525B54] dark:text-[#98ADA0]">
                    Field Context
                  </div>
                  <h2 className="font-display text-2xl sm:text-[32px] font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
                    Built for real monsoon conditions
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="px-3.5 py-2 rounded-md bg-[#FEF2F2] hover:bg-[#FEE2E2] dark:bg-[#2F1616] dark:hover:bg-[#3D1D1D] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t.emergencySOS}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {fieldStories.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveModule(item.target)}
                    className="nn-card-lift group text-left rounded-xl overflow-hidden bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#182820]">
                      <SafeImage
                        src={item.image}
                        alt={item.alt}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        fallbackTitle={item.title}
                      />
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#1C201D] dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11.5px] text-[#525B54] dark:text-[#98ADA0] truncate">
                          {item.meta}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#525B54] dark:text-[#98ADA0] shrink-0 group-hover:text-[#13342A] dark:group-hover:text-white transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </ScrollReveal>

          {/* 5. Live Satellite Feed & Stack Health Strip */}
          <ScrollReveal>
            <LiveHazardsTicker />
          </ScrollReveal>

          {/* 6. Core Capabilities (Crisp 4-Across Photographic Row) */}
          <ScrollReveal>
            <section className="space-y-4">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#525B54] dark:text-[#98ADA0]">
                    Platform Pillars
                  </div>
                  <h2 className="font-display text-2xl sm:text-[32px] font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
                    From early signal to rescue dispatch
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                {solutions.map((card) => (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => setActiveModule(card.target)}
                    className="nn-card-lift group text-left bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] hover:border-[#13342A]/35 rounded-xl overflow-hidden flex flex-col cursor-pointer"
                  >
                    <div className="aspect-[16/10] relative overflow-hidden bg-[#16261F]">
                      <SafeImage
                        src={card.image}
                        alt={card.alt}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        fallbackTitle={card.title}
                      />
                    </div>
                    <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-[#1C201D] dark:text-white leading-snug">
                          {card.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#525B54] dark:text-[#A4B5AA] leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#13342A] dark:text-[#8FBFA0] group-hover:underline underline-offset-4">
                        {card.cta}
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </ScrollReveal>

          {/* 7. Live Multi-Source Basin Forecast & Hydrograph */}
          <ScrollReveal>
            <LiveIntelligenceDesk />
          </ScrollReveal>

          {/* 8. Bilingual Advisory & Trained ML Holdout Validation */}
          <ScrollReveal>
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
              <div className="xl:col-span-6">
                <AIBriefingCard />
              </div>
              <div className="xl:col-span-6">
                <MLModelMetricsCard />
              </div>
            </section>
          </ScrollReveal>

          {/* 9. Monitored River Basins (Auto-Synced Live Open-Meteo Telemetry) */}
          <ScrollReveal>
            <LiveBasinPulse />
          </ScrollReveal>

          {/* 10. ONE Intentional Dark Editorial Band: Interactive System Architecture */}
          <ScrollReveal>
            <InteractiveFeatureStudio />
          </ScrollReveal>

          {/* 11. Citizen Edge Companion + Documentary Valley Photo + Live Peer Relay */}
          <ScrollReveal>
            <section className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl overflow-hidden">
              <div className="grid grid-cols-1 xl:grid-cols-12">
                <div className="xl:col-span-4 bg-[#EFECE4] dark:bg-[#111A16] border-b xl:border-b-0 xl:border-r border-[#E2E2DC] dark:border-[#23332B] p-6 sm:p-8 flex items-center justify-center">
                  <CitizenAppShowcase />
                </div>

                <div className="xl:col-span-8 p-5 sm:p-8 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    <div className="md:col-span-7 space-y-2">
                      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#525B54] dark:text-[#98ADA0]">
                        Offline Companion
                      </div>
                      <h2 className="font-display text-2xl sm:text-[30px] font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
                        Works when cellular networks drop out
                      </h2>
                      <p className="text-xs sm:text-[13px] text-[#525B54] dark:text-[#A4B5AA] leading-relaxed">
                        Send a live peer-to-peer message between browser tabs below, or switch through the four Android companion views showing safe status, red-zone siren, SOS triage, and cached vector maps.
                      </p>
                    </div>
                    <div className="md:col-span-5 rounded-lg overflow-hidden aspect-[16/10] bg-[#182820] border border-[#E2E2DC] dark:border-[#23332B]">
                      <SafeImage
                        src={PHOTO_ASSETS.citizenValleyPhone}
                        alt="Indian resident on a wet concrete terrace checking a map outline on a smartphone above a misty river valley"
                        className="w-full h-full object-cover"
                        fallbackTitle="Offline Companion"
                      />
                    </div>
                  </div>

                  <LiveCrossTabMeshPanel />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mobileCapabilities.map((cap) => {
                      const Icon = cap.icon;
                      return (
                        <button
                          key={cap.title}
                          type="button"
                          onClick={() => setActiveModule(cap.module)}
                          className="nn-card-lift text-left rounded-lg border border-[#E2E2DC] dark:border-[#23332B] bg-[#F6F6F2] dark:bg-[#0E1512] hover:border-[#13342A]/35 p-3.5 flex items-start gap-3 cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] text-[#13342A] dark:text-[#8FBFA0] flex items-center justify-center shrink-0 mt-0.5">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-semibold text-[#1C201D] dark:text-white">
                              {cap.title}
                            </h3>
                            <p className="text-[11.5px] text-[#525B54] dark:text-[#A4B5AA] leading-snug mt-0.5">
                              {cap.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 12. All 15 Platform Workspaces */}
          <ScrollReveal>
            <ModuleExplorerGrid />
          </ScrollReveal>

          {/* 13. Quiet Institutional Closing Photo Strip */}
          <ScrollReveal>
            <section className="rounded-xl overflow-hidden border border-[#E2E2DC] dark:border-[#23332B] bg-white dark:bg-[#141E19] grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 relative min-h-[200px] bg-[#10211B] overflow-hidden">
                <img
                  src={PHOTO_ASSETS.uttarakhandCloudburst}
                  alt="Himalayan river valley beneath monsoon rain clouds"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#525B54] dark:text-[#98ADA0]">
                    NeerNetra · Team {HACKATHON_META.teamName}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
                    Open hydrology, resilient alerts, and coordinated rescue in one workspace.
                  </h2>
                  <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#A4B5AA] leading-relaxed max-w-xl">
                    Built with live Open-Meteo, Copernicus GloFAS, RainViewer radar, USGS seismic feeds, NASA EONET, OSRM routing, a trained 25-tree Random Forest + Logistic Regression ensemble, and an Express + SQLite API layer.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModule('about')}
                    className="h-9 px-4 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Architecture &amp; Docs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="h-9 px-4 rounded-md border border-[#DEDED7] dark:border-[#2A3C33] text-[#13342A] dark:text-[#ECF1ED] hover:bg-[#F6F6F2] dark:hover:bg-[#1D2B24] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Open Live Map</span>
                  </button>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 14. Minimal Institutional Footer */}
          <footer className="border-t border-[#E2E2DC] dark:border-[#23332B] pt-6 pb-4 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#525B54] dark:text-[#98ADA0]">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1">
              <span className="font-display font-semibold text-[15px] text-[#13342A] dark:text-white">
                NeerNetra
              </span>
              <span aria-hidden="true">·</span>
              <span>Team {HACKATHON_META.teamName}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5">
              <button type="button" onClick={() => setActiveModule('map')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Flood Map
              </button>
              <button type="button" onClick={() => setActiveModule('prediction')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                AI Forecast
              </button>
              <button type="button" onClick={() => setActiveModule('mesh')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                BLE Mesh
              </button>
              <button type="button" onClick={() => setActiveModule('about')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Documentation
              </button>
              <a
                href={HACKATHON_META.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#13342A] dark:hover:text-white"
              >
                <Github className="w-3.5 h-3.5" />
                GitHub
              </a>
              <a
                href={HACKATHON_META.livePrototypeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#13342A] dark:text-[#8FBFA0] font-medium hover:underline"
              >
                Live App <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
};
