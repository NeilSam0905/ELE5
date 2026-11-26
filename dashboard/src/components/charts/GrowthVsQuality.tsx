import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EnrichedRow } from '../../lib/types';
import { computeMetrics } from '../../lib/metrics';
import type { Scheme } from '../../lib/palette';
import { fmtCompact, fmtPct } from '../../lib/format';

export default function GrowthVsQuality({
  rows,
  years,
  scheme,
}: {
  rows: EnrichedRow[];
  years: number[];
  scheme: Scheme;
}) {
  const sortedYears = [...years].sort((a, b) => a - b);
  const data = sortedYears.map((y) => {
    const yearRows = rows.filter((r) => r.year === y);
    const m = computeMetrics(yearRows);
    return {
      year: y,
      planted: m.seedlingsPlanted,
      survival: m.survivalRate,
      auditedN: m.auditedN,
    };
  });

  const axisProps = {
    tick: { fill: scheme.muted, fontSize: 12 },
    stroke: scheme.baseline,
    tickLine: false,
    axisLine: { stroke: scheme.baseline },
  };

  const tooltipStyle = {
    background: scheme.surface1,
    border: `1px solid ${scheme.border}`,
    borderRadius: 8,
    fontSize: 12.5,
    color: scheme.textPrimary,
  };

  return (
    <div className="chart-grid">
      <div className="card">
        <div className="card-title">Volume keeps climbing</div>
        <div className="card-caption">Seedlings planted per year, 2022–2025</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke={scheme.gridline} />
            <XAxis dataKey="year" {...axisProps} />
            <YAxis {...axisProps} width={46} tickFormatter={(v) => fmtCompact(v)} />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v: any) => [fmtCompact(v) + ' seedlings', 'Planted']}
              labelFormatter={(l) => `${l}`}
            />
            <Bar dataKey="planted" fill={scheme.series1} radius={[4, 4, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <div className="card-title">Survival quality hasn't moved with it</div>
        <div className="card-caption">12-month survival rate, audited plantings only</div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={scheme.gridline} />
            <XAxis dataKey="year" {...axisProps} />
            <YAxis
              {...axisProps}
              width={46}
              domain={[0, 1]}
              tickFormatter={(v) => fmtPct(v, 0)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v: any, _n: any, p: any) => [
                v !== null ? fmtPct(v) : 'n/a',
                `Survival rate (n=${p.payload.auditedN} audited)`,
              ]}
            />
            <Line
              dataKey="survival"
              stroke={scheme.series2}
              strokeWidth={2}
              dot={{ r: 4, fill: scheme.series2, strokeWidth: 0 }}
              activeDot={{ r: 6 }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
