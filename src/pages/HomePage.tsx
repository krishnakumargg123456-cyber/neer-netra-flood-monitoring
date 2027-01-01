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
  Globe,
  Cpu,
  Handshake,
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
    mlModelVersion,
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
      title: 'AI Flood Prediction',
      desc: '1–72 h hydro-meteorological forecasts powered by live Open-Meteo & GloFAS feeds.',
      cta: 'Open Forecast',
      image: PHOTO_ASSETS.satelliteCard,
      alt: 'Earth observation monitoring satellite orbiting above monsoon clouds',
      target: 'prediction' as ModuleId,
    },
    {
      title: 'Smart Siren Alerts',
      desc: 'Hyper-local risk tiers, evacuation countdown timers & DND-bypass audio alarms.',
      cta: 'Alert Centre',
      image: PHOTO_ASSETS.sirenCard,
      alt: 'Outdoor emergency flood warning siren pole against bright daylight sky',
      target: 'alerts' as ModuleId,
    },
    {
      title: 'Offline BLE Mesh',
      desc: 'Peer-to-peer multi-hop distress relay (TTL = 7) when cellular towers go offline.',
      cta: 'Mesh Network',
      image: PHOTO_ASSETS.commsTowerCard,
      alt: 'Communication relay tower rising above green forest treetops',
      target: 'mesh' as ModuleId,
    },
    {
      title: 'Rescue Coordination',
      desc: 'NDRF triage queues, boat squad dispatch & live 5-second victim GPS trails.',
      cta: 'Operations Desk',
      image: PHOTO_ASSETS.rescueBoat,
      alt: 'Emergency disaster response rescue team navigating an inflatable boat',
      target: 'rescue' as ModuleId,
    },
  ];

  const mobileCapabilities = [
    {
      icon: Activity,
      title: 'Barometer & Impact Detection',
      desc: 'Monitors pressure drops (>3 hPa) and shock spikes (>3.5G) to flag trapped users.',
      module: 'sensors' as ModuleId,
    },
    {
      icon: Navigation,
      title: 'Offline Vector Routing',
      desc: 'Pre-cached corridors steer evacuees away from flooded roads toward high ground.',
      module: 'routing' as ModuleId,
    },
    {
      icon: Smartphone,
      title: '24/7 Background Readiness',
      desc: 'Low-power Doze-bypass watchdog keeps passive BLE relay armed under 5% battery.',
      module: 'monitoring' as ModuleId,
    },
    {
      icon: Lock,
      title: 'Encrypted SOS & Auto-Save',
      desc: 'Caches last known GPS altitude and medical triage ID automatically at 15% charge.',
      module: 'sos' as ModuleId,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F8F5] dark:bg-[#0D1612] text-[#242824] dark:text-[#EEF2EE]">
      {/* Fixed Left Sidebar */}
      <aside className="hidden lg:block fixed top-0 left-0 bottom-0 w-[184px] z-40">
        <UnifiedSidebar />
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden flex">
          <div className="w-[220px] h-full shadow-2xl">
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
      <main className="flex-1 lg:ml-[184px] min-w-0 flex flex-col">
        {/* 1. Slim Real-Time Operations Status Ribbon */}
        <div className="bg-[#0B1D17] text-[#DCE5DD] border-b border-[#1C382E] px-4 sm:px-7 py-1.5 text-[10.5px] font-mono">
          <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    backendStatus === 'online'
                      ? 'bg-[#4ADE80] nn-pulse-beacon'
                      : isOnline
                      ? 'bg-[#38BDF8]'
                      : 'bg-[#F59E0B]'
                  }`}
                  aria-hidden="true"
                />
                {backendStatus === 'online'
                  ? `API LIVE · ${sseConnected ? 'SSE ON' : 'SYNC'}`
                  : isOnline
                  ? 'NETWORK ONLINE'
                  : 'OFFLINE CACHE ACTIVE'}
              </span>
              <span className="inline-flex items-center gap-1 text-[#A8D1B5] tabular-nums">
                <Clock className="w-3 h-3" />
                {liveClock}
              </span>
              <span className="hidden lg:inline text-[#8EA292]">
                {dbInfo ? `SQLite ${dbInfo.sizeKb}KB` : 'Local Sync'} · {mlModelVersion} · Open-Meteo · GloFAS · NASA EONET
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
              <span className="text-white/25 hidden sm:inline" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => triggerSiren('NeerNetra Emergency Siren Test')}
                className="hidden sm:inline-flex items-center gap-1 text-[#DCE5DD] hover:text-white transition-colors cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                <span>Siren Test</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Cinematic Hero Band + Live Satellite & RainViewer Radar Map */}
        <div className="relative overflow-hidden border-b border-[#E2E5DD] dark:border-[#1E3128]">
          <img
            src={PHOTO_ASSETS.heroRiver}
            alt="Sunlit Indian river valley with bridge, green banks, and misty foothills"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-90"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#F7F8F5]/97 via-[#F7F8F5]/86 to-[#F7F8F5]/36 dark:from-[#0C1813]/97 dark:via-[#0C1813]/88 dark:to-[#0C1813]/48"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F7F8F5] to-transparent dark:from-[#0D1612]"
          />

          <div className="relative z-20 max-w-[1380px] mx-auto px-4 sm:px-7 pt-4 pb-12 sm:pb-16">
            {/* Top Utility Header */}
            <header className="flex items-center justify-between gap-3 sm:gap-4 mb-8 sm:mb-10">
              <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-[400px]">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-lg bg-white/95 dark:bg-[#14201A]/95 border border-[#DCE0D8] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div className="relative flex-1 min-w-0">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/95 dark:bg-[#14201A]/95 backdrop-blur-sm border border-[#DCE0D8] dark:border-[#24362D] shadow-xs">
                    <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full bg-transparent text-xs sm:text-[13px] text-[#242824] dark:text-[#EEF2EE] placeholder:text-[#667068] dark:placeholder:text-[#8EA292] focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => setCommandPaletteOpen(true)}
                      aria-label="Open quick jump command palette"
                      className="hidden sm:inline-block text-[10px] font-mono font-medium text-[#667068] dark:text-[#A8B9A0] border border-[#DCE0D8] dark:border-[#2A3F34] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Ctrl K
                    </button>
                  </div>

                  {searchFocused && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#14201A] border border-[#DCE0D8] dark:border-[#24362D] rounded-lg shadow-xl p-1.5 z-50 max-h-[320px] overflow-y-auto">
                      {searchResults.basins.length > 0 && (
                        <div className="mb-1.5">
                          <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#667068] dark:text-[#8EA292]">
                            River Basins
                          </div>
                          {searchResults.basins.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onMouseDown={() => openBasinOnMap(b.id)}
                              className="w-full px-2.5 py-1.5 rounded-md text-left text-xs flex items-center justify-between hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                            >
                              <span className="font-medium text-[#183D32] dark:text-[#EEF2EE]">
                                {b.name} — {b.district}
                              </span>
                              <span className="text-[10px] font-mono text-[#525B54] dark:text-[#A8B9A0]">
                                {b.riskLevel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#667068] dark:text-[#8EA292]">
                          Modules
                        </div>
                        {searchResults.features.map((f) => (
                          <button
                            key={f.module}
                            type="button"
                            onMouseDown={() => setActiveModule(f.module)}
                            className="w-full px-2.5 py-1.5 rounded-md text-left text-xs flex items-center justify-between hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                          >
                            <span className="text-[#242824] dark:text-[#EEF2EE]">{f.label}</span>
                            <span className="text-[10px] font-mono text-[#525B54] dark:text-[#A8B9A0]">{f.category}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2 shrink-0">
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
                    className="relative w-9 h-9 rounded-lg bg-white/95 dark:bg-[#14201A]/95 border border-[#DCE0D8] dark:border-[#24362D] flex items-center justify-center text-[#242824] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-1.5 w-[300px] sm:w-[330px] bg-white dark:bg-[#14201A] border border-[#DCE0D8] dark:border-[#24362D] rounded-lg shadow-xl overflow-hidden z-50">
                      <div className="px-4 py-2.5 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                          Active Alerts ({unreadCount})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            setActiveModule('alerts');
                          }}
                          className="text-[11px] font-medium text-[#183D32] dark:text-[#A8B9A0] hover:underline cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      <div className="divide-y divide-[#E7E8E1] dark:divide-[#24362D] max-h-[260px] overflow-y-auto">
                        {unreadAlerts.slice(0, 4).map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              setActiveModule('alerts');
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] cursor-pointer"
                          >
                            <div className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                              {a.category} · {a.location}
                            </div>
                            <div className="text-xs font-medium text-[#242824] dark:text-[#EEF2EE] mt-0.5 line-clamp-1">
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
                  className="h-9 px-2.5 rounded-lg bg-white/95 dark:bg-[#14201A]/95 border border-[#DCE0D8] dark:border-[#24362D] flex items-center gap-1 text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'हिन्दी' : 'EN'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                  className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#14201A]/95 border border-[#DCE0D8] dark:border-[#24362D] flex items-center justify-center text-[#242824] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer"
                >
                  {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in or create account'}
                  title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Sign In / Create Account'}
                  className={`h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    currentUser
                      ? 'w-9 bg-[#183D32] border-[#183D32] text-white text-[11px] font-bold'
                      : 'w-9 sm:w-auto sm:px-3 sm:gap-1.5 bg-white/95 dark:bg-[#14201A]/95 border-[#DCE0D8] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] text-xs font-medium'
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
                  className="hidden sm:inline-flex h-9 px-4 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.openDashboard}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Hero Split: Authoritative Headline + Live Radar Map */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-5">
                <div className="nn-enter space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#183D32] dark:text-[#86EFAC]">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A] nn-pulse-beacon" aria-hidden="true" />
                    Hydrological Early Warning · India
                  </div>
                  <h1 className="font-display text-[clamp(2.55rem,4.3vw,3.95rem)] font-bold leading-[1.04] tracking-tight">
                    <span className="block text-[#18201B] dark:text-[#F4F6F4]">{t.heroTitleTop}</span>
                    <span className="block text-[#183D32] dark:text-[#A8D1B5]">{t.heroTitleBottom}</span>
                  </h1>
                </div>

                <p className="nn-enter-delay-1 text-[14.5px] sm:text-[15.5px] text-[#2F3831] dark:text-[#C8D6CC] leading-relaxed max-w-md">
                  {t.heroSubtitle}
                </p>

                <div className="nn-enter-delay-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="nn-card-lift px-4 py-2.5 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>{t.exploreMap}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('ndrf')}
                    className="nn-card-lift px-4 py-2.5 rounded-lg bg-white/95 dark:bg-[#14201A]/95 hover:bg-white dark:hover:bg-[#1F3128] border border-[#CFD5CB] dark:border-[#2A4236] text-[#183D32] dark:text-[#EEF2EE] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="w-4 h-4" />
                    <span>Command Centre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPitchModeOpen(true)}
                    className="nn-card-lift px-3.5 py-2.5 rounded-lg bg-white/85 dark:bg-[#14201A]/85 hover:bg-white dark:hover:bg-[#1F3128] border border-[#CFD5CB] dark:border-[#2A4236] text-[#183D32] dark:text-[#DCE5DD] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Presentation className="w-4 h-4 text-[#16794F] dark:text-[#86EFAC]" />
                    <span>Overview Deck</span>
                  </button>
                </div>

                <div className="nn-enter-delay-3 pt-3 border-t border-[#D6DBD1] dark:border-[#24362D] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#525B54] dark:text-[#9CB0A1]">
                  <span>36 States/UTs</span>
                  <span>726 Districts</span>
                  <span>43 Rivers</span>
                  <span>{basins.length} Monitored Basins</span>
                </div>
              </div>

              <div className="lg:col-span-7 nn-enter-delay-1 nn-hero-glow rounded-xl">
                <HeroLiveMapCard />
              </div>
            </div>
          </div>
        </div>

        {/* Main Operational Workspace Stack (Generous Vertical Breathing Room) */}
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-7 py-10 sm:py-12 space-y-14 sm:space-y-16">
          {/* 3. Unified Hairline 4-Metric Telemetry Bar with Animated Counters */}
          <ScrollReveal>
            <section
              aria-label="Operational Telemetry Summary"
              className="bg-white dark:bg-[#131F19] border border-[#DCE0D8] dark:border-[#24362D] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E8E1] dark:divide-[#24362D] shadow-xs"
            >
              {[
                {
                  dot: 'bg-[#DC2626]',
                  label: 'Active Advisories',
                  target: unreadCount,
                  suffix: '',
                  meta: `${alerts.length} total logged · view feed`,
                  mod: 'alerts' as ModuleId,
                },
                {
                  dot: 'bg-[#D97706]',
                  label: 'High-Risk Basins',
                  target: highRiskCount,
                  suffix: ` / ${basins.length}`,
                  meta: 'Stage above or near danger mark',
                  mod: 'map' as ModuleId,
                },
                {
                  dot: 'bg-[#16A34A]',
                  label: 'Rescue Operations',
                  target: sosRequests.length,
                  suffix: ' SOS',
                  meta: `${rescueTeams.length} teams · ${rescuedCount} resolved`,
                  mod: 'rescue' as ModuleId,
                },
                {
                  dot: 'bg-[#0284C7]',
                  label: 'BLE Mesh Relays',
                  target: onlineMeshNodes,
                  suffix: ' online',
                  meta: 'TTL = 7 hops · 5-sec GPS sync',
                  mod: 'mesh' as ModuleId,
                },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setActiveModule(stat.mod)}
                  className="group text-left px-5 py-4.5 hover:bg-[#FAFAF7] dark:hover:bg-[#182720] transition-colors flex flex-col gap-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#525B54] dark:text-[#9CB0A1]">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${stat.dot}`} aria-hidden="true" />
                      {stat.label}
                    </span>
                    <ArrowRight className="w-3 h-3 opacity-45 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="font-mono text-2xl sm:text-[26px] font-bold text-[#183D32] dark:text-[#EEF2EE] tracking-tight">
                    <AnimatedCounter target={stat.target} suffix={stat.suffix} />
                  </div>
                  <div className="text-[11px] text-[#667068] dark:text-[#8EA292]">{stat.meta}</div>
                </button>
              ))}
            </section>
          </ScrollReveal>

          {/* 3b. Live Stack Runtime + NASA EONET v3 Satellite Hazard Feed */}
          <ScrollReveal>
            <LiveHazardsTicker />
          </ScrollReveal>

          {/* 4. Core Capabilities (4 Editorial Photographic Cards) */}
          <ScrollReveal>
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <div className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#8EA292]">
                    End-to-End Platform
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
                    Core Capabilities
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="px-3.5 py-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] dark:bg-[#2F1616] dark:hover:bg-[#3D1D1D] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t.emergencySOS}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4 items-stretch">
                {solutions.map((card) => (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => setActiveModule(card.target)}
                    className="nn-card-lift group text-left bg-white dark:bg-[#131F19] border border-[#E2E5DD] dark:border-[#24362D] hover:border-[#183D32]/45 rounded-xl overflow-hidden flex flex-col cursor-pointer shadow-xs hover:shadow-md"
                  >
                    <div className="h-36 relative overflow-hidden bg-[#13261F]">
                      <SafeImage
                        src={card.image}
                        alt={card.alt}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                        fallbackTitle={card.title}
                      />
                    </div>
                    <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                          {card.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#525B54] dark:text-[#9CB0A1] leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#183D32] dark:text-[#A8D1B5]">
                        {card.cta}
                        <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </ScrollReveal>

          {/* 5. LIVE Multi-Source Flood Intelligence & Trained ML Ensemble */}
          <ScrollReveal>
            <LiveIntelligenceDesk />
          </ScrollReveal>

          {/* 5b. Bilingual AI Briefing Advisor + Real Holdout ML Model Validation */}
          <ScrollReveal>
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              <div className="xl:col-span-6">
                <AIBriefingCard />
              </div>
              <div className="xl:col-span-6">
                <MLModelMetricsCard />
              </div>
            </section>
          </ScrollReveal>

          {/* 6. Monitored River Basins (Batch Live Open-Meteo Sync) */}
          <ScrollReveal>
            <LiveBasinPulse />
          </ScrollReveal>

          {/* 7. Animated Tabbed Interactive System Studio (All Advanced Features, Zero Clutter!) */}
          <ScrollReveal>
            <InteractiveFeatureStudio />
          </ScrollReveal>

          {/* 8. Citizen Android Edge Companion + Real Cross-Tab SOS Mesh Transceiver */}
          <ScrollReveal>
            <section className="bg-white dark:bg-[#131F19] border border-[#E2E5DD] dark:border-[#24362D] rounded-2xl p-5 sm:p-8 shadow-xs">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <div className="xl:col-span-4 flex justify-center">
                  <CitizenAppShowcase />
                </div>

                <div className="xl:col-span-8 space-y-6">
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#8EA292] inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      Offline Edge Companion &amp; Live Relay
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
                      Built to Operate When Cellular Towers Fail
                    </h2>
                    <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#9CB0A1] leading-relaxed max-w-2xl">
                      Test the real peer-to-peer <code className="font-mono text-[#183D32] dark:text-[#86EFAC]">BroadcastChannel</code> SOS transceiver across two browser tabs below, or explore the 4-screen Android companion preview.
                    </p>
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
                          className="nn-card-lift text-left rounded-xl border border-[#E2E5DD] dark:border-[#24362D] bg-[#F7F8F5] dark:bg-[#0F1914] hover:border-[#183D32]/40 p-3.5 flex items-start gap-3 cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-[#E8EDE5] dark:bg-[#1C2E25] text-[#183D32] dark:text-[#A8D1B5] flex items-center justify-center shrink-0 mt-0.5">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                              {cap.title}
                            </h3>
                            <p className="text-[11.5px] text-[#525B54] dark:text-[#9CB0A1] leading-snug mt-0.5">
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

          {/* 9. All 15 Platform Workspaces Directory */}
          <ScrollReveal>
            <ModuleExplorerGrid />
          </ScrollReveal>

          {/* 10. Signature Editorial Horizon Strip (Preserved & Refined) */}
          <ScrollReveal>
            <section className="relative rounded-2xl overflow-hidden border border-[#DCE0D8] dark:border-[#24362D] bg-white dark:bg-[#131F19] shadow-xs">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="relative xl:w-[34%] px-6 py-5 bg-[#123027] text-white flex items-center gap-3.5 overflow-hidden shrink-0">
                  <img
                    src={PHOTO_ASSETS.orbitalIndia}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-40"
                  />
                  <div className="relative z-10 min-w-0">
                    <h3 className="font-display text-[17px] font-semibold leading-tight text-white">
                      {t.bannerTitle}
                    </h3>
                    <p className="text-[11.5px] text-[#DCE5DD] mt-0.5">
                      {t.bannerSubtitle}
                    </p>
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 px-5 xl:px-2 py-2 xl:py-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E5DD] dark:divide-[#24362D]">
                  <div className="flex items-center gap-2.5 pt-2 sm:pt-0 sm:px-3">
                    <Globe className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">Satellite Intelligence</div>
                      <div className="text-[11px] text-[#525B54] dark:text-[#8EA292] truncate">Esri · GloFAS · RainViewer</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 pt-3 sm:pt-0 sm:px-3">
                    <Cpu className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">Trained 25-Tree RF + LogReg</div>
                      <div className="text-[11px] text-[#525B54] dark:text-[#8EA292] truncate">86.8% Acc · 0.939 ROC-AUC</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 pt-3 sm:pt-0 sm:px-3">
                    <Handshake className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">Agency Ready</div>
                      <div className="text-[11px] text-[#525B54] dark:text-[#8EA292] truncate">19 REST APIs · NDMA / CWC</div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-4 xl:py-4 xl:pr-5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveModule('about')}
                    className="w-full xl:w-auto px-4 py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Architecture &amp; Docs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* 11. Clean Minimal Institutional Footer */}
          <footer className="border-t border-[#E2E5DD] dark:border-[#24362D] pt-6 pb-2 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#525B54] dark:text-[#8EA292]">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1">
              <span className="font-display font-bold text-sm text-[#183D32] dark:text-[#EEF2EE]">
                NeerNetra
              </span>
              <span aria-hidden="true">·</span>
              <span>Team {HACKATHON_META.teamName}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <button type="button" onClick={() => setActiveModule('map')} className="hover:text-[#183D32] dark:hover:text-white cursor-pointer">
                Flood Map
              </button>
              <button type="button" onClick={() => setActiveModule('prediction')} className="hover:text-[#183D32] dark:hover:text-white cursor-pointer">
                AI Forecast
              </button>
              <button type="button" onClick={() => setActiveModule('mesh')} className="hover:text-[#183D32] dark:hover:text-white cursor-pointer">
                BLE Mesh
              </button>
              <button type="button" onClick={() => setActiveModule('about')} className="hover:text-[#183D32] dark:hover:text-white cursor-pointer">
                Architecture &amp; APIs
              </button>
              <a
                href={HACKATHON_META.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#183D32] dark:hover:text-white"
              >
                <Github className="w-3.5 h-3.5" />
                GitHub
              </a>
              <a
                href={HACKATHON_META.livePrototypeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#183D32] dark:text-[#A8D1B5] font-medium hover:underline"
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
