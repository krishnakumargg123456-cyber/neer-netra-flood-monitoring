export type ModuleId =
  | 'home'
  | 'map'
  | 'prediction'
  | 'alerts'
  | 'mesh'
  | 'sos'
  | 'rescue'
  | 'ndrf'
  | 'routing'
  | 'sensors'
  | 'monitoring'
  | 'community'
  | 'resources'
  | 'analytics'
  | 'admin'
  | 'about';

export type UserRole = 'Citizen' | 'Responder' | 'Authority' | 'Admin';

export type RiskLevel = 'High' | 'Moderate' | 'Low';

export type AlertCategory = 'Information' | 'Moderate Warning' | 'High Risk' | 'Emergency';

export type SOSCategory =
  | 'Flood emergency'
  | 'Trapped person'
  | 'Medical assistance'
  | 'Food and water requirement'
  | 'Rescue request'
  | 'Shelter assistance'
  | 'Shelter Information'
  | 'General Emergency'
  | 'Other';

export type RescueStatus =
  | 'New Request'
  | 'Pending'
  | 'Assigned'
  | 'Rescue in Progress'
  | 'Rescued'
  | 'Closed';

export interface RiverBasin {
  id: string;
  name: string;
  state: string;
  district: string;
  coordinates: [number, number]; // [lat, lng]
  riskLevel: RiskLevel;
  waterLevelM: number;
  dangerLevelM: number;
  warningLevelM: number;
  rainfallMm24h: number;
  weatherCondition: string;
  temperatureC: number;
  windKmh: number;
  humidityPct: number;
  dischargeCumecs: number;
  elevationM: number;
  soilMoisturePct: number;
  slopeDeg: number;
  populationExposed: number;
  lastUpdated: string;
  riverPath: [number, number][];
  polygonRadiusKm: number;
  historicalPeakM: number;
  historicalPeakYear: number;
  stationsCount: number;
  statusNote: string;
}

export interface FloodAlert {
  id: string;
  title: string;
  location: string;
  basinId: string;
  category: AlertCategory;
  message: string;
  issuedAt: string;
  expiresAt: string;
  status: 'Active' | 'Monitoring' | 'Resolved';
  source: string;
  isDemo: boolean;
}

export interface GPSPoint {
  lat: number;
  lng: number;
  timestamp: string;
}

export type DispatchStage =
  | 'SOS Received'
  | 'Incident Verified'
  | 'Priority Assigned'
  | 'Rescue Team Dispatched'
  | 'Team En Route'
  | 'Team Reached Location'
  | 'Rescue Completed'
  | 'Incident Closed';

export interface DispatchTimelineEntry {
  stage: DispatchStage;
  timestamp: string;
  actor: string;
  note?: string;
}

export type RescueTeamCategory =
  | 'Boat Rescue Squad'
  | 'Medical Response Team'
  | 'NDRF/SDRF Team'
  | 'Local Volunteer Team'
  | 'Emergency Transport Team';

export type TeamOperationalStatus =
  | 'Available'
  | 'Assigned'
  | 'En Route'
  | 'On Site'
  | 'Unavailable';

export interface SOSRequest {
  id: string;
  citizenName: string;
  phone: string;
  emergencyContact: string;
  category: SOSCategory;
  message: string;
  locationLabel: string;
  basinId: string;
  lat: number;
  lng: number;
  batteryPct: number;
  victimCount: number;
  victimStatus: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: RescueStatus;
  assignedTeamId?: string;
  channel: 'Cellular' | 'BLE Mesh Relay';
  hopsUsed?: number;
  submittedAt: string;
  gpsBreadcrumbs: GPSPoint[];
  districtState?: string;
  medicalNeeds?: string;
  floodConditions?: string;
  dispatchStage?: DispatchStage;
  dispatchTimeline?: DispatchTimelineEntry[];
  dispatchedAt?: string;
  resolvedAt?: string;
  isDemo?: boolean;
  savedLocallyOnly?: boolean;
  locationSource?: 'Live GPS' | 'Manual Landmark' | 'Unavailable' | 'Demo';
  vulnerablePresent?: boolean;
  landmark?: string;
}

