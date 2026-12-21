/**
 * Flood-Risk Reference Classification Layer — KEPT SEPARATE FROM GEOGRAPHICAL DATA.
 *
 * IMPORTANT: These classifications represent historical flood-proneness context
 * (e.g., Ganga/Kosi/Gandak/Brahmaputra floodplains) for demonstration & planning UI.
 * They are NOT real-time official government flood warnings.
 */

export type FloodRiskCategory = 'High' | 'Elevated' | 'Moderate' | 'Low' | 'Insufficient';

export const FLOOD_RISK_PALETTE: Record<
  FloodRiskCategory,
  { fill: string; stroke: string; badgeBg: string; badgeText: string; label: string }
> = {
  High: {
    fill: '#DC2626',
    stroke: '#991B1B',
    badgeBg: 'bg-[#FEE2E2] dark:bg-[#3B1919]',
    badgeText: 'text-[#991B1B] dark:text-[#FCA5A5]',
    label: 'High Flood Risk',
  },
  Elevated: {
    fill: '#E66A35',
    stroke: '#B9481A',
    badgeBg: 'bg-[#FFEDD5] dark:bg-[#3B2114]',
    badgeText: 'text-[#B9481A] dark:text-[#FDBA74]',
    label: 'Elevated Flood Risk',
  },
  Moderate: {
    fill: '#EAB308',
    stroke: '#A16207',
    badgeBg: 'bg-[#FEF3C7] dark:bg-[#3B2E12]',
    badgeText: 'text-[#92400E] dark:text-[#FCD34D]',
    label: 'Moderate Flood Risk',
  },
  Low: {
    fill: '#16A34A',
    stroke: '#166534',
    badgeBg: 'bg-[#DCFCE7] dark:bg-[#173624]',
    badgeText: 'text-[#166534] dark:text-[#86EFAC]',
    label: 'Low Flood Risk',
  },
  Insufficient: {
    fill: '#9CA3AF',
    stroke: '#4B5563',
    badgeBg: 'bg-[#F3F4F6] dark:bg-[#272D2A]',
    badgeText: 'text-[#374151] dark:text-[#D1D5DB]',
    label: 'Insufficient Data',
  },
};

/**
 * Historical flood-exposure profile by Indian State / UT (keyed by exact GeoJSON st_nm).
 * Unlisted states/UTs explicitly show "Insufficient" instead of random colors.
 */
