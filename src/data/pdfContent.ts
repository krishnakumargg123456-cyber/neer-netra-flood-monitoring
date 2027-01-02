export interface ProblemSolutionItem {
  id: string;
  num: string;
  answerTitle: string;
  problemTitle: string;
  problemDesc: string;
  solutionText: string;
  metricBadge: string;
  accentHex: string;
}

export interface CoreFeatureItem {
  id: string;
  tier: 'apex' | 'upper' | 'mid' | 'base';
  title: string;
  desc: string;
  targetModule:
    | 'mesh'
    | 'prediction'
    | 'alerts'
    | 'routing'
    | 'sos'
    | 'sensors'
    | 'monitoring'
    | 'map'
    | 'ndrf';
  protocol: string;
  latency: string;
  batteryImpact: string;
  highlight: string;
}

export interface TechStackGroup {
  category: string;
  accentHex: string;
  items: string[];
  role: string;
}

export interface ArchitectureLayer {
  num: string;
  title: string;
  subtitle: string;
  protocol: string;
  items: { label: string; detail: string }[];
}

export interface PillarCard {
  title: string;
  desc: string;
  metric: string;
}

export interface ImpactMetricRow {
  metric: string;
  statusQuo: number;
  withNeerNetra: number;
  statusQuoLabel: string;
  neerNetraLabel: string;
  lowerIsBetter?: boolean;
}

export interface ResearchReferenceItem {
  id: string;
  title: string;
  subtitle: string;
  statBadge: string;
  detail: string;
  keyTakeaway: string;
  accentHex: string;
}

export interface TeamTrack {
  code: string;
  title: string;
  focus: string;
  highlights: string[];
}

export interface RestApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  group: 'Forecast & Risk' | 'SOS & Telemetry' | 'BLE Mesh Sync' | 'Shelters & Routing' | 'Authority Webhooks';
  summary: string;
  consumer: string;
  latencyMs: number;
  sampleResponse: Record<string, unknown>;
}

export interface GovtSystemComparisonRow {
  capability: string;
  sasiaffgs: string;
  cflood: string;
  sachet: string;
  neernetra: string;
}

export interface OfflineChainNode {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  protocol: string;
  accentHex: string;
  latencyMs: number;
}

export interface DataInputStream {
  id: string;
  title: string;
  provider: string;
  signal: string;
  refreshRate: string;
  accentHex: string;
  spikeLabel: string;
  spikeRiskDelta: number;
  spikeSummary: string;
}

export const HACKATHON_META = {
  eventTitle: 'Team CipherNova',
  eventShort: 'Team CipherNova',
  eventSubtitle: 'Flash Flood Prediction & Offline Survival Grid',
  prizePool: '',
  venue: '',
  eventDates: '',
  projectName: 'NeerNetra',
  tagline: 'Predict. Protect. Prepare.',
  problemStatement: 'Flash Flood Prediction System',
  hackathonTheme: 'AI with IoT',
  psCategory: 'Software',
  teamName: 'CipherNova',
  githubUrl: 'https://github.com/krishnakumargg123456-cyber/neer-netra-flood-monitoring',
  githubLabel: 'github.com/krishnakumargg123456-cyber/neer-netra-flood-monitoring',
  livePrototypeUrl: 'https://neer-netra-flood-monitoring.vercel.app',
  livePrototypeLabel: 'neer-netra-flood-monitoring.vercel.app',
  teamTracks: [
    {
      code: '01',
      title: 'System Architecture & AI Core',
      focus: 'End-to-end backend, ensemble modeling & command hub',
      highlights: ['Express & React 19', 'RF + LogReg Pipeline', 'NDRF Command Hub'],
    },
    {
      code: '02',
      title: 'Hydro-AI & Calibration',
      focus: 'Multi-source ingestion & forecast validation',
      highlights: ['IMD Calibration', 'Multi-Source APIs', 'Risk Modeling'],
    },
    {
      code: '03',
      title: 'Offline BLE Mesh & Sensors',
      focus: 'Zero-network relay & smartphone distress sensing',
      highlights: ['TTL=7 Relay Grid', 'Barometer / Shock', 'Android Background'],
    },
    {
      code: '04',
      title: 'GIS Radar & Emergency UX',
      focus: 'Offline vector maps & high-contrast alert flows',
      highlights: ['Offline Map Tiles', 'SOS Triage UX', 'Impact Strategy'],
    },
  ] as TeamTrack[],
} as const;

export const HEADLINE_STATS = [
  {
    value: '1,600+',
    numericTarget: 1600,
    suffix: '+',
    label: 'flood deaths every year in India',
    source: 'NDMA / CWC average',
  },
  {
    value: '15% → 95%',
    numericTarget: 95,
    prefix: '15% → ',
    suffix: '%',
    label: 'warning lead time — today vs. target',
    source: 'Estimated improvement',
  },
  {
    value: '0% → 92%',
    numericTarget: 92,
    prefix: '0% → ',
    suffix: '%',
    label: 'network survival — today vs. target',
    source: '7-hop BLE mesh target',
  },
  {
    value: '12 Basins',
    numericTarget: 12,
    suffix: ' Basins',
    label: 'designed reach (~4.92 lakh citizens)',
    source: '1–72 h AI forecasts',
  },
] as const;

export const SHOWCASE_KPIS = [
  { value: '19', label: 'REST API Endpoints', sub: 'NDMA / SDMA / CWC ready' },
  { value: '1,200+', label: 'Offline Vector Tiles', sub: 'Zero-network GIS routing' },
  { value: '7 Hops', label: 'BLE Mesh Relay TTL', sub: 'AES encrypted multi-hop' },
  { value: '5 sec', label: 'GPS Breadcrumb Sync', sub: 'Live victim tracking' },
  { value: '<5%', label: 'Battery Overhead', sub: '24/7 Doze bypass ready' },
  { value: '86.8%', label: 'RF + LogReg Holdout', sub: '0.939 ROC-AUC · 91.6% Recall' },
] as const;

