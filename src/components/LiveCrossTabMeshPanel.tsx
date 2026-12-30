import React, { useEffect, useState } from 'react';
import { Radio, Send, ExternalLink, WifiOff, CheckCircle2, ArrowRight } from 'lucide-react';
import {
  broadcastMeshPacket,
  getOrCreateTabId,
  subscribeMeshPackets,
  type LiveMeshPacket,
} from '../data/liveMeshChannel';

export const LiveCrossTabMeshPanel: React.FC = () => {
  const [tabId] = useState<string>(() => getOrCreateTabId());
  const [category, setCategory] = useState<string>('Trapped / SOS');
  const [message, setMessage] = useState<string>('');
  const [packets, setPackets] = useState<LiveMeshPacket[]>([]);
  const [sentFlash, setSentFlash] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeMeshPackets((incoming) => {
      const forwarded: LiveMeshPacket = {
        ...incoming,
        ttlRemaining: Math.max(0, incoming.ttlRemaining - 1),
        hops: [...incoming.hops, tabId],
      };
      setPackets((prev) => [forwarded, ...prev.slice(0, 11)]);
    });
    return unsub;
  }, [tabId]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = message.trim() || `Emergency distress test beacon from ${tabId}`;
    const pkt: LiveMeshPacket = {
      packetId: `PKT-${Date.now().toString(36).toUpperCase()}`,
      senderTabId: tabId,
      senderLabel: `Device ${tabId}`,
      category,
      message: clean,
      ttlRemaining: 7,
      maxTtl: 7,
      hops: [tabId],
      sentAtIso: new Date().toISOString(),
    };
    broadcastMeshPacket(pkt);
    setPackets((prev) => [pkt, ...prev.slice(0, 11)]);
    setMessage('');
    setSentFlash(`Broadcast ${pkt.packetId} sent live to sibling tabs (TTL=7).`);
    window.setTimeout(() => setSentFlash(null), 2800);
  };

  return (
    <div className="rounded-2xl bg-[#0D211B] border border-[#244B3B] text-white p-5 sm:p-6 space-y-4 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#16A34A]/25 border border-[#4ADE80]/45 text-[#86EFAC] inline-flex items-center gap-1.5">
              <Radio className="w-3 h-3" />
              Real Browser Peer-to-Peer Relay
            </span>
            <span className="font-mono text-[#FCD34D]">THIS TAB: {tabId}</span>
            <span className="inline-flex items-center gap-1 text-[#A8D1B5]">
              <WifiOff className="w-3 h-3" /> Zero Backend
            </span>
          </div>
          <h3 className="font-display text-xl font-bold text-white">
            Live Cross-Tab SOS Mesh Transceiver
          </h3>
          <p className="text-xs text-[#C8D9CE]">
            Open this app in a <strong>second browser tab</strong> and send a message here — it transmits instantaneously via native <code className="font-mono text-[#86EFAC]">BroadcastChannel</code> + <code className="font-mono text-[#86EFAC]">localStorage</code> event relay, decrementing TTL like a real BLE hop.
          </p>
        </div>

        <a
          href={typeof window !== 'undefined' ? window.location.href : '/'}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          Open 2nd Tab <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <form onSubmit={handleSend} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="SOS Packet Category"
          className="md:col-span-3 px-3 py-2.5 rounded-xl bg-black/35 border border-white/20 text-xs font-semibold text-white focus:outline-none cursor-pointer"
        >
          <option value="Trapped / SOS" className="bg-[#0D211B]">Trapped / SOS</option>
          <option value="Medical Emergency" className="bg-[#0D211B]">Medical Emergency</option>
          <option value="Evacuation Route" className="bg-[#0D211B]">Evacuation Route</option>
          <option value="I Am Safe" className="bg-[#0D211B]">I Am Safe</option>
        </select>
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a real SOS / mesh message to beam live to other tabs…"
          className="md:col-span-6 px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/20 text-xs text-white placeholder:text-[#8EA292] focus:outline-none focus:border-[#FCD34D]"
        />
        <button
          type="submit"
          className="md:col-span-3 px-4 py-2.5 rounded-xl bg-[#FCD34D] hover:bg-[#FBBF24] text-[#183D32] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Transmit Live
        </button>
      </form>

      {sentFlash && (
        <div className="text-[11px] text-[#86EFAC] inline-flex items-center gap-1.5 font-mono">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {sentFlash}
        </div>
      )}

      <div className="rounded-xl bg-black/35 border border-white/12 p-3.5 max-h-[210px] overflow-y-auto space-y-2">
        {packets.length === 0 ? (
          <div className="text-xs text-[#8EA292] text-center py-4">
            No live packets transmitted yet in this session. Send one above or from another open tab.
          </div>
        ) : (
          packets.map((p) => {
            const isOwn = p.senderTabId === tabId;
            return (
              <div
                key={`${p.packetId}-${p.hops.length}`}
                className={`rounded-lg p-3 border text-xs space-y-1 ${
                  isOwn
                    ? 'bg-[#16362B]/70 border-[#2D624F]'
                    : 'bg-[#152B3B]/80 border-[#38BDF8]/45'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-[#FCD34D]">
                      {p.packetId}
                    </span>
                    <span className="font-semibold text-white">{p.category}</span>
                    <span className="text-[10px] text-[#86EFAC]">
                      {isOwn ? '(Sent from this tab)' : '(Received live from sibling tab!)'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#A8D1B5]">
                    TTL {p.ttlRemaining}/{p.maxTtl}
                  </span>
                </div>
                <p className="text-[#EEF2EE]">{p.message}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#A8D1B5]">
                  {p.hops.map((h, i) => (
                    <React.Fragment key={`${h}-${i}`}>
                      <span>{h}</span>
                      {i < p.hops.length - 1 && <ArrowRight className="w-2.5 h-2.5" />}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
