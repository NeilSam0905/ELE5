import type { KpiContext } from '../../lib/kpi';
import { deltaFor, valueOf, type KpiGroup } from './groups';
import { DeltaText, MiniColumns } from './parts';

export default function KpiCard({
  group,
  ctx,
  onOpen,
}: {
  group: KpiGroup;
  ctx: KpiContext;
  onOpen: () => void;
}) {
  const p = group.primary;
  const Extra = group.CardExtra;
  const note = group.cardNote(ctx);
  const multiYear = ctx.years.length > 1;

  return (
    // The whole card is a mouse shortcut; keyboard users get the Details button.
    <article className="kpi-card" onClick={onOpen}>
      <header className="kpi-card-head">
        <h2 className="kpi-card-title">{group.title}</h2>
        <button
          type="button"
          className="kpi-more"
          aria-haspopup="dialog"
          aria-label={`${group.title}: details`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          Details <span aria-hidden="true">→</span>
        </button>
      </header>

      <div className="kpi-hero">
        <span className="kpi-hero-value">{valueOf(p, ctx.m)}</span>
        <span className="kpi-hero-unit">{group.unit}</span>
      </div>
      <DeltaText delta={deltaFor(p, ctx)} ctx={ctx} auditDependent={p.auditDependent} />

      {multiYear && (
        <MiniColumns
          label={p.label}
          fmt={p.fmt}
          points={ctx.years.map((y) => ({
            year: y.year,
            value: p.auditDependent && y.provisional ? null : p.get(y.m),
          }))}
        />
      )}

      {group.cardRows.length > 0 && (
        <div className="kpi-rows">
          {group.cardRows.map((def) => (
            <div className="kpi-line" key={def.key}>
              <span className="kpi-line-label">{def.label}</span>
              <span className="kpi-line-value">
                {valueOf(def, ctx.m)}
                <DeltaText delta={deltaFor(def, ctx)} ctx={ctx} compact />
              </span>
            </div>
          ))}
        </div>
      )}

      {Extra && <Extra ctx={ctx} />}

      {note && <p className="kpi-note">{note}</p>}
    </article>
  );
}
