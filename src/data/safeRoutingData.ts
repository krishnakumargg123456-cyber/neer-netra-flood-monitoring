import {
  INITIAL_SHELTERS,
  INITIAL_ROADS,
  PHOTO_ASSETS,
} from './neernetraData';
import {
  haversineKm,
  findNearestRiver,
  type RiverGeoFeature,
} from './geoDataService';
import type { SafeShelter, RoadSegment } from '../types';

export type TransparencyStatus =
  | 'LIVE DATA'
  | 'VERIFIED'
  | 'COMMUNITY REPORTED'
  | 'HISTORICAL'
  | 'DEMO DATA'
  | 'UNVERIFIED'
  | 'UNAVAILABLE';

export type RoutingLayerId =
  | 'standard'
  | 'satellite'
  | 'terrain'
  | 'rivers'
  | 'floodRisk'
  | 'roadConditions'
  | 'shelters'
  | 'rainfall';

export interface RoutingLayerConfig {
  id: RoutingLayerId;
  label: string;
  description: string;
  kind: 'base' | 'overlay';
  provenance: TransparencyStatus;
  sourceNote: string;
}

export const ROUTING_LAYERS: RoutingLayerConfig[] = [
  {
    id: 'standard',
    label: 'Standard Map',
    description: 'OpenStreetMap streets, localities, towns & highways',
    kind: 'base',
    provenance: 'LIVE DATA',
    sourceNote: 'OpenStreetMap raster tiles (© OSM contributors)',
  },
  {
    id: 'satellite',
    label: 'Satellite View',
    description: 'High-resolution aerial imagery with place labels',
    kind: 'base',
    provenance: 'LIVE DATA',
    sourceNote: 'Esri World Imagery & Boundaries reference',
  },
  {
    id: 'terrain',
    label: 'Terrain & Elevation',
    description: 'Topographic contours & SRTM hill-shading',
    kind: 'base',
    provenance: 'HISTORICAL',
    sourceNote: 'OpenTopoMap / SRTM elevation dataset',
  },
  {
    id: 'rivers',
    label: 'River Network',
    description: 'Major Indian rivers & tributary corridors',
    kind: 'overlay',
    provenance: 'VERIFIED',
    sourceNote: 'Bundled Natural Earth 1:10m GeoJSON (/data/india-rivers.geojson)',
  },
  {
    id: 'floodRisk',
    label: 'Flood Risk Zones',
    description: 'Historical state & Bihar district exposure (not live flood extent)',
    kind: 'overlay',
    provenance: 'HISTORICAL',
    sourceNote: 'Historical exposure reference — never live inundation extent',
  },
  {
    id: 'roadConditions',
    label: 'Reported Road Conditions',
    description: 'Reported clear, caution, flood-affected & unverified segments',
    kind: 'overlay',
    provenance: 'DEMO DATA',
    sourceNote: 'Prototype field-survey segments — do not treat as live traffic',
  },
  {
    id: 'shelters',
    label: 'Emergency Shelters & Medical',
    description: 'Clustered shelter listings & reference medical facilities',
    kind: 'overlay',
    provenance: 'DEMO DATA',
    sourceNote: 'Mix of prototype shelter listings & reference hospital coordinates',
  },
  {
    id: 'rainfall',
    label: 'Rainfall Information',
    description: 'Live precipitation radar tile overlay across India',
    kind: 'overlay',
    provenance: 'LIVE DATA',
    sourceNote: 'RainViewer public weather radar feed',
  },
];

export type ShelterFacilityKey =
  | 'potableWater'
  | 'medicalAssistance'
  | 'backupPower'
  | 'dryFood'
  | 'sanitation'
  | 'accessibleEntry'
  | 'familyAccommodation';

export const FACILITY_LABELS: { key: ShelterFacilityKey; label: string }[] = [
  { key: 'potableWater', label: 'Potable Drinking Water' },
  { key: 'medicalAssistance', label: 'Medical Assistance' },
  { key: 'backupPower', label: 'Backup Power' },
  { key: 'dryFood', label: 'Dry Food Supplies' },
  { key: 'sanitation', label: 'Sanitation Facilities' },
  { key: 'accessibleEntry', label: 'Accessible Entry' },
  { key: 'familyAccommodation', label: 'Family Accommodation' },
];

export type FacilityAvailability = 'Available' | 'Not Available' | 'Not Reported';