export const PROBLEM_SOLUTIONS: ProblemSolutionItem[] = [
  {
    id: 'sudden-onset',
    num: '1',
    answerTitle: 'Predict early',
    problemTitle: 'Sudden Flood Onset',
    problemDesc: 'Flash floods develop rapidly, leaving communities with very limited response time.',
    solutionText: 'AI forecasts floods 1 to 72 hours ahead across 12 river basins.',
    metricBadge: '1–72 h Lead',
    accentHex: '#C85A26',
  },
  {
    id: 'delayed-warnings',
    num: '2',
    answerTitle: 'Warn locally',
    problemTitle: 'Delayed Warnings',
    problemDesc: 'Conventional warning systems may not provide sufficiently localized, timely alerts.',
    solutionText: 'Location-based risk score, evacuation timer and full-screen siren.',
    metricBadge: 'DND Bypass',
    accentHex: '#B91C1C',
  },
  {
    id: 'comms-breakdown',
    num: '3',
    answerTitle: 'Stay connected',
    problemTitle: 'Communication Breakdown',
    problemDesc: 'Mobile networks and internet connectivity can fail during disasters.',
    solutionText: 'Offline BLE mesh carries SOS up to 7 hops without any network.',
    metricBadge: 'TTL = 7 Hops',
    accentHex: '#0E5A6D',
  },
  {
    id: 'limited-intel',
    num: '4',
    answerTitle: 'Sense the ground',
    problemTitle: 'Limited Ground Intelligence',
    problemDesc: 'Remote locations often lack continuous real-time monitoring.',
    solutionText: 'Phone sensors + satellite/GIS data, no new hardware to install.',
    metricBadge: '₹0 Hardware',
    accentHex: '#026AA2',
  },
  {
    id: 'rescue-coord',
    num: '5',
    answerTitle: 'Rescue faster',
    problemTitle: 'Rescue Coordination Challenges',
    problemDesc: 'Identifying stranded people and coordinating emergency response becomes difficult.',
    solutionText: 'Live NDRF dashboard tracks victims with GPS updates every 5 sec.',
    metricBadge: '5-sec GPS',
    accentHex: '#16794F',
  },
];

export const SYSTEM_NARRATIVE = [
  {
    heading: 'Real-world issue',
    body: 'Flash floods and cloudbursts instantly destroy cellular infrastructure, leaving disaster victims stranded with zero connectivity, no navigation, and first responders flying blind.',
  },
  {
    heading: 'Why important',
    body: 'India loses 1,600+ lives annually to floods. High warning latency and zero last-mile connectivity leave Himalayan and coastal settlements defenseless.',
  },
  {
    heading: 'Solution',
    body: 'NeerNetra provides an ad-hoc, peer-to-peer BLE mesh survival grid paired with hydrodynamic AI alerts — a 100% software platform requiring zero cellular networks.',
  },
] as const;

export const RISK_VS_SOLUTION = [
  {
    risk: 'Data Breach & Privacy Loss',
    solution: 'Strong Encryption & Access Controls',
  },
  {
    risk: 'System Downtime & Service Disruption',
    solution: 'Redundant Systems & Disaster Recovery',
  },
] as const;

export const CORE_PYRAMID_FEATURES: CoreFeatureItem[] = [
  {
    id: 'ble-mesh',
    tier: 'apex',
    title: 'OFFLINE BLE MESH',
    desc: 'Devices communicate locally using Bluetooth mesh, keeping the network alive even without internet.',
    targetModule: 'mesh',
    protocol: 'BLE 5.x GATT · TTL=7 Store-and-Forward',
    latency: '120–450 ms / hop',
    batteryImpact: '<2.8% / day passive scan',
    highlight: 'Operates at 0% cellular signal across total blackout valleys.',
  },
  {
    id: 'ai-prediction',
    tier: 'upper',
    title: 'AI PREDICTION',
    desc: 'Analyzes data (weather, terrain, sensors) to predict high-risk zones and possible disaster impact.',
    targetModule: 'prediction',
    protocol: '25-Tree RF + L2 LogReg (HydroRF-v2.1)',
    latency: '1–72 h forecast horizon',
    batteryImpact: 'Serverless edge inference',
    highlight: 'Fuses Tomorrow.io, India-WRIS, USGS, NASA POWER & Agro data.',
  },
  {
    id: 'auto-sirens',
    tier: 'upper',
    title: 'AUTO SIRENS',
    desc: 'Automatically triggers sirens and alerts in high-risk areas for faster response.',
    targetModule: 'alerts',
    protocol: 'Android Full-Screen Intent · DND Override',
    latency: '<2 sec trigger from red score',
    batteryImpact: 'On-demand wake lock',
    highlight: 'Wakes sleeping residents during night cloudbursts & flash surges.',
  },
  {
    id: 'safe-routing',
    tier: 'mid',
    title: 'SAFE ROUTING',
    desc: 'Suggests safer routes and avoids high-risk zones using live data and maps.',
    targetModule: 'routing',
    protocol: 'Leaflet + 1,200+ Offline Vector Tiles',
    latency: 'Instant local elevation graph',
    batteryImpact: 'Zero data fetch required',
    highlight: 'Steers citizens away from breached roads to high-ground shelters.',
  },
  {
    id: 'sensor-sos',
    tier: 'mid',
    title: 'SENSOR SOS',
    desc: 'Detects distress signals from sensors and lets users send SOS instantly.',
    targetModule: 'sensors',
    protocol: 'Barometer (>3 hPa) + Shock (>3.5G)',
    latency: 'Auto-triage in <3 sec',
    batteryImpact: 'Low-power sensor batching',
    highlight: 'Triggers "Are you safe?" check across 3+ nearby phones on collapse.',
  },
  {
    id: 'lock-alerts',
    tier: 'mid',
    title: 'LOCK ALERTS',
    desc: 'Auto-locks the device and protects data during emergencies.',
    targetModule: 'sos',
    protocol: 'Encrypted Beacon + 15% Auto-Save',
    latency: 'Instant lock-screen overlay',
    batteryImpact: 'Ultra-low OLED siren mode',
    highlight: 'Preserves last GPS coordinates and medical triage ID automatically.',
  },
  {
    id: 'gis-radar',
    tier: 'base',
    title: 'GIS RADAR',
    desc: 'Uses satellite and map data to track weather, terrain and disaster zones.',
    targetModule: 'map',
    protocol: 'GeoJSON · 36 States · 726 Districts · 43 Rivers',
    latency: 'Real-time layer switching',
    batteryImpact: 'Cached vector boundaries',
    highlight: 'Unified national river-basin radar built on India-WRIS context.',
  },
  {
    id: 'bg-lock',
    tier: 'base',
    title: 'BACKGROUND LOCK',
    desc: 'Keeps the app running in the background for continuous monitoring and alerts.',
    targetModule: 'monitoring',
    protocol: 'Foreground Service · Doze Bypass',
    latency: '24/7 continuous watchdog',
    batteryImpact: '<5% total daily impact',
    highlight: 'Survives OEM battery killers for unbroken emergency readiness.',
  },
  {
    id: 'gps-tracking',
    tier: 'base',
    title: 'GPS TRACKING',
    desc: 'Tracks real-time location of users and helps in rescue and coordination.',
    targetModule: 'ndrf',
    protocol: '5-sec Breadcrumbs · MSL Altitude Sync',
    latency: 'Every 5 sec during SOS',
    batteryImpact: 'Adaptive 15% power saver',
    highlight: 'Streams live coordinates & priority score straight to NDRF desks.',
  },
];

