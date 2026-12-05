// ============================================================================
//  AERION Live Telemetry - TypeScript Interfaces (3-Source ESP32 Schema)
// ============================================================================

export type TelemetryStatus =
  | 'OK'
  | 'WARN_BAT_OVERVOLT'
  | 'WARN_REV_CURR'
  | 'PARTIAL_OFFLINE'
  | 'ALL_OFFLINE';

export type ChannelKey = 'solar' | 'tec' | 'ion';

export interface ChannelReading {
  online: boolean;
  v: number | null;
  ma: number | null;
  mw: number | null;
  mwh: number | null;
}

/** Represents a single row from the Supabase `public.telemetry` table */
export interface TelemetryRow {
  id: string;
  created_at: string;
  device_id: string;
  uptime_ms: number;
  bat_voltage_v: number | null;
  solar_online: boolean;
  solar_v: number | null;
  solar_ma: number | null;
  solar_mw: number | null;
  solar_mwh: number | null;
  tec_online: boolean;
  tec_v: number | null;
  tec_ma: number | null;
  tec_mw: number | null;
  tec_mwh: number | null;
  ion_online: boolean;
  ion_v: number | null;
  ion_ma: number | null;
  ion_mw: number | null;
  ion_mwh: number | null;
  total_power_mw: number | null;
  total_energy_mwh: number | null;
  status: TelemetryStatus | string;
  alerts: string[];
}

/** OHLC Candlestick data point */
export interface CandleData {
  o: number;
  c: number;
  h: number;
  l: number;
}

/** Min / Max / Average statistics for a metric */
export interface TelemetryStats {
  min: number;
  max: number;
  avg: number;
  latest: number;
  count: number;
}

/** Supabase connection status */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'demo';

/** Navigation page identifiers */
export type NavPage = 'dashboard' | 'energy' | 'sources' | 'settings' | 'information';

/** Nav item configuration */
export interface NavItem {
  id: NavPage;
  label: string;
  icon: string;
}

/** Modal type for detail view */
export type ModalType = 'energy' | 'power' | 'battery' | 'sources' | 'chart' | null;