export interface EnhancedShelter {
  id: string;
  name: string;
  kind: 'Emergency Shelter' | 'Medical Facility';
  address: string;
  state: string;
  district: string;
  basinId: string | null;
  lat: number;
  lng: number;
  elevationM: number | null; // null renders strictly as "Not Available"
  elevationSource: string | null;
  capacity: number | null;
  occupied: number | null;
  contact: string | null;
  verificationStatus: 'Verified' | 'Prototype Listing' | 'Reference Site' | 'Unverified';
  provenance: TransparencyStatus;
  authority: string;
  source: string;
  lastUpdated: string;
  isHighGround: boolean;
  hasMedical: boolean;
  photoUrl?: string;
  notes: string;
  facilities: Record<ShelterFacilityKey, FacilityAvailability>;
  officialInfoUrl?: string;
}

export type RoadStatus = 'Verified Clear' | 'Caution' | 'Flood-Affected' | 'Unverified';

export interface EnhancedRoadSegment {
  id: string;
  name: string;
  location: string;
  basinId: string;
  status: RoadStatus;
  coordinates: [number, number][]; // [lat, lng]
  source: string;
  lastVerified: string;
  verificationStatus: 'Verified Authority' | 'Community Reported' | 'Prototype Survey' | 'Unverified';
  provenance: TransparencyStatus;
  hazards: string[];
  note: string;
  linkedShelterId?: string;
}

function mapLegacyAmenities(amenities: string[]): Record<ShelterFacilityKey, FacilityAvailability> {
  const joined = amenities.join(' ').toLowerCase();
  const has = (terms: string[]) => terms.some((t) => joined.includes(t));
  return {
    potableWater: has(['water', 'potable']) ? 'Available' : 'Not Reported',
    medicalAssistance: has(['medical', 'first aid', 'ambulance']) ? 'Available' : 'Not Reported',
    backupPower: has(['power', 'solar', 'generator']) ? 'Available' : 'Not Reported',
    dryFood: has(['ration', 'food', 'kitchen']) ? 'Available' : 'Not Reported',
    sanitation: has(['sanitation', 'toilet']) ? 'Available' : 'Not Reported',
    accessibleEntry: has(['accessible', 'ramp']) ? 'Available' : 'Not Reported',
    familyAccommodation: has(['child', 'family', 'blanket', 'hall']) ? 'Available' : 'Not Reported',
  };
}

function splitDistrictState(full: string): { district: string; state: string } {
  const parts = full.split(',').map((p) => p.trim());
  if (parts.length >= 2) {
    return { district: parts[0], state: parts[parts.length - 1] };
  }
  return { district: full, state: 'India' };
}

/**
 * Builds the unified shelter & medical reference catalog.
 * Prototype listings from neernetraData.ts are strictly tagged DEMO DATA.
 * Real medical reference institutions do NOT fabricate capacity, occupancy, or phone numbers.
 */