export const MULTI_SOURCE_DATA_STREAMS: DataInputStream[] = [
  {
    id: 'weather',
    title: 'Weather & rainfall',
    provider: 'Tomorrow.io',
    signal: 'Precipitation mm/h, cloudburst cell',
    refreshRate: '15 min',
    accentHex: '#C85A26',
    spikeLabel: 'Cloudburst +140 mm/h',
    spikeRiskDelta: 28,
    spikeSummary: 'Extreme convective rainfall detected over Upper Ganga catchment.',
  },
  {
    id: 'terrain',
    title: 'Terrain & river',
    provider: 'Open-Elevation, India-WRIS',
    signal: 'MSL altitude, slope°, gauge stage',
    refreshRate: '30 min',
    accentHex: '#0E5A6D',
    spikeLabel: 'Gauge +1.4m above danger',
    spikeRiskDelta: 24,
    spikeSummary: 'Upstream discharge crossed warning threshold; levee stress rising.',
  },
  {
    id: 'phone',
    title: 'Phone sensors',
    provider: 'Barometer, accelerometer',
    signal: 'ΔPressure hPa, Shock G, Ambient lux',
    refreshRate: 'Continuous',
    accentHex: '#B91C1C',
    spikeLabel: 'Baro −4.2 hPa · 3.8G',
    spikeRiskDelta: 22,
    spikeSummary: 'Rapid barometric plunge and entrapment shock signature on 3+ devices.',
  },
  {
    id: 'seismic',
    title: 'Seismic & history',
    provider: 'USGS, NASA POWER',
    signal: 'Tremors, debris-flow & baseline rain',
    refreshRate: '10 min',
    accentHex: '#B45309',
    spikeLabel: 'Cryo-seismic tremor M4.6',
    spikeRiskDelta: 18,
    spikeSummary: 'Glacial debris-flow signature flagged; separated from tectonic noise.',
  },
  {
    id: 'agro',
    title: 'Agro data',
    provider: 'Agromonitoring',
    signal: 'Soil moisture %, saturation index',
    refreshRate: '60 min',
    accentHex: '#16794F',
    spikeLabel: 'Soil saturation 96%',
    spikeRiskDelta: 14,
    spikeSummary: 'Catchment runoff coefficient spiked; infiltration capacity exhausted.',
  },
];

export const AI_PIPELINE_STAGES = [
  {
    stage: '1. MULTI-SOURCE DATA',
    accentHex: '#C85A26',
    items: [
      { title: 'Weather & rainfall', detail: 'Tomorrow.io' },
      { title: 'Terrain & river', detail: 'Open-Elevation, India-WRIS' },
      { title: 'Phone sensors', detail: 'Barometer, accelerometer' },
      { title: 'Seismic & history', detail: 'USGS, NASA POWER' },
      { title: 'Agro data', detail: 'Agromonitoring' },
    ],
  },
  {
    stage: '2. NEERNETRA AI CORE',
    accentHex: '#0E5A6D',
    items: [
      { title: 'Random Forest + LogReg', detail: '25-tree calibrated model (86.8% Acc)' },
      { title: 'LSTM', detail: 'Time-series forecast 1–72 h ahead' },
      { title: 'Local Risk Score', detail: 'Location-based, fused output' },
      { title: 'Database', detail: 'SQLite WAL: GPS & SOS logs' },
      { title: '19 REST APIs', detail: 'NDMA / SDMA / CWC ready' },
    ],
  },
  {
    stage: '3. SMART OUTPUT',
    accentHex: '#026AA2',
    items: [
      { title: 'Risk score', detail: 'Hyper-local confidence %' },
      { title: 'Evacuation timer', detail: 'Time left to move safely' },
      { title: 'Siren alerts', detail: 'Full-screen DND-bypass warning' },
    ],
  },
  {
    stage: '4. RESCUE ACTION',
    accentHex: '#16794F',
    items: [
      { title: 'Safe routing', detail: '1,200+ offline vector maps' },
      { title: 'Auto-SOS', detail: 'With last GPS breadcrumb' },
      { title: 'NDRF dashboard', detail: 'Live victim tracking (5 sec)' },
    ],
  },
] as const;

