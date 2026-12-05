'use client';

import RollingOdometer from './RollingOdometer';
import { formatUptime } from '@/lib/format';

// ============================================================================
//  SystemUptime - Synced to ESP32 uptime_ms with LIVE / STALE stream indicator
// ============================================================================

interface SystemUptimeProps {
  compact?: boolean;
  uptimeMs: number | null;
  lastPacketAt: number | null;
  isStale: boolean;
  now: number;
}

export default function SystemUptime({
  compact = false,
  uptimeMs,
  lastPacketAt,
  isStale,
  now,
}: SystemUptimeProps) {
  const displayMs =
    uptimeMs == null
      ? null
      : isStale || lastPacketAt == null
      ? uptimeMs
      : uptimeMs + Math.max(0, now - lastPacketAt);

  const timeStr = formatUptime(displayMs);
  const hasStream = uptimeMs != null && !isStale;

  if (compact) {
    return (
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              hasStream
                ? 'bg-emerald-500 pulse-dot'
                : 'bg-amber-500 pulse-dot-amber'
            }`}
          />
          <span className="text-[8px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold">
            Uptime
          </span>
        </div>
        <div className="text-xs font-mono font-bold text-slate-900 dark:text-white tracking-wider tabular-nums">
          <RollingOdometer value={timeStr} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 pl-4 py-1 border-l border-slate-300 dark:border-white/10 text-right">
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold leading-tight">
            System Uptime
          </p>
          <span
            className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold uppercase tracking-wider ${
              hasStream
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                hasStream
                  ? 'bg-emerald-500 pulse-dot'
                  : 'bg-amber-500 pulse-dot-amber'
              }`}
            />
            {hasStream ? 'LIVE' : 'STALE'}
          </span>
        </div>
        <div className="text-base font-mono font-bold text-slate-900 dark:text-white tracking-wider flex items-center tabular-nums">
          <RollingOdometer value={timeStr} />
        </div>
      </div>
    </div>
  );
}