export function buildInitialEnhancedShelters(): EnhancedShelter[] {
  const fromExisting: EnhancedShelter[] = INITIAL_SHELTERS.map((s: SafeShelter) => {
    const { district, state } = splitDistrictState(s.district);
    const facilities = mapLegacyAmenities(s.amenities);
    return {
      id: s.id,
      name: s.name,
      kind: 'Emergency Shelter',
      address: `${s.name}, ${s.district}`,
      state,
      district,
      basinId: s.basinId,
      lat: s.lat,
      lng: s.lng,
      elevationM: s.elevationM,
      elevationSource: 'Prototype reference value (verify via DEM tool)',
      capacity: s.capacity,
      occupied: s.occupied,
      contact: s.contact,
      verificationStatus: 'Prototype Listing',
      provenance: 'DEMO DATA',
      authority:
        s.verification === 'Verified Shelter'
          ? `District Disaster Management Authority (${district}) — Prototype Entry`
          : `NeerNetra Prototype Listing (${district})`,
      source: 'NeerNetra Prototype Catalog (DEMO)',
      lastUpdated: 'Demo snapshot · 20 Dec 2026',
      isHighGround: s.elevationM >= 55,
      hasMedical: facilities.medicalAssistance === 'Available',
      photoUrl: s.id === 'SH-01' ? PHOTO_ASSETS.communityTable : undefined,
      notes:
        'Demonstration shelter record preserved from NeerNetra prototype. Do not rely on demo capacity or contact figures during an active emergency — confirm with local DDMA (1077).',
      facilities,
    };
  });

  // Reference real-world public hospital / civic landmarks across key river basins.
  // Capacity, occupancy, and direct emergency phone numbers are intentionally null ("Not Available").
  const referenceSites: EnhancedShelter[] = [
    {
      id: 'REF-MED-01',
      name: 'Gauhati Medical College & Hospital (GMCH)',
      kind: 'Medical Facility',
      address: 'Bhangagarh, Guwahati, Kamrup Metropolitan, Assam 781032',
      state: 'Assam',
      district: 'Kamrup Metropolitan',
      basinId: 'brahmaputra',
      lat: 26.1544,
      lng: 91.7706,
      elevationM: null,
      elevationSource: null,
      capacity: null,
      occupied: null,
      contact: null,
      verificationStatus: 'Reference Site',
      provenance: 'UNVERIFIED',
      authority: 'Assam Health & Family Welfare (Reference Location)',
      source: 'OpenStreetMap Reference Coordinates',
      lastUpdated: 'Coordinate reference only · Live status unavailable',
      isHighGround: false,
      hasMedical: true,
      notes:
        'Major tertiary medical institution in Guwahati. Real-time flood-shelter designation, bed availability, and direct disaster desk number are not connected.',
      facilities: {
        potableWater: 'Not Reported',
        medicalAssistance: 'Available',
        backupPower: 'Not Reported',
        dryFood: 'Not Reported',
        sanitation: 'Not Reported',
        accessibleEntry: 'Not Reported',
        familyAccommodation: 'Not Reported',
      },
    },
    {
      id: 'REF-MED-02',
      name: 'Patna Medical College & Hospital (PMCH)',
      kind: 'Medical Facility',
      address: 'Ashok Rajpath, Patna, Bihar 800004',
      state: 'Bihar',
      district: 'Patna',
      basinId: 'kosi',
      lat: 25.6213,
      lng: 85.1588,
      elevationM: null,
      elevationSource: null,
      capacity: null,
      occupied: null,
      contact: null,
      verificationStatus: 'Reference Site',
      provenance: 'UNVERIFIED',
      authority: 'Bihar Health Department (Reference Location)',
      source: 'OpenStreetMap Reference Coordinates',
      lastUpdated: 'Coordinate reference only · Live status unavailable',
      isHighGround: false,
      hasMedical: true,
      notes:
        'Located near the southern Ganga embankment in Patna. Real-time access conditions, capacity, and evacuation shelter designation are not connected.',
      facilities: {
        potableWater: 'Not Reported',
        medicalAssistance: 'Available',
        backupPower: 'Not Reported',
        dryFood: 'Not Reported',
        sanitation: 'Not Reported',
        accessibleEntry: 'Not Reported',
        familyAccommodation: 'Not Reported',
      },
    },
    {
      id: 'REF-MED-03',
      name: 'AIIMS Rishikesh',
      kind: 'Medical Facility',
      address: 'Virbhadra Road, Shivaji Nagar, Rishikesh, Uttarakhand 249203',
      state: 'Uttarakhand',
      district: 'Dehradun',
      basinId: 'ganga-haridwar',
      lat: 30.0772,
      lng: 78.2862,
      elevationM: null,
      elevationSource: null,
      capacity: null,
      occupied: null,
      contact: null,
      verificationStatus: 'Reference Site',
      provenance: 'UNVERIFIED',
      authority: 'All India Institute of Medical Sciences (Reference Location)',
      source: 'OpenStreetMap Reference Coordinates',
      lastUpdated: 'Coordinate reference only · Live status unavailable',
      isHighGround: true,
      hasMedical: true,
      notes:
        'Tertiary medical reference center serving Upper Ganga valley. Confirm road accessibility and shelter status with local authorities before transit.',
      facilities: {
        potableWater: 'Not Reported',
        medicalAssistance: 'Available',
        backupPower: 'Not Reported',
        dryFood: 'Not Reported',
        sanitation: 'Not Reported',
        accessibleEntry: 'Not Reported',
        familyAccommodation: 'Not Reported',
      },
    },
    {
      id: 'REF-MED-04',
      name: 'SCB Medical College & Hospital',
      kind: 'Medical Facility',
      address: 'Manglabag, Cuttack, Odisha 753007',
      state: 'Odisha',
      district: 'Cuttack',
      basinId: 'mahanadi',
      lat: 20.4728,
      lng: 85.8878,
      elevationM: null,
      elevationSource: null,
      capacity: null,
      occupied: null,
      contact: null,
      verificationStatus: 'Reference Site',
      provenance: 'UNVERIFIED',
      authority: 'Odisha Health & Family Welfare (Reference Location)',
      source: 'OpenStreetMap Reference Coordinates',
      lastUpdated: 'Coordinate reference only · Live status unavailable',
      isHighGround: false,
      hasMedical: true,
      notes:
        'Reference medical facility in Mahanadi delta corridor. Live occupancy, shelter facilities, and emergency contact details are unavailable.',
      facilities: {
        potableWater: 'Not Reported',
        medicalAssistance: 'Available',
        backupPower: 'Not Reported',
        dryFood: 'Not Reported',
        sanitation: 'Not Reported',
        accessibleEntry: 'Not Reported',
        familyAccommodation: 'Not Reported',
      },
    },
    {
      id: 'REF-MED-05',
      name: 'Government General Hospital, Rajahmundry',
      kind: 'Medical Facility',
      address: 'Innespeta, Rajamahendravaram, East Godavari, Andhra Pradesh 533101',
      state: 'Andhra Pradesh',
      district: 'East Godavari',
      basinId: 'godavari',
      lat: 17.0052,
      lng: 81.7779,
      elevationM: null,
      elevationSource: null,
      capacity: null,
      occupied: null,
      contact: null,
      verificationStatus: 'Reference Site',
      provenance: 'UNVERIFIED',
      authority: 'Andhra Pradesh Health Department (Reference Location)',
      source: 'OpenStreetMap Reference Coordinates',
      lastUpdated: 'Coordinate reference only · Live status unavailable',
      isHighGround: false,
      hasMedical: true,
      notes:
        'Reference medical facility serving the lower Godavari basin. Live shelter availability and road conditions are not currently connected.',
      facilities: {
        potableWater: 'Not Reported',
        medicalAssistance: 'Available',
        backupPower: 'Not Reported',
        dryFood: 'Not Reported',
        sanitation: 'Not Reported',
        accessibleEntry: 'Not Reported',
        familyAccommodation: 'Not Reported',
      },
    },
  ];

  return [...fromExisting, ...referenceSites];
}

