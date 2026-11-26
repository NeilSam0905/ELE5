import type { EnrichedRow } from './types';
import { applyFilters, computeMetrics } from './metrics';
import { AUDIT_COVERAGE_FLOOR, type KpiContext } from './kpi';
import { lacksNursery } from './insights';

/** The four Main Risks tiles, each with its own detail modal. */
export type RiskKind = 'survival' | 'growth' | 'dry' | 'pending';

export const riskTitleId = (kind: RiskKind) => `risk-modal-${kind}`;

const growthOf = (x: KpiContext['regions'][number]) =>
  x.first && x.last && x.first.seedlingsPlanted > 0
    ? (x.last.seedlingsPlanted - x.first.seedlingsPlanted) / x.first.seedlingsPlanted
    : null;

/** Growth / survival standing of one region within the selected years, plus the rankings. */
export function regionRisk(rows: EnrichedRow[], ctx: KpiContext, region: string) {
  const byGrowth = ctx.regions
    .flatMap((x) => {
      const g = growthOf(x);
      return g === null ? [] : [{ region: x.region, g }];
    })
    .sort((a, b) => b.g - a.g);
  const bySurvival = ctx.regions
    .flatMap((x) =>
      x.m.auditCoverage >= AUDIT_COVERAGE_FLOOR && x.m.survivalRate !== null
        ? [{ region: x.region, v: x.m.survivalRate }]
        : []
    )
    .sort((a, b) => b.v - a.v);
  const point = ctx.regions.find((x) => x.region === region);
  return {
    growth: byGrowth.find((x) => x.region === region)?.g ?? null,
    growthPlace: byGrowth.findIndex((x) => x.region === region) + 1,
    plantedFirst: point?.first?.seedlingsPlanted ?? null,
    plantedLast: point?.last?.seedlingsPlanted ?? null,
    perYear: ctx.years.map((y) => ({
      year: y.year,
      planted: computeMetrics(applyFilters(rows, { years: [y.year], region })).seedlingsPlanted,
    })),
    survival: bySurvival.find((x) => x.region === region)?.v ?? null,
    survivalPlace: bySurvival.findIndex((x) => x.region === region) + 1,
    survivalRanked: bySurvival.length,
    noNursery: lacksNursery(rows, ctx.filters.years, region),
    byGrowth,
    bySurvival,
  };
}

/** Survival of plantings at sites with vs without an on-site nursery (all regions, selected years). */
export function nurseryComparison(rows: EnrichedRow[], years: number[]) {
  const scoped = applyFilters(rows, { years, region: 'All' });
  const withN = computeMetrics(scoped.filter((r) => r.nursery === 'Yes')).survivalRate;
  const withoutN = computeMetrics(scoped.filter((r) => r.nursery === 'No')).survivalRate;
  return { withN, withoutN, helps: withN !== null && withoutN !== null && withN > withoutN };
}
