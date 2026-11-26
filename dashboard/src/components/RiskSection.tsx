import { useState, type ReactNode } from 'react';
import { REGIONS, type EnrichedRow } from '../lib/types';
import { applyFilters, computeMetrics } from '../lib/metrics';
import { AUDIT_COVERAGE_FLOOR, computeDelta, signedPct, signedPts, type KpiContext } from '../lib/kpi';
import { causesFor, lacksNursery, ordinal } from '../lib/insights';
import { fmtCompact, fmtInt, fmtPct } from '../lib/format';
import { MiniColumns } from './kpi/parts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const B = ({ children }: { children: ReactNode }) => <strong>{children}</strong>;
/** Splits "−25 pts" style figures so the unit can be drawn smaller than the number. */
const splitSigned = (raw: number, scale: number, digits: number) =>
  `${raw > 0 ? '+' : raw < 0 ? '−' : ''}${Math.abs(raw * scale).toFixed(digits)}`;

type Kind = 'survival' | 'growth' | 'data';

/* ---------- Section ---------- */

export default function RiskSection({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  return (
    <>
      <div className="section-title">Main Risks</div>
      <div className="risk-grid">
        <div className="risk-col">
          <SurvivalCard ctx={ctx} />
          <CausesCard rows={rows} ctx={ctx} />
        </div>
        <div className="risk-col">
          <GrowthCard rows={rows} ctx={ctx} />
          {ctx.provisionalYears.length > 0 && <PendingCard ctx={ctx} />}
        </div>
      </div>
    </>
  );
}

/* ---------- Shared pieces ---------- */

function RiskHead({
  kind,
  title,
  subtitle,
  control,
}: {
  kind: Kind;
  title: string;
  subtitle?: ReactNode;
  control?: ReactNode;
}) {
  return (
    <div className="risk-head">
      <div>
        <h3 className={`risk-title is-${kind}`}>
          <span className="risk-title-icon" aria-hidden="true">
            !
          </span>
          {title}
        </h3>
        {subtitle && <div className="risk-subtitle">{subtitle}</div>}
      </div>
      {control}
    </div>
  );
}

function Impact({ value, unit, label }: { value: string; unit?: string; label: ReactNode }) {
  return (
    <div className="risk-impact">
      <span className="risk-impact-value">
        {value}
        {unit && <span className="risk-impact-unit">{unit}</span>}
      </span>
      <span className="risk-impact-label">{label}</span>
    </div>
  );
}

function CardSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="bp-year-select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A simple tree: filled when it survived, hollow when it died (shape + color, not color alone). */
function Tree({ alive }: { alive: boolean }) {
  return (
    <svg className={`tree ${alive ? 'is-alive' : 'is-dead'}`} viewBox="0 0 16 22" aria-hidden="true">
      <circle cx="8" cy="7" r="6" />
      <rect x="7" y="12" width="2" height="8" rx="1" />
    </svg>
  );
}

function TreeRow({ label, rate }: { label: string; rate: number }) {
  const alive = Math.round(rate * 10);
  return (
    <div className="tree-row">
      <span className="tree-label">{label}</span>
      <span className="tree-icons" role="img" aria-label={`${label}: about ${alive} of every 10 seedlings survive`}>
        {Array.from({ length: 10 }, (_, i) => (
          <Tree key={i} alive={i < alive} />
        ))}
      </span>
      <span className="tree-value">
        <B>{alive} of 10</B> alive
      </span>
    </div>
  );
}

/* ---------- Survival Risk: dry-season planting ---------- */

function SurvivalCard({ ctx }: { ctx: KpiContext }) {
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  const gap = dry !== null && rest !== null ? dry - rest : null;
  const shareChange = computeDelta(ctx.years, (m) => m.drySeasonShare, 'pts', 'down');

  return (
    <div className="card risk-card" id="card-risk-survival">
      <RiskHead kind="survival" title="Survival Risk" subtitle="Dry-season planting (Mar–May)" />

      {dry !== null && rest !== null && gap !== null ? (
        <>
          <Impact value={splitSigned(gap, 100, 0)} unit="pts" label="survival when planted in Mar–May" />
          <div className="tree-compare">
            <TreeRow label="Planted Mar–May" rate={dry} />
            <TreeRow label="Rest of the year" rate={rest} />
            <div className="tree-legend">
              <span>
                <Tree alive /> alive after 12 months
              </span>
              <span>
                <Tree alive={false} /> died
              </span>
            </div>
          </div>
        </>
      ) : (
        <Impact value="Pending" label="survival for these years isn't audited yet" />
      )}

      <ul className="risk-facts">
        <li>
          <B>{fmtPct(ctx.m.drySeasonShare, 0)}</B> of seedlings still planted Mar–May
        </li>
        {shareChange && (
          <li>
            <span className={`delta ${shareChange.tone}`}>
              {shareChange.raw > 0 ? '▲' : '▼'} {signedPts(shareChange.raw)}
            </span>{' '}
            since {shareChange.fromYear}
          </li>
        )}
      </ul>
    </div>
  );
}

/* ---------- Causes of Death: what the lost seedlings died of, per year ---------- */

function CausesCard({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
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
    <div className="card risk-card" id="card-risk-causes">
      <RiskHead
        kind="survival"
        title="Causes of Death"
        subtitle={
          point?.provisional
            ? scope
            : (
                <>
                  Share of <B>{fmtCompact(now.total)}</B> seedlings lost · {scope}
                </>
              )
        }
        control={
          multi && (
            <CardSelect
              label="Year"
              value={String(sel)}
              onChange={(v) => setPicked(v === 'all' ? 'all' : Number(v))}
              options={[
                { value: 'all', label: 'All years' },
                ...ctx.years.map((y) => ({ value: String(y.year), label: String(y.year) })),
              ]}
            />
          )
        }
      />

      {point?.provisional ? (
        <p className="risk-pending-note">
          Only {fmtInt(point.m.auditedN)} of {fmtInt(point.m.n)} plantings from {point.year} have been
          audited, too few to say what killed them yet.
        </p>
      ) : now.list.length === 0 ? (
        <p className="risk-pending-note">No audited losses in this selection.</p>
      ) : (
        <table className="bp-table risk-cause-table">
          {before && (
            <thead>
              <tr>
                <th scope="col">Cause</th>
                <th scope="col" colSpan={2} className="num">
                  Share
                </th>
                <th scope="col" className="num">
                  vs {prev?.year}
                </th>
              </tr>
            </thead>
          )}
          <tbody>
            {now.list.map((c, i) => {
              const was = before?.list.find((b) => b.cause === c.cause)?.share ?? null;
              const change = was === null ? null : c.share - was;
              return (
                <tr key={c.cause} className={i === 0 ? 'is-top' : ''}>
                  <th scope="row">{c.cause}</th>
                  <td className="bp-bar-cell" aria-hidden="true">
                    <span className="plain-bar">
                      <span
                        className={i === 0 ? 'is-lost' : 'is-deemph'}
                        style={{ width: `${(c.share / maxShare) * 100}%` }}
                      />
                    </span>
                  </td>
                  <td className="num">{fmtPct(c.share, 0)}</td>
                  {before && (
                    <td className="num risk-change">
                      {change === null || Math.abs(change) < 0.0005
                        ? '—'
                        : `${change > 0 ? '▲' : '▼'} ${signedPts(change)}`}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/* ---------- Growth Risk: any region, defaulting to the one shrinking most ---------- */

function regionRisk(rows: EnrichedRow[], ctx: KpiContext, region: string) {
  const r = ctx.regions.find((x) => x.region === region);
  const growthOf = (x: (typeof ctx.regions)[number]) =>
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
    growth: r ? growthOf(r) : null,
    growthPlace: byGrowth.findIndex((x) => x.region === region) + 1,
    growthRanked: byGrowth.length,
    survival: bySurvival.find((x) => x.region === region)?.v ?? null,
    survivalPlace: bySurvival.findIndex((x) => x.region === region) + 1,
    survivalRanked: bySurvival.length,
    perYear: ctx.years.map((y) => ({
      year: y.year,
      value: computeMetrics(applyFilters(rows, { years: [y.year], region })).seedlingsPlanted,
    })),
    noNursery: lacksNursery(rows, ctx.filters.years, region),
    // Ranked lists, so the card can default to the weakest region.
    byGrowth,
    bySurvival,
  };
}

function GrowthCard({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const [picked, setPicked] = useState<string | null>(null);
  const multi = ctx.years.length > 1;

  // Default: the navbar's region if one is set, otherwise the region that shrank most
  // (or, for a single year, the one keeping the fewest trees alive).
  const ranks = regionRisk(rows, ctx, REGIONS[0]);
  const weakest = multi
    ? ranks.byGrowth[ranks.byGrowth.length - 1]?.region
    : ranks.bySurvival[ranks.bySurvival.length - 1]?.region;
  const region = picked ?? (ctx.filters.region !== 'All' ? ctx.filters.region : (weakest ?? REGIONS[0]));
  const d = regionRisk(rows, ctx, region);

  const status =
    d.growth === null ? null : d.growth < -0.005 ? 'Shrinking' : d.growth > 0.005 ? 'Growing' : 'Flat';

  return (
    <div className="card risk-card" id="card-risk-growth">
      <RiskHead
        kind="growth"
        title="Growth Risk"
        subtitle={
          status ? (
            <>
              <span className={`risk-status is-${status.toLowerCase()}`}>{status}</span>
              since {ctx.years[0].year}
            </>
          ) : (
            region
          )
        }
        control={
          <CardSelect
            label="Region"
            value={region}
            onChange={setPicked}
            options={REGIONS.map((r) => ({
              value: r,
              label: r === weakest ? `${r} (${multi ? 'largest decline' : 'lowest survival'})` : r,
            }))}
          />
        }
      />

      {multi && d.growth !== null ? (
        <Impact
          value={signedPct(d.growth, 0).replace('%', '')}
          unit="%"
          label={`seedlings planted, ${ctx.years[0].year} → ${ctx.years[ctx.years.length - 1].year}`}
        />
      ) : (
        d.survival !== null && (
          <Impact
            value={(d.survival * 100).toFixed(0)}
            unit="%"
            label={`12-month survival, ${ordinal(d.survivalPlace)} of ${d.survivalRanked} regions`}
          />
        )
      )}

      {multi && (
        <MiniColumns
          label={`${region} seedlings planted`}
          fmt={fmtCompact}
          points={d.perYear}
          tone={status === 'Shrinking' ? 'lost' : 'accent'}
        />
      )}

      <ul className="risk-facts">
        <li>{d.noNursery ? 'No on-site nursery' : 'Has an on-site nursery'}</li>
        {multi && d.growthPlace > 0 && (
          <li>
            <B>{ordinal(d.growthPlace)}</B> of {d.growthRanked} on growth
          </li>
        )}
        {multi && d.survival !== null && (
          <li>
            <B>{fmtPct(d.survival, 0)}</B> survival, {ordinal(d.survivalPlace)} of {d.survivalRanked}
          </li>
        )}
      </ul>
    </div>
  );
}

/* ---------- Pending Results: years whose audits haven't landed ---------- */

function PendingCard({ ctx }: { ctx: KpiContext }) {
  const ys = ctx.provisionalYears;
  const label = ys.map((y) => y.year).join(', ');
  const audited = sum(ys.map((y) => y.m.auditedN));
  const total = sum(ys.map((y) => y.m.n));
  const coverage = total > 0 ? audited / total : 0;

  return (
    <div className="card risk-card" id="card-risk-pending">
      <RiskHead
        kind="data"
        title="Pending Results"
        subtitle={`${label} plantings awaiting their 12-month audit${ctx.filters.region !== 'All' ? ` · ${ctx.filters.region}` : ''}`}
      />
      <Impact value={(coverage * 100).toFixed(1)} unit="%" label="audited so far" />
      <div className="meter is-warn" aria-hidden="true">
        <span style={{ width: `${Math.max(coverage * 100, 1)}%` }} />
      </div>
      <ul className="risk-facts">
        <li>
          <B>{fmtInt(audited)}</B> of <B>{fmtInt(total)}</B> plantings audited
        </li>
        <li>Survival &amp; cost for {label} unknown</li>
      </ul>
    </div>
  );
}
