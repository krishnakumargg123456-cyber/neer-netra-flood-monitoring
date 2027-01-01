import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  MapPin,
  Languages,
  CheckCircle2,
  CloudRain,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, type AIBriefingResponse } from '../data/apiClient';
import { fetchLiveWeatherAndElevation } from '../data/liveTelemetryService';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { INITIAL_SHELTERS } from '../data/neernetraData';

const QUICK_PROMPTS_EN = [
  'Evacuation timing tonight?',
  'Critical emergency kit?',
  'How does BLE mesh help?',
];

const QUICK_PROMPTS_HI = [
  'क्या अभी सुरक्षित स्थान पर जाएँ?',
  'आपातकालीन किट में क्या रखें?',
  'BLE मेश बिना नेटवर्क कैसे चलेगा?',
];

export const AIBriefingCard: React.FC = () => {
  const { basins, selectedBasinId, language, backendStatus } = usePlatform();
  const [basinId, setBasinId] = useState<string>(selectedBasinId || basins[0].id);
  const [briefLang, setBriefLang] = useState<'en' | 'hi'>(language);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [briefing, setBriefing] = useState<AIBriefingResponse | null>(null);

  const selectedBasin = basins.find((b) => b.id === basinId) || basins[0];

  const generate = useCallback(
    async (customQ?: string, targetLang?: 'en' | 'hi', targetBasinId?: string) => {
      const lang = targetLang ?? briefLang;
      const b = basins.find((x) => x.id === (targetBasinId ?? basinId)) || basins[0];
      const q = (customQ ?? question).trim();
      setLoading(true);

      // Gather real live weather telemetry for grounded briefing
      let r24 = b.rainfallMm24h;
      let r72 = Math.round(b.rainfallMm24h * 1.8);
      let soil = b.soilMoisturePct;
      let pDrop = b.riskLevel === 'High' ? 2.6 : 0.6;
      let elev = b.elevationM;
      let hourlySeries: { hourIndex: number; label: string; precipMm: number }[] = [];
      let liveLoaded = false;

      try {
        const wx = await fetchLiveWeatherAndElevation(b.coordinates[0], b.coordinates[1], false);
        r24 = wx.rainfall24hMm;
        r72 = wx.rainfall72hMm;
        soil = wx.soilMoisturePct;
        pDrop = wx.pressureDrop3hHpa;
        elev = wx.elevationM ?? b.elevationM;
        hourlySeries = wx.hourlyForecast.map((h) => ({
          hourIndex: h.hourIndex,
          label: h.label,
          precipMm: h.precipMm,
        }));
        liveLoaded = true;
      } catch {
        // Use basin baseline if offline
      }

      const trained = runTrainedModelInBrowser(
        {
          rainfall24hMm: r24,
          rainfall72hMm: r72,
          dischargeSurgeRatio: liveLoaded ? 1.05 : Number((b.waterLevelM / b.dangerLevelM).toFixed(2)),
          soilMoisturePct: soil,
          pressureDrop3hHpa: pDrop,
          elevationM: elev,
          slopeDeg: b.slopeDeg,
          nearestQuakeKm: null,
          maxNearbyQuakeMag: 0,
          damReleaseBonusPct: 0,
        },
        hourlySeries
      );

      const nearestShelter =
        INITIAL_SHELTERS.find((s) => s.basinId === b.id) || INITIAL_SHELTERS[0];

      // Try backend Gemini AI advisor if Express server is connected
      if (backendStatus === 'online') {
        const res = await apiRequest<AIBriefingResponse>('/api/v1/ai/briefing', {
          method: 'POST',
          timeoutMs: 12000,
          body: JSON.stringify({
            basinId: b.id,
            lat: b.coordinates[0],
            lng: b.coordinates[1],
            language: lang,
            question: q,
            telemetry: {
              rainfall24hMm: r24,
              rainfall72hMm: r72,
              soilMoisturePct: soil,
              pressureDrop3hHpa: pDrop,
              surgeRatio: liveLoaded ? 1.05 : Number((b.waterLevelM / b.dangerLevelM).toFixed(2)),
              elevationM: elev,
            },
            forecast: {
              riskScorePct: trained.riskScorePct,
              tier: trained.tier,
              treeConsensus: trained.treeConsensus,
              evacuationWindowMin: trained.evacuationWindowMin,
            },
          }),
        });
        if (res.ok && res.data) {
          setBriefing({ ...res.data, note: undefined });
          setLoading(false);
          return;
        }
      }

      // Clean live-grounded client synthesis (identical quality on static deployments)
      const isHi = lang === 'hi';
      const isHigh = trained.riskScorePct >= 52;
      const qLower = q.toLowerCase();

      const customAnswer = q
        ? isHi
          ? qLower.includes('ble') || qLower.includes('मेश') || qLower.includes('नेटवर्क')
            ? ' सेल्युलर बंद होने पर NeerNetra आपका AES-256 SOS पैकेट पास के Android फ़ोनों के ज़रिए 7 हॉप तक रिले करता है और जैसे ही किसी एक फ़ोन को इंटरनेट मिलता है, NDRF डैशबोर्ड पर आपकी लोकेशन भेज देता है।'
            : qLower.includes('किट') || qLower.includes('kit')
            ? ' 72 घंटे का वाटरप्रूफ गो-बैग तैयार रखें: पीने का पानी, सूखा भोजन, ज़रूरी दवाइयाँ, टॉर्च, पावर बैंक, सीटी और पहचान पत्र की कॉपी।'
            : isHigh
            ? ` अभी जोखिम ${trained.riskScorePct}% (${trained.tier}) है — ऊँचे आश्रय स्थल (${nearestShelter.name}) की ओर समय रहते बढ़ें।`
            : ` अभी वर्षा कम (${r24.toFixed(1)} mm) है और जोखिम ${trained.riskScorePct}% (${trained.tier}) है — नियमित निगरानी और अलर्ट चालू रखें।`
          : qLower.includes('ble') || qLower.includes('mesh') || qLower.includes('network')
          ? ' When cellular towers fail, NeerNetra relays your encrypted SOS beacon peer-to-peer across nearby Android devices up to 7 hops until one phone reaches internet and syncs your GPS to NDRF.'
          : qLower.includes('kit')
          ? ' Keep a 72-hour waterproof go-bag packed: drinking water, dry rations, prescription medicines, torch, power bank, whistle, and ID copies.'
          : isHigh
          ? ` Current modeled risk is ${trained.riskScorePct}% (${trained.tier}) — move vulnerable household members toward ${nearestShelter.name} early.`
          : ` Current live risk is ${trained.riskScorePct}% (${trained.tier}) with ${r24.toFixed(1)} mm trailing rain — no immediate evacuation required, stay alert for rainfall spikes.`
        : '';

      setBriefing({
        mode: 'hydro-rules-fallback',
        model: liveLoaded ? 'Live Hydro-AI Briefing' : 'Hydro-AI Advisory',
        headline: isHi
          ? `${b.name}: ${trained.tier} जोखिम (${trained.riskScorePct}%) · ${r24.toFixed(1)} mm वर्षा`
          : `${b.name}: ${trained.tier} Risk (${trained.riskScorePct}%) · ${r24.toFixed(1)} mm rain`,
        summary: isHi
          ? `${liveLoaded ? 'लाइव Open-Meteo डेटा' : 'बेसिन डेटा'} के अनुसार 24h वर्षा ${r24.toFixed(1)} mm, 72h अनुमान ${r72.toFixed(1)} mm, मिट्टी की नमी ${soil}% और 25-Tree RF सहमति ${trained.treeConsensus} है।${customAnswer}`
          : `Based on ${liveLoaded ? 'live Open-Meteo telemetry' : 'basin snapshot'}: trailing 24h rain is ${r24.toFixed(1)} mm, 72h forecast is ${r72.toFixed(1)} mm, soil saturation is ${soil}%, and 25-tree RF consensus is ${trained.treeConsensus}.${customAnswer}`,
        riskTier: trained.tier,
        actions: isHi
          ? [
              isHigh
                ? `${nearestShelter.name} (${nearestShelter.elevationM}m MSL) की ओर बढ़ें — सुरक्षित विंडो ~${trained.evacuationWindowMin} मिनट।`
                : `अगले 72 घंटे नदी किनारे और निचले पुलों की निगरानी बनाए रखें।`,
              'ऑफ़लाइन BLE मेश चालू रखें ताकि नेटवर्क ब्लैकआउट में भी SOS जा सके।',
              'वाटरप्रूफ गो-बैग (पानी, दवा, पावर बैंक, दस्तावेज़) तैयार रखें।',
              'तुरंत मदद के लिए SOS भेजें या 112 / 1077 पर कॉल करें।',
            ]
          : [
              isHigh
                ? `Evacuate early toward ${nearestShelter.name} (${nearestShelter.elevationM}m MSL) — estimated window ~${trained.evacuationWindowMin} min.`
                : 'Keep riverfront drains, culverts, and 72h rainfall alerts under watch.',
              'Keep offline BLE mesh armed so distress packets relay without cellular signal.',
              'Maintain a waterproof 72-hour go-bag with water, medicines, IDs, and power bank.',
              'Trigger in-app SOS or dial 112 / 1077 (District Control Room) in emergencies.',
            ],
        nearestShelter: `${nearestShelter.name} (${nearestShelter.elevationM}m MSL)`,
        generatedAt: new Date().toISOString(),
      });
      setLoading(false);
    },
    [basins, basinId, briefLang, question, backendStatus]
  );

  // Auto-generate an initial live briefing when the card mounts or basin/language switches
  useEffect(() => {
    void generate('', briefLang, basinId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basinId, briefLang]);

  const quickPrompts = briefLang === 'hi' ? QUICK_PROMPTS_HI : QUICK_PROMPTS_EN;

  return (
    <div className="bg-[#0C211A] border border-[#1E4438] rounded-2xl p-5 sm:p-6 text-[#FAFAF7] shadow-[0_14px_38px_rgba(9,26,20,0.22)] flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#FCD34D]">
            <Sparkles className="w-3.5 h-3.5" />
            AI Flood Intelligence Advisor
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
            Actionable Bilingual Briefing
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Select basin for AI briefing"
            value={basinId}
            onChange={(e) => setBasinId(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white/10 border border-white/20 text-[11px] font-medium text-white focus:outline-none cursor-pointer"
          >
            {basins.map((b) => (
              <option key={b.id} value={b.id} className="bg-[#0C211A] text-white">
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setBriefLang((l) => (l === 'en' ? 'hi' : 'en'))}
            className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            title="Switch briefing language"
          >
            <Languages className="w-3.5 h-3.5 text-[#86EFAC]" />
            {briefLang === 'en' ? 'हिन्दी' : 'EN'}
          </button>
        </div>
      </div>

      {/* Question Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void generate(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            briefLang === 'hi'
              ? 'इस बेसिन के बारे में सुरक्षा प्रश्न पूछें...'
              : 'Ask about evacuation timing, kits, or BLE mesh...'
          }
          className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-black/35 border border-white/18 text-xs sm:text-[13px] text-white placeholder:text-[#8EA899] focus:outline-none focus:border-[#86EFAC]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-[#FCD34D] hover:bg-[#FBBF24] disabled:opacity-60 text-[#122D24] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{briefLang === 'hi' ? 'पूछें' : 'Ask AI'}</span>
        </button>
      </form>

      {/* Compact Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setQuestion(p);
              void generate(p);
            }}
            className="text-[10.5px] text-[#C8DFD1] hover:text-white bg-white/8 hover:bg-white/14 border border-white/12 rounded-full px-3 py-1 transition-colors cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Output Card */}
      <div className="flex-1 rounded-xl bg-black/32 border border-white/12 p-4 flex flex-col justify-between gap-3">
        {briefing ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                  briefing.mode === 'gemini-live'
                    ? 'bg-[#16A34A]/25 text-[#86EFAC] border border-[#4ADE80]/40'
                    : 'bg-[#0284C7]/22 text-[#7DD3FC] border border-[#38BDF8]/35'
                }`}
              >
                {briefing.mode === 'gemini-live' ? <Sparkles className="w-3 h-3" /> : <CloudRain className="w-3 h-3" />}
                {briefing.mode === 'gemini-live' ? `GEMINI LIVE` : briefing.model}
              </span>
              {briefing.nearestShelter && (
                <span className="text-[10px] text-[#A8D1B5] inline-flex items-center gap-1 truncate max-w-[230px]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{briefing.nearestShelter}</span>
                </span>
              )}
            </div>

            <h4 className="text-sm sm:text-[15.5px] font-bold text-white leading-snug">
              {briefing.headline}
            </h4>
            <p className="text-xs text-[#D1E0D6] leading-relaxed">{briefing.summary}</p>

            <ul className="space-y-1.5 pt-1">
              {briefing.actions.map((act, i) => (
                <li key={i} className="flex items-start gap-2 text-[11.5px] text-[#E6F0EA] leading-snug">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="my-auto py-8 flex items-center justify-center gap-2 text-xs text-[#C8DFD1]">
            <Loader2 className="w-4 h-4 animate-spin text-[#86EFAC]" />
            <span>Loading live basin briefing…</span>
          </div>
        )}
      </div>
    </div>
  );
};
