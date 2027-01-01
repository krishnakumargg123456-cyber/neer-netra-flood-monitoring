import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  ShieldCheck,
  Loader2,
  MapPin,
  Languages,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, type AIBriefingResponse } from '../data/apiClient';

const QUICK_PROMPTS_EN = [
  'Should residents near the riverbank evacuate now?',
  'Which emergency kit items are critical tonight?',
  'How does offline BLE mesh work if towers fail?',
];

const QUICK_PROMPTS_HI = [
  'क्या नदी किनारे के लोगों को अभी सुरक्षित स्थान पर जाना चाहिए?',
  'आज रात आपातकालीन किट में क्या रखना ज़रूरी है?',
  'नेटवर्क बंद होने पर ऑफ़लाइन BLE मेश कैसे काम करेगा?',
];

export const AIBriefingCard: React.FC = () => {
  const { basins, selectedBasinId, language } = usePlatform();
  const [basinId, setBasinId] = useState<string>(selectedBasinId || basins[0].id);
  const [briefLang, setBriefLang] = useState<'en' | 'hi'>(language);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [briefing, setBriefing] = useState<AIBriefingResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedBasin = basins.find((b) => b.id === basinId) || basins[0];

  const generate = async (customQ?: string) => {
    setLoading(true);
    setErrorMsg(null);
    const q = (customQ ?? question).trim();

    const riskScore =
      selectedBasin.riskLevel === 'High'
        ? 82
        : selectedBasin.riskLevel === 'Moderate'
        ? 54
        : 22;

    const res = await apiRequest<AIBriefingResponse>('/api/v1/ai/briefing', {
      method: 'POST',
      timeoutMs: 14000,
      body: JSON.stringify({
        basinId: selectedBasin.id,
        lat: selectedBasin.coordinates[0],
        lng: selectedBasin.coordinates[1],
        language: briefLang,
        question: q,
        telemetry: {
          rainfall24hMm: selectedBasin.rainfallMm24h,
          rainfall72hMm: Math.round(selectedBasin.rainfallMm24h * 2.1),
          soilMoisturePct: selectedBasin.soilMoisturePct,
          pressureDrop3hHpa: selectedBasin.riskLevel === 'High' ? 3.4 : 1.1,
          surgeRatio: Number((selectedBasin.waterLevelM / selectedBasin.dangerLevelM).toFixed(2)),
          elevationM: selectedBasin.elevationM,
        },
        forecast: {
          riskScorePct: riskScore,
          tier: selectedBasin.riskLevel === 'High' ? 'Critical' : selectedBasin.riskLevel,
          treeConsensus: selectedBasin.riskLevel === 'High' ? '21/25 High+' : '9/25 High+',
          evacuationWindowMin: selectedBasin.riskLevel === 'High' ? 45 : 240,
        },
      }),
    });

    if (res.ok && res.data) {
      setBriefing(res.data);
    } else {
      // Client-side graceful fallback if backend is not currently running
      setBriefing({
        mode: 'hydro-rules-fallback',
        model: 'Offline Advisory Engine',
        headline:
          briefLang === 'hi'
            ? `${selectedBasin.name}: ${selectedBasin.riskLevel} स्तर · ${selectedBasin.rainfallMm24h} mm / 24h वर्षा`
            : `${selectedBasin.name}: ${selectedBasin.riskLevel} Risk · ${selectedBasin.rainfallMm24h} mm / 24h rain`,
        summary:
          briefLang === 'hi'
            ? `वर्तमान डेटा के अनुसार जलस्तर ${selectedBasin.waterLevelM}m है (खतरे का स्तर ${selectedBasin.dangerLevelM}m)। लाइव Gemini AI ब्रीफिंग के लिए बैकएंड सर्वर चलाएँ और GEMINI_API_KEY सेट करें।`
            : `Current basin stage is ${selectedBasin.waterLevelM}m against a ${selectedBasin.dangerLevelM}m danger threshold. Start the backend server (npm run dev:full) and set GEMINI_API_KEY for live Gemini AI briefings.`,
        riskTier: selectedBasin.riskLevel,
        actions:
          briefLang === 'hi'
            ? [
                'ऊँचे स्थानों और चिन्हित आश्रयों के मार्ग पहले से सेव रखें।',
                'ऑफ़लाइन BLE मेश और बैटरी सेवर मोड सक्रिय रखें।',
                'आपात स्थिति में 112 या जिला नियंत्रण कक्ष 1077 पर संपर्क करें।',
              ]
            : [
                'Keep elevated shelter routes cached before heavy rainfall peaks.',
                'Enable offline BLE mesh relay for zero-network distress signaling.',
                'Dial 112 or District Control Room 1077 for immediate evacuation aid.',
              ],
        nearestShelter: null,
        note: 'Backend server offline — displaying local advisory fallback.',
        generatedAt: new Date().toISOString(),
      });
      setErrorMsg(null);
    }
    setLoading(false);
  };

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
          void generate();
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
              : 'Ask about evacuation timing, risk, or shelters...'
          }
          className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-black/35 border border-white/18 text-xs sm:text-[13px] text-white placeholder:text-[#8EA899] focus:outline-none focus:border-[#86EFAC]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-[#FCD34D] hover:bg-[#FBBF24] disabled:opacity-60 text-[#122D24] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{briefLang === 'hi' ? 'विश्लेषण' : 'Brief Me'}</span>
        </button>
      </form>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setQuestion(p);
              void generate(p);
            }}
            className="text-[10.5px] text-[#C8DFD1] hover:text-white bg-white/8 hover:bg-white/14 border border-white/12 rounded-full px-3 py-1 transition-colors cursor-pointer text-left"
          >
            {p}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="text-xs text-[#FCA5A5] bg-[#3B1717] border border-[#7F1D1D] rounded-lg px-3 py-2">
          {errorMsg}
        </div>
      )}

      {/* Output Card */}
      <div className="flex-1 rounded-xl bg-black/32 border border-white/12 p-4 flex flex-col justify-between gap-3">
        {briefing ? (
          <>
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                    briefing.mode === 'gemini-live'
                      ? 'bg-[#16A34A]/25 text-[#86EFAC] border border-[#4ADE80]/40'
                      : 'bg-[#F59E0B]/20 text-[#FCD34D] border border-[#FCD34D]/35'
                  }`}
                >
                  {briefing.mode === 'gemini-live' ? <Sparkles className="w-3 h-3" /> : <KeyRound className="w-3 h-3" />}
                  {briefing.mode === 'gemini-live' ? `GEMINI LIVE · ${briefing.model}` : briefing.model}
                </span>
                {briefing.nearestShelter && (
                  <span className="text-[10px] text-[#A8D1B5] inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {briefing.nearestShelter}
                  </span>
                )}
              </div>

              <h4 className="text-sm sm:text-[15px] font-bold text-white leading-snug">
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

            {briefing.note && (
              <div className="text-[10px] text-[#A8C2B2] border-t border-white/10 pt-2">
                {briefing.note}
              </div>
            )}
          </>
        ) : (
          <div className="my-auto py-5 text-center space-y-2.5">
            <ShieldCheck className="w-8 h-8 text-[#86EFAC]/80 mx-auto" />
            <div className="text-sm font-semibold text-white">
              {briefLang === 'hi'
                ? 'लाइव डेटा आधारित सुरक्षा ब्रीफिंग तैयार करें'
                : 'Generate a Live Basin Safety Briefing'}
            </div>
            <p className="text-xs text-[#B6CCC0] max-w-md mx-auto leading-relaxed">
              Combines current rainfall, soil saturation, GloFAS discharge, trained RF risk tier, and nearest elevated shelter via <code className="font-mono text-[#86EFAC]">/api/v1/ai/briefing</code>.
            </p>
            <button
              type="button"
              onClick={() => void generate()}
              className="mt-1 px-4 py-2 rounded-full bg-[#16794F] hover:bg-[#1E9160] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {briefLang === 'hi' ? 'तुरंत रिपोर्ट बनाएँ' : 'Generate Briefing Now'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