export const STATE_FLOOD_RISK_REF: Record<string, { category: FloodRiskCategory; note: string }> = {
  Bihar: { category: 'High', note: 'Historically highest flood-affected plain in India (Kosi, Gandak, Bagmati, Ganga, Mahananda basins).' },
  Assam: { category: 'High', note: 'Severe annual monsoon flood exposure along the Brahmaputra and Barak river valleys.' },
  'Uttar Pradesh': { category: 'High', note: 'Eastern UP & Terai districts prone to Ganga, Ghaghara, Rapti, and Sharda flooding.' },
  'West Bengal': { category: 'High', note: 'Ganga delta, Teesta, and Damodar plains face recurring seasonal flood risks.' },
  Odisha: { category: 'High', note: 'Mahanadi, Brahmani, and Baitarani deltas vulnerable to monsoon floods and cyclones.' },
  Kerala: { category: 'Moderate', note: 'Steep Western Ghats catchments face flash-flood and landslide risk in extreme monsoon spells.' },
  Uttarakhand: { category: 'Moderate', note: 'Himalayan valleys susceptible to cloudbursts and flash floods.' },
  'Himachal Pradesh': { category: 'Moderate', note: 'Mountain rivers (Beas, Sutlej, Ravi) experience flash-flood exposure during heavy rains.' },
  Gujarat: { category: 'Moderate', note: 'Narmada, Tapi, and Saurashtra river catchments prone to episodic extreme rainfall.' },
  Maharashtra: { category: 'Moderate', note: 'Konkan coastal rivers and Krishna/Godavari upper basins see localized monsoon flooding.' },
  'Andhra Pradesh': { category: 'Moderate', note: 'Godavari and Krishna delta districts experience cyclone-driven flood risks.' },
  Telangana: { category: 'Moderate', note: 'Godavari catchment districts face seasonal riverine overflow.' },
  Punjab: { category: 'Moderate', note: 'Sutlej, Beas, and Ravi floodplains affected by peak monsoon dam releases.' },
  Haryana: { category: 'Moderate', note: 'Yamuna and Ghaggar riverfront belts see monsoon flood alerts.' },
  Delhi: { category: 'Moderate', note: 'Low-lying Yamuna floodplain corridors sensitive to upstream Hathnikund discharges.' },
  'Jammu and Kashmir': { category: 'Moderate', note: 'Jhelum valley prone to intense rain and snowmelt flooding.' },
  'Arunachal Pradesh': { category: 'Moderate', note: 'Steep Siang/Lohit/Subansiri tributaries experience rapid flash rises.' },
  Manipur: { category: 'Moderate', note: 'Imphal valley drainage prone to monsoon waterlogging.' },
  Tripura: { category: 'Moderate', note: 'Low-lying riverine valleys experience seasonal overflow.' },
  Meghalaya: { category: 'Moderate', note: 'Very high monsoon rainfall drives flash-flood runoff toward Assam & Bangladesh plains.' },
  Sikkim: { category: 'Moderate', note: 'Teesta gorge susceptible to flash floods and glacial events.' },
  Jharkhand: { category: 'Low', note: 'Plateau terrain; localized flooding mainly along Damodar/Santhal Pargana Ganga fringes.' },
  'Madhya Pradesh': { category: 'Low', note: 'Mainly localized Narmada/Chambal/Betwa valley flooding during extreme depressions.' },
  Chhattisgarh: { category: 'Low', note: 'Localized Mahanadi/Indravati sub-basin flood pockets.' },
  Karnataka: { category: 'Low', note: 'Coastal & Krishna/Cauvery sub-basins see periodic localized overflow.' },
  'Tamil Nadu': { category: 'Low', note: 'Coastal/deltaic districts impacted mainly during Northeast Monsoon cyclones.' },
  Rajasthan: { category: 'Low', note: 'Largely arid; localized flash floods occur occasionally in eastern Chambal/Luni pockets.' },
  Goa: { category: 'Low', note: 'Localized coastal river flooding during extreme high-tide monsoon events.' },
  Mizoram: { category: 'Moderate', note: 'Steep hill catchments experience monsoon flash floods, Tlawng/Chhimtuipui rise, and landslides.' },
  Nagaland: { category: 'Moderate', note: 'Hilly river valleys (Dhansiri, Doyang) face intense monsoon runoff and localized flash floods.' },
  Ladakh: { category: 'Low', note: 'Cold high-altitude desert; rare cloudbursts and glacial melt events in Indus/Shyok valleys.' },
  'Andaman and Nicobar Islands': { category: 'Moderate', note: 'Tropical islands exposed to cyclonic storm surges, coastal inundation, and intense rainfall.' },
  Lakshadweep: { category: 'Moderate', note: 'Low-lying coral atolls vulnerable to cyclonic surges, high waves, and coastal flooding.' },
  Puducherry: { category: 'Moderate', note: 'Coastal UT exposed to Northeast Monsoon depressions and Bay of Bengal cyclonic flooding.' },
  Chandigarh: { category: 'Low', note: 'Planned urban drainage; occasional localized waterlogging during extreme monsoon spells.' },
  'Dadra and Nagar Haveli and Daman and Diu': { category: 'Moderate', note: 'Coastal & Daman Ganga riverfront exposed to heavy monsoon rain and high-tide surges.' },
};

/**
 * All 38 Bihar Districts — Historical Flood-Exposure Reference Profile
 * (keyed by exact district names from /data/bihar-districts.geojson).
 * High = historically chronically flood-affected North Bihar & Ganga bank districts.
 * Moderate = intermittently flood-affected / urban drainage or southern riverine corridors.
 * Low = relatively higher-elevation South Bihar plateau/margin districts.
 */
