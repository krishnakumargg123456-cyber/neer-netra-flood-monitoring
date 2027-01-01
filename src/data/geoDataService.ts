/**
 * Real Geographical Data & Live Telemetry Service for NeerNetra India GIS Map.
 * Clearly separates verified geographic data, live API weather/geocoding data,
 * historical/reference metadata, and unavailable feeds (e.g., live CWC gauges).
 */

export type DataProvenance = 'LIVE' | 'HISTORICAL' | 'DEMO' | 'UNAVAILABLE';

export type GISLayerMode =
  | 'standard'
  | 'satellite'
  | 'terrain'
  | 'flood-risk'
  | 'rivers'
  | 'rainfall'
  | 'water-level'
  | 'ai-prediction'
  | 'emergency'
  | 'rescue';

export type ForecastWindowHours = 1 | 6 | 12 | 24 | 48 | 72;

export interface ZoomTier {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  description: string;
  minZoom: number;
}

export const ZOOM_TIERS: ZoomTier[] = [
  { level: 1, label: 'Country Level', description: 'India boundary, coastlines, major rivers', minZoom: 0 },
  { level: 2, label: 'State / UT Level', description: '28 States & 8 Union Territories', minZoom: 5.2 },
  { level: 3, label: 'District Level', description: 'District boundaries & headquarters', minZoom: 7.0 },
  { level: 4, label: 'Block / Sub-District', description: 'Tehsils, blocks, roads & waterways', minZoom: 9.2 },
  { level: 5, label: 'Village Level', description: 'Verified OSM villages, bridges & local roads', minZoom: 11.2 },
  { level: 6, label: 'Local Features', description: 'Individual streets, landmarks & coordinates', minZoom: 13.5 },
];

export function getZoomTier(zoom: number): ZoomTier {
  let current = ZOOM_TIERS[0];
  for (const tier of ZOOM_TIERS) {
    if (zoom >= tier.minZoom) current = tier;
  }
  return current;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
  class?: string;
  boundingbox?: [string, string, string, string];
  address?: {
    country?: string;
    state?: string;
    state_district?: string;
    county?: string;
    city?: string;
    town?: string;
    village?: string;
    hamlet?: string;
    suburb?: string;
    neighbourhood?: string;
    postcode?: string;
    road?: string;
  };
}

export interface LiveWeatherReading {
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  precipitationMmNow: number;
  rainMmNow: number;
  rainfallLast24hMm: number | null;
  forecastNext6hMm: number | null;
  forecastNext12hMm: number | null;
  precipitationNext24hMm: number | null;
  precipitation3dMm: number | null;
  weatherCode: number;
  weatherLabel: string;
  observedAt: string;
  source: string;
}

export interface SelectedLocationInfo {
  locationName: string;
  state: string;
  district: string;
  block: string;
  village: string;
  postcode?: string;
  lat: number;
  lng: number;
  geoSource: 'OpenStreetMap Nominatim' | 'GeoJSON Administrative Boundary' | 'Direct Coordinates' | 'Device GPS';
  geoProvenance: DataProvenance;
  boundaryNote?: string;
  nearbyRiver: string | null;
  nearbyRiverBasin: string | null;
  distanceToRiverKm: number | null;
  nearestStation: MonitoringStation | null;
  distanceToStationKm: number | null;
  historicalRiskCategory: 'High' | 'Elevated' | 'Moderate' | 'Low' | 'Insufficient';
  riskProvenance: DataProvenance;
  riskNote: string;
  weather: LiveWeatherReading | null;
  weatherStatus: 'idle' | 'loading' | 'loaded' | 'error';
  waterLevelStatus: 'UNAVAILABLE';
  waterLevelNote: string;
  lastUpdated: string;
}

export interface SelectedRiverInfo {
  name: string;
  basin: string;
  source: string;
  nearbyDistricts: string[];
  stations: MonitoringStation[];
  floodContext: string;
  waterLevelStatus: 'UNAVAILABLE';
}

export interface MonitoringStation {
  id: string;
  name: string;
  river: string;
  basin: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  agency: string;
  stationType: 'Barrage / Headworks' | 'River Gauge Site' | 'Flood Monitoring Point';
  waterLevelStatus: 'UNAVAILABLE';
  note: string;
}

/**
 * Verified real geographical locations of key river gauge sites & barrages (primarily Bihar & major corridors).
 * Live water-level readings are explicitly marked UNAVAILABLE — never fabricated.
 */
