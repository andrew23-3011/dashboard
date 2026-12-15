import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { SalesRecord } from '../types/sales';
import { formatCurrency, formatNumber } from '../utils/analytics';
import { exportRecordsToCsv, exportRecordsToExcel } from '../utils/dataParser';

interface DataExplorerViewProps {
  records: SalesRecord[];
  datasetName: string;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  sqlFilter: string;
  onChangeSqlFilter: (expr: string) => void;
  sqlError: string | null;
}

type SortField = 'date' | 'product' | 'category' | 'region' | 'units' | 'revenue' | 'profit';

const PAGE_SIZE = 25;

const SAMPLE_QUERIES = [
  "region = 'West India' AND revenue > 150000",
  "channel = 'Direct D2C' AND units >= 4",
  'margin < 40 AND revenue > 100000',
];

export const DataExplorerView: React.FC<DataExplorerViewProps> = ({
  records,
  datasetName,
  searchQuery,
  onChangeSearch,
  sqlFilter,
  onChangeSqlFilter,
  sqlError,
}) => {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortAsc((p) => !p);
    else {
      setSortField(field);
      setSortAsc(false);
    }
    setPage(1);
  };

  const sortedRecords = useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [records, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageSlice = sortedRecords.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const totals = useMemo(() => {
    const rev = records.reduce((s, r) => s + r.revenue, 0);
    const prof = records.reduce((s, r) => s + r.profit, 0);
    const units = records.reduce((s, r) => s + r.units, 0);
    return { rev, prof, units, margin: rev > 0 ? (prof / rev) * 100 : 0 };
  }, [records]);

  const slug = datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return (
    <div className="space-y-5">
      {/* SQL Query & Quick Search Bar */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Transaction Ledger & Query Explorer
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatNumber(records.length)} filtered rows · Total {formatCurrency(totals.rev)} ·
              Margin {totals.margin.toFixed(1)}%
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportRecordsToCsv(sortedRecords, `${slug}_filtered.csv`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => exportRecordsToExcel(sortedRecords, `${slug}_filtered.xlsx`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Live text search */}
          <div className="lg:col-span-4 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onChangeSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search order ID, product, customer..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* SQL WHERE filter expression */}
          <div className="lg:col-span-8 relative">
            <Terminal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={sqlFilter}
              onChange={(e) => {
                onChangeSqlFilter(e.target.value);
                setPage(1);
              }}
              placeholder="SQL WHERE filter, e.g. region = 'West India' AND revenue > 150000"
              className={`w-full rounded-lg border pl-8 pr-8 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:bg-white focus:outline-none ${
                sqlError
                  ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500'
                  : 'border-slate-200 bg-slate-50 focus:border-blue-600'
              }`}
            />
            {sqlFilter && (
              <button
                type="button"
                onClick={() => onChangeSqlFilter('')}
                aria-label="Clear SQL query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {sqlError ? (
          <div className="flex items-center gap-2 text-xs text-rose-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {sqlError}. Supported columns: date, product, category, region, channel, segment,
              units, revenue, cost, profit, margin, discount.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>Try query:</span>
            {SAMPLE_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  onChangeSqlFilter(q);
                  setPage(1);
                }}
                className="font-mono text-[11px] text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* High-Density Data Table */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-medium whitespace-nowrap">Order ID</th>
                <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Date
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('product')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Product
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Category
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('region')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Region
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium whitespace-nowrap">Channel</th>
                <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('units')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Units
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('revenue')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Revenue
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('profit')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Profit
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageSlice.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                    No transactions match the current filters or SQL condition.
                  </td>
                </tr>
              ) : (
                pageSlice.map((row) => {
                  const margin = row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;
                  return (
                    <tr key={row.id} className="h-10 hover:bg-slate-50/90 transition-colors">
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {row.id}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap max-w-[200px] truncate">
                        {row.product}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{row.category}</td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{row.region}</td>
                      <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{row.channel}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {row.units}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-medium text-slate-950 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.profit)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap ${
                          margin >= 40
                            ? 'text-emerald-700'
                            : margin < 25
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {margin.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {sortedRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, sortedRecords.length)} of{' '}
            {formatNumber(sortedRecords.length)} transactions
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-mono tabular-nums text-slate-500">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
