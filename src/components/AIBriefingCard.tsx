import React, { useCallback, useEffect, useState } from 'react';
import {
  Send,
  Loader2,
  MapPin,
  Languages,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, type AIBriefingResponse } from '../data/apiClient';
import { fetchLiveWeatherAndElevation } from '../data/liveTelemetryService';
import { runTrainedModelInBrowser } from '../data/trainedModelClient';
import { INITIAL_SHELTERS } from '../data/neernetraData';

const QUICK_PROMPTS_EN = [
  'Evacuation timing tonight?',
  'Emergency kit essentials?',
  'How does offline relay work?',
];

const QUICK_PROMPTS_HI = [
  'क्या अभी सुरक्षित स्थान पर जाएँ?',
  'आपातकालीन किट में क्या रखें?',
  'ऑफ़लाइन रिले कैसे चलेगा?',
];

export const AIBriefingCard: React.FC = () => {
  const { basins, selectedBasinId, language, backendStatus } = usePlatform();
  const [basinId, setBasinId] = useState<string>(selectedBasinId || basins[0].id);
  const [briefLang, setBriefLang] = useState<'en' | 'hi'>(language);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [briefing, setBriefing] = useState<AIBriefingResponse | null>(null);

  const generate = useCallback(
    async (customQ?: string, targetLang?: 'en' | 'hi', targetBasinId?: string) => {
      const lang = targetLang ?? briefLang;
      const b = basins.find((x) => x.id === (targetBasinId ?? basinId)) || basins[0];
      const q = (customQ ?? question).trim();
      setLoading(true);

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
        // Fall back to basin baseline if offline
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

      const isHi = lang === 'hi';
      const isHigh = trained.riskScorePct >= 52;
      const qLower = q.toLowerCase();

      const customAnswer = q
        ? isHi
          ? qLower.includes('ble') || qLower.includes('मेश') || qLower.includes('रिले') || qLower.includes('नेटवर्क')
            ? ' सेल्युलर बंद होने पर NeerNetra आपका एन्क्रिप्टेड SOS पैकेट पास के Android फ़ोनों के ज़रिए 7 हॉप तक आगे भेजता है और इंटरनेट मिलने पर तुरंत NDRF डैशबोर्ड पर लोकेशन सिंक करता है।'
            : qLower.includes('किट') || qLower.includes('kit')
            ? ' 72 घंटे के वाटरप्रूफ बैग में पीने का पानी, सूखा भोजन, दवाइयाँ, टॉर्च, पावर बैंक, सीटी और पहचान पत्र की कॉपी रखें।'
            : isHigh
            ? ` अभी जोखिम ${trained.riskScorePct}% (${trained.tier}) है — ऊँचे आश्रय स्थल (${nearestShelter.name}) की ओर समय रहते बढ़ें।`
            : ` अभी वर्षा कम (${r24.toFixed(1)} mm) है और जोखिम ${trained.riskScorePct}% (${trained.tier}) है — नियमित निगरानी और अलर्ट चालू रखें।`
          : qLower.includes('ble') || qLower.includes('mesh') || qLower.includes('relay') || qLower.includes('network')
          ? ' When cellular towers go down, encrypted SOS beacons relay peer-to-peer across nearby Android devices up to 7 hops until one phone reaches internet and delivers your GPS to NDRF.'
          : qLower.includes('kit')
          ? ' Pack a 72-hour waterproof bag with drinking water, dry rations, regular medicines, torch, charged power bank, whistle, and copies of IDs.'
          : isHigh
          ? ` Current modeled risk is ${trained.riskScorePct}% (${trained.tier}) — move vulnerable household members toward ${nearestShelter.name} early.`
          : ` Current live risk is ${trained.riskScorePct}% (${trained.tier}) with ${r24.toFixed(1)} mm trailing rain — no immediate evacuation required, keep rainfall alerts enabled.`
        : '';

      setBriefing({
        mode: 'hydro-rules-fallback',
        model: liveLoaded ? 'Live Hydrological Bulletin' : 'Basin Advisory Bulletin',
        headline: isHi
          ? `${b.name}: ${trained.tier} जोखिम (${trained.riskScorePct}%) · ${r24.toFixed(1)} mm वर्षा`
          : `${b.name}: ${trained.tier} risk (${trained.riskScorePct}%) · ${r24.toFixed(1)} mm rain`,
        summary: isHi
          ? `${liveLoaded ? 'लाइव Open-Meteo डेटा' : 'बेसिन डेटा'} के अनुसार 24h वर्षा ${r24.toFixed(1)} mm, 72h अनुमान ${r72.toFixed(1)} mm, मिट्टी की नमी ${soil}% और 25-Tree RF सहमति ${trained.treeConsensus} है।${customAnswer}`
          : `From ${liveLoaded ? 'live Open-Meteo telemetry' : 'basin readings'}: 24h rainfall is ${r24.toFixed(1)} mm, 72h projection is ${r72.toFixed(1)} mm, soil saturation is ${soil}%, and 25-tree consensus is ${trained.treeConsensus}.${customAnswer}`,
        riskTier: trained.tier,
        actions: isHi
          ? [
              isHigh
                ? `${nearestShelter.name} (${nearestShelter.elevationM}m MSL) की ओर बढ़ें — सुरक्षित विंडो ~${trained.evacuationWindowMin} मिनट।`
                : 'अगले 72 घंटे नदी किनारे और निचले पुलों की निगरानी बनाए रखें।',
              'ऑफ़लाइन BLE मेश चालू रखें ताकि नेटवर्क बंद होने पर भी SOS जा सके।',
              'वाटरप्रूफ गो-बैग (पानी, दवा, पावर बैंक, दस्तावेज़) तैयार रखें।',
              'तुरंत मदद के लिए SOS भेजें या 112 / 1077 पर कॉल करें।',
            ]
          : [
              isHigh
                ? `Move toward ${nearestShelter.name} (${nearestShelter.elevationM}m MSL) — modeled window ~${trained.evacuationWindowMin} min.`
                : 'Monitor riverbank drains, culverts, and 72-hour rainfall alerts.',
              'Keep offline BLE mesh armed so distress messages relay without cellular service.',
              'Keep a waterproof 72-hour bag ready with water, medicines, IDs, and power bank.',
              'Send an in-app SOS or call 112 / 1077 (District Control Room) in emergencies.',
            ],
        nearestShelter: `${nearestShelter.name} (${nearestShelter.elevationM}m MSL)`,
        generatedAt: new Date().toISOString(),
      });
      setLoading(false);
    },
    [basins, basinId, briefLang, question, backendStatus]
  );

  useEffect(() => {
    void generate('', briefLang, basinId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basinId, briefLang]);

  const quickPrompts = briefLang === 'hi' ? QUICK_PROMPTS_HI : QUICK_PROMPTS_EN;

  return (
    <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl p-5 sm:p-6 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECECE6] dark:border-[#23332B] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#525B54] dark:text-[#98ADA0]">
            <MessageSquareText className="w-3.5 h-3.5 text-[#13342A] dark:text-[#8FBFA0]" />
            Field Safety Briefing
          </div>
          <h3 className="font-display text-2xl font-semibold tracking-tight text-[#1C201D] dark:text-white leading-tight">
            Bilingual basin advisory
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Select basin for advisory briefing"
            value={basinId}
            onChange={(e) => setBasinId(e.target.value)}
            className="h-8 px-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#DEDED7] dark:border-[#2A3C33] text-[11.5px] font-medium text-[#1C201D] dark:text-[#ECF1ED] focus:outline-none cursor-pointer"
          >
            {basins.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setBriefLang((l) => (l === 'en' ? 'hi' : 'en'))}
            className="h-8 px-2.5 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] hover:bg-[#EFECE4] dark:hover:bg-[#1D2B24] border border-[#DEDED7] dark:border-[#2A3C33] text-[11.5px] font-medium text-[#13342A] dark:text-[#ECF1ED] inline-flex items-center gap-1 cursor-pointer"
            title="Switch briefing language"
          >
            <Languages className="w-3.5 h-3.5" />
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
              ? 'निकासी, किट या ऑफ़लाइन रिले के बारे में पूछें...'
              : 'Ask about evacuation timing, kit items, or offline relay...'
          }
          className="flex-1 min-w-0 h-9 px-3 rounded-md bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#DEDED7] dark:border-[#2A3C33] text-xs text-[#1C201D] dark:text-white placeholder:text-[#737C75] focus:outline-none focus:border-[#13342A]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-9 px-3.5 rounded-md bg-[#13342A] hover:bg-[#0D241D] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{briefLang === 'hi' ? 'पूछें' : 'Ask'}</span>
        </button>
      </form>

      {/* Subtle Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setQuestion(p);
              void generate(p);
            }}
            className="text-[11px] text-[#3E4841] dark:text-[#C5D5CA] hover:text-[#13342A] dark:hover:text-white bg-[#F6F6F2] dark:bg-[#1A2620] hover:bg-[#E7EEE8] dark:hover:bg-[#24362D] border border-[#E2E2DC] dark:border-[#283930] rounded-md px-2.5 py-1 transition-colors cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Briefing Body */}
      <div className="flex-1 rounded-lg bg-[#F6F6F2] dark:bg-[#0E1512] border border-[#E7E7E0] dark:border-[#23332B] p-4 flex flex-col justify-between gap-3">
        {briefing ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
              <span className="font-mono font-medium uppercase tracking-wider text-[#13342A] dark:text-[#8FBFA0]">
                {briefing.mode === 'gemini-live' ? 'Gemini Live Advisory' : briefing.model}
              </span>
              {briefing.nearestShelter && (
                <span className="text-[#525B54] dark:text-[#98ADA0] inline-flex items-center gap-1 truncate max-w-[240px]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{briefing.nearestShelter}</span>
                </span>
              )}
            </div>

            <h4 className="text-[15px] font-semibold text-[#1C201D] dark:text-white leading-snug">
              {briefing.headline}
            </h4>
            <p className="text-xs text-[#3E4841] dark:text-[#C8D4CC] leading-relaxed">{briefing.summary}</p>

            <ul className="space-y-1.5 pt-2 border-t border-[#E4E4DD] dark:border-[#23332B]">
              {briefing.actions.map((act, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[#2B332D] dark:text-[#DDE6DF] leading-snug">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#6EE7B7] shrink-0 mt-0.5" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="my-auto py-8 flex items-center justify-center gap-2 text-xs text-[#525B54] dark:text-[#A8B9A0]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Preparing live basin briefing…</span>
          </div>
        )}
      </div>
    </div>
  );
};
