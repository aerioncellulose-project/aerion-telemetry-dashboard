'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getSupabaseClient } from '@/lib/supabaseClient';
import { STALE_MS } from '@/lib/channels';
import { normalizeRow } from '@/lib/format';
import {
  TelemetryRow,
  CandleData,
  TelemetryStats,
  ConnectionStatus,
} from '@/lib/types';

// ============================================================================
//  useAerionData - Live Supabase-Only Telemetry Hook (3-Source ESP32 Schema)
// ============================================================================

export interface ChannelStatsMap {
  total: TelemetryStats;
  solar: TelemetryStats;
  tec: TelemetryStats;
  ion: TelemetryStats;
}

export interface AerionDataState {
  latestData: TelemetryRow | null;
  history: TelemetryRow[];
  connectionStatus: ConnectionStatus;
  realtimeState: string;
  lastPacketAt: number | null;
  now: number;
  isStale: boolean;
  deviceId: string | null;
  stats: ChannelStatsMap;
  isShifting: boolean;
  shiftProgress: number;
}

const EMPTY_STATS: TelemetryStats = {
  min: 0,
  max: 0,
  avg: 0,
  latest: 0,
  count: 0,
};

function computeStats(values: (number | null | undefined)[]): TelemetryStats {
  const valid = values.filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  if (valid.length === 0) {
    return EMPTY_STATS;
  }
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const avg = valid.reduce((acc, v) => acc + v, 0) / valid.length;
  return {
    min,
    max,
    avg,
    latest: valid[valid.length - 1],
    count: valid.length,
  };
}

export function buildCandles(values: (number | null)[]): {
  candles: CandleData[];
  liveCandle: CandleData | null;
} {
  if (values.length === 0) {
    return { candles: [], liveCandle: null };
  }

  const sliced = values.slice(-26);
  let lastValid = 0;
  const firstValid = sliced.find(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  if (firstValid !== undefined) {
    lastValid = firstValid;
  }

  const clean = sliced.map((v) => {
    if (typeof v === 'number' && Number.isFinite(v)) {
      lastValid = v;
      return v;
    }
    return lastValid;
  });

  const allCandles: CandleData[] = clean.map((val, idx) => {
    const prev = idx > 0 ? clean[idx - 1] : val;
    return {
      o: prev,
      c: val,
      h: Math.max(prev, val),
      l: Math.min(prev, val),
    };
  });

  if (allCandles.length === 1) {
    return { candles: [], liveCandle: allCandles[0] };
  }

  return {
    candles: allCandles.slice(0, -1),
    liveCandle: allCandles[allCandles.length - 1],
  };
}

export function useAerionData(): AerionDataState {
  const [history, setHistory] = useState<TelemetryRow[]>([]);
  const [latestData, setLatestData] = useState<TelemetryRow | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('connecting');
  const [realtimeState, setRealtimeState] = useState<string>('IDLE');
  const [lastPacketAt, setLastPacketAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  const [isShifting, setIsShifting] = useState(false);
  const [shiftProgress, setShiftProgress] = useState(0);

  const shiftingRef = useRef(false);
  const shiftIndexRef = useRef(0);
  const animFrameRef = useRef<number>(0);

  const animateShift = useCallback(() => {
    if (shiftingRef.current) {
      shiftIndexRef.current += 0.05;
      setShiftProgress(shiftIndexRef.current);

      if (shiftIndexRef.current >= 1) {
        shiftIndexRef.current = 0;
        shiftingRef.current = false;
        setIsShifting(false);
        setShiftProgress(0);
      } else {
        animFrameRef.current = requestAnimationFrame(animateShift);
      }
    }
  }, []);

  // 1-second ticker for uptime interpolation & stale detection
  useEffect(() => {
    const ticker = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  // Supabase initial fetch + Realtime WebSocket subscription
  useEffect(() => {
    let cancelled = false;
    let activeChannel: ReturnType<
      NonNullable<ReturnType<typeof getSupabaseClient>>['channel']
    > | null = null;

    const supabase = getSupabaseClient();
    if (!supabase) {
      setConnectionStatus('disconnected');
      setRealtimeState('UNCONFIGURED');
      return;
    }

    async function connect() {
      if (!supabase) return;
      try {
        setConnectionStatus('connecting');

        const { data, error } = await supabase
          .from('telemetry')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        if (cancelled) return;

        if (error) {
          console.error('[AERION] Supabase initial query error:', error);
          setConnectionStatus('disconnected');
          setRealtimeState('QUERY_ERROR');
          return;
        }

        if (data && data.length > 0) {
          const rows = data
            .map((raw) => normalizeRow(raw as Record<string, unknown>))
            .reverse();
          setHistory(rows);
          const latest = rows[rows.length - 1];
          setLatestData(latest);

          const parsedTs = Date.parse(latest.created_at);
          setLastPacketAt(Number.isFinite(parsedTs) ? parsedTs : null);
        }

        const channel = supabase
          .channel('telemetry-live-stream')
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'telemetry',
            },
            (payload) => {
              if (cancelled || !payload.new) return;
              const newRow = normalizeRow(
                payload.new as Record<string, unknown>
              );

              setHistory((prev) => {
                if (newRow.id && prev.some((r) => r.id === newRow.id)) {
                  return prev;
                }
                return [...prev, newRow].slice(-100);
              });

              setLatestData(newRow);
              setLastPacketAt(Date.now());

              shiftingRef.current = true;
              shiftIndexRef.current = 0;
              setIsShifting(true);
              cancelAnimationFrame(animFrameRef.current);
              animFrameRef.current = requestAnimationFrame(animateShift);
            }
          )
          .subscribe((status) => {
            if (cancelled) return;
            setRealtimeState(status);
            if (status === 'SUBSCRIBED') {
              setConnectionStatus('connected');
            } else if (
              status === 'CHANNEL_ERROR' ||
              status === 'TIMED_OUT' ||
              status === 'CLOSED'
            ) {
              setConnectionStatus('disconnected');
            }
          });

        activeChannel = channel;
      } catch (err) {
        if (cancelled) return;
        console.error('[AERION] Supabase connection failure:', err);
        setConnectionStatus('disconnected');
        setRealtimeState('ERROR');
      }
    }

    connect();

    return () => {
      cancelled = true;
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [animateShift]);

  const stats = useMemo<ChannelStatsMap>(
    () => ({
      total: computeStats(history.map((r) => r.total_power_mw)),
      solar: computeStats(
        history.map((r) => (r.solar_online ? r.solar_mw : null))
      ),
      tec: computeStats(history.map((r) => (r.tec_online ? r.tec_mw : null))),
      ion: computeStats(history.map((r) => (r.ion_online ? r.ion_mw : null))),
    }),
    [history]
  );

  const isStale = lastPacketAt == null || now - lastPacketAt > STALE_MS;
  const deviceId = latestData?.device_id ?? null;

  return {
    latestData,
    history,
    connectionStatus,
    realtimeState,
    lastPacketAt,
    now,
    isStale,
    deviceId,
    stats,
    isShifting,
    shiftProgress,
  };
}
