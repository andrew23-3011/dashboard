import * as XLSX from 'xlsx';
import { ColumnMapping, SalesRecord } from '../types/sales';

export interface ParsedRawTable {
  headers: string[];
  rows: Record<string, unknown>[];
  fileName: string;
  sheetNames?: string[];
}

const COLUMN_ALIASES: Record<keyof ColumnMapping, string[]> = {
  date: ['date', 'order_date', 'orderdate', 'invoice_date', 'transaction_date', 'sale_date', 'timestamp', 'period', 'day'],
  product: ['product', 'product_name', 'item', 'sku', 'item_name', 'service', 'plan', 'title'],
  category: ['category', 'product_category', 'department', 'group', 'line', 'product_line', 'type'],
  region: ['region', 'zone', 'state', 'city', 'territory', 'country', 'market', 'location', 'area', 'geo'],
  channel: ['channel', 'sales_channel', 'source', 'distribution', 'store', 'platform', 'medium'],
  segment: ['segment', 'customer_segment', 'tier', 'market_segment', 'account_type', 'vertical'],
  units: ['units', 'quantity', 'qty', 'volume', 'count', 'seats', 'units_sold'],
  revenue: ['revenue', 'revenue_inr', 'sales', 'total_sales', 'amount', 'total', 'gross_sales', 'net_sales', 'mrp', 'price', 'value'],
  cost: ['cost', 'cost_inr', 'cogs', 'total_cost', 'expense', 'unit_cost', 'cost_of_goods'],
  discount: ['discount', 'discount_pct', 'discount_rate', 'promo'],
  customer: ['customer', 'customer_name', 'party', 'client', 'account', 'company', 'buyer'],
};

export function inferColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
  }));

  const findMatch = (field: keyof ColumnMapping): string => {
    const aliases = COLUMN_ALIASES[field];
    // Exact match first
    for (const alias of aliases) {
      const exact = normalized.find((h) => h.clean === alias);
      if (exact) return exact.raw;
    }
    // Partial match second
    for (const alias of aliases) {
      const partial = normalized.find((h) => h.clean.includes(alias) || alias.includes(h.clean));
      if (partial) return partial.raw;
    }
    return '';
  };

  return {
    date: findMatch('date'),
    product: findMatch('product'),
    category: findMatch('category'),
    region: findMatch('region'),
    channel: findMatch('channel'),
    segment: findMatch('segment'),
    units: findMatch('units'),
    revenue: findMatch('revenue'),
    cost: findMatch('cost'),
    discount: findMatch('discount'),
    customer: findMatch('customer'),
  };
}

function parseNumeric(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val
      .replace(/(?:rs\.?|inr)/gi, '')
      .replace(/[₹$,%\s,€£]/g, '')
      .trim();
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function parseDateValue(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export async function parseUploadedFile(file: File): Promise<ParsedRawTable> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const json = JSON.parse(text);
    const arrayData = Array.isArray(json)
      ? json
      : Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.records)
          ? json.records
          : Array.isArray(json.rows)
            ? json.rows
            : null;

    if (!arrayData || arrayData.length === 0) {
      throw new Error('JSON file must contain an array of objects (or a data/records array).');
    }
    const headers: string[] = Array.from(
      new Set<string>(
        arrayData.flatMap((row: Record<string, unknown>) =>
          row && typeof row === 'object' ? Object.keys(row) : []
        )
      )
    );
    return { headers, rows: arrayData, fileName: file.name };
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('No readable worksheet found in the uploaded file.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rows.length === 0) {
    throw new Error('The uploaded spreadsheet contains no data rows.');
  }
  const headers = Object.keys(rows[0]);
  return {
    headers,
    rows,
    fileName: file.name,
    sheetNames: workbook.SheetNames,
  };
}

