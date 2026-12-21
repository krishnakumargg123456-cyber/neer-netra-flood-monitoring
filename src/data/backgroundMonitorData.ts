import type { ModuleId } from '../types';

export type MonitorTimelineStatus =
  | 'DEMO'
  | 'AVAILABLE'
  | 'RESTRICTED'
  | 'PENDING INTEGRATION'
  | 'UNAVAILABLE'
  | 'SERVER ACKNOWLEDGED';

export type QueueItemStatus =
  | 'LOCAL ONLY'
  | 'QUEUED'
  | 'SYNCING'
  | 'SERVER ACKNOWLEDGED'
  | 'SYNC FAILED'
  | 'DEMO';

export type BatteryProfileId = 'low-power' | 'balanced' | 'emergency';

export type PermissionId = 'ble' | 'location' | 'battery' | 'notifications';

export interface BrowserCapabilities {
  online: boolean;
  connectionType: string;
  geolocationSupported: boolean;
  geolocationPermission: 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown';
  notificationsSupported: boolean;
  notificationPermission: 'granted' | 'denied' | 'default' | 'unsupported';
  bluetoothApiSupported: boolean;
  batteryApiSupported: boolean;
  deviceMotionSupported: boolean;
  serviceWorkerSupported: boolean;
  localStorageAvailable: boolean;
  checkedAt: string;
}

export interface BatteryReading {
  available: boolean;
  levelPct: number | null;
  charging: boolean | null;
  note: string;
}

export interface MonitorActivityEvent {
  id: string;
  timestamp: string;
  event: string;
  platform: 'Web Browser' | 'Android Companion (Proposed)' | 'Simulation';
  source: string;
  status: MonitorTimelineStatus;
}

export interface DemoQueueRecord {
  id: string;
  title: string;
  createdAt: string;
  status: QueueItemStatus;
  isDemo: true;
  note: string;
}

export interface PermissionGuidanceSpec {
  id: PermissionId;
  title: string;
  shortPurpose: string;
  buttonLabel: string;
  androidVersionNote: string;
  requiredPermissions: string[];
  settingsPath: string;
  complianceNote: string;
  webReality: string;
  steps: string[];
}

