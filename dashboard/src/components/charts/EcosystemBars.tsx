import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EnrichedRow } from '../../lib/types';
import { groupBy, computeMetrics } from '../../lib/metrics';
import type { Scheme } from '../../lib/palette';
import { fmtPct, fmtPhp2 } from '../../lib/format';

export default function EcosystemBars({
  rows,
  scheme,
}: {
  rows: EnrichedRow[];
  scheme: Scheme;
}) {
  const byEco = groupBy(rows, (r) => r.ecosystem);
  const entries = Array.from(byEco.entries()).map(([ecosystem, ecoRows]) => {
    const m = computeMetrics(ecoRows);
    return { ecosystem, survival: m.survivalRate ?? 0, cost: m.costPerSurvivingTree ?? 0 };
  });
  entries.sort((a, b) => b.survival - a.survival);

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
        <div className="card-title">Mangroves and bamboo survive best</div>
        <div className="card-caption">12-month survival rate by ecosystem</div>
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={entries} layout="vertical" margin={{ top: 4, right: 36, left: 8, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={scheme.gridline} />
            <XAxis type="number" domain={[0, 1]} tickFormatter={(v) => fmtPct(v, 0)} {...axisProps} />
            <YAxis type="category" dataKey="ecosystem" width={110} {...axisProps} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtPct(v)} />
            <Bar dataKey="survival" fill={scheme.series1} radius={[0, 4, 4, 0]} maxBarSize={28}>
              <LabelList
                dataKey="survival"
                position="right"
                formatter={(v: any) => fmtPct(v)}
                style={{ fill: scheme.textSecondary, fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <div className="card-title">Agroforestry farms cost 5x more per tree that survives</div>
        <div className="card-caption">Cost per surviving tree (seedling + site prep), by ecosystem</div>
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={entries} layout="vertical" margin={{ top: 4, right: 48, left: 8, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={scheme.gridline} />
            <XAxis type="number" {...axisProps} tickFormatter={(v) => fmtPhp2(v)} />
            <YAxis type="category" dataKey="ecosystem" width={110} {...axisProps} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtPhp2(v)} />
            <Bar dataKey="cost" fill={scheme.series1} radius={[0, 4, 4, 0]} maxBarSize={28}>
              <LabelList
                dataKey="cost"
                position="right"
                formatter={(v: any) => fmtPhp2(v)}
                style={{ fill: scheme.textSecondary, fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
