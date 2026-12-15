import {
  BusinessInsight,
  DatePreset,
  DimensionBreakdown,
  FilterState,
  KpiMetric,
  ProductPerformance,
  SalesRecord,
  TimeGranularity,
  TimeSeriesPoint,
} from '../types/sales';

export function formatCurrency(value: number, compact = false): string {
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
    if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(value: number, signed = false): string {
  const prefix = signed && value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(1)}%`;
}

export function getDateBounds(records: SalesRecord[]): { minDate: string; maxDate: string } {
  if (records.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    return { minDate: today, maxDate: today };
  }
  let minDate = records[0].date;
  let maxDate = records[0].date;
  for (const r of records) {
    if (r.date < minDate) minDate = r.date;
    if (r.date > maxDate) maxDate = r.date;
  }
  return { minDate, maxDate };
}

export function resolveDateRange(
  records: SalesRecord[],
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { start: string; end: string } {
  const { minDate, maxDate } = getDateBounds(records);
  if (preset === 'all') return { start: minDate, end: maxDate };
  if (preset === 'custom') {
    return {
      start: customStart || minDate,
      end: customEnd || maxDate,
    };
  }

  const endDate = new Date(`${maxDate}T00:00:00Z`);
  const startDate = new Date(endDate);

  if (preset === '12m') {
    startDate.setUTCMonth(startDate.getUTCMonth() - 12);
  } else if (preset === 'ytd') {
    // Indian Financial Year starts on April 1 (month index 3)
    const fyStartYear =
      endDate.getUTCMonth() >= 3 ? endDate.getUTCFullYear() : endDate.getUTCFullYear() - 1;
    startDate.setUTCFullYear(fyStartYear, 3, 1);
  } else if (preset === 'qtr') {
    const qMonth = Math.floor(endDate.getUTCMonth() / 3) * 3;
    startDate.setUTCMonth(qMonth, 1);
  } else if (preset === '90d') {
    startDate.setUTCDate(startDate.getUTCDate() - 90);
  }

  const startStr = startDate.toISOString().slice(0, 10);
  return {
    start: startStr < minDate ? minDate : startStr,
    end: maxDate,
  };
}

/**
 * Evaluates a safe, sandboxed SQL-like WHERE expression against a SalesRecord.
 * Supports clauses joined by AND, e.g.:
 *   region = 'Europe' AND revenue > 2000 AND margin > 35
 */
export function evaluateSqlWhere(
  record: SalesRecord,
  expression: string
): { match: boolean; error?: string } {
  const trimmed = expression.trim();
  if (!trimmed) return { match: true };

  // Strip optional leading "SELECT * FROM sales WHERE" so users can paste full SELECT queries
  const cleaned = trimmed.replace(/^select\s+.*?\s+where\s+/i, '').trim();
  if (!cleaned) return { match: true };

  const clauses = cleaned.split(/\s+and\s+/i);
  const marginPct = record.revenue > 0 ? (record.profit / record.revenue) * 100 : 0;

  const fieldMap: Record<string, string | number> = {
    id: record.id,
    order_id: record.id,
    date: record.date,
    product: record.product,
    category: record.category,
    region: record.region,
    channel: record.channel,
    segment: record.segment,
    customer: record.customer || '',
    units: record.units,
    quantity: record.units,
    revenue: record.revenue,
    sales: record.revenue,
    cost: record.cost,
    profit: record.profit,
    margin: marginPct,
    discount: record.discount * 100,
  };

  for (const clause of clauses) {
    const m = clause
      .trim()
      .match(/^([a-z_]+)\s*(=|!=|<>|>=|<=|>|<|like|contains)\s*['"]?([^'"]+)['"]?$/i);
    if (!m) {
      return { match: true, error: `Invalid condition: "${clause.trim()}"` };
    }

    const field = m[1].toLowerCase();
    const op = m[2].toLowerCase();
    const rawVal = m[3].trim();

    if (!(field in fieldMap)) {
      return { match: true, error: `Unknown column: "${field}"` };
    }

    const actual = fieldMap[field];
    if (typeof actual === 'number') {
      const targetNum = Number(rawVal);
      if (Number.isNaN(targetNum)) {
        return { match: true, error: `Expected number for "${field}"` };
      }
      if (op === '=' && actual !== targetNum) return { match: false };
      if ((op === '!=' || op === '<>') && actual === targetNum) return { match: false };
      if (op === '>' && !(actual > targetNum)) return { match: false };
      if (op === '>=' && !(actual >= targetNum)) return { match: false };
      if (op === '<' && !(actual < targetNum)) return { match: false };
      if (op === '<=' && !(actual <= targetNum)) return { match: false };
    } else {
      const actualLower = actual.toLowerCase();
      const targetLower = rawVal.toLowerCase().replace(/%/g, '');
      if (op === '=' && actualLower !== targetLower) return { match: false };
      if ((op === '!=' || op === '<>') && actualLower === targetLower) return { match: false };
      if ((op === 'like' || op === 'contains') && !actualLower.includes(targetLower)) {
        return { match: false };
      }
      if (op === '>' && !(actualLower > targetLower)) return { match: false };
      if (op === '>=' && !(actualLower >= targetLower)) return { match: false };
      if (op === '<' && !(actualLower < targetLower)) return { match: false };
      if (op === '<=' && !(actualLower <= targetLower)) return { match: false };
    }
  }

  return { match: true };
}

export function getPeriodKey(dateStr: string, granularity: TimeGranularity): string {
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));

  if (granularity === 'quarterly') {
    // Indian Financial Year Quarters: Q1=Apr-Jun, Q2=Jul-Sep, Q3=Oct-Dec, Q4=Jan-Mar
    const fyEndYear = month >= 4 ? year + 1 : year;
    const fyShort = String(fyEndYear).slice(-2);
    const fyQuarter = month >= 4 ? Math.ceil((month - 3) / 3) : 4;
    return `FY${fyShort}-Q${fyQuarter}`;
  }
  if (granularity === 'weekly') {
    const d = new Date(`${dateStr}T00:00:00Z`);
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), diff));
    return monday.toISOString().slice(0, 10);
  }
  return dateStr.slice(0, 7); // YYYY-MM
}

export function formatPeriodLabel(periodKey: string, granularity: TimeGranularity): string {
  if (granularity === 'quarterly') return periodKey.replace('-', ' ');
  if (granularity === 'weekly') {
    const d = new Date(`${periodKey}T00:00:00Z`);
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }
  const [y, m] = periodKey.split('-');
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

export function filterRecords(
  records: SalesRecord[],
  filters: FilterState,
  granularity: TimeGranularity,
  ignoreDate = false
): { filtered: SalesRecord[]; sqlError: string | null } {
  const { start, end } = resolveDateRange(records, filters.datePreset, filters.startDate, filters.endDate);
  const query = filters.searchQuery.trim().toLowerCase();
  let sqlError: string | null = null;

  const filtered = records.filter((r) => {
    if (!ignoreDate && (r.date < start || r.date > end)) return false;
    if (filters.categories.length > 0 && !filters.categories.includes(r.category)) return false;
    if (filters.regions.length > 0 && !filters.regions.includes(r.region)) return false;
    if (filters.channels.length > 0 && !filters.channels.includes(r.channel)) return false;
    if (filters.segments.length > 0 && !filters.segments.includes(r.segment)) return false;
    if (filters.selectedProduct && r.product !== filters.selectedProduct) return false;
    if (filters.selectedPeriod && getPeriodKey(r.date, granularity) !== filters.selectedPeriod) {
      return false;
    }

    if (query) {
      const hay = `${r.id} ${r.product} ${r.category} ${r.region} ${r.channel} ${r.segment} ${r.customer || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    if (filters.sqlFilter.trim()) {
      const res = evaluateSqlWhere(r, filters.sqlFilter);
      if (res.error) sqlError = res.error;
      if (!res.match) return false;
    }

    return true;
  });

  return { filtered, sqlError };
}