export const PERMISSION_SPECS: Record<PermissionId, PermissionGuidanceSpec> = {
  ble: {
    id: 'ble',
    title: 'Nearby Devices – Bluetooth / BLE',
    shortPurpose:
      'Supports discovery and communication with nearby participating devices for the proposed offline emergency communication system.',
    buttonLabel: 'View Permission Details',
    androidVersionNote: 'Android 12+ requires BLUETOOTH_SCAN, BLUETOOTH_ADVERTISE, and BLUETOOTH_CONNECT. Android 6–11 also required location permission for BLE scanning.',
    requiredPermissions: [
      'android.permission.BLUETOOTH_SCAN',
      'android.permission.BLUETOOTH_ADVERTISE',
      'android.permission.BLUETOOTH_CONNECT',
    ],
    settingsPath: 'Settings → Apps → NeerNetra → Permissions → Nearby devices',
    complianceNote:
      'Granting BLE permission does not automatically establish a functioning multi-hop mesh. Reliable relay delivery requires a tested native transport protocol and compatible nearby participating devices.',
    webReality:
      'Web Bluetooth (where supported) only allows foreground user-initiated connections to a single device; it cannot run background BLE scanning or advertising.',
    steps: [
      'Confirm hardware BLE radio support on the Android device.',
      'Check Bluetooth toggle status (enabled, disabled, or unknown).',
      'Request Nearby Devices permission only when the user opens offline mesh preparedness.',
      'Maintain graceful fallback to local queueing when no participating relays are nearby.',
    ],
  },
  location: {
    id: 'location',
    title: 'Background Location',
    shortPurpose:
      'May allow an explicitly activated emergency session to provide location updates when the application is not in the foreground.',
    buttonLabel: 'View Location Requirements',
    androidVersionNote: 'Android 10+ separates foreground location (ACCESS_FINE_LOCATION) from background location (ACCESS_BACKGROUND_LOCATION). Android 11+ requires directing users to system settings for "Allow all the time".',
    requiredPermissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION (contextual only)',
    ],
    settingsPath: 'Settings → Apps → NeerNetra → Permissions → Location → Allow all the time',
    complianceNote:
      'Background location access is sensitive, must be justified by core emergency functionality, and requires prominent disclosure plus explicit user consent. It must not be requested during routine onboarding.',
    webReality:
      'Browsers only expose Geolocation while the tab is active and permission is granted. Locked-screen or continuous background GPS tracking is unavailable in this web prototype.',
    steps: [
      'Request foreground location only when needed for nearby shelter or map features.',
      'Show clear explanation before asking for background access.',
      'Activate updates strictly inside an explicitly user-initiated emergency session.',
      'Provide a persistent stop control and clearly show local vs. acknowledged status.',
    ],
  },
  battery: {
    id: 'battery',
    title: 'Battery Optimization',
    shortPurpose:
      'Some Android devices restrict background execution to preserve battery. Users may need to review device-specific battery settings.',
    buttonLabel: 'Battery Settings Guidance',
    androidVersionNote: 'Android 6+ Doze mode and App Standby defer background jobs and network calls. Many OEM skins (Xiaomi, Samsung, OnePlus, Vivo, Oppo) apply additional aggressive task killers.',
    requiredPermissions: [
      'No silent auto-exemption allowed',
      'Optional user-initiated system settings review (ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)',
    ],
    settingsPath: 'Settings → Apps → NeerNetra → Battery → Unrestricted (varies by manufacturer)',
    complianceNote:
      'The application must never automatically claim a battery optimization exemption or silently alter system settings. Always route users to Android settings and let them decide.',
    webReality:
      'A web application cannot inspect or modify Android Doze exemptions or manufacturer-specific power managers.',
    steps: [
      'Educate users on why aggressive power-saving can delay alert checks.',
      'Provide manufacturer-specific navigation guidance only in the native app.',
      'Design scheduled tasks using WorkManager so work remains resilient even under restrictions.',
      'Never promise guaranteed uninterrupted execution during extreme battery saver states.',
    ],
  },
  notifications: {
    id: 'notifications',
    title: 'Notifications',
    shortPurpose:
      'Allows the native application to present supported emergency notifications and preparedness updates.',
    buttonLabel: 'Notification Settings Guidance',
    androidVersionNote: 'Android 13+ requires runtime POST_NOTIFICATIONS permission. Android 8+ requires dedicated Notification Channels for alert severity categories.',
    requiredPermissions: [
      'android.permission.POST_NOTIFICATIONS (Android 13+)',
      'Dedicated Emergency, Warning & Preparedness channels',
    ],
    settingsPath: 'Settings → Apps → NeerNetra → Notifications',
    complianceNote:
      'Alert presentation depends on user permission, channel settings, Do Not Disturb policies, and system behavior. Never claim a notification was delivered when permission is denied or OS-suppressed.',
    webReality:
      'Browser Notification API permission can be inspected directly here, though reliable background push warnings require service worker push infrastructure or the native Android app.',
    steps: [
      'Register distinct channels (Emergency Warnings, Basin Updates, Queue Status).',
      'Check notification permission state before attempting alert presentation.',
      'Prompt clearly when notifications are disabled so citizens understand the limitation.',
      'Respect user channel muting choices for non-critical information.',
    ],
  },
};

export interface LifecycleStage {
  step: string;
  title: string;
  bullets: string[];
  platformTag: string;
}

export const LIFECYCLE_STAGES: LifecycleStage[] = [
  {
    step: '01',
    title: 'Device Preparation',
    bullets: [
      'Review notification settings.',
      'Review BLE permissions.',
      'Review location permissions.',
      'Configure battery-saving behavior.',
    ],
    platformTag: 'User-reviewed setup',
  },
  {
    step: '02',
    title: 'Preparedness Monitoring',
    bullets: [
      'Check eligible alert synchronization tasks.',
      'Maintain an appropriate local report queue.',
      'Perform supported, battery-conscious BLE discovery.',
      'Respect Android execution limits.',
    ],
    platformTag: 'Native WorkManager / FGS',
  },
  {
    step: '03',
    title: 'Connectivity Degradation',
    bullets: [
      'Detect network availability changes.',
      'Retain eligible reports locally.',
      'Avoid repeated failed upload attempts.',
      'Prioritize user-visible offline status.',
    ],
    platformTag: 'Local queue active',
  },
  {
    step: '04',
    title: 'Connectivity Recovery',
    bullets: [
      'Retry queued synchronization safely.',
      'Prevent duplicate submissions (idempotency keys).',
      'Confirm server acknowledgment.',
      'Display synchronization timestamps.',
    ],
    platformTag: 'Backend-confirmed sync',
  },
  {
    step: '05',
    title: 'Emergency Session',
    bullets: [
      'User explicitly initiates an emergency session.',
      'Request relevant permissions when needed.',
      'Provide location updates only within authorized workflow.',
      'Show whether updates are local, queued, transmitted, or acknowledged.',
    ],
    platformTag: 'Explicit user consent',
  },
];

