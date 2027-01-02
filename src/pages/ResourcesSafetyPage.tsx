import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PhoneCall,
  Copy,
  Check,
  HeartPulse,
  CheckSquare,
  Square,
  ShieldAlert,
  Backpack,
  Users,
  Printer,
  Download,
  Navigation,
  Map as MapIcon,
  WifiOff,
  AlertTriangle,
  Droplets,
  ThermometerSnowflake,
  Zap,
  Bandage,
  Info,
  ArrowRight,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PHOTO_ASSETS } from '../data/neernetraData';
import { SafeImage } from '../components/ui/Shared';
import { AIBriefingCard } from '../components/AIBriefingCard';

const STATE_DIRECTORY = [
  'Bihar', 'Assam', 'Uttarakhand', 'Sikkim', 'West Bengal', 'Odisha',
  'Kerala', 'Himachal Pradesh', 'Delhi', 'Haryana', 'Andhra Pradesh',
  'Telangana', 'Madhya Pradesh', 'Gujarat', 'Maharashtra', 'Karnataka', 'Tamil Nadu',
];

const BIHAR_DISTRICTS = [
  'Patna', 'Supaul', 'Saharsa', 'Darbhanga', 'Muzaffarpur', 'Madhubani',
  'Madhepura', 'Khagaria', 'Katihar', 'Purnia', 'Araria', 'Kishanganj',
  'East Champaran', 'West Champaran', 'Gopalganj', 'Sitamarhi', 'Sheohar',
  'Samastipur', 'Begusarai', 'Bhagalpur', 'Vaishali', 'Saran', 'Siwan',
  'Bhojpur', 'Buxar', 'Munger', 'Lakhisarai', 'Nalanda', 'Gaya', 'Rohtas',
];

const NATIONAL_CONTACTS = [
  { org: 'National Emergency Helpline', num: '112', tel: '112', desc: 'Single pan-India emergency response number (police, fire, disaster, medical).' },
  { org: 'State Disaster Management', num: '1070', tel: '1070', desc: 'State Disaster Management Authority (SDMA) emergency control room.' },
  { org: 'District Disaster Management', num: '1077', tel: '1077', desc: 'District Emergency Operations Centre (DEOC) for local flood assistance.' },
  { org: 'Medical Ambulance', num: '108 / 102', tel: '108', desc: 'Emergency medical response (108) and maternal/patient transport (102).' },
  { org: 'NDRF Headquarters Control', num: '+91-11-24363260', tel: '+911124363260', desc: 'National Disaster Response Force control room, New Delhi.' },
];

const PHASE_GUIDE = {
  Before: {
    heading: 'Prepare Before Water Levels Rise',
    points: [
      'Monitor official weather and flood alerts regularly during heavy monsoon spells.',
      'Identify safe designated evacuation locations on elevated ground.',
      'Prepare a waterproof 72-hour emergency go-bag for every household member.',
      'Protect important identification, land, and medical documents in sealed pouches.',
      'Store emergency contacts (112, 1070, 1077, family) offline on paper.',
      'Agree on a simple family communication plan and meeting point.',
      'Check local evacuation routes to higher ground before roads flood.',
    ],
    callout: 'Verify official advisories before acting — keep NeerNetra checklists ready offline.',
  },
  During: {
    heading: 'Stay Safe During a Flood',
    points: [
      'Follow official evacuation instructions from authorized disaster-management authorities.',
      'Move calmly towards designated higher ground using safe routes.',
      'Avoid flowing floodwater — even shallow currents can knock down adults or vehicles.',
      'Never cross flooded roads, submerged culverts, or weakened bridges.',
      'Stay away from electric poles, transformers, and exposed wires.',
      'Do not touch electrical appliances or switches inside flooded areas.',
      'Keep children, elderly members, and persons with disabilities together.',
      'Contact emergency services (112 / 1077) or open Emergency SOS if trapped.',
    ],
    callout: 'Never underestimate the speed and force of flash floodwater.',
  },
  After: {
    heading: 'Recover Carefully and Safely',
    points: [
      'Wait for official clearance from authorities before returning to flooded homes.',
      'Avoid unstable structures, cracked walls, and waterlogged basements.',
      'Avoid standing or contaminated floodwater that may carry pathogens or debris.',
      'Use boiled, filtered, or appropriately treated safe drinking water.',
      'Inspect stored food and medicines; discard anything exposed to floodwater.',
      'Seek prompt medical care for fever, diarrhea, cuts, or injuries.',
      'Report damaged roads, bridges, and fallen electrical lines to authorities.',
      'Document property damage safely with photos for official relief assessments.',
    ],
    callout: 'Hidden contamination, structural damage, and downed lines remain dangerous even after water recedes.',
  },
};

