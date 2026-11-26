import type { ReactNode } from 'react';
import type { KpiContext } from '../../lib/kpi';
import { deltaFor, valueOf, type KpiGroup } from '../kpi/groups';
import { DeltaText, DetailsButton, YearTrend } from '../kpi/parts';
import { IconBadge, type IconName } from '../Icon';

/** A compact KPI card: headline value, change since the first year, and a per-year trend line. */
export default function KpiTile({
  group,
  ctx,
  icon,
  tone = 'accent',
  caption,
  onOpen,
}: {
  group: KpiGroup;
  ctx: KpiContext;
  icon: IconName;
  tone?: 'accent' | 'risk';
  caption: ReactNode;
  onOpen: () => void;
}) {
  const p = group.primary;
  const delta = deltaFor(p, ctx);
  const points = ctx.years.map((y) => ({
    year: y.year,
    value: p.auditDependent && y.provisional ? null : p.get(y.m),
  }));

  return (
    // The whole card is a mouse shortcut; keyboard users get the Details button.
    <article className="card kpi-tile is-clickable" onClick={onOpen}>
      <header className="card-head">
        <h2 className="card-name">
          <IconBadge name={icon} tone={tone} />
          {group.title}
        </h2>
        <DetailsButton title={group.title} onOpen={onOpen} />
      </header>

      <div className="kpi-value-row">
        <span className="kpi-value">{valueOf(p, ctx.m)}</span>
        <DeltaText delta={delta} ctx={ctx} auditDependent={p.auditDependent} />
      </div>
      <p className="kpi-caption">{caption}</p>

      {points.length > 1 && (
        <YearTrend
          label={p.label}
          fmt={p.fmt}
          points={points}
          tone={delta?.tone === 'bad' ? 'lost' : 'accent'}
        />
      )}
    </article>
  );
}
