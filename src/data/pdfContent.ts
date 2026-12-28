export interface ProblemSolutionItem {
  id: string;
  problemTitle: string;
  problemDesc: string;
  solutionText: string;
}

export interface CoreFeatureItem {
  id: string;
  tier: 'apex' | 'upper' | 'mid' | 'base';
  title: string;
  desc: string;
}

export interface TechStackGroup {
  category: string;
  accentHex: string;
  items: string[];
}

export interface ArchitectureLayer {
  num: string;
  title: string;
  subtitle: string;
  items: { label: string; detail: string }[];
}

export interface PillarCard {
  title: string;
  desc: string;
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
  title: string;
  subtitle: string;
  detail: string;
  accentHex: string;
}

export const HACKATHON_META = {
  eventTitle: '2nd Global AI Summit 2027 — SYNAPVERSE',
  eventSubtitle: '30-Hour AI Hackathon · AI with Cyber · Cloud · IoT',
  venue: 'GLA University, Greater Noida',
  eventDates: '31 Jan – 1 Feb 2027',
  projectName: 'NeerNetra',
  tagline: 'Predict. Protect. Prepare.',
  problemStatement: 'Flash Flood Prediction System',
  hackathonTheme: 'AI with IoT',
  psCategory: 'Software',
  teamName: 'CipherNova',
  livePrototypeUrl: 'https://neer-netra-flood-monitoring.vercel.app',
  livePrototypeLabel: 'neer-netra-flood-monitoring.vercel.app',
  teamMembers: [
    { name: 'Krishna Gupta', role: 'Team Leader' },
    { name: 'Minakshi Mishra', role: 'Team Member' },
  ],
} as const;

export const HEADLINE_STATS = [
  {
    value: '1,600+',
    label: 'lives lost to floods every year in India',
    source: 'NDMA / CWC average',
  },
  {
    value: '15% → 95%',
    label: 'est. warning lead time today vs. NeerNetra target',
    source: 'Estimated target',
  },
  {
    value: '0% → 92%',
    label: 'est. network survival today vs. NeerNetra target',
    source: 'Offline BLE mesh target',
  },
  {
    value: '12 Basins',
    label: 'designed national reach (~4.92 lakh citizens)',
    source: 'AI forecasts 1–72 h ahead',
  },
] as const;

export const PROBLEM_SOLUTIONS: ProblemSolutionItem[] = [
  {
    id: 'sudden-onset',
    problemTitle: 'Sudden Flood Onset',
    problemDesc: 'Floods build up in hours, leaving little time to react',
    solutionText: 'AI forecasts 1–72 h ahead for 12 river basins',
  },
  {
    id: 'delayed-warnings',
    problemTitle: 'Delayed Warnings',
    problemDesc: 'Alerts are rarely local or timely enough',
    solutionText: 'Hyper-local risk score + full-screen siren alerts',
  },
  {
    id: 'comms-breakdown',
    problemTitle: 'Communication Breakdown',
    problemDesc: 'Towers and internet fail when needed the most',
    solutionText: 'Offline Bluetooth mesh relays SOS up to 7 hops',
  },
  {
    id: 'limited-intel',
    problemTitle: 'Limited Ground Intelligence',
    problemDesc: 'Remote areas lack real-time monitoring',
    solutionText: 'Smartphone sensors + satellite/GIS data, no new hardware',
  },
  {
    id: 'rescue-coord',
    problemTitle: 'Rescue Coordination',
    problemDesc: 'Hard to locate stranded people and direct teams',
    solutionText: 'Live NDRF dashboard with 5-sec GPS breadcrumbs',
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
  },
  {
    id: 'ai-prediction',
    tier: 'upper',
    title: 'AI PREDICTION',
    desc: 'Analyzes data (weather, terrain, sensors) to predict high-risk zones and possible disaster impact.',
  },
  {
    id: 'auto-sirens',
    tier: 'upper',
    title: 'AUTO SIRENS',
    desc: 'Automatically triggers sirens and alerts in high-risk areas for faster response.',
  },
  {
    id: 'safe-routing',
    tier: 'mid',
    title: 'SAFE ROUTING',
    desc: 'Suggests safer routes and avoids high-risk zones using live data and maps.',
  },
  {
    id: 'sensor-sos',
    tier: 'mid',
    title: 'SENSOR SOS',
    desc: 'Detects distress signals from sensors and lets users send SOS instantly.',
  },
  {
    id: 'lock-alerts',
    tier: 'mid',
    title: 'LOCK ALERTS',
    desc: 'Auto-locks the device and protects data during emergencies.',
  },
  {
    id: 'gis-radar',
    tier: 'base',
    title: 'GIS RADAR',
    desc: 'Uses satellite and map data to track weather, terrain and disaster zones.',
  },
  {
    id: 'bg-lock',
    tier: 'base',
    title: 'BACKGROUND LOCK',
    desc: 'Keeps the app running in the background for continuous monitoring and alerts.',
  },
  {
    id: 'gps-tracking',
    tier: 'base',
    title: 'GPS TRACKING',
    desc: 'Tracks real-time location of users and helps in rescue and coordination.',
  },
];

