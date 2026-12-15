import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DimensionBreakdown, ProductPerformance } from '../types/sales';
import { formatCurrency, formatNumber } from '../utils/analytics';

interface OverviewChartsProps {
  products: ProductPerformance[];
  selectedProduct: string | null;
  onSelectProduct: (product: string | null) => void;
  regions: DimensionBreakdown[];
  channels: DimensionBreakdown[];
  categories: DimensionBreakdown[];
  segments: DimensionBreakdown[];
  activeRegions: string[];
  activeChannels: string[];
  activeCategories: string[];
  activeSegments: string[];
  onToggleDimension: (
    field: 'regions' | 'channels' | 'categories' | 'segments',
    value: string
  ) => void;
  onOpenAllProducts: () => void;
}

type DimensionTab = 'regions' | 'channels' | 'categories' | 'segments';

const BAR_PALETTE = ['#1D4ED8', '#0F766E', '#334155', '#D97706', '#6366F1', '#0891B2'];

export const OverviewCharts: React.FC<OverviewChartsProps> = ({
  products,
  selectedProduct,
  onSelectProduct,
  regions,
  channels,
  categories,
  segments,
  activeRegions,
  activeChannels,
  activeCategories,
  activeSegments,
  onToggleDimension,
  onOpenAllProducts,
}) => {
  const [dimTab, setDimTab] = useState<DimensionTab>('regions');

  const topProducts = products.slice(0, 7);
  const maxProductRev = topProducts[0]?.revenue || 1;

  const activeDimData =
    dimTab === 'regions'
      ? regions
      : dimTab === 'channels'
        ? channels
        : dimTab === 'categories'
          ? categories
          : segments;

  const activeDimSelection =
    dimTab === 'regions'
      ? activeRegions
      : dimTab === 'channels'
        ? activeChannels
        : dimTab === 'categories'
          ? activeCategories
          : activeSegments;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Top-Performing Products */}
      <section className="xl:col-span-7 flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Top-Performing Products
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ranked by net revenue · click a row to filter dashboard
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAllProducts}
            className="text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View all ({products.length})
          </button>
        </div>

        {topProducts.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-12 text-sm text-slate-500">
            No products match the active slicers.
          </div>
        ) : (
          <div className="mt-2 flex-1 divide-y divide-slate-100">
            {topProducts.map((item, idx) => {
              const isSelected = selectedProduct === item.product;
              const barPct = Math.max(4, (item.revenue / maxProductRev) * 100);
              return (
                <button
                  key={item.product}
                  type="button"
                  onClick={() => onSelectProduct(isSelected ? null : item.product)}
                  className={`group flex w-full flex-col gap-1.5 py-3 px-2 -mx-2 rounded-lg text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="font-mono text-xs text-slate-400 tabular-nums w-4 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-sm font-medium truncate ${
                          isSelected ? 'text-blue-800' : 'text-slate-900 group-hover:text-blue-700'
                        }`}
                      >
                        {item.product}
                      </span>
                      <span className="hidden sm:inline text-xs text-slate-400 shrink-0">
                        {item.category}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-4 font-mono text-xs tabular-nums shrink-0">
                      <span className="text-slate-500 hidden sm:inline">
                        {formatNumber(item.units)} units
                      </span>
                      <span className="text-slate-600 w-12 text-right">
                        {item.marginPct.toFixed(1)}%
                      </span>
                      <span className="font-semibold text-slate-950 w-24 text-right whitespace-nowrap">
                        {formatCurrency(item.revenue, item.revenue >= 100_000)}
                      </span>
                    </div>
                  </div>

                  {/* Proportional revenue track */}
                  <div className="flex items-center gap-3 pl-6">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-opacity ${
                          isSelected ? 'bg-blue-700' : 'bg-slate-800/80 group-hover:bg-blue-700'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums w-10 text-right">
                      {item.revenueSharePct.toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Regional / Channel / Category / Segment Mix */}
      <section className="xl:col-span-5 flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Revenue Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any segment below to slice the dashboard
            </p>
          </div>

          <div className="inline-flex w-fit items-center rounded-lg bg-slate-100 p-0.5">
            {(
              [
                { id: 'regions', label: 'Region' },
                { id: 'channels', label: 'Channel' },
                { id: 'categories', label: 'Category' },
                { id: 'segments', label: 'Segment' },
              ] as { id: DimensionTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDimTab(t.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  dimTab === t.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {activeDimData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-12 text-sm text-slate-500">
            No distribution data for current selection.
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeDimData}
                  layout="vertical"
                  margin={{ top: 0, right: 14, left: 0, bottom: 0 }}
                >
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => formatCurrency(v, true)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={104}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as DimensionBreakdown;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
                          <div className="font-semibold text-slate-900 mb-1">{d.name}</div>
                          <div className="space-y-0.5 font-mono tabular-nums">
                            <div>Revenue: {formatCurrency(d.revenue)}</div>
                            <div>Share: {d.sharePct.toFixed(1)}%</div>
                            <div>Margin: {d.marginPct.toFixed(1)}%</div>
                            <div>Orders: {formatNumber(d.orders)}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                    onClick={(data) => {
                      if (data?.name) onToggleDimension(dimTab, String(data.name));
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {activeDimData.map((entry, idx) => {
                      const isActive =
                        activeDimSelection.length === 0 || activeDimSelection.includes(entry.name);
                      return (
                        <Cell
                          key={entry.name}
                          fill={BAR_PALETTE[idx % BAR_PALETTE.length]}
                          fillOpacity={isActive ? 0.9 : 0.28}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Clean tabular summary rows */}
            <div className="border-t border-slate-100 pt-3 divide-y divide-slate-100">
              {activeDimData.map((item, idx) => {
                const isSelected = activeDimSelection.includes(item.name);
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => onToggleDimension(dimTab, item.name)}
                    className={`flex w-full items-center justify-between py-2 px-1.5 -mx-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-xs shrink-0"
                        style={{ backgroundColor: BAR_PALETTE[idx % BAR_PALETTE.length] }}
                      />
                      <span
                        className={`truncate ${
                          isSelected ? 'font-semibold text-blue-800' : 'text-slate-700'
                        }`}
                      >
                        {item.name}
                      </span>
                    </span>
                    <span className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                      <span className="text-slate-500">{item.marginPct.toFixed(1)}% margin</span>
                      <span className="font-medium text-slate-900 w-12 text-right">
                        {item.sharePct.toFixed(1)}%
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
