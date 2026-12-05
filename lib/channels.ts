import { ChannelKey, ChannelReading, TelemetryRow, TelemetryStatus } from './types';

export interface ChannelMeta {
  key: ChannelKey;
  short: 'SOL' | 'TEC' | 'ION';
  label: string;
  addr: '0x40' | '0x41' | '0x44';
  color: string;
  textClass: string;
  title: string;
  subtitle: string;
}

export const CHANNELS: ChannelMeta[] = [
  {
    key: 'solar',
    short: 'SOL',
    label: 'Solar',
    addr: '0x40',
    color: '#FACC15',
    textClass: 'text-amber-700 dark:text-yellow-400',
    title: 'Solar Panel',
    subtitle: 'INA219 0x40 · Pre-TP4056',
  },
  {
    key: 'tec',
    short: 'TEC',
    label: 'TEC',
    addr: '0x41',
    color: '#FB7185',
    textClass: 'text-rose-700 dark:text-rose-400',
    title: 'TEC Generator',
    subtitle: 'INA219 0x41 · Post-MT3608 #1',
  },
  {
    key: 'ion',
    short: 'ION',
    label: 'ION Bridge',
    addr: '0x44',
    color: '#C084FC',
    textClass: 'text-purple-700 dark:text-purple-400',
    title: 'ION Bridge',
    subtitle: 'INA219 0x44 · Post-MT3608 #2',
  },
];

export const TOTAL_COLOR = '#10B981';

export const BAT_MIN_V = 3.0;
export const BAT_MAX_V = 4.2;
export const BAT_OVERVOLT_V = 4.22;
export const REV_CURRENT_MA = -0.8;
export const STALE_MS = 15000;

export function getChannel(row: TelemetryRow | null, key: ChannelKey): ChannelReading {
  if (!row) {
    return { online: false, v: null, ma: null, mw: null, mwh: null };
  }
  switch (key) {
    case 'solar':
      return {
        online: row.solar_online,
        v: row.solar_v,
        ma: row.solar_ma,
        mw: row.solar_mw,
        mwh: row.solar_mwh,
      };
    case 'tec':
      return {
        online: row.tec_online,
        v: row.tec_v,
        ma: row.tec_ma,
        mw: row.tec_mw,
        mwh: row.tec_mwh,
      };
    case 'ion':
      return {
        online: row.ion_online,
        v: row.ion_v,
        ma: row.ion_ma,
        mw: row.ion_mw,
        mwh: row.ion_mwh,
      };
  }
}

export const STATUS_META: Record<
  TelemetryStatus,
  { label: string; tone: 'emerald' | 'amber' | 'red' | 'slate' }
> = {
  OK: { label: 'PROTECTION OK', tone: 'emerald' },
  WARN_BAT_OVERVOLT: { label: 'BAT OVERVOLT', tone: 'red' },
  WARN_REV_CURR: { label: 'REVERSE CURRENT', tone: 'amber' },
  PARTIAL_OFFLINE: { label: 'PARTIAL OFFLINE', tone: 'amber' },
  ALL_OFFLINE: { label: 'ALL OFFLINE', tone: 'red' },
};

export function getStatusMeta(status: string | null | undefined): {
  label: string;
  tone: 'emerald' | 'amber' | 'red' | 'slate';
} {
  if (!status) return { label: 'NO DATA', tone: 'slate' };
  if (status in STATUS_META) {
    return STATUS_META[status as TelemetryStatus];
  }
  return { label: status, tone: 'slate' };
}