export const VERIFIED_MONITORING_STATIONS: MonitoringStation[] = [
  {
    id: 'st-patna-digha',
    name: 'Digha Ghat (Patna)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Patna',
    state: 'Bihar',
    lat: 25.6416,
    lng: 85.1079,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Connect live CWC Hydrologic API / FFMP feed for real-time gauge height.',
  },
  {
    id: 'st-patna-gandhighat',
    name: 'Gandhi Ghat (Patna)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Patna',
    state: 'Bihar',
    lat: 25.6223,
    lng: 85.1712,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Key urban flood watch point along Patna riverfront. Live telemetry not connected.',
  },
  {
    id: 'st-hathidah',
    name: 'Hathidah (Mokama)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Patna',
    state: 'Bihar',
    lat: 25.3712,
    lng: 85.9756,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Major downstream Ganga discharge checkpoint east of Patna. Live telemetry unavailable.',
  },
  {
    id: 'st-birpur-kosi',
    name: 'Kosi Barrage (Birpur)',
    river: 'Kosi',
    basin: 'Ganga–Kosi Basin',
    district: 'Supaul',
    state: 'Bihar',
    lat: 26.5284,
    lng: 86.9355,
    agency: 'Water Resources Dept., Bihar / CWC Reference',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Critical Indo-Nepal flood discharge barrage monitoring Kosi inflows. Live feed unavailable.',
  },
  {
    id: 'st-valmikinagar',
    name: 'Gandak Barrage (Valmikinagar)',
    river: 'Gandak',
    basin: 'Ganga–Gandak Basin',
    district: 'West Champaran',
    state: 'Bihar',
    lat: 27.4342,
    lng: 83.9136,
    agency: 'Water Resources Dept., Bihar / CWC Reference',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Monitors Gandak river discharge entering North Bihar. Live feed unavailable.',
  },
  {
    id: 'st-hajipur',
    name: 'Hajipur (Gandak Confluence)',
    river: 'Gandak',
    basin: 'Ganga–Gandak Basin',
    district: 'Vaishali',
    state: 'Bihar',
    lat: 25.6892,
    lng: 85.2094,
    agency: 'CWC / Bihar FMISC Reference Site',
    stationType: 'Flood Monitoring Point',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Near Gandak–Ganga confluence opposite Patna. Live feed unavailable.',
  },
  {
    id: 'st-muzaffarpur',
    name: 'Muzaffarpur (Sikandarpur)',
    river: 'Gandak',
    basin: 'Ganga–Gandak Basin',
    district: 'Muzaffarpur',
    state: 'Bihar',
    lat: 26.1225,
    lng: 85.3906,
    agency: 'Bihar FMISC Reference Point',
    stationType: 'Flood Monitoring Point',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Key North Bihar flood-prone urban district near Burhi Gandak channel.',
  },
  {
    id: 'st-darbhanga',
    name: 'Darbhanga (Benibad / Hayaghat Ref)',
    river: 'Kosi',
    basin: 'Ganga–Kosi Basin',
    district: 'Darbhanga',
    state: 'Bihar',
    lat: 26.1542,
    lng: 85.8918,
    agency: 'Bihar FMISC Reference Point',
    stationType: 'Flood Monitoring Point',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'District affected by Bagmati, Kamla Balan & Kosi floodwaters. Live gauge unavailable.',
  },
  {
    id: 'st-kursela',
    name: 'Kursela (Kosi–Ganga Confluence)',
    river: 'Kosi',
    basin: 'Ganga–Kosi Basin',
    district: 'Katihar',
    state: 'Bihar',
    lat: 25.4326,
    lng: 87.2537,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Confluence corridor of Kosi and Ganga rivers. Live telemetry unavailable.',
  },
  {
    id: 'st-bhagalpur',
    name: 'Bhagalpur',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Bhagalpur',
    state: 'Bihar',
    lat: 25.2425,
    lng: 87.0169,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Lower-middle Ganga watch station in eastern Bihar. Live feed unavailable.',
  },
  {
    id: 'st-varanasi',
    name: 'Varanasi (Ganga)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Varanasi',
    state: 'Uttar Pradesh',
    lat: 25.3176,
    lng: 83.0104,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Upstream Ganga reference site before entering Bihar.',
  },
  {
    id: 'st-guwahati',
    name: 'Guwahati (D.C. Court Ref)',
    river: 'Brahmaputra',
    basin: 'Brahmaputra Basin',
    district: 'Kamrup Metropolitan',
    state: 'Assam',
    lat: 26.1887,
    lng: 91.7445,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Major Brahmaputra flood watch station in Assam. Live feed unavailable.',
  },
  {
    id: 'st-delhi-yamuna',
    name: 'Old Railway Bridge (Delhi)',
    river: 'Yamuna',
    basin: 'Ganga Basin',
    district: 'Central Delhi',
    state: 'Delhi',
    lat: 28.6626,
    lng: 77.2465,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Primary Yamuna flood threshold reference gauge for NCR. Live feed unavailable.',
  },
  {
    id: 'st-farakka',
    name: 'Farakka Barrage',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Murshidabad',
    state: 'West Bengal',
    lat: 24.8054,
    lng: 87.9347,
    agency: 'Farakka Barrage Project / CWC Reference',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Major Ganga control barrage downstream of Bihar. Live feed unavailable.',
  },
  {
    id: 'st-haridwar',
    name: 'Haridwar (Bhimgoda Barrage)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Haridwar',
    state: 'Uttarakhand',
    lat: 29.9565,
    lng: 78.1745,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Upper Ganga Himalayan exit monitoring point. Live feed unavailable.',
  },
  {
    id: 'st-prayagraj',
    name: 'Prayagraj (Sangam)',
    river: 'Ganga',
    basin: 'Ganga Basin',
    district: 'Prayagraj',
    state: 'Uttar Pradesh',
    lat: 25.4358,
    lng: 81.8819,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Ganga–Yamuna confluence flood watch gauge in Uttar Pradesh. Live feed unavailable.',
  },
  {
    id: 'st-ayodhya',
    name: 'Ayodhya (Saryu / Ghaghara)',
    river: 'Ghaghara',
    basin: 'Ganga–Ghaghara Basin',
    district: 'Ayodhya',
    state: 'Uttar Pradesh',
    lat: 26.8096,
    lng: 82.2016,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Key eastern UP flood-warning station along Ghaghara (Saryu). Live feed unavailable.',
  },
  {
    id: 'st-dibrugarh',
    name: 'Dibrugarh (Brahmaputra)',
    river: 'Brahmaputra',
    basin: 'Brahmaputra Basin',
    district: 'Dibrugarh',
    state: 'Assam',
    lat: 27.4728,
    lng: 94.912,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Upper Assam Brahmaputra flood watch station. Live feed unavailable.',
  },
  {
    id: 'st-dhubri',
    name: 'Dhubri (Brahmaputra)',
    river: 'Brahmaputra',
    basin: 'Brahmaputra Basin',
    district: 'Dhubri',
    state: 'Assam',
    lat: 26.0207,
    lng: 89.9743,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Lower Assam Brahmaputra outflow watch point. Live feed unavailable.',
  },
  {
    id: 'st-jalpaiguri',
    name: 'Jalpaiguri (Teesta)',
    river: 'Teesta',
    basin: 'Brahmaputra–Teesta Basin',
    district: 'Jalpaiguri',
    state: 'West Bengal',
    lat: 26.5208,
    lng: 88.7196,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Monitors Teesta flash-flood outflows descending from Sikkim. Live feed unavailable.',
  },
  {
    id: 'st-cuttack',
    name: 'Cuttack (Naraj / Mahanadi)',
    river: 'Mahanadi',
    basin: 'Mahanadi Basin',
    district: 'Cuttack',
    state: 'Odisha',
    lat: 20.4686,
    lng: 85.7647,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Head of Mahanadi delta regulating flood flows into coastal Odisha. Live feed unavailable.',
  },
  {
    id: 'st-srinagar-jhelum',
    name: 'Srinagar (Ram Munshi Bagh)',
    river: 'Jhelum',
    basin: 'Indus–Jhelum Basin',
    district: 'Srinagar',
    state: 'Jammu and Kashmir',
    lat: 34.0722,
    lng: 74.8286,
    agency: 'I&FC Kashmir / CWC Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Primary Kashmir Valley Jhelum flood gauge. Live feed unavailable.',
  },
  {
    id: 'st-bhadrachalam',
    name: 'Bhadrachalam (Godavari)',
    river: 'Godavari',
    basin: 'Godavari Basin',
    district: 'Bhadradri Kothagudem',
    state: 'Telangana',
    lat: 17.6688,
    lng: 80.8936,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Critical middle-lower Godavari flood watch checkpoint. Live feed unavailable.',
  },
  {
    id: 'st-vijayawada',
    name: 'Vijayawada (Prakasam Barrage)',
    river: 'Krishna',
    basin: 'Krishna Basin',
    district: 'Krishna',
    state: 'Andhra Pradesh',
    lat: 16.5062,
    lng: 80.6054,
    agency: 'APWRD / CWC Reference Site',
    stationType: 'Barrage / Headworks',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Major Krishna delta flood discharge barrage. Live feed unavailable.',
  },
  {
    id: 'st-sangli',
    name: 'Sangli (Irwin Bridge)',
    river: 'Krishna',
    basin: 'Krishna Basin',
    district: 'Sangli',
    state: 'Maharashtra',
    lat: 16.8544,
    lng: 74.5642,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Key Western Maharashtra Krishna flood monitoring point. Live feed unavailable.',
  },
  {
    id: 'st-bharuch',
    name: 'Bharuch (Golden Bridge)',
    river: 'Narmada',
    basin: 'Narmada Basin',
    district: 'Bharuch',
    state: 'Gujarat',
    lat: 21.6948,
    lng: 72.9901,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'River Gauge Site',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Lower Narmada downstream of Sardar Sarovar Dam. Live feed unavailable.',
  },
  {
    id: 'st-kochi-aluva',
    name: 'Aluva (Periyar River)',
    river: 'Periyar',
    basin: 'West-Flowing Rivers Basin',
    district: 'Ernakulam',
    state: 'Kerala',
    lat: 10.1076,
    lng: 76.3516,
    agency: 'Central Water Commission (CWC) Reference Site',
    stationType: 'Flood Monitoring Point',
    waterLevelStatus: 'UNAVAILABLE',
    note: 'Key Central Kerala Periyar flood monitoring point. Live feed unavailable.',
  },
];

