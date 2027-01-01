import React, { useState } from 'react';
import {
  Home,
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
  Menu,
  X,
  Volume2,
  Info,
  Sun,
  Moon,
  LogIn,
  Search,
  Languages,
  WifiOff,
} from 'lucide-react';
import type { ModuleId } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { NAV_LABELS, UI_TEXT } from '../data/i18n';
import { UnifiedSidebar } from './UnifiedSidebar';

interface NavGroup {
  label: string;
  items: { id: ModuleId; num: string; title: string; icon: React.ComponentType<{ className?: string }> }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'home', num: '01', title: 'Home', icon: Home },
      { id: 'map', num: '02', title: 'Live Flood Map', icon: MapIcon },
      { id: 'prediction', num: '03', title: 'AI Flood Prediction', icon: BrainCircuit },
    ],
  },
  {
    label: 'Warnings & Comms',
    items: [
      { id: 'alerts', num: '04', title: 'Smart Alerts', icon: Bell },
      { id: 'mesh', num: '05', title: 'Offline SOS Mesh', icon: Radio },
      { id: 'sos', num: '06', title: 'Emergency SOS', icon: AlertOctagon },
      { id: 'routing', num: '09', title: 'Safe Routing', icon: Navigation },
    ],
  },
  {
    label: 'Response & Sensing',
    items: [
      { id: 'rescue', num: '07', title: 'Rescue Coordination', icon: LifeBuoy },
      { id: 'ndrf', num: '08', title: 'NDRF Dashboard', icon: Shield },
      { id: 'sensors', num: '10', title: 'Sensor Detection', icon: Activity },
      { id: 'monitoring', num: '11', title: 'Background Monitor', icon: Smartphone },
    ],
  },
  {
    label: 'Civic & Insights',
    items: [
      { id: 'community', num: '12', title: 'Community', icon: Users },
      { id: 'resources', num: '13', title: 'Resources & Safety', icon: BookOpen },
      { id: 'analytics', num: '14', title: 'Analytics & Reports', icon: BarChart3 },
      { id: 'admin', num: '15', title: 'Admin Panel', icon: Settings },
      { id: 'about', num: '16', title: 'About', icon: Info },
    ],
  },
];

export const HomeTopBar: React.FC = () => {
  const { setActiveModule } = usePlatform();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const links: { label: string; target: ModuleId }[] = [
    { label: 'Flood Map', target: 'map' },
    { label: 'AI Forecast', target: 'prediction' },
    { label: 'BLE Mesh', target: 'mesh' },
    { label: 'NDRF Portal', target: 'ndrf' },
    { label: 'Safety', target: 'resources' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAF7]/95 dark:bg-[#101915]/95 backdrop-blur-sm border-b border-[#E7E8E1] dark:border-[#24362D]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveModule('home')}
          className="font-display text-xl font-semibold tracking-tight text-[#173B2D] whitespace-nowrap shrink-0 cursor-pointer"
        >
          NeerNetra
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525E55]">
          {links.map((link) => (
            <button
              key={link.target}
              type="button"
              onClick={() => setActiveModule(link.target)}
              className="hover:text-[#173B2D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('sos')}
            className="px-4 py-2 text-sm font-medium bg-[#173B2D] text-[#F8F7F2] rounded-md hover:bg-[#0E271D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Emergency SOS
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-[#173B2D] rounded-md hover:bg-[#EFECE2] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white dark:bg-[#131E18] border-t border-[#E7E8E1] dark:border-[#24362D] px-5 py-4 space-y-3 max-h-[75vh] overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="text-xs font-semibold text-[#5E7361] mb-1.5">{group.label}</div>
              <div className="grid grid-cols-1 gap-1">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-[#1C241E] hover:bg-[#EFECE2] rounded-md flex items-center gap-2.5"
                  >
                    <span className="font-mono text-xs text-[#5E7361]">{item.num}</span>
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </header>
  );
};

export const WorkspaceShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeModule,
    setActiveModule,
    triggerSiren,
    theme,
    toggleTheme,
    language,
    toggleLanguage,
    setCommandPaletteOpen,
    currentUser,
    openAuthModal,
  } = usePlatform();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  React.useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const t = UI_TEXT[language];
  const currentTitle = NAV_LABELS[language][activeModule] || 'Workspace';

  return (
    <div className="min-h-screen flex bg-[#F6F6F2] dark:bg-[#0E1512] text-[#1C201D] dark:text-[#ECF1ED]">
      {/* Fixed Left Sidebar (Matches HomePage w-[188px] identically) */}
      <aside className="hidden lg:block fixed top-0 left-0 bottom-0 w-[188px] z-40">
        <UnifiedSidebar />
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden flex">
          <div className="w-[228px] h-full shadow-2xl">
            <UnifiedSidebar
              onNavigate={() => setDrawerOpen(false)}
              showCloseButton
              onClose={() => setDrawerOpen(false)}
            />
          </div>
          <div
            className="flex-1 bg-black/45"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:ml-[188px] flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-15 bg-[#F6F6F2]/95 dark:bg-[#0E1512]/95 backdrop-blur-sm border-b border-[#E2E2DC] dark:border-[#23332B] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open module navigation"
              className="lg:hidden p-2 -ml-2 text-[#183D32] dark:text-[#EEF2EE] rounded-md hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#525B54] dark:text-[#A8B9A0] truncate">
              <button
                type="button"
                onClick={() => setActiveModule('home')}
                className="hover:text-[#183D32] dark:hover:text-white cursor-pointer"
              >
                NeerNetra
              </button>
              <span className="mx-2 text-[#B8B4A7]" aria-hidden="true">/</span>
              <span className="font-medium text-[#242824] dark:text-[#EEF2EE]">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open quick search"
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] text-xs text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t.quickSearch}</span>
              <span className="text-[10px] font-mono border border-[#E0E1D9] dark:border-[#2A3F34] rounded px-1">
                ⌘K
              </span>
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch language between English and Hindi"
              title="Toggle English / हिन्दी"
              className="h-8 px-2.5 rounded-full border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] flex items-center gap-1 text-[11px] font-semibold text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'हि' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="w-8 h-8 rounded-full border border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] flex items-center justify-center text-[#242824] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer"
            >
              {theme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in or create account'}
              title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Sign In / Create Account'}
              className={`h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentUser
                  ? 'w-8 bg-[#183D32] border-[#183D32] text-white text-[11px] font-bold'
                  : 'px-3 gap-1.5 bg-white dark:bg-[#16221C] border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] text-xs font-medium'
              }`}
            >
              {currentUser ? (
                currentUser.avatarInitials
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => triggerSiren()}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1616] rounded-full hover:bg-[#FEE2E2] dark:hover:bg-[#3F1E1E] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t.testSiren}
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-3.5 sm:px-4 py-1.5 text-xs font-medium bg-[#183D32] text-[#FAFAF7] rounded-full hover:bg-[#112D24] transition-colors whitespace-nowrap cursor-pointer"
            >
              {t.emergencySOS}
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="bg-[#FFFBEB] dark:bg-[#2B2415] border-b border-[#FDE68A] dark:border-[#5C4B24] px-4 sm:px-8 py-2 text-xs text-[#92400E] dark:text-[#FCD34D] flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>{t.offlineNotice}</span>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
