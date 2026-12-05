import { TelemetryRow } from './types';

export function fmtNum(
  v: number | null | undefined,
  digits: number,
  online = true
): string {
  if (!online || v == null || !Number.isFinite(v)) {
    return '--';
  }
  return v.toFixed(digits);
}

export function formatUptime(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) {
    return '--:--:--';
  }
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function toNum(x: unknown): number | null {
  if (x == null || x === '') return null;
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (typeof x === 'string') {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function normalizeRow(raw: Record<string, unknown>): TelemetryRow {
  const uptimeParsed = Number(raw.uptime_ms ?? 0);
  const alerts = Array.isArray(raw.alerts)
    ? raw.alerts.filter((item): item is string => typeof item === 'string')
    : [];

  return {
    id: typeof raw.id === 'string' ? raw.id : String(raw.id ?? ''),
    created_at:
      typeof raw.created_at === 'string'
        ? raw.created_at
        : new Date().toISOString(),
    device_id: typeof raw.device_id === 'string' ? raw.device_id : 'unknown',
    uptime_ms: Number.isFinite(uptimeParsed) ? uptimeParsed : 0,
    bat_voltage_v: toNum(raw.bat_voltage_v),
    solar_online: raw.solar_online === true,
    solar_v: toNum(raw.solar_v),
    solar_ma: toNum(raw.solar_ma),
    solar_mw: toNum(raw.solar_mw),
    solar_mwh: toNum(raw.solar_mwh),
    tec_online: raw.tec_online === true,
    tec_v: toNum(raw.tec_v),
    tec_ma: toNum(raw.tec_ma),
    tec_mw: toNum(raw.tec_mw),
    tec_mwh: toNum(raw.tec_mwh),
    ion_online: raw.ion_online === true,
    ion_v: toNum(raw.ion_v),
    ion_ma: toNum(raw.ion_ma),
    ion_mw: toNum(raw.ion_mw),
    ion_mwh: toNum(raw.ion_mwh),
    total_power_mw: toNum(raw.total_power_mw),
    total_energy_mwh: toNum(raw.total_energy_mwh),
    status: typeof raw.status === 'string' ? raw.status : 'OK',
    alerts,
  };
}