export function buildTimeSeries(
  records: SalesRecord[],
  granularity: TimeGranularity
): TimeSeriesPoint[] {
  const map = new Map<
    string,
    {
      revenue: number;
      profit: number;
      cost: number;
      orders: number;
      units: number;
      byCategory: Record<string, number>;
    }
  >();

  for (const r of records) {
    const key = getPeriodKey(r.date, granularity);
    const bucket = map.get(key) || {
      revenue: 0,
      profit: 0,
      cost: 0,
      orders: 0,
      units: 0,
      byCategory: {},
    };
    bucket.revenue += r.revenue;
    bucket.profit += r.profit;
    bucket.cost += r.cost;
    bucket.orders += 1;
    bucket.units += r.units;
    bucket.byCategory[r.category] = (bucket.byCategory[r.category] || 0) + r.revenue;
    map.set(key, bucket);
  }

  const sortedKeys = Array.from(map.keys()).sort();
  let cumulative = 0;

  return sortedKeys.map((key) => {
    const b = map.get(key)!;
    cumulative += b.revenue;
    return {
      periodKey: key,
      label: formatPeriodLabel(key, granularity),
      revenue: Number(b.revenue.toFixed(2)),
      profit: Number(b.profit.toFixed(2)),
      cost: Number(b.cost.toFixed(2)),
      orders: b.orders,
      units: b.units,
      marginPct: b.revenue > 0 ? Number(((b.profit / b.revenue) * 100).toFixed(1)) : 0,
      cumulativeRevenue: Number(cumulative.toFixed(2)),
      byCategory: b.byCategory,
    };
  });
}