export const RIVER_REFERENCE_INFO: Record<string, { nearbyDistricts: string[]; floodContext: string }> = {
  Ganga: {
    nearbyDistricts: ['Haridwar', 'Kanpur', 'Prayagraj', 'Varanasi', 'Buxar', 'Bhojpur', 'Patna', 'Vaishali', 'Begusarai', 'Munger', 'Bhagalpur', 'Katihar', 'Murshidabad'],
    floodContext: 'Primary Himalayan river system across North India; prone to prolonged monsoon flooding across eastern UP, Bihar, and West Bengal plains.',
  },
  Kosi: {
    nearbyDistricts: ['Supaul', 'Madhubani', 'Saharsa', 'Darbhanga', 'Madhepura', 'Khagaria', 'Katihar'],
    floodContext: 'High-sediment transboundary river entering North Bihar via Nepal; historically known for rapid channel shifts and flash flooding during heavy catchment rain.',
  },
  Gandak: {
    nearbyDistricts: ['West Champaran', 'East Champaran', 'Gopalganj', 'Saran', 'Muzaffarpur', 'Vaishali'],
    floodContext: 'Major left-bank tributary joining Ganga near Hajipur/Patna; sensitive to Indo-Nepal Himalayan rainfall and barrage releases at Valmikinagar.',
  },
  Ghaghara: {
    nearbyDistricts: ['Bahraich', 'Ayodhya', 'Ballia', 'Siwan', 'Saran'],
    floodContext: 'Large perennial tributary flowing from Uttarakhand/Nepal into the Ganga near Chhapra (Saran), Bihar.',
  },
  Son: {
    nearbyDistricts: ['Sonbhadra', 'Rohtas', 'Aurangabad', 'Arwal', 'Bhojpur', 'Patna'],
    floodContext: 'Right-bank tributary joining the Ganga upstream of Patna; exhibits rapid rise during intense central Indian monsoon spells.',
  },
  Yamuna: {
    nearbyDistricts: ['Dehradun', 'Delhi', 'Agra', 'Etawah', 'Prayagraj'],
    floodContext: 'Largest tributary of the Ganga; urban floodplain risk rises sharply during upper catchment rainfall and dam releases.',
  },
  Brahmaputra: {
    nearbyDistricts: ['Dibrugarh', 'Jorhat', 'Tezpur', 'Kamrup Metropolitan', 'Goalpara', 'Dhubri'],
    floodContext: 'Braided Himalayan river system driving recurring severe monsoon floods across the Assam valley.',
  },
  Mahanadi: {
    nearbyDistricts: ['Raipur', 'Sambalpur', 'Cuttack', 'Kendrapara', 'Jagatsinghpur'],
    floodContext: 'Major peninsular east-flowing river; deltaic districts of Odisha experience significant monsoon flood exposure.',
  },
  Godavari: {
    nearbyDistricts: ['Nashik', 'Nanded', 'Bhadradri Kothagudem', 'East Godavari', 'West Godavari'],
    floodContext: 'Largest peninsular river in India; heavy monsoon inflows affect Telangana and Andhra Pradesh delta corridors.',
  },
  Krishna: {
    nearbyDistricts: ['Satara', 'Sangli', 'Raichur', 'Nalgonda', 'Krishna', 'Guntur'],
    floodContext: 'South-central river basin subject to intense Western Ghats rainfall and reservoir releases.',
  },
  Narmada: {
    nearbyDistricts: ['Anuppur', 'Jabalpur', 'Narmadapuram', 'Khargone', 'Bharuch'],
    floodContext: 'West-flowing rift-valley river affecting central Madhya Pradesh and coastal Gujarat during extreme rains.',
  },
  Teesta: {
    nearbyDistricts: ['Mangan', 'Gangtok', 'Darjeeling', 'Jalpaiguri', 'Cooch Behar'],
    floodContext: 'Steep glacial-fed Himalayan river prone to cloudbursts and glacial lake outburst flash floods.',
  },
};

