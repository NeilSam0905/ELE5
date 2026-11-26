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
import type { Metrics } from '../../lib/metrics';
import type { KpiContext } from '../../lib/kpi';
import type { Scheme } from '../../lib/palette';
import { fmtCompact, fmtPct } from '../../lib/format';
import { axisCompact, niceTicks, roundedTopPath } from '../../lib/chartUtils';

type SegKey = 'survived' | 'died' | 'awaiting';

const SEGMENTS: { key: SegKey; label: string }[] = [
  { key: 'survived', label: 'Alive after 12 months' },
  { key: 'died', label: 'Died within a year' },
  { key: 'awaiting', label: 'Not yet audited' },
];

const diedOf = (m: Metrics) => Math.max(0, m.plantedAudited - m.survivingTrees);

/**
 * Seedlings planted per year, each column split by what happened to them: alive at the
 * 12-month audit, died, or not audited yet. Column height = planting volume.
 */
export default function OutcomeChart({
  ctx,
  scheme,
  height = 240,
}: {
  ctx: KpiContext;
  scheme: Scheme;
  height?: number;
}) {
  const colors: Record<SegKey, string> = {
    survived: scheme.accent,
    died: scheme.lost,
    awaiting: scheme.deemph,
  };

  const data = ctx.years.map((y) => {
    const m = y.m;
    const died = diedOf(m);
    const awaiting = Math.max(0, m.seedlingsPlanted - m.plantedAudited);
    const top: SegKey = awaiting > 0 ? 'awaiting' : died > 0 ? 'died' : 'survived';
    const label = y.provisional
      ? 'audits pending'
      : m.survivalRate === null
        ? ''
        : `${fmtPct(m.survivalRate, 0)} alive`;
    return { year: String(y.year), survived: m.survivingTrees, died, awaiting, total: m.seedlingsPlanted, top, label };
  });
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.total)));

  // 2px surface gap between stacked parts, rounded top on whichever part is topmost.
  const shapeFor = (key: SegKey) => (p: any) => {
    const { x, y, width, height: h, payload } = p;
    if (!(h > 0)) return <g />;
    const isTop = payload.top === key;
    const gap = isTop ? 0 : Math.min(2, h / 2);
    return isTop ? (
      <path d={roundedTopPath(x, y, width, h)} fill={colors[key]} />
    ) : (
      <rect x={x} y={y + gap} width={width} height={h - gap} fill={colors[key]} />
    );
  };

  const axis = {
    tick: { fill: scheme.muted, fontSize: 12 },
    stroke: scheme.baseline,
    tickLine: false,
    axisLine: { stroke: scheme.baseline },
  };

  return (
    <>
      <div className="bp-legend">
        {SEGMENTS.map((s) => (
          <span key={s.key}>
            <i className={`sw sw-${s.key}`} />
            {s.label}
          </span>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 24, right: 8, left: 0, bottom: 0 }} barCategoryGap="35%">
          <CartesianGrid vertical={false} stroke={scheme.gridline} />
          <XAxis dataKey="year" {...axis} />
          <YAxis
            {...axis}
            width={52}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={axisCompact}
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
            formatter={(v: any, name: any) => [fmtCompact(Number(v)), name]}
            labelFormatter={(l: any, payload: any) =>
              `${l} · ${fmtCompact(payload?.[0]?.payload?.total ?? 0)} planted`
            }
          />
          {SEGMENTS.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="planted"
              fill={colors[s.key]}
              maxBarSize={40}
              isAnimationActive={false}
              shape={shapeFor(s.key)}
            >
              {s.key === 'awaiting' && (
                <LabelList
                  dataKey="label"
                  // Drawn by hand so it isn't wrapped to the column's width.
                  content={(lp: any) => (
                    <text
                      x={Number(lp.x) + Number(lp.width) / 2}
                      y={Number(lp.y) - 8}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={600}
                      fill={scheme.textSecondary}
                    >
                      {lp.value}
                    </text>
                  )}
                />
              )}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  );
}