const GOBAG_CATEGORIES = [
  {
    id: 'water',
    title: 'Water & Food',
    items: [
      { id: 'gb-w1', label: 'Safe drinking water (minimum 3L per person per day)' },
      { id: 'gb-w2', label: 'Ready-to-eat dry food (biscuits, nuts, energy bars)' },
      { id: 'gb-w3', label: 'Water purification tablets or portable filter' },
    ],
  },
  {
    id: 'medical',
    title: 'Medical',
    items: [
      { id: 'gb-m1', label: 'Necessary personal prescription medicines (7-day supply)' },
      { id: 'gb-m2', label: 'Basic first-aid supplies (bandages, antiseptic, ORS)' },
      { id: 'gb-m3', label: 'Written medical information & blood group card' },
    ],
  },
  {
    id: 'comms',
    title: 'Communication',
    items: [
      { id: 'gb-c1', label: 'Fully charged power bank and waterproof cable' },
      { id: 'gb-c2', label: 'Torch / flashlight with spare batteries' },
      { id: 'gb-c3', label: 'Emergency whistle for signaling rescuers' },
      { id: 'gb-c4', label: 'Battery-powered radio (where available)' },
    ],
  },
  {
    id: 'docs',
    title: 'Documents',
    items: [
      { id: 'gb-d1', label: 'Copies of Aadhaar / ID documents in waterproof pouch' },
      { id: 'gb-d2', label: 'Printed emergency contact list (112, 1077, family)' },
      { id: 'gb-d3', label: 'Important family insurance & land records (sealed)' },
    ],
  },
  {
    id: 'essentials',
    title: 'Essentials',
    items: [
      { id: 'gb-e1', label: 'Extra set of dry clothes and light rainwear' },
      { id: 'gb-e2', label: 'Hygiene supplies (soap, sanitizer, sanitary items)' },
      { id: 'gb-e3', label: 'Heavy-duty waterproof zip bags' },
      { id: 'gb-e4', label: 'Basic personal necessities & small cash reserve' },
    ],
  },
];

interface FamilyPlan {
  primaryContact: string;
  alternateContact: string;
  meetingLocation: string;
  nearestShelter: string;
  medicalInfo: string;
  commMethod: string;
}

const GOBAG_KEY = 'neernetra_gobag_v1';
const PLAN_KEY = 'neernetra_family_plan_v1';

