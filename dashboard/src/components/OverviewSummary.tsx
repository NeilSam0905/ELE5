import type { ReactNode } from 'react';
import { computeDelta, type KpiContext } from '../lib/kpi';
import { fmtCompact, fmtPct } from '../lib/format';

const B = ({ children }: { children: ReactNode }) => <strong>{children}</strong>;

/**
 * The briefing's one-line story (planting vs survival), kept on the page above the KPI cards
 * so it's seen without opening anything. Built from the data, so it follows the filters.
 */
export default function OverviewSummary({ ctx }: { ctx: KpiContext }) {
  const planted = computeDelta(ctx.years, (m) => m.seedlingsPlanted, 'pct', 'up');
  const survival = computeDelta(ctx.auditYears, (m) => m.survivalRate, 'pts', 'up');
  const rate = ctx.m.survivalRate;
  const where = ctx.filters.region === 'All' ? null : ctx.filters.region;

  if (!planted) {
    return (
      <p className="bp-summary">
        {where ? `In ${where}, ` : ''}
        <B>{fmtCompact(ctx.m.seedlingsPlanted)}</B> seedlings were planted in <B>{ctx.yearLabel}</B>
        {rate !== null && (
          <>
            , and <B>{fmtPct(rate, 0)}</B> were still alive a year later
          </>
        )}
        .
      </p>
    );
  }

  let survivalPart: ReactNode = null;
  if (survival && rate !== null) {
    const a = ctx.auditYears[0].m.survivalRate ?? 0;
    const b = ctx.auditYears[ctx.auditYears.length - 1].m.survivalRate ?? 0;
    survivalPart =
      Math.abs(survival.raw) < 0.02 ? (
        <>
          , while survival stayed flat at about <B>{fmtPct(rate, 0)}</B>
        </>
      ) : (
        <>
          , while survival {survival.raw > 0 ? 'rose' : 'fell'} from <B>{fmtPct(a, 0)}</B> to{' '}
          <B>{fmtPct(b, 0)}</B>
        </>
      );
  }

  return (
    <p className="bp-summary">
      {where ? `In ${where}, seedlings` : 'Seedlings'} planted {planted.raw >= 0 ? 'grew' : 'fell'}{' '}
      <B>{fmtPct(Math.abs(planted.raw), 0)}</B> from <B>{planted.fromYear}</B> to{' '}
      <B>{planted.toYear}</B>
      {survivalPart}.
    </p>
  );
}
