import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Radio,
  WifiOff,
  Wifi,
  Send,
  RefreshCw,
  Info,
  Smartphone,
  Building2,
  Stethoscope,
  GraduationCap,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  ArrowRight,
  ChevronRight,
  X,
  Play,
  History,
  Siren,
  LifeBuoy,
  Users,
  Bell,
  MapPin,
  Download,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { LiveCrossTabMeshPanel } from '../components/LiveCrossTabMeshPanel';
import { apiRequest } from '../data/apiClient';
import { PHOTO_ASSETS } from '../data/neernetraData';
import type { MeshMessage, ModuleId, SOSCategory } from '../types';

interface SimDevice {
  id: string;
  name: string;
  categoryLabel: string;
  deviceType: string;
  distanceM: number;
  rssiDbm: number;
  batteryPct: number;
  hopsToGateway: number;
  status: 'Connected' | 'Relay Ready' | 'Gateway Active';
  x: number;
  y: number;
}

const SIM_DEVICES: SimDevice[] = [
  {
    id: 'NODE-YOU',
    name: 'Your Device',
    categoryLabel: 'Citizen Android Device',
    deviceType: 'Android Citizen',
    distanceM: 0,
    rssiDbm: 0,
    batteryPct: 68,
    hopsToGateway: 4,
    status: 'Connected',
    x: 10,
    y: 50,
  },
  {
    id: 'NODE-A2',
    name: 'Relay A2',
    categoryLabel: 'Volunteer Relay',
    deviceType: 'Android Citizen',
    distanceM: 42,
    rssiDbm: -61,
    batteryPct: 74,
    hopsToGateway: 3,
    status: 'Connected',
    x: 30,
    y: 26,
  },
  {
    id: 'NODE-B7',
    name: 'Relay B7',
    categoryLabel: 'Medical Facility Relay',
    deviceType: 'Clinic Beacon',
    distanceM: 58,
    rssiDbm: -66,
    batteryPct: 91,
    hopsToGateway: 2,
    status: 'Relay Ready',
    x: 32,
    y: 74,
  },
  {
    id: 'NODE-C4',
    name: 'Relay C4',
    categoryLabel: 'Community Beacon',
    deviceType: 'Android Citizen',
    distanceM: 94,
    rssiDbm: -72,
    batteryPct: 45,
    hopsToGateway: 2,
    status: 'Connected',
    x: 54,
    y: 44,
  },
  {
    id: 'NODE-D1',
    name: 'Relay D1',
    categoryLabel: 'School Relay Station',
    deviceType: 'School Beacon',
    distanceM: 128,
    rssiDbm: -75,
    batteryPct: 84,
    hopsToGateway: 1,
    status: 'Connected',
    x: 73,
    y: 62,
  },
  {
    id: 'NODE-GW',
    name: 'NDRF Gateway 01',
    categoryLabel: 'Emergency Gateway',
    deviceType: 'Responder Handheld',
    distanceM: 185,
    rssiDbm: -79,
    batteryPct: 96,
    hopsToGateway: 0,
    status: 'Gateway Active',
    x: 90,
    y: 46,
  },
];

const EDGES: [string, string][] = [
  ['NODE-YOU', 'NODE-A2'],
  ['NODE-YOU', 'NODE-B7'],
  ['NODE-A2', 'NODE-C4'],
  ['NODE-B7', 'NODE-C4'],
  ['NODE-B7', 'NODE-D1'],
  ['NODE-C4', 'NODE-D1'],
  ['NODE-D1', 'NODE-GW'],
  ['NODE-C4', 'NODE-GW'],
];

const ROUTE_PRESETS: Record<'primary' | 'alternate', { label: string; nodes: string[] }> = {
  primary: {
    label: 'Primary (A2 → C4 → D1)',
    nodes: ['NODE-YOU', 'NODE-A2', 'NODE-C4', 'NODE-D1', 'NODE-GW'],
  },
  alternate: {
    label: 'Alternate (B7 → C4 → D1)',
    nodes: ['NODE-YOU', 'NODE-B7', 'NODE-C4', 'NODE-D1', 'NODE-GW'],
  },
};

const MESH_CATEGORIES: { value: SOSCategory; label: string }[] = [
  { value: 'Flood emergency', label: 'Flood Emergency' },
  { value: 'Medical assistance', label: 'Medical Assistance' },
  { value: 'Rescue request', label: 'Rescue Required' },
  { value: 'Shelter Information', label: 'Shelter Information' },
  { value: 'General Emergency', label: 'General Emergency' },
];

type HistoryFilter = 'All' | 'Queued' | 'Relaying' | 'Delivered' | 'Failed';

