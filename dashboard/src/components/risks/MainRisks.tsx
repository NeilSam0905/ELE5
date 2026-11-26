import { useState, type ReactNode } from 'react';
import { REGIONS, type EnrichedRow } from '../../lib/types';
import { signedPct, type KpiContext } from '../../lib/kpi';
import { ordinal } from '../../lib/insights';
import { regionRisk, riskTitleId, type RiskKind } from '../../lib/risk';
import { fmtCompact, fmtInt, fmtPct } from '../../lib/format';
import { IconBadge } from '../Icon';
import { DetailsButton } from '../kpi/parts';
import Modal from '../Modal';
import RiskDetail from './RiskDetail';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

type Tone = 'risk' | 'warn' | 'good';

/**
 * One of the four tinted tiles. At first glance it shows only the essentials: what's
 * happening (headline) and how big (figure + a few words of context). Clicking the tile, or
 * its Details link, opens a modal with the visuals behind it. The id lets recommendation
 * links jump straight to the tile.
 */
function RiskTile({
  id,
  tone,
  label,
  title,
  headline,
  value,
  note,
  onOpen,
}: {
  id: string;
  tone: Tone;
  label: ReactNode;
  title: string;
  headline: ReactNode;
  value: string;
  note?: ReactNode;
  onOpen: () => void;
}) {
  return (
    // The whole tile is a mouse shortcut; keyboard users get the Details button.
    <div className={`risk-tile is-${tone} is-clickable`} id={id} onClick={onOpen}>
      <div className="risk-tile-top">
        <div className="risk-tile-label">{label}</div>
        <DetailsButton title={title} onOpen={onOpen} />
      </div>
      <div className="risk-tile-headline">{headline}</div>
      <div className="risk-tile-figure">
        <span className="risk-tile-value">{value}</span>
        {note && <span className="risk-tile-note">{note}</span>}
      </div>
    </div>
  );
}

