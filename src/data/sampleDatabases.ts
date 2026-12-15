import { Dataset, SalesRecord } from '../types/sales';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function formatDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface ProductCatalogItem {
  product: string;
  category: string;
  basePrice: number; // INR
  costRatio: number;
  weight: number;
  growthBias: number;
}

interface GeneratorConfig {
  id: string;
  name: string;
  description: string;
  sourceDetail: string;
  seed: number;
  count: number;
  startYear: number;
  monthsSpan: number;
  regions: { name: string; weight: number }[];
  channels: { name: string; weight: number; discountBias: number }[];
  segments: { name: string; weight: number; unitMultiplier: number }[];
  catalog: ProductCatalogItem[];
  customers: string[];
}

function pickWeighted<T extends { weight: number }>(items: T[], rand: () => number): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let target = rand() * total;
  for (const item of items) {
    target -= item.weight;
    if (target <= 0) return item;
  }
  return items[items.length - 1];
}

function generateDatabaseDataset(config: GeneratorConfig): Dataset {
  const rand = createRng(config.seed);
  const records: SalesRecord[] = [];
  const startMs = Date.UTC(config.startYear, 0, 1);
  const endMs = Date.UTC(config.startYear, config.monthsSpan, 0);
  const spanDays = Math.floor((endMs - startMs) / 86400000);

  // Indian retail & B2B seasonality: March FY-end closing spike + Oct/Nov Navratri-Diwali festive peak
  const monthlySeasonality = [0.92, 0.96, 1.24, 0.88, 0.94, 0.98, 0.95, 1.04, 1.12, 1.38, 1.34, 1.16];

  for (let i = 0; i < config.count; i++) {
    const u = rand();
    const biasedProgress = Math.pow(u, 0.86);
    const dayOffset = Math.min(spanDays, Math.floor(biasedProgress * spanDays));
    const dateObj = new Date(startMs + dayOffset * 86400000);
    const monthIdx = dateObj.getUTCMonth();
    const yearProgress = dayOffset / Math.max(1, spanDays);

    const adjustedCatalog = config.catalog.map((item) => ({
      ...item,
      weight: item.weight * (1 + (item.growthBias - 1) * yearProgress),
    }));

    const item = pickWeighted(adjustedCatalog, rand);
    const region = pickWeighted(config.regions, rand);
    const channel = pickWeighted(config.channels, rand);
    const segment = pickWeighted(config.segments, rand);

    const seasonalBoost = monthlySeasonality[monthIdx];
    const baseUnits = Math.max(
      1,
      Math.round((1 + rand() * 5) * segment.unitMultiplier * (0.85 + seasonalBoost * 0.25))
    );

    const discount = Number(
      Math.min(0.28, Math.max(0, channel.discountBias + (rand() - 0.5) * 0.08)).toFixed(2)
    );
    const unitPrice = Math.round(item.basePrice * (0.96 + rand() * 0.08));
    const gross = baseUnits * unitPrice;
    const revenue = Math.round(gross * (1 - discount));
    const costNoise = 0.95 + rand() * 0.1;
    const cost = Math.round(gross * item.costRatio * costNoise);
    const profit = revenue - cost;

    const customer = config.customers[Math.floor(rand() * config.customers.length)];

    records.push({
      id: `${config.id.slice(0, 3).toUpperCase()}-${String(10001 + i)}`,
      date: formatDate(dateObj),
      product: item.product,
      category: item.category,
      region: region.name,
      channel: channel.name,
      segment: segment.name,
      units: baseUnits,
      unitPrice,
      revenue,
      cost,
      profit,
      discount,
      customer,
    });
  }

  records.sort((a, b) => a.date.localeCompare(b.date));

  return {
    id: config.id,
    name: config.name,
    description: config.description,
    sourceType: 'database',
    sourceDetail: config.sourceDetail,
    importedAt: '2026-12-14',
    records,
    isBuiltIn: true,
  };
}