export function computeKpis(
  filtered: SalesRecord[],
  allDimensionMatched: SalesRecord[],
  filters: FilterState,
  timeSeries: TimeSeriesPoint[]
): KpiMetric[] {
  const totalRevenue = filtered.reduce((s, r) => s + r.revenue, 0);
  const totalProfit = filtered.reduce((s, r) => s + r.profit, 0);
  const totalOrders = filtered.length;
  const totalUnits = filtered.reduce((s, r) => s + r.units, 0);
  const marginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
  const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Compare against immediately preceding equal-length date window if available,
  // otherwise compare second half vs first half of current selection.
  const { start, end } = resolveDateRange(
    allDimensionMatched,
    filters.datePreset,
    filters.startDate,
    filters.endDate
  );

  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const spanMs = Math.max(86400000, endMs - startMs);
  const prevEnd = new Date(startMs - 86400000).toISOString().slice(0, 10);
  const prevStart = new Date(startMs - spanMs - 86400000).toISOString().slice(0, 10);

  let priorRecords = allDimensionMatched.filter((r) => r.date >= prevStart && r.date <= prevEnd);
  let compareBasis = 'vs prior period';
  let currentCompare = filtered;

  if (priorRecords.length < 5 && filtered.length >= 6) {
    const midMs = startMs + spanMs / 2;
    const midDate = new Date(midMs).toISOString().slice(0, 10);
    priorRecords = filtered.filter((r) => r.date < midDate);
    currentCompare = filtered.filter((r) => r.date >= midDate);
    compareBasis = '2nd half vs 1st half';
  }

  const pRev = priorRecords.reduce((s, r) => s + r.revenue, 0);
  const pProf = priorRecords.reduce((s, r) => s + r.profit, 0);
  const pOrders = priorRecords.length;
  const pAov = pOrders > 0 ? pRev / pOrders : 0;
  const pMargin = pRev > 0 ? (pProf / pRev) * 100 : 0;

  const cRev = currentCompare.reduce((s, r) => s + r.revenue, 0);
  const cProf = currentCompare.reduce((s, r) => s + r.profit, 0);
  const cOrders = currentCompare.length;
  const cAov = cOrders > 0 ? cRev / cOrders : 0;
  const cMargin = cRev > 0 ? (cProf / cRev) * 100 : 0;

  const pctChange = (curr: number, prev: number): number | null => {
    if (prev <= 0) return null;
    return Number((((curr - prev) / prev) * 100).toFixed(1));
  };

  const revDelta = pctChange(cRev, pRev);
  const profDelta = pctChange(cProf, pProf);
  const orderDelta = pctChange(cOrders, pOrders);
  const aovDelta = pctChange(cAov, pAov);
  const marginDiff = pRev > 0 ? Number((cMargin - pMargin).toFixed(1)) : null;

  const sparkRev = timeSeries.slice(-12).map((p) => p.revenue);
  const sparkProf = timeSeries.slice(-12).map((p) => p.profit);
  const sparkOrders = timeSeries.slice(-12).map((p) => p.orders);
  const sparkAov = timeSeries.slice(-12).map((p) => (p.orders > 0 ? p.revenue / p.orders : 0));

  return [
    {
      label: 'Total Revenue',
      value: totalRevenue,
      formatted: formatCurrency(totalRevenue, totalRevenue >= 100_000),
      previousValue: pRev,
      deltaPercent: revDelta,
      deltaLabel: compareBasis,
      secondaryText: `${formatNumber(totalUnits)} units billed`,
      sparkline: sparkRev,
      isPositiveGood: true,
    },
    {
      label: 'Net Profit',
      value: totalProfit,
      formatted: formatCurrency(totalProfit, totalProfit >= 100_000),
      previousValue: pProf,
      deltaPercent: profDelta,
      deltaLabel: compareBasis,
      secondaryText: `${marginPct.toFixed(1)}% gross margin${marginDiff !== null ? ` (${marginDiff >= 0 ? '+' : ''}${marginDiff} pts)` : ''}`,
      sparkline: sparkProf,
      isPositiveGood: true,
    },
    {
      label: 'Total Orders',
      value: totalOrders,
      formatted: formatNumber(totalOrders),
      previousValue: pOrders,
      deltaPercent: orderDelta,
      deltaLabel: compareBasis,
      secondaryText: `${totalOrders > 0 ? (totalUnits / totalOrders).toFixed(1) : '0.0'} avg units / order`,
      sparkline: sparkOrders,
      isPositiveGood: true,
    },
    {
      label: 'Avg Order Value',
      value: aov,
      formatted: formatCurrency(aov),
      previousValue: pAov,
      deltaPercent: aovDelta,
      deltaLabel: compareBasis,
      secondaryText: `${formatCurrency(totalUnits > 0 ? totalRevenue / totalUnits : 0)} avg realized price`,
      sparkline: sparkAov,
      isPositiveGood: true,
    },
  ];
}

