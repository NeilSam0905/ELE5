import type { Delta, KpiContext } from '../../lib/kpi';
import { fmtPct } from '../../lib/format';

const ARROW = { up: '▲', down: '▼', flat: '▬' } as const;

/** Signed change with an arrow (direction) and color (good/bad), plus the years it spans. */
export function DeltaText({
  delta,
  ctx,
  auditDependent,
  compact = false,
}: {
  delta: Delta | null;
  ctx: KpiContext;
  auditDependent?: boolean;
  compact?: boolean;
}) {
  if (!delta) return null;
  const pending =
    auditDependent && ctx.provisionalYears.length > 0
      ? ` (${ctx.provisionalYears.map((y) => y.year).join(', ')} pending)`
      : '';
  return (
    <span className={`delta-line ${compact ? 'is-compact' : ''}`}>
      <span className={`delta ${delta.tone}`}>
        <span aria-hidden="true">{ARROW[delta.dir]} </span>
        {delta.text}
      </span>
      {!compact && (
        <span className="delta-span">
          {delta.fromYear}→{delta.toYear}
          {pending}
        </span>
      )}
    </span>
  );
}

/** A labelled ratio bar: the track is a lighter step of the fill's own hue. */
export function MeterRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'accent' | 'bad' | 'warn';
}) {
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div className="meter-row">
      <div className="kpi-line">
        <span className="kpi-line-label">{label}</span>
        <span className="kpi-line-value">{fmtPct(value)}</span>
      </div>
      <div className={`meter is-${tone}`} aria-hidden="true">
        <span style={{ width: `${clamped * 100}%` }} />
      </div>
    </div>
  );
}

export interface MiniPoint {
  year: number;
  value: number | null;
}

/** Tiny per-year columns from a zero baseline; the latest final year is the accent. */
export function MiniColumns({
  points,
  fmt,
  label,
  tone = 'accent',
}: {
  points: MiniPoint[];
  fmt: (v: number) => string;
  label: string;
  /** Color of the highlighted latest column: brand green, or the "lost" orange for a decline. */
  tone?: 'accent' | 'lost';
}) {
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const max = Math.max(0, ...values);
  const accentYear = [...points].reverse().find((p) => p.value !== null)?.year;
  const summary = points
    .map((p) => `${p.year}: ${p.value === null ? 'audits pending' : fmt(p.value)}`)
    .join(', ');

  return (
    <div className="mini-cols" role="img" aria-label={`${label} per year. ${summary}`}>
      {points.map((p) => (
        <div className="mini-col" key={p.year}>
          <div className="mini-col-plot">
            {p.value === null ? (
              <span className="mini-col-pending">pending</span>
            ) : (
              <span
                className={`mini-col-bar ${p.year === accentYear ? `is-${tone}` : ''}`}
                style={{ height: `${max > 0 ? Math.max((p.value / max) * 100, 3) : 0}%` }}
              />
            )}
            <span className="mini-col-tip" aria-hidden="true">
              <strong>{p.value === null ? 'Audits pending' : fmt(p.value)}</strong> {p.year}
            </span>
          </div>
          <span className="mini-col-year" aria-hidden="true">
            {p.year}
          </span>
        </div>
      ))}
    </div>
  );
}
