import React, { useState } from 'react';
import {
  MapPin,
  Radio,
  ShieldAlert,
  AlertOctagon,
  Navigation,
  ChevronRight,
  CheckCircle2,
  HeartPulse,
  Truck,
  Package,
  ShieldCheck,
  WifiOff,
  Volume2,
  Activity,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CITIZEN_APP_METRICS } from '../data/pdfContent';

type PhoneScreen = 'home' | 'red-zone' | 'triage';

export const CitizenAppShowcase: React.FC = () => {
  const { setActiveModule, triggerSiren, currentUser } = usePlatform();
  const [screen, setScreen] = useState<PhoneScreen>('home');
  const [assessed, setAssessed] = useState(false);
  const [safeVerified, setSafeVerified] = useState(false);
  const [selectedTriage, setSelectedTriage] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Screen Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Citizen Android APK Preview Screens"
        className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F0EDE5] dark:bg-[#1A2921] border border-[#E2DDD0] dark:border-[#2A3F34]"
      >
        {[
          { id: 'home' as const, label: 'Safe Zone (APK)' },
          { id: 'red-zone' as const, label: 'Red Zone Alert' },
          { id: 'triage' as const, label: 'SOS Triage' },
        ].map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={screen === tab.id}
            type="button"
            onClick={() => {
              setScreen(tab.id);
              setSafeVerified(false);
              setSelectedTriage(null);
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              screen === tab.id
                ? 'bg-[#183D32] text-white shadow-xs'
                : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Phone Frame */}
      <div className="w-[300px] sm:w-[318px] rounded-[34px] bg-[#161918] p-[9px] shadow-[0_20px_50px_rgba(24,61,50,0.22)] border border-[#2C3330]">
        <div className="rounded-[26px] overflow-hidden bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] flex flex-col min-h-[540px]">
          {/* Status Bar */}
          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-semibold text-[#242824] dark:text-[#DCE5DD]">
            <span>11:21</span>
            <div className="w-16 h-4 rounded-full bg-[#161918]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 text-[#525B54] dark:text-[#A8B9A0]">
              <WifiOff className="w-3 h-3" /> BLE
            </span>
          </div>

          {/* Screen 1: Safe Zone Home (PDF Page 3) */}
          {screen === 'home' && (
            <div className="flex-1 px-3.5 pb-4 pt-1 flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                {/* App Header */}
                <div className="flex items-center justify-between bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#E8F0E7] dark:bg-[#22352B] flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5] shrink-0">
                      <Radio className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#183D32] dark:text-[#EEF2EE] leading-tight flex items-center gap-1">
                        NeerNetra
                        <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                      </div>
                      <div className="text-[9.5px] text-[#525B54] dark:text-[#A8B9A0] truncate flex items-center gap-0.5">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        {CITIZEN_APP_METRICS.location}
                      </div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#E8F0E7] dark:bg-[#22352B] text-[#183D32] dark:text-[#A8D1B5]">
                    APK UI
                  </span>
                </div>

                {/* 4 Quick Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { icon: Navigation, title: 'Maps', sub: 'Offline GIS & Haven Routes', mod: 'routing' as const, tint: 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#15243A] dark:text-[#93C5FD]' },
                    { icon: Radio, title: 'Mesh', sub: 'Off-Grid Walkie & Relay', mod: 'mesh' as const, tint: 'bg-[#F5F3FF] text-[#6D28D9] dark:bg-[#211A33] dark:text-[#C4B5FD]' },
                    { icon: ShieldAlert, title: 'Directives', sub: 'NDRF & Civil Alerts', mod: 'alerts' as const, tint: 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#2B2212] dark:text-[#FCD34D]' },
                    { icon: AlertOctagon, title: 'SOS', sub: 'Disaster Rescue & Triage', mod: 'sos' as const, tint: 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#2E1717] dark:text-[#FCA5A5]' },
                  ].map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <button
                        key={tile.title}
                        type="button"
                        onClick={() => (tile.title === 'SOS' ? setScreen('triage') : setActiveModule(tile.mod))}
                        className="text-left p-2.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#183D32]/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`w-6 h-6 rounded-md flex items-center justify-center ${tile.tint}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <ChevronRight className="w-3 h-3 text-[#8E968F]" />
                        </div>
                        <div className="text-[11px] font-bold text-[#183D32] dark:text-[#EEF2EE] leading-tight">
                          {tile.title}
                        </div>
                        <div className="text-[8.5px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5 leading-tight">
                          {tile.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Hydrological Safety Score Card */}
                <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] p-3 space-y-2.5 text-center">
                  <div>
                    <div className="text-[11px] font-bold text-[#183D32] dark:text-[#EEF2EE]">
                      Overall Hydrological Safety Score
                    </div>
                    <div className="text-[9px] text-[#525B54] dark:text-[#A8B9A0]">
                      {CITIZEN_APP_METRICS.location}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        setActiveModule('prediction');
                        return;
                      }
                      setAssessed(true);
                    }}
                    className="w-full py-1.5 rounded-full bg-[#161A18] dark:bg-[#183D32] text-white text-[10px] font-semibold hover:bg-[#183D32] transition-colors cursor-pointer"
                  >
                    {assessed ? 'Assessment Updated (Demo)' : 'Get Your Safety Assessment'}
                  </button>

                  <div className="py-1">
                    <div className="text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums leading-none">
                      {CITIZEN_APP_METRICS.safeRiskPct}%
                    </div>
                    <div className="text-[9.5px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
                      AI Flood Risk
                    </div>
                    <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] dark:bg-[#173624] text-[#166534] dark:text-[#86EFAC] text-[8.5px] font-bold uppercase tracking-wider">
                      <ShieldCheck className="w-2.5 h-2.5" />
                      Low Risk — Safe Zone
                    </span>
                  </div>

                  {/* 4 Mini Metrics */}
                  <div className="grid grid-cols-2 gap-1.5 text-left pt-1 border-t border-[#ECEEE8] dark:border-[#24362D]">
                    <div className="p-1.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915]">
                      <div className="text-[10px] font-bold text-[#183D32] dark:text-[#EEF2EE]">Normal</div>
                      <div className="text-[8px] text-[#525B54] dark:text-[#A8B9A0]">Water Baseline</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915]">
                      <div className="text-[10px] font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                        {CITIZEN_APP_METRICS.rfAccuracyPct}% Acc
                      </div>
                      <div className="text-[8px] text-[#525B54] dark:text-[#A8B9A0]">RandomForest AI</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915]">
                      <div className="text-[10px] font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums">
                        {CITIZEN_APP_METRICS.precipitationMm}
                      </div>
                      <div className="text-[8px] text-[#525B54] dark:text-[#A8B9A0]">Precipitation</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915]">
                      <div className="text-[10px] font-bold text-[#183D32] dark:text-[#EEF2EE] tabular-nums flex items-center gap-1">
                        <Activity className="w-2.5 h-2.5 text-[#16A34A]" />
                        {CITIZEN_APP_METRICS.liveSensorsLabel}
                      </div>
                      <div className="text-[8px] text-[#525B54] dark:text-[#A8B9A0]">Real-time Sensors</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Food & Water Relief Beacon */}
              <button
                type="button"
                onClick={() => setActiveModule('sos')}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-left min-w-0">
                  <Package className="w-4 h-4 text-[#183D32] dark:text-[#A8D1B5] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#183D32] dark:text-[#EEF2EE] truncate">
                      Request Food &amp; Water Relief
                    </div>
                    <div className="text-[8px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                      Supply drop &amp; ration support beacon
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#525B54] shrink-0" />
              </button>
            </div>
          )}

          {/* Screen 2: Critical Red Zone Alert (PDF Page 9) */}
          {screen === 'red-zone' && (
            <div className="flex-1 bg-[#7A1414] text-white px-4 py-5 flex flex-col justify-between">
              <div className="space-y-3 text-center">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[9px] font-bold uppercase tracking-wider">
                  <Volume2 className="w-3 h-3" />
                  DND Bypass Lock Alert (APK Preview)
                </div>
                <h4 className="font-display text-xl font-bold leading-tight">
                  CRITICAL RED ZONE WARNING
                </h4>
                <p className="text-[10px] text-red-100 leading-relaxed">
                  Flood advisory: rising river stage detected in catchment sector. Move to elevated ground immediately.
                </p>

                <div className="rounded-xl bg-black/25 border border-white/20 p-4 space-y-1">
                  <div className="text-3xl font-bold tabular-nums">
                    {CITIZEN_APP_METRICS.criticalRiskPct}%
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-red-200">
                    AI Flood / Siren Risk
                  </div>
                </div>

                <div className="text-[9.5px] text-red-100/90 bg-black/15 rounded-lg p-2.5 text-left leading-relaxed">
                  High catchment rainfall detected. Offline tiles (1,200+) ready for shelter routing. BLE mesh TTL=7 active in background.
                </div>
              </div>

              <div className="space-y-2 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="w-full py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] border border-red-300/40 text-white text-[10.5px] font-bold uppercase tracking-wide cursor-pointer"
                >
                  Send Immediate SOS Beacon
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      setActiveModule('alerts');
                      return;
                    }
                    setSafeVerified(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] border border-green-300/30 text-white text-[10.5px] font-bold uppercase tracking-wide cursor-pointer"
                >
                  {safeVerified ? 'Verified Safe Status (Demo)' : 'I Am Safe — Verify Safe Status'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerSiren('Critical Red Zone Alert — Siren Test')}
                  className="w-full py-1.5 text-[9.5px] text-red-100 underline cursor-pointer"
                >
                  Preview Siren Audio Test
                </button>
              </div>
            </div>
          )}

          {/* Screen 3: SOS Triage Modal (PDF Page 9) */}
          {screen === 'triage' && (
            <div className="flex-1 px-3.5 py-3 flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#E7E8E1] dark:border-[#24362D] pb-2">
                  <div>
                    <div className="text-[12px] font-bold text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-1">
                      <AlertOctagon className="w-3.5 h-3.5" />
                      Emergency SOS Triage
                    </div>
                    <div className="text-[8.5px] text-[#525B54] dark:text-[#A8B9A0]">
                      Select distress category for BLE mesh / cellular relay
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {[
                    { id: 'trapped', icon: AlertOctagon, title: 'Trapped', desc: 'Immediate rescue needed — attach 5-sec GPS breadcrumbs', cls: 'text-[#B91C1C]' },
                    { id: 'medical', icon: HeartPulse, title: 'Medical Emergency', desc: 'Injury, critical care, or ambulance (108 ALS) dispatch', cls: 'text-[#B45309]' },
                    { id: 'evac', icon: Truck, title: 'Evacuation Request', desc: 'Route to nearest high-ground shelter via offline map', cls: 'text-[#1D4ED8]' },
                    { id: 'food', icon: Package, title: 'Food & Water Relief', desc: 'Supply drop & ration support beacon', cls: 'text-[#183D32] dark:text-[#A8D1B5]' },
                    { id: 'safe', icon: ShieldCheck, title: 'I Am Safe', desc: 'Verify safe status & sync with family / NDRF', cls: 'text-[#166534]' },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = selectedTriage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedTriage(opt.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-2.5 cursor-pointer ${
                          active
                            ? 'bg-[#E8F0E7] dark:bg-[#1F352A] border-[#183D32]'
                            : 'bg-white dark:bg-[#16221C] border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F5F4EE] dark:hover:bg-[#1B2B23]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${opt.cls}`} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-bold text-[#183D32] dark:text-[#EEF2EE]">
                            {opt.title}
                          </div>
                          <div className="text-[8.5px] text-[#525B54] dark:text-[#A8B9A0] leading-tight">
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="px-2.5 py-2 rounded-lg bg-[#F0EDE5] dark:bg-[#1B2B23] text-[8.5px] text-[#525B54] dark:text-[#C5D1C7] flex items-center justify-between">
                  <span>Offline GIS Map · 1,200+ tiles</span>
                  <span className="font-mono font-bold text-[#183D32] dark:text-[#A8D1B5]">TTL=7</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('sos')}
                  className="w-full py-2 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-[10px] font-semibold cursor-pointer"
                >
                  Open Web Emergency SOS Module →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] text-center max-w-xs">
        Interactive preview of the <strong>Citizen Android APK</strong> (React Native + Native BLE) shown in the NeerNetra deck.
      </p>
    </div>
  );
};
