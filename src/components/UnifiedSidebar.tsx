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
    <div className="flex flex-col h-full w-full bg-[#0A1914] text-[#EDF2EE] border-r border-white/[0.08]">
      {/* Brand Header */}
      <div className="relative px-3.5 pt-5 pb-4 flex flex-col items-center text-center shrink-0 border-b border-white/[0.07]">
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute top-3 right-2.5 p-1.5 rounded-md text-[#9EB5A7] hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex flex-col items-center group cursor-pointer"
        >
          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1] transition-colors group-hover:bg-white/[0.1]">
            <NeerNetraLogo size={36} className="transition-transform duration-200 group-hover:scale-105" />
          </div>
          <span className="mt-2 font-display text-[19px] font-medium leading-none tracking-[-0.01em] text-white">
            NeerNetra
          </span>
          <span className="mt-1 text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#7FA08E] whitespace-nowrap">
            Predict · Protect
          </span>
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`relative w-full px-3 py-2 rounded-md text-[12.5px] flex items-center justify-between transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white/[0.1] text-white font-medium shadow-inner shadow-white/[0.04]'
                  : 'text-[#B2C5B9] hover:bg-white/[0.05] hover:text-white font-normal'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute -left-2.5 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-[#5EC98E]"
                />
              )}
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-[15px] h-[15px] shrink-0 ${
                    isActive ? 'text-[#7ED4A3]' : 'text-[#7FA08E]'
                  }`}
                />
                <span className="truncate">{NAV_LABELS[language][item.id]}</span>
              </span>
              {item.id === 'alerts' && unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-sm bg-[#A62828] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums shrink-0">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Expandable More Modules */}
        <div className="pt-2.5 mt-2.5 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="w-full px-3 py-1.5 rounded-md text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#7FA08E] hover:bg-white/[0.05] hover:text-white flex items-center justify-between cursor-pointer"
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
                    className={`relative w-full px-3 py-1.5 rounded-md text-[12px] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white/[0.1] text-white font-medium'
                        : 'text-[#9CB3A5] hover:bg-white/[0.05] hover:text-white font-normal'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-2.5 top-1 bottom-1 w-[2.5px] rounded-r-full bg-[#5EC98E]"
                      />
                    )}
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#7ED4A3]' : 'text-[#6F8F7D]'}`} />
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
          className="w-full py-1.5 px-3 rounded-md border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.11] text-[#E6EEE8] text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Presentation className="w-3.5 h-3.5 text-[#7ED4A3] shrink-0" />
          <span>Overview Deck</span>
        </button>
      </div>

      {/* Subtle Real Connection Status */}
      <div className="px-3 pb-2 shrink-0">
        <div className="rounded-md border border-white/[0.08] bg-black/25 px-2.5 py-2 flex items-center justify-between text-[10px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#CBE0D3]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#5EC98E]' : 'bg-[#EAB308]'}`}
              aria-hidden="true"
            />
            {isOnline ? 'NET ONLINE' : 'OFFLINE'}
          </span>
          <span className="text-[#7FA08E]">v2.4</span>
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
          className="w-full p-2 rounded-md border border-white/[0.1] bg-white/[0.05] flex items-center gap-2 hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          {currentUser ? (
            <div className="w-8 h-8 rounded-md shrink-0 bg-[#5EC98E]/20 text-[#96E4B8] text-[11px] font-mono font-semibold flex items-center justify-center border border-[#5EC98E]/30">
              {currentUser.avatarInitials}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-md overflow-hidden shrink-0 border border-white/15">
              <SafeImage
                src={PHOTO_ASSETS.priyankaAvatar}
                alt="Guest profile preview"
                className="w-full h-full object-cover"
                fallbackTitle="G"
              />
            </div>
          )}
          <div className="flex-1 min-w-0 text-left">
            <div className="text-[11.5px] font-medium text-white truncate leading-tight">
              {currentUser?.name || 'Team CipherNova'}
            </div>
            <div className="text-[10px] text-[#8DA998] truncate leading-tight">
              {currentUser ? `${currentUser.role}${currentUser.authType === 'preview' ? ' · Preview' : ''}` : `${role} · Team CipherNova`}
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#8DA998] shrink-0" />
        </button>

        {roleMenuOpen && (
          <div className="absolute bottom-full left-2.5 right-2.5 mb-2 bg-[#10241D] border border-white/[0.14] rounded-md shadow-xl p-1.5 z-50 text-[#E6EEE8]">
            <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#8DA998]">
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
                className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                  role === r
                    ? 'bg-white/[0.14] text-white font-semibold'
                    : 'text-[#B2C5B9] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
            <div className="mt-1 pt-1 border-t border-white/[0.1] space-y-0.5">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      openAuthModal('login');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-[#95E2B4] hover:bg-white/[0.08] flex items-center gap-1.5 cursor-pointer"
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
                    className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-[#FCA5A5] hover:bg-[#3A1919] flex items-center gap-1.5 cursor-pointer"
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
                    className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-[#95E2B4] hover:bg-white/[0.08] flex items-center gap-1.5 cursor-pointer"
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
                    className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-[#CFE0D6] hover:bg-white/[0.08] flex items-center gap-1.5 cursor-pointer"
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
