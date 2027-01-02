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
  PhoneCall,
  HeartPulse,
  Compass,
  Megaphone,
  Siren,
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
    communityReports,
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
  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const unreadAlerts = alerts.filter((a) => a.status === 'Active');
  const unreadCount = unreadAlerts.length;
  const highRiskCount = basins.filter((b) => b.riskLevel === 'High').length;
  const rescuedCount = sosRequests.filter((s) => s.status === 'Rescued' || s.status === 'Closed').length;
  const pendingReportsCount = communityReports.filter((r) => r.verification === 'Pending Review').length;
  const onlineMeshNodes = meshNodes.filter((n) => n.status !== 'Out of Range').length;
  const activeSosItems = sosRequests.filter((s) => s.status !== 'Rescued' && s.status !== 'Closed');
  const latestAlert = unreadAlerts[0] || alerts[0] || null;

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
    const onClickOutside = (e: MouseEvent) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    };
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
      title: 'AI Flood Forecasting',
      desc: 'Trained 25-tree RF + LogReg ensemble (86.8% Acc, 0.939 AUC) with 72h Open-Meteo & GloFAS feeds.',
      cta: 'Open forecast',
      image: PHOTO_ASSETS.watershedTelemetry,
      alt: 'Solar telemetry station and rain gauge monitoring a green Indian watershed valley',
      target: 'prediction' as ModuleId,
    },
    {
      title: 'Smart Siren Alerts',
      desc: 'Threshold advisories, evacuation countdowns, CAP-v1.2 webhooks, and DND-bypass audio alarms.',
      cta: 'Alert centre',
      image: PHOTO_ASSETS.alertSirenMast,
      alt: 'Outdoor flood warning siren mast mounted near an elevated river embankment in India',
      target: 'alerts' as ModuleId,
    },
    {
      title: 'Offline BLE Mesh',
      desc: 'Encrypted peer-to-peer SOS relay up to 7 hops with live cross-tab browser transceiver.',
      cta: 'Mesh network',
      image: PHOTO_ASSETS.meshRelayVolunteers,
      alt: 'Disaster volunteers testing peer-to-peer emergency relay communication in monsoon terrain',
      target: 'mesh' as ModuleId,
    },
    {
      title: 'Rescue Dispatch',
      desc: 'Nearest-first squad assignments, active dispatch lines, and 5-second victim GPS breadcrumb trails.',
      cta: 'Operations desk',
      image: PHOTO_ASSETS.rescueBoat,
      alt: 'Disaster response team operating an inflatable boat through a flooded village lane',
      target: 'rescue' as ModuleId,
    },
  ];

  const fieldStories = [
    {
      title: 'Active Basin Floodplains',
      meta: 'Live map · 36 States · 43 Rivers',
      image: PHOTO_ASSETS.brahmaputraAerial,
      alt: 'Aerial documentary view of braided Brahmaputra river channels across lush green Assam floodplains',
      target: 'map' as ModuleId,
    },
    {
      title: 'Monsoon Radar & Forecasting',
      meta: 'RainViewer frames · GloFAS surge',
      image: PHOTO_ASSETS.weatherRadarIndia,
      alt: 'Doppler weather radar dome overlooking forested Himalayan foothills under gathering monsoon clouds',
      target: 'prediction' as ModuleId,
    },
    {
      title: 'Elevated Safe Shelters',
      meta: 'OSRM live routing · SQLite verified',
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
    <div className="min-h-screen flex bg-[#F5F3EE] dark:bg-[#0B1410] text-[#171D19] dark:text-[#ECF1ED]">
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

        {/* 2. Cinematic Deep-Forest Observatory Hero + Live Satellite Radar */}
        <section className="relative overflow-hidden bg-[#081611] border-b border-white/[0.08]">
          <img
            src={PHOTO_ASSETS.heroRiver}
            alt="Sunlit Indian river valley with historic stone bridge, green banks, and misty foothills"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#071510]/94 via-[#091B14]/78 to-[#071510]/46"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#071510]/85 via-transparent to-[#071510]/40"
          />

          <div className="relative z-20 max-w-[1380px] mx-auto px-4 sm:px-8 pt-5 pb-16 sm:pb-24">
            {/* Refined Translucent Utility Header */}
            <header className="flex items-center justify-between gap-3 mb-10 sm:mb-14">
              <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-[390px]">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-md nn-glass-dark text-white shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div className="relative flex-1 min-w-0">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-md nn-glass-dark focus-within:border-[#7ED4A3]/60 transition-colors">
                    <Search className="w-4 h-4 text-[#A7C4B1] shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => {
                        if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                        blurTimerRef.current = window.setTimeout(() => setSearchFocused(false), 180);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (searchResults.basins.length > 0) {
                            setSearchFocused(false);
                            openBasinOnMap(searchResults.basins[0].id);
                          } else if (searchResults.features.length > 0) {
                            setSearchFocused(false);
                            setActiveModule(searchResults.features[0].module);
                          }
                        } else if (e.key === 'Escape') {
                          setSearchFocused(false);
                        }
                      }}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full bg-transparent text-xs sm:text-[13px] text-white placeholder:text-[#9CB7A7] focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => setCommandPaletteOpen(true)}
                      aria-label="Open quick jump command palette"
                      className="hidden sm:inline-block text-[10px] font-mono text-[#B8D0C1] border border-white/20 hover:bg-white/10 rounded-sm px-1.5 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      ⌘K
                    </button>
                  </div>

                  {searchFocused && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#0E2019] border border-white/15 rounded-md shadow-2xl p-1.5 z-50 max-h-[320px] overflow-y-auto text-[#EDF2EE]">
                      {searchResults.basins.length > 0 && (
                        <div className="mb-1.5">
                          <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#7FA08E]">
                            River Basins
                          </div>
                          {searchResults.basins.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onMouseDown={() => openBasinOnMap(b.id)}
                              className="w-full px-2.5 py-1.5 rounded-sm text-left text-xs flex items-center justify-between hover:bg-white/10 cursor-pointer"
                            >
                              <span className="font-medium text-white">
                                {b.name} — {b.district}
                              </span>
                              <span className="text-[10px] font-mono text-[#95E2B4]">
                                {b.riskLevel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#7FA08E]">
                          Workspaces
                        </div>
                        {searchResults.features.map((f) => (
                          <button
                            key={f.module}
                            type="button"
                            onMouseDown={() => setActiveModule(f.module)}
                            className="w-full px-2.5 py-1.5 rounded-sm text-left text-xs flex items-center justify-between hover:bg-white/10 cursor-pointer"
                          >
                            <span className="text-[#E6EEE8]">{f.label}</span>
                            <span className="text-[10px] font-mono text-[#8FA899]">{f.category}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Header Controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div ref={notifWrapRef} className="relative">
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
                    className="relative w-9 h-9 rounded-md nn-glass-dark flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#A62828] text-white text-[9.5px] font-semibold flex items-center justify-center tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-1.5 w-[310px] bg-[#0E2019] border border-white/15 rounded-md shadow-2xl overflow-hidden z-50 text-[#EDF2EE]">
                      <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          Active Alerts ({unreadCount})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            setActiveModule('alerts');
                          }}
                          className="text-[11px] font-medium text-[#95E2B4] hover:underline cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      <div className="divide-y divide-white/10 max-h-[260px] overflow-y-auto">
                        {unreadAlerts.slice(0, 4).map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              setActiveModule('alerts');
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-white/10 cursor-pointer"
                          >
                            <div className="text-[11px] font-medium text-[#FCA5A5]">
                              {a.category} · {a.location}
                            </div>
                            <div className="text-xs font-medium text-white mt-0.5 line-clamp-1">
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
                  className="h-9 px-2.5 rounded-md nn-glass-dark flex items-center gap-1 text-xs font-medium text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Languages className="w-3.5 h-3.5 text-[#95E2B4]" />
                  <span>{language === 'en' ? 'हिन्दी' : 'EN'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                  className="w-9 h-9 rounded-md nn-glass-dark flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in or create account'}
                  className={`h-9 rounded-md border flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap ${
                    currentUser
                      ? 'w-9 bg-[#5EC98E]/25 border-[#5EC98E]/45 text-[#B4F0CC] text-[11px] font-mono font-semibold'
                      : 'w-9 sm:w-auto sm:px-3 sm:gap-1.5 nn-glass-dark text-white hover:bg-white/15 text-xs font-medium'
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
                  className="hidden sm:inline-flex h-9 px-3.5 rounded-md bg-white hover:bg-[#E7F0E9] text-[#0B1E17] text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t.openDashboard}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Hero Split: Monumental Editorial Headline + Live Radar Observatory */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 space-y-6">
                <div className="nn-enter space-y-3.5">
                  <div className="inline-flex items-center gap-2.5 text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#95E2B4]">
                    <span className="w-6 h-px bg-[#95E2B4]/75" aria-hidden="true" />
                    National Hydrological Observatory · India
                  </div>
                  <h1 className="font-display text-[clamp(2.9rem,5.2vw,4.65rem)] font-medium leading-[0.98] tracking-[-0.03em] text-white">
                    <span className="block">{t.heroTitleTop}</span>
                    <span className="block text-[#95E2B4] italic mt-1">{t.heroTitleBottom}</span>
                  </h1>
                </div>

                <p className="nn-enter-delay-1 text-[15px] sm:text-[15.5px] text-[#D7E3DB] leading-relaxed max-w-md font-normal">
                  {t.heroSubtitle}
                </p>

                <div className="nn-enter-delay-2 flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="h-11 px-5 rounded-md bg-white hover:bg-[#E8F2EB] text-[#0A1B15] text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-black/25"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>{t.exploreMap}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('ndrf')}
                    className="h-11 px-4.5 rounded-md nn-glass-dark hover:bg-white/15 text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="w-4 h-4 text-[#95E2B4]" />
                    <span>Command Centre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPitchModeOpen(true)}
                    className="h-11 px-2.5 text-[13px] font-medium text-[#C8DDD0] hover:text-white underline-offset-4 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>Overview Deck</span>
                  </button>
                </div>

                <div className="nn-enter-delay-3 pt-5 border-t border-white/[0.14] grid grid-cols-4 gap-3 text-left max-w-md">
                  {[
                    { num: '36', lbl: 'States/UTs' },
                    { num: '726', lbl: 'Districts' },
                    { num: '43', lbl: 'Rivers' },
                    { num: String(basins.length), lbl: 'Basins' },
                  ].map((s) => (
                    <div key={s.lbl}>
                      <div className="font-mono text-lg font-semibold text-white tabular-nums leading-none">
                        {s.num}
                      </div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#9BB7A7] mt-1">
                        {s.lbl}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 nn-enter-delay-1 rounded-xl ring-1 ring-white/15 shadow-[0_32px_70px_-24px_rgba(0,0,0,0.65)] overflow-hidden">
                <HeroLiveMapCard />
              </div>
            </div>
          </div>
        </section>

        {/* Main Editorial Content Container */}
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-8 pb-12 space-y-14 sm:space-y-16">
          {/* 3. Overlapping Hairline 4-Metric Observatory Strip */}
          <ScrollReveal>
            <section
              aria-label="Operational Summary"
              className="-mt-10 relative z-30 bg-white dark:bg-[#141E19] border border-[#DFDDD4] dark:border-[#23332B] rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E6E4DC] dark:divide-[#23332B] shadow-[0_20px_48px_-22px_rgba(7,21,16,0.28)]"
            >
              {[
                {
                  dot: 'bg-[#A62828]',
                  label: 'Active Advisories',
                  target: unreadCount,
                  suffix: '',
                  meta: `${alerts.length} logged in SQLite`,
                  mod: 'alerts' as ModuleId,
                },
                {
                  dot: 'bg-[#7D5312]',
                  label: 'High-Risk Basins',
                  target: highRiskCount,
                  suffix: ` / ${basins.length}`,
                  meta: 'At or above danger mark',
                  mod: 'map' as ModuleId,
                },
                {
                  dot: 'bg-[#175132]',
                  label: 'Rescue Cases',
                  target: sosRequests.length,
                  suffix: ' SOS',
                  meta: `${rescueTeams.length} squads · ${rescuedCount} resolved`,
                  mod: 'rescue' as ModuleId,
                },
                {
                  dot: 'bg-[#0B6A88]',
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
                  className="group text-left px-5 py-5 hover:bg-[#F5F3EE] dark:hover:bg-[#19251F] transition-colors flex flex-col gap-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#525B54] dark:text-[#98ADA0]">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${stat.dot}`} aria-hidden="true" />
                      {stat.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-35 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-mono text-[29px] font-semibold text-[#13342A] dark:text-white tracking-[-0.02em] tabular-nums leading-none">
                    <AnimatedCounter target={stat.target} suffix={stat.suffix} />
                  </div>
                  <div className="text-[11px] text-[#667068] dark:text-[#84988B]">{stat.meta}</div>
                </button>
              ))}
            </section>
          </ScrollReveal>

          {/* 3B. Live Advisory & Dual-Role Quick Action Strip */}
          <ScrollReveal>
            <section className="space-y-4">
              {latestAlert && (
                <div className="bg-[#FBF2F2] dark:bg-[#2A1515] border border-[#E5BABA] dark:border-[#6B2B2B] rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveModule('alerts')}
                    className="text-left flex items-start sm:items-center gap-2.5 min-w-0 cursor-pointer group"
                  >
                    <Siren className="w-4 h-4 text-[#A62828] dark:text-[#FCA5A5] shrink-0 mt-0.5 sm:mt-0" />
                    <div className="min-w-0">
                      <span className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-[#A62828] dark:text-[#FCA5A5] mr-2">
                        {latestAlert.category}
                      </span>
                      <span className="text-xs sm:text-[13px] font-medium text-[#1C201D] dark:text-[#F4EAEA] group-hover:underline">
                        {latestAlert.title} — {latestAlert.location}
                      </span>
                    </div>
                  </button>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                    <a
                      href="tel:112"
                      className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#141E19] border border-[#E5BABA] dark:border-[#6B2B2B] text-[#A62828] dark:text-[#FCA5A5] font-mono font-semibold inline-flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" /> 112
                    </a>
                    <a
                      href="tel:1077"
                      className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#2A3F34] text-[#13342A] dark:text-[#DCE5DD] font-mono font-medium inline-flex items-center gap-1"
                    >
                      DEOC 1077
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveModule('sos')}
                      className="px-3 py-1.5 rounded-md bg-[#A62828] hover:bg-[#8B1F1F] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <AlertTriangle className="w-3 h-3" /> SOS
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-lg p-4 sm:p-5 space-y-3">
                  <div className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#175132] dark:text-[#86EFAC]">
                    For Citizens &amp; Families
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { mod: 'routing' as ModuleId, icon: Compass, label: 'Safe Shelters & Route' },
                      { mod: 'sos' as ModuleId, icon: AlertTriangle, label: 'Send Distress SOS' },
                      { mod: 'resources' as ModuleId, icon: HeartPulse, label: 'Go-Bag & Safety Plan' },
                    ].map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.mod}
                          type="button"
                          onClick={() => setActiveModule(a.mod)}
                          className="px-3 py-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#E9F3EC] dark:hover:bg-[#1A2B22] border border-[#E2E2DC] dark:border-[#23332B] text-left text-xs font-medium text-[#13342A] dark:text-[#ECF1ED] flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#175132] dark:text-[#86EFAC] shrink-0" />
                          <span className="truncate">{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-lg p-4 sm:p-5 space-y-3">
                  <div className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#0B6A88] dark:text-[#7DD3FC]">
                    For Responders &amp; Authorities
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { mod: 'rescue' as ModuleId, icon: Shield, label: 'Rescue Dispatch Queue' },
                      { mod: 'ndrf' as ModuleId, icon: Activity, label: 'NDRF Command Hub' },
                      { mod: 'community' as ModuleId, icon: Megaphone, label: `Verify Reports (${pendingReportsCount})` },
                    ].map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.mod}
                          type="button"
                          onClick={() => setActiveModule(a.mod)}
                          className="px-3 py-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EEF4F8] dark:hover:bg-[#132631] border border-[#E2E2DC] dark:border-[#23332B] text-left text-xs font-medium text-[#13342A] dark:text-[#ECF1ED] flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#0B6A88] dark:text-[#7DD3FC] shrink-0" />
                          <span className="truncate">{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 4. Asymmetric Magazine Documentary Field Essay */}
          <ScrollReveal>
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="nn-eyebrow">Field Observatory</div>
                  <h2 className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.02em] text-[#171D19] dark:text-white leading-[1.08]">
                    Built for real monsoon conditions
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="px-4 py-2 rounded-md bg-[#A62828] hover:bg-[#8B1F1F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t.emergencySOS}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Dominant Left Feature Photograph */}
                <button
                  type="button"
                  onClick={() => setActiveModule(fieldStories[0].target)}
                  className="lg:col-span-7 group relative min-h-[340px] lg:min-h-[420px] rounded-lg overflow-hidden text-left cursor-pointer border border-[#DFDDD4] dark:border-[#23332B]"
                >
                  <SafeImage
                    src={fieldStories[0].image}
                    alt={fieldStories[0].alt}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    fallbackTitle={fieldStories[0].title}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#071510]/90 via-[#071510]/25 to-transparent"
                  />
                  <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between">
                    <span className="w-fit px-2.5 py-1 rounded-sm bg-black/45 backdrop-blur-sm border border-white/15 text-[10px] font-mono uppercase tracking-[0.14em] text-[#95E2B4]">
                      01 · Live GIS Basin Radar
                    </span>
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <h3 className="font-display text-2xl sm:text-3xl font-medium text-white leading-tight">
                          {fieldStories[0].title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#D1E0D6] mt-1">
                          {fieldStories[0].meta}
                        </p>
                      </div>
                      <span className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white shrink-0 group-hover:bg-white group-hover:text-[#0A1B15] transition-colors">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </button>

                {/* Two Stacked Editorial Photographs */}
                <div className="lg:col-span-5 grid grid-cols-1 gap-4">
                  {fieldStories.slice(1).map((item, idx) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => setActiveModule(item.target)}
                      className="group relative min-h-[198px] rounded-lg overflow-hidden text-left cursor-pointer border border-[#DFDDD4] dark:border-[#23332B]"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.alt}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        fallbackTitle={item.title}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#071510]/90 via-[#071510]/25 to-transparent"
                      />
                      <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between">
                        <span className="w-fit px-2 py-0.5 rounded-sm bg-black/45 backdrop-blur-sm border border-white/15 text-[10px] font-mono uppercase tracking-[0.14em] text-[#D7E6DC]">
                          0{idx + 2} · Field Feed
                        </span>
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <h3 className="font-display text-xl sm:text-2xl font-medium text-white leading-tight">
                              {item.title}
                            </h3>
                            <p className="text-xs text-[#C8D8CE] mt-0.5">{item.meta}</p>
                          </div>
                          <span className="w-8 h-8 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white shrink-0 group-hover:bg-white group-hover:text-[#0A1B15] transition-colors">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 5. Live Satellite Feed & Stack Health Strip */}
          <ScrollReveal>
            <LiveHazardsTicker />
          </ScrollReveal>

          {/* 6. Core Capabilities (Warm Stone Editorial Band) */}
          <ScrollReveal>
            <section className="rounded-xl bg-[#ECE9E0] dark:bg-[#111B16] border border-[#DDD8CA] dark:border-[#23332B] p-6 sm:p-8 lg:p-10 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D6D1C2] dark:border-white/[0.08] pb-4">
                <div className="space-y-1.5">
                  <div className="nn-eyebrow">Platform Pillars</div>
                  <h2 className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.02em] text-[#171D19] dark:text-white leading-[1.08]">
                    From early signal to rescue dispatch
                  </h2>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#4E5850] dark:text-[#93AE9E]">
                  4 Core Systems
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                {solutions.map((card, idx) => (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => setActiveModule(card.target)}
                    className="nn-card-lift nn-elevated group text-left bg-white dark:bg-[#141E19] border border-[#DFDDD4] dark:border-[#23332B] hover:border-[#13342A]/40 rounded-lg overflow-hidden flex flex-col cursor-pointer"
                  >
                    <div className="aspect-[16/10] relative overflow-hidden bg-[#16261F]">
                      <SafeImage
                        src={card.image}
                        alt={card.alt}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        fallbackTitle={card.title}
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-sm bg-[#091813]/75 backdrop-blur-sm text-[10px] font-mono text-[#95E2B4]">
                        0{idx + 1}
                      </span>
                    </div>
                    <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-medium text-[#13342A] dark:text-white leading-snug">
                          {card.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-[#4E5850] dark:text-[#A4B5AA] leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#13342A] dark:text-[#95E2B4] group-hover:underline underline-offset-4 pt-2 border-t border-[#ECE9E0] dark:border-white/[0.06]">
                        {card.cta}
                        <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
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
                      <div className="nn-eyebrow">Offline Companion</div>
                      <h2 className="font-display text-3xl sm:text-[34px] font-medium tracking-[-0.02em] text-[#171D19] dark:text-white leading-[1.08]">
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

          {/* 11B. Live SQLite Operations Feed (Connected Directly to Backend State) */}
          <ScrollReveal>
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DFDDD4] dark:border-[#23332B] pb-4">
                <div className="space-y-1.5">
                  <div className="nn-eyebrow">Live Platform Feed</div>
                  <h2 className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.02em] text-[#171D19] dark:text-white leading-[1.08]">
                    Real-time advisories, ground reports &amp; triage
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-[#525B54] dark:text-[#98ADA0]">
                  {backendStatus === 'online'
                    ? `Synced to SQLite (${dbInfo?.sizeKb ?? 0} KB) · ${sseConnected ? 'SSE Live' : 'REST Ready'}`
                    : 'Local Cache Snapshot'}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Active Advisories */}
                <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-lg overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-[#E2E2DC] dark:border-[#23332B] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                      Active Advisories ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModule('alerts')}
                      className="text-[11px] font-medium text-[#13342A] dark:text-[#8FBFA0] hover:underline cursor-pointer"
                    >
                      Open all →
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFECE2] dark:divide-[#23332B] flex-1">
                    {(unreadAlerts.length > 0 ? unreadAlerts : alerts).slice(0, 3).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveModule('alerts')}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F6F2] dark:hover:bg-[#19251F] transition-colors cursor-pointer"
                      >
                        <div className="text-[10.5px] font-mono font-medium text-[#A62828] dark:text-[#FCA5A5]">
                          {a.category} · {a.location}
                        </div>
                        <div className="text-xs font-medium text-[#1C201D] dark:text-white mt-0.5 line-clamp-1">
                          {a.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Community Ground Reports */}
                <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-lg overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-[#E2E2DC] dark:border-[#23332B] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                      Community Reports ({communityReports.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModule('community')}
                      className="text-[11px] font-medium text-[#13342A] dark:text-[#8FBFA0] hover:underline cursor-pointer"
                    >
                      Submit / verify →
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFECE2] dark:divide-[#23332B] flex-1">
                    {communityReports.slice(0, 3).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setActiveModule('community')}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F6F2] dark:hover:bg-[#19251F] transition-colors cursor-pointer"
                      >
                        <div className="text-[10.5px] font-mono font-medium text-[#0B6A88] dark:text-[#7DD3FC]">
                          {r.verification} · {r.location}
                        </div>
                        <div className="text-xs font-medium text-[#1C201D] dark:text-white mt-0.5 line-clamp-1">
                          {r.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Urgent SOS Triage (Anonymized — no citizen PII/phone numbers) */}
                <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-lg overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-[#E2E2DC] dark:border-[#23332B] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#13342A] dark:text-[#EEF2EE]">
                      Open SOS Triage ({activeSosItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModule('rescue')}
                      className="text-[11px] font-medium text-[#13342A] dark:text-[#8FBFA0] hover:underline cursor-pointer"
                    >
                      Dispatch desk →
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFECE2] dark:divide-[#23332B] flex-1">
                    {(activeSosItems.length > 0 ? activeSosItems : sosRequests).slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveModule('rescue')}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F6F2] dark:hover:bg-[#19251F] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[10.5px] font-mono">
                          <span className="font-semibold text-[#7D5312] dark:text-[#FCD34D]">
                            {s.id} · {s.priority}
                          </span>
                          <span className="text-[#525B54] dark:text-[#98ADA0]">{s.status}</span>
                        </div>
                        <div className="text-xs font-medium text-[#1C201D] dark:text-white mt-0.5 line-clamp-1">
                          {s.category} · {s.locationLabel} ({s.victimCount} ppl)
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 12. All 15 Platform Workspaces */}
          <ScrollReveal>
            <ModuleExplorerGrid />
          </ScrollReveal>

          {/* 13. Flagship Dark Observatory Closing Banner */}
          <ScrollReveal>
            <section className="relative rounded-xl overflow-hidden border border-white/[0.1] bg-[#091813] min-h-[260px] flex items-center">
              <img
                src={PHOTO_ASSETS.ndrfCommand}
                alt="Disaster response command centre coordinating river basin flood monitoring and rescue units"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#071510]/96 via-[#091B14]/84 to-[#071510]/45"
              />
              <div className="relative z-10 p-7 sm:p-11 lg:p-12 max-w-2xl space-y-5">
                <div className="inline-flex items-center gap-2.5 text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#95E2B4]">
                  <span className="w-5 h-px bg-[#95E2B4]/75" aria-hidden="true" />
                  NeerNetra · Team {HACKATHON_META.teamName}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-white leading-[1.08]">
                  Open hydrology, resilient alerts, and coordinated rescue in one workspace.
                </h2>
                <p className="text-xs sm:text-sm text-[#CBDBD1] leading-relaxed max-w-xl">
                  Built with live Open-Meteo, Copernicus GloFAS, RainViewer radar, USGS seismic feeds, NASA EONET, OSRM routing, a trained 25-tree Random Forest + Logistic Regression ensemble, and an Express + SQLite API layer.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveModule('about')}
                    className="h-10 px-5 rounded-md bg-white hover:bg-[#E7F0E9] text-[#0A1B15] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Architecture &amp; Docs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="h-10 px-4.5 rounded-md nn-glass-dark hover:bg-white/15 text-white text-xs sm:text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <button type="button" onClick={() => setActiveModule('map')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Flood Map
              </button>
              <button type="button" onClick={() => setActiveModule('prediction')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                AI Forecast
              </button>
              <button type="button" onClick={() => setActiveModule('routing')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Safe Routing
              </button>
              <button type="button" onClick={() => setActiveModule('mesh')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                BLE Mesh
              </button>
              <button type="button" onClick={() => setActiveModule('rescue')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Rescue Ops
              </button>
              <button type="button" onClick={() => setActiveModule('community')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Community
              </button>
              <button type="button" onClick={() => setActiveModule('resources')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Safety Guide
              </button>
              <button type="button" onClick={() => setActiveModule('about')} className="hover:text-[#13342A] dark:hover:text-white cursor-pointer">
                Architecture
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
