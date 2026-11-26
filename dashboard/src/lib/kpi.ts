import { REGIONS, type EnrichedRow } from './types';
import { applyFilters, computeMetrics, type Filters, type Metrics } from './metrics';

/**
 * A year whose plantings are mostly not yet audited (e.g. 2025) gives survival and cost
 * numbers built on a handful of audits. Those years are "provisional": they still count
 * toward volume metrics, but are left out of survival/cost trends and deltas.
 */
export const AUDIT_COVERAGE_FLOOR = 0.5;

export interface YearPoint {
  year: number;
  m: Metrics;
  provisional: boolean;
}

export interface RegionPoint {
  region: string;
  m: Metrics;
  /** Metrics for the first / last selected year (null when only one year is selected). */
  first: Metrics | null;
  last: Metrics | null;
}

export interface KpiContext {
  filters: Filters;
  m: Metrics;
  years: YearPoint[];
  /** Years with enough audits to trust survival and cost figures. */
  auditYears: YearPoint[];
  provisionalYears: YearPoint[];
  /** Every region for the selected years, regardless of the region filter. */
  regions: RegionPoint[];
  dry: Metrics;
  rest: Metrics;
  yearLabel: string;
}

export function buildKpiContext(rows: EnrichedRow[], filters: Filters): KpiContext {
  const sorted = [...filters.years].sort((a, b) => a - b);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const multiYear = sorted.length > 1;

  const scoped = applyFilters(rows, filters);
  const years: YearPoint[] = sorted.map((year) => {
    const m = computeMetrics(applyFilters(rows, { ...filters, years: [year] }));
    return { year, m, provisional: m.n > 0 && m.auditCoverage < AUDIT_COVERAGE_FLOOR };
  });

  const regions: RegionPoint[] = REGIONS.map((region) => ({
    region,
    m: computeMetrics(applyFilters(rows, { years: sorted, region })),
    first: multiYear ? computeMetrics(applyFilters(rows, { years: [first], region })) : null,
    last: multiYear ? computeMetrics(applyFilters(rows, { years: [last], region })) : null,
  }));

  const yearLabel = multiYear ? `${first}–${last}` : `${first}`;

  return {
    filters,
    m: computeMetrics(scoped),
    years,
    auditYears: years.filter((y) => !y.provisional),
    provisionalYears: years.filter((y) => y.provisional),
    regions,
    dry: computeMetrics(scoped.filter((r) => r.isDrySeason)),
    rest: computeMetrics(scoped.filter((r) => !r.isDrySeason)),
    yearLabel,
  };
}

export type Tone = 'good' | 'bad' | 'neutral';
export type GoodDirection = 'up' | 'down' | 'neutral';

export interface Delta {
  raw: number;
  text: string;
  tone: Tone;
  dir: 'up' | 'down' | 'flat';
  fromYear: number;
  toYear: number;
}

const minus = (s: string) => s.replace('-', '−');

export function signedPct(raw: number, digits = 1): string {
  return minus(`${raw > 0 ? '+' : ''}${(raw * 100).toFixed(digits)}%`);
}

export function signedPts(raw: number, digits = 1): string {
  return minus(`${raw > 0 ? '+' : ''}${(raw * 100).toFixed(digits)} pts`);
}

/** Change from the first to the last point: % change, or percentage-point change for rates. */
export function computeDelta(
  points: YearPoint[],
  get: (m: Metrics) => number | null,
  kind: 'pct' | 'pts',
  good: GoodDirection
): Delta | null {
  if (points.length < 2) return null;
  const from = points[0];
  const to = points[points.length - 1];
  const a = get(from.m);
  const b = get(to.m);
  if (a === null || b === null) return null;
  if (kind === 'pct' && a === 0) return null;

  const raw = kind === 'pct' ? (b - a) / a : b - a;
  const dir = Math.abs(raw) < 0.0005 ? 'flat' : raw > 0 ? 'up' : 'down';
  const tone: Tone = good === 'neutral' || dir === 'flat' ? 'neutral' : dir === good ? 'good' : 'bad';
  return {
    raw,
    text: kind === 'pct' ? signedPct(raw) : signedPts(raw),
    tone,
    dir,
    fromYear: from.year,
    toYear: to.year,
  };
}
