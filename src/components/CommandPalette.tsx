import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Home,
  MapPin,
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
  Volume2,
  Sun,
  Moon,
  Languages,
  LogOut,
  LogIn,
  Waves,
  CornerDownLeft,
  X,
  Presentation,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { NAV_LABELS } from '../data/i18n';
import type { ModuleId } from '../types';

interface PaletteEntry {
  id: string;
  group: 'Modules' | 'River Basins' | 'Quick Actions';
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

const MODULE_META: { id: ModuleId; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', desc: 'Overview & Citizen APK preview', icon: Home },
  { id: 'map', desc: '36 States/UTs · 726 Districts · 43 Rivers', icon: MapPin },
  { id: 'prediction', desc: '1–72h RF + LSTM ensemble simulator', icon: BrainCircuit },
  { id: 'alerts', desc: 'Hyper-local warnings & Evacuation Timer', icon: Bell },
  { id: 'mesh', desc: 'Offline 7-hop BLE mesh simulator', icon: Radio },
  { id: 'sos', desc: 'Accessible citizen emergency request', icon: AlertOctagon },
  { id: 'rescue', desc: 'Responder dispatch & GPS trails', icon: LifeBuoy },
  { id: 'ndrf', desc: 'Centralized authority command centre', icon: Shield },
  { id: 'routing', desc: 'High-ground shelters & clear roads', icon: Navigation },
  { id: 'sensors', desc: 'Barometer (>3 hPa) & Shock (>3.5G)', icon: Activity },
  { id: 'monitoring', desc: 'Android Doze & permission readiness', icon: Smartphone },
  { id: 'community', desc: 'Field updates & authority notices', icon: Users },
  { id: 'resources', desc: 'Preparedness checklist & 112/1077', icon: BookOpen },
  { id: 'analytics', desc: 'Reports, CSV export & impact metrics', icon: BarChart3 },
  { id: 'admin', desc: 'Users, risk overrides & audit logs', icon: Settings },
  { id: 'about', desc: 'PDF deck, tech stack & Team CipherNova', icon: Info },
];

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setPitchModeOpen,
    setActiveModule,
    openBasinOnMap,
    basins,
    triggerSiren,
    theme,
    toggleTheme,
    language,
    toggleLanguage,
    currentUser,
    openAuthModal,
    logout,
  } = usePlatform();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const close = () => setCommandPaletteOpen(false);
    const list: PaletteEntry[] = [
      ...MODULE_META.map((m) => ({
        id: `mod-${m.id}`,
        group: 'Modules' as const,
        label: NAV_LABELS[language][m.id],
        subtitle: m.desc,
        icon: m.icon,
        onSelect: () => {
          close();
          setActiveModule(m.id);
        },
      })),
      ...basins.map((b) => ({
        id: `basin-${b.id}`,
        group: 'River Basins' as const,
        label: b.name,
        subtitle: `${b.district}, ${b.state} · ${b.riskLevel} Risk`,
        icon: Waves,
        onSelect: () => {
          close();
          openBasinOnMap(b.id);
        },
      })),
      {
        id: 'act-deck',
        group: 'Quick Actions',
        label: 'Open Overview Deck (9-Slide Interactive Brief)',
        subtitle: 'Team CipherNova architecture & system walkthrough',
        icon: Presentation,
        onSelect: () => {
          close();
          setPitchModeOpen(true);
        },
      },
      {
        id: 'act-siren',
        group: 'Quick Actions',
        label: 'Test Emergency Siren (Audio & Lock Alert)',
        subtitle: 'Preview DND-bypass full-screen siren screen',
        icon: Volume2,
        onSelect: () => {
          close();
          triggerSiren('Emergency Siren Test — Command Palette');
        },
      },
      {
        id: 'act-lang',
        group: 'Quick Actions',
        label: language === 'en' ? 'Switch Language to हिन्दी (Hindi)' : 'Switch Language to English',
        subtitle: 'Multilingual Smart Alerts toggle',
        icon: Languages,
        onSelect: () => {
          toggleLanguage();
          close();
        },
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        label: theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme',
        subtitle: 'Adjust contrast for night operations',
        icon: theme === 'light' ? Moon : Sun,
        onSelect: () => {
          toggleTheme();
          close();
        },
      },
      currentUser
        ? {
            id: 'act-logout',
            group: 'Quick Actions',
            label: `Sign Out (${currentUser.name})`,
            subtitle: 'Return to NeerNetra Home',
            icon: LogOut,
            onSelect: () => {
              close();
              logout();
            },
          }
        : {
            id: 'act-login',
            group: 'Quick Actions',
            label: 'Sign In / Create Account',
            subtitle: 'Access all 15 flood monitoring modules',
            icon: LogIn,
            onSelect: () => {
              close();
              openAuthModal('login');
            },
          },
    ];
    return list;
  }, [
    basins,
    language,
    theme,
    currentUser,
    setCommandPaletteOpen,
    setPitchModeOpen,
    setActiveModule,
    openBasinOnMap,
    triggerSiren,
    toggleLanguage,
    toggleTheme,
    openAuthModal,
    logout,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 14);
    return entries.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        (e.subtitle || '').toLowerCase().includes(q) ||
        e.group.toLowerCase().includes(q)
    );
  }, [entries, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!commandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2300] bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#141F19] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#ECEEE8] dark:border-[#24362D]">
          <Search className="w-4 h-4 text-[#525B54] dark:text-[#A8B9A0] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, river basin, or quick action..."
            className="flex-1 bg-transparent text-sm text-[#242824] dark:text-[#EEF2EE] placeholder:text-[#7A827B] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close quick jump"
            className="p-1 rounded-md text-[#525B54] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#525B54] dark:text-[#A8B9A0]">
              No matching modules, river basins, or actions.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E8F0E7] dark:bg-[#1F352A] text-[#183D32] dark:text-[#EEF2EE]'
                      : 'text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F5F4EE] dark:hover:bg-[#1A2921]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#101915] text-[#525B54] dark:text-[#A8B9A0]">
                      {item.group}
                    </span>
                    {active && <CornerDownLeft className="w-3.5 h-3.5 text-[#183D32] dark:text-[#A8D1B5]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#ECEEE8] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] flex items-center justify-between text-[10.5px] text-[#525B54] dark:text-[#8EA292]">
          <span>Use ↑↓ to navigate · Enter to open · Esc to close</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
