export interface SalesRecord {
  id: string;
  date: string; // YYYY-MM-DD
  product: string;
  category: string;
  region: string;
  channel: string;
  segment: string;
  units: number;
  unitPrice: number;
  revenue: number;
  cost: number;
  profit: number;
  discount: number; // 0 to 1
  customer?: string;
}

export type SourceType = 'database' | 'excel' | 'csv' | 'json' | 'endpoint';

export interface Dataset {
  id: string;
  name: string;
  description: string;
  sourceType: SourceType;
  sourceDetail: string;
  importedAt: string;
  records: SalesRecord[];
  isBuiltIn?: boolean;
}

export interface ColumnMapping {
  date: string;
  product: string;
  category: string;
  region: string;
  channel: string;
  segment: string;
  units: string;
  revenue: string;
  cost: string;
  discount: string;
  customer: string;
}

export type DatePreset = 'all' | '12m' | 'ytd' | 'qtr' | '90d' | 'custom';

export interface FilterState {
  datePreset: DatePreset;
  startDate: string;
  endDate: string;
  categories: string[];
  regions: string[];
  channels: string[];
  segments: string[];
  selectedProduct: string | null;
  selectedPeriod: string | null; // YYYY-MM or YYYY-Q#
  searchQuery: string;
  sqlFilter: string;
}

export type TimeGranularity = 'monthly' | 'quarterly' | 'weekly';
export type TrendMode = 'revenue_profit' | 'by_category' | 'cumulative';
export type ActiveView = 'overview' | 'products' | 'explorer' | 'sources';

export interface KpiMetric {
  label: string;
  value: number;
  formatted: string;
  previousValue: number;
  deltaPercent: number | null;
  deltaLabel: string;
  secondaryText: string;
  sparkline: number[];
  isPositiveGood?: boolean;
}

export interface TimeSeriesPoint {
  periodKey: string;
  label: string;
  revenue: number;
  profit: number;
  cost: number;
  orders: number;
  units: number;
  marginPct: number;
  cumulativeRevenue: number;
  byCategory: Record<string, number>;
}

export interface ProductPerformance {
  product: string;
  category: string;
  revenue: number;
  profit: number;
  cost: number;
  units: number;
  orders: number;
  marginPct: number;
  avgPrice: number;
  revenueSharePct: number;
  cumulativeSharePct: number;
  abcTier: 'A' | 'B' | 'C';
  growthPct: number | null;
}

export interface DimensionBreakdown {
  name: string;
  revenue: number;
  profit: number;
  orders: number;
  units: number;
  marginPct: number;
  sharePct: number;
}

export interface BusinessInsight {
  id: string;
  category: 'Growth Driver' | 'Pareto Concentration' | 'Margin Opportunity' | 'Seasonality & Momentum';
  headline: string;
  detail: string;
  metricValue: string;
  tone: 'positive' | 'caution' | 'neutral';
}