export interface DataSourceEntry {
  name: string;
  role: string;
  status: 'Active (Live)' | 'Bundled Open GeoJSON' | 'Reference Only' | 'Requires API / Portal Access';
  notes: string;
}

export interface ConfigurableBasinRegion {
  id: string;
  name: string;
  rivers: string[];
  states: string;
  monitoredDistricts: string[];
  center: [number, number]; // [lat, lng]
  bbox: [number, number, number, number]; // [west, south, east, north]
  stationsNote: string;
  historicalExposure: 'High' | 'Elevated' | 'Moderate' | 'Low';
  geometryStatus: 'Bundled (Natural Earth 1:10m)' | 'OSM Waterway Overlay Only';
  platformBasinId?: string;
}

/**
 * 12 Configurable Focus Monitoring Regions for NeerNetra.
 * Note: This is an operational monitoring configuration, NOT an exhaustive official national basin classification.
 */
export const CONFIGURABLE_MONITORING_BASINS: ConfigurableBasinRegion[] = [
  {
    id: 'cfg-ganga',
    name: 'Ganga Basin',
    rivers: ['Ganga', 'Yamuna', 'Son', 'Ramganga'],
    states: 'Uttarakhand, UP, Bihar, Jharkhand, West Bengal',
    monitoredDistricts: ['Haridwar', 'Varanasi', 'Patna', 'Bhagalpur', 'Murshidabad'],
    center: [25.62, 84.8],
    bbox: [77.8, 24.4, 88.4, 30.8],
    stationsNote: '5 reference sites linked (live CWC pending)',
    historicalExposure: 'High',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
    platformBasinId: 'ganga-haridwar',
  },
  {
    id: 'cfg-brahmaputra',
    name: 'Brahmaputra Basin',
    rivers: ['Brahmaputra', 'Manas', 'Lohit', 'Siang (Dihang)'],
    states: 'Arunachal Pradesh, Assam',
    monitoredDistricts: ['Dibrugarh', 'Jorhat', 'Kamrup Metropolitan', 'Goalpara', 'Dhubri'],
    center: [26.25, 92.1],
    bbox: [89.7, 25.4, 95.8, 28.2],
    stationsNote: '1 reference site linked (live CWC pending)',
    historicalExposure: 'High',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
    platformBasinId: 'brahmaputra',
  },
  {
    id: 'cfg-kosi',
    name: 'Kosi Basin',
    rivers: ['Kosi (Sapt Kosi)', 'Bagmati', 'Kamla Balan'],
    states: 'Bihar',
    monitoredDistricts: ['Supaul', 'Saharsa', 'Madhepura', 'Darbhanga', 'Khagaria', 'Katihar'],
    center: [26.12, 86.65],
    bbox: [85.6, 25.3, 87.6, 26.9],
    stationsNote: '3 reference sites linked (live CWC pending)',
    historicalExposure: 'High',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
    platformBasinId: 'kosi',
  },
  {
    id: 'cfg-gandak',
    name: 'Gandak Basin',
    rivers: ['Gandak', 'Burhi Gandak'],
    states: 'Uttar Pradesh, Bihar',
    monitoredDistricts: ['West Champaran', 'East Champaran', 'Gopalganj', 'Muzaffarpur', 'Vaishali'],
    center: [26.55, 84.65],
    bbox: [83.6, 25.6, 85.7, 27.5],
    stationsNote: '3 reference sites linked (live CWC pending)',
    historicalExposure: 'High',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
  {
    id: 'cfg-ghaghara',
    name: 'Ghaghara Basin',
    rivers: ['Ghaghara', 'Sharda', 'Rapti'],
    states: 'Uttarakhand, UP, Bihar',
    monitoredDistricts: ['Bahraich', 'Ayodhya', 'Ballia', 'Siwan', 'Saran'],
    center: [26.6, 82.8],
    bbox: [80.7, 25.6, 84.8, 28.4],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'Elevated',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
  {
    id: 'cfg-yamuna',
    name: 'Yamuna Basin',
    rivers: ['Yamuna', 'Chambal', 'Betwa'],
    states: 'Himachal, Uttarakhand, Haryana, Delhi, UP',
    monitoredDistricts: ['Dehradun', 'Central Delhi', 'Agra', 'Etawah', 'Prayagraj'],
    center: [27.6, 78.0],
    bbox: [76.9, 25.3, 81.9, 30.8],
    stationsNote: '1 reference site linked (live CWC pending)',
    historicalExposure: 'Elevated',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
  {
    id: 'cfg-son',
    name: 'Son Basin',
    rivers: ['Son'],
    states: 'MP, UP, Jharkhand, Bihar',
    monitoredDistricts: ['Sonbhadra', 'Rohtas', 'Aurangabad', 'Arwal', 'Bhojpur', 'Patna'],
    center: [24.6, 83.8],
    bbox: [81.6, 23.4, 85.1, 25.7],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'Moderate',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
  {
    id: 'cfg-mahananda',
    name: 'Mahananda Basin',
    rivers: ['Mahananda', 'Mechi', 'Kankai'],
    states: 'Bihar, West Bengal',
    monitoredDistricts: ['Kishanganj', 'Araria', 'Purnia', 'Katihar', 'Malda'],
    center: [25.95, 87.85],
    bbox: [87.1, 24.9, 88.4, 26.8],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'High',
    geometryStatus: 'OSM Waterway Overlay Only',
  },
  {
    id: 'cfg-damodar',
    name: 'Damodar Basin',
    rivers: ['Damodar', 'Barakar'],
    states: 'Jharkhand, West Bengal',
    monitoredDistricts: ['Dhanbad', 'Paschim Bardhaman', 'Bankura', 'Hooghly', 'Howrah'],
    center: [23.45, 87.1],
    bbox: [84.9, 22.3, 88.3, 24.2],
    stationsNote: 'DVC / CWC integration pending',
    historicalExposure: 'Elevated',
    geometryStatus: 'OSM Waterway Overlay Only',
  },
  {
    id: 'cfg-godavari',
    name: 'Godavari Basin',
    rivers: ['Godavari', 'Indravati', 'Wainganga'],
    states: 'Maharashtra, Telangana, Andhra Pradesh',
    monitoredDistricts: ['Nashik', 'Nanded', 'Bhadradri Kothagudem', 'East Godavari'],
    center: [18.4, 79.8],
    bbox: [73.6, 16.5, 82.4, 21.1],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'Moderate',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
    platformBasinId: 'godavari',
  },
  {
    id: 'cfg-krishna',
    name: 'Krishna Basin',
    rivers: ['Krishna', 'Bhima', 'Tungabhadra'],
    states: 'Maharashtra, Karnataka, Telangana, Andhra Pradesh',
    monitoredDistricts: ['Satara', 'Sangli', 'Raichur', 'Krishna', 'Guntur'],
    center: [16.5, 77.6],
    bbox: [73.7, 15.1, 81.1, 18.6],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'Moderate',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
  {
    id: 'cfg-narmada',
    name: 'Narmada Basin',
    rivers: ['Narmada'],
    states: 'Madhya Pradesh, Maharashtra, Gujarat',
    monitoredDistricts: ['Jabalpur', 'Narmadapuram', 'Khargone', 'Bharuch'],
    center: [22.4, 76.2],
    bbox: [72.6, 21.4, 81.7, 23.3],
    stationsNote: 'CWC gauge integration pending',
    historicalExposure: 'Moderate',
    geometryStatus: 'Bundled (Natural Earth 1:10m)',
  },
];

export const AUTHORITATIVE_DATA_SOURCES: DataSourceEntry[] = [
  {
    name: 'OpenStreetMap (OSM) & Nominatim',
    role: 'Geographical features, roads, villages, settlements, search & reverse geocoding',
    status: 'Active (Live)',
    notes: 'Connected directly via OSM tile servers and India-scoped Nominatim geocoding API.',
  },
  {
    name: 'MapLibre GL JS',
    role: 'Interactive WebGL GIS rendering engine for boundaries, rivers, radar & overlays',
    status: 'Active (Live)',
    notes: 'Running locally in browser with progressive zoom loading (Levels 1–6).',
  },
  {
    name: 'Open-Meteo Weather & RainViewer',
    role: 'Live weather, observed past-24h rainfall, 6h/12h/24h/72h forecasts & radar tiles',
    status: 'Active (Live)',
    notes: 'Live no-key meteorological data fetched per selected district/coordinate in Asia/Kolkata IST.',
  },
  {
    name: 'Historical Flood Records & India GeoJSON',
    role: '36 States/UTs, 726 districts, 38 Bihar districts, historical flood exposure & Natural Earth 1:10m rivers',
    status: 'Bundled Open GeoJSON',
    notes: 'Community GeoJSON (udit-001/Data{Meet}) and Natural Earth 1:10m. Mahananda/Damodar shown via OSM waterway tiles.',
  },
  {
    name: 'Survey of India (SOI)',
    role: 'Authoritative statutory national boundaries & topographic mapping',
    status: 'Requires API / Portal Access',
    notes: 'Use licensed SOI shapefiles for statutory publishing; community GeoJSON used here for open preview.',
  },
  {
    name: 'ISRO Bhuvan & NRSC',
    role: 'Indian geospatial layers, satellite flood inundation extents & remote sensing',
    status: 'Requires API / Portal Access',
    notes: 'Pending Bhuvan WMS/API key integration; Esri World Imagery shown for current satellite context.',
  },
  {
    name: 'Central Water Commission (CWC)',
    role: 'Real-time river gauge water levels, warning & danger thresholds',
    status: 'Requires API / Portal Access',
    notes: 'Live water-level telemetry is pending. Monitoring stations show UNAVAILABLE rather than fabricated readings.',
  },
  {
    name: 'AI Prediction Engine (Random Forest + LSTM)',
    role: '1–72 hour flash-flood risk classification & time-series forecast (.pkl model store)',
    status: 'Reference Only',
    notes: 'Calibrated against IMD Day-1 (~85% acc, 0.31–0.34 false-alarm ratio) & NeerNetra-HydroRF-v2.1 holdout (86.8% acc, 0.939 ROC-AUC).',
  },
  {
    name: 'Tomorrow.io & Agromonitoring',
    role: 'Hyper-local weather, rainfall intensity, soil moisture & atmospheric telemetry ingestion',
    status: 'Requires API / Portal Access',
    notes: 'Active via Open-Meteo weather & soil moisture APIs; Tomorrow.io/Agro keys can be plugged into server/externalApis.mjs.',
  },
  {
    name: 'Open-Elevation & India-WRIS',
    role: 'Catchment terrain elevation profiles & Indian river basin hydrological records',
    status: 'Requires API / Portal Access',
    notes: 'Copernicus GLO-90 DEM elevation is live via Open-Meteo Elevation API; India-WRIS webhook ready at /api/v1/webhooks/cwc-stage.',
  },
  {
    name: 'USGS Earthquake API & NASA POWER',
    role: 'Seismic/cryo-seismic tremor monitoring & historical meteorological baselines',
    status: 'Requires API / Portal Access',
    notes: 'Live USGS Earthquake GeoJSON API integrated for Himalayan arc cryo-seismic vs. tectonic tremor screening.',
  },
  {
    name: 'SAsiaFFGS (IMD) · C-FLOOD (CWC) · SACHET (NDMA)',
    role: 'Existing government systems reviewed during NeerNetra research',
    status: 'Reference Only',
    notes: 'All stop at central agency level with zero offline citizen survival mesh. NeerNetra provides 19 REST API endpoints for interoperability.',
  },
];

// In-memory caches to keep map responsive and respect public API rate limits
const geocodeCache = new Map<string, NominatimResult[]>();
const reverseCache = new Map<string, NominatimResult | null>();
const weatherCache = new Map<string, { ts: number; data: LiveWeatherReading }>();

export function parseCoordinatesInput(input: string): { lat: number; lng: number } | null {
  const cleaned = input.trim();
  const match = cleaned.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  if (lat < 5 || lat > 38 || lng < 67 || lng > 98) return null;
  return { lat, lng };
}

export async function searchIndiaLocations(query: string, signal?: AbortSignal): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const coords = parseCoordinatesInput(trimmed);
  if (coords) {
    return [
      {
        place_id: -Math.round(coords.lat * 1000 + coords.lng * 1000),
        display_name: `Coordinates: ${coords.lat.toFixed(5)}° N, ${coords.lng.toFixed(5)}° E (India)`,
        name: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
        lat: String(coords.lat),
        lon: String(coords.lng),
        type: 'coordinates',
        addresstype: 'coordinates',
      },
    ];
  }

  const key = trimmed.toLowerCase();
  if (geocodeCache.has(key)) return geocodeCache.get(key)!;

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&addressdetails=1&limit=8&q=${encodeURIComponent(
    trimmed
  )}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Geocoding service returned HTTP ${res.status}`);
  const data = (await res.json()) as NominatimResult[];
  geocodeCache.set(key, data);
  return data;
}

export async function reverseGeocodeIndia(lat: number, lng: number): Promise<NominatimResult | null> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (reverseCache.has(key)) return reverseCache.get(key)!;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      reverseCache.set(key, null);
      return null;
    }
    const data = (await res.json()) as NominatimResult;
    if (data && (data as unknown as { error?: string }).error) {
      reverseCache.set(key, null);
      return null;
    }
    reverseCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

function wmoCodeToLabel(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Mist / Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 65) return 'Rain';
  if (code <= 67) return 'Freezing Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Observed Weather';
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<LiveWeatherReading> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
    return cached.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m` +
    `&hourly=precipitation&daily=precipitation_sum&past_days=1&forecast_days=3&timezone=Asia%2FKolkata`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API HTTP ${res.status}`);
  const json = await res.json();

  const cur = json.current || {};
  const hourlyPrecip: number[] = Array.isArray(json.hourly?.precipitation) ? json.hourly.precipitation : [];
  const hourlyTimes: string[] = Array.isArray(json.hourly?.time) ? json.hourly.time : [];
  const currentHourKey = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
  const nowIdx = Math.max(0, hourlyTimes.findIndex((t) => t.startsWith(currentHourKey)));

  const sumSlice = (start: number, count: number): number | null => {
    if (hourlyPrecip.length === 0) return null;
    const s = Math.max(0, start);
    const slice = hourlyPrecip.slice(s, s + count);
    if (slice.length === 0) return null;
    return Math.round(slice.reduce((acc, v) => acc + (typeof v === 'number' ? v : 0), 0) * 10) / 10;
  };

  const past24 = nowIdx > 0 ? sumSlice(Math.max(0, nowIdx - 24), Math.min(24, nowIdx)) : null;
  const next6 = sumSlice(nowIdx, 6);
  const next12 = sumSlice(nowIdx, 12);
  const next24 = sumSlice(nowIdx, 24);
  const sums: number[] = json.daily?.precipitation_sum || [];
  const futureDaily = sums.slice(1, 4);

  const data: LiveWeatherReading = {
    temperatureC: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : 0,
    humidityPct: typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : 0,
    windKmh: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 0,
    precipitationMmNow: typeof cur.precipitation === 'number' ? cur.precipitation : 0,
    rainMmNow: typeof cur.rain === 'number' ? cur.rain : 0,
    rainfallLast24hMm: past24,
    forecastNext6hMm: next6,
    forecastNext12hMm: next12,
    precipitationNext24hMm: next24 ?? (typeof futureDaily[0] === 'number' ? futureDaily[0] : null),
    precipitation3dMm:
      futureDaily.length > 0
        ? Math.round(futureDaily.reduce((a, b) => a + (b || 0), 0) * 10) / 10
        : sumSlice(nowIdx, 72),
    weatherCode: typeof cur.weather_code === 'number' ? cur.weather_code : 0,
    weatherLabel: wmoCodeToLabel(typeof cur.weather_code === 'number' ? cur.weather_code : 0),
    observedAt: cur.time || new Date().toISOString(),
    source: 'Open-Meteo API',
  };

  weatherCache.set(key, { ts: Date.now(), data });
  return data;
}

export async function fetchRainViewerTileUrl(): Promise<{ tileUrl: string; timeLabel: string } | null> {
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    if (!res.ok) return null;
    const data = await res.json();
    const past = data?.radar?.past;
    if (!Array.isArray(past) || past.length === 0) return null;
    const latest = past[past.length - 1];
    if (!latest?.path) return null;
    const dt = new Date(latest.time * 1000);
    return {
      tileUrl: `https://tilecache.rainviewer.com${latest.path}/256/{z}/{x}/{y}/2/1_1.png`,
      timeLabel: dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST',
    };
  } catch {
    return null;
  }
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RiverGeoFeature {
  type: 'Feature';
  properties: {
    name: string;
    basin: string;
    scalerank?: number;
    source?: string;
  };
  geometry: {
    type: 'LineString' | 'MultiLineString';
    coordinates: number[][] | number[][][];
  };
}

export function findNearestRiver(
  lat: number,
  lng: number,
  rivers: RiverGeoFeature[]
): { name: string; basin: string; distanceKm: number } | null {
  let best: { name: string; basin: string; distanceKm: number } | null = null;

  for (const r of rivers) {
    const lines =
      r.geometry.type === 'LineString'
        ? [r.geometry.coordinates as number[][]]
        : (r.geometry.coordinates as number[][][]);

    for (const line of lines) {
      // Sample vertices for fast accurate distance
      const step = line.length > 150 ? 2 : 1;
      for (let i = 0; i < line.length; i += step) {
        const pt = line[i];
        const d = haversineKm(lat, lng, pt[1], pt[0]);
        if (!best || d < best.distanceKm) {
          best = {
            name: r.properties.name,
            basin: r.properties.basin,
            distanceKm: Math.round(d * 10) / 10,
          };
        }
      }
    }
  }
  return best;
}

export function findNearestStation(
  lat: number,
  lng: number
): { station: MonitoringStation; distanceKm: number } {
  let best = VERIFIED_MONITORING_STATIONS[0];
  let bestDist = haversineKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < VERIFIED_MONITORING_STATIONS.length; i++) {
    const st = VERIFIED_MONITORING_STATIONS[i];
    const d = haversineKm(lat, lng, st.lat, st.lng);
    if (d < bestDist) {
      bestDist = d;
      best = st;
    }
  }
  return { station: best, distanceKm: Math.round(bestDist * 10) / 10 };
}

export function extractAddressFields(result: NominatimResult | null, fallbackName?: string) {
  const addr = result?.address;
  return {
    name:
      fallbackName ||
      addr?.village ||
      addr?.hamlet ||
      addr?.suburb ||
      addr?.neighbourhood ||
      addr?.town ||
      addr?.city ||
      result?.name ||
      result?.display_name?.split(',')[0] ||
      'Selected Location',
    state: addr?.state || 'Unavailable',
    district: addr?.state_district || addr?.city || 'Unavailable',
    block: addr?.county || addr?.suburb || 'Unavailable',
    village: addr?.village || addr?.hamlet || addr?.neighbourhood || 'Unavailable',
    postcode: addr?.postcode,
  };
}