export const OFFLINE_FAILSAFE_CHAIN: OfflineChainNode[] = [
  {
    id: 'victim',
    badge: 'SOS',
    title: 'Victim phone',
    subtitle: 'Distress beacon + GPS',
    protocol: 'AES-256 Encrypted',
    accentHex: '#C85A26',
    latencyMs: 0,
  },
  {
    id: 'relay-1',
    badge: 'BLE',
    title: 'Relay phone 1',
    subtitle: 'Store-and-forward peer',
    protocol: 'GATT Hop 1 · −61 dBm',
    accentHex: '#0E5A6D',
    latencyMs: 180,
  },
  {
    id: 'relay-n',
    badge: 'BLE',
    title: 'Up to 7 hops',
    subtitle: 'TTL countdown grid',
    protocol: 'TTL = 7 · Deduplicated',
    accentHex: '#026AA2',
    latencyMs: 920,
  },
  {
    id: 'gateway',
    badge: 'NET',
    title: 'Phone with internet',
    subtitle: 'Edge uplink bridge',
    protocol: 'TLS 1.3 · First signal',
    accentHex: '#1D4ED8',
    latencyMs: 1450,
  },
  {
    id: 'sync',
    badge: 'SYNC',
    title: 'Cloud sync',
    subtitle: 'SQLite WAL + Express',
    protocol: 'SSE Live Stream (/api/v1/stream/live)',
    accentHex: '#0D9488',
    latencyMs: 1820,
  },
  {
    id: 'ndrf',
    badge: 'NDRF',
    title: 'Rescue team',
    subtitle: 'Live triage dispatch',
    protocol: '5-sec GPS Breadcrumbs',
    accentHex: '#16794F',
    latencyMs: 2100,
  },
];

export const NO_NETWORK_CHAIN = [
  'Victim phone (SOS)',
  'Relay phone 1 (BLE)',
  'Up to 7 hops (TTL=7)',
  'Phone with internet (NET)',
  'Cloud sync (SYNC)',
  'NDRF rescue team',
] as const;

export const TECH_STACK_COLUMNS: TechStackGroup[] = [
  {
    category: 'Citizen App',
    accentHex: '#C85A26',
    role: 'Edge Sensing & Offline UI',
    items: ['React Native', 'Android', 'Native BLE'],
  },
  {
    category: 'Web Dashboard',
    accentHex: '#026AA2',
    role: 'Tactical GIS Radar',
    items: ['React 19 + Vite', 'MapLibre / Leaflet', 'Offline tiles'],
  },
  {
    category: 'Backend & Cloud',
    accentHex: '#16794F',
    role: 'Real-Time Sync & APIs',
    items: ['Express API', 'SQLite WAL', 'SSE Stream'],
  },
  {
    category: 'AI / ML',
    accentHex: '#0E5A6D',
    role: 'Hydrological Forecasting',
    items: ['Random Forest', 'LSTM', '.pkl model store'],
  },
  {
    category: 'Data APIs',
    accentHex: '#102A43',
    role: 'Live Telemetry Feeds',
    items: ['Tomorrow.io', 'USGS', 'NASA POWER'],
  },
];

