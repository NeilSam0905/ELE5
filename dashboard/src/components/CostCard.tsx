import type { KpiContext } from '../lib/kpi';
import { fmtPct, fmtPhp2 } from '../lib/format';
import { IconBadge } from './Icon';

/**
 * Splits each surviving tree's cost into what it cost itself vs. the seedlings that died
 * alongside it, then shows the regional range and the seasonal survival gap behind it.
 */
export default function CostCard({ ctx }: { ctx: KpiContext }) {
  const per = ctx.m.costPerSurvivingTree;
  const own = ctx.m.costPerAuditedSeedling;
  const ranked = ctx.regions
    .flatMap((r) => {
      const v = r.m.costPerSurvivingTree;
      return v === null || r.m.n === 0 ? [] : [{ region: r.region, v }];
    })
    .sort((a, b) => a.v - b.v);
  const cheapest = ranked[0];
  const priciest = ranked.length > 1 ? ranked[ranked.length - 1] : null;
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;

  return (
    <section className="card cost-card" aria-labelledby="cost-title">
      <header className="card-head">
        <h2 className="card-name is-lg" id="cost-title">
          <IconBadge name="pie" />
          Cost per Surviving Tree
        </h2>
        {per !== null && <span className="card-meta">{fmtPhp2(per)} split</span>}
      </header>

      {per === null || own === null ? (
        <p className="empty-note">
          Cost per surviving tree needs 12-month audits; none are in for this selection yet.
        </p>
      ) : (
        <div
          className="split-bar"
          role="img"
          aria-label={`Of ${fmtPhp2(per)} per surviving tree, ${fmtPhp2(own)} paid for seedlings that survived and ${fmtPhp2(per - own)} for seedlings that died`}
        >
          <span className="split-own" style={{ width: `${(own / per) * 100}%` }} title={`${fmtPhp2(own)} survived`}>
            {fmtPhp2(own)} survived
          </span>
          <span className="split-lost" title={`${fmtPhp2(per - own)} died`}>
            {fmtPhp2(per - own)} died
          </span>
        </div>
      )}

      {cheapest && (
        <div className="cost-range">
          <div className={`cost-range-box ${cheapest.region === ctx.filters.region ? 'is-selected' : ''}`}>
            <div className="cost-range-label">Lowest · {cheapest.region}</div>
            <b>{fmtPhp2(cheapest.v)}</b>
          </div>
          {priciest && (
            <div className={`cost-range-box ${priciest.region === ctx.filters.region ? 'is-selected' : ''}`}>
              <div className="cost-range-label">Highest · {priciest.region}</div>
              <b>{fmtPhp2(priciest.v)}</b>
            </div>
          )}
        </div>
      )}

      {dry !== null && rest !== null && (
        <div className="season-bars">
          <span className="eyebrow">12-month survival by season</span>
          <div className="season-row">
            <span>Planted Mar–May</span>
            <span className="hbar is-sm" aria-hidden="true">
              <span className="is-lost" style={{ width: `${dry * 100}%` }} />
            </span>
            <b>{fmtPct(dry)}</b>
          </div>
          <div className="season-row">
            <span>Rest of the year</span>
            <span className="hbar is-sm" aria-hidden="true">
              <span className="is-accent" style={{ width: `${rest * 100}%` }} />
            </span>
            <b>{fmtPct(rest)}</b>
          </div>
        </div>
      )}
    </section>
  );
}
