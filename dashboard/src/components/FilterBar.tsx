import { REGIONS, YEARS } from '../lib/types';
import type { Filters } from '../lib/metrics';

/**
 * Year-range + region pills. Used in the header and inside the KPI detail modal, which both
 * share one filter state, so changing either updates the whole page.
 */
export default function FilterBar({
  filters,
  setFilters,
}: {
  filters: Filters;
  setFilters: (f: Filters) => void;
}) {
  const from = Math.min(...filters.years);
  const to = Math.max(...filters.years);

  // Years are always a continuous range, so the charts read as one unbroken timeline.
  function setRange(start: number, end: number) {
    setFilters({ ...filters, years: YEARS.filter((y) => y >= start && y <= end) });
  }

  const isDefault = filters.region === 'All' && filters.years.length === YEARS.length;

  return (
    <div className="filter-bar">
      <div className="filter-pill">
        <span className="filter-label">Years</span>
        <select
          aria-label="From year"
          value={from}
          onChange={(e) => {
            const v = Number(e.target.value);
            setRange(v, Math.max(v, to));
          }}
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <span className="filter-to" aria-hidden="true">
          –
        </span>
        <select
          aria-label="To year"
          value={to}
          onChange={(e) => {
            const v = Number(e.target.value);
            setRange(Math.min(from, v), v);
          }}
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-pill">
        <span className="filter-label">Region</span>
        <select
          aria-label="Region"
          value={filters.region}
          onChange={(e) => setFilters({ ...filters, region: e.target.value })}
        >
          <option value="All">All Regions</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
      {!isDefault && (
        <button
          type="button"
          className="filter-reset"
          onClick={() => setFilters({ years: [...YEARS], region: 'All' })}
        >
          Reset
        </button>
      )}
    </div>
  );
}
