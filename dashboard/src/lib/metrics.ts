import raw from '../data/combined.json';
import type { EnrichedRow, PlantingRow } from './types';

function enrich(row: PlantingRow): EnrichedRow {
  const [y, m] = row.date.split('-').map(Number);
  return {
    ...row,
    year: y,
    month: m,
    isDrySeason: m >= 3 && m <= 5,
    isAudited: row.auditId !== null,
    totalCost: row.seedlingCost + row.sitePrepCost,
  };
}

export const ALL_ROWS: EnrichedRow[] = (raw as PlantingRow[]).map(enrich);

export interface Filters {
  years: number[];
  region: string | 'All';
}

export function applyFilters(rows: EnrichedRow[], f: Filters): EnrichedRow[] {
  return rows.filter(
    (r) => f.years.includes(r.year) && (f.region === 'All' || r.region === f.region)
  );
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export interface Metrics {
  seedlingsPlanted: number;
  hectaresCovered: number;
  survivalRate: number | null;
  survivingTrees: number;
  costPerSurvivingTree: number | null;
  auditCoverage: number;
  drySeasonShare: number;
  volunteerHoursPer1000: number;
  /** Audited spend ÷ seedlings planted in those audited plantings (cost if every seedling lived). */
  costPerAuditedSeedling: number | null;
  volunteerHours: number;
  /** Seedlings planted in plantings that have reached their 12-month audit. */
  plantedAudited: number;
  n: number;
  auditedN: number;
}

export function computeMetrics(rows: EnrichedRow[]): Metrics {
  const planted = sum(rows.map((r) => r.planted));
  const hectares = sum(rows.map((r) => r.hectares));
  const audited = rows.filter((r) => r.isAudited);
  const survivingSum = sum(audited.map((r) => r.surviving ?? 0));
  const plantedAudited = sum(audited.map((r) => r.planted));
  const costAudited = sum(audited.map((r) => r.totalCost));
  const dryPlanted = sum(rows.filter((r) => r.isDrySeason).map((r) => r.planted));
  const volunteerHours = sum(rows.map((r) => r.volunteerHours));

  return {
    seedlingsPlanted: planted,
    hectaresCovered: hectares,
    survivalRate: plantedAudited > 0 ? survivingSum / plantedAudited : null,
    survivingTrees: survivingSum,
    costPerSurvivingTree: survivingSum > 0 ? costAudited / survivingSum : null,
    auditCoverage: rows.length > 0 ? audited.length / rows.length : 0,
    drySeasonShare: planted > 0 ? dryPlanted / planted : 0,
    volunteerHoursPer1000: planted > 0 ? volunteerHours / (planted / 1000) : 0,
    costPerAuditedSeedling: plantedAudited > 0 ? costAudited / plantedAudited : null,
    volunteerHours,
    plantedAudited,
    n: rows.length,
    auditedN: audited.length,
  };
}

export function groupBy<K extends string>(
  rows: EnrichedRow[],
  key: (r: EnrichedRow) => K
): Map<K, EnrichedRow[]> {
  const m = new Map<K, EnrichedRow[]>();
  for (const r of rows) {
    const k = key(r);
    const arr = m.get(k);
    if (arr) arr.push(r);
    else m.set(k, [r]);
  }
  return m;
}
