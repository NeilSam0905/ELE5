import type { ReactNode } from 'react';
import type { Metrics } from '../../lib/metrics';
import {
  computeDelta,
  signedPct,
  type Delta,
  type GoodDirection,
  type KpiContext,
} from '../../lib/kpi';
import { fmtCompact, fmtInt, fmtPct, fmtPhp2 } from '../../lib/format';
import { axisCompact } from '../../lib/chartUtils';
import { AuditMeter, CostSplit, DrySurvival } from './extras';

/* ---------- Metric definitions ---------- */

export interface MetricDef {
  key: string;
  label: string;
  get: (m: Metrics) => number | null;
  fmt: (v: number) => string;
  /** Compact tick format for chart axes. */
  axis: (v: number) => string;
  delta?: { kind: 'pct' | 'pts'; good: GoodDirection };
  /** Built only from audited plantings, so it is "pending" in provisional years. */
  auditDependent?: boolean;
  definition: string;
}

const pct = (v: number) => fmtPct(v);
const pct0 = (v: number) => fmtPct(v, 0);
const php0 = (v: number) => '₱' + Math.round(v).toLocaleString('en-US');

export const M = {
  seedlings: {
    key: 'seedlings',
    label: 'Seedlings planted',
    get: (m) => m.seedlingsPlanted,
    fmt: fmtCompact,
    axis: axisCompact,
    delta: { kind: 'pct', good: 'up' },
    definition: 'Every seedling put in the ground in the selected years and region.',
  },
  hectares: {
    key: 'hectares',
    label: 'Hectares covered',
    get: (m) => m.hectaresCovered,
    fmt: (v) => `${fmtInt(v)} ha`,
    axis: axisCompact,
    delta: { kind: 'pct', good: 'up' },
    definition: 'Total land area planted, added up across plantings.',
  },
  density: {
    key: 'density',
    label: 'Seedlings per hectare',
    get: (m) => (m.hectaresCovered > 0 ? m.seedlingsPlanted / m.hectaresCovered : null),
    fmt: fmtInt,
    axis: fmtInt,
    definition: 'Seedlings planted ÷ hectares covered: how densely sites are planted.',
  },
  survival: {
    key: 'survival',
    label: '12-month survival rate',
    get: (m) => m.survivalRate,
    fmt: pct,
    axis: pct0,
    delta: { kind: 'pts', good: 'up' },
    auditDependent: true,
    definition:
      'Seedlings found alive at the 12-month audit ÷ seedlings planted, counting audited plantings only.',
  },
  surviving: {
    key: 'surviving',
    label: 'Surviving trees',
    get: (m) => m.survivingTrees,
    fmt: fmtCompact,
    axis: axisCompact,
    delta: { kind: 'pct', good: 'up' },
    auditDependent: true,
    definition:
      'Seedlings counted alive at their 12-month audit. Plantings not yet audited add nothing, so recent years read low.',
  },
  audit: {
    key: 'audit',
    label: 'Audit coverage',
    get: (m) => m.auditCoverage,
    fmt: pct,
    axis: pct0,
    definition:
      'Share of plantings that have reached their 12-month survival audit. Survival and cost figures use these plantings only.',
  },
  costPerTree: {
    key: 'costPerTree',
    label: 'Cost per surviving tree',
    get: (m) => m.costPerSurvivingTree,
    fmt: fmtPhp2,
    axis: php0,
    delta: { kind: 'pct', good: 'down' },
    auditDependent: true,
    definition:
      'Seedling and site-prep spend on audited plantings ÷ trees alive at their 12-month audit.',
  },
  costPerSeedling: {
    key: 'costPerSeedling',
    label: 'Cost per seedling planted',
    get: (m) => m.costPerAuditedSeedling,
    fmt: fmtPhp2,
    axis: php0,
    delta: { kind: 'pct', good: 'down' },
    auditDependent: true,
    definition:
      'The same spend ÷ every seedling planted in those plantings: what each tree would cost if none died.',
  },
  dryShare: {
    key: 'dryShare',
    label: 'Planted in dry season',
    get: (m) => m.drySeasonShare,
    fmt: pct,
    axis: pct0,
    delta: { kind: 'pts', good: 'down' },
    definition: 'Share of seedlings planted in March–May, the dry season.',
  },
  volunteers: {
    key: 'volunteers',
    label: 'Volunteer hrs per 1,000 seedlings',
    get: (m) => m.volunteerHoursPer1000,
    fmt: (v) => v.toFixed(1),
    axis: (v) => v.toFixed(0),
    delta: { kind: 'pct', good: 'neutral' },
    definition: 'Volunteer hours logged ÷ seedlings planted, × 1,000.',
  },
} satisfies Record<string, MetricDef>;