export const AI_PIPELINE_STAGES = [
  {
    stage: 'DATA INPUT',
    accentHex: '#D95B26',
    items: [
      { title: 'Weather & rainfall', detail: 'Tomorrow.io' },
      { title: 'Terrain & river', detail: 'Open-Elevation, India-WRIS' },
      { title: 'Phone sensors', detail: 'Barometer, accelerometer' },
    ],
  },
  {
    stage: 'AI ENGINE',
    accentHex: '#6D3EB5',
    items: [
      { title: 'Random Forest', detail: 'Flood risk classification' },
      { title: 'LSTM', detail: 'Time-series forecast' },
      { title: 'Forecast window', detail: '1 to 72 hours ahead' },
    ],
  },
  {
    stage: 'SMART OUTPUT',
    accentHex: '#0277B6',
    items: [
      { title: 'Risk score', detail: 'Local, location based' },
      { title: 'Evacuation timer', detail: 'Time left to move' },
      { title: 'Siren alerts', detail: 'Full-screen warning' },
    ],
  },
  {
    stage: 'RESCUE ACTION',
    accentHex: '#188052',
    items: [
      { title: 'Safe routing', detail: 'Offline maps' },
      { title: 'Auto-SOS', detail: 'With last GPS location' },
      { title: 'NDRF dashboard', detail: 'Live victim tracking' },
    ],
  },
] as const;

export const NO_NETWORK_CHAIN = [
  'Victim phone',
  'BLE mesh relay (up to 7 hops)',
  'Phone with internet',
  'Cloud sync',
  'NDRF team',
] as const;

export const TECH_STACK_COLUMNS: TechStackGroup[] = [
  {
    category: 'Citizen App',
    accentHex: '#D95B26',
    items: ['React Native', 'Android', 'Native BLE'],
  },
  {
    category: 'Web Dashboard',
    accentHex: '#0277B6',
    items: ['Next.js 14', 'Leaflet', 'Offline tiles'],
  },
  {
    category: 'Backend & Cloud',
    accentHex: '#188052',
    items: ['FastAPI', 'Supabase', 'Vercel'],
  },
  {
    category: 'AI / ML',
    accentHex: '#6D3EB5',
    items: ['Random Forest', 'LSTM', '.pkl model store'],
  },
  {
    category: 'Data APIs',
    accentHex: '#102A43',
    items: ['USGS', 'NASA POWER', 'Agromonitoring'],
  },
];

export const TECHNICAL_APPROACH_PIPELINE = [
  'DETECT',
  'PREDICT',
  'ALERT',
  'CONFIRM',
  'SOS',
  'SYNC',
  'RESPOND',
] as const;

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    num: '01',
    title: 'Victim & Field Layer',
    subtitle: 'People + Sensors',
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
    items: [
      { label: 'Flood Risk Prediction', detail: 'Random Forest + LSTM' },
      { label: 'Evacuation Timer & Alerts', detail: 'Storm · landslide · flash flood' },
      { label: 'Collapse & Entrapment Detection', detail: '"Are you safe?" · 3+ phones' },
      { label: 'Auto-SOS + Last GPS', detail: '15% battery auto-save' },
    ],
  },
  {
    num: '04',
    title: 'Encrypted Mesh Relay & Sync Layer',
    subtitle: 'Secure Offline-First Bridge',
    items: [
      { label: 'Multi-Hop BLE Relay', detail: 'TTL=7 hops with store-and-forward' },
      { label: 'Encrypted Cloud Sync', detail: 'Relays queued packets once uplink returns' },
    ],
  },
  {
    num: '05',
    title: 'Cloud / Backend Intelligence',
    subtitle: 'Data + AI + Infrastructure',
    items: [
      { label: 'Database', detail: 'Last GPS · SOS logs (Supabase / Postgres)' },
      { label: 'FastAPI Server', detail: '19 REST API endpoints + WebSockets' },
      { label: 'ML Model Store', detail: 'Random Forest · LSTM (.pkl)' },
    ],
  },
  {
    num: '06',
    title: 'NDRF / Authority Response',
    subtitle: 'Actionable Information for Faster Rescue',
    items: [
      { label: 'NDRF Dashboard', detail: 'Next.js · trapped victim GPS' },
      { label: 'NDRF Responder', detail: 'Prioritized dispatch & 5-sec breadcrumbs' },
      { label: 'Authorities', detail: 'NDMA · SDMA · CWC command oversight' },
    ],
  },
];

