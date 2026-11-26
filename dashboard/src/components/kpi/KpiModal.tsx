import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AUDIT_COVERAGE_FLOOR, signedPct, type KpiContext, type RegionPoint } from '../../lib/kpi';
import { ALL_ROWS, applyFilters, computeMetrics, groupBy, type Filters, type Metrics } from '../../lib/metrics';
import type { Scheme } from '../../lib/palette';
import { fmtInt, fmtPct, fmtPhp2 } from '../../lib/format';
import { niceTicks } from '../../lib/chartUtils';
import FilterBar from '../FilterBar';
import OutcomeChart from '../charts/OutcomeChart';
import { deltaFor, valueOf, type KpiGroup, type MetricDef } from './groups';
import { DeltaText } from './parts';

export default function KpiModal({
  group,
  ctx,
  scheme,
  onFiltersChange,
  onClose,
}: {
  group: KpiGroup;
  ctx: KpiContext;
  scheme: Scheme;
  /** Same setter as the navbar, so the modal and the dashboard always share one filter. */
  onFiltersChange: (f: Filters) => void;
  onClose: () => void;
}) {
  const titleId = `kpi-modal-${group.id}`;
  const multiYear = ctx.years.length > 1;
  const hasPending =
    ctx.provisionalYears.length > 0 && group.tableMetrics.some((d) => d.auditDependent);
  const isPending = (def: MetricDef, provisional: boolean) => def.auditDependent && provisional;

  return (
    <div className="modal-inner">
      <header className="modal-header">
        <h2 id={titleId}>{group.title}</h2>
        <div className="modal-header-tools">
          <div className="modal-filters">
            <FilterBar filters={ctx.filters} setFilters={onFiltersChange} />
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close"
            data-autofocus
          >
            ✕
          </button>
        </div>
      </header>

      <div className="modal-body">
        <div className="modal-stats">
          {group.tableMetrics.map((def) => (
            <div className="modal-stat" key={def.key}>
              <div className="modal-stat-label">
                <span>{def.label}</span>
                <InfoTip id={`def-${group.id}-${def.key}`} label={def.label} text={def.definition} />
              </div>
              <div className="modal-stat-value">{valueOf(def, ctx.m)}</div>
              <DeltaText delta={deltaFor(def, ctx)} ctx={ctx} auditDependent={def.auditDependent} />
            </div>
          ))}
        </div>

        <div className="modal-grid">
          {multiYear && (
            <section className="modal-block">
              <h3>{group.primary.label} per year</h3>
              <p className="modal-caption">
                {ctx.filters.region === 'All' ? 'All regions' : ctx.filters.region}
                {group.outcomeChart
                  ? ' · split by what happened to them'
                  : hasPending && group.primary.auditDependent
                    ? ' · * audits pending'
                    : ''}
              </p>
              {group.outcomeChart ? (
                <OutcomeChart ctx={ctx} scheme={scheme} height={220} />
              ) : (
                <YearChart ctx={ctx} def={group.primary} scheme={scheme} />
              )}
            </section>
          )}

          <section className="modal-block">
            <h3>Year-by-year figures</h3>
            <p className="modal-caption">
              {ctx.filters.region === 'All' ? 'All regions' : ctx.filters.region}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    {ctx.years.map((y) => (
                      <th scope="col" key={y.year}>
                        {y.year}
                      </th>
                    ))}
                    {multiYear && (
                      <th scope="col" className="col-total">
                        {ctx.yearLabel}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {group.tableMetrics.map((def) => (
                    <tr key={def.key}>
                      <th scope="row">{def.label}</th>
                      {ctx.years.map((y) => (
                        <td key={y.year}>
                          {isPending(def, y.provisional) ? (
                            <span className="pending">pending*</span>
                          ) : (
                            valueOf(def, y.m)
                          )}
                        </td>
                      ))}
                      {multiYear && <td className="col-total">{valueOf(def, ctx.m)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasPending && (
              <p className="footnote">
                *{' '}
                {ctx.provisionalYears
                  .map((y) => `${y.year}: ${fmtInt(y.m.auditedN)} of ${fmtInt(y.m.n)} plantings audited`)
                  .join('; ')}
                . Too few to report survival or cost for that year; the {ctx.yearLabel} column
                still includes them.
              </p>
            )}
          </section>
        </div>

        <section className="modal-block">
          <h3>By region</h3>
          <p className="modal-caption">
            {group.regionCaption}
            {ctx.filters.region !== 'All' && ` ${ctx.filters.region} is highlighted.`}
          </p>
          <RegionTable group={group} ctx={ctx} />
        </section>

        {group.ecosystems && (
          <section className="modal-block">
            <h3>By ecosystem</h3>
            <p className="modal-caption">
              Sorted by cost per surviving tree, cheapest first
              {ctx.filters.region !== 'All' ? `, ${ctx.filters.region} only` : ''}.
            </p>
            <EcosystemTable ctx={ctx} />
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------- Helpers shared by the region and ecosystem tables ---------- */

/** Survival only counts once enough of the plantings have been audited. */
const trustedSurvival = (m: Metrics) =>
  m.auditCoverage >= AUDIT_COVERAGE_FLOOR ? m.survivalRate : null;

const growthOf = (r: RegionPoint) =>
  r.first && r.last && r.first.seedlingsPlanted > 0
    ? (r.last.seedlingsPlanted - r.first.seedlingsPlanted) / r.first.seedlingsPlanted
    : null;

function Badges({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <span className="bp-badges">
      {items.map((b) => (
        <span key={b} className="bp-badge">
          {b}
        </span>
      ))}
    </span>
  );
}

function EcosystemTable({ ctx }: { ctx: KpiContext }) {
  const scoped = applyFilters(ALL_ROWS, ctx.filters);
  const list = Array.from(groupBy(scoped, (r) => r.ecosystem).entries())
    .map(([name, rs]) => {
      const m = computeMetrics(rs);
      const survival = trustedSurvival(m);
      return {
        name,
        survival,
        cost: survival === null ? null : m.costPerSurvivingTree,
        perSeedling: survival === null ? null : m.costPerAuditedSeedling,
      };
    })
    .sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity));

  const costs = list.flatMap((e) => (e.cost === null ? [] : [e.cost]));
  const survivals = list.flatMap((e) => (e.survival === null ? [] : [e.survival]));
  const cheapest = costs.length ? Math.min(...costs) : null;
  const best = survivals.length ? Math.max(...survivals) : null;
  const maxCost = Math.max(1e-9, ...costs);

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Ecosystem</th>
            <th scope="col">Cost per surviving tree</th>
            <th scope="col">Cost per seedling planted</th>
            <th scope="col">Alive after 12 months</th>
          </tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.name}>
              <th scope="row">
                {e.name}
                <Badges
                  items={[
                    ...(e.cost !== null && e.cost === cheapest ? ['Cheapest'] : []),
                    ...(e.survival !== null && e.survival === best ? ['Best survival'] : []),
                  ]}
                />
              </th>
              <td>
                {e.cost === null ? (
                  <span className="pending">pending</span>
                ) : (
                  <span className="cell-bar">
                    <span className="cell-bar-track" aria-hidden="true">
                      <span className="cell-bar-fill" style={{ width: `${(e.cost / maxCost) * 100}%` }} />
                    </span>
                    <span>{fmtPhp2(e.cost)}</span>
                  </span>
                )}
              </td>
              <td>{e.perSeedling === null ? '—' : fmtPhp2(e.perSeedling)}</td>
              <td>{e.survival === null ? <span className="pending">pending</span> : fmtPct(e.survival)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ⓘ button that reveals how a metric is measured, on hover or keyboard focus. */
function InfoTip({ id, label, text }: { id: string; label: string; text: string }) {
  return (
    <span className="info">
      <button
        type="button"
        className="info-btn"
        aria-label={`How "${label}" is measured`}
        aria-describedby={id}
      >
        i
      </button>
      <span role="tooltip" id={id} className="info-pop">
        <strong>How it's measured</strong>
        {text}
      </span>
    </span>
  );
}

function YearChart({ ctx, def, scheme }: { ctx: KpiContext; def: MetricDef; scheme: Scheme }) {
  const data = ctx.years.map((y) => {
    const pending = def.auditDependent && y.provisional;
    return { label: pending ? `${y.year}*` : String(y.year), value: pending ? null : def.get(y.m) };
  });
  let accentIdx = -1;
  data.forEach((d, i) => {
    if (d.value !== null) accentIdx = i;
  });
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value ?? 0)));

  const axis = {
    tick: { fill: scheme.muted, fontSize: 12 },
    stroke: scheme.baseline,
    tickLine: false,
    axisLine: { stroke: scheme.baseline },
  };

  return (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={data} margin={{ top: 22, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke={scheme.gridline} />
        <XAxis dataKey="label" {...axis} />
        <YAxis
          {...axis}
          width={52}
          ticks={ticks}
          domain={[0, ticks[ticks.length - 1]]}
          tickFormatter={(v) => def.axis(v)}
        />
        <Tooltip
          cursor={{ fill: scheme.gridline, opacity: 0.5 }}
          contentStyle={{
            background: scheme.surface1,
            border: `1px solid ${scheme.border}`,
            borderRadius: 8,
            fontSize: 12.5,
            color: scheme.textPrimary,
          }}
          formatter={(v: any) => [v === null ? 'audits pending' : def.fmt(v), def.label]}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={d.label} fill={i === accentIdx ? scheme.accent : scheme.deemph} />
          ))}
          <LabelList
            dataKey="value"
            position="top"
            formatter={(v: any) => (v === null || v === undefined ? '' : def.fmt(v))}
            style={{ fontSize: 12, fontWeight: 600, fill: scheme.textSecondary }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function RegionTable({ group, ctx }: { group: KpiGroup; ctx: KpiContext }) {
  const p = group.primary;
  const rows = [...ctx.regions].sort((a, b) => {
    const va = p.get(a.m);
    const vb = p.get(b.m);
    if (va === null) return 1;
    if (vb === null) return -1;
    return group.regionSort === 'desc' ? vb - va : va - vb;
  });
  const max = Math.max(0, ...rows.map((r) => p.get(r.m) ?? 0));

  // Planting Scale adds growth over the range and survival, with best-in-class badges.
  const showGrowth = group.regionGrowth && ctx.years.length > 1;
  const showSurvival = group.regionGrowth;
  const growths = rows.flatMap((r) => {
    const g = growthOf(r);
    return g === null ? [] : [g];
  });
  const topGrowth = growths.length ? Math.max(...growths) : null;
  const survivals = rows.flatMap((r) => {
    const s = trustedSurvival(r.m);
    return s === null ? [] : [s];
  });
  const topSurvival = survivals.length ? Math.max(...survivals) : null;

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Region</th>
            {group.tableMetrics.map((def) => (
              <th scope="col" key={def.key}>
                {def.label}
              </th>
            ))}
            {showGrowth && (
              <th scope="col">
                Growth {ctx.years[0].year} → {ctx.years[ctx.years.length - 1].year}
              </th>
            )}
            {showSurvival && <th scope="col">Alive after 12 months</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pv = p.get(r.m);
            const g = growthOf(r);
            const s = trustedSurvival(r.m);
            const badges = group.regionGrowth
              ? [
                  ...(showGrowth && g !== null && topGrowth !== null && topGrowth > 0 && g === topGrowth
                    ? ['Fastest growth']
                    : []),
                  ...(s !== null && s === topSurvival ? ['Best survival'] : []),
                ]
              : [];
            return (
              <tr key={r.region} className={r.region === ctx.filters.region ? 'is-selected' : ''}>
                <th scope="row">
                  {r.region}
                  <Badges items={badges} />
                </th>
                {group.tableMetrics.map((def, i) =>
                  i === 0 ? (
                    <td key={def.key}>
                      <span className="cell-bar">
                        <span className="cell-bar-track" aria-hidden="true">
                          <span
                            className="cell-bar-fill"
                            style={{ width: `${pv !== null && max > 0 ? (pv / max) * 100 : 0}%` }}
                          />
                        </span>
                        <span>{valueOf(def, r.m)}</span>
                      </span>
                    </td>
                  ) : (
                    <td key={def.key}>{valueOf(def, r.m)}</td>
                  )
                )}
                {showGrowth && (
                  <td>
                    {g === null ? (
                      '—'
                    ) : (
                      <span className={`delta ${g < 0 ? 'bad' : 'good'}`}>
                        {signedPct(g, Math.abs(g) < 0.1 ? 1 : 0)}
                      </span>
                    )}
                  </td>
                )}
                {showSurvival && (
                  <td>{s === null ? <span className="pending">pending</span> : fmtPct(s)}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
