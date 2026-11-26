import type { MouseEvent, ReactNode } from 'react';
import type { EnrichedRow } from '../lib/types';
import { applyFilters, computeMetrics, groupBy } from '../lib/metrics';
import { AUDIT_COVERAGE_FLOOR, type KpiContext } from '../lib/kpi';
import { causesFor, lacksNursery, ordinal } from '../lib/insights';
import { fmtInt, fmtPct, fmtPhp2 } from '../lib/format';
import { IconBadge } from './Icon';

const B = ({ children }: { children: ReactNode }) => <strong>{children}</strong>;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Evidence a recommendation points to: a card on the page, or a KPI card's detail modal. */
type BasedOn = { label: string; href: string } | { label: string; kpi: string };

interface Rec {
  key: string;
  action: string;
  how?: ReactNode;
  reasons: ReactNode[];
  basedOn: BasedOn[];
}

/** Every action and reason is built from the current data, so it stays true under any filter. */
function buildRecs(rows: EnrichedRow[], ctx: KpiContext): Rec[] {
  const recs: Rec[] = [];
  const years = ctx.years.map((y) => y.year);
  const firstYear = years[0];
  const multi = years.length > 1;

  // Per-region figures (all regions, selected years)
  const regions = ctx.regions.map((r) => ({
    region: r.region,
    growth:
      r.first && r.last && r.first.seedlingsPlanted > 0
        ? (r.last.seedlingsPlanted - r.first.seedlingsPlanted) / r.first.seedlingsPlanted
        : null,
    survival:
      r.m.auditCoverage >= AUDIT_COVERAGE_FLOOR && r.m.survivalRate !== null ? r.m.survivalRate : null,
    noNursery: lacksNursery(rows, years, r.region),
  }));
  const bySurvival = regions
    .filter((r) => r.survival !== null)
    .sort((a, b) => (b.survival as number) - (a.survival as number));
  const survivalPlace = (region: string) => bySurvival.findIndex((r) => r.region === region) + 1;

  // 1. Dry season
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  if (dry !== null && rest !== null && rest > dry) {
    const top = causesFor(rows, ctx.filters.region, years).list[0];
    const droughtTop = top && /drought|dry/i.test(top.cause);
    recs.push({
      key: 'dry',
      action: 'Water seedlings planted in Mar–May',
      how: 'Or move more planting to June–February.',
      reasons: [
        ...(droughtTop
          ? [
              <>
                Drought is the <B>#1 cause of death</B>: <B>{fmtPct(top.share, 0)}</B> of seedlings lost
              </>,
            ]
          : []),
        <>
          Only <B>{Math.round(dry * 10)} of 10</B> Mar–May seedlings survive, vs{' '}
          <B>{Math.round(rest * 10)} of 10</B> the rest of the year
        </>,
        <>
          <B>{fmtPct(ctx.m.drySeasonShare, 0)}</B> of seedlings are still planted in Mar–May
        </>,
      ],
      basedOn: [
        { label: 'Survival Risk', href: '#card-risk-survival' },
        { label: 'Causes of Death', href: '#card-risk-causes' },
      ],
    });
  }

  // 2. Nursery for the weakest region that has none
  const candidates = regions.filter((r) => r.noNursery);
  const target = multi
    ? [...candidates].sort((a, b) => (a.growth ?? 0) - (b.growth ?? 0))[0]
    : [...candidates].sort((a, b) => (a.survival ?? 1) - (b.survival ?? 1))[0];
  if (target) {
    const scoped = applyFilters(rows, { years, region: 'All' });
    const withN = computeMetrics(scoped.filter((r) => r.nursery === 'Yes')).survivalRate;
    const withoutN = computeMetrics(scoped.filter((r) => r.nursery === 'No')).survivalRate;
    recs.push({
      key: 'nursery',
      action: `Build an on-site nursery in ${target.region}`,
      how: 'Before the next planting cycle.',
      reasons: [
        ...(target.growth !== null && target.growth < 0
          ? [
              <>
                Planted <B>{fmtPct(Math.abs(target.growth), 0)}</B> fewer seedlings since{' '}
                <B>{firstYear}</B>
              </>,
            ]
          : []),
        ...(target.survival !== null
          ? [
              <>
                Survival <B>{fmtPct(target.survival, 0)}</B>,{' '}
                <B>{ordinal(survivalPlace(target.region))}</B> of {bySurvival.length} regions
              </>,
            ]
          : []),
        ...(withN !== null && withoutN !== null && withN > withoutN
          ? [
              <>
                Regions with a nursery keep <B>{fmtPct(withN, 0)}</B> alive vs{' '}
                <B>{fmtPct(withoutN, 0)}</B> without
              </>,
            ]
          : []),
      ],
      basedOn: [{ label: 'Growth Risk', href: '#card-risk-growth' }],
    });
  }

  // 3. Copy the best region's approach in the weakest ones
  const best = bySurvival[0];
  if (best && bySurvival.length >= 3) {
    const weakest = bySurvival.slice(-2).map((r) => r.region);
    const growthRank =
      [...regions].filter((r) => r.growth !== null).sort((a, b) => (b.growth as number) - (a.growth as number))
        .findIndex((r) => r.region === best.region) + 1;
    recs.push({
      key: 'copy',
      action: `Copy what works in ${best.region}`,
      how: (
        <>
          Pilot its site practices in {weakest[0]} and {weakest[1]}, the lowest-survival regions.
        </>
      ),
      reasons: [
        <>
          Best survival of any region: <B>{fmtPct(best.survival as number, 0)}</B>
        </>,
        ...(best.growth !== null && best.growth > 0
          ? [
              <>
                Planted <B>{fmtPct(best.growth, 0)}</B> more seedlings since <B>{firstYear}</B>
                {growthRank === 1 ? ', the fastest growth' : ''}
              </>,
            ]
          : []),
        ...(!best.noNursery ? [<>Runs an on-site nursery</>] : []),
      ],
      basedOn: [{ label: 'Planting Scale', kpi: 'scale' }],
    });
  }

  // 4. Favor the ecosystem with the cheapest surviving trees
  const eco = Array.from(
    groupBy(applyFilters(rows, ctx.filters), (r) => r.ecosystem).entries()
  ).flatMap(([name, rs]) => {
    const m = computeMetrics(rs);
    return m.auditCoverage >= AUDIT_COVERAGE_FLOOR && m.survivalRate !== null && m.costPerSurvivingTree !== null
      ? [{ name, survival: m.survivalRate, cost: m.costPerSurvivingTree }]
      : [];
  });
  if (eco.length >= 2) {
    const byCost = [...eco].sort((a, b) => a.cost - b.cost);
    const cheap = byCost[0];
    const pricey = byCost[byCost.length - 1];
    const survPlace = [...eco].sort((a, b) => b.survival - a.survival).findIndex((e) => e.name === cheap.name) + 1;
    recs.push({
      key: 'eco',
      action: `Expand ${cheap.name.toLowerCase()} planting where sites allow`,
      how: 'Shift budget toward the ecosystem that keeps the most trees alive per peso.',
      reasons: [
        <>
          <B>{fmtPhp2(cheap.cost)}</B> per surviving tree, vs <B>{fmtPhp2(pricey.cost)}</B> for{' '}
          {pricey.name.toLowerCase()}
        </>,
        <>
          Survival <B>{fmtPct(cheap.survival, 0)}</B>, <B>{ordinal(survPlace)}</B> of {eco.length}{' '}
          ecosystems
        </>,
      ],
      basedOn: [{ label: 'Cost Efficiency', kpi: 'cost' }],
    });
  }

  // 5. Years whose audits haven't landed
  const pending = ctx.provisionalYears;
  if (pending.length > 0) {
    const label = pending.map((y) => y.year).join(', ');
    const audited = sum(pending.map((y) => y.m.auditedN));
    const total = sum(pending.map((y) => y.m.n));
    recs.push({
      key: 'pending',
      action: `Report ${label} tree counts only, for now`,
      how: 'Add survival and cost once the 12-month audits are in.',
      reasons: [
        <>
          Only <B>{fmtPct(total > 0 ? audited / total : 0, 1)}</B> of {label} plantings audited (
          {fmtInt(audited)} of {fmtInt(total)})
        </>,
        <>Survival and cost can't be judged before a planting's 12-month audit</>,
      ],
      basedOn: [{ label: 'Pending Results', href: '#card-risk-pending' }],
    });
  }

  return recs;
}

