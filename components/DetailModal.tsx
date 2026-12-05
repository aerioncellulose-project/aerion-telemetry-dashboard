'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShieldCheck, AlertTriangle } from 'lucide-react';
import { ModalType, TelemetryRow } from '@/lib/types';
import { ChannelStatsMap } from '@/hooks/useAerionData';
import {
  BAT_MAX_V,
  BAT_MIN_V,
  BAT_OVERVOLT_V,
  CHANNELS,
  getChannel,
  getStatusMeta,
} from '@/lib/channels';
import { fmtNum } from '@/lib/format';

// ============================================================================
//  DetailModal - Framer Motion animated detail/analytics modal
// ============================================================================

interface DetailModalProps {
  isOpen: boolean;
  type: ModalType;
  onClose: () => void;
  stats: ChannelStatsMap;
  latest: TelemetryRow | null;
  historyCount: number;
}

export default function DetailModal({
  isOpen,
  type,
  onClose,
  stats,
  latest,
  historyCount,
}: DetailModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const batV = latest?.bat_voltage_v ?? null;
  const isOvervolt = batV != null && batV > BAT_OVERVOLT_V;
  const batPct =
    batV != null
      ? Math.max(0, Math.min(100, ((batV - BAT_MIN_V) / (BAT_MAX_V - BAT_MIN_V)) * 100))
      : 0;

  const getModalContent = () => {
    switch (type) {
      case 'chart':
      case 'power': {
        const rows = [
          {
            key: 'total',
            label: 'Total Power',
            colorClass: 'text-emerald-600 dark:text-emerald-400',
            dotColor: '#10B981',
            s: stats.total,
          },
          ...CHANNELS.map((c) => ({
            key: c.key,
            label: c.label,
            colorClass: c.textClass,
            dotColor: c.color,
            s: stats[c.key],
          })),
        ];

        return {
          label: 'Energy Flow Statistics',
          title: 'Multi-Source Power Analytics',
          body: (
            <>
              <div className="space-y-3">
                {rows.map((r) => (
                  <div
                    key={r.key}
                    className="dark:bg-white/5 bg-slate-100 rounded-xl p-3.5 border dark:border-white/5 border-slate-200"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: r.dotColor }}
                        />
                        <span className={`text-xs font-mono font-bold uppercase ${r.colorClass}`}>
                          {r.label}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 tabular-nums">
                        {r.s.count} samples
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-gray-400 block">
                          MIN
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.s.count > 0 ? `${r.s.min.toFixed(2)} mW` : '--'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-gray-400 block">
                          AVG
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.s.count > 0 ? `${r.s.avg.toFixed(2)} mW` : '--'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-gray-400 block">
                          MAX
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.s.count > 0 ? `${r.s.max.toFixed(2)} mW` : '--'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200">
                <p className="text-xs dark:text-gray-300 text-slate-700 leading-relaxed font-normal">
                  Computed across the latest {historyCount} telemetry rows from{' '}
                  <span className="font-mono">public.telemetry</span> (200 ms ESP32 sampling).
                </p>
              </div>
            </>
          ),
        };
      }

      case 'energy':
        return {
          label: 'Accumulated Energy',
          title: 'Total Harvested Energy',
          body: (
            <>
              <div className="dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200 mb-4">
                <p className="text-[10px] font-mono uppercase dark:text-gray-400 text-slate-600 font-bold mb-2">
                  Combined Total
                </p>
                <p className="text-4xl font-bold text-emerald-600 dark:text-emerald-400 text-glow font-mono tabular-nums">
                  {fmtNum(latest?.total_energy_mwh, 2)}{' '}
                  <span className="text-lg dark:text-gray-400 text-slate-600 font-normal">
                    mWh
                  </span>
                </p>
              </div>
              <div className="space-y-2.5 text-sm dark:text-gray-300 text-slate-700">
                {CHANNELS.map((ch) => {
                  const reading = getChannel(latest, ch.key);
                  return (
                    <div
                      key={ch.key}
                      className="flex justify-between items-center py-1.5 border-b border-slate-200 dark:border-white/5 last:border-none"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: ch.color }}
                        />
                        <span>
                          {ch.title} ({ch.addr})
                        </span>
                      </span>
                      <span className="font-mono dark:text-white text-slate-900 font-bold tabular-nums">
                        {fmtNum(reading.mwh, 2, reading.online)} mWh
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ),
        };

      case 'battery':
        return {
          label: 'Battery Telemetry',
          title: 'Li-Ion 1S (Rel BAT+) Status',
          body: (
            <>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200">
                  <p className="text-[10px] font-mono uppercase dark:text-gray-400 text-slate-600 font-bold mb-1">
                    Rel BAT+ Voltage
                  </p>
                  <p
                    className={`text-xl font-bold font-mono tabular-nums ${
                      isOvervolt
                        ? 'text-red-600 dark:text-red-400'
                        : 'dark:text-white text-slate-900'
                    }`}
                  >
                    {batV != null ? `${batV.toFixed(2)} V` : '--.-- V'}
                  </p>
                </div>
                <div className="dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200">
                  <p className="text-[10px] font-mono uppercase dark:text-gray-400 text-slate-600 font-bold mb-1">
                    Battery State
                  </p>
                  <p className="text-xl font-bold dark:text-white text-slate-900 font-mono">
                    {batV == null ? 'NO-BAT' : isOvervolt ? 'OVERVOLT!' : 'NOMINAL'}
                  </p>
                </div>
              </div>
              <div className="dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200">
                <div className="flex justify-between text-sm mb-2">
                  <span className="dark:text-gray-300 text-slate-700">
                    Li-Ion 1S Range ({BAT_MIN_V.toFixed(2)}V - {BAT_MAX_V.toFixed(2)}V)
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      isOvervolt
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {batV != null ? `${batPct.toFixed(0)}%` : '--'}
                  </span>
                </div>
                <div className="w-full h-3 dark:bg-gray-800 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full progress-bar ${
                      isOvervolt
                        ? 'bg-red-500'
                        : 'bg-gradient-to-r from-amber-500 to-emerald-400'
                    }`}
                    style={{ width: `${batPct}%` }}
                  />
                </div>
                <p className="text-xs dark:text-gray-400 text-slate-600 mt-3">
                  Estimated from post-boost load side of INA219 0x41 &amp; 0x44. Overvoltage
                  warning triggers above {BAT_OVERVOLT_V.toFixed(2)} V.
                </p>
              </div>
            </>
          ),
        };

      case 'sources': {
        const statusMeta = getStatusMeta(latest?.status);
        const alerts = latest?.alerts ?? [];
        return {
          label: 'Bus & Protection',
          title: 'I2C Channels & Alerts',
          body: (
            <>
              <div className="space-y-2.5 mb-4">
                {CHANNELS.map((ch) => {
                  const reading = getChannel(latest, ch.key);
                  return (
                    <div
                      key={ch.key}
                      className="dark:bg-white/5 bg-slate-100 rounded-xl p-3.5 border dark:border-white/5 border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {ch.title}{' '}
                          <span className="font-mono text-xs text-slate-500 dark:text-gray-400">
                            ({ch.addr})
                          </span>
                        </p>
                        <p className="text-[11px] font-mono text-slate-600 dark:text-gray-400 tabular-nums">
                          {fmtNum(reading.v, 2, reading.online)} V ·{' '}
                          {fmtNum(reading.ma, 2, reading.online)} mA ·{' '}
                          {fmtNum(reading.mw, 2, reading.online)} mW
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                          reading.online
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-gray-400 border border-slate-300 dark:border-white/10'
                        }`}
                      >
                        {reading.online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="dark:bg-white/5 bg-slate-100 rounded-xl p-4 border dark:border-white/5 border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold">
                    Protection Status
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                    {statusMeta.label}
                  </span>
                </div>
                {alerts.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-mono">
                    <ShieldCheck size={15} />
                    <span>No active protection alerts</span>
                  </div>
                ) : (
                  <ul className="space-y-1.5 mt-2">
                    {alerts.map((alert, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 font-mono"
                      >
                        <AlertTriangle size={14} className="shrink-0" />
                        <span>{alert}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ),
        };
      }

      default:
        return { label: '', title: '', body: null };
    }
  };

  const content = getModalContent();

  return (
    <AnimatePresence>
      {isOpen && type && (
        <motion.div
          className="fixed inset-0 z-[100] bg-black/60 dark:bg-black/70 backdrop-blur-md flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <motion.div
            className="glass rounded-3xl p-8 max-w-lg w-full shadow-2xl"
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{
              duration: 0.4,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1 font-bold">
                  {content.label}
                </p>
                <h2 className="text-2xl font-bold dark:text-white text-slate-900 tracking-tight">
                  {content.title}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="dark:text-gray-400 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors p-1"
                aria-label="Close modal"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">{content.body}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
