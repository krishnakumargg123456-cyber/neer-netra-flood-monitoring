import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Bell,
  Search,
  Sun,
  Moon,
  ArrowRight,
  Waves,
  Clock,
  Menu,
  Globe,
  Cpu,
  Handshake,
  LogIn,
  Lock,
  Radio,
  AlertTriangle,
  ExternalLink,
  Languages,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';
import { PHOTO_ASSETS } from '../data/neernetraData';
import {
  CORE_PYRAMID_FEATURES,
  HACKATHON_META,
  HEADLINE_STATS,
  PROBLEM_SOLUTIONS,
  RISK_VS_SOLUTION,
  SYSTEM_NARRATIVE,
} from '../data/pdfContent';
import { HeroLiveMapCard } from '../components/HeroLiveMapCard';
import { CitizenAppShowcase } from '../components/CitizenAppShowcase';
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
  { label: 'About & Future Roadmap', module: 'about', category: 'Mission' },
];

export const HomePage: React.FC = () => {
  const {
    setActiveModule,
    openBasinOnMap,
    basins,
    alerts,
    theme,
    toggleTheme,
    language,
    toggleLanguage,
    setCommandPaletteOpen,
    currentUser,
    openAuthModal,
  } = usePlatform();
  const t = UI_TEXT[language];

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const unreadAlerts = alerts.filter((a) => a.status === 'Active');
  const unreadCount = unreadAlerts.length;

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
      desc: '1–72 h RF + LSTM forecasts for 12 basins.',
      cta: 'Learn More',
      image: PHOTO_ASSETS.satelliteCard,
      alt: 'Earth observation monitoring satellite orbiting above monsoon clouds',
      target: 'prediction' as ModuleId,
    },
    {
      title: 'Hyper-local Alerts',
      desc: 'Risk score + DND-bypass siren alerts.',
      cta: 'Enable Alerts',
      image: PHOTO_ASSETS.sirenCard,
      alt: 'Outdoor emergency flood warning siren pole against bright daylight sky',
      target: 'alerts' as ModuleId,
    },
    {
      title: 'Offline SOS Network',
      desc: 'BLE mesh relays SOS up to 7 hops.',
      cta: 'Learn More',
      image: PHOTO_ASSETS.commsTowerCard,
      alt: 'Communication relay tower rising above green forest treetops',
      target: 'mesh' as ModuleId,
    },
    {
      title: 'Rescue Coordination',
      desc: 'Live NDRF + 5-sec GPS breadcrumbs.',
      cta: 'Track Rescue',
      image: PHOTO_ASSETS.rescueBoat,
      alt: 'Emergency disaster response rescue team navigating an inflatable boat',
      target: 'rescue' as ModuleId,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE]">
      {/* Fixed Left Sidebar (Desktop ~184px — unified across all pages) */}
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

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-[184px] min-w-0 flex flex-col">
        {/* Hero Band with Full-Bleed Sunlit Indian River Landscape */}
        <div className="relative overflow-hidden">
          <img
            src={PHOTO_ASSETS.heroRiver}
            alt="Sunlit wide Indian river landscape with calm water, stone bridge, green banks, and misty hills at dawn"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Left-to-right readability veil matching the sunlit airy reference aesthetic */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FAFAF7]/94 via-[#FAFAF7]/72 to-[#FAFAF7]/12 dark:from-[#0E1914]/95 dark:via-[#0E1914]/78 dark:to-[#0E1914]/28"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#FAFAF7] via-[#FAFAF7]/70 to-transparent dark:from-[#101915] dark:via-[#101915]/75"
          />

          <div className="relative z-20 max-w-[1380px] mx-auto px-4 sm:px-7 pt-3.5 pb-14 sm:pb-16">
            {/* Top Horizontal Header */}
            <header className="flex items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-7">
              <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-[390px]">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-full bg-white/92 dark:bg-[#16221C]/92 border border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Global Search Bar with Ctrl+K */}
                <div className="relative flex-1 min-w-0">
                  <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/92 dark:bg-[#16221C]/92 backdrop-blur-sm border border-[#E7E8E1] dark:border-[#24362D] shadow-xs">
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
                      className="hidden sm:inline-block text-[10px] font-medium text-[#667068] dark:text-[#A8B9A0] border border-[#E0E1D9] dark:border-[#2A3F34] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Ctrl + K
                    </button>
                  </div>

                  {searchFocused && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl shadow-xl p-2 z-50 max-h-[320px] overflow-y-auto">
                      {searchResults.basins.length > 0 && (
                        <div className="mb-2">
                          <div className="px-2.5 py-1 text-[10px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                            River Basins &amp; Districts
                          </div>
                          {searchResults.basins.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onMouseDown={() => {
                                openBasinOnMap(b.id);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between hover:bg-[#F0EDE5] dark:hover:bg-[#22352B] cursor-pointer"
                            >
                              <span className="font-medium text-[#183D32] dark:text-[#EEF2EE]">
                                {b.name} — {b.district}
                              </span>
                              <span className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0]">
                                {b.riskLevel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
                          Platform Modules
                        </div>
                        {searchResults.features.map((f) => (
                          <button
                            key={f.module}
                            type="button"
                            onMouseDown={() => setActiveModule(f.module)}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between hover:bg-[#F0EDE5] dark:hover:bg-[#22352B] cursor-pointer"
                          >
                            <span className="text-[#242824] dark:text-[#EEF2EE]">{f.label}</span>
                            <span className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">{f.category}</span>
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
                    className="relative w-9 h-9 rounded-full bg-white/92 dark:bg-[#16221C]/92 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#242824] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-[300px] sm:w-[330px] bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl shadow-xl overflow-hidden z-50">
                      <div className="px-4 py-3 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                          Demo Alerts ({unreadCount})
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
                  className="h-9 px-3 rounded-full bg-white/92 dark:bg-[#16221C]/92 border border-[#E7E8E1] dark:border-[#24362D] flex items-center gap-1 text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'हिन्दी' : 'EN'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                  className="w-9 h-9 rounded-full bg-white/92 dark:bg-[#16221C]/92 border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#242824] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] transition-colors cursor-pointer"
                >
                  {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in or create account'}
                  title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Sign In / Create Account'}
                  className={`h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    currentUser
                      ? 'w-9 bg-[#183D32] border-[#183D32] text-white text-[11px] font-bold shadow-sm'
                      : 'w-9 sm:w-auto sm:px-3.5 sm:gap-1.5 bg-white/92 dark:bg-[#16221C]/92 border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] hover:bg-white dark:hover:bg-[#1F3128] text-xs font-medium'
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

                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="hidden md:inline-flex h-9 px-3.5 rounded-full border border-[#183D32]/25 dark:border-[#A8B9A0]/35 bg-[#E8F0E7]/95 dark:bg-[#1F352A] hover:bg-[#DAE8D9] dark:hover:bg-[#274335] text-[#183D32] dark:text-[#EEF2EE] text-xs font-semibold items-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.createAccount}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveModule('ndrf')}
                  className="hidden sm:inline-flex px-4 sm:px-5 py-2 rounded-full bg-[#183D32] hover:bg-[#112D24] text-white text-xs sm:text-[13px] font-medium items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.openDashboard}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Hero Split Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-6 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/92 dark:bg-[#16221C]/92 border border-[#E7E8E1] dark:border-[#24362D] text-[11.5px] font-medium text-[#242824] dark:text-[#EEF2EE] shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
                  <span>{HACKATHON_META.problemStatement}</span>
                  <span className="text-[#525B54] dark:text-[#A8B9A0] text-[10.5px]">· {HACKATHON_META.hackathonTheme} · {HACKATHON_META.teamName}</span>
                </div>

                <h1 className="font-display text-[clamp(2.4rem,4.3vw,3.8rem)] font-bold leading-[1.06] tracking-tight">
                  <span className="block text-[#242824] dark:text-[#F4F6F4]">{t.heroTitleTop}</span>
                  <span className="block text-[#183D32] dark:text-[#A8D1B5]">{t.heroTitleBottom}</span>
                </h1>

                <p className="text-[14.5px] sm:text-[15.5px] text-[#2D342E] dark:text-[#D1DDD3] leading-relaxed max-w-lg font-medium">
                  {t.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveModule('map')}
                    className="px-5 py-2.5 rounded-full bg-[#183D32] hover:bg-[#112D24] text-white text-sm font-medium inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>{t.exploreMap}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('about')}
                    className="px-4 py-2.5 rounded-full bg-white/92 dark:bg-[#16221C]/92 hover:bg-white dark:hover:bg-[#1F3128] border border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] text-sm font-medium inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{t.projectOverview}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <HeroLiveMapCard />
              </div>
            </div>
          </div>
        </div>

        {/* Lower Content Area */}
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-7 pb-6 space-y-6 -mt-8 relative z-20">
          {/* 4 Impact Statistics Cards (PDF Page 2 & 6) */}
          <section
            aria-label="Impact Statistics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
          >
            {[
              { icon: AlertTriangle, ...HEADLINE_STATS[0] },
              { icon: Clock, ...HEADLINE_STATS[1] },
              { icon: Radio, ...HEADLINE_STATS[2] },
              { icon: Waves, ...HEADLINE_STATS[3] },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.value}
                  className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 shadow-[0_4px_18px_rgba(24,61,50,0.05)]"
                >
                  <div className="w-11 h-11 rounded-full bg-[#E8F0E7] dark:bg-[#22352B] flex items-center justify-center text-[#183D32] dark:text-[#A8B9A0] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[18px] sm:text-[19px] font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums leading-tight">
                      {stat.value}
                    </div>
                    <div className="text-[11.5px] text-[#39423B] dark:text-[#D1DDD3] mt-0.5 leading-snug">
                      {stat.label}
                    </div>
                    <div className="text-[10px] text-[#525B54] dark:text-[#8EA292] mt-1">
                      {stat.source}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* The Problem: Why Flash Flood Prediction Matters (PDF Page 2) */}
          <section className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0]">
                  {t.problemEyebrow}
                </div>
                <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#242824] dark:text-[#EEF2EE]">
                  {t.problemHeading}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('about')}
                className="text-xs font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                Full Architecture &amp; Impact <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch">
              {PROBLEM_SOLUTIONS.map((item) => (
                <article
                  key={item.id}
                  className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] border-l-4 border-l-[#D95B26] rounded-xl p-4 flex flex-col justify-between gap-2.5 shadow-xs"
                >
                  <div>
                    <h3 className="text-[13.5px] font-bold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                      {item.problemTitle}
                    </h3>
                    <p className="text-[11.5px] text-[#525B54] dark:text-[#A8B9A0] mt-1 leading-relaxed">
                      {item.problemDesc}
                    </p>
                  </div>
                  <p className="text-[11.5px] font-semibold text-[#183D32] dark:text-[#A8D1B5] pt-2 border-t border-[#ECEEE8] dark:border-[#24362D] leading-snug">
                    → NeerNetra: {item.solutionText}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Our Solutions */}
          <section className="space-y-4">
            <div className="flex items-center justify-center gap-5">
              <span aria-hidden="true" className="h-px flex-1 max-w-[200px] bg-gradient-to-r from-transparent to-[#CFCFC6] dark:to-[#2D4438]" />
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#242824] dark:text-[#EEF2EE] whitespace-nowrap">
                {t.ourSolutions}
              </h2>
              <span aria-hidden="true" className="h-px flex-1 max-w-[200px] bg-gradient-to-l from-transparent to-[#CFCFC6] dark:to-[#2D4438]" />
            </div>

            {/* 2x2 on tablets & 1280px laptops for airy legibility, 4-across on wide desktops */}
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4 items-stretch">
              {solutions.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => setActiveModule(card.target)}
                  className="group text-left bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl overflow-hidden shadow-[0_4px_16px_rgba(24,61,50,0.05)] hover:shadow-[0_8px_24px_rgba(24,61,50,0.1)] transition-all flex items-stretch cursor-pointer min-h-[126px]"
                >
                  <div className="w-[38%] shrink-0 relative overflow-hidden">
                    <SafeImage
                      src={card.image}
                      alt={card.alt}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      fallbackTitle={card.title}
                    />
                  </div>
                  <div className="flex-1 min-w-0 p-4 flex flex-col justify-between bg-gradient-to-br from-[#FFFFFF] to-[#F4F3EE] dark:from-[#16221C] dark:to-[#1B2A22]">
                    <div>
                      <h3 className="text-[14.5px] font-bold text-[#183D32] dark:text-[#EEF2EE] leading-snug">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#525B54] dark:text-[#A8B9A0] leading-snug">
                        {card.desc}
                      </p>
                    </div>
                    <div className="mt-3">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0EDE5] dark:bg-[#24362D] group-hover:bg-[#E8F0E7] dark:group-hover:bg-[#2D4538] border border-[#E2DFD5] dark:border-[#30493B] text-[11px] font-medium text-[#183D32] dark:text-[#EEF2EE] transition-colors whitespace-nowrap">
                        {card.cta}
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Predictive Flood & Offline SOS System + Interactive Citizen APK (PDF Pages 3 & 9) */}
          <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 sm:p-8 shadow-[0_4px_20px_rgba(24,61,50,0.05)]">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <div className="xl:col-span-4 flex justify-center">
                <CitizenAppShowcase />
              </div>

              <div className="xl:col-span-8 space-y-6">
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0]">
                    Predictive Flood &amp; Offline SOS System · Live Dashboard + Citizen APK
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
                    9-Module Autonomous Survival Grid
                  </h2>
                  <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7]">
                    Peer-to-peer BLE mesh survival paired with hydrodynamic AI alerts — a 100% software platform requiring zero cellular networks.
                  </p>
                </div>

                {/* Real-World Issue -> Why Important -> Solution */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {SYSTEM_NARRATIVE.map((n, idx) => (
                    <div
                      key={n.heading}
                      className="rounded-xl p-3.5 bg-[#183D32] text-[#FAFAF7] space-y-1"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCD34D]">
                        0{idx + 1} · {n.heading}
                      </div>
                      <p className="text-[11.5px] text-[#DCE5DD] leading-relaxed">{n.body}</p>
                    </div>
                  ))}
                </div>

                {/* 9-Feature Core Architecture Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {CORE_PYRAMID_FEATURES.map((feat) => (
                    <div
                      key={feat.id}
                      className="rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] p-3.5 space-y-1"
                    >
                      <div className="text-[11.5px] font-bold text-[#183D32] dark:text-[#EEF2EE] tracking-wide">
                        {feat.title}
                      </div>
                      <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Risk vs Solution */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {RISK_VS_SOLUTION.map((pair) => (
                    <div
                      key={pair.risk}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#F0EDE5]/70 dark:bg-[#1B2B23] px-3.5 py-2.5 text-[11px]"
                    >
                      <span className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">{pair.risk}</span>
                      <span className="text-[#525B54] shrink-0" aria-hidden="true">↔</span>
                      <span className="font-semibold text-[#166534] dark:text-[#86EFAC] inline-flex items-center gap-1 text-right">
                        <Lock className="w-3 h-3 shrink-0" />
                        {pair.solution}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Highlight Banner */}
          <section className="relative rounded-2xl overflow-hidden border border-[#DDE2D8] dark:border-[#24362D] bg-[#F0EDE5] dark:bg-[#16221C] shadow-[0_4px_20px_rgba(24,61,50,0.06)]">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              {/* Left Forest Green Leaf Panel */}
              <div className="relative xl:w-[34%] px-5 py-5 bg-[#183D32] text-white flex items-center gap-3.5 overflow-hidden shrink-0">
                <img
                  src={PHOTO_ASSETS.leafMacro}
                  alt=""
                  referrerPolicy="no-referrer"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
                <div className="relative z-10 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-white/30 shrink-0">
                    <SafeImage src={PHOTO_ASSETS.leafMacro} alt="Fresh green leaf" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-[17px] font-semibold leading-tight text-white">
                      {t.bannerTitle}
                    </h3>
                    <p className="text-[11.5px] text-[#DCE5DD] mt-0.5">
                      {t.bannerSubtitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Middle 3 Pillars */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 px-5 xl:px-2 py-2 xl:py-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D9DBD3] dark:divide-[#2A3D32]">
                <div className="flex items-center gap-2.5 pt-2 sm:pt-0 sm:px-3">
                  <Globe className="w-5 h-5 text-[#183D32] dark:text-[#A8B9A0] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                      Satellite Intelligence
                    </div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                      Wider Coverage
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 pt-3 sm:pt-0 sm:px-3">
                  <Cpu className="w-5 h-5 text-[#183D32] dark:text-[#A8B9A0] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                      AI Evolution
                    </div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                      More Accurate Predictions
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 pt-3 sm:pt-0 sm:px-3">
                  <Handshake className="w-5 h-5 text-[#183D32] dark:text-[#A8B9A0] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                      Community First
                    </div>
                    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                      Together for Safety
                    </div>
                  </div>
                </div>
              </div>

              {/* Right CTA Button */}
              <div className="px-5 pb-4 xl:py-4 xl:pr-5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModule('about')}
                  className="w-full xl:w-auto px-5 py-2.5 rounded-full bg-[#183D32] hover:bg-[#112D24] text-white text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t.learnMore}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          <div className="text-center text-[11px] text-[#667068] dark:text-[#8EA292] pb-2 space-y-1">
            <p>
              <strong>{HACKATHON_META.projectName}</strong> · <em>{HACKATHON_META.tagline}</em> · Team{' '}
              <strong>{HACKATHON_META.teamName}</strong> — Krishna Gupta (Team Leader) &amp; Minakshi Mishra (Team Member)
            </p>
            <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
              <span>{HACKATHON_META.eventTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{HACKATHON_META.venue} ({HACKATHON_META.eventDates})</span>
              <span aria-hidden="true">·</span>
              <a
                href={HACKATHON_META.livePrototypeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#183D32] dark:text-[#A8D1B5] hover:underline inline-flex items-center gap-0.5"
              >
                {HACKATHON_META.livePrototypeLabel}
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