export interface BatteryProfile {
  id: BatteryProfileId;
  name: string;
  samplingStrategy: string;
  summary: string;
  behaviors: string[];
  caveat: string;
}

export const BATTERY_PROFILES: BatteryProfile[] = [
  {
    id: 'low-power',
    name: 'Low-Power Mode',
    samplingStrategy: 'Opportunistic',
    summary: 'Default proposed profile for everyday preparedness during normal weather conditions.',
    behaviors: [
      'Minimize unnecessary sensor sampling.',
      'Reduce frequent network checks.',
      'Avoid unnecessary background activity.',
    ],
    caveat: 'Actual power savings vary by device hardware, Android version, and OEM settings. No fixed percentage is claimed without device testing.',
  },
  {
    id: 'balanced',
    name: 'Balanced Mode',
    samplingStrategy: 'Scheduled & Event-Driven',
    summary: 'Proposed profile during elevated rainfall advisories or regional flood watches.',
    behaviors: [
      'Support normal alert synchronization.',
      'Use reasonable BLE discovery intervals.',
      'Respect device battery restrictions.',
    ],
    caveat: 'Subject to Android Doze windows and OEM background execution limits.',
  },
  {
    id: 'emergency',
    name: 'Emergency Session Mode',
    samplingStrategy: 'Session-Prioritized',
    summary: 'Activated only when a user explicitly initiates an emergency assistance session.',
    behaviors: [
      'Prioritize explicitly activated emergency communication tasks.',
      'Use location updates only when permitted and technically supported.',
      'Clearly show increased battery draw implications.',
    ],
    caveat: 'Higher battery drain is expected. Never promises uninterrupted execution if battery saver or OS termination engages.',
  },
];

export const PLATFORM_COMPARISON_ROWS: {
  capability: string;
  web: string;
  android: string;
}[] = [
  {
    capability: 'Execution & Lifecycle',
    web: 'Demonstrates interface & simulated workflows in an active browser tab; no persistent background service.',
    android: 'Can implement supported foreground services & WorkManager for eligible deferrable tasks.',
  },
  {
    capability: 'BLE / Offline Mesh',
    web: 'Cannot run reliable background BLE scanning, advertising, or multi-hop relay.',
    android: 'Can request version-specific BLE permissions & manage supported Bluetooth LE APIs.',
  },
  {
    capability: 'GPS & Location Updates',
    web: 'Foreground tab permission only; locked-screen GPS tracking is unavailable.',
    android: 'Can integrate Fused Location Provider inside an authorized emergency workflow.',
  },
  {
    capability: 'Notifications & Channels',
    web: 'Limited to browser Notification permission & active session feedback.',
    android: 'Can register dedicated Android Notification Channels for alert severity.',
  },
  {
    capability: 'Battery & OS Limits',
    web: 'Cannot inspect or influence Doze mode or OEM task killers.',
    android: 'Must still comply with Doze mode, App Standby, and OEM battery restrictions.',
  },
];

export const MODULE_INTEGRATION_LINKS: {
  target: ModuleId;
  num: string;
  title: string;
  detail: string;
}[] = [
  {
    target: 'map',
    num: '02',
    title: 'Live Flood Map',
    detail: 'Share only permissioned and appropriately sourced location information.',
  },
  {
    target: 'prediction',
    num: '03',
    title: 'AI Flood Prediction',
    detail: 'Supply validated environmental inputs only after proper backend integration.',
  },
  {
    target: 'alerts',
    num: '04',
    title: 'Smart Alerts',
    detail: 'Synchronize eligible alert notifications when connectivity permits.',
  },
  {
    target: 'mesh',
    num: '05',
    title: 'Offline SOS Mesh',
    detail: 'Support the proposed native BLE communication workflow on compatible devices.',
  },
  {
    target: 'sos',
    num: '06',
    title: 'Emergency SOS',
    detail: 'Maintain transparent local queue and server acknowledgment states.',
  },
  {
    target: 'rescue',
    num: '07',
    title: 'Rescue Coordination',
    detail: 'Synchronize authorized emergency records with response teams.',
  },
  {
    target: 'ndrf',
    num: '08',
    title: 'NDRF Dashboard',
    detail: 'Display only backend-confirmed synchronization and monitoring states.',
  },
  {
    target: 'sensors',
    num: '10',
    title: 'Sensor Detection',
    detail: 'Use supported sensor signals without treating anomalies as confirmed floods.',
  },
];

