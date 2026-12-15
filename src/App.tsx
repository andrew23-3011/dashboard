import React, { useEffect, useMemo, useState } from 'react';
import { Download, Menu, RotateCcw, Upload, X } from 'lucide-react';
import { BUILT_IN_DATABASES } from './data/sampleDatabases';
import {
  ActiveView,
  Dataset,
  FilterState,
  TimeGranularity,
  TrendMode,
} from './types/sales';
import {
  buildTimeSeries,
  computeDimensionBreakdown,
  computeKpis,
  computeProductPerformance,
  filterRecords,
  formatNumber,
  generateBusinessInsights,
  getDateBounds,
  resolveDateRange,
} from './utils/analytics';
import { exportRecordsToCsv } from './utils/dataParser';
import { Sidebar } from './components/Sidebar';
import { KpiStrip } from './components/KpiStrip';
import { RevenueTrendChart } from './components/RevenueTrendChart';
import { OverviewCharts } from './components/OverviewCharts';
import { InsightsPanel } from './components/InsightsPanel';
import { ProductsView } from './components/ProductsView';
import { DataExplorerView } from './components/DataExplorerView';
import { DataSourcesView } from './components/DataSourcesView';
import { ImportModal } from './components/ImportModal';

const STORAGE_KEY = 'meridian_custom_datasets_v1';

const INITIAL_FILTERS: FilterState = {
  datePreset: 'all',
  startDate: '',
  endDate: '',
  categories: [],
  regions: [],
  channels: [],
  segments: [],
  selectedProduct: null,
  selectedPeriod: null,
  searchQuery: '',
  sqlFilter: '',
};

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Overview',
  products: 'Products & Mix',
  explorer: 'Data Explorer',
  sources: 'Data Sources',
};