export const TECHNICAL_APPROACH_PIPELINE = [
  { label: 'DETECT', desc: 'Phone sensors & satellite APIs ingest rain, river, pressure & tremor deltas.', color: '#B91C1C', layerNum: '01' },
  { label: 'PREDICT', desc: 'RF + LSTM ensemble computes 1–72 h basin risk & local confidence scores.', color: '#0E5A6D', layerNum: '05' },
  { label: 'ALERT', desc: 'Full-screen DND-bypass sirens & evacuation timers warn high-risk zones.', color: '#C85A26', layerNum: '03' },
  { label: 'CONFIRM', desc: '“Are you safe?” prompt checks 3+ nearby phones for collapse/entrapment.', color: '#B45309', layerNum: '03' },
  { label: 'SOS', desc: 'Auto-SOS fires at 15% battery with last GPS breadcrumb & triage code.', color: '#026AA2', layerNum: '02' },
  { label: 'SYNC', desc: 'Encrypted BLE mesh relays packets up to 7 hops until internet uplink returns.', color: '#0D9488', layerNum: '04' },
  { label: 'RESPOND', desc: 'NDRF command dashboard dispatches boats/108 ALS with 5-sec live tracking.', color: '#16794F', layerNum: '06' },
] as const;

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    num: '01',
    title: 'Victim & Field Layer',
    subtitle: 'People + Sensors',
    protocol: 'Android Hardware Sensors',
    items: [
      { label: 'Victim', detail: 'Citizen smartphone in flood or blackout zone' },
      { label: 'Phone Sensors', detail: 'Barometer, accelerometer, ambient light' },
      { label: 'NDRF Responder & Authorities', detail: 'Field rescue units & control centers' },
    ],
  },
  {
    num: '02',
    title: 'Detection & Communication',
    subtitle: 'Map + Chat + Sensor Engine',
    protocol: 'Offline Vector + BLE Intercom',
    items: [
      { label: 'Offline Maps & Safe Zones', detail: 'Leaflet · 1,200+ offline vector tiles' },
      { label: 'Mesh Chat · Walkie-Talkie', detail: 'BLE mesh · Group Emergency Intercom' },
      { label: 'Sensor Detection Engine', detail: 'Barometer · Accelerometer · Light' },
    ],
  },
  {
    num: '03',
    title: 'Rescue Pipeline',
    subtitle: 'AI-Powered Intelligence',
    protocol: 'Edge Decision Graph',
    items: [
      { label: 'Flood Risk Prediction', detail: '25-Tree RF + L2 LogReg (86.8% Acc)' },
      { label: 'Evacuation Timer & Alerts', detail: 'Storm · landslide · flash flood' },
      { label: 'Collapse & Entrapment Detection', detail: '"Are you safe?" · 3+ phones' },
      { label: 'Auto-SOS + Last GPS', detail: '15% battery auto-save' },
    ],
  },
  {
    num: '04',
    title: 'Encrypted Mesh Relay & Sync Layer',
    subtitle: 'Secure Offline-First Bridge',
    protocol: 'TTL=7 · AES-256 · Store-and-Forward',
    items: [
      { label: 'Multi-Hop BLE Relay', detail: 'TTL=7 hops with packet deduplication' },
      { label: 'Encrypted Cloud Sync', detail: 'Flushes queued SOS once uplink returns' },
    ],
  },
  {
    num: '05',
    title: 'Cloud / Backend Intelligence',
    subtitle: 'Data + AI + Infrastructure',
    protocol: 'Express · SQLite WAL · RF+LogReg',
    items: [
      { label: 'Database', detail: 'SQLite WAL: GPS, SOS, alerts & API cache' },
      { label: 'Express Server', detail: '19 REST API endpoints + SSE live stream' },
      { label: 'ML Model Store', detail: 'Trained 25-tree RF + LogReg (model-artifact.json)' },
    ],
  },
  {
    num: '06',
    title: 'NDRF / Authority Response',
    subtitle: 'Actionable Information for Faster Rescue',
    protocol: 'React 19 + Vite Tactical Command',
    items: [
      { label: 'NDRF Dashboard', detail: 'React 19 · MapLibre + trapped victim GPS' },
      { label: 'NDRF Responder', detail: 'Prioritized dispatch & 5-sec breadcrumbs' },
      { label: 'Authorities', detail: 'NDMA · SDMA · CWC command oversight' },
    ],
  },
];

export const FEASIBILITY_ITEMS: PillarCard[] = [
  {
    title: 'Zero Hardware CAPEX',
    desc: '100% software solution executing on existing citizen Android smartphones without requiring external IoT sensors or towers.',
    metric: '₹0 / node',
  },
  {
    title: 'Offline Autonomous Execution',
    desc: '1,200+ pre-bundled vector map tiles and native BLE background mesh run reliably with zero cellular connectivity.',
    metric: '1,200+ tiles',
  },
  {
    title: 'Ultra-Low Battery Overhead',
    desc: 'Passive BLE scanning and Android Doze bypass logic maintain 24/7 emergency readiness under 5% battery impact.',
    metric: '<5% drain',
  },
  {
    title: 'Turnkey Deployment',
    desc: 'Express + SQLite WAL backend with 19 REST APIs and SSE live push delivers reliable low-latency dispatch with browser cache fallback.',
    metric: 'Edge serverless',
  },
];

export const VIABILITY_ITEMS: PillarCard[] = [
  {
    title: 'Designed National Reach',
    desc: 'Designed to cover 12 critical river basins and about 4.92 lakh citizens using AI-based flood prediction.',
    metric: '4.92L citizens',
  },
  {
    title: 'Resilient Mesh Grid',
    desc: 'Peer-to-peer multi-hop BLE relay (TTL=7) ensures critical distress propagation across complete network blackouts.',
    metric: 'TTL = 7 hops',
  },
  {
    title: 'Critical Siren Penetration',
    desc: 'Bypasses Android DND mode with full-screen lock alerts and looping audio sirens during sudden flash floods.',
    metric: 'DND bypass',
  },
  {
    title: 'Realtime Command Oversight',
    desc: 'Tactical GIS Radar provides live NDRF triage queues, 5-second GPS breadcrumbs, and automated victim priority scores.',
    metric: '5-sec GPS',
  },
];

export const ADOPTION_ITEMS: PillarCard[] = [
  {
    title: 'Massive Government Cost Savings',
    desc: 'Can complement costly physical river gauge networks with crowdsourced phone sensors.',
    metric: '₹100s Cr saved',
  },
  {
    title: 'Unified Disaster Interoperability',
    desc: '19 REST API endpoints that can integrate with NDMA, SDMA and CWC command dashboards.',
    metric: '19 REST APIs',
  },
  {
    title: 'Zero Marginal Cost per User',
    desc: 'Instant software distribution via APK / Play Store enables immediate statewide onboarding at zero extra cost.',
    metric: 'APK + Play',
  },
  {
    title: 'Preservation of Lives & Assets',
    desc: 'Cuts emergency warning latency from hours to seconds, mitigating India’s 1,600+ annual flood fatalities.',
    metric: '1,600+ lives/yr',
  },
];

export const IMPACT_POINTS = [
  {
    num: '1',
    title: 'Early & Accurate Prediction',
    desc: 'AI + hydro-meteorological models provide 1h–72h flood forecasts across 12 critical river basins, reducing response time and saving lives.',
  },
  {
    num: '2',
    title: 'Zero Connectivity Gaps',
    desc: 'BLE mesh networking ensures communication and coordination across 7-hop relay even during total cellular blackouts.',
  },
  {
    num: '3',
    title: 'Mass Alert Penetration',
    desc: 'Full-screen alerts and sirens bypass DND/silent modes to wake residents during night cloudbursts and high-risk events.',
  },
  {
    num: '4',
    title: 'Faster Rescue & Triage',
    desc: 'Barometer drop (>3 hPa) and accelerometer shock (>3.5G) auto-detect trapped victims and share 5-sec GPS breadcrumbs for quick extraction.',
  },
] as const;