export const TIMELINE_STATUS_STYLES: Record<MonitorTimelineStatus, string> = {
  DEMO: 'text-[#525B54] dark:text-[#C5D1C7]',
  AVAILABLE: 'text-[#166534] dark:text-[#86EFAC]',
  RESTRICTED: 'text-[#B45309] dark:text-[#FCD34D]',
  'PENDING INTEGRATION': 'text-[#183D32] dark:text-[#A8B9A0]',
  UNAVAILABLE: 'text-[#B91C1C] dark:text-[#FCA5A5]',
  'SERVER ACKNOWLEDGED': 'text-[#15803D] dark:text-[#86EFAC]',
};

export const QUEUE_STATUS_STYLES: Record<QueueItemStatus, string> = {
  'LOCAL ONLY': 'text-[#525B54] dark:text-[#C5D1C7]',
  QUEUED: 'text-[#B45309] dark:text-[#FCD34D]',
  SYNCING: 'text-[#183D32] dark:text-[#A8B9A0]',
  'SERVER ACKNOWLEDGED': 'text-[#15803D] dark:text-[#86EFAC]',
  'SYNC FAILED': 'text-[#B91C1C] dark:text-[#FCA5A5]',
  DEMO: 'text-[#525B54] dark:text-[#A8B9A0]',
};

export function formatISTNow(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

interface NetworkInformationLike {
  effectiveType?: string;
  type?: string;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

export async function detectBrowserCapabilities(): Promise<BrowserCapabilities> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;

  const conn = (nav as (Navigator & { connection?: NetworkInformationLike }) | undefined)?.connection;
  const connectionType = conn?.type || conn?.effectiveType || 'Unknown / Unavailable';

  const geolocationSupported = Boolean(nav && 'geolocation' in nav);
  let geolocationPermission: BrowserCapabilities['geolocationPermission'] = geolocationSupported
    ? 'unknown'
    : 'unsupported';
  if (geolocationSupported && nav?.permissions?.query) {
    try {
      const res = await nav.permissions.query({ name: 'geolocation' as PermissionName });
      if (res.state === 'granted' || res.state === 'denied' || res.state === 'prompt') {
        geolocationPermission = res.state;
      }
    } catch {
      geolocationPermission = 'unknown';
    }
  }

  const notificationsSupported = Boolean(win && 'Notification' in win);
  const notificationPermission: BrowserCapabilities['notificationPermission'] = notificationsSupported
    ? Notification.permission
    : 'unsupported';

  let localStorageAvailable = false;
  try {
    if (win?.localStorage) {
      const k = '__neernetra_ls_probe__';
      win.localStorage.setItem(k, '1');
      win.localStorage.removeItem(k);
      localStorageAvailable = true;
    }
  } catch {
    localStorageAvailable = false;
  }

  return {
    online: nav ? nav.onLine : false,
    connectionType,
    geolocationSupported,
    geolocationPermission,
    notificationsSupported,
    notificationPermission,
    bluetoothApiSupported: Boolean(nav && 'bluetooth' in nav),
    batteryApiSupported: Boolean(nav && 'getBattery' in nav),
    deviceMotionSupported: Boolean(win && 'DeviceMotionEvent' in win),
    serviceWorkerSupported: Boolean(nav && 'serviceWorker' in nav),
    localStorageAvailable,
    checkedAt: formatISTNow(),
  };
}

export async function readRealBatteryStatus(): Promise<BatteryReading> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const getBattery = (nav as (Navigator & { getBattery?: () => Promise<BatteryManagerLike> }) | undefined)
    ?.getBattery;

  if (typeof getBattery !== 'function') {
    return {
      available: false,
      levelPct: null,
      charging: null,
      note: 'Battery status unavailable in this browser.',
    };
  }

  try {
    const bm = await getBattery.call(nav);
    return {
      available: true,
      levelPct: Math.round(bm.level * 100),
      charging: bm.charging,
      note: 'Read directly from browser Battery Status API.',
    };
  } catch {
    return {
      available: false,
      levelPct: null,
      charging: null,
      note: 'Battery status unavailable (blocked or unsupported).',
    };
  }
}
