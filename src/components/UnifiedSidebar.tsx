import React, { useEffect, useState } from 'react';
import {
  Home,
  MapPin,
  Bell,
  Shield,
  Users,
  BookOpen,
  Info,
  BrainCircuit,
  Radio,
  AlertOctagon,
  Navigation,
  Activity,
  Smartphone,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
  LogIn,
  LogOut,
  UserPlus,
  X,
  Presentation,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { NAV_LABELS, UI_TEXT } from '../data/i18n';
import { NeerNetraLogo } from './ui/NeerNetraLogo';
import { SafeImage } from './ui/Shared';
import type { ModuleId, UserRole } from '../types';

const PRIMARY_ITEMS: {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'map', label: 'Live Flood Map', icon: MapPin },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'rescue', label: 'Rescue', icon: Shield },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'resources', label: 'Resources', icon: BookOpen },
  { id: 'about', label: 'About', icon: Info },
];

const EXTRA_MODULES: {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'prediction', label: 'AI Prediction', icon: BrainCircuit },
  { id: 'mesh', label: 'Offline BLE Mesh', icon: Radio },
  { id: 'sos', label: 'Emergency SOS', icon: AlertOctagon },
  { id: 'ndrf', label: 'NDRF Dashboard', icon: Shield },
  { id: 'routing', label: 'Safe Routing', icon: Navigation },
  { id: 'sensors', label: 'Sensor Engine', icon: Activity },
  { id: 'monitoring', label: 'Background Monitor', icon: Smartphone },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'admin', label: 'Admin Panel', icon: Settings },
];

interface UnifiedSidebarProps {
  onNavigate?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
}

/**
 * Single consistent sidebar used across Home and ALL 15+ NeerNetra modules.
 * Guarantees the navigation chrome never switches unexpectedly between pages.
 */
