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
  ShieldCheck,
  ShieldAlert,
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
import BackgroundOrbs from '@/components/BackgroundOrbs';
import DoodleBackground from '@/components/DoodleBackground';
import Navbar from '@/components/Navbar';
import StatCard from '@/components/StatCard';
import RollingOdometer from '@/components/RollingOdometer';
import CandlestickChart from '@/components/CandlestickChart';
import MultiSeriesChart from '@/components/MultiSeriesChart';
import DetailModal from '@/components/DetailModal';

// ============================================================================
//  AERION Command Center - Main Dashboard Page (Stage 2: Dashboard & Energy)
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
    lastPacketAt,
    now,
    isStale,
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
      subtitle: 'About AERION and technical documentation',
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

        {/* DASHBOARD VIEW */}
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

        {/* ENERGY VIEW */}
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

        {/* SOURCES VIEW (Completed in Stage 3) */}
        {activePage === 'sources' && (
          <div className="glass rounded-3xl p-6 text-sm font-mono text-slate-600 dark:text-gray-400">
            Multi-source diagnostics panel loading...
          </div>
        )}

        {/* SETTINGS VIEW */}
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
                  className={`relative rounded-2xl p-4 border text-left transition-all duration-300 flex flex-col justify-between ${
                    theme === 'dark'
                      ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-slate-400'
                  }`}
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
                  className={`relative rounded-2xl p-4 border text-left transition-all duration-300 flex flex-col justify-between ${
                    theme === 'light'
                      ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-slate-400'
                  }`}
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
              <div className="bg-slate-100/90 dark:bg-white/5 rounded-xl px-4 py-3 border border-slate-200 dark:border-white/5 text-sm font-mono">
                <span
                  className={
                    connectionStatus === 'connected'
                      ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'text-red-500 font-bold'
                  }
                >
                  {connectionStatus.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* INFORMATION VIEW (Completed in Stage 3) */}
        {activePage === 'information' && (
          <div className="glass rounded-3xl p-6 text-sm font-mono text-slate-600 dark:text-gray-400">
            System information panel loading...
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