export function buildInitialEnhancedRoads(): EnhancedRoadSegment[] {
  const locationMap: Record<string, string> = {
    'RD-01': 'Guwahati, Kamrup Metropolitan, Assam',
    'RD-02': 'Guwahati Riverfront, Assam',
    'RD-03': 'Supaul, Bihar',
    'RD-04': 'Kosi Embankment Sector, Supaul, Bihar',
    'RD-05': 'Muni Ki Reti, Rishikesh, Uttarakhand',
  };
  const shelterMap: Record<string, string> = {
    'RD-01': 'SH-01',
    'RD-03': 'SH-02',
    'RD-05': 'SH-03',
  };
  const hazardsMap: Record<string, string[]> = {
    'RD-01': [],
    'RD-02': ['Standing floodwater (>0.6m)', 'Submerged ferry ramp'],
    'RD-03': ['Waterlogging on road shoulders', 'Reduced visibility in heavy rain'],
    'RD-04': ['No recent field verification', 'Unconfirmed embankment stability'],
    'RD-05': [],
  };

  return INITIAL_ROADS.map((r: RoadSegment) => {
    const status: RoadStatus =
      r.status === 'Clear'
        ? 'Verified Clear'
        : r.status === 'Caution'
        ? 'Caution'
        : r.status === 'Flood-Affected'
        ? 'Flood-Affected'
        : 'Unverified';
    return {
      id: r.id,
      name: r.name,
      location: locationMap[r.id] || r.basinId,
      basinId: r.basinId,
      status,
      coordinates: r.coordinates,
      source: 'NeerNetra Prototype Survey (DEMO)',
      lastVerified:
        r.status === 'Unverified'
          ? 'No confirmation > 4 hours'
          : 'Demo snapshot · 20 Dec 2026',
      verificationStatus:
        r.status === 'Unverified' ? 'Unverified' : 'Prototype Survey',
      provenance: r.status === 'Unverified' ? 'UNVERIFIED' : 'DEMO DATA',
      hazards: hazardsMap[r.id] || [],
      note: r.note,
      linkedShelterId: shelterMap[r.id],
    };
  });
}

export interface QuickBasinOption {
  id: string;
  label: string;
  stateLabel: string;
  center: [number, number]; // [lat, lng]
  zoom: number;
  bbox: [number, number, number, number]; // [west, south, east, north]
  hasPrototypeCoverage: boolean;
  coverageNote: string;
}