export default function MainRisks({ rows, ctx }: { rows: EnrichedRow[]; ctx: KpiContext }) {
  const [pickedRegion, setPickedRegion] = useState<string | null>(null);
  const [openRisk, setOpenRisk] = useState<RiskKind | null>(null);
  const multi = ctx.years.length > 1;
  const firstYear = ctx.years[0].year;
  const lastPoint = ctx.years[ctx.years.length - 1];

  /* 1. Survival risk: dry-season vs rest-of-year survival */
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  const gap = dry !== null && rest !== null ? dry - rest : null;
  // Headline in plain words: how much more often Mar–May seedlings die than other months'.
  const dryDeath = dry === null ? null : 1 - dry;
  const restDeath = rest === null ? null : 1 - rest;
  const deathRatio = dryDeath !== null && restDeath ? dryDeath / restDeath : null;
  const howMuchMore =
    deathRatio === null
      ? ''
      : deathRatio >= 1.8 && deathRatio <= 2.2
        ? 'twice as often'
        : `${deathRatio.toFixed(1)}× as often`;

  /* 2. Growth risk: the header's region if set, otherwise the region that shrank most
        (or, for a single year, the one keeping the fewest trees alive) */
  const ranks = regionRisk(rows, ctx, REGIONS[0]);
  const weakest = multi
    ? ranks.byGrowth[ranks.byGrowth.length - 1]?.region
    : ranks.bySurvival[ranks.bySurvival.length - 1]?.region;
  const region =
    pickedRegion ?? (ctx.filters.region !== 'All' ? ctx.filters.region : (weakest ?? REGIONS[0]));
  const g = regionRisk(rows, ctx, region);
  // Green when growing; for a single year (no growth), green when in the top half on survival.
  const growthTone: Tone = multi
    ? g.growth !== null && g.growth > 0.005
      ? 'good'
      : 'risk'
    : g.survivalPlace > 0 && g.survivalPlace <= Math.ceil(g.survivalRanked / 2)
      ? 'good'
      : 'risk';

  /* 3. Dry-season exposure */
  const lastDryShare = lastPoint.m.drySeasonShare;
  const oneIn = lastDryShare > 0 ? Math.round(1 / lastDryShare) : null;

  /* 4. Pending results */
  const pending = ctx.provisionalYears;
  const pendingLabel = pending.map((y) => y.year).join(', ');
  const pendingAudited = sum(pending.map((y) => y.m.auditedN));
  const pendingTotal = sum(pending.map((y) => y.m.n));

  return (
    <section className="card risks-card" aria-labelledby="risks-title">
      <header className="card-head">
        <h2 className="card-name is-lg" id="risks-title">
          <IconBadge name="alert" tone="risk" />
          Main Risks
        </h2>
      </header>

      <div className="risk-tiles">
        <RiskTile
          id="card-risk-survival"
          tone={gap === null ? 'warn' : gap < -0.005 ? 'risk' : 'good'}
          label="Survival risk"
          title="Survival risk"
          headline={
            gap === null
              ? 'Survival not known yet'
              : gap < -0.005
                ? `Mar–May seedlings die ${howMuchMore}`
                : 'Mar–May plantings survive as well'
          }
          value={gap === null || dry === null ? 'Pending' : fmtPct(dry)}
          note={gap === null ? null : 'survival rate, Mar–May plantings'}
          onOpen={() => setOpenRisk('survival')}
        />

        <RiskTile
          id="card-risk-growth"
          tone={growthTone}
          title={`Growth risk, ${region}`}
          label={
            <>
              Growth risk ·{' '}
              <select
                className="risk-tile-select"
                aria-label="Growth risk region"
                value={region}
                // Picking a region shouldn't also open the tile's details.
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setPickedRegion(e.target.value)}
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </>
          }
          headline={
            multi && g.growth !== null
              ? g.growth < -0.005
                ? `${region} is planting less`
                : g.growth > 0.005
                  ? `${region} is planting more`
                  : `${region}'s planting is flat`
              : g.survival !== null
                ? `${region} ranks ${ordinal(g.survivalPlace)} of ${g.survivalRanked} on survival`
                : `${region}: not enough checked plantings`
          }
          value={
            multi && g.growth !== null ? signedPct(g.growth, 0) : g.survival !== null ? fmtPct(g.survival, 0) : 'n/a'
          }
          note={multi && g.growth !== null ? `seedlings since ${firstYear}` : g.survival !== null ? 'survive' : null}
          onOpen={() => setOpenRisk('growth')}
        />

        <RiskTile
          id="card-risk-dry"
          tone="risk"
          label="Dry-season exposure"
          title="Dry-season exposure"
          headline={oneIn ? `1 in ${oneIn} seedlings go in Mar–May` : 'Seedlings still go in Mar–May'}
          value={fmtCompact(lastPoint.m.seedlingsPlanted * lastDryShare)}
          note={`seedlings in ${lastPoint.year}`}
          onOpen={() => setOpenRisk('dry')}
        />

        {pending.length > 0 ? (
          <RiskTile
            id="card-risk-pending"
            tone="warn"
            label="Pending results"
            title="Pending results"
            headline={`${pendingLabel} survival not known yet`}
            value={`${fmtInt(pendingAudited)} of ${fmtInt(pendingTotal)}`}
            note="checked"
            onOpen={() => setOpenRisk('pending')}
          />
        ) : (
          <RiskTile
            id="card-risk-pending"
            tone="good"
            label="Results complete"
            title="Results complete"
            headline="All selected years checked"
            value={fmtPct(ctx.m.auditCoverage, 0)}
            note="of plantings"
            onOpen={() => setOpenRisk('pending')}
          />
        )}
      </div>

      <Modal
        open={openRisk !== null}
        onClose={() => setOpenRisk(null)}
        labelledBy={openRisk ? riskTitleId(openRisk) : undefined}
      >
        {openRisk && (
          <RiskDetail kind={openRisk} rows={rows} ctx={ctx} region={region} onClose={() => setOpenRisk(null)} />
        )}
      </Modal>
    </section>
  );
}