export const UnifiedSidebar: React.FC<UnifiedSidebarProps> = ({
  onNavigate,
  showCloseButton = false,
  onClose,
}) => {
  const {
    activeModule,
    setActiveModule,
    alerts,
    role,
    setRole,
    language,
    currentUser,
    openAuthModal,
    logout,
    setPitchModeOpen,
  } = usePlatform();
  const t = UI_TEXT[language];

  const isOnExtraModule = EXTRA_MODULES.some((m) => m.id === activeModule);
  const [moreOpen, setMoreOpen] = useState(isOnExtraModule);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (isOnExtraModule) {
      setMoreOpen(true);
    }
  }, [isOnExtraModule]);

  const unreadCount = alerts.filter((a) => a.status === 'Active').length;

  const navigate = (id: ModuleId) => {
    setActiveModule(id);
    onNavigate?.();
  };

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-[#121B17] border-r border-[#E2E2DC] dark:border-[#23332B]">
      {/* Brand Header */}
      <div className="relative px-3.5 pt-4 pb-3 flex flex-col items-center text-center shrink-0">
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute top-3 right-2.5 p-1.5 rounded-lg text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex flex-col items-center group cursor-pointer"
        >
          <NeerNetraLogo size={42} className="transition-transform duration-200 group-hover:scale-105" />
          <span className="mt-1.5 font-display text-[19px] font-semibold leading-none tracking-tight text-[#183D32] dark:text-[#EEF2EE]">
            NeerNetra
          </span>
          <span className="mt-1 text-[9.5px] font-medium tracking-wide text-[#525B54] dark:text-[#A8B9A0] whitespace-nowrap">
            Predict. Protect. Prepare.
          </span>
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 py-2 space-y-0.5 overflow-y-auto">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`relative w-full px-3 py-2 rounded-xl text-[13px] flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#EEF2EE] font-semibold'
                  : 'text-[#39423B] dark:text-[#C5D1C7] hover:bg-[#F5F4EE] dark:hover:bg-[#1A2921] font-medium'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute -left-2.5 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#183D32] dark:bg-[#A8B9A0]"
                />
              )}
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-[16px] h-[16px] shrink-0 ${
                    isActive ? 'text-[#183D32] dark:text-[#A8B9A0]' : 'text-[#525B54] dark:text-[#8EA292]'
                  }`}
                />
                <span className="truncate">{NAV_LABELS[language][item.id]}</span>
              </span>
              {item.id === 'alerts' && unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Expandable More Modules so all 15 modules remain accessible from the exact same sidebar */}
        <div className="pt-2 mt-2 border-t border-[#ECEEE8] dark:border-[#24362D]">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="w-full px-3 py-1.5 rounded-lg text-[11.5px] font-semibold text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F5F4EE] dark:hover:bg-[#1A2921] flex items-center justify-between cursor-pointer"
          >
            <span>{t.allModules}</span>
            {moreOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {moreOpen && (
            <div className="mt-1 space-y-0.5">
              {EXTRA_MODULES.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`relative w-full px-3 py-1.5 rounded-lg text-[12px] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#EEF2EE] font-semibold'
                        : 'text-[#4B554D] dark:text-[#B6C4B9] hover:bg-[#F5F4EE] dark:hover:bg-[#1A2921] font-medium'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    <span className="truncate">{NAV_LABELS[language][item.id]}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Overview Deck Secondary Action */}
      <div className="px-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setPitchModeOpen(true);
            onNavigate?.();
          }}
          className="w-full py-1.5 px-3 rounded-lg border border-[#DCE0D8] dark:border-[#283E33] bg-[#FAFAF7] dark:bg-[#182620] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] text-[#183D32] dark:text-[#DCE5DD] text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Presentation className="w-3.5 h-3.5 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
          <span>Overview Deck</span>
        </button>
      </div>

      {/* Subtle Real Connection Status */}
      <div className="px-3 pb-2 shrink-0">
        <div className="rounded-lg border border-[#E7E8E1] dark:border-[#24362D] bg-[#F6F7F4] dark:bg-[#0F1914] px-2.5 py-2 flex items-center justify-between text-[10px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#39423B] dark:text-[#C5D1C7]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#16A34A]' : 'bg-[#D97706]'}`}
              aria-hidden="true"
            />
            {isOnline ? 'NET ONLINE' : 'OFFLINE MODE'}
          </span>
          <span className="text-[#667068] dark:text-[#8EA292]">v2.4</span>
        </div>
      </div>

      {/* Bottom Account / Role Switcher */}
      <div className="relative px-2.5 pb-3 pt-0.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              openAuthModal('login');
              onNavigate?.();
              return;
            }
            setRoleMenuOpen((v) => !v);
          }}
          className="w-full p-2 rounded-xl border border-[#E7E8E1] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#1A2921] flex items-center gap-2 hover:bg-[#F0EDE5] dark:hover:bg-[#22352B] transition-colors cursor-pointer"
        >
          {currentUser ? (
            <div className="w-8 h-8 rounded-full shrink-0 bg-[#183D32] text-white text-[11px] font-bold flex items-center justify-center border border-[#183D32]">
              {currentUser.avatarInitials}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-[#D9DCD2]">
              <SafeImage
                src={PHOTO_ASSETS.priyankaAvatar}
                alt="Guest profile preview"
                className="w-full h-full object-cover"
                fallbackTitle="G"
              />
            </div>
          )}
          <div className="flex-1 min-w-0 text-left">
            <div className="text-[11.5px] font-semibold text-[#242824] dark:text-[#EEF2EE] truncate leading-tight">
              {currentUser?.name || 'Team CipherNova'}
            </div>
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0] truncate leading-tight">
              {currentUser ? `${currentUser.role}${currentUser.authType === 'preview' ? ' · Preview' : ''}` : `${role} · Team CipherNova`}
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
        </button>

        {roleMenuOpen && (
          <div className="absolute bottom-full left-2.5 right-2.5 mb-2 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl shadow-lg p-1.5 z-50">
            <div className="px-2.5 py-1 text-[10px] font-semibold text-[#525B54] dark:text-[#A8B9A0]">
              Switch Active Role
            </div>
            {(['Citizen', 'Responder', 'Authority', 'Admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  setRoleMenuOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                  role === r
                    ? 'bg-[#E8F0E7] dark:bg-[#24362D] text-[#183D32] dark:text-white font-semibold'
                    : 'text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128]'
                }`}
              >
                {r}
              </button>
            ))}
            <div className="mt-1 pt-1 border-t border-[#ECEEE8] dark:border-[#24362D] space-y-0.5">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      openAuthModal('login');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#183D32] dark:text-[#A8D1B5] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Manage Account</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      openAuthModal('login');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#183D32] dark:text-[#A8D1B5] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      openAuthModal('register');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F5F4EE] dark:hover:bg-[#1F3128] flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Account</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