export const BENEFIT_POINTS = [
  {
    num: '1',
    title: 'Life Preservation',
    desc: 'Directly mitigates India’s 1,600+ annual flood deaths by routing citizens to high ground via 1,200+ offline tiles.',
  },
  {
    num: '2',
    title: 'Economic & Resource Efficiency',
    desc: 'Eliminates ₹100s of crores in hardware CAPEX by turning existing smartphones into autonomous sensor networks.',
  },
  {
    num: '3',
    title: 'Command Interoperability',
    desc: '19 REST APIs and live SQLite WAL + SSE event streams feed instant victim triage queues into NDRF and SDMA command centers.',
  },
  {
    num: '4',
    title: 'Infinite Statewide Scalability',
    desc: '100% software solution deploys instantly via app stores at zero marginal cost per new user.',
  },
] as const;

export const IMPACT_COMPARISON_DATA: ImpactMetricRow[] = [
  {
    metric: 'Warning Lead Time',
    statusQuo: 15,
    withNeerNetra: 95,
    statusQuoLabel: '15%',
    neerNetraLabel: '95%',
  },
  {
    metric: 'Blackout Network Survival',
    statusQuo: 0,
    withNeerNetra: 92,
    statusQuoLabel: '0%',
    neerNetraLabel: '92%',
  },
  {
    metric: 'Triage Discovery Speed',
    statusQuo: 20,
    withNeerNetra: 88,
    statusQuoLabel: '20%',
    neerNetraLabel: '88%',
  },
  {
    metric: 'Hardware Deployment Cost',
    statusQuo: 90,
    withNeerNetra: 5,
    statusQuoLabel: '90% (High Cost)',
    neerNetraLabel: '5% (Minimal Cost)',
    lowerIsBetter: true,
  },
];

export const FUTURE_SCOPE_ITEMS = [
  {
    index: '01',
    title: 'Satellite Intelligence',
    description: 'Real-time satellite monitoring for wider, remote-area coverage.',
    phase: 'Phase 1',
  },
  {
    index: '02',
    title: 'AI Evolution',
    description: 'More accurate, localized predictions using advanced AI models.',
    phase: 'Phase 1',
  },
  {
    index: '03',
    title: 'Offline Mesh Communication',
    description: 'Stay connected even without internet or cellular network.',
    phase: 'Phase 2',
  },
  {
    index: '04',
    title: 'Multilingual Smart Alerts',
    description: 'Warnings delivered in every local language.',
    phase: 'Phase 2',
  },
  {
    index: '05',
    title: 'Government Integration',
    description: 'Unified response with NDMA, SDMA, CWC and local authorities.',
    phase: 'Phase 3',
  },
  {
    index: '06',
    title: 'Nationwide Expansion',
    description: 'Deployment across all flood-prone regions of India.',
    phase: 'Phase 3',
  },
] as const;

export const CONCLUSION_CONTENT = {
  heading: 'Conclusion: From Prediction to Preparedness',
  statement:
    'NeerNetra transforms flood response from reactive rescue into proactive disaster preparedness through intelligent prediction, resilient communication and coordinated emergency response.',
  pillars: ['Safer Communities', 'Faster Response', 'Reduced Losses', 'A Resilient India'],
} as const;

export const RESEARCH_REFERENCES: ResearchReferenceItem[] = [
  {
    id: 'nepal-2024',
    title: 'Nepal Floods Benchmark (Sept 2024)',
    subtitle: 'Warning-to-Action Gap',
    statBadge: '240+ deaths · 17,000 rescued',
    detail:
      'DHM warnings issued, 240+ deaths, 17,000 rescued: benchmark for closing the critical “warning-to-action gap”.',
    keyTakeaway:
      'Warnings alone fail if last-mile delivery does not penetrate DND/sleep modes and blackout valleys with concrete evacuation timers and offline safe routes.',
    accentHex: '#B91C1C',
  },
  {
    id: 'langtang-2026',
    title: 'Langtang Lirung Collapse (Aug 2026)',
    subtitle: 'Cryo-Seismic Classification',
    statBadge: '190 km/h · 1,400+ deaths',
    detail:
      '190 km/h debris flow, 1,400+ deaths; shows the tectonic vs. cryo-seismic tremor misclassification problem.',
    keyTakeaway:
      'Integrating USGS seismic telemetry with river-stage slope & NASA POWER baselines helps flag cryo-seismic glacial surges instead of dismissing them as noise.',
    accentHex: '#B45309',
  },
  {
    id: 'govt-systems',
    title: 'Existing Govt Systems Reviewed',
    subtitle: 'Last-Mile Gap Analysis',
    statBadge: '3 National Portals Reviewed',
    detail:
      'SAsiaFFGS (IMD), C-FLOOD (CWC), SACHET (NDMA): all stop at central agency level with zero offline citizen survival mesh.',
    keyTakeaway:
      'NeerNetra does not replace central agencies — it connects their warnings to a citizen-grade offline survival layer through 19 standardized REST APIs.',
    accentHex: '#0E5A6D',
  },
  {
    id: 'telemetry-ingestion',
    title: 'Live Telemetry Ingestion',
    subtitle: 'Multi-Source Data APIs',
    statBadge: '6 External Feed Classes',
    detail:
      'Tomorrow.io, Agromonitoring, Open-Elevation, India-WRIS, USGS Earthquake API & NASA POWER historical baselines.',
    keyTakeaway:
      'Multi-modal sensor fusion eliminates single-provider blind spots during severe monsoon cloudbursts and coastal cyclones.',
    accentHex: '#026AA2',
  },
  {
    id: 'imd-calibration',
    title: 'IMD Calibration Basis',
    subtitle: 'Forecast Validation Reference',
    statBadge: '~85% Acc · 0.31–0.34 FAR',
    detail:
      'Calibrated against IMD Day-1 rainfall forecast accuracy (~85%) and 0.31–0.34 false-alarm ratio.',
    keyTakeaway:
      'Pairing IMD forecast skill with local barometer drops (>3 hPa) suppresses false alarms while sharpening true flash-flood lead time.',
    accentHex: '#16794F',
  },
];

