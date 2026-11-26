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
import { computeMetrics, groupBy } from '../../lib/metrics';
import type { Scheme } from '../../lib/palette';
import { fmtPct } from '../../lib/format';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const axisPropsOf = (scheme: Scheme) => ({
  tick: { fill: scheme.muted, fontSize: 12 },
  stroke: scheme.baseline,
  tickLine: false,
  axisLine: { stroke: scheme.baseline },
});

const tooltipStyleOf = (scheme: Scheme) => ({
  background: scheme.surface1,
  border: `1px solid ${scheme.border}`,
  borderRadius: 8,
  fontSize: 12.5,
  color: scheme.textPrimary,
});

export function DrySeasonBars({ rows, scheme }: { rows: EnrichedRow[]; scheme: Scheme }) {
  const dry = computeMetrics(rows.filter((r) => r.isDrySeason));
  const rest = computeMetrics(rows.filter((r) => !r.isDrySeason));
  const data = [
    { label: 'Dry season (Mar–May)', rate: dry.survivalRate ?? 0, risk: true },
    { label: 'Rest of the year', rate: rest.survivalRate ?? 0, risk: false },
  ];
  const axisProps = axisPropsOf(scheme);

  return (
    <div className="card">
      <div className="card-title">Dry-season plantings die at nearly double the rate</div>
      <div className="card-caption">12-month survival rate: Mar–May plantings vs. the rest of the year</div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 20, right: 16, left: 0, bottom: 0 }} barCategoryGap="35%">
          <CartesianGrid vertical={false} stroke={scheme.gridline} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => fmtPct(v, 0)} {...axisProps} width={44} />
          <Tooltip contentStyle={tooltipStyleOf(scheme)} formatter={(v: any) => fmtPct(v)} />
          <Bar dataKey="rate" radius={[4, 4, 0, 0]} maxBarSize={90}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.risk ? scheme.critical : scheme.good} />
            ))}
            <LabelList
              dataKey="rate"
              position="top"
              formatter={(v: any) => fmtPct(v)}
              style={{ fontSize: 13, fontWeight: 700, fill: scheme.textPrimary }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CauseOfLossChart({ rows, scheme }: { rows: EnrichedRow[]; scheme: Scheme }) {
  const audited = rows.filter((r) => r.isAudited && r.lossCause);
  const byCause = groupBy(audited, (r) => r.lossCause as string);
  const entries = Array.from(byCause.entries()).map(([cause, rs]) => ({
    cause,
    lost: sum(rs.map((r) => r.planted - (r.surviving ?? 0))),
  }));
  const total = sum(entries.map((e) => e.lost));
  entries.sort((a, b) => b.lost - a.lost);
  const data = entries.map((e) => ({ ...e, share: total > 0 ? e.lost / total : 0 }));
  const axisProps = axisPropsOf(scheme);

  return (
    <div className="card">
      <div className="card-title">Drought is the single biggest reason seedlings die</div>
      <div className="card-caption">Share of all lost seedlings, by main cause (audited plantings)</div>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={scheme.gridline} />
          <XAxis type="number" tickFormatter={(v) => fmtPct(v, 0)} {...axisProps} />
          <YAxis type="category" dataKey="cause" width={170} {...axisProps} />
          <Tooltip contentStyle={tooltipStyleOf(scheme)} formatter={(v: any) => fmtPct(v)} />
          <Bar dataKey="share" radius={[0, 4, 4, 0]} maxBarSize={24}>
            {data.map((d) => (
              <Cell
                key={d.cause}
                fill={d.cause === 'Drought / dry-season planting' ? scheme.critical : scheme.series1}
              />
            ))}
            <LabelList
              dataKey="share"
              position="right"
              formatter={(v: any) => fmtPct(v)}
              style={{ fill: scheme.textSecondary, fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AuditCoverageChart({ rows, years, scheme }: { rows: EnrichedRow[]; years: number[]; scheme: Scheme }) {
  const sortedYears = [...years].sort((a, b) => a - b);
  const data = sortedYears.map((y) => {
    const yearRows = rows.filter((r) => r.year === y);
    const m = computeMetrics(yearRows);
    return { year: y, coverage: m.auditCoverage, n: yearRows.length, auditedN: m.auditedN };
  });
  const axisProps = axisPropsOf(scheme);

  return (
    <div className="card">
      <div className="card-title">2025's numbers aren't final yet — the audits haven't landed</div>
      <div className="card-caption">Share of each year's plantings that have reached their 12-month audit</div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 24, right: 16, left: 0, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={scheme.gridline} />
          <XAxis dataKey="year" {...axisProps} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => fmtPct(v, 0)} {...axisProps} width={44} />
          <Tooltip
            contentStyle={tooltipStyleOf(scheme)}
            formatter={(v: any, _n: any, p: any) => [fmtPct(v), `Audited: ${p.payload.auditedN} of ${p.payload.n}`]}
          />
          <Bar dataKey="coverage" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {data.map((d) => (
              <Cell key={d.year} fill={d.year === 2025 ? scheme.warning : scheme.muted} />
            ))}
            <LabelList
              dataKey="coverage"
              position="top"
              formatter={(v: any) => fmtPct(v)}
              style={{ fontSize: 12.5, fontWeight: 700, fill: scheme.textPrimary }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
