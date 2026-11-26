import type { ReactNode } from 'react';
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
import type { EnrichedRow } from '../../lib/types';
import { applyFilters, computeMetrics, groupBy } from '../../lib/metrics';
import { computeDelta, signedPct, type KpiContext } from '../../lib/kpi';
import { causesFor, ordinal } from '../../lib/insights';
import { nurseryComparison, regionRisk, riskTitleId, type RiskKind } from '../../lib/risk';
import { light as scheme } from '../../lib/palette';
import { fmtCompact, fmtInt, fmtPct } from '../../lib/format';
import { axisCompact, niceTicks } from '../../lib/chartUtils';

const B = ({ children }: { children: ReactNode }) => <b className="text-strong">{children}</b>;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const isDryMonth = (m: number) => m >= 3 && m <= 5;

/* ---------- Visual building blocks ---------- */

type BarTone = 'accent' | 'lost' | 'deemph' | 'warn';
const TONE_FILL: Record<BarTone, string> = {
  accent: scheme.accent,
  lost: scheme.lost,
  deemph: scheme.deemph,
  warn: scheme.warning,
};

/** Simple column chart: one value per category, colored by tone, value printed on each cap. */
function Columns({
  data,
  fmt,
  axis,
  max,
  height = 210,
}: {
  data: { label: string; value: number | null; tone: BarTone }[];
  fmt: (v: number) => string;
  axis: (v: number) => string;
  max?: number;
  height?: number;
}) {
  const ticks = niceTicks(max ?? Math.max(0, ...data.map((d) => d.value ?? 0)));
  const axisProps = {
    tick: { fill: scheme.muted, fontSize: 11.5 },
    stroke: scheme.baseline,
    tickLine: false,
    axisLine: { stroke: scheme.baseline },
  };
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 20, right: 6, left: 0, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={scheme.gridline} />
        <XAxis dataKey="label" {...axisProps} interval={0} />
        <YAxis
          {...axisProps}
          width={46}
          ticks={ticks}
          domain={[0, ticks[ticks.length - 1]]}
          tickFormatter={axis}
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
          formatter={(v: any) => [v === null ? 'n/a' : fmt(Number(v)), '']}
          separator=""
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.label} fill={TONE_FILL[d.tone]} />
          ))}
          <LabelList
            dataKey="value"
            position="top"
            formatter={(v: any) => (v === null || v === undefined ? '' : fmt(Number(v)))}
            style={{ fontSize: 11, fontWeight: 600, fill: scheme.textSecondary }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Ranked horizontal bars (one per row), the picked row highlighted. Bars grow from zero. */
function Ranked({
  rows,
  fmt,
  highlight,
}: {
  rows: { label: string; value: number }[];
  fmt: (v: number) => string;
  highlight?: string;
}) {
  const maxAbs = Math.max(1e-9, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="rk-list">
      {rows.map((r) => (
        <li key={r.label} className={`rk-row ${r.label === highlight ? 'is-picked' : ''}`}>
          <span className="rk-label">{r.label}</span>
          <span className="rk-track" aria-hidden="true">
            <span
              className={`rk-fill ${r.value < 0 ? 'is-neg' : ''}`}
              style={{ width: `${(Math.abs(r.value) / maxAbs) * 100}%` }}
            />
          </span>
          <span className="rk-value">{fmt(r.value)}</span>
        </li>
      ))}
    </ul>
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

function Block({ title, caption, children }: { title: string; caption?: ReactNode; children: ReactNode }) {
  return (
    <section className="modal-block">
      <h3>{title}</h3>
      {caption && <p className="modal-caption">{caption}</p>}
      {children}
    </section>
  );
}

function Facts({ items }: { items: ReactNode[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="risk-facts">
      {items.map((f, i) => (
        <li key={i}>{f}</li>
      ))}
    </ul>
  );
}

/* ---------- The four detail views ---------- */

function SurvivalDetail({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  const audited = applyFilters(rows, ctx.filters).filter((r) => r.isAudited);
  const byMonth = MONTHS.map((label, i) => {
    const rs = audited.filter((r) => r.month === i + 1);
    const m = computeMetrics(rs);
    return { label, value: rs.length ? m.survivalRate : null, tone: (isDryMonth(i + 1) ? 'lost' : 'accent') as BarTone };
  });
  const top = causesFor(rows, ctx.filters.region, ctx.years.map((y) => y.year)).list[0];

  return (
    <>
      {dry !== null && rest !== null && (
        <p className="risk-lead">
          Seedlings planted in <B>Mar–May</B> survive at <B>{fmtPct(dry)}</B>, vs <B>{fmtPct(rest)}</B> for
          the rest of the year.
        </p>
      )}
      <div className="modal-grid">
        {dry !== null && rest !== null && (
          <Block title="Out of every 10 seedlings" caption="Still alive after 12 months">
            <div className="tree-compare">
              <TreeRow label="Planted Mar–May" rate={dry} />
              <TreeRow label="Rest of the year" rate={rest} />
              <div className="tree-legend">
                <span>
                  <Tree alive /> alive
                </span>
                <span>
                  <Tree alive={false} /> died
                </span>
              </div>
            </div>
          </Block>
        )}
        <Block title="Survival by planting month" caption="Mar–May (the dry season) in orange">
          <Columns data={byMonth} fmt={(v) => fmtPct(v, 0)} axis={(v) => fmtPct(v, 0)} max={1} />
        </Block>
      </div>
      <Facts
        items={[
          ...(top
            ? [
                <>
                  <B>#1 cause of death:</B> {top.cause.toLowerCase()} ({fmtPct(top.share, 0)} of all losses)
                </>,
              ]
            : []),
          <>
            <B>{fmtPct(ctx.m.drySeasonShare, 0)}</B> of seedlings are still planted in Mar–May
          </>,
        ]}
      />
    </>
  );
}

function GrowthDetail({ rows, ctx, region }: { rows: EnrichedRow[]; ctx: KpiContext; region: string }) {
  const multi = ctx.years.length > 1;
  const g = regionRisk(rows, ctx, region);
  const n = nurseryComparison(rows, ctx.years.map((y) => y.year));
  const shrinking = multi && g.growth !== null && g.growth < -0.005;
  const lastIdx = g.perYear.length - 1;

  return (
    <>
      <p className="risk-lead">
        {multi && g.growth !== null ? (
          <>
            <B>{region}</B> planted <B>{signedPct(g.growth, 0)}</B>{' '}
            {g.growth < 0 ? 'fewer' : 'more'} seedlings in {ctx.years[lastIdx].year} than in{' '}
            {ctx.years[0].year}.
          </>
        ) : g.survival !== null ? (
          <>
            <B>{region}</B> keeps <B>{fmtPct(g.survival)}</B> of its seedlings alive,{' '}
            <B>{ordinal(g.survivalPlace)}</B> of {g.survivalRanked} regions.
          </>
        ) : (
          <>
            Not enough of <B>{region}</B>'s plantings have been checked yet.
          </>
        )}
      </p>
      <div className="modal-grid">
        {multi && (
          <Block title={`${region}: seedlings planted per year`}>
            <Columns
              data={g.perYear.map((p, i) => ({
                label: String(p.year),
                value: p.planted,
                tone: i === lastIdx ? (shrinking ? 'lost' : 'accent') : 'deemph',
              }))}
              fmt={fmtCompact}
              axis={axisCompact}
            />
          </Block>
        )}
        {multi && g.byGrowth.length > 0 ? (
          <Block
            title="Growth by region"
            caption={`Change in seedlings planted, ${ctx.years[0].year} → ${ctx.years[lastIdx].year}`}
          >
            <Ranked
              rows={g.byGrowth.map((x) => ({ label: x.region, value: x.g }))}
              fmt={(v) => signedPct(v, 0)}
              highlight={region}
            />
          </Block>
        ) : (
          <Block title="Survival by region" caption="Still alive after 12 months">
            <Ranked
              rows={g.bySurvival.map((x) => ({ label: x.region, value: x.v }))}
              fmt={(v) => fmtPct(v, 0)}
              highlight={region}
            />
          </Block>
        )}
      </div>
      <Facts
        items={[
          g.noNursery ? <>No on-site nursery</> : <>Has an on-site nursery</>,
          ...(n.helps && n.withN !== null && n.withoutN !== null
            ? [
                <>
                  Regions with a nursery keep <B>{fmtPct(n.withN, 0)}</B> alive vs <B>{fmtPct(n.withoutN, 0)}</B>{' '}
                  without
                </>,
              ]
            : []),
          ...(multi && g.survival !== null
            ? [
                <>
                  Survival <B>{fmtPct(g.survival, 0)}</B>, {ordinal(g.survivalPlace)} of {g.survivalRanked} regions
                </>,
              ]
            : []),
        ]}
      />
    </>
  );
}

function DryDetail({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const last = ctx.years[ctx.years.length - 1];
  const share = last.m.drySeasonShare;
  const lastRows = applyFilters(rows, { years: [last.year], region: ctx.filters.region });
  const byMonth = MONTHS.map((label, i) => ({
    label,
    value: sum(lastRows.filter((r) => r.month === i + 1).map((r) => r.planted)),
    tone: (isDryMonth(i + 1) ? 'lost' : 'deemph') as BarTone,
  }));
  const change = computeDelta(ctx.years, (m) => m.drySeasonShare, 'pts', 'down');
  const dry = ctx.dry.survivalRate;

  return (
    <>
      <p className="risk-lead">
        <B>{fmtCompact(last.m.seedlingsPlanted * share)}</B> seedlings (<B>{fmtPct(share, 0)}</B>) went in during
        Mar–May in {last.year}, the months when survival is lowest.
      </p>
      <div className="modal-grid">
        <Block title={`Seedlings planted by month, ${last.year}`} caption="Mar–May (the dry season) in orange">
          {/* Whole thousands on the caps so 12 labels don't run into each other */}
          <Columns data={byMonth} fmt={(v) => `${Math.round(v / 1000)}K`} axis={axisCompact} />
        </Block>
        {ctx.years.length > 1 && (
          <Block title="Share planted in Mar–May, per year">
            <Columns
              data={ctx.years.map((y, i) => ({
                label: String(y.year),
                value: y.m.drySeasonShare,
                tone: i === ctx.years.length - 1 ? 'lost' : 'deemph',
              }))}
              fmt={(v) => fmtPct(v, 1)}
              axis={(v) => fmtPct(v, 0)}
            />
          </Block>
        )}
      </div>
      <Facts
        items={[
          ...(change
            ? [
                <>
                  Share {change.dir === 'up' ? 'rising' : change.dir === 'down' ? 'falling' : 'flat'}:{' '}
                  <B>{change.text}</B> since {change.fromYear}
                </>,
              ]
            : []),
          ...(dry !== null
            ? [
                <>
                  Only <B>{fmtPct(dry, 0)}</B> of Mar–May seedlings survive their first year
                </>,
              ]
            : []),
        ]}
      />
    </>
  );
}

function PendingDetail({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const pending = ctx.provisionalYears;
  const label = pending.map((y) => y.year).join(', ');
  const audited = sum(pending.map((y) => y.m.auditedN));
  const total = sum(pending.map((y) => y.m.n));

  // When the remaining checks fall due: ~12 months after each unchecked planting.
  const unchecked = applyFilters(rows, { years: pending.map((y) => y.year), region: ctx.filters.region }).filter(
    (r) => !r.isAudited
  );
  const dueGroups = Array.from(
    groupBy(unchecked, (r) => {
      const d = new Date(`${r.date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 365);
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }).entries()
  ).sort(([a], [b]) => a.localeCompare(b));
  // Month-only labels when every due month falls in one year (the year goes in the caption).
  const dueYears = Array.from(new Set(dueGroups.map(([ym]) => ym.slice(0, 4))));
  const oneYear = dueYears.length === 1;
  const due = dueGroups.map(([ym, rs]) => ({
    label: oneYear ? MONTHS[Number(ym.slice(5)) - 1] : `${MONTHS[Number(ym.slice(5)) - 1]} '${ym.slice(2, 4)}`,
    value: rs.length,
    tone: 'warn' as BarTone,
  }));

  return (
    <>
      <p className="risk-lead">
        {pending.length > 0 ? (
          <>
            Only <B>{fmtInt(audited)}</B> of <B>{fmtInt(total)}</B> plantings from {label} have had their 12-month
            survival check, so their survival and cost aren't known yet.
          </>
        ) : (
          <>
            Every selected year has enough 12-month survival checks, so survival and cost for{' '}
            <B>{ctx.yearLabel}</B> are complete.
          </>
        )}
      </p>
      <div className="modal-grid">
        <Block title="Plantings checked, by year" caption="Share that have had their 12-month check">
          <Columns
            data={ctx.years.map((y) => ({
              label: String(y.year),
              value: y.m.auditCoverage,
              tone: y.provisional ? 'warn' : 'accent',
            }))}
            fmt={(v) => fmtPct(v, v < 0.1 ? 1 : 0)}
            axis={(v) => fmtPct(v, 0)}
            max={1}
          />
        </Block>
        {due.length > 0 && (
          <Block
            title="When the remaining checks are due"
            caption={`Plantings reaching 12 months, by month${oneYear ? `, ${dueYears[0]}` : ''}`}
          >
            <Columns data={due} fmt={fmtInt} axis={axisCompact} />
          </Block>
        )}
      </div>
      <Facts
        items={
          pending.length > 0
            ? [
                <>{label} is left out of survival and cost trends until checked</>,
                <>Tree counts and hectares for {label} are already final</>,
              ]
            : [<>Checks happen about 12 months after planting</>]
        }
      />
    </>
  );
}

/* ---------- Modal content ---------- */

const TITLES: Record<RiskKind, string> = {
  survival: 'Survival Risk',
  growth: 'Growth Risk',
  dry: 'Dry-Season Exposure',
  pending: 'Pending Results',
};

export default function RiskDetail({
  kind,
  rows,
  ctx,
  region,
  onClose,
}: {
  kind: RiskKind;
  rows: EnrichedRow[];
  ctx: KpiContext;
  region: string;
  onClose: () => void;
}) {
  const scope = `${ctx.yearLabel} · ${ctx.filters.region === 'All' ? 'All regions' : ctx.filters.region}`;
  return (
    <div className="modal-inner">
      <header className="modal-header">
        <div>
          <h2 id={riskTitleId(kind)}>
            {kind === 'pending' && ctx.provisionalYears.length === 0 ? 'Survival Checks' : TITLES[kind]}
            {kind === 'growth' && <span className="risk-modal-region"> · {region}</span>}
          </h2>
          <p className="risk-modal-scope">{scope}</p>
        </div>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close" data-autofocus>
          ✕
        </button>
      </header>
      <div className="modal-body">
        {kind === 'survival' && <SurvivalDetail rows={rows} ctx={ctx} />}
        {kind === 'growth' && <GrowthDetail rows={rows} ctx={ctx} region={region} />}
        {kind === 'dry' && <DryDetail rows={rows} ctx={ctx} />}
        {kind === 'pending' && <PendingDetail rows={rows} ctx={ctx} />}
      </div>
    </div>
  );
}
