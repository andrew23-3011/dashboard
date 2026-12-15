import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { KpiMetric } from '../types/sales';

interface KpiStripProps {
  metrics: KpiMetric[];
}

const MiniSparkline: React.FC<{ data: number[]; positive: boolean }> = ({ data, positive }) => {
  if (data.length < 2) return null;
  const width = 76;
  const height = 24;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={positive ? '#1D4ED8' : '#DC2626'}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

export const KpiStrip: React.FC<KpiStripProps> = ({ metrics }) => {
  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 rounded-xl border border-slate-200/90 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80"
    >
      {metrics.map((metric) => {
        const hasDelta = metric.deltaPercent !== null;
        const isUp = (metric.deltaPercent ?? 0) > 0;
        const isDown = (metric.deltaPercent ?? 0) < 0;

        return (
          <div key={metric.label} className="p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">{metric.label}</span>
              <MiniSparkline data={metric.sparkline} positive={!isDown} />
            </div>

            <div>
              <div className="font-display text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                {metric.formatted}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                {hasDelta ? (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono font-medium tabular-nums ${
                      isUp
                        ? 'text-emerald-700'
                        : isDown
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {isUp ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : isDown ? (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" />
                    )}
                    {isUp ? '+' : ''}
                    {metric.deltaPercent?.toFixed(1)}%
                  </span>
                ) : (
                  <span className="font-mono text-slate-400">—</span>
                )}
                <span className="text-slate-400">{metric.deltaLabel}</span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-500 tabular-nums">
              {metric.secondaryText}
            </div>
          </div>
        );
      })}
    </section>
  );
};
