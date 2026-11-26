import { useState } from 'react';
import type { EnrichedRow } from '../../lib/types';
import { signedPts, type KpiContext } from '../../lib/kpi';
import { causesFor } from '../../lib/insights';
import { fmtCompact, fmtInt, fmtPct } from '../../lib/format';
import { IconBadge } from '../Icon';

/** What the lost seedlings died of, for all selected years or one picked year. */
export default function CausesCard({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const [picked, setPicked] = useState<number | 'all'>('all');
  const multi = ctx.years.length > 1;
  const sel = picked === 'all' || ctx.years.some((y) => y.year === picked) ? picked : 'all';
  const point = sel === 'all' ? null : (ctx.years.find((y) => y.year === sel) ?? null);
  const idx = point ? ctx.years.indexOf(point) : -1;
  const prev = idx > 0 && !ctx.years[idx - 1].provisional ? ctx.years[idx - 1] : null;
  const years = sel === 'all' ? ctx.years.map((y) => y.year) : [sel];

  const now = causesFor(rows, ctx.filters.region, years);
  const before = prev ? causesFor(rows, ctx.filters.region, [prev.year]) : null;
  const maxShare = Math.max(1e-9, ...now.list.map((c) => c.share));
  const scope = `${sel === 'all' ? ctx.yearLabel : sel}${ctx.filters.region !== 'All' ? ` · ${ctx.filters.region}` : ''}`;

  return (
    <section className="card causes-card" id="card-risk-causes" aria-labelledby="causes-title">
      <header className="card-head is-wrap">
        <h2 className="card-name is-lg" id="causes-title">
          <IconBadge name="bars" tone="risk" />
          Causes of Death
        </h2>
        <div className="card-head-side">
          <span className="card-meta">
            {point?.provisional ? (
              scope
            ) : (
              <>
                Share of <b className="text-strong">{fmtCompact(now.total)}</b> seedlings lost · {scope}
              </>
            )}
          </span>
          {multi && (
            <select
              className="mini-select"
              aria-label="Causes of death year"
              value={String(sel)}
              onChange={(e) => setPicked(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            >
              <option value="all">All years</option>
              {ctx.years.map((y) => (
                <option key={y.year} value={y.year}>
                  {y.year}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {point?.provisional ? (
        <p className="empty-note">
          Only {fmtInt(point.m.auditedN)} of {fmtInt(point.m.n)} plantings from {point.year} have been
          audited, too few to say what killed them yet.
        </p>
      ) : now.list.length === 0 ? (
        <p className="empty-note">No audited losses in this selection.</p>
      ) : (
        <div className={`cause-rows ${before ? 'has-change' : ''}`} role="table" aria-label="Causes of death">
          {before && (
            <div className="cause-row is-head" role="row">
              <span role="columnheader">Cause</span>
              <span role="columnheader" aria-hidden="true" />
              <span role="columnheader" className="num">
                Share
              </span>
              <span role="columnheader" className="num">
                vs {prev?.year}
              </span>
            </div>
          )}
          {now.list.map((c, i) => {
            const was = before?.list.find((b) => b.cause === c.cause)?.share ?? null;
            const change = was === null ? null : c.share - was;
            return (
              <div className="cause-row" role="row" key={c.cause}>
                <span className="cause-label" role="rowheader" title={c.cause}>
                  {c.cause}
                </span>
                <span className="hbar" role="cell" aria-hidden="true">
                  <span
                    className={i === 0 ? 'is-lost' : 'is-neutral'}
                    style={{ width: `${(c.share / maxShare) * 100}%` }}
                  />
                </span>
                <b className="num" role="cell">
                  {fmtPct(c.share, 0)}
                </b>
                {before && (
                  <span className="num cause-change" role="cell">
                    {change === null || Math.abs(change) < 0.0005
                      ? '—'
                      : `${change > 0 ? '▲' : '▼'} ${signedPts(change)}`}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