export const GOVT_SYSTEMS_MATRIX: GovtSystemComparisonRow[] = [
  {
    capability: '1–72 h Hyper-Local AI Forecast (12 Basins)',
    sasiaffgs: 'Regional Guidance',
    cflood: '2-Day River Model',
    sachet: 'Alert Broadcast Only',
    neernetra: 'RF + LSTM Fused Score',
  },
  {
    capability: 'Offline Citizen BLE Mesh (0% Network)',
    sasiaffgs: 'None',
    cflood: 'None',
    sachet: 'None (Cellular/SMS)',
    neernetra: 'TTL = 7 Hops Native BLE',
  },
  {
    capability: 'DND-Bypass Full-Screen Lock Siren',
    sasiaffgs: 'Agency Portal',
    cflood: 'Agency Portal',
    sachet: 'Push / SMS',
    neernetra: 'Auto Wake-Lock Siren',
  },
  {
    capability: 'Auto-Detect Trapped Victims (Sensors)',
    sasiaffgs: 'None',
    cflood: 'None',
    sachet: 'None',
    neernetra: '>3 hPa & >3.5G Shock',
  },
  {
    capability: 'Live 5-sec GPS Victim Breadcrumbs',
    sasiaffgs: 'None',
    cflood: 'None',
    sachet: 'None',
    neernetra: 'SQLite → NDRF Queue',
  },
  {
    capability: 'Extra Physical Hardware CAPEX',
    sasiaffgs: 'High (Radar/AWS)',
    cflood: 'High (Gauge Net)',
    sachet: 'Medium (Servers)',
    neernetra: '₹0 (Citizen Phones)',
  },
];