export const QUICK_BASINS: QuickBasinOption[] = [
  {
    id: 'brahmaputra',
    label: 'Brahmaputra Basin',
    stateLabel: 'Assam',
    center: [26.178, 91.755],
    zoom: 11.5,
    bbox: [89.7, 25.5, 95.8, 28.0],
    hasPrototypeCoverage: true,
    coverageNote: 'Prototype shelter, road & medical reference listings available for Guwahati.',
  },
  {
    id: 'kosi',
    label: 'Kosi Basin',
    stateLabel: 'Bihar',
    center: [26.128, 86.612],
    zoom: 11.2,
    bbox: [85.6, 25.3, 87.5, 26.8],
    hasPrototypeCoverage: true,
    coverageNote: 'Prototype shelter & road survey listings available for Supaul; medical reference at Patna.',
  },
  {
    id: 'gandak',
    label: 'Gandak Basin',
    stateLabel: 'Bihar',
    center: [26.55, 84.65],
    zoom: 8.2,
    bbox: [83.6, 25.6, 85.7, 27.5],
    hasPrototypeCoverage: false,
    coverageNote: 'River & district boundaries loaded; verified shelter & road-condition feeds are currently unavailable.',
  },
  {
    id: 'ganga-haridwar',
    label: 'Upper Ganga Basin',
    stateLabel: 'Uttarakhand',
    center: [30.102, 78.288],
    zoom: 11.5,
    bbox: [77.8, 29.7, 78.9, 30.8],
    hasPrototypeCoverage: true,
    coverageNote: 'Prototype shelter, road & AIIMS Rishikesh reference available.',
  },
  {
    id: 'teesta',
    label: 'Teesta Basin',
    stateLabel: 'Sikkim & West Bengal',
    center: [26.535, 88.72],
    zoom: 10.5,
    bbox: [88.1, 26.2, 89.2, 27.6],
    hasPrototypeCoverage: true,
    coverageNote: 'Prototype shelter listing at Jalpaiguri; road-condition feed currently unavailable.',
  },
  {
    id: 'mahanadi',
    label: 'Mahanadi Basin',
    stateLabel: 'Odisha',
    center: [20.468, 85.885],
    zoom: 10.2,
    bbox: [83.8, 19.9, 86.9, 21.6],
    hasPrototypeCoverage: false,
    coverageNote: 'Medical reference (SCB Cuttack) available; designated shelter & road-condition feeds unavailable.',
  },
  {
    id: 'godavari',
    label: 'Godavari Basin',
    stateLabel: 'AP & Telangana',
    center: [17.01, 81.77],
    zoom: 8.2,
    bbox: [79.0, 16.5, 82.6, 19.0],
    hasPrototypeCoverage: false,
    coverageNote: 'Medical reference (GGH Rajahmundry) available; shelter & road-condition feeds unavailable.',
  },
  {
    id: 'periyar',
    label: 'Periyar Basin',
    stateLabel: 'Kerala',
    center: [10.11, 76.358],
    zoom: 11.5,
    bbox: [76.0, 9.75, 77.15, 10.35],
    hasPrototypeCoverage: true,
    coverageNote: 'Prototype shelter listing at Aluva; road-condition feed currently unavailable.',
  },
];

export type TravelMode = 'Walking' | 'Two-Wheeler' | 'Four-Wheeler' | 'Boat-Assisted';

export const TRAVEL_SPEED_KMH: Record<TravelMode, number> = {
  Walking: 4.2,
  'Two-Wheeler': 22,
  'Four-Wheeler': 26,
  'Boat-Assisted': 9,
};

export interface RouteAssessmentResult {
  status: 'VERIFIED CLEAR' | 'CAUTION' | 'FLOOD-AFFECTED' | 'UNVERIFIED';
  distanceKm: number;
  estimatedMinutes: number | null;
  matchedRoads: EnhancedRoadSegment[];
  floodAffectedSegments: EnhancedRoadSegment[];
  unverifiedSegments: EnhancedRoadSegment[];
  hazards: string[];
  lastUpdate: string;
  summary: string;
  canShowNavigationWarning: boolean;
}

/**
 * Assesses the evacuation corridor between origin and destination shelter.
 * STRICT SAFETY RULE: Never classify a route as safe based only on an absence of reports.
 */
