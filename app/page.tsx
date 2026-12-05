'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Zap,
  Battery,
  Cpu,
  Sun,
  Moon,
  Check,
  Flame,
  Atom,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Radio,
  Clock,
  Database,
} from 'lucide-react';
import { NavPage, ModalType, ChannelKey } from '@/lib/types';
import { useAerionData, buildCandles } from '@/hooks/useAerionData';
import {
  BAT_MAX_V,
  BAT_MIN_V,
  BAT_OVERVOLT_V,
  CHANNELS,
  TOTAL_COLOR,
  getChannel,
  getStatusMeta,
} from '@/lib/channels';
import { fmtNum } from '@/lib/format';
import { SCHEMA_SQL } from '@/lib/schema';
import BackgroundOrbs from '@/components/BackgroundOrbs';
import DoodleBackground from '@/components/DoodleBackground';
import Navbar from '@/components/Navbar';
import StatCard from '@/components/StatCard';
import RollingOdometer from '@/components/RollingOdometer';
import CandlestickChart from '@/components/CandlestickChart';
import MultiSeriesChart from '@/components/MultiSeriesChart';
import DetailModal from '@/components/DetailModal';

// ============================================================================
//  AERION Command Center - Main Dashboard Page (3-Source ESP32 Harvesting)
// ============================================================================

