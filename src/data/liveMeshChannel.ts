/**
 * Real Browser Cross-Tab BroadcastChannel Mesh Bridge.
 * Simulates real peer-to-peer multi-hop packet transmission across separate
 * browser tabs/windows with zero server required — works completely offline!
 */
export interface LiveMeshPacket {
  packetId: string;
  senderTabId: string;
  senderLabel: string;
  category: string;
  message: string;
  ttlRemaining: number;
  maxTtl: number;
  hops: string[];
  sentAtIso: string;
}

const CHANNEL_NAME = 'neernetra-ble-mesh-v1';
const STORAGE_PING_KEY = 'neernetra_mesh_last_packet_v1';

export function getOrCreateTabId(): string {
  try {
    const existing = sessionStorage.getItem('nn_mesh_tab_id');
    if (existing) return existing;
    const id = `PEER-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    sessionStorage.setItem('nn_mesh_tab_id', id);
    return id;
  } catch {
    return `PEER-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
}

export function broadcastMeshPacket(packet: LiveMeshPacket): void {
  // Primary: real instant BroadcastChannel delivery to all other open tabs
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(packet);
      ch.close();
    } catch {
      // fall through to storage event
    }
  }
  // Fallback: storage event fires in all sibling tabs
  try {
    localStorage.setItem(STORAGE_PING_KEY, JSON.stringify({ ...packet, _ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export function subscribeMeshPackets(onPacket: (packet: LiveMeshPacket) => void): () => void {
  const seen = new Set<string>();

  const deliver = (packet: LiveMeshPacket) => {
    if (!packet?.packetId || seen.has(packet.packetId)) return;
    seen.add(packet.packetId);
    onPacket(packet);
  };

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (ev: MessageEvent<LiveMeshPacket>) => {
        if (ev.data) deliver(ev.data);
      };
    } catch {
      ch = null;
    }
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== STORAGE_PING_KEY || !ev.newValue) return;
    try {
      const pkt = JSON.parse(ev.newValue) as LiveMeshPacket;
      deliver(pkt);
    } catch {
      // ignore invalid payloads
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
  };
}
