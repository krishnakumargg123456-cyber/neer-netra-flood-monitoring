import React, { useEffect, useState } from 'react';
import { Radio, Send, ExternalLink, CheckCircle2, ArrowRight } from 'lucide-react';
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
    setSentFlash(`Sent ${pkt.packetId} across open tabs (TTL 7).`);
    window.setTimeout(() => setSentFlash(null), 2800);
  };

  return (
    <div className="rounded-xl bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E2E2DC] dark:border-[#23332B] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono text-[#525B54] dark:text-[#98ADA0]">
            <span className="inline-flex items-center gap-1.5 text-[#13342A] dark:text-[#8FBFA0] font-semibold">
              <Radio className="w-3.5 h-3.5" />
              PEER RELAY
            </span>
            <span>·</span>
            <span>{tabId}</span>
          </div>
          <h3 className="text-base font-semibold text-[#1C201D] dark:text-white">
            Cross-tab offline message relay
          </h3>
          <p className="text-xs text-[#525B54] dark:text-[#A4B5AA] leading-relaxed max-w-xl">
            Open this page in a second browser tab and send a message below — packets pass directly between tabs with no server round-trip using native <code className="font-mono text-[#13342A] dark:text-[#8FBFA0]">BroadcastChannel</code>.
          </p>
        </div>

        <a
          href={typeof window !== 'undefined' ? window.location.href : '/'}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-md bg-white dark:bg-[#141E19] hover:bg-[#EFECE4] dark:hover:bg-[#1D2B24] border border-[#DEDED7] dark:border-[#2A3C33] text-xs font-medium text-[#13342A] dark:text-[#ECF1ED] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          Open second tab <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <form onSubmit={handleSend} className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="SOS Packet Category"
          className="md:col-span-3 h-9 px-2.5 rounded-md bg-white dark:bg-[#141E19] border border-[#DEDED7] dark:border-[#2A3C33] text-xs font-medium text-[#1C201D] dark:text-white focus:outline-none cursor-pointer"
        >
          <option value="Trapped / SOS">Trapped / SOS</option>
          <option value="Medical Emergency">Medical Emergency</option>
          <option value="Evacuation Route">Evacuation Route</option>
          <option value="I Am Safe">I Am Safe</option>
        </select>
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a test message to relay to other tabs…"
          className="md:col-span-6 h-9 px-3 rounded-md bg-white dark:bg-[#141E19] border border-[#DEDED7] dark:border-[#2A3C33] text-xs text-[#1C201D] dark:text-white placeholder:text-[#737C75] focus:outline-none focus:border-[#13342A]"
        />
        <button
          type="submit"
          className="md:col-span-3 h-9 px-4 rounded-md bg-[#13342A] hover:bg-[#0D241D] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Send Packet
        </button>
      </form>

      {sentFlash && (
        <div className="text-[11px] text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5 font-mono">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {sentFlash}
        </div>
      )}

      <div className="rounded-lg bg-white dark:bg-[#141E19] border border-[#E7E7E0] dark:border-[#23332B] p-3 max-h-[190px] overflow-y-auto space-y-2">
        {packets.length === 0 ? (
          <div className="text-xs text-[#737C75] dark:text-[#8A9D90] text-center py-3">
            No packets transmitted in this session yet.
          </div>
        ) : (
          packets.map((p) => (
            <div
              key={`${p.packetId}-${p.hops.length}`}
              className="rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E7E7E0] dark:border-[#23332B] px-3 py-2 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold text-[#13342A] dark:text-[#8FBFA0]">
                    {p.packetId}
                  </span>
                  <span className="text-[10px] font-medium text-[#525B54] dark:text-[#A4B5AA]">
                    {p.category}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#525B54] dark:text-[#98ADA0]">
                  TTL {p.ttlRemaining}/{p.maxTtl}
                </span>
              </div>
              <p className="text-[#1C201D] dark:text-[#ECF1ED] leading-snug">{p.message}</p>
              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-[#737C75] dark:text-[#8A9D90]">
                {p.hops.map((h, i) => (
                  <React.Fragment key={`${h}-${i}`}>
                    <span>{h}</span>
                    {i < p.hops.length - 1 && <ArrowRight className="w-2.5 h-2.5" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