export const ResourcesSafetyPage: React.FC = () => {
  const { checklist, toggleChecklistItem, setActiveModule, backendStatus } = usePlatform();
  const checklistRef = useRef<HTMLDivElement | null>(null);
  const guideRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const [checklistPhase, setChecklistPhase] = useState<'All' | 'Before' | 'During' | 'After'>('All');
  const [guideTab, setGuideTab] = useState<'Before' | 'During' | 'After'>('Before');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string>('Bihar');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Patna');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const [goBag, setGoBag] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(GOBAG_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const [familyPlan, setFamilyPlan] = useState<FamilyPlan>(() => {
    try {
      const saved = localStorage.getItem(PLAN_KEY);
      if (saved) return JSON.parse(saved) as FamilyPlan;
    } catch {
      // ignore
    }
    return {
      primaryContact: '',
      alternateContact: '',
      meetingLocation: '',
      nearestShelter: '',
      medicalInfo: '',
      commMethod: 'SMS + Printed Paper Contact Card',
    };
  });

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  const completedCount = checklist.filter((c) => c.completed).length;
  const totalCount = checklist.length || 9;
  const remainingCount = Math.max(0, totalCount - completedCount);
  const readinessPct = Math.round((completedCount / totalCount) * 100);

  const visibleChecklist = useMemo(
    () => (checklistPhase === 'All' ? checklist : checklist.filter((c) => c.phase === checklistPhase)),
    [checklist, checklistPhase]
  );

  const totalGoBagItems = useMemo(
    () => GOBAG_CATEGORIES.reduce((sum, c) => sum + c.items.length, 0),
    []
  );
  const checkedGoBagCount = useMemo(
    () => Object.values(goBag).filter(Boolean).length,
    [goBag]
  );

  const toggleGoBagItem = (id: string) => {
    setGoBag((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(GOBAG_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveFamilyPlan = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(PLAN_KEY, JSON.stringify(familyPlan));
      notify('Family emergency plan saved privately in this browser.');
    } catch {
      notify('Unable to save locally — check browser storage settings.');
    }
  };

  const handleResetGoBag = () => {
    setGoBag({});
    try {
      localStorage.removeItem(GOBAG_KEY);
    } catch {
      // ignore
    }
    notify('Go-Bag checklist cleared for a fresh season.');
  };

  const handleResetFamilyPlan = () => {
    const empty: FamilyPlan = {
      primaryContact: '',
      alternateContact: '',
      meetingLocation: '',
      nearestShelter: '',
      medicalInfo: '',
      commMethod: 'SMS + Printed Paper Contact Card',
    };
    setFamilyPlan(empty);
    try {
      localStorage.removeItem(PLAN_KEY);
    } catch {
      // ignore
    }
    notify('Family emergency plan cleared from this browser.');
  };

  const handleCopyNumber = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      notify(`Copied ${value} to clipboard.`);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      notify(`Please copy manually: ${value}`);
    }
  };

  const handleDownloadChecklist = () => {
    const packedItems = GOBAG_CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => `[${goBag[item.id] ? 'X' : ' '}] (${cat.title}) ${item.label}`)
    );
    const lines = [
      'NEERNETRA — Citizen Disaster Preparedness Pack (Module 13)',
      '----------------------------------------------------------------',
      `Readiness Progress: ${completedCount} of ${totalCount} (${readinessPct}%)`,
      '',
      '=== PREPAREDNESS CHECKLIST ===',
      ...checklist.map(
        (item) => `[${item.completed ? 'X' : ' '}] (${item.phase} a Flood) ${item.label}\n    ${item.detail}`
      ),
      '',
      `=== EMERGENCY GO-BAG (${checkedGoBagCount}/${totalGoBagItems}) ===`,
      ...packedItems,
      '',
      '=== PRIVATE FAMILY EMERGENCY PLAN ===',
      `Primary Contact: ${familyPlan.primaryContact || '—'}`,
      `Alternate Contact: ${familyPlan.alternateContact || '—'}`,
      `Meeting Location: ${familyPlan.meetingLocation || '—'}`,
      `Nearest Shelter: ${familyPlan.nearestShelter || '—'}`,
      `Medical Notes: ${familyPlan.medicalInfo || '—'}`,
      `Communication Method: ${familyPlan.commMethod || '—'}`,
      '',
      '=== EMERGENCY CONTACTS (INDIA) ===',
      '- National Emergency Helpline: 112',
      '- State Disaster Management: 1070',
      '- District Disaster Management: 1077',
      '- Medical Ambulance: 108 / 102',
      '- NDRF HQ Control: +91-11-24363260',
      '',
      'Note: Emergency numbers and availability may vary by state and district.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neernetra-preparedness-pack.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Full preparedness pack (checklist + Go-Bag + Family Plan) downloaded.');
  };

  return (
    <div className="space-y-8">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#183D32] text-[#FAFAF7] text-xs font-medium shadow-lg flex items-center gap-2 print:hidden">
          <Check className="w-4 h-4 text-[#A8B9A0]" />
          {toast}
        </div>
      )}

      {/* 1. Hero Section */}
      <section className="relative min-h-[300px] sm:min-h-[340px] rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
        <SafeImage
          src={PHOTO_ASSETS.watershedTerrain}
          alt="Terraced green forested valley with monsoon clouds resting along a river valley in India"
          className="w-full h-full object-cover absolute inset-0"
          fallbackTitle="Citizen Disaster Preparedness Guide"
        />
        <div className="absolute inset-0 bg-[#0F2A22]/70" />
        <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-3xl text-[#F6F6F2] space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#DCE5DD]">
            <button
              type="button"
              onClick={() => setActiveModule('home')}
              className="hover:underline cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span>Resources &amp; Safety</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-sm bg-white/15">
              {backendStatus === 'online' ? 'Offline Pack + AI Briefing Live' : 'Offline Browser Ready'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight leading-tight">
            Prepared Today. Safer Tomorrow.
          </h1>
          <p className="text-sm sm:text-base text-[#E6ECE6] leading-relaxed max-w-2xl">
            Calm preparation saves crucial minutes when river levels rise. Learn how to protect yourself, your family and your community from flash floods.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2 print:hidden">
            <button
              type="button"
              onClick={() => checklistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-5 py-2.5 rounded-lg bg-[#FAFAF7] text-[#183D32] hover:bg-[#F0EDE5] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Start Preparedness Checklist <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-5 py-2.5 rounded-lg border border-[#FAFAF7]/60 text-[#FAFAF7] hover:bg-white/10 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Emergency Safety Guide
            </button>
          </div>
        </div>
      </section>

      {/* 2. Interactive Preparedness Checklist */}
      <section ref={checklistRef} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Your Emergency Readiness
            </h2>
            <p className="text-sm text-[#525B54] dark:text-[#A8B9A0]">
              Complete these essential preparation steps to improve your family&apos;s emergency readiness.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="text-center">
              <div className="font-mono text-xl font-bold text-[#183D32] dark:text-[#EEF2EE]">{readinessPct}%</div>
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Readiness</div>
            </div>
            <div className="text-center">
              <div className="font-mono text-xl font-bold text-[#15803D] dark:text-[#86EFAC]">{completedCount}</div>
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Completed</div>
            </div>
            <div className="text-center">
              <div className="font-mono text-xl font-bold text-[#7D5312] dark:text-[#FCD34D]">{remainingCount}</div>
              <div className="text-[#525B54] dark:text-[#A8B9A0]">Remaining</div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full h-2.5 rounded-full bg-[#F0EDE5] dark:bg-[#1F3128] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#183D32] dark:bg-[#A8B9A0] transition-all duration-300"
              style={{ width: `${readinessPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525B54] dark:text-[#A8B9A0]">
            <span>{completedCount} of {totalCount} readiness steps completed · Saved locally in browser</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#F0EDE5] dark:bg-[#1F3128] rounded-md print:hidden">
              {(['All', 'Before', 'During', 'After'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChecklistPhase(p)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    checklistPhase === p ? 'bg-white dark:bg-[#16221C] text-[#183D32] dark:text-[#EEF2EE]' : 'text-[#525B54]'
                  }`}
                >
                  {p === 'All' ? 'All Steps' : `${p}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
          {visibleChecklist.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleChecklistItem(item.id)}
              className="w-full py-3.5 px-2 text-left flex items-start gap-3 hover:bg-[#FAFAF7] dark:hover:bg-[#1B2B23] transition-colors cursor-pointer rounded-md"
            >
              {item.completed ? (
                <CheckSquare className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC] shrink-0 mt-0.5" />
              ) : (
                <Square className="w-5 h-5 text-[#6B746D] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-sm font-semibold ${item.completed ? 'line-through text-[#6B746D]' : 'text-[#183D32] dark:text-[#EEF2EE]'}`}>
                    {idx + 1}. {item.label}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F0EDE5] dark:bg-[#1F3128] text-[#525B54] dark:text-[#A8B9A0]">
                    {item.phase} a Flood
                  </span>
                </div>
                <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] mt-0.5 leading-relaxed">{item.detail}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Three-Phase Flood Safety Guide */}
      <section ref={guideRef} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 pt-5 border-b border-[#E7E8E1] dark:border-[#24362D] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] pb-3">
            Three-Phase Flood Safety Guide
          </h2>
          <div className="flex items-center gap-1 overflow-x-auto">
            {(['Before', 'During', 'After'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setGuideTab(tab)}
                className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wide border-b-2 cursor-pointer whitespace-nowrap ${
                  guideTab === tab
                    ? 'border-[#183D32] text-[#183D32] dark:border-[#A8B9A0] dark:text-[#EEF2EE]'
                    : 'border-transparent text-[#525B54] dark:text-[#A8B9A0]'
                }`}
              >
                {tab} a Flood
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              {PHASE_GUIDE[guideTab].heading}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#242824] dark:text-[#DCE5DD]">
              {PHASE_GUIDE[guideTab].points.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <ChevronRight className="w-4 h-4 text-[#244B3B] dark:text-[#A8B9A0] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <div
              className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                guideTab === 'During'
                  ? 'bg-[#FEF2F2] dark:bg-[#3B1919] border-[#FCA5A5] text-[#991B1B] dark:text-[#FCA5A5]'
                  : 'bg-[#F0EDE5] dark:bg-[#1F3128] border-[#DCDAD0] dark:border-[#2E483A] text-[#183D32] dark:text-[#DCE5DD]'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {PHASE_GUIDE[guideTab].callout}
            </div>
          </div>

          <div className="lg:col-span-5 h-60 sm:h-72 rounded-xl overflow-hidden border border-[#E7E8E1] dark:border-[#24362D]">
            <SafeImage
              src={
                guideTab === 'Before'
                  ? PHOTO_ASSETS.communityTable
                  : guideTab === 'During'
                  ? PHOTO_ASSETS.rescueBoat
                  : PHOTO_ASSETS.evacShelter
              }
              alt={`${guideTab} flood safety guidance`}
              className="w-full h-full object-cover"
              fallbackTitle={PHASE_GUIDE[guideTab].heading}
            />
          </div>
        </div>
      </section>

      {/* 4. Emergency Contact Directory (India + Bihar selector without fabricated phone numbers) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
            <PhoneCall className="w-5 h-5" />
            <h2 className="font-display text-2xl font-semibold">Emergency Contact Directory – India</h2>
          </div>

          <div className="divide-y divide-[#ECEEE8] dark:divide-[#24362D]">
            {NATIONAL_CONTACTS.map((c) => (
              <div key={c.org} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">{c.org}</div>
                  <div className="text-xs text-[#525B54] dark:text-[#A8B9A0]">{c.desc}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-sm font-bold text-[#183D32] dark:text-[#A8B9A0]">{c.num}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyNumber(c.org, c.num)}
                    aria-label={`Copy ${c.org} number`}
                    className="p-1.5 rounded border border-[#DCDAD0] dark:border-[#2A3F34] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
                  >
                    {copiedKey === c.org ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={`tel:${c.tel}`}
                    className="px-2.5 py-1.5 rounded bg-[#183D32] hover:bg-[#244B3B] text-white text-[11px] font-semibold"
                  >
                    Call
                  </a>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] pt-1 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Emergency numbers and local availability may vary by state and district. Always follow official local instructions.
          </p>
        </div>

        {/* Multi-State & District Helpline Reference */}
        <div className="lg:col-span-5 bg-[#EFEFE9] dark:bg-[#1B2B23] border border-[#E2E2DC] dark:border-[#2C4237] rounded-lg p-6 space-y-4">
          <h3 className="font-display text-xl font-medium text-[#13342A] dark:text-[#EEF2EE]">
            State &amp; District Directory
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="state-dir-select" className="block font-semibold text-[#13342A] dark:text-[#A8B9A0]">
                State / UT
              </label>
              <select
                id="state-dir-select"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#2A3F34] text-sm font-medium"
              >
                {STATE_DIRECTORY.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            {selectedState === 'Bihar' && (
              <div className="space-y-1">
                <label htmlFor="bihar-district-select" className="block font-semibold text-[#13342A] dark:text-[#A8B9A0]">
                  Bihar District
                </label>
                <select
                  id="bihar-district-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#2A3F34] text-sm font-medium"
                >
                  {BIHAR_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="p-4 rounded-md bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#24362D] text-xs space-y-2">
            <div className="font-semibold text-[#13342A] dark:text-[#EEF2EE]">
              {selectedState === 'Bihar'
                ? `${selectedDistrict}, Bihar — Emergency Operations`
                : `${selectedState} — State Emergency Operations`}
            </div>
            <div className="flex justify-between">
              <span className="text-[#525B54] dark:text-[#A8B9A0]">Toll-Free DEOC Helpline</span>
              <span className="font-mono font-bold text-[#13342A] dark:text-[#A8B9A0]">1077</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525B54] dark:text-[#A8B9A0]">{selectedState} SDMA Control</span>
              <span className="font-mono font-bold text-[#13342A] dark:text-[#A8B9A0]">1070</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525B54] dark:text-[#A8B9A0]">National Emergency</span>
              <span className="font-mono font-bold text-[#A62828] dark:text-[#FCA5A5]">112</span>
            </div>
            <p className="text-[11px] text-[#525B54] dark:text-[#8EA292] pt-1 border-t border-[#E2E2DC] dark:border-[#24362D]">
              Direct district landlines are never fabricated here. Confirm current verified contacts via the official {selectedState} SDMA portal before transit.
            </p>
          </div>
        </div>
      </section>

      {/* 5. First-Aid & Health Awareness */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-2">
              <HeartPulse className="w-5 h-5" /> First-Aid &amp; Health Awareness
            </h2>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5">
              This section provides general safety awareness and does not replace professional medical care or certified first-aid training.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Bandage,
              title: 'Basic Wound Care',
              points: [
                'Clean minor wounds immediately with safe, clean water.',
                'Cover wounds with clean, dry dressings.',
                'Seek medical assistance for serious wounds or infection signs.',
              ],
            },
            {
              icon: Droplets,
              title: 'Waterborne Illness Prevention',
              points: [
                'Drink boiled, filtered, or appropriately treated water.',
                'Avoid food exposed to floodwater.',
                'Maintain hand hygiene; seek care for fever or dehydration.',
              ],
            },
            {
              icon: ThermometerSnowflake,
              title: 'Hypothermia Awareness',
              points: [
                'Move the person to a sheltered, dry location.',
                'Remove wet clothing promptly.',
                'Keep warm with dry blankets and seek urgent medical help.',
              ],
            },
            {
              icon: Zap,
              title: 'Electrical Safety',
              points: [
                'Never approach fallen power lines.',
                'Avoid flooded electrical panels and sockets.',
                'Do not enter water near live electrical hazards; report immediately.',
              ],
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
                <div className="w-9 h-9 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-[#183D32] dark:text-[#A8B9A0] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-[#183D32] dark:text-[#EEF2EE]">{card.title}</h3>
                <ul className="space-y-1.5 text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
                  {card.points.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Emergency Go-Bag Builder + Family Emergency Plan */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Go-Bag Builder */}
        <div className="xl:col-span-7 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] flex items-center gap-2">
                <Backpack className="w-5 h-5" /> Emergency Go-Bag Builder
              </h2>
              <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
                {checkedGoBagCount} of {totalGoBagItems} items packed (saved locally).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetGoBag}
                title="Clear Go-Bag checkboxes"
                className="px-2.5 py-1 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] text-[11px] font-medium text-[#525B54] hover:bg-[#EFEFE9] dark:hover:bg-[#1F3128] inline-flex items-center gap-1 cursor-pointer print:hidden"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-sm bg-[#EFEFE9] dark:bg-[#1F3128] text-[#13342A] dark:text-[#A8B9A0]">
                {Math.round((checkedGoBagCount / totalGoBagItems) * 100)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {GOBAG_CATEGORIES.map((cat) => (
              <div key={cat.id} className="p-3.5 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#183D32] dark:text-[#A8B9A0]">
                  {cat.title}
                </div>
                <div className="space-y-1.5">
                  {cat.items.map((item) => {
                    const checked = Boolean(goBag[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleGoBagItem(item.id)}
                        className="w-full text-left flex items-start gap-2 text-xs cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-[#6B746D] shrink-0 mt-0.5" />
                        )}
                        <span className={checked ? 'line-through text-[#6B746D]' : 'text-[#242824] dark:text-[#DCE5DD]'}>
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Family Emergency Plan */}
        <form
          onSubmit={handleSaveFamilyPlan}
          className="xl:col-span-5 bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-6 space-y-3.5 shadow-xs"
        >
          <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
            <Users className="w-5 h-5" />
            <h2 className="font-display text-2xl font-semibold">Family Emergency Plan</h2>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#A8B9A0]">
            Stored privately in this browser only (no personal data is sent to any server).
          </p>

          <div className="space-y-2.5 text-xs">
            {[
              { key: 'primaryContact' as const, label: 'Family Emergency Contact', ph: 'Name & phone number' },
              { key: 'alternateContact' as const, label: 'Alternative Contact Person', ph: 'Out-of-area relative or neighbour' },
              { key: 'meetingLocation' as const, label: 'Meeting Location', ph: 'High-ground school or landmark' },
              { key: 'nearestShelter' as const, label: 'Nearest Designated Shelter', ph: 'Official local relief centre' },
              { key: 'medicalInfo' as const, label: 'Important Medical Information (optional)', ph: 'Allergies, insulin, mobility needs' },
              { key: 'commMethod' as const, label: 'Emergency Communication Method', ph: 'SMS / paper contact card' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block font-semibold mb-1 text-[#183D32] dark:text-[#DCE5DD]">{f.label}</label>
                <input
                  type="text"
                  value={familyPlan[f.key]}
                  onChange={(e) => setFamilyPlan((p) => ({ ...p, [f.key]: e.target.value }))}
                  placeholder={f.ph}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAFAF7] dark:bg-[#101915] border border-[#DCDAD0] dark:border-[#2A3F34]"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 print:hidden">
            <button
              type="submit"
              className="flex-1 px-4 py-2 rounded-md bg-[#13342A] hover:bg-[#1D4B3D] text-white text-xs font-medium cursor-pointer"
            >
              Save Family Plan
            </button>
            <button
              type="button"
              onClick={handleResetFamilyPlan}
              className="px-3 py-2 rounded-md border border-[#E2E2DC] dark:border-[#2A3F34] hover:bg-[#EFEFE9] dark:hover:bg-[#274335] text-xs font-medium cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-md bg-[#EFEFE9] dark:bg-[#1F3128] border border-[#E2E2DC] dark:border-[#2A3F34] hover:bg-[#E5E1D6] dark:hover:bg-[#274335] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </form>
      </section>

      {/* Bilingual Live AI Safety Briefing */}
      <section className="print:hidden">
        <AIBriefingCard />
      </section>

      {/* 7. Connected Modules: Safe Routing + Emergency SOS + Offline Resources */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 print:hidden">
        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
            <Navigation className="w-4 h-4" />
            <h3 className="font-display text-lg font-semibold">Safe Routing &amp; Map</h3>
          </div>
          <p className="text-xs text-[#525B54] dark:text-[#C5D1C7]">
            Explore verified shelter references and live basin maps without relying on unverified paths.
          </p>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setActiveModule('routing')} className="px-3 py-2 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] text-left flex justify-between items-center cursor-pointer">
              Find Nearby Safe Shelter <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setActiveModule('routing')} className="px-3 py-2 rounded-lg bg-[#F0EDE5] dark:bg-[#1F3128] text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] text-left flex justify-between items-center cursor-pointer">
              Explore Evacuation Routes <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setActiveModule('map')} className="px-3 py-2 rounded-lg bg-[#183D32] text-white text-xs font-semibold text-left flex justify-between items-center cursor-pointer">
              <span className="inline-flex items-center gap-1.5"><MapIcon className="w-3.5 h-3.5" /> Open Live Flood Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-[#FBF2F2] dark:bg-[#2F1919] border border-[#E5BABA] dark:border-[#6B2B2B] rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#A62828] dark:text-[#FCA5A5]">
            <ShieldAlert className="w-4 h-4" />
            <h3 className="font-display text-lg font-medium text-[#8B1F1F] dark:text-[#FCA5A5]">Need Emergency Assistance?</h3>
          </div>
          <p className="text-xs text-[#7F1D1D] dark:text-[#FECACA] leading-relaxed">
            If you are in immediate danger, contact emergency services immediately and follow local authority instructions.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveModule('sos')}
              className="px-4 py-2 rounded-md bg-[#A62828] hover:bg-[#8B1F1F] text-white text-xs font-medium cursor-pointer"
            >
              Open Emergency SOS
            </button>
            <a
              href="tel:112"
              className="px-4 py-2 rounded-md bg-white dark:bg-[#141E19] border border-[#E5BABA] text-[#A62828] dark:text-[#FCA5A5] text-xs font-medium"
            >
              Call 112
            </a>
          </div>
        </div>

        <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#183D32] dark:text-[#EEF2EE]">
            <WifiOff className="w-4 h-4" />
            <h3 className="font-display text-lg font-semibold">Offline Safety Resources</h3>
          </div>
          <ul className="text-xs text-[#525B54] dark:text-[#C5D1C7] space-y-1">
            <li>• Saved locally: Preparedness checklist &amp; Go-Bag builder</li>
            <li>• Saved locally: Private Family Emergency Plan</li>
            <li>• Available when loaded: Safety guide &amp; national contacts</li>
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadChecklist}
              className="px-3 py-2 rounded-lg bg-[#183D32] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Checklist
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-lg border border-[#DCDAD0] dark:border-[#2A3F34] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Guide
            </button>
          </div>
        </div>
      </section>

      {/* 8. Important Safety Distinction Notice */}
      <footer className="bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-5 space-y-3 text-xs text-[#525B54] dark:text-[#C5D1C7]">
        <p className="font-medium text-[#183D32] dark:text-[#EEF2EE]">
          NeerNetra provides disaster preparedness information and technology-assisted awareness. Official evacuation instructions and emergency decisions must come from authorized disaster-management authorities.
        </p>
        <div className="flex flex-wrap gap-2 text-[10.5px] font-bold">
          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#1F3128] border border-[#DCDAD0] dark:border-[#2A3F34] text-[#183D32] dark:text-[#EEF2EE]">General Safety Guidance</span>
          <span className="px-2 py-0.5 rounded bg-[#DBEAFE] dark:bg-[#152842] text-[#1E3A8A] dark:text-[#93C5FD]">Official Government Instructions</span>
          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] dark:bg-[#362912] text-[#92400E] dark:text-[#FCD34D]">Community Observations</span>
          <span className="px-2 py-0.5 rounded-sm bg-[#E9F3EC] dark:bg-[#1C3528] text-[#175132] dark:text-[#A8D1B5]">AI-Based Risk Information (NeerNetra-HydroRF-v2.1)</span>
        </div>
      </footer>
    </div>
  );
};
