import React, { useMemo } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TimeGranularity, TimeSeriesPoint, TrendMode } from '../types/sales';
import { formatCurrency, formatNumber } from '../utils/analytics';

interface RevenueTrendChartProps {
  data: TimeSeriesPoint[];
  categories: string[];
  granularity: TimeGranularity;
  onChangeGranularity: (g: TimeGranularity) => void;
  mode: TrendMode;
  onChangeMode: (m: TrendMode) => void;
  selectedPeriod: string | null;
  onSelectPeriod: (periodKey: string | null) => void;
}

const CATEGORY_COLORS = ['#1D4ED8', '#0F766E', '#475569', '#D97706', '#6366F1', '#0891B2'];

export const RevenueTrendChart: React.FC<RevenueTrendChartProps> = ({
  data,
  categories,
  granularity,
  onChangeGranularity,
  mode,
  onChangeMode,
  selectedPeriod,
  onSelectPeriod,
}) => {
  const chartRows = useMemo(() => {
    return data.map((point) => ({
      ...point,
      ...point.byCategory,
    }));
  }, [data]);

  const topCategories = useMemo(() => categories.slice(0, 6), [categories]);

  const handleChartClick = (state: { activeLabel?: string | number; activeTooltipIndex?: number | string | null }) => {
    let clickedPoint: TimeSeriesPoint | undefined;
    if (typeof state?.activeTooltipIndex === 'number') {
      clickedPoint = data[state.activeTooltipIndex];
    } else if (state?.activeLabel !== undefined) {
      clickedPoint = data.find((d) => d.label === String(state.activeLabel));
    }
    if (!clickedPoint) return;
    onSelectPeriod(selectedPeriod === clickedPoint.periodKey ? null : clickedPoint.periodKey);
  };

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
      {/* Header + Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-100">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-950">
            Revenue & Profit Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any period on the chart to cross-filter KPIs, products, and transactions
            {selectedPeriod ? ` · Filtered to ${selectedPeriod}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric mode segmented buttons */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
            {(
              [
                { id: 'revenue_profit', label: 'Revenue & Profit' },
                { id: 'by_category', label: 'By Category' },
                { id: 'cumulative', label: 'Cumulative' },
              ] as { id: TrendMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMode(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Granularity segmented buttons */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
            {(
              [
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'quarterly', label: 'Quarterly' },
              ] as { id: TimeGranularity; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onChangeGranularity(g.id);
                  onSelectPeriod(null);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  granularity === g.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inline series legend */}
      <div className="mt-4 mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
        {mode === 'revenue_profit' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8]" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" />
              Net Profit
            </span>
          </>
        )}
        {mode === 'by_category' &&
          topCategories.map((cat, idx) => (
            <span key={cat} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
              />
              {cat}
            </span>
          ))}
        {mode === 'cumulative' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8]" />
            Cumulative Revenue
          </span>
        )}
      </div>

      {/* Chart Area */}
      <div className="h-[320px] w-full">
        {chartRows.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            No transactions match the current filter selection.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartRows}
              margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              onClick={handleChartClick}
              style={{ cursor: 'pointer' }}
            >
              <defs>
                <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
                minTickGap={18}
              />
              <YAxis
                tickFormatter={(v: number) => formatCurrency(v, true)}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={74}
              />
              <Tooltip
                cursor={{ fill: 'rgba(226, 232, 240, 0.45)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as TimeSeriesPoint;
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm">
                      <div className="font-semibold text-slate-900 mb-1.5">
                        {pt.label} · {formatNumber(pt.orders)} orders
                      </div>
                      <div className="space-y-1 font-mono tabular-nums">
                        <div className="flex items-center justify-between gap-5">
                          <span className="font-sans text-slate-500">Revenue</span>
                          <span className="font-medium text-slate-950">
                            {formatCurrency(pt.revenue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-5">
                          <span className="font-sans text-slate-500">Net Profit</span>
                          <span className="font-medium text-emerald-700">
                            {formatCurrency(pt.profit)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-5">
                          <span className="font-sans text-slate-500">Gross Margin</span>
                          <span className="text-slate-700">{pt.marginPct.toFixed(1)}%</span>
                        </div>
                        {mode === 'cumulative' && (
                          <div className="flex items-center justify-between gap-5 border-t border-slate-100 pt-1">
                            <span className="font-sans text-slate-500">Cumulative</span>
                            <span className="font-medium text-blue-700">
                              {formatCurrency(pt.cumulativeRevenue)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }}
              />

              {mode === 'revenue_profit' && (
                <>
                  <Bar
                    dataKey="revenue"
                    name="Revenue"
                    fill="#1D4ED8"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={32}
                    fillOpacity={0.88}
                  />
                  <Line
                    type="monotone"
                    dataKey="profit"
                    name="Net Profit"
                    stroke="#0F766E"
                    strokeWidth={2.25}
                    dot={{ r: 2.5, fill: '#0F766E', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#0F766E' }}
                  />
                </>
              )}

              {mode === 'by_category' &&
                topCategories.map((cat, idx) => (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    stackId="cat"
                    fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    maxBarSize={34}
                    radius={idx === topCategories.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}

              {mode === 'cumulative' && (
                <Area
                  type="monotone"
                  dataKey="cumulativeRevenue"
                  name="Cumulative Revenue"
                  stroke="#1D4ED8"
                  strokeWidth={2.25}
                  fill="url(#revAreaGrad)"
                  activeDot={{ r: 5, fill: '#1D4ED8' }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
};