export const BIHAR_DISTRICT_RISK_REF: Record<string, { category: FloodRiskCategory; basinNote: string }> = {
  Supaul: { category: 'High', basinNote: 'Kosi Basin — chronic annual embankment & breach exposure' },
  Saharsa: { category: 'High', basinNote: 'Kosi Basin — low-lying riverine plains' },
  Madhepura: { category: 'High', basinNote: 'Kosi Basin — seasonal riverine inundation' },
  Darbhanga: { category: 'High', basinNote: 'Bagmati / Kamla Balan / Kosi corridor' },
  Madhubani: { category: 'High', basinNote: 'Kamla Balan / Bhutahi Balan — Indo-Nepal runoff' },
  Sitamarhi: { category: 'High', basinNote: 'Bagmati / Adhwara group — flash flood corridor' },
  Sheohar: { category: 'High', basinNote: 'Bagmati Basin — high seasonal exposure' },
  Muzaffarpur: { category: 'High', basinNote: 'Burhi Gandak & Bagmati plains' },
  'East Champaran': { category: 'High', basinNote: 'Gandak & Burhi Gandak / Lalbakeya' },
  'West Champaran': { category: 'High', basinNote: 'Gandak & Sikrahna — Valmikinagar downstream' },
  Gopalganj: { category: 'High', basinNote: 'Gandak Basin — embankment-sensitive lowlands' },
  Khagaria: { category: 'High', basinNote: 'Confluence of Kosi, Bagmati, Burhi Gandak & Ganga' },
  Katihar: { category: 'High', basinNote: 'Ganga, Kosi & Mahananda confluence corridor' },
  Purnia: { category: 'High', basinNote: 'Kosi & Mahananda sub-basins' },
  Araria: { category: 'High', basinNote: 'Mahananda / Bakra / Parman rivers' },
  Kishanganj: { category: 'High', basinNote: 'Mahananda / Kankai / Mechi high-rainfall zone' },
  Samastipur: { category: 'High', basinNote: 'Burhi Gandak / Bagmati / Ganga floodplains' },
  Begusarai: { category: 'High', basinNote: 'Ganga & Burhi Gandak lowlands' },
  Bhagalpur: { category: 'High', basinNote: 'Mainstem Ganga floodplain corridor' },
  Patna: { category: 'High', basinNote: 'Ganga, Son & Punpun confluence; riverfront & urban risk' },
  Vaishali: { category: 'Moderate', basinNote: 'Gandak & Ganga confluence near Hajipur' },
  Saran: { category: 'Moderate', basinNote: 'Ghaghara, Gandak & Ganga confluence' },
  Siwan: { category: 'Moderate', basinNote: 'Ghaghara & Gandak fringe plains' },
  Bhojpur: { category: 'Moderate', basinNote: 'Ganga & Son riverine diara belts' },
  Buxar: { category: 'Moderate', basinNote: 'Ganga & Karmanasa border corridor' },
  Munger: { category: 'Moderate', basinNote: 'Ganga bank diara & low-lying blocks' },
  Lakhisarai: { category: 'Moderate', basinNote: 'Kiul–Harohar & Ganga backwater plains' },
  Nalanda: { category: 'Moderate', basinNote: 'Falgu / Panchane / Punpun seasonal runoff' },
  Jehanabad: { category: 'Moderate', basinNote: 'Dardha / Punpun drainage zone' },
  Arwal: { category: 'Moderate', basinNote: 'Son river corridor on western edge' },
  Sheikhpura: { category: 'Low', basinNote: 'Elevated fringe; occasional localized waterlogging' },
  Gaya: { category: 'Low', basinNote: 'Southern plains; seasonal Falgu river pulse' },
  Nawada: { category: 'Low', basinNote: 'Plateau-margin terrain; lower riverine flood risk' },
  Aurangabad: { category: 'Low', basinNote: 'Son/Punpun margin; primarily drought-prone south' },
  Rohtas: { category: 'Low', basinNote: 'Kaimur plateau foothills & Son western bank' },
  Kaimur: { category: 'Low', basinNote: 'Plateau terrain; localized Karmanasa overflow' },
  Jamui: { category: 'Low', basinNote: 'Hilly southern district; rare flash runoff' },
  Banka: { category: 'Low', basinNote: 'Chandan basin foothills; localized monsoon runoff' },
};

export function getHistoricalRisk(
  stateName: string,
  districtName?: string
): { category: FloodRiskCategory; note: string } {
  if (stateName === 'Bihar' && districtName) {
    const cleanDist = districtName.replace(/\s+District$/i, '').trim();
    const match = Object.entries(BIHAR_DISTRICT_RISK_REF).find(
      ([k]) => k.toLowerCase() === cleanDist.toLowerCase()
    );
    if (match) {
      return {
        category: match[1].category,
        note: `${match[1].basinNote}. Historical reference classification (not a live CWC warning).`,
      };
    }
  }

  const cleanState = stateName.trim();
  const stateMatch = Object.entries(STATE_FLOOD_RISK_REF).find(
    ([k]) => k.toLowerCase() === cleanState.toLowerCase()
  );
  if (stateMatch) {
    return {
      category: stateMatch[1].category,
      note: `${stateMatch[1].note} Historical reference classification (not a live warning).`,
    };
  }

  return {
    category: 'Insufficient',
    note: 'Verified historical flood-risk dataset unavailable for this administrative unit.',
  };
}