function formatNowIST(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export const OfflineMeshPage: React.FC = () => {
  const { meshMessages, addMeshMessage, syncMeshMessages, setActiveModule, addActivityLog, backendStatus } =
    usePlatform();

  const [gatewayAvailable, setGatewayAvailable] = useState(false);
  const [routeKey, setRouteKey] = useState<'primary' | 'alternate'>('primary');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('NODE-YOU');
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState<SOSCategory>('Flood emergency');
  const [maxHops, setMaxHops] = useState(7);

  const [topologyStats, setTopologyStats] = useState<{
    activeNodes: number;
    connectedPeers: number;
    storedPackets: number;
  } | null>(null);

  // Active simulation state
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeHopIndex, setActiveHopIndex] = useState<number | null>(null);
  const [activeRoute, setActiveRoute] = useState<string[]>(ROUTE_PRESETS.primary.nodes);
  const [lastPacket, setLastPacket] = useState<{
    id: string;
    route: string[];
    status: 'SIMULATED DELIVERY COMPLETE' | 'RELAYING (SIMULATION)' | 'QUEUED – WAITING FOR GATEWAY' | 'FAILED – NO SIMULATED ROUTE';
    currentHop: number;
    maxHops: number;
    timestamp: string;
  }>(() => ({
    id: 'MSH-DEMO-104',
    route: ROUTE_PRESETS.primary.nodes,
    status: 'SIMULATED DELIVERY COMPLETE',
    currentHop: 4,
    maxHops: 7,
    timestamp: formatNowIST(),
  }));

  // Search / Filter / Modal / Sync
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All');
  const [inspectedMsg, setInspectedMsg] = useState<MeshMessage | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string>('Not yet synchronized');
  const [toast, setToast] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const historyRef = useRef<HTMLDivElement | null>(null);
  const simIntervalRef = useRef<number | null>(null);
  const resetHopTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const loadTopology = useCallback(async () => {
    if (backendStatus !== 'online') {
      setTopologyStats(null);
      return;
    }
    const res = await apiRequest<{
      active_nodes: number;
      connected_browser_peers: number;
      stored_packets: number;
    }>('/api/v1/mesh/topology', { timeoutMs: 3500 });
    if (res.ok && res.data) {
      setTopologyStats({
        activeNodes: res.data.active_nodes,
        connectedPeers: res.data.connected_browser_peers,
        storedPackets: res.data.stored_packets,
      });
    }
  }, [backendStatus]);

  useEffect(() => {
    void loadTopology();
    return () => {
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
      if (resetHopTimerRef.current) window.clearTimeout(resetHopTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [loadTopology]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  const selectedNode = useMemo(
    () => SIM_DEVICES.find((d) => d.id === selectedNodeId) || SIM_DEVICES[0],
    [selectedNodeId]
  );

  const queuedCount = useMemo(
    () => meshMessages.filter((m) => m.deliveryStatus === 'Queued Offline').length,
    [meshMessages]
  );
  const deliveredCount = useMemo(
    () => meshMessages.filter((m) => m.deliveryStatus === 'Delivered to Gateway').length,
    [meshMessages]
  );

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meshMessages.filter((m) => {
      if (historyFilter === 'Queued' && m.deliveryStatus !== 'Queued Offline') return false;
      if (historyFilter === 'Relaying' && m.deliveryStatus !== 'Relaying') return false;
      if (historyFilter === 'Delivered' && m.deliveryStatus !== 'Delivered to Gateway') return false;
      if (historyFilter === 'Failed' && m.deliveryStatus !== 'Failed – No Route') return false;
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.hops.join(' ').toLowerCase().includes(q)
      );
    });
  }, [meshMessages, searchQuery, historyFilter]);

  const runSimulationPacket = (contentText: string, cat: SOSCategory, hopsAllowed: number) => {
    if (isSimulating) return;

    const chosenRoute =
      hopsAllowed === 3
        ? ['NODE-YOU', 'NODE-B7', 'NODE-D1', 'NODE-GW']
        : ROUTE_PRESETS[routeKey].nodes;

    const minRequiredHops = 3; // shortest path in topology is YOU -> B7 -> D1 -> GW (3 hops)
    const demoId = `MSH-DEMO-${Math.floor(200 + Math.random() * 799)}`;
    const ts = formatNowIST();

    if (hopsAllowed < minRequiredHops) {
      const partialRoute = chosenRoute.slice(0, hopsAllowed + 1);
      setActiveRoute(partialRoute);
      setIsSimulating(true);
      setActiveHopIndex(0);
      setLastPacket({
        id: demoId,
        route: partialRoute,
        status: 'RELAYING (SIMULATION)',
        currentHop: 0,
        maxHops: hopsAllowed,
        timestamp: ts,
      });

      let step = 0;
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = window.setInterval(() => {
        step += 1;
        if (step >= partialRoute.length) {
          if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
          setIsSimulating(false);
          setActiveHopIndex(partialRoute.length - 1);
          setLastPacket({
            id: demoId,
            route: partialRoute,
            status: 'FAILED – NO SIMULATED ROUTE',
            currentHop: partialRoute.length - 1,
            maxHops: hopsAllowed,
            timestamp: formatNowIST(),
          });
          addMeshMessage({
            senderId: 'NODE-YOU',
            content: contentText,
            category: cat,
            hops: partialRoute,
            hopCount: Math.max(0, partialRoute.length - 1),
            deliveryStatus: 'Failed – No Route',
            syncedToServer: false,
          });
          showToast(`Simulation failed: ${hopsAllowed} hop limit could not reach NDRF Gateway 01.`);
          resetHopTimerRef.current = window.setTimeout(() => setActiveHopIndex(null), 1200);
        } else {
          setActiveHopIndex(step);
          setLastPacket((prev) => ({ ...prev, currentHop: step }));
        }
      }, 450);
      return;
    }

    setActiveRoute(chosenRoute);
    setIsSimulating(true);
    setActiveHopIndex(0);
    setLastPacket({
      id: demoId,
      route: chosenRoute,
      status: 'RELAYING (SIMULATION)',
      currentHop: 0,
      maxHops: hopsAllowed,
      timestamp: ts,
    });

    let step = 0;
    if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
    simIntervalRef.current = window.setInterval(() => {
      step += 1;
      if (step >= chosenRoute.length) {
        if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
        setIsSimulating(false);
        const finalStatus: MeshMessage['deliveryStatus'] = gatewayAvailable
          ? 'Delivered to Gateway'
          : 'Queued Offline';
        setLastPacket({
          id: demoId,
          route: chosenRoute,
          status: gatewayAvailable
            ? 'SIMULATED DELIVERY COMPLETE'
            : 'QUEUED – WAITING FOR GATEWAY',
          currentHop: chosenRoute.length - 1,
          maxHops: hopsAllowed,
          timestamp: formatNowIST(),
        });
        addMeshMessage({
          senderId: 'NODE-YOU',
          content: contentText,
          category: cat,
          hops: chosenRoute,
          hopCount: chosenRoute.length - 1,
          deliveryStatus: finalStatus,
          syncedToServer: gatewayAvailable,
        });
        addActivityLog(
          `Simulated BLE packet ${demoId} (${finalStatus}, ${chosenRoute.length - 1} hops)`,
          'Offline SOS Mesh'
        );
        showToast(
          gatewayAvailable
            ? `Simulated delivery complete via ${chosenRoute.length - 1} hops (demo only).`
            : `Packet queued locally (${chosenRoute.length - 1} simulated hops). Waiting for gateway.`
        );
        resetHopTimerRef.current = window.setTimeout(() => setActiveHopIndex(null), 1000);
      } else {
        setActiveHopIndex(step);
        setLastPacket((prev) => ({ ...prev, currentHop: step }));
      }
    }, 480);
  };

  const handleComposeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) {
      setFormError('Please enter a short emergency message before simulating relay.');
      return;
    }
    if (cleaned.length > 180) {
      setFormError('Message exceeds the 180-character compact packet limit.');
      return;
    }
    setFormError(null);
    runSimulationPacket(cleaned, category, maxHops);
    setDraft('');
  };

  const handleRunDemoSimulation = () => {
    const sampleText =
      'Three residents require assistance near the elevated school building. Mobile network unavailable.';
    runSimulationPacket(sampleText, 'Flood emergency', maxHops);
  };

  const handleSimulateGatewaySync = async () => {
    setGatewayAvailable(true);
    const pending = meshMessages.filter((m) => m.deliveryStatus === 'Queued Offline');
    if (backendStatus === 'online' && pending.length > 0) {
      const res = await apiRequest<{ packets_flushed: number; deduplicated: number }>(
        '/api/v1/mesh/relay-sync',
        {
          method: 'POST',
          timeoutMs: 5000,
          body: JSON.stringify({ packets: pending }),
        }
      );
      if (res.ok && res.data) {
        syncMeshMessages();
        await loadTopology();
        const ts = formatNowIST();
        setLastSyncAt(ts);
        showToast(`SQLite gateway synced ${res.data.packets_flushed} packet(s) (${res.data.deduplicated} deduped).`);
        return;
      }
    }
    const count = syncMeshMessages();
    const ts = formatNowIST();
    setLastSyncAt(ts);
    showToast(
      count > 0
        ? `Synchronization completed: ${count} queued packet(s) marked delivered.`
        : 'Synchronization checked: no pending queued packets.'
    );
  };

  const handleExportHistoryCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['id,category,sender_id,hops,hop_count,status,timestamp,content'];
    for (const m of filteredMessages) {
      rows.push([m.id, m.category, m.senderId, m.hops.join(' > '), m.hopCount, m.deliveryStatus, m.timestamp, m.content].map(esc).join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neernetra-mesh-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported mesh packet history CSV.');
  };

  const getNodeIcon = (id: string) => {
    if (id === 'NODE-B7') return <Stethoscope className="w-3.5 h-3.5" />;
    if (id === 'NODE-D1') return <GraduationCap className="w-3.5 h-3.5" />;
    if (id === 'NODE-GW') return <Radio className="w-3.5 h-3.5" />;
    if (id === 'NODE-C4') return <Building2 className="w-3.5 h-3.5" />;
    return <Smartphone className="w-3.5 h-3.5" />;
  };

  const statusBadge = (status: MeshMessage['deliveryStatus']) => {
    if (status === 'Delivered to Gateway') {
      return 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6] dark:bg-[#172B21] dark:text-[#8CD1AC] dark:border-[#2B4E3C]';
    }
    if (status === 'Queued Offline') {
      return 'bg-[#FBF6E9] text-[#825B0C] border-[#E9D39F] dark:bg-[#2B2415] dark:text-[#F0CA6C] dark:border-[#5C4B24]';
    }
    if (status === 'Failed – No Route') {
      return 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9] dark:bg-[#2E1717] dark:text-[#F29A9A] dark:border-[#632929]';
    }
    return 'bg-[#EBF2F7] text-[#2F5B78] border-[#C6DCEB] dark:bg-[#172530] dark:text-[#8CC0E3] dark:border-[#2C465A]';
  };

  const connectedModules: { id: ModuleId; title: string; desc: string; icon: React.ReactNode }[] = [
    { id: 'sos', title: 'Emergency SOS', desc: 'Prepare structured distress requests offline', icon: <Siren className="w-4 h-4" /> },
    { id: 'rescue', title: 'Rescue Coordination', desc: 'Responder dispatch queue after gateway sync', icon: <LifeBuoy className="w-4 h-4" /> },
    { id: 'community', title: 'Community Updates', desc: 'Share verified local conditions & shelters', icon: <Users className="w-4 h-4" /> },
    { id: 'alerts', title: 'Smart Alerts', desc: 'Early warning notifications before outages', icon: <Bell className="w-4 h-4" /> },
    { id: 'map', title: 'Live Flood Map', desc: 'Track basin risk, rainfall & safe zones', icon: <MapPin className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#183D32] text-[#FAFAF7] border border-[#2C5B4B] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#A8B9A0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 2. PAGE HEADER */}
      <div className="pb-6 border-b border-[#E7E8E1] dark:border-[#24362D]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="max-w-3xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#525B54] dark:text-[#A8B9A0] mb-1.5">
              MODULE 05 · BLE MULTI-HOP COMMUNICATION
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight">
              Offline SOS Mesh Network
            </h1>
            <p className="mt-2 text-base font-medium text-[#244B3B] dark:text-[#C5D1C7]">
              Emergency Communication Beyond Cellular Networks.
            </p>
            <p className="mt-1 text-sm text-[#525B54] dark:text-[#98A89D] leading-relaxed">
              Peer-to-peer emergency messaging designed to relay distress packets across nearby phones when internet and cellular networks fail.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRunDemoSimulation}
              disabled={isSimulating}
              className="px-4 py-2 text-xs font-semibold bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] disabled:opacity-60 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {isSimulating ? 'Simulating...' : 'Run Network Simulation'}
            </button>
            <button
              type="button"
              onClick={() => historyRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] text-[#183D32] dark:text-[#DCE6DE] rounded-lg hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              View Communication History
            </button>
          </div>
        </div>

        {/* Status Metadata Strip */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#ECEAE1] dark:border-[#24362D]">
          <StatusPill
            label="NETWORK STATUS"
            value={gatewayAvailable ? 'Gateway Online (Sim)' : 'Offline (Simulation)'}
            tone={gatewayAvailable ? 'green' : 'amber'}
          />
          <StatusPill label="QUEUED MESSAGES" value={String(queuedCount)} tone="neutral" />
          <StatusPill label="MAXIMUM RELAY HOPS" value="7 Hops" tone="blue" />
          <StatusPill
            label="GATEWAY / PEERS"
            value={topologyStats ? `SQLite (${topologyStats.storedPackets} pkts · ${topologyStats.connectedPeers} SSE)` : 'Simulated'}
            tone={topologyStats ? 'green' : 'neutral'}
          />
        </div>
      </div>

      {/* LIVE Cross-Tab BroadcastChannel Mesh Transceiver */}
      <LiveCrossTabMeshPanel />

      {/* 3. HARDWARE TRANSPARENCY BANNER */}
      <div className="bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438] rounded-xl p-4 space-y-3">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Browser Simulation – Android BLE Hardware Required
            </h2>
            <p className="text-xs text-[#242824] dark:text-[#DCE6DE] leading-relaxed">
              Web browsers cannot independently implement a persistent background BLE mesh network. This interface demonstrates the proposed NeerNetra Android BLE Mesh protocol through simulated device discovery, packet relaying and synchronization.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pl-7 text-[9px] font-semibold uppercase tracking-wider">
          {[
            'SIMULATED NETWORK',
            'DEMONSTRATION DEVICES',
            'SIMULATED RSSI',
            'SIMULATED BATTERY',
            'SIMULATED GATEWAY',
            'QUEUED SYNC DEMONSTRATION',
          ].map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded bg-white/80 dark:bg-[#101915] border border-[#DDD7C9] dark:border-[#2D4438] text-[#525B54] dark:text-[#A8B9A0]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* 5. NETWORK STATISTICS */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Total Simulated Devices" value={String(SIM_DEVICES.length)} note="DEMO DATA" />
        <StatCard label="Available Relay Nodes" value="5" note="DEMO DATA" />
        <StatCard label="Maximum Relay Hops" value="7" note="Protocol TTL" />
        <StatCard label="Queued Messages" value={String(queuedCount)} note="Local Sim Queue" />
        <StatCard
          label="Gateway Status"
          value={gatewayAvailable ? 'Online (Sim)' : 'Offline (Sim)'}
          note="Simulated Uplink"
        />
        <StatCard label="Successful Demo Deliveries" value={String(deliveredCount)} note="DEMO DATA" />
      </div>

      {/* 4. MULTI-HOP RELAY TOPOLOGY + 6. MESSAGE COMPOSER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Multi-Hop Relay Network
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#98A89D] mt-0.5">
                Visualize how an emergency message could travel through nearby devices towards an authorized emergency gateway.
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-[#FAFAF7] dark:bg-[#101915] p-1 rounded-lg border border-[#E7E8E1] dark:border-[#24362D] shrink-0">
              {(['primary', 'alternate'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRouteKey(key);
                    if (!isSimulating) setActiveRoute(ROUTE_PRESETS[key].nodes);
                  }}
                  className={`px-2.5 py-1 text-[10px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    routeKey === key
                      ? 'bg-[#183D32] text-[#FAFAF7]'
                      : 'text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23]'
                  }`}
                >
                  {key === 'primary' ? 'Path A (A2)' : 'Path B (B7)'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-2 overflow-hidden relative">
            <div className="absolute top-3 left-3 text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1B2B23] text-[#525B54] dark:text-[#A8B9A0] border border-[#DDD7C9] dark:border-[#2D4438]">
              Max Allowed Hops: {maxHops} / 7 · Simulated Topology
            </div>
            <svg
              viewBox="0 0 100 92"
              className="w-full h-[300px] sm:h-[360px]"
              role="img"
              aria-label="Simulated BLE Mesh multi-hop relay topology"
            >
              {/* Subtle radar rings around citizen device */}
              <circle cx="10" cy="50" r="24" fill="none" stroke="#A8B9A0" strokeOpacity="0.22" strokeWidth="0.35" strokeDasharray="1.5 1.5" />
              <circle cx="10" cy="50" r="46" fill="none" stroke="#A8B9A0" strokeOpacity="0.14" strokeWidth="0.35" strokeDasharray="1.5 1.5" />

              {/* Edges */}
              {EDGES.map(([fromId, toId]) => {
                const a = SIM_DEVICES.find((n) => n.id === fromId)!;
                const b = SIM_DEVICES.find((n) => n.id === toId)!;
                const routeIdxA = activeRoute.indexOf(fromId);
                const routeIdxB = activeRoute.indexOf(toId);
                const isPlannedEdge = routeIdxA !== -1 && routeIdxB === routeIdxA + 1;
                const isTraveledEdge =
                  isPlannedEdge && activeHopIndex !== null && routeIdxB <= activeHopIndex;
                return (
                  <line
                    key={`${fromId}-${toId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={
                      isTraveledEdge
                        ? '#D94343'
                        : isPlannedEdge
                        ? '#183D32'
                        : '#A8B9A0'
                    }
                    strokeOpacity={isTraveledEdge ? 1 : isPlannedEdge ? 0.65 : 0.45}
                    strokeWidth={isTraveledEdge ? 1.25 : isPlannedEdge ? 0.8 : 0.5}
                    strokeDasharray={isTraveledEdge ? undefined : '1.8 1.5'}
                  />
                );
              })}

              {/* Animated packet dot at active hop */}
              {activeHopIndex !== null && activeRoute[activeHopIndex] && (() => {
                const node = SIM_DEVICES.find((d) => d.id === activeRoute[activeHopIndex]);
                if (!node) return null;
                return (
                  <g>
                    <circle cx={node.x} cy={node.y} r="8.8" fill="#D94343" fillOpacity="0.18">
                      <animate attributeName="r" values="6;9.8;6" dur="0.9s" repeatCount="indefinite" />
                    </circle>
                  </g>
                );
              })()}

              {/* Nodes */}
              {SIM_DEVICES.map((node) => {
                const isHighlighted =
                  activeHopIndex !== null && activeRoute[activeHopIndex] === node.id;
                const isSelected = selectedNodeId === node.id;
                const isGW = node.id === 'NODE-GW';
                const isYou = node.id === 'NODE-YOU';
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={7.8}
                        fill="none"
                        stroke="#477B9D"
                        strokeWidth={0.6}
                        strokeDasharray="1.2 1"
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isHighlighted ? 6.5 : isGW || isYou ? 5.6 : 4.8}
                      fill={
                        isHighlighted
                          ? '#D94343'
                          : isGW
                          ? '#183D32'
                          : isYou
                          ? '#477B9D'
                          : '#FFFFFF'
                      }
                      stroke={isHighlighted ? '#972323' : '#183D32'}
                      strokeWidth={0.85}
                    />
                    <text
                      x={node.x}
                      y={node.y + 0.9}
                      textAnchor="middle"
                      fontSize="2.3"
                      fontWeight="700"
                      fill={isHighlighted || isGW || isYou ? '#FFFFFF' : '#183D32'}
                    >
                      {isGW ? 'GW' : isYou ? 'YOU' : node.id.split('-')[1]}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 9.8}
                      textAnchor="middle"
                      fontSize="2.6"
                      fontWeight="600"
                      className="fill-[#1C2420] dark:fill-[#EEF2EE]"
                    >
                      {node.name}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 12.8}
                      textAnchor="middle"
                      fontSize="2.0"
                      className="fill-[#59615C] dark:fill-[#A8B9A0]"
                    >
                      {node.batteryPct}% · {node.rssiDbm === 0 ? 'Origin' : `${node.rssiDbm} dBm`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Detail Bar */}
          <div className="p-3.5 rounded-lg bg-[#F0EDE5]/70 dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-md bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-center text-[#183D32] dark:text-[#A8B9A0]">
                {getNodeIcon(selectedNode.id)}
              </span>
              <div>
                <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {selectedNode.name}{' '}
                  <span className="font-mono font-normal text-[#525B54] dark:text-[#A8B9A0]">
                    ({selectedNode.id})
                  </span>
                </div>
                <div className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
                  {selectedNode.categoryLabel} · {selectedNode.status} (Simulated)
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] tabular-nums">
              <span>
                Battery: <strong>{selectedNode.batteryPct}%</strong>
              </span>
              <span>
                RSSI: <strong>{selectedNode.rssiDbm === 0 ? 'Origin' : `${selectedNode.rssiDbm} dBm`}</strong>
              </span>
              <span>
                Hops to GW: <strong>{selectedNode.hopsToGateway}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* 6. TRANSMIT MESH SOS */}
        <section className="lg:col-span-4 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
              Packet Composer (Simulation)
            </div>
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#D94343]" />
              Send Emergency Mesh Message
            </h2>
          </div>

          <form onSubmit={handleComposeSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="mesh-category"
                className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
              >
                Emergency Category
              </label>
              <select
                id="mesh-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SOSCategory)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg"
              >
                {MESH_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <label className="font-semibold text-[#242824] dark:text-[#DCE6DE]">
                  Maximum Allowed Hops
                </label>
                <span className="font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0] tabular-nums">
                  {maxHops} / 7 hops
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setMaxHops(h)}
                    className={`py-1.5 text-xs font-semibold rounded border cursor-pointer tabular-nums ${
                      maxHops === h
                        ? 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                        : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#242824] dark:text-[#DCE6DE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128]'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              {maxHops < 3 && (
                <p className="mt-1 text-[10px] text-[#972323] dark:text-[#F29A9A]">
                  Note: Minimum simulated path to gateway needs 3 hops; 1–2 hops demonstrates route failure.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="mesh-draft"
                className="block text-xs font-semibold text-[#242824] dark:text-[#DCE6DE] mb-1"
              >
                Message (max 180 characters)
              </label>
              <textarea
                id="mesh-draft"
                rows={4}
                maxLength={180}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Three residents require assistance near the elevated school building. Mobile network unavailable."
                className="w-full px-3 py-2 text-sm bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg resize-none"
              />
              <div className="flex items-center justify-between mt-1 text-[11px]">
                <span className="text-[#972323] dark:text-[#F29A9A]">{formError || ''}</span>
                <span className="font-mono text-[#525B54] dark:text-[#A8B9A0] tabular-nums">
                  {draft.length}/180
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSimulating}
              className="w-full py-2.5 px-4 bg-[#183D32] text-[#FAFAF7] text-xs font-semibold rounded-lg hover:bg-[#244B3B] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSimulating ? 'Relaying Simulated Packet...' : 'Simulate BLE Relay'}
            </button>
          </form>

          <p className="text-[10px] text-[#525B54] dark:text-[#98A89D] pt-2 border-t border-[#ECEAE1] dark:border-[#24362D] leading-relaxed">
            Simulated relay only. No Bluetooth hardware packet is transmitted and no real emergency responder receives this message.
          </p>
        </section>
      </div>

      {/* 8. PACKET TRANSMISSION MONITOR */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
              Live-Style Telemetry Preview
            </div>
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Packet Transmission Monitor
            </h2>
          </div>
          <span
            className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded border self-start sm:self-auto ${
              lastPacket.status.includes('COMPLETE')
                ? 'bg-[#EEF6F1] text-[#1E5238] border-[#B9D8C6]'
                : lastPacket.status.includes('FAILED')
                ? 'bg-[#FBECEC] text-[#972323] border-[#EEB9B9]'
                : lastPacket.status.includes('QUEUED')
                ? 'bg-[#FBF6E9] text-[#825B0C] border-[#E9D39F]'
                : 'bg-[#EBF2F7] text-[#2F5B78] border-[#C6DCEB]'
            }`}
          >
            {lastPacket.status}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Message ID</div>
            <div className="font-mono font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">{lastPacket.id}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Source Node</div>
            <div className="font-mono font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">NODE-YOU</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Destination Gateway</div>
            <div className="font-mono font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">NODE-GW</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Simulated Hops</div>
            <div className="font-mono font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">
              {lastPacket.currentHop} / {lastPacket.maxHops}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] col-span-2 md:col-span-1">
            <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Timestamp</div>
            <div className="font-mono font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5 tabular-nums">
              {lastPacket.timestamp}
            </div>
          </div>
        </div>

        {/* Visual hop path */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {lastPacket.route.map((nodeId, idx) => {
            const reached = idx <= lastPacket.currentHop;
            return (
              <React.Fragment key={`${nodeId}-${idx}`}>
                <span
                  className={`px-3 py-1.5 rounded-md font-mono text-xs font-semibold border transition-colors ${
                    reached
                      ? lastPacket.status.includes('FAILED') && idx === lastPacket.route.length - 1
                        ? 'bg-[#D94343] text-white border-[#972323]'
                        : 'bg-[#183D32] text-[#FAFAF7] border-[#183D32]'
                      : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#525B54] border-[#E7E8E1] dark:border-[#24362D]'
                  }`}
                >
                  {nodeId}
                </span>
                {idx < lastPacket.route.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-[#A8B9A0]" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* 7. NEARBY DISCOVERED DEVICES + 10. OFFLINE MESSAGE QUEUE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Nearby Network Devices
              </h2>
              <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
                Demonstration device table — not actual discovered Bluetooth devices
              </p>
            </div>
            <span className="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FBF6E9] text-[#825B0C] border border-[#E9D39F]">
              DEMO DATA
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#ECEAE1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                  <th className="py-2.5 px-4 font-semibold">Device ID</th>
                  <th className="py-2.5 px-4 font-semibold">Device Name</th>
                  <th className="py-2.5 px-4 font-semibold">Device Type</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Distance</th>
                  <th className="py-2.5 px-4 font-semibold text-right">RSSI</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Battery</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE1] dark:divide-[#24362D]">
                {SIM_DEVICES.map((d) => (
                  <tr
                    key={d.id}
                    onClick={() => setSelectedNodeId(d.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedNodeId === d.id
                        ? 'bg-[#F0EDE5]/70 dark:bg-[#1B2B23]'
                        : 'hover:bg-[#FAFAF7] dark:hover:bg-[#101915]'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-medium text-[#183D32] dark:text-[#A8B9A0]">{d.id}</td>
                    <td className="py-3 px-4 font-semibold text-[#242824] dark:text-[#EEF2EE]">{d.name}</td>
                    <td className="py-3 px-4 text-[#525B54] dark:text-[#98A89D]">{d.deviceType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{d.distanceM} m</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {d.rssiDbm === 0 ? '—' : `${d.rssiDbm} dBm`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{d.batteryPct}%</td>
                    <td className="py-3 px-4">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEF6F1] dark:bg-[#172B21] text-[#1E5238] dark:text-[#8CD1AC] border border-[#B9D8C6] dark:border-[#2B4E3C] whitespace-nowrap">
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 10. OFFLINE MESSAGE QUEUE & SYNC */}
        <section className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                Offline Message Queue
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
                Proposed synchronization workflow during connectivity disruption
              </p>
            </div>
            {gatewayAvailable ? (
              <Wifi className="w-4 h-4 text-[#1E5238] dark:text-[#8CD1AC]" />
            ) : (
              <WifiOff className="w-4 h-4 text-[#965011] dark:text-[#F3B773]" />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px]">
            {[
              'Message Created',
              'Local Queue',
              'Waiting Uplink',
              'Gateway Available',
              'Sync Requested',
              'Server Ack (Sim)',
            ].map((step, i) => {
              const active = gatewayAvailable || i < 3;
              return (
                <div
                  key={step}
                  className={`p-2 rounded-md border font-medium text-center ${
                    active
                      ? 'bg-[#EEF6F1] dark:bg-[#172B21] border-[#B9D8C6] dark:border-[#2B4E3C] text-[#1E5238] dark:text-[#8CD1AC]'
                      : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#98A89D]'
                  }`}
                >
                  {i + 1}. {step}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
            <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
              <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Pending Records</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] tabular-nums mt-0.5">{queuedCount}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D]">
              <div className="text-[10px] text-[#525B54] dark:text-[#A8B9A0]">Last Sync (Sim)</div>
              <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE] text-[11px] mt-0.5 truncate">
                {lastSyncAt}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setGatewayAvailable((v) => !v);
                showToast(
                  !gatewayAvailable
                    ? 'Simulated gateway uplink set to AVAILABLE.'
                    : 'Simulated gateway uplink set to OFFLINE.'
                );
              }}
              className="py-2 px-3 text-xs font-medium bg-[#F0EDE5] dark:bg-[#1B2B23] border border-[#DDD7C9] dark:border-[#2D4438] text-[#183D32] dark:text-[#DCE6DE] rounded-lg hover:bg-[#E6E1D5] cursor-pointer"
            >
              {gatewayAvailable ? 'Set Gateway Offline' : 'Simulate Gateway Available'}
            </button>
            <button
              type="button"
              onClick={handleSimulateGatewaySync}
              className="py-2 px-3 text-xs font-semibold bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Simulate Synchronization
            </button>
          </div>
          <p className="text-[10px] text-[#525B54] dark:text-[#98A89D]">
            Syncs queued packets to SQLite via /api/v1/mesh/relay-sync when backend is reachable; falls back to browser BroadcastChannel relay offline.
          </p>
        </section>
      </div>

      {/* 9. EMERGENCY COMMUNICATION HISTORY */}
      <section
        ref={historyRef}
        className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#ECEAE1] dark:border-[#24362D] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Communication History
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#98A89D]">
              Demonstration packet log stored locally in browser state
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#525B54] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, text, route..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg w-48"
              />
            </div>
            {(['All', 'Queued', 'Relaying', 'Delivered', 'Failed'] as HistoryFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setHistoryFilter(f)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                  historyFilter === f
                    ? 'bg-[#13342A] text-[#FAFAF7] border-[#13342A]'
                    : 'bg-[#F6F6F2] dark:bg-[#0E1512] text-[#59615C] dark:text-[#A8B9A0] border-[#E2E2DC] dark:border-[#24342C]'
                }`}
              >
                {f}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportHistoryCsv}
              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#D8D8D0] dark:border-[#293B32] bg-white dark:bg-[#141E19] hover:bg-[#F6F6F2] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAF7] dark:bg-[#101915] border-b border-[#ECEAE1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0]">
                <th className="py-2.5 px-4 font-semibold">Message ID</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Message Preview</th>
                <th className="py-2.5 px-4 font-semibold">Time</th>
                <th className="py-2.5 px-4 font-semibold">Source → Dest</th>
                <th className="py-2.5 px-4 font-semibold text-center">Hops</th>
                <th className="py-2.5 px-4 font-semibold">Delivery Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE1] dark:divide-[#24362D]">
              {filteredMessages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#525B54] dark:text-[#98A89D]">
                    No simulated packets match your current filter.
                  </td>
                </tr>
              ) : (
                filteredMessages.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setInspectedMsg(m)}
                    className="hover:bg-[#FAFAF7] dark:hover:bg-[#101915] cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#183D32] dark:text-[#A8B9A0] whitespace-nowrap">
                      {m.id}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{m.category}</td>
                    <td className="py-3 px-4 max-w-[260px] truncate text-[#242824] dark:text-[#DCE6DE]">
                      {m.content}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[#525B54] dark:text-[#98A89D]">
                      {m.timestamp}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                      {m.senderId} → {m.hops[m.hops.length - 1]}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">{m.hopCount}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${statusBadge(
                          m.deliveryStatus
                        )}`}
                      >
                        {m.deliveryStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 11. PROPOSED ANDROID BLE ARCHITECTURE + 12. PRIVACY & SECURITY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#477B9D]">
              PROPOSED ANDROID IMPLEMENTATION ARCHITECTURE
            </span>
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5">
              How NeerNetra Offline Communication Works
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              { step: '01', label: 'Citizen Android Device', detail: 'Emergency packet created and stored locally.' },
              { step: '02', label: 'BLE Broadcast / Discovery', detail: 'Advertising scans nearby participating handsets.' },
              { step: '03', label: 'Nearby Participating Device', detail: 'Caches valid packet within hop budget.' },
              { step: '04', label: 'Multi-Hop Message Relay', detail: 'Forwards toward relays up to max 7 hops.' },
              { step: '05', label: 'Authorized Emergency Gateway', detail: 'Responder device receives packet with uplink.' },
              { step: '06', label: 'Server Synchronization', detail: 'Express + SQLite WAL persists deduplicated packets.' },
            ].map((s) => (
              <div
                key={s.step}
                className="p-3 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] flex items-start gap-2.5"
              >
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#183D32] text-[#FAFAF7] shrink-0">
                  {s.step}
                </span>
                <div>
                  <div className="font-semibold text-[#183D32] dark:text-[#EEF2EE]">{s.label}</div>
                  <div className="text-[11px] text-[#525B54] dark:text-[#98A89D] mt-0.5">{s.detail}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#525B54] dark:text-[#98A89D]">
            Ordinary browser sessions cannot automatically perform background BLE relay behavior. Native Android Bluetooth permissions and foreground services are required for field deployment.
          </p>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#183D32] dark:text-[#A8B9A0]" />
            <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Privacy &amp; Message Security
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-[#242824] dark:text-[#DCE6DE]">
            {[
              'Device identity protection via ephemeral rotating relay identifiers',
              'Message integrity verification to reject tampered relay packets',
              'Authenticated gateway concept for verified responder handoffs',
              'Access-controlled emergency records on backend servers',
              'Sensitive location privacy (no public broadcast of personal phone data)',
              'TTL & message expiration policy to limit stale packet flooding',
              'Encrypted TLS synchronization once cellular uplink is restored',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2F6F4E] dark:text-[#8CD1AC] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-[#59615C] dark:text-[#98A89D] pt-2 border-t border-[#E6E6E0] dark:border-[#24342C]">
            Field Protocol Design: AES-256-GCM encrypted relay payloads (TTL = 7 hops), store-and-forward deduplication via <code className="font-mono">/api/v1/mesh/relay-sync</code>, and automatic handoff to NDRF command dashboards once any phone reaches uplink.
          </p>
        </section>
      </div>

      {/* Documentary Field Context Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.meshRelayVolunteers} alt="Volunteers relaying emergency messages on phones during monsoon blackout" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Zero-Tower Relay</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Volunteer Peer-to-Peer</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Nearby Android devices cache and forward distress packets up to 7 hops until reaching a connected responder gateway.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.floodBlackout} alt="Flooded evening lane during cellular and power blackout" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7D5312] dark:text-[#DFC07A]">Blackout Survival</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Store-and-Forward Queue</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Packets persist safely in local storage and deduplicate automatically upon gateway ingestion via <code className="font-mono text-[11px]">INSERT OR IGNORE</code>.
            </p>
          </div>
        </article>
        <article className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24342C] rounded-lg overflow-hidden">
          <div className="aspect-[16/9] overflow-hidden bg-[#E7EAE5]">
            <img src={PHOTO_ASSETS.commsTowerCard} alt="Telecom relay mast overlooking misty river hills" className="w-full h-full object-cover" loading="lazy" />
          </div>
          <div className="p-4 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#2E5E4A] dark:text-[#8CCAA0]">Gateway Handoff</div>
            <h3 className="font-display text-lg font-medium text-[#13342A] dark:text-[#F1F3EF]">Encrypted Sync Downlink</h3>
            <p className="text-xs text-[#59615C] dark:text-[#9AA99E] leading-relaxed">
              Restored uplink devices flush queued SOS messages and issue delivery ACK IDs to NDRF triage queues.
            </p>
          </div>
        </article>
      </section>

      {/* 13. CONNECTED NEERNETRA MODULES */}
      <section className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6">
        <div className="mb-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#525B54] dark:text-[#A8B9A0]">
            Platform Ecosystem
          </div>
          <h2 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
            Connected NeerNetra Modules
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {connectedModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className="text-left p-4 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between text-[#183D32] dark:text-[#A8B9A0]">
                {mod.icon}
                <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              </div>
              <div className="mt-3">
                <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">{mod.title}</div>
                <div className="text-[11px] text-[#525B54] dark:text-[#98A89D] mt-0.5 leading-snug">{mod.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Message Detail Modal */}
      {inspectedMsg && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setInspectedMsg(null)}
        >
          <div
            className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
                  Simulated Packet Details
                </div>
                <h3 className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                  {inspectedMsg.id} · {inspectedMsg.category}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedMsg(null)}
                className="p-1 rounded hover:bg-[#F0EDE5] dark:hover:bg-[#1B2B23] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#242824] dark:text-[#DCE6DE] bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] p-3 rounded-lg">
              {inspectedMsg.content}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Source:</span>{' '}
                <strong className="font-mono">{inspectedMsg.senderId}</strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Timestamp:</span>{' '}
                <strong className="tabular-nums">{inspectedMsg.timestamp}</strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Hop Count:</span>{' '}
                <strong className="font-mono">{inspectedMsg.hopCount}</strong>
              </div>
              <div>
                <span className="text-[#525B54] dark:text-[#98A89D]">Status:</span>{' '}
                <strong>{inspectedMsg.deliveryStatus}</strong>
              </div>
            </div>
            <div className="pt-2 border-t border-[#ECEAE1] dark:border-[#24362D]">
              <div className="text-[11px] font-semibold text-[#525B54] dark:text-[#A8B9A0] mb-1.5">
                Simulated Relay Route
              </div>
              <div className="font-mono text-xs text-[#183D32] dark:text-[#EEF2EE] bg-[#F0EDE5]/70 dark:bg-[#1B2B23] p-2.5 rounded-md">
                {inspectedMsg.hops.join(' → ')}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#525B54] dark:text-[#98A89D]">
              {inspectedMsg.deliveryStatus === 'Failed – No Route' ? (
                <XCircle className="w-3.5 h-3.5 text-[#D94343]" />
              ) : inspectedMsg.syncedToServer ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2F6F4E]" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-[#E99A38]" />
              )}
              <span>Demonstration record only — no real Bluetooth packet or dispatch occurred.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatusPill: React.FC<{
  label: string;
  value: string;
  tone: 'green' | 'amber' | 'blue' | 'neutral';
}> = ({ label, value, tone }) => {
  const toneCls =
    tone === 'green'
      ? 'text-[#1E5238] dark:text-[#8CD1AC]'
      : tone === 'amber'
      ? 'text-[#965011] dark:text-[#F3B773]'
      : tone === 'blue'
      ? 'text-[#2F5B78] dark:text-[#8CC0E3]'
      : 'text-[#183D32] dark:text-[#EEF2EE]';
  return (
    <div className="rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEAE1] dark:border-[#24362D] px-3 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-[#525B54] dark:text-[#A8B9A0]">
        {label}
      </div>
      <div className={`text-xs font-semibold mt-0.5 tabular-nums ${toneCls}`}>{value}</div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; note: string }> = ({
  label,
  value,
  note,
}) => (
  <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-4">
    <div className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] leading-snug">{label}</div>
    <div className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-1 tabular-nums">
      {value}
    </div>
    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#965011] dark:text-[#F3B773] mt-1">
      {note}
    </div>
  </div>
);
