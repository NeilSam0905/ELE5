import { useState, type ReactNode } from 'react';
import { REGIONS, type EnrichedRow } from '../../lib/types';
import { AUDIT_COVERAGE_FLOOR, computeDelta, signedPct, signedPts, type KpiContext } from '../../lib/kpi';
import { lacksNursery, ordinal } from '../../lib/insights';
import { fmtInt, fmtPct } from '../../lib/format';
import { IconBadge } from '../Icon';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const B = ({ children }: { children: ReactNode }) => <b className="text-strong">{children}</b>;

type Tone = 'risk' | 'warn' | 'good';

/** One of the four tinted tiles. The id lets recommendation links jump straight to it. */
function RiskTile({
  id,
  tone,
  label,
  value,
  children,
}: {
  id: string;
  tone: Tone;
  label: ReactNode;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className={`risk-tile is-${tone}`} id={id}>
      <div className="risk-tile-label">{label}</div>
      <div className="risk-tile-value">{value}</div>
      <div className="risk-tile-body">{children}</div>
    </div>
  );
}

/** Growth / survival standing of one region within the selected years. */
function regionRisk(rows: EnrichedRow[], ctx: KpiContext, region: string) {
  const growthOf = (x: KpiContext['regions'][number]) =>
    x.first && x.last && x.first.seedlingsPlanted > 0
      ? (x.last.seedlingsPlanted - x.first.seedlingsPlanted) / x.first.seedlingsPlanted
      : null;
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
  return {
    growth: byGrowth.find((x) => x.region === region)?.g ?? null,
    survival: bySurvival.find((x) => x.region === region)?.v ?? null,
    survivalPlace: bySurvival.findIndex((x) => x.region === region) + 1,
    survivalRanked: bySurvival.length,
    noNursery: lacksNursery(rows, ctx.filters.years, region),
    byGrowth,
    bySurvival,
  };
}

export default function MainRisks({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const [pickedRegion, setPickedRegion] = useState<string | null>(null);
  const multi = ctx.years.length > 1;
  const firstYear = ctx.years[0].year;
  const lastYear = ctx.years[ctx.years.length - 1].year;

  /* Survival risk: dry-season vs rest-of-year survival */
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  const gap = dry !== null && rest !== null ? dry - rest : null;

  /* Growth risk: the header's region if set, otherwise the region that shrank most
     (or, for a single year, the one keeping the fewest trees alive). */
  const ranks = regionRisk(rows, ctx, REGIONS[0]);
  const weakest = multi
    ? ranks.byGrowth[ranks.byGrowth.length - 1]?.region
    : ranks.bySurvival[ranks.bySurvival.length - 1]?.region;
  const region =
    pickedRegion ?? (ctx.filters.region !== 'All' ? ctx.filters.region : (weakest ?? REGIONS[0]));
  const g = regionRisk(rows, ctx, region);
  const growthTone: Tone = multi && g.growth !== null && g.growth > 0.005 ? 'good' : 'risk';
  const nurseryText = g.noNursery ? 'no on-site nursery' : 'has an on-site nursery';

  /* Dry-season share and how it moved */
  const shareChange = computeDelta(ctx.years, (m) => m.drySeasonShare, 'pts', 'down');

  /* Pending audits */
  const pending = ctx.provisionalYears;
  const pendingAudited = sum(pending.map((y) => y.m.auditedN));
  const pendingTotal = sum(pending.map((y) => y.m.n));

  return (
    <section className="card risks-card" aria-labelledby="risks-title">
      <header className="card-head">
        <h2 className="card-name is-lg" id="risks-title">
          <IconBadge name="alert" tone="risk" />
          Main Risks
        </h2>
      </header>

      <div className="risk-tiles">
        <RiskTile
          id="card-risk-survival"
          tone={gap !== null && gap >= 0 ? 'good' : 'risk'}
          label="Survival risk"
          value={gap === null ? 'Pending' : signedPts(gap, 0)}
        >
          {gap === null || dry === null || rest === null ? (
            <>survival for these years isn't audited yet</>
          ) : (
            <>
              survival when planted in Mar–May · <B>{Math.round(dry * 10)} of 10</B> vs{' '}
              <B>{Math.round(rest * 10)} of 10</B> alive
            </>
          )}
        </RiskTile>

        <RiskTile
          id="card-risk-growth"
          tone={growthTone}
          label={
            <>
              Growth risk ·{' '}
              <select
                className="risk-tile-select"
                aria-label="Growth risk region"
                value={region}
                onChange={(e) => setPickedRegion(e.target.value)}
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </>
          }
          value={
            multi && g.growth !== null
              ? signedPct(g.growth, 0)
              : g.survival !== null
                ? fmtPct(g.survival, 0)
                : 'n/a'
          }
        >
          {multi && g.growth !== null ? (
            <>
              seedlings planted, {firstYear} → {lastYear} · {nurseryText}
            </>
          ) : g.survival !== null ? (
            <>
              12-month survival, <B>{ordinal(g.survivalPlace)}</B> of {g.survivalRanked} regions ·{' '}
              {nurseryText}
            </>
          ) : (
            <>
              too few {region} plantings from {ctx.yearLabel} audited yet to rank survival ·{' '}
              {nurseryText}
            </>
          )}
        </RiskTile>

        <RiskTile
          id="card-risk-dry"
          tone="risk"
          label="Planted Mar–May"
          value={fmtPct(ctx.m.drySeasonShare, 0)}
        >
          of seedlings still planted Mar–May
          {shareChange && (
            <>
              {' '}
              · <B>
                {shareChange.raw > 0 ? '▲' : '▼'} {shareChange.text}
              </B>{' '}
              since {shareChange.fromYear}
            </>
          )}
        </RiskTile>

        {pending.length > 0 ? (
          <RiskTile
            id="card-risk-pending"
            tone="warn"
            label="Pending results"
            value={fmtPct(pendingTotal > 0 ? pendingAudited / pendingTotal : 0, 1)}
          >
            {pending.map((y) => y.year).join(', ')} audited so far · <B>{fmtInt(pendingAudited)}</B> of{' '}
            <B>{fmtInt(pendingTotal)}</B> plantings
          </RiskTile>
        ) : (
          <RiskTile
            id="card-risk-pending"
            tone="good"
            label="Audit coverage"
            value={fmtPct(ctx.m.auditCoverage, 0)}
          >
            of plantings audited · every selected year has survival results
          </RiskTile>
        )}
      </div>
    </section>
  );
}
