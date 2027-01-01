import React, { useMemo, useState } from 'react';
import { Play, CheckCircle2, Server, ShieldCheck, Layers, Loader2 } from 'lucide-react';
import {
  API_ENDPOINTS_SPEC,
  GOVT_SYSTEMS_MATRIX,
  type RestApiEndpointSpec,
} from '../data/pdfContent';
import { apiRequest } from '../data/apiClient';

function resolveLiveRequest(api: RestApiEndpointSpec): { path: string; body?: Record<string, unknown> } {
  const path = api.path
    .replace('{id}', api.path.includes('basins') ? 'brahmaputra' : api.path.includes('sos') ? 'SOS-9012' : 'api-test');
  if (api.method === 'GET') return { path };
  if (api.path.includes('/predict/score')) {
    return {
      path,
      body: {
        basinId: 'brahmaputra',
        rainfall24hMm: 138,
        rainfall72hMm: 224,
        dischargeSurgeRatio: 1.72,
        soilMoisturePct: 86,
        pressureDrop3hHpa: 3.5,
        elevationM: 55,
        slopeDeg: 3.2,
      },
    };
  }
  if (api.path.includes('/sos/beacon')) {
    return {
      path,
      body: {
        citizenName: 'API Diagnostic Check',
        category: 'Shelter Information',
        message: 'Diagnostic check from live API console.',
        locationLabel: 'Guwahati Test Sector',
        basinId: 'brahmaputra',
        priority: 'Low',
      },
    };
  }
  if (api.path.includes('/gps-breadcrumb')) {
    return { path, body: { batteryPct: 62 } };
  }
  if (api.path.includes('/dispatch')) {
    return { path, body: { stage: 'Incident Verified', note: 'Verified via live API console', actor: 'Team CipherNova' } };
  }
  if (api.path.includes('/entrapment-event')) {
    return { path, body: { deviceId: 'NODE-DIAG', deltaHpa: -3.4, peakG: 3.6, clusterPhones: 3 } };
  }
  if (api.path.includes('/mesh/relay-sync')) {
    return { path, body: { packets: [] } };
  }
  if (api.path.includes('/mesh/ack')) {
    return { path, body: { packetId: 'MSH-104' } };
  }
  if (api.path.includes('/ndma-sachet')) {
    return { path, body: {} };
  }
  if (api.path.includes('/cwc-stage')) {
    return { path, body: { basinId: 'ganga-haridwar' } };
  }
  return { path, body: {} };
}

const METHOD_STYLE: Record<RestApiEndpointSpec['method'], string> = {
  GET: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] dark:bg-[#13293A] dark:text-[#7DD3FC] dark:border-[#1E4560]',
  POST: 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0] dark:bg-[#143022] dark:text-[#86EFAC] dark:border-[#1F4A33]',
  PATCH: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] dark:bg-[#2E2513] dark:text-[#FCD34D] dark:border-[#52411D]',
};

const API_GROUPS: ('All' | RestApiEndpointSpec['group'])[] = [
  'All',
  'Forecast & Risk',
  'SOS & Telemetry',
  'BLE Mesh Sync',
  'Shelters & Routing',
  'Authority Webhooks',
];

