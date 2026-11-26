import type { Delta, KpiContext } from '../../lib/kpi';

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

/** "Details" link in a card header. Stops the click so the card's own handler doesn't fire twice. */
export function DetailsButton({ title, onOpen }: { title: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="details-link"
      aria-haspopup="dialog"
      aria-label={`${title}: details`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      Details
    </button>
  );
}

export interface YearPointValue {
  year: number;
  value: number | null;
}

/**
 * A small per-year trend line. The y-range is fitted to the values (with headroom) so the
 * direction of change is easy to read; exact figures are in the hover tips and the headline.
 * The latest year with a value is the highlighted point; years still waiting on audits are
 * drawn as hollow dashed points with no line through them.
 */
export function YearTrend({
  points,
  fmt,
  label,
  tone = 'accent',
}: {
  points: YearPointValue[];
  fmt: (v: number) => string;
  label: string;
  /** Line color: brand green, or the "lost" orange when the trend is bad. */
  tone?: 'accent' | 'lost';
}) {
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  if (values.length === 0) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo;
  const pad = span * 0.35;
  // All values equal (or a single point): draw them across the middle.
  const yOf = (v: number) => (span === 0 ? 0.5 : 1 - (v - (lo - pad)) / (span + 2 * pad));
  const xOf = (i: number) => (points.length === 1 ? 0.5 : i / (points.length - 1));

  const coords = points.map((p, i) => ({
    ...p,
    x: xOf(i),
    y: p.value === null ? null : yOf(p.value),
  }));
  const known = coords.filter((c) => c.y !== null);
  const currentYear = known[known.length - 1]?.year;
  const line = known.map((c) => `${c.x * 100},${(c.y as number) * 100}`).join(' ');
  const area =
    known.length > 1 ? `${line} ${known[known.length - 1].x * 100},100 ${known[0].x * 100},100` : '';
  const summary = points
    .map((p) => `${p.year}: ${p.value === null ? 'audits pending' : fmt(p.value)}`)
    .join(', ');

  return (
    <div className={`trend is-${tone}`} role="img" aria-label={`${label} per year. ${summary}`}>
      <div className="trend-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {area && <polygon className="trend-area" points={area} />}
          <polyline className="trend-line" points={line} vectorEffect="non-scaling-stroke" />
        </svg>
        {coords.map((c) => (
          <span
            key={c.year}
            className={`trend-pt ${c.y === null ? 'is-pending' : c.year === currentYear ? 'is-current' : ''}`}
            style={{ left: `${c.x * 100}%`, top: `${(c.y ?? 0.5) * 100}%` }}
          >
            <span className="trend-tip" aria-hidden="true">
              <strong>{c.value === null ? 'Audits pending' : fmt(c.value)}</strong> {c.year}
            </span>
          </span>
        ))}
      </div>
      <div className="trend-axis" aria-hidden="true">
        {coords.map((c) => (
          <span key={c.year} style={{ left: `${c.x * 100}%` }} className={c.y === null ? 'is-pending' : ''}>
            {c.year}
          </span>
        ))}
      </div>
    </div>
  );
}