export function computeProductPerformance(records: SalesRecord[]): ProductPerformance[] {
  const totalRevenue = records.reduce((s, r) => s + r.revenue, 0);
  const { minDate, maxDate } = getDateBounds(records);
  const midMs = (Date.parse(`${minDate}T00:00:00Z`) + Date.parse(`${maxDate}T00:00:00Z`)) / 2;
  const midDate = Number.isFinite(midMs) ? new Date(midMs).toISOString().slice(0, 10) : maxDate;

  const map = new Map<
    string,
    {
      category: string;
      revenue: number;
      profit: number;
      cost: number;
      units: number;
      orders: number;
      firstHalfRev: number;
      secondHalfRev: number;
    }
  >();

  for (const r of records) {
    const entry = map.get(r.product) || {
      category: r.category,
      revenue: 0,
      profit: 0,
      cost: 0,
      units: 0,
      orders: 0,
      firstHalfRev: 0,
      secondHalfRev: 0,
    };
    entry.revenue += r.revenue;
    entry.profit += r.profit;
    entry.cost += r.cost;
    entry.units += r.units;
    entry.orders += 1;
    if (r.date < midDate) entry.firstHalfRev += r.revenue;
    else entry.secondHalfRev += r.revenue;
    map.set(r.product, entry);
  }

  const sorted = Array.from(map.entries())
    .map(([product, v]) => ({
      product,
      category: v.category,
      revenue: Number(v.revenue.toFixed(2)),
      profit: Number(v.profit.toFixed(2)),
      cost: Number(v.cost.toFixed(2)),
      units: v.units,
      orders: v.orders,
      marginPct: v.revenue > 0 ? Number(((v.profit / v.revenue) * 100).toFixed(1)) : 0,
      avgPrice: v.units > 0 ? Number((v.revenue / v.units).toFixed(2)) : 0,
      revenueSharePct: totalRevenue > 0 ? Number(((v.revenue / totalRevenue) * 100).toFixed(1)) : 0,
      growthPct:
        v.firstHalfRev > 0
          ? Number((((v.secondHalfRev - v.firstHalfRev) / v.firstHalfRev) * 100).toFixed(1))
          : null,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  let runningShare = 0;
  return sorted.map((item) => {
    const prevRunning = runningShare;
    runningShare += item.revenueSharePct;
    const abcTier: 'A' | 'B' | 'C' = prevRunning < 70 ? 'A' : prevRunning < 90 ? 'B' : 'C';
    return {
      ...item,
      cumulativeSharePct: Number(Math.min(100, runningShare).toFixed(1)),
      abcTier,
    };
  });
}

export function computeDimensionBreakdown(
  records: SalesRecord[],
  key: 'category' | 'region' | 'channel' | 'segment'
): DimensionBreakdown[] {
  const totalRevenue = records.reduce((s, r) => s + r.revenue, 0);
  const map = new Map<string, { revenue: number; profit: number; orders: number; units: number }>();

  for (const r of records) {
    const label = r[key];
    const entry = map.get(label) || { revenue: 0, profit: 0, orders: 0, units: 0 };
    entry.revenue += r.revenue;
    entry.profit += r.profit;
    entry.orders += 1;
    entry.units += r.units;
    map.set(label, entry);
  }

  return Array.from(map.entries())
    .map(([name, v]) => ({
      name,
      revenue: Number(v.revenue.toFixed(2)),
      profit: Number(v.profit.toFixed(2)),
      orders: v.orders,
      units: v.units,
      marginPct: v.revenue > 0 ? Number(((v.profit / v.revenue) * 100).toFixed(1)) : 0,
      sharePct: totalRevenue > 0 ? Number(((v.revenue / totalRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function generateBusinessInsights(
  records: SalesRecord[],
  products: ProductPerformance[],
  categories: DimensionBreakdown[],
  channels: DimensionBreakdown[],
  timeSeries: TimeSeriesPoint[]
): BusinessInsight[] {
  if (records.length === 0) return [];
  const insights: BusinessInsight[] = [];

  const totalRevenue = records.reduce((s, r) => s + r.revenue, 0);
  const totalProfit = records.reduce((s, r) => s + r.profit, 0);
  const avgMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  // 1. Top Growth Driver
  const growingProducts = products
    .filter((p) => p.growthPct !== null && p.revenueSharePct >= 4)
    .sort((a, b) => (b.growthPct ?? 0) - (a.growthPct ?? 0));

  if (growingProducts.length > 0) {
    const leader = growingProducts[0];
    insights.push({
      id: 'growth-driver',
      category: 'Growth Driver',
      headline: `${leader.product} leads period momentum`,
      detail: `Expanded ${formatPercent(leader.growthPct ?? 0, true)} across the second half of the selected window, generating ${formatCurrency(leader.revenue, true)} (${leader.revenueSharePct}% of total revenue) at a ${leader.marginPct}% gross margin.`,
      metricValue: formatPercent(leader.growthPct ?? 0, true),
      tone: (leader.growthPct ?? 0) >= 0 ? 'positive' : 'caution',
    });
  }

  // 2. Pareto 80/20 Concentration
  if (products.length >= 3) {
    let idx80 = products.findIndex((p) => p.cumulativeSharePct >= 80);
    if (idx80 === -1) idx80 = products.length - 1;
    const topCount = idx80 + 1;
    const pctOfCatalog = Math.round((topCount / products.length) * 100);
    const actualShare = products[idx80].cumulativeSharePct;
    insights.push({
      id: 'pareto',
      category: 'Pareto Concentration',
      headline: `${topCount} of ${products.length} products drive ${actualShare.toFixed(0)}% of revenue`,
      detail: `Top ${pctOfCatalog}% of your catalog accounts for ${actualShare.toFixed(1)}% of sales, anchored by ${products[0].product} (${products[0].revenueSharePct}% share). Prioritize stock and pricing discipline on Tier A items.`,
      metricValue: `${topCount}/${products.length} SKUs`,
      tone: 'neutral',
    });
  }

  // 3. Margin Opportunity (Channel or Category lagging average margin)
  const lowMarginCategories = categories.filter(
    (c) => c.sharePct >= 10 && c.marginPct < avgMargin - 3
  );
  const lowMarginChannels = channels.filter(
    (c) => c.sharePct >= 10 && c.marginPct < avgMargin - 3
  );

  const marginTarget = lowMarginChannels[0] || lowMarginCategories[0];
  if (marginTarget) {
    const gap = Number((avgMargin - marginTarget.marginPct).toFixed(1));
    const upsidePerPt = marginTarget.revenue * 0.01;
    insights.push({
      id: 'margin-opportunity',
      category: 'Margin Opportunity',
      headline: `${marginTarget.name} trails blended margin by ${gap} pts`,
      detail: `Running at ${marginTarget.marginPct}% margin versus the ${avgMargin.toFixed(1)}% portfolio average on ${formatCurrency(marginTarget.revenue, true)} volume. Each +1.0 pt discount reduction adds ${formatCurrency(upsidePerPt)} in direct net profit.`,
      metricValue: `-${gap} pts`,
      tone: 'caution',
    });
  } else if (categories.length > 0) {
    const bestMarginCat = [...categories].sort((a, b) => b.marginPct - a.marginPct)[0];
    insights.push({
      id: 'margin-leader',
      category: 'Margin Opportunity',
      headline: `${bestMarginCat.name} delivers highest profitability`,
      detail: `Achieving ${bestMarginCat.marginPct}% gross margin across ${formatNumber(bestMarginCat.orders)} orders (${formatCurrency(bestMarginCat.profit, true)} profit). Expanding mix share here lifts overall EBITDA.`,
      metricValue: `${bestMarginCat.marginPct}%`,
      tone: 'positive',
    });
  }

  // 4. Peak Seasonality & Run Rate
  if (timeSeries.length >= 2) {
    const peak = [...timeSeries].sort((a, b) => b.revenue - a.revenue)[0];
    const avgPeriodRev = totalRevenue / timeSeries.length;
    const peakLift = avgPeriodRev > 0 ? ((peak.revenue - avgPeriodRev) / avgPeriodRev) * 100 : 0;
    insights.push({
      id: 'seasonality',
      category: 'Seasonality & Momentum',
      headline: `${peak.label} recorded peak sales volume`,
      detail: `Reached ${formatCurrency(peak.revenue, true)} across ${formatNumber(peak.orders)} orders—${peakLift.toFixed(0)}% above the ${formatCurrency(avgPeriodRev, true)} period average.`,
      metricValue: formatCurrency(peak.revenue, true),
      tone: 'positive',
    });
  }

  return insights;
}