export const API_ENDPOINTS_SPEC: RestApiEndpointSpec[] = [
  {
    id: 'api-1',
    method: 'GET',
    path: '/api/v1/basins',
    group: 'Forecast & Risk',
    summary: 'List all 12 monitored river basins with current danger thresholds.',
    consumer: 'NDMA · CWC',
    latencyMs: 38,
    sampleResponse: { count: 12, target_citizens: 492000, status: 'nominal_sync', schema: 'India-WRIS-compat-v1' },
  },
  {
    id: 'api-2',
    method: 'GET',
    path: '/api/v1/basins/{id}/forecast',
    group: 'Forecast & Risk',
    summary: '1–72 h Random Forest + LSTM ensemble risk projection.',
    consumer: 'SDMA · Web Radar',
    latencyMs: 112,
    sampleResponse: { basin: 'ganga-haridwar', horizon_h: 24, rf_prob: 0.889, lstm_peak_m: 295.4, confidence: 0.91 },
  },
  {
    id: 'api-3',
    method: 'POST',
    path: '/api/v1/predict/score',
    group: 'Forecast & Risk',
    summary: 'Compute hyper-local risk score from fused weather, terrain & phone sensors.',
    consumer: 'Citizen APK',
    latencyMs: 84,
    sampleResponse: { local_risk_pct: 88.9, tier: 'CRITICAL_RED', evac_window_min: 38, trigger_siren: true },
  },
  {
    id: 'api-4',
    method: 'GET',
    path: '/api/v1/telemetry/ingest-health',
    group: 'Forecast & Risk',
    summary: 'Health of Tomorrow.io, Open-Elevation, India-WRIS, USGS & Agromonitoring.',
    consumer: 'Ops Console',
    latencyMs: 42,
    sampleResponse: { tomorrow_io: 'ok', india_wris: 'ok', usgs_seismic: 'ok', nasa_power: 'baseline_cached', agro: 'ok' },
  },
  {
    id: 'api-5',
    method: 'GET',
    path: '/api/v1/calibration/imd-metrics',
    group: 'Forecast & Risk',
    summary: 'Return IMD Day-1 calibration accuracy (~85%) & FAR bounds (0.31–0.34).',
    consumer: 'IMD Audit',
    latencyMs: 29,
    sampleResponse: { day1_accuracy_pct: 85.2, far_range: [0.31, 0.34], ensemble_holdout_acc_pct: 86.81, roc_auc: 0.939 },
  },
  {
    id: 'api-6',
    method: 'POST',
    path: '/api/v1/sos/beacon',
    group: 'SOS & Telemetry',
    summary: 'Create prioritized citizen SOS beacon with medical triage category.',
    consumer: 'Citizen APK',
    latencyMs: 51,
    sampleResponse: { sos_id: 'SOS-9048', priority: 'CRITICAL', channel: 'BLE_MESH_RELAY', triage: 'Trapped' },
  },
  {
    id: 'api-7',
    method: 'POST',
    path: '/api/v1/sos/{id}/gps-breadcrumb',
    group: 'SOS & Telemetry',
    summary: 'Append 5-second GPS coordinate & MSL altitude breadcrumb.',
    consumer: 'Citizen APK',
    latencyMs: 24,
    sampleResponse: { sos_id: 'SOS-9048', interval_s: 5, msl_alt_m: 314.2, battery_pct: 14, auto_save: true },
  },
  {
    id: 'api-8',
    method: 'GET',
    path: '/api/v1/sos/triage-queue',
    group: 'SOS & Telemetry',
    summary: 'Return sorted rescue queue ranked by sensor severity & vulnerability.',
    consumer: 'NDRF Dashboard',
    latencyMs: 47,
    sampleResponse: { active_sos: 7, critical: 3, high: 2, avg_discovery_gain_pct: 68 },
  },
  {
    id: 'api-9',
    method: 'PATCH',
    path: '/api/v1/sos/{id}/dispatch',
    group: 'SOS & Telemetry',
    summary: 'Advance incident lifecycle (Verified → Dispatched → En Route → Rescued).',
    consumer: 'NDRF Responder',
    latencyMs: 44,
    sampleResponse: { sos_id: 'SOS-9048', stage: 'Rescue Team Dispatched', unit: 'TM-NDRF-09', als_108: true },
  },
  {
    id: 'api-10',
    method: 'POST',
    path: '/api/v1/sensors/entrapment-event',
    group: 'SOS & Telemetry',
    summary: 'Report barometer drop (>3 hPa) & accelerometer shock (>3.5G) cluster.',
    consumer: 'Edge Sensor Engine',
    latencyMs: 36,
    sampleResponse: { cluster_phones: 3, delta_hpa: -4.2, peak_g: 3.8, prompt_sent: 'Are you safe?' },
  },
  {
    id: 'api-11',
    method: 'POST',
    path: '/api/v1/mesh/relay-sync',
    group: 'BLE Mesh Sync',
    summary: 'Flush encrypted store-and-forward BLE mesh packet batch at uplink phone.',
    consumer: 'Gateway Phone',
    latencyMs: 63,
    sampleResponse: { packets_flushed: 4, max_ttl_used: 7, cipher: 'AES-256-GCM', deduplicated: 2 },
  },
  {
    id: 'api-12',
    method: 'GET',
    path: '/api/v1/mesh/topology',
    group: 'BLE Mesh Sync',
    summary: 'Inspect active peer relays, RSSI strength & gateway hop depth.',
    consumer: 'Command Center',
    latencyMs: 41,
    sampleResponse: { active_nodes: 28, avg_rssi_dbm: -64, blackout_survival_target_pct: 92 },
  },
  {
    id: 'api-13',
    method: 'POST',
    path: '/api/v1/mesh/ack',
    group: 'BLE Mesh Sync',
    summary: 'Queue compact receipt back down BLE hops confirming NDRF dispatch.',
    consumer: 'NDRF Server',
    latencyMs: 33,
    sampleResponse: { ack_id: 'ACK-772', hop_budget: 7, eta_min: 14 },
  },
  {
    id: 'api-14',
    method: 'GET',
    path: '/api/v1/shelters/elevated',
    group: 'Shelters & Routing',
    summary: 'Fetch high-ground verified shelters ranked by MSL clearance & capacity.',
    consumer: 'Offline Maps',
    latencyMs: 39,
    sampleResponse: { shelters_found: 6, top_clearance_m: 42, offline_bundle_tiles: 1240 },
  },
  {
    id: 'api-15',
    method: 'GET',
    path: '/api/v1/routing/safe-path',
    group: 'Shelters & Routing',
    summary: 'Compute hazard-avoiding evacuation route avoiding breached corridors.',
    consumer: 'Citizen APK',
    latencyMs: 78,
    sampleResponse: { route_status: 'CLEAR', distance_km: 2.8, est_walk_min: 31, avoids_zones: 2 },
  },
  {
    id: 'api-16',
    method: 'GET',
    path: '/api/v1/maps/tile-manifest',
    group: 'Shelters & Routing',
    summary: 'Return checksum manifest for 1,200+ pre-bundled offline vector map tiles.',
    consumer: 'Citizen APK',
    latencyMs: 22,
    sampleResponse: { tile_count: 1240, pack_mb: 18.4, format: 'MVT/PBF', offline_ready: true },
  },
  {
    id: 'api-17',
    method: 'POST',
    path: '/api/v1/webhooks/ndma-sachet',
    group: 'Authority Webhooks',
    summary: 'Bi-directional CAP alert bridge compatible with NDMA SACHET feeds.',
    consumer: 'NDMA SACHET',
    latencyMs: 58,
    sampleResponse: { protocol: 'CAP-v1.2', forwarded: true, multilingual: ['en', 'hi'] },
  },
  {
    id: 'api-18',
    method: 'POST',
    path: '/api/v1/webhooks/cwc-stage',
    group: 'Authority Webhooks',
    summary: 'Receive official CWC river gauge crest alerts and recalibrate LSTM state.',
    consumer: 'CWC / C-FLOOD',
    latencyMs: 66,
    sampleResponse: { station: 'Haridwar-Bhimgoda', gauge_m: 294.6, model_reseeded: true },
  },
  {
    id: 'api-19',
    method: 'GET',
    path: '/api/v1/audit/export',
    group: 'Authority Webhooks',
    summary: 'Export signed incident & alert audit log for SDMA post-event review.',
    consumer: 'SDMA / Admin',
    latencyMs: 95,
    sampleResponse: { format: 'CSV/JSON', events_24h: 142, rbac_verified: true },
  },
];

export const CITIZEN_APP_METRICS = {
  location: 'Mathura, Uttar Pradesh',
  deviceLabel: 'Vivo V2437 · Bhartia, UP',
  safeRiskPct: 4.8,
  criticalRiskPct: 88.9,
  rfAccuracyPct: 86.8,
  precipitationMm: '0.0 mm',
  liveSensorsLabel: '40 Live',
  offlineTileCount: '1,200+',
  gpsCoords: '27.4924°N, 77.6737°E',
  mslAltitude: '174m MSL',
} as const;