export const BUILT_IN_DATABASES: Dataset[] = [
  generateDatabaseDataset({
    id: 'bharat-commerce',
    name: 'Bharat Commerce DB',
    description:
      'Pan-India omnichannel electronics, audio, and workspace sales across West, South, North, and East zones (INR).',
    sourceDetail: 'postgres://warehouse.bharatcommerce.in/sales_orders_inr',
    seed: 2026041,
    count: 840,
    startYear: 2025,
    monthsSpan: 24,
    regions: [
      { name: 'West India', weight: 34 },
      { name: 'South India', weight: 32 },
      { name: 'North India', weight: 23 },
      { name: 'East & Central', weight: 11 },
    ],
    channels: [
      { name: 'Direct D2C', weight: 36, discountBias: 0.04 },
      { name: 'Flipkart & Amazon IN', weight: 28, discountBias: 0.12 },
      { name: 'B2B Enterprise', weight: 22, discountBias: 0.08 },
      { name: 'Modern Trade Retail', weight: 14, discountBias: 0.15 },
    ],
    segments: [
      { name: 'Enterprise', weight: 26, unitMultiplier: 2.8 },
      { name: 'Mid-Market', weight: 34, unitMultiplier: 1.6 },
      { name: 'Consumer', weight: 40, unitMultiplier: 0.9 },
    ],
    catalog: [
      { product: 'Studio Monitor 32" 4K', category: 'Displays', basePrice: 54990, costRatio: 0.56, weight: 14, growthBias: 1.45 },
      { product: 'Ultrawide Pro 38" Curved', category: 'Displays', basePrice: 82990, costRatio: 0.58, weight: 10, growthBias: 1.35 },
      { product: 'Portable USB-C Display 16"', category: 'Displays', basePrice: 24990, costRatio: 0.54, weight: 8, growthBias: 1.1 },
      { product: 'Acoustic ANC Headphones', category: 'Audio', basePrice: 18990, costRatio: 0.44, weight: 16, growthBias: 1.5 },
      { product: 'Condenser Studio Mic', category: 'Audio', basePrice: 12490, costRatio: 0.41, weight: 12, growthBias: 1.25 },
      { product: 'Reference Desk Speakers', category: 'Audio', basePrice: 31990, costRatio: 0.49, weight: 9, growthBias: 1.15 },
      { product: 'Tactile Aluminum Keyboard', category: 'Peripherals', basePrice: 11490, costRatio: 0.39, weight: 15, growthBias: 1.3 },
      { product: 'Precision Wireless Mouse', category: 'Peripherals', basePrice: 6990, costRatio: 0.36, weight: 16, growthBias: 1.05 },
      { product: 'Thunderbolt 4 Docking Hub', category: 'Peripherals', basePrice: 16990, costRatio: 0.47, weight: 13, growthBias: 1.4 },
      { product: 'Ergo Mesh Task Chair', category: 'Workspace', basePrice: 34990, costRatio: 0.61, weight: 9, growthBias: 0.95 },
      { product: 'Dual-Motor Standing Desk', category: 'Workspace', basePrice: 44990, costRatio: 0.64, weight: 8, growthBias: 0.9 },
      { product: 'Architectural Task Lamp', category: 'Workspace', basePrice: 8490, costRatio: 0.43, weight: 10, growthBias: 1.15 },
    ],
    customers: [
      'Sahyadri Tech Park (Pune)', 'Kaveri Digital Labs (Bengaluru)', 'Deccan Retail Pvt Ltd (Hyderabad)',
      'Indraprastha Ventures (Gurugram)', 'Coromandel Traders (Chennai)', 'Western Ghat Studios (Mumbai)',
      'Direct UPI / Web Buyer', 'Malabar Commerce (Kochi)', 'Bengal Craft Partners (Kolkata)',
      'Sabarmati Office Supply (Ahmedabad)', 'Vindhya Consulting (Noida)', 'Narmada Workspace Co. (Indore)',
    ],
  }),
  generateDatabaseDataset({
    id: 'vayu-cloud-india',
    name: 'Vayu Cloud SaaS India DB',
    description:
      'Indian B2B SaaS annual & quarterly subscription bookings across Bengaluru, Mumbai, Delhi NCR, and Hyderabad.',
    sourceDetail: 'snowflake://vayu_analytics_in/prod/arr_bookings_inr',
    seed: 909122,
    count: 520,
    startYear: 2025,
    monthsSpan: 24,
    regions: [
      { name: 'South India', weight: 40 },
      { name: 'West India', weight: 33 },
      { name: 'North India', weight: 20 },
      { name: 'East & Central', weight: 7 },
    ],
    channels: [
      { name: 'Enterprise Sales', weight: 46, discountBias: 0.08 },
      { name: 'Self-Serve Web', weight: 32, discountBias: 0.02 },
      { name: 'Partner Ecosystem', weight: 22, discountBias: 0.11 },
    ],
    segments: [
      { name: 'Enterprise', weight: 34, unitMultiplier: 3.0 },
      { name: 'Mid-Market', weight: 40, unitMultiplier: 1.6 },
      { name: 'SMB & Startup', weight: 26, unitMultiplier: 0.85 },
    ],
    catalog: [
      { product: 'Vayu Core Workspace', category: 'Core Platform', basePrice: 72000, costRatio: 0.19, weight: 22, growthBias: 1.4 },
      { product: 'GST & Tally Sync Engine', category: 'Data Engine', basePrice: 96000, costRatio: 0.23, weight: 18, growthBias: 1.6 },
      { product: 'Executive BI Suite', category: 'Analytics', basePrice: 84000, costRatio: 0.21, weight: 15, growthBias: 1.35 },
      { product: 'DPDP Compliance & Audit', category: 'Security', basePrice: 54000, costRatio: 0.15, weight: 14, growthBias: 1.3 },
      { product: 'Mumbai Region Dedicated VPC', category: 'Infrastructure', basePrice: 165000, costRatio: 0.34, weight: 9, growthBias: 1.15 },
      { product: 'Priority SLA Support', category: 'Services', basePrice: 42000, costRatio: 0.42, weight: 11, growthBias: 0.95 },
    ],
    customers: [
      'FinStack Bengaluru', 'Bandra Capital Services', 'DLF Logistics Hub', 'Hitech City Health',
      'Godavari Energy Grid', 'Cochin Freight Systems', 'Surat Textile Cloud', 'Jaipur Retail Tech',
    ],
  }),
  generateDatabaseDataset({
    id: 'chola-industrial-in',
    name: 'Chola Industrial Wholesale DB',
    description:
      'Pan-India B2B automation sensors, PLC controllers, and power systems across industrial corridors (INR).',
    sourceDetail: 'mysql://erp.cholaindustrial.co.in/wholesale_ledger',
    seed: 551893,
    count: 460,
    startYear: 2025,
    monthsSpan: 24,
    regions: [
      { name: 'West India', weight: 38 },
      { name: 'South India', weight: 31 },
      { name: 'North India', weight: 21 },
      { name: 'East & Central', weight: 10 },
    ],
    channels: [
      { name: 'Regional Distributor', weight: 46, discountBias: 0.13 },
      { name: 'Direct Account', weight: 36, discountBias: 0.06 },
      { name: 'OEM Contract', weight: 18, discountBias: 0.16 },
    ],
    segments: [
      { name: 'Auto & Manufacturing', weight: 48, unitMultiplier: 2.6 },
      { name: 'Power & Renewables', weight: 30, unitMultiplier: 2.1 },
      { name: 'R&D & Pharma Labs', weight: 22, unitMultiplier: 1.1 },
    ],
    catalog: [
      { product: 'Optical Torque Sensor X4', category: 'Sensors', basePrice: 38500, costRatio: 0.52, weight: 18, growthBias: 1.35 },
      { product: 'Thermal Array Probe', category: 'Sensors', basePrice: 29500, costRatio: 0.48, weight: 14, growthBias: 1.2 },
      { product: 'PLC Motion Controller M8', category: 'Controllers', basePrice: 84000, costRatio: 0.57, weight: 15, growthBias: 1.45 },
      { product: 'DIN-Rail Relay Module', category: 'Controllers', basePrice: 18500, costRatio: 0.55, weight: 13, growthBias: 0.95 },
      { product: '48V Industrial PSU 1200W', category: 'Power Systems', basePrice: 49500, costRatio: 0.63, weight: 12, growthBias: 1.1 },
      { product: 'Field Calibration Kit', category: 'Field Gear', basePrice: 68000, costRatio: 0.44, weight: 10, growthBias: 1.3 },
    ],
    customers: [
      'Chakan Auto Robotics (Pune)', 'Sriperumbudur Precision (Chennai)', 'Manesar Drives Ltd (Gurugram)',
      'Sanand Grid Systems (Ahmedabad)', 'Hosur EV Components', 'Jamshedpur Heavy Engineering',
      'Peenya Machine Tools (Bengaluru)',
    ],
  }),
];