export function deltaFor(def: MetricDef, ctx: KpiContext): Delta | null {
  if (!def.delta) return null;
  const points = def.auditDependent ? ctx.auditYears : ctx.years;
  return computeDelta(points, def.get, def.delta.kind, def.delta.good);
}

export function valueOf(def: MetricDef, m: Metrics): string {
  const v = def.get(m);
  return v === null || m.n === 0 ? 'n/a' : def.fmt(v);
}

/* ---------- Groups ---------- */

export interface KpiGroup {
  id: string;
  title: string;
  primary: MetricDef;
  /** Text under the hero value, so value + unit read as one phrase. */
  unit: string;
  cardRows: MetricDef[];
  tableMetrics: MetricDef[];
  regionSort: 'desc' | 'asc';
  regionCaption: string;
  /** Modal shows the planted / alive / died chart instead of a plain per-year bar chart. */
  outcomeChart?: boolean;
  /** Modal's region table adds growth + survival columns and best-in-class badges. */
  regionGrowth?: boolean;
  /** Modal adds a by-ecosystem table (cost and survival). */
  ecosystems?: boolean;
  CardExtra?: (props: { ctx: KpiContext }) => ReactNode;
  cardNote: (ctx: KpiContext) => ReactNode;
  /** Findings list; not shown in the modal for now, kept so it can be brought back. */
  takeaways: (ctx: KpiContext) => ReactNode[];
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const compact = (xs: ReactNode[]) => xs.filter((x) => x !== null && x !== undefined);

/** Regions ranked high → low on a metric (regions with no data dropped). */
function ranked(ctx: KpiContext, get: (m: Metrics) => number | null) {
  return ctx.regions
    .flatMap((r) => {
      const v = get(r.m);
      return v === null || r.m.n === 0 ? [] : [{ region: r.region, v }];
    })
    .sort((a, b) => b.v - a.v);
}

function rankNote(ctx: KpiContext, def: MetricDef, lowerIsBetter: boolean, bestWord: string) {
  if (ctx.filters.region === 'All') return null;
  const list = ranked(ctx, def.get);
  const order = lowerIsBetter ? [...list].reverse() : list;
  const i = order.findIndex((x) => x.region === ctx.filters.region);
  if (i < 0) return null;
  return (
    <>
      {ctx.filters.region} ranks <strong>#{i + 1} of {order.length}</strong> regions on{' '}
      {def.label.toLowerCase()} (#1 = {bestWord}).
    </>
  );
}

function pendingNote(ctx: KpiContext) {
  const ys = ctx.provisionalYears;
  if (ys.length === 0) return null;
  const audited = sum(ys.map((y) => y.m.auditedN));
  const n = sum(ys.map((y) => y.m.n));
  return (
    <>
      {ys.map((y) => y.year).join(', ')} {ys.length > 1 ? 'are' : 'is'} provisional: only{' '}
      <strong>
        {fmtInt(audited)} of {fmtInt(n)}
      </strong>{' '}
      plantings have been audited, so {ys.length > 1 ? 'they are' : 'it is'} left out of survival
      and cost trends.
    </>
  );
}

/* Planting scale */

function densityNote(ctx: KpiContext) {
  const s = deltaFor(M.seedlings, ctx);
  const h = deltaFor(M.hectares, ctx);
  if (!s || !h) return null;
  const gap = s.raw - h.raw;
  if (Math.abs(gap) < 0.01) {
    return (
      <>
        Seedlings ({s.text}) and land ({h.text}) moved in step since {s.fromYear}, so planting
        density held steady.
      </>
    );
  }
  return (
    <>
      Seedlings <strong>{s.text}</strong> vs land <strong>{h.text}</strong> since {s.fromYear}:
      sites are being planted more {gap > 0 ? 'densely' : 'sparsely'}.
    </>
  );
}

function topRegionNote(ctx: KpiContext) {
  const total = sum(ctx.regions.map((r) => r.m.seedlingsPlanted));
  if (total === 0) return null;
  if (ctx.filters.region === 'All') {
    const top = ranked(ctx, M.seedlings.get)[0];
    return (
      <>
        {top.region} planted the most seedlings: <strong>{fmtCompact(top.v)}</strong>, about{' '}
        {fmtPct(top.v / total, 0)} of the total.
      </>
    );
  }
  const sel = ctx.regions.find((r) => r.region === ctx.filters.region);
  if (!sel) return null;
  return (
    <>
      {sel.region} planted <strong>{fmtPct(sel.m.seedlingsPlanted / total, 0)}</strong> of all
      Luntian seedlings in {ctx.yearLabel}.
    </>
  );
}

function regionGrowthNotes(ctx: KpiContext): ReactNode[] {
  const growth = ctx.regions.flatMap((r) =>
    r.first && r.last && r.first.seedlingsPlanted > 0
      ? [{ region: r.region, g: (r.last.seedlingsPlanted - r.first.seedlingsPlanted) / r.first.seedlingsPlanted }]
      : []
  );
  if (growth.length === 0) return [];
  const y1 = ctx.years[0].year;
  const y2 = ctx.years[ctx.years.length - 1].year;
  const fastest = growth.reduce((a, b) => (b.g > a.g ? b : a));
  const shrinking = growth.filter((x) => x.g < 0);
  const notes: ReactNode[] = [
    <>
      {fastest.region} grew fastest: <strong>{signedPct(fastest.g)}</strong> from {y1} to {y2}.
    </>,
  ];
  if (shrinking.length === 1) {
    notes.push(
      <>
        {shrinking[0].region} is the only region that shrank (
        <strong>{signedPct(shrinking[0].g)}</strong>).
      </>
    );
  } else if (shrinking.length > 1) {
    notes.push(
      <>
        {shrinking.length} regions planted less in {y2} than in {y1}:{' '}
        {shrinking.map((x) => x.region).join(', ')}.
      </>
    );
  } else {
    notes.push(
      <>
        Every region planted more in {y2} than in {y1}.
      </>
    );
  }
  return notes;
}

/* Tree survival */

function dieNote(ctx: KpiContext) {
  const r = ctx.m.survivalRate;
  if (r === null) return null;
  const dead = Math.round((1 - r) * 10);
  if (dead === 0) return <>Nearly every audited seedling is still alive after a year.</>;
  return (
    <>
      About <strong>{dead} in 10</strong> audited seedlings die within their first year.
    </>
  );
}

function survivalTrendNote(ctx: KpiContext) {
  const d = deltaFor(M.survival, ctx);
  if (!d) return null;
  const a = M.survival.get(ctx.auditYears[0].m);
  const b = M.survival.get(ctx.auditYears[ctx.auditYears.length - 1].m);
  if (a === null || b === null) return null;
  if (Math.abs(d.raw) < 0.02) {
    return (
      <>
        Survival has stayed roughly flat: <strong>{fmtPct(a)}</strong> in {d.fromYear} vs{' '}
        <strong>{fmtPct(b)}</strong> in {d.toYear}, even as planting grew.
      </>
    );
  }
  return (
    <>
      Survival {d.raw > 0 ? 'rose' : 'fell'} from <strong>{fmtPct(a)}</strong> in {d.fromYear} to{' '}
      <strong>{fmtPct(b)}</strong> in {d.toYear}.
    </>
  );
}

function survivalRegionNote(ctx: KpiContext) {
  const list = ranked(ctx, M.survival.get);
  if (list.length < 2) return null;
  const best = list[0];
  const worst = list[list.length - 1];
  return (
    <>
      {best.region} keeps the most seedlings alive (<strong>{fmtPct(best.v)}</strong>);{' '}
      {worst.region} the fewest (<strong>{fmtPct(worst.v)}</strong>).
    </>
  );
}

/* Cost efficiency */

function lostCostNote(ctx: KpiContext) {
  const per = ctx.m.costPerSurvivingTree;
  const own = ctx.m.costPerAuditedSeedling;
  if (per === null || own === null) return null;
  return (
    <>
      <strong>{fmtPhp2(per - own)}</strong> of every {fmtPhp2(per)} pays for seedlings that died
      ({fmtPct((per - own) / per, 0)} of the cost).
    </>
  );
}

function costTrendNote(ctx: KpiContext) {
  const d = deltaFor(M.costPerTree, ctx);
  if (!d) return null;
  return (
    <>
      Cost per surviving tree {d.raw < 0 ? 'fell' : 'rose'}{' '}
      <strong>{fmtPct(Math.abs(d.raw))}</strong> from {d.fromYear} to {d.toYear}.
    </>
  );
}

function costRangeNote(ctx: KpiContext) {
  const list = ranked(ctx, M.costPerTree.get);
  if (list.length < 2) return null;
  const pricey = list[0];
  const cheap = list[list.length - 1];
  return (
    <>
      Ranges from <strong>{fmtPhp2(cheap.v)}</strong> in {cheap.region} to{' '}
      <strong>{fmtPhp2(pricey.v)}</strong> in {pricey.region} ({(pricey.v / cheap.v).toFixed(1)}×).
    </>
  );
}

/* Planting practices */

function seasonGapNote(ctx: KpiContext) {
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  if (dry === null || rest === null) return null;
  const gap = ((rest - dry) * 100).toFixed(1);
  return rest >= dry ? (
    <>
      Seedlings planted outside Mar–May survive <strong>{gap} pts</strong> more often.
    </>
  ) : (
    <>
      Here, dry-season plantings actually survive <strong>{((dry - rest) * 100).toFixed(1)} pts</strong>{' '}
      more often.
    </>
  );
}

function dryVsRestNote(ctx: KpiContext) {
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  if (dry === null || rest === null) return null;
  return (
    <>
      Seedlings planted in Mar–May survive at <strong>{fmtPct(dry)}</strong>, vs{' '}
      <strong>{fmtPct(rest)}</strong> for the rest of the year.
    </>
  );
}

function dryTrendNote(ctx: KpiContext) {
  const d = deltaFor(M.dryShare, ctx);
  const share = fmtPct(ctx.m.drySeasonShare);
  if (!d) return <>{share} of seedlings went in during the dry season.</>;
  return (
    <>
      <strong>{share}</strong> of seedlings went in during the dry season, {d.raw > 0 ? 'up' : 'down'}{' '}
      {Math.abs(d.raw * 100).toFixed(1)} pts from {d.fromYear} to {d.toYear}.
    </>
  );
}

function dryRegionNote(ctx: KpiContext) {
  const top = ranked(ctx, M.dryShare.get)[0];
  if (!top) return null;
  return (
    <>
      {top.region} leans on the dry season most: <strong>{fmtPct(top.v)}</strong> of its seedlings.
    </>
  );
}

function volunteerNote(ctx: KpiContext) {
  return (
    <>
      <strong>{fmtInt(ctx.m.volunteerHours)}</strong> volunteer hours logged in total,{' '}
      {ctx.m.volunteerHoursPer1000.toFixed(1)} for every 1,000 seedlings.
    </>
  );
}

export const KPI_GROUPS: KpiGroup[] = [
  {
    id: 'scale',
    title: 'Planting Scale',
    primary: M.seedlings,
    unit: 'seedlings planted',
    cardRows: [M.hectares, M.density],
    tableMetrics: [M.seedlings, M.hectares, M.density],
    regionSort: 'desc',
    regionCaption: 'Sorted by seedlings planted, most first.',
    outcomeChart: true,
    regionGrowth: true,
    cardNote: topRegionNote,
    takeaways: (ctx) =>
      compact([
        densityNote(ctx),
        topRegionNote(ctx),
        ...regionGrowthNotes(ctx),
        rankNote(ctx, M.seedlings, false, 'most planted'),
      ]),
  },
  {
    id: 'survival',
    title: 'Tree Survival',
    primary: M.survival,
    unit: 'still alive after 12 months',
    cardRows: [M.surviving],
    tableMetrics: [M.survival, M.surviving, M.audit],
    regionSort: 'desc',
    regionCaption: 'Sorted by survival rate, highest first.',
    CardExtra: AuditMeter,
    cardNote: dieNote,
    takeaways: (ctx) =>
      compact([
        dieNote(ctx),
        survivalTrendNote(ctx),
        survivalRegionNote(ctx),
        rankNote(ctx, M.survival, false, 'highest survival'),
        pendingNote(ctx),
      ]),
  },
  {
    id: 'cost',
    title: 'Cost Efficiency',
    primary: M.costPerTree,
    unit: 'per surviving tree',
    cardRows: [],
    tableMetrics: [M.costPerTree, M.costPerSeedling],
    regionSort: 'asc',
    regionCaption: 'Sorted by cost per surviving tree, cheapest first.',
    ecosystems: true,
    CardExtra: CostSplit,
    cardNote: (ctx) =>
      ctx.filters.region === 'All'
        ? costRangeNote(ctx)
        : rankNote(ctx, M.costPerTree, true, 'cheapest'),
    takeaways: (ctx) =>
      compact([
        lostCostNote(ctx),
        costTrendNote(ctx),
        costRangeNote(ctx),
        rankNote(ctx, M.costPerTree, true, 'cheapest'),
        pendingNote(ctx),
      ]),
  },
  {
    id: 'practices',
    title: 'Planting Practices',
    primary: M.dryShare,
    unit: 'planted in the dry season (Mar–May)',
    cardRows: [M.volunteers],
    tableMetrics: [M.dryShare, M.volunteers],
    regionSort: 'asc',
    regionCaption: 'Sorted by dry-season share, lowest (safest) first.',
    CardExtra: DrySurvival,
    cardNote: seasonGapNote,
    takeaways: (ctx) =>
      compact([
        dryVsRestNote(ctx),
        dryTrendNote(ctx),
        dryRegionNote(ctx),
        rankNote(ctx, M.dryShare, true, 'least dry-season planting'),
        volunteerNote(ctx),
      ]),
  },
];