export interface RescueTeam {
  id: string;
  name: string;
  unit: string;
  category?: RescueTeamCategory;
  baseLocation: string;
  lat: number;
  lng: number;
  status: 'Available' | 'Deployed' | 'En Route' | 'Standby';
  operationalStatus?: TeamOperationalStatus;
  personnel: number;
  boats: number;
  activeIncidentId?: string;
}

export interface MeshNode {
  id: string;
  label: string;
  deviceType: 'Android Citizen' | 'Relay Beacon' | 'Responder Handheld';
  distanceM: number;
  rssiDbm: number;
  batteryPct: number;
  hopsToGateway: number;
  status: 'Connected' | 'Relay Ready' | 'Out of Range';
  lastSeen: string;
  x: number; // SVG logical coordinate 0-100
  y: number;
}

export interface MeshMessage {
  id: string;
  senderId: string;
  content: string;
  category: SOSCategory;
  hops: string[];
  hopCount: number;
  deliveryStatus: 'Delivered to Gateway' | 'Relaying' | 'Queued Offline' | 'Failed – No Route';
  timestamp: string;
  syncedToServer: boolean;
}

export interface SafeShelter {
  id: string;
  name: string;
  district: string;
  basinId: string;
  lat: number;
  lng: number;
  capacity: number;
  occupied: number;
  elevationM: number;
  amenities: string[];
  contact: string;
  verification: 'Verified Shelter' | 'Prototype Listing';
}

export interface RoadSegment {
  id: string;
  name: string;
  basinId: string;
  status: 'Clear' | 'Caution' | 'Flood-Affected' | 'Unverified';
  coordinates: [number, number][];
  note: string;
}

export interface ReportVerificationEntry {
  status: string;
  actor: string;
  role: string;
  timestamp: string;
  note?: string;
}

export interface CommunityReport {
  id: string;
  author: string;
  role: 'Citizen' | 'Volunteer' | 'Authority';
  location: string;
  basinId: string;
  category:
    | 'Water Level Update'
    | 'Road Blockage'
    | 'Shelter Update'
    | 'Assistance Request'
    | 'Rescue Assistance'
    | 'Weather Observation'
    | 'Official Announcement';
  title: string;
  description: string;
  timestamp: string;
  verification: 'Verified Authority' | 'Community Verified' | 'Pending Review' | 'Rejected';
  upvotes: number;
  state?: string;
  district?: string;
  locality?: string;
  lat?: number;
  lng?: number;
  photoDataUrl?: string;
  observedAt?: string;
  peopleAffected?: number;
  severity?: 'Critical' | 'High' | 'General';
  reviewerRole?: string;
  verifiedAt?: string;
  lastUpdated?: string;
  sourceLabel?: 'LIVE DATA' | 'COMMUNITY REPORT' | 'COMMUNITY VERIFIED' | 'VERIFIED AUTHORITY' | 'DEMO DATA' | 'UNAVAILABLE';
  affectedDistricts?: string;
  validityPeriod?: string;
  publishingAuthority?: string;
  flaggedCount?: number;
  flaggedReasons?: string[];
  submittedBySession?: boolean;
  verificationHistory?: ReportVerificationEntry[];
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  region: string;
  status: 'Active' | 'Suspended';
  lastActive: string;
}

export interface ActivityLog {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  module: string;
  timestamp: string;
}

export interface SafetyChecklistItem {
  id: string;
  phase: 'Before' | 'During' | 'After';
  label: string;
  detail: string;
  completed: boolean;
}

export interface NotificationPreference {
  locationId: string;
  smsAlerts: boolean;
  sirenOverride: boolean;
  heavyRainWarning: boolean;
  waterLevelRise: boolean;
  evacuationOrders: boolean;
  generalInfo?: boolean;
}
