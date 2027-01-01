import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  Mountain,
  Smartphone,
  Activity,
  Sprout,
  BrainCircuit,
  Clock,
  Siren,
  Navigation,
  AlertOctagon,
  Shield,
  ArrowRight,
  Radio,
  WifiOff,
  Lock,
  Send,
  RotateCcw,
  CheckCircle2,
  Zap,
  Database,
  Server,
  Layers,
  Bell,
  Users,
  RefreshCw,
} from 'lucide-react';
import {
  ARCHITECTURE_LAYERS,
  MULTI_SOURCE_DATA_STREAMS,
  OFFLINE_FAILSAFE_CHAIN,
  TECHNICAL_APPROACH_PIPELINE,
} from '../data/pdfContent';
import { usePlatform } from '../context/PlatformContext';
import { HydroContourCanvas } from './ShowcaseMotion';

const STREAM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  weather: CloudRain,
  terrain: Mountain,
  phone: Smartphone,
  seismic: Activity,
  agro: Sprout,
};

const STAGE_ICONS = [CloudRain, BrainCircuit, Bell, CheckCircle2, AlertOctagon, RefreshCw, Users];

export const InteractivePipelineVisualizer: React.FC = () => {
  const { setActiveModule, triggerSiren } = usePlatform();
  const [tab, setTab] = useState<'ai' | 'mesh' | 'layers'>('ai');

  // Tab 1: Live AI Engine Spike Simulator
  const [activeSpikes, setActiveSpikes] = useState<Record<string, boolean>>({
    weather: true,
    terrain: false,
    phone: false,
    seismic: false,
    agro: false,
  });

  const toggleSpike = (id: string) => {
    setActiveSpikes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const triggerAllSpikes = () => {
    setActiveSpikes({
      weather: true,
      terrain: true,
      phone: true,
      seismic: true,
      agro: true,
    });
  };

  const resetSpikes = () => {
    setActiveSpikes({
      weather: false,
      terrain: false,
      phone: false,
      seismic: false,
      agro: false,
    });
  };

  const riskResult = useMemo(() => {
    const base = 4.8; // Mathura baseline from Citizen APK (PDF Page 3)
    const activeList = MULTI_SOURCE_DATA_STREAMS.filter((s) => activeSpikes[s.id]);
    const delta = activeList.reduce((acc, s) => acc + s.spikeRiskDelta, 0);
    const score = Math.min(97.8, Number((base + delta * 0.92).toFixed(1)));
    const evacMin =
      score >= 75 ? 18 : score >= 50 ? 45 : score >= 28 ? 110 : 360;
    const tier: 'CRITICAL RED' | 'HIGH WATCH' | 'MODERATE' | 'LOW SAFE' =
      score >= 75
        ? 'CRITICAL RED'
        : score >= 50
        ? 'HIGH WATCH'
        : score >= 28
        ? 'MODERATE'
        : 'LOW SAFE';
    const tierHex =
      score >= 75
        ? '#DC2626'
        : score >= 50
        ? '#D97706'
        : score >= 28
        ? '#0284C7'
        : '#16A34A';
    return {
      score,
      evacMin,
      tier,
      tierHex,
      activeCount: activeList.length,
      triggerSiren: score >= 75,
      autoSos: activeSpikes.phone && score >= 50,
    };
  }, [activeSpikes]);

  // Tab 2: 6-Node Offline Failsafe BLE Mesh Simulator
  const [relayIndex, setRelayIndex] = useState<number>(-1);
  const [relayRunning, setRelayRunning] = useState(false);
  const [breadcrumbs, setBreadcrumbs] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const launchMeshRelay = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setRelayRunning(true);
    setRelayIndex(0);
    setBreadcrumbs([
      `t+0s  · 29.9457°N, 78.1642°E · 314m MSL · AES-256 packet forged (TTL=7)`,
    ]);

    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      if (step >= OFFLINE_FAILSAFE_CHAIN.length) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRelayRunning(false);
        setBreadcrumbs((prev) => [
          ...prev,
          `t+5s  · NDRF triage queue locked · Unit TM-NDRF-09 notified`,
        ]);
        return;
      }
      setRelayIndex(step);
      const node = OFFLINE_FAILSAFE_CHAIN[step];
      setBreadcrumbs((prev) => [
        ...prev,
        `t+${Math.round((step * 5) / 6)}s  · ${node.badge} → ${node.title} (${node.protocol})`,
      ]);
    }, 680);
  };

  // Tab 3: 7-Stage Technical Approach synced with 6 Layers
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const selectedStage = TECHNICAL_APPROACH_PIPELINE[selectedStageIdx];

  return (
    <div className="relative rounded-3xl overflow-hidden bg-[#0B1E18] border border-[#1E4438] text-[#FAFAF7] shadow-[0_22px_60px_rgba(11,30,24,0.3)]">
      {/* Subtle Live Topographic Contour Background */}
      <HydroContourCanvas className="absolute inset-0 w-full h-full opacity-80" density={8} />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#081712]/70 via-transparent to-[#0D2820]/75 pointer-events-none"
      />

      <div className="relative z-10 p-5 sm:p-8 lg:p-10 space-y-6">
        {/* Top Bar + Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#FCD34D]">
              <Zap className="w-3.5 h-3.5" />
              Live Engine Simulation · Core Architecture
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              AI Risk Fusion &amp; Offline BLE Mesh Relay
            </h2>
            <p className="text-xs sm:text-sm text-[#C8D9CE] leading-relaxed">
              Inject real-world sensor spikes to test the RF + LSTM scoring pipeline, simulate an encrypted SOS packet crossing a cellular blackout, or inspect all 6 system layers.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Interactive architecture views"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-black/35 border border-white/15 backdrop-blur-sm shrink-0"
          >
            {[
              { id: 'ai' as const, label: 'AI Core Simulator' },
              { id: 'mesh' as const, label: '7-Hop BLE Mesh' },
              { id: 'layers' as const, label: '7-Stage & 6 Layers' },
            ].map((item) => (
              <button
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#FCD34D] text-[#183D32] shadow-sm'
                    : 'text-[#DCE5DD] hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: Multi-Source AI Core Spike Simulator */}
        {tab === 'ai' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#A8D1B5]">
                Click any of the <strong className="text-white">5 Multi-Source Data Streams</strong> to inject a live flood anomaly:
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerAllSpikes}
                  className="px-3 py-1.5 rounded-full bg-[#DC2626]/90 hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer transition-colors"
                >
                  Simulate Cloudburst Crisis
                </button>
                <button
                  type="button"
                  onClick={resetSpikes}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#DCE5DD] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Baseline (4.8%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Column 1: 5 Multi-Source Inputs */}
              <div className="lg:col-span-4 space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FCD34D] px-1">
                  1. Multi-Source Data ({riskResult.activeCount}/5 Spiking)
                </div>
                {MULTI_SOURCE_DATA_STREAMS.map((stream) => {
                  const Icon = STREAM_ICONS[stream.id] || CloudRain;
                  const active = activeSpikes[stream.id];
                  return (
                    <button
                      key={stream.id}
                      type="button"
                      onClick={() => toggleSpike(stream.id)}
                      className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                        active
                          ? 'bg-white/14 border-[#FCD34D] shadow-[0_0_20px_rgba(252,211,77,0.16)]'
                          : 'bg-black/28 border-white/12 hover:bg-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: stream.accentHex }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {stream.title}
                          </div>
                          <div className="text-[10.5px] text-[#A8D1B5] truncate">
                            {stream.provider} · {stream.refreshRate}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-full text-[9.5px] font-mono font-bold shrink-0 whitespace-nowrap ${
                          active
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-white/10 text-[#DCE5DD]'
                        }`}
                      >
                        {active ? 'SPIKE ON' : `+${stream.spikeRiskDelta}%`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Column 2: Animated Connector + AI Core (FastAPI) */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-3 rounded-2xl bg-[#0F2A22]/90 border border-[#2C6150] p-5 nn-grid-bg">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#38BDF8]">
                    2. NeerNetra AI Core (RF + LogReg)
                  </div>
                  <span className="text-[9.5px] font-mono px-2 py-0.5 rounded bg-white/10 text-[#86EFAC]">
                    RF + LSTM (.pkl)
                  </span>
                </div>

                {/* RF + LSTM Dual Model Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#102A33] border border-[#245A6B] p-3.5 space-y-1">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <BrainCircuit className="w-4 h-4 text-[#38BDF8]" />
                      Random Forest
                    </div>
                    <div className="text-[10.5px] text-[#B8D6DF]">
                      Flood risk classification
                    </div>
                    <div className="pt-1.5 text-[10px] font-mono text-[#86EFAC]">
                      86.8% Acc · 0.939 AUC
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#102A33] border border-[#245A6B] p-3.5 space-y-1">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[#FCD34D]" />
                      LSTM
                    </div>
                    <div className="text-[10.5px] text-[#B8D6DF]">
                      Time-series forecast
                    </div>
                    <div className="pt-1.5 text-[10px] font-mono text-[#FCD34D]">
                      1–72 h ahead
                    </div>
                  </div>
                </div>

                {/* Animated Packet Flow SVG */}
                <svg viewBox="0 0 320 26" className="w-full h-6" aria-hidden="true">
                  <line
                    x1="80"
                    y1="2"
                    x2="160"
                    y2="24"
                    stroke={riskResult.score >= 50 ? '#FCD34D' : '#38BDF8'}
                    strokeWidth="2"
                    className="nn-flow-line"
                  />
                  <line
                    x1="240"
                    y1="2"
                    x2="160"
                    y2="24"
                    stroke={riskResult.score >= 50 ? '#FCD34D' : '#38BDF8'}
                    strokeWidth="2"
                    className="nn-flow-line"
                  />
                </svg>

                {/* Central Local Risk Score Gauge */}
                <div
                  className="rounded-xl border p-4 text-center space-y-1 transition-colors duration-300"
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.34)',
                    borderColor: riskResult.tierHex,
                  }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#DCE5DD]">
                    LOCAL RISK SCORE
                  </div>
                  <div
                    className="font-display text-4xl sm:text-5xl font-bold tabular-nums leading-none"
                    style={{ color: riskResult.tierHex === '#16A34A' ? '#86EFAC' : riskResult.tierHex === '#0284C7' ? '#7DD3FC' : riskResult.tierHex === '#D97706' ? '#FCD34D' : '#FCA5A5' }}
                  >
                    {riskResult.score}%
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-white mt-1" style={{ backgroundColor: riskResult.tierHex }}>
                    {riskResult.tier}
                  </div>
                </div>

                {/* Infra Footer Strip */}
                <div className="grid grid-cols-3 gap-2 text-[10px]">
                  <div className="rounded-lg bg-black/30 border border-white/10 p-2 text-center">
                    <BrainCircuit className="w-3.5 h-3.5 mx-auto text-[#38BDF8] mb-0.5" />
                    <div className="font-semibold text-white">Model Store</div>
                    <div className="text-[#A8D1B5]">.pkl</div>
                  </div>
                  <div className="rounded-lg bg-black/30 border border-white/10 p-2 text-center">
                    <Database className="w-3.5 h-3.5 mx-auto text-[#86EFAC] mb-0.5" />
                    <div className="font-semibold text-white">Supabase</div>
                    <div className="text-[#A8D1B5]">GPS · SOS</div>
                  </div>
                  <div className="rounded-lg bg-black/30 border border-white/10 p-2 text-center">
                    <Server className="w-3.5 h-3.5 mx-auto text-[#FCD34D] mb-0.5" />
                    <div className="font-semibold text-white">19 APIs</div>
                    <div className="text-[#A8D1B5]">NDMA/CWC</div>
                  </div>
                </div>
              </div>

              {/* Column 3: Smart Output & Rescue Action */}
              <div className="lg:col-span-3 flex flex-col justify-between gap-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#86EFAC] px-1">
                  3. Smart Output &amp; 4. Action
                </div>

                <div className="space-y-2.5 flex-1">
                  <div className="rounded-xl bg-black/30 border border-white/12 p-3 flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white">Evacuation Timer</div>
                      <div className="text-[10.5px] font-mono text-[#FCD34D]">
                        {riskResult.evacMin >= 120
                          ? `${Math.round(riskResult.evacMin / 60)} hrs safe buffer`
                          : `${riskResult.evacMin} min move window`}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${
                      riskResult.triggerSiren
                        ? 'bg-[#7F1D1D]/70 border-[#FCA5A5]'
                        : 'bg-black/30 border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Siren className={`w-4 h-4 shrink-0 ${riskResult.triggerSiren ? 'text-[#FECACA]' : 'text-[#A8D1B5]'}`} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-white">Siren Alerts</div>
                        <div className="text-[10px] text-[#DCE5DD]">
                          {riskResult.triggerSiren ? 'DND-Bypass Armed!' : 'Standby'}
                        </div>
                      </div>
                    </div>
                    {riskResult.triggerSiren && (
                      <button
                        type="button"
                        onClick={() => triggerSiren('Simulated AI Core Red Zone Warning')}
                        className="px-2 py-1 rounded-md bg-white text-[#7F1D1D] text-[9.5px] font-bold shrink-0 cursor-pointer"
                      >
                        Test
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl bg-black/30 border border-white/12 p-3 flex items-center gap-2.5">
                    <Navigation className="w-4 h-4 text-[#86EFAC] shrink-0" />
                    <div>
                      <div className="text-[11px] font-bold text-white">Safe Routing</div>
                      <div className="text-[10px] text-[#A8D1B5]">1,200+ offline tiles ready</div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border p-3 flex items-center gap-2.5 transition-colors ${
                      riskResult.autoSos
                        ? 'bg-[#7C2D12]/65 border-[#FDBA74]'
                        : 'bg-black/30 border-white/12'
                    }`}
                  >
                    <AlertOctagon className="w-4 h-4 text-[#FDBA74] shrink-0" />
                    <div>
                      <div className="text-[11px] font-bold text-white">Auto-SOS</div>
                      <div className="text-[10px] text-[#DCE5DD]">
                        {riskResult.autoSos ? 'Entrapment beacon armed' : 'Last GPS @ 15% batt.'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 border border-white/12 p-3 flex items-center gap-2.5">
                    <Shield className="w-4 h-4 text-[#4ADE80] shrink-0" />
                    <div>
                      <div className="text-[11px] font-bold text-white">NDRF Dashboard</div>
                      <div className="text-[10px] text-[#A8D1B5]">5-sec GPS live tracking</div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModule('prediction')}
                  className="w-full py-2.5 px-4 rounded-full bg-[#16794F] hover:bg-[#1E9160] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  Open Full AI Predictor <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: 6-Node Offline Failsafe BLE Mesh Simulator */}
        {tab === 'mesh' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#991B1B]/75 border border-[#FCA5A5]/40 text-white font-semibold">
                  <WifiOff className="w-3.5 h-3.5" />
                  Cellular: 0% Signal
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#FCD34D] font-mono text-[11px]">
                  <Lock className="w-3 h-3" />
                  AES-256-GCM · TTL = 7 hops · GPS every 5 sec
                </span>
              </div>

              <button
                type="button"
                onClick={launchMeshRelay}
                disabled={relayRunning}
                className="px-4 py-2 rounded-full bg-[#FCD34D] hover:bg-[#FBBF24] disabled:opacity-65 text-[#183D32] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                {relayRunning ? 'Relaying Encrypted SOS…' : 'Send Encrypted SOS Over Blackout'}
              </button>
            </div>

            {/* 6-Node Horizontal Failsafe Chain */}
            <div className="relative rounded-2xl bg-black/32 border border-white/12 p-5 sm:p-6 overflow-x-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 min-w-[300px]">
                {OFFLINE_FAILSAFE_CHAIN.map((node, i) => {
                  const reached = relayIndex >= i;
                  const current = relayIndex === i;
                  return (
                    <div key={node.id} className="relative flex flex-col items-center text-center">
                      {/* Connecting flow line */}
                      {i < OFFLINE_FAILSAFE_CHAIN.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="hidden lg:block absolute top-7 left-[62%] w-[76%] h-[2px] overflow-hidden"
                        >
                          <div
                            className={`h-full w-full transition-colors duration-300 ${
                              relayIndex > i ? 'bg-[#4ADE80]' : 'bg-white/20'
                            }`}
                          />
                          {current && (
                            <span className="nn-packet-dot absolute -top-[3px] w-2 h-2 rounded-full bg-[#FCD34D] shadow-[0_0_8px_#FCD34D]" />
                          )}
                        </div>
                      )}

                      <div
                        className={`relative z-10 w-14 h-14 rounded-full border-2 flex items-center justify-center font-mono text-xs font-bold transition-all duration-300 ${
                          current
                            ? 'scale-110 text-white shadow-[0_0_24px_rgba(252,211,77,0.45)] nn-pulse-beacon'
                            : reached
                            ? 'text-white'
                            : 'text-[#DCE5DD] bg-[#0F261F]'
                        }`}
                        style={{
                          borderColor: reached ? '#4ADE80' : node.accentHex,
                          backgroundColor: reached ? node.accentHex : undefined,
                        }}
                      >
                        {node.badge}
                      </div>

                      <div className="mt-2.5 text-xs font-bold text-white leading-tight">
                        {node.title}
                      </div>
                      <div className="text-[10.5px] text-[#A8D1B5] mt-0.5 leading-snug">
                        {node.subtitle}
                      </div>
                      <div className="mt-1 px-2 py-0.5 rounded bg-white/8 text-[9.5px] font-mono text-[#DCE5DD]">
                        {reached ? `✓ ${node.latencyMs} ms` : node.protocol}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Encrypted Breadcrumb Log + Action */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-9 rounded-xl bg-black/45 border border-white/12 p-4 font-mono text-[11px] space-y-1 min-h-[108px]">
                <div className="text-[#FCD34D] font-bold text-[10px] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Radio className="w-3 h-3" />
                  Live Encrypted Relay Telemetry Trace (Prototype Simulation)
                </div>
                {breadcrumbs.length === 0 ? (
                  <div className="text-[#8EA292]">
                    Press “Send Encrypted SOS Over Blackout” to trace a packet jumping from a stranded phone through 7 BLE hops to the NDRF command desk.
                  </div>
                ) : (
                  breadcrumbs.map((line) => (
                    <div key={line} className="text-[#86EFAC] leading-relaxed">
                      {line}
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModule('mesh')}
                  className="w-full py-2.5 px-4 rounded-full bg-[#16794F] hover:bg-[#1E9160] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Open Full Mesh Sim <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <div className="text-center text-[10px] text-[#A8D1B5]">
                  Target: 92% blackout network survival
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: 7-Stage Technical Approach & 6 Layers */}
        {tab === 'layers' && (
          <div className="space-y-5">
            {/* 7-Stage Interactive Chevron Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {TECHNICAL_APPROACH_PIPELINE.map((stage, idx) => {
                const Icon = STAGE_ICONS[idx % STAGE_ICONS.length];
                const active = selectedStageIdx === idx;
                return (
                  <button
                    key={stage.label}
                    type="button"
                    onClick={() => setSelectedStageIdx(idx)}
                    className={`rounded-xl px-3 py-3 text-white flex flex-col items-center justify-center gap-1 font-bold text-[11px] tracking-wider transition-all cursor-pointer border ${
                      active
                        ? 'ring-2 ring-[#FCD34D] scale-[1.03] border-white/60 shadow-lg'
                        : 'border-white/15 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: stage.color }}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{stage.label}</span>
                    <span className="text-[9px] font-mono opacity-85">Layer {stage.layerNum}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-black/35 border border-[#FCD34D]/45 px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-[#FCD34D] mr-2">
                  STAGE {selectedStageIdx + 1} · {selectedStage.label}:
                </span>
                <span className="text-[#EEF2EE]">{selectedStage.desc}</span>
              </div>
              <span className="text-[10.5px] font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-[#A8D1B5] shrink-0">
                Highlights Layer {selectedStage.layerNum}
              </span>
            </div>

            {/* 6 Architecture Layers */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ARCHITECTURE_LAYERS.map((layer) => {
                const highlighted = layer.num === selectedStage.layerNum;
                return (
                  <div
                    key={layer.num}
                    className={`rounded-xl p-4 border transition-all ${
                      highlighted
                        ? 'bg-[#13362B] border-[#FCD34D] ring-1 ring-[#FCD34D]/40 shadow-lg'
                        : 'bg-black/28 border-white/12'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 mb-2.5">
                      <span
                        className={`px-2 py-1 rounded-lg font-mono text-xs font-bold shrink-0 ${
                          highlighted ? 'bg-[#FCD34D] text-[#183D32]' : 'bg-white/12 text-white'
                        }`}
                      >
                        {layer.num}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-white leading-snug">{layer.title}</h3>
                        <div className="text-[10.5px] text-[#A8D1B5] flex items-center gap-1">
                          <Layers className="w-3 h-3 shrink-0" />
                          <span className="truncate">{layer.protocol}</span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {layer.items.map((it) => (
                        <div
                          key={it.label}
                          className="rounded-lg bg-black/30 border border-white/10 px-3 py-1.5"
                        >
                          <div className="text-[11px] font-semibold text-white">{it.label}</div>
                          <div className="text-[10px] text-[#B8D0C2]">{it.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
