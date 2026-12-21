import type { ModuleId } from '../types';

export type SensorSourceLabel =
  | 'LIVE DEVICE DATA'
  | 'SIMULATED DATA'
  | 'WEATHER FEED'
  | 'OFFICIAL SOURCE'
  | 'UNAVAILABLE'
  | 'PENDING INTEGRATION';

export type SensorEventStatus =
  | 'DEMO'
  | 'OBSERVED'
  | 'UNVERIFIED'
  | 'CORROBORATED'
  | 'OFFICIAL';

export interface SensorDataPoint {
  time: string;
  value: number;
}

export interface SensorEventEntry {
  id: string;
  timestamp: string;
  sensorName: 'Barometer' | 'Accelerometer' | 'Ambient Light' | 'System';
  change: string;
  sourceType: SensorSourceLabel;
  interpretation: string;
  verificationStatus: SensorEventStatus;
}

export interface DeviceSensorSupport {
  barometerApiPresent: boolean;
  motionApiPresent: boolean;
  motionRequiresExplicitPermission: boolean;
  ambientLightApiPresent: boolean;
  isSecureContext: boolean;
}

export const SENSOR_BASELINES = {
  pressureHpa: 1001.3,
  accelMs2: 9.76,
  ambientLux: 186,
};

export const STORM_SCENARIO_STEPS = [
  { pressureDelta: -1.4, luxDelta: -28, note: 'Gradual atmospheric pressure decrease observed (simulated).' },
  { pressureDelta: -2.9, luxDelta: -62, note: 'Ambient brightness declining further (simulated — indoor shade also causes this).' },
  { pressureDelta: -4.6, luxDelta: -94, note: 'Continued pressure fall across simulated barometer window.' },
  { pressureDelta: -6.2, luxDelta: -116, note: 'Low simulated brightness & lower pressure — requires independent weather corroboration.' },
  { pressureDelta: -7.1, luxDelta: -124, note: 'Simulated storm-signature plateau reached. No flood confirmed by smartphone sensors.' },
];

export const SOURCE_LABEL_STYLES: Record<SensorSourceLabel, string> = {
  'LIVE DEVICE DATA': 'text-[#166534] dark:text-[#86EFAC]',
  'SIMULATED DATA': 'text-[#525B54] dark:text-[#C5D1C7]',
  'WEATHER FEED': 'text-[#1D4ED8] dark:text-[#93C5FD]',
  'OFFICIAL SOURCE': 'text-[#183D32] dark:text-[#A8D1B5]',
  UNAVAILABLE: 'text-[#B91C1C] dark:text-[#FCA5A5]',
  'PENDING INTEGRATION': 'text-[#92400E] dark:text-[#FCD34D]',
};

export const EVENT_STATUS_STYLES: Record<SensorEventStatus, string> = {
  DEMO: 'text-[#525B54] dark:text-[#C5D1C7]',
  OBSERVED: 'text-[#183D32] dark:text-[#A8B9A0]',
  UNVERIFIED: 'text-[#92400E] dark:text-[#FCD34D]',
  CORROBORATED: 'text-[#1D4ED8] dark:text-[#93C5FD]',
  OFFICIAL: 'text-[#166534] dark:text-[#86EFAC]',
};

export const SENSOR_MODULE_LINKS: {
  target: ModuleId;
  num: string;
  title: string;
  detail: string;
}[] = [
  {
    target: 'map',
    num: '02',
    title: 'Live Flood Map',
    detail: 'Sensor observations appear geographically only with user consent and known location accuracy.',
  },
  {
    target: 'prediction',
    num: '03',
    title: 'AI Flood Prediction',
    detail: 'Supplementary contextual inputs only after backend validation and calibration.',
  },
  {
    target: 'alerts',
    num: '04',
    title: 'Smart Alerts',
    detail: 'Public flood warnings are never generated from smartphone sensor anomalies alone.',
  },
  {
    target: 'mesh',
    num: '05',
    title: 'Offline SOS Mesh',
    detail: 'Sensor readings are never represented as proof of a working BLE mesh network.',
  },
  {
    target: 'sos',
    num: '06',
    title: 'Emergency SOS',
    detail: 'Sensor anomalies must never automatically trigger or dispatch emergency services.',
  },
  {
    target: 'ndrf',
    num: '08',
    title: 'NDRF Dashboard',
    detail: 'Displays only properly sourced, permissioned, and verified observations.',
  },
];

export function formatSensorTimeIST(date = new Date()): string {
  return (
    date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export function formatShortClock(date = new Date()): string {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
}

export function detectDeviceSensorSupport(): DeviceSensorSupport {
  if (typeof window === 'undefined') {
    return {
      barometerApiPresent: false,
      motionApiPresent: false,
      motionRequiresExplicitPermission: false,
      ambientLightApiPresent: false,
      isSecureContext: false,
    };
  }
  const win = window as unknown as {
    Barometer?: unknown;
    AmbientLightSensor?: unknown;
    DeviceMotionEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> };
  };
  return {
    barometerApiPresent: 'Barometer' in win,
    motionApiPresent: 'DeviceMotionEvent' in win,
    motionRequiresExplicitPermission: typeof win.DeviceMotionEvent?.requestPermission === 'function',
    ambientLightApiPresent: 'AmbientLightSensor' in win,
    isSecureContext: Boolean(window.isSecureContext),
  };
}

export function buildBaselineSeries(base: number, jitter: number, decimals: number): SensorDataPoint[] {
  const now = Date.now();
  const points: SensorDataPoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const t = new Date(now - i * 2500);
    const wave = Math.sin(i * 0.7) * jitter * 0.5;
    points.push({
      time: formatShortClock(t),
      value: Number((base + wave).toFixed(decimals)),
    });
  }
  return points;
}
