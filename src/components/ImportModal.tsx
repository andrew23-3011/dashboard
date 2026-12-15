import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Upload,
  X,
} from 'lucide-react';
import { ColumnMapping, Dataset, SourceType } from '../types/sales';
import {
  exportRecordsToCsv,
  exportRecordsToExcel,
  inferColumnMapping,
  normalizeRowsToSalesRecords,
  ParsedRawTable,
  parseRemoteEndpoint,
  parseUploadedFile,
} from '../utils/dataParser';
import { BUILT_IN_DATABASES } from '../data/sampleDatabases';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportDataset: (dataset: Dataset) => void;
  onSelectBuiltIn: (datasetId: string) => void;
}

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; required?: boolean }[] = [
  { key: 'date', label: 'Order Date', required: true },
  { key: 'product', label: 'Product / SKU', required: true },
  { key: 'revenue', label: 'Revenue / Sales (₹)', required: true },
  { key: 'category', label: 'Category' },
  { key: 'region', label: 'Region / Zone / State' },
  { key: 'channel', label: 'Sales Channel' },
  { key: 'segment', label: 'Segment' },
  { key: 'units', label: 'Units / Qty' },
  { key: 'cost', label: 'Cost / COGS (₹)' },
  { key: 'discount', label: 'Discount' },
  { key: 'customer', label: 'Customer / Party' },
];

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  onClose,
  onImportDataset,
  onSelectBuiltIn,
}) => {
  const [tab, setTab] = useState<'file' | 'database'>('file');
  const [parsed, setParsed] = useState<ParsedRawTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [datasetName, setDatasetName] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('excel');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const resetState = () => {
    setParsed(null);
    setMapping(null);
    setDatasetName('');
    setError(null);
    setLoading(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const table = await parseUploadedFile(file);
      const inferred = inferColumnMapping(table.headers);
      const ext = file.name.toLowerCase();
      setSourceType(ext.endsWith('.csv') ? 'csv' : ext.endsWith('.json') ? 'json' : 'excel');
      setParsed(table);
      setMapping(inferred);
      setDatasetName(file.name.replace(/\.(xlsx|xls|csv|json)$/i, ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse the selected file.');
    } finally {
      setLoading(false);
    }
  };

  const handleEndpointConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const table = await parseRemoteEndpoint(endpointUrl);
      const inferred = inferColumnMapping(table.headers);
      setSourceType('endpoint');
      setParsed(table);
      setMapping(inferred);
      setDatasetName('Remote Endpoint Dataset');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the endpoint. Check CORS headers and URL format.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (!parsed || !mapping) return;
    if (!mapping.revenue) {
      setError('Please map a Revenue / Sales column before importing.');
      return;
    }
    const records = normalizeRowsToSalesRecords(parsed.rows, mapping, 'USR');
    if (records.length === 0) {
      setError('No valid sales rows could be extracted with the current column mapping.');
      return;
    }

    const newDataset: Dataset = {
      id: `custom-${Date.now()}`,
      name: datasetName.trim() || parsed.fileName,
      description: `Imported ${records.length.toLocaleString()} transactions from ${parsed.fileName}.`,
      sourceType,
      sourceDetail: parsed.fileName,
      importedAt: new Date().toISOString().slice(0, 10),
      records,
    };

    onImportDataset(newDataset);
    handleClose();
  };

  const sampleRecords = BUILT_IN_DATABASES[0].records.slice(0, 60);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="import-modal-title" className="font-display text-base font-semibold text-slate-900">
              Import Sales & Revenue Data
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload Excel, CSV, or JSON files, or connect a database source.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        {!parsed && (
          <div className="border-b border-slate-200 px-6 pt-3">
            <div className="flex gap-6">
              <button
                type="button"
                onClick={() => {
                  setTab('file');
                  setError(null);
                }}
                className={`border-b-2 pb-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'file'
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Excel, CSV & JSON Upload
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('database');
                  setError(null);
                }}
                className={`border-b-2 pb-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'database'
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Database & API Connector
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {parsed && mapping ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Parsed {parsed.rows.length.toLocaleString()} rows · {parsed.headers.length} columns detected
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">{parsed.fileName}</p>
                </div>
                <button
                  type="button"
                  onClick={resetState}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  Choose another file
                </button>
              </div>

              <div>
                <label htmlFor="import-dataset-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Dataset Name
                </label>
                <input
                  id="import-dataset-name"
                  type="text"
                  value={datasetName}
                  onChange={(e) => setDatasetName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  placeholder="e.g. FY2025-26 India Regional Sales"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-900">Column Mapping</span>
                  <span className="text-xs text-slate-500">Auto-matched from file headers</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {MAPPING_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {field.label}
                        {field.required && <span className="text-rose-600"> *</span>}
                      </label>
                      <select
                        value={mapping[field.key]}
                        onChange={(e) =>
                          setMapping((prev) =>
                            prev ? { ...prev, [field.key]: e.target.value } : prev
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="">Not mapped</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick 4-row data preview */}
              <div>
                <p className="text-xs font-semibold text-slate-900 mb-2">Preview (first 4 rows)</p>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        {parsed.headers.slice(0, 6).map((h) => (
                          <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsed.rows.slice(0, 4).map((row, idx) => (
                        <tr key={idx}>
                          {parsed.headers.slice(0, 6).map((h) => (
                            <td
                              key={h}
                              className="px-3 py-1.5 text-slate-700 whitespace-nowrap max-w-[160px] truncate tabular-nums"
                            >
                              {String(row[h] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : tab === 'file' ? (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 mb-3">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {loading ? 'Reading file...' : 'Drop an Excel, CSV, or JSON file here'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports .xlsx, .xls, .csv, and .json sales tables up to 50,000 rows
                </p>
                <button
                  type="button"
                  className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Browse local files
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) processFile(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-600">
                  Need a ready-to-import template? Download sample data to test spreadsheet uploads.
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportRecordsToExcel(sampleRecords, 'sample_sales_data.xlsx')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                    Sample .xlsx
                  </button>
                  <button
                    type="button"
                    onClick={() => exportRecordsToCsv(sampleRecords, 'sample_sales_data.csv')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-500" />
                    Sample .csv
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Sample Warehouse Databases */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
                  Warehouse Database Connections
                </h3>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {BUILT_IN_DATABASES.map((db) => (
                    <div
                      key={db.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Database className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {db.name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{db.description}</p>
                        <p className="mt-1 font-mono text-[11px] text-slate-400 truncate">
                          {db.sourceDetail} · {db.records.length} rows
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBuiltIn(db.id);
                          handleClose();
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Load table
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Remote JSON/CSV Database Endpoint */}
              <form onSubmit={handleEndpointConnect} className="border-t border-slate-200 pt-5">
                <label
                  htmlFor="remote-endpoint-url"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-1"
                >
                  <Globe className="h-3.5 w-3.5 text-slate-500" />
                  Connect Live JSON or CSV Endpoint
                </label>
                <p className="text-xs text-slate-500 mb-3">
                  Fetch sales rows directly from a public REST endpoint, Google Sheets CSV export link, or BI data feed.
                </p>
                <div className="flex gap-2">
                  <input
                    id="remote-endpoint-url"
                    type="url"
                    required
                    value={endpointUrl}
                    onChange={(e) => setEndpointUrl(e.target.value)}
                    placeholder="https://example.com/api/sales.json"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {loading ? 'Fetching...' : 'Fetch Data'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer for confirmation step */}
        {parsed && mapping && (
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              Import {parsed.rows.length.toLocaleString()} Rows
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