/** Scroll to the evidence card and flash it, so it's obvious where the link landed. */
function jumpTo(e: MouseEvent<HTMLAnchorElement>, href: string) {
  const el = document.querySelector<HTMLElement>(href);
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  history.replaceState(null, '', href);
  el.classList.remove('is-flash');
  void el.offsetWidth; // restart the animation if the same card is clicked twice
  el.classList.add('is-flash');
  window.setTimeout(() => el.classList.remove('is-flash'), 2000);
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

export default function RecommendationList({
  rows,
  ctx,
  onOpenKpi,
}: {
  rows: EnrichedRow[];
  ctx: KpiContext;
  /** Opens a KPI card's detail modal (for evidence that now lives inside one). */
  onOpenKpi: (id: string) => void;
}) {
  const recs = buildRecs(rows, ctx);
  return (
    <section className="card recs-card" aria-labelledby="recs-title">
      <header className="card-head">
        <h2 className="card-name is-lg" id="recs-title">
          <IconBadge name="checklist" />
          Recommended Actions
        </h2>
        {recs.length > 0 && <span className="card-meta">{recs.length} actions · scroll for more</span>}
      </header>

      {recs.length === 0 ? (
        <p className="empty-note">No actions stand out for this selection.</p>
      ) : (
        <div className="recs-scroll" tabIndex={0} role="region" aria-label="Recommended actions, scrollable">
          <table className="recs-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Action</th>
                <th scope="col">Key evidence</th>
                <th scope="col">Based on</th>
              </tr>
            </thead>
            <tbody>
              {recs.map((r, i) => (
                <tr key={r.key}>
                  <td>
                    <span className="rec-number">{i + 1}</span>
                  </td>
                  <td>
                    <div className="rec-action">{r.action}</div>
                    {r.how && <div className="rec-how">{r.how}</div>}
                  </td>
                  <td>
                    <div className="rec-why">
                      {r.reasons[0] ?? <span className="text-muted">See the linked card</span>}
                    </div>
                    {r.reasons.length > 1 && (
                      <ul className="rec-more">
                        {r.reasons.slice(1).map((reason, j) => (
                          <li key={j}>{reason}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>
                    <div className="rec-links">
                      {r.basedOn.map((b) =>
                        'kpi' in b ? (
                          <button
                            key={b.kpi}
                            type="button"
                            className="rec-link"
                            aria-haspopup="dialog"
                            onClick={() => onOpenKpi(b.kpi)}
                          >
                            {b.label} details
                          </button>
                        ) : (
                          <a key={b.href} href={b.href} className="rec-link" onClick={(e) => jumpTo(e, b.href)}>
                            {b.label}
                          </a>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
