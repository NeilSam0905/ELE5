import type { EnrichedRow } from './types';
import { applyFilters, groupBy } from './metrics';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Seedlings lost per main cause (audited plantings only), largest share first. */
export function causesFor(rows: EnrichedRow[], region: string, years: number[]) {
  const audited = applyFilters(rows, { years, region }).filter((r) => r.isAudited && r.lossCause);
  const list = Array.from(groupBy(audited, (r) => r.lossCause as string).entries()).map(
    ([cause, rs]) => ({ cause, lost: sum(rs.map((r) => r.planted - (r.surviving ?? 0))) })
  );
  const total = sum(list.map((c) => c.lost));
  return {
    total,
    list: list
      .map((c) => ({ ...c, share: total > 0 ? c.lost / total : 0 }))
      .sort((a, b) => b.share - a.share),
  };
}

/** True when most of a region's plantings in these years come from sites without an on-site nursery. */
export function lacksNursery(rows: EnrichedRow[], years: number[], region: string): boolean {
  const rs = applyFilters(rows, { years, region });
  return rs.length > 0 && rs.filter((r) => r.nursery === 'No').length / rs.length > 0.5;
}

export const ordinal = (n: number) =>
  `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
