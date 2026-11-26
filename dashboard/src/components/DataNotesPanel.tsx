import { useState, type ReactNode } from 'react';
import quality from '../data/dataQuality.json';
import notes from '../data/dataNotes.json';
import { fmtInt, fmtPct } from '../lib/format';

type Removed = (typeof quality.removed)[number];
type Fixed = (typeof quality.fixed)[number];

interface ProblemGroup {
  key: string;
  label: string;
  action: string;
  rule: string;
  count: number;
  kind: 'removed' | 'fixed';
  rows: Removed[] | Fixed[];
}

/** Plain-language names for the problem types logged in the cleaning workbook. */
const PROBLEM_LABELS: Record<string, { label: string; action: string }> = {
  'Blank value': { label: 'Blank Funding Partner Type', action: 'Filled with "Unknown"' },
  'Wrong capitalization': { label: 'Wrong capitalization', action: 'Changed to the standard label' },
  'Shortened or plural name': { label: 'Shortened or plural names', action: 'Rebuilt from the species' },
  'Extra space': { label: 'Extra spaces', action: 'Trimmed' },
};

function buildGroups(): ProblemGroup[] {
  const groups: ProblemGroup[] = [
    {
      key: 'duplicates',
      label: 'Duplicate rows',
      action: 'Removed (first copy kept)',
      rule: 'R1',
      count: quality.removed.length,
      kind: 'removed',
      rows: quality.removed,
    },
  ];
  const byProblem = new Map<string, Fixed[]>();
  for (const f of quality.fixed) {
    const list = byProblem.get(f.problem) ?? [];
    list.push(f);
    byProblem.set(f.problem, list);
  }
  for (const [problem, rows] of byProblem) {
    const names = PROBLEM_LABELS[problem] ?? { label: problem, action: 'Corrected' };
    groups.push({
      key: problem,
      label: names.label,
      action: names.action,
      rule: Array.from(new Set(rows.map((r) => r.rule))).join(', '),
      count: rows.length,
      kind: 'fixed',
      rows,
    });
  }
  return groups.sort((a, b) => b.count - a.count);
}

const GROUPS = buildGroups();

/** Shows leading/trailing spaces as visible dots so reviewers can see what was trimmed. */
function ShowValue({ value }: { value: string }) {
  if (value === '' || value === '(blank)') return <em className="dq-blank">(blank)</em>;
  const lead = value.length - value.trimStart().length;
  const trail = value.length - value.trimEnd().length;
  const core = value.trim();
  const dots = (n: number) =>
    n > 0 ? (
      <span className="dq-space" title={`${n} extra space${n > 1 ? 's' : ''}`}>
        {'·'.repeat(n)}
      </span>
    ) : null;
  return (
    <span>
      {dots(lead)}
      {core}
      {dots(trail)}
    </span>
  );
}

function toCsv(group: ProblemGroup): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  if (group.kind === 'removed') {
    const head = ['Raw file row', 'Duplicate of row', 'Planting ID', 'Planting date', 'Site', 'Region', 'Species', 'Seedlings', 'Rule'];
    const body = (group.rows as Removed[]).map((r) =>
      [r.rawRow, r.keptRow, r.plantingId, r.date, r.site, r.region, r.species, r.planted, r.rule].map(esc).join(',')
    );
    return [head.map(esc).join(','), ...body].join('\r\n');
  }
  const head = ['Raw file row', 'Planting ID', 'Column', 'Was', 'Now', 'Problem', 'Rule'];
  const body = (group.rows as Fixed[]).map((r) =>
    [r.rawRow, r.plantingId, r.column, r.oldValue, r.newValue, r.problem, r.rule].map(esc).join(',')
  );
  return [head.map(esc).join(','), ...body].join('\r\n');
}

