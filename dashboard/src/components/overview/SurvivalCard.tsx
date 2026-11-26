import type { CSSProperties } from 'react';
import type { KpiContext } from '../../lib/kpi';
import { fmtCompact, fmtInt, fmtPct } from '../../lib/format';
import { M, deltaFor } from '../kpi/groups';
import { DeltaText, DetailsButton } from '../kpi/parts';
import { IconBadge } from '../Icon';

/** Tree survival: the headline rate as a donut, its trend, and how many trees it adds up to. */
export default function SurvivalCard({ ctx, onOpen }: { ctx: KpiContext; onOpen: () => void }) {
  const rate = ctx.m.survivalRate;
  const delta = deltaFor(M.survival, ctx);
  const donut = { '--pct': `${(rate ?? 0) * 100}%` } as CSSProperties;

  return (
    // The whole card is a mouse shortcut; keyboard users get the Details button.
    <article className="card survival-card is-clickable" onClick={onOpen}>
      {/* Same header row as the other KPI cards, so titles and Details line up across the row */}
      <header className="card-head">
        <h2 className="card-name">
          <IconBadge name="leaf" />
          Tree Survival
        </h2>
        <DetailsButton title="Tree Survival" onOpen={onOpen} />
      </header>

      <div className="survival-body">
        <div
          className={`donut ${rate === null ? 'is-pending' : ''}`}
          style={donut}
          role="img"
          aria-label={
            rate === null
              ? 'Survival rate pending: no audited plantings in this selection'
              : `${fmtPct(rate)} of audited seedlings still alive after 12 months`
          }
        >
          <div className="donut-hole" aria-hidden="true">
            <span className="donut-value">{rate === null ? '—' : fmtPct(rate)}</span>
            <span className="donut-label">{rate === null ? 'pending' : 'survival'}</span>
          </div>
        </div>

        <div className="survival-text">
          <span className="survival-lead">still alive after 12 months</span>
          <DeltaText delta={delta} ctx={ctx} auditDependent />
          {rate === null ? (
            <span className="text-muted">
              {fmtInt(ctx.m.auditedN)} of {fmtInt(ctx.m.n)} plantings audited so far
            </span>
          ) : (
            <span className="survival-trees">
              <b>{fmtCompact(ctx.m.survivingTrees)}</b> surviving trees
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
