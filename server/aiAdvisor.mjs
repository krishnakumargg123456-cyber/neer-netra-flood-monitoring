/**
 * NeerNetra — Team CipherNova
 * Server-Side AI Flood Intelligence Advisor (@google/genai)
 * Uses GEMINI_API_KEY securely from environment; gracefully provides a structured
 * deterministic hydrological bulletin if no API key is configured.
 */

import { GoogleGenAI } from '@google/genai';

function buildRuleFallbackBriefing({ basin, telemetry, forecast, shelters, language, question }) {
  const isHi = language === 'hi';
  const r24 = telemetry?.rainfall24hMm ?? basin?.rainfallMm24h ?? 0;
  const r72 = telemetry?.rainfall72hMm ?? r24 * 2;
  const soil = telemetry?.soilMoisturePct ?? basin?.soilMoisturePct ?? 60;
  const surge = telemetry?.surgeRatio ?? 1.05;
  const tier = forecast?.tier || basin?.riskLevel || 'Moderate';
  const score = forecast?.riskScorePct ?? 45;
  const evacMin = forecast?.evacuationWindowMin ?? 180;
  const topShelter = shelters?.[0];

  const actions = isHi
    ? [
        score >= 62
          ? `तुरंत ऊँचे आश्रय स्थल${topShelter ? ` (${topShelter.name})` : ''} की ओर बढ़ें — अनुमानित सुरक्षित विंडो ~${evacMin} मिनट।`
          : `अगले ${forecast?.peakHour || 24} घंटों तक नदी किनारे और निचले पुलों से दूर रहें।`,
        `अपने फ़ोन में ऑफ़लाइन BLE मेश चालू रखें और 15% बैटरी पर Auto-SOS सक्षम रखें।`,
        `आपातकाल में 112 (राष्ट्रीय आपातकालीन) या 1077 (जिला नियंत्रण कक्ष) से संपर्क करें।`,
        `जरूरी दस्तावेज़, पीने का पानी, पावर बैंक और प्राथमिक दवाइयाँ वाटरप्रूफ बैग में रखें।`,
      ]
    : [
        score >= 62
          ? `Initiate early movement toward elevated shelter${topShelter ? ` (${topShelter.name})` : ''} — modeled window ~${evacMin} min.`
          : `Avoid riverbanks, culverts, and seasonal drains through the next ${forecast?.peakHour || 24}h window.`,
        `Keep BLE offline mesh relay armed on citizen devices so distress beacons survive cellular blackouts.`,
        `Prepare 72-hour waterproof go-bag: drinking water, medicines, ID copies, torch, and charged power bank.`,
        `For immediate extraction or stranded persons, dispatch SOS or dial 112 / 1077 (District Emergency).`,
      ];

  const headline = isHi
    ? `${basin?.name || 'क्षेत्र'} स्थिति: ${tier} जोखिम (${score}%) — ${r24.toFixed(1)} mm / 24h वर्षा`
    : `${basin?.name || 'Basin'} Assessment: ${tier} Risk (${score}%) · ${r24.toFixed(1)} mm / 24h rain`;

  const summary = isHi
    ? `लाइव टेलीमेट्री के आधार पर पिछले 24 घंटों में ${r24.toFixed(1)} मिमी और अगले 72 घंटों में ${r72.toFixed(1)} मिमी वर्षा का अनुमान है। मिट्टी की नमी ${soil}% और GloFAS प्रवाह उछाल ${surge}× है।${
        question ? ` आपके प्रश्न ("${question}") के संदर्भ में: वर्तमान स्तर पर ${tier === 'Critical' || tier === 'High' ? 'ऊँचे स्थान पर तुरंत शिफ्ट होना सबसे सुरक्षित है।' : 'नियमित निगरानी और अलर्ट चालू रखना पर्याप्त है।'}` : ''
      }`
    : `Live telemetry indicates ${r24.toFixed(1)} mm trailing 24h rain and ${r72.toFixed(1)} mm projected over the next 72h, with soil saturation at ${soil}% and GloFAS river discharge surge at ${surge}× baseline. The trained Random Forest + Logistic model classifies current flash-flood risk as ${tier} (${score}%)${
        forecast?.treeConsensus ? `, consensus ${forecast.treeConsensus}` : ''
      }.${
        question
          ? ` Regarding "${question}": ${
              tier === 'Critical' || tier === 'High'
                ? 'prioritize moving vulnerable members to elevated shelters before peak inflow.'
                : 'continue monitoring rainfall acceleration and keep offline evacuation routes cached.'
            }`
          : ''
      }`;

  return {
    mode: 'hydro-rules-fallback',
    model: 'Deterministic Hydro-Briefing Engine',
    headline,
    summary,
    riskTier: tier,
    actions,
    nearestShelter: topShelter ? `${topShelter.name} (${topShelter.elevationM}m MSL)` : null,
    note: 'Add GEMINI_API_KEY in .env to enable live Gemini generative flood briefings.',
    generatedAt: new Date().toISOString(),
  };
}

export async function generateFloodBriefing(payload) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return buildRuleFallbackBriefing(payload);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const { basin, telemetry, forecast, shelters, language, question } = payload;
    const isHi = language === 'hi';

    const prompt = [
      `You are NeerNetra, an operational Indian flood disaster-response advisor built by Team CipherNova.`,
      `Respond strictly in valid JSON with keys: "headline" (string, max 95 chars), "summary" (string, 2-3 concise sentences citing the exact telemetry numbers), "actions" (array of 4 concise actionable bullets).`,
      `Write all values in ${isHi ? 'clear Hindi (Devanagari)' : 'plain concise English'}. Do not mention any hackathon or competition.`,
      `Live context:`,
      JSON.stringify({
        basin: basin?.name,
        districtState: `${basin?.district || ''}, ${basin?.state || ''}`,
        rainfall24hMm: telemetry?.rainfall24hMm,
        rainfall72hMm: telemetry?.rainfall72hMm,
        soilMoisturePct: telemetry?.soilMoisturePct,
        pressureDrop3hHpa: telemetry?.pressureDrop3hHpa,
        glofasSurgeRatio: telemetry?.surgeRatio,
        elevationM: telemetry?.elevationM,
        nearestQuakeKm: telemetry?.nearestQuakeKm,
        modelRiskPct: forecast?.riskScorePct,
        modelTier: forecast?.tier,
        treeConsensus: forecast?.treeConsensus,
        evacuationWindowMin: forecast?.evacuationWindowMin,
        topShelter: shelters?.[0]?.name,
        userQuestion: question || null,
      }),
    ].join('\n');

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const text = response.text || '';
    const parsed = JSON.parse(text);
    return {
      mode: 'gemini-live',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      headline: String(parsed.headline || `${basin?.name || 'Basin'} Live Flood Briefing`),
      summary: String(parsed.summary || ''),
      riskTier: forecast?.tier || basin?.riskLevel || 'Moderate',
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 5).map(String) : [],
      nearestShelter: shelters?.[0] ? `${shelters[0].name} (${shelters[0].elevationM}m MSL)` : null,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const fb = buildRuleFallbackBriefing(payload);
    return {
      ...fb,
      note: `Gemini API call fell back to hydrological engine: ${err.message}`,
    };
  }
}
