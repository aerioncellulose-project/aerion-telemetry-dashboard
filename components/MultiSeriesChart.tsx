'use client';

import { fmtNum } from '@/lib/format';

// ============================================================================
//  MultiSeriesChart - Pure SVG multi-series line chart for 3-source telemetry
//  Handles null gaps by splitting polylines cleanly without plotting as zero.
// ============================================================================

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
}

interface MultiSeriesChartProps {
  title: string;
  series: ChartSeries[];
  unit: string;
  onClick?: () => void;
}

export default function MultiSeriesChart({
  title,
  series,
  unit,
  onClick,
}: MultiSeriesChartProps) {
  const allValid = series.flatMap((s) =>
    s.values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  );

  const hasData = allValid.length > 0;
  const rawMin = hasData ? Math.min(...allValid) : 0;
  const rawMax = hasData ? Math.max(...allValid) : 1;
  const yMin = Math.min(0, rawMin);
  const yMax = rawMax > yMin ? rawMax * 1.1 : yMin + 1;
  const yRange = yMax - yMin;
  const yMid = yMin + yRange / 2;

  const mapY = (val: number) => {
    const ratio = (val - yMin) / yRange;
    return 37 - ratio * 34;
  };

  const maxLen = Math.max(1, ...series.map((s) => s.values.length));

  const buildSegments = (values: (number | null)[]) => {
    const segments: string[] = [];
    let current: string[] = [];
    const denom = Math.max(1, values.length - 1);

    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (typeof v === 'number' && Number.isFinite(v)) {
        const x = values.length === 1 ? 50 : (i / denom) * 100;
        const y = mapY(v);
        current.push(`${x.toFixed(2)},${y.toFixed(2)}`);
      } else if (current.length > 0) {
        if (current.length >= 2) {
          segments.push(current.join(' '));
        }
        current = [];
      }
    }
    if (current.length >= 2) {
      segments.push(current.join(' '));
    }
    return segments;
  };

  const singlePoints = (values: (number | null)[]) => {
    const pts: { x: number; y: number }[] = [];
    const denom = Math.max(1, values.length - 1);
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      const prevOk =
        i > 0 && typeof values[i - 1] === 'number' && Number.isFinite(values[i - 1]);
      const nextOk =
        i < values.length - 1 &&
        typeof values[i + 1] === 'number' &&
        Number.isFinite(values[i + 1]);
      if (!prevOk && !nextOk) {
        const x = values.length === 1 ? 50 : (i / denom) * 100;
        pts.push({ x, y: mapY(v) });
      }
    }
    return pts;
  };

  return (
    <div
      className="glass glass-interactive rounded-3xl p-6 flex flex-col flex-grow"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick?.();
      }}
    >
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
        <div>
          <h3 className="text-[10px] font-mono uppercase tracking-widest text-slate-600 dark:text-gray-400 font-bold">
            {title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-gray-300 font-normal mt-1">
            Click to view detailed statistics (Min, Max, Avg)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {series.map((s) => {
            const lastVal = s.values.length > 0 ? s.values[s.values.length - 1] : null;
            return (
              <div key={s.key} className="flex items-center gap-1.5 text-xs font-mono">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-slate-600 dark:text-gray-400">{s.label}:</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {fmtNum(lastVal, 2)} {unit}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-[300px] w-full relative flex-grow">
        {!hasData ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono uppercase tracking-widest text-slate-500 dark:text-gray-500">
            Waiting for telemetry...
          </div>
        ) : (
          <>
            <div className="absolute left-0 top-1 bottom-1 flex flex-col justify-between pointer-events-none z-10 text-[10px] font-mono tabular-nums text-slate-500 dark:text-gray-500">
              <span>{yMax.toFixed(1)}</span>
              <span>{yMid.toFixed(1)}</span>
              <span>{yMin.toFixed(1)}</span>
            </div>

            <svg
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              className="w-full h-full pl-10"
              aria-label={`${title} (${maxLen} samples)`}
            >
              <line
                x1="0"
                y1="3"
                x2="100"
                y2="3"
                stroke="currentColor"
                className="text-slate-300/60 dark:text-white/10"
                strokeWidth="0.5"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1="20"
                x2="100"
                y2="20"
                stroke="currentColor"
                className="text-slate-300/60 dark:text-white/10"
                strokeWidth="0.5"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1="37"
                x2="100"
                y2="37"
                stroke="currentColor"
                className="text-slate-300/60 dark:text-white/10"
                strokeWidth="0.5"
                vectorEffect="non-scaling-stroke"
              />

              {series.map((s) => {
                const segs = buildSegments(s.values);
                const singles = singlePoints(s.values);
                return (
                  <g key={s.key}>
                    {segs.map((points, idx) => (
                      <polyline
                        key={`${s.key}-seg-${idx}`}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                        points={points}
                      />
                    ))}
                    {singles.map((pt, idx) => (
                      <circle
                        key={`${s.key}-pt-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r="0.9"
                        fill={s.color}
                      />
                    ))}
                  </g>
                );
              })}
            </svg>
          </>
        )}
      </div>
    </div>
  );
}