function downloadCsv(group: ProblemGroup) {
  const blob = new Blob(['﻿' + toCsv(group)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `luntian-data-quality-${group.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Pieces ---------- */

function FlowStep({ value, label, tone }: { value: string; label: string; tone?: 'minus' | 'final' }) {
  return (
    <div className={`dq-step ${tone ? `is-${tone}` : ''}`}>
      <div className="dq-step-value">{value}</div>
      <div className="dq-step-label">{label}</div>
    </div>
  );
}

const Arrow = () => (
  <span className="dq-arrow" aria-hidden="true">
    →
  </span>
);

function RuleTable({ title, note, rules }: { title: string; note: ReactNode; rules: typeof quality.rules }) {
  if (rules.length === 0) return null;
  const isDerived = rules[0].type === 'Derived';
  const isGuard = rules[0].type === 'Guard';
  return (
    <div className="dq-rule-group">
      <div className="dq-rule-group-head">
        <span className="dq-rule-group-title">
          {title} <span className="dq-count">{rules.length}</span>
        </span>
        <span className="dq-rule-group-note">{note}</span>
      </div>
      <div className="table-wrap">
        <table className="data-table dq-rule-table">
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Applies to</th>
              <th scope="col">{isDerived ? 'How' : 'Flagged when'}</th>
              {!isDerived && !isGuard && <th scope="col">What we did</th>}
              {!isDerived && <th scope="col">{isGuard ? 'Failed' : 'Rows'}</th>}
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <span className="dq-rule-id">{r.id}</span> {r.rule}
                </th>
                <td>{r.columns}</td>
                <td>{r.check}</td>
                {!isDerived && !isGuard && <td>{r.fix}</td>}
                {!isDerived && (
                  <td>
                    <span className={`dq-rows ${r.affected ? 'is-hit' : 'is-clear'}`}>
                      {r.affected ? fmtInt(r.affected) : r.type === 'Guard' ? '0 ✓' : '0'}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Panel ---------- */

export default function DataNotesPanel() {
  const [selected, setSelected] = useState(GROUPS[0].key);
  const group = GROUPS.find((g) => g.key === selected) ?? GROUPS[0];
  const maxCount = Math.max(...GROUPS.map((g) => g.count));
  const r = quality.reconciliation;
  const fixes = quality.rules.filter((x) => x.type === 'Fix');
  const guards = quality.rules.filter((x) => x.type === 'Guard');
  const derived = quality.rules.filter((x) => x.type === 'Derived');
  const totalProblems = GROUPS.reduce((a, g) => a + g.count, 0);

  return (
    <div className="dq">
      {/* 1. Where the rows went */}
      <div className="card dq-flow">
        <FlowStep value={fmtInt(r.raw ?? 0)} label="raw planting rows received" />
        <Arrow />
        <FlowStep value={`−${fmtInt(r.removed ?? 0)}`} label="duplicate rows removed" tone="minus" />
        <Arrow />
        <FlowStep value={fmtInt(r.clean ?? 0)} label="clean rows used in this dashboard" />
        <Arrow />
        <FlowStep
          value={fmtInt(notes.auditedRows)}
          label={`reached their 12-month audit (${fmtPct(notes.auditedRows / (r.clean ?? 1), 0)})`}
          tone="final"
        />
        <div className="dq-flow-side">
          <span>
            <strong>{fmtInt(quality.fixed.length)}</strong> values corrected in place
          </span>
          <span>
            <strong>{fmtInt(r.exceptions ?? 0)}</strong> rows failed a check
          </span>
        </div>
      </div>

      {/* 2. What was wrong, row by row */}
      <div className="card dq-problems">
        <div className="dq-problems-head">
          <div>
            <div className="card-title">Problems found and fixed</div>
            <div className="card-caption">
              {fmtInt(totalProblems)} issues across {GROUPS.length} types. Pick one to review the exact
              rows.
            </div>
          </div>
        </div>

        <div className="dq-problems-body">
          <ul className="dq-types" role="listbox" aria-label="Problem type">
            {GROUPS.map((g) => (
              <li key={g.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={g.key === group.key}
                  className={`dq-type ${g.key === group.key ? 'is-active' : ''}`}
                  onClick={() => setSelected(g.key)}
                >
                  <span className="dq-type-top">
                    <span className="dq-type-label">{g.label}</span>
                    <span className="dq-type-count">{fmtInt(g.count)}</span>
                  </span>
                  <span className="dq-type-bar" aria-hidden="true">
                    <span style={{ width: `${(g.count / maxCount) * 100}%` }} />
                  </span>
                  <span className="dq-type-action">
                    {g.action} · {g.rule}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="dq-detail">
            <div className="dq-detail-head">
              <span>
                <strong>{fmtInt(group.count)}</strong> {group.kind === 'removed' ? 'rows' : 'values'} ·{' '}
                {group.action}
              </span>
              <button type="button" className="dq-download" onClick={() => downloadCsv(group)}>
                Download CSV
              </button>
            </div>
            <div className="dq-scroll">
              {group.kind === 'removed' ? (
                <table className="data-table dq-table">
                  <thead>
                    <tr>
                      <th scope="col">Raw row</th>
                      <th scope="col">Copy of row</th>
                      <th scope="col" className="dq-left">Planting ID</th>
                      <th scope="col" className="dq-left">Date</th>
                      <th scope="col" className="dq-left">Site</th>
                      <th scope="col">Seedlings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(group.rows as Removed[]).map((x) => (
                      <tr key={x.rawRow}>
                        <th scope="row">{x.rawRow}</th>
                        <td>{x.keptRow}</td>
                        <td className="dq-left">{x.plantingId}</td>
                        <td className="dq-left">{x.date}</td>
                        <td className="dq-left">{x.site}</td>
                        <td>{fmtInt(x.planted)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="data-table dq-table">
                  <thead>
                    <tr>
                      <th scope="col">Raw row</th>
                      <th scope="col" className="dq-left">Planting ID</th>
                      <th scope="col" className="dq-left">Column</th>
                      <th scope="col" className="dq-left">Was</th>
                      <th scope="col" className="dq-left">Now</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(group.rows as Fixed[]).map((x) => (
                      <tr key={`${x.plantingId}-${x.rawRow}-${x.column}`}>
                        <th scope="row">{x.rawRow}</th>
                        <td className="dq-left">{x.plantingId}</td>
                        <td className="dq-left">{x.column}</td>
                        <td className="dq-left dq-was">
                          <ShowValue value={x.oldValue} />
                        </td>
                        <td className="dq-left dq-now">{x.newValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            {group.key === 'Extra space' && (
              <p className="footnote">
                <span className="dq-space">·</span> marks an extra space that was trimmed.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 3. The rules, folded away until asked for */}
      <details className="card dq-rules">
        <summary>
          <span className="dq-rules-title">How we checked and cleaned the data</span>
          <span className="dq-rules-meta">
            {quality.rules.length} rules · {fixes.length} fixes · {guards.length} checks ·{' '}
            {derived.length} added columns
          </span>
        </summary>
        <div className="dq-rules-body">
          <RuleTable title="Fixes" note="Known defects we corrected." rules={fixes} />
          {quality.speciesLookup.length > 0 && (
            <div className="dq-lookup">
              <span className="dq-lookup-title">Species Group lookup used by R3:</span>
              {quality.speciesLookup.map((l) => (
                <span key={l.group} className="dq-lookup-item">
                  <strong>{l.group}</strong> = {l.species}
                </span>
              ))}
            </div>
          )}
          <RuleTable
            title="Checks"
            note="Rows that fail go to an Exceptions list. None failed."
            rules={guards}
          />
          <RuleTable title="Added columns" note="Calculated fields the metrics use." rules={derived} />
        </div>
      </details>

      <p className="dq-footnote">
        {notes.joins} Data as of {notes.asOf}.
      </p>
    </div>
  );
}
