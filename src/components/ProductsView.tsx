import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpDown, Search } from 'lucide-react';
import { DimensionBreakdown, ProductPerformance } from '../types/sales';
import { formatCurrency, formatNumber, formatPercent } from '../utils/analytics';

interface ProductsViewProps {
  products: ProductPerformance[];
  categories: DimensionBreakdown[];
  selectedProduct: string | null;
  onSelectProduct: (product: string | null) => void;
  onToggleCategory: (category: string) => void;
}

type SortKey = 'revenue' | 'profit' | 'marginPct' | 'units' | 'growthPct' | 'revenueSharePct';

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  categories,
  selectedProduct,
  onSelectProduct,
  onToggleCategory,
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | 'A' | 'B' | 'C'>('all');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('revenue');
  const [sortAsc, setSortAsc] = useState(false);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (tierFilter !== 'all' && p.abcTier !== tierFilter) return false;
        if (q && !`${p.product} ${p.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const av = a[sortKey] ?? -999999;
        const bv = b[sortKey] ?? -999999;
        return sortAsc ? av - bv : bv - av;
      });
  }, [products, tierFilter, query, sortKey, sortAsc]);

  return (
    <div className="space-y-5">
      {/* Category Revenue vs Gross Margin Chart */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Category Revenue vs. Gross Margin
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Compare sales scale (bars) against profitability % (line) · click any category bar to filter
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8]" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" />
              Gross Margin %
            </span>
          </div>
        </div>

        <div className="mt-4 h-[260px] w-full">
          {categories.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              No category data available for current selection.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={categories}
                margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                onClick={(state) => {
                  const name = state?.activeLabel;
                  if (name) onToggleCategory(String(name));
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#334155' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="rev"
                  tickFormatter={(v: number) => formatCurrency(v, true)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={74}
                />
                <YAxis
                  yAxisId="margin"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as DimensionBreakdown;
                    return (
                      <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm">
                        <div className="font-semibold text-slate-900 mb-1">{item.name}</div>
                        <div className="space-y-0.5 font-mono tabular-nums">
                          <div>Revenue: {formatCurrency(item.revenue)}</div>
                          <div>Net Profit: {formatCurrency(item.profit)}</div>
                          <div>Gross Margin: {item.marginPct.toFixed(1)}%</div>
                          <div>Units Sold: {formatNumber(item.units)}</div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  yAxisId="rev"
                  dataKey="revenue"
                  fill="#1D4ED8"
                  fillOpacity={0.86}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                />
                <Line
                  yAxisId="margin"
                  type="monotone"
                  dataKey="marginPct"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0F766E', strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Product Leaderboard & Pareto ABC Table */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-5 sm:px-6 py-4 border-b border-slate-200/80">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Product Performance & ABC Classification
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tier A = top 70% cumulative revenue · Tier B = next 20% · Tier C = remaining 10%
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products..."
                className="w-44 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
              {(
                [
                  { id: 'all', label: 'All Tiers' },
                  { id: 'A', label: 'Tier A' },
                  { id: 'B', label: 'Tier B' },
                  { id: 'C', label: 'Tier C' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTierFilter(t.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-2.5 font-medium">Product</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">ABC</th>
                <th className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('units')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Units
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('revenue')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Revenue
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('profit')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Net Profit
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('marginPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Margin
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('revenueSharePct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Share
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-5 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('growthPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Period Growth
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                visibleProducts.map((p) => {
                  const isSelected = selectedProduct === p.product;
                  return (
                    <tr
                      key={p.product}
                      onClick={() => onSelectProduct(isSelected ? null : p.product)}
                      className={`h-10 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="px-5 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {p.product}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{p.category}</td>
                      <td className="px-3 py-2 font-mono font-medium text-slate-700 whitespace-nowrap">
                        Tier {p.abcTier}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatNumber(p.units)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-medium text-slate-950 tabular-nums whitespace-nowrap">
                        {formatCurrency(p.revenue)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(p.profit)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {p.marginPct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {p.revenueSharePct.toFixed(1)}%
                      </td>
                      <td
                        className={`px-5 py-2 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                          p.growthPct === null
                            ? 'text-slate-400'
                            : p.growthPct >= 0
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {p.growthPct === null ? '—' : formatPercent(p.growthPct, true)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