export const InteroperabilityHub: React.FC = () => {
  const [tab, setTab] = useState<'apis' | 'matrix'>('apis');
  const [group, setGroup] = useState<'All' | RestApiEndpointSpec['group']>('All');
  const [selectedId, setSelectedId] = useState<string>(API_ENDPOINTS_SPEC[1].id);
  const [simLatency, setSimLatency] = useState<number | null>(null);
  const [simStatus, setSimStatus] = useState<number | null>(null);
  const [simMode, setSimMode] = useState<'live' | 'schema'>('schema');
  const [livePayload, setLivePayload] = useState<unknown | null>(null);
  const [testing, setTesting] = useState(false);
  const [simTimestamp, setSimTimestamp] = useState<string>('Ready');

  const filtered = useMemo(
    () =>
      group === 'All'
        ? API_ENDPOINTS_SPEC
        : API_ENDPOINTS_SPEC.filter((a) => a.group === group),
    [group]
  );

  const selected =
    API_ENDPOINTS_SPEC.find((a) => a.id === selectedId) || filtered[0] || API_ENDPOINTS_SPEC[0];

  const handleTestLive = async () => {
    setTesting(true);
    const reqSpec = resolveLiveRequest(selected);
    const res = await apiRequest(reqSpec.path, {
      method: selected.method,
      body: reqSpec.body ? JSON.stringify(reqSpec.body) : undefined,
      timeoutMs: 9000,
    });
    const stamp =
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) + ' IST';
    setSimLatency(res.latencyMs);
    setSimStatus(res.ok ? res.status : null);
    setSimTimestamp(stamp);
    if (res.ok && res.data) {
      setLivePayload(res.data);
      setSimMode('live');
    } else {
      setLivePayload(selected.sampleResponse);
      setSimMode('schema');
    }
    setTesting(false);
  };

  return (
    <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl p-5 sm:p-7 space-y-5 shadow-[0_6px_22px_rgba(24,61,50,0.05)]">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#244B3B] dark:text-[#A8B9A0] inline-flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" />
            NDMA · SDMA · CWC Interoperability Spec
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#183D32] dark:text-[#EEF2EE]">
            19 REST APIs &amp; National Systems Gap Matrix
          </h2>
          <p className="text-xs sm:text-sm text-[#525B54] dark:text-[#C5D1C7]">
            Live Express + SQLite REST console executing real requests against <code className="font-mono text-[#183D32] dark:text-[#86EFAC]">/api/v1/*</code> endpoints backed by persistent storage and trained ML inference.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F0EDE5] dark:bg-[#101915] border border-[#E2DDD0] dark:border-[#24362D] shrink-0">
          <button
            type="button"
            onClick={() => setTab('apis')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'apis'
                ? 'bg-[#183D32] text-white'
                : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
            }`}
          >
            19 REST API Explorer
          </button>
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'matrix'
                ? 'bg-[#183D32] text-white'
                : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white'
            }`}
          >
            Govt Systems Matrix
          </button>
        </div>
      </div>

      {tab === 'apis' && (
        <div className="space-y-4">
          {/* Group Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            {API_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                  group === g
                    ? 'bg-[#183D32] border-[#183D32] text-white'
                    : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#24362D] text-[#525B54] dark:text-[#A8B9A0] hover:border-[#183D32]/40'
                }`}
              >
                {g}
                {g === 'All' ? ` (${API_ENDPOINTS_SPEC.length})` : ''}
              </button>
            ))}
          </div>

          {/* Explorer Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden max-h-[380px] overflow-y-auto divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
              {filtered.map((api) => {
                const active = api.id === selected.id;
                return (
                  <button
                    key={api.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(api.id);
                      setSimLatency(null);
                      setSimStatus(null);
                      setLivePayload(null);
                      setSimMode('schema');
                      setSimTimestamp('Ready');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E8F0E7] dark:bg-[#1F352A]'
                        : 'bg-white dark:bg-[#16221C] hover:bg-[#FAFAF7] dark:hover:bg-[#1B2A22]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded border text-[9.5px] font-mono font-bold shrink-0 w-[52px] text-center ${METHOD_STYLE[api.method]}`}
                      >
                        {api.method}
                      </span>
                      <div className="min-w-0">
                        <div className="font-mono text-[11.5px] font-semibold text-[#183D32] dark:text-[#EEF2EE] truncate">
                          {api.path}
                        </div>
                        <div className="text-[10.5px] text-[#525B54] dark:text-[#A8B9A0] truncate">
                          {api.summary}
                        </div>
                      </div>
                    </div>
                    <span className="hidden sm:inline text-[10px] font-medium text-[#525B54] dark:text-[#8EA292] shrink-0">
                      {api.consumer}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Response Terminal */}
            <div className="lg:col-span-5 rounded-xl bg-[#0D1E18] border border-[#244B3B] text-[#E8F0E7] p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#A8D1B5]">
                    {simMode === 'live' ? 'Live SQLite API Response' : 'Express + SQLite Endpoint'}
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 ${simMode === 'live' ? 'text-[#4ADE80]' : 'text-[#86EFAC]'}`}>
                    {simMode === 'live' && simLatency ? `${simStatus} LIVE · ${simLatency} ms` : simLatency ? 'SPEC PREVIEW' : `${selected.latencyMs} ms est.`}
                  </span>
                </div>

                <div className="rounded-lg bg-black/35 border border-white/10 px-3 py-2 font-mono text-[11px] flex items-center gap-2 overflow-x-auto">
                  <span className="text-[#FCD34D] font-bold shrink-0">{selected.method}</span>
                  <span className="text-white truncate">{selected.path}</span>
                </div>

                <p className="text-[11.5px] text-[#DCE5DD] leading-relaxed">
                  {selected.summary}
                </p>

                <pre className="rounded-lg bg-black/45 border border-white/10 p-3 font-mono text-[11px] text-[#86EFAC] overflow-x-auto max-h-[210px] overflow-y-auto leading-relaxed">
                  {JSON.stringify(livePayload ?? selected.sampleResponse, null, 2)}
                </pre>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-[10px] font-mono text-[#A8D1B5] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-[#4ADE80]" />
                  {simTimestamp === 'Ready' ? 'Click Execute for live call' : `${simMode === 'live' ? 'Live' : 'Schema'} @ ${simTimestamp}`}
                </span>
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => void handleTestLive()}
                  className="px-3.5 py-1.5 rounded-full bg-[#FCD34D] hover:bg-[#FBBF24] disabled:opacity-60 text-[#183D32] text-[11px] font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap"
                >
                  {testing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                  Execute Live
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'matrix' && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-[#E7E8E1] dark:border-[#24362D]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0F261F] text-[#FAFAF7]">
                  <th className="py-3 px-4 font-semibold">Capability</th>
                  <th className="py-3 px-4 font-semibold">SAsiaFFGS (IMD)</th>
                  <th className="py-3 px-4 font-semibold">C-FLOOD (CWC)</th>
                  <th className="py-3 px-4 font-semibold">SACHET (NDMA)</th>
                  <th className="py-3 px-4 font-bold text-[#FCD34D] bg-[#183D32]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      NeerNetra
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
                {GOVT_SYSTEMS_MATRIX.map((row) => (
                  <tr
                    key={row.capability}
                    className="bg-white dark:bg-[#16221C] hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23]"
                  >
                    <td className="py-3 px-4 font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                      {row.capability}
                    </td>
                    <td className="py-3 px-4 text-[#525B54] dark:text-[#A8B9A0]">{row.sasiaffgs}</td>
                    <td className="py-3 px-4 text-[#525B54] dark:text-[#A8B9A0]">{row.cflood}</td>
                    <td className="py-3 px-4 text-[#525B54] dark:text-[#A8B9A0]">{row.sachet}</td>
                    <td className="py-3 px-4 font-bold text-[#166534] dark:text-[#86EFAC] bg-[#E8F0E7]/55 dark:bg-[#1A3327]/55">
                      {row.neernetra}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#525B54] dark:text-[#8EA292] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 shrink-0 text-[#183D32] dark:text-[#A8D1B5]" />
            Based on national architecture benchmarks: SAsiaFFGS, C-FLOOD and SACHET operate primarily at central agency or cellular layers — NeerNetra extends their last mile with an offline citizen survival mesh.
          </p>
        </div>
      )}
    </div>
  );
};
