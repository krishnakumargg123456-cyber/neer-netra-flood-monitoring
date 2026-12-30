import React, { useEffect, useState } from 'react';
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
  Layers,
  Compass,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CITIZEN_APP_METRICS } from '../data/pdfContent';

type PhoneScreen = 'home' | 'red-zone' | 'triage' | 'offline-map';

export const CitizenAppShowcase: React.FC = () => {
  const { setActiveModule, triggerSiren, currentUser } = usePlatform();
  const [screen, setScreen] = useState<PhoneScreen>('home');
  const [assessed, setAssessed] = useState(false);
  const [safeVerified, setSafeVerified] = useState(false);
  const [selectedTriage, setSelectedTriage] = useState<string | null>(null);
  const [gpsTick, setGpsTick] = useState(0);

  const [clockLabel, setClockLabel] = useState<string>(() =>
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    })
  );

  // Real IST phone clock + subtle 5-sec live breadcrumb pulse indicator
  useEffect(() => {
    const id = window.setInterval(() => {
      setGpsTick((v) => v + 1);
      setClockLabel(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Asia/Kolkata',
        })
      );
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* 4-Screen Switcher Tabs (matching PDF Pages 3 & 9) */}
      <div
        role="tablist"
        aria-label="Citizen Android APK Preview Screens"
        className="flex flex-wrap justify-center items-center gap-1 p-1 rounded-2xl bg-[#F0EDE5] dark:bg-[#1A2921] border border-[#E2DDD0] dark:border-[#2A3F34]"
      >
        {[
          { id: 'home' as const, label: 'Safe Zone' },
          { id: 'red-zone' as const, label: 'Red Alert' },
          { id: 'triage' as const, label: 'SOS Triage' },
          { id: 'offline-map' as const, label: 'Offline GIS' },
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
            className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              screen === tab.id
                ? 'bg-[#183D32] text-white shadow-xs'
                : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Phone Frame (grounded realistic titanium bezel) */}
      <div className="w-[300px] sm:w-[316px] rounded-[34px] bg-gradient-to-b from-[#2A312E] via-[#181D1B] to-[#111513] p-[8px] shadow-[0_18px_40px_rgba(17,45,36,0.18)] border border-[#3B4440]">
        <div className="rounded-[28px] overflow-hidden bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] flex flex-col min-h-[558px]">
          {/* Status Bar */}
          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-semibold font-mono text-[#242824] dark:text-[#DCE5DD]">
            <span>{clockLabel}</span>
            <div className="w-[74px] h-[18px] rounded-full bg-[#111614] flex items-center justify-end pr-2" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            </div>
            <span className="inline-flex items-center gap-1 text-[#525B54] dark:text-[#A8B9A0]">
              <WifiOff className="w-3 h-3" /> BLE
            </span>
          </div>

          {/* Screen 1: Safe Zone Home (PDF Page 3) */}
          {screen === 'home' && (
            <div className="flex-1 px-3.5 pb-4 pt-1 flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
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
                      <div className="text-[9px] text-[#525B54] dark:text-[#A8B9A0] truncate flex items-center gap-0.5">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        {CITIZEN_APP_METRICS.deviceLabel}
                      </div>
                    </div>
                  </div>
                  <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-[#E8F0E7] dark:bg-[#22352B] text-[#183D32] dark:text-[#A8D1B5]">
                    APK
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { icon: Navigation, title: 'Maps', sub: 'Offline GIS & Haven Routes', action: () => setScreen('offline-map'), tint: 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#15243A] dark:text-[#93C5FD]' },
                    { icon: Radio, title: 'Mesh', sub: 'Off-Grid Walkie & Relay', action: () => setActiveModule('mesh'), tint: 'bg-[#ECFDF5] text-[#047857] dark:bg-[#132E25] dark:text-[#6EE7B7]' },
                    { icon: ShieldAlert, title: 'Directives', sub: 'NDRF & Civil Alerts', action: () => setScreen('red-zone'), tint: 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#2B2212] dark:text-[#FCD34D]' },
                    { icon: AlertOctagon, title: 'SOS', sub: 'Disaster Rescue & Triage', action: () => setScreen('triage'), tint: 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#2E1717] dark:text-[#FCA5A5]' },
                  ].map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <button
                        key={tile.title}
                        type="button"
                        onClick={tile.action}
                        className="nn-card-lift text-left p-2.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] hover:border-[#183D32]/40 transition-colors cursor-pointer"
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

              <button
                type="button"
                onClick={() => setScreen('triage')}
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
            <div className="flex-1 bg-gradient-to-b from-[#8A1818] to-[#5C0D0D] text-white px-4 py-5 flex flex-col justify-between">
              <div className="space-y-3 text-center">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[9px] font-bold uppercase tracking-wider">
                  <Volume2 className="w-3 h-3" />
                  DND Bypass Lock Alert
                </div>
                <h4 className="font-display text-xl font-bold leading-tight">
                  CRITICAL RED ZONE WARNING
                </h4>
                <p className="text-[10px] text-red-100 leading-relaxed">
                  Flood advisory: rising river stage in catchment sector (Rishi Ganga · Dhauliganga Valley). Move to high ground immediately.
                </p>

                <div className="rounded-xl bg-black/28 border border-white/20 p-4 space-y-1">
                  <div className="text-3xl font-bold tabular-nums">
                    {CITIZEN_APP_METRICS.criticalRiskPct}%
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-red-200">
                    AI Flood / Siren Risk
                  </div>
                </div>

                <div className="text-[9.5px] text-red-100/90 bg-black/20 rounded-lg p-2.5 text-left leading-relaxed">
                  High catchment rainfall detected. {CITIZEN_APP_METRICS.offlineTileCount} offline vector tiles cached for safe routing. BLE mesh TTL=7 active in background.
                </div>
              </div>

              <div className="space-y-2 pt-3">
                <button
                  type="button"
                  onClick={() => setScreen('triage')}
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
                    { id: 'trapped', icon: AlertOctagon, title: 'Trapped', desc: 'Immediate rescue — attach 5-sec GPS breadcrumbs', cls: 'text-[#B91C1C]' },
                    { id: 'medical', icon: HeartPulse, title: 'Medical Emergency', desc: 'Injury, critical care, or 108 ALS dispatch', cls: 'text-[#B45309]' },
                    { id: 'evac', icon: Truck, title: 'Evacuation Request', desc: 'Route to nearest high-ground shelter offline', cls: 'text-[#1D4ED8]' },
                    { id: 'food', icon: Package, title: 'Food & Water Relief', desc: 'Supply drop & ration support beacon', cls: 'text-[#183D32] dark:text-[#A8D1B5]' },
                    { id: 'safe', icon: ShieldCheck, title: 'I Am Safe', desc: 'Verify safe status & sync with NDRF', cls: 'text-[#166534]' },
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
                  <span>Offline GIS Map · {CITIZEN_APP_METRICS.offlineTileCount} tiles</span>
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

          {/* Screen 4: Offline GIS Map (PDF Page 9 right phone screen!) */}
          {screen === 'offline-map' && (
            <div className="flex-1 flex flex-col justify-between bg-[#0F261F] text-white">
              <div className="px-3.5 pt-2 pb-2 border-b border-white/10 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Offline GIS Map
                  </div>
                  <div className="text-[8.5px] text-[#A8D1B5] truncate">
                    Yamuna Basin · Mathura Sector
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-[#16794F] text-[8px] font-mono font-bold">
                  CACHED
                </span>
              </div>

              {/* Stylized Offline Vector Contour Map Preview */}
              <div className="relative flex-1 min-h-[300px] overflow-hidden bg-[#122C24]">
                <svg
                  viewBox="0 0 280 310"
                  className="w-full h-full"
                  aria-label="Offline vector GIS map preview showing elevation contours, river corridor, safe shelter route, and live GPS pin"
                >
                  {/* Elevation Grid */}
                  <defs>
                    <pattern id="nn-tile-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(168,209,181,0.1)" strokeWidth="0.8" />
                    </pattern>
                  </defs>
                  <rect width="280" height="310" fill="url(#nn-tile-grid)" />

                  {/* Topographic Contours */}
                  <path d="M-10,55 Q70,25 140,68 T290,48" fill="none" stroke="rgba(168,209,181,0.22)" strokeWidth="1" />
                  <path d="M-10,120 Q80,90 155,130 T290,112" fill="none" stroke="rgba(168,209,181,0.2)" strokeWidth="1" />
                  <path d="M-10,235 Q90,205 175,245 T290,218" fill="none" stroke="rgba(168,209,181,0.2)" strokeWidth="1" />

                  {/* Flood Risk Buffer Zone */}
                  <ellipse cx="148" cy="170" rx="115" ry="38" fill="rgba(220,38,38,0.18)" stroke="rgba(252,165,165,0.45)" strokeDasharray="4 4" strokeWidth="1" transform="rotate(-14 148 170)" />

                  {/* River Path */}
                  <path
                    d="M-5,205 C60,185 100,150 155,162 C210,174 238,140 290,128"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="12"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                  <path
                    d="M-5,205 C60,185 100,150 155,162 C210,174 238,140 290,128"
                    fill="none"
                    stroke="#BAE6FD"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Safe High-Ground Evacuation Path */}
                  <path
                    d="M84,216 Q104,155 112,115 T168,66"
                    fill="none"
                    stroke="#4ADE80"
                    strokeWidth="3"
                    className="nn-flow-line"
                  />

                  {/* High-Ground Shelter Pin */}
                  <g transform="translate(168, 66)">
                    <circle r="11" fill="#166534" stroke="#BBF7D0" strokeWidth="2" />
                    <text y="3.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">S</text>
                  </g>
                  <text x="184" y="64" fill="#BBF7D0" fontSize="8.5" fontWeight="bold">Safe Haven</text>
                  <text x="184" y="75" fill="#A8D1B5" fontSize="7.5">216m MSL · 1.8 km</text>

                  {/* Live User GPS Pin */}
                  <g transform="translate(84, 216)">
                    <circle r="14" fill="rgba(252,211,77,0.22)" stroke="#FCD34D" strokeWidth="1" />
                    <circle r="5.5" fill="#FCD34D" stroke="#183D32" strokeWidth="1.5" />
                  </g>
                  <text x="98" y="220" fill="#FCD34D" fontSize="8" fontWeight="bold">You · Live GPS</text>

                  {/* Flood Risk Label */}
                  <text x="195" y="182" fill="#FCA5A5" fontSize="7.5" fontWeight="bold">Hazard Zone</text>
                </svg>

                {/* Live 5-sec GPS Pill */}
                <div className="absolute top-2.5 left-2.5 right-2.5 rounded-lg bg-black/60 border border-white/15 backdrop-blur-xs px-2.5 py-1.5 flex items-center justify-between text-[8.5px] font-mono">
                  <span className="text-[#86EFAC] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                    {CITIZEN_APP_METRICS.gpsCoords}
                  </span>
                  <span className="text-[#FCD34D]">#{gpsTick + 1} · 5s</span>
                </div>

                {/* Offline Tiles Legend */}
                <div className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/60 border border-white/15 px-2 py-1 text-[8px] flex items-center gap-1.5 text-[#DCE5DD]">
                  <Layers className="w-2.5 h-2.5 text-[#38BDF8]" />
                  {CITIZEN_APP_METRICS.offlineTileCount} vector tiles · {CITIZEN_APP_METRICS.mslAltitude}
                </div>
              </div>

              <div className="p-3 bg-[#0B1D17] border-t border-white/10 space-y-2">
                <div className="grid grid-cols-3 gap-1.5 text-center text-[8.5px]">
                  <div className="rounded-lg bg-white/8 py-1.5">
                    <div className="font-bold text-[#86EFAC]">Clear</div>
                    <div className="text-[#A8D1B5]">Route</div>
                  </div>
                  <div className="rounded-lg bg-white/8 py-1.5">
                    <div className="font-bold text-[#FCD34D]">22 min</div>
                    <div className="text-[#A8D1B5]">Walk ETA</div>
                  </div>
                  <div className="rounded-lg bg-white/8 py-1.5">
                    <div className="font-bold text-[#38BDF8]">TTL=7</div>
                    <div className="text-[#A8D1B5]">BLE Mesh</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('routing')}
                  className="w-full py-2 rounded-xl bg-[#16794F] hover:bg-[#1E9160] text-white text-[10px] font-bold cursor-pointer"
                >
                  Open Live Safe Routing Map →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] text-center max-w-xs leading-snug">
        Interactive 4-screen preview of the <strong>Citizen Android App</strong> (React Native + Native BLE) — Safe Zone, Red Alert, SOS Triage &amp; Offline GIS.
      </p>
    </div>
  );
};