export function assessEvacuationRoute(
  origin: { lat: number; lng: number },
  shelter: EnhancedShelter,
  roads: EnhancedRoadSegment[],
  travelMode: TravelMode
): RouteAssessmentResult {
  const distanceKm = Math.round(haversineKm(origin.lat, origin.lng, shelter.lat, shelter.lng) * 100) / 100;
  // Use 1.28x meandering factor for indicative ground distance estimation
  const indicativeRoadKm = Math.round(distanceKm * 1.28 * 100) / 100;
  const speed = TRAVEL_SPEED_KMH[travelMode];
  const estimatedMinutes = indicativeRoadKm > 0 ? Math.max(2, Math.round((indicativeRoadKm / speed) * 60)) : 0;

  // Match any road segments linked to this shelter OR within 6 km of origin or destination
  const matchedRoads = roads.filter((r) => {
    if (r.linkedShelterId === shelter.id) return true;
    return r.coordinates.some(
      ([rLat, rLng]) =>
        haversineKm(origin.lat, origin.lng, rLat, rLng) <= 5 ||
        haversineKm(shelter.lat, shelter.lng, rLat, rLng) <= 5
    );
  });

  const floodAffectedSegments = matchedRoads.filter((r) => r.status === 'Flood-Affected');
  const cautionSegments = matchedRoads.filter((r) => r.status === 'Caution');
  const unverifiedSegments = matchedRoads.filter((r) => r.status === 'Unverified');
  const clearSegments = matchedRoads.filter((r) => r.status === 'Verified Clear');

  const hazards = Array.from(new Set(matchedRoads.flatMap((r) => r.hazards)));
  const lastUpdate =
    matchedRoads.length > 0 ? matchedRoads[0].lastVerified : 'No live road survey connected';

  // Priority order: FLOOD-AFFECTED > CAUTION > UNVERIFIED > VERIFIED CLEAR
  // Note: prototype demo roads alone cannot guarantee safety; we report clearly.
  if (floodAffectedSegments.length > 0) {
    return {
      status: 'FLOOD-AFFECTED',
      distanceKm: indicativeRoadKm,
      estimatedMinutes: null,
      matchedRoads,
      floodAffectedSegments,
      unverifiedSegments,
      hazards: hazards.length > 0 ? hazards : ['Verified flood-related road restriction reported nearby'],
      lastUpdate,
      summary:
        'A nearby road segment has a reported flood-related restriction. Do not travel through flooded or submerged approaches.',
      canShowNavigationWarning: false,
    };
  }

  if (cautionSegments.length > 0) {
    return {
      status: 'CAUTION',
      distanceKm: indicativeRoadKm,
      estimatedMinutes,
      matchedRoads,
      floodAffectedSegments,
      unverifiedSegments,
      hazards: hazards.length > 0 ? hazards : ['Reported restriction or surface waterlogging requires caution'],
      lastUpdate,
      summary:
        'A reported hazard or restriction requires attention along this corridor. Verify local conditions before departing.',
      canShowNavigationWarning: true,
    };
  }

  if (clearSegments.length > 0 && unverifiedSegments.length === 0) {
    return {
      status: 'VERIFIED CLEAR',
      distanceKm: indicativeRoadKm,
      estimatedMinutes,
      matchedRoads,
      floodAffectedSegments,
      unverifiedSegments,
      hazards,
      lastUpdate,
      summary:
        'Available prototype survey record indicates no reported restriction along the linked approach segment. Confirm on-ground signage before moving.',
      canShowNavigationWarning: true,
    };
  }

  // Absence of reports or presence of unverified segments -> ALWAYS UNVERIFIED
  return {
    status: 'UNVERIFIED',
    distanceKm: indicativeRoadKm,
    estimatedMinutes: null,
    matchedRoads,
    floodAffectedSegments,
    unverifiedSegments,
    hazards:
      hazards.length > 0
        ? hazards
        : ['Insufficient verified road-condition coverage for this origin–destination pair'],
    lastUpdate,
    summary:
      'No verified safe route is currently available. Follow instructions from local disaster-management authorities.',
    canShowNavigationWarning: false,
  };
}

export interface ElevationProfilePoint {
  step: number;
  distanceKm: number;
  lat: number;
  lng: number;
  elevationM: number;
  label: string;
}

export interface NearbyElevationPoint {
  direction: string;
  lat: number;
  lng: number;
  elevationM: number;
  deltaFromOriginM: number;
}

export interface ElevationIntelligenceResult {
  originElevationM: number;
  destinationElevationM: number | null;
  deltaM: number | null;
  avgSlopePct: number | null;
  maxElevationM: number;
  minElevationM: number;
  profile: ElevationProfilePoint[];
  nearbyElevated: NearbyElevationPoint[];
  nearestRiverName: string | null;
  nearestRiverKm: number | null;
  source: string;
  fetchedAt: string;
}

/**
 * Fetches REAL Copernicus GLO-90 (90m DEM) elevations from Open-Meteo Elevation API.
 * No API key required. Never fabricates elevation numbers on failure.
 */