function loadSavedDatasets(): Dataset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [customDatasets, setCustomDatasets] = useState<Dataset[]>(() => loadSavedDatasets());
  const [activeDatasetId, setActiveDatasetId] = useState<string>(BUILT_IN_DATABASES[0].id);
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [granularity, setGranularity] = useState<TimeGranularity>('monthly');
  const [trendMode, setTrendMode] = useState<TrendMode>('revenue_profit');
  const [importOpen, setImportOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allDatasets = useMemo(
    () => [...BUILT_IN_DATABASES, ...customDatasets],
    [customDatasets]
  );

  const activeDataset = useMemo(
    () => allDatasets.find((d) => d.id === activeDatasetId) || BUILT_IN_DATABASES[0],
    [allDatasets, activeDatasetId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customDatasets));
    } catch {
      // Ignore storage quota errors for very large uploaded spreadsheets
    }
  }, [customDatasets]);

  const dateBounds = useMemo(
    () => getDateBounds(activeDataset.records),
    [activeDataset.records]
  );

  const resolvedWindow = useMemo(
    () =>
      resolveDateRange(
        activeDataset.records,
        filters.datePreset,
        filters.startDate,
        filters.endDate
      ),
    [activeDataset.records, filters.datePreset, filters.startDate, filters.endDate]
  );

  // Dimension slicer counts across active dataset
  const slicerOptions = useMemo(() => {
    const countField = (field: 'category' | 'region' | 'channel' | 'segment') => {
      const map = new Map<string, number>();
      for (const r of activeDataset.records) {
        map.set(r[field], (map.get(r[field]) || 0) + 1);
      }
      return Array.from(map.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count);
    };

    return {
      categories: countField('category'),
      regions: countField('region'),
      channels: countField('channel'),
      segments: countField('segment'),
    };
  }, [activeDataset.records]);

  const { filtered, sqlError } = useMemo(
    () => filterRecords(activeDataset.records, filters, granularity, false),
    [activeDataset.records, filters, granularity]
  );

  // Dimension-matched records ignoring date range (for prior-period KPI comparison)
  const dimensionMatchedAllDates = useMemo(
    () => filterRecords(activeDataset.records, filters, granularity, true).filtered,
    [activeDataset.records, filters, granularity]
  );

  // Time series without selectedPeriod filter so clicking a bar highlights & cross-filters cleanly
  const trendRecords = useMemo(() => {
    if (!filters.selectedPeriod) return filtered;
    return filterRecords(
      activeDataset.records,
      { ...filters, selectedPeriod: null },
      granularity,
      false
    ).filtered;
  }, [activeDataset.records, filters, granularity, filtered]);

  const timeSeries = useMemo(
    () => buildTimeSeries(trendRecords, granularity),
    [trendRecords, granularity]
  );

  const kpis = useMemo(
    () => computeKpis(filtered, dimensionMatchedAllDates, filters, timeSeries),
    [filtered, dimensionMatchedAllDates, filters, timeSeries]
  );

  const products = useMemo(() => computeProductPerformance(filtered), [filtered]);
  const regions = useMemo(() => computeDimensionBreakdown(filtered, 'region'), [filtered]);
  const channels = useMemo(() => computeDimensionBreakdown(filtered, 'channel'), [filtered]);
  const categories = useMemo(() => computeDimensionBreakdown(filtered, 'category'), [filtered]);
  const segments = useMemo(() => computeDimensionBreakdown(filtered, 'segment'), [filtered]);

  const insights = useMemo(
    () => generateBusinessInsights(filtered, products, categories, channels, timeSeries),
    [filtered, products, categories, channels, timeSeries]
  );

  const hasActiveFilters = Boolean(
    filters.datePreset !== 'all' ||
      filters.categories.length > 0 ||
      filters.regions.length > 0 ||
      filters.channels.length > 0 ||
      filters.segments.length > 0 ||
      filters.selectedProduct ||
      filters.selectedPeriod ||
      filters.searchQuery.trim() ||
      filters.sqlFilter.trim()
  );

  const handleSelectDataset = (id: string) => {
    setActiveDatasetId(id);
    setFilters(INITIAL_FILTERS);
  };

  const handleImportDataset = (dataset: Dataset) => {
    setCustomDatasets((prev) => [dataset, ...prev]);
    setActiveDatasetId(dataset.id);
    setFilters(INITIAL_FILTERS);
    setActiveView('overview');
  };

  const handleDeleteDataset = (id: string) => {
    setCustomDatasets((prev) => prev.filter((d) => d.id !== id));
    if (activeDatasetId === id) {
      setActiveDatasetId(BUILT_IN_DATABASES[0].id);
      setFilters(INITIAL_FILTERS);
    }
  };

  const handleToggleDimension = (
    field: 'regions' | 'channels' | 'categories' | 'segments',
    value: string
  ) => {
    setFilters((prev) => {
      const curr = prev[field];
      const next = curr.includes(value) ? curr.filter((v) => v !== value) : [...curr, value];
      return { ...prev, [field]: next };
    });
  };

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const activeFilterButtons = useMemo(() => {
    const items: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.datePreset !== 'all') {
      items.push({
        key: 'date',
        label: `Dates: ${resolvedWindow.start} – ${resolvedWindow.end}`,
        onRemove: () => setFilters((p) => ({ ...p, datePreset: 'all', startDate: '', endDate: '' })),
      });
    }
    if (filters.selectedPeriod) {
      items.push({
        key: 'period',
        label: `Period: ${filters.selectedPeriod}`,
        onRemove: () => setFilters((p) => ({ ...p, selectedPeriod: null })),
      });
    }
    if (filters.selectedProduct) {
      items.push({
        key: 'product',
        label: `Product: ${filters.selectedProduct}`,
        onRemove: () => setFilters((p) => ({ ...p, selectedProduct: null })),
      });
    }
    filters.regions.forEach((r) =>
      items.push({
        key: `reg-${r}`,
        label: `Region: ${r}`,
        onRemove: () => handleToggleDimension('regions', r),
      })
    );
    filters.categories.forEach((c) =>
      items.push({
        key: `cat-${c}`,
        label: `Category: ${c}`,
        onRemove: () => handleToggleDimension('categories', c),
      })
    );
    filters.channels.forEach((ch) =>
      items.push({
        key: `ch-${ch}`,
        label: `Channel: ${ch}`,
        onRemove: () => handleToggleDimension('channels', ch),
      })
    );
    filters.segments.forEach((s) =>
      items.push({
        key: `seg-${s}`,
        label: `Segment: ${s}`,
        onRemove: () => handleToggleDimension('segments', s),
      })
    );
    if (filters.sqlFilter.trim()) {
      items.push({
        key: 'sql',
        label: `SQL: ${filters.sqlFilter.trim()}`,
        onRemove: () => setFilters((p) => ({ ...p, sqlFilter: '' })),
      });
    }
    return items;
  }, [filters, resolvedWindow]);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Left Navigation + Interactive Slicers */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        datasets={allDatasets}
        activeDatasetId={activeDataset.id}
        onSelectDataset={handleSelectDataset}
        filters={filters}
        onChangeFilters={setFilters}
        onResetFilters={resetFilters}
        hasActiveFilters={hasActiveFilters}
        dateBounds={dateBounds}
        options={slicerOptions}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1–2 primary actions on right */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation and slicers"
              className="lg:hidden rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate max-w-[180px]">
                {activeDataset.name}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-950 whitespace-nowrap">
                {VIEW_TITLES[activeView]}
              </h1>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportRecordsToCsv(
                  filtered,
                  `${activeDataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_export.csv`
                )
              }
              disabled={filtered.length === 0}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Data
            </button>
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
          {/* Clean unboxed context metadata strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-medium text-slate-700">{activeDataset.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatNumber(filtered.length)} of {formatNumber(activeDataset.records.length)}{' '}
                transactions
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {resolvedWindow.start} to {resolvedWindow.end}
              </span>
            </div>

            {activeFilterButtons.length > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Clear all filters
              </button>
            )}
          </div>

          {/* Interactive Active Filter Controls (only when slicing is active) */}
          {activeFilterButtons.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeFilterButtons.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onRemove}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{item.label}</span>
                  <X className="h-3 w-3 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {/* Empty filtered state for analytical views */}
          {filtered.length === 0 && activeView !== 'sources' && activeView !== 'explorer' ? (
            <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
              <h2 className="font-display text-base font-semibold text-slate-900">
                No transactions match your active slicers
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Adjust the date range, region, or category slicers in the sidebar to broaden your
                analysis.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset all slicers
              </button>
            </section>
          ) : (
            <>
              {activeView === 'overview' && (
                <div className="space-y-5">
                  <KpiStrip metrics={kpis} />

                  <RevenueTrendChart
                    data={timeSeries}
                    categories={slicerOptions.categories.map((c) => c.value)}
                    granularity={granularity}
                    onChangeGranularity={setGranularity}
                    mode={trendMode}
                    onChangeMode={setTrendMode}
                    selectedPeriod={filters.selectedPeriod}
                    onSelectPeriod={(periodKey) =>
                      setFilters((prev) => ({ ...prev, selectedPeriod: periodKey }))
                    }
                  />

                  <OverviewCharts
                    products={products}
                    selectedProduct={filters.selectedProduct}
                    onSelectProduct={(product) =>
                      setFilters((prev) => ({ ...prev, selectedProduct: product }))
                    }
                    regions={regions}
                    channels={channels}
                    categories={categories}
                    segments={segments}
                    activeRegions={filters.regions}
                    activeChannels={filters.channels}
                    activeCategories={filters.categories}
                    activeSegments={filters.segments}
                    onToggleDimension={handleToggleDimension}
                    onOpenAllProducts={() => setActiveView('products')}
                  />

                  <InsightsPanel insights={insights} />
                </div>
              )}

              {activeView === 'products' && (
                <ProductsView
                  products={products}
                  categories={categories}
                  selectedProduct={filters.selectedProduct}
                  onSelectProduct={(product) =>
                    setFilters((prev) => ({ ...prev, selectedProduct: product }))
                  }
                  onToggleCategory={(category) => handleToggleDimension('categories', category)}
                />
              )}

              {activeView === 'explorer' && (
                <DataExplorerView
                  records={filtered}
                  datasetName={activeDataset.name}
                  searchQuery={filters.searchQuery}
                  onChangeSearch={(q) => setFilters((prev) => ({ ...prev, searchQuery: q }))}
                  sqlFilter={filters.sqlFilter}
                  onChangeSqlFilter={(expr) => setFilters((prev) => ({ ...prev, sqlFilter: expr }))}
                  sqlError={sqlError}
                />
              )}

              {activeView === 'sources' && (
                <DataSourcesView
                  datasets={allDatasets}
                  activeDatasetId={activeDataset.id}
                  onSelectDataset={(id) => {
                    handleSelectDataset(id);
                    setActiveView('overview');
                  }}
                  onDeleteDataset={handleDeleteDataset}
                  onOpenImport={() => setImportOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Import Excel / CSV / JSON / Database Modal */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportDataset={handleImportDataset}
        onSelectBuiltIn={(id) => {
          handleSelectDataset(id);
          setActiveView('overview');
        }}
      />
    </div>
  );
}
