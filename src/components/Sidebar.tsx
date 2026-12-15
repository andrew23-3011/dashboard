import React, { useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Database,
  LayoutDashboard,
  Package,
  RotateCcw,
  Table2,
  X,
} from 'lucide-react';
import { ActiveView, Dataset, DatePreset, FilterState } from '../types/sales';

interface DimensionOption {
  value: string;
  count: number;
}

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  datasets: Dataset[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  filters: FilterState;
  onChangeFilters: (updater: (prev: FilterState) => FilterState) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  dateBounds: { minDate: string; maxDate: string };
  options: {
    categories: DimensionOption[];
    regions: DimensionOption[];
    channels: DimensionOption[];
    segments: DimensionOption[];
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products & Mix', icon: Package },
  { id: 'explorer', label: 'Data Explorer', icon: Table2 },
  { id: 'sources', label: 'Data Sources', icon: Database },
];

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '12m', label: '12M' },
  { id: 'ytd', label: 'FYTD' },
  { id: 'qtr', label: 'Qtr' },
  { id: '90d', label: '90D' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  datasets,
  activeDatasetId,
  onSelectDataset,
  filters,
  onChangeFilters,
  onResetFilters,
  hasActiveFilters,
  dateBounds,
  options,
  mobileOpen,
  onCloseMobile,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    region: true,
    category: true,
    channel: false,
    segment: false,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMulti = (
    field: 'categories' | 'regions' | 'channels' | 'segments',
    value: string
  ) => {
    onChangeFilters((prev) => {
      const current = prev[field];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const renderSlicerGroup = (
    groupKey: string,
    title: string,
    field: 'categories' | 'regions' | 'channels' | 'segments',
    items: DimensionOption[]
  ) => {
    const selected = filters[field];
    const isOpen = openGroups[groupKey];

    return (
      <div className="border-t border-slate-200/80 py-3">
        <button
          type="button"
          onClick={() => toggleGroup(groupKey)}
          className="flex w-full items-center justify-between text-left text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>{title}</span>
          </span>
          {selected.length > 0 && (
            <span className="font-mono text-[11px] font-medium text-blue-700 tabular-nums">
              {selected.length} active
            </span>
          )}
        </button>

        {isOpen && (
          <div className="mt-2 space-y-1 pl-1">
            {items.map((opt) => {
              const checked = selected.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMulti(field, opt.value)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                    />
                    <span className={`truncate ${checked ? 'font-medium text-slate-900' : ''}`}>
                      {opt.value}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {opt.count}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
            <BarChart3 className="h-4 w-4" />
          </span>
          <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian Revenue
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable nav + slicers */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Workspace Navigation */}
        <nav aria-label="Primary workspace navigation" className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Dataset Switcher */}
        <div className="border-t border-slate-200/80 pt-4">
          <label
            htmlFor="dataset-selector"
            className="block text-xs font-medium text-slate-500 mb-1.5"
          >
            Active Dataset
          </label>
          <select
            id="dataset-selector"
            value={activeDatasetId}
            onChange={(e) => onSelectDataset(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none cursor-pointer"
          >
            {datasets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name} ({ds.records.length})
              </option>
            ))}
          </select>
        </div>

        {/* Interactive Slicers */}
        <div className="border-t border-slate-200/80 pt-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-900">Interactive Slicers</span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          {/* Date Range Preset Slicer */}
          <div className="mb-3">
            <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
              Time Window
            </span>
            <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-slate-100 p-0.5">
              {DATE_PRESETS.map((preset) => {
                const isActive = filters.datePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeFilters((prev) => ({
                        ...prev,
                        datePreset: preset.id,
                        selectedPeriod: null,
                      }))
                    }
                    className={`rounded-md py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <div>
                <label htmlFor="slicer-start-date" className="sr-only">
                  Start date
                </label>
                <input
                  id="slicer-start-date"
                  type="date"
                  value={filters.datePreset === 'custom' ? filters.startDate : dateBounds.minDate}
                  min={dateBounds.minDate}
                  max={dateBounds.maxDate}
                  onChange={(e) =>
                    onChangeFilters((prev) => ({
                      ...prev,
                      datePreset: 'custom',
                      startDate: e.target.value,
                      endDate: prev.endDate || dateBounds.maxDate,
                      selectedPeriod: null,
                    }))
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[11px] text-slate-700 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="slicer-end-date" className="sr-only">
                  End date
                </label>
                <input
                  id="slicer-end-date"
                  type="date"
                  value={filters.datePreset === 'custom' ? filters.endDate : dateBounds.maxDate}
                  min={dateBounds.minDate}
                  max={dateBounds.maxDate}
                  onChange={(e) =>
                    onChangeFilters((prev) => ({
                      ...prev,
                      datePreset: 'custom',
                      startDate: prev.startDate || dateBounds.minDate,
                      endDate: e.target.value,
                      selectedPeriod: null,
                    }))
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[11px] text-slate-700 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {renderSlicerGroup('region', 'Region', 'regions', options.regions)}
          {renderSlicerGroup('category', 'Category', 'categories', options.categories)}
          {renderSlicerGroup('channel', 'Sales Channel', 'channels', options.channels)}
          {renderSlicerGroup('segment', 'Customer Segment', 'segments', options.segments)}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-[256px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