export async function parseRemoteEndpoint(url: string): Promise<ParsedRawTable> {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('Please enter a valid http:// or https:// endpoint URL.');
  }

  const response = await fetch(trimmed);
  if (!response.ok) {
    throw new Error(`Endpoint returned HTTP ${response.status} (${response.statusText}).`);
  }

  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (contentType.includes('json') || text.trim().startsWith('[') || text.trim().startsWith('{')) {
    const json = JSON.parse(text);
    const arrayData = Array.isArray(json)
      ? json
      : Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.records)
          ? json.records
          : Array.isArray(json.results)
            ? json.results
            : null;
    if (!arrayData || arrayData.length === 0) {
      throw new Error('JSON endpoint did not return a non-empty array of records.');
    }
    const headers: string[] = Array.from(
      new Set<string>(
        arrayData.flatMap((row: Record<string, unknown>) =>
          row && typeof row === 'object' ? Object.keys(row) : []
        )
      )
    );
    return { headers, rows: arrayData, fileName: trimmed };
  }

  // Parse as CSV
  const workbook = XLSX.read(text, { type: 'string', cellDates: true });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
  if (rows.length === 0) {
    throw new Error('No rows parsed from remote CSV endpoint.');
  }
  return { headers: Object.keys(rows[0]), rows, fileName: trimmed };
}

export function normalizeRowsToSalesRecords(
  rows: Record<string, unknown>[],
  mapping: ColumnMapping,
  prefix = 'IMP'
): SalesRecord[] {
  const records: SalesRecord[] = [];

  rows.forEach((row, index) => {
    const rawRev = mapping.revenue ? parseNumeric(row[mapping.revenue]) : 0;
    const rawUnits = mapping.units ? Math.max(1, Math.round(parseNumeric(row[mapping.units]))) : 1;
    if (rawRev <= 0 && !mapping.product) return;

    const revenue = Number(Math.max(0, rawRev).toFixed(2));
    const cost = mapping.cost
      ? Number(Math.max(0, parseNumeric(row[mapping.cost])).toFixed(2))
      : Number((revenue * 0.52).toFixed(2));
    const profit = Number((revenue - cost).toFixed(2));
    const rawDiscount = mapping.discount ? parseNumeric(row[mapping.discount]) : 0;
    const discount = rawDiscount > 1 ? Number((rawDiscount / 100).toFixed(2)) : Number(rawDiscount.toFixed(2));
    const unitPrice = rawUnits > 0 ? Number((revenue / rawUnits).toFixed(2)) : revenue;

    records.push({
      id: `${prefix}-${String(index + 1).padStart(4, '0')}`,
      date: mapping.date ? parseDateValue(row[mapping.date]) : new Date().toISOString().slice(0, 10),
      product: mapping.product ? String(row[mapping.product] || 'General Item').trim() : 'General Item',
      category: mapping.category ? String(row[mapping.category] || 'Uncategorized').trim() : 'Uncategorized',
      region: mapping.region ? String(row[mapping.region] || 'Global').trim() : 'Global',
      channel: mapping.channel ? String(row[mapping.channel] || 'Direct').trim() : 'Direct',
      segment: mapping.segment ? String(row[mapping.segment] || 'Standard').trim() : 'Standard',
      units: rawUnits,
      unitPrice,
      revenue,
      cost,
      profit,
      discount: Math.min(0.95, Math.max(0, discount)),
      customer: mapping.customer ? String(row[mapping.customer] || '').trim() : undefined,
    });
  });

  records.sort((a, b) => a.date.localeCompare(b.date));
  return records;
}

export function exportRecordsToCsv(records: SalesRecord[], filename: string): void {
  const worksheet = XLSX.utils.json_to_sheet(
    records.map((r) => ({
      Order_ID: r.id,
      Date: r.date,
      Product: r.product,
      Category: r.category,
      Region: r.region,
      Channel: r.channel,
      Segment: r.segment,
      Units: r.units,
      Unit_Price_INR: r.unitPrice,
      Revenue_INR: r.revenue,
      Cost_INR: r.cost,
      Profit_INR: r.profit,
      Margin_Pct: r.revenue > 0 ? Number(((r.profit / r.revenue) * 100).toFixed(1)) : 0,
      Discount_Pct: Number((r.discount * 100).toFixed(1)),
      Customer: r.customer ?? '',
    }))
  );
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportRecordsToExcel(records: SalesRecord[], filename: string): void {
  const worksheet = XLSX.utils.json_to_sheet(
    records.map((r) => ({
      Order_ID: r.id,
      Date: r.date,
      Product: r.product,
      Category: r.category,
      Region: r.region,
      Channel: r.channel,
      Segment: r.segment,
      Units: r.units,
      Unit_Price_INR: r.unitPrice,
      Revenue_INR: r.revenue,
      Cost_INR: r.cost,
      Profit_INR: r.profit,
      Discount: r.discount,
      Customer: r.customer ?? '',
    }))
  );
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sales_Data');
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
