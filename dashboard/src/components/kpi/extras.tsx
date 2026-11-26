import { AUDIT_COVERAGE_FLOOR, type KpiContext } from '../../lib/kpi';
import { fmtInt, fmtPhp2 } from '../../lib/format';
import { MeterRow } from './parts';

/** Tree survival card: how much of the data the survival figure rests on. */
export function AuditMeter({ ctx }: { ctx: KpiContext }) {
  const cov = ctx.m.auditCoverage;
  return (
    <div className="kpi-extra">
      <MeterRow
        label="Audit coverage"
        value={cov}
        tone={cov < AUDIT_COVERAGE_FLOOR ? 'warn' : 'accent'}
      />
      <div className="kpi-fine">
        {fmtInt(ctx.m.auditedN)} of {fmtInt(ctx.m.n)} plantings audited so far
      </div>
    </div>
  );
}

/** Cost card: splits each surviving tree's cost into its own cost vs. seedlings that died. */
export function CostSplit({ ctx }: { ctx: KpiContext }) {
  const per = ctx.m.costPerSurvivingTree;
  const own = ctx.m.costPerAuditedSeedling;
  if (per === null || own === null) return null;
  const lost = per - own;
  const lostShare = lost / per;
  return (
    <div className="kpi-extra">
      <div className="kpi-fine-title">What each {fmtPhp2(per)} pays for</div>
      <div
        className="seg-bar"
        role="img"
        aria-label={`${fmtPhp2(own)} for seedlings that survived, ${fmtPhp2(lost)} for seedlings that died`}
      >
        <span className="seg seg-own" style={{ flexGrow: Math.round((1 - lostShare) * 1000) }} />
        <span className="seg seg-lost" style={{ flexGrow: Math.round(lostShare * 1000) }} />
      </div>
      <div className="seg-legend">
        <span>
          <i className="sw sw-own" />
          Seedlings that survived
          <strong>{fmtPhp2(own)}</strong>
        </span>
        <span>
          <i className="sw sw-lost" />
          Seedlings that died
          <strong>{fmtPhp2(lost)}</strong>
        </span>
      </div>
    </div>
  );
}

/** Practices card: survival of dry-season vs. rest-of-year plantings. */
export function DrySurvival({ ctx }: { ctx: KpiContext }) {
  const dry = ctx.dry.survivalRate;
  const rest = ctx.rest.survivalRate;
  if (dry === null || rest === null) return null;
  return (
    <div className="kpi-extra">
      <div className="kpi-fine-title">12-month survival by season</div>
      <MeterRow label="Planted Mar–May" value={dry} tone="bad" />
      <MeterRow label="Rest of the year" value={rest} tone="accent" />
    </div>
  );
}
