import type { ModuleId } from '../types';

export type AnalyticsRange = '6m' | 'peak';
export type MetricCategoryFilter = 'all' | 'rainfall' | 'alerts' | 'sos' | 'rescues';
export type DataClassificationFilter = 'all' | 'DEMO DATA' | 'HISTORICAL DATA' | 'LIVE DATA';
export type CSVExportKind = 'summary' | 'monthly' | 'basins' | 'sos' | 'filtered';

export type DatasetTag =
  | 'DEMO DATA'
  | 'HISTORICAL DATA'
  | 'LIVE DATA'
  | 'VERIFIED RECORD'
  | 'UNVERIFIED REPORT'
  | 'UNAVAILABLE';

export const DATASET_TAG_STYLES: Record<DatasetTag, string> = {
  'DEMO DATA': 'text-[#525B54] dark:text-[#C5D1C7]',
  'HISTORICAL DATA': 'text-[#92400E] dark:text-[#FCD34D]',
  'LIVE DATA': 'text-[#166534] dark:text-[#86EFAC]',
  'VERIFIED RECORD': 'text-[#183D32] dark:text-[#A8D1B5]',
  'UNVERIFIED REPORT': 'text-[#B45309] dark:text-[#FBBF24]',
  UNAVAILABLE: 'text-[#B91C1C] dark:text-[#FCA5A5]',
};

export const DATASET_TAG_DEFINITIONS: { tag: DatasetTag; description: string }[] = [
  {
    tag: 'DEMO DATA',
    description: 'Simulated prototype figures used to demonstrate analytics layout, charts, and CSV export workflows.',
  },
  {
    tag: 'HISTORICAL DATA',
    description: 'Previously recorded seasonal patterns or reference context — not current live observations.',
  },
  {
    tag: 'LIVE DATA',
    description: 'Real-time feeds received from connected operational APIs. Currently unavailable in this analytics view.',
  },
  {
    tag: 'VERIFIED RECORD',
    description: 'Record confirmed by an authorized agency or moderator workflow.',
  },
  {
    tag: 'UNVERIFIED REPORT',
    description: 'Citizen or volunteer entry pending formal verification; excluded from confirmed metrics.',
  },
  {
    tag: 'UNAVAILABLE',
    description: 'Data source not connected or insufficient linkage to compute a reliable metric (never replaced with zero).',
  },
];

export const ANALYTICS_MODULE_LINKS: {
  target: ModuleId;
  num: string;
  title: string;
  detail: string;
}[] = [
  { target: 'map', num: '02', title: 'Live Flood Map', detail: 'Geographic boundaries, rivers, and live weather/radar overlays.' },
  { target: 'prediction', num: '03', title: 'AI Flood Prediction', detail: 'Prototype forecasting estimates across monitored river basins.' },
  { target: 'alerts', num: '04', title: 'Smart Alerts', detail: 'Active alert records included in the demo severity breakdown.' },
  { target: 'sos', num: '06', title: 'Emergency SOS', detail: 'Individual session SOS request statuses (PII excluded from CSV).' },
  { target: 'rescue', num: '07', title: 'Rescue Coordination', detail: 'Team dispatch stages and incident resolution records.' },
  { target: 'ndrf', num: '08', title: 'NDRF Dashboard', detail: 'Authority command view for operational readiness.' },
  { target: 'sensors', num: '10', title: 'Sensor Detection', detail: 'Simulated smartphone signals kept separate from confirmed records.' },
  { target: 'community', num: '12', title: 'Community Reports', detail: 'Citizen & authority field updates feeding the incident overview.' },
];

/**
 * RFC-4180 compliant CSV cell escaping (handles commas, quotes, newlines).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDocument(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatAnalyticsTimestamp(): string {
  return (
    new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }) +
    ' · ' +
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) +
    ' IST'
  );
}
