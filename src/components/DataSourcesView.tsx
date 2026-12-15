import React from 'react';
import {
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Trash2,
  Upload,
} from 'lucide-react';
import { Dataset } from '../types/sales';
import { formatCurrency, formatNumber, getDateBounds } from '../utils/analytics';
import { exportRecordsToCsv, exportRecordsToExcel } from '../utils/dataParser';

interface DataSourcesViewProps {
  datasets: Dataset[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  onDeleteDataset: (id: string) => void;
  onOpenImport: () => void;
}

export const DataSourcesView: React.FC<DataSourcesViewProps> = ({
  datasets,
  activeDatasetId,
  onSelectDataset,
  onDeleteDataset,
  onOpenImport,
}) => {
  const sampleSubset = datasets[0]?.records.slice(0, 80) ?? [];

  return (
    <div className="space-y-5">
      {/* Header action banner */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-950">
            Connected Data Sources
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Switch between warehouse database tables, upload Excel/CSV spreadsheets, or connect a
            live JSON/CSV endpoint.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportRecordsToExcel(sampleSubset, 'meridian_sample_template.xlsx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Template .xlsx
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Excel / CSV / API
          </button>
        </div>
      </section>

      {/* Dataset List */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="divide-y divide-slate-200/80">
          {datasets.map((ds) => {
            const isActive = ds.id === activeDatasetId;
            const totalRev = ds.records.reduce((s, r) => s + r.revenue, 0);
            const bounds = getDateBounds(ds.records);
            const SourceIcon =
              ds.sourceType === 'database'
                ? Database
                : ds.sourceType === 'endpoint'
                  ? Globe
                  : FileSpreadsheet;

            return (
              <div
                key={ds.id}
                className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-5 sm:px-6 py-4 transition-colors ${
                  isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isActive
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <SourceIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-950 truncate">
                        {ds.name}
                      </h3>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 whitespace-nowrap">
                          <Check className="h-3.5 w-3.5" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{ds.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>{ds.sourceType.toUpperCase()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatNumber(ds.records.length)} rows</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatCurrency(totalRev, true)} total sales</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {bounds.minDate} to {bounds.maxDate}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-12 lg:pl-0">
                  <button
                    type="button"
                    onClick={() => exportRecordsToCsv(ds.records, `${ds.id}.csv`)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    Download CSV
                  </button>
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectDataset(ds.id)}
                      className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      Load Dataset
                    </button>
                  )}
                  {!ds.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteDataset(ds.id)}
                      aria-label={`Remove ${ds.name}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