export const FEASIBILITY_ITEMS: PillarCard[] = [
  {
    title: 'Zero Hardware CAPEX',
    desc: '100% software solution executing on existing citizen Android smartphones without requiring external IoT sensors or towers.',
  },
  {
    title: 'Offline Autonomous Execution',
    desc: '1,200+ pre-bundled vector map tiles and native BLE background mesh run reliably with zero cellular connectivity.',
  },
  {
    title: 'Ultra-Low Battery Overhead',
    desc: 'Passive BLE scanning and Android Doze bypass logic maintain 24/7 emergency readiness under 5% battery impact.',
  },
  {
    title: 'Turnkey Deployment',
    desc: 'Next.js 14 serverless API on Vercel Edge delivers instantaneous national-scale dispatch without server provisioning.',
  },
];

export const VIABILITY_ITEMS: PillarCard[] = [
  {
    title: 'Designed National Reach',
    desc: 'Designed to cover 12 critical river basins and about 4.92 lakh citizens using AI-based flood prediction.',
  },
  {
    title: 'Resilient Mesh Grid',
    desc: 'Peer-to-peer multi-hop BLE relay (TTL=7) ensures critical distress propagation across complete network blackouts.',
  },
  {
    title: 'Critical Siren Penetration',
    desc: 'Bypasses Android DND mode with full-screen lock alerts and looping audio sirens during sudden flash floods.',
  },
  {
    title: 'Realtime Command Oversight',
    desc: 'Tactical GIS Radar provides live NDRF triage queues, 5-second GPS breadcrumbs, and automated victim priority scores.',
  },
];

export const ADOPTION_ITEMS: PillarCard[] = [
  {
    title: 'Massive Government Cost Savings',
    desc: 'Can complement costly physical river gauge networks with crowdsourced phone sensors.',
  },
  {
    title: 'Unified Disaster Interoperability',
    desc: '19 REST API endpoints that can integrate with NDMA, SDMA and CWC command dashboards.',
  },
  {
    title: 'Zero Marginal Cost per User',
    desc: 'Instant software distribution via APK / Play Store enables immediate statewide onboarding at zero extra cost.',
  },
  {
    title: 'Preservation of Lives & Assets',
    desc: 'Cuts emergency warning latency from hours to seconds, mitigating India’s 1,600+ annual flood fatalities.',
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
    desc: '19 REST APIs and live Supabase WebSockets feed instant victim triage queues into NDRF and SDMA command centers.',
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
  },
  {
    index: '02',
    title: 'AI Evolution',
    description: 'More accurate, localized predictions using advanced AI models.',
  },
  {
    index: '03',
    title: 'Offline Mesh Communication',
    description: 'Stay connected even without internet or cellular network.',
  },
  {
    index: '04',
    title: 'Multilingual Smart Alerts',
    description: 'Warnings delivered in every local language.',
  },
  {
    index: '05',
    title: 'Government Integration',
    description: 'Unified response with NDMA, SDMA, CWC and local authorities.',
  },
  {
    index: '06',
    title: 'Nationwide Expansion',
    description: 'Deployment across all flood-prone regions of India.',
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
    title: 'Nepal Floods Benchmark (Sept 2024)',
    subtitle: 'Warning-to-Action Gap',
    detail:
      'DHM warnings issued, 240+ deaths, 17,000 rescued: benchmark for closing the critical “warning-to-action gap”.',
    accentHex: '#C53030',
  },
  {
    title: 'Langtang Lirung Collapse (Aug 2026)',
    subtitle: 'Cryo-Seismic Classification',
    detail:
      '190 km/h debris flow, 1,400+ deaths; shows the tectonic vs. cryo-seismic tremor misclassification problem.',
    accentHex: '#D97706',
  },
  {
    title: 'Existing Govt Systems Reviewed',
    subtitle: 'Last-Mile Gap Analysis',
    detail:
      'SAsiaFFGS (IMD), C-FLOOD (CWC), SACHET (NDMA): all stop at central agency level with zero offline citizen survival mesh.',
    accentHex: '#6D3EB5',
  },
  {
    title: 'Live Telemetry Ingestion',
    subtitle: 'Multi-Source Data APIs',
    detail:
      'Tomorrow.io, Agromonitoring, Open-Elevation, India-WRIS, USGS Earthquake API & NASA POWER historical baselines.',
    accentHex: '#0277B6',
  },
  {
    title: 'IMD Calibration Basis',
    subtitle: 'Forecast Validation Reference',
    detail:
      'Calibrated against IMD Day-1 rainfall forecast accuracy (~85%) and 0.31–0.34 false-alarm ratio.',
    accentHex: '#188052',
  },
];

export const CITIZEN_APP_METRICS = {
  location: 'Mathura, Uttar Pradesh',
  safeRiskPct: 4.8,
  criticalRiskPct: 88.9,
  rfAccuracyPct: 96.4,
  precipitationMm: '0.0 mm',
  liveSensorsLabel: '40 Live',
} as const;