export default function DashboardPage() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [modalType, setModalType] = useState<ModalType>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [energyChannel, setEnergyChannel] = useState<'all' | ChannelKey>('all');

  useEffect(() => {
    const savedTheme =
      (localStorage.getItem('aerion-theme') as 'dark' | 'light') || 'dark';
    setTheme(savedTheme);
    if (savedTheme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
  }, []);

  const toggleTheme = (newTheme: 'dark' | 'light') => {
    setTheme(newTheme);
    localStorage.setItem('aerion-theme', newTheme);
    if (newTheme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
  };

  const {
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
  } = useAerionData();

  const openModal = (type: ModalType) => setModalType(type);
  const closeModal = () => setModalType(null);

  const pageConfig: Record<NavPage, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard Overview',
      subtitle:
        'Real-time monitoring of multi-source energy harvesting (Solar · TEC · ION Bridge)',
    },
    energy: {
      title: 'Energy Analytics',
      subtitle:
        'Combined and per-channel voltage, current, power, and energy matrix',
    },
    sources: {
      title: 'Multi-Source & Bus Diagnostics',
      subtitle:
        'Individual harvesting stage telemetry, energy share, and protection alerts',
    },
    settings: {
      title: 'System Settings',
      subtitle: 'Configuration and preferences for AERION Command Center',
    },
    information: {
      title: 'System Information',
      subtitle: 'About AERION 3-source architecture and technical documentation',
    },
  };

  const current = pageConfig[activePage];

  const batV = latestData?.bat_voltage_v ?? null;
  const isOvervolt = batV != null && batV > BAT_OVERVOLT_V;
  const batPercent =
    batV != null
      ? Math.max(0, Math.min(100, ((batV - BAT_MIN_V) / (BAT_MAX_V - BAT_MIN_V)) * 100))
      : 0;

  const onlineChannelsCount = latestData
    ? [latestData.solar_online, latestData.tec_online, latestData.ion_online].filter(
        Boolean
      ).length
    : 0;

  const statusMeta = getStatusMeta(latestData?.status);

  const dashboardSeries = useMemo(
    () => [
      {
        key: 'total',
        label: 'Total Power',
        color: TOTAL_COLOR,
        values: history.map((r) => r.total_power_mw),
      },
      {
        key: 'solar',
        label: 'Solar',
        color: CHANNELS[0].color,
        values: history.map((r) => (r.solar_online ? r.solar_mw : null)),
      },
      {
        key: 'tec',
        label: 'TEC',
        color: CHANNELS[1].color,
        values: history.map((r) => (r.tec_online ? r.tec_mw : null)),
      },
      {
        key: 'ion',
        label: 'ION Bridge',
        color: CHANNELS[2].color,
        values: history.map((r) => (r.ion_online ? r.ion_mw : null)),
      },
    ],
    [history]
  );

  const energyCandles = useMemo(() => {
    const vals = history.map((r) => {
      if (energyChannel === 'all') return r.total_power_mw;
      const ch = getChannel(r, energyChannel);
      return ch.online ? ch.mw : null;
    });
    return buildCandles(vals);
  }, [history, energyChannel]);

  const energyChartTitle =
    energyChannel === 'all'
      ? 'Total Power (mW)'
      : `${CHANNELS.find((c) => c.key === energyChannel)?.label ?? ''} Power (mW)`;

  const energyMetrics = useMemo(() => {
    if (energyChannel === 'all') {
      const onlineCurrents = CHANNELS.map((c) => getChannel(latestData, c.key))
        .filter((ch) => ch.online && ch.ma != null && Number.isFinite(ch.ma))
        .map((ch) => ch.ma as number);
      const totalCurrentMa =
        onlineCurrents.length > 0
          ? onlineCurrents.reduce((a, b) => a + b, 0)
          : null;

      return {
        energy: fmtNum(latestData?.total_energy_mwh, 2),
        energyTag: 'Combined',
        power: fmtNum(latestData?.total_power_mw, 2),
        powerTag: 'Instantaneous',
        voltage: fmtNum(latestData?.bat_voltage_v, 3),
        voltageTag: 'REL BAT+',
        current: fmtNum(totalCurrentMa, 2),
        currentTag: 'COMBINED',
      };
    }

    const meta = CHANNELS.find((c) => c.key === energyChannel)!;
    const ch = getChannel(latestData, energyChannel);
    const channelTag = ch.online ? meta.addr : `${meta.addr} · OFFLINE`;
    return {
      energy: fmtNum(ch.mwh, 2, ch.online),
      energyTag: channelTag,
      power: fmtNum(ch.mw, 2, ch.online),
      powerTag: channelTag,
      voltage: fmtNum(ch.v, 3, ch.online),
      voltageTag: channelTag,
      current: fmtNum(ch.ma, 2, ch.online),
      currentTag: channelTag,
    };
  }, [energyChannel, latestData]);

  const sourceIcon = (key: ChannelKey) => {
    switch (key) {
      case 'solar':
        return <Sun size={20} />;
      case 'tec':
        return <Flame size={20} />;
      case 'ion':
        return <Atom size={20} />;
    }
  };

  const toneBadgeClass = (tone: 'emerald' | 'amber' | 'red' | 'slate') => {
    switch (tone) {
      case 'emerald':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'amber':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      case 'red':
        return 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30';
      default:
        return 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-gray-300 border-slate-300 dark:border-white/10';
    }
  };

  const secondsSincePacket =
    lastPacketAt != null ? Math.max(0, Math.floor((now - lastPacketAt) / 1000)) : null;

  return (
    <>
      <BackgroundOrbs />
      <DoodleBackground />
      <Navbar
        activePage={activePage}
        onPageChange={setActivePage}
        uptimeMs={latestData?.uptime_ms ?? null}
        lastPacketAt={lastPacketAt}
        isStale={isStale}
        now={now}
      />

      <main className="pt-20 md:pt-20 pb-24 md:pb-6 px-6 md:px-8 lg:px-12 flex flex-col gap-6 min-h-screen w-full relative z-10">
        <header className="flex justify-between items-center mb-1">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight transition-colors">
              {current.title}
            </h2>
            <p className="text-xs font-mono text-slate-600 dark:text-gray-400 font-semibold mt-0.5">
              {current.subtitle}
            </p>
          </div>
        </header>

        {/* ============================================
            DASHBOARD VIEW
            ============================================ */}
        {activePage === 'dashboard' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard
                icon={<Activity size={18} />}
                label="Total Energy"
                tag="Total"
                value={fmtNum(latestData?.total_energy_mwh, 2)}
                unit="mWh"
                accentColor="emerald"
                valueClassName="text-emerald-700 dark:text-emerald-400 text-glow tabular-nums"
                onClick={() => openModal('energy')}
              />

              <StatCard
                icon={<Zap size={18} />}
                label="Harvesting Power"
                tag="Live"
                value={fmtNum(latestData?.total_power_mw, 2)}
                unit="mW"
                accentColor="sky"
                valueClassName="text-slate-900 dark:text-white tabular-nums"
                onClick={() => openModal('power')}
              />

              <StatCard
                icon={<Battery size={18} />}
                label="Battery Voltage"
                tag="Li-Ion 1S"
                value=""
                unit=""
                accentColor={isOvervolt ? 'red' : 'amber'}
                onClick={() => openModal('battery')}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3
                    className={`text-3xl font-bold font-mono tracking-tight flex items-center tabular-nums ${
                      isOvervolt
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    <RollingOdometer value={batV != null ? batV.toFixed(2) : '--.--'} />
                    <span className="text-sm text-slate-600 dark:text-gray-400 font-display font-normal unit-text">
                      V
                    </span>
                  </h3>
                  {batV == null && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                      NO-BAT
                    </span>
                  )}
                  {isOvervolt && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30">
                      OVERVOLT!
                    </span>
                  )}
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-gray-800/50 rounded-full overflow-hidden">
                  <div
                    className={`progress-bar h-full rounded-full ${
                      isOvervolt
                        ? 'bg-red-500'
                        : 'bg-gradient-to-r from-amber-500 to-emerald-400'
                    }`}
                    style={{ width: `${batPercent}%` }}
                  />
                </div>
              </StatCard>

              <StatCard
                icon={<Cpu size={18} />}
                label="Active Sources"
                tag="I2C Channels"
                value=""
                unit=""
                accentColor="emerald"
                onClick={() => openModal('sources')}
              >
                <div className="flex items-baseline gap-2 mb-2.5">
                  <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {onlineChannelsCount} / 3
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-700 dark:text-emerald-400 font-bold">
                    ONLINE
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {CHANNELS.map((ch) => {
                    const reading = getChannel(latestData, ch.key);
                    return (
                      <span
                        key={ch.key}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                          reading.online
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-200/80 dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-500 dark:text-gray-500'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            reading.online ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-gray-600'
                          }`}
                        />
                        {ch.short} {ch.addr}
                      </span>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold">
                  {statusMeta.tone === 'emerald' ? (
                    <ShieldCheck
                      size={13}
                      className="text-emerald-700 dark:text-emerald-400 shrink-0"
                    />
                  ) : (
                    <ShieldAlert
                      size={13}
                      className={
                        statusMeta.tone === 'red'
                          ? 'text-red-600 dark:text-red-400 shrink-0'
                          : 'text-amber-700 dark:text-amber-400 shrink-0'
                      }
                    />
                  )}
                  <span
                    className={
                      statusMeta.tone === 'emerald'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : statusMeta.tone === 'red'
                        ? 'text-red-600 dark:text-red-400'
                        : statusMeta.tone === 'amber'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-gray-400'
                    }
                  >
                    {statusMeta.label}
                  </span>
                </div>
              </StatCard>
            </div>

            <MultiSeriesChart
              title="Energy Flow Monitor (mW)"
              series={dashboardSeries}
              unit="mW"
              onClick={() => openModal('chart')}
            />
          </>
        )}

        {/* ============================================
            ENERGY VIEW
            ============================================ */}
        {activePage === 'energy' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'All Combined' },
                  { id: 'solar', label: 'Solar (0x40)' },
                  { id: 'tec', label: 'TEC (0x41)' },
                  { id: 'ion', label: 'ION Bridge (0x44)' },
                ] as const
              ).map((item) => {
                const isActive = energyChannel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEnergyChannel(item.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all duration-200 border ${
                      isActive
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 shadow-sm'
                        : 'bg-white/60 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard
                icon={<Activity size={18} />}
                label="Accumulated Energy"
                tag={energyMetrics.energyTag}
                value={energyMetrics.energy}
                unit="mWh"
                accentColor="emerald"
                valueClassName="text-emerald-700 dark:text-emerald-400 text-glow tabular-nums"
                onClick={() => openModal('energy')}
              />
              <StatCard
                icon={<Zap size={18} />}
                label="Live Power"
                tag={energyMetrics.powerTag}
                value={energyMetrics.power}
                unit="mW"
                accentColor="sky"
                valueClassName="text-slate-900 dark:text-white tabular-nums"
                onClick={() => openModal('power')}
              />
              <StatCard
                icon={<Battery size={18} />}
                label="Bus Voltage"
                tag={energyMetrics.voltageTag}
                value={energyMetrics.voltage}
                unit="V"
                accentColor="amber"
                valueClassName="text-slate-900 dark:text-white tabular-nums"
                onClick={() => openModal('battery')}
              />
              <StatCard
                icon={<Activity size={18} />}
                label="Bus Current"
                tag={energyMetrics.currentTag}
                value={energyMetrics.current}
                unit="mA"
                accentColor="sky"
                valueClassName="text-slate-900 dark:text-white tabular-nums"
                onClick={() => openModal('power')}
              />
            </div>

            <CandlestickChart
              candles={energyCandles.candles}
              liveCandle={energyCandles.liveCandle}
              isShifting={isShifting}
              shiftProgress={shiftProgress}
              title={energyChartTitle}
              onClick={() => openModal('chart')}
            />

            <div className="glass rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold">
                    Multi-Channel Telemetry Matrix
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-gray-400 mt-1">
                    Hardware channel readout across Solar (0x40), TEC (0x41), and ION (0x44)
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] uppercase tracking-wider text-slate-600 dark:text-gray-400">
                      <th className="py-3 pr-4 font-bold">CHANNEL</th>
                      <th className="py-3 px-4 font-bold">I2C ADDR</th>
                      <th className="py-3 px-4 font-bold">STATUS</th>
                      <th className="py-3 px-4 font-bold text-right">VOLTAGE (V)</th>
                      <th className="py-3 px-4 font-bold text-right">CURRENT (mA)</th>
                      <th className="py-3 px-4 font-bold text-right">POWER (mW)</th>
                      <th className="py-3 pl-4 font-bold text-right">ENERGY (mWh)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CHANNELS.map((ch) => {
                      const r = getChannel(latestData, ch.key);
                      const isSelected = energyChannel === ch.key;
                      return (
                        <tr
                          key={ch.key}
                          className={`border-b border-slate-200/70 dark:border-white/5 transition-colors ${
                            isSelected
                              ? 'bg-emerald-500/10'
                              : 'hover:bg-slate-100/70 dark:hover:bg-white/5'
                          }`}
                        >
                          <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: ch.color }}
                              />
                              {ch.short}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-gray-400">
                            {ch.addr}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                r.online
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-slate-200 dark:bg-white/10 border-slate-300 dark:border-white/10 text-slate-600 dark:text-gray-400'
                              }`}
                            >
                              {r.online ? 'ONLINE' : 'OFFLINE'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-900 dark:text-white">
                            {fmtNum(r.v, 2, r.online)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-900 dark:text-white">
                            {fmtNum(r.ma, 2, r.online)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-900 dark:text-white">
                            {fmtNum(r.mw, 2, r.online)}
                          </td>
                          <td className="py-3 pl-4 text-right text-slate-900 dark:text-white">
                            {fmtNum(r.mwh, 2, r.online)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100/70 dark:bg-white/5 font-bold text-slate-900 dark:text-white">
                      <td className="py-3 pr-4" colSpan={5}>
                        TOTAL COMBINED HARVEST
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 dark:text-emerald-400">
                        {fmtNum(latestData?.total_power_mw, 2)} mW
                      </td>
                      <td className="py-3 pl-4 text-right text-emerald-700 dark:text-emerald-400">
                        {fmtNum(latestData?.total_energy_mwh, 2)} mWh
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ============================================
            SOURCES VIEW
            ============================================ */}
        {activePage === 'sources' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {CHANNELS.map((ch) => {
                const r = getChannel(latestData, ch.key);
                const totalE = latestData?.total_energy_mwh ?? null;
                const sharePct =
                  r.online && r.mwh != null && totalE != null && totalE > 0
                    ? Math.max(0, Math.min(100, (r.mwh / totalE) * 100))
                    : null;

                return (
                  <div key={ch.key} className="glass rounded-3xl p-6 flex flex-col gap-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center"
                          style={{
                            borderColor: `${ch.color}55`,
                            backgroundColor: `${ch.color}1A`,
                            color: ch.color,
                          }}
                        >
                          {sourceIcon(ch.key)}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {ch.title}
                          </h3>
                          <p className="text-[11px] font-mono text-slate-600 dark:text-gray-400">
                            {ch.subtitle}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border shrink-0 ${
                          r.online
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-200 dark:bg-white/10 border-slate-300 dark:border-white/10 text-slate-600 dark:text-gray-400'
                        }`}
                      >
                        {r.online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-3 border border-slate-200 dark:border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 font-bold">
                          Voltage
                        </p>
                        <p className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {fmtNum(r.v, 2, r.online)}{' '}
                          <span className="text-xs font-normal">V</span>
                        </p>
                      </div>
                      <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-3 border border-slate-200 dark:border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 font-bold">
                          Current
                        </p>
                        <p className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {fmtNum(r.ma, 2, r.online)}{' '}
                          <span className="text-xs font-normal">mA</span>
                        </p>
                      </div>
                      <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-3 border border-slate-200 dark:border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 font-bold">
                          Power
                        </p>
                        <p className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {fmtNum(r.mw, 2, r.online)}{' '}
                          <span className="text-xs font-normal">mW</span>
                        </p>
                      </div>
                      <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-3 border border-slate-200 dark:border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 font-bold">
                          Energy
                        </p>
                        <p className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {fmtNum(r.mwh, 2, r.online)}{' '}
                          <span className="text-xs font-normal">mWh</span>
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-center text-xs font-mono mb-1.5">
                        <span className="text-slate-600 dark:text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                          Energy Share
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {sharePct != null ? `${sharePct.toFixed(1)}%` : '--'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-gray-800/60 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${sharePct ?? 0}%`,
                            backgroundColor: ch.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="glass rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Power Domain &amp; Protection Diagnostics
                  </h3>
                  <p className="text-xs font-mono text-slate-600 dark:text-gray-400 mt-0.5">
                    Hardware safety thresholds and isolated power rail architecture
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${toneBadgeClass(
                    statusMeta.tone
                  )}`}
                >
                  {statusMeta.label}
                </span>
              </div>

              <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-4 border border-slate-200 dark:border-white/10">
                <p className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold mb-2">
                  Active Alerts
                </p>
                {!latestData || latestData.alerts.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm font-mono text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck size={16} />
                    <span>No active alerts — all monitored rails within safe operating limits</span>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {latestData.alerts.map((alert, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 text-xs font-mono text-amber-700 dark:text-amber-400"
                      >
                        <AlertTriangle size={15} className="shrink-0" />
                        <span>{alert}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-4 border border-slate-200 dark:border-white/10">
                  <p className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-2">
                    Charging Domain · Rel BAT+
                  </p>
                  <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                    Dedicated to charging the 18650 Li-Ion 1S cell and isolated DC loads. Solar
                    Panel feeds TP4056 via INA219 (0x40), while TEC Generator and ION Bridge feed
                    Rel BAT+ through MT3608 boost converters monitored by INA219 0x41 and 0x44.
                    Protection triggers above 4.22 V (overvoltage) or below -0.8 mA (reverse
                    current).
                  </p>
                </div>
                <div className="bg-white/60 dark:bg-white/5 rounded-2xl p-4 border border-slate-200 dark:border-white/10">
                  <p className="text-xs font-mono font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wider mb-2">
                    Logic Domain · Micro USB 5V
                  </p>
                  <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                    ESP32 DevKit V1, all three INA219 sensors, and the SSD1306 OLED are powered
                    from Micro USB 5V via the onboard 3V3 regulator. ESP32 VIN is completely
                    isolated from the battery rail while sharing a common Rel GND reference across
                    all sources and sensors.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ============================================
            SETTINGS VIEW
            ============================================ */}
        {activePage === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <Sun className="text-amber-500" size={20} />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Interface Theme
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-gray-400 mb-6 leading-relaxed">
                Choose your preferred visual mode. Switch between the sleek dark command center
                or the crisp, high-contrast light studio mode.
              </p>

              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => toggleTheme('dark')}
                  className={`
                    relative rounded-2xl p-4 border text-left transition-all duration-300 flex flex-col justify-between
                    ${
                      theme === 'dark'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-slate-400'
                    }
                  `}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-emerald-400">
                      <Moon size={18} />
                    </div>
                    {theme === 'dark' && (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-black">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Dark Mode</p>
                    <p className="text-[11px] font-mono text-slate-600 dark:text-gray-400">
                      Command Center
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => toggleTheme('light')}
                  className={`
                    relative rounded-2xl p-4 border text-left transition-all duration-300 flex flex-col justify-between
                    ${
                      theme === 'light'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-slate-400'
                    }
                  `}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-500">
                      <Sun size={18} />
                    </div>
                    {theme === 'light' && (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Light Mode</p>
                    <p className="text-[11px] font-mono text-slate-600 dark:text-gray-400">
                      Clean Studio
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="glass rounded-3xl p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                Connection Settings
              </h3>
              <div className="space-y-3.5">
                <div>
                  <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                    Supabase Realtime WebSocket
                  </label>
                  <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-sm font-mono flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-800 dark:text-gray-200">
                      <Radio size={14} className="text-emerald-600 dark:text-emerald-400" />
                      <span>{realtimeState}</span>
                    </span>
                    <span
                      className={`font-bold ${
                        connectionStatus === 'connected'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : connectionStatus === 'connecting'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {connectionStatus.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                      Active Device ID
                    </label>
                    <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-xs font-mono text-slate-900 dark:text-white font-bold truncate">
                      {deviceId ?? '--'}
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                      Stream Health
                    </label>
                    <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-xs font-mono font-bold flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          !isStale ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span
                        className={
                          !isStale
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {!isStale ? 'LIVE' : 'STALE'}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                    Last Packet Received
                  </label>
                  <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-xs font-mono text-slate-800 dark:text-gray-300 flex items-center justify-between gap-2 tabular-nums">
                    <span className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-500 dark:text-gray-400 shrink-0" />
                      <span>
                        {lastPacketAt != null
                          ? new Date(lastPacketAt).toLocaleString()
                          : '--'}
                      </span>
                    </span>
                    <span className="text-slate-500 dark:text-gray-400">
                      {secondsSincePacket != null ? `(${secondsSincePacket}s ago)` : ''}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                      History Buffer
                    </label>
                    <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-xs font-mono text-slate-900 dark:text-white font-bold tabular-nums">
                      {history.length} / 100 rows
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold block mb-1">
                      Target Table
                    </label>
                    <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-2.5 border border-slate-200 dark:border-white/5 text-xs font-mono text-slate-800 dark:text-gray-300 flex items-center gap-1.5">
                      <Database size={13} className="text-emerald-600 dark:text-emerald-400" />
                      <span>public.telemetry</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================
            INFORMATION VIEW
            ============================================ */}
        {activePage === 'information' && (
          <div className="space-y-6">
            <div className="glass rounded-3xl p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
                About AERION
              </h3>
              <p className="text-sm text-slate-700 dark:text-gray-300 leading-relaxed mb-5">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">AERION</span>{' '}
                is a hybrid three-source energy harvesting monitoring architecture built on the
                ESP32 DevKit V1. It aggregates electrical output from Photovoltaic{' '}
                <span className="font-semibold">Solar</span>, Thermoelectric{' '}
                <span className="font-semibold">TEC Generator</span>, and Electrochemical{' '}
                <span className="font-semibold">ION Bridge</span> (ionic-engineered cellulose)
                stages into a Li-ion 1S storage rail (<span className="font-mono">Rel BAT+</span>)
                with real-time Supabase WebSocket telemetry.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl p-4 border border-slate-200 dark:border-white/5 text-center">
                  <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 mb-1 font-bold">
                    Platform
                  </p>
                  <p className="text-sm font-mono text-slate-900 dark:text-white font-bold">
                    ESP32 DevKit V1
                  </p>
                </div>
                <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl p-4 border border-slate-200 dark:border-white/5 text-center">
                  <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 mb-1 font-bold">
                    Sources
                  </p>
                  <p className="text-sm font-mono text-slate-900 dark:text-white font-bold">
                    SOL · TEC · ION
                  </p>
                </div>
                <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl p-4 border border-slate-200 dark:border-white/5 text-center">
                  <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 mb-1 font-bold">
                    Active Device
                  </p>
                  <p className="text-sm font-mono text-slate-900 dark:text-white font-bold truncate">
                    {deviceId ?? 'ESP32_MULTISOURCE'}
                  </p>
                </div>
                <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl p-4 border border-slate-200 dark:border-white/5 text-center">
                  <p className="text-[10px] font-mono uppercase text-slate-600 dark:text-gray-400 mb-1 font-bold">
                    Protocol
                  </p>
                  <p className="text-sm font-mono text-slate-900 dark:text-white font-bold">
                    Supabase Realtime
                  </p>
                </div>
              </div>
            </div>

            <div className="glass rounded-3xl p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                Sensor Configuration
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-white/5 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    Solar Power Sensor
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    INA219 #1 (I2C 0x40 · Pre-TP4056)
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-white/5 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    TEC Power Sensor
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    INA219 #2 (I2C 0x41 · Post-MT3608 #1)
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-white/5 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    ION Bridge Power Sensor
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    INA219 #3 (I2C 0x44 · Post-MT3608 #2)
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-white/5 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    Local Display &amp; I2C Bus
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    OLED 128x64 (I2C 0x3C · SDA GPIO21, SCL GPIO22 @ 100 kHz)
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-white/5 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    Battery Overvoltage / Reverse Warn
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    4.22 V / -0.8 mA
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 gap-4">
                  <span className="text-sm text-slate-700 dark:text-gray-300">
                    Sampling / Cloud Upload Interval
                  </span>
                  <span className="text-sm font-mono text-slate-900 dark:text-white font-medium text-right">
                    200 ms / 5000 ms
                  </span>
                </div>
              </div>
            </div>

            <div className="glass rounded-3xl p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                Supabase Schema Reference
              </h3>
              <pre className="bg-[#0f172a] text-emerald-400 rounded-xl p-4 text-xs font-mono overflow-x-auto shadow-md">
                {SCHEMA_SQL}
              </pre>
            </div>
          </div>
        )}
      </main>

      <DetailModal
        isOpen={modalType !== null}
        type={modalType}
        onClose={closeModal}
        stats={stats}
        latest={latestData}
        historyCount={history.length}
      />
    </>
  );
}