export async function fetchElevationIntelligence(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number; name: string } | null,
  rivers: RiverGeoFeature[]
): Promise<ElevationIntelligenceResult> {
  const sampleCount = 10;
  const transect: { lat: number; lng: number; distanceKm: number; label: string }[] = [];

  if (destination) {
    const totalKm = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng);
    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const lat = origin.lat + (destination.lat - origin.lat) * t;
      const lng = origin.lng + (destination.lng - origin.lng) * t;
      transect.push({
        lat,
        lng,
        distanceKm: Math.round(totalKm * t * 100) / 100,
        label: i === 0 ? 'Origin' : i === sampleCount - 1 ? 'Destination' : `${(totalKm * t).toFixed(1)} km`,
      });
    }
  } else {
    transect.push({
      lat: origin.lat,
      lng: origin.lng,
      distanceKm: 0,
      label: 'Origin',
    });
  }

  // Also sample 8 cardinal/intercardinal points ~2 km around origin to detect nearby elevated ground
  const offsetDeg = 0.018; // ~2 km
  const compassDirs = [
    { dir: 'N', dLat: offsetDeg, dLng: 0 },
    { dir: 'NE', dLat: offsetDeg * 0.71, dLng: offsetDeg * 0.71 },
    { dir: 'E', dLat: 0, dLng: offsetDeg },
    { dir: 'SE', dLat: -offsetDeg * 0.71, dLng: offsetDeg * 0.71 },
    { dir: 'S', dLat: -offsetDeg, dLng: 0 },
    { dir: 'SW', dLat: -offsetDeg * 0.71, dLng: -offsetDeg * 0.71 },
    { dir: 'W', dLat: 0, dLng: -offsetDeg },
    { dir: 'NW', dLat: offsetDeg * 0.71, dLng: -offsetDeg * 0.71 },
  ];

  const allLats = [
    ...transect.map((p) => p.lat.toFixed(5)),
    ...compassDirs.map((c) => (origin.lat + c.dLat).toFixed(5)),
  ];
  const allLngs = [
    ...transect.map((p) => p.lng.toFixed(5)),
    ...compassDirs.map((c) => (origin.lng + c.dLng).toFixed(5)),
  ];

  const url = `https://api.open-meteo.com/v1/elevation?latitude=${allLats.join(',')}&longitude=${allLngs.join(',')}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Elevation service returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { elevation?: number[] };
  if (!Array.isArray(json.elevation) || json.elevation.length < transect.length) {
    throw new Error('Incomplete elevation DEM response');
  }

  const profile: ElevationProfilePoint[] = transect.map((p, idx) => ({
    step: idx,
    distanceKm: p.distanceKm,
    lat: p.lat,
    lng: p.lng,
    elevationM: Math.round(json.elevation![idx] * 10) / 10,
    label: p.label,
  }));

  const originElevationM = profile[0].elevationM;
  const destinationElevationM = destination ? profile[profile.length - 1].elevationM : null;
  const deltaM =
    destinationElevationM !== null
      ? Math.round((destinationElevationM - originElevationM) * 10) / 10
      : null;

  let avgSlopePct: number | null = null;
  if (destination && profile.length >= 2) {
    const totalMeters = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng) * 1000;
    if (totalMeters > 10 && deltaM !== null) {
      avgSlopePct = Math.round((Math.abs(deltaM) / totalMeters) * 10000) / 100;
    }
  }

  const elevValues = profile.map((p) => p.elevationM);
  const nearbyElevated: NearbyElevationPoint[] = compassDirs
    .map((c, idx) => {
      const val = json.elevation![transect.length + idx];
      if (typeof val !== 'number') return null;
      const elev = Math.round(val * 10) / 10;
      return {
        direction: c.dir,
        lat: origin.lat + c.dLat,
        lng: origin.lng + c.dLng,
        elevationM: elev,
        deltaFromOriginM: Math.round((elev - originElevationM) * 10) / 10,
      };
    })
    .filter((x): x is NearbyElevationPoint => x !== null)
    .sort((a, b) => b.elevationM - a.elevationM)
    .slice(0, 4);

  const riverMatch = rivers.length > 0 ? findNearestRiver(origin.lat, origin.lng, rivers) : null;

  return {
    originElevationM,
    destinationElevationM,
    deltaM,
    avgSlopePct,
    maxElevationM: Math.max(...elevValues),
    minElevationM: Math.min(...elevValues),
    profile,
    nearbyElevated,
    nearestRiverName: riverMatch ? riverMatch.name : null,
    nearestRiverKm: riverMatch ? riverMatch.distanceKm : null,
    source: 'Open-Meteo Elevation API (Copernicus GLO-90 90m DEM)',
    fetchedAt:
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) + ' IST',
  };
}

export const TRANSPARENCY_DEFINITIONS: {
  status: TransparencyStatus;
  meaning: string;
  colorClass: string;
}[] = [
  {
    status: 'LIVE DATA',
    meaning: 'Information received directly from an active connected external source (e.g., OSM tiles, Nominatim geocoding, RainViewer radar, Open-Meteo DEM).',
    colorClass: 'text-[#166534] dark:text-[#86EFAC]',
  },
  {
    status: 'VERIFIED',
    meaning: 'Reviewed and confirmed by an authorized source or bundled open cartographic dataset (e.g., administrative & river geometries).',
    colorClass: 'text-[#183D32] dark:text-[#A8B9A0]',
  },
  {
    status: 'COMMUNITY REPORTED',
    meaning: 'Submitted by a citizen, volunteer, or local observer pending formal authority verification.',
    colorClass: 'text-[#92400E] dark:text-[#FCD34D]',
  },
  {
    status: 'HISTORICAL',
    meaning: 'Previously recorded exposure or topographic reference data — does not reflect active flooding today.',
    colorClass: 'text-[#7C4A10] dark:text-[#FBBF24]',
  },
  {
    status: 'DEMO DATA',
    meaning: 'Simulated prototype records used to demonstrate shelter cards, occupancy, and road-condition UI workflows.',
    colorClass: 'text-[#525B54] dark:text-[#C5D1C7]',
  },
  {
    status: 'UNVERIFIED',
    meaning: 'Information that has not been independently confirmed. Never assume unverified routes or sites are safe.',
    colorClass: 'text-[#64748B] dark:text-[#94A3B8]',
  },
  {
    status: 'UNAVAILABLE',
    meaning: 'Live source currently disconnected (e.g., live CWC river gauges, SDMA real-time shelter beds, live road closures).',
    colorClass: 'text-[#991B1B] dark:text-[#FCA5A5]',
  },
];

export const TRANSPARENCY_BADGE_STYLES: Record<TransparencyStatus, string> = {
  'LIVE DATA': 'text-[#166534] dark:text-[#86EFAC]',
  VERIFIED: 'text-[#183D32] dark:text-[#A8D1B5]',
  'COMMUNITY REPORTED': 'text-[#92400E] dark:text-[#FCD34D]',
  HISTORICAL: 'text-[#92400E] dark:text-[#FBBF24]',
  'DEMO DATA': 'text-[#525B54] dark:text-[#C5D1C7]',
  UNVERIFIED: 'text-[#64748B] dark:text-[#94A3B8]',
  UNAVAILABLE: 'text-[#D94343] dark:text-[#FCA5A5]',
};

const SEARCH_HISTORY_KEY = 'neernetra_routing_search_history_v1';

export interface SearchHistoryEntry {
  label: string;
  lat: number;
  lng: number;
  kind: string;
  timestamp: string;
}

export function loadSearchHistory(): SearchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveSearchHistory(entry: Omit<SearchHistoryEntry, 'timestamp'>): SearchHistoryEntry[] {
  const prev = loadSearchHistory().filter(
    (item) => !(item.label === entry.label && Math.abs(item.lat - entry.lat) < 0.001)
  );
  const next: SearchHistoryEntry[] = [
    {
      ...entry,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }),
    },
    ...prev,
  ].slice(0, 8);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearSearchHistory(): void {
  try {
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {
    // ignore
  }
}

export const ROAD_STATUS_META: Record<
  RoadStatus,
  { colorHex: string; textClass: string; dash: boolean; label: string }
> = {
  'Verified Clear': {
    colorHex: '#15803D',
    textClass: 'text-[#15803D] dark:text-[#86EFAC]',
    dash: false,
    label: 'Verified Clear',
  },
  Caution: {
    colorHex: '#E99A38',
    textClass: 'text-[#B45309] dark:text-[#FCD34D]',
    dash: false,
    label: 'Caution / Restricted',
  },
  'Flood-Affected': {
    colorHex: '#D94343',
    textClass: 'text-[#D94343] dark:text-[#FCA5A5]',
    dash: false,
    label: 'Reported Flood-Affected',
  },
  Unverified: {
    colorHex: '#64748B',
    textClass: 'text-[#64748B] dark:text-[#94A3B8]',
    dash: true,
    label: 'Unverified',
  },
};
