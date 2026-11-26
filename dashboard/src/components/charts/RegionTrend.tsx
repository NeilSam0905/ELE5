import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EnrichedRow } from '../../lib/types';
import { REGIONS } from '../../lib/types';
import type { Scheme } from '../../lib/palette';
import { fmtCompact } from '../../lib/format';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function regionStyle(region: string, scheme: Scheme) {
  if (region === 'Northern Mindanao') return { color: scheme.series1, width: 3, opacity: 1 };
  if (region === 'Central Luzon') return { color: scheme.series8, width: 3, opacity: 1 };
  return { color: scheme.muted, width: 1.5, opacity: 0.55 };
}

export default function RegionTrend({
  rows,
  years,
  scheme,
}: {
  rows: EnrichedRow[];
  years: number[];
  scheme: Scheme;
}) {
  const sortedYears = [...years].sort((a, b) => a - b);
  const presentRegions = REGIONS.filter((r) => rows.some((row) => row.region === r));

  const data = sortedYears.map((y) => {
    const obj: Record<string, number> = { year: y };
    for (const region of presentRegions) {
      obj[region] = sum(
        rows.filter((r) => r.year === y && r.region === region).map((r) => r.planted)
      );
    }
    return obj;
  });

  const axisProps = {
    tick: { fill: scheme.muted, fontSize: 12 },
    stroke: scheme.baseline,
    tickLine: false,
    axisLine: { stroke: scheme.baseline },
  };

  return (
    <div className="card">
      <div className="card-title">Northern Mindanao is pulling away; Central Luzon is sliding back</div>
      <div className="card-caption">Seedlings planted by region, 2022–2025</div>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={scheme.gridline} />
          <XAxis dataKey="year" {...axisProps} />
          <YAxis {...axisProps} width={46} tickFormatter={(v) => fmtCompact(v)} />
          <Tooltip
            contentStyle={{
              background: scheme.surface1,
              border: `1px solid ${scheme.border}`,
              borderRadius: 8,
              fontSize: 12.5,
              color: scheme.textPrimary,
            }}
            formatter={(v: any) => fmtCompact(v) + ' seedlings'}
          />
          <Legend wrapperStyle={{ fontSize: 12.5 }} />
          {presentRegions.map((region) => {
            const s = regionStyle(region, scheme);
            return (
              <Line
                key={region}
                dataKey={region}
                name={region}
                stroke={s.color}
                strokeWidth={s.width}
                strokeOpacity={s.opacity}
                dot={{ r: 3, fill: s.color, strokeWidth: 0, fillOpacity: s.opacity }}
                activeDot={{ r: 5 }}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
